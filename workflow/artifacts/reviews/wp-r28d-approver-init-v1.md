---
slug: wp-r28d-approver-init
version: 1
artifact: review
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r28d-approver-init-v1.md
  - workflow/artifacts/plans/wp-r28d-approver-init-v1.md
  - workflow/artifacts/tasks/wp-r28d-approver-init-v1.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R28d approver init: the approver key and trust root - Review

Single-agent review: the task class is Standard, and councils run only for Complex work.

- **Target:** commits `e6a40c1..43e213b` on `feat/wp-r28d-approver-init`, against `release/2.0.0` (`2f81e8d`), with a clean working tree. That covers `bin/approver.mjs`, the dispatch in `bin/agentsmyth.mjs`, the new code in `approval.mjs`, the suite, the double, the fixtures, the harness and the wiring.
- **Method:** review by trial, following the WP-R28c reflect. The command was run in states a real user can reach: filesystem states in `~/.agentsmyth/keys`, and Ctrl-C at each interactive prompt with the real minisign 2.0.1 under `expect`. Trial scripts are in the session scratchpad (`rv/trial.mjs`, `rv2/ctrlc.exp`, `rv3/ctrlc2.exp`).

## Findings

### F1 — P2 — Filesystem failures crash with a stack trace instead of BLOCKED — resolved

- Category: correctness / contract (R3, R4, RI2).
- Where: `bin/approver.mjs`, `approverInit`. These calls are unguarded:
  - `readdirSync(keysDir)`;
  - `mkdirSync(keysDir, …)` and `mkdtempSync(join(keysDir, '.tmp-'))`;
  - `readFileSync(keyPath)`;
  - `chmodSync`;
  - `renameSync`;
  - `writeFileSync(listPath, …)`.
- What: any of them throwing escapes `approverInit`, and `main` prints a Node stack trace and exits 1. There is no BLOCKED message and no fix line. After `writeFileSync(listPath)`, a throw would also skip the cleanup that Q3 requires.
- Evidence (trial, `rv/trial.mjs`). All five cases threw:

  | State | Result |
  |---|---|
  | `~/.agentsmyth/keys` is a file | `THREW ENOTDIR … scandir` |
  | `~/.agentsmyth/keys` mode 0500, no keys | `THREW EACCES … mkdtemp` |
  | `~/.agentsmyth` mode 0500 | `THREW EACCES … mkdir` |
  | a `.key` mode 0000 | `THREW EACCES … open` |
  | a `.key` that is a directory | `THREW EISDIR` |

- Why it matters: WP-R28 R18 says setup problems are BLOCKED, with the exact fix. A root-owned `~/.agentsmyth` left by a `sudo` run is realistic, and WP-R28c's F1 was the same class of defect.
- Proposed fix:
  - Catch filesystem errors (`error.code` set) at the top of `approverInit`.
  - If the trust-root file was already written, run the Q3 cleanup.
  - Return BLOCKED naming the code, the syscall and the path. The fix line names `ls -la ~/.agentsmyth/keys`, ownership, and a writable repo.
  - Add a test per state above, plus one throw after the write, to prove the cleanup runs.

### F2 — P2 — Ctrl-C leaves a written trust-root file behind, or prints a raw AbortError — resolved

