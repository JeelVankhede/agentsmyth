---
slug: wp-r31m-change-checks
version: 2
artifact: brief
status: ready-for-next-phase
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - user-request
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v1.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v1.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v1.md
  - workflow/artifacts/verify/wp-r31m-change-checks-v1.md
  - workflow/artifacts/ship/wp-r31m-change-checks-v1.md
  - workflow/artifacts/reflect/wp-r31m-change-checks-v1.md
orchestration:
  phase: think
  status: ready-for-next-phase
  next_phase: plan
  blockers: []
  user_checkpoint: brief-review
council:
  mode: single-agent
  resolution:
    dispatch_enabled: optional
    council_enabled: on-for-complex
    task_class: standard
skill_trigger_log:
  - skill: repo-alignment-scan
    decision: ran
    reason: "Standard revision, no new surface. Mapped D1–D7 to the shared resolver, change checker and existing suite. T1–T9 check the gaps against RI4, A1, A2, A5, A6, RI1, RI2 and RI10."
  - skill: architecture-decision-advisor
    decision: ran
    reason: "Touches the bin/** library contract used by WP-R31d and WP-R31r and the resolver shared with verify. Architecture Notes compare isolated Git detection with pairing paths by hand and writing the live index."
  - skill: constraint-conflict-scan
    decision: ran
    reason: "Standard task. Checked product, safety, provider neutrality and protected paths. No conflict. RI11 keeps temporary Git writes outside the checked repository."
---

# WP-R31m — Change checks before merge, v2 - Brief

## Source Links

