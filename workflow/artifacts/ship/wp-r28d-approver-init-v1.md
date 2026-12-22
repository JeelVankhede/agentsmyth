---
slug: wp-r28d-approver-init
version: 1
artifact: ship
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r28d-approver-init-v1.md
  - workflow/artifacts/plans/wp-r28d-approver-init-v1.md
  - workflow/artifacts/tasks/wp-r28d-approver-init-v1.md
  - workflow/artifacts/reviews/wp-r28d-approver-init-v1.md
  - workflow/artifacts/verify/wp-r28d-approver-init-v1.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: ship-review
---

# WP-R28d approver init: the approver key and trust root - Ship

## Inputs

- **Verify:** `workflow/artifacts/verify/wp-r28d-approver-init-v1.md`, recommendation `ship`, with CI green on `c083db0`.
- **Review:** F1 and F2 (P2) and F3 (P3) were resolved in the fix pass the user approved ("Yes").
- **Base check (step 4a):** `git fetch origin` shows `origin/release/2.0.0` still at `2f81e8d`, which is this branch's base. The branch is 0 behind. With no new base commits, there are no identifiers to reconcile (step 4b).

## Ship Status

- **Recommendation:** ship. Merge PR #79 into `release/2.0.0`, after this artifact and Reflect are committed on the branch and CI is green on that commit, with the user's approval.
- **Review result:** pass after one fix pass.
- **Verification recommendation:** ship.
- **PR / CI:** https://github.com/JeelVankhede/agentsmyth/pull/79 (base `release/2.0.0`, head `feat/wp-r28d-approver-init`). See PR / CI Readiness.
- **Source of truth:** Notion updated (below).
- **Release:** none. The merge goes into the release branch only.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; installed-package STOP | |
| R2 | shipped | verify R2 row; live download through `ensureTool` | |
| R3 | shipped | verify R3 row | review F1 adds BLOCKED for filesystem errors; Q2: tighten and warn |
| R4 | shipped | verify R4 row | review F3 announces key reuse |
| R5 | shipped | verify R5 row; real 2.0.1 keys | the empty-passphrase refusal (Q1) |
| R6 | shipped | verify R6 row | Ctrl-C/Ctrl-D exits 130 (review F2) |
| R7 | shipped | verify R7 row | |
| R8 | shipped | verify R8 row; live signatures verify | |
| R9 | shipped | verify R9 row | Q3 clean-up, including on Ctrl-C |
| R10 | shipped | verify R10 row | the first line ends with ` (workflow/approvers.yaml)` (recorded deviation, reflected in Notion) |
| R11 | shipped | verify R11 row | |
| R12 | shipped | verify R12 row | |
| RI1 | shipped | `package.json` diff | |
| RI2 | shipped | verify RI2 row | |
| RI3 | shipped | verify RI3 row; live runs | |
| RI4 | shipped | verify RI4 row | |
| RI5 | shipped | CI step "Run approver init tests" in run 51118352235; `release.yml` line | |
| RI6 | shipped | verify Automated Checks; `approver:mutation` 67/67 | |
| RI7 | shipped (partial evidence) | verify RI7 row | stubbed `win32` only (OI-125) |
| RI8 | shipped | CI run 51118352235 green on `c083db0` | the first run caught a Linux-only fixture defect (verify T1) |
| RI9 | shipped | verify Manual QA 1, 2 and 3 | |
| RI10 | shipped | Notion page updated this phase | Status → Done after the merge |
| RI11 | shipped | verify RI11 row | |

## PR / CI Readiness

PR #79 is open, written with the user's PR template.

- **Run 51116141086 on `4b6015f`: fail.** `approver:test` gave 111/112, with `R7-no-name`. The test fixture's base commit had no identity on Linux. Fixed in `c083db0` (verify T1); the product was unaffected.
- **Run 51118352235 on `c083db0`: success.** ubuntu-latest, `node: v24.24.0`. `112/112 approver checks passed`, `144/144 approval-library checks passed`, `92/92 tool-downloader checks passed`, `57/57 conformance checks passed`.
- **One more run needed:** the commit carrying this artifact and Reflect triggers another run, which must be green before the merge.

## Release Readiness

Not a release. `workflow/config/release.yaml` governs publishing from `main`, and this PR targets `release/2.0.0`. `package.json` stays at 1.1.1 until the 2.0.0 bump. The changelog entry sits under `[Unreleased]`.

## Source-of-Truth Status

Notion WP-R28d was updated on 2026-12-22.

- **In Think:** brought in line with the parent WP-R28 (SLH-DSA, `.minisig2`, the downloader, Ed25519 refused, never pushes), with the Q1, Q2 and Q3 decisions under "Revision 2026-12-22".
- **In Ship:**
  - Requirements gain an existing-list paragraph: already-set-up is checked before staged files, the R10 message suffix, and untracked, modified or unreadable files are never overwritten.
  - A "Failures and interrupts" bullet: BLOCKED on filesystem errors, exit 130 on Ctrl-C with clean-up, and the key-reuse line.
  - Polyrepo-member repos are listed as out of scope.
  - A "Shipped 2026-12-22 (PR #79)" section: code locations, the approvers record format, evidence, and the LF note for WP-R28e.
  - Acceptance boxes ticked.
- **Properties:** PR → #79, Notes, Last Reviewed → 2026-12-22.
- **Still to do after the merge:** Status → ✅ Done, and the Shipped Date.

## Risk And Rollback

- **Residual risk:**
  - No native Windows run: Ctrl-C delivery and ACLs on `~/.agentsmyth/keys` are untested there (OI-125).
  - No live run on Linux.
  - The empty-passphrase check needs about 1 GiB of free memory; without it, init is BLOCKED.
  - Polyrepo-member repos are refused.
  - No human walk-through yet; that is required by WP-R28's acceptance before 2.0.0.
- **Rollback trigger:** WP-R28e or WP-R28g finds the approvers format, the record or the key handling wrong, or the new CI step breaks `release/2.0.0`.
- **Rollback action:** revert the PR's merge commit on `release/2.0.0`. No consumer has the command yet.
- **Rollback owner:** maintainer (user).

## Blocked Handoff

none

## Architecture Notes

- role: Senior DevOps
- decision: merge into `release/2.0.0`, not `main`. The release branch holds every 2.0.0 package until the WP-R28o release walk.
- constraint: merging is an outward action. It needs green CI and the user's approval at this checkpoint.
- downstream:
  - Reflect runs on this branch before the merge, per the user's rule.
  - WP-R28e reads `workflow/approvers.yaml` with `parseApprovers` and the record with `parseApproversRecord`, verifying LF-normalised bytes.
  - WP-R28g reuses key selection and key checks.

## Checkpoint Approval

- Checkpoint: ship-review
- Gates: the merge of PR #79 into `release/2.0.0`.
- Status: approved
- User's own words (verbatim, this turn, 2026-12-22): "Ship is approved"
- What was approved, as proposed to the user:
  1. write Reflect;
  2. commit the verify, ship and reflect artifacts on this branch and push;
  3. wait for CI to pass on that commit;
  4. merge PR #79 into `release/2.0.0`;
  5. set Notion Status to Done and fill in the Shipped Date.
- CI at approval: run 51118352235 passed on `c083db0`.

## Exit Gate

- [x] Recommendation is ship / hold / hold-with-waiver.
- [x] Every R and RI has a coverage row.
- [x] Rollback trigger and action defined.
- [x] All configured gates checked or marked not applicable with config reference. CI is green on `c083db0`.
- [x] Ship-review approval recorded.

## Next Phase

Reflect, on this branch, then the merge, once the user approves the ship-review checkpoint.