- Category: correctness / UX (R6, R8, R9; Q3's cleanup).
- Where:
  - `defaultContext().runInteractive` and `runGit`: `spawnSync` with inherited stdio;
  - `defaultContext().prompt`: `readline/promises` `question`.
- What: Ctrl-C at a terminal goes to the whole foreground process group. minisign dies, and so does Node, before `approverInit` can clean up.
  - At the signing passphrase prompt: `workflow/approvers.yaml` is left untracked. Every later run is then BLOCKED ("has changes that are not committed") until the human deletes it by hand.
  - At key creation: the `finally` that removes `.tmp-*` doesn't run, so a temporary directory, possibly holding a new secret key, is left in `~/.agentsmyth/keys`. It's ignored by key listing, but it's clutter holding secret material.
  - At the type-back prompt: nothing is written, but the human sees an `AbortError` stack trace and exit 1.
- Evidence:
  - `rv2/ctrlc.exp` (real minisign 2.0.1, Ctrl-C at `Password (…):` while signing): afterwards `git status --short` shows `?? workflow/approvers.yaml`.
  - `rv3/ctrlc2.exp` (Ctrl-C at `Type it back to confirm:`): a stack ending `code: 'ABORT_ERR'`, then `EXIT 1`.
- Why it matters: Ctrl-C is the natural "wrong repo, stop" action at exactly these prompts, and Q3's guarantee ("re-running starts clean") breaks on it.
- Proposed fix:
  - While an interactive child runs, Node ignores SIGINT through a temporary no-op listener, so minisign or git dies and Node continues. The result carries `signal`.
  - `approverInit` treats a signalled child as an interrupt. It removes the temporary key directory or runs the Q3 cleanup, and returns "Interrupted. …" with exit 130.
  - `prompt` maps an aborted or closed readline (Ctrl-C, Ctrl-D) to `null`, which also exits 130 with "Nothing was written".
  - Tests:
    - a child process proving the listener keeps Node alive through a SIGINT during `runInteractive`;
    - an injected signalled child at `-G` and at `-S`, and a `null` type-back;
    - two new steps in `live-pty.exp` with the real binary.

### F3 — P3 — Reusing a key is silent about which key and where — resolved

- Category: UX / trust-root safety (R4, R6).
- Where: `bin/approver.mjs`, between key selection and the checks. A create prints "Creating your approver key in …"; a reuse prints nothing until "Your approver key id is X".
- What: on a machine where a key the human didn't make is already in `~/.agentsmyth/keys`, a first-time human gets no sign that no key was created. They would only find out when minisign asks for a passphrase they never set. That fails safely (wrong passphrase means BLOCKED), but it's confusing at exactly the moment the trust root is set. (Plausible source: a planted key, or a key copied from another machine and forgotten.)
- Evidence: `grep -n "ctx.out(" bin/approver.mjs` shows no output on the reuse path.
- Proposed fix: print `Using your existing key <KEY ID> (<path>).` on reuse, and assert it in `R4-reuse-second-repo`.

### Resolution (fix pass, 2026-12-22, approved by the user: "Yes")

The user was asked "Should I fix all three before moving to Test?" and answered, verbatim: "Yes".

- **F1:**
  - `approverInit` is now a wrapper around `initSteps`. A thrown error carrying `code` and `syscall` runs the Q3 cleanup, if the trust-root file was written, and returns BLOCKED: `file-system error <CODE> (<syscall>)`, with the path and a fix naming `ls -la ~/.agentsmyth/keys`. Any other error still propagates.
  - Tests:
    - `R3-F1-keys-path-is-a-file`, `R3-F1-keys-dir-read-only`, `R3-F1-agentsmyth-dir-read-only`, `R3-F1-key-unreadable`, `R3-F1-key-is-a-directory`: the five trial states;
    - `R8-F1-error-after-write-cleans-up`;
    - `R8-F1-other-errors-propagate`.
- **F2:**
  - `shielded()` keeps a no-op SIGINT listener installed while minisign (`runInteractive`) or git (`runGit`) runs. Both now return `signal`.
  - A signalled `-G`, `-S` or `git commit` returns "Interrupted. …" with exit 130 (`EXIT_INTERRUPTED`), after removing the temporary key directory or running the Q3 cleanup.
  - `prompt` resolves `null` on Ctrl-C (AbortError) or Ctrl-D (close), which also gives exit 130 with "Nothing was written". `main` exits with `result.exitCode ?? 1`.
  - Tests:
    - injected interrupts: `R4-F2-interrupt-at-generate`, `R8-F2-interrupt-at-sign`, `R8-F2-rerun-after-interrupt`, `R9-F2-interrupt-at-commit`, `R6-F2-interrupt-at-type-back`;
    - real-context child processes: `RI3-F2-minisign-shielded` and `R9-F2-git-shielded`, where the child sends SIGINT to Node and Node survives with the child's own exit status; `R6-F2-prompt-closed-is-null`;
    - `R1-F2-exit-130-mapped`.
- **F3:** reuse prints `Using your existing key <KEY ID> (<path>).` Test: `R4-reuse-announced`.
- **Live check with the real minisign 2.0.1:** `test/fixtures/approver/live-pty.exp` gains two steps.
  - Step 2: Ctrl-C at the type-back prompt → exit 130, "Interrupted. Nothing was written to this repository."
  - Step 3: Ctrl-C at minisign's signing passphrase → exit 130, "Interrupted. workflow/approvers.yaml was removed; nothing was committed.", and `git status --porcelain` is empty.
  - All six steps passed (`LIVE RUN PASSED`). Both commits' signatures verify (`verify: true 99CCE8CD9C523C1B record: true`), and the key directory holds only the `.key` (0600) and the `.pub`.
- **Mutants:** 14 added for the fixes, one per behaviour each fix adds; for example, removing the SIGINT listener, the cleanup on an interrupted sign, or the filesystem-error catch. Result: `mutate-approver: 67 mutants, 67 killed, 0 survived` (54 on `bin/approver.mjs`, 13 on `approval.mjs`).
- **Suites after the fix:**
  - `approver:test` 112/112;
  - `approval-lib:test` 144/144;
  - `tools:test` 93/93;
  - `conformance:test` 57/57.

## Checked and fine

- **R1:** the TTY check comes before any filesystem, git or network access (`R1-nothing-touched-*`). The child-process run exits 3.
- **RI3:** the passphrase never reaches agentsmyth. Both minisign spawns inherit stdio; no `input`, no `stdin.write`; the double's log shows no passphrase in argv.
- **R5:** the empty-passphrase check is bounded. KDF parameters are capped before scrypt runs, and a failure to run it is BLOCKED, never a pass (`R5-check-cannot-run`).
- **R9:** the trust-root commit contains only the two files. The staged set is re-checked after `git add`; the commit never pushes; it passes the agentsmyth gate.
- **R3:** containment uses real paths, so a symlinked HOME into the repo is caught.
- **Gate output:** `parseApprovers` accepts CRLF. Whether the WP-R28e gate verifies LF-normalised bytes is recorded downstream in the brief.
- **Already-set-up path (not a finding):** it trusts a local key file named with the listed id without comparing its public key with the listed one. It writes nothing, and verifying the trust root is WP-R28e's job.

## Severity Summary

| Severity | Count | IDs |
|---|---|---|
| P0 | 0 | |
| P1 | 0 | |
| P2 | 2 | F1, F2 |
| P3 | 1 | F3 |

## Requirement Coverage

| Manifest ID | Reviewed against | Status |
|---|---|---|
| R1 | `bin/approver.mjs` TTY check; `R1-*` | covered |
| R2 | `defaultContext().resolveMinisign`; `R2-*` | covered |
| R3 | key store and modes; `R3-*`, `R3-F1-*` | covered |
| R4 | key selection and creation; `R4-*`, `R4-F2-*`, `R4-reuse-announced` | covered |
| R5 | key checks; `R5-*`, `D-R5-*` | covered |
| R6 | type-back; `R6-*`, `R6-F2-*` | covered |
| R7 | name; `R7-*`, `D-R7-*` | covered |
| R8 | write, sign, verify; `R8-*`, `R8-F1-*`, `R8-F2-*` | covered |
| R9 | commit and cleanup; `R9-*`, `R9-F2-*` | covered |
| R10 | existing list; `R10-*` | covered |
| R11 | final message; `R11-message` | covered |
| R12 | usage and help; `R12-*` | covered |
| RI1 | `package.json` diff | covered |
| RI2 | `RI2-no-copied-refusal-text`; F1 routes filesystem errors through `refuse` | covered |
| RI3 | `RI3-*`, `RI3-F2-minisign-shielded` | covered |
| RI4 | `RI4-*`; fixtures README | covered |
| RI5 | scripts, `ci.yml`, `release.yml` | covered |
| RI6 | Build's command results; 53/53 mutants killed | covered |
| RI7 | `RI7-*` | covered |
| RI8 | Test-owned | deferred to Test |
| RI9 | Test-owned; `live-pty.exp` read for this review | deferred to Test |
| RI10 | Ship-owned | deferred to Ship |
| RI11 | `D-RI11-*` | covered |

## Architecture Notes

- role: Reviewer
- decision: F1 and F2 are P2, not P1. Neither loses data or weakens the trust root. Both break R18's "BLOCKED with the exact fix" contract, or Q3's clean re-run, in states a human reaches easily.
- constraint: the F2 fix must not route the passphrase through agentsmyth. The listener only keeps Node alive; minisign keeps the terminal.
- downstream: Test runs the extended `live-pty.exp` (with the Ctrl-C steps), pushes, and cites CI (RI8, RI9).

## Verification Reviewed

- Task Command Results: every suite exits 0; `approver:mutation` killed 53 of 53; `tools:mutation` killed 55 of 55.
- The trials above, run this session against commit `43e213b`.
- After the fix pass: the suites and the live run listed under Resolution.

## Residual Risk

- No native Windows run (OI-125). The SIGINT behaviour in the F2 fix is POSIX terminal semantics; on Windows, Ctrl-C delivery to a console process group differs, and it is untested there.
- Polyrepo-member repos are refused (plan risk register); recorded for Reflect.

## Recommendation

Proceed to Test. F1, F2 and F3 are resolved with tests, mutants and a live run.
