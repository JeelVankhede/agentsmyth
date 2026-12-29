---
slug: wp-r31m-change-checks
version: 1
artifact: reflect
status: done
created: 2026-12-29
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v1.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v1.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v1.md
  - workflow/artifacts/verify/wp-r31m-change-checks-v1.md
  - workflow/artifacts/ship/wp-r31m-change-checks-v1.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R31m — Change checks: files, protected files, size - Reflect

## Inputs

- The full chain, brief through ship, on `feat/wp-r31m-change-checks`. It was cut from `origin/release/2.0.0` at `9ea31b4` and took nothing from `feat/wp-r28e-trust-check`.
- Commits: closeout `1c71fc9`, brief `bf149ce`, plan `7331680`, build with the Review fix pass `fc80d07`, review `bdcff40`, verify `033de6d`, CI fix `bbe990e`. The ship artifact and this one are committed after this is written.
- Ship: `ship`, approved by the user ("Yes").
- PR: https://github.com/JeelVankhede/agentsmyth/pull/82 into `release/2.0.0`, open. All four checks passed on run `52576308715` at `bbe990e`.
- Origin: the Notion pages WP-R31m, WP-R31 (Walk-away loop) and the 2.0.0 Work Plan, read at Think.

## Outcome

- **Requirements:** all 22 (R1–R12, RI1–RI10) are shipped to PR #82.
- **Merge:** "Shipped" means verified and ready to merge into `release/2.0.0`. The merge is the user's action and had not happened when this was written.
- **Review:** F1–F3 were all fixed, each with a check that failed without the fix.
- **Test:** T1 was settled by the user and carried to WP-R31d as OI-129.
- **Waivers:** none.
- **What this adds:** `checkChange({ dir, base, files, step })` in `bin/lib/change.mjs`. From git and the files on disk alone, it says whether a package's change stayed inside its plan, left protected files and old tests alone, and kept to the size limit. Nothing calls it until WP-R31d.
- **CI evidence:** read from the job logs, not only from the check marks.

  | System | Node | `change:test` | `verify:test` |
  |---|---|---|---|
  | ubuntu | v20.20.2 | 82/82 | 87/87 |
  | macos | v20.20.2 | 82/82 | 87/87 |
  | windows | v20.20.2 | 80/80, 2 planned skips | 83/83, 4 planned skips |

- **Release:** not applicable. 2.0.0 is still `Unreleased`.
- **Source of truth:** not required by config. The Notion pages lag the brief (OI-130).
- **Rollback:** before merge, close PR #82. After merge, `git revert -m 1 <merge-sha>` through a PR.

## What Worked

- **Asking the assumptions as questions.** The draft brief settled Q3–Q8 as assumptions. When the user asked "No open questions or assumptions?", each became its own question with a recommendation. Three answers differed from the recommendation (Q5, Q6 and Q1 earlier), so the user's product shaped the contract rather than my defaults. Brief, Questions For User.
- **Trying git's behaviour before relying on it (T1–T18).** Rename output depends on config, untracked files are missing from `--numstat`, a `-diff` attribute zeroes a text change, and `.git/info/exclude` hides a file without trace. Each became a requirement with its own check, not a surprise in Build.
- **"Allowed" checks that carry a control violation.** Every check expecting a change to pass also makes one deliberate change outside the plan. A `checkChange` that finds nothing can't pass them. This caught nothing false here, but it is why the Phase 1 stub failed 73 of 76 checks.
- **Review by probing, not reading.** Both P2 findings (F1 `diff.algorithm`, F2 a line added to a starting `.gitignore`) came from small scratch-repo probes during Review. Neither showed in the code or the brief's letter. F2 even matched RI10's wording while breaking Q8's intent.
- **The manual run on this repo itself.** Calling `checkChange` on the package's own change found T1 (agent-tool state hidden by `.git/info/exclude`), which no scratch repo would have shown.
- **Reproducing the CI failure before pushing a fix.** `user.useConfigOnly=true` made macOS fail exactly as the runners did (81/82). It passed with the fix, so the second CI run was a confirmation, not a guess.

## What Did Not Work

