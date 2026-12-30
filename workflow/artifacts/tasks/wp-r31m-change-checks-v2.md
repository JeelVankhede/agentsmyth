---
slug: wp-r31m-change-checks
version: 2
artifact: task
status: ready-for-next-phase
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
skill_trigger_log:
  - skill: domain.interface-contract-designer
    decision: ran
    reason: "bin/** matches the contract glob. Check synchronous library compatibility."
  - skill: domain.quality-gates-validator
    decision: ran
    reason: "Standard task with real Git writes in scratch. Check isolation, failures and cost."
---

# WP-R31m — Change checks v2 - Task

## Active Phase

- Phase: Phase 10 complete. Build is ready for Review.
- Manifest IDs: R5, R9, R11, R12, RI9
- Exit gate: All repo checks pass, CI and documentation references remain, size and per-check evidence recorded.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Record failures on v1 | complete | R10, RI5 |
| Phase 2 - D1 local settings | complete | R13, RI4, RI6 |
| Phase 3 - D2 generated tests | complete | R14, R4, R7 |
| Phase 4 - D3 numstat paths | complete | R15, RI1, RI3, RI7 |
| Phase 5 - D6 starting ignore rules | complete | R18, RI10 |
| Phase 6 - D7 line terminators | complete | R19, R3, R6, RI8 |
| Phase 7 - RI11 isolation | complete | RI11 |
| Phase 8 - D4 moves | complete | R16, R2, RI2 |
| Phase 9 - D5 replacements | complete | R17, R1, R8 |
| Phase 10 - Compatibility | complete | R5, R9, R11, R12, RI9 |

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
| Part A handoff | feat/wp-r31m-v2-fixes | M bin/lib/change.mjs, M bin/lib/config.mjs, M test/run-change-tests.mjs, ?? workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Only planned files. Nothing staged. |
| Part B entry | feat/wp-r31m-v2-fixes | clean | HEAD 5759141. No upstream shown. No unrelated edits. |
| Phase 7 | feat/wp-r31m-v2-fixes | M bin/lib/change.mjs, M test/run-change-tests.mjs, M workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Unstaged. |
| Phase 8 | feat/wp-r31m-v2-fixes | M bin/lib/change.mjs, M test/run-change-tests.mjs, M workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Unstaged. |
| Phase 9 | feat/wp-r31m-v2-fixes | M bin/lib/change.mjs, M test/run-change-tests.mjs, M workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Unstaged. |
| Phase 10 and handoff | feat/wp-r31m-v2-fixes | M bin/lib/change.mjs, M test/run-change-tests.mjs, M workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Same paths. No upstream shown, nothing staged, no generated drift. |

## Scope

- Part A covered phases 1–6. Run change:test and validate at each gate. Phase 2 adds verify:test and root-resolution:test. Repeat the repo checks after Phase 6.
- Phase 7 covers the private comparison in bin/lib/change.mjs and its observer in test/run-change-tests.mjs. Run npm run change:test and npm run validate. Compare T8 costs against Part A.
- Phase 8 uses the same three paths for move detection, tests and evidence. Run npm run change:test and npm run validate.
- Phase 9 uses the same three paths for replacements, tests and evidence. Run npm run change:test and npm run validate.
- Phase 10 covers test/run-change-tests.mjs and workflow/artifacts/tasks/wp-r31m-change-checks-v2.md. Run all Verification Plan commands, check references, compare named outcomes and measure both diffs. The library at entry has blob ID a164fbf3d5d62f3fb2aa57e32c1d4b1e64d2a426.
- Out of scope: publication and staging. Phase 1 includes the later regression fixtures.

- Scope fence passed at each exit. Phases 7–9 each declared the library, runner and task shown in the branch table. The Phase 10 delta is the task alone. git hash-object confirmed the Phase 9 library and runner stayed unchanged. No unrelated work or waivers.
- Task record: workflow/artifacts/tasks/wp-r31m-change-checks-v2.md — scope and evidence — R10, R11. The first validate failed because check-scope-fence.mjs:193–199 selects the first plan for the slug (v1). It also rejected bin/lib/config.mjs at Phase 2. The manual fence includes this task and checks the v2 plan.

