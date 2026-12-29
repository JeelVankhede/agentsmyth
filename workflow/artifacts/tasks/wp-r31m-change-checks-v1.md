---
slug: wp-r31m-change-checks
version: 1
artifact: task
status: ready-for-next-phase
created: 2026-12-29
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v1.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R31m — Change checks: files, protected files, size - Task

## Active Phase

- Phase: Phase 6 - Evidence and close-out, the last phase. All six are complete, and Build is ready for Review.
- Manifest IDs: R1–R12, RI1–RI10
- Exit gate: every phase gate below is met or its deviation is recorded. RI8 and the Windows half of RI10 are Ship-owned (CI on the pull request).

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Tests first, wired in | complete | R10, RI5 |
| Phase 2 - Patterns and settings | complete, with recorded deviation | R3, R6, RI6, RI8 |
| Phase 3 - What changed | complete, with recorded deviation | R1, R2, RI1, RI4, RI7, RI10 |
| Phase 4 - Rules and size | complete | R4, R5, R7, R8, R9, R12, RI2, RI3 |
| Phase 5 - Docs | complete | RI9 |
| Phase 6 - Evidence and close-out | complete | R11 |
| Review fix pass (F1–F3) | complete | 2026-12-29 | 77/82 with the new checks against the unfixed code, then 82/82 three times; all 18 suites, validate, build and dogfood verify green. |
| CI fix (`list-submodule-config` identity) | complete | 2026-12-29 | Reproduced locally with `user.useConfigOnly`: 81/82 before, 82/82 after. |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | `feat/wp-r31m-change-checks` | clean | HEAD `7331680` (plan), on `bf149ce` (brief), `1c71fc9` (WP-R31l closeout) and `9ea31b4` (`origin/release/2.0.0`). |
| At handoff | `feat/wp-r31m-change-checks` | `M` package.json, ci.yml, release.yml, CLAUDE.md, CHANGELOG.md, repo-mental-map.md; `??` bin/lib/change.mjs, test/run-change-tests.mjs, this task | HEAD still `7331680`; nothing staged or committed in Build. Every changed path is in a plan phase's Touches. No unrelated change. |

## Scope

- In scope (Build, all phases): the files in the plan's Repo Impact Map, and no others.
- Out of scope: pushing, a pull request, CI and any Notion write (Ship-owned or not asked for). No commit was made in Build.

## Changed Files

- `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md` — this task record — IDs: R10, R11
- `test/run-change-tests.mjs` — new suite, 82 named checks (77 at Phase 6, five more in the Review fix pass) in groups `static-`, `match-`, `testfile-`, `config-`, `list-`, `ignore-`, `env-`, `error-`, `rule-`, `size-`, `order-`; scratch repos under the OS temp folder; an empty global git config and no system config for the whole run — IDs: R10, RI5, R11
- `bin/lib/change.mjs` — Phase 1 stub (`checkChange` returns `[]`), then: `matchPath`, `isTestFile`, `readSettings` (Phase 2); `listChanges` and argument checks (Phase 3); the rules, size and order (Phase 4); the Review fix pass: one diff algorithm and submodules always seen (F1), a starting `.gitignore` trusted line by line (F2), the step-`tests` rename/delete wording (F3) — IDs: R1, R2, R3, R4, R5, R6, R7, R8, R9, R12, RI1, RI2, RI3, RI4, RI6, RI7, RI8, RI10
- `package.json` — `change:test` script — IDs: R10
- `.github/workflows/ci.yml` — `Run change tests` step in the `verify` job (ubuntu, macos, windows; Node 20) — IDs: R10
- `.github/workflows/release.yml` — `npm run change:test` in Verify — IDs: R10
- `CLAUDE.md` — fast-map row names `change.mjs`; finish-checklist line for `change:test` — IDs: RI9
- `docs/knowledge-map/repo-mental-map.md` — `bin/lib/` row describes `change.mjs`; `npm run change:test` under the verify commands — IDs: RI9
- `CHANGELOG.md` — `[2.0.0]` Added: `checkChange`; Known limits: files hidden by starting ignore rules, reworded in the Review fix pass to "a rule that was already in a `.gitignore`" — IDs: RI9

## Implementation Log

### Phase 1 - Tests first, wired in (2026-12-29)

