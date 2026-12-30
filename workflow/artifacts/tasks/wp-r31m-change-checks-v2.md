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

- Phase: Phase 10 complete. Part C (Review fixes F1 to F5) and Part D (Q2 and Q3) are implemented. Every repo check passes, `npm run validate` included. Q4 is open and does not block.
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

IDs follow the plan's Repo Impact Map, as the Review's F5 lists them. Part C rows come last. The rows use a table, not `- path` lines: `check-scope-fence.mjs:193–199` reads `- path` lines against the first plan for the slug (v1). In that format, this task and `bin/lib/config.mjs` fail Phase 10 of the v1 plan.

| IDs | Path | Change |
|---|---|---|
| R11 | workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Evidence for Phases 1 to 10 |
| R10, R13, R14, R15, R16, R17, R18, R19, RI11 | test/run-change-tests.mjs | Regression checks for Phases 1 to 9 |
| R13, RI4, RI6 | bin/lib/config.mjs | Git root lookup, Phase 2 |
| R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI7, RI8, RI10, RI11 | bin/lib/change.mjs | Rules, statistics, ignores, matching and the private comparison for moves and replacements, Phases 3 to 9 |
| R1, R2, R8, R16, R17, RI1, RI3, RI7, RI11 | bin/lib/change.mjs (Part C) | Raw counts for filtered files (F1, Q1). The add gets `--sparse` and `--ignore-errors`, and folders and refused names are counted from disk (F2). Temp folder fallback and a C-quoted alternate (F3). `-l1000` (F4) |
| R10, R1, R8, R16, R17, RI1, RI7, RI11 | test/run-change-tests.mjs (Part C) | `size-F1-*`, `list-F1-*`, `list-F2-*`, `list-F3-*` and the rename limit in `list-hostile-config` |
| RI9 | CHANGELOG.md (Part C) | The Q1 consequence under the WP-R31m entry |
| R11 | workflow/artifacts/tasks/wp-r31m-change-checks-v2.md (Part C) | The Part C record and these IDs |
| R1, R2, R8, R16 | bin/lib/change.mjs (Part D) | Q3. A filtered file's base goes through a trusted smudge (`baseReader`), and filtered deletions and additions are paired again on real content (`pairFilteredMoves`) |
| R10, R1, R8, R16 | test/run-change-tests.mjs (Part D) | `list-Q3-*` and `size-Q3-*` |
| R11 | src/workflow/validators/check-manifest-coverage.mjs (Part D) | Q2. A review of version N is checked against tasks of version N or lower |
| R11 | test/run-conformance-tests.mjs, test/run-violation-tests.mjs and their new fixtures (Part D) | Q2. `coverage-versioned`, `jx` and `jy` |
| RI9 | CHANGELOG.md, workflow/artifacts/open-items.yaml (Part D) | The Q2 fix and the Q3 consequence. OI-138 for `check-scope-fence` |
| R11 | workflow/artifacts/tasks/wp-r31m-change-checks-v2.md (Part D) | The Part D record |
| R1, R2, R3, R4, R5, R7, R8, R15, R16, R17, RI1, RI2, RI3, RI7, RI8, RI11 | bin/lib/change.mjs (Part F) | H1–H9 and the Q6 refusal. Attribute lookups from the base tree, the disk and Git, trusted driver origins, a private index for every comparison, converted D and A kept out of pairing, strict names, pinned recount, restoration check, per-side generated rule |
| R10, R1, R2, R5, R8, R16, RI3, RI7 | test/run-change-tests.mjs (Part F) | `rule-H1-*`, `rule-Q6-*`, `list-Q6-lfs-normal`, `list-H2-*` to `size-H9-*`, `list-F-racy-private-index`, and Q6 fixtures for the F1, G1, G5 and Q3/Q5 checks |
| RI9 | CHANGELOG.md (Part F) | One line for the refusal |
| R11 | workflow/artifacts/tasks/wp-r31m-change-checks-v2.md (Part F) | The Part F record |
| R1, R2, R3, R5, R7, R8, R16, RI1, RI4, RI7, RI8 | bin/lib/change.mjs (Part G) | J1–J6 and Q10. No replace refs, a refusal for a moved work tree, no per-path pathspecs and one batched blob read, the lookup repo's `core.ignorecase`, names kept as bytes, `GIT_ATTR_SOURCE` dropped, and a local driver identical to a trusted one |
| R10, R1, R2, R5, R8, R16, RI1, RI4, RI7, RI8 | test/run-change-tests.mjs (Part G) | `rule-J1-*`, `rule-J2-*`, `list-J2-*`, `list-J3-*`, `list-J4-*`, `rule-J4-*`, `list-J5-*`, `env-J6-*` and `rule-Q10-*` |
| RI9 | CHANGELOG.md (Part G) | The refusal line, for Q10 and J2 |
| R11 | workflow/artifacts/tasks/wp-r31m-change-checks-v2.md (Part G) | The Part G record |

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

- Parts A and B: none.
- Part C: Q2 (below). `npm run validate` exits 1 with 8 issues against the v1 review, and no change inside this phase's touches can clear them. No waivers.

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

## Part C — review fixes

Entry 2026-12-30. Branch feat/wp-r31m-v2-fixes at f7a9904, `git status --short --branch` clean. `node bin/cli.mjs check --phase build --slug wp-r31m-change-checks` exit 0, `check-council-record: ok`. The Review (`workflow/artifacts/reviews/wp-r31m-change-checks-v2.md`) returned hold with F1, F2 and F5 as blockers. This part fixes F1 to F5. None is deferred.

### Review Q1 decision

## Review Q1 answer (WP-R31m v2)

- Decision: option (b). Recount every changed path that carries a `filter` attribute from its raw bytes
  (one `git check-attr -z --stdin filter` call over the changed paths, then the existing `recount` /
  `countLines`), in the untracked, staged and committed states. Binary content (`hasNul`) still counts 0,
  exactly as the existing binary rule does.
- Recorded as: decided by the orchestrator (Claude Code) on 2026-12-30 under the standing delegation for
  this release's checkpoint decisions.
- Consequence to record in CHANGELOG: text files stored through a filter (for example Git LFS) now count at
  their real line count.

### Scope

- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, this task, `workflow/artifacts/open-items.yaml`, `CHANGELOG.md`. The review artifact is not edited.
- Order for each finding: add the named checks, run them red against the f7a9904 library, fix, run them green.
- F1 and Q1(b): one `git check-attr -z --stdin filter` call. Every changed path with a filter is counted again from raw bytes, in the unstaged, staged and committed states.
- F2: `--sparse` and `--ignore-errors` on the private add. Folder entries stay out of the batch. The private index is listed afterwards, and any candidate missing from it is counted from disk.
- F3: a fixed system temp folder when `tmpdir()` is inside the worktree. C-style octal quoting for the alternate object path.
- F4: a fixed rename limit in `DIFF`. Choose it by trial.
- F5: `— IDs:` tags on every Changed Files entry, using the Review's mapping.
- The open filter-command item: an open item, unless the F1 fix stops the filter from running.

### Planned Changed Files

- `bin/lib/change.mjs` — F1 to F4 — IDs: R1, R2, R8, R16, R17, RI1, RI3, RI7, RI11
- `test/run-change-tests.mjs` — new F1 to F4 checks — IDs: R10, R1, R8, R16, R17, RI1, RI11
- this task — Part C record and F5 tags — IDs: R11
- `workflow/artifacts/open-items.yaml` and `CHANGELOG.md` — open item if needed, Q1 consequence — IDs: RI9

### Implementation (Part C)

- F1 and Q1(b). `filteredPaths` makes one `git check-attr -z --stdin filter` call over the candidates before the comparison. A second call covers changed files on disk that were not candidates. A path counts as filtered when its `filter` value names a driver, which means anything except `unspecified`, `unset` and `set` (Git only runs a driver it can name). Each filtered regular file that is not a deletion is counted from disk through `rawCount`: `countLines` for `A` (0 with a NUL), and `recount(readBase(from ?? path), readDisk(path))` for `M` and `R`. Deletions keep Git's count, because the stored base blob is the only copy of the base.
- Filtered candidates also stay out of the private batch, so Git never runs a configured filter on a file that was never tracked. `list-F1-filter-command` shows this with and without a deletion. That removes the need for the open item the Review's Residual Risk names, so none was added. Filters still run on tracked, modified files, as they did in v1. A candidate left out of the batch can still replace a deleted path (D5), so a `D` entry whose path is a file on disk becomes `M` with a raw recount (`list-F1-filter-recreated`).
- F2. The private add gets `--sparse` and `--ignore-errors`. Exit 0 or 1 is accepted, and any other exit throws. After the add, `ls-files -z` lists the private index. Candidates missing from it (folder entries ending `/`, which never enter the batch, and names Git refuses) go to `remaining` and are counted from disk, as on the ordinary path. Trial: with `--ignore-errors`, `git add -N` of `GIT~1/f.txt`, `.git./x`, `ok.txt` and `a\nb` exits 1, names the two refused paths, and indexes the other two. Without it, it exits 128 and indexes nothing.
- F3. `scratchParent(top)` returns `tmpdir()`, or the fixed system folder (`/tmp`, or `%SystemRoot%\Temp` on Windows) when `tmpdir()` is inside the worktree. It throws only if both are inside. `recount` uses it too, so no scratch file is ever written into the worktree. The alternate object path is C-quoted (`cQuote`): `\`, `"` and control bytes become escapes, octal for the control bytes. Everything else stays raw.
- F4. `DIFF` ends in `-l1000`. Trial (`$TMPDIR/r31mc/trial2.mjs`), with `diff.renameLimit=1` and N edited moves under distinct base names: `-l0`, `-l1000` and `-l2000` all paired every move at N = 2, 900 and 1,100 under `-l0`. At N = 1,100, `-l1000` gave 0 R, 1,100 A and 1,100 D in 38 ms, against 277 ms for `-l0`. At N = 2,000: `-l0` 687 ms, `-l1000` 70 ms. Why `-l1000`: it is Git's own default, the person's setting no longer matters, and the cost stays bounded. `-l0`'s cost grows with sources times destinations. Below the bound both give the same result. Above it a change has more than 1,000 edited moves, each worth at least +1 −1, which already exceeds the default limit of 800.
- Call cost (`$TMPDIR/r31mc/trial3.mjs`, same disk states for the f7a9904 library and this one): one modified and one untracked file went from 7 to 9 Git calls. Adding a deletion went from 10 to 13. Results were identical.
- Q1(b) side effect, same trial. A filter that stores one hash line, as Git LFS does, with a 900-line file moved and unchanged. f7a9904: `R a.big>b.big +0-0` staged and unstaged. Now: `R +900-1` staged, and `D a.big -1` plus `A b.big +900` unstaged. Both total 901. See Q3.
- `test/run-change-tests.mjs`: `repo()` takes an optional parent folder for `list-F3-control-path`. Everything else is new checks, plus the F4 block in `list-hostile-config`.

