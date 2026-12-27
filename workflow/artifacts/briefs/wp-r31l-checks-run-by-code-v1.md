---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: brief
status: ready-for-next-phase
created: 2026-12-27
updated: 2026-12-27
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - user-request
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
    reason: "task_class standard != trivial, and new_surface true (a new CLI command and a new bin/lib/ folder). Ran: every requirement mapped to a real surface (bin/agentsmyth.mjs, package.json bin and files, src/workflow/schemas/verification.schema.yaml, src/workflow/validators/lib.mjs, .github/workflows/ci.yml and release.yml, docs/release-checklist.md). Misalignments recorded in Spec Check (T5, T6, T7, T11)."
  - skill: architecture-decision-advisor
    decision: ran
    reason: "new_surface true and touches_contract true (package.json bin, a shipped schema, a new public command with an exit-code contract). Ran: the dispatcher shape, the second schema checker and the second root-resolution copy are recorded in Architecture Notes with rejected alternatives. The one choice that changes product behavior (how a command runs, answered: no shell) was escalated as Q1."
  - skill: constraint-conflict-scan
    decision: ran
    reason: "task_class standard != trivial. Ran: domain.yaml constraints and repo-profile.yaml paths.protected read this session. CLAUDE.md rule 4 (no runtime dependencies) shapes RI6; [safety-4] shapes RI8. No protected path is touched and no blocking conflict was found."
---

# WP-R31l — Checks run by code (agentsmyth verify) - Brief

## Source Links

- Notion WP-R31l — Checks run by code (agentsmyth verify): https://app.notion.com/p/443972bdebbb81c7b66acb5733936a46 (Status 🟡 Ready, Class Standard, Priority P1, Type Feature). R1–R15 below come from that page's Requirements and Verification sections.
- Notion WP-R31 — Walk-away loop: https://app.notion.com/p/426972bdebbb818489abf3827dd9ae3a — parent design, approved 2026-12-27. This piece covers its R20, R31, C14, E1, E2 and E3.
- Notion 2.0.0 — Major Release Work Plan: https://app.notion.com/p/3b7972bdebbb812bb443f70d32758433 — this is the first piece of stage 1 and needs nothing.
- Base: `origin/release/2.0.0` at `a334c2b` (equal to 1.1.1), fetched and checked this session. Branch `feat/wp-r31l-checks-run-by-code`. Nothing is taken from the dropped approval-key branches.
- `workflow/config/source-of-truth.yaml` names no provider, so Notion is where the requirements come from, not an authority over the repo. Repo artifacts win on conflict, per root `AGENTS.md` → Source Priority.

## Problem

In 1.1.1 the `commands` list in `workflow/config/verification.yaml` is read only by agents. No agentsmyth code runs it, so a chain whose tests fail still passes `agentsmyth check`. The walk-away loop (WP-R31) depends on code deciding pass or fail. This piece adds that: `agentsmyth verify` runs the repo's own commands and reports pass or fail with an exit code.

## Spec Check

Every trap the spec names was tried this session before this brief relies on it. The tries ran in a scratch directory and a throwaway worktree at `a334c2b`, which has since been removed. Findings T1–T15 are cited by ID below.