- Wrote `test/run-change-tests.mjs` with every acceptance test of R1–R9, R12 and RI1–RI10, named by group. Each check that expects a change to be allowed also makes one deliberate change outside the plan, so a `checkChange` that finds nothing can't pass it.
- The suite sets `GIT_CONFIG_GLOBAL` to an empty file and `GIT_CONFIG_NOSYSTEM=1`, so the person's git settings can't change a result. Checks that need a hostile setting write it into the scratch repo's own config.
- Before the first run, three of my own expected values were wrong and were corrected: `order-shape-and-copy` totals 806 lines, not 803; `size-untracked-counted` totals 803, not 802; `list-rename-both-names` needed its target folder created, because `git mv` refuses a missing one.
- Stub `bin/lib/change.mjs`: `checkChange` returns `[]`. Wired `change:test` into `package.json`, `ci.yml` and `release.yml` in the same phase (CL-3), so `r22-every-suite-runs-in-ci` and finding-closure F1.2 stayed green.

### Phase 2 - Patterns and settings (2026-12-29)

- `matchPath` with brief A6's rules: an entry matches itself and everything under it; `**/` matches zero folders too.
- `isTestFile` with R6's defaults, or only `test_roots` when set.
- `readSettings` reads `repo-profile.yaml` (through `resolveRoots`) and `standards.yml` (git top level) with `parseYaml`, checks each key's shape, reads `RC-001` as an alias (`CORE-REVIEW-001` wins), and defaults to empty lists and 800.
- **Deviation (plan gate naming):** `match-in-check` is in the `match-` group but calls `checkChange`, which has no rules until Phase 4. It failed at this gate and passed at Phase 4. Every other `match-`, `testfile-` and `config-` check passed here.

### Phase 3 - What changed (2026-12-29)

- `listChanges(dir, base)`: `git rev-parse --show-toplevel` (throws when not a work tree) and `<base>^{commit}` (throws when not a commit). Then `diff -z --no-color --no-ext-diff --no-textconv -M` with `-c diff.renames=true`, for `--name-status` and `--numstat`; untracked files from `ls-files --exclude-standard`; and ignored files whose rule isn't trusted (RI10).
- RI10: `ls-files --others --ignored --exclude-standard --directory`, then `check-ignore -v -z --no-index --stdin` names each one's source. A source is trusted only if it is a `.gitignore` in `ls-tree -r <base>`, or the person's global excludes file (`git config --global --path core.excludesFile`, else `$XDG_CONFIG_HOME/git/ignore`). A hidden folder is opened and its files decided one by one.
- RI3: a file git reports as `-	-` is checked for NUL bytes on both sides; if neither has one, it is recounted with `git diff --no-index --numstat` on copies in a temp folder, with an empty `core.attributesFile` and `GIT_ATTR_NOSYSTEM=1`.
- RI2: untracked files are read whole; a NUL byte in the first 8,000 bytes means binary; a last line without a newline counts.
- RI4: git runs with `commandEnv(process.env, {})` from `bin/lib/command.mjs`, which drops `git rev-parse --local-env-vars`.
- RI7: `checkChange` throws on a bad `step`, non-text `files`, a non-repo `dir`, a bad `base` and a config shape error.
- **Deviation (plan gate naming):** the plan gated Phase 3 on every `list-`, `ignore-`, `env-` and `error-` check. The `error-` checks and the three that call `listChanges` directly (`list-kinds`, `list-rename-both-names`, `list-mode-only`) passed here. The other `list-`, `ignore-` and `env-` checks call `checkChange` and need Phase 4's rules. For this phase, a direct probe of `listChanges` gave the right list in every one of those scenarios (Command Results). All of them passed at Phase 4. This is the same flaw CL-3 names, repeated in this plan: a check was put in a group by its topic, not by the code it runs.

### Phase 4 - Rules and size (2026-12-29)

- The rules: `outside-plan` unless the plan or `generated_outputs` covers the file; `protected` for `standards.yml`, `workflow/config`, `workflow/checks`, `workflow/pages` and `paths.protected`, in both steps; in `build`, `test-changed` for a changed, renamed or deleted test; in `tests`, `not-a-test` for any non-test file, generated included (Q6). A rename is judged as a deletion of its old name and an addition of its new one. A file gets a finding for each rule it breaks (Q5). Size is added plus removed lines over non-generated files, `too-big` above the limit.
- **Bug found by the suite and fixed:** `rule-protected-beats-generated` failed. A protected file that is also listed as generated, changed alone, gave `nothing-changed`, because the "only generated files changed" test (A2) ran before the rules. Now a protected file always counts as a change. The check failed before the fix and passes after.
- **Addition beyond the brief, flagged for the user:** in step `tests`, deleting an existing test gives `test-changed` with its own wording: "`<file>` is an existing test; this step may add or change tests but not delete them". R7 says this step "may only add or change test files", so a deletion is refused, but the brief named no code or message for it. Pinned by the new check `rule-tests-step-delete-test`. **Confirmed by the user on 2026-12-29: "REFUSE IT".**