- check-manifest-coverage.mjs:83–112 combines versions by slug. It counted eight v2 IDs against the v1 review. File and verification rows reference the numbered phases below for the exact IDs.

## Changed Files

| Path | Change | IDs in Plan Phases Overview |
|---|---|---|
| workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Evidence | Phase 1 and Phase 10 |
| test/run-change-tests.mjs | Regression checks | Phases 1–9 |
| bin/lib/config.mjs | Git root lookup | Phase 2 |
| bin/lib/change.mjs | Rules, statistics, ignores, matching and private comparison for moves and replacements | Phases 3–9 |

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

The Part A change run passed 93/99 without skips. The build produced no tracked drift. git diff --check exited 0 with no output. git diff --numstat 5163052 -- bin test reported 40 additions and 19 deletions in change.mjs, 4 and 2 in config.mjs and 425 and 3 in the suite. Phase 10 owns the final size and compatibility record, including node bin/cli.mjs verify. Review waits for that evidence.

Phase 7. A scratch replay of the Phase 1 runner on 5163052 reproduced the recorded baseline. Part A at 5759141 had exactly the six outstanding failures. A scratch setup attempt initially used the same name for a log and directory. The retry used separate paths. Repeating the focused runner setup followed its bin symlink and made an untracked bin/bin symlink. I verified the target and removed that link. The final git status --short matched the three declared paths exactly. No tracked file outside scope changed.

The focused RI11 runs preceded the full suite. The linked worktree had a split index, a staged edit, a partially staged edit, an excluded path and a literal destination. The control hook fired. The strengthened observer set foreign Git paths, installed the monitor, saw the private index differ after add, then made real Git resolve a missing commit during numstat (128). Both outcomes preserved the index, shared files, cached raw diff, objects, worktree contents and modes, config, hook files and clear marker. The child saw an empty temp parent before fixture teardown. Success returned the unrelated addition, deletion and both edits. Each fixed diff used the same scratch index and object directory as the single add.

T8 sample. A scratch Node driver timed listChanges on the same repo with 1,000 tracked and 1,000 new files, then moved a 501-line file. Median of five after warmup. The observer counted spawnSync Git calls. Ordinary additions took 46.44 ms at 5759141 and 52.02 ms at Phase 7 (6 to 7 calls, no writes). With the move, 47.04 ms grew to 140.50 ms (6 to 10 calls, one private batch of 1,001 paths). The extra cost buys Git pairing. The old result included a separate 501-line addition and deletion. The new result had one zero-line rename. No latency target applies.

Phase 8. The deletion probe disables rename detection so an existing staged pair cannot mask a better untracked destination. Both fixed streams use Git's choice. A recovered exact match beat a similar staged file. The extra three-line addition appeared once and the starting exclusion stayed hidden. A pure move cost zero and a one-line edit cost two. A rewrite still cost 1,002. Two identical sources gave one pair and one deletion. The omitted name alone was outside the plan across all states and rename settings.

Phase 9. The private comparison consumes the whole batch. Re-reading a restored path as an ordinary addition had given 501 additions when neither stream listed it. Now an identical restoration yields an empty list and nothing-changed. A separate empty file and two-line file still appear. The replacement was M +801 −1. Both extensions, including the local exclude, were M +300 −0.

Phase 10. The combined parser and binary recount checks passed. Comparing the parsing loops against 5759141 with only the stats input line omitted gave no differences. The conditional-preservation check found the same duplicate guard, binary probe and whole-file count at the fallback. Its input intentionally excludes all privately compared candidates so a clean restoration stays clean.

## Regression Evidence

Both columns use `npm run change:test` on macOS arm64, Node v24.11.0 and Git 2.46.0. The left result repeats Phase 1 with the runner from 5759141 and the actual library and package from 5163052 in scratch. The right result uses the complete Phase 10 runner from the repo root. The expected failure and observed failure agreed for each of the 16 red checks. Hook silence is the positive control that Phase 1 required to pass. No fixture skipped.