| ID | Spec claim | What the trial showed | Verdict |
|---|---|---|---|
| T1 | A four-line `bin/cli.mjs` works and all 17 suites still pass | Four-line dispatcher plus `package.json` `bin` change: `validate` and all 16 `:test` suites exit 0. `verify` reaches the stub. `help` and unknown commands still reach `bin/agentsmyth.mjs`. | holds |
| T2 | `lib.mjs`'s reader reads a comment after a value wrong | `a: 1 # note` gives `"1 # note"`. `command: npm test # run tests` keeps the comment in the command. | holds |
| T3 | With `commands:` twice, the reader drops the first list | It keeps only the second list and says nothing. The `yaml` package refuses the file: "Map keys must be unique". | holds |
| T4 | It reads 16 of 34 common forms wrong without saying so | The list of 34 forms is not in the repo, so the number can't be checked. My own list of 38 forms against `yaml` 2.9.1: 21 read wrong without a word, 5 refused, 12 the same. | direction holds; number not reproducible |
| T5 | (implied) The config can be checked against the schema with what exists | The only schema engine is `validateSchema` in `lib.mjs`. Importing `lib.mjs` in a repo whose `definitions_root` points nowhere prints "global definitions root not found" and **exits 1** before anything runs. E2 asks for exit 2 and a working `verify` in exactly that case. | **spec gap**: needs its own checker (A1) |
| T6 | Inside a commit hook, a suite that made a scratch repo ruined the commit | Holds for `git commit -a` (and `git commit <paths>`): git exports `GIT_INDEX_FILE` to the hook, the scratch repo writes into the real index, and both commits fail ("invalid object… Error building trees"). With a plain `git commit` after `git add`, the hook saw no `GIT_INDEX_FILE` and nothing broke. | holds, but only for `-a`/paths |
| T7 | Started from another `node --test`, a failing test exits 0 | `NODE_TEST_CONTEXT=child-v8 node --test fail.test.mjs` exits 0, and so does a nested run from inside a `node --test` file. Plain run exits 1. Tried on Node 24.11 only. | holds (Node 20 not tried) |
| T8 | Without `CI`, vitest and jest write a missing snapshot and pass | vitest 5.1.2: writes it and exits 0, but with `CI=true` it fails. jest 30.5.2: writes it and the suite passes, but with `CI=true` it fails with "New snapshot was not written". | holds |
| T9 | With several lines, `sh -e` stops at the first failing line, and without it only the last line counts | `sh -c 'false⏎echo x'` exits 0 and `sh -ec` exits 1. But `sh -e` does **not** stop on `false \| true` or `false && true`: both go on and exit 0. A single line `npm test \| tee log` passes whatever the tests do. | **overstated**: root cause of Q1 |
| T10 | At the limit the whole process group is killed, and whatever a finished command leaves running is ended too | A child started `detached` and killed by group catches `sleep &` and `nohup sleep &`. A process that calls `setsid()` (for example a daemonized server) leaves the group and **survives**. Windows has no process groups. | holds for ordinary children; limits in RI7 |
| T11 | CI runs the new suite on Linux, macOS and Windows | `ci.yml` today is one `ubuntu-latest` job on Node 20. `release.yml` is ubuntu only. | **spec gap**: needs a new job (RI5) |
| T12 | (implied) `pipefail` is a portable fix for T9 | `/bin/dash -ec 'set -o pipefail'` → "Illegal option -o pipefail", exit 2. macOS `/bin/sh` accepts it. Ubuntu's `/bin/sh` is dash. | input to Q1 |
| T14 | (from Q1) Every command agentsmyth writes or ships needs a shell | Every `command:` in tracked `verification.yaml` files, the setup template, and what `init` generates (`detectVerificationCommands`: `npm run <script>`, `make <target>`) is one program with plain arguments: `npm run validate`, `npm run violations:test`, `node --check src/index.js`, `node src/index.js`. None uses a pipe, `&&`, `$`, a redirect or several lines. | none needs one |
| T15 | (from Q1) Commands can run with no shell | Started directly with Node's `spawn` (no shell): a missing program fails with `ENOENT` before it runs, `npm --version` runs and exits 0, `node -e 'process.exit(3)'` gives exit 3. `\|`, `tee`, `log` passed without a shell arrive as plain arguments, so shell syntax must be refused rather than ignored. Windows not tried. | works on macOS |
| T13 | Relaxing the schema keeps everything green | Only `version`, `kind`, `commands` required, only `id`, `command` required in a command, the `env` `warn-until-1.2.0` marker removed, and `src/workflow/schemas/` added to `files`: build passes, all 17 suites exit 0, and `npm pack --dry-run` lists `src/workflow/schemas/verification.schema.yaml` and `bin/cli.mjs`. | holds |

More facts found on the way:

- The repo has 224 tracked `*.yaml`/`*.yml` files. The `yaml` package refuses 7 of them: four test fixtures with a duplicate key, one deliberately broken fixture, and **`workflow/artifacts/open-items.yaml` and `open-items-archive.yaml`**, which have a plain value containing `: `. `lib.mjs` silently reads 14 others differently from YAML, among them `.github/workflows/release.yml` and `src/workflow/schemas/migration.schema.yaml`. Fixing those is out of scope (WP-R31t removes the old reader), but it bounds R6's test.
- `git rev-parse --local-env-vars` lists 15 names, `GIT_INDEX_FILE`, `GIT_DIR` and `GIT_CONFIG_COUNT` among them. A hook also sees `GIT_AUTHOR_*`, `GIT_EDITOR` and `GIT_EXEC_PATH`. Those aren't on the list and are harmless to leave.
- Two comments in `bin/agentsmyth.mjs` (above `resolveValidator` and inside it) say `files` never ships `src/workflow/`. After R5 that is no longer literally true. The guard they explain still holds, because it tests for `src/workflow/validators/<file>`, which still never ships.
- This repo's `.githooks/pre-commit` calls `node ./bin/agentsmyth.mjs` directly, so `node ./bin/agentsmyth.mjs verify` would say "Unknown command". That's fine for this piece, since no hook calls verify until WP-R31w.

## Goals

