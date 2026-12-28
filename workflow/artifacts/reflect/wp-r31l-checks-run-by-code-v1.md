---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: reflect
status: done
created: 2026-12-28
updated: 2026-12-28
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/plans/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/reviews/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/verify/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/ship/wp-r31l-checks-run-by-code-v1.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R31l — Checks run by code (agentsmyth verify) - Reflect

## Inputs

- The full chain, brief through ship, on `feat/wp-r31l-checks-run-by-code`. It was cut from `origin/release/2.0.0` at `a334c2b` and took nothing from `feat/wp-r28e-trust-check`.
- Commits: brief `2bea256`, plan `bd9f389`, build `91b1cab`, review fixes `2df7543`, verify `14c9aaa`, ship `5e0c14a`.
- Ship: `ship`, approved by the user ("Yes, approved").
- PR: https://github.com/JeelVankhede/agentsmyth/pull/81 into `release/2.0.0`, open. All four checks passed on run `52252253983` attempt 2 at `14c9aaa`.
- Origin: the Notion pages Design WP-R31, the 2.0.0 Work plan, and WP-R31l. They were read at Think and, as the user instructed, not changed.

## Outcome

- **Requirements:** all 24 (R1–R15, RI1–RI9) are shipped to PR #81.
- **Merge:** "Shipped" means verified and ready to merge into `release/2.0.0`. The merge is the user's action and had not happened when this was written.
- **Review:** F1–F6 were all fixed, each with a check that failed without the fix.
- **Waivers:** none.
- **What this adds:** `agentsmyth verify [--json]`. It runs the commands in `workflow/config/verification.yaml` without a shell and judges each one by its program's exit code. The run loop (WP-R31d) can call the same answer as `runChecks()`.
- **Release:** not applicable. 2.0.0 is still `Unreleased` and nothing was published.
- **Source of truth:** not required by config. One Notion line is out of date (see Source-of-Truth Outcome).
- **Rollback:** before merge, close PR #81. After merge, `git revert -m 1 <merge-sha>` through a PR.
- **CI evidence:** read from the job logs, not only from the check marks.

  | System | Node | Result |
  |---|---|---|
  | ubuntu | v20.20.2 | 87/87 |
  | macos | v20.20.2 | 87/87 |
  | windows | v20.20.2 | 83/83, plus 4 planned POSIX-only skips |

  On Windows, the `.cmd` route, PATHEXT lookup, quoting refusals and `taskkill` checks passed.
- **Commit `5e0c14a`:** it changes only the ship artifact. CI started again on it when it was pushed. It was still pending when this was written and is not cited as evidence here.

## What Worked

