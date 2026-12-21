---
slug: wp-r28c-tool-downloader
version: 1
artifact: task
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/plans/wp-r28c-tool-downloader-v1.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R28c shared pinned tool downloader - Task

## Active Phase

- Phase: Phase 5 - Full verification
- Manifest IDs: RI4, RI6
- Exit gate: every command exits 0, and the output is recorded below.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - verifyDigest and shipping approval.mjs | done | R1, RI2 |
| Phase 2 - Downloader module | done | R1, R2, R3, R4, R5, R6, R7, RI2, RI3 |
| Phase 3 - Test suite, fixtures and provenance | done | R1, R2, R3, R4, R5, R6, R7, RI3, RI4, RI7 |
| Phase 4 - Wiring | done | RI1, RI2, RI5 |
| Phase 5 - Full verification | done | RI4, RI6 |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | `feat/wp-r28c-tool-downloader` (from `release/2.0.0` @ `9f426a8`) | `?? workflow/artifacts/{briefs,plans}/wp-r28c-tool-downloader-v1.md` | Only this chain's own artifacts. The branch was created before the brief was written. Its upstream is `origin/release/2.0.0` (created with `-b … origin/release/2.0.0`), so the first push must name the branch explicitly. |

## Scope

- In scope: every file in the plan's Repo Impact Map.
- Out of scope: `bin/agentsmyth.mjs` (no command wiring; WP-R28d), every `check-*.mjs`, `lib.mjs`, adapters, Notion beyond the Status move (Ship).

## Changed Files

- `src/workflow/validators/approval.mjs` — new export `verifyDigest(pub, sha256, sig)`; `verify` hashes the bytes and delegates to it; new failure reason `malformed-digest` — IDs: R1, RI2
- `test/run-approval-lib-tests.mjs` — 9 `VD-*` checks (hex, bytes, upper-case, flipped bit, four malformed digests, same reasons as `verify`) — IDs: R1
- `package.json` — `files` += `src/workflow/validators/approval.mjs`; scripts `tools:test`, `tools:mutation` — IDs: RI2, RI5
- `bin/tools.mjs` (new) — pinned table (11 entries), PATH lookup, version probe, tar command, download with redirects/proxy/timeout, install, `resolveTool`, `ensureTool` — IDs: R1, R2, R3, R4, R5, R6, R7, RI2, RI3
- `test/run-tools-tests.mjs` (new) — 92 checks on loopback only — IDs: R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI7
- `test/mutate-tools.mjs` (new) — committed hand-mutation harness, 55 mutants — IDs: RI6
- `test/fixtures/tools/` (new) — `localhost.crt`/`localhost.key` (test-only), three official `minisign-2.0.1-*.minisig2`, `README.md` (provenance and the pinned table), `.gitattributes` (`* -text`) — IDs: R1, RI4, RI7
- `.github/workflows/ci.yml` — step `npm run tools:test` — IDs: RI5
- `.github/workflows/release.yml` — `npm run tools:test` in Verify — IDs: RI5
- `CHANGELOG.md` — `[Unreleased]` › Added: the pinned downloader — IDs: R7

## Implementation Log

- **Phase 1.** `verifyDigest` takes a 32-byte Buffer or 64 hex characters (any case). `verify` is now a one-line wrapper around it, so both share one verification path. `npm pack --dry-run` lists `src/workflow/validators/approval.mjs` (19.6 kB).
- **Phase 2, pins.**
  - The remaining glow archives were downloaded into the scratchpad, and every pinned member was extracted with `tar -xf <archive> -C <dir> <member>` and hashed (scratchpad `r28c/pins.sh` → `pins.txt`).
  - glow archive hashes equal `checksums.txt`. minisign archive hashes are the ones verified against the release key in Think.
  - The macOS minisign binary hash `f0bf67c9…a4d8` equals the one recorded in `test/fixtures/approval-lib/README.md`.
