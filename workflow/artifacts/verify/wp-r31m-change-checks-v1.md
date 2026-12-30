---
slug: wp-r31m-change-checks
version: 1
artifact: verify
status: ready-for-next-phase
created: 2026-12-29
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v1.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v1.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v1.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R31m — Change checks: files, protected files, size - Verify

## Inputs

- Commit under test: `bdcff40` on `feat/wp-r31m-change-checks` (closeout `1c71fc9`, brief `bf149ce`, plan `7331680`, build with the Review fix pass `fc80d07`, review `bdcff40`). `git status --short` was empty before and after the run.
- Environment: macOS (Darwin 25.5), Node v24.11.0, npm 11.6.1, git 2.46.0. No Windows machine and no Node 20 here.
- Review: `workflow/artifacts/reviews/wp-r31m-change-checks-v1.md`, `pass-with-risk`, F1–F3 resolved. Its residual risk is carried into Skipped Checks below.
- Configured commands (`workflow/config/verification.yaml`): `npm run validate`, `npm run violations:test`. CLAUDE.md adds `npm run build`, `npm run conformance:test`, `npm run verify:test` and now `npm run change:test`.

## Automated Checks

Every command below was run in this phase, at `bdcff40`, in this order.

| Command | Outcome | Evidence |
|---|---|---|
| `node bin/cli.mjs check --phase test --slug wp-r31m-change-checks` | pass (exit 0) | Test entry gate |
| `npm run build` | pass (exit 0) | `git status --short` still empty afterwards: no tracked generated file drifted |
| `npm run validate` | pass (exit 0) | `render-adapters: adapter shims are current` |
| `npm run violations:test` | pass (exit 0) | `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run tuning-merge:test` | pass (exit 0) | `18/18 tuning-merge assertions passed` |
| `npm run setup-checks:test` | pass (exit 0) | `24/24 setup-complete checks passed` |
| `npm run setup-refs:test` | pass (exit 0) | `5/5 setup-refs checks passed` |
| `npm run conformance:test` | pass (exit 0) | `57/57 conformance checks passed` (includes `r22-every-suite-runs-in-ci` with `change:test` wired in) |
| `npm run root-resolution:test` | pass (exit 0) | `28/28 root-resolution drift checks passed` |
| `npm run init-prepare-interop:test` | pass (exit 0) | `61/61 init/prepare interoperability checks passed` |
| `npm run upgrade-path:test` | pass (exit 0) | `178 passed, 0 failed, 1 skipped (platform-conditional)`; the skip predates this chain |
| `npm run path-containment:test` | pass (exit 0) | `21/21 path-containment assertions hold` |
| `npm run finding-closure:test` | pass (exit 0) | `53/53 finding-closure clauses verified` |
| `npm run checkpoint-approval:test` | pass (exit 0) | `13/13 check-lifecycle phase-gate cases correct` |
| `npm run setup-validator-definitions-root:test` | pass (exit 0) | `3/3 setup-validator definitions_root cases correct` |
| `npm run commit-coverage:test` | pass (exit 0) | `8 passed, 0 failed` |
| `npm run domain-placeholders:test` | pass (exit 0) | `5/5 domain-placeholder checks passed` |
| `npm run agents-md:test` | pass (exit 0) | `33/33 AGENTS.md fallback checks passed` |
| `npm run consumer-sweep:test` | pass (exit 0) | `consumer-sweep: 10 passed, 0 failed` |
| `npm run verify:test` | pass (exit 0) | `87/87 verify checks passed` |
| `npm run change:test` | pass (exit 0) | `82/82 change checks passed` (one platform skip applies on Windows only: `ignore-starting-patterns-kept`) |
| `node bin/cli.mjs verify --json` (this repo, dogfood) | pass (exit 0) | `ok=true`, `validate:pass:1.4s`, `violations-test:pass:11.9s` |
| `node -p "'dependencies' in require('./package.json')"`; `npm ls --omit=dev --all` | pass | `false`; `(empty)` |

## Manifest Coverage

