---
slug: wp-r28c-tool-downloader
version: 1
artifact: plan
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
---

# WP-R28c shared pinned tool downloader - Plan

## Summary

The plan adds one hand-written CLI module, `bin/tools.mjs`. It resolves minisign 2.0.1 and glow v3.0.0 in this order: a path override, then PATH, then a cached copy, then a pinned download. Each download is checked against a pinned archive SHA-256 and binary SHA-256 before it is used.

The module imports WP-R28a's `approval.mjs` for its STOP and BLOCKED messages. To make that import work in the published package, `src/workflow/validators/approval.mjs` is added to the npm `files` list, and `bin/tools.mjs` imports it from that source path (see Approach, decision D1).

`approval.mjs` gains `verifyDigest`. A test uses it, with three committed `.minisig2` files, to prove the pinned minisign hashes are the ones minisign's release key signed (Q4).

The test suite runs entirely on loopback: a local HTTPS server and a local CONNECT proxy. A mutation harness is committed this time, as OI-124 asked.

## Inputs

- Brief `workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md`, approved ("Continue to plan"). Q1–Q4 resolved with the recommended options.
- Repo state on `feat/wp-r28c-tool-downloader` at `9f426a8` (`release/2.0.0`, with WP-R28a merged).
- `npm pack --dry-run`, run this session, ships `bin/agentsmyth.mjs`, `bin/prompts.mjs` and `validators/{check-config,check-setup-complete,lib}.mjs`. **It does not ship `approval.mjs`.** Root `validators/` is limited to `setupValidators` (`scripts/build-bundle.mjs:134`). `approval.mjs` reaches users only through `dist/workflow-bundle.md` → `~/.agentsmyth/workflow/validators/`.
- `.github/workflows/ci.yml` runs `npm ci`, then `node scripts/build-bundle.mjs`, then one step per suite.
- Upstream pins and trials recorded in the brief: minisign assets verified with `approval.mjs` `verify`; glow `checksums.txt` cross-checked; Node `proxyEnv` trial.

## Requirement Coverage

| Manifest ID | Covered by phases | Notes |
|---|---|---|
| R1 | 2 (owner), 1, 3 | table in Phase 2; `verifyDigest` in Phase 1; signature test in Phase 3 |
| R2 | 2 (owner), 3 | |
| R3 | 2 (owner), 3 | built-in `proxyEnv` (Q2) |
| R4 | 2 (owner), 3 | archive and binary hash (Q3) |
| R5 | 2 (owner), 3 | |
| R6 | 2 (owner), 3 | |
| R7 | 2 (owner), 3 | |
| RI1 | 4 (owner) | |
| RI2 | 1 (owner), 2, 4 | D1: ship `approval.mjs` in `files` |
| RI3 | 2 (owner), 3 | |
| RI4 | 3 (owner), 5 | live smoke at Test |
| RI5 | 4 (owner) | |
| RI6 | 5 (owner) | |
| RI7 | 3 (owner) | provenance README |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | WP-R29 R6 (Notion, fetched this session): "`glow` on PATH is used if present"; there is no version condition. WP-R28c sets the 2.x condition for minisign only. |
| A2 | evidence-backed | WP-R28 R1: "`--minisign-path` accepts a preinstalled binary", plus WP-R28c's rule that minisign must be 2.x ("a 0.12 binary cannot make or verify SLH-DSA keys"). Falling through to a download would ignore the user's explicit choice. |
| A3 | evidence-backed | WP-R28a `refuse` exits the process (`src/workflow/validators/approval.mjs`). A result-returning core keeps tests in-process, and the wrapper keeps every caller's failure identical. Decision D3. |
| A4 | evidence-backed | WP-R28c spec: "download, verify the checksum" from the pinned release. No mirror is named anywhere in WP-R28 or WP-R29. The test seam is an underscore export, like WP-R28a's `_setRuntimeProbe`. |
| A5 | evidence-backed | WP-R28 Acceptance: "02 Invariants #5 rewritten at ship to list … `~/.agentsmyth/bin`". |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `src/workflow/validators/approval.mjs` | modify | R1, RI2 | add `verifyDigest(pub, sha256, sig)`; `verify` hashes and then delegates |
| `test/run-approval-lib-tests.mjs` | modify | R1 | `verifyDigest` cases |
| `bin/tools.mjs` | new | R1–R7, RI3 | pins, resolution, download, verify, unpack, install, messages |
| `package.json` | modify | RI2, RI5 | `files` += `src/workflow/validators/approval.mjs`; script `tools:test`, `tools:mutation` |
| `test/run-tools-tests.mjs` | new | R1–R7, RI3, RI4 | loopback HTTPS server and CONNECT proxy; archives built at test time |
| `test/mutate-tools.mjs` | new | RI6 | committed hand-mutation harness (OI-124 lesson) |
| `test/fixtures/tools/` | new | R1, RI4, RI7 | `localhost.crt`, `localhost.key` (test-only), three `minisign-2.0.1-*.minisig2`, `README.md` (provenance), `.gitattributes` (`* -text`) |
| `.github/workflows/ci.yml` | modify | RI5 | step `npm run tools:test` |
| `.github/workflows/release.yml` | modify | RI5 | same step |
| `CHANGELOG.md` | modify | R7 | `[Unreleased]` › Added: the pinned downloader |
| `dist/workflow-bundle.md` | regenerate | RI2 | `npm run build` after the `approval.mjs` change; gitignored |

