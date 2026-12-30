---
slug: wp-r31m-change-checks
version: 2
artifact: task
status: in-progress
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
orchestration:
  phase: build
  status: in-progress
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R31m — Change checks v2 - Task

## Active Phase

- Phase: Phase 6 complete. Build resumes at Phase 7.
- Manifest IDs: RI11
- Exit gate: Private index, hook and cleanup checks pass.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Record failures on v1 | complete | R10, RI5 |
| Phase 2 - D1 local settings | complete | R13, RI4, RI6 |
| Phase 3 - D2 generated tests | complete | R14, R4, R7 |
| Phase 4 - D3 numstat paths | complete | R15, RI1, RI3, RI7 |
| Phase 5 - D6 starting ignore rules | complete | R18, RI10 |
| Phase 6 - D7 line terminators | complete | R19, R3, R6, RI8 |
| Phase 7 - RI11 isolation | pending | RI11 |
| Phase 8 - D4 moves | pending | R16, R2, RI2 |
| Phase 9 - D5 replacements | pending | R17, R1, R8 |
| Phase 10 - Compatibility | pending | R5, R9, R11, R12, RI9 |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | feat/wp-r31m-v2-fixes | clean | HEAD da39c4e. git diff --stat 5163052 -- bin test was empty. |
| Phase 1 | feat/wp-r31m-v2-fixes |  M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | In scope. |
| Phase 2 | feat/wp-r31m-v2-fixes |  M bin/lib/config.mjs,  M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | In scope. |
| Phase 3 | feat/wp-r31m-v2-fixes |  M bin/lib/change.mjs,  M bin/lib/config.mjs,  M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | In scope. |
| Phase 4 | feat/wp-r31m-v2-fixes |  M bin/lib/change.mjs,  M bin/lib/config.mjs,  M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | In scope. |
| Phase 5 | feat/wp-r31m-v2-fixes |  M bin/lib/change.mjs,  M bin/lib/config.mjs,  M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | In scope. |
| Phase 6 | feat/wp-r31m-v2-fixes |  M bin/lib/change.mjs,  M bin/lib/config.mjs,  M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | In scope. |
| Handoff | feat/wp-r31m-v2-fixes | M bin/lib/change.mjs, M bin/lib/config.mjs, M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Only planned files. Nothing staged. |

## Scope

- In scope: phases 1–6. Run change:test and validate at each gate. Phase 2 adds verify:test and root-resolution:test. Repeat the repo checks after Phase 6.
- Out of scope: phases 7–10, publication and staging. Phase 1 includes the later regression fixtures.

- Task record: workflow/artifacts/tasks/wp-r31m-change-checks-v2.md — scope and evidence — R10, R11. The first validate failed because check-scope-fence.mjs:193–199 selects the first plan for the slug (v1). It also rejected bin/lib/config.mjs at Phase 2. The manual fence includes this task and checks the v2 plan.

- check-manifest-coverage.mjs:83–112 combines versions by slug. It counted eight v2 IDs against the v1 review. File and verification rows reference the numbered phases below for the exact IDs.

## Changed Files

| Path | Change | IDs in Plan Phases Overview |
|---|---|---|
| workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Evidence | Phase 1 and Phase 10 |
| test/run-change-tests.mjs | Regression checks | Phases 1–9 |
| bin/lib/config.mjs | Git root lookup | Phase 2 |
| bin/lib/change.mjs | Rules, statistics, ignores and matching | Phases 3–6 |

## Implementation Log

Phase 1 against 5163052. The first run exposed a reused linked worktree and a no-op commit. Fresh worktrees and an empty restoration commit fixed those fixtures. The duplicate-source fixture now deletes both sources. The final baseline ran without skips.

