---
slug: wp-r28e-trust-check
version: 1
artifact: verify
status: ready-for-next-phase
created: 2026-12-24
updated: 2026-12-24
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
  - workflow/artifacts/plans/wp-r28e-trust-check-v1.md
  - workflow/artifacts/tasks/wp-r28e-trust-check-v1.md
  - workflow/artifacts/reviews/wp-r28e-trust-check-v1.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R28e trust check from git history - Verification

## Inputs

- Tree under test: `feat/wp-r28e-trust-check` at `e2063a3` (review resolved, fix pass included). Pushed with the user's approval ("Yes"). Draft PR #80 into `release/2.0.0` opened with the user's approval ("Open draft PR now"), because `ci.yml` runs only for pull requests into `release/**`, not for feature-branch pushes.
- Review `workflow/artifacts/reviews/wp-r28e-trust-check-v1.md`: pass. F1 to F4 resolved.
- minisign 2.0.1 for the live runs came from WP-R28c's `resolveTool`, which downloaded it into the scratchpad with PATH limited to `/usr/bin:/bin`. Source `download`, hashes checked.

## Automated Checks

| Command | Outcome | Evidence |
|---|---|---|
| GitHub Actions CI run 51637488976 (`pull_request`, PR #80) on `e2063a3` | success, 2m41s | `gh run view 51637488976`: `conclusion: success`, `headSha: e2063a38…`. The log shows `fetch-depth: 0`, `62/62 trust-root checks passed`, `14/14 check-lifecycle phase-gate cases correct`, `57/57 conformance checks passed`, and the keyless trust-root line printed by validate-template |
| `npm run build`; `npm run validate`; every `run:` in ci.yml (26 commands) | all exit 0 | task artifact, Command Results "Review fix pass" row (local, macOS, Node 24.11.0) |
| `node test/run-trust-root-tests.mjs` | exit 0, 62/62 | local and CI |
| `node test/mutate-trust-root.mjs` | exit 0, 39 mutants, 39 killed | task artifact, fix-pass row |
| `npm run mutation:audit` | exit 0, `0/248 rules undefended` | task artifact Phase 5 row; the fix pass changed no `errors.push(` site |
| `git diff release/2.0.0 -- package.json` | two scripts added; `dependencies` unchanged | task artifact |

## Manifest Coverage

| Manifest ID | How Verified | Evidence | Result | Notes |
|---|---|---|---|---|
| R1 | command | `R1-memo`, `R1-tamper-*`, `R1-cli-stop`, `R1-cli-blocked`; Manual QA 2 (`agentsmyth check` exit 3 on a real repo) | pass | |
| R2 | command | `R2-keyless-*`; checkpoint-approval `no-approver-key`; CI | pass | text deviation recorded in Notes |
| R3 | command / manual | `R3-*`, including the replace and graft forgeries and `R3-real-minisign`; Manual QA 1 | pass | |
| R4 | command / manual | `R4-shallow-*`, `R4-unshallowed`, `R4-missing-object`, `R4-history-unreadable`; Manual QA 3 | pass | |
| R5 | command | `R5-*`, including the merge, root-on-branch, v3 and rollback cases | pass | |
| R6 | command / manual | `R6-*`; Manual QA 2 (working-tree tamper) | pass | |
| R7 | command | `R7-*` (removed, re-added, merge -s ours, two roots, untracked, staged only) | pass | |
| R8 | command | `R8-ed25519-*`, `R8-runtime-*` | pass | |
| R9 | command / manual | `R9-*`; Manual QA 1 prints `trust root a58fd06 · approvers: FF68E86F8E69E71B (Live Run)` | pass | |
| R10 | command / manual | `R10-*`; Manual QA 2 STOP text | pass | |
| RI1 | command | `package.json` diff | pass | |
| RI2 | command | `RI2-approval-git-free`; `approval-lib:test` | pass | |
| RI3 | command | `validators/` after build; consumer-sweep 10/10 | pass | |
| RI4 | command | conformance r22; CI step "Run trust root tests" ran | pass | |
| RI5 | command | harness 39/39 | pass | |
| RI6 | command | 26 local commands and CI green | pass | |
| RI7 | command | CI log `fetch-depth: 0`; green run | pass | |
| RI8 | command | `RI8-crlf`, `RI8-crlf-committed` | pass | native Windows not run (Skipped Checks) |

RI9 (this push and CI) is the Automated Checks first row. RI10 (Notion) is Ship's.

## Manual QA

Environment: macOS, Node 24.11.0, git 2.46.0, real minisign 2.0.1, isolated HOME and git config under the scratchpad `live1/`. Transcripts: scratchpad `live1.transcript`, `live2.transcript`.

1. **A trust root made by the real tools is trusted.**
   - Steps: `expect test/fixtures/approver/live-pty.exp <minisign 2.0.1> live1` ran WP-R28d's `approver init` under a pseudo-terminal, ending `LIVE RUN PASSED`. It committed `a58fd06 agentsmyth: add approver Live Run (FF68E86F8E69E71B)`. Then `check-config` and `check-lifecycle --phase plan` ran on that repo, with an approved brief carrying `brief-review`.
   - Expected: the trusted line, and the gate passes.
   - Observed: `trust root a58fd06 · approvers: FF68E86F8E69E71B (Live Run)`; `check-lifecycle --phase plan --slug checkpoint-test: ok`, exit 0.
   - `check-config` exited 1 on `workflow/config/repo-profile.yaml missing kind`, a property of the live script's minimal fixture config, unrelated to the trust root.
   - Pass.
2. **A one-character edit to the real list stops the gate.**
   - Steps: `Live Run` → `Live Ran` in the working tree, then `agentsmyth check --phase plan`.
   - Expected: STOP, exit 3.
   - Observed: exit 3, with `STOP: human approval bypass detected` and `Subject: workflow/approvers.yaml (working tree) (the signature does not match the file …; this change came after a human signature)`, `Expected: a valid signature by FF68E86F8E69E71B`, `Actual: bad-signature`.
   - Pass.
3. **Shallow clone of the real repo.**
   - Steps: `git clone --depth 1`, then `check-config`.
   - Expected: BLOCKED, exit 2.
   - Observed: exit 2, `BLOCKED: shallow clone, trust root not in history (workflow/approvers.yaml)` and `Fix: git fetch --unshallow`. After `git fetch --unshallow`: `trust root a58fd06 · approvers: FF68E86F8E69E71B (Live Run)`.
   - Pass.
4. **Gate overhead.** `check-config` averaged over 5 runs:
   - 126 ms on the one-version keyed repo, against 50 ms on a keyless repo with the same config;
   - `verifyTrustRoot` alone, 86 ms.

   About 80 ms per gate run. Noted, not a criterion.

## Generated Output Evidence

`npm run build` regenerates `dist/` and `validators/`, which are untracked. After the build, `validators/` holds `approval.mjs` and `trust-root.mjs` beside `check-config.mjs`, and `node validators/check-config.mjs` runs standalone. CI rebuilt from source.

## Findings

No new defects in Test. The review's fixes were exercised against real minisign output (Manual QA 2 and 3).

Notes for Ship:

- R2 and R4 texts follow `formatRefusal`'s shape: `BLOCKED: <rule> (workflow/approvers.yaml)` with `Fix: <command>` on the next line, not the Notion page's one-line form. Record on Notion.
- `check --staged` (the fast pre-commit path) does not read the trust root. The next full gate STOPs a tampered list (review residual risk).

## Skipped Checks

| Check | Why Skipped | Risk | Owner | Blocks Ship | Manifest IDs |
|---|---|---|---|---|---|
| Native Windows run | no Windows machine or CI runner in this environment; OI-125 already tracks Windows CI | path or line-ending behaviour on a real Windows checkout; CRLF is covered by stubbed cases `RI8-crlf` and `RI8-crlf-committed` | user | no | RI8 |
| Behavioural test of a forged commit-graph | a lying commit-graph needs a hand-built binary file | the `core.commitGraph=false` switch is checked for presence (`R3-git-safety-switches`) and by the `commit-graph-used` mutant, not by a forgery | agent | no | R3 |
| `mutation:audit` re-run after the fix pass | about an hour; the fix pass changed no `errors.push(` site | none expected; Phase 5's 0/248 run is on a tree whose audited sites are unchanged | agent | no | RI6 |

## Architecture Notes

- role: Senior QA
- decision: the live check runs WP-R28d's real `approver init` with real minisign 2.0.1, then this WP's gates on its output. That exercises the format contract between the two pieces end to end, which the suite covers only with the double plus one committed real-binary fixture.
- decision: CI counts as Test evidence because it ran on the tested commit (`e2063a3`), on Linux, with the new full-history checkout. It is the first run of these suites outside macOS.
- constraint: CI runs only on pull requests into `release/**`, so a draft PR was needed at Test. Ship takes over PR #80 rather than opening another.
- downstream: Ship updates PR #80's description with this evidence, marks it ready, and records the PR and the BLOCKED-text deviation on the Notion page.

## Sign-Off

- Verifier: Claude (agent); live runs in the scratchpad, CI on GitHub Actions
- Date: 2026-12-24
- Recommendation: ship