### Regression Evidence (Part C)

Red: `npm run change:test` from the repo root, with the Part C runner and the f7a9904 library. `git diff --quiet f7a9904 -- bin` confirmed the library was unchanged. Exit 1, `98/110 change checks passed`, `12 check(s) failed`. Every failure is an assertion or a thrown `Git comparison failed` from `listChanges`. None is an import failure. Green: the same command after the fix, exit 0, `110/110 change checks passed`, no skips on macOS. Output: `$TMPDIR/r31mc/red.out`, `$TMPDIR/r31mc/final-change:test.out`.

| Check | Expected | Observed on f7a9904 (exit 1) and reason | After the fix (exit 0) |
|---|---|---|---|
| size-F1-filter-untracked | `A new.big +900` and too-big at 900 without a deletion; plus `D keep -1` and 901 with one | FAIL, with a deletion `A new.big +1`. The private diff counted cleaned content. Without a deletion it passed (ordinary path, raw count) | PASS |
| size-F1-filter-staged | Same, staged (`.git/info/attributes` and `.git/config`) | FAIL in both cases, `A new.big +1`. The index blob is cleaned | PASS |
| size-F1-filter-committed | Same, committed, with the filter in a starting `.gitattributes` | FAIL in both cases, `A new.big +1` | PASS |
| list-F1-filter-command | A marker filter never runs during `listChanges`, with or without a deletion | FAIL, `filter ran with deletion=true` | PASS |
| list-F1-filter-recreated | `git rm --cached` of a filtered file, then 900 lines on disk: `M old.big +899 -0` | FAIL, `[]`. The cleaned content matched the base, so nothing was listed | PASS |
| list-F2-sparse | v1: `D in/keep.txt -1`, `A in/new.txt +3`, `A out/new.txt +10` | FAIL, throws `...matched paths that exist outside of your sparse-checkout definition` | PASS |
| list-F2-nested-no-commit | v1: `A nested/ +0 -0`, `D old -1` | FAIL, throws `'nested/' does not have a commit checked out` | PASS |
| list-F2-nested-commit | v1: `A nested/ +0 -0`, with and without a deletion | FAIL, `A nested +1` with a deletion | PASS |
| list-F2-refused-name | v1: `A .git./f.txt +4`, `A GIT~1/f.txt +4`, `A ok.txt +1`, `D old -1` | FAIL, throws `invalid path '.git./f.txt'` | PASS (skipped on Windows) |
| list-F3-temp-inside | `TMPDIR`, `TEMP` and `TMP` set to an ignored `.tmp/` in the worktree: `A new +1`, `D old -1`, and `.tmp/` left empty | FAIL, throws `temporary directory is inside the checked worktree` | PASS |
| list-F3-control-path | The repo under `ctl\u0001x`, `nl\nx` and `q"\x`: `A new +1`, `D old -1` | FAIL for `ctl\u0001x` only (`unable to normalize alternate object path`). The other two passed, because JSON and C share those escapes | PASS (skipped on Windows) |
| list-hostile-config (extended) | With `diff.renameLimit=1`, two edited moves are `R +1 -1` both unstaged and staged | FAIL, `A +50` and `D -50` for each move in both states | PASS |

The not-tested branch: `scratchParent` throwing when the fallback is also inside the worktree. That needs a repo whose root contains `/tmp`, and this session may not write outside the worktree and `$TMPDIR`. The 98 checks that already existed are the before/after comparison for the changed batch boundary. All of them passed before and after the fix.

### Command Results (Part C)

| Command | Area | Outcome | Notes |
|---|---|---|---|
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Part C entry | pass (0) | check-council-record: ok |
| node $TMPDIR/r31mc/trial1.mjs | scratch, F2 and F1 flags | pass (0) | `--ignore-errors` exit 1 with two refused names. `check-attr` reported `n.big filter cut` |
| node $TMPDIR/r31mc/trial2.mjs 2, 900, 1100, 2000 | scratch, F4 limit | pass (0) | 2000 -l1000 70ms R 0 A 2000 D 2000 |
| npm run change:test | Part C red, f7a9904 library | fail (1) | 98/110 change checks passed, 12 check(s) failed |
| npm run change:test | Part C first green | pass (0) | 110/110 change checks passed |
| node $TMPDIR/r31mc/trial3.mjs (f7a9904, then Part C) | scratch, cost and Q3 | pass (0) each | move unstaged D a.big +0-1, A b.big +900-0 total 901 |
| npm run validate | F5 with `- path` lines | fail (1) | check-scope-fence: failed with 3 issue(s), against the v1 plan's Phase 10 |
| npm run validate | F5 table, ID first | fail (1) | check-manifest-coverage: failed with 8 issue(s). All against the v1 review (Q2) |
| npm run build | Part C final | pass (0) | copied  bin/prompts.mjs |
| npm run validate | Part C final | fail (1) | check-manifest-coverage: failed with 8 issue(s) (Q2) |
| the 16 validators after check-manifest-coverage, each run alone with AGENTSMYTH_HOME=src/workflow | Part C final | pass (0) each | validate stops at the first failure |
| node scripts/validate-example.mjs; node scripts/render-adapters.mjs | Part C final | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Part C final | pass (0) | 110/110 change checks passed |
| npm run verify:test | Part C final | pass (0) | 87/87 verify checks passed |
| npm run root-resolution:test | Part C final | pass (0) | 28/28 root-resolution drift checks passed |
| npm run violations:test | Part C final | pass (0) | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | Part C final | pass (0) | 57/57 conformance checks passed |
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Part C final | pass (0) | check-council-record: ok |
| git diff --numstat 5163052 -- bin test | Part C size | pass (0) | change.mjs 171/33, config.mjs 4/2, suite 621/6. 837 lines, under 1,500 |
| git diff --check | Part C | pass (0) | No output |

`$TMPDIR` is `/var/folders/nt/_rr9ycln2x94rklvjw0g_1mh0000gn/T`.

### Questions (Part C)

- **Q2 — blocking. `npm run validate` can't exit 0 through this phase's touches.** `check-manifest-coverage.mjs:83–124` merges the IDs of every task for the slug (v1 and v2) into one set. It then compares that set with each review's `manifest_ids`, in both directions. The v2 review needs all 30 IDs. The v1 review (`manifest_ids` R1–R12, RI1–RI10) rejects any ID outside its 22. Before F5's tags, the v2 review failed on 8 missing IDs. After them, the v1 review fails on the same 8 (R13–R19, RI11) as `does not declare manifest_id … but a task Changed Files entry touches it`. `check-scope-fence.mjs:193–199` has the same version blindness: it reads the first plan for the slug. Options: (a) pair each review with the tasks of its own version (`<slug>-v<N>` and `-v<N>-p<M>`) in `check-manifest-coverage`, with a violations fixture, and record the same fix for `check-scope-fence` as an open item; (b) widen the v1 review's `manifest_ids` (this rewrites a closed artifact); (c) remove the v2 tags and leave the v2 review failing. **Recommendation: (a).** It is the validator's real defect, and it ships to consumers who version a slug. It touches `src/workflow/validators/`, which is outside this phase. F5's tags are in place, as the Review mapped them.
- **Q3 — not blocking. A move of a file stored through a pointer-style filter counts as a rewrite.** Under Q1(b), `R` entries are recounted from the stored base (the pointer) against the raw bytes on disk. A 900-line file moved unchanged now counts 901 lines staged and unstaged, where it counted 0 before. The results agree across states. Options: (a) keep it; (b) keep Git's count for `R100` pairs of filtered files. Identical stored content means identical raw content for Git LFS, but not for a filter that drops content such as `head -n 1`, so this would reopen F1 for such filters. **Recommendation: (a).** It fails closed and matches the decision as written.

### Architecture Notes (Part C)

- role: Senior Engineer
- decision: Q1(b) applies to the counts of changed files on disk that a filter stores, in every state. Deletions keep Git's count.
- decision: Filtered candidates and folder entries never enter the private batch. Q1(b) recounts their lines anyway, so pairing them would buy no accuracy, and leaving them out means Git never runs a configured filter on an untracked file. This replaces the open item the Review proposed.
- decision: `-l1000`, chosen by trial (Implementation, F4).
- tradeoff: `--ignore-errors` plus listing the private index sends any candidate Git would not index to the raw count, never to a throw. A real failure (exit other than 0 or 1, a bad base, a failing diff) still throws with its cause (`list-RI11-midway-cleanup`).
- constraint: `git add --sparse` requires a Git version that has the flag. CI runners have current Git. A very old local Git would make the private path throw, which fails closed.
- assumption for Review and Test: re-run the Review's probes A, B, C, D, E, F and K against this code. The temp fallback to `%SystemRoot%\Temp` and the shell filter in `list-F1-filter-command` are proven only by the `windows-latest` CI run (Ship).
- downstream: on a repo that uses Git LFS, every filtered text file is now counted at its real size (CHANGELOG). Q3 records the move case.