- **Trying each trap at Think before relying on it.** The brief records T1–T15. Several spec claims were checked against real behaviour rather than read and trusted. One example is T7: a nested `node --test` exits 0 under `NODE_TEST_CONTEXT`, which led to stripping that variable.
- **Removing the cause instead of patching it.** The spec ran commands "through the shell". My first answer was `bash -eo pipefail`. The user rejected it as a patch, and the replacement (no shell; the exit code is the program's own) removed the whole class of problem: pipes, `||`, `;` and quoting. A patch would have been one more rule to get right. Brief Q1.
- **Each review fix proved by a failing-first check.** With the F1–F6 fixes stashed, the five new checks failed. With the fixes restored, they passed. Review artifact and task artifact, review fix pass.
- **Reading the CI logs rather than the ticks.** The Windows log showed `RI7-npm-through-verify` and the other `RI7-*` checks marked `[PASS]` on Node v20.20.2. A green job that had skipped them would have looked the same from the checks list.
- **Fetching before Ship (step 4a).** It confirmed the base had not moved, so no merge decision was needed.
- **The packed-install check (`PACK-install`)** proves the published `files` list carries `src/workflow/schemas/`, which `bin/lib/config.mjs` needs at runtime.

## What Did Not Work

- **The plan's phase order.** The task artifact records these as deviations.
  - `verify:test` was added in Phase 1 but wired into CI in Phase 7, so `conformance` r22 and finding-closure F1.2 failed from Phase 1 through Phase 6.
  - Phases 4 and 5 were gated on CLI checks that needed Phase 6's `bin/cli.mjs`. Direct probes of the modules had to stand in as evidence.

  A phase's exit checks should be passable with that phase's work alone.
- **Scope-fence and new folders.** Scope-fence refused file paths in folders that didn't exist yet (`bin/lib/`, `test/fixtures/verify/`). The plan fell back to folder prefixes, which weakens the fence.
- **An exit-code-only check passed for the wrong reason.** `RI8-env-in-run` first passed because Node's "Cannot find module" also exits 1. It now asserts the JSON `status: fail`.
- **A false test premise.** The CHAIN check assumed an example repo that hadn't been set up would pass `agentsmyth check` twice, and it did not. The fixture now fills placeholders and adds a knowledge map and `AGENTS.md`.
- **A latent bug found by accident.** In R4 polyrepo, a quoted `workspace_root` keeps its quotes, because all five root-resolution copies read it by pattern. The fixture writes it unquoted; the bug itself is left as a follow-up.
- **Stale `dist/` from another branch.** It printed "trust root: none · no approver key", which belonged to the dropped approval-key work, until `npm run build`.
- **CI gating config.** `release.yaml` still declares `ci.provider: none` (OI-120, recurring). CI became a Ship gate only because the verify artifact made it the hold condition.

## Surprises

- GitHub couldn't find a macOS runner for attempt 1. The job was cancelled after 15 minutes without running a step ("The job was not acquired by Runner of type hosted even after multiple attempts"). `gh run rerun --failed` re-ran all four jobs.
- GitHub Actions warns that `actions/checkout@v4` and `actions/setup-node@v4` are forced onto Node 24 internally. The jobs' own `node` is still v20.20.2, so R9 and RI5 hold, but the warning is a maintenance item.
- A spawn with a missing `cwd` raises `ENOENT`, the same error code as a missing program. Without an explicit cwd check before starting, a bad `cwd` was reported as `not-found` (Build, CHAIN fixture).

## Manifest Coverage Retrospective

| Manifest ID | Outcome | Evidence path | Notes |
|---|---|---|---|
| R1 | shipped | `workflow/artifacts/ship/wp-r31l-checks-run-by-code-v1.md` (Requirement Coverage R1) | |
| R2 | shipped | ship artifact R2 | `runChecks()` exported for WP-R31d |
| R3 | shipped | ship artifact R3 | |
| R4 | shipped | ship artifact R4; CI windows log | quoted `workspace_root` bug found, not fixed (OI-123) |
| R5 | shipped | ship artifact R5 | |
| R6 | shipped | ship artifact R6 | 80 forms, 224 repo files, 0 wrong reads |
| R7 | shipped | ship artifact R7 | |
| R8 | shipped | ship artifact R8 | spec said shell; shipped as no shell (brief Q1) |
| R9 | shipped | ship artifact R9; CI logs `node: v20.20.2` ×3 | was `skip` at Test |
| R10 | shipped | ship artifact R10 | Windows orphan limit is documented in CHANGELOG |
| R11 | shipped | ship artifact R11 | |
| R12 | shipped | ship artifact R12 | |
| R13 | shipped | ship artifact R13 | |
| R14 | shipped | ship artifact R14 | |
| R15 | shipped | ship artifact R15 | |
| RI1 | shipped | ship artifact RI1 | |
| RI2 | shipped | ship artifact RI2 | |
| RI3 | shipped | ship artifact RI3 | |
| RI4 | shipped | ship artifact RI4 | |
| RI5 | shipped | ship artifact RI5; PR #81 checks | was `skip` at Test |
| RI6 | shipped | ship artifact RI6 | zero runtime deps; `yaml` is dev-only |
| RI7 | shipped | ship artifact RI7; CI windows log | was `skip` at Test |
| RI8 | shipped | ship artifact RI8 | |
| RI9 | shipped | ship artifact RI9 | |

## Deferred

None of this chain's requirements are deferred. The work below is outside its scope and is handed on in Follow-Ups:
- the hooks entry (WP-R31w)
- upgrade handling (WP-R31x)
- the quoted `workspace_root` bug

## Source-of-Truth Outcome

- **Status:** not required (`source-of-truth.yaml`: `default_required: false`, `providers: []`). The user said not to change Notion this session.
- **Drift:** the Notion WP-R31l page still says commands run "through the shell". The user's decision Q1 replaced that with no shell.
- **Follow-up:** OI-122, owned by the user.

## Learning Candidates

- **Candidate learning:** when the mechanism a spec names is itself what causes the defect, propose removing it before proposing a guard on it. Here the shell hid exit codes, and `pipefail` would have patched one symptom while pipes, `||` and quoting stayed live. Ask the user, with the removal as the recommendation. — source: `workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md` (Q1) — propose-only.
- **Candidate learning:** a check that asserts only an exit code can pass for an unrelated failure that shares that code. Assert the output that names the cause (a status field or a specific message) as well as the code. — source: `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md` (`RI8-env-in-run`) — propose-only.
- **Candidate template update:** each plan phase's exit checks must be passable using only that phase's work and earlier phases. A new suite is wired into CI and conformance in the same phase that adds it, not later. A layer that needs a later layer to be checked is gated on direct probes, and the plan says so up front. — source: `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md` (Deviations) — propose-only.

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status |
|---|---|---|---|
| Update the Notion WP-R31l page: commands run with no shell (one program plus arguments, exit code is the verdict, shell syntax refused). Brief Q1 is the source | user | Notion WP-R31l edit (OI-122) | open |
| A quoted `workspace_root` keeps its quotes in all five root-resolution copies. Fix all five together and extend the drift test with a quoted value | workflow owner | new brief: "Read workspace_root as YAML in every root-resolution copy" (OI-123) | open |
| Point the git hooks at `bin/cli.mjs`; `node bin/agentsmyth.mjs verify` says "Unknown command" | workflow owner | WP-R31w brief (OI-124) | open |
| On upgrade, detect `verification.yaml` entries that 2.0.0 now refuses (non-text `env` values; shell syntax in `command`) and raise reconcile items rather than letting verify exit 2 cold | workflow owner | WP-R31x brief (OI-125) | open |
| Add the phase-gating rule to the plan template and lifecycle-plan skill (Learning Candidate 3) | workflow owner | plan template update (OI-126) | open |
| Move `actions/checkout` and `actions/setup-node` to majors that run on Node 24, keeping the jobs' `node-version: '20'` | workflow owner | CI maintenance PR (OI-127) | open |
| Check whether the other suites leak temp folders on every run. About 200 `agentsmyth-lift/write/contain/emptybundle/mutation-*` folders sit in the macOS temp folder. `verify:test` itself leaves none (6 before, 6 after a full run) | workflow owner | investigation (OI-128) | open |

OI-120 (`release.yaml` declares `ci.provider: none`) recurred in this chain's Ship. It is left as it is; no duplicate was filed.

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-28-wp-r31l-checks-run-by-code.md`.

## Architecture Notes

- role: Project Manager
- decision: three candidates, all propose-only. The no-shell lesson and the exit-code lesson are general. The phase-gating lesson is a template change because the same plan flaw cost two phases of known-failing gates.
- decision: OI-120 is cited rather than re-filed, so the ledger keeps one item per problem.
- constraint: Notion was out of bounds for this session, so the stale "through the shell" line is a user-owned follow-up, not a Ship handoff.
- constraint: the merge of PR #81 is outside this chain. "Shipped" here is ready-to-merge with green CI at `14c9aaa`.
- assumption: WP-R31d calls `runChecks()` with `wrap`. If it needs more (for example per-command env from the loop), that is a change to `bin/lib/verify.mjs`'s contract.
- downstream:
  - WP-R31w and WP-R31x each have a concrete hand-off (OI-124, OI-125).
  - The bin entry split (`bin/cli.mjs` sending 2.0.0 commands to `bin/lib/`) is the place later 2.0.0 commands go.

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI (24).
- [x] Every follow-up has a named owner and suggested artifact title, and is in `workflow/artifacts/open-items.yaml` (OI-122–OI-128).
- [x] Learning candidates tagged propose-only (3).
- [x] Raw session written. No curated learning file edited.
- [x] No finding-quality rows for this chain (single-agent review).
- [x] orchestration.status: done, next_phase: done.
