---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: plan
status: ready-for-next-phase
created: 2026-12-27
updated: 2026-12-27
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
skill_trigger_log:
  - skill: domain.interface-contract-designer
    decision: ran
    reason: "Trigger path~contract_globs is TRUE: bin/** is in this repo's contract_globs and Phases 2, 5 and 6 touch bin/cli.mjs and bin/lib/. Ran: the public contract (exit codes 0/1/2, the --json shape, the status values) and the library contract (runChecks, runCommand and their return objects) are fixed in Approach, and each phase's exit gate tests them."
  - skill: domain.data-schema-designer
    decision: ran
    reason: "Trigger path~schema_globs is TRUE: **/schemas/** matches src/workflow/schemas/verification.schema.yaml, which Phase 4 edits. Ran: the change loosens required (version, kind, commands; id, command) and tightens env by removing the warn-until-1.2.0 marker. T13 showed all 17 suites green under both changes. The compatibility note goes to CHANGELOG and the release checklist (Phase 7, RI4)."
  - skill: domain.system-design-advisor
    decision: ran
    reason: "Trigger new_surface is TRUE (a new command and a new bin/lib/ folder that later pieces import). Ran: the module split (cli, verify, command, config, schema, yaml) is fixed so that WP-R31n, d and u import runCommand and runChecks without pulling in the CLI or lib.mjs."
  - skill: domain.ui-ux-designer
    decision: skipped
    reason: "Trigger path~ui_globs is FALSE: no planned touch matches **/components/**, **/*.vue, site/** or the other ui_globs. The human output is two copy lines and a one-line-per-command list fixed by the brief."
  - skill: domain.clean-code-architect
    decision: ran
    reason: "Trigger complexity_score >= 50 is TRUE: files_touched about 20 gives 30 (cap), ri_count 9 gives 24 (cap), new_surface 10, standard 6, touches_contract 0 (repo-profile public_contracts is empty), total 70. Ran: each bin/lib/ file has one job, and every run rule lives in command.mjs so no caller can skip one (brief Architecture Notes)."
  - skill: domain.quality-gates-validator
    decision: ran
    reason: "Trigger task_class != trivial is TRUE (standard). Ran: the Verification Plan names a command or trial for every R and RI. Tests are written first (Phase 1) so R15's failed-before evidence exists, and the Windows half is marked as proven only by CI at Ship."
  - skill: domain.performance-optimizer
    decision: ran
    reason: "Trigger complexity_score >= 60 is TRUE (70); path~hotpath_globs is FALSE (lib.mjs is not touched). Ran: the cost of verify is the commands it runs. Its own costs are a sequential run, one retry for a failing command (C14), and one PATH lookup per command. None needs work. The suite's npm pack test is the slowest new step and is run once."
---

# WP-R31l — Checks run by code (agentsmyth verify) - Plan

## Summary

Build `agentsmyth verify` as one package in eight phases. Tests come first: Phase 1 writes the whole new suite and records it failing. Phases 2–6 make it pass one layer at a time: entry point, YAML reader, config, running one command, then the command itself. Phase 7 wires CI and the docs. Phase 8 records the before and after evidence. Commands run with no shell (brief R8, Q1). The config is read by a new reader and checked by a new schema checker, never by `lib.mjs` (brief RI1).

## Inputs

- Approved brief: `workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md` (approved 2026-12-27, committed `2bea256`).
- Entry gate: `agentsmyth check --phase plan --slug wp-r31l-checks-run-by-code` exited 0 this session.
- `workflow/config/repo-profile.yaml`: single-repository, non-default branch required, `paths.protected` is `.git/**`, `.env*` and `**/*secret*`, none of which is touched. `tuning.skill_scoring.path_glob_categories` was read for the triggers above.
- `workflow/config/verification.yaml`: required commands `npm run validate` and `npm run violations:test`. CLAUDE.md adds `npm run conformance:test` and `npm run build` to the finish checklist.
- `workflow/config/release.yaml` and CLAUDE.md rule 8: no pull request or push without the user asking.
- Trials this session, added to the brief's T1–T15: one shared output file descriptor keeps stdout and stderr in write order (A8), an npm script `false | true` exits 0 (A9), and the keywords in `verification.schema.yaml` are exactly A1's list.

