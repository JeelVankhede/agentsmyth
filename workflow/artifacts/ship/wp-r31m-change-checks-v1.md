---
slug: wp-r31m-change-checks
version: 1
artifact: ship
status: ready-for-next-phase
created: 2026-12-29
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v1.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v1.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v1.md
  - workflow/artifacts/verify/wp-r31m-change-checks-v1.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: ship-review
---

# WP-R31m — Change checks: files, protected files, size - Ship

## Inputs

- Verify: `workflow/artifacts/verify/wp-r31m-change-checks-v1.md`, recommendation `hold` only until the pull request's `verify` job is green on ubuntu, macos and windows with Node 20. Its two `blocks_ship: yes` skipped checks both name Ship as owner. Finding T1 was settled by the user as option (a) and carried as OI-129.
- Review: `workflow/artifacts/reviews/wp-r31m-change-checks-v1.md`, `pass-with-risk`, F1–F3 resolved, no open P0/P1.
- `workflow/config/release.yaml`: branch gate required; pull request and CI not required by config. The user asked for the pull request ("Yes" to commit, push and open it into `release/2.0.0`), and the verify artifact makes the CI run the condition for Ship.
- `workflow/config/source-of-truth.yaml`: `mode: optional`, `default_required: false`, `providers: []`.
- `workflow/artifacts/finding-quality.yaml`: no row for this chain. Review ran single-agent and recorded no council rows.

## Ship Status

- Recommendation: **ship**
- Review result: pass-with-risk (F1–F3 resolved; the remaining risk was CI-only evidence, now supplied)
- Verification recommendation: hold for CI, now satisfied (see PR / CI Readiness)
- PR / CI: PR #82 open into `release/2.0.0`, `MERGEABLE`, `CLEAN`; all four checks pass at `bbe990e`
- Source-of-truth: not required by config. Notion drift is a Reflect follow-up (see below)
- Release: not applicable. This merges into the unreleased `release/2.0.0` line; nothing is published
- **Step 4a applied:** `git fetch origin` at Ship start. `origin/release/2.0.0` is still `9ea31b4`, the branch's base. The branch is 0 behind and 7 ahead, so there is no divergence to surface.
- **Step 4b:** not needed, because the base did not advance. This chain allocated one new identifier, OI-129, which is in `open-items.yaml` once and in `open-items-archive.yaml` zero times.
- **Step 6a applied:** Review F1–F3 and the CI fix are completed fixes, each with a check that failed before the fix, so none is presented as a waiver. T1 is a user decision carried to WP-R31d (OI-129), not open risk inside this chain's scope.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify artifact R1 (incl. Manual QA); CI `change:test` ×3 | |
| R2 | shipped | verify artifact R2; CI `change:test` ×3 | |
| R3 | shipped | verify artifact R3; CI `change:test` ×3 | |
| R4 | shipped | verify artifact R4; CI `change:test` ×3 | |
| R5 | shipped | verify artifact R5; CI `change:test` ×3 | |
| R6 | shipped | verify artifact R6; CI `change:test` ×3 | |
| R7 | shipped | verify artifact R7; CI `change:test` ×3 | |
| R8 | shipped | verify artifact R8; CI `change:test` ×3 | |
| R9 | shipped | verify artifact R9; CI `change:test` ×3 | |
| R10 | shipped | CI: ubuntu `82/82 change checks passed`, macos `82/82 change checks passed`, windows `80/80 change checks passed, 2 skipped on this system`, each on `node: v20.20.2` | Was `skip` at Test (macOS only) |
| R11 | shipped | verify artifact R11 (task artifact failing-first record) | |
| R12 | shipped | verify artifact R12; CI `change:test` ×3 | |
| RI1 | shipped | verify artifact RI1; CI `change:test` ×3 (`list-submodule-config` now passes on all three) | |
| RI2 | shipped | verify artifact RI2; CI `change:test` ×3 | |
| RI3 | shipped | verify artifact RI3; CI windows passes the recount checks (`size-attribute-hidden*`) | |
| RI4 | shipped | verify artifact RI4; CI `change:test` ×3 | |
| RI5 | shipped | verify artifact RI5; CI `change:test` ×3 on Node 20 | |
| RI6 | shipped | verify artifact RI6; CI `change:test` ×3 | |
| RI7 | shipped | verify artifact RI7; CI `change:test` ×3 | |
| RI8 | shipped | CI windows log: `80/80 change checks passed`, patterns written with `/` | Was `skip` at Test (no Windows) |
| RI9 | shipped | verify artifact RI9; CI `conformance` within `validate` pass; the `verify` job ran `change:test` | |
| RI10 | shipped | CI windows log: every `ignore-*` check passes except `ignore-starting-patterns-kept`, which is skipped on Windows by design | Windows `check-ignore -v -z` output now proven |