- `agentsmyth verify` runs the repo's configured commands itself and answers pass or fail through its exit code, so an agent's word is never the evidence (parent R20).
- The loop's later pieces (WP-R31n, d, u) get two library functions, `runChecks` and `runCommand`, instead of each writing its own.
- The traps that make a failing suite look green (snapshots, git hook variables, nested `node --test`, multi-line commands, flaky tests, hangs) are handled by code and each one is locked by a test.

## Non-Goals

- Calling `verify` from the loop (WP-R31d) or from a commit (WP-R31w).
- The sandbox itself. `wrap` is only a hook point here (WP-R31d).
- Running one case's test, `case_command` (WP-R31n).
- `setup` in `verification.yaml` (WP-R31d, E12).
- Removing `lib.mjs`'s old reader, or fixing its 14 silent misreads (WP-R31t).
- Any approval-key, signed-approval or trust-check code.
- Changing what `agentsmyth check` does, beyond the schema it already reads (RI4).

## User Impact

A person or a loop can now run `agentsmyth verify` and get a real answer: exit 0, 1 or 2, one line per command, and the tail of anything that failed. `--json` gives the same answer to code. A 1.1.1-style `verification.yaml` keeps working, because only `version`, `kind` and `commands` stay required. The one tightening: an `env` value that isn't text (`PORT: 8080`) was a warning and becomes an error for both `verify` and `agentsmyth check`. This is a major release, so that is allowed, and it is written down (RI4). A second tightening comes from Q1: a command written with shell syntax (a pipe, `&&`, `$VAR`, a redirect, several lines) is refused with exit 2 and a message that says which field to use instead. Nothing agentsmyth itself writes or ships uses shell syntax (T14).

## Success Metrics

- A chain that passes `agentsmyth check` while its tests fail gets exit 1 from `agentsmyth verify`.
- C14, E1, E2 and E3 each have a test in `test/run-verify-tests.mjs` that fails on `a334c2b` and passes after Build.
- `npm run verify:test` passes on Linux, macOS and Windows in CI.
- `package.json` still has no `dependencies` key, and all 17 existing suites still pass.

## Requirements

R1–R15 come from the Notion page. RI1–RI9 come from the trials above and from repo, config, release and safety sources. Each has its acceptance criteria in the Requirement Manifest below.

## Constraints

- **CLAUDE.md rule 4 / parent R31**: no runtime dependency, and Node 20 or newer. The YAML reader and the schema checker are written by hand. `yaml` may enter only as a devDependency, for tests.
- **CLAUDE.md rules 1–2**: the schema is source under `src/workflow/schemas/`. Changing it requires `npm run build`, which refreshes `dist/workflow-bundle.md` and `workflow/schemas/`.
- **`bin/agentsmyth.mjs` stays as it is**, apart from the help line and the two comment corrections in A6. Its top-level side effects (it reads `process.argv[2]` and acts on import) are why the dispatcher imports it rather than calling into it.
- **`lib.mjs` must not be imported by `verify`** (T5). The same goes for anything that imports it.
- **[safety-1]/[safety-4]** (`domain.yaml`): `verify` never prints `env` values from the config. Command output is shown as the command printed it, which is the person's own terminal and not a lifecycle artifact.
- **`repo-profile.yaml` branch policy**: work is on `feat/wp-r31l-checks-run-by-code`, not `main` and not `release/2.0.0`.
- **`release.yaml` / CLAUDE.md rule 8**: no commit, push or pull request without the user asking.

## Risks

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| The new reader accepts a form YAML reads differently | medium | high: a command or `required` flag read wrong silently changes pass/fail | R6's test against `yaml` over all 224 repo files and the forms list. Anything not proven equal is refused with its line. | Build |
| Windows behaves differently (no process groups) | high | medium: E1 tests fail only on Windows CI | RI7 names each difference, and the CI job (RI5) runs the suite there | Build |
| A person's existing config uses shell syntax and is now refused (Q1) | medium | low: exit 2 with a message naming the field to use, and nothing runs | The message (A3) and the CHANGELOG entry (RI4). Nothing agentsmyth writes or ships is affected (T14). | Build |
| `.cmd` start on Windows is wrong or unsafe | medium | medium: npm-based checks fail only on Windows | RI7: own `PATH`/`PATHEXT` lookup, quoted `cmd.exe` start, extra characters refused, proven on Windows CI | Build |
| A daemon started by a command calls `setsid()` and survives cleanup (T10) | low | low: a stray process, not a wrong verdict | Recorded as a known limit. The test covers ordinary children. | Plan |
| Tightening `env` breaks `agentsmyth check` for a 1.1.1 repo with a non-text `env` value | low | medium | CHANGELOG entry and release-checklist update (RI4). The upgrade path itself is WP-R31x. | Ship |
| Second copies (reader, schema checker, root resolution) drift from the first | medium | medium | Root resolution joins the existing drift test (RI2). The reader and checker replace the old ones in WP-R31t. | Plan |
| A command's output contains a secret and is shown in the tail | medium | medium | Out of this piece's control. Nothing is written to an artifact here, and RI8 keeps `env` values out. | WP-R31u |