### Branch / Repo Status (Part C)

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Entry | feat/wp-r31m-v2-fixes | clean | HEAD f7a9904 |
| Handoff | feat/wp-r31m-v2-fixes | M CHANGELOG.md, M bin/lib/change.mjs, M test/run-change-tests.mjs, M workflow/artifacts/tasks/wp-r31m-change-checks-v2.md | Only declared paths. Nothing staged. `open-items.yaml` unchanged (no item needed). Build left no generated drift |

### Phase Completion Log (Part C)

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Part C — review fixes | blocked | 2026-12-30 | F1–F4 fixed, 12 checks red then green, 110/110. F5 tags added. Validate is blocked on Q2 |

## Part D — Q2 and Q3

Entry 2026-12-30. Branch feat/wp-r31m-v2-fixes at b58eaf0, `git status --short` clean. `node bin/cli.mjs check --phase build --slug wp-r31m-change-checks` exit 0, `check-council-record: ok`. Q2 and Q3 were decided by the orchestrator on 2026-12-30 under the standing delegation. Q2: fix the validator here, because it blocks this package's own `npm run validate`. Q3: neither (a) nor (b) as written. A1 (a pure move counts only its edited lines) and F1 must both hold. Find a design by trial, or stop and report.

### Scope (Part D)

- Touches: `src/workflow/validators/check-manifest-coverage.mjs` and its generated copy from `npm run build`, two new conformance fixture folders, two new violations fixture folders, `test/run-conformance-tests.mjs` and `test/run-violation-tests.mjs` (fixture registration only), `bin/lib/change.mjs`, `test/run-change-tests.mjs`, this task, `workflow/artifacts/open-items.yaml`, `CHANGELOG.md`.
- Q2 order: fixtures first, red on the b58eaf0 validator, then the fix, then green.
- Q2 rule: a review of version N is checked only against the slug's tasks of version N or lower, `-p<P>` parts included.
- `check-scope-fence.mjs:193–199` has the same defect. It is not fixed here. It becomes OI-138.
- Q3 order: trials in `$TMPDIR` first, then named checks red on the b58eaf0 library, then the fix, then green.

### Implementation (Part D)

- Q2. In `check-manifest-coverage.mjs`, a review's `version` picks its tasks. A review of version N is checked against the slug's tasks of version N or lower, every `-p<P>` part included. A review with no usable version keeps the old rule, all tasks. The no-task error keeps its wording and adds `at version N or lower`, so fixture `ha` still names its rule. In this repo, `wp-r31m-change-checks` v1 is now checked against 1 task and v2 against 2. `wp-r8-behavior-tuning` v1 to v4 are each checked against its one task, as before (`$TMPDIR/r31md/final-validate.out`).
- Q2, the other validator. `check-scope-fence.mjs:190–199` still reads `planCandidates[0]`. It is not fixed here. It is OI-138, with the Part C table-format workaround.
- Q3, the base side. `baseReader` reads a filtered path's base through `git cat-file --filters <base>:<path>` (the smudge, as checkout writes the file). It does this only when every `filter.<driver>.smudge` and `filter.<driver>.process` value is in global or system scope (`git config --show-scope --get-all`). This is the trust rule Q8 uses for ignore rules. Otherwise, or if the smudge fails, the base is the stored blob, as in Part C. Each path is read at most once.
- Q3, pairing. Git pairs filtered files on what the filter stores, so it misses an edited move (trial T3), and an unstaged destination never enters the private batch (Part C). `pairFilteredMoves` writes each filtered `D` entry's base side to `old/d<i>` and each filtered `A` file on disk to `new/a<j>`, in a scratch folder under `scratchParent`. It then runs one `git diff --no-index -M --numstat` there, with an empty attributes file and `GIT_ATTR_NOSYSTEM=1`, using the fixed `DIFF` options. A reported pair becomes `R` with that diff's counts. Unpaired files keep their own counts. A deletion still keeps Git's count. It runs only when there is both a filtered deletion and a filtered addition.
- Q3, recount. Filtered `M` and Git-paired `R` entries are recounted against the same base side (`rawCount`). The filter lookup now also covers deletions and the old names of moves, in the same single `check-attr` call.
- A1 and F1 both hold. With a trusted pointer driver, a move counts its edited lines. With the F1 filter (`clean = head -n 1`, no smudge) there is no smudge to trust, so every count is still raw disk bytes against stored bytes.

### Trials (Part D)

Scripts in `$TMPDIR/r31md/`. The pointer filter is `clean.sh` and `smudge.sh` (store by sha256, three-line pointer, smudge passes non-pointers through). Git 2.46.0, macOS.

| Trial | Result |
|---|---|
| T1 `t1.mjs`: `git diff --no-index -M` over two folders | Pairs across folders: `R100 old/d0 new/a0`. Unpaired files stay `A` and `D` |
| T2 `t1.mjs`: `cat-file --filters HEAD:a.big` | Pointer filter: stored blob 3 lines, `--filters` 900 lines, marker `smudge`. So it runs the configured smudge command. Deleted on disk: same. `head -n 1` with no smudge: 1 line, no command. Path missing at base: exit 128 |
| T3 `t1.mjs`: Git's own pairing of a pointer move | Unchanged staged: `0 0 a.big => b.big`. Edited staged: `D -3`, `A +3`, not paired. Unstaged: only `D -3` |
| T4 `t2.mjs`, `t4.mjs`: `-z --numstat` of `--no-index` | Same-named files are compared directly, so names must differ. Every entry is a pair, and an unpaired file has `/dev/null` on its other side |
| T5 `t2.mjs`: `git config --show-scope --get-all` | `global\tcat`, `local\tevil`, both lines when both are set, `command\tx` for `-c`, exit 1 when unset |
| `t3.mjs` on b58eaf0, then on Part D: Git calls on ordinary changes | One modified and one untracked file: 9 calls on both. Adding a deletion: 13 calls on both. Same results |
| `t3.mjs`, driver in global config | Unchanged move: b58eaf0 903 lines in all three states, Part D `R a.big>b.big +0-0`. Edited move: b58eaf0 904, Part D `R +1-0`. The smudge runs once. The clean never runs unstaged. Staged and committed show `clean,clean` on both libraries: that is Git's own diff of the tracked file |
| `t3.mjs`, driver in the repo's own config | 903 and 904 in every state on both libraries. No smudge runs |
| `t3.mjs`, hostile smudge in global config (`cat` of the file on disk), 1,800 lines | b58eaf0: 1,803. Part D: 0, for an edit and for a move. This is the trust boundary (Q4) |
| `t3.mjs` repeated 3 times | Counts identical. Whether Git's own diff re-cleans a staged file (`clean,clean`) varied once between runs. That is Git's index stat check, and it happens on b58eaf0 too |

### Regression Evidence (Part D)

Q2 red. The new conformance check `coverage-versioned` ran against the b58eaf0 validator: `npm run conformance:test` exit 1, `57/58 conformance checks passed`. The direct run showed `multi-v1.md does not declare manifest_id R2` and `R3`. Violations, same validator: exit 1, `240/241 violations detected`. `jx` was `[WRONG] … rejected by the right rule, but the output also contradicts it`, because the v1 review was blamed for R2. `jy` passed. It is a guard: a fix that judged a review only against its own version would fail it. Q2 green: conformance exit 0, `58/58`, and violations exit 0, `241/241`. One intermediate run failed `shipped-neutrality` (a tracker ID in a source comment) and fixture `ha` (changed wording). Both were fixed before the green run.

Q3 red. `npm run change:test` with the Part D runner, and `git diff --quiet b58eaf0 -- bin` confirming the library was unchanged: exit 1, `112/116 change checks passed`, `4 check(s) failed`. All four failures were assertions. Q3 green: exit 0, `116/116 change checks passed`. Output: `$TMPDIR/r31md/red.out`, `$TMPDIR/r31md/final-change:test.out`.

| Check | Expected | Observed on b58eaf0 | After the fix |
|---|---|---|---|
| list-Q3-pointer-move | Trusted pointer driver, unchanged move of 900 lines: `R a.big>b.big +0-0` unstaged, staged and committed | FAIL: unstaged `D -3` plus `A +900`. Staged and committed `R +900 -3` | PASS |
| list-Q3-pointer-edited-move | One line changed and one appended: `R +2 -1` in every state | FAIL: `D -3` plus `A +901` in every state | PASS |
| list-Q3-pointer-edit | The same edit in place: `M +2 -1` in every state | FAIL: `M +901 -3` in every state | PASS |
| list-Q3-filter-runs | Unstaged pointer move: the configured commands that run are exactly one smudge | FAIL: `[]` | PASS |
| size-Q3-local-smudge | Driver in the copy's own config, with a smudge that prints the file on disk. A move and an edit to 1,800 lines both give too-big at 1,800 or more | PASS (guard) | PASS |
| size-Q3-F1-filtered-deletion | The F1 filter, with the deleted file filtered too. A 900-line new file gives too-big at 899 or more, unstaged, staged and committed | PASS (guard) | PASS |

The existing `size-F1-filter-untracked`, `-staged` and `-committed` and `list-F1-filter-command` (the F1 attack with and without a deletion, in all three states) passed before and after. So did the other 104 checks. That is the before and after comparison for the widened filter lookup and the new pairing step (Workflow 6b).

### Command Results (Part D)