### Phase 5 - Docs (2026-12-29)

- `CLAUDE.md`, the mental map and `CHANGELOG.md` updated per the plan. CHANGELOG lists the known limit on files hidden by starting ignore rules.

### Phase 6 - Evidence and close-out (2026-12-29)

- **Correction to the approved brief (Think artifact, not Build work).** `check-artifacts` failed this task record: "manifest_id R1 is not declared in the upstream brief", for all 22 IDs. Its pattern for the manifest section matched the brief's Requirements line "See `## Requirement Manifest`." first, so it saw an empty section. That one line now reads "See the Requirement Manifest below.". No requirement, assumption or decision changed, and the brief notes the edit under Checkpoint Approval. The pattern itself is a validator weakness, carried to Reflect.

Before (Phase 1, stub returning `[]`) and after (Phase 6), for the cases R11 names:

| Case | Check | Phase 1 | Phase 6 |
|---|---|---|---|
| C2 | `rule-C2-test-changed` | FAIL — got [], wanted [test-changed test/old.test.mjs] | PASS |
| C2 | `rule-C2-standards` | FAIL — got [], wanted [protected standards.yml] | PASS |
| C2 | `rule-C2-outside-plan` | FAIL — got [], wanted [outside-plan src/b.mjs] | PASS |
| E4 | `rule-E4-generated-allowed` | FAIL — got [], wanted [outside-plan lib/b.mjs] | PASS |
| E4 | `rule-E4-generated-unlisted` | FAIL — got [], wanted [outside-plan package-lock.json] | PASS |
| E4 | `rule-E4-generated-folder` | FAIL — got [], wanted [outside-plan lib/b.mjs] | PASS |
| E5 | `rule-E5-new-test-allowed` | FAIL — got [], wanted [outside-plan lib/b.mjs] | PASS |
| E5 | `rule-E5-rename-test` | FAIL — got [], wanted [test-changed test/old.test.mjs] | PASS |
| E5 | `rule-E5-delete-test` | FAIL — got [], wanted [test-changed test/old.test.mjs] | PASS |
| E6 | `list-E6-uncommitted` | FAIL — got [], wanted [outside-plan src/b.mjs, test-changed test/old.test.mjs] | PASS |
| E6 | `list-E6-staged` | FAIL — got [], wanted [outside-plan src/b.mjs, test-changed test/old.test.mjs] | PASS |
| E6 | `list-E6-committed` | FAIL — got [], wanted [outside-plan src/b.mjs, test-changed test/old.test.mjs] | PASS |

### Review fix pass (2026-12-29)

The user approved a fix pass for all three findings of `workflow/artifacts/reviews/wp-r31m-change-checks-v1.md` ("Yes, fix them all!"). It stays inside the plan's Touches (`bin/lib/change.mjs`, the suite, `CHANGELOG.md`). The checks were written first and run against the unfixed code.

- F1: `DIFF` adds `--diff-algorithm=myers` and `--ignore-submodules=none`, and `recount` adds `--diff-algorithm=myers`. New checks: `list-diff-algorithm` sets `diff.algorithm=histogram` in the repo's config (the diff) and then in a global config (the recount, which runs outside the repo). It uses a change that counts 45 lines under myers and 121 under histogram, against a limit of 100. `list-submodule-config` sets `diff.ignoreSubmodules=all` and moves a submodule.
- F2: a rule from a `.gitignore` that existed at `base` is trusted only when the pattern `check-ignore -v` reports is also a line, with trailing spaces trimmed, of that file's `base` version. New checks: `ignore-added-line` (a line added to the starting `.gitignore` hides a 900-line file; now `outside-plan` and `too-big`, while `node_modules/` stays hidden) and `ignore-starting-patterns-kept` (`/build/`, `*.log`, `tmp   `, `**/cache` and `foo\ ` still hide their files after the package edits the same `.gitignore`; skipped on Windows, where a file name can't end in a space). The second check passed before the fix too: it guards the fix against over-reach.
- F3: the step-`tests` message for an old test is now "…may add or change tests but not rename or delete them". New check `rule-tests-step-rename-test`; `rule-tests-step-delete-test` takes the new wording.
- `CHANGELOG.md`'s known limit now reads "a rule that was already in a `.gitignore`".
- Correction: Phase 6 recorded "every `:test` script (19)". `package.json` has 18. All 18 passed then and pass now.