"Shipped" here means ready to merge into `release/2.0.0`. Merging PR #82 is the user's action. 2.0.0 is not published by this chain.

## PR / CI Readiness

- Base branch: `release/2.0.0` at `9ea31b4`
- Head branch: `feat/wp-r31m-change-checks` at `bbe990e` (pushed; `headRefOid` matches local HEAD)
- PR: https://github.com/JeelVankhede/agentsmyth/pull/82. Opened at the user's request. Body follows `~/.claude/PULL_REQUEST_TEMPLATE.md`. `mergeable: MERGEABLE`, `mergeStateStatus: CLEAN`
- CI provider: GitHub Actions, run `52576308715`
- CI status: **pass**

  | Check | Result | Job | Evidence |
  |---|---|---|---|
  | `validate` | pass (76s) | 162681278084 | `gh run view 52576308715` |
  | `verify (ubuntu-latest)` | pass (31s) | 162681278872 | `node: v20.20.2`, `87/87 verify checks passed`, `82/82 change checks passed` |
  | `verify (macos-latest)` | pass (33s) | 162681278729 | `node: v20.20.2`, `87/87 verify checks passed`, `82/82 change checks passed` |
  | `verify (windows-latest)` | pass (118s) | 162681278496 | `node: v20.20.2`, `83/83 verify checks passed, 4 skipped on this system`, `80/80 change checks passed, 2 skipped on this system` |

- **First run history (52529622318, at `033de6d`):**
  - What happened: `validate` and macos passed. ubuntu and windows each failed one check, `list-submodule-config`, with `git commit -qam moved failed: Author identity unknown`.
  - Why: the test committed inside a submodule clone with no identity. macOS guessed one from the host name, and the CI runners don't. It was a test bug, not a `checkChange` bug.
  - Fix: `bbe990e` gives that commit its own identity. Reproduced locally with `user.useConfigOnly=true`: 81/82 before the fix, 82/82 after. Logged in the task artifact under "CI fix".
- The two Windows skips in `change:test` are planned: `list-mode-only` (no execute bit) and `ignore-starting-patterns-kept` (no file name ending in a space). Each prints its reason in the log.
- Review status: not configured. No reviewer has been requested.
- Owner and next action: the user reviews and merges PR #82.

## Release Readiness

| Gate | Required | Status | Evidence |
|---|---|---|---|
| branch | yes | pass | `feat/wp-r31m-change-checks`, non-default, cut from `origin/release/2.0.0` at `9ea31b4`; working tree clean at `bbe990e` |
| pull_request | no (user-requested) | pass | PR #82, mergeable and clean |
| ci | no (made a condition by the verify artifact) | pass | all four checks pass (table above) |
| release | no | not applicable | 2.0.0 is `Unreleased` in CHANGELOG |
| package | no | not applicable | nothing published; `change.mjs` is under `bin/`, which `package.json` `files` already ships |
| docs | no | pass | CHANGELOG, CLAUDE.md and the mental map updated in `fc80d07` (RI9) |
| generated_output | when changed | not applicable | nothing under `src/workflow/`, `src/setup/` or `src/adapters/` changed; build leaves no tracked drift |
| source_of_truth | when configured | not applicable | `providers: []` |
| rollback | when release or handoff in scope | pass | defined below |

