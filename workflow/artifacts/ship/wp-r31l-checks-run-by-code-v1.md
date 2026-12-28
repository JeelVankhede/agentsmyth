---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: ship
status: ready-for-next-phase
created: 2026-12-28
updated: 2026-12-28
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/plans/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/reviews/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/verify/wp-r31l-checks-run-by-code-v1.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: ship-review
---

# WP-R31l — Checks run by code (agentsmyth verify) - Ship

## Inputs

- Verify: `workflow/artifacts/verify/wp-r31l-checks-run-by-code-v1.md`, recommendation `hold` until the pull request's `verify` job is green on ubuntu, macos and windows with Node 20. That was the only thing it held for. Its two `blocks_ship: yes` skipped checks (Windows run; Node 20) both name Ship as owner.
- Review: `workflow/artifacts/reviews/wp-r31l-checks-run-by-code-v1.md`, `pass-with-risk`, F1–F6 resolved, no open P0/P1. Its remaining risk was the same Windows and Node 20 evidence.
- `workflow/config/release.yaml`: branch gate required; pull request and CI not required by config. The user asked for the pull request ("Yes" to commit, push and open it into `release/2.0.0`), and the verify artifact makes the CI run the condition for Ship.
- `workflow/config/source-of-truth.yaml`: `mode: optional`, `default_required: false`, `providers: []`.
- `workflow/artifacts/finding-quality.yaml`: no row for this chain. Review ran single-agent and recorded no council rows. The only pending row (FQ-63) belongs to wp-r18.

## Ship Status

- Recommendation: **ship**
- Review result: pass-with-risk (F1–F6 resolved; the remaining risk was CI-only evidence, now supplied)
- Verification recommendation: hold for CI, which is now satisfied (see PR / CI Readiness)
- PR / CI: PR #81 open into `release/2.0.0`, mergeable and clean; all four checks pass at `14c9aaa`
- Source-of-truth: not required by config. One stale Notion line is a Reflect follow-up (see below)
- Release: not applicable. This merges into the unreleased `release/2.0.0` line; nothing is published
- **Step 4a applied:** `git fetch origin` at Ship start. `origin/release/2.0.0` and `origin/main` are both still at `a334c2b`, the branch's base. The branch was 0 behind and 5 ahead before the verify commit, so there was no divergence to surface.
- **Step 4b:** not needed, because the base did not advance. This chain allocated no new `OI-`, `WP-R` or `-v<N>` identifiers beyond its own `-v1` artifacts.
- **Step 6a applied:** F1–F6 are completed fixes, each with a check that failed before the fix (review artifact), so they are not presented as waivers. No Build or Review discovery is open, unresolved risk inside this chain's scope. The items listed under Reflect follow-ups below are outside it.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify artifact Manifest Coverage R1; CI `verify` ×3 run `verify:test` (R1-*, PACK-install) | |
| R2 | shipped | verify artifact R2; CI `verify` ×3 | |
| R3 | shipped | verify artifact R3; CI `verify` ×3 | |
| R4 | shipped | verify artifact R4; CI windows log `[PASS] R4-subdirectory`, `[PASS] R4-polyrepo-member` | Windows half was the open part; now passed |
| R5 | shipped | verify artifact R5; CI `verify` ×3 | |
| R6 | shipped | verify artifact R6; CI `verify` ×3 | |
| R7 | shipped | verify artifact R7; CI `verify` ×3 | |
| R8 | shipped | verify artifact R8 (incl. Manual QA 2); CI `verify` ×3 | `R8-no-shell` is POSIX-only and skipped on Windows by design. The Windows path is RI7 |
| R9 | shipped | CI ubuntu, macos and windows logs: `node: v20.20.2`, `[PASS] R9-nested-node-test` | Was `skip` at Test (no Node 20 locally). Now proven on the engines floor on all three systems |
| R10 | shipped | verify artifact R10; CI windows `[PASS] RI7-taskkill` | `E1-leftover` and `E1-ctrl-c` are skipped on Windows. This is the known limit the brief records under RI7 |
| R11 | shipped | verify artifact R11; CI `verify` ×3 | `R11-not-executable` is POSIX-only |
| R12 | shipped | verify artifact R12; CI `verify` ×3 | |
| R13 | shipped | verify artifact R13 (incl. Manual QA 1, 3, 4); CI `verify` ×3 | |
| R14 | shipped | CI: ubuntu `87/87 verify checks passed`, macos `87/87 verify checks passed`, windows `83/83 verify checks passed, 4 skipped on this system` | |
| R15 | shipped | verify artifact R15 (task artifact failing-first record) | |
| RI1 | shipped | verify artifact RI1; CI `verify` ×3 | |
| RI2 | shipped | verify artifact RI2 (`root-resolution:test` 28/28); CI `validate` pass | |
| RI3 | shipped | verify artifact RI3; CI `validate` pass | |
| RI4 | shipped | verify artifact RI4; CI `validate` pass | |
| RI5 | shipped | PR #81 checks: `verify (ubuntu-latest)`, `verify (macos-latest)`, `verify (windows-latest)` all `pass`, each with `node: v20.20.2` | Was `skip` at Test because the job had never run |
| RI6 | shipped | verify artifact RI6 | |
| RI7 | shipped | CI windows log: `[PASS] RI7-npm-through-verify` (npm through the `.cmd` route via cmd.exe), `RI7-find-windows`, `RI7-cmd-start`, `RI7-cmd-refuses`, `RI7-exe-direct`, `RI7-taskkill` | Was `skip` at Test (no Windows). Now proven on Windows |
| RI8 | shipped | verify artifact RI8; CI `verify` ×3 | |
| RI9 | shipped | verify artifact RI9 | |