## Open Questions

- Q1 (blocking): how does a command run, so that no failure is lost? **Answered 2026-12-27 by the user: with no shell at all.** An earlier answer on the same day (`bash -eo pipefail`) was withdrawn by the user as a patch. Details under Questions For User.

## Requirement Manifest

### Explicit (R)

- **R1** — New entry file `bin/cli.mjs`. It sends `verify` (and later 2.0.0 commands) to its own file in `bin/lib/`, and everything else to `bin/agentsmyth.mjs`. `package.json` `bin` points at `bin/cli.mjs`.
  - Acceptance: `bin/cli.mjs` routes `verify` to `bin/lib/verify.mjs` and every other argument, none included, to `bin/agentsmyth.mjs` with `process.argv` untouched. `agentsmyth help` lists `verify`. `bin/agentsmyth.mjs`'s diff is the help line plus A6's comment edits and nothing else. All 17 existing suites pass (T1).
- **R2** — Command `agentsmyth verify [--json]` in `bin/lib/verify.mjs`, exporting `runChecks(dir, { wrap })` for the loop. `wrap` puts each command in a sandbox and is only passed through here.
  - Acceptance: `runChecks` returns the same `{ ok, results }` object that `--json` prints, takes the repo directory as an argument rather than reading `process.cwd()`, and passes `wrap` to every `runCommand` call. A test passes a `wrap` that rewrites the command and sees the change take effect.
- **R3** — `bin/lib/command.mjs` exports `runCommand(line, { cwd, env, seconds, wrap })`, used by this piece and later by WP-R31n, d and u.
  - Acceptance: `runCommand` returns at least `{ status, code, seconds, tail }`, where `status` is one of `pass`, `fail`, `timeout`, `not-found`. Every rule in R8–R10 is enforced inside `runCommand`, not in `verify.mjs`, so later callers get them too.
- **R4** — Config location: below the git top level, or below `workspace_root` when `repository.mode` is `polyrepo-member`. A command's `cwd` starts at the git top level either way.
  - Acceptance: in a single repo, `verify` run from a subdirectory finds `workflow/config/verification.yaml` at the top level and runs `cwd: .` there. In a polyrepo-member fixture the config is read from `workspace_root` and `cwd: .` is the member's git top level. `verify` never bootstraps a config the way `check` does.
- **R5** — Schema: checked against `src/workflow/schemas/verification.schema.yaml`, which is added to `package.json` `files`. Only `version`, `kind` and `commands` stay required, and in a command only `id` and `command`. `cwd` defaults to `.` and `required` to true. `phases` and `covers` stay valid and are ignored. A non-text `env` value, a repeated `id`, an absolute `cwd`, and a list without a required command are each an error. Closes the `verification.yaml` half of OI-67.
  - Acceptance: the schema's `required` lists are exactly as above, and the `x_enforcement: warn-until-1.2.0` line is gone. Each of the four errors gives exit 2 and names the offending key, `id` or path. A misspelt key (for example `comand`) gives exit 2 and names it. `npm pack --dry-run` lists the schema file (T13).
- **R6** — `bin/lib/yaml.mjs`: a new small reader written by hand, not a copy of `lib.mjs`'s. It reads a form as YAML does, or refuses it and names the line.
  - Acceptance: the test reads every git-tracked `*.yaml`/`*.yml` file in the repo (224 today) and a forms list of at least 34 forms (A2) with both the new reader and the `yaml` package. For each one the value is identical, or the new reader throws an error naming the line. Duplicate keys (T3), a comment after a value (T2) and every file the `yaml` package refuses are refused.
- **R7** — Running: in file order. `required: true` decides the result. `required: false` runs and is shown but never fails it. A failure doesn't stop the commands after it.
  - Acceptance: a three-command config where the first fails, the second is optional and failing, and the third passes, runs all three in order. It exits 1 because of the first, and lists the second as failed but optional.
