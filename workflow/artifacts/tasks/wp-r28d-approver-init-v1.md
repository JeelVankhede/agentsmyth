---
slug: wp-r28d-approver-init
version: 1
artifact: task
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r28d-approver-init-v1.md
  - workflow/artifacts/plans/wp-r28d-approver-init-v1.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R28d approver init: the approver key and trust root - Task

## Active Phase

- Phase: Phase 5 - Verification (Build's full run)
- Manifest IDs: RI6
- RI8 (push at Test) and RI9 (live run) are Test-owned and run in that phase. RI10 is Ship's.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| 1 - Shared formats and key inspection | done | RI11, R5, R8 |
| 2 - The command | done | R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI7 |
| 3 - Double, fixtures, suite and harness | done | R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI4, RI7, RI11 |
| 4 - Wiring | done | RI1, RI5 |
| 5 - Verification | Build run done; Test runs RI8 and RI9 | RI6, RI8, RI9 |
| 6 - Ship and Reflect | pending | RI10 |

## Branch / Repo Status

- Branch `feat/wp-r28d-approver-init`, cut from `release/2.0.0` at `2f81e8d`.
- Nothing committed or pushed yet. Commits wait for the user's approval.

## Scope

All of the plan's Repo Impact Map, nothing outside it. No runtime dependency added (RI1).

## Changed Files

- `src/workflow/validators/approval.mjs` — new exports: `APPROVERS_FILE`, `APPROVERS_VERSION`, `APPROVERS_RECORD_KIND`, `approverNameProblem`, `serializeApprovers`, `parseApprovers`, `serializeApproversRecord`, `parseApproversRecord`, `inspectSecretKey`, `scryptParams`, `secretKeyHasEmptyPassphrase`, `KDF_OPSLIMIT_MAX`, `KDF_MEMLIMIT_MAX`; imports `scryptSync` — IDs: RI11, R5, R7, R8
- `test/run-approval-lib-tests.mjs` — 44 `D-*` checks on the new exports, against real 2.0.1 keys — IDs: RI11, R5, R7, R8
- `bin/approver.mjs` (new) — `parseArgs`, `defaultContext`, `approverInit`, `main`, `INTERACTIVE_STDIO`, `USAGE` — IDs: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI7
- `bin/agentsmyth.mjs` — `approver` dispatch before `check`; two help lines — IDs: R12
- `test/run-approver-tests.mjs` (new) — 95 checks; real git in temp repos, the minisign double, child processes for exit codes — IDs: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI4, RI7
- `test/mutate-approver.mjs` (new) — committed hand-mutation harness: 40 mutants on `bin/approver.mjs`, 13 on the new `approval.mjs` code — IDs: RI6
- `test/fixtures/approver/` (new) — `minisign-double.mjs`; `live-pty.exp` (manual live run); `real/` with keys and a signed `approvers.yaml` made by the real minisign 2.0.1, `README.md` (provenance, regeneration, how the double differs) and `.gitattributes` (`* -text`) — IDs: RI4, RI9, R5, R8
- `package.json` — scripts `approver:test`, `approver:mutation` — IDs: RI5
- `.github/workflows/ci.yml` — step `npm run approver:test` — IDs: RI5
- `.github/workflows/release.yml` — `npm run approver:test` in Verify — IDs: RI5
- `CHANGELOG.md` — `[Unreleased]` › Added: `agentsmyth approver init` — IDs: R12

## Implementation Log

- **Phase 1.**
  - Wrote the approvers file and record helpers, and the secret-key inspection, in `approval.mjs` (plan D3).
  - Generated the four real-binary key fixtures with minisign 2.0.1, installed by WP-R28c's `resolveTool`.
  - The empty-passphrase check gives `empty: true` for `empty.key` and `false` for `pass.key`, about 1.4 s each.
  - `approval-lib:test`: 144/144.
- **Phase 2.**
  - Wrote `bin/approver.mjs` (plan D1, D2, D4, D5, D6, D8) and the dispatch.
  - Exit gate, from the real CLI:
    - `approver init </dev/null | cat` → exit 3 with the STOP text naming `agentsmyth approver init`;
    - `approver` → exit 1 with usage;
    - `help` lists `approver init`.
- **Phase 3.**
  - Wrote the double (plan D7).
  - Signed `real/approvers.yaml` with the real binary. It verifies with `approval.mjs` `verify`, and the record parses (`verify true 54D4DD496680D641 true`).
  - The suite passed 93/94 on its first run. The one failure was the test's own regex: `\binput:` matched readline's `createInterface({ input })`. It was narrowed to `input` passed to a spawn.
  - Writing the mutation harness surfaced three test gaps, fixed before the harness ran:
    - `R10-untracked` and `R7-no-name` asserted only the subject or fix, so a later parse failure or a name-problem refusal would also have passed them. Both now assert the rule.
    - Nothing exercised the re-check of the staged set before the commit. `R9-staged-set-rechecked` stages a file during `git add`.
  - Final count: 95/95.
- **Phase 4.**
  - Scripts, CI and release steps, and the changelog entry.
  - `conformance:test` failed once on `shipped-neutrality`: a comment in `approval.mjs` named WP-R28d and WP-R28e. The comment was reworded, and the same kind of reference was removed from `bin/approver.mjs`. Now 57/57.
- **Phase 5.** Full run below.

## Deviations From Plan

- **Step order (plan D5, brief A5):** the existing-list check runs before the staged-files and name checks, not after them. A repo that is already set up now reports "already set up" (exit 0) even with unrelated files staged, which the old order would have turned into a BLOCKED. Defended by `R10-set-up-ignores-staged`.
- **R10's message:** `formatRefusal` appends the subject, so the first line reads `BLOCKED: this repo already has an approver; 2.0.0 supports one approver per repo (workflow/approvers.yaml)`. The spec's text is the exact prefix (`R10-different-key`).
- **Fixture location:** the plan named `test/fixtures/approver/real/` and `live-pty.exp` as planned. The `expect` script moved from `test/manual/` to `test/fixtures/approver/` during Plan, for the scope-fence check.
- **POSIX-only suite:** `approver:test` skips on Windows. The double is an executable script and the gate test uses a shell shim. Windows code paths are covered by the stubbed-`win32` checks on POSIX (RI7; OI-125 tracks native Windows CI).

## Verification Items

| Manifest ID | Evidence | Result |
|---|---|---|
| R1 | `R1-no-tty-stdin`, `R1-no-tty-stdout`, `R1-nothing-touched-*`, `R1-cli-exit-3`, `R1-cli-nothing-touched` | pass |
| R2 | `R2-resolved-once`, `R2-R10-no-tool`, `R2-tool-refusal-propagates`, `R2-production-uses-ensureTool`, `R2-non-2x-blocked` | pass |
| R3 | `R3-key-files`, `R3-key-mode`, `R3-tighten-key`, `R3-tighten-dir`, `R3-home-inside-repo`, `R3-home-inside-repo-symlink` | pass |
| R4 | `R4-create`, `R4-generate-args`, `R4-reuse-second-repo`, `R4-several-keys`, `R4-unknown-key`, `R4-R5-key-flag-real-key`, `R4-missing-pub`, `R4-pub-id-mismatch`, `R4-generate-fails-no-leftovers` | pass |
| R5 | `R5-empty-passphrase`, `R5-unencrypted`, `R5-ed25519`, `R5-check-cannot-run`; `D-R5-*` in `approval-lib:test` | pass |
| R6 | `R6-prompted`, `R6-mismatch-aborts`, `R6-new-key-kept`, `R6-case-and-space` | pass |
| R7 | `R7-flag-wins`, `R7-no-name`, `R7-control-char`; `D-R7-*` | pass |
| R8 | `R8-approvers-shape`, `R8-lf-endings`, `R8-signature-verifies`, `R8-record`, `R8-sign-args`, `R8-generate-fails`, `R8-sign-fails`, `R8-signed-by-other-key`, `R8-file-changed-while-signing` | pass |
| R9 | `R9-commit-contents`, `R9-clean-after`, `R9-never-pushes`, `R9-other-staged`, `R9-commit-fails-*`, `R9-staged-set-rechecked`, `R9-agentsmyth-gate-passes`, `R9-A3-*` | pass |
| R10 | `R10-already-set-up`, `R10-set-up-ignores-staged`, `R10-different-key`, `R10-modified`, `R10-untracked`, `R10-signature-only`, `R10-unparseable` | pass |
| R11 | `R11-message` | pass |
| R12 | `R12-*` (13 checks) | pass |
| RI1 | `git diff release/2.0.0 -- package.json`: only two `scripts` lines added | pass |
| RI2 | `RI2-no-copied-refusal-text` | pass |
| RI3 | `RI3-inherit-constant`, `RI3-no-stdin-write`, `RI3-passphrase-not-in-argv` | pass; live run at Test |
| RI4 | `RI4-*` (11 checks) | pass |
| RI5 | `conformance:test` 57/57; CI step present | pass; CI evidence at Test |
| RI6 | full run below; `approver:mutation` 53/53 killed | pass |
| RI7 | `RI7-win32-no-chmod`, `RI7-win32-happy-path` | pass (stubbed) |
| RI8 | Test-owned | pending |
| RI9 | Test-owned (`live-pty.exp`) | pending |
| RI10 | Ship-owned | pending |
| RI11 | `D-RI11-*` (24 checks) | pass |

## Command Results

Run on `feat/wp-r28d-approver-init` (uncommitted working tree), macOS, Node v24.11.0:

| Command | Exit | Result |
|---|---|---|
| `npm run build` | 0 | `build-bundle: ok` |
| `npm run validate` | 0 | ends `validate-example: ok` |
| `npm run violations:test` | 0 | `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run conformance:test` | 0 | `57/57 conformance checks passed` |
| `npm run approval-lib:test` | 0 | `144/144 approval-library checks passed` |
| `npm run tools:test` | 0 | `93/93 tool-downloader checks passed` |
| `npm run approver:test` | 0 | `95/95 approver checks passed` |
| `npm run consumer-sweep:test` | 0 | `consumer-sweep: 10 passed, 0 failed` |
| `npm run finding-closure:test` | 0 | all `[ OK ]` |
| `npm run commit-coverage:test` | 0 | `8 passed, 0 failed` |
| `npm pack --dry-run` | 0 | lists `bin/approver.mjs` and `src/workflow/validators/approval.mjs`; no test fixtures |
| `npm run approver:mutation` | 0 | `mutate-approver: 53 mutants, 53 killed, 0 survived` (40 on `bin/approver.mjs`, 13 on `approval.mjs`). Run on the sources before the two comment-only neutrality edits, which no mutant touches. Test re-runs it on the committed tree. |
| `npm run tools:mutation` | 0 | `mutate-tools: 55 mutants, 55 killed, 0 survived` (regression; `bin/tools.mjs` unchanged) |

## Dispatch Log

None. Single agent.

## Architecture Notes

- role: Engineer
- decision: production resolves minisign with `ensureTool('minisign', { pathOverride })`, as the user asked. Tests inject a resolver through the context; no flag or environment variable reaches it.
- decision: the trust-root formats live in `approval.mjs`, line-based and independent of the YAML parser, so WP-R28e reads exactly what init wrote.
- constraint: Node has no BLAKE2b-256, so the double's key checksum is SHA-256 and the empty-passphrase check compares the decrypted key id and public key instead. Recorded in the double's header and the fixtures README.
- tradeoff: the suite is POSIX-only; Windows logic is covered by stubbed-platform checks.
- downstream:
  - Review focus: D5 cleanup after every write; containment with symlinks; tracked-state logic in D6; any path by which a passphrase could reach agentsmyth.
  - Test: push and CI (RI8); `expect test/fixtures/approver/live-pty.exp <minisign>` (RI9).

## User Approvals

- Commit (2026-12-22), the user's own words: "Yes, commit them and continue to review". It covered the five commits proposed: `feat(approval)`, `feat(approver)`, `test(approver)`, `ci(approver)`, `chore(lifecycle)`.

## Blockers

none

## Phase Completion Log

- Phase 1: `approval-lib:test` 144/144 including `D-*` on real 2.0.1 keys.
- Phase 2: CLI exits 3 / 1 / help as gated.
- Phase 3: `approver:test` 95/95; `approver:mutation` 53 killed, 0 survived.
- Phase 5 (Build run): every command in Command Results exits 0.
- Phase 4: `conformance:test` 57/57; no `dependencies` change.