## Requirement Coverage

| Manifest ID | Covered by phases | Notes |
|---|---|---|
| R1 | Phase 2 | Entry file, `bin`, help line, A6 comments |
| R2 | Phase 6 | `verify` command, `runChecks` |
| R3 | Phase 5 | `runCommand` |
| R4 | Phase 4 | Config location and root resolution |
| R5 | Phase 4 | Schema change and config errors |
| R6 | Phase 3 | New YAML reader |
| R7 | Phase 6 | Order, required and optional |
| R8 | Phase 5 | No shell, refusals |
| R9 | Phase 5 | Environment |
| R10 | Phase 5 | Timeouts, cleanup, Ctrl-C |
| R11 | Phase 6 | Unsteady retry, exact not-found |
| R12 | Phase 6 | Verify inside verify |
| R13 | Phase 6 | Exit codes, JSON, output, copy |
| R14 | Phase 1 | Suite written first, wired as `verify:test` |
| R15 | Phase 8 | Failed-before and passes-after evidence |
| RI1 | Phase 4 | No `lib.mjs` import, own schema checker |
| RI2 | Phase 4 | Root resolution in the drift test |
| RI3 | Phase 4 | Rebuild after the schema change |
| RI4 | Phase 7 | Release checklist, CHANGELOG |
| RI5 | Phase 7 | CI job on three systems, release workflow |
| RI6 | Phase 1 | `yaml` devDependency |
| RI7 | Phase 5 | Windows lookup, `.cmd` start, tree kill |
| RI8 | Phase 6 | `env` values never printed |
| RI9 | Phase 7 | CLAUDE.md, knowledge map, help |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | Brief T5: importing `lib.mjs` with a missing `definitions_root` exits 1. A grep this session lists the schema's keywords as `$schema`, `$id`, `title`, `type`, `const`, `enum`, `required`, `properties`, `additionalProperties`, `items`, `uniqueItems`, `minimum`, `minItems`, `$ref`, `$defs`, plus `x_enforcement`, which Phase 4 removes. That is exactly A1's set. |
| A2 | evidence-backed | Brief T4: no list of 34 forms exists in the repo. The 38 forms from T4 seed `test/fixtures/verify/yaml-forms.json`. |
| A3 | evidence-backed | Copy approved with the brief on 2026-12-27 ("Brief is approved"). It is written into R13's tests byte for byte. |
| A4 | evidence-backed | A9's trial shows `npm run` runs scripts through its own shell, so text matching on `agentsmyth verify` would miss `npm run verify`. An environment marker carrying the resolved root is inherited through npm's shell. |
| A5 | evidence-backed | Withdrawn by Q1. Brief T15: without a shell, a missing program fails with `ENOENT` before it runs, so `not-found` needs no exit-code guess. |
| A6 | evidence-backed | `bin/agentsmyth.mjs` line 79 ("never ships src/workflow/") and line 102 ("never ships `src/workflow/`"). The guard at line 105 tests `src/workflow/validators/<file>`, which `files` still never ships after Phase 4. |
| A7 | evidence-backed | `git ls-files '*.yaml' '*.yml'` lists 224 files this session. The test lists them the same way at run time, so the count isn't hard-coded. |
| A8 | evidence-backed | Trial this session: a child given one file descriptor for both stdout and stderr wrote `line0 out`, `line1 err` … `line5 err` in exact alternation. |
| A9 | evidence-backed | Trial this session: `package.json` script `"test": "false \| true"` run by `npm run -s test` exits 0. Written down as a limit in CHANGELOG (Phase 7). |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `test/run-verify-tests.mjs` | new | R14 | The whole suite, written first |
| `test/fixtures/verify/yaml-forms.json` | new | R14, R6 | At least 34 forms, each `{ name, text }` |
| `package.json` | edit | R14, RI6, R1, R5 | `verify:test` script, `yaml` devDependency, `bin`, `files` |
| `package-lock.json` | edit | RI6 | Follows the devDependency |
| `bin/cli.mjs` | new | R1 | Dispatcher |
| `bin/agentsmyth.mjs` | edit | R1 | Help line, A6's two comments, nothing else |
| `bin/lib/yaml.mjs` | new | R6 | Reader |
| `bin/lib/schema.mjs` | new | RI1, R5 | Checker for A1's keywords, refuses others |
| `bin/lib/config.mjs` | new | R4, R5, RI2 | Finds the root, reads and checks the config, applies defaults |
| `bin/lib/command.mjs` | new | R3, R8, R9, R10, RI7 | `runCommand` and every run rule |
| `bin/lib/verify.mjs` | new | R2, R7, R11, R12, R13, RI8 | Command and `runChecks`. A stub in Phase 2, finished in Phase 6. |
| `src/workflow/schemas/verification.schema.yaml` | edit | R5 | `required` lists, `env` marker removed |
| `test/run-root-resolution-drift-tests.mjs` | edit | RI2 | Adds `bin/lib/config.mjs` to the copies it compares |
| `.github/workflows/ci.yml` | edit | RI5 | New three-system job |
| `.github/workflows/release.yml` | edit | RI5 | One line in Verify |
| `docs/release-checklist.md` | edit | RI4 | Deprecation table six → five |
| `CHANGELOG.md` | edit | RI4 | 2.0.0 Unreleased entry |
| `CLAUDE.md` | edit | RI9 | Fast map row, finish-checklist line for `verify:test` |
| `docs/knowledge-map/repo-mental-map.md` | edit | RI9 | Key paths |
| `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md` | new | R14, R15 | Build's task record with before/after output |
| `dist/`, `validators/`, `workflow/schemas/` | regenerated | RI3 | Gitignored, not committed. They must be current after `npm run build`. |

