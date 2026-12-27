---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: task
status: ready-for-next-phase
created: 2026-12-27
updated: 2026-12-27
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/plans/wp-r31l-checks-run-by-code-v1.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R31l — Checks run by code (agentsmyth verify) - Task

## Active Phase

- Phase: Phase 8 - Evidence and close-out, the last phase. All eight are complete, and Build is ready for Review.
- Manifest IDs: R1–R15, RI1–RI9
- Exit gate: every phase gate below is met or its deviation is recorded. RI5 and RI7's Windows half are Ship-owned (CI on the pull request).

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Tests first | complete | R14, RI6 |
| Phase 2 - Entry point | complete | R1 |
| Phase 3 - YAML reader | complete | R6 |
| Phase 4 - Config: find, read, check | complete | R4, R5, RI1, RI2, RI3 |
| Phase 5 - Running one command | complete | R3, R8, R9, R10, RI7 |
| Phase 6 - The verify command | complete | R2, R7, R11, R12, R13, RI8 |
| Phase 7 - CI and docs | complete | RI4, RI5, RI9 |
| Phase 8 - Evidence and close-out | complete | R15 |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | `feat/wp-r31l-checks-run-by-code` | `?? workflow/artifacts/plans/wp-r31l-checks-run-by-code-v1.md` | Clean apart from the approved plan, not yet committed. HEAD `2bea256` (brief) on `a334c2b`. No unrelated changes. |
| At handoff | `feat/wp-r31l-checks-run-by-code` | `M` ci.yml, release.yml, CHANGELOG.md, CLAUDE.md, bin/agentsmyth.mjs, repo-mental-map.md, release-checklist.md, package-lock.json, package.json, verification.schema.yaml, run-root-resolution-drift-tests.mjs; `??` bin/cli.mjs, bin/lib/, test/fixtures/verify/, test/run-verify-tests.mjs, this plan and this task | HEAD still `2bea256`; nothing staged or committed in Build. Every changed path is inside a plan phase's Touches (the `bin/lib/` and `test/fixtures/verify/` prefixes). No unrelated change. |

## Scope

- In scope (Build, all phases): the files in the plan's Repo Impact Map, and no others.
- Out of scope: pushing, opening a pull request, waiting for CI and any Notion write (Ship-owned or excluded by the user). No commit was made in Build.

## Changed Files

