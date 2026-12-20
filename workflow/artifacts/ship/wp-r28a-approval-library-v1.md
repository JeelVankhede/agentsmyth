---
slug: wp-r28a-approval-library
version: 1
artifact: ship
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - workflow/artifacts/briefs/wp-r28a-approval-library-v1.md
  - workflow/artifacts/plans/wp-r28a-approval-library-v1.md
  - workflow/artifacts/tasks/wp-r28a-approval-library-v1.md
  - workflow/artifacts/reviews/wp-r28a-approval-library-v1.md
  - workflow/artifacts/verify/wp-r28a-approval-library-v1.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: none
---

# WP-R28a shared approval library - Ship

## Inputs

- Verify: `workflow/artifacts/verify/wp-r28a-approval-library-v1.md`, recommendation `ship`; it deferred CI on Node 24 to here.
- Review: approved; F1–F5 resolved (F5 by the user: `brief-v1.council.md`).
- The user approved pushing, opening the PR and updating Notion this session ("Yes").

## Ship Status

- Recommendation: ship. Merge PR #76 into `release/2.0.0`.
- Review result: approved after one fix pass (F1 P1, F2 P2 fixed and re-reviewed).
- Verification recommendation: ship.
- PR / CI: https://github.com/JeelVankhede/agentsmyth/pull/76 (base `release/2.0.0`, head `feat/wp-r28a-approval-library`). CI run https://github.com/JeelVankhede/agentsmyth/actions/runs/50593993802: `conclusion: success` on head `32abb41`, ubuntu, `node: v24.24.0`, `91/91 approval-library checks passed`.
- Source-of-truth: Notion updated (see below).
- Release: none. This merges into the release branch only; 2.0.0 ships after every committed package and the WP-R28o release walk.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; CI suite 91/91 | |
| R2 | shipped | verify R2 row | |
| R3 | shipped | verify R3 row | |
| R4 | shipped | verify R4 row; release-asset verification | |
| R5 | shipped | verify R5 row (incl. the F1 regression cases) | |
| R6 | shipped | verify R6 row; sidecar name settled (F5) | |
| R7 | shipped | verify R7 row; bundle grep | |
| RI1 | shipped | `package.json` diff: no `dependencies` change | |
| RI2 | shipped | bundle FILE block; consumer-sweep 10/10 | |
| RI3 | shipped | fixtures README; autocrlf clone 91/91 | |
| RI4 | shipped | wrapper behaviour cited; follow-up for WP-R28h | follow-up is not in this scope |
| RI5 | shipped | local full suite; CI run success | |
| RI6 | shipped | CI on Node v24.24.0 green; engines `>=24.8.0` | |

## PR / CI Readiness

PR #76 is open with the user's PR template. The `CI / validate` check passed (run 50593993802) on `32abb41`, the PR head before this artifact. This artifact's commit triggers one more run, which must also be green before merge.

## Release Readiness

Not a release. `workflow/config/release.yaml` governs publishing from `main`, and this PR targets `release/2.0.0`. The version stays 1.1.1 in `package.json` until the 2.0.0 release bump. The changelog entry sits under `[Unreleased]`.

## Source-of-Truth Status

Notion updated 2026-12-20, as the user asked:

- WP-R28a: verifier requirement rewritten for SLH-DSA; `.minisig2`; verification text; Status → In Progress; PR → #76; Notes.
- WP-R28: R1 (2.x key generation, pin 2.0.1), R3 (SLH-DSA, Node 24.8), `.minisig` → `.minisig2` throughout Formats and Verification, council sidecar name.
- WP-R28b: already Dropped ("merged into WP-R28a") before this chain; unchanged.
- WP-R28c: minisign pin 0.12 → 2.0.1 with a 2.x PATH requirement, Node 24.8+, release-key and known macOS asset hash.
- WP-R29a: sidecar name, and an instruction to import `councilFileFor`.
- 2.0.0 Major Release Work Plan: new "Breaking changes decided during the build" section (Node 24.8, SLH-DSA only).
- Pending after merge: WP-R28a Status → Done, Shipped Date.

## Risk And Rollback

- Residual risk:
  - Node 22 users are cut off from 2.0.0 (intended).
  - Not run natively on Windows (covered by the autocrlf clone).
  - Node exactly 24.8.0 not run (CI used 24.24.0, locally 24.11.0).
- Rollback trigger: a later WP-R28 piece finds the canonical-bytes or verifier contract wrong before any real signature exists, or the Node 24 move breaks an unrelated workflow on `release/2.0.0`.
- Rollback action: revert the PR's merge commit on `release/2.0.0`. Nothing outside the release branch depends on it, and no consumer has it.
- Rollback owner: maintainer (user).

## Blocked Handoff

none

## Architecture Notes

- role: Senior DevOps
- decision: merge into `release/2.0.0`, not `main`. The release branch holds every 2.0.0 package until the release walk.
- constraint: merging is an outward action and needs the user's approval (this checkpoint).
- downstream:
  - Reflect closes the chain after the merge.
  - WP-R28c and WP-R28d build on `approval.mjs` next. WP-R28c is unblocked.
  - Follow-up for WP-R28h: propagate exit codes 2/3 through `agentsmyth check` and the pre-commit hook.

## Checkpoint Approval

- Checkpoint: ship-review (merge PR #76 into `release/2.0.0`).
- User response (2026-12-20, verbatim): "Yes, merge it"
- CI at approval: run https://github.com/JeelVankhede/agentsmyth/actions/runs/50599463081, `conclusion: success` on head `368697c`.

## Exit Gate

- [x] Recommendation is ship / hold / hold-with-waiver.
- [x] Every R and RI has a coverage row.
- [x] Rollback trigger and action defined.
- [x] All configured gates checked or marked not applicable with config reference.

## Next Phase

Reflect, after the user approves the merge and it lands.