| Check | Expected and observed on 5163052, exit 1 | Expected and observed in Phase 10, exit 0 |
|---|---|---|
| env-D1-local-settings | FAIL Foreign hook gave no protection and 800 | PASS Both lookups returned src/a.mjs and 5 |
| env-D1-local-findings | FAIL No findings under the hook | PASS Both runs returned protected and too-big at 11 over 5 |
| rule-D2-generated-test | FAIL Neither detector refused the generated test | PASS Both gave only not-a-test for that file |
| rule-D2-overlap | FAIL Only protected and test-changed | PASS Both remain with deletion copy and not-a-test |
| list-D3-numstat-paths | FAIL 901 became zero after staging. Prefix received the count | PASS 901 and too-big in each state. Leading tab, rename, prefix, binary and next path kept their counts |
| list-D3-numstat-stream | FAIL Portable tab path received zero | PASS 901 additions. Malformed, missing and unknown statistics threw with cause |
| list-D4-unstaged-move | FAIL Pure and edited moves gave A plus D at 1,002 | PASS One R at +0 −0 or +1 −1. Rewrite stayed at 1,002. Duplicate sources left one deletion |
| rule-D4-move-findings | FAIL Extra too-big on both omissions unstaged | PASS Only the omitted name was outside-plan under true, false and copies in each state |
| list-D5-recreated-path | FAIL Only D before staging | PASS M +801 −1, empty restoration and +300 extensions including the recovered path in each state |
| size-D5-replacement | FAIL No finding unstaged | PASS Only too-big at 802 over 800 in each state |
| ignore-D6-tab-rule | FAIL No finding for the hidden file | PASS outside-plan secret and too-big at 803 |
| ignore-D6-starting-lines | FAIL Exposed bom and hid near misses before and after commit | PASS Genuine rules kept their matches and near misses remained visible in both runs |
| match-D7-line-terminators | FAIL Three wildcard forms missed all four terminators | PASS All forms and configured roots matched. Single-segment forms still rejected slash |
| rule-D7-protected-newline | FAIL Neither step protected the path | PASS Both steps protected it. The tests step also gave not-a-test |
| list-RI11-isolated-index | FAIL No private add | PASS One literal batch and two fixed diffs shared scratch storage |
| list-RI11-hook-silence | PASS Control fired and checker stayed silent | PASS Control fired. No checker marker on either exit, including after the private write |
| list-RI11-midway-cleanup | FAIL No private write to trigger the failure | PASS Real add succeeded, numstat failed, Error carried cause, scratch was empty and snapshots matched |