- `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md` — this task record — IDs: R14, R15
- `test/run-verify-tests.mjs` — new suite, 80 named checks covering R1–R13, RI1, RI7 (platform-injected units), RI8, the chain check and the pack-install check — IDs: R14
- `test/fixtures/verify/yaml-forms.json` — 64 YAML forms (T4's 38 plus 26 more); the `yaml` package refuses 6 of them — IDs: R14
- `package.json` — `verify:test` script; `yaml` ^2.9.1 under `devDependencies` — IDs: R14, RI6
- `bin/cli.mjs` — new dispatcher: `verify` → `bin/lib/verify.mjs`'s `main`, everything else → `bin/agentsmyth.mjs` — IDs: R1
- `bin/lib/verify.mjs` — Phase 2 stub (exit 2, "not built yet"), replaced in Phase 6 — IDs: R1
- `bin/agentsmyth.mjs` — help line for `verify`; A6's two comments now say `src/workflow/validators/` — IDs: R1
- `package.json` — `bin.agentsmyth` → `./bin/cli.mjs` — IDs: R1
- `bin/lib/yaml.mjs` — new reader: YAML 1.2 core as `yaml` reads it, or a refusal naming the line — IDs: R6
- `bin/lib/schema.mjs` — new checker for exactly the schema keywords in use; throws on any other; messages name paths, never values — IDs: RI1, R5
- `bin/lib/config.mjs` — new: `resolveRoots` (fifth root-resolution copy), `loadConfig` (read, check, defaults, the four extra errors, A3 copy) — IDs: R4, R5, RI1
- `src/workflow/schemas/verification.schema.yaml` — `required` is `version, kind, commands` and `id, command`; the `env` `warn-until-1.2.0` marker is gone; a `src/workflow/` change, so `npm run build` regenerated `dist/`, `validators/` and `workflow/schemas/` (gitignored) — IDs: R5, RI3
- `package.json` — `files` gains `src/workflow/schemas/` — IDs: R5
- `test/run-root-resolution-drift-tests.mjs` — `bin/lib/config.mjs` joins every agreement scenario — IDs: RI2
- `bin/lib/command.mjs` — new: `parseCommand`, `refusalMessage`, `findProgram`, `buildSpawn`, `killTreeArgs`, `commandEnv`, `runCommand`, `endAll` — IDs: R3, R8, R9, R10, RI7
- `bin/lib/config.mjs` — refuses shell syntax at load, before anything runs — IDs: R8
- `bin/lib/verify.mjs` — the real command: `runChecks` (order, unsteady retry, nested-run marker, `wrap`) and `main` (`--json`, human output, Ctrl-C → 130) — IDs: R2, R7, R11, R12, R13, RI8
- `bin/lib/command.mjs` — Phase 6 fix: a missing working folder is a `fail` saying so, and a start error after the program was found is a `fail`, not `not-found` — IDs: R3, R11
- `test/run-verify-tests.mjs` — Phase 6: new check `R3-missing-cwd`; two fixture corrections (CHAIN's copied commands run from `.`; the polyrepo `workspace_root` is written unquoted) — IDs: R14
- `.github/workflows/ci.yml` — new `verify` job: ubuntu, macos, windows; Node 20; `npm ci`, build bundles, `npm run verify:test` — IDs: RI5
- `.github/workflows/release.yml` — `npm run verify:test` in the Verify step — IDs: RI5
- `docs/release-checklist.md` — deprecation table six → five; notes the removed `env` marker — IDs: RI4
- `CHANGELOG.md` — `## [2.0.0] - Unreleased`: `verify`, the new entry point, the relaxed `required`, two breaking changes (`env` text, no shell), known limits — IDs: RI4
- `CLAUDE.md` — fast-map row for `bin/cli.mjs`/`bin/lib/`; finish-checklist line for `verify:test` — IDs: RI9
- `docs/knowledge-map/repo-mental-map.md` — Key Paths rows for `bin/cli.mjs` and `bin/lib/`; verify commands under Verification Defaults — IDs: RI9
- Review fix pass (F1–F6 of `workflow/artifacts/reviews/wp-r31l-checks-run-by-code-v1.md`):
  - `bin/lib/command.mjs` — timer delay capped at 2,147,483,647 ms (F1); a found-but-not-executable path is `fail` "is not executable" (F4); a `cwd` that is a file says "is not a folder" (F5); each run's output folder is tracked and removed by `endAll()` on Ctrl-C (F6) — IDs: R10, R11, R3
  - `bin/lib/schema.mjs` — supports `maximum` (F1) — IDs: R5
  - `src/workflow/schemas/verification.schema.yaml` — `timeout_seconds` gains `maximum: 2147483` (F1) — IDs: R5, R10
  - `test/run-verify-tests.mjs` — six new checks (`R3-cwd-is-file`, `R11-not-executable`, `RI7-npm-through-verify`, `R10-limit-too-long`, `R10-longest-limit`, `R10-library-limit`); `R4-subdirectory` compares with `realpathSync.native` (F3); `E1-ctrl-c` and `R9-commit-hook` assert no output or inner-repo folder is left; `scratch-suite.mjs` removes its repo (F6) — IDs: R14, RI7
- `test/fixtures/verify/yaml-forms.json` — 16 more edge forms (folded and kept blocks, unindented lists of maps, `__proto__` and number keys, flow trailing comma, escapes), 80 in all — IDs: R6
- `package-lock.json` — the root `bin` entry follows `package.json`; and the `yaml` 2.9.1 entry (`"dev": true`), plus npm correcting the lockfile's own stale root `version` from 1.0.1 to 1.1.1 to match `package.json` — IDs: RI6

## Implementation Log

### Phase 1 - Tests first (2026-12-27)

- Added `yaml` with `npm install --save-dev yaml` (2.9.1). The lockfile diff is that entry plus the stale root version field npm rewrote, nothing else.
- Wrote `test/run-verify-tests.mjs`. Every check drives the real CLI in a scratch repo under the OS temp folder, or imports a `bin/lib/` module for a library contract. A missing module makes its checks fail by name instead of crashing the suite. Configs run small node scripts, so no check needs a shell.
- Fixed library contracts the suite pins (from the plan's Approach): `parseYaml(text)` throws naming `line N`. `checkSchema(value, schema)` returns error strings and throws on an unknown keyword. `loadConfig(dir)` gives `{ ok, commands }` with defaults. `parseCommand`, `findProgram`, `buildSpawn`, `killTreeArgs` and `runCommand` live in `command.mjs`. `runChecks(dir, { wrap })` lives in `verify.mjs`.
- Two harness defects found and fixed while running the suite before the feature:
  - `RI8-env-in-run` passed with no feature at all, because Node's own "Cannot find module" also exits 1. It now also requires the JSON result to say `fail`.
  - `CHAIN-check-passes-verify-fails` had a false premise: an unset-up example repo passes `agentsmyth check` once (bootstrap) and fails the second time. The check now finishes setup the way the setup skill would (placeholders filled, a knowledge map, `AGENTS.md`), and requires the second `check` to exit 0 before judging `verify`.
- **Found: stale generated output from the dropped branch.** This checkout's `dist/` (gitignored) was still the build of `feat/wp-r28e-trust-check`, and its validators printed "trust root: none · no approver key". `npm run build` on this branch replaced it. No tracked file changed, and the only "approver" text left in `dist/` is 1.1.1's waiver `approvers`. The brief's and plan's `agentsmyth check` runs were unaffected: in this repo `check` resolves validators from `src/workflow/validators/`.
- Three checks are skipped on Windows by name, with the reason printed: `R8-no-shell`, `E1-leftover` and `E1-ctrl-c` (brief RI7). The commit-hook check is kept on Windows.

### Phase 2 - Entry point (2026-12-27)

- `bin/cli.mjs` is T1's dispatcher, except that it calls `main()` from `verify.mjs` and exits with its result instead of relying on import side effects. That lets the suite import `runChecks` from the same file without starting the CLI.
- `git diff --numstat a334c2b -- bin/agentsmyth.mjs` gives `3 2`: the new help line, and the two A6 comments now say `src/workflow/validators/`.
- `npm install --package-lock-only` brought the lockfile's root `bin` in line with `package.json`.
- **Deviation from the plan, recorded rather than hidden:** two existing suites fail from this point until Phase 7. `conformance:test`'s `r22-every-suite-runs-in-ci` requires every `:test` script to appear in `ci.yml` and `release.yml`, and `finding-closure:test`'s F1.2 requires `conformance:test` to exit 0. Adding `verify:test` in Phase 1 while leaving the CI lines to Phase 7 is a sequencing gap in the plan. The guard is right. Until Phase 7, each phase's gate checks that these are the only failures.
- `R1-routes-verify` expects `verify`'s missing-config message, which only exists once `config.mjs` and the real `verify.mjs` do. It is judged at Phase 6's gate.

### Phase 3 - YAML reader (2026-12-27)

- `bin/lib/yaml.mjs` reads block maps and lists (including a list at the same indent as its key), plain, single- and double-quoted scalars, one-line flow collections, and `|`/`>` blocks with `-`/`+` chomping. Plain scalars resolve by the YAML 1.2 core schema. It refuses, naming the line: anchors, aliases, tags, directives, complex keys, several documents, multi-line plain or quoted scalars, multi-line flows, folded blocks with more-indented lines, explicit indentation digits, duplicate keys, tabs in indentation, keys that aren't plain text, and `": "` inside a plain value.
- Keys are set with `Object.defineProperty`, so a `__proto__` key is an ordinary key, as in `yaml`.
- Compared with `yaml` 2.9.1 over 80 forms and all 224 tracked YAML files: 285 identical values, 19 refusals naming a line, **0 wrong reads**. Of the refusals, 13 are texts `yaml` refuses too (6 forms, plus the 7 repo files from the brief: four duplicate-key fixtures, one broken fixture, and `open-items.yaml` and its archive). 6 are forms `yaml` accepts and this reader refuses on purpose (multi-line plain, anchor and alias, tag, complex key, multi-line double-quoted, number key).
- No repo file is refused that `yaml` reads. The 14 files `lib.mjs` misreads (brief Spec Check) are read correctly.

### Phase 4 - Config: find, read, check (2026-12-27)

- `schema.mjs` supports `type`, `const`, `enum`, `required`, `properties`, `additionalProperties`, `items`, `uniqueItems`, `minimum`, `minItems` and `$ref` to `#/$defs/…`. It treats `$schema`, `$id`, `title`, `description`, `$comment` and `$defs` as annotations, and throws on anything else.
- `config.mjs` reads the schema from the package's own `src/workflow/schemas/`, found from `import.meta.url`. It never imports `lib.mjs`.
- Root resolution follows `resolveExistingRepoRoot` exactly: the `repo-profile.yaml` at the invoking directory, regex-read as the others do, then the git top level, then the directory itself. It returns both roots: `configRoot` (where `workflow/` is) and `gitRoot` (where a command's `cwd` starts).
- **Deviation from the plan, recorded:** Phase 4's gate named the suite's E2, E3, R4 and R5 checks. Those drive the real `agentsmyth verify`, which is a stub until Phase 6, so they can't pass yet. The plan judged a layer by checks that need the layer above it. Phase 4's evidence is therefore a direct probe of `loadConfig` on the same scenarios (below). The CLI-level checks are judged at Phase 6's gate.
- `loadConfig` probe output, verbatim. No `env` value appears: the `TOKEN` value and `PORT`'s 8080 are absent.

```text
missing      agentsmyth: workflow/config/verification.yaml not found. Run "agentsmyth init" first.
empty        agentsmyth: no commands to run. Add one under "commands" in workflow/config/verification.yaml.
noRequired   agentsmyth: no required command to run. Set "required: true" on a command in workflow/config/verification.yaml.
envNotText   agentsmyth: workflow/config/verification.yaml is not valid: "commands[0].env.PORT" must be text
dupId        agentsmyth: workflow/config/verification.yaml is not valid: the id "dup-check" is used twice
absCwd       agentsmyth: workflow/config/verification.yaml is not valid: "commands[0].cwd" of "abs-cwd" must be a path inside the repository, not an absolute one
misspelt     agentsmyth: workflow/config/verification.yaml is not valid: "commands[0]" is missing "command"; "commands[0]" has an unknown key "comand"
yamlBroken   agentsmyth: workflow/config/verification.yaml is not valid: line 6: the key "command" is given twice
defsNowhere  ok [{"id":"o","command":"node x.mjs","cwd":".","required":true,"timeout_seconds":1800,"env":{}}]
full111      ok [{"id":"ok","command":"node x.mjs","cwd":".","required":true,"timeout_seconds":1800,"env":{}}]
subdir       true true true
```

### Phase 5 - Running one command (2026-12-27)

- No shell: `parseCommand` splits words (single quotes literal; double quotes keep everything except `\"` and `\\`). It refuses, outside quotes, `| & ; < > ( ) $` backtick `* ? [ \`, a `~` or `#` starting a word, a `NAME=value` first word, line breaks, unclosed quotes and an empty command. `findProgram` looks the program up on `PATH` (and `PATHEXT` on Windows), or from `cwd` when the name has a slash. `spawn` starts it with no shell.
- `config.mjs` calls `parseCommand` on every command at load, so a refused command stops the run before any command starts (brief R8, "before anything runs").
- Environment: `commandEnv` drops `git rev-parse --local-env-vars` (fallback list if git is missing) and `NODE_TEST_CONTEXT`, adds the config's `env`, then `CI=true` unless `CI` is set. Keys are compared case-insensitively on Windows. A key whose value is `undefined` is skipped. The probe found that such a key had counted as "CI is set".
- Running: stdin is `ignore` (closed). stdout and stderr share one temp file (A8), and the last 60 lines are the tail. POSIX children are `detached`, so each command is its own process group. The group is killed with SIGKILL at the time limit and again after the command exits, which ends leftovers. Windows uses `taskkill /T /F`. `endAll()` ends every live command for verify's Ctrl-C handler.
- Windows `.cmd`/`.bat`: started as `cmd.exe /d /s /c "\"prog\" \"arg\" …"` with `windowsVerbatimArguments`. `%`, `^`, `!` and `"` in any argument are refused. Proven only by platform-injected units until the Windows CI job.
- The same Phase 4 deviation applies: the R8 refusal, R9 and E1 checks in the suite drive the CLI and are judged at Phase 6. Phase 5's own evidence is the library checks plus a direct probe:

```text
pass           {"status":"pass","code":0,"seconds":0,"tail":""}
fail 3         {"status":"fail","code":3,"seconds":0,"tail":""}
not-found      {"status":"not-found","code":null,"seconds":0,"tail":"agentsmyth: \"no-such-prog-xyz\" was not found.","reason":"not found"}
refused        {"status":"refused",…,"reason":"agentsmyth: the command uses \"|\", which needs a shell. … agentsmyth keeps the output itself."}
timeout        {"status":"timeout","code":null,"seconds":1,"tail":""}
sleeper alive after timeout: false
leftover       {"status":"pass","code":0,"seconds":0.1,"tail":""}
leftover alive after exit: false
env seen: {"CI":"true","X":"hi"}            (NODE_TEST_CONTEXT and GIT_INDEX_FILE were set in the base env and are absent)
words: {"argv":["node","-e","a \"b\" c","x\\y"]}
```

### Phase 6 - The verify command (2026-12-27)

- `runChecks(dir, { wrap })` loads the config, refuses a nested run for the same root, and runs each command from `gitRoot` + `cwd`. Each command gets `AGENTSMYTH_VERIFY_ROOT`/`AGENTSMYTH_VERIFY_COMMAND` after the config's `env`, so the config can't override them. A `fail` runs once more: a pass then makes it `unsteady`. A runtime refusal (a `.cmd` argument cmd.exe would read) counts as `fail`.
- `main` prints `--json` to stdout, or one line per command plus the tail under each that didn't pass, then a verdict line. It writes through a callback, so `process.exit` in `bin/cli.mjs` can't cut output short. It handles SIGINT, SIGTERM and SIGHUP by ending every running command and exiting 130, 143 or 129. Any other argument is exit 2.
- **A real bug the suite caught:** `CHAIN` reported both of the example's commands as `not-found`. Node's `spawn` raises `ENOENT` when the *working folder* is missing, and `runCommand` read every `ENOENT` as a missing program. The example's commands use `cwd: examples/node-package`, its path inside this repo, which doesn't exist in the copy. Fix: a missing working folder is checked before starting and reported as `fail` with the folder named. A start error after a successful lookup is `fail`. The new check `R3-missing-cwd` holds it.
- **Two fixture mistakes corrected:** CHAIN's copied example now runs its commands from `.`. The polyrepo check wrote `workspace_root` in quotes, and every root-resolution copy reads that line by pattern, so the quotes became part of the path. The fixture now writes it unquoted, as agentsmyth itself does. That quoting is a latent bug in all five copies, outside this piece; it goes to Reflect as a follow-up.
- Suite: `81/81 verify checks passed`, then three more runs at 81/81 each, with no `sleep.mjs` or `setInterval` process left afterwards.

### Phase 7 - CI and docs (2026-12-27)

- The new `ci.yml` job builds the bundles before the suite, because `CHAIN` prepares a global install from `dist/`. `fail-fast: false`, so one system's failure doesn't hide another's.
- `release.yml` runs `verify:test` on ubuntu only, like every other suite there. The three-system proof is the `ci.yml` job.
- With `verify:test` wired into both workflows, `conformance:test` (57/57) and `finding-closure:test` (53/53) pass again. That closes the deviation recorded at Phase 2.

### Phase 8 - Evidence and close-out (2026-12-27)

- Before (Phase 1, quoted under Command Results) and after, for the page's four cases:

```text
[PASS] E3-missing-config: no config is exit 2 with its message, and nothing is created
[PASS] E3-empty-list: an empty list is exit 2 with the page's message
[PASS] E3-no-required: a list without a required command is exit 2 with its own message
[PASS] E3-json-exit2: --json on exit 2 gives ok false, empty results and an error
[PASS] E2-not-found: a missing program is not-found, exit 1, run once
[PASS] E2-definitions-root-nowhere: verify works when definitions_root points nowhere
[PASS] E2-definitions-root-nowhere-typo: a misspelt key still gives exit 2 when definitions_root points nowhere
[PASS] E1-timeout: a command past timeout_seconds is a timeout, exit 1, not retried, and leaves nothing running
[PASS] E1-leftover: whatever a finished command leaves running is ended
[PASS] E1-ctrl-c: Ctrl-C ends the running command and verify exits 130
[PASS] C14-unsteady: a test that fails, then passes on the same files, is unsteady and exit 0
[PASS] C14-fails-twice: a test that fails twice is fail and exit 1
```

- Dogfood, `node bin/cli.mjs verify` on this repo:

```text
  pass      validate  1.3s
  pass      violations-test  11.7s

agentsmyth verify: every required check passed.
```

### Review fix pass (2026-12-27)

The user approved a fix pass for review findings F1–F6 ("Yes"). The pass is within Phase 5/6/1's Touches (`bin/lib/`, the schema, the suite).

- F1: `runCommand` caps the timer at 2,147,483,647 ms. The schema's `timeout_seconds` gets `maximum: 2147483`, which `schema.mjs` now supports and `lib.mjs` and `check-schema-keywords` already did.
- F2: `RI7-npm-through-verify` runs `npm --version` through `verify` on every system. On Windows that exercises the `.cmd` route via `cmd.exe` for real.
- F3: `R4-subdirectory` compares with `realpathSync.native`, which expands Windows short names.
- F4/F5: the messages now say what is wrong ("is not executable", "is not a folder"), and neither case is `not-found`.
- F6: `endAll()` removes each live command's output folder. The suite's inner scratch repo removes itself. Two checks assert that no such folder is left.
- Failed-before evidence: with the `bin/lib/` and schema changes stashed and the build redone, the suite failed exactly the five new checks that test this code: `R3-cwd-is-file`, `R11-not-executable`, `R10-limit-too-long`, `R10-library-limit`, and `E1-ctrl-c` with "output folders left 1". `RI7-npm-through-verify` and the native-realpath comparison pass on macOS either way; they exist for the Windows run. The changes were restored with `git stash pop` and rebuilt.

## Verification Items

| Manifest ID | Verification target | Expected result |
|---|---|---|
| R14 | `npm run verify:test` before any `bin/` change | exits non-zero; C14, E1, E2, E3 tests each fail |
| RI6 | `npm ls --omit=dev --all`; `package.json` keys | no production package; no `dependencies` key |

## Command Results

| Command | Area | Outcome | Notes |
|---|---|---|---|
| `npm install --save-dev yaml` | Phase 1, RI6 | pass | yaml 2.9.1 |
| `npm run build` | generated output | pass (exit 0) | Replaced the stale `dist/` from `feat/wp-r28e-trust-check`. `git status` showed no tracked change. |
| `npm run verify:test` (before any `bin/` change) | Phase 1, R14 | **fail, as required (exit 1)** | `1/80 verify checks passed`, `79 check(s) failed`. The one pass is `LEAKS`, which has no processes to find yet. |
| `npm ls --omit=dev --all` | Phase 1, RI6 | pass | `@jeelvankhede/agentsmyth@1.1.1` → `(empty)` |
| `node -p "'dependencies' in require('./package.json')"` | Phase 1, RI6 | pass | `false` |
| `node src/workflow/validators/check-artifacts.mjs` | artifacts | pass | `check-artifacts: ok` |
| `git diff --numstat a334c2b -- bin/agentsmyth.mjs` | Phase 2, R1 | pass | `3	2	bin/agentsmyth.mjs` |
| `npm run verify:test` (R1 lines) | Phase 2, R1 | pass for R1-help, R1-bin, R1-old-commands; R1-routes-verify deferred to Phase 6 | `5/80 verify checks passed` overall |
| `node <scratch>/rt.mjs` (reader vs `yaml` over 80 forms and 224 files) | Phase 3, R6 | pass | `{ same: 285, refused: 19, wrong: 0 }` |
| `npm run verify:test` (R6 lines) | Phase 3, R6 | pass | R6-forms, R6-repo-files, R6-comment, R6-duplicate-key all `[PASS]`; `9/80` overall |
| `npm run build` | Phase 4, RI3 | pass | After the schema edit. `git status` shows no generated file tracked. |
| `npm run root-resolution:test` | Phase 4, RI2 | pass | `28/28 root-resolution drift checks passed`, including `*-verify-config` per scenario |
| `npm run verify:test` (Phase 4 lines) | Phase 4 | RI1-schema-unknown-keyword, RI1-schema-extra-key, R5-schema-required, R10-defaults pass; CLI-level E2/E3/R4/R5 deferred to Phase 6 | `13/80` overall |
| `node <scratch>/p4probe.mjs` (`loadConfig` direct) | Phase 4, R4, R5, RI1 | pass | Output quoted in the Phase 4 log |
| `npm run validate`, 16 existing `:test` suites (after the schema change) | Phase 4, RI3 | 15 pass; `conformance:test` and `finding-closure:test` exit 1 | Only `r22-every-suite-runs-in-ci` and F1.2: the recorded CI-wiring gap |
| `npm pack --dry-run` | Phase 4, R5 | pass | Lists `src/workflow/schemas/verification.schema.yaml`, `bin/cli.mjs` and the `bin/lib/` modules; 66 files |
| `node <scratch>/p5probe.mjs` (`runCommand` direct) | Phase 5, R3, R8, R9, R10 | pass | Output quoted in the Phase 5 log |
| `npm run verify:test` (Phase 5 lines) | Phase 5 | R3-contract-pass, R3-contract-fail, R3-refused, R8-words and all six RI7 units pass; CLI-level R8/R9/E1 deferred to Phase 6 | `25/80` overall |
| `npm run verify:test` | Phase 6 | **pass (exit 0)** | `81/81 verify checks passed` — includes every check deferred from Phases 2, 4 and 5, CHAIN and PACK-install |
| `npm run verify:test` ×3 more | Phase 6, R10 | pass ×3 | 81/81 each; `ps` shows no leftover `sleep.mjs`/`setInterval` process |
| YAML parse of `ci.yml` and `release.yml` (`yaml` package) | Phase 7, RI5 | pass | `ci.yml` jobs `validate, verify`; verify matrix `["ubuntu-latest","macos-latest","windows-latest"]`, Node `20`, runs `npm run verify:test`. `release.yml` line 70 `npm run verify:test`. |
| `grep -c "agentsmyth verify"` | Phase 7, RI9 | pass | CHANGELOG.md 1, CLAUDE.md 2, repo-mental-map.md 2 |
| `npm run validate` + 16 existing `:test` suites + `verify:test` (after Phase 7) | Phase 7/8 | **all 18 exit 0** | conformance 57/57, finding-closure 53/53, violations (123/123 attribution sweep), upgrade-path 178 passed / 1 platform skip, root-resolution 28/28, verify 81/81 |
| `npm run build`, then `git status` compared before and after | Phase 8, RI3 | pass | Build changed no tracked file |
| `node bin/cli.mjs verify` (this repo) | Phase 8, dogfood | pass (exit 0) | `validate` 1.3s, `violations-test` 11.7s |
| `node -p "'dependencies' in require('./package.json')"` | Phase 8, R15 | pass | `false` |
| Windows and Node 20 behavior | RI5, RI7, R9 | **not run (Ship-owned)** | No Windows machine or Node 20 here (Node 24.11 local). First proof is the PR's `verify` job. Risk: RI7's `.cmd` route and taskkill, and T7 on Node 20, are unproven until then. Blocks Ship, not Review. |
| `npm run verify:test` on pre-fix code (stash of `bin/lib`, schema) | Review fix pass | fail, as required | 5 checks failed: R3-cwd-is-file, R11-not-executable, R10-limit-too-long, R10-library-limit, E1-ctrl-c |
| `npm run validate` + 16 existing suites + `verify:test` (after fix pass, after `npm run build`) | Review fix pass | **all 18 exit 0** | verify 87/87; conformance 57/57; finding-closure 53/53 |
| `node bin/cli.mjs verify` (this repo) | Review fix pass | pass (exit 0) | |
| temp-folder count around one suite run | F6 | pass | `agentsmyth-run-*` + `am-verify-inner-*`: 13 before, 13 after (the 13 are from earlier runs) |
| `npm run validate` and the 16 existing `:test` suites | Phase 2, R1 | 15 pass; `conformance:test` and `finding-closure:test` exit 1 | Only `r22-every-suite-runs-in-ci` and F1.2, which depends on it, fail. Both clear when Phase 7 wires `verify:test` into CI. |

Phase 1 output for the four page cases, before any `bin/` change (R15's "failed before"):

```text
[FAIL] E3-missing-config: no config is exit 2 with its message, and nothing is created — exit 1
[FAIL] E3-empty-list: an empty list is exit 2 with the page's message — exit 1
[FAIL] E3-no-required: a list without a required command is exit 2 with its own message — exit 1
[FAIL] E3-json-exit2: --json on exit 2 gives ok false, empty results and an error — exit 1
[FAIL] E2-not-found: a missing program is not-found, exit 1, run once — exit 1
[FAIL] E2-definitions-root-nowhere: verify works when definitions_root points nowhere — exit 1 node:internal/modules/cjs/loader:1423
[FAIL] E2-definitions-root-nowhere-typo: a misspelt key still gives exit 2 when definitions_root points nowhere — exit 1
[FAIL] E1-timeout: a command past timeout_seconds is a timeout, exit 1, not retried, and leaves nothing running — exit 1, undefined, 0.02s, pid null
[FAIL] E1-leftover: whatever a finished command leaves running is ended — exit 1, pid null alive null
[FAIL] E1-ctrl-c: Ctrl-C ends the running command and verify exits 130 — the command never started
[FAIL] C14-unsteady: a test that fails, then passes on the same files, is unsteady and exit 0 — exit 1 undefined runs 0
[FAIL] C14-fails-twice: a test that fails twice is fail and exit 1 — exit 1 undefined runs 0
```

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer
- decision: `bin/cli.mjs` calls `main()` and exits with its code, instead of relying on import side effects. `runChecks` can then be imported by tests and by WP-R31d without starting the CLI. `main` writes through a flush callback so `process.exit` can't truncate piped output.
- decision: a missing working folder is checked before starting, and any start error after a successful lookup is `fail`, never `not-found`. Node's `spawn` raises `ENOENT` for a missing `cwd`, so `not-found` would otherwise lie (found by `CHAIN`).
- decision: the nested-run markers are set after the config's `env`, so a config can't switch the check off.
- constraint: no runtime dependency (`npm ls --omit=dev` empty). `yaml` is a devDependency used only by the suite. No `bin/lib/` file imports `lib.mjs` or `bin/agentsmyth.mjs` (RI1-modules).
- tradeoff: the reader refuses more than YAML accepts (anchors, tags, multi-line scalars, number keys), with 0 wrong reads. Over-refusal costs a person a rewrite; a wrong read would silently change a verdict.
- tradeoff: the human output shows the tail only under commands that didn't pass, so passing commands stay one line each.
- downstream — Review: (1) the plan's sequencing flaw: Phases 4 and 5 were gated on CLI checks that needed Phase 6, so their evidence is direct probes, with the CLI checks green at Phase 6; (2) the interim CI-wiring failures in Phases 2–6, closed at Phase 7; (3) the lockfile's root-version correction 1.0.1 → 1.1.1; (4) R8's refusal list against the brief, including that an unquoted `\` is refused, which makes Windows paths need quotes; (5) the latent quoted-`workspace_root` bug in all five root-resolution copies.
- downstream — Ship: the PR's `verify` job must be green on ubuntu, macos and windows before Ship passes (RI5, RI7, and T7 on Node 20).
- downstream — Reflect: follow-ups for the Notion page (R8 no shell), the quoted-`workspace_root` pattern read, WP-R31w pointing hooks at `bin/cli.mjs`, WP-R31x for the `env` and shell-syntax tightenings, and a plan-template note to gate each layer on checks that layer alone can pass.

## Blockers

none

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 - Tests first | complete | 2026-12-27 | Suite exits 1 with 79/80 failing; C14, E1, E2, E3 each fail; no production dependency. |
| Phase 2 - Entry point | complete, with recorded deviation | 2026-12-27 | R1 checks pass except routing (Phase 6). Two suites red only from the CI-wiring gap closed in Phase 7. |
| Phase 3 - YAML reader | complete | 2026-12-27 | All four R6 checks pass; 0 wrong reads over 304 texts. |
| Phase 7 - CI and docs | complete | 2026-12-27 | Workflows parse and carry the job; docs updated; all 18 suites exit 0. |
| Phase 8 - Evidence and close-out | complete | 2026-12-27 | Before/after recorded for C14, E1, E2, E3; build clean; dogfood verify exit 0; no dependencies. |
| Phase 6 - The verify command | complete | 2026-12-27 | 81/81, stable over four runs; one real bug (missing cwd read as not-found) found and fixed. |
| Phase 5 - Running one command | complete, with recorded deviation | 2026-12-27 | Library checks and Windows units pass; direct probe correct. CLI-level checks judged at Phase 6. |
| Phase 4 - Config: find, read, check | complete, with recorded deviation | 2026-12-27 | `loadConfig` probe correct on every scenario; drift 28/28; schema change leaves suites green apart from the CI-wiring gap. CLI-level checks judged at Phase 6. |
