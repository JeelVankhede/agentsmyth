---
slug: wp-r31m-change-checks
version: 1
artifact: review
status: ready-for-next-phase
created: 2026-12-29
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v1.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v1.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R31m — Change checks: files, protected files, size - Review

## Findings

Three found, all three resolved in a fix pass the user approved ("Yes, fix them all!") and re-verified. F1 and F2 each rest on a probe run during Review in a scratch repo against the uncommitted Build on `feat/wp-r31m-change-checks` (on top of `7331680`). Probe scripts: the session scratchpad, `rv/probe.mjs` and `rv/probe2.mjs`. The full record is in the task artifact under "Review fix pass".

Pre-fix proof: the five new or changed checks ran against the unfixed code. Four failed: `list-diff-algorithm`, `list-submodule-config`, `ignore-added-line` and `rule-tests-step-rename-test`. `rule-tests-step-delete-test` failed on its new wording (77/82). After the fixes the suite passes 82/82, three runs in a row.

- **F1 — P2 — `bin/lib/change.mjs` (`DIFF`, line 154, and `recount`, line 192) — RI1, R8.** Line counts depend on the person's `diff.algorithm` setting. The same change to one file gave `24 added, 21 removed` from `listChanges` with `diff.algorithm=myers` and `62 added, 59 removed` with `histogram` (probe2). A package near the limit passes on one machine and gets `too-big` on another, which RI1 rules out. The suite's `list-hostile-config` check sets quotePath, colour, an external diff and a textconv driver, but not the algorithm.
  - Fix: add `--diff-algorithm=myers` to `DIFF` and to the `recount` call. Add `diff.algorithm=histogram` to `list-hostile-config`, with a change whose count differs between the two, so the check fails without the fix. While there, add `--ignore-submodules=none`. git documents `diff.ignoreSubmodules` as the default for that flag, so a person's setting can hide a submodule change. This one wasn't probed.
  - **Resolved.** Both flags were added to `DIFF`, and `--diff-algorithm=myers` to `recount`. `list-diff-algorithm` covers the diff (repo config) and the recount (global config), and `list-submodule-config` covers `diff.ignoreSubmodules=all`. Both failed before the fix and pass now.

- **F2 — P2 — `bin/lib/change.mjs` (`untrustedIgnored`, `trusted`, line 230) — RI10, R2, R8.** A rule *added during the package* to a `.gitignore` that already existed at `base` is trusted, so it can hide a new file. In probe (a), the builder appended `src/sneaky.mjs` to the root `.gitignore` and wrote 900 lines into that file. With `.gitignore` in the plan's `files`, `checkChange` returned `[]`: no `outside-plan` and no `too-big`. If the plan doesn't name `.gitignore`, the edit is caught as `outside-plan` for `.gitignore`, but the hidden file still isn't judged and its 900 lines still don't count. This matches RI10's wording, which says "a `.gitignore` that existed at `base`". It misses Q8's answer, "trust only starting rules", and the Goal that nothing an agent does can hide work. Build flagged this as a tradeoff, said closing it meant rebuilding git's ignore matching, and left it for Review.
  - Fix, without rebuilding the matching: `check-ignore -v` already reports the pattern behind each path (the third field). Trust a rule only when that pattern is also a line, with trailing spaces trimmed, in the `base` version of the same file (`git cat-file blob <base>:<source>`). The global excludes file stays trusted as it is. Add a check `ignore-added-line` (the probe above, expecting `outside-plan src/sneaky.mjs` and `too-big`). Reword the CHANGELOG known limit from "a `.gitignore` that already existed" to "a rule that was already in a `.gitignore`". What's left: a builder who deletes a negation line (`!keep.mjs`) can let an older rule hide a new file. The `.gitignore` edit itself still shows up as a changed file.
  - **Resolved.** `trusted` now checks the pattern against the `base` version's lines, and the CHANGELOG is reworded. `ignore-added-line` failed before the fix (got `[]`) and passes now. `ignore-starting-patterns-kept` passes both before and after. It shows that the starting rules in five forms (`/build/`, `*.log`, `tmp   `, `**/cache`, `foo\ `) still hide their files after the package edits that `.gitignore`.