### CI fix (2026-12-29)

PR #82's first CI run (52529622318, at `033de6d`) failed the `verify` job on ubuntu and windows. macOS and `validate` passed. One check failed on both: `list-submodule-config`, with `git commit -qam moved failed: Author identity unknown`. The submodule's clone has no `user.email`/`user.name` of its own, and the suite's empty global config leaves none. macOS passed because git guessed an identity from the host name, which CI runners don't allow. It is a test bug, not a `checkChange` bug. Every other check passed: ubuntu 81/82, and windows 79/80 with 2 skipped as planned (`list-mode-only`, `ignore-starting-patterns-kept`). `verify:test` also passed on both (windows 83/83, 4 skipped).

- Fix: that one commit passes `-c user.email=… -c user.name=… -c commit.gpgsign=false`, as `repo()` already does through local config.
- Proof: with `GIT_CONFIG_PARAMETERS="'user.useConfigOnly'='true'"` (git may not guess), the unfixed suite fails exactly as CI did (81/82), and the fixed suite passes 82/82.

## Verification Items

| Manifest ID | Verification target | Expected result |
|---|---|---|
| R10 | `npm run change:test` against the stub | exits non-zero; C2, E4, E5, E6 checks fail |
| R11 | Phase 6 table above | each C2, E4, E5, E6 check failed at Phase 1 and passes now |
| RI5 | `static-` group; `npm ls --omit=dev --all` | passes; no production package |

## Command Results

| Command | Area | Outcome | Notes |
|---|---|---|---|
| `npm run change:test` (stub) | Phase 1, R10 | **fail, as required (exit 1)** | `3/76 change checks passed`, `73 check(s) failed`. The three passes are the `static-` group. Every C2, E4, E5 and E6 check failed. |
| `npm run conformance:test` | Phase 1 | pass (exit 0) | `57/57 conformance checks passed` with `change:test` wired in |
| `npm run finding-closure:test` | Phase 1 | pass (exit 0) | `53/53 finding-closure clauses verified` |
| `npm run validate` | Phases 1–6 | pass (exit 0) | after every phase |
| `npm run change:test` | Phase 2 | fail (exit 1), gate groups met but one | `22/76`; every `match-` (except `match-in-check`), `testfile-`, `config-` and `static-` check passes |
| `npm run change:test` | Phase 3 | fail (exit 1), as recorded | `30/76`; `error-` group, `list-kinds`, `list-rename-both-names`, `list-mode-only` pass |
| `node probe3.mjs bin/lib/change.mjs` (session scratchpad) | Phase 3, R1, R2, RI1, RI3, RI4, RI10 | pass | `info-exclude: A src/sneaky.mjs +1 -0`; `new .gitignore: A src/x/.gitignore +1 -0, A src/x/evil.mjs +5 -0`; `starting rule: (none)`; `global excludes: (none)`; `repo excludesFile: A src/hidden.mjs +1 -0`; `hook variables: A lib/b.mjs +1 -0`; `renames=false/true/copies: R src/r.mjs>lib/r.mjs +0 -0` (all three); `hostile config: M src/a.mjs +4 -1, A src/ü file.mjs +3 -0`; `-diff attribute: M n.txt +900 -1`; `committed (E6): A src/c.mjs +1 -0` |
| `npm run change:test` | Phase 4 (before the fix) | fail (exit 1) | `75/76`; `rule-protected-beats-generated` got `[nothing-changed]` |
| `npm run change:test` ×3 | Phase 4 (after the fix) | pass (exit 0) | `76/76` three runs in a row; no `am-change-*` or `agentsmyth-change-*` folder left in the temp folder |
| `npm run change:test` | Phase 4 (deletion check added) | pass (exit 0) | `77/77` |
| `grep -n "change:test" CLAUDE.md …` and `grep -n "checkChange" CHANGELOG.md` | Phase 5, RI9 | pass | CLAUDE.md 139, mental map 95, ci.yml 119, release.yml 71; CHANGELOG 22 and 50 |
| `npm run build` then `git status --short` | Phase 6 | pass (exit 0) | no tracked change |
| every `:test` script in `package.json` (18; recorded as 19 at the time, corrected in the fix pass) | Phase 6 | pass (all exit 0) | `violations` 123/123, `conformance` 57/57, `root-resolution` 28/28, `upgrade-path` 178 passed (1 platform skip), `finding-closure` 53/53, `verify` 87/87, `change` 77/77, and the rest green |
| `node bin/cli.mjs verify` | Phase 6, dogfood | pass (exit 0) | `validate` 1.4s, `violations-test` 12.4s, "every required check passed" |
| `node test/run-change-tests.mjs` (new checks, unfixed code) | Review fix pass | **fail, as required (exit 1)** | `77/82`: `list-diff-algorithm` (diff and recount both gave `too-big`), `list-submodule-config` (got `nothing-changed`), `ignore-added-line` (got `[]`), `rule-tests-step-delete-test` and `rule-tests-step-rename-test` (old wording). `ignore-starting-patterns-kept` passed. |
| `node test/run-change-tests.mjs` ×3 | Review fix pass | pass (exit 0) | `82/82` three runs in a row |
| `npm run validate`; every `:test` script (18); `npm run build` then `git status --short`; `node bin/cli.mjs verify` | Review fix pass | pass (all exit 0) | no tracked change from the build |
| `node -p "'dependencies' in require('./package.json')"`; `npm ls --omit=dev --all` | Phase 6, RI5 | pass | `false`; `(empty)` |