## Source-of-Truth Strategy

- Read only. Notion supplied the requirements, and `source-of-truth.yaml` gives it no authority over the repo. The approved brief is what governs.
- No Notion write in this chain, as the user instructed. The WP-R31l page still says commands "go through the shell", and R8 now says no shell. The mismatch was reported to the user with the brief, and Reflect records it as a follow-up for the user to apply.

## Approach

- **Tests first.** Every test the brief names goes in one suite at Phase 1, and the suite is run and recorded failing. Each later phase's exit gate is a named group of those tests passing, so "done" is decided by a command, not by a claim (parent R20).
- **Layered modules with one job each.** `yaml.mjs` (text → value) → `schema.mjs` (value + schema → errors) → `config.mjs` (repo dir → checked config with defaults, or a config error) → `command.mjs` (one program → status) → `verify.mjs` (config → results, exit code, output). `cli.mjs` only dispatches. No `bin/lib/` file imports `lib.mjs` or `bin/agentsmyth.mjs`.
- **Library contracts** (fixed here so WP-R31n/d/u can rely on them):
  - `runCommand(line, { cwd, env, seconds, wrap })` → `{ status: 'pass'|'fail'|'timeout'|'not-found'|'refused', code, seconds, tail, reason? }`. `refused` carries R8's message and never starts a process.
  - `runChecks(dir, { wrap })` → `{ ok, results, error? }`, exactly what `--json` prints. Config errors come back as `error` with `results: []`, never as a throw.
  - `wrap(argv) → argv` receives the program and its arguments after lookup. It is a no-op by default.
- **No shell, the same on every system.** Words are split by R8's rules, and the program is found on `PATH` (with `PATHEXT` on Windows) and started directly. On Windows a `.cmd`/`.bat` target goes through `cmd.exe /d /s /c` with quoted arguments, and `%`, `^`, `!` are refused for those.
- **Windows code is unit-tested on any machine.** Lookup, quoting and tree-kill argument building take the platform as a parameter, so their tests run on macOS too. The real Windows proof is the CI job at Ship.