- **F3 — P3 — `bin/lib/change.mjs` (lines 362 and 380), `test/run-change-tests.mjs` — R7.** In step `tests`, a rename of an existing test is judged as deleting the old name and adding the new one. It is therefore refused as `test-changed` with the message "…may add or change tests but not delete them". This follows from the deletion rule the user confirmed ("REFUSE IT"), but no check pins it, and the message speaks of deletion when the agent renamed the file.
  - Fix: add a check `rule-tests-step-rename-test` that expects `test-changed` on the old name. Optionally reword the message to "…but not rename or delete them".
  - **Resolved.** Both done. `rule-tests-step-rename-test` was added, and `rule-tests-step-delete-test` takes the new wording.

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | — |
| P1 | 0 | 0 | — | — |
| P2 | 0 | 2 | F1, F2 | resolved and re-verified |
| P3 | 0 | 1 | F3 | resolved and re-verified |

## Requirement Coverage

| Manifest ID | Evidence | Status | Notes |
|---|---|---|---|
| R1 | `list-E6-uncommitted`, `list-E6-staged`, `list-E6-committed`; `dir` is an argument and `change.mjs` has no `process.cwd()` call | covered | |
| R2 | `list-kinds`, `list-rename-both-names`, `list-rename-old-name-checked`, `list-renames-config`, `list-ignored-not-listed`, `ignore-added-line` | covered | F2 resolved |
| R3 | `match-star-one-folder`, `match-doublestar-any-depth`, `match-doublestar-top`, `match-folder-entry`, `match-question`, `match-literal`, `match-in-check`, `rule-C2-outside-plan` | covered | |
| R4 | `rule-E4-generated-allowed`, `rule-E4-generated-unlisted`, `rule-E4-generated-folder`, `rule-generated-in-tests-step`, `size-generated-not-counted` | covered | |
| R5 | `rule-C2-standards`, `rule-protected-paths`, `rule-protected-beats-generated`, `rule-deleted-protected` | covered | |
| R6 | `testfile-folders`, `testfile-names`, `testfile-not-tests`, `testfile-roots`, `rule-test-roots-used` | covered | |
| R7 | `rule-C2-test-changed`, `rule-E5-new-test-allowed`, `rule-E5-rename-test`, `rule-E5-delete-test`, `rule-tests-step-tests-only`, `rule-tests-step-delete-test`, `rule-tests-step-rename-test`, `error-bad-step` | covered | F3 resolved |
| R8 | `size-800-passes`, `size-801-fails`, `size-standards-limit`, `size-rc001-limit`, `size-untracked-counted`, `size-binary-zero`, `size-attribute-hidden`, `size-deleted-lines`, `size-rename-edits-only`, `list-diff-algorithm` | covered | F1 resolved |
| R9 | `order-codes-then-paths`, `order-shape-and-copy`, `order-not-a-test-copy`, `rule-every-rule`, `rule-nothing-changed` | covered | |
| R10 | `test/run-change-tests.mjs`, `package.json` `change:test`, `ci.yml` `verify` job step "Run change tests" | partial | Runs on Linux, macOS and Windows only once the PR's CI does (Ship) |
| R11 | Task record, Phase 6 table: C2, E4, E5 and E6 checks FAIL against the Phase 1 stub and PASS now | covered | |
| R12 | `static-no-agent-records`; the code reads git, disk, `repo-profile.yaml`, `standards.yml` and `files` only | covered | |
| RI1 | `list-hostile-config`, `list-renames-config`, `list-diff-algorithm`, `list-submodule-config` | covered | F1 resolved |
| RI2 | `size-untracked-counted`, `size-800-passes`, `size-801-fails` | covered | |
| RI3 | `size-attribute-hidden`, `size-attribute-hidden-untracked`, `size-binary-zero` | covered | |
| RI4 | `env-hook-variables` | covered | |
| RI5 | `static-no-lib-import`, `static-no-dependencies` | covered | |
| RI6 | `config-reads`, `config-defaults`, `config-other-keys`, `config-alias`, `config-bad-*` (5) | covered | |
| RI7 | `error-not-git`, `error-bad-base`, `error-bad-step`, `error-bad-files`, `error-config-shape` | covered | |
| RI8 | Paths are git's top-level-relative `/` paths; patterns use `/` | partial | Windows proof is the PR's CI (Ship) |
| RI9 | `ci.yml`, `release.yml`, `CLAUDE.md` checklist, `repo-mental-map.md`, `CHANGELOG.md` `[2.0.0]` Added, all in the diff | covered | |
| RI10 | `ignore-info-exclude`, `ignore-new-gitignore`, `ignore-repo-excludesfile`, `ignore-starting-rule`, `ignore-global-excludes`, `ignore-added-line`, `ignore-starting-patterns-kept` | partial | F2 resolved. Windows `check-ignore` output is proven only by the PR's CI (Ship) |

