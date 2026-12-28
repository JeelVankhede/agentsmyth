---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: verify
status: ready-for-next-phase
created: 2026-12-27
updated: 2026-12-27
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/plans/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/reviews/wp-r31l-checks-run-by-code-v1.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R31l — Checks run by code (agentsmyth verify) - Verify

## Inputs

- Commit under test: `2df7543` on `feat/wp-r31l-checks-run-by-code` (brief `2bea256`, plan `bd9f389`, build `91b1cab`, review fixes `2df7543`). The working tree was clean before the run (`git status --short` empty).
- Environment: macOS (Darwin 25.5), Node v24.11.0, npm 11.6.1, git from Homebrew. No Windows machine and no Node 20 here.
- Review: `workflow/artifacts/reviews/wp-r31l-checks-run-by-code-v1.md`, `pass-with-risk`, F1–F6 resolved. Its residual risk is carried into Skipped Checks below.
- Configured commands (`workflow/config/verification.yaml`): `npm run validate`, `npm run violations:test`. CLAUDE.md adds `npm run build`, `npm run conformance:test`, and now `npm run verify:test`.

## Automated Checks

Every command below was run in this phase, at `2df7543`, in this order.

| Command | Outcome | Evidence |
|---|---|---|
| `node bin/cli.mjs check --phase test --slug wp-r31l-checks-run-by-code` | pass (exit 0) | Test entry gate |
| `npm run build` | pass (exit 0) | `git status --short` still empty afterwards: no tracked generated file drifted |
| `npm run validate` | pass (exit 0) | `render-adapters: adapter shims are current` |
| `npm run violations:test` | pass (exit 0) | `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run tuning-merge:test` | pass (exit 0) | `18/18 tuning-merge assertions passed` |
| `npm run setup-checks:test` | pass (exit 0) | `24/24 setup-complete checks passed` |
| `npm run setup-refs:test` | pass (exit 0) | `5/5 setup-refs checks passed` |
| `npm run conformance:test` | pass (exit 0) | `57/57 conformance checks passed` (includes `r22-every-suite-runs-in-ci` with `verify:test` wired in) |
| `npm run root-resolution:test` | pass (exit 0) | `28/28 root-resolution drift checks passed` (includes `bin/lib/config.mjs`) |
| `npm run init-prepare-interop:test` | pass (exit 0) | `61/61` |
| `npm run upgrade-path:test` | pass (exit 0) | `178 passed, 0 failed, 1 skipped (platform-conditional)` — the skip predates this chain |
| `npm run path-containment:test` | pass (exit 0) | `21/21` |
| `npm run finding-closure:test` | pass (exit 0) | `53/53` |
| `npm run checkpoint-approval:test` | pass (exit 0) | `13/13` |
| `npm run setup-validator-definitions-root:test` | pass (exit 0) | `3/3` |
| `npm run commit-coverage:test` | pass (exit 0) | `8 passed, 0 failed` |
| `npm run domain-placeholders:test` | pass (exit 0) | `5/5` |
| `npm run agents-md:test` | pass (exit 0) | `33/33` |
| `npm run consumer-sweep:test` | pass (exit 0) | `10 passed, 0 failed` |
| `npm run verify:test` | pass (exit 0) | `87/87 verify checks passed` (no skips on macOS) |
| `node bin/cli.mjs verify --json` (this repo, dogfood) | pass (exit 0) | `ok=true`, `validate:pass:1.3s`, `violations-test:pass:11.5s` |

## Manifest Coverage

