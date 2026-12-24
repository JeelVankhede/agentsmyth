---
slug: wp-r28e-trust-check
version: 1
artifact: task
status: in-progress
created: 2026-12-24
updated: 2026-12-24
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
  - workflow/artifacts/plans/wp-r28e-trust-check-v1.md
orchestration:
  phase: build
  status: in-progress
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R28e trust check from git history - Task

## Active Phase

- Phase: Phase 4 - Shipping, CI and mutation harness
- Manifest IDs: RI3, RI4, RI5, RI7
- Exit gate: `npm run build` succeeds; `validators/trust-root.mjs` and `validators/approval.mjs` exist; `conformance:test` and `consumer-sweep:test` exit 0; harness kill count recorded with every survivor explained.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Trust-root module and its suite | complete | R3, R4, R5, R6, R7, R8, R10, RI2, RI8 |
| Phase 2 - Gate wiring | complete | R1, R2, R9 |
| Phase 3 - Re-key the suites the switch breaks | complete | RI6 |
| Phase 4 - Shipping, CI and mutation harness | active | RI3, RI4, RI5, RI7 |
| Phase 5 - Full verification run | pending | RI1, RI6 |
| Phase 6 - Test, Ship and Reflect | not Build-owned | RI9, RI10 |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | `feat/wp-r28e-trust-check` | `## feat/wp-r28e-trust-check` (clean after `7e3f07a`, the Think and Plan artifacts) | no unrelated changes |

## Scope