## Source-of-Truth Status

not required. `source-of-truth.yaml` has `default_required: false` and `providers: []`.

Drift recorded for Reflect, not acted on here:

- The Notion WP-R31m page differs from the brief on Q2, Q5, Q6 and Q8, says nothing about Q3, Q4 and Q7, and still shows its pre-build status.
- The WP-R31d page doesn't mention OI-129.

## Risk And Rollback

- **Residual risk:**
  1. Files hidden by a starting `.gitignore` rule or the person's global excludes (such as `node_modules/`) are invisible. This is a known limit in the brief and the CHANGELOG. Severity: low.
  2. Deleting a `!keep` line from a starting `.gitignore` can let an older rule hide a new file. The `.gitignore` edit itself still shows. Severity: low.
  3. Agent-tool state hidden through `.git/info/exclude` counts as `outside-plan` (T1). By the user's choice, WP-R31d handles this (OI-129). Nothing calls `checkChange` until then. Severity: none for this merge, real for WP-R31d.
  4. Size is stricter than house-rules (Q1, the user's choice). Severity: low.
- **Rollback trigger:** `checkChange` misjudges a change once WP-R31d calls it: a finding for a file inside the plan, or a missed file, protected path, test change or size.
- **Rollback action:**
  - Before merge: close PR #82.
  - After merge: revert the merge commit on `release/2.0.0` with `git revert -m 1 <merge-sha>`, through a PR.
  - Nothing outside the repo needs undoing.
- **Rollback owner:** user (repo maintainer).
- **Evidence required to roll back:** the `checkChange` call (`dir`, `base`, `files`, `step`), its findings, and `git diff --name-status <base>` for the same tree.
- **Limits:** nothing depends on `change.mjs` yet, so a revert removes only it, its suite, the CI step and the docs lines.

## Blocked Handoff

none.

## Architecture Notes

- role: Senior DevOps
- decision: recommend `ship`. Test held for one thing, CI evidence on three systems with Node 20, and that now exists from the job logs themselves, not only from the green check marks.
- decision: R10 and RI8 move from `skip` at Test to `shipped` here, on CI log evidence. No waiver was needed.
- constraint: the first CI run's failure was a test bug that only showed where git can't guess an identity. It is recorded, not hidden, and the fix was reproduced locally before it was pushed.
- tradeoff: none was taken. Nothing is waived.
- downstream:
  - WP-R31d calls `checkChange` after each step and owns OI-129.
  - WP-R31r reuses the size count.
  - WP-R31t retires the 1.1.1 `globToRegex`.
- downstream (Reflect follow-ups carried from Build, Review, Test and Ship):
  - The plan's gate groups were named by topic, not by the function each check calls (CL-3's second half, missed again).
  - The `check-artifacts` manifest pattern matched a cross-reference line.
  - This package is 1,585 lines against its own 800 limit.
  - The suite relied on git guessing an identity on the author's machine. Candidate rule: run suites locally with `user.useConfigOnly=true`.
  - Notion drift (above).

## Checkpoint Approval

- Checkpoint: ship-review
- Status: approved
- User's own words (verbatim, this turn): "Yes" (answering "Decision: do you approve this ship decision?")

## Exit Gate

- [x] Recommendation is `ship`.
- [x] Every R and RI has a coverage row, all `shipped`.
- [x] Rollback trigger, action and owner defined.
- [x] All configured gates checked or marked not applicable with config reference.
- [x] PR/CI status explicit with tool-output evidence.
- [x] Source-of-truth status explicit (not required).
- [x] User approved the ship decision (ship-review checkpoint): "Yes", 2026-12-29.

## Next Phase

Reflect. The user approved this ship decision. Merging PR #82 stays the user's action.