- **Plan gate groups were named by topic again.** CL-3 was applied to CI wiring: the suite was wired in Phase 1. Its second half was missed: `match-in-check` sat in the Phase 2 group and several `list-`/`ignore-`/`env-` checks in Phase 3's, but they call the full `checkChange` that only Phase 4 finished. Phase 3 stood on a direct `listChanges` probe instead. Task artifact, deviations.
- **A suite that relied on git guessing an identity.** `list-submodule-config` committed in a clone with no `user.email`. macOS guessed one and the CI runners didn't, so the first CI run failed on ubuntu and windows (OI-133).
- **Two validator weaknesses cost a detour each:**
  - `check-artifacts` read the brief's manifest as empty because its pattern matched an inline cross-reference. This forced an edit to the approved brief (OI-131).
  - `lib.mjs`'s YAML reader turned a quoted blocker containing a colon into a mapping (OI-132).
- **The package is twice its own size limit.** 1,585 changed lines against 800, 836 of them the suite. Under Q1 a package shaped like this one can't pass `checkChange` (OI-134).
- **Scope-fence vs. a correction to an upstream artifact.** Listing the reworded brief under the task's Changed Files failed scope-fence, so the edit is recorded in the task's Phase 6 log and the brief's Checkpoint Approval instead. It works, but the fence has no way to say "a Think artifact corrected during Build".
- **A count stated without deriving it.** Build recorded "19 suites"; `package.json` has 18. It was corrected in the fix pass. This is the same failure CLAUDE.md warns about for the violations count.

## Surprises

- The same change counts 45 lines under myers and 121 under histogram. A person's `diff.algorithm` could flip a size verdict.
- Claude Code writes its own entries into `.git/info/exclude` (`.claude/scheduled_tasks.lock`, `.claude/worktrees/`), so the tool running the loop is itself the first thing RI10 flags.
- `git check-ignore -v` reports the pattern text behind each match. That made F2's fix a line comparison, not a re-implementation of git's ignore matching, which Build had assumed it would need.
- A Ship approval of "Yes" is too short for `check-lifecycle`'s 10-character evidence rule. The record quotes it verbatim with the question it answered, as `fix-check-config-defs-root-v1` did.

## Manifest Coverage Retrospective

| Manifest ID | Outcome | Evidence path | Notes |
|---|---|---|---|
| R1 | shipped | `workflow/artifacts/ship/wp-r31m-change-checks-v1.md` (Requirement Coverage R1) | |
| R2 | shipped | ship artifact R2 | a line added to a starting `.gitignore` fixed at Review (F2) |
| R3 | shipped | ship artifact R3 | fixed matcher, not `globToRegex` (Q2) |
| R4 | shipped | ship artifact R4 | |
| R5 | shipped | ship artifact R5 | protected + generated bug found and fixed in Build |
| R6 | shipped | ship artifact R6 | |
| R7 | shipped | ship artifact R7 | step-`tests` deletion/rename refusal confirmed by the user |
| R8 | shipped | ship artifact R8 | counts pinned to myers at Review (F1); size question carried (OI-134) |
| R9 | shipped | ship artifact R9 | |
| R10 | shipped | ship artifact R10; CI logs ×3 | was `skip` at Test |
| R11 | shipped | ship artifact R11 | |
| R12 | shipped | ship artifact R12 | |
| RI1 | shipped | ship artifact RI1 | `diff.algorithm` and `diff.ignoreSubmodules` added at Review |
| RI2 | shipped | ship artifact RI2 | |
| RI3 | shipped | ship artifact RI3; CI windows log | |
| RI4 | shipped | ship artifact RI4 | |
| RI5 | shipped | ship artifact RI5 | no runtime dependency |
| RI6 | shipped | ship artifact RI6 | |
| RI7 | shipped | ship artifact RI7 | |
| RI8 | shipped | ship artifact RI8; CI windows log | was `skip` at Test |
| RI9 | shipped | ship artifact RI9 | |
| RI10 | shipped | ship artifact RI10; CI windows log | T1 consequence carried to WP-R31d (OI-129) |

## Deferred