- **Phase 2, deviation from the plan (D5).** The install directory is versioned: `~/.agentsmyth/bin/<tool>-<version>/<tool>[.exe]`. With a flat `~/.agentsmyth/bin/<tool>`, a later agentsmyth that pins a newer release would find the older, legitimately different binary, and Q3's re-check would report it as tampering. The spec's "unpack to `~/.agentsmyth/bin`" still holds.
- **Phase 2, deviation from the plan (D4).** No `_setTransport` seam was needed. `resolveTool` and `ensureTool` take a context argument (`ca`, `tar`, `timeoutMs`, `pins`, `binDir`, `env`, platform/arch), which only importing code can pass. No flag or environment variable reaches it, as the brief requires.
- **Phase 2, other decisions.**
  - The final rename was moved into `installBinary`, so its Windows race fallback can be tested directly.
  - `findOnPath` joins paths with the host's separator. `platform` only picks the PATH separator and PATHEXT, which is the same platform outside the suite.
- **Phase 2 exit gate.** Scratchpad `r28c/phase2-gate.mjs` served the eleven real official archives from a local HTTPS server and resolved every pinned entry: `11/11 pinned entries installed from the official archives`, exit 0. `node -e "import('./bin/tools.mjs')"` printed `import ok`.
- **Phase 3.**
  - Certificate made with `openssl` (prime256v1, 100 years, SAN `localhost`/`127.0.0.1`).
  - The suite builds archives at run time (plus an AppleDouble-style junk file next to each member).
  - First run: 77/77. The `R7-ships` check was then rebased on `npm pack --dry-run --json`, because the git-tracked form failed against the harness's copy.
  - The first mutation pass left five survivors (42/47 killed). Each was a real gap in the tests:
    - a sixth redirect was not tested;
    - the non-executable check was masked by minisign's version probe, so a glow case was added;
    - tar's arguments were not observed, so a recording tar wrapper was added;
    - the member-existence guard was unreachable with a real tar, so a tar that exits 0 was added;
    - the import probe reported before deferred work could run, so it now waits 200 ms, and a deferred-side-effect mutant was added.
  - Final: 84/84, and 48 of 48 mutants killed.
- **Phase 4.** Scripts, both workflows and the changelog. `conformance:test` 57/57.
- **Phase 5.** The full suite list and the live smoke test, below.
- **Review fix pass (2026-12-21), for review F1 and F2.**
  - F1: `mkdtempSync` now sits inside the `bin-dir` check. `installBinary` creates its directory inside its try, and its race fallback uses `hasHash`, which returns false instead of throwing. A non-file at the install path is BLOCKED `cache-unreadable`, not STOP.
  - F2: `--<tool>-path` and PATH hits are returned through `resolve()`.
  - Eight checks added: `R2-flag-absolute`, `R2-path-absolute`, `R5-bin-dir-read-only` (+ `-exit-2`), `R5-cache-unreadable` (+ `-exit-2`), `R5-version-dir-is-file`, `R5-install-onto-directory`.
  - Seven mutants added, one reverting each fix, and the two rename-race mutants retargeted at `hasHash`. Result: 92/92, and 55 of 55 mutants killed.

## Verification Items

| Item | Manifest IDs | Result | Evidence |
|---|---|---|---|
| Pins well formed, platform sets per Q1, frozen | R1 | pass | `R1-shape`, `R1-*-platforms`, `R1-frozen` |
| Pinned minisign hashes are what the release key signed (Q4) | R1 | pass | `R1-signed-*` (3 assets, key id `EC397B3FC88C4E9D`, trusted comment names the asset) |
| Flag → PATH → cache → download order; 0.12 skipped; flag BLOCKED when wrong | R2 | pass | `R2-*` (11 checks) |
| Redirects (≤5, https only, relative), proxy CONNECT per hop, lower-case var, NO_PROXY forms, timeouts, non-2xx | R3 | pass | `R3-*` (16 checks) |
| Tampered minisign and glow archives, member mismatch, cached-binary change: STOP, exit 3, nothing left | R4 | pass | `R4-*` (10 checks) |
| tar.gz and zip install, member-only, mode, no tar, unpack failure, concurrent install, rename race | R5 | pass | `R5-*` (16 checks; zip only where the host tar is bsdtar) |
| BLOCKED messages: URL, SHA-256, both alternatives; no URL for an unpinned platform; exit 2 | R6 | pass | `R6-*` (6 checks) |
| Import is inert; default context; npm publishes the module and approval.mjs | R7 | pass | `R7-*` (3 checks) |
| No runtime dependencies | RI1 | pass | `RI1-no-deps`; `git diff release/2.0.0 -- package.json` shows `files` and `scripts` only |
| Refusal text only from approval.mjs | RI2 | pass | `RI2-*` (3 checks) |
| Windows: `.exe`, System32 tar.exe, PATHEXT and `;`, aarch64 member, no chmod | RI3 | pass | `RI3-*` (9 checks); no native Windows run |
| Suite on loopback only; live smoke | RI4 | pass | suite URLs all `127.0.0.1`; live smoke below |
| Suite wired into CI and release | RI5 | pass | `conformance:test` 57/57; workflow diffs |
| Full suites and mutation pass | RI6 | pass | Command Results |
| Provenance README matches the table | RI7 | pass | `RI7-readme-matches` |