- env-D1-local-settings read no protection and 800 under the foreign hook. Clean settings had src/a.mjs and 5.
- env-D1-local-findings returned [] under the hook. Clean findings were protected and too-big at 11 over 5.
- rule-D2-generated-test returned [] under both detectors. rule-D2-overlap returned protected and test-changed but lacked not-a-test.
- list-D3-numstat-paths counted 901 unstaged and zero staged and committed. The prefix received 901. The leading tab and rename lost their counts. list-D3-numstat-stream got zero instead of 901.
- ignore-D6-tab-rule returned [] for the 801-line secret. ignore-D6-starting-lines exposed bom and hid the changed rules' files before and after commit.
- match-D7-line-terminators missed all three patterns for each terminator. rule-D7-protected-newline missed protection in both steps.
- list-D4-unstaged-move returned A and D totaling 1,002 for pure and edited moves. rule-D4-move-findings added too-big to each outside-plan finding under all three settings.
- list-D5-recreated-path returned D for every unstaged recreation. size-D5-replacement returned [] before staging and too-big at 802 after staging and commit.
- list-RI11-isolated-index observed no private add. list-RI11-midway-cleanup could not inject the failure without a write. list-RI11-hook-silence passed. The control marker fired and stayed clear during both checks. Snapshots matched.
- The existing checks passed, including static-no-lib-import and static-no-dependencies.

Phase 2. npm pack hit EPERM opening /Users/jeelvankhede/.npm/_cacache/tmp/2e557214. R5-pack-lists-files and PACK-install passed on retry with an offline scratch cache. Both root lookups now use the cleaned Git environment. The caller retained all three variables.

The final change run passed 93/99 without skips. The build produced no tracked drift. git diff --check exited 0 with no output. git diff --numstat 5163052 -- bin test reported 40 additions and 19 deletions in change.mjs, 4 and 2 in config.mjs and 425 and 3 in the suite. Phase 10 owns the final size and compatibility record, including node bin/cli.mjs verify. Review waits for that evidence.

## Verification Items

| Phase | Verification target | Expected result |
|---|---|---|
| 1 | Record failures on v1 | Seven regressions and two missing isolation signals. Hook control fires and checker stays silent. |
| 2 | D1 local settings | Local settings, findings, hook environment, config, verify and root resolution pass. |
| 3 | D2 generated tests | Both D2 checks and E4, E5, tests step and empty work pass. |
| 4 | D3 numstat paths | Both D3 checks, hostile config, diff algorithm, submodules, errors and attribute recount pass. |
| 5 | D6 starting ignore rules | All ignore checks pass. |
| 6 | D7 line terminators | Matcher, test file and protected newline checks pass. |
| 7 | RI11 isolation | Private index, hook and cleanup checks pass. |
| 8 | D4 moves | Move checks pass. |
| 9 | D5 replacements | Replacement checks pass. |
| 10 | Compatibility | Full suite and evidence. |

## Command Results

All commands ran from the repository root. Node v24.11.0, Git 2.46.0 on macOS. Intermediate change runs expect exit 1 for the remaining regressions. Other checks expect exit 0.