None of this chain's requirements are deferred. Out-of-scope work is handed on in Follow-Ups:
- agent-tool state in the run's copy (WP-R31d)
- the size rule's fit with real packages (user decision)
- two validator bugs

## Source-of-Truth Outcome

- **Status:** not required (`source-of-truth.yaml`: `default_required: false`, `providers: []`).
- **Drift:**
  - The Notion WP-R31m page predates the brief's answers: Q2, Q5, Q6 and Q8 differ, and Q3, Q4, Q7 and the step-`tests` refusal are missing.
  - The WP-R31d page doesn't mention OI-129.
- **Follow-up:** OI-130, to be done after merge with the status, PR and date.

## Learning Candidates

- **Candidate learning:** probe the reviewed code with a hostile input for each requirement's *intent*, not only its wording. F2 met RI10's letter ("a `.gitignore` that existed at `base`") and broke Q8's intent ("trust only starting rules"). Neither reading the code nor rerunning the suite could show it; a 20-line scratch-repo probe did. — source: `workflow/artifacts/reviews/wp-r31m-change-checks-v1.md` (F1, F2) — propose-only.
- **Candidate learning:** make the local test environment at least as strict as CI's. Pin anything the machine would otherwise guess, such as git identity (`user.useConfigOnly=true`), alongside the empty global config. Reproduce a CI-only failure locally before pushing its fix. — source: `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md` (CI fix) — propose-only.
- **Candidate template update:** refines CL-3 / OI-126. Group each plan phase's gate checks by the function they call, not by the topic they test. A check that goes through the top-level entry point belongs to the phase that finishes that entry point, whatever it is about. — source: `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md` (Phases 2 and 3 deviations) — propose-only.

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status |
|---|---|---|---|
| Keep agent-tool state out of the run's work tree, or cover it with a committed `.gitignore` | workflow owner | WP-R31d brief (OI-129) | open |
| Update the Notion WP-R31m page (Q2–Q8 as answered, status, PR #82, date) and note OI-129 on WP-R31d | workflow owner | Notion edits (OI-130) | open |
| Anchor `check-artifacts`' Requirement Manifest pattern to a line start; add a fixture | workflow owner | new brief: "check-artifacts reads the real manifest heading" (OI-131) | open |
| Fix `lib.mjs` `parseYaml` reading a quoted list item with `: ` as a mapping; add the form to the fixtures | workflow owner | new brief: "Quoted list items stay text in the validator YAML reader" (OI-132) | open |
| Set `user.useConfigOnly=true` in each suite's isolated git config and find other guessed-identity reliance | workflow owner | test hygiene PR (OI-133) | open |
| Decide how `too-big` treats tests, or how packages are cut, before WP-R31d/WP-R31r | user | decision on WP-R31r or WP-R31d (OI-134) | open |
| Add "gate by the function a check calls" to the plan-template rule | workflow owner | plan template update (OI-126, extended) | open |

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-29-wp-r31m-change-checks.md`.

## Architecture Notes

- role: Project Manager
- decision: three candidates, all propose-only. The third refines CL-3 instead of adding a rule beside it, so OI-126 was extended rather than a new item filed.
- decision: OI-134 is owned by the user, because it changes what the loop refuses. The other new items are mechanical fixes for the workflow owner.
- constraint: PR #82's merge is outside this chain. "Shipped" here means ready to merge with green CI at `bbe990e`.
- assumption: WP-R31d calls `checkChange` in-process after each step and treats a throw as "can't judge", as the brief's contract says.
- downstream:
  - WP-R31d owns OI-129 and needs OI-134 settled before it cuts packages.
  - WP-R31r reuses the size count.
  - WP-R31t retires the 1.1.1 `globToRegex`.

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI (22).
- [x] Every follow-up has a named owner and suggested artifact title, and is in `workflow/artifacts/open-items.yaml` (OI-126 extended, OI-129–OI-134).
- [x] Learning candidates tagged propose-only (3).
- [x] Raw session written. No curated learning file edited.
- [x] No finding-quality rows for this chain (single-agent review).
- [x] orchestration.status: done, next_phase: done.