"Shipped" here means ready to merge into `release/2.0.0`. Merging PR #81 is the user's action. 2.0.0 is not published by this chain.

## PR / CI Readiness

- Base branch: `release/2.0.0`
- Head branch: `feat/wp-r31l-checks-run-by-code` at `14c9aaa` (pushed; `headRefOid` matches local HEAD)
- PR: https://github.com/JeelVankhede/agentsmyth/pull/81. Opened at the user's request. Body follows `~/.claude/PULL_REQUEST_TEMPLATE.md`. `mergeable: MERGEABLE`, `mergeStateStatus: CLEAN`
- CI provider: GitHub Actions, run `52252253983`
- CI status: **pass**. All four checks pass on attempt 2:

  | Check | Result | Job | Evidence |
  |---|---|---|---|
  | `validate` | pass (1m18s) | 161593622448 | `gh pr checks 81` |
  | `verify (ubuntu-latest)` | pass (24s) | 161593677213 | attempt 1 log: `node: v20.20.2`, `87/87 verify checks passed` |
  | `verify (macos-latest)` | pass (39s) | 161593621094 | attempt 2 log: `node: v20.20.2`, `87/87 verify checks passed` |
  | `verify (windows-latest)` | pass (1m9s) | 161593623438 | attempt 1 log: `node: v20.20.2`, `83/83 verify checks passed, 4 skipped on this system` |

- **Attempt 1 history:**
  - What happened: ubuntu, windows and validate passed. `verify (macos-latest)` was `cancelled` after 15 minutes without running a step.
  - Why: the job annotation reads "The job was not acquired by Runner of type hosted even after multiple attempts", with GitHub's notice about macOS arm64 capacity. This was a runner-capacity failure, not a test result.
  - The re-run: `gh run rerun --failed` started attempt 2, which re-ran all four jobs. All passed. Windows and ubuntu therefore passed twice.
- The four Windows skips are the planned POSIX-only checks: `R11-not-executable`, `R8-no-shell`, `E1-leftover` and `E1-ctrl-c`. Each prints its reason in the log.
- Review status: not configured. No reviewer has been requested.
- Owner and next action: the user reviews and merges PR #81.

## Release Readiness

| Gate | Required | Status | Evidence |
|---|---|---|---|
| branch | yes | pass | `feat/wp-r31l-checks-run-by-code`, non-default, cut from `origin/release/2.0.0` at `a334c2b`; working tree clean after `14c9aaa` |
| pull_request | no (user-requested) | pass | PR #81, mergeable and clean |
| ci | no (made a condition by the verify artifact) | pass | all four checks pass (table above) |
| release | no | not applicable | 2.0.0 is `Unreleased` in CHANGELOG; the remaining 2.0.0 pieces (WP-R31d, w, x, …) are still to come |
| package | no | not applicable | nothing published; `PACK-install` proves the packed tarball installs and runs |
| docs | no | pass | CHANGELOG, CLAUDE.md, mental map and release checklist updated in `91b1cab` (RI4, RI9) |
| generated_output | when changed | pass | verify artifact RI3: build leaves no tracked drift; CI `validate` pass |
| source_of_truth | when configured | not applicable | `providers: []` |
| rollback | when release or handoff in scope | pass | defined below |

