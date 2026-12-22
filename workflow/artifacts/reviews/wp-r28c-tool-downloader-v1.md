---
slug: wp-r28c-tool-downloader
version: 1
artifact: review
status: ready-for-next-phase
created: 2026-12-21
updated: 2026-12-21
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/plans/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/tasks/wp-r28c-tool-downloader-v1.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R28c pinned tool downloader - Review

Single-agent review. The task class is Standard, and councils run only for Complex work. Review target: commits `1645323..3a685bc` on `feat/wp-r28c-tool-downloader` against `release/2.0.0` (`9f426a8`), with a clean working tree. That covers `bin/tools.mjs`, `verifyDigest` in `approval.mjs`, the two new test files, the fixtures, and the wiring in `package.json`, CI, release and the changelog.

## Findings

### F1 — P2 — Some filesystem failures throw raw errors instead of returning BLOCKED — resolved

- Category: correctness / contract (R6).
- Where: `bin/tools.mjs`, `resolveTool`:
  - `mkdtempSync(join(ctx.binDir, '.tmp-'))` (line 338) sits outside the `bin-dir` try;
  - `sha256File(target)` on the cache path (line 316);
  - `mkdirSync(join(target, '..'))` in `installBinary` (line 250), outside its try.
- What: `mkdirSync(binDir, { recursive: true })` succeeds when the directory already exists, even if it is read-only. The next call, `mkdtempSync`, then throws `EACCES`. `resolveTool` doesn't catch it, so `ensureTool` crashes with a stack trace instead of printing BLOCKED and exiting 2. The same happens when the cache path is a directory (`EISDIR`), or when `<tool>-<version>` exists as a file (`ENOTDIR`).
- Evidence (trial this session, `scratchpad/r28c/rv1`, `rv2`):
  - A `chmod 555` bin directory gives `THREW EACCES … mkdtemp '…/bin/.tmp-XXXXXX'`.
  - A directory at `bin/glow-3.0.0/glow` gives `THREW EISDIR`.
- Why it matters: R6 says every failure other than tampering is BLOCKED with the URL, the SHA-256 and both alternatives. A root-owned `~/.agentsmyth/bin`, left by an earlier `sudo` run, is a realistic way to hit this. The user would get a stack trace with no way round it.
- Fix:
  - Move `mkdtempSync` into the `bin-dir` try.
  - In `installBinary`, move the `mkdirSync` inside the try, so a failure becomes the `install` BLOCKED.
  - When the cache path exists but can't be read as a file, return BLOCKED `cache-unreadable`, naming the path and both alternatives. Don't return STOP: a directory there isn't evidence of a changed binary.
  - Add a test for each of the three, and a mutant for each, in `test/mutate-tools.mjs`.

### F2 — P3 — A relative `--<tool>-path` or PATH entry comes back relative — resolved

- Category: contract (R2).
- Where: `resolveTool` returns `pathOverride` as given (line 297); `findOnPath` joins each PATH entry as given (line 135).
- What: R2 says `ensureTool` "returns an absolute path". `--minisign-path ./minisign`, or a `.` entry in PATH, returns a relative path. That path stops pointing at the binary if a caller later changes `cwd`, or passes a `cwd` to `execFile`.
- Fix: return `resolve(pathOverride)` and `resolve(candidate)`. Add one test for each.

### Resolution (fix pass, 2026-12-21, approved by the user: "FIX ALL FINDINGS")

- **F1.**
  - `mkdtempSync` moved inside the `bin-dir` check.
  - `installBinary` now creates its directory inside its try. Its race fallback goes through `hasHash`, which returns false for a directory instead of throwing.
  - A non-file at the install path returns BLOCKED `cache-unreadable`.
  - New checks:
    - `R5-bin-dir-read-only` and its exit-2 check, a re-run of the `EACCES` trial;
    - `R5-cache-unreadable` and its exit-2 check, a re-run of the `EISDIR` trial, which also asserts the exit is 2 and not 3;
    - `R5-version-dir-is-file`;
    - `R5-install-onto-directory`.
  - New mutants: `mkdtemp-uncaught`, `install-mkdir-uncaught`, `has-hash-throws`, `cache-unreadable-throws`, `cache-unreadable-is-stop`.