## Command Results

| Command | Outcome | Evidence |
|---|---|---|
| `npm run approval-lib:test` | pass | `100/100 approval-library checks passed` |
| `npm pack --dry-run` | pass | lists `src/workflow/validators/approval.mjs` (19.6 kB) and `bin/tools.mjs` |
| scratch `phase2-gate.mjs` (real official archives, local HTTPS) | pass | `11/11 pinned entries installed from the official archives` |
| `npm run tools:test` | pass | `92/92 tool-downloader checks passed` (after the review fix pass; 84/84 before it) |
| `npm run tools:mutation` | pass | `mutate-tools: 55 mutants, 55 killed, 0 survived` (after the review fix pass; 48/48 before it) |
| `npm run build` | pass | `build-bundle: ok`, `copied bin/prompts.mjs` |
| `npm run validate` | pass | exit 0; `render-adapters: adapter shims are current` |
| `npm run violations:test` | pass | `123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run conformance:test` | pass | `57/57 conformance checks passed` |
| `npm run consumer-sweep:test` | pass | `consumer-sweep: 10 passed, 0 failed` |
| `npm run finding-closure:test` | pass | `53/53 finding-closure clauses verified` |
| other `:test` scripts | pass | setup-checks 24/24, setup-refs 5/5, root-resolution 24/24, init-prepare-interop 61/61, upgrade-path 178 passed / 0 failed / 1 platform skip, path-containment 21/21, checkpoint-approval 13/13, tuning-merge 18/18, commit-coverage 8/8, domain-placeholders 5/5, setup-validator-definitions-root 3/3, agents-md 33/33 |
| live smoke (scratch `live-smoke.mjs`, real GitHub, empty temp binDir, darwin-arm64) | pass | direct: minisign `ok download … -> "minisign 2.0.1"`, glow `ok download … -> "glow version 3.0.0 (add5e7a)"`; via a local CONNECT proxy: both ok, CONNECTs `github.com:443, release-assets.githubusercontent.com:443`; every second call `cache` |

## Dispatch Log

none. Single agent.

## Architecture Notes

- role: Senior Engineer
- decision: a versioned install directory (`<tool>-<version>/`), so a future pin bump never looks like tampering (see Implementation Log).
- decision: the test context is a function argument, not a module-level seam. Same isolation, less state, and nothing outside an importing caller can set it.
- decision: a tamper STOP uses the default `human-approval-only` rule. A substituted minisign or glow sits inside the human approval path (it signs or renders what the human approves), so that is the rule being bypassed. No new rules.md rule was added.
- constraint: the read-only-directory test for the rename race assumes the suite does not run as root (root ignores directory permissions). GitHub's runners run as `runner`.
- tradeoff: `.zip` install is tested only where the host tar is bsdtar (macOS here; Windows in practice). Linux CI's GNU tar cannot read `.zip`, and no Linux pin uses one. The suite prints `[SKIP]` there.
- downstream:
  - Review should focus on `download` (redirect handling and per-hop agents) and `installBinary`.
  - WP-R28d calls `ensureTool('minisign', { pathOverride })` after parsing `--minisign-path`.
  - WP-R29d does the same for glow, and should call `resolveTool` instead when it wants its own fallback rather than a refusal.

## Blockers

none

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | done | 2026-12-20 | approval-lib 100/100; pack lists approval.mjs |
| Phase 2 | done | 2026-12-20 | 11/11 real archives install; versioned install dir |
| Phase 3 | done | 2026-12-20 | 84/84; 48/48 mutants killed after five test gaps were closed |
| Phase 4 | done | 2026-12-20 | conformance 57/57 |
| Phase 5 | done | 2026-12-20 | all suites green; live smoke direct and via proxy |
| Review fix pass | done | 2026-12-21 | F1, F2 fixed; 92/92; 55/55 mutants killed; every `:test` script, build and validate exit 0 |
