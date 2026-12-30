---
slug: wp-r31m-change-checks
version: 2
artifact: plan
status: ready-for-next-phase
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
skill_trigger_log:
  - skill: domain.interface-contract-designer
    decision: ran
    reason: "bin/** matches contract_globs. The SDK/library route fixes the synchronous exports, findings and Error contract in Approach."
  - skill: domain.data-schema-designer
    decision: skipped
    reason: "No touch matches schema_globs. Settings retain their shapes."
  - skill: domain.system-design-advisor
    decision: skipped
    reason: "Score 42 is below 60. Four files give 12, eleven RI give 24 after the cap, Standard gives 6. No new surface, protected path, public_contracts entry or generated output."
  - skill: domain.ui-ux-designer
    decision: skipped
    reason: "No touch matches ui_globs."
  - skill: domain.clean-code-architect
    decision: skipped
    reason: "Score 42 is below 50."
  - skill: domain.quality-gates-validator
    decision: ran
    reason: "Standard task. The verification plan covers assertion, integration, isolation and cost checks by name."
  - skill: domain.performance-optimizer
    decision: skipped
    reason: "Score 42 is below 60 and no touch matches hotpath_globs. Phase 7 bounds the extra Git work."
---

# WP-R31m — Change checks before merge, v2 - Plan

## Summary

Run the seven regressions against v1 first. Fix the settings and rule failures, then the path, ignore and matcher failures. Prove the private Git comparison safe before using it for moves and recreated paths. Close with the full suite and the before and after record for the v2 PR.

## Inputs

- `workflow/artifacts/briefs/wp-r31m-change-checks-v2.md` at `924a923` supplies the manifest, T1–T9, Q1–Q8 and the conditions on Plan and Review.
- `workflow/artifacts/plans/wp-r31m-change-checks-v1.md` supplies the compatibility checks, branch base and CL-3. The v2 brief's Architecture Notes apply LC-3 to the function each check calls.
- Restore resolved `wp-r31m-change-checks` v2 from the explicit slug and brief. The branch was clean at `924a923`. The brief was the only v2 artifact. Think was ready for Plan with no blockers. `node bin/cli.mjs check --phase plan --slug wp-r31m-change-checks` exited 0, ending with `check-council-record: ok`.
- `workflow/config/repo-profile.yaml` identifies a single repository. The three protected patterns cover Git metadata, environment files and secret paths. The Build files fall outside them. `workflow/config/domain.yaml` identifies the portable CLI. Verification and release requirements come from `workflow/config/verification.yaml`, `workflow/config/release.yaml` and CLAUDE.md.

## Requirement Coverage

Each citation points to the owning phase in this plan and the corresponding acceptance row in the v2 brief. Covered means planned. The last phase checks the whole contract again.