| Command | Area | Outcome | Notes |
|---|---|---|---|
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | entry | pass (0) | check-council-record: ok. Informational version skew between profile v1.0.0 and CLI v1.1.1. |
| npm run validate | Initial task scope | fail (1) | Node.js v24.11.0 |
| npm run validate | Initial task IDs | fail (1) | Node.js v24.11.0 |
| npm run validate | Phase 1 scope | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Phase 1 fixture development | fail (1) | 17 check(s) failed |
| npm run change:test | Phase 1 fixture development | fail (1) | 16 check(s) failed |
| npm run change:test | Phase 1 fixture development | fail (1) | 16 check(s) failed |
| npm run change:test | Phase 1 | fail (1) | 16 check(s) failed |
| npm run validate | Phase 2 scope against v1 plan | fail (1) | Node.js v24.11.0 |
| npm run validate | Phase 2 scope | pass (0) | render-adapters: adapter shims are current |
| npm run verify:test | Phase 2 default cache | fail (1) | 2 check(s) failed |
| npm pack --dry-run --json | Phase 2 cache diagnosis | fail (255) | npm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal |
| npm run change:test | Phase 2 | fail (1) | 14 check(s) failed |
| env npm_config_cache=/private/tmp/wp-r31m-cache.bD6Y2U npm_config_offline=true npm run verify:test | Phase 2 | pass (0) | 87/87 verify checks passed |
| npm run root-resolution:test | Phase 2 | pass (0) | 28/28 root-resolution drift checks passed |
| npm run validate | Phase 2 | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Phase 3 | fail (1) | 12 check(s) failed |
| npm run validate | Phase 3 | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Phase 4 | fail (1) | 10 check(s) failed |
| npm run validate | Phase 4 | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Phase 5 | fail (1) | 8 check(s) failed |
| npm run validate | Phase 5 | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Phase 6 | fail (1) | 6 check(s) failed |
| npm run validate | Phase 6 | pass (0) | render-adapters: adapter shims are current |
| npm run build | After Phase 6 | pass (0) | copied  bin/prompts.mjs |
| npm run validate | After Phase 6 | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | After Phase 6 | fail (1) | 6 check(s) failed |
| env npm_config_cache=/private/tmp/wp-r31m-cache.bD6Y2U npm_config_offline=true npm run verify:test | After Phase 6 | pass (0) | 87/87 verify checks passed |
| npm run root-resolution:test | After Phase 6 | pass (0) | 28/28 root-resolution drift checks passed |
| npm run violations:test | After Phase 6 | pass (0) | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | After Phase 6 | pass (0) | 57/57 conformance checks passed |

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer
- decision: Keep the synchronous API and the existing Git and YAML helpers.
- constraint: Use built-ins only. Keep real Git state intact.
- tradeoff: A portable stream fixture checks framing even where the filesystem rejects control characters.
- downstream: Build owns the remaining comparison and compatibility gates. Review checks isolation independently. Ship owns the platform matrix.

## Blockers

Review waits for phases 7–10. The Build owner must resolve the failures below.

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | complete | 2026-12-30 | 83/99. Seven primary failures, two absent isolation signals and seven related failures. Hook and static checks passed. Scope passed against cumulative v2 touches. |
| Phase 2 | complete | 2026-12-30 | 85/99. env-D1-local-settings and env-D1-local-findings passed with env-hook-variables and all config checks. Verify and root resolution passed. Scope passed against cumulative v2 touches. |
| Phase 3 | complete | 2026-12-30 | 87/99. rule-D2-generated-test and rule-D2-overlap passed. Generated-only work still returns nothing-changed. Build allows the mixed addition. E4, E5, tests step and empty-work checks passed. Scope passed against cumulative v2 touches. |
| Phase 4 | complete | 2026-12-30 | 89/99. list-D3-numstat-paths and list-D3-numstat-stream passed. The 901-line path retained its count. Prefix, binary and ordinary counts stayed distinct. Malformed and unmatched stats threw with cause. Hostile config, algorithm, submodule, error and attribute checks passed. Scope passed against cumulative v2 touches. |
| Phase 5 | complete | 2026-12-30 | 91/99. ignore-D6-tab-rule reported outside-plan secret and too-big at 803. ignore-D6-starting-lines kept genuine rules and exposed near misses before and after commit. All ignore checks passed. Scope passed against cumulative v2 touches. |
| Phase 6 | complete | 2026-12-30 | 93/99. match-D7-line-terminators and rule-D7-protected-newline passed. All matcher and testfile checks passed. Single-segment wildcards still reject slash. No skips. Scope passed against cumulative v2 touches. |

## Checks still red

- list-RI11-isolated-index — no private add or shared scratch storage.
- list-RI11-midway-cleanup — without a private write the observer never injects the failure.
- list-D4-unstaged-move — the unstaged move remains A plus D at 1,002 lines.
- rule-D4-move-findings — the same total adds too-big to both omission cases.
- list-D5-recreated-path — the staged deletion masks the disk replacement, restoration and extensions.
- size-D5-replacement — the unstaged replacement misses too-big at 802 over 800.
