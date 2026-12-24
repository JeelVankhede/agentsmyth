---
slug: wp-r28e-trust-check
version: 1
artifact: ship
status: ready-for-next-phase
created: 2026-12-25
updated: 2026-12-25
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
  - workflow/artifacts/plans/wp-r28e-trust-check-v1.md
  - workflow/artifacts/tasks/wp-r28e-trust-check-v1.md
  - workflow/artifacts/reviews/wp-r28e-trust-check-v1.md
  - workflow/artifacts/verify/wp-r28e-trust-check-v1.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: ship-review
---

# WP-R28e trust check from git history - Ship

## Inputs

- **Verify:** `workflow/artifacts/verify/wp-r28e-trust-check-v1.md`, recommendation `ship`, with CI green on `e2063a3`.
- **Review:** two P1s (F1 git history forgeries, F2 rollback), one P2 (F3 CHANGELOG) and one P3 (F4 message). All four were resolved in the fix pass the user approved ("Fix all").
- **Base check (step 4a):** after `git fetch origin`, `origin/release/2.0.0` is still `ba165d4`, this branch's base. The branch is 0 behind and 10 ahead. With no new base commits, there are no identifiers to reconcile (step 4b).

## Ship Status

- **Recommendation:** ship. Merge PR #80 into `release/2.0.0`, once this artifact and Reflect are committed and pushed and CI is green on that commit, with the user's approval.
- **Review result:** pass after one fix pass.
- **Verification recommendation:** ship.
- **PR / CI:** https://github.com/JeelVankhede/agentsmyth/pull/80 (base `release/2.0.0`, head `feat/wp-r28e-trust-check`). Opened as a draft at Test so CI would run, then given the Test evidence and marked ready for review in this phase.
- **Source of truth:** Notion updated (below).
- **Release:** none. The merge goes into the release branch only.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; `R1-cli-*`; Manual QA 2 | |
| R2 | shipped | verify R2 row; checkpoint-approval `no-approver-key` | message follows `formatRefusal` (recorded deviation, on Notion) |
| R3 | shipped | verify R3 row; replace and graft forgeries STOP | |
| R4 | shipped | verify R4 row; Manual QA 3 | message follows `formatRefusal` (on Notion) |
| R5 | shipped | verify R5 row; rollback STOP | |
| R6 | shipped | verify R6 row | |
| R7 | shipped | verify R7 row | |
| R8 | shipped | verify R8 row | |
| R9 | shipped | verify R9 row; Manual QA 1 line | |
| R10 | shipped | verify R10 row | |
| RI1 | shipped | `package.json` diff | |
| RI2 | shipped | `RI2-approval-git-free` | |
| RI3 | shipped | `validators/` after build; consumer sweep | |
| RI4 | shipped | CI step "Run trust root tests" ran, 62/62 | |
| RI5 | shipped | harness 39/39 | |
| RI6 | shipped | 26 local commands; CI | |
| RI7 | shipped | CI log `fetch-depth: 0` | |
| RI8 | shipped | CRLF cases | native Windows not run (verify Skipped Checks) |
| RI9 | shipped | CI run 51637488976 on `e2063a3`: success | |
| RI10 | shipped | Notion page updated this phase | Status → Done after the merge |

## PR / CI Readiness

PR #80 is open and ready for review, written with the user's PR template.

- **Run 51637488976 on `e2063a3`: success.** ubuntu-latest, 2m41s. The log shows `fetch-depth: 0`, `62/62 trust-root checks passed`, `14/14 check-lifecycle phase-gate cases correct` and `57/57 conformance checks passed`.
- **One more run needed:** the push carrying the verify, ship and Reflect artifacts triggers another run, which must be green before the merge. Those commits change artifacts only.

## Release Readiness

Not a release. `workflow/config/release.yaml` governs publishing from `main`, and this PR targets `release/2.0.0`. `package.json` stays at 1.1.1 until the 2.0.0 bump. The CHANGELOG entries sit under `[Unreleased]`.

## Source-of-Truth Status

Notion WP-R28e:

- **In Think (2026-12-24):** brought in line with the parent: `.minisig2`, the Q1 and Q2 decisions, and a "Revision 2026-12-24" section. Status → 🔵 In Progress.
- **In Ship (2026-12-25):** a "Shipped 2026-12-25 (PR #80)" section, holding:
  - the code locations;
  - the BLOCKED-text deviation;
  - what Build and Review added beyond the spec (full history, the parents-only merge rule, removal across parents, `GIT_SAFETY`, the history-read message);
  - the evidence, the gaps, and a note for WP-R28h.

  Properties: PR → #80, Notes, Last Reviewed → 2026-12-25.
- **Still to do after the merge:** Status → ✅ Done, and the Shipped Date.
- **Parent WP-R28 not edited.** Q2 narrows its R2 shallow-clone wording. Recorded on the child page; WP-R28o's release walk reconciles the parent (plan, Source-of-Truth Strategy).

## Risk And Rollback

- **Residual risk:**
  - No native Windows run (OI-125).
  - No behavioural test of a forged commit-graph.
  - The fast `check --staged` pre-commit path does not read the trust root. A commit that only edits the list passes the hook, and the next full gate STOPs it.
  - An agent can still forge history by rewriting it. That is visible in history, and the parent spec accepts it for 2.0.0.
  - Merging makes `release/2.0.0`'s own gates BLOCK at checkpoints in this repo once `prepare` runs from it, until the maintainer runs `agentsmyth approver init` here (brief Q1).
  - No human walk-through yet, which WP-R28's acceptance requires before 2.0.0.
- **Rollback trigger:** WP-R28h finds the trust-root result shape or `gitRunner` unsuitable, or the new CI step or the keyless BLOCK breaks `release/2.0.0` work.
- **Rollback action:** revert the PR's merge commit on `release/2.0.0`. No consumer has the change yet.
- **Rollback owner:** maintainer (user).

## Blocked Handoff

none

## Architecture Notes

- role: Release Engineer
- decision: CI on PR #80 counts as Test evidence. It ran on the tested commit, and the branch filter in `ci.yml` made the PR the only way to get a run.
- decision: Notion Status stays In Progress until the merge, as WP-R28d did. "Shipped" here means merged into the release branch.
- constraint: no release, tag or publish. `release.yaml` applies to `main`.
- downstream: Reflect records the lessons:
  - the mutation harness found a real bypass in Build, and Review's adversarial trials found two more;
  - CI on this repo runs only for PRs, so Test opens a draft PR.

## Checkpoint Approval

- Checkpoint: ship-review
- Gates: the merge of PR #80 into `release/2.0.0`.
- Status: approved
- User's own words (verbatim, this turn, 2026-12-25): "Ship is approved"
- What was approved, as proposed to the user:
  1. write Reflect;
  2. push the verify, ship and Reflect artifact commits;
  3. wait for CI to pass on that commit;
  4. merge PR #80 into `release/2.0.0`;
  5. set Notion Status to Done and fill in the Shipped Date.
- CI at approval: run 51637488976 passed on `e2063a3`.

## Exit Gate

- [x] Recommendation is ship / hold / hold-with-waiver.
- [x] Every R and RI has a coverage row.
- [x] Rollback trigger and action defined.
- [x] All configured gates checked or marked not applicable with config reference. CI is green on `e2063a3`.
- [x] Ship-review approval recorded.

## Next Phase

Reflect on this branch, then the merge, once the user approves the ship-review checkpoint.