| Command | Area | Outcome | Notes |
|---|---|---|---|
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Part D entry | pass (0) | check-council-record: ok |
| node src/workflow/validators/check-manifest-coverage.mjs --dir (3 new fixtures), b58eaf0 validator | Q2 red | fail (1) each | `multi-v1.md does not declare manifest_id R2`. jx 2 issues. jy 1 issue |
| npm run conformance:test | Q2 red | fail (1) | 57/58 conformance checks passed |
| npm run violations:test | Q2 red | fail (1) | 240/241 violations detected |
| npm run conformance:test | Q2 green | pass (0) | 58/58 conformance checks passed |
| npm run violations:test | Q2 green | pass (0) | 241/241 violations detected |
| node src/workflow/validators/check-open-items.mjs | OI-138 | pass (0) | check-open-items: ok |
| node $TMPDIR/r31md/t1.mjs, t2.mjs, t4.mjs | Q3 trials | pass (0) | See Trials |
| npm run change:test | Q3 red, b58eaf0 library | fail (1) | 112/116 change checks passed, 4 check(s) failed |
| npm run change:test | Q3 first green | pass (0) | 116/116 change checks passed |
| node $TMPDIR/r31md/t3.mjs (b58eaf0, then Part D) | Q3 cost and trust | pass (0) each | See Trials |
| npm run build | Part D final | pass (0) | copied  bin/prompts.mjs |
| npm run validate | Part D final | pass (0) | render-adapters: adapter shims are current |
| npm run change:test | Part D final | pass (0) | 116/116 change checks passed |
| npm run verify:test | Part D final | pass (0) | 87/87 verify checks passed |
| npm run root-resolution:test | Part D final | pass (0) | 28/28 root-resolution drift checks passed |
| npm run violations:test | Part D final | pass (0) | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | Part D final | pass (0) | 58/58 conformance checks passed |
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Part D final | pass (0) | check-council-record: ok |
| git diff --numstat 5163052 -- bin test src | Part D size | pass (0) | change.mjs 238/33, config.mjs 4/2, check-manifest-coverage.mjs 13/4, change suite 745/6, conformance runner 11/0, violations runner 5/0. 1,016 added and 45 removed, 1,061 lines. The 15 new fixture files (225 lines) are untracked, so numstat leaves them out |
| git diff --check | Part D | pass (0) | No output |

`npm run build` left no tracked drift. `dist/` and the root `validators/` are gitignored, and `git status --short` lists only the paths in Scope (Part D).

### Questions (Part D)

- **Q4 — not blocking. Is a smudge in the person's global or system config trusted to supply a filtered file's base?** A1 for Git LFS needs the base as checkout writes it, and that is only reachable through the configured smudge (T2). A smudge can print anything. Set in global config, one that prints the file on disk makes a 1,800-line change count 0 (Trials). Options: (a) trust global and system scope only, as built. A driver in the copy's own config is not trusted, and its files count against the stored bytes. The same line as Q8, which trusts the person's global excludes file and not the copy's own rules. `git lfs install` writes its driver globally. (b) Trust any scope. Then the copy's own `.git/config` can hide any filtered change, which reopens F1 in another form (`size-Q3-local-smudge`). (c) Trust no smudge. Then A1 fails for Git LFS, which is Part C's behavior. **Recommendation: (a).** It meets all three Q3 properties, follows the existing Q8 trust line, and fails closed for every untrusted driver. A repo that runs `git lfs install --local` gets Part C's counts, which overcount. They never undercount.
  - Decision: option (a), trust a smudge only from global or system config, as built. Recorded by the orchestrator (Claude Code) on 2026-12-30 under the standing delegation for this release's checkpoint decisions. Reason: it matches Q8's line for ignore rules, and `git lfs install` writes to global config by default. The orchestrator's own trial (an LFS-like pointer filter in global config, then the same filter in the repo's config) gave: global, pure move and a 3-line edited move under the limit, `head -n 1` attack `too-big:1801`; repo config, pure move `too-big:901`, edited move `too-big:904`, attack `too-big:1801`.
- Known limit, not a question. Pairing covers only filtered files on both sides. A move between a filtered name and an unfiltered one (`a.txt` to `a.big`) is still counted as a deletion plus an addition, which fails closed.

### Architecture Notes (Part D)