- **F2.**
  - Both returns now go through `resolve()`.
  - New checks: `R2-flag-absolute`, `R2-path-absolute`.
  - New mutants: `flag-path-relative`, `path-entry-relative`.
- **Evidence:**
  - `npm run tools:test`: 92/92.
  - `npm run tools:mutation`: 55 mutants, 55 killed.
  - `npm run build`, `npm run validate` and every `:test` script exit 0.

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | — |
| P1 | 0 | 0 | — | — |
| P2 | 0 | 1 | F1 | resolved — fix pass; R5-bin-dir-read-only, R5-cache-unreadable, R5-version-dir-is-file, R5-install-onto-directory |
| P3 | 0 | 1 | F2 | resolved — fix pass; R2-flag-absolute, R2-path-absolute |

## Requirement Coverage

| Manifest ID | Evidence | Status | Notes |
|---|---|---|---|
| R1 | `PINS` in `bin/tools.mjs`, with 11 entries; suite checks R1-* (well-formed entries, URL shape, `.minisig2` checks through `verifyDigest`, README matches the table); `approval-lib` VD-* checks | covered | All 11 pins were also installed from the real official archives at Build (11/11, task artifact). |
| R2 | R2-* checks: flag, PATH, cache and download order, the 0.12 stub skipped, no request when on PATH, R2-flag-absolute, R2-path-absolute | covered | The cache is versioned (`<tool>-<version>/`). That is a deliberate deviation, recorded in the task artifact. F2 is resolved. |
| R3 | R3-redirect-chain, five-redirects-ok, six-redirects-refused, http-redirect-refused, proxy-connect, proxy-lowercase, proxy-each-hop, NO_PROXY, timeout, idle-timeout, non-2xx | covered | Built-in `proxyEnv`, as Q2 decided. |
| R4 | R4-* checks: tampered minisign and glow archives give exit 3, the STOP prefix and both hashes, with nothing left in the bin directory; a cached-binary tamper gives STOP | covered | |
| R5 | R5-* checks: `.tar.gz` installs, `.zip` installs (bsdtar hosts only), the member-only tar arguments, no tar gives BLOCKED naming the flag, concurrent installs, the rename-race fallback | covered | On Linux CI the zip check is skipped; no Linux pin uses a zip. |
| R6 | R6-unreachable, R6-404, R6-unsupported-platform, R6-glow-win-arm64, R6-exit-2, R3-timeout, R5-bin-dir-read-only(-exit-2), R5-cache-unreadable(-exit-2), R5-version-dir-is-file | covered | F1 is resolved. The filesystem failure paths now return BLOCKED and exit 2. |
| R7 | R7-inert-import (child process, 200 ms wait, no network, no files), R7-ships (`npm pack --dry-run --json` lists `bin/tools.mjs`) | covered | |
| RI1 | `git diff release/2.0.0 -- package.json` shows no `dependencies` change | covered | |
| RI2 | `bin/tools.mjs` imports `refuse` from `../src/workflow/validators/approval.mjs`; a grep finds the STOP literal only in `approval.mjs` and in `rules.md` prose; `npm pack` lists `src/workflow/validators/approval.mjs` | covered | Plan D1 ships the source path rather than `validators/approval.mjs`, as the brief's acceptance text named. Recorded as a deviation. |
| RI3 | RI3-* checks: `.exe` names, System32 `tar.exe`, PATHEXT, the `;` separator, chmod skipped, the win32-arm64 `aarch64` member | covered | Unit level only. A native Windows run is a Test gap. |
| RI4 | The suite uses a loopback HTTPS server, the test certificate, the `ctx.ca` seam and a loopback CONNECT proxy; the live smoke is recorded in the task artifact | covered | The live smoke is repeated at Test, per RI4. |
| RI5 | The `tools:test` and `tools:mutation` scripts; the CI step "Run tool downloader tests"; the `release.yml` line; `conformance:test` 57/57 at Build | covered | |
| RI6 | After the fix pass: build, validate and every `:test` script exit 0; tools 92/92; approval-lib 100/100; `test/mutate-tools.mjs` 55/55 killed | covered | Re-run in full at Test. |
| RI7 | `test/fixtures/tools/README.md` with the commands, the `.minisig2` checks and the `checksums.txt` cross-check; a suite check that the README matches `PINS` | covered | |

