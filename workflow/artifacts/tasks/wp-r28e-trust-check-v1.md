---
slug: wp-r28e-trust-check
version: 1
artifact: task
status: ready-for-next-phase
created: 2026-12-24
updated: 2026-12-24
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
  - workflow/artifacts/plans/wp-r28e-trust-check-v1.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R28e trust check from git history - Task

## Active Phase

- Phase: Phase 5 - Full verification run (Build's; complete)
- Manifest IDs: RI1, RI6
- Build is complete. RI9 (push and CI at Test) and RI10 (Notion at Ship) belong to Phase 6, which is not Build-owned.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Trust-root module and its suite | complete | R3, R4, R5, R6, R7, R8, R10, RI2, RI8 |
| Phase 2 - Gate wiring | complete | R1, R2, R9 |
| Phase 3 - Re-key the suites the switch breaks | complete | RI6 |
| Phase 4 - Shipping, CI and mutation harness | complete | RI3, RI4, RI5, RI7 |
| Phase 5 - Full verification run | complete | RI1, RI6 |
| Phase 6 - Test, Ship and Reflect | not Build-owned | RI9, RI10 |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | `feat/wp-r28e-trust-check` | `## feat/wp-r28e-trust-check` (clean after `7e3f07a`, the Think and Plan artifacts) | no unrelated changes |
| At handoff | `feat/wp-r28e-trust-check` | clean after `8523cce` apart from this artifact; 5 commits ahead of `release/2.0.0`, not pushed | scope-fence ok; every change is listed above |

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
- `scripts/build-bundle.mjs` — Phase 4: `approval.mjs` and `trust-root.mjs` added to `setupValidators`, since `check-config.mjs` now imports them — IDs: RI3
- `package.json` — Phase 4: `trust-root:test` and `trust-root:mutation` scripts; `dependencies` unchanged — IDs: RI4, RI5, RI1
- `.github/workflows/ci.yml` — Phase 4: checkout `fetch-depth: 0`; "Run trust root tests" step — IDs: RI4, RI7
- `.github/workflows/release.yml` — Phase 4: `npm run trust-root:test` in the suite block — IDs: RI4
- `test/mutate-trust-root.mjs` — Phase 4: new mutation harness, 32 mutants over trust-root.mjs and the two gates — IDs: RI5
- `test/run-trust-root-tests.mjs` — Phase 4: three cases added and one tightened, found while writing mutants that would otherwise survive (`R7-staged-not-on-disk`, `R5-v3-by-dropped-key`, `R4-missing-object`; `R7-two-roots` now asserts its reason) — IDs: RI5, R4, R5, R7
- `src/workflow/validators/trust-root.mjs` — Phase 4 (harness findings): presence and root lookups use `--full-history`; a commit with no list where any parent had one is a removal (`otherParentsHaveList`); the HEAD-level removal check, now unreachable, removed — IDs: R5, R7, RI5
- `test/run-trust-root-tests.mjs` — Phase 4 (harness findings): `R7-dropped-by-merge`, `RI8-crlf-committed` — IDs: R7, RI8, RI5
- `src/workflow/validators/trust-root.mjs` — Review fix pass: F1 `GIT_SAFETY` (commit-graph off, replace refs off, grafts off) applied to every git call; F2 a merge may take a version unchanged only from one of its own parents (`parentsOf`); F4 `historyBlocked` for failed `log` or `rev-list` — IDs: R3, R4, R5
- `test/run-trust-root-tests.mjs` — Review fix pass: `R5-rollback-to-dropped-key`, `R3-replace-forgery`, `R3-graft-forgery`, `R3-git-safety-switches`, `R4-history-unreadable`; `R10-no-env` now flags only a named variable read — IDs: R3, R4, R5, R10
- `test/mutate-trust-root.mjs` — Review fix pass: mutants for each git switch, the rollback shortcut and the history-failure message — IDs: RI5
- `CHANGELOG.md` — Review fix pass (F3): three Breaking bullets and one Added entry under [Unreleased] — IDs: R2, R4, R9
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

### Phase 4

- `setupValidators` gains the two modules; after `npm run build`, `validators/` holds `approval.mjs` and `trust-root.mjs`, and `node validators/check-config.mjs` runs standalone (prints the keyless line, `check-config: ok`).
- The harness follows `test/mutate-approver.mjs`: copies `src/workflow/validators/` to a scratch tree, mutates a copy, runs the suite with `TRUST_ROOT_LIB`. The suite's gate cases run the copied `check-lifecycle.mjs` and `check-config.mjs`, so gate mutants are reached too. Like `approver:mutation`, it is an npm script, not a CI step.
- Not registered with `run-mutation-audit.mjs` (plan said "register the suite with the audit"). That audit mutates only `errors.push(` sites. `trust-root.mjs` has none, and the gates gained none (they refuse through `approval.mjs`). Adding a 15 s suite to each of about 250 sites would add roughly an hour per release with no new reach. `test/mutation-baseline.json` left alone. Phase 5's `mutation:audit` run confirms the baseline still holds.
- `bin/agentsmyth.mjs`'s exit-code pass-through is not a harness target: the suite's CLI cases run the tracked CLI. It is defended by `R1-cli-stop` and `R1-cli-blocked`.

### Phase 4 — harness findings

First harness run: 32 mutants, 30 killed, 2 survived. Both were followed up, and one exposed a real bypass.

- `removal-at-head-allowed` survived, and following it found a **bypass**. Root made on a branch, then merged with `git merge -s ours`, drops the list. git's default history simplification skips a merge that matches its first parent, so `git log -1 HEAD -- workflow/approvers.yaml` found nothing. The repo read as `no-key`, so a trust root could disappear without a STOP. Fixed:
  - presence and root lookups now use `--full-history`, as the walk already did;
  - the walk treats a commit with no list as a removal when *any* parent had one, not just the first, naming that commit;
  - the HEAD-level removal check could no longer be reached, so it was removed rather than kept as dead code.

  New test `R7-dropped-by-merge`, and two new mutants, `presence-simplified` and `merge-removal-allowed`.
- `raw-bytes-verified` survived because a CRLF working tree normalises to the same content key as its LF version, so the walk never re-verifies it. The normalised `verify` only matters for a new version committed with CRLF and signed over its LF form. New test `RI8-crlf-committed`.

### Review fix pass (F1 to F4)

Approved by the user ("Fix all") on the review's hold recommendation.

- **F1:** `gitRunner` runs `git -c core.commitGraph=false …` with `GIT_NO_REPLACE_OBJECTS=1` and `GIT_GRAFT_FILE` set to `os.devNull`, all from one exported `GIT_SAFETY`. The replace and graft forgeries from the review trials are now tests (STOP). A forged commit-graph has no practical fixture, since it needs a hand-built binary file. Its switch is defended by `R3-git-safety-switches` (a shape check) and the `commit-graph-used` mutant: hardening without a behavioural test.
- **F2:** the content shortcut now requires the version to be held by one of the commit's own parents and already verified. This keeps `R5-root-on-branch` and refuses `R5-rollback-to-dropped-key`. `firstParent` and `otherParentsHaveList` were folded into `parentsOf`; removal is still judged across all parents.
- **F3:** CHANGELOG entries. `CHANGELOG.md` is outside every phase's Touches, so it is recorded under Waivers.
- **F4:** a failed `log --diff-filter=A` or `rev-list` is BLOCKED `could not read git history (git <command>)`, with the fix `run git fsck, then re-run the check`.

## Waivers

| waived_gate_or_requirement_id | reason | residual_risk | owner | follow_up_action | approval_evidence |
|---|---|---|---|---|---|
| scope-fence (Phase 4 Touches) | `CHANGELOG.md` is edited to close Review F3; no plan phase lists it | none: a docs-only file that Ship would otherwise have had to add | agent | Ship confirms the entries match the shipped behaviour | user, on the review's F1 to F4 fix pass: "Fix all" |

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
| `node test/run-trust-root-tests.mjs` | Phase 4 | exit 0, 55/55 | three cases added for mutants |
| `npm run build` | Phase 4 | exit 0 | `validators/`: approval.mjs, check-config.mjs, check-setup-complete.mjs, lib.mjs, trust-root.mjs |
| `node validators/check-config.mjs` | RI3 | exit 0 | keyless line, `check-config: ok` |
| `node test/run-conformance-tests.mjs` | Phase 4 | exit 0, 57/57 | includes r22 every-suite-runs-in-ci |
| `node test/run-consumer-sweep-tests.mjs` | Phase 4 | exit 0, 10/10 | |
| `node test/mutate-trust-root.mjs` | Phase 4, run 1 | exit 1: 32 mutants, 30 killed, 2 survived | raw-bytes-verified, removal-at-head-allowed; see harness findings |
| `node test/run-trust-root-tests.mjs` | Phase 4, after fixes | exit 0, 57/57 | |
| `node test/mutate-trust-root.mjs` | Phase 4, run 2 | exit 0: 33 mutants, 33 killed, 0 survived | |
| `npm run build`, conformance, consumer-sweep | Phase 4, final | exit 0; 57/57; 10/10 | after the trust-root fixes |
| `npm run build`; `npm run validate`; every `run:` in ci.yml (24 commands, read from the file) | Phase 5 | all 26 exit 0 | build-bundle, validate-template, validate-example, violations, conformance, setup-checks, setup-refs, root-resolution, init-prepare-interop, upgrade-path, path-containment, finding-closure, checkpoint-approval, tuning-merge, commit-coverage, domain-placeholders, setup-validator-definitions-root, agents-md, consumer-sweep, approval-lib, tools, approver, trust-root (23 s), site:build |
| `npm run mutation:audit` | Phase 5 | exit 0, `0/248 rules undefended`, `mutation-audit: ok` | 3591 s; baseline unchanged, so `test/mutation-baseline.json` not edited |
| `node test/run-trust-root-tests.mjs` | Review fix pass | exit 0, 62/62 | five cases added |
| `node test/mutate-trust-root.mjs` | Review fix pass | exit 0: 39 mutants, 39 killed, 0 survived | |
| `npm run build`; `npm run validate`; every `run:` in ci.yml | Review fix pass | all 26 exit 0 | same command list as Phase 5 |
| `npm run mutation:audit` | Review fix pass | not re-run | it mutates only `errors.push(` sites; the fix pass changed none (trust-root.mjs has none; the rest is tests and CHANGELOG). Phase 5's 0/248 still describes the tree |
| `git diff release/2.0.0 -- package.json` | RI1 | only `+trust-root:test` and `+trust-root:mutation` | `dependencies` unchanged |

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer
- decision: `verifyTrustRoot` returns a result, and `enforceTrustRoot` refuses or prints. The walk is tested in-process; the gates own the exits.
- decision: versions are identified by LF-normalised content, not by commit. That is what lets a list verified on a branch be trusted where it is merged, and what makes an unchanged CRLF checkout the same version.
- decision: `--full-history` on every history query (presence, root and walk), and a removal is judged against all parents. Found by the harness: without it, `merge -s ours` of the branch holding the root made the repo read as keyless.
- constraint: no environment variable reaches the module. The only seam is the `git` parameter; tests build real repos.
- tradeoff: the trust-root suite is not in `mutation:audit`'s SUITES, since it would add about an hour per release for no reachable site. Its own harness (`trust-root:mutation`) covers it, run by hand like `approver:mutation`.
- deviation: R2 and R4 texts follow `formatRefusal`'s blocked shape, `BLOCKED: <rule> (workflow/approvers.yaml)` with `Fix: <command>` on the next line, not the Notion page's one-line form. Ship records it on Notion.
- downstream (Review focus): the walk in `trust-root.mjs` (verified-version map, removal across parents, root selection when two lists are added), the index/working-tree tip, and the keyless BLOCK placement in `requireCheckpointApproval`.
- downstream (Test): push and CI (RI9); a live check against a list signed by the real minisign 2.0.1 (the suite already verifies the committed real-binary fixture, `R3-real-minisign`); gate overhead on a one-version repo; native Windows remains a gap (OI-125).

## Blockers

none

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | complete | 2026-12-24 | exit gate met: suite 41/41, approval-lib 144/144 |
| Phase 2 | complete | 2026-12-24 | exit gate met: suite 52/52, build ok |
| Phase 3 | complete | 2026-12-24 | exit gate met: the four suites exit 0; edits listed under Changed Files |
| Phase 4 | complete | 2026-12-24 | exit gate met: build ok, both modules in validators/, conformance 57/57, consumer-sweep 10/10, harness 33/33 killed |
| Phase 5 | complete | 2026-12-24 | exit gate met: 26 commands exit 0, mutation audit 0/248, no dependency change |