| Manifest ID | Covered by phases | State | Citation |
|---|---|---|---|
| R1 | Phase 9 | covered | § Phase 9, v2 brief R1 |
| R2 | Phase 8 | covered | § Phase 8, v2 brief R2 |
| R3 | Phase 6 | covered | § Phase 6, v2 brief R3 |
| R4 | Phase 3 | covered | § Phase 3, v2 brief R4 |
| R5 | Phase 10 | covered | § Phase 10, v2 brief R5 |
| R6 | Phase 6 | covered | § Phase 6, v2 brief R6 |
| R7 | Phase 3 | covered | § Phase 3, v2 brief R7 |
| R8 | Phase 9 | covered | § Phase 9, v2 brief R8 |
| R9 | Phase 10 | covered | § Phase 10, v2 brief R9 |
| R10 | Phase 1 | covered | § Phase 1, v2 brief R10 |
| R11 | Phase 10 | covered | § Phase 10, v2 brief R11 |
| R12 | Phase 10 | covered | § Phase 10, v2 brief R12 |
| R13 | Phase 2 | covered | § Phase 2, v2 brief R13 |
| R14 | Phase 3 | covered | § Phase 3, v2 brief R14 |
| R15 | Phase 4 | covered | § Phase 4, v2 brief R15 |
| R16 | Phase 8 | covered | § Phase 8, v2 brief R16 |
| R17 | Phase 9 | covered | § Phase 9, v2 brief R17 |
| R18 | Phase 5 | covered | § Phase 5, v2 brief R18 |
| R19 | Phase 6 | covered | § Phase 6, v2 brief R19 |
| RI1 | Phase 4 | covered | § Phase 4, v2 brief RI1 |
| RI2 | Phase 8 | covered | § Phase 8, v2 brief RI2 |
| RI3 | Phase 4 | covered | § Phase 4, v2 brief RI3 |
| RI4 | Phase 2 | covered | § Phase 2, v2 brief RI4 |
| RI5 | Phase 1 | covered | § Phase 1, v2 brief RI5 |
| RI6 | Phase 2 | covered | § Phase 2, v2 brief RI6 |
| RI7 | Phase 4 | covered | § Phase 4, v2 brief RI7 |
| RI8 | Phase 6 | covered | § Phase 6, v2 brief RI8 |
| RI9 | Phase 10 | covered | § Phase 10, v2 brief RI9 |
| RI10 | Phase 5 | covered | § Phase 5, v2 brief RI10 |
| RI11 | Phase 7 | covered | § Phase 7, v2 brief RI11 |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | Brief T4 and Q4. Git pairs both names and counts only edits. change.mjs:275–288,370–376. |
| A2 | evidence-backed | Brief T2 and Q3. change.mjs:356–362 handles empty and generated-only work. |
| A3 | evidence-backed | change.mjs:333–339,362,395–398 and the suite’s order-not-a-test-copy fix the wording. |
| A4 | evidence-backed | Brief Q5 and change.mjs:366–368,400–401 give per-code, per-file deduplication and ordering. |
| A5 | evidence-backed | Brief Q6 and T2 establish the rule. The missing generated predicate at change.mjs:388 is D2. |
| A6 | evidence-backed | Brief Q2 and change.mjs:20–48 establish the slash boundary. T7 identifies the three dots to fix. |
| A7 | evidence-backed | change.mjs:128 reads generated_outputs.path. The suite’s LOCK_PROFILE at line 596 lists a file and a directory. |
| A8 | evidence-backed | change.mjs:282–288,370–376 and list-rename-old-name-checked use the source name. |
| A9 | evidence-backed | change.mjs:158–173,312–316 reads the full file and counts a final unterminated line. |
| A10 | evidence-backed | change.mjs:124 reads CORE-REVIEW-001 before RC-001. See config-alias. |
| A11 | evidence-backed | The suite’s list-mode-only at line 407 checks M with zero lines. See v1 Plan A11. |
| A12 | evidence-backed | v1 Plan A12 and Phase 1 identify the verify and release steps. Brief RI9 keeps that wiring. |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `bin/lib/config.mjs` | edit | R13, RI4, RI6 | Clean the environment for the shared Git root lookup. |
| `bin/lib/change.mjs` | edit | R14–R19, RI1–RI3, RI7, RI8, RI10, RI11 | Correct the rules, paths and comparison. |
| `test/run-change-tests.mjs` | edit | R10, R13–R19, RI11 | Extend the existing runner and scratch fixtures. |
| `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md` | new | R11 | Record the failing and passing checks, commands and size. |

**Size.** `git diff --numstat 9ea31b4 5163052 -- bin test` gives 403 lines in change.mjs and 837 in the suite, 1,240 in two files. Estimate v2 at 140 changed library lines and 300 test lines, about 440 across three files. Together with v1 in PR #82 that would total about 1,680 changed lines, over the 1,500-line warning. The orchestrator therefore ships v2 as its own PR stacked on #82 (house-rules P-CORE-PR-STACK): v1 at about 1,240 and v2 at about 440 each stay under the warning. The file count stays below 25 and both measures stay below the 3,000-line and 35-file failure thresholds. Count additions and removals, excluding lifecycle artifacts. This budget is distinct from the runtime limit in R8.