## Architecture Notes

- role: Staff Reviewer
- decision: The review target is the four commits, not the Build session's account of them. Every claim marked verified below was re-run this session, or is a Build record cited as such.
- decision: F1 is P2, not P1. The resolution order, hash checks and STOP paths are all correct. The defect only affects how three uncommon filesystem states are reported, and none of them installs a wrong binary.
- constraint: Review is read-only. The user approved the fix pass for F1 and F2 ("FIX ALL FINDINGS").
- tradeoff: `pass-with-risk` with F1 waived was considered. It was rejected because the fix is small, local and testable, while a waiver would ship a crash path into the module every later signing command depends on.
- assumption: Test re-runs the full suite list and the live smoke after the fix pass, and records the Windows and Linux-zip gaps as skipped checks.
- downstream: At Ship, the Notion requirement text needs updating for the versioned install folder, the shipped `approval.mjs` source path, the built-in proxy and the binary hash.

## Verification Reviewed

| Item | Outcome | Notes |
|---|---|---|
| `check-lifecycle --phase review --slug wp-r28c-tool-downloader` | ok | Gate run at entry. |
| `npm run tools:test` at HEAD `3a685bc` | 84/84 passed | Re-run this session. |
| `npm run approval-lib:test` at HEAD | 100/100 passed | Re-run this session. |
| `npm pack --dry-run --json` | lists `bin/tools.mjs` and `src/workflow/validators/approval.mjs` | Re-run this session. |
| `grep -rn "human approval bypass detected" bin src scripts` | only `approval.mjs` and `src/workflow/rules.md` prose | No copied literal in code. |
| `git diff release/2.0.0 -- package.json` | no `dependencies` change | RI1. |
| Trial: read-only bin directory | `THREW EACCES` | F1 evidence. |
| Trial: directory at the cache path | `THREW EISDIR` | F1 evidence. |
| `test/mutate-tools.mjs` | 48/48 killed at Build; 55/55 killed after the fix pass | Re-run this session after the fix pass. |
| `npm run tools:test` after the fix pass | 92/92 passed | Re-run this session. |
| `npm run build`, `npm run validate`, every `:test` script after the fix pass | all exit 0 | Re-run this session: violations 123/123, conformance 57/57, consumer-sweep 10/10, approval-lib 100/100. |
| Live smoke, direct and through a proxy, on darwin-arm64 | passed | Build record (task artifact). |
| Pre-commit hooks on the four commits (`validate`, `check-commit-coverage`) | ok | Output from this session's commits. |

## Residual Risk

- **No native Windows run.** The Windows paths are covered by unit tests with a stubbed platform only.
- **The zip install is untested on Linux CI**, because GNU tar can't read zips. No Linux pin uses a zip.
- **The rename-race test assumes a non-root user.** As root, the read-only directory doesn't block the rename.
- **The timeout bounds connecting and idle time, not total time.** A server that drips bytes slowly can make a download take arbitrarily long. R3 asks only for a connect and idle timeout.
- **TLS-inspecting corporate proxies** need `NODE_EXTRA_CA_CERTS` (or Node's system-CA option). Otherwise the download is BLOCKED with the manual steps, which is the intended fallback.
- **A captive portal or proxy that returns 200 with an HTML page** gives an archive hash mismatch, so a STOP rather than a BLOCKED. That matches the spec, which treats any hash mismatch as a STOP, but the message may alarm users on such networks.

## Recommendation

pass

At first this was `hold` on F1. Both findings were fixed in the approved fix pass and the evidence above was re-run. Test may start.
