---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: review
status: ready-for-next-phase
created: 2026-12-27
updated: 2026-12-27
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9]
upstream:
  - workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/plans/wp-r31l-checks-run-by-code-v1.md
  - workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R31l — Checks run by code (agentsmyth verify) - Review

## Findings

Six found, all six resolved in a fix pass the user approved ("Yes") and re-verified. Each rests on a probe run during Review against commit `91b1cab`, except F3, whose evidence is recall and says so. The resolution and its evidence follow each finding; the full record is in the task artifact under "Review fix pass".

Pre-fix proof: with the fixes stashed, exactly the five new checks that test `bin/lib/` failed (`R3-cwd-is-file`, `R11-not-executable`, `R10-limit-too-long`, `R10-library-limit`, `E1-ctrl-c`). After the fixes the suite passes 87/87, and `validate` and all 16 existing suites exit 0.

- **F1 — P2 — `bin/lib/command.mjs` (`runCommand`'s timer) — R10.** A `timeout_seconds` above 2,147,483 (about 24.8 days) overflows Node's 32-bit timer. Node prints `TimeoutOverflowWarning … Timeout duration was set to 1`, and the command is reported as `timeout` at once. Probe: `seconds: 3000000` on a command that sleeps 300 ms gave `{"status":"timeout"}` after 9 ms. The schema allows any integer ≥ 1, so a person who writes a generous limit gets a wrong verdict, which is the one thing `verify` exists to prevent.
  - Fix: clamp the delay to 2,147,483,647 ms in `runCommand`, and add `maximum: 2147483` to `timeout_seconds` in `verification.schema.yaml` so the limit is visible. Add a check that a limit of 3,000,000 doesn't time out a short command.
  - **Resolved.** Both done; `schema.mjs` supports `maximum`. Checks `R10-limit-too-long` (config 3,000,000 → exit 2 naming `timeout_seconds`), `R10-longest-limit` (2,147,483 → pass) and `R10-library-limit` (`runCommand` with 3,000,000 → pass) pass. The first and third failed before the fix.

- **F2 — P2 — `test/run-verify-tests.mjs` — RI7, RI5.** No check runs `npm` (or any `.cmd`/`.bat` program) through `verify`. RI7's acceptance names `npm --version` through `verify` on the Windows job. As written, the Windows CI job would go green without starting the `cmd.exe /d /s /c` route even once: every config in the suite runs `node`, which is an `.exe`. The route is covered only by platform-injected units that build arguments without running them. (`PACK-install` runs `npm` itself, from the harness with `shell: true`, not through `verify`.)
  - Fix: add a check on every system with a command `npm --version`, expecting `pass` and a version in `tail`. On Windows that exercises the `.cmd` route for real. Elsewhere it shows `npm` is found on `PATH` with no shell.
  - **Resolved (proof pending on Windows CI).** `RI7-npm-through-verify` added and passing on macOS. Its Windows result is the RI7 evidence Ship needs.

- **F3 — P2 — `test/run-verify-tests.mjs` (`R4-subdirectory`) — R4, RI5. Evidence: recall, unverified here.** The check compares `realpathSync(<cwd the child wrote>)` with `dir = realpathSync(mkdtemp(...))`. On GitHub's Windows runners the temp folder is, as recalled, an 8.3 short path (`C:\Users\RUNNER~1\...`). The JS `realpathSync` doesn't expand it, while the command's cwd comes from `git rev-parse --show-toplevel`, which gives the long name. The two strings would differ and the check would fail on Windows only, blocking Ship's three-system requirement for a reason unrelated to `verify`.
  - Fix: compare with `realpathSync.native` on both sides (it expands short names), or compare via `fs.statSync(…).ino`. Cheap either way. The Windows CI run is the proof.
  - **Resolved (proof pending on Windows CI).** `R4-subdirectory` now compares `realpathSync.native` of both sides; passes on macOS.

- **F4 — P3 — `bin/lib/command.mjs` (`findProgram`/`defaultExists`) — R11, E2.** A program that exists but isn't executable (`./noexec.sh` with mode 644) is reported as `not-found`: `"./noexec.sh" was not found.` E2 is about a *missing* program. This one is present, so the message sends the person looking for the wrong thing, and `not-found` also skips the retry.
  - Fix: on POSIX, look a program up by existence, then report a found-but-not-executable one as `fail` with `agentsmyth: "./noexec.sh" is not executable.`
  - **Resolved.** A path naming a file that can't be run is `fail` with that message (PATH lookup still skips non-executable files, as a shell does). `R11-not-executable` passes; it failed before (`not-found`).

- **F5 — P3 — `bin/lib/command.mjs` (`runCommand`'s cwd check) — R3.** A `cwd` that names a file is reported as `the working folder "…/afile" does not exist.` It exists; it isn't a folder.
  - Fix: tell the two apart (`does not exist` vs `is not a folder`).
  - **Resolved.** `R3-cwd-is-file` passes; it failed before.

- **F6 — P3 — `bin/lib/command.mjs`, `test/run-verify-tests.mjs` — R10, R14.** Two temp-folder leaks.
  - On Ctrl-C, `main`'s handler calls `endAll()` and exits, so the running command's `agentsmyth-run-*` output folder is never removed. Probe: `agentsmyth-run-*` count went 6 → 7 across one SIGINT'd run, and the 6 were left by the suite's `E1-ctrl-c` over earlier runs.
  - The suite's `scratch-suite.mjs` leaves an `am-verify-inner-*` git repo each run (6 present).
  - Fix: record each run's output folder in `live` and remove it in `endAll()`. Have `scratch-suite.mjs` remove its folder before exiting.
  - **Resolved.** Both done. `E1-ctrl-c` now runs `verify` with its own `TMPDIR` and asserts no `agentsmyth-run-*` folder is left: it failed before ("output folders left 1"). `R9-commit-hook` asserts the same for `am-verify-inner-*`. A full suite run leaves the temp-folder count unchanged (13 → 13).

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | — |
| P1 | 0 | 0 | — | — |
| P2 | 0 | 3 | F1, F2, F3 | resolved; F2 and F3 await the Windows CI run as proof |
| P3 | 0 | 3 | F4, F5, F6 | resolved and re-verified |

## Requirement Coverage

| Manifest ID | Evidence | Status | Notes |
|---|---|---|---|
| R1 | `R1-help`, `R1-bin`, `R1-old-commands`, `R1-routes-verify` pass; `git diff --numstat a334c2b -- bin/agentsmyth.mjs` = `3 2` | covered | Help line plus the two approved A6 comments |
| R2 | `R2-runChecks`, `R2-wrap` pass | covered | |
| R3 | `R3-contract-*`, `R3-refused`, `R3-missing-cwd` pass | covered | F5 is message wording only |
| R4 | `R4-subdirectory`, `R4-polyrepo-member` pass on macOS | covered | F3 is a likely Windows-only false failure in the check, not in `verify` |
| R5 | `R5-*` (8 checks), `npm pack --dry-run` lists the schema | covered | |
| R6 | `R6-*` (4 checks); 285 identical, 19 refused with a line, 0 wrong over 80 forms and 224 files | covered | |
| R7 | `R7-order`, `R7-optional-only-fails` pass | covered | |
| R8 | 11 `R8-refuse-*`, `R8-refuse-lines`, `R8-quoted-is-text`, `R8-words`, `R8-no-shell` pass | covered | `#` at a word start is also refused, beyond the brief's list; consistent with "anything a shell would treat specially" |
| R9 | `R9-*` (8 checks) pass on Node 24.11 | partial | Node 20 (the engines floor, T7) unproven until the CI job; residual risk |
| R10 | `E1-timeout`, `E1-leftover`, `E1-ctrl-c`, `R10-defaults`, `R10-limit-too-long`, `R10-longest-limit`, `R10-library-limit` pass | covered | F1 resolved |
| R11 | `C14-unsteady`, `C14-fails-twice`, `E2-not-found` pass | covered | F4 is classification wording for a non-executable program |
| R12 | `R12-same-repo`, `R12-other-repo` pass | covered | |
| R13 | `R13-json-shape`, `R13-tail`, `R13-human`, E3 copy checks pass | covered | |
| R14 | `npm run verify:test` 87/87 after the fix pass | covered | F6 resolved |
| R15 | Task artifact quotes C14/E1/E2/E3 failing at Phase 1 and passing at Phase 8 | covered | |
| RI1 | `RI1-modules`, `RI1-schema-*`, `E2-definitions-root-nowhere*` pass | covered | |
| RI2 | `npm run root-resolution:test` 28/28 incl. `*-verify-config` | covered | |
| RI3 | `npm run build` leaves `git status` unchanged; validate/violations/conformance pass | covered | |
| RI4 | `docs/release-checklist.md` row reads 5; CHANGELOG 2.0.0 entry present | covered | |
| RI5 | `ci.yml` `verify` job (3 systems, Node 20) and `release.yml` line present and parse | partial | Not yet run (Ship-owned); F2 and F3, which would have weakened or broken it, are resolved |
| RI6 | `npm ls --omit=dev --all` empty; no `dependencies` key | covered | Lockfile also corrected its own stale root version 1.0.1 → 1.1.1 |
| RI7 | Six platform-injected units and `RI7-npm-through-verify` pass on macOS | partial | The real `.cmd` route now has a check (F2 resolved) but has not yet run on Windows; residual risk until the CI job |
| RI8 | `RI8-env-in-error`, `RI8-env-in-run` pass | covered | |
| RI9 | CLAUDE.md, knowledge map and `help` name `agentsmyth verify` | covered | |

## Architecture Notes

- role: Staff Reviewer
- decision: single-agent mode (task class Standard, so councils don't apply). The object under review is the diff `a334c2b..91b1cab`, read file by file and probed, not the task artifact's account of it. The reviewer is also the builder, which is why every finding below rests on a probe run during Review rather than on reading.
- decision: F1–F3 are P2, not P1. None breaks a requirement on the systems tested. Each either gives a wrong verdict for an unusual config (F1) or keeps the Windows CI run from being the proof Ship needs (F2, F3). All three should be fixed before Ship, so the review holds.
- constraint: no Windows machine and no Node 20 here. Every Windows statement is either a platform-injected unit or recall (F3), and is marked as such.
- tradeoff: the review first held on F1–F3. After the approved fix pass resolved all six with failed-before evidence, the recommendation is `pass-with-risk`. The remaining risk is evidence only CI can supply, not a known defect.
- downstream — fix pass (Build): done. F1–F6 fixed, then `npm run build`, `npm run validate`, the 16 existing suites and `npm run verify:test` all exit 0, recorded in the task artifact.
- downstream — Test/Ship: Node 20 and Windows evidence comes only from the PR's `verify` job.
- downstream — Reflect: the plan's layer-gating flaw (Phases 4–5 gated on Phase 6 checks); the interim CI-wiring red in Phases 2–6; the quoted-`workspace_root` pattern read shared by all five root-resolution copies (pre-existing); the Notion page still saying "through the shell".

## Verification Reviewed

| Item | Outcome | Notes |
|---|---|---|
| Diff `a334c2b..91b1cab` (19 files, +2302/−22, excluding artifacts) | read | Every `bin/lib/` file, `bin/cli.mjs`, the schema, both workflows, the drift test and the suite |
| `node bin/cli.mjs check --phase review --slug wp-r31l-checks-run-by-code` | exit 0 | Review entry gate |
| `node <scratch>/rvprobe.mjs` (Review probe of `runCommand`) | 3 defects | Large timeout → immediate `timeout` (F1); `cwd` file → "does not exist" (F5); non-executable → `not-found` (F4); 300,000-line output → tail of 60 lines in 540 ms (no defect) |
| SIGINT to `verify` on a sleeping command | exit 130; leak | `agentsmyth-run-*` 6 → 7 (F6) |
| `grep` of the suite for `npm` run through `verify` | none | F2 |
| Task artifact Command Results (build, 18 suites, dogfood) | accepted as recorded | Re-run for this review: not repeated; `91b1cab` passed the pre-commit gate |
| Fix pass: suite on pre-fix code (stash) | 5 new checks fail | Failed-before evidence for F1, F4, F5, F6 |
| Fix pass: `npm run build`, `validate`, 16 suites, `verify:test` | all exit 0 | verify 87/87 |
| Fix pass: `node <scratch>/rvprobe.mjs` again | defects gone | large limit → `pass` after 0.3 s; file cwd → "is not a folder"; `./noexec.sh` → "is not executable" |
| Windows / Node 20 | not run | Ship-owned |

## Residual Risk

- Windows and Node 20 behavior is unproven until the PR's `verify` job runs: RI5, RI7, the `.cmd` route, `taskkill`, and T7 on Node 20.
- Documented limits stand: a process that calls `setsid` survives cleanup on POSIX; on Windows a finished command's leftovers survive; a repo's own piping npm script is judged by npm's exit code.
- Brief R8 refuses an unquoted backslash, so Windows paths in commands must be quoted. That is intended, but it will surprise Windows users. The CHANGELOG names backslash only implicitly ("shell syntax").
- The SIGKILL of a process group after the command exits could, in theory, reach a recycled PID's group. The window is the few microseconds between the `exit` event and the kill, so it is not a finding.
- `bin/agentsmyth.mjs verify` (the path this repo's pre-commit hook uses) still says "Unknown command" until WP-R31w points hooks at `bin/cli.mjs`.

## Recommendation

pass-with-risk