## Source-of-Truth Strategy

Use the approved v2 brief and its decision record. `workflow/config/source-of-truth.yaml` lists no provider. OI-130 tracks the existing page follow-up. Plan recorded the two fail-closed T9 cases in `workflow/artifacts/open-items.yaml` for the workflow owner. OI-136 covers the trailing space in the worktree root. OI-137 covers the trailing tab in the personal excludes filename. Both are outside Build. V1 Review F2 still governs ignore negation.

## Approach

Keep the synchronous library contract for WP-R31d and WP-R31r. `checkChange({ dir, base, files, step })` returns an empty array or findings ordered by code then path. Preserve the six codes in R9, the exact messages, per-path file fields and aggregate lines and limit. Throw an Error with cause when judgment fails. Keep `listChanges(dir, base)` sorted with its base SHA, status, path, optional from, added and removed. Keep the existing exports, resolver and YAML reader. Internal helpers stay private.

Run `npm run change:test` from the root for each phase. The runner reports each ID and exits 1 on any failure. In intermediate phases require the named checks to pass and account for every remaining failure against the later phases. Run `npm run validate` after each phase. Record command, cwd, exit, expected and observed output in the task. Use the real v1 library for the initial run. The following are expected failures from the brief, pending Build evidence.

| Defect | Failing-first check in test/run-change-tests.mjs | Function | Expected v1 observation |
|---|---|---|---|
| D1 / R13 | env-D1-local-settings | readSettings | Foreign profile and limit 800 instead of local protection and 5. |
| D2 / R14 | rule-D2-generated-test | checkChange | No refusal for the generated test. |
| D3 / R15 | list-D3-numstat-paths | listChanges | The staged tab path loses its 901 additions. |
| D4 / R16 | list-D4-unstaged-move | listChanges | Two entries totaling 1,002 instead of a zero-line move. |
| D5 / R17 | list-D5-recreated-path | listChanges | The deletion masks the replacement. |
| D6 / R18 | ignore-D6-tab-rule | checkChange | The changed rule hides secret and its 801 lines. |
| D7 / R19 | match-D7-line-terminators | matchPath | The folder rule misses a newline descendant. |

## Phases

### Phase 1 - Record failures on v1