- In scope (Phase 4): `scripts/build-bundle.mjs`, `package.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `test/mutate-trust-root.mjs`, `test/run-mutation-audit.mjs`, `test/mutation-baseline.json`.
- In scope (Phase 3, done): `test/run-checkpoint-approval-tests.mjs`, `test/fixtures/keyed-repo.mjs`, plus any suite the full run shows failing for this reason (listed below).
- In scope (Phase 2, done): `src/workflow/validators/check-lifecycle.mjs`, `src/workflow/validators/check-config.mjs`, `bin/agentsmyth.mjs`, `test/run-trust-root-tests.mjs`.
- In scope (Phase 1, done): `src/workflow/validators/trust-root.mjs` (new), `src/workflow/validators/approval.mjs` (export one normalised-hash helper only), `test/run-trust-root-tests.mjs` (new), `test/fixtures/keyed-repo.mjs` (new).
- Out of scope (Phase 1): gate call sites, CLI, build script, CI, other suites (Phases 2 to 4).

## Changed Files

- `src/workflow/validators/trust-root.mjs` — new: `verifyTrustRoot`, `gitRunner`, `trustRootLine`, `enforceTrustRoot`, `NO_KEY_REFUSAL` — IDs: R1, R3, R4, R5, R6, R7, R8, R10, RI2, RI8
- `src/workflow/validators/approval.mjs` — export `normalizedBytes` (LF, BOM stripped, nothing removed); no other change — IDs: RI2, RI8
- `test/fixtures/keyed-repo.mjs` — new: isolated temp repos, keys and signatures through the minisign double — IDs: RI4, RI6
- `test/run-trust-root-tests.mjs` — new: 41 checks for Phase 1, then 11 gate checks in Phase 2 (52 total) — IDs: RI4, R1, R2, R3–R10, RI2, RI8
- `src/workflow/validators/check-lifecycle.mjs` — calls `enforceTrustRoot` once at entry, before both modes; `requireCheckpointApproval` refuses `NO_KEY_REFUSAL` when the repo is keyless and a checkpoint is declared — IDs: R1, R2, R9
- `src/workflow/validators/check-config.mjs` — calls `enforceTrustRoot` before the config loop — IDs: R1, R9
- `test/run-checkpoint-approval-tests.mjs` — Phase 3: `runGate` copies each fixture into `workflow/` of a keyed temp repo (via `keyed-repo.mjs`) instead of running against this repo's keyless root; every case id and expectation kept; one case added (`no-approver-key`: the `valid` fixture in a keyless repo exits 2 with the init fix) — IDs: RI6, R2
- `test/run-conformance-tests.mjs` — Phase 3: `trust-root.mjs` added to `NOT_A_CHECK` beside `approval.mjs` (a library, not a check, so `every-validator-wired` must not demand it in validate-template) — IDs: RI6
- `src/workflow/validators/trust-root.mjs` — Phase 3: comment reworded to drop an internal tracker id, which `shipped-neutrality` forbids in shipped `src/` (comment-only) — IDs: RI6
- `src/workflow/validators/check-config.mjs` — Phase 3: comment reworded to drop an internal tracker id, which `shipped-neutrality` forbids in shipped `src/` (comment-only) — IDs: RI6
- `src/workflow/validators/check-lifecycle.mjs` — Phase 3: comment reworded to drop an internal tracker id, which `shipped-neutrality` forbids in shipped `src/` (comment-only) — IDs: RI6
- `bin/agentsmyth.mjs` — `check` keeps exit 3 or 2 from check-lifecycle or check-config (3 wins over 2) instead of folding them into 1 — IDs: R1

## Implementation Log

### Phase 1

- D1 as planned, with one change to step 6 found before coding. A strict "check against the first parent" rule STOPs the usual flow of running `approver init` on a feature branch and merging with `--no-ff`: the merge's first parent has no list. The walk instead keeps every verified version by content (list and signature, LF-normalised). A commit whose files match a verified version is that version. Any other change must be signed by a key in its first parent's verified version. A list appearing where the first parent has none, other than at the root, is still STOP. Defended by `R5-root-on-branch` (passes) and `R7-two-roots` (STOP).
- `verifyTrustRoot` returns a result instead of exiting, so the walk is tested in-process. `enforceTrustRoot` is the gate side: it refuses (exit 3 or 2) or prints the line. The plan's "exits through refuse()" now lives there.
- Missing objects: `blobAt` uses `ls-tree` then `cat-file`, so "path absent at this commit" and "object not in this clone" are told apart. The latter is BLOCKED with the shallow text, for partial clones (risk register row 6).
- Ed25519: `parseApprovers` reports an Ed25519 `public_key` as `malformed-approvers`. The version check re-reads that line with `parsePublicKey`, so it is BLOCKED rather than STOP.
- R2/R4 text: `formatRefusal`'s blocked form gives `BLOCKED: shallow clone, trust root not in history (workflow/approvers.yaml)` and `Fix: git fetch --unshallow` on the next line. That is the deviation D5 anticipated, recorded here and for Notion at Ship.

### Phase 2

- D5 and D6 as planned. Both gates call `enforceTrustRoot({ root: repoRoot })`: on a refusal nothing of their own is printed first (`R1-tamper-*` asserts empty stdout).
- The keyless BLOCK sits at the top of `requireCheckpointApproval`, after the `none` early return, so it fires exactly where a checkpoint is declared. As built, its text is `BLOCKED: no approver key in this repo (workflow/approvers.yaml)` / `Fix: agentsmyth approver init` (the formatRefusal deviation from Phase 1).
- `npm run build` writes only untracked output. Until Phase 4 adds `trust-root.mjs` and `approval.mjs` to `setupValidators`, the local `validators/check-config.mjs` cannot resolve its new import. Phase 4's exit gate checks both files exist.

### Phase 3

- Ran the four suites after Phase 2. Three failures, from three different causes:
  - `checkpoint-approval` (3 GAPs: `valid`, `not-approved`, `placeholder-evidence`): the predicted keyless BLOCK, since its gate ran against this repo's own root. Moved to keyed temp repos per D4.
  - `conformance` (2 FAILs): `every-validator-wired` wanted `trust-root.mjs` registered in validate-template, but it is a library like `approval.mjs`, so it is exempted the same way. `shipped-neutrality` found `WP-R28` in four new comments.
  - `finding-closure` F1.2: it re-runs the conformance suite, so it cleared with conformance. Not edited.
- `violations` passed unchanged. No fixture file was edited, and no other suite was edited.

## Verification Items

| Manifest ID | Verification target | Expected result |
|---|---|---|
| R3 | root cases in `trust-root:test` | valid passes; unlisted signer, no signature, sha mismatch, wrong kind exit 3 |
| R4 | depth-1 cases | keyed BLOCKED (2); keyless `no-key`; after unshallow passes |
| R5 | v2 and merge cases | v2 by previous key passes; self-signed v2 STOP naming both ids; merge good passes, bad STOP |
| R6 | staged-restored and working-tree tamper | STOP |
| R7 | removal, re-add, untracked | STOP, STOP, BLOCKED |
| R8 | Ed25519; stubbed runtime | BLOCKED; keyed BLOCKED, keyless `no-key` |
| R10 | source grep, refusal text | no copied refusal literals; text names file, expected, actual |
| RI2 | `approval.mjs` has no `child_process`; `approval-lib:test` | green |
| RI8 | CRLF working tree | passes |

## Command Results

| Command | Area | Outcome | Notes |
|---|---|---|---|
| `node test/run-trust-root-tests.mjs` | Phase 1 | exit 0, 41/41 | about 15 s, mostly scrypt in the double's key generation |
| `npm run approval-lib:test` | Phase 1 | exit 0, 144/144 | |
| `grep -c child_process src/workflow/validators/approval.mjs` | RI2 | 0 | |
| `node test/run-trust-root-tests.mjs` | Phase 2 | exit 0, 52/52 | adds R1 (tamper, CLI 3 and 2), R2 (keyless with and without checkpoint), R9 (three gates, keyed and keyless) |
| `npm run build` | Phase 2 | exit 0 | `build-bundle: ok`; no tracked file changed |
| `node test/run-checkpoint-approval-tests.mjs` | Phase 3, before fix | exit 1, 10/13 | GAP valid, not-approved, placeholder-evidence (keyless BLOCK) |
| `node test/run-conformance-tests.mjs` | Phase 3, before fix | exit 1 | FAIL every-validator-wired, shipped-neutrality |
| `node test/run-finding-closure-probes.mjs` | Phase 3, before fix | exit 1, 52/53 | F1.2 (depends on conformance) |
| `node test/run-checkpoint-approval-tests.mjs` | Phase 3 | exit 0, 14/14 | |
| `node test/run-conformance-tests.mjs` | Phase 3 | exit 0, 57/57 | |
| `node test/run-violation-tests.mjs` | Phase 3 | exit 0 | attribution sweep 123/123 |
| `node test/run-finding-closure-probes.mjs` | Phase 3 | exit 0, 53/53 | |

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer

## Blockers

none

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | complete | 2026-12-24 | exit gate met: suite 41/41, approval-lib 144/144 |
| Phase 2 | complete | 2026-12-24 | exit gate met: suite 52/52, build ok |
| Phase 3 | complete | 2026-12-24 | exit gate met: the four suites exit 0; edits listed under Changed Files |