- **R8** — No shell (replaces the page's "each goes through the shell" and "`sh -e`", by Q1): each command is one program and its arguments. `verify` splits the `command` text into words, finds the program on `PATH`, and starts it directly. The verdict is that program's own exit code. Anything a shell would treat specially outside quotes is refused with exit 2 before anything runs: `|`, `&`, `;`, `<`, `>`, `(`, `)`, `$`, a backtick, `*`, `?`, `[`, `~` at a word's start, a `NAME=value` first word, a backslash, and a line break. The message names the `id`, quotes the character, and points at the field that does the job (`env`, `cwd`, or a separate entry in `commands`). Words follow the usual quoting: single quotes keep everything literal, and double quotes keep everything except `\"` and `\\`. The same rules hold on every system.
  - Acceptance: `npm test | tee log`, `cd x && npm test`, `FOO=1 npm test`, `echo $HOME`, `npm test > out`, `node --test test/*.mjs` and a two-line command are each refused with exit 2, the `id` and the character named, and no process started (a counter file proves it). `node -e "process.exit(3)"` gives `fail` with code 3. `node -e 'console.log("a|b")'` runs, because the `|` is quoted. A shell is never started: a test puts a fake `sh`, `bash` and `cmd` first on `PATH`, each of which writes a marker, and no marker appears.
- **R9** — Environment: the command gets the config's `env`, a closed stdin, and `CI=true` unless `CI` is already set. It does not get git's own variables (`git rev-parse --local-env-vars`) or `NODE_TEST_CONTEXT`.
  - Acceptance: the tests reproduce T6 (a hook doing `git commit -a` that runs a scratch-repo suite through `verify`, and the real commit succeeds), T7 (a nested `node --test` failure gives `fail`) and T8 (a missing snapshot gives `fail`, using a small script that fails unless `CI` is set, so no test framework is installed). A command reading stdin gets EOF at once.
- **R10** — Time: `timeout_seconds`, or 1,800 seconds when none is set. At the limit the whole process group is killed. Whatever a finished command leaves running is ended too. Ctrl-C ends everything and exits 130.
  - Acceptance (E1): `sleep` with `timeout_seconds: 1` gives `timeout` and leaves no child process. The same holds after a SIGINT sent to `verify` (exit 130) and after a command that exits leaving a background server running. Each is checked by process ID after the run.
- **R11** — Unsteady (C14): a failing command runs once more on the same files. If it passes then, it is `unsteady`, counts as a pass and is named. A timeout or a missing command isn't tried again.
  - Acceptance: a test that fails the first time and passes the second gives `unsteady` and exit 0. One that fails twice gives `fail` and exit 1. A timeout or not-found command runs exactly once, checked by a counter file. `not-found` means the program couldn't be started (`ENOENT` from `spawn`, or no match on `PATH`), never a guess from an exit code.
- **R12** — `agentsmyth verify` run as one of its own commands, for the same repo, is refused.
  - Acceptance: a config whose command is `agentsmyth verify` (through `node bin/cli.mjs`) does not recurse. The inner run is refused with the message in A4 and the outer run reports that command as `fail`, exit 1. A nested `verify` for a *different* repo still runs.
- **R13** — Contract: exit 0 when every required command passed or was unsteady, exit 1 when a required command failed, timed out or wasn't found, and exit 2 when nothing could be judged (config missing, broken or without a required command). The `--json` shape, the `status` values, the human output and the copy are as on the Notion page.
  - Acceptance: `--json` prints exactly `{ ok, results: [{ id, required, status, seconds, tail }] }`. On exit 2 `results` is `[]` and `error` holds the message. `tail` is the last 60 lines of both streams in the order they were written. Without `--json` it prints one line per command and the tail under each failure. The two copy lines from the page appear byte for byte, and A3 gives the copy the page lacks.
- **R14** — Verification suite `test/run-verify-tests.mjs`, run as `npm run verify:test` and added to `ci.yml` and `release.yml`, with every check on the Notion page, each in a scratch repo.
  - Acceptance: the suite contains C14, E1, E2 (including "works when `definitions_root` points nowhere", T5), E3 (both messages), the reader comparison (R6), one test each for snapshot, commit hook, nested `node --test`, verify-inside-verify, and the refusals in R8 (which replace the page's "failing first line" test, since several lines are refused), the "passes `check`, fails `verify`" chain, and the `npm pack` → install in an empty repo → `verify` and `help` check.
- **R15** — Acceptance on the page: C14, E1, E2 and E3 each have a test that failed before. All existing suites pass, and `package.json` still has no dependencies.
  - Acceptance: Test records each of those four tests failing on `a334c2b` (or on the branch with the feature removed) and passing after, with output. All 17 existing suites exit 0. `package.json` has no `dependencies` key.

### Implicit (RI)

- **RI1** (compatibility, from T5) — `verify` and everything it imports never import `src/workflow/validators/lib.mjs`. The schema is checked by a small checker in `bin/lib/` (A1).
  - Acceptance: a test runs `verify` in a repo whose `definitions_root` points at a missing directory and gets the normal result (0/1/2), never the "global definitions root not found" exit 1. A static check in the suite fails if any `bin/lib/*.mjs` imports `lib.mjs`.
- **RI2** (repo contract) — Root resolution in `verify` is another copy of `resolveExistingRepoRoot`, since `bin/agentsmyth.mjs` can't be imported. It joins the copies that `test/run-root-resolution-drift-tests.mjs` keeps in step.
  - Acceptance: the drift test covers `bin/lib/` and fails if its result differs from `lib.mjs` or `bin/agentsmyth.mjs` in any existing scenario.
- **RI3** (generated output) — The schema change is source under `src/workflow/`, so `npm run build` runs and its outputs (`dist/workflow-bundle.md`, `workflow/schemas/`) are current. `npm run validate` passes.
  - Acceptance: after Build, `npm run build` produces no further diff, and `npm run validate`, `violations:test` and `conformance:test` pass.
- **RI4** (compatibility, release) — Removing the `env` marker also makes `agentsmyth check` (via `check-config.mjs`) reject a non-text `env` value. `docs/release-checklist.md`'s deprecation table says six `warn-until-1.2.0` markers, one of them in `verification.schema.yaml`.
  - Acceptance: the checklist table says five and no longer names `verification.schema.yaml`. A CHANGELOG entry for 2.0.0 (unreleased) names `verify`, the `env` tightening, the refusal of shell syntax (R8), and A9's known limit. WP-R31x's page is told about the tightening through Reflect, not by editing Notion here.
- **RI5** (verification, from T11) — `ci.yml` gains a job that runs `npm run verify:test` on `ubuntu-latest`, `macos-latest` and `windows-latest` with Node 20. `release.yml`'s Verify step gains the same line. The existing suites stay on the current ubuntu job.
  - Acceptance: both workflow files carry the new step. The pull request's CI shows the job green on all three systems before Ship.
- **RI6** (dependencies) — `yaml` enters as a devDependency, used only by `test/run-verify-tests.mjs`. `package-lock.json` changes with it.
  - Acceptance: `package.json` gains `yaml` under `devDependencies` only. No file under `bin/` imports it. `npm pack` output doesn't contain it.
- **RI7** (Windows, from T10 and Q1) — With no shell, Windows differs in two places. (a) Finding the program: `verify` searches `PATH` with `PATHEXT` itself. As far as recalled, not tried here, current Node refuses to start a `.cmd` or `.bat` file (such as `npm.cmd`) without a shell, so those are started through `cmd.exe /d /s /c` with every argument quoted. That is safe only because R8 has already refused the special characters, and on Windows `%`, `^` and `!` are refused too for `.cmd`/`.bat` targets. (b) Ending a tree: there are no process groups, so a timed-out or leftover tree is ended with `taskkill /T /F`.
  - Acceptance: on the Windows CI job, `npm --version` through `verify` gives `pass`, a missing program gives `not-found`, and the E1 tests pass. A test checks that `%` in an argument to a `.cmd` target is refused. Where a POSIX-only test can't apply (a process group), it is skipped there by name with the reason, never silently.
- **RI8** (safety) — `verify` never prints the values of `env` from the config, in either output mode, including in error messages about them.
  - Acceptance: a test with `env: { TOKEN: "s3cret-value" }` and a non-text sibling value checks that neither output mode contains `s3cret-value`.
- **RI9** (docs) — The new command and files appear where this repo orients people: the CLAUDE.md fast map, `docs/knowledge-map/repo-mental-map.md`, and `agentsmyth help`.
  - Acceptance: each names `bin/cli.mjs`, `bin/lib/` and `agentsmyth verify` in one line, with no claim beyond what this piece ships.

### Assumptions (A)

- **A1** — The schema is checked by a new `bin/lib/schema.mjs` that supports exactly the keywords `verification.schema.yaml` uses (`type`, `const`, `enum`, `required`, `properties`, `additionalProperties`, `items`, `uniqueItems`, `minimum`, `minItems`, `$ref` to `$defs`) and **refuses** any keyword it doesn't know, so it can never ignore a rule silently. Safe to proceed: the spec says "checked against the schema" and T5 rules out the only existing engine. The rejected alternative is hand-written checks with no schema, which would drift from the file the agents read.
- **A2** — The forms list behind "16 of 34" isn't in the repo (T4). The test carries its own list of at least 34 forms as a fixture, starting from the 38 tried in T4. The "16 of 34" figure is not repeated anywhere.
- **A3** — Copy the page doesn't give, in the page's style:
  - No config: `agentsmyth: workflow/config/verification.yaml not found. Run "agentsmyth init" first.`
  - No required command: `agentsmyth: no required command to run. Set "required: true" on a command in workflow/config/verification.yaml.`
  - Shell syntax (R8): `agentsmyth: command "<id>" uses "<char>", which needs a shell. agentsmyth runs one program per command: use "env" for variables, "cwd" for folders, and one entry in "commands" per step.` For a pipe or redirect into a log, it adds: `agentsmyth keeps the output itself.`
  - Verify inside verify: `agentsmyth: verify is already running for this repo; command "<id>" can't run it again.`
  - Repeated id, absolute cwd and non-text env use the page's broken-config line, with the schema-style message naming the id or key.
- **A4** — Verify inside verify is detected at run time through an environment marker carrying the resolved repo root, not by matching the command text. The inner run exits 2, so the outer run sees an ordinary failing command. Matching text would miss `npm run verify`, which calls it indirectly.
- **A5** — Withdrawn by Q1. It guessed `not-found` from exit 127 or 9009. With no shell, a missing program is known exactly before it runs (T15), and R11 says so.
- **A6** — The two comments in `bin/agentsmyth.mjs` saying `files` never ships `src/workflow/` are corrected to "never ships `src/workflow/validators/`". They are comment-only edits, made so the file stops stating something false. If you'd rather keep the file untouched apart from the help line, Build leaves them.
- **A7** — "Every YAML text in this repo" means git-tracked `*.yaml`/`*.yml` files. YAML frontmatter inside Markdown is excluded, because `verify` never reads it.
- **A8** — "Both streams in order" is done by giving the child one shared file descriptor for stdout and stderr, so the order is the order of writing. Two pipes merged afterwards can't promise that.
- **A9** — A repo whose own script pipes (for example `"test": "vitest | tee log"` in `package.json`) is not caught. `npm` runs that script through its own shell and reports its exit code. `verify` judges the program named in the config and can't make another program report its result honestly. This is written down as a known limit in the CHANGELOG entry (RI4), not worked around.

### Open Questions (Q)

- **Q1** — How does a command run, so that no failure is lost?
  - Owner: user. Blocking: yes.
  - **ANSWERED 2026-12-27 by the user: no shell. Each command is one program and its arguments, judged by that program's exit code, and shell syntax is refused.** The user first answered `bash -eo pipefail` when bash exists, otherwise `sh -e`, then withdrew that as a patch and asked for the proper solution. Consequence: R8 is rewritten, R11 defines `not-found` exactly, R14's "failing first line" test becomes the R8 refusal tests, RI7 is rewritten, A5 is withdrawn, and A3 and A9 are replaced.

### Requirement Classification

Written at stage 2, before research. This is single-agent mode, so `## Council Log` is left out. This part stays because the Think Exit Gate needs a classification for every active R and RI.

| Manifest ID | Question bucket | Evidence classes |
|---|---|---|
| R1, RI9 | Does a dispatcher in front of the old CLI keep every existing behavior? | trial, repo |
| R2, R3, R7, R13 | What do the loop's later pieces need from the runner, and what is the contract? | repo |
| R4, RI2 | Where does the config live, and how is the root found today? | repo |
| R5, RI1, RI3, RI4 | What does the schema require today, who else reads it, and can it be checked without `lib.mjs`? | repo, trial |
| R6 | How wrong is the current reader, and what does YAML really say? | trial |
| R8, R9, R10, R11, R12, RI7 | Do the named traps (shell, env, snapshots, hooks, nested tests, process groups) really behave as the page says? | trial |
| R14, R15, RI5, RI6 | Where do the tests run, and what can the repo add without a runtime dependency? | repo |
| RI8 | Which output could carry a secret? | repo |

## Questions For User

**Q1 — How a command runs. BLOCKING. ANSWERED: no shell.**

The page says each command "goes through the shell", and that `sh -e` stops a multi-line one at its first failing line. T9 shows the shell loses failures: a pipe reports only its last program (`npm test | tee log` passes with failing tests), `&&` ignores a failure on its left, and `|| true` hides everything. T12 shows each shell does this differently (dash, macOS `sh`, bash, `cmd.exe`). Every fix at the shell layer (`-e`, `pipefail`, choosing bash) only changes which failures are lost. `pipefail` also adds a new false failure: `yes | head -1` exits 141 under it (trial, this session).

- First answer, withdrawn by the user as a patch: `bash -eo pipefail` when bash exists, otherwise `sh -e`.
- **Final answer, the recommendation: no shell.** Each command is one program and its arguments, started directly, and the verdict is that program's exit code, so nothing in between can combine or lose one. Every reason people write shell syntax in a check is already covered by a field `verify` has. `tee log` and `| tail` are covered by the kept output, `cd x &&` by `cwd`, `FOO=1` by `env`, and `a && b` or several lines by separate entries in `commands`, each judged on its own. Shell syntax is refused with a message saying which field to use.
- Evidence: T9, T12 (the shell loses failures, and differently per shell), T14 (nothing agentsmyth writes or ships needs a shell), T15 (direct start works, and detects a missing program exactly).
- Cost: a config that used shell syntax stops working with a clear exit-2 message. That is allowed in a major release. Windows needs its own program lookup and a quoted `cmd.exe` start for `.cmd` files (RI7). It is unproven until Windows CI runs.

## Architecture Notes

- role: Architect
- decision: **dispatcher, not a rewrite.** `bin/cli.mjs` imports `bin/agentsmyth.mjs` for every non-2.0.0 command, because that file acts on import (top-level `process.argv[2]` dispatch). Proven in T1. Rejected alternatives: moving `verify` into `bin/agentsmyth.mjs`, which grows a 3,850-line file the 2.0.0 plan is moving away from, and refactoring it into importable functions, which is large and out of scope.
- decision: **second reader, second schema checker, fourth root-resolution copy.** All three exist because importing `lib.mjs` is unsafe (T5) and `bin/agentsmyth.mjs` can't be imported. The reader and checker are meant to replace the old ones in WP-R31t. The root copy joins the drift test (RI2). Rejected alternative: make `lib.mjs` importable without side effects. It touches every validator's start-up, and WP-R31t already owns that file's future.
- decision: **no shell (Q1, user).** A command is one program and its arguments, started directly, and judged by its own exit code. Shell syntax is refused. Rejected: `sh -e` alone (loses pipe and `&&` failures, T9); a guarded `pipefail` in `sh` (dash refuses it, T12); `bash -eo pipefail` (still loses `&&` failures, adds exit-141 false failures, and differs per system). All three keep a layer that combines exit codes. Removing that layer is the fix. It also gives WP-R31d's sandbox a program and its arguments to wrap, which is what sandbox tools take, and gives WP-R31n's `case_command` the same word rules after its `{file}`/`{case}` are filled in.
- decision: **all run rules live in `runCommand`.** Env cleaning, `CI`, stdin, timeouts, group kill, not-found detection and the shared output descriptor go in `bin/lib/command.mjs`, so WP-R31n/d/u can't skip them by calling it.
- constraint: zero runtime dependencies and Node ≥ 20 (parent R31). `yaml` as a devDependency only. `lib.mjs` must not be imported (T5).
- constraint: the schema file is shared with 1.1.1's `check-config.mjs`, so loosening `required` and dropping the `env` marker change `agentsmyth check` too. T13 shows the existing suites don't notice. RI4 covers the people who will.
- tradeoff: the default timeout is 1,800 seconds as the page says. That is long for a hung test, but a real suite can take that long, and E1 only needs a configurable limit.
- tradeoff: `unsteady` counts as a pass (C14). A flaky test can hide a real intermittent bug, but it is named in the output, and later in the report (WP-R31u).
- assumption: A1–A9 must be preserved by Plan or explicitly overturned with the user.
- downstream — Plan: one package (the page says so). Plan must name the files: `bin/cli.mjs`, `bin/lib/{verify,command,yaml,schema}.mjs`, `src/workflow/schemas/verification.schema.yaml`, `package.json`, `package-lock.json`, `bin/agentsmyth.mjs` (help line + A6), `test/run-verify-tests.mjs`, `test/run-root-resolution-drift-tests.mjs`, a forms fixture, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `docs/release-checklist.md`, `CHANGELOG.md`, `CLAUDE.md`, `docs/knowledge-map/repo-mental-map.md`, plus generated outputs.
- downstream — Build: write the failing tests first and record them failing (R15). Windows can't be tried on this machine, so its first proof is CI (RI5, RI7).
- downstream — Test/Ship: the three-OS CI job must be green on the pull request. Ship doesn't open a pull request unless asked.
- downstream — later pieces: WP-R31w points this repo's `.githooks/pre-commit` and the consumer hook at `bin/cli.mjs` before calling `verify`. WP-R31x handles the `env` tightening on upgrade. WP-R31t removes `lib.mjs`'s reader and the `x_enforcement` mechanism's last verification use.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words (verbatim, this turn): "Brief is approved"
- Approved: 2026-12-27, after the user answered Q1 twice. The first answer (`bash -eo pipefail`) was withdrawn as a patch, and the final answer is no shell. The approval covers the brief as it stands after R8, R11, R14, RI7, A3, A5 and A9 were rewritten for that answer.

## Exit Gate

- [x] Every active R and RI has acceptance criteria: 15 R and 9 RI.
- [x] Blocking Q IDs appear in orchestration.blockers: Q1 was listed until the user answered it on 2026-12-27 (no shell); none remain.
- [x] User approved or waiver recorded: approved 2026-12-27, verbatim words in `## Checkpoint Approval`.
- [x] `skill_trigger_log` records all three mandated skills with decision and reason.
- [x] Every active R and RI has a Requirement Classification entry naming at least one evidence class.
- [x] Every Q carried a recommendation resting on non-`recall` evidence: Q1's final answer rests on T9, T12, T14 and T15 (trial and repo), and is answered.
- [x] Single-agent mode recorded in frontmatter `council.mode`. `## Council Log` is left out, as the output schema says.