- **Manifest IDs:** R10, RI5
- Touches: `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: Add all the named checks below to the existing suite before editing either library. Use its t, repo, commitAll and cleanup helpers, isolated Git config, explicit identity and core.autocrlf=false. Use fresh scratch repos, a fixed base and a separate fixture for each state. Record the baseline against 5163052 in the task.
- **Exit gate:** The suite exits 1 with the seven primary failures in the Approach table and the missing isolation evidence from Phase 7. Each primary check fails for its stated reason. Record the missing private write and the absent injected failure separately. The hook control must fire and the checker must leave the marker clear even on v1. The existing checks, including static-no-lib-import and static-no-dependencies, still pass where supported. A fixture error or skip cannot stand in for a failure.

### Phase 2 - D1 · Resolve settings in the requested repo

- **Manifest IDs:** R13, RI4, RI6
- Touches: `bin/lib/config.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`, plus `npm run verify:test` and `npm run root-resolution:test`.
- Work: Use commandEnv for the Git child in gitTopLevel. Keep both resolveRoots calls and the existing polyrepo and fallback precedence. In env-D1-local-settings, call readSettings from a nested directory with another repo's GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE. Compare clean and contaminated results, including the local protected pattern and limit 5. In env-D1-local-findings, call checkChange on the planned 11-line edit and assert both protected and too-big with lines 11 and limit 5. Check caller variables before restoring them in finally.
- **Exit gate:** env-D1-local-settings, env-D1-local-findings, env-hook-variables and config- checks pass. npm run verify:test and npm run root-resolution:test exit 0.

### Phase 3 - D2 · Apply both rules to generated tests

- **Manifest IDs:** R14, R4, R7
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: In checkChange, evaluate generated membership independently of test identity after the A2 guard. In rule-D2-generated-test, put test/generated/case.test.js beside a real new test. Run default detection and test_roots set to test. Require one not-a-test for the generated file alone. In rule-D2-overlap, delete an existing protected generated test and assert protected, test-changed with deletion copy and not-a-test. Check generated-only work and the build allowance separately.
- **Exit gate:** rule-D2-generated-test, rule-D2-overlap and the rule-E4, rule-E5, rule-tests-step and rule-nothing-changed checks pass through checkChange.

### Phase 4 - D3 · Join complete numstat paths

- **Manifest IDs:** R15, RI1, RI3, RI7
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: In listChanges, split the header at the first two tabs only. An empty remainder consumes the next two NUL fields and selects the destination. Fail with cause for malformed or unmatched statistics. In list-D3-numstat-paths, assert the 901-line src/a\tb.js count and too-big in all three states. Test a leading tab, a prefix collision, a newline, an edited rename, binary markers and the next ordinary file. In list-D3-numstat-stream, feed framed buffers through the real listChanges parser with a test-only Git response in an isolated child. Include a truncated pair and an unknown key. Assert the full path and its count before testing the error cases. Run this check on every OS.
- **Exit gate:** list-D3-numstat-paths passes where supported. The portable stream check passes everywhere. list-hostile-config, list-diff-algorithm, list-submodule-config, error- and size-attribute-hidden checks pass. The binary and ordinary records retain their own counts.

### Phase 5 - D6 · Compare starting ignore rules

- **Manifest IDs:** R18, RI10
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: In untrustedIgnored, normalize the starting line using T6 and compare the reported pattern intact within its source file. Handle a file-start BOM, one final CR and trailing ASCII spaces with backslash parity. In ignore-D6-tab-rule, replace secret\t with secret and plan only .gitignore. Assert outside-plan for secret and too-big at 803 through checkChange. In ignore-D6-starting-lines, use listChanges to check genuine starting matches and near misses for CRLF, escaped and unescaped spaces, tabs and other T6 whitespace. Repeat after HEAD advances.
- **Exit gate:** ignore-D6-tab-rule, ignore-D6-starting-lines and the existing ignore- group pass. The 801-line file is visible and genuine starting rules still hide their files.

### Phase 6 - D7 · Match across line terminators

- **Manifest IDs:** R19, R3, R6, RI8
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: Enable dotAll for the shared matcher. In match-D7-line-terminators, call matchPath for descendants, **/f and a**b with LF, CR, U+2028 and U+2029. Include zero depth, literal characters and slash rejection for * and ?. Exercise configured roots through isTestFile. In rule-D7-protected-newline, edit the tracked workflow/config/one\nfile.yml with the exact path planned. Assert protected in both steps through checkChange.
- **Exit gate:** match-D7-line-terminators, match- and testfile- groups pass. rule-D7-protected-newline passes wherever the filename is supported. The portable check covers all four terminators even on Windows.

### Phase 7 - RI11 · Isolate the Git comparison

- **Manifest IDs:** RI11
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: Give listChanges a private comparison for an eligible addition alongside a possible deletion. Use an unrelated deletion and addition in this phase so the expected result is still D and A. Compare the real Git calls using a test-only observer in an isolated child. Record their arguments and scratch locations. Inject the failure only after the private add succeeds. Exercise the real Git commands. In list-RI11-isolated-index, verify the private add and both diffs use the same scratch index, with writes confined to scratch objects. Check linked worktrees, split indexes, literal names, hostile settings, unrelated staged and partially staged work and an excluded control. In list-RI11-hook-silence, prove a scratch post-index-change hook fires on a control write, reset its marker and require zero hook calls during the check, including the failure path. In list-RI11-midway-cleanup, induce a Git failure after the private write and before the second diff finishes. Require an explanatory Error.
- **Exit gate:** list-RI11-isolated-index, list-RI11-hook-silence and list-RI11-midway-cleanup pass. On success and failure, compare real index bytes, cached raw diff, object names and bytes, worktree contents and modes, config and hook marker before and after. The dedicated temp parent is empty immediately on return or throw, before suite cleanup. The failure check proves the write had occurred.

### Phase 8 - D4 · Count moves before staging

- **Manifest IDs:** R16, R2, RI2
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: Use Phase 7's view for both rename streams. Keep Git’s R entry and exclude its destination from the ordinary untracked pass. In list-D4-unstaged-move, call listChanges on a 501-line move. Require a single R with both names and 0 added, 0 removed. Replace one line and require 1 added, 1 removed. Cover two identical sources, one destination and a full rewrite that stays D plus A. In rule-D4-move-findings, call checkChange with each name omitted in turn. Require the corresponding outside-plan finding and no too-big for the pure move. Compare all three states and diff.renames settings.
- **Exit gate:** list-D4-unstaged-move and rule-D4-move-findings pass, including the unmatched 1,002-line total. list-rename, list-renames-config, size-rename-edits-only, size-untracked-counted and the Phase 7 checks pass.

### Phase 9 - D5 · Compare a recreated path once

- **Manifest IDs:** R17, R1, R8
- Touches: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: Include a disk path that collides with a staged deletion in Phase 7's view. Use the comparison result once, including an empty result for identical restoration. Keep track of candidates already compared even if neither stream lists them. In list-D5-recreated-path, call listChanges after git rm and recreation. Assert M with 801 added and 1 removed, an empty list for identical bytes and only 300 additions for the 501-to-801 extension. Repeat the extension under .git/info/exclude. In size-D5-replacement, call checkChange and require too-big at 802 with limit 800. Force-add the selected ignored fixture when staging.
- **Exit gate:** list-D5-recreated-path and size-D5-replacement pass with identical results before staging, staged and committed. list-E6, size-800-passes, size-801-fails, size-standards-limit, size-rc001-limit and the Phase 7 checks pass.

### Phase 10 - Recheck compatibility and record evidence

- **Manifest IDs:** R5, R9, R11, R12, RI9
- Touches: `test/run-change-tests.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md`
- Command: `npm run change:test` and `npm run validate`.
- Work: Rerun the entire suite. Compare the named failures from Phase 1 with their passing results. Link the v1 task's C2, E4, E5 and E6 evidence and record the current results. Check the existing CI, release and documentation references against v1 Plan Phase 5. Measure the actual code and test diff of the v2 PR against `5163052` (the tip of PR #82).
- **Exit gate:** npm run change:test exits 0 with the seven primary checks passing on a supporting host. The task identifies each command, exit, expected and observed result, platform and any skips. All repo commands in Verification Plan exit 0. The build introduces no generated drift. The task records the measured size and warning status. Use git diff --numstat 9ea31b4 -- bin test for the combined tracked diff.

## Dependency Order

1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10. A single builder owns the shared runner and libraries. Phase 1 captures the baseline before any correction. Phases 2–6 establish settings, rules, parsing and candidate selection. Phase 7 proves isolation with independent paths. Phases 8 and 9 then exercise pairing and replacement. Phase 10 checks the combined result.

## Branch Strategy

Build on `feat/wp-r31m-v2-fixes`, branched from `feat/wp-r31m-change-checks` at `5163052` and carrying the v2 brief commit `924a923`. Its PR targets `release/2.0.0` and is opened after PR #82 merges (the user merges each green PR before the next is stacked). The orchestrator owns commits, pushes and PR handling. Record the branch, status and scoped diff for Ship. If the comparison causes a regression, the workflow owner can revert the v2 library and suite changes together and rerun the three affected suites. That reopens D1–D7. No data migration is involved.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| A hook or an empty blob write affects the checked repo | High | High | Isolate both stores and disable hooks. Exercise the positive control and compare snapshots on both exits. | Build, Review | RI11 |
| A staged edit or ignored tree changes the candidate set | Medium | High | Keep the active index as the starting point. Test unrelated partial staging, trusted exclusions and an explicitly recovered path. | Build, Review | R16, R17, RI10 |
| A failed comparison looks clean | Medium | High | Fail after private setup, assert the cause and inspect cleanup before fixture teardown. | Build | RI7, RI11 |
| A filename is illegal on the runner | High | Medium | Run portable buffers and strings everywhere. Record each filesystem skip and obtain real filename evidence on a supporting host. | Build, Ship | R15, R19, RI8 |
| An added Git pass slows common changes | Medium | Medium | Skip the copy for ordinary additions without a possible deletion. Compare Git call counts and timing on the T8 workload. | Build | RI2, RI11 |
| The PR crosses the size warning | High | Medium | Record the measured combined diff and flag the warning at Review. | Build, Review | R10, R11 |

## Verification Plan

Each named test runs under `npm run change:test` unless another command is given. Build owns the local evidence. Ship owns platform and release evidence. Record skips with reason, risk, owner, Ship impact and affected IDs.

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | list-E6-uncommitted, list-E6-staged, list-E6-committed and Phase 9 disk comparison | Build | Phase 9 |
| R2 | list-kinds, list-rename-both-names, list-rename-old-name-checked and Phase 8 | Build | Phase 8 |
| R3 | match- group and rule-C2-outside-plan | Build | Phase 6 |
| R4 | rule-E4-generated-allowed, rule-E4-generated-unlisted and size-generated-not-counted | Build | Phase 3 |
| R5 | rule-protected-paths, rule-C2-standards and rule-protected-beats-generated | Build | Phase 10 |
| R6 | testfile- group and rule-test-roots-used | Build | Phase 6 |
| R7 | rule-C2-test-changed, rule-E5 and rule-tests-step groups | Build | Phase 3 |
| R8 | size-800-passes, size-801-fails, size-standards-limit, size-rc001-limit and size-D5-replacement | Build | Phase 9 |
| R9 | order- group, rule-every-rule and exact size fields in size-D5-replacement | Build | Phase 10 |
| R10 | Phase 1 named failures, existing scratch fixtures and npm run conformance:test | Build | Phase 1 |
| R11 | v2 task, Phase 1 failures and Phase 10 passes by ID, plus v1 task C2, E4, E5, E6 | Build | Phase 10 |
| R12 | static-no-agent-records and Review inspection of checker inputs | Build | Phase 10 |
| R13 | env-D1-local-settings and env-D1-local-findings | Build | Phase 2 |
| R14 | rule-D2-generated-test and rule-D2-overlap | Build | Phase 3 |
| R15 | list-D3-numstat-paths and list-D3-numstat-stream | Build | Phase 4 |
| R16 | list-D4-unstaged-move and rule-D4-move-findings | Build | Phase 8 |
| R17 | list-D5-recreated-path and size-D5-replacement | Build | Phase 9 |
| R18 | ignore-D6-tab-rule and ignore-D6-starting-lines | Build | Phase 5 |
| R19 | match-D7-line-terminators and rule-D7-protected-newline | Build | Phase 6 |
| RI1 | list-hostile-config, list-diff-algorithm, list-submodule-config and list-D3-numstat-stream | Build | Phase 4 |
| RI2 | size-untracked-counted, size-binary-zero and list-D4-unstaged-move | Build | Phase 8 |
| RI3 | size-binary-zero, size-attribute-hidden and size-attribute-hidden-untracked | Build | Phase 4 |
| RI4 | env-hook-variables and env-D1-local-settings | Build | Phase 2 |
| RI5 | static-no-dependencies and static-no-lib-import | Build | Phase 1 |
| RI6 | config- group, npm run verify:test and npm run root-resolution:test | Build | Phase 2 |
| RI7 | error- group, list-D3-numstat-stream and list-RI11-midway-cleanup | Build | Phase 4 |
| RI8 | match-D7-line-terminators and list-D3-numstat-stream on every OS. Ship records the Windows run | Build | Phase 6 |
| RI9 | v1 Plan Phase 5 reference checks and npm run conformance:test. Ship records Node 20 matrix evidence | Build | Phase 10 |
| RI10 | ignore- group including starting, local and global rules, and ignore-D6-starting-lines after commit | Build | Phase 5 |
| RI11 | list-RI11-isolated-index, list-RI11-hook-silence and list-RI11-midway-cleanup | Build | Phase 7 |

Run `npm run build`, `npm run validate`, `npm run violations:test`, `npm run conformance:test`, `npm run verify:test`, `npm run root-resolution:test`, `npm run change:test` and `node bin/cli.mjs verify` from the repo root. Review and Test repeat these checks. Ship records the required validation and violations runs and fresh results for the PR's Node 20 verify job on Linux, macOS and Windows. Report any blocked check with its cause.

## Architecture Notes

- role: Principal Engineer
- decision: Use the existing commandEnv boundary for both settings lookups. The SDK/library contract stays compatible. Keep caller state intact and preserve the resolver's workspace and Git root distinction.
- decision: Use Git's similarity decision for both streams. Pairing equal bytes misses edited moves. Adding a deletion to a new file overcounts shared lines. A live index write would change the user's staging.
- constraint: Node 20 or newer, Git and built-ins only. Keep the fixed diff options, content recount and starting commit. Use top-level-relative slash paths.
- constraint: For Phase 7, resolve the active index and object store with Git's absolute git-path lookup. Copy the index outside the worktree. Strip inherited Git locals before setting checker-owned GIT_INDEX_FILE, GIT_OBJECT_DIRECTORY and GIT_ALTERNATE_OBJECT_DIRECTORIES. Read original objects through the alternate. Disable hook execution, filesystem monitoring and split-index writes. Avoid optional live index refreshes.
- decision: Batch only eligible untracked and RI10-recovered paths with literal NUL-delimited pathspecs and intent-to-add. Use the same private environment for both fixed diffs against the original base. Remove the scratch tree in finally. Preserve ordinary untracked counting and the binary recount.
- tradeoff: A copy costs space proportional to the index. T8 gives a sample, with no latency target. Check the ordinary path for zero private writes and the candidate path for one batch. Record before and after costs for the same inputs.
- quality gates: The unit checks assert exact fields and error paths. Integration uses real Git for all seven defects and the isolation controls. Review checks the environment diff for secrets and inherited settings. Static checks cover the dependency boundary. The cost check covers the added Git work.
- downstream — Review: independently probe hostile Git settings, a hook that would fire, unrelated staged work and failure midway. Confirm the real index, cached diff, objects and worktree are intact. Check D2 overlap and D6 near misses against T2 and T6.
- downstream — Test and Ship: repeat the commands and record supported-platform results and skips for the v2 PR. Reflect records what the regression gates caught and links OI-136 and OI-137.

## Open Questions

None. The v2 brief retains Q1–Q8. Plan review is pending.

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words: not recorded here. The user delegated brief, plan and ship approval to the orchestrator in chat on 2026-12-29, and their words stay out of the repository.
- Approved by: the orchestrator (Claude Code), under that standing delegation, on 2026-12-30. The user has not seen this plan. The orchestrator read the phases in full and made three changes before approving: the two new open items were renumbered OI-136 and OI-137 (OI-135 is already taken on `feat/wp-r31n-case-tests`), and, because v1 plus v2 in one PR would pass the repo's 1,500-line house-rules warning, v2 ships as its own PR on `feat/wp-r31m-v2-fixes`, stacked after PR #82 (Size and Branch Strategy updated). The phase gate and `npm run validate` pass.

## Exit Gate

- [x] Each active R and RI has one owning phase, a coverage citation and a verification row.
- [x] Each phase has a binary gate tied to the function under test or the evidence record.
- [x] A1–A12 have evidence. OI-136 and OI-137 have owners.
- [x] Branch, size, risks and downstream checks are recorded.
- [x] Approved on 2026-12-30 by the orchestrator under the user's delegation, as recorded in `## Checkpoint Approval`.