## Source-of-Truth Strategy

- Read: the Notion WP-R28c, WP-R28 and WP-R29 pages. They are already read and cited in the brief.
- Update at Ship, as the user directed for WP-R28a:
  - WP-R28c: status, PR, Notes, and requirement text revised for Q2 (built-in proxy) and Q3 (binary hash).
  - The WP-R29 R6 line, if wording changes.
- No Notion writes before Ship except the Status move to In Progress when Build starts.

## Approach

- **D1 — How the CLI reaches `approval.mjs`.**
  - Add `src/workflow/validators/approval.mjs` to `package.json` `files`. `bin/tools.mjs` then imports `../src/workflow/validators/approval.mjs`. That one path exists both in the source repo and in the installed package, and no build step is involved.
  - Rejected:
    - (a) Copying it into root `validators/`. That needs a build before any dev run, and it also lands in the consumer's `.agentsmyth/validators/`.
    - (b) An esbuild bundle into a committed `bin/tools.mjs`, as `bin/prompts.mjs` is built. That gives a second, generated copy with no staleness check.
    - (c) A dynamic import from `~/.agentsmyth/workflow/validators/`. That depends on `prepare` having run, and on the global install matching the CLI version.
- **D2 — Pins as data, in `bin/tools.mjs`.**
  - The table is frozen and keyed by tool, then by `${platform}-${arch}`. Each entry holds `{ asset, url, sha256, member, binarySha256 }`. glow has no `win32-arm64` entry (Q1).
  - Values are captured in Phase 2 from the downloaded official assets:
    - minisign: archive hashes are taken from assets verified with the release key.
    - glow: `checksums.txt` is cross-checked against GitHub `digest`.
    - Binary hashes come from extracting each pinned member.
  - All 11 entries are filled this way: minisign ×6, glow ×5.
- **D3 — Two layers.**
  - `resolveTool(name, opts, ctx)` returns `{ ok, path, source }` or `{ ok:false, kind:'stop'|'blocked', … }`. `ctx` carries platform, arch, env, binDir, the PATH lookup, the tar command, the transport and the pins. The production `ctx` is built from the real process; tests pass their own.
  - `ensureTool(name, opts)` is the wrapper commands call. It calls `refuse` on failure.
  - Nothing runs at import time (R7).
- **D4 — Download.**
  - `https.get` with `new https.Agent({ proxyEnv: process.env })` (Q2).
  - Redirects are followed manually: at most 5, every hop must be `https:`, and the agent is re-created per host.
  - Timeouts: 15 s to connect and 30 s idle.
  - The body is streamed to a temp file in `binDir` while being hashed.
  - The test seam `_setTransport({ ca, rewrite })` is an underscore export, reachable only by import. No flag or env var reaches it.
- **D5 — Install.**
  - Make a temp dir inside `binDir`, then run `tar -xf <archive> -C <tmp> <member>`. On win32 the command is `${SystemRoot}\System32\tar.exe`; elsewhere `tar` is resolved from PATH, and a missing tar is BLOCKED.
  - Hash the extracted file and compare it with `binarySha256`. A mismatch is a STOP.
  - Then `chmod 0o755` (POSIX only), rename to `binDir/<tool>[.exe]`, and remove the temp dir in `finally`.
  - Renaming over an existing file is atomic on POSIX. On win32, a rename that hits `EPERM`/`EEXIST` re-checks the existing file's hash and accepts it if it matches. Two installs racing each other end with the same verified file.