Environment: macOS (Darwin 25.5), Node v24.11.0, git from Homebrew.

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer
- decision: `-c diff.renames=true` with `-M` on every diff, so `diff.renames=false` or `copies` in the person's config gives the same list (T1; `list-renames-config`).
- decision: the global excludes file is found through `git config --global`, never the copy's own config. An excludes file set in `.git/config` is untrusted (`ignore-repo-excludesfile`), because the agent can write that file.
- decision: a protected file is never "nothing changed", even when listed as generated. Found by the suite in Phase 4.
- constraint: no runtime dependency; `change.mjs` imports only `config.mjs`, `yaml.mjs` and `command.mjs` from `bin/lib/` (`static-no-lib-import`).
- tradeoff (revised in the Review fix pass, F2): a starting `.gitignore` is trusted line by line, not as a whole file. `check-ignore -v` names the pattern, so this needed no ignore matching of our own. What's left: deleting a negation line (`!keep.mjs`) from a starting `.gitignore` can let an older rule hide a new file. The `.gitignore` edit is itself a visible changed file.
- downstream — Review:
  - Read the two gate-naming deviations (Phases 2 and 3) and the Phase 3 probe.
  - Check the bug fix in Phase 4.
  - The step-`tests` deletion rule was confirmed by the user (refuse it); check its wording.
  - Check the `.gitignore`-changed-by-the-package tradeoff above.
  - Done: Review found F1–F3, all fixed in the Review fix pass above.
- downstream — Ship: the PR's `verify` job must run `change:test` green on ubuntu, macos and windows (RI8, RI10's `check-ignore` on Windows).
- downstream — Reflect: CL-3 was applied to CI wiring but its second half (gate a phase only on checks that phase's code can pass) was missed in naming the groups. Candidate: gate on the function a check calls, not the topic it tests.

## Blockers

none

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 - Tests first, wired in | complete | 2026-12-29 | 3/76; every C2, E4, E5, E6 check fails; conformance, finding-closure and validate green. |
| Phase 2 - Patterns and settings | complete, with recorded deviation | 2026-12-29 | All `match-`/`testfile-`/`config-` checks pass but `match-in-check` (needs Phase 4). |
| Phase 3 - What changed | complete, with recorded deviation | 2026-12-29 | `error-` and direct `listChanges` checks pass; probe correct in every scenario; checks through `checkChange` judged at Phase 4. |
| Phase 4 - Rules and size | complete | 2026-12-29 | 77/77, stable over three runs; one real bug found and fixed. |
| Phase 5 - Docs | complete | 2026-12-29 | Docs updated; conformance 57/57. |
| Phase 6 - Evidence and close-out | complete | 2026-12-29 | Before/after recorded; build clean; 18 suites green; dogfood verify exit 0; no dependencies. |