| Manifest ID | How Verified | Evidence | Result | Notes |
|---|---|---|---|---|
| R1 | command, manual | `change:test` `list-E6-uncommitted`, `list-E6-staged`, `list-E6-committed`; Manual QA (called with `dir` set to a subfolder) | pass | |
| R2 | command, manual | `change:test` `list-kinds`, `list-rename-both-names`, `list-rename-old-name-checked`, `list-renames-config`, `list-ignored-not-listed`, `ignore-added-line`; Manual QA | pass | |
| R3 | command | `change:test` `match-*` (7), `rule-C2-outside-plan` | pass | |
| R4 | command | `change:test` `rule-E4-*` (3), `rule-generated-in-tests-step`, `size-generated-not-counted` | pass | |
| R5 | command | `change:test` `rule-C2-standards`, `rule-protected-paths`, `rule-protected-beats-generated`, `rule-deleted-protected` | pass | |
| R6 | command | `change:test` `testfile-*` (4), `rule-test-roots-used` | pass | |
| R7 | command, manual | `change:test` `rule-C2-test-changed`, `rule-E5-*` (3), `rule-tests-step-*` (3), `error-bad-step`; Manual QA (step `tests`) | pass | |
| R8 | command, manual | `change:test` `size-*` (9), `list-diff-algorithm`; Manual QA (`too-big` 1585/800) | pass | |
| R9 | command | `change:test` `order-*` (3), `rule-every-rule`, `rule-nothing-changed` | pass | |
| R10 | command | `npm run change:test` exit 0, 82/82 on macOS | skip | The Linux and Windows runs are the PR's `verify` job; see Skipped Checks |
| R11 | command | Task artifact Phase 6 table: the C2, E4, E5 and E6 checks fail at Phase 1 and pass at Phase 6; this run passes them again | pass | |
| R12 | command | `change:test` `static-no-agent-records` | pass | |
| RI1 | command | `change:test` `list-hostile-config`, `list-renames-config`, `list-diff-algorithm`, `list-submodule-config` | pass | |
| RI2 | command | `change:test` `size-untracked-counted`, `size-800-passes`, `size-801-fails` | pass | |
| RI3 | command | `change:test` `size-attribute-hidden`, `size-attribute-hidden-untracked`, `size-binary-zero` | pass | |
| RI4 | command | `change:test` `env-hook-variables` | pass | |
| RI5 | command | `change:test` `static-no-lib-import`, `static-no-dependencies`; `npm ls --omit=dev --all` empty | pass | |
| RI6 | command | `change:test` `config-*` (9) | pass | |
| RI7 | command, manual | `change:test` `error-*` (5); Manual QA (a base that isn't a commit) | pass | |
| RI8 | command | `change:test` on macOS, patterns written with `/` | skip | Windows paths are proven only by the PR's CI; see Skipped Checks |
| RI9 | command | `conformance:test` 57/57 (`r22-every-suite-runs-in-ci`); `ci.yml`, `release.yml`, `CLAUDE.md`, mental map, `CHANGELOG.md` in the diff at `fc80d07` | pass | |
| RI10 | command, manual | `change:test` `ignore-*` (7); Manual QA (this repo's `.git/info/exclude`) | pass | Windows `check-ignore` output is the PR's CI; see Finding T1 for a real-world consequence |

## Manual QA

| Field | Value |
|---|---|
| scenario | Run `checkChange` on this package's own change, as WP-R31d will call it after a step. |
| environment | macOS, Node v24.11.0, git 2.46.0; this repo at `bdcff40`, clean tree; script `selfcheck.mjs` in the session scratchpad. `dir` is the repo's `bin/` subfolder, `base` is `7331680` (the plan commit), and `files` is the union of the plan's nine Touches. |
| steps | 1. `checkChange` with step `build`. 2. The same with step `tests`. 3. `base: 'no-such'`. |
| expected | 1. `outside-plan` for the brief and review artifacts, which aren't in Touches, and `too-big`, since the package adds about 1,580 lines. The new test file is allowed in `build`. 2. In addition, `not-a-test` for every non-test file. 3. A throw naming the base. |
| observed | 1. `outside-plan` for the brief, the review and two more: `.claude/scheduled_tasks.lock` and `.claude/worktrees/agents-rules-categorization-e23f2a/`; then `too-big 1585/800`. 2. The same `outside-plan` findings, `not-a-test` for all 12 non-test paths, and `too-big 1585/800`. 3. `checkChange: base "no-such" is not a commit in /Users/jeelvankhede/Work/agentsmyth`. Both calls together took 223 ms. |
| outcome | pass. Every finding follows the brief. The two `.claude/` paths are hidden only by `.git/info/exclude` lines 8 and 18 (`git check-ignore -v`), which RI10 deliberately doesn't trust. See Finding T1. |
| evidence | Terminal output of the three runs, quoted above from this phase's session. |
| manifest_ids | R1, R2, R7, R8, RI7, RI10 |

Note for Reflect: this package is 1,585 changed lines, about twice the limit it sets. 836 of them are the test suite (Q1 counts tests too). A package of this shape could not pass its own check.

## Generated Output Evidence

not applicable. Nothing under `src/workflow/`, `src/setup/` or `src/adapters/` changed. `npm run build` exit 0 left `git status --short` empty.

## Findings

- **T1 — P2 — `bin/lib/change.mjs` (`untrustedIgnored`), with RI10 and Q8 as approved — consequence for WP-R31d.** In a real repo, agent tooling writes its own state files and hides them through `.git/info/exclude`. Claude Code did this here: `.claude/scheduled_tasks.lock` and `.claude/worktrees/`. RI10 doesn't trust that file, by the user's Q8 answer, so every such file is `outside-plan` (and `not-a-test` in step `tests`). Their lines count toward the size, and a nested worktree shows up as one folder entry. The code does what the brief says, but a loop step run where an agent tool keeps state in the work tree would be refused for files the builder never wrote.
  - This doesn't make this package's contract wrong, and it doesn't block this package's Ship. The fix belongs where the run's copy is made (WP-R31d), or needs a change to Q8. Options are listed in Architecture Notes, and the choice is the user's.
  - **Decided by the user on 2026-12-29 ("Yes" to option (a)):** `checkChange` stays as it is. Open item OI-129 asks WP-R31d to keep agent-tool state out of the run's work tree, or cover it with a committed `.gitignore`.

## Skipped Checks

| check | why_skipped | risk | owner | blocks_ship | manifest_ids |
|---|---|---|---|---|---|
| `npm run change:test` on Windows (the `ci.yml` `verify` job) | No Windows machine here. The job first runs on the pull request to `release/2.0.0`, which Ship opens only when the user asks | Medium. Path case, CRLF line counts, `check-ignore -v -z` output, the recount's temp folder and the global excludes fallback are untried on Windows | Ship | yes | R10, RI8, RI10 |
| `npm run change:test` on Linux and on Node 20 (the engines floor) | Only macOS with Node v24.11.0 here. The `ci.yml` `verify` job runs Node 20 on ubuntu, macos and windows | Low. The code uses only `node:` built-ins present in Node 20, and git behaviour is the same on Linux | Ship | yes | R10 |

## Architecture Notes

- role: Senior QA
- decision: every check was rerun at the committed `HEAD` rather than reusing the results from Build or Review. All exit 0, so Test's evidence stands on its own.
- decision: R10 and RI8 are recorded `skip`, not `pass`. Their macOS evidence is complete, but the brief asks for three systems and Node 20.
- decision: T1 is recorded as a finding, not fixed. Fixing it would change an approved decision (Q8), and the copy that WP-R31d makes is where the files appear. Options for the user: (a) keep RI10 as it is, and have WP-R31d build the run's copy so that agent-tool state lives outside the work tree or is covered by a committed `.gitignore`; (b) trust the `.git/info/exclude` lines that existed when the run started, which needs WP-R31d to snapshot them, since git doesn't version that file; (c) a fixed list of known agent-tool state paths that are always ignored. Recommendation: (a), kept in this package as is, with an open item on WP-R31d. It keeps the "builder can't hide a file" rule whole, and the copy is WP-R31d's to design.
- constraint: CI runs only on pull requests to `release/**` and on pushes to `main`/`release/**`, and opening the pull request is Ship's step and the user's call.
- tradeoff: the recommendation is `hold` rather than `ship`. Nothing has failed, but two skipped checks block Ship by their own definition. Ship clears them by pointing at the PR's green `verify` job, which needs no waiver.
- downstream — Ship: open the PR to `release/2.0.0` only when the user asks. Cite the `verify` job run (ubuntu, macos, windows, Node 20). A Windows failure goes back to Build as a fix, with a new task log entry.
- downstream — Reflect: T1 and the user's choice; the package's own size (1,585 lines against an 800 limit) as input for sizing later loop packages.

## Sign-Off

- Verifier: agent (Test phase, single-agent; councils are Complex-only and this chain is Standard)
- Date: 2026-12-29
- Checks: 23 automated, all pass · 1 manual QA (3 steps), pass · 2 skipped checks, both `blocks_ship: yes` (Windows; Linux and Node 20), both cleared by the PR's CI run · 1 finding (T1, P2, settled by the user as option (a), carried as OI-129)
- Recommendation: hold — until the pull request's `verify` job is green on ubuntu, macos and windows with Node 20; nothing else blocks Ship