- **D6 — Version probe.** `minisign -v` is run through `execFileSync` with a 5 s timeout. The output must match `/^minisign 2\./`. glow is not probed (A1).
- **D7 — PATH lookup.** The lookup is hand-written. It walks the `PATH` entries, and on win32 tries each `PATHEXT` extension. No shell is involved.
- **D8 — Messages.**
  - STOP: the tamper subject is the URL or the cached path. Expected and actual SHA-256 are filled in.
  - BLOCKED: the rule line says what failed. The fix line gives the URL, the expected SHA-256 and both alternatives.
  - The unsupported-platform form drops the URL.

## Phases

### Phase 1 - `verifyDigest` and shipping `approval.mjs`

- **Manifest IDs:** R1, RI2
- Touches: `src/workflow/validators/approval.mjs`, `test/run-approval-lib-tests.mjs`, `package.json`.
- Work:
  - Add `verifyDigest`, and make `verify` hash and then delegate to it.
  - Add tests: the official fixture digest verifies; a flipped digest bit fails; the reasons are the same as for `verify`.
  - Add the `files` entry.
  - Run `npm run build`.
- **Exit gate:** `npm run approval-lib:test` exits 0 with the new cases. `npm pack --dry-run` lists `src/workflow/validators/approval.mjs`.

### Phase 2 - Downloader module

- **Manifest IDs:** R1, R2, R3, R4, R5, R6, R7, RI2, RI3
- Touches: `bin/tools.mjs`.
- Work:
  - Write D2–D8.
  - Fill the pin table from the official assets downloaded into the scratchpad. All six minisign entries come from the three archives already verified. For glow, download the five pinned archives and extract each member to hash it.
- **Exit gate:** `node -e "import('./bin/tools.mjs')"` exits 0 (the Phase 3 R7 test proves the import does no network or file activity). A scratch script calling `resolveTool` for every pinned entry against the real files in the scratchpad (with the transport stubbed to serve them) returns `ok` for all 11.

### Phase 3 - Test suite, fixtures and provenance

- **Manifest IDs:** R1, R2, R3, R4, R5, R6, R7, RI3, RI4, RI7
- Touches: `test/run-tools-tests.mjs`, `test/fixtures/tools/`, `test/mutate-tools.mjs`.
- Work:
  - Generate a long-lived self-signed `localhost`/`127.0.0.1` certificate with `openssl`. Commit it as test-only.
  - Copy the three official `.minisig2` files and write the provenance README.
  - The suite builds tiny `.tar.gz`/`.zip` archives at runtime with the system tar, using a script stub as the "binary".
  - The suite covers every acceptance case in R1–R7, RI3 and RI4, including tampering with both tools, proxy and NO_PROXY, the redirect rules, the timeout, a missing tar, an unsupported platform, a 0.12 stub on PATH, and a cached-binary tamper.
  - Write the mutation harness. It copies `bin/tools.mjs` to a scratch directory, applies each mutant, and runs the suite through a `TOOLS_LIB` path override, as WP-R28a did with `APPROVAL_LIB`.
- **Exit gate:** `node test/run-tools-tests.mjs` exits 0 and prints its count. `node test/mutate-tools.mjs` reports 0 survivors. Every value in the README matches the table (a suite check).

### Phase 4 - Wiring