## Phases

### Phase 1 - Tests first

- **Manifest IDs:** R14, RI6
- Touches: `test/run-verify-tests.mjs`, `test/fixtures/verify/`, `package.json`, `package-lock.json`, `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md`
- Work: create `test/fixtures/verify/yaml-forms.json`. Add `yaml` with `npm install --save-dev yaml`. Add `"verify:test": "node test/run-verify-tests.mjs"`. Write the suite with every check in brief R14, and the acceptance tests of R1–R13, RI1, RI7 (platform-injected units) and RI8. Each test uses its own scratch repo under the OS temp folder, named by test, removed afterwards. Seed the forms fixture with T4's 38 forms. The suite prints a pass/fail line per named test and its own totals, like the other suites. Run it and record the output in the task artifact.
- **Exit gate:** `npm run verify:test` exits non-zero, and the task artifact holds its output showing the tests for C14, E1, E2 and E3 each failing. `npm ls --omit=dev --all` lists no package. `package.json` has no `dependencies` key.

### Phase 2 - Entry point

- **Manifest IDs:** R1
- Touches: `bin/cli.mjs`, `bin/lib/`, `bin/agentsmyth.mjs`, `package.json`
- Work: write the dispatcher (T1's four lines) in `bin/cli.mjs`. Create `bin/lib/verify.mjs` as a stub that exits 2 with "not built yet", which Phase 6 replaces. Point `bin` at `bin/cli.mjs`. Add the help line. Correct A6's two comments.
- **Exit gate:** the suite's R1 tests pass. `git diff a334c2b -- bin/agentsmyth.mjs` shows exactly three changed lines (help, two comments). `validate` and all 16 existing `:test` suites exit 0.

### Phase 3 - YAML reader

- **Manifest IDs:** R6
- Touches: `bin/lib/`, `test/fixtures/verify/`
- Work: write the reader in `bin/lib/yaml.mjs`, and add forms to `test/fixtures/verify/yaml-forms.json`. Forms YAML reads differently from what a small reader can promise are refused with the line, not guessed. Forms added to the fixture while building are kept.
- **Exit gate:** the suite's reader tests pass. For every one of the 224 tracked YAML files and every fixture form (at least 34), the reader's value equals the `yaml` package's, or the reader throws an error naming a line. The 7 files `yaml` refuses, T2's comment case and T3's duplicate key are refused.

### Phase 4 - Config: find, read, check

- **Manifest IDs:** R4, R5, RI1, RI2, RI3
- Touches: `bin/lib/`, `src/workflow/schemas/verification.schema.yaml`, `package.json`, `test/run-root-resolution-drift-tests.mjs`
- Work: in `bin/lib/config.mjs` and `bin/lib/schema.mjs`. Root resolution, a copy of `resolveExistingRepoRoot` taking a directory argument. Load through `yaml.mjs` and check through `schema.mjs` against the package's own `src/workflow/schemas/verification.schema.yaml` (found from `import.meta.url`, never `definitions_root`). Apply the defaults (`cwd: .`, `required: true`). Add the four extra errors: non-text `env`, repeated `id`, absolute `cwd`, no required command. Edit the schema as in T13. Add `src/workflow/schemas/` to `files`. Extend the drift test. Run `npm run build`.
- **Exit gate:** the suite's E2, E3 and R4/R5/RI1 tests pass. That includes `definitions_root` pointing nowhere, and the static check that no `bin/lib/*.mjs` imports `lib.mjs`. `npm run root-resolution:test` exits 0 and reports the new copy. After `npm run build`, `npm run validate`, `npm run violations:test` and `npm run conformance:test` exit 0. `npm pack --dry-run` lists `src/workflow/schemas/verification.schema.yaml`.

### Phase 5 - Running one command

- **Manifest IDs:** R3, R8, R9, R10, RI7
- Touches: `bin/lib/`
- Work: in `bin/lib/command.mjs`. Word splitting and R8's refusals. `PATH`/`PATHEXT` lookup. A direct start, with the `.cmd` route on Windows. The environment from R9 (config `env`, closed stdin, `CI=true` unless set, minus `git rev-parse --local-env-vars` and `NODE_TEST_CONTEXT`). One shared output file for the tail (A8). A detached process group, group kill on timeout and after exit, `taskkill /T /F` on Windows, and SIGINT handling ending in exit 130.
- **Exit gate:** the suite's R3, R8, R9, R10 and RI7 tests pass on macOS. That covers the no-shell marker test, every R8 refusal with no process started, the `git commit -a` hook test, the nested `node --test` test, the `CI` test, and E1 with no process left (by process ID) after a timeout, after SIGINT and after a leftover server. The platform-injected Windows units pass too.

### Phase 6 - The verify command

- **Manifest IDs:** R2, R7, R11, R12, R13, RI8
- Touches: `bin/lib/`
- Work: replace the stub in `bin/lib/verify.mjs`. Run the commands in file order. Handle required and optional, the unsteady retry (C14), and the nested-run marker (A4). Produce the JSON and human output, and A3's copy. Pass `wrap` through.
- **Exit gate:** `npm run verify:test` exits 0 locally with every test passing. That includes C14, R12, RI8, the "passes `agentsmyth check`, fails `agentsmyth verify`" chain, and the `npm pack` → install into an empty repo → `agentsmyth verify` and `agentsmyth help` test.

### Phase 7 - CI and docs

- **Manifest IDs:** RI4, RI5, RI9
- Touches: `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `docs/release-checklist.md`, `CHANGELOG.md`, `CLAUDE.md`, `docs/knowledge-map/repo-mental-map.md`
- Work: a new `ci.yml` job, `verify`, with `strategy.matrix.os: [ubuntu-latest, macos-latest, windows-latest]`, Node 20, `npm ci`, then `npm run verify:test`. Add `npm run verify:test` to `release.yml`'s Verify step. Update the checklist's deprecation table. Add a `## [2.0.0] - Unreleased` CHANGELOG entry naming `verify`, the `env` tightening, the refusal of shell syntax, and A9's limit. Add the CLAUDE.md fast-map row and finish-checklist line, and the knowledge-map key paths.
- **Exit gate:** both workflow files parse with the `yaml` package. `ci.yml` has a job whose matrix lists the three systems and whose steps run `npm run verify:test` on Node 20. `release.yml` contains `npm run verify:test`. The checklist row reads five markers and doesn't name `verification.schema.yaml`. `grep -c "agentsmyth verify"` is at least 1 in each of `CHANGELOG.md`, `CLAUDE.md` and `docs/knowledge-map/repo-mental-map.md`.

### Phase 8 - Evidence and close-out

- **Manifest IDs:** R15
- Touches: `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md`
- Work: rerun everything and record it next to Phase 1's failing output.
- **Exit gate:** the task artifact holds, for each of C14, E1, E2 and E3, the failing output from Phase 1 and the passing output now. `npm run build` leaves `git status` clean. `npm run validate`, all 16 existing `:test` suites and `npm run verify:test` exit 0. `node bin/cli.mjs verify` on this repo exits 0 and lists `validate` and `violations-test` as passing. `package.json` has no `dependencies` key.

## Dependency Order

1 → 2 → 3 → 4 → 5 → 6 → 7 → 8, strictly in that order.

- Phase 1 first, because R15 needs the tests to fail before anything they test exists.
- Phase 2 before the rest, so the suite can call `agentsmyth verify` through the real entry point from the start.
- Phase 3 before 4, because the config is read by the new reader.
- Phase 5 before 6, because `verify` only orchestrates `runCommand`.
- Phase 7 after 6, so CI and docs describe what exists.
- Phase 8 last, because it is the evidence.
- Phases 3 and 5 don't depend on each other, but they stay sequential: one package, one builder.

## Branch Strategy

- Branch `feat/wp-r31l-checks-run-by-code`, from `origin/release/2.0.0` at `a334c2b`. The brief is committed there as `2bea256`.
- One commit per phase, its message naming the phase's manifest IDs. Commit only when the user asks, per CLAUDE.md rule 8.
- The pull request goes to `release/2.0.0`, never `main`, and is opened only when the user asks (Ship). CI runs on pull requests to `release/**`, so the three-system job first runs there.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| The reader accepts a form YAML reads differently | medium | high | Phase 3's gate compares against `yaml` over 224 files and at least 34 forms. Anything not proven equal is refused. | Build | R6 |
| Windows lookup, `.cmd` start or tree kill is wrong | medium | medium | Platform-injected unit tests in Phase 5. Real proof on the Windows CI job at Ship, before merge. | Build, Ship | RI7, RI5 |
| `NODE_TEST_CONTEXT` behaves differently on Node 20 (T7 tried Node 24 only) | low | medium | The test runs on Node 20 in the new CI job. If it differs there, the test shows it and the brief is revised. | Ship | R9 |
| Process-ID checks in E1 are flaky on a busy CI runner | medium | low | Tests poll for a bounded time before failing, and name the surviving process ID. | Build | R10 |
| The schema change alters `agentsmyth check` for consumers | low | medium | T13 shows suites green. The CHANGELOG and checklist note the `env` tightening. Upgrade handling is WP-R31x. | Build | R5, RI4 |
| `npm install --save-dev yaml` needs network or changes the lockfile widely | low | low | Only the `yaml` entry should appear in the lockfile diff. Review checks that. | Build | RI6 |
| A test leaves a scratch repo or process behind | medium | low | Each test cleans up in `finally`. The suite's last check asserts that no process it started is alive. | Build | R14 |

## Verification Plan

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | `npm run verify:test` (R1 tests); `git diff a334c2b -- bin/agentsmyth.mjs`; all 16 existing `:test` suites | Build | Phase 2 gate |
| R2 | `npm run verify:test` (`runChecks` + `wrap` test) | Build | Phase 6 gate |
| R3 | `npm run verify:test` (`runCommand` contract tests) | Build | Phase 5 gate |
| R4 | `npm run verify:test` (subdirectory and polyrepo-member fixtures) | Build | Phase 4 gate |
| R5 | `npm run verify:test` (four errors, misspelt key); `npm pack --dry-run` | Build | Phase 4 gate |
| R6 | `npm run verify:test` (224 files, at least 34 forms vs `yaml`) | Build | Phase 3 gate |
| R7 | `npm run verify:test` (three-command order test) | Build | Phase 6 gate |
| R8 | `npm run verify:test` (refusals, quoted `\|`, no-shell marker) | Build | Phase 5 gate |
| R9 | `npm run verify:test` (hook `commit -a`, nested `node --test`, `CI`, stdin) | Build | Phase 5 gate. Node 20 confirmed by CI at Ship. |
| R10 | `npm run verify:test` (E1: timeout, SIGINT, leftover server, checked by process ID) | Build | Phase 5 gate |
| R11 | `npm run verify:test` (C14 counter-file tests) | Build | Phase 6 gate |
| R12 | `npm run verify:test` (nested same repo refused, other repo runs) | Build | Phase 6 gate |
| R13 | `npm run verify:test` (JSON shape, exit codes, copy byte for byte) | Build | Phase 6 gate |
| R14 | Suite exists and runs; Phase 1 output recorded | Build | Phase 1 gate |
| R15 | Task artifact with before/after output for C14, E1, E2, E3; all suites exit 0 | Build | Phase 8 gate. Review re-reads it. |
| RI1 | `npm run verify:test` (`definitions_root` nowhere; static no-import check) | Build | Phase 4 gate |
| RI2 | `npm run root-resolution:test` | Build | Phase 4 gate |
| RI3 | `npm run build` then `git status` clean; `npm run validate`, `violations:test`, `conformance:test` | Build | Phase 4 gate, re-run in Phase 8 |
| RI4 | Inspection of `docs/release-checklist.md` and `CHANGELOG.md` against Phase 7's gate | Build | Phase 7 gate |
| RI5 | Workflow files parse and contain the job (Build). The PR's CI shows the `verify` job green on ubuntu, macos and windows (Ship). | Ship | Build can't run CI. Ship can't pass without the green job. |
| RI6 | `npm ls --omit=dev --all` empty; no `dependencies` key; lockfile diff limited to `yaml` | Build | Phase 1 gate |
| RI7 | Platform-injected units (Build); the Windows CI job (Ship) | Ship | Same split as RI5 |
| RI8 | `npm run verify:test` (secret `env` value absent from both outputs) | Build | Phase 6 gate |
| RI9 | `grep` per Phase 7's gate; `node bin/cli.mjs help` | Build | Phase 7 gate |

Repo-wide, before Ship: `npm run validate` and `npm run violations:test` (the two required commands in `verification.yaml`), `npm run conformance:test` and `npm run build` (CLAUDE.md), and `node bin/cli.mjs verify` on this repo as a dogfood run.

## Architecture Notes

- role: Principal Engineer
- decision: **one suite, written first.** Every test lives in `test/run-verify-tests.mjs` and is written in Phase 1, so R15's failed-before evidence is real rather than reconstructed. Rejected: tests written per phase, which can only show "failed before" by reverting code afterwards.
- decision: **`config.mjs` added beside the brief's file list.** Root resolution, loading, schema check and defaults are one job that WP-R31d will need without running anything, so they sit apart from `verify.mjs`.
- decision: **the schema checker refuses unknown keywords.** A checker that skipped `pattern` or `oneOf` would pass a config the schema forbids without saying so. That is the same silent failure the old reader had.
- decision: **Touches uses the folder prefixes `bin/lib/` and `test/fixtures/verify/`.** Both folders are new, and `check-scope-fence` refuses a file path whose parent folder doesn't exist yet. Each phase's Work line names the exact file it touches, and Review holds each phase's diff to that file.
- decision: **Windows logic takes the platform as a parameter.** It can't be run on this machine, so it is tested as pure functions here and as real behavior on the CI job.
- constraint: no runtime dependency (CLAUDE.md rule 4, parent R31). `yaml` is used by the test file only, and `files` doesn't ship `test/`.
- constraint: Build can't produce CI results. RI5 and RI7 are owned by Ship, and Ship can't pass until the PR's `verify` job is green on all three systems.
- tradeoff: the suite's `npm pack` install test is slow (seconds, with no network needed) but is the only proof that the installed package has `bin/lib/` and the schema.
- tradeoff: strict sequencing costs some speed but keeps each gate a clean before/after for one layer.
- downstream — Review: check the lockfile diff (RI6), the three-line `bin/agentsmyth.mjs` diff (R1), that `bin/lib/` imports nothing from `lib.mjs` (RI1), and the R8 refusal list against the brief.
- downstream — Ship: opens the PR to `release/2.0.0` only when asked. Must cite the PR's CI run with the `verify` job green on ubuntu, macos and windows.
- downstream — Reflect: file a follow-up for the Notion WP-R31l page to say "no shell" (R8). Note for WP-R31w: point `.githooks/pre-commit` and the consumer hook at `bin/cli.mjs`. Note for WP-R31x: the `env` tightening and the shell-syntax refusal on upgrade.

## Open Questions

None. Every assumption is evidence-backed, and the one product decision (Q1, no shell) was settled at Think.

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words (verbatim, this turn): "Approved, continue to build"
- Approved: 2026-12-27, after the plan's phase summary, the new `bin/lib/config.mjs`, the Ship-owned Windows/CI proof and the folder-prefix Touches were presented to the user.

## Exit Gate

- [x] Every active R and RI mapped to a phase: 15 R and 9 RI, each in exactly one phase's Manifest IDs line.
- [x] Every phase has a binary exit gate.
- [x] Verification plan covers every R and RI.
- [x] Assumptions Verified has a row for each of A1–A9.
- [x] User approved or waiver recorded: approved 2026-12-27, verbatim words in `## Checkpoint Approval`.