The [v1 task, Phase 6](wp-r31m-change-checks-v1.md#phase-6---evidence-and-close-out-2026-12-29) records the original failing and passing cases. All 12 passed again in Phase 10. C2 covers test-changed, standards and outside-plan. E4 covers generated-allowed, generated-unlisted and generated-folder. E5 covers new-test-allowed, rename-test and delete-test. E6 covers uncommitted, staged and committed. The protected, every-rule, order and static-no-agent-records checks also passed.

### Compatibility and size

The Node 20 verify matrix still lists Linux, macOS and Windows in .github/workflows/ci.yml:94–119. Release runs the suite at .github/workflows/release.yml:71. CLAUDE.md:120,139 and docs/knowledge-map/repo-mental-map.md:54,95 still map the library and list the command. CHANGELOG.md:8,22,50 retains the 2.0.0 entry and starting-ignore limitation. These are local wiring checks. Ship owns fresh platform results.

| v2 code and tests from 5163052 | Added | Removed |
|---|---:|---:|
| bin/lib/change.mjs | 106 | 27 |
| bin/lib/config.mjs | 4 | 2 |
| test/run-change-tests.mjs | 456 | 3 |
| Total | 566 | 32 |

The v2 PR has 598 changed lines across three files. It stays below both warnings (1,500 lines and 25 files). From 9ea31b4 the combined changes are 1,776 additions and two deletions, 1,778 lines. That crosses the line warning and stays below the failure threshold. Lifecycle files are excluded.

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

Commands ran from the repository root unless marked scratch. Part B used an offline npm cache in $d/cache (npm_config_offline=true, npm_config_cache=$d/cache) for the sandbox. Node v24.11.0, Git 2.46.0 on macOS. Intermediate change runs expect exit 1 for the remaining regressions. Other checks expect exit 0.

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
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Part B entry | pass (0) | check-council-record: ok. Informational version skew only. |
| npm run change:test | Replay in scratch with git archive 5163052 bin/lib package.json and the Part A runner | fail (1) | 83/99, 16 check(s) failed |
| npm run change:test | Part B baseline | fail (1) | 93/99, 6 check(s) failed |
| npm run validate | Phase 7 scope and gate | pass (0) each | render-adapters: adapter shims are current |
| node "$d/ri/test/ri11.mjs" | Extracted RI11 fixtures against this library, before and after strengthening | pass (0) each | 3/3 change checks passed |
| npm run change:test | Phase 7 | fail (1) | 98/99, 1 check(s) failed. Only list-D5-recreated-path, identical restoration counted as A +501. |
| node "$d/t8.mjs" | Phase 7 sample | pass (0) | move new 10 1 [ 1001 ] 140.50 1001 { path: 'new', status: 'R', from: 'old', added: 0, removed: 0 } |
| npm run validate | Phase 8 scope and gate | pass (0) each | render-adapters: adapter shims are current |
| npm run change:test | Phase 8 | fail (1) | 98/99, 1 check(s) failed. Only list-D5-recreated-path, identical restoration. |
| npm run validate | Phase 9 scope and gate | pass (0) each | render-adapters: adapter shims are current |
| npm run change:test | Phase 9 | pass (0) | 99/99 change checks passed |
| npm run build | Phase 10 | pass (0) | `copied  bin/prompts.mjs` |
| npm run validate | Phase 10 scope and full run | pass (0) each | render-adapters: adapter shims are current |
| npm run change:test | Phase 10 | pass (0) | 99/99 change checks passed |
| npm run verify:test | Phase 10 | pass (0) | 87/87 verify checks passed |
| npm run root-resolution:test | Phase 10 | pass (0) | 28/28 root-resolution drift checks passed |
| npm run violations:test | Phase 10 | pass (0) | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | Phase 10 | pass (0) | 57/57 conformance checks passed |
| node bin/cli.mjs verify | Phase 10 | pass (0) | agentsmyth verify: every required check passed. |
| grep -n "change:test" CLAUDE.md docs/knowledge-map/repo-mental-map.md .github/workflows/ci.yml .github/workflows/release.yml | Phase 10 | pass (0) | .github/workflows/release.yml:71:          npm run change:test |
| grep -n "checkChange" CHANGELOG.md | Phase 10 | pass (0) | 50, starting ignore limitation |
| git diff --numstat 5163052 -- bin test | Phase 10 | pass (0) | 456 3 test/run-change-tests.mjs. Total 598. |
| git diff --numstat 9ea31b4 -- bin test | Phase 10 | pass (0) | 1290 0 test/run-change-tests.mjs. Total 1,778. |
| git diff --check | Part B | pass (0) | No output |
| git status --short --branch | Entry, phase gates and handoff | pass (0) | See Branch / Repo Status |
| git hash-object bin/lib/change.mjs test/run-change-tests.mjs | Before and after Phase 10 checks | pass (0) | Same library ID and runner 2e172da9ec007ef5a730fa1ef8c276cb0576106b |
| diff -u "$d/parser-before" "$d/parser-after" | Phase 10 parser comparison | pass (0) | No output |

The scratch commands used d=$TMPDIR/r31mb.7fbWxU. The baseline used `git archive 5163052 bin/lib package.json` extracted to $d/prior and a copy of test/run-change-tests.mjs from 5759141. The focused script used the same runner helpers and only the RI11 fixture section. The full runs used the whole suite.

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer
- decision: Keep the synchronous API and the existing Git and YAML helpers.
- constraint: Use built-ins only. Keep real Git state intact.
- tradeoff: A portable stream fixture checks framing even where the filesystem rejects control characters.
- SDK/library route. The exports, synchronous arguments, findings and Error contract remain compatible. This is a patch-level correction. Private helpers use Git's similarity decision. The disk fallback handles ordinary additions. The comparison refuses scratch inside the worktree.
- Unit and integration coverage are adequate for Build. The named checks assert fields, malformed streams, real Git success and a failure after the private write. The T8 sample confirms the single-batch bound and records the extra time.
- Security checks. The static dependency and artifact checks passed. Inspection of the added lines from git diff 5163052 -- bin test for credentials, passwords, tokens, private keys, authorization and secrets found only the D6 fixture name secret. No credentials are passed in arguments. The observer exercises hostile environment overrides. No type or lint configuration changed.
- Review should independently probe Git isolation and environment handling. Ship owns the Node 20 matrix. No local checks were skipped.

## Blockers

None. No open questions or waivers.

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | complete | 2026-12-30 | 83/99. Seven primary failures, two absent isolation signals and seven related failures. Hook and static checks passed. Scope passed against cumulative v2 touches. |
| Phase 2 | complete | 2026-12-30 | 85/99. env-D1-local-settings and env-D1-local-findings passed with env-hook-variables and all config checks. Verify and root resolution passed. Scope passed against cumulative v2 touches. |
| Phase 3 | complete | 2026-12-30 | 87/99. rule-D2-generated-test and rule-D2-overlap passed. Generated-only work still returns nothing-changed. Build allows the mixed addition. E4, E5, tests step and empty-work checks passed. Scope passed against cumulative v2 touches. |
| Phase 4 | complete | 2026-12-30 | 89/99. list-D3-numstat-paths and list-D3-numstat-stream passed. The 901-line path retained its count. Prefix, binary and ordinary counts stayed distinct. Malformed and unmatched stats threw with cause. Hostile config, algorithm, submodule, error and attribute checks passed. Scope passed against cumulative v2 touches. |
| Phase 5 | complete | 2026-12-30 | 91/99. ignore-D6-tab-rule reported outside-plan secret and too-big at 803. ignore-D6-starting-lines kept genuine rules and exposed near misses before and after commit. All ignore checks passed. Scope passed against cumulative v2 touches. |
| Phase 6 | complete | 2026-12-30 | 93/99. match-D7-line-terminators and rule-D7-protected-newline passed. All matcher and testfile checks passed. Single-segment wildcards still reject slash. No skips. Scope passed against cumulative v2 touches. |
| Phase 7 | complete | 2026-12-30 | All RI11 checks passed on both focused and full runs. Scope passed. The shared diff also paired moves and counted the replacement. |
| Phase 8 | complete | 2026-12-30 | Both D4 checks, list-rename, list-renames-config, size-rename-edits-only, size-untracked-counted and RI11 passed. Scope matched the same three paths. |
| Phase 9 | complete | 2026-12-30 | D5, E6, default and configured limits, alias and RI11 passed. Scope matched the same three paths. |
| Phase 10 | complete | 2026-12-30 | Full local verification passed. The per-check table, compatibility references and size are recorded. Only the task changed during this phase. |

## Part B entry failures (resolved)

- list-RI11-isolated-index — no private add or shared scratch storage.
- list-RI11-midway-cleanup — without a private write the observer never injects the failure.
- list-D4-unstaged-move — the unstaged move remains A plus D at 1,002 lines.
- rule-D4-move-findings — the same total adds too-big to both omission cases.
- list-D5-recreated-path — the staged deletion masks the disk replacement, restoration and extensions.
- size-D5-replacement — the unstaged replacement misses too-big at 802 over 800.