| Manifest ID | How Verified | Evidence | Result | Notes |
|---|---|---|---|---|
| R1 | command | `verify:test` R1-help, R1-bin, R1-old-commands, R1-routes-verify; `PACK-install` (help from the installed package) | pass | `bin/agentsmyth.mjs` diff 3/2 lines (task artifact) |
| R2 | command | `verify:test` R2-runChecks, R2-wrap | pass | |
| R3 | command | `verify:test` R3-contract-pass/fail, R3-refused, R3-missing-cwd, R3-cwd-is-file | pass | |
| R4 | command | `verify:test` R4-subdirectory, R4-polyrepo-member | pass | macOS; the Windows run is RI5 |
| R5 | command | `verify:test` R5-* (8), R10-limit-too-long; `npm pack` file list in R5-pack-lists-files | pass | |
| R6 | command | `verify:test` R6-forms, R6-repo-files, R6-comment, R6-duplicate-key | pass | 80 forms, 224 files, 0 wrong reads |
| R7 | command | `verify:test` R7-order, R7-optional-only-fails | pass | |
| R8 | command, manual | `verify:test` 11 R8-refuse-*, R8-refuse-lines, R8-quoted-is-text, R8-words, R8-no-shell; Manual QA scenario 2 | pass | |
| R9 | command | `verify:test` R9-* (8) on Node 24.11 | skip | Node 20 (the engines floor) not available here; see Skipped Checks |
| R10 | command | `verify:test` E1-timeout, E1-leftover, E1-ctrl-c, R10-defaults, R10-limit-too-long, R10-longest-limit, R10-library-limit | pass | POSIX; Windows tree-ending is RI7 |
| R11 | command | `verify:test` C14-unsteady, C14-fails-twice, E2-not-found, R11-not-executable | pass | |
| R12 | command | `verify:test` R12-same-repo, R12-other-repo | pass | |
| R13 | command, manual | `verify:test` R13-json-shape, R13-tail, R13-human, E3-* copy checks; Manual QA scenarios 1, 3, 4 | pass | |
| R14 | command | `npm run verify:test` exit 0, 87/87 | pass | |
| R15 | command | Task artifact: C14/E1/E2/E3 failing at Phase 1, passing at Phase 8; this run passes them again | pass | |
| RI1 | command | `verify:test` RI1-modules, RI1-schema-*, E2-definitions-root-nowhere* | pass | |
| RI2 | command | `npm run root-resolution:test` 28/28 | pass | |
| RI3 | command | `npm run build` with no tracked drift; validate, violations, conformance pass | pass | |
| RI4 | command | conformance and validate pass; `docs/release-checklist.md` row reads 5; CHANGELOG `## [2.0.0] - Unreleased` present (task artifact Phase 7) | pass | |
| RI5 | command | `ci.yml` `verify` job and `release.yml` line parse and are present (task artifact Phase 7) | skip | The job itself first runs on the pull request; see Skipped Checks |
| RI6 | command | `npm ls --omit=dev --all` empty; no `dependencies` key (task artifact Phase 8) | pass | |
| RI7 | command | `verify:test` RI7-find-*, RI7-cmd-*, RI7-exe-direct, RI7-taskkill, RI7-npm-through-verify on macOS | skip | The real `.cmd` route and `taskkill` need Windows; see Skipped Checks |
| RI8 | command | `verify:test` RI8-env-in-error, RI8-env-in-run | pass | |
| RI9 | command | `grep` counts (task artifact Phase 7); `agentsmyth help` lists verify (R1-help) | pass | |

## Manual QA

| Field | Value |
|---|---|
| scenario | A person runs `agentsmyth verify` in a small Node project whose `npm test` fails, then tries a piped command, then a passing run with `--json`, then a mistyped option. |
| environment | macOS, Node v24.11.0, npm 11.6.1; a scratch git repo with `package.json` scripts `test` (prints "1 test failed", exits 1) and `lint` (prints "lint ok"); the CLI run as `node <repo>/bin/cli.mjs`. |
| steps | 1. Config `lint: npm run lint`, `test: npm test`; run `verify`. 2. Config `test: npm test \| tee test.log`; run `verify`. 3. Config `lint` only; run `verify --json`. 4. Run `verify --all`. |
| expected | 1: `lint` pass, `test` fail with npm's own output under it, exit 1. 2: refused before running, exit 2, message naming `\|` and the fields to use. 3: exactly `{ok, results:[{id, required, status, seconds, tail}]}`, exit 0. 4: usage message, exit 2. |
| observed | 1: `pass lint 0.1s`, `fail test 0.1s`, the tail shows `> qa@1.0.0 test` … `1 test failed`, then `agentsmyth verify: 1 required check(s) did not pass: test.`, exit 1. 2: `agentsmyth: command "test" uses "\|", which needs a shell. agentsmyth runs one program per command: use "env" for variables, "cwd" for folders, and one entry in "commands" per step. agentsmyth keeps the output itself.`, exit 2. 3: `{"ok":true,"results":[{"id":"lint","required":true,"status":"pass","seconds":0.1,"tail":"\n> qa@1.0.0 lint\n> node -e \"console.log('lint ok')\"\n\nlint ok"}]}`, exit 0. 4: `agentsmyth: unknown option "--all". Usage: agentsmyth verify [--json]`, exit 2. |
| outcome | pass |
| evidence | Terminal output of the four runs, quoted above from this phase's session. |
| manifest_ids | R8, R13 |