- role: Senior Engineer
- decision: Q2, a review is checked against tasks of its version or lower (orchestrator's rule). `check-scope-fence` stays as it is (OI-138).
- decision: Q3, a trusted smudge for the base side, plus pairing again on real content in a scratch `--no-index` diff. Chosen by trial (Trials). This needs Q4.
- tradeoff: the trusted smudge is one extra configured command per filtered base path. For Git LFS that reads the stored object, the full file size. The disk side was already read in full under Q1(b).
- constraint: `git config --show-scope` needs Git 2.26 or later. That is older than `add --sparse`, which Part C already requires.
- assumption for Review and Test: Windows. The suite's pointer filter is a Node script called through Git's shell, with forward-slash quoted paths, as `list-F1-filter-command` already does. Only the `windows-latest` CI run proves it.
- downstream: CHANGELOG states that an LFS move counts 0 and an edit counts its edited lines, under a driver in global or system config.

### Branch / Repo Status (Part D)

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Entry | feat/wp-r31m-v2-fixes | clean | HEAD b58eaf0 |
| Handoff | feat/wp-r31m-v2-fixes | M CHANGELOG.md, M bin/lib/change.mjs, M src/workflow/validators/check-manifest-coverage.mjs, M test/run-change-tests.mjs, M test/run-conformance-tests.mjs, M test/run-violation-tests.mjs, M workflow/artifacts/open-items.yaml, M this task, ?? the three new fixture folders | Only declared paths. Nothing staged |

Outside the worktree: one manual run of `clean.sh` from the worktree resolved its store with `git rev-parse --git-common-dir`. That created the main checkout's `.git/ptr/` with one 4-byte file, named by its sha256 and starting `911169dd`. Removing it was denied in this session. Git ignores unknown folders under `.git`. It needs to be removed by hand. After that, every filter ran only inside scratch repos under `$TMPDIR`.

### Phase Completion Log (Part D)

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Part D — Q2 and Q3 | complete | 2026-12-30 | Q2 fixed, with 1 conformance and 2 violations fixtures red then green. Q3 built by trial, with 4 checks red then green and 2 guards. All repo checks pass. Q4 is open and does not block |

## Part E — Round 2 fixes

Build, 2026-12-30. `git status --short --branch` showed only `## feat/wp-r31m-v2-fixes` at `e0d2b41`. The v2 brief and plan are ready. The task reached Review, which blocked on G1, G2 and G3. Round 2 in `workflow/artifacts/reviews/wp-r31m-change-checks-v2.md` supplies the findings. The user returned this package to Build. Entry gate `node bin/cli.mjs check --phase build --slug wp-r31m-change-checks` exited 0, `check-council-record: ok`.

### Review Q5 decision

Decided by the user in chat on 2026-12-30: a file with a `filter` or `working-tree-encoding` attribute is counted
from its real contents (stored blob against disk bytes), never through a smudge or any configured filter. Part D's
trusted-smudge base is removed. A pure move of such a file counts as a rewrite; A1 still holds for every other file.
This supersedes Part D's Q3/Q4 design. The Q2 validator fix of Part D stays.

### Scope (Part E)

- `bin/lib/change.mjs` — G1, G3, G5 raw counts and G2 private index — IDs: R1, R2, R8, R16, R17, RI1, RI3, RI7, RI11
- `test/run-change-tests.mjs` — four red-first checks and Q5 expectations — IDs: R10, R1, R2, R8, R16, RI3, RI11
- `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md` — Part E evidence — IDs: R11
- `workflow/artifacts/open-items.yaml` — G4 deletion limit — IDs: R8
- `CHANGELOG.md` — Q5 counting rule — IDs: RI9

Run the four checks on the entry library, then after the fixes. Compare scratch pairing with and without the second diff under `$TMPDIR`. Require both sparse states, unchanged real index bytes, all three rewrite states and every repo check green. Record the size against 5163052. No dispatch or waiver.

### Regression Evidence (Part E)

Git 2.46.0, Node v24.11.0, macOS. All Git trials ran in scratch repositories under `$TMPDIR/r31me.mVxbaA3r`. The first `npm run change:test` used the copied `e0d2b41` library with four new checks and Part D's expectations. Exit 1, `116/120 change checks passed`, `4 check(s) failed`. The same command after the fixes exited 0, `121/121 change checks passed`, no skips.

| Check | Expected and observed green (exit 0) | Observed red on e0d2b41 (exit 1) and reason |
|---|---|---|
| list-G1-encoding-filter | Global pass-through clean and smudge plus UTF-16LE. Unstaged, staged and committed: `M f.txt +1800-50`, too-big at 1850 | All three `M +0-0`, `[]`. The converted base contained NUL bytes |
| list-G2-sparse-index | v1: `D in/keep.txt -1`, `A out/n.txt +4`. With a second addition, also `A in/new.txt +3`. Real index bytes identical | Both threw `git add failed: hint: The sparse index is expanding to a full index`. The private add used the sparse index. Real index bytes stayed identical |
| size-G5-encoding-only | UTF-16LE alone in `.git/info/attributes`. All three states: `M f.txt +1800-50`, too-big at 1850 | All three `M +1-50`, `[]`. Git read the ASCII rewrite as UTF-16LE |
| size-G3-pointer-store (S2) | Global pointer driver, replacement bytes under `.git/ptr/<old oid>`. `M a.dat +1800-3`, too-big at 1803, no smudge | `M +0-0`, `[]`. The smudge returned the replacement bytes as the base |

### Changed expectations (Part E)

Q5 replaces the smudged base with the stored blob and counts attributed moves as rewrites. The second `npm run change:test` on e0d2b41 exited 1, `111/121 change checks passed`, `10 check(s) failed`. The four above, the four Q3 changes below and two guards failed. All passed after the fix.

| Check | Part D | Part E under Q5 |
|---|---|---|
| list-Q3-pointer-move | `R a.big>b.big +0-0` in every state | Unstaged `D a.big -3` and `A b.big +900`. Staged and committed `R a.big>b.big +900-3`. Too-big at 903 in each |
| list-Q3-pointer-edited-move | `R +2-1` in every state | `D a.big -3` and `A b.big +901` in every state. Too-big at 904 |
| list-Q3-pointer-edit | `M +2-1` in every state | `M +901-3` in every state. Too-big at 904 |
| list-Q3-filter-runs | Unstaged move ran `['smudge']` | `[]`. No configured command supplies the base |

The two guards were `list-RI11-isolated-index` (G2, all four private calls now require `index.sparse=false`, with one attribute lookup overall) and `size-Q5-raw-move` (Q5, 1800 lines for a 900-line pass-through move, zero for a binary edit). The latter saw no too-big on entry. The F1 checks, both Q3 size guards and the ordinary A1 checks passed before and after.

### Implementation and trials (Part E)

- `node pairing.mjs` in the scratch repo compared the library with a trial copy using `cat-file blob` and no second pairing pass. First exit 1, `Node.js v24.11.0`, wrong v1 import path. Second exit 1, same last line, sparse checkout removed the output folder. Fixed the import and created the folder before writing. The before and after runs each exited 0, `G4 D a.dat +0-3 D b.dat +0-3`. The same script checked both sparse states against the 5163052 library.
- With a three-line pointer, both versions gave 903 for the pure move and 904 with a line appended in every state. With a pass-through driver, the extra scratch `--no-index -M` pass turned an unstaged 900-line move into `R +0-0`. Without that pass it was `D -900` and `A +900`. Removed the pass. Git still pairs staged and committed moves, so `rawCount` counts both sides of an attributed R in full. The final trial gave 1800 for the pure pass-through move and 1801 with the extra line in every state. Plain moves kept `R +0-0` and `R +1-0` respectively.
- `readEntries` reads the initial name stream before private indexing. The candidates, changed paths and old names of renames supply one `git check-attr -z --stdin filter working-tree-encoding` call. The private view can only add candidates or pair these names differently. A D or R can supply a source. The private add, listing and both diffs use `-c index.sparse=false`.
- Conditional preservation check, `bin/lib/change.mjs` at e0d2b41. The name parser keeps R, C, A, D and M handling. The former deletion probe at 221–226 is now the D/R test. Folder and converted candidates stay outside the batch. Indexed restorations, missed paths, recreated deletions, non-files, binary guards and strict numstat errors retain their paths. Q5 removes the scope checks, smudge fallback, cache and scratch pairing branches at 299–356. The trial above covers the pairing change. The ordinary scratch recount for text remains.
- G4 is OI-139. A deleted file has no disk bytes. The two three-line pointers in the trial contributed six removals. The workflow owner has the follow-up. Q2's validator remains in place.

### Architecture Notes (Part E)

- Senior Engineer. The SDK keeps synchronous exports, findings and Error handling. Q5 changes counts for attributed files. Git can still run its own clean filter when inspecting tracked files. The checker uses only stored bytes and disk bytes for the count.
- The interface and quality checks cover the changed library boundary. The four regressions assert exact entries and findings through real Git. The private call observer and the sparse byte comparison cover isolation. The S2 marker and F1 guards cover filter execution. No dependency or credential change. Ship owns Windows evidence.
- Scope fence passed. The five paths above matched the user-directed Part E scope. No unrelated edits, staging or waivers in the worktree. The branch advanced to 816b3f0 during Build. `git diff --stat e0d2b41 816b3f0` showed only the review heading correction. The library and suite baseline stayed at e0d2b41.

### Command Results (Part E)

Build, validation and the gate ran at the worktree root. The suites ran on copies under `$TMPDIR/r31me.mVxbaA3r`. For the final verify run, `suite/` held the tracked files, built outputs and existing YAML dependency. Its own Git index listed the YAML files. The npm cache was inside the scratch folder.

| Command | Area | Exit | Last line or evidence |
|---|---|---|---|
| npm run validate | Entry scope | 1 | Node.js v24.11.0. The review lacked the exact Findings heading. Corrected in 816b3f0 |
| npm run change:test | Red, e0d2b41 | 1 | 4 check(s) failed |
| npm run change:test | Red, e0d2b41 with Q5 expectations | 1 | 10 check(s) failed |
| npm run verify:test | First scratch copy | 1 | Node.js v24.11.0. Missing yaml package |
| npm run verify:test | After copying yaml | 1 | 84/87 verify checks passed. Empty scratch index and two pack failures |
| npm pack --dry-run --json | Scratch diagnosis | 255 | npm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal. EPERM in the default cache |
| npm run build | Final | 0 | copied  bin/prompts.mjs |
| npm run validate | After 816b3f0 and after task updates | 0 | render-adapters: adapter shims are current |
| npm run change:test | Final | 0 | 121/121 change checks passed |
| npm run verify:test | Final, scratch npm cache | 0 | 87/87 verify checks passed |
| npm run root-resolution:test | Final | 0 | 28/28 root-resolution drift checks passed |
| npm run violations:test | Final | 0 | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | Final | 0 | 58/58 conformance checks passed |
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Final | 0 | check-council-record: ok |
| git diff --numstat 5163052 -- bin test src | Size | 0 | 1307 added, 62 removed. The 225 fixture lines are already tracked |
| git ls-files --others --exclude-standard -- bin test src | Size | 0 | Empty. Zero untracked fixture lines |
| git diff --check | Scope | 0 | No output |

Total 1369 lines, 131 below the 1500 warning. `git status --short --branch` at handoff showed `feat/wp-r31m-v2-fixes`, with only the five scoped files modified. Build Part E complete on 2026-12-30. No blockers or open questions for Build. Next phase Review, Round 3.

## Part F — hardening slice

Build, 2026-12-30. `git status --short --branch` showed only `## feat/wp-r31m-v2-hardening` at `26fc140`, with a clean tree. Review Round 3 in `workflow/artifacts/reviews/wp-r31m-change-checks-v2.md` holds this package on H1–H9 and asks Q6 and Q7. Entry gate `node bin/cli.mjs check --phase build --slug wp-r31m-change-checks` exited 0, `check-council-record: ok`.

### Round 3 decisions

- Decided by the user in chat on 2026-12-30: fix all nine round 3 findings in this package.
- Slicing (orchestrator, under the standing delegation): v2 ships as two stacked PRs under one review. Slice 1 is `feat/wp-r31m-v2-fixes` at `3c1cd0f` (plus review records). Slice 2 is this branch, `feat/wp-r31m-v2-hardening`, holding H1–H9. Measure slice 2 against `26fc140`.
- Q6 (orchestrator, under the standing delegation; the user declined blocking every Git LFS repo): trust a conversion only when it cannot be planted from inside the repo — attribute rules from the BASE commit's `.gitattributes` files, with filter drivers defined in global or system config. Any changed, candidate or protected path whose effective `filter` or `working-tree-encoding` comes from anything else (`.git/info/attributes`, `core.attributesFile` set in repo-local config, a `.gitattributes` rule absent at base, or a driver defined in repo-local / worktree config, including via `include`/`includeIf`) makes `checkChange` refuse to judge: throw an Error with a clear message naming the path and the untrusted source (library rule: throw when it cannot judge). This must also catch H1's case where the path never appears in the diff: check tracked paths whose effective conversion is untrusted, not only listed entries. A normal LFS setup (base `.gitattributes` + global driver) must NOT throw.
- Q7 (orchestrator, under the standing delegation): the source of a change keeps its starting attributes (from base); new paths use the effective rules on disk; lookups must not depend on staging state.

### Scope (Part F)

- `bin/lib/change.mjs` — H1–H9 and the Q6 refusal — IDs: R1, R2, R3, R4, R5, R7, R8, R15, R16, R17, RI1, RI2, RI3, RI7, RI8, RI11
- `test/run-change-tests.mjs` — red-first checks for H1–H9, Q6 sources and the normal LFS setup — IDs: R10, R1, R2, R5, R8, R16, RI3, RI7
- `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md` — Part F evidence — IDs: R11
- `CHANGELOG.md` — one line for the refusal — IDs: RI9

Each new check runs first on the `26fc140` library copied to a scratch folder under `$TMPDIR`, then on the fixed library. Every Git trial uses a scratch repo under `$TMPDIR`. No dispatch or waiver.

### Regression Evidence (Part F)

Git 2.46.0, Node v24.11.0, macOS. Every Git trial ran in a scratch repo under `$TMPDIR/r31f`. Red runs used `node test/run-change-tests.mjs` from `$TMPDIR/r31f/red-wq3Y`. That copy held the Part F suite, `package.json`, the current `bin/lib/*.mjs` and `bin/lib/change.mjs` from `git show 26fc140:bin/lib/change.mjs`. Exit 1, `119/148 change checks passed`, `29 check(s) failed`. A first run without `package.json` also failed `static-no-dependencies` (ENOENT, the copy only). The same suite on the fixed library in the worktree exited 0, `148/148 change checks passed`, no skips.

| Check | Expected and observed green (exit 0) | Observed red on 26fc140 (exit 1) and reason |
|---|---|---|
| rule-H1-hidden-protected | `.git/info/attributes` `*.txt filter=cut`, local `head -n 1`, 900 lines appended to `workflow/config/locked.txt`, plan `ok`. Every state, with and without `rm --cached`: throws `can't judge "workflow/config/locked.txt": its filter attribute comes from .git/info/attributes` | Unstaged `[]`. With `rm --cached`, `outside-plan` and `protected` only before staging. Staging lost both. The path never entered the attribute query |
| rule-H1-hidden-test | Same filter on `*.js`, `test/old.js` edited. Every state throws naming `test/old.js` | `[]` in all three states. `test-changed` lost |
| rule-Q6-info-attributes | `*.big filter=cut` in `.git/info/attributes`, global driver. Every state throws; the marker filter never ran | `too-big` at 900 in every state, no refusal |
| rule-Q6-local-attributes-file | Rule in a file named by local `core.attributesFile`. Throws `comes from core.attributesFile or the system attributes file` | `too-big` at 900, no refusal |
| rule-Q6-global-attributes-file | Rule in a file named by global `core.attributesFile`. Throws the same (see Q8) | `too-big` at 900, no refusal |
| rule-Q6-new-rule | Root `.gitattributes` added on disk. Throws `a .gitattributes rule that is not in the starting commit` | `too-big` at 901, no refusal |
| rule-Q6-changed-rule | Base `*.big filter=pass` changed to `cut`. Throws the same | `too-big` at 902, no refusal |
| rule-Q6-nested-new-rule | New `sub/.gitattributes`. Throws naming `sub/new.big` | `too-big` at 901, no refusal |
| rule-Q6-local-driver | Base rule, driver in `.git/config`. Throws `its filter driver "cut" is defined in local config` | `too-big` at 900, no refusal |
| rule-Q6-worktree-driver | Driver in `config.worktree` with `extensions.worktreeConfig`. Throws `defined in worktree config` | `too-big` at 900, no refusal |
| rule-Q6-include-driver | Local `include.path` to a driver file outside the repo. Throws `defined in local config` | `too-big` at 900, no refusal |
| rule-Q6-includeIf-driver | Local `includeIf.gitdir:<repo>/.path`. Throws `defined in local config` | `too-big` at 900, no refusal |
| rule-Q6-global-include-in-repo | Global `include.path` to `.git/driver.cfg`. Throws `defined in global config` (see Q9) | `too-big` at 900, no refusal |
| rule-Q6-encoding-info | `*.big working-tree-encoding=UTF-8` in `.git/info/attributes`. Throws `its working-tree-encoding attribute comes from .git/info/attributes` | `too-big` at 900, no refusal |
| list-Q6-lfs-normal | Guard, not a red check. Base `.gitattributes` `*.big filter=ptr`, global pointer driver, untouched 900-line pointer checkout, a new `notes.big` and an edit. Every state: `A notes.big +10`, `M src/a.mjs +1-1`, only `outside-plan notes.big`, no throw | Passed on 26fc140 too |
| list-H2-removed-rules-filter | Base `*.dat filter=pass`, move `a.dat` to `b.dat`, remove `.gitattributes`. Every state: `D .gitattributes -1`, `D a.dat -501`, `A b.dat +501`, too-big at 1003 | Staged and committed `R a.dat>b.dat +0-0`, `[]` |
| list-H2-removed-rules-working-tree-encoding | Same with `working-tree-encoding=UTF-8`. Same records and 1003 | Same as above |
| list-H2-nested-rules | Removed `sub/.gitattributes` with `sub/a.dat` moved to `b.dat`, and a new `sub/.gitattributes` with `*.dat -filter` over a root rule. Both 1003 in every state | Removed case: unstaged `R +501-501`, staged and committed `R +0-0` and `[]` |
| list-H3-filtered-twin | Plain `a.txt` moved, an identical `*.dat` copy written, both name orders and one edited move, under `filter=pass` and `working-tree-encoding=UTF-8`. Every state: `R a.txt>dest` at zero (edit `+1-1`), copy `A +501`, `[]` | Staged and committed `R a.txt>b.dat +501-501` and `A z.txt +501`, too-big at 1503 |
| size-H4-big-file-threshold | Global `core.bigFileThreshold=1k`, 10 lines replaced with 900, under `-diff`, `binary`, `filter=pass -diff` and `filter=pass`. Every state: too-big at 910 | No too-big in any of the 12 cases. The recount printed `-` and read it as zero |
| size-H4-recount-failure | Recount replies of exit 128, exit 1 with no output, and `-\t-`: each throws an Error with a cause | No throw for exit 128. `Number('') \|\| 0` gave zero |
| list-H5-invalid-name | Base blob named bytes `ff 2e 64 61 74`, previous tree in the index. `listChanges` throws `can't judge \xff.dat: the name is not valid UTF-8 (bytes ff2e646174)`; `checkChange` throws too | `D �.dat +0-0` and `[]` |
| list-H6-driver-names | `*.dat filter=unset` and `filter=unspecified` with a global driver of that name. Every state throws naming the driver, and the marker never ran. `-filter` and `!filter` with no such driver keep `R a.dat>b.dat +0-0` | `[]` in all six cases, with the marker fired |
| list-H7-converted-move-sides | UTF-16LE move: `D a.dat -900`, `A b.dat +0`, too-big at 900. Binary stored side to text: `D -0`, `A +900`, 900. Binary both sides: zero. Every state | UTF-16LE staged and committed `R +0-0`, `[]` |
| list-H8-filtered-restoration | Trusted `*.txt filter=cut`, protected file taken out of the index unchanged: only `M ok +1-1`, `[]`. With the executable bit set: `M +0-0`, `outside-plan` and `protected`. Every state | Unstaged `M locked.txt +0-0` with `outside-plan` and `protected` |
| size-H9-generated-sides | `a.dat` (900) moved into `gen/` gives 900. `gen/a.dat` (501) moved out gives 501, with `fail_lines: 400`. Every state | Into `gen/`: staged and committed no too-big. Out of `gen/`: 1002 |
| list-F-racy-private-index | Build finding B1. A same-size edit in the second the index was written, with a deletion and an untracked file, the check run 1.1 s later: `M f +1-1`, `D gone -1`, `A untracked +1` | `M f` missing. The private index copy had a newer time, so Git trusted the stale stat data |

### Changed expectations (Part F)

| Check | Part E | Part F |
|---|---|---|
| list-Q3-pointer-move | Unstaged `D a.big -3` and `A b.big +900`. Staged and committed `R a.big>b.big +900-3`. 903 in each | `D a.big -3` and `A b.big +900` in every state (H3, H7). Still 903 |
| size-Q3-local-smudge | A local hostile smudge still gave at least 1800 | Throws `its filter driver "ptr" is defined in local config` (Q6) |
| list-RI11-isolated-index | Four private calls, one attribute lookup, one name diff | Eight private calls, all with `index.sparse=false` and the private object folder. Three attribute lookups and three name diffs. Every other index is the scratch rules index |
| size-F1-*, list-F1-*, size-Q3-F1-filtered-deletion, size-Q5-raw-move | Rules in `.git/info/attributes` or drivers in `.git/config` | The rule moved to the base `.gitattributes` and the driver to global config. The counts are unchanged. The planted versions are now `rule-Q6-*` |
| list-G1-encoding-filter, size-G5-encoding-only | Rule in `.git/info/attributes` | Rule committed in `.gitattributes` after the file. 1850 in every state, unchanged |

### Implementation and trials (Part F)

- `exp1.mjs` and `exp3.mjs` under `$TMPDIR/r31f` (each exit 0). `check-attr --source=<base>` in an empty bare repo (`git init --bare --template=`) read only the base `.gitattributes` (`b.txt unspecified`, `a.dat pass`). Disk-only lookups use that repo with `--work-tree`. An empty `GIT_INDEX_FILE` dropped the live-index fallback that H2 relies on. A rules index holding only skip-worktree `.gitattributes` entries kept the sparse fallback (`out/new.txt pass`). `--show-scope --show-origin -z` printed `local`, `global` and include origins. `core.bigFileThreshold=1k` then `=1801` printed `900 10`. Equal bytes exit 0 with no output.
- `exp2.mjs` (exit 0): `:(exclude,literal)b.dat` kept `R100 a.txt z.txt`. Without it Git paired `a.txt` with `b.dat`.
- `judgeConversions` runs before any diff, over every base, tracked and candidate path. Three lookups: starting rules, disk rules, and what Git applies through the private index. A fourth, without `core.attributesFile` and system rules, runs only when one path differs and names the source. A driver is trusted only from global or system scope, read from a file outside the worktree and the Git folder. `unset` and `unspecified` are refused when a driver has that name (H6).
- Every comparison now runs on the private index. Index-only `.gitattributes` files missing on disk are dropped there, so staging can't supply a rule (Q7). Converted D and A entries are found first without renames. They are excluded from the paired diffs and counted one side at a time (H3, H7, H9). Base blobs are read by object ID. Names that are not valid UTF-8 are refused (H5). The recount pins the threshold and checks Git's result (H4). A recreated deletion is dropped only when bytes, type and the executable bit match (H8). `checkChange` charges removals to `from` and additions to `path` (H9).
- B1. Copying the index gave the copy a newer time. `race.mjs` (1.1 s delay) without the time fix missed the edit in 7 of 8 repos and with it in 0 of 8. `race-del.mjs`, with a deletion and an untracked file, missed it in 8 of 8 on 26fc140 and 0 of 8 on the fix. The copy now takes the original's times, truncated to the millisecond.
- Conditional preservation check, `bin/lib/change.mjs` at 26fc140. `rawPaths`, `rawCount` and `compareWithAdditions` are folded into `judgeConversions` and `compare`. Kept: the D test before adding candidates, folder and converted exclusions from the batch, add exit 0/1, indexed restorations, strict numstat, missing statistics, recreated deletions, refused names and binary guards. The R branch of `rawCount` is gone because a converted path no longer pairs. The M recount covers what `raw.has` covered for in-place edits.

### Questions (Part F)

- **Q8 — global attributes file.** The decision trusts rules only from the base `.gitattributes`. A `filter` or `working-tree-encoding` rule in a global `core.attributesFile` (or `~/.config/git/attributes`) or the system attributes file cannot be planted from inside the repo, but it is "anything else". Options: (a) refuse, as built (`rule-Q6-global-attributes-file`); (b) trust them unless the file is inside the worktree or Git folder. Recommend (a). It follows the decision's list, and filter rules there are rare. (b) is a small change to `judgeConversions`.
- **Q9 — a global or system config file inside the repo.** A driver from global scope is refused when the file that defines it is inside the worktree or the Git folder (`rule-Q6-global-include-in-repo`). This applies the decision's "cannot be planted from inside the repo" test. It also refuses a converted file in a repo whose worktree contains `~/.gitconfig` (a dotfiles repo at `$HOME`). Options: keep this, or trust every global and system driver. Recommend keeping it.

Neither blocks Review. No waiver.

### Architecture Notes (Part F)

- Senior Engineer. The exports, findings and synchronous errors stay the same. One new kind of error: `listChanges` and `checkChange` throw `checkChange: can't judge "<path>": ...` without wrapping. Git failures still throw `Git comparison failed` with a cause.
- Residual risk. A trusted lossy filter (base rule and global driver) can still give Git the starting blob for an edited file. Q6 accepts that. A driver named `unspecified` refuses every repo that configures it, because Git prints that word for every path without a rule. Cost grows with three `check-attr` calls over all base and tracked paths, and up to two more name diffs. Windows evidence stays with Ship. `list-H8-filtered-restoration` skips its mode case there.
- Interface and quality checks ran. Real Git covers every H1–H9 fixture, each Q6 source and the normal LFS guard in all three states. The isolation observer keeps every index other than the real one under the scratch folder. No dependency or credential change.
- Scope fence passed. `git status --short` showed only `CHANGELOG.md`, `bin/lib/change.mjs`, `test/run-change-tests.mjs` and this task as modified. All four are in Scope (Part F). `open-items.yaml` was not needed. The Active Phase and Changed Files text before Part F describes earlier parts. Part F supersedes them for H1–H9.

### Command Results (Part F)

All commands ran at the worktree root unless noted. The suites build their own scratch repos under the OS temp folder.

| Command | Area | Exit | Last line or evidence |
|---|---|---|---|
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Entry | 0 | check-council-record: ok |
| npm run change:test | First run of the new library with Part E checks | 1 | 12 check(s) failed. All were planted-source fixtures and changed expectations |
| npm run change:test | After the fixture updates | 1 | 3 check(s) failed. G1 and G5 restaged a racy file, D7 exposed B1 |
| node test/run-change-tests.mjs | Red, 26fc140 library in `$TMPDIR/r31f/red-wq3Y` | 1 | 29 check(s) failed |
| npm run build | Final | 0 | copied  bin/prompts.mjs |
| npm run change:test | Final | 0 | 148/148 change checks passed |
| npm run verify:test | Final | 0 | 87/87 verify checks passed |
| npm run root-resolution:test | Final | 0 | 28/28 root-resolution drift checks passed |
| npm run violations:test | Final | 0 | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | Final | 0 | 58/58 conformance checks passed |
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Final | 0 | check-council-record: ok |
| git diff --numstat 26fc140 -- bin test src | Size | 0 | `bin/lib/change.mjs` 325 added, 100 removed. `test/run-change-tests.mjs` 447 added, 63 removed |
| git ls-files --others --exclude-standard -- bin test src | Size | 0 | Empty |
| git diff --check | Scope | 0 | No output |

Slice 2 totals 935 changed lines against 26fc140, 565 below the 1500 warning. `npm run validate` runs last, after this record. Its result is in the handoff message.

### Phase Completion Log (Part F)

Build Part F complete on 2026-12-30. H1–H9 are fixed, each with a red-first check, and Q6 and Q7 are implemented as decided. B1 is fixed and reported for Review. Q8 and Q9 are open and do not block. Next phase Review, Round 4.

### Part F questions — decisions

Recorded by the orchestrator (Claude Code) on 2026-12-30 under the standing delegation for this release's checkpoint decisions. Q8: option (a), refuse, as built — it follows the Q6 trust list. Q9: keep, as built — a global-scope driver defined in a file inside the worktree or Git folder is untrusted. The orchestrator re-ran its probes at this build: a filter rule in `.git/info/attributes` and a driver in local config both refuse to judge and name the path and source; a base `.gitattributes` rule with a global driver is judged (pure move `too-big:901`, `head -n 1` attack `too-big:1801`); the strictness probe threw on none of its 8 states; the safety probe left the real index, objects, status and scratch unchanged; the CI mirror passed (148/148 change checks).

## Part G — hardening slice, round 4 fixes

Build, 2026-12-30. `git status --short` showed a clean tree on `feat/wp-r31m-v2-hardening` at `bc73275`. Review Round 4 in `workflow/artifacts/reviews/wp-r31m-change-checks-v2.md` holds this package on J1–J3 and lists J4–J6 and Q10. I rebuilt the state by hand from the artifacts, as restore-context describes (no tool run): the v2 brief, plan, task and review exist, and the review is `blocked` on J1, J2 and J3. Entry gate `node bin/cli.mjs check --phase build --slug wp-r31m-change-checks` exited 0, `check-council-record: ok`.

### Round 4 decisions

- Fix all six (the user decided in chat on 2026-12-30 to fix every finding in this package).
- Q10 (orchestrator, under the standing delegation): option (b). A filter driver defined in repo-local config is trusted when every one of its keys and values exactly matches a trusted global or system definition of the same driver (as `git lfs install --local` writes). Any extra, missing or different key keeps it untrusted.

### Scope (Part G)

- `bin/lib/change.mjs` — J1–J6 and Q10 — IDs: R1, R2, R3, R5, R7, R8, R16, RI1, RI4, RI7, RI8
- `test/run-change-tests.mjs` — red-first checks for J1–J6 and Q10 — IDs: R10, R1, R2, R5, R8, R16, RI1, RI4, RI7, RI8
- `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md` — Part G evidence — IDs: R11
- `CHANGELOG.md` — the refusal line, for Q10 and J2 — IDs: RI9

Each new check ran first on a copy of the `bc73275` library, then on the fixed one. Every Git trial ran in a scratch repo under `$TMPDIR/r31g`, with its own `HOME`, an empty global config file and `GIT_CONFIG_NOSYSTEM=1`. None ran with this repository or worktree as its Git repository. No dispatch or waiver.

### Regression Evidence (Part G)

Git 2.46.0, Node v24.11.0, macOS (APFS). Red command: `node test/run-change-tests.mjs` from `$TMPDIR/r31g/red`, a copy of this worktree's `bin/` (clean at `bc73275`), `package.json` and the Part G suite. Exit 1, `153/164 change checks passed`, `11 check(s) failed`. Green command: `npm run change:test` in the worktree, exit 0, `164/164 change checks passed`, no skips. The suite had 148 checks before this part, so Part G adds 16.

| Check | Expected and observed green (exit 0) | Observed red on bc73275 (exit 1) and reason |
|---|---|---|
| rule-J1-replace-base | Base with `workflow/config/locked.yaml` and `src/a.mjs`. Edit the locked file, write 1,500 lines to `src/a.mjs`, plan `src/**`, then `git replace <base> <fake commit of the current tree>`. Every state: `outside-plan` and `protected` on the locked file, and `too-big` | `got [nothing-changed]` in all three states. Every diff read the replacement, which holds what is on disk |
| rule-J2-core-worktree-local | Same edits, then `core.worktree` in `.git/config` set to a sibling folder holding the base files and a `.git` file that points at the real Git folder. Every state, for `checkChange` and `listChanges`: throws `can't judge … core.worktree is set in local config (file:.git/config)` | `checkChange` returned `nothing-changed` and `listChanges` returned `[]` in all three states. `rev-parse --show-toplevel` printed the sibling folder |
| rule-J2-core-worktree-worktree | Same with `extensions.worktreeConfig` and `core.worktree` in `config.worktree`. Throws naming `worktree config (file:.git/config.worktree)` | Same as above |
| list-J2-normal-worktrees | Guard. A `core.worktree` naming the real folder is still judged (`M src/a.mjs +1-1`). A linked worktree under a main repo that has a planted `core.worktree` is judged too (`M src/a.mjs +1-1`) | Passed on bc73275 too |
| list-J3-many-converted-moves | 6,000 files under a `*.bin working-tree-encoding=UTF-8` base rule, in a 200-character folder, moved to another 200-character folder. Unstaged and staged: 12,000 entries, 6,000 `D -1` and 6,000 `A +1` | `checkChange: Git comparison failed: checkChange: git could not start: spawnSync git E2BIG` |
| list-J4-ignorecase-mismatch | Base rule `*.TXT filter=pass`, global driver, `core.ignorecase` set opposite to the file system's. `a.txt` untouched, `b.txt` new. Every state: `[A b.txt +5-0]`, no throw | `can't judge "a.txt": its filter attribute comes from .git/info/attributes` in all three states. No such file exists |
| rule-J4-attr-tree-source | A local `attr.tree` naming a planted tree with `*.big filter=cut`. Every state throws `its filter attribute comes from the attr.tree setting` | Threw, but named `.git/info/attributes` |
| list-J5-untouched-invalid-name | Base blob named `caf\xe9.txt` (Latin-1), kept out of the worktree with skip-worktree. Edit `src/a.mjs`. Every state: `[M src/a.mjs +1-1]`, and no finding under plan `src/**` | `can't judge caf\xe9.txt: the name is not valid UTF-8 (bytes 636166e92e747874)` in all three states |
| list-J5-invalid-name-converted | Same name under a base `*.txt filter=pass` rule. Every state throws `… (bytes 636166e92e747874) and a conversion attribute applies to it` | Threw without the second half |
| list-J5-invalid-name-in-diff | Guard. The name removed from the index and the disk, so it is a deletion. Every state: the same refusal as H5 | Passed on bc73275 too |
| list-J5-disk-names | An untracked name that is not valid UTF-8 refuses. An ignored one with no starting rule refuses. An ignored one under a starting `.gitignore` rule is judged (`[M src/a.mjs +1-1]`). A stand-in `git` adds the name to the `ls-files --others` listings, because APFS can't hold the name | Third case threw `can't judge src/b\xe9.js: the name is not valid UTF-8`. The first two passed |
| env-J6-attr-source | `GIT_ATTR_SOURCE=HEAD` in the environment. Every state: `[M src/a.mjs +1-1]` | `git check-attr failed: fatal: bad --attr-source or GIT_ATTR_SOURCE` in all three states |
| rule-Q10-identical-local-copy | A pointer driver in global config, its two keys copied unchanged into `.git/config`, then a pointer edit. `[M a.big +901-3]`, `too-big` at 904 | `can't judge "a.big": its filter driver "ptr" is defined in local config (file:.git/config), not in global or system config` |
| rule-Q10-local-copy-one-value-differs, -extra-key, -missing-key | Guards. A copy with a trailing space on `smudge`, with an extra `filter.ptr.required`, or without `smudge`: each throws `defined in local config` | Passed on bc73275 too |

Not in the table: the red output for `rule-J1-replace-base` and the others was read from `$TMPDIR/r31g/red-run3.log`. The first red run (`red-run2.log`) had 10 failures; the eleventh is `list-J5-disk-names`, added after it.

### Changed expectations (Part G)

None. No existing check changed. The Part F suite passes unchanged on the fixed library.

### Implementation and trials (Part G)

- J1. `gitEnv` sets `GIT_NO_REPLACE_OBJECTS=1`. Every Git call reads its environment from there, including the bare lookup repo, the private-index calls and the recount. Tried, not covered by a check: a graft on a later commit (`.git/info/grafts`) changes nothing (first row of `trials-g.mjs`, `M src/a.mjs +1-1` on bc73275 and on the fix). A graft changes parents, and this check compares the starting commit's tree.
- J2. A new `workTree(dir)` runs `rev-parse --show-toplevel`, then lists `core.worktree` with scope and origin. In `explore1.mjs`, Git ignored `core.worktree` in global config and in an included file (the top stayed the real folder), and honoured it in `.git/config` and in `config.worktree`. For a setting listed in any scope other than global or system, the folder holding `.git` (found by walking up from the real path of `dir`) must be the top Git reports. If not, it throws naming the setting, its source, and both folders. `checkChange` calls it before `readSettings`, so settings can't come from the redirected folder. `listChanges` calls it too. A separate git dir sets no `core.worktree` (`explore1.mjs`) and is judged (`trials-g.mjs`: `M src/a.mjs +1-1`, also from a subfolder). A linked worktree ignores the main repo's value (`explore1.mjs`).
- J3. The paired diffs no longer take one exclude pathspec per converted path. `compare` builds a scratch tree from the base without those paths (`read-tree`, `update-index --force-remove --stdin`, `write-tree --missing-ok`, on a scratch index) and removes the same paths from the private index. The paired name diff and statistics run against that tree. `cost3.mjs` with the review's setup (`*.bin filter=pass -text`, global `cat` driver, 6,000 files in a 200-character folder, moved): bc73275 threw E2BIG in all three states; the fix judged 12,000 entries and 12,000 lines in 1,224, 1,161 and 1,160 ms (unstaged, staged, committed). The first version of the fix was correct but took 27,570, 27,716 and 29,706 ms (encoding variant, same three states). A CPU profile of a 2,000-file run put 37 s of its total in `spawnSync`, from one `cat-file` process per removed path. Converted removals are now read through `cat-file --batch`, 200 objects per process. The check uses `working-tree-encoding=UTF-8` so that it does not spend 12 s running `cat` 6,000 times to build its repo (the filter variant: setup 11.7 s, staging 11.8 s). Sparse cone repos with and without a sparse index, with a converted move inside the cone and rules files outside it, gave identical results on bc73275 and the fix (`sparse.mjs`, 6 rows).
- J4. The lookup repo gets the checked repo's `core.ignorecase` (read as a bool, default false). The source named in a refusal is now decided in this order: an `attr.tree` setting; the global or system attributes file, when removing `.git/info/attributes` leaves the disk result unchanged; `.git/info/attributes`, only when that file exists; otherwise "an attribute source that could not be identified".
- J5. Names are bytes. A name that is valid UTF-8 is its text; any other becomes `\0` plus the hex of its bytes, which a real name can't equal. Lists of tracked, base, ignored and index names keep such names, and they go back to Git as the same bytes. A name is refused when it is in a diff entry, a candidate (untracked, or ignored without a starting rule; an ignored folder with such a name can't be listed, so it refuses), or when a lookup finds a `filter` or `working-tree-encoding` attribute for it. `trials-g.mjs` with a stand-in `git`: untracked refuses, ignored with no rule refuses, an ignored folder with no rule refuses, an ignored file or folder under a starting `.gitignore` rule is judged. The same rows on bc73275 all refused. A real file with such a name can't be made on APFS, so the real-disk variant has not run here.
- J6. `GIT_ATTR_SOURCE` is removed from `gitEnv`'s result (any letter case). `trials-g.mjs`: with `HEAD`, the starting commit's SHA and `nonesuch`, the fix returned `M src/a.mjs`; bc73275 threw for `HEAD` and `nonesuch`. Not tried: a value that names a planted tree, which is now dropped like the others.
- Q10. `filterDrivers` keeps each setting's key and value. After the scan, a driver's untrusted settings become trusted when their set of keys and values equals the set of one trusted scope (system, or global). A different, extra or missing key leaves them untrusted, as the three guards show.

### Questions (Part G)

- **Q11 — how much of a `core.worktree` is refused.** The decision for J2 says to refuse when `core.worktree` comes from a source the repo can plant. Built: refuse only when the work tree it names is not the folder holding `.git`. A `core.worktree` naming the real folder is judged (`list-J2-normal-worktrees`), because it moves nothing. Options: (a) refuse every local or worktree-scope `core.worktree`, however it resolves; (b) as built. Recommend (b). A normal repo and a linked worktree never set it (`explore1.mjs`), so (a) only adds refusals for harmless values, but it is the stricter reading. Evidence: `list-J2-normal-worktrees`, `workTree` in `bin/lib/change.mjs`.
  - Decision: (b), as built. Recorded by the orchestrator (Claude Code) on 2026-12-30 under the standing delegation for this release's checkpoint decisions.

Does not block Review. No waiver.

### Architecture Notes (Part G)

- Senior Engineer. The exports, findings and synchronous errors stay the same. One new kind of refusal is a moved work tree, and the refusal for a name that is not valid UTF-8 is narrower: before, any such name in the base refused. The change is in `bin/lib/change.mjs` only. `command.mjs` and `config.mjs` are untouched. `readSettings` and `config.mjs`'s `resolveRoots` use the same `rev-parse --show-toplevel`, so `checkChange` now runs the work-tree guard first and nothing is read from a redirected folder.
- Residual risk. A `.git/commondir` file planted in a main Git folder, or a planted `objects/info/alternates`, can also redirect what Git reads. Neither was tried; they need the same writable `.git` as J1 and J2. The J2 guard checks only `core.worktree`. The J5 real-disk variant, and Windows, have not run (the suite skips the stand-in `git` check on Windows, as it needs a shebang script, and the J3 check on Windows, where 200-character folder names exceed the path limit). Windows evidence stays with Ship. `list-J5-disk-names` stands in for the file with a changed listing, so a real Git listing a real bad name was not seen here.
- Cost. J3's batch read keeps up to 200 blobs in memory at once. Four extra Git processes when `split` is not empty (`read-tree`, `update-index`, `write-tree` on the scratch index, and `update-index` on the private one), against one per converted path before.
- Interface and quality checks ran. Real Git covers each J1–J6 fixture, in the states each check names (J3: unstaged and staged). No dependency or credential change.
- Scope fence passed. `git status --short` showed only `CHANGELOG.md`, `bin/lib/change.mjs`, `test/run-change-tests.mjs` and this task as modified. All four are in Scope (Part G). `git ls-files --others --exclude-standard -- bin test src` was empty. `git diff --check` exited 0.

### Command Results (Part G)

All commands ran at the worktree root unless noted. The suites build their own scratch repos under the OS temp folder.

| Command | Area | Exit | Last line or evidence |
|---|---|---|---|
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Entry | 0 | check-council-record: ok |
| node test/run-change-tests.mjs | Red, bc73275 library in `$TMPDIR/r31g/red` | 1 | 11 check(s) failed |
| npm run build | Final | 0 | copied  bin/prompts.mjs |
| npm run change:test | Final | 0 | 164/164 change checks passed |
| npm run verify:test | Final | 0 | 87/87 verify checks passed |
| npm run root-resolution:test | Final | 0 | 28/28 root-resolution drift checks passed |
| npm run violations:test | Final | 0 | attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error |
| npm run conformance:test | Final | 0 | 58/58 conformance checks passed |
| node bin/cli.mjs check --phase build --slug wp-r31m-change-checks | Final | 0 | check-council-record: ok |
| git diff --numstat 26fc140 -- bin test src | Size | 0 | `bin/lib/change.mjs` 464 added, 109 removed. `test/run-change-tests.mjs` 748 added, 62 removed |
| git ls-files --others --exclude-standard -- bin test src | Size | 0 | Empty |
| git diff --check | Scope | 0 | No output |

Slice 2 totals 1,383 changed lines against 26fc140 (464 + 109 + 748 + 62), 117 below the 1,500 warning. `npm run validate` runs last, after this record. Its result is in the handoff message.

### Phase Completion Log (Part G)

Build Part G complete on 2026-12-30. J1–J6 are fixed, each with a red-first check, and Q10 is implemented as decided. Q11 is decided (b). Next phase Review, Round 5.