- **Manifest IDs:** RI1, RI2, RI5
- Touches: `package.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `CHANGELOG.md`.
- Work: add the `tools:test` and `tools:mutation` scripts, add a CI step for `tools:test` in both workflows, and add the changelog entry.
- **Exit gate:** `npm run conformance:test` exits 0. `git diff release/2.0.0 -- package.json` shows no `dependencies` change.

### Phase 5 - Full verification

- **Manifest IDs:** RI4, RI6
- Touches: `workflow/artifacts/tasks/wp-r28c-tool-downloader-v1.md`.
- Work:
  - Run `build`, `validate`, `violations:test`, `conformance:test`, `approval-lib:test`, `tools:test`, `consumer-sweep:test`, `finding-closure:test` and the mutation harness.
  - Run the live smoke (RI4) with an empty temp `binDir`: real downloads for the host platform, for both tools, plus one run through a local CONNECT proxy.
- **Exit gate:** every command exits 0, and the output is recorded in the task artifact.

## Dependency Order

1 → 2 → 3 → 4 → 5. Phase 2 needs `verifyDigest` only for the Phase 3 test, but the order keeps `approval.mjs` settled before anything imports it.

## Branch Strategy

- All work happens on `feat/wp-r28c-tool-downloader`, cut from `release/2.0.0` at `9f426a8`.
- Every phase artifact, Reflect included, is committed on this branch before the merge into `release/2.0.0` by PR.
- Commits: (Phase 1), (Phases 2+3), (Phase 4), then the lifecycle artifacts, each with the Co-Authored-By trailer.
- Nothing is committed or pushed without the user's say-so.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| Git Bash GNU tar can't read `.zip` | high on Windows | download path broken on Windows | System32 `tar.exe` on win32 (D5); unit test on the command built | agent | RI3, R5 |
| Node `proxyEnv` behaviour changes within 24.x (Stability 1.1) | low | proxy users blocked | suite pins CONNECT, lowercase var and NO_PROXY behaviour; CI on Node 24 latest catches drift | agent | R3 |
| Redirect to non-HTTPS or a foreign host | low | downgrade | refuse non-`https:` hops; the hash check is the final guard | agent | R3, R4 |
| Racing installs leave a partial binary | low | corrupted tool | temp dir in the same filesystem plus atomic rename; binary hash checked before and after (D5) | agent | R5 |
| Shipping `src/workflow/validators/approval.mjs` drifts from the bundled copy | low | two versions in one install | both come from the same source file in the same package build; the version stamp check exists already | agent | RI2 |
| Test certificate is mistaken for a real one | low | confusion | README and file header say test-only; it is only for `localhost`/`127.0.0.1` | agent | RI4 |
| No native Windows run | high | Windows-only bug slips | unit tests on the win32 code paths; recorded as a Test gap; CI is ubuntu-only | user / agent | RI3 |
| Live downloads unavailable at Test | low | RI4 smoke missing | record as a skipped check with risk; the suite does not need the network | agent | RI4 |

## Verification Plan

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | `tools:test` table-shape and minisign-signature cases; README/table match | 3 | |
| R2 | `tools:test` resolution-order cases | 3 | |
| R3 | `tools:test` redirect, proxy, NO_PROXY and timeout cases | 3 | |
| R4 | `tools:test` tampered minisign and glow archives, cached-binary tamper | 3 | |
| R5 | `tools:test` tar.gz and zip installs, missing tar, concurrent install | 3 | |
| R6 | `tools:test` unreachable, 404 and unsupported-platform messages | 3 | |
| R7 | `tools:test` import-is-inert case; `npm pack --dry-run` lists `bin/tools.mjs` | 3 | |
| RI1 | `git diff` on `package.json` | 4 | |
| RI2 | source grep for the STOP literal; `npm pack --dry-run` | 4 | |
| RI3 | `tools:test` win32 command and name cases | 3 | native Windows is a Test gap |
| RI4 | suite passes on loopback only; live smoke output in the task and verify artifacts | 5 | |
| RI5 | `conformance:test`; CI step present and green | 4 | CI evidenced at Ship |
| RI6 | full suite run plus the mutation harness, 0 survivors | 5 | |
| RI7 | README values equal the table (suite check) | 3 | |

## Architecture Notes

- role: Principal Engineer
- decision: D1 ships the one source file `approval.mjs` in the package rather than building a copy. It is the smallest change that keeps a single source of truth and needs no build before a dev run.
- decision: D3 separates the logic, which returns results, from the refusal, which exits. That lets most tests run in-process, and child processes are kept for exit codes only.
- constraint: zero dependencies. The system tar and the Node built-ins are the whole toolset.
- tradeoff: a hand-written PATH lookup instead of `which`/`where`. It is a little more code, but it doesn't vary by platform and spawns no shell.
- tradeoff: the archives used in tests are built at runtime rather than committed. That keeps binaries out of the repo, at the cost of needing a system tar for the tests, which CI has.
- downstream:
  - WP-R28d parses `--minisign-path` and calls `ensureTool('minisign', { pathOverride })`.
  - WP-R29d does the same for glow, handling `blocked` with its fallback.
  - Review should focus on D4's redirect handling and D5's rename semantics.

## Open Questions

none

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words (verbatim, this turn): "Plan approved, continue to build"

## Exit Gate

- [x] Every active R and RI mapped to a phase.
- [x] Every phase has a binary exit gate.
- [x] Verification plan covers every R and RI.
- [x] User approved or waiver recorded.