One cosmetic note, not a defect: npm prints a blank first line, so the human tail shows an indented empty line under `fail test`.

## Generated Output Evidence

- Source: `src/workflow/schemas/verification.schema.yaml`. Regeneration: `npm run build` → `dist/workflow-bundle.md`, `validators/`, `workflow/schemas/` (all gitignored).
- Evidence: `npm run build` exit 0 at `2df7543` with `git status --short` empty before and after. `npm run validate` (which checks the template and examples against the built output) exits 0.
- The schema is also shipped as source via `package.json` `files` (`src/workflow/schemas/`). `R5-pack-lists-files` and `PACK-install` confirm the packed tarball carries it and an installed copy runs `verify`.

## Findings

none. Review's F1–F6 were resolved before this phase, and this run re-confirms their checks pass.

## Skipped Checks

| check | why_skipped | risk | owner | blocks_ship | manifest_ids |
|---|---|---|---|---|---|
| `npm run verify:test` on Windows (the `ci.yml` `verify` job) | No Windows machine here. The job first runs on the pull request to `release/2.0.0`, which Ship opens only when the user asks | Medium. The `.cmd` route via `cmd.exe`, `taskkill`, `PATHEXT` lookup and Windows paths in the suite are proven only by platform-injected units and reasoning. Review F2/F3 made the suite able to show a failure there | Ship | yes | RI5, RI7, R4, R10 |
| `npm run verify:test` on Node 20 (the engines floor) | Only Node v24.11.0 is installed here. The `ci.yml` `verify` job runs Node 20 on all three systems | Low to medium. Brief T7 (nested `node --test` exits 0 under `NODE_TEST_CONTEXT`) was tried on Node 24 only. If Node 20 differs, `R9-nested-node-test` shows it | Ship | yes | R9, RI5 |
| A Ctrl-C typed into a real terminal | A real console keypress can't be scripted here. `E1-ctrl-c` sends SIGINT to the verify process directly, which is what the terminal does on POSIX | Low. The signal path is identical, and only a terminal's process-group delivery differs. Commands run in their own groups, so they don't receive the terminal's SIGINT; that is by design | user | no | R10 |

## Architecture Notes

- role: Senior QA
- decision: every check was re-run at the committed `HEAD` rather than reusing Build's or Review's results. All exit 0, so Test's evidence stands on its own.
- decision: R9, RI5 and RI7 are recorded `skip`, not `pass`. Their macOS evidence is complete, but each names behavior on a system or Node version this machine doesn't have, and the brief asks for it.
- constraint: CI runs only on pull requests to `release/**` and pushes to `main`/`release/**`, and opening the pull request is Ship's and the user's call. So the Windows and Node 20 proof can't exist before Ship starts.
- tradeoff: the recommendation is `hold` rather than `ship`. Nothing has failed, but two skipped checks block Ship by their own definition. Ship clears them by pointing at the PR's green `verify` job, which needs no waiver.
- downstream — Ship: open the PR to `release/2.0.0` only when the user asks; cite the `verify` job run (ubuntu, macos, windows, Node 20) and the existing `validate` job; any Windows failure returns to Build as a fix with a new task log entry.

## Sign-Off

- Verifier: agent (Test phase, single-agent; councils are Complex-only and this chain is Standard)
- Date: 2026-12-27
- Checks: 21 automated, all pass · 1 manual QA (4 scenarios), pass · 3 skipped checks, two with `blocks_ship: yes` (Windows, Node 20), both cleared by the PR's CI run · 0 findings
- Recommendation: hold — until the pull request's `verify` job is green on ubuntu, macos and windows with Node 20; nothing else blocks Ship