- `workflow/artifacts/briefs/wp-r31m-change-checks-v1.md` supplies R1–R12, RI1–RI10, A1–A12 and Q1–Q8. The upstream chain ends at Reflect with the same IDs and no outstanding blocker. See v1 Review F2, Task Phase 4 and Reflect's Learning Candidates in particular.
- [WP-R31m](https://app.notion.com/p/443972bdebbb81a8a028ec9006e702f2) and [WP-R31](https://app.notion.com/p/426972bdebbb818489abf3827dd9ae3a) are references from v1. Its decisions govern the differences recorded in Reflect. No external update is in scope.
- PR #82, branch `feat/wp-r31m-change-checks`, clean at `5163052` on entry. The request identifies this as pre-merge work. v1 Ship evidence covers v1 only.
- Supplied scratchpad evidence under `trials/r31m-verify/` (`probe.mjs`, `probe-output.txt`) and `bench/runs/` (`review-gpt-6.2-sol-high.final.md`, `review-gpt-6.3-astra-high.final.md`). Only findings reproduced on the real branch enter scope.
- Decision-record precedent from `workflow/artifacts/briefs/wp-r31n-case-tests-v1.md`, Questions For User, read from local ref `feat/wp-r31n-case-tests` at `4bf15b7`. That brief is absent from this branch.

## Problem

The same files can pass or fail depending on staging, the calling hook or a character in a name. A real test can also mask a generated output in the tests step. v1 completed its chain before these cases were exercised. This version adds regression criteria without replacing v1 evidence.

## Goals

- Judge the requested worktree against its starting commit, including eligible untracked files. Give the same findings before staging, after staging and after commit.
- Keep protected paths, generated outputs and old tests subject to every applicable rule.
- Prove each correction against a failing case on the actual v1 implementation.

## Non-Goals

No CLI, dependency, schema, release, validator, adapter or CI redesign. No change to finding codes, size policy, global excludes policy or downstream retry handling. The review fixtures' altered diff algorithm, inclusive limit and use of HEAD in the ignore lookup are absent here. See `bin/lib/change.mjs:155,229,397`.

## User Impact

A reviewer can rely on the reported size of a move or replacement. A hook cannot select a more permissive profile. Generated tests and unusually named files receive the same checks as other paths.

## Success Metrics

Each of D1–D7 has a named failing check on `5163052` and a passing run after the fix. Existing behavior stays covered by `change:test`. The shared resolver keeps `verify:test` and `root-resolution:test` green. Ship owns evidence from the supported CI systems.

## Requirements

R1–R12 and RI1–RI10 remain the compatibility contract. R13–R19 map to D1–D7 in order. RI11 covers the shared Git state used by R16 and R17. The detailed acceptance criteria follow the trials.

## Spec Check

Scratch Git repositories under `$TMPDIR`, Git 2.46.0, Node v24.11.0. Line references below are to `bin/lib/change.mjs` at `5163052` unless qualified. Escapes in file names denote actual characters. These are baseline observations and feasibility trials. Build still owes the regression runs.

### Reproduction

Ran `node "$trial/probe.mjs" "$trial"` after pointing the copied probe's `LIB` at this worktree. Exit 0, last line `G matchPath        false (protected dir vs path with newline; want true)`. The output matched the supplied file byte for byte. The probe prints observations and does not assert success.

| Finding | Probe | Observed on v1 | Cause |
|---|---|---|---|
| D1 | A | `protected` became `[]` under a foreign hook. | Lines 114–124 resolve roots twice through `config.mjs:35–56`. The Git child at line 53 inherits the hook. |
| D2 | B | A real test and `test/generated/case.test.js` together gave `[]` in `tests`. | Lines 379–392 check test identity alone for this refusal. |
| D3 | C | The untracked 901-line `src/a\tb.js` gave `too-big`, then `[]` when staged. | Lines 290–301 truncate the key and skip the unmatched statistic. |
| D4 | D | Moving 501 lines gave `too-big` at 1,002 unstaged and `[]` staged. | Lines 275,290,312–316 give Git no untracked destination to pair with the deletion. |
| D5 | F | After `git rm`, replacing one line with 801 distinct lines gave `[]`, then `too-big` at 802 after adding. | Line 314 drops the disk file because the deletion owns its name. |
| D6 | E | Removing the final tab from a starting rule changed `outside-plan` and `too-big` at 801 into `[]`. | Lines 235,237 strip meaningful characters from both patterns. |
| D7 | G | `matchPath('workflow/config', 'workflow/config/one\nfile.yml')` returned false. An explicitly planned edit to that tracked file gave `[]`. | Lines 34,37,48 use dots that exclude line terminators. |

### What the fixes must preserve

- **T1 · D1.** Two repos had different profiles and limits. With all of `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` pointing to the other repo, an 11-line edit lost protection and read 800. Passing the hook environment through `commandEnv` (`bin/lib/command.mjs:143–170`) restored the local pattern, limit 5 and both `protected` and `too-big`. From a nested directory, the cleaned `rev-parse --show-toplevel` also selected the right root.
- **T2 · D2.** With default detection and again with `test_roots` set to `test`, the generated case matched both predicates. In a mixed change v1 returned `[]` in both steps. Testing generated membership independently of test identity singled out the generated path and still allowed the real test. Alone it triggered the earlier `nothing-changed` return (356–362). A2 governs that whole-change case. A5 governs each path when rules run. Protected outputs already bypass the early return.
- **T3 · D3.** `git diff -M -z --numstat <base>` produced `901\t0\tsrc/a\tb\nc.js\0`. Taking everything after the first two tabs recovered the entire key. Only an empty remainder signals two following NUL fields, e.g. `1\t0\t\0old\tname\0new\n\tname\0`. Consume both and join on the destination. The same parse retained a 47-line addition, a binary `-\t-` and the next one-line file, staged and committed. A three-element split discards the tail. A leading tab fooled v1 into consuming the next record. With both `src/a` and `src/a\tb`, v1 assigned the latter's 901 additions to the former.
- **T4 · D4.** The ordinary `-M` diff showed `D old` and `ls-files --others` showed `new`. In a private index with the destination marked intent-to-add, both fixed diffs saw the move. Git reported `R100` with 0 added and 0 removed. Replacing one line gave `R099` and 1 added, 1 removed. Both streams matched staging and committing. Changing every line left an addition and a deletion. With two identical old files and one destination Git paired one and kept the other deletion.
- **T5 · D5.** A staged deletion appeared in `--name-status -z` as `D\0old\0` and the same path in `ls-files -z --others --exclude-standard` as `old\0`. In the private view Git returned `M` with 801 added and 1 removed, as after staging and committing. Restoring identical content gave empty diffs. Extending the same 501 lines to 801 gave just 300 additions. Adding two independent totals would overcount. A replacement hidden by `.git/info/exclude` also gave 300 when included explicitly.
- **T6 · D6.** Fed NUL-delimited names to `git check-ignore -v -z --no-index --stdin`. Git dropped unescaped trailing ASCII spaces. It retained a backslash-escaped space, stripped additional unescaped spaces after it and stripped the space after a pair of backslashes. Tabs, vertical tabs, form feeds, nonbreaking spaces and Unicode line and paragraph separators remained significant. Git consumed one final CR before LF or at EOF. With two CRs before LF one remained. A CR before trailing spaces remained too. A UTF-8 BOM at file start was absent from the reported pattern. A trial comparing the returned pattern with escape-aware handling of the starting line matched 20/20 suffix cases. Compare Git's returned field intact. Removing a tab or nonbreaking space created a different rule. Forcing the hidden file visible as a control yielded `outside-plan secret` and `too-big` at 803 including the two changed ignore lines.
- **T7 · D7.** For LF, CR, U+2028 and U+2029, a folder descendant, `**/f` across a directory and `a**b` all missed in v1. The same expressions with the JavaScript dotAll flag matched every case. The existing negated slash classes already matched those characters. `?` still rejected a slash.

### Git isolation and cost (T8, D4–D5)

A scratch copy of the active index worked with `GIT_INDEX_FILE`. Locate the index and objects through Git's `rev-parse --path-format=absolute --git-path` for each location. The trial also worked in a linked worktree, with a split index and with an unrelated partially staged edit.

- Selected only ordinary untracked paths and those recovered under RI10. Fed them to `git --literal-pathspecs add -N -f --pathspec-from-file=- --pathspec-file-nul` in one batch. A destination containing a leading colon, brackets, a newline and a tab survived. Forcing only selected paths included a move hidden by `.git/info/exclude`. Both name and size diffs used the same private view and the original base.
- **An index copy alone is insufficient.** Git wrote the empty blob into the real object store. A scratch `GIT_OBJECT_DIRECTORY` with the original store in `GIT_ALTERNATE_OBJECT_DIRECTORIES` confined the write. A scratch `post-index-change` hook ran once with default settings. Directing `core.hooksPath` to an unused location with the filesystem monitor off left the counter unchanged. The trial disabled split-index writes. Use only checker-owned overrides after stripping inherited Git locals.
- Compared real index bytes, cached raw diff and object file lists before and after. They were unchanged in the isolated trials. A missing path made Git exit 128. The trial removed its scratch directory on both outcomes. Failure to prepare the view must surface under RI7.
- Cost includes copying the index, locating Git storage, a batched Git write and Git's comparison of candidates. With 1,000 extra tracked files, a move and 1,000 extra additions, the copied index grew from 72,244 to 152,294 bytes. One local copy plus intent-to-add took 50.10 ms. The two diffs matched staging. This is a sample, not a performance target. Ordinary additions without a possible deletion need no rename search.

### Same-pattern audit

| Pattern | Other sites checked | Result |
|---|---|---|
| Inherited environment | 141–148, 193–196, 205–210, 267 | Direct Git launches already use `gitEnv()`, including the recount. XDG lookup identifies the personal ignore file. Only the indirect settings lookup bypassed cleanup. |
| Tab splitting | 196, 203, 243–248, 275–288 | The recount uses fixed names and takes only the numeric fields. Names and ignore records already use NUL framing. D3 is the path-bearing tab split. |
| Trimming | 148, 207, 235, 237, 269, 272 and `config.mjs:53` | Error text and the commit ID carry no path key. The global excludes path and both root lookups do. See T9. |
| Wildcard dots | 34, 37, 41, 43, 45, 48, 63, 67, 351–354 | All three wildcard dots need D7. Escaped dots in test names are literal. Single-segment classes exclude only slash. Configured test roots, plan, generated and protected patterns share the matcher. |
| Skips and duplicate keys | 52–56, 234–238, 247–259, 278, 283–286, 293, 301, 314, 319, 360, 366 | Pattern and rule caches reuse lookups. The folder branch expands untrusted directories. Empty fields delimit records. Line 301 loses unmatched statistics and 319 masks them with zeros (D3). Line 314 discards a replacement (D5). The whole-change guard is A2. Finding deduplication uses both code and file (A4). |

**T9 · Adjacent observations, listed separately from the seven fixes.** A worktree name ending in a space lost its profile and the diff failed with `spawnSync git ENOENT`. A personal excludes filename ending in a tab made an ignored path appear as `outside-plan`. Git preserved that tab in both newline and NUL output from `config --global --path --get`. These are path decoding issues at 207,269 and `config.mjs:53`. Separately, removing `!secret` after a starting `secret` rule still hid the path. That is the existing negation limitation from v1 Review F2. D6 concerns the identity of a rule, not replaying all prior precedence.

## Constraints

- Node 20 or newer, Git and Node built-ins. Preserve the existing library exports, resolver precedence and zero runtime dependencies.
- Keep the branch's index, staging choices, object store, config and worktree intact. No generated output or protected repo path needs editing.
- Think owns this brief only. Plan and Build own the implementation and test evidence. No tracker, PR or release action here.

## Risks

- An unrestricted intent-to-add can include trusted ignored trees, invoke hooks or write objects (T8). An index copy also costs space proportional to the index. Require isolation, narrow candidate selection and cleanup.
- A permissive matcher can hide an out-of-plan path. Test slash boundaries as well as line terminators. Preserve Git's distinction between matching a rename and seeing two independent paths.
- A filesystem may reject a control character in a filename. Keep portable parser and matcher checks everywhere and record any platform-specific fixture limitation. Local trials do not establish Windows or CI results.
- Starting ignores and personal excludes can still hide untracked work. T9 records the additional limits found in this pass. Review must distinguish them from regressions.

## Open Questions

Q1–Q8 remain settled. Only brief review is pending.

## Requirement Manifest

### Explicit (R)

- **R1** — `checkChange({ dir, base, files, step })` compares the requested disk tree with the starting commit.
  - Acceptance: invocation from another working directory works. Identical disk changes yield identical findings unstaged, staged and committed (E6).
- **R2** — Include tracked differences and eligible untracked files. Judge both names of a move.
  - Acceptance: additions, modifications, deletions and moves reach the rules. Changing `diff.renames` among true, false and copies leaves findings unchanged. RI10 governs exclusions.
- **R3** — Enforce plan paths with A6.
  - Acceptance: literal paths, descendants, trailing slashes, single-segment wildcards and recursive patterns follow A6. Each uncovered non-generated name gives `outside-plan`.
- **R4** — Generated paths are exempt from plan and size checks in build (E4). Preserve A5 in tests.
  - Acceptance: a listed lockfile or output folder is allowed and adds no lines. An unlisted lockfile outside the plan is refused. R14 covers the tests step.
- **R5** — Protect configured patterns, `standards.yml` and the trees under `workflow/config`, `workflow/checks` and `workflow/pages`.
  - Acceptance: each gives `protected` in both steps even when planned or generated (C2). Exercise R13 and R19.
- **R6** — Configured test roots replace default detection.
  - Acceptance: cover `test`, `tests`, `spec`, `__tests__`, `*.test.*`, `*.spec.*`, `*_test.*` and `test_*.py` at applicable depths, adjacent non-tests and a configured override.
- **R7** — Tests may add or edit tests. Build may add tests. Preserve old tests (C2, E5).
  - Acceptance: build reports `test-changed` for an existing test edited, removed or renamed. Tests reports it for deletion or rename and gives `not-a-test` for a non-test or generated path under A5.
- **R8** — Count additions plus removals outside generated outputs. Apply A1 and A10.
  - Acceptance: 800 passes and 801 yields `too-big` at the default limit. With a 500 override, 500 passes and 501 fails. Cover untracked text, real binaries and attribute-hidden text.
- **R9** — Preserve the finding contract, copy and order.
  - Acceptance: return `[]` or findings ordered by `nothing-changed`, `outside-plan`, `protected`, `test-changed`, `not-a-test`, `too-big`, then path. Per-file results carry code, file and message. The two aggregate findings omit file. Size includes lines and limit. Apply A2–A4.
- **R10** — Extend `test/run-change-tests.mjs` under the existing `npm run change:test` entry.
  - Acceptance: isolated scratch repos retain C2, E4, E5, E6, limit, hostile-config and error coverage. The suite reports D1–D7 individually and still runs under RI9.
- **R11** — Keep v1's failing-first evidence for C2, E4, E5 and E6. Prove each new fix the same way.
  - Acceptance: the v2 task records each regression's ID, command, exit, expected and observed failure against real v1 before the corresponding fix, then its passing result. A stub, this probe or a suite total alone cannot establish that evidence.
- **R12** — Derive findings from Git, disk, settings and plan inputs alone.
  - Acceptance: the suite still rejects reads of lifecycle artifacts by the checker.
- **R13** — D1. Resolve the profile and standards under RI4 (T1).
  - Acceptance: from a nested directory with another repo's hook variables, the same planned local edit reports both local protection and the local limit. Clean and contaminated runs agree.
- **R14** — D2. Generated membership is sufficient for `not-a-test` when the tests step judges a path (T2).
  - Acceptance: beside a real new test, `test/generated/case.test.js` under a listed output folder gives exactly one `not-a-test` for that path under default and configured roots. Keep independent protection and existing-test findings, A2 and the build allowance.
- **R15** — D3. Preserve every path character in NUL-framed stats (T3).
  - Acceptance: the 901-line tab case reports 901 in every state. A leading tab, a prefix collision, a newline, a two-name record and a following ordinary record keep their own counts. No lost statistic silently becomes zero.
- **R16** — D4. Include eligible unstaged destinations in Git's rename decision (T4, T8).
  - Acceptance: a 501-line pure move lists both names and zero lines. Replacing one line in the matched move counts two. Staging and committing change neither findings nor counts. An unmatched deletion and addition still count separately.
- **R17** — D5. Compare a recreated path with its base content once (T5).
  - Acceptance: after `git rm`, the one-line to 801-line fixture gives `too-big` at 802 before and after staging and commit. Identical restoration has no change. Shared lines do not count twice. Include an untrusted ignored replacement.
- **R18** — D6. Compare the reported ignore pattern with the starting rule in the same file using Git's whitespace semantics (T6).
  - Acceptance: editing `secret\t` to `secret` cannot hide the 801-line file. With only `.gitignore` planned, require `outside-plan secret` and `too-big` at 803. Keep genuine starting matches with CRLF, unescaped spaces, escaped spaces and literal tabs.
- **R19** — D7. Apply A6 through line terminators (T7).
  - Acceptance: the explicitly planned newline path under `workflow/config` is protected. Exercise the descendant suffix, `**/` and bare `**` with LF, CR, U+2028 and U+2029. Single-segment wildcards still cannot consume a slash.

### Implicit (RI)

- **RI1** — Keep Git output deterministic.
  - Acceptance: NUL-frame path streams. Both diffs agree under hostile quote, colour, rename, algorithm, submodule, external diff and text conversion settings. Preserve Myers and the explicit diff options at line 155.
- **RI2** — Include eligible untracked content once.
  - Acceptance: a new 900-line text file contributes 900, a three-line file without final LF contributes three and a NUL in the first 8,000 bytes means binary. Preserve R16 and R17 when Git pairs paths.
- **RI3** — Verify apparent binaries by content.
  - Acceptance: a real binary contributes zero. A 900-line text change masked by `-diff` is recounted outside the repo with attributes disabled.
- **RI4** — Strip Git's repo-local hook variables for all lookups, including indirect ones.
  - Acceptance: `git rev-parse --local-env-vars` names are removed using the existing `commandEnv` convention. R13 covers both settings and changes. Caller environment stays intact.
- **RI5** — Preserve the zero-dependency Node library boundary.
  - Acceptance: no runtime dependency, validator or workflow `lib.mjs` import. Existing static checks pass on Node 20.
- **RI6** — Reuse `resolveRoots` and the existing YAML reader. Keep workspace profile and Git-root standards distinct.
  - Acceptance: missing files give empty lists and the default limit. Bad protected patterns, generated paths, test roots or non-positive/non-integer limits name the file and key. Polyrepo and fallback behavior is preserved. Changes to `bin/lib/config.mjs` require passing `npm run verify:test` and `npm run root-resolution:test`.
- **RI7** — Throw an explanatory Error when judgment is impossible.
  - Acceptance: a bad repo, base, step, files list, malformed setting or failed comparison throws with cause. No false clean finding on setup failure.
- **RI8** — Use top-level-relative Git paths with `/` on every system.
  - Acceptance: portable pattern and parser checks run on Windows too. Exercise real special-character names where the filesystem permits.
- **RI9** — Retain CI, release and documentation coverage.
  - Acceptance: keep `change:test` in the Node 20 verify matrix on Linux, macOS and Windows and in release checks. Preserve the contributor checklist, mental map and 2.0.0 changelog entry.
- **RI10** — Trust starting rules in the same base `.gitignore` and personal global excludes only.
  - Acceptance: an added rule, new nested ignore file, local excludes override or `.git/info/exclude` cannot hide paths or size. Starting ignored trees and personal excludes remain hidden. Use the starting commit even after HEAD advances. Include R18.
- **RI11** — Isolate any temporary Git state (T8).
  - Acceptance: exercise successful and failed comparisons with unrelated staged work. Preserve worktree bytes, real index, cached diff and repository objects. No index-change hook effect or leftover scratch state on handled exits. Never stage into the checked repo.

### Assumptions (A)

A1–A12 keep their v1 IDs. The decision record below owns the policy behind them.

- **A1** — Use Git's `-M` similarity for names and counts. Both names are judged and only edits contribute to a detected move (Q4).
- **A2** — An empty change or only unprotected generated outputs gives `nothing-changed` alone (Q3, v1 Task Phase 4).
- **A3** — Preserve v1 message wording and the separate tests-step deletion message at lines 333–339.
- **A4** — One finding per broken rule and path, sorted under R9 (Q5).
- **A5** — Generated paths reaching the tests-step rules receive `not-a-test` even when recognized as tests (Q6).
- **A6** — `*` stays within one component, `?` consumes one non-slash character, `**` spans any depth including none. Other characters are literal. An entry covers itself and descendants across all four matcher uses (Q2).
- **A7** — Generated entries use `path` for a file or directory.
- **A8** — Judge deletions by the old name, including the source of a rename.
- **A9** — Count whole untracked files without a size cap.
- **A10** — Read `override.CORE-REVIEW-001.fail_lines` before the old `RC-001` alias.
- **A11** — A mode-only change counts as a changed file with zero lines.
- **A12** — Keep the existing verify job and release wiring.

### Open Questions (Q)

None outstanding. Q1–Q8 are retained below. No waiver is requested.

### Requirement Classification

| Manifest ID | Question bucket | Evidence classes |
|---|---|---|
| R1, R2, R16, R17, RI2, RI11 | What disk state and rename pairs can Git compare safely? | repo, trial |
| R3, R5, R6, R19, RI8 | Which literal paths do the pattern rules cover? | repo, trial |
| R4, R7, R14 | How do generated and test classifications overlap? | repo, trial |
| R8, R15, RI1, RI3 | Which statistics and content count toward size? | repo, trial |
| R9, R12, RI7 | What may the checker consume, return or throw? | repo |
| R10, R11, RI5, RI9 | Where must the failing and passing evidence live? | repo |
| R13, RI4, RI6 | Which repository supplies settings and commands? | repo, trial |
| R18, RI10 | Which ignore rules retain their starting meaning? | repo, trial |

## Questions For User

No new product decision. Q1–Q8 were decided by the user in chat on 2026-12-28, as recorded in the v1 brief.

| ID | Decision | Applied in |
|---|---|---|
| Q1 | All non-generated changed lines count. Only the line limit applies. | R8 |
| Q2 | Use the fixed shared matcher. | A6, R19 |
| Q3 | Generated-only work gives the empty-work finding. | A2, T2 |
| Q4 | Only edits to a move count. | A1, R16 |
| Q5 | Report every broken rule. | A4, R9 |
| Q6 | Refuse generated paths in the tests step. | A5, R14 |
| Q7 | Throw when unable to judge. | RI7 |
| Q8 | Trust starting rules and personal global excludes. | RI10, R18 |

## Architecture Notes

- role: Architect
- **Ownership.** Keep `checkChange` and `listChanges` in `bin/lib/change.mjs`. Reuse the cleaned Git environment at the shared root lookup. A second root resolver would duplicate the polyrepo and fallback rules in `bin/lib/config.mjs:28–56`. Changing the process environment would affect other callers.
- **One comparison for names and counts.** Prefer Git's rename detection over pairing identical bytes by hand. The latter misses edited moves and ambiguous sources (T4). Dropping duplicate names or summing both sides loses replacement semantics (T5). v1 rejected writing the live index. T8 shows how an isolated view can retain that boundary. Preserve RI2 and RI3 for ordinary additions and apparent binaries.
- **Rule boundaries.** Keep A2 separate from A5, test generated status independently and retain other applicable findings. Preserve the shared A6 matcher. Compare the Git-normalized starting line with the intact reported pattern (T6). Keep the v1 Review F2 rule-source boundary.
- **Compatibility and rollback.** WP-R31d consumes the same findings and errors. WP-R31r gets the corrected size. No stored format changes. The checker and resolver changes can be reverted together without a data migration. That would reopen D1–D7.
- **Downstream.** Plan maps regression gates to the functions each check actually calls (CL-3 and v1 Reflect). Build records red then green in the existing suite, with explicit scratch identity and isolated Git config. Review independently probes the rule each case protects, including overlap and hostile settings (LC-2/LC-3). Test repeats the repo checks and both shared-resolver suites. Ship records fresh platform evidence and any fixture skips for PR #82.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words: not recorded here. The user delegated brief, plan and ship approval to the orchestrator in chat on 2026-12-29, and their words stay out of the repository.
- Approved by: the orchestrator (Claude Code), under that standing delegation, on 2026-12-30. The user has not seen this brief. The orchestrator reproduced D1–D7 itself before this brief was written (`probe.mjs`, output identical to the brief's reproduction) and read the brief in full.
- Condition on Plan: the T9 adjacent observations (a worktree path ending in a space, a personal excludes path ending in a tab, both from trimming `git` output at `bin/lib/change.mjs:207,269` and `bin/lib/config.mjs:53`) both fail closed and are out of this version's scope. Plan records them in `workflow/artifacts/open-items.yaml` with an owner; they are not dropped.
- Condition on Review: the isolated temporary index for D4/D5 (T8) is the highest-risk change. Review probes it with hostile settings, a hook that would fire, unrelated staged work and a failure midway, and checks the real index, objects and worktree are untouched.

## Exit Gate

- [x] Each active R and RI has acceptance criteria and an evidence classification.
- [x] D1–D7 reproduced on the branch. Trials, alternatives and related sites recorded.
- [x] Standard single-agent path and skill decisions recorded. No open blocking Q IDs.
- [x] Approved on 2026-12-30 by the orchestrator under the user's delegation, as recorded in `## Checkpoint Approval`.