## Architecture Notes

- role: Staff Reviewer
- decision: single-agent Review (Standard class; councils are Complex-only). The object reviewed is the uncommitted diff on `feat/wp-r31m-change-checks`, read against the approved brief and plan, not the Build session's account.
- decision: F2's fix trusts a pattern line that existed at `base`, not the whole file. That keeps `node_modules/`-style rules working even when the package edits the same `.gitignore`. Treating any edited `.gitignore` as untrusted was rejected: one added line would make every file under `node_modules/` count.
- constraint: Windows behaviour (RI8, RI10's `check-ignore` there, CRLF line counts, the recount) is unproven until the PR's CI runs.
- tradeoff: F1 and F2 are P2, not P1. Each needs a particular setting or a plan that names `.gitignore`. But each breaks a requirement the user asked for (RI1, Q8), so Review recommends fixing them now rather than waiving them.
- assumption: the user's "REFUSE IT" (2026-12-29) covers a test renamed during step `tests` (F3), since a rename is judged as a deletion plus an addition.
- downstream — Build fix pass: done 2026-12-29. F1–F3 fixed, the suite at 82/82, all 18 suites, `validate`, build and dogfood `verify` green.
- downstream — Test: rerun everything on the final tree. The new checks' failure before the fix is recorded in the task.
- downstream — Ship: the PR's CI must run `change:test` green on ubuntu, macos and windows.
- downstream — Reflect: Build named the phase-gate groups by topic, not by the function each check calls, for the second package running (CL-3's second half). The `check-artifacts` manifest pattern matched a cross-reference line. The Notion WP-R31m page still differs from the brief on Q2, Q5, Q6 and Q8.

## Verification Reviewed

| Item | Outcome | Notes |
|---|---|---|
| `npm run change:test` (Review, 2026-12-29) | exit 0, `77/77 change checks passed` | run after recording the user's decision |
| Every `:test` script in `package.json`, run one by one (Review) | 18 suites, all exit 0 | includes `change:test`, `verify:test`, `conformance:test`, `violations:test` |
| `npm run validate` (Review) | exit 0 | before this artifact existed; rerun after writing it |
| `node bin/cli.mjs check --phase review --slug wp-r31m-change-checks` | exit 0 | at Review entry, after recording the user's decision |
| Probe (a): line added to the starting `.gitignore` | `checkChange` returned `[]` for a hidden 900-line file | F2 |
| Probe (b) and probe2: `diff.algorithm` myers vs histogram | 24/21 vs 62/59 from `listChanges` | F1 |
| Real `paths.protected` patterns (`.git/**`, `.env*`, `**/*secret*`) in this repo and `src/assets` | all use syntax the fixed matcher reads | no braces, `!` or leading `/` |
| Task record: Phase 1 stub failures, Phase 6 table | read; C2, E4, E5, E6 FAIL then PASS | R11 |
| `git diff` of `ci.yml`, `release.yml`, `package.json`, `CHANGELOG.md`, `CLAUDE.md`, mental map | read | RI9 |
| `node test/run-change-tests.mjs`, new checks against the unfixed code (fix pass) | exit 1, `77/82` | the five new or changed checks fail as required |
| `node test/run-change-tests.mjs` ×3 after the fixes | exit 0, `82/82` each run | no flaky check across the three runs |
| `npm run validate`, every `:test` script (18), `npm run build` + `git status`, `node bin/cli.mjs verify` after the fixes | all exit 0 | the build left no tracked change |
| Windows CI | not run | Ship-owned |

## Residual Risk

- Windows untried: path case, CRLF line counts, `check-ignore` output, the recount's temp folder, and where git looks for the global excludes file when `core.excludesFile` isn't set. The code falls back to `homedir()`, and git on Windows may use a different `HOME`. If they differ, files the person's global excludes hide would show up as changes. That is stricter, not looser.
- Files hidden by starting rules stay invisible (a known limit, recorded in the brief and the CHANGELOG).
- Deleting a negation line from a starting `.gitignore` can still hide a new file. The `.gitignore` edit is visible.
- The person's global excludes file sits outside the run's copy but is writable by an agent with shell access. The brief accepts this (Q8).

## Recommendation

pass-with-risk

F1–F3 are resolved. The remaining risk is Windows (R10, RI8, RI10), which the PR's CI proves at Ship, plus the known limits above. Test may start.