## Source-of-Truth Status

not required. `source-of-truth.yaml` has `default_required: false` and `providers: []`, and the user said not to change Notion this session.

One drift is recorded for Reflect, not acted on here: the Notion WP-R31l page still says commands run "through the shell". The user's Think decision Q1 (brief) replaced that with no shell.

## Risk And Rollback

- **Residual risk:**
  1. On Windows, a process a command leaves behind after its own tree has exited is not ended. Windows has no process groups. `taskkill /T` covers the live tree, but an orphan has left it. This is a known limit recorded in the brief (RI7) and in the CHANGELOG "Known limits". Severity: low.
  2. A Ctrl-C typed into a real terminal has not been tried. `E1-ctrl-c` sends SIGINT directly on POSIX (verify artifact, Skipped Checks, `blocks_ship: no`). Severity: low.
  3. The breaking changes are deliberate: non-text `env` values and shell syntax in `verification.yaml` now give exit 2. Repos that rely on either fail loudly, not silently. The upgrade handling belongs to WP-R31x.
  4. `node bin/agentsmyth.mjs verify` reports "Unknown command" because the hooks still call the old entry. Nothing calls verify through the hooks yet; WP-R31w owns this.
- **Rollback trigger:** merged `agentsmyth verify` misjudges a command's outcome (a pass reported as fail, or the reverse), leaves processes running on POSIX, or the new `bin/cli.mjs` entry breaks an existing command.
- **Rollback action:**
  - Before merge: close PR #81.
  - After merge: revert the merge commit on `release/2.0.0` with `git revert -m 1 <merge-sha>`, through a PR.
  - Nothing outside the repo needs undoing, because no package was published and no external system was written.
- **Rollback owner:** user (repo maintainer).
- **Evidence required to roll back:** the failing `agentsmyth verify` output (or `--json`) and the command line from `verification.yaml` that produced it.
- **Limits:** a revert also removes the CI `verify` job and the `package.json` `bin` change. Any later 2.0.0 piece built on `bin/lib/` must be reverted first.

## Blocked Handoff

none.

## Architecture Notes

- role: Senior DevOps
- decision: recommend `ship`.
  - Test held for exactly one thing: Windows plus Node 20 evidence from CI.
  - That evidence now exists from the job logs themselves, not only from the green check marks. The Windows log shows the `.cmd` route, PATHEXT lookup, quoting refusals and `taskkill` checks passing on `node: v20.20.2`.
- decision: R9, RI5 and RI7 move from `skip` at Test to `shipped` here, on CI log evidence. No waiver was needed.
- constraint: the macOS cancel on attempt 1 was a GitHub runner-capacity failure. It is recorded rather than hidden, and attempt 2 passed every job.
- constraint: `release.yaml` does not require PR or CI. They became gates because the verify artifact made the CI run its single hold condition, and because the user asked for the PR.
- tradeoff: none was taken. Nothing is waived.
- assumption: GitHub Actions warns that `actions/checkout@v4` and `actions/setup-node@v4` are forced onto Node 24 internally. The job's own `node` is still v20.20.2, which is what R9 and RI5 test. Reflect should note the warning as a future CI maintenance item.
- downstream:
  - WP-R31d builds the run loop on `runChecks()`.
  - WP-R31w must point the hooks at `bin/cli.mjs`.
  - WP-R31x must handle the two `verification.yaml` tightenings on upgrade.
- downstream (Reflect follow-ups carried from Build, Review and Test):
  - the Notion WP-R31l page says "through the shell"
  - the quoted `workspace_root` bug in all five root-resolution copies
  - the plan-template lesson: gate each layer on checks it can pass alone
  - leftover temp folders from earlier local runs
  - the Actions Node 20 deprecation warning

## Checkpoint Approval

- Checkpoint: ship-review
- Status: approved
- User's own words (verbatim, this turn): "Yes, approved"

## Exit Gate

- [x] Recommendation is `ship`.
- [x] Every R and RI has a coverage row, all `shipped`.
- [x] Rollback trigger, action and owner defined.
- [x] All configured gates checked or marked not applicable with config reference.
- [x] PR/CI status explicit with tool-output evidence.
- [x] Source-of-truth status explicit (not required).
- [x] User approved the ship decision (ship-review checkpoint): "Yes, approved", 2026-12-28.

## Next Phase

Reflect. The user approved this ship decision. Merging PR #81 stays the user's action.
