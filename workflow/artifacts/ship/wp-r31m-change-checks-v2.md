---
slug: wp-r31m-change-checks
version: 2
artifact: ship
status: ready-for-next-phase
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v2.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v2.md
  - workflow/artifacts/verify/wp-r31m-change-checks-v2.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: ship-review
---

# WP-R31m v2 — Change checks: one answer, trusted conversions - Ship

## Inputs

- Verify: `workflow/artifacts/verify/wp-r31m-change-checks-v2.md`. Both slices pass every local check on their own tips. Its only Ship-blocking rows are the platform rows (Windows, Linux and Node 20), owned by Ship and cleared by each pull request's `verify` job. K1–K3 and the config-window risk are filed as OI-140 to OI-143 and no longer block.
- Review: `workflow/artifacts/reviews/wp-r31m-change-checks-v2.md`, round 5 `pass-with-risk`, no P0–P2 open in either slice.
- `workflow/config/release.yaml`: branch gate required; pull request and CI not required by config. The verify artifact makes each slice's CI run the condition for Ship.
- `workflow/config/source-of-truth.yaml`: `mode: optional`, `default_required: false`, `providers: []`.

## Ship Status

- Recommendation: **ship**, slice by slice. Slice 1 (PR #84) is ready to merge now. Slice 2 (PR #85) is ready once its own CI is green after #84 merges and #85 is retargeted to `release/2.0.0`; nothing else blocks it.
- Review result: pass-with-risk (rounds 1–5; every P0–P2 closed with a check that failed before its fix).
- Verification recommendation: hold for CI only. Satisfied for slice 1 (table below); pending for slice 2 because CI runs only on pull requests into `main` or `release/**`.
- PR / CI: #84 into `release/2.0.0`, `MERGEABLE`, all four checks pass at `26fc140`. #85 into `feat/wp-r31m-v2-fixes`, no checks yet by workflow design.
- Source-of-truth: not required by config.
- Release: not applicable. Both PRs merge into the unreleased `release/2.0.0` line; nothing is published.
- Step 4a: `git fetch origin` at Ship. `origin/release/2.0.0` is `8f68b76` (PRs #82 and #83 merged). Slice 1 is based on `5163052`, which the release branch contains; the only release-side additions are the house-rules files from #83, and a trial merge of slice 2 into `origin/release/2.0.0` is clean.
- Step 4b: this chain allocated OI-136 to OI-143. Each appears once in `open-items.yaml`.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify artifact R1; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R2 | shipped | verify artifact R2; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R3 | shipped | verify artifact R3; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R4 | shipped | verify artifact R4; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R5 | shipped | verify artifact R5; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R6 | shipped | verify artifact R6; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R7 | shipped | verify artifact R7; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R8 | shipped | verify artifact R8; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R9 | shipped | verify artifact R9; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R10 | shipped | verify artifact R10; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Was a Ship-owned platform row at Test; cleared by #84 CI on three systems |
| R11 | shipped | verify artifact R11; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R12 | shipped | verify artifact R12; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R13 | shipped | verify artifact R13; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R14 | shipped | verify artifact R14; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R15 | shipped | verify artifact R15; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R16 | shipped | verify artifact R16; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R17 | shipped | verify artifact R17; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R18 | shipped | verify artifact R18; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| R19 | shipped | verify artifact R19; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI1 | shipped | verify artifact RI1; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI2 | shipped | verify artifact RI2; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI3 | shipped | verify artifact RI3; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI4 | shipped | verify artifact RI4; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI5 | shipped | verify artifact RI5; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI6 | shipped | verify artifact RI6; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI7 | shipped | verify artifact RI7; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI8 | shipped | verify artifact RI8; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Was a Ship-owned platform row at Test; windows log shows the planned skips only |
| RI9 | shipped | verify artifact RI9; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |
| RI10 | shipped | verify artifact RI10; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Was a Ship-owned platform row at Test; cleared by #84 windows CI |
| RI11 | shipped | verify artifact RI11; #84 CI `change:test` on ubuntu and macos (121/121) and windows (115/115, 6 planned skips), Node 20 | Slice 2 parts: local 164/164 and Review round 5; hosted run is #85 CI |

"Shipped" means ready to merge into `release/2.0.0`. Merging is the user's action.

## PR / CI Readiness

- Slice 1: https://github.com/JeelVankhede/agentsmyth/pull/84, head `feat/wp-r31m-v2-fixes` at `26fc140`, base `release/2.0.0`. Body follows `~/.claude/PULL_REQUEST_TEMPLATE.md`. `mergeable: MERGEABLE`.
- Slice 2: https://github.com/JeelVankhede/agentsmyth/pull/85, head `feat/wp-r31m-v2-hardening`, base `feat/wp-r31m-v2-fixes`. Body follows the template.
- CI provider: GitHub Actions, run `52787568401` (attempt 3) for #84.

  | Check | Result | Job | Evidence |
  |---|---|---|---|
  | `validate` | pass | 163428690116 | `node: v20.20.2` |
  | `verify (ubuntu-latest)` | pass | 163428689292 | `node: v20.20.2`, `87/87 verify checks passed`, `121/121 change checks passed` |
  | `verify (macos-latest)` | pass | 163428687189 | `node: v20.20.2`, `87/87 verify checks passed`, `121/121 change checks passed` |
  | `verify (windows-latest)` | pass | 163428781441 | `node: v20.20.2`, `83/83 verify checks passed, 4 skipped on this system`, `115/115 change checks passed, 6 skipped on this system` |

- Run history: attempt 1 sat queued for about 45 minutes and was cancelled and re-run. In attempt 2 the macOS job was cancelled by GitHub ("The job was not acquired by Runner of type hosted even after multiple attempts"; GitHub noted macOS arm64 capacity limits). Only that job was re-run in attempt 3, and it passed. No code changed between attempts.
- Windows skips are planned and print their reasons: `list-mode-only` (no execute bit), `ignore-starting-patterns-kept` (no trailing space in names), `list-D3-numstat-paths`, `rule-D7-protected-newline` and `list-F3-control-path` (control characters in names), `list-F2-refused-name` (names Windows maps onto `.git`).
- Owner and next action: the user reviews and merges #84; then #85 is retargeted to `release/2.0.0`, its CI runs, and the user merges it when green.

## Release Readiness

| Gate | Required | Status | Evidence |
|---|---|---|---|
| branch | yes | pass | two non-default branches, stacked; working trees clean |
| pull_request | no | pass | #84 and #85 open, stacked |
| ci | no (made a condition by the verify artifact) | pass for slice 1; pending for slice 2 | table above |
| release | no | not applicable | 2.0.0 is `Unreleased` in CHANGELOG |
| package | no | not applicable | nothing published; `bin/lib/change.mjs` already ships under `bin/` |
| docs | no | pass | CHANGELOG entries in both slices |
| generated_output | when changed | not applicable | the validator source changed in slice 1 and `npm run build` leaves no tracked drift (verify artifact) |
| source_of_truth | when configured | not applicable | `providers: []` |
| rollback | when release or handoff in scope | pass | defined below |

## Source-of-Truth Status

not required. Notion drift for the WP-R31m page (v2 decisions Q5, Q6, Q10, Q11 and the trust rule) is a Reflect follow-up, not acted on here.

## Risk And Rollback

- Residual risk:
  1. A one-line edit to a large Git LFS file counts as a full rewrite, because the stored blob is a pointer and the size check compares it with the real bytes. This follows the counting rule decided by the user in chat on 2026-12-30. Severity: low to medium for LFS-heavy repositories; related to OI-139.
  2. A trusted lossy filter can still hide an edit (accepted risk, decided by the user). Severity: low.
  3. OI-140 to OI-143: all fail closed or need a process writing during the check. Severity: low.
  4. A repository with a repo-planted filter driver now gets a refusal instead of a judgement. This is intended.
- Rollback trigger: `checkChange` misjudges or wrongly refuses a change once WP-R31d calls it.
- Rollback action: before merge, close the PR(s). After merge, revert each merge commit on `release/2.0.0` with `git revert -m 1 <merge-sha>` through a PR, slice 2 first.
- Rollback owner: user (repo maintainer).
- Evidence required to roll back: the `checkChange` call, its findings or refusal message, and `git diff --name-status <base>` for the same tree.

## Blocked Handoff

none.

## Architecture Notes

- role: Senior DevOps
- decision: ship slice by slice. Slice 1's hosted evidence is complete; slice 2's hosted run cannot exist until its base is a release branch, so it is the single stated condition rather than a waiver.
- constraint: the CI delays were GitHub capacity, recorded with the job messages, not hidden.
- downstream: WP-R31n's stack sits on slice 2; WP-R31b's stack sits on slice 1's first commits and is opened after #84 merges.

## Checkpoint Approval

- Checkpoint: ship-review
- Status: approved
- User's own words: not recorded here. The user delegated brief, plan and ship approval to the orchestrator in chat on 2026-12-29, and their words stay out of the repository.
- Approved by: the orchestrator (Claude Code), under that standing delegation, on 2026-12-30, after reading the verify artifact, review round 5 and the #84 job logs.

## Exit Gate

- [x] Recommendation is `ship`, with slice 2's CI as its stated condition.
- [x] Every R and RI has a coverage row.
- [x] Rollback trigger, action and owner defined.
- [x] All configured gates checked or marked not applicable with config reference.
- [x] PR/CI status explicit with tool-output evidence.
- [x] Source-of-truth status explicit (not required).
- [x] Ship decision approved under the standing delegation.

## Next Phase

Reflect. Merging #84 and then #85 stays the user's action.
