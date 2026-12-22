---
slug: wp-r28d-approver-init
version: 1
artifact: verify
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r28d-approver-init-v1.md
  - workflow/artifacts/plans/wp-r28d-approver-init-v1.md
  - workflow/artifacts/tasks/wp-r28d-approver-init-v1.md
  - workflow/artifacts/reviews/wp-r28d-approver-init-v1.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R28d approver init: the approver key and trust root - Verification

## Inputs

- Review: `workflow/artifacts/reviews/wp-r28d-approver-init-v1.md`, recommendation "Proceed to Test". F1, F2 and F3 are resolved.
- Tree under test: `feat/wp-r28d-approver-init` at `43e213b`, plus the uncommitted review fix pass: `bin/approver.mjs`, `test/run-approver-tests.mjs`, `test/mutate-approver.mjs`, `test/fixtures/approver/live-pty.exp`, and the review artifact.
- Environment: macOS (darwin-arm64), Node v24.11.0, bsdtar, git, `expect` 5.45.
- minisign 2.0.1 for the live runs comes from WP-R28c's `resolveTool`. In one run it was downloaded by `ensureTool` itself (Manual QA 3).

## Automated Checks

All of these were run this session on the tree above. Raw output is in scratchpad `test-suites/`.

| Command | Outcome | Evidence |
|---|---|---|
| `npm run build` | pass | exit 0 |
| `npm run validate` | pass | exit 0 |
| `npm run approver:test` | pass | `112/112 approver checks passed` |
| `npm run approver:mutation` | pass | `mutate-approver: 67 mutants, 67 killed, 0 survived` (54 on `bin/approver.mjs`, 13 on `approval.mjs`), run on the fix-pass tree |
| `npm run approval-lib:test` | pass | `144/144 approval-library checks passed` |
| `npm run tools:test` | pass | `93/93 tool-downloader checks passed` |
| `npm run tools:mutation` | pass | `mutate-tools: 55 mutants, 55 killed, 0 survived` (Build; `bin/tools.mjs` unchanged since) |
| `npm run violations:test` | pass | `123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run conformance:test` | pass | `57/57 conformance checks passed` |
| `npm run consumer-sweep:test` | pass | `consumer-sweep: 10 passed, 0 failed` |
| `npm run finding-closure:test` | pass | `53/53 finding-closure clauses verified` |
| every other `:test` script | pass | setup-checks 24/24, setup-refs 5/5, root-resolution 24/24, init-prepare-interop 61/61, upgrade-path 178 passed / 0 failed / 1 platform skip, path-containment 21/21, checkpoint-approval 13/13, tuning-merge 18/18, commit-coverage 8/8, domain-placeholders 5/5, setup-validator-definitions-root 3/3, agents-md 33/33 |
| `git diff release/2.0.0 -- package.json` | pass | two `scripts` lines added; no `dependencies` change |
| CI on the pushed branch (RI8) | pass | run 51116141086 on `4b6015f` failed (T1, a test-fixture defect); run 51118352235 on `c083db0` passed: ubuntu-latest, `node: v24.24.0`, `112/112 approver checks passed`, `144/144 approval-library checks passed`, `92/92 tool-downloader checks passed` (`[SKIP] R5-zip-install`, GNU tar), `57/57 conformance checks passed` |

## Manifest Coverage

| Manifest ID | Evidence | Status |
|---|---|---|
| R1 | `R1-*` (in-process and child process, exit 3); Manual QA 2 (installed package, piped stdio → exit 3) | pass |
| R2 | `R2-*`; Manual QA 1 (`--minisign-path`), Manual QA 3 (`ensureTool` download) | pass |
| R3 | `R3-*`, `R3-F1-*`; Manual QA 1 (key 0600, no leftovers) | pass |
| R4 | `R4-*`, `R4-F2-*`, `R4-reuse-announced`; Manual QA 1 steps 1 and 5 | pass |
| R5 | `R5-*`, `D-R5-*` (real 2.0.1 keys) | pass |
| R6 | `R6-*`, `R6-F2-*`; Manual QA 1 steps 1 and 2 | pass |
| R7 | `R7-*`, `D-R7-*` | pass |
| R8 | `R8-*`, `R8-F1-*`, `R8-F2-*`; Manual QA 1 (both signatures verify with the Node verifier) | pass |
| R9 | `R9-*`, `R9-F2-*`, `R9-agentsmyth-gate-passes`; Manual QA 1 step 3 (clean repo after Ctrl-C) | pass |
| R10 | `R10-*`; Manual QA 1 step 6 | pass |
| R11 | `R11-message`; Manual QA 1 step 4 transcript | pass |
| R12 | `R12-*`; Manual QA 2 (`approver --help` from the installed package) | pass |
| RI1 | `package.json` diff | pass |
| RI2 | `RI2-no-copied-refusal-text`; filesystem errors go through `refuse` (review F1) | pass |
| RI3 | `RI3-*`, `RI3-F2-minisign-shielded`; Manual QA 1 (the passphrase is typed into minisign's own prompt) | pass |
| RI4 | `RI4-*` structure comparison against real 2.0.1 files; suite imports no network module | pass |
| RI5 | `conformance:test`; CI step "Run approver init tests" ran in run 51118352235 | pass |
| RI6 | Automated Checks; `approver:mutation` | pass |
| RI7 | `RI7-win32-*` (stubbed) | pass (stubbed only; see Skipped Checks) |
| RI8 | CI run 51118352235 on `c083db0`: success | pass |
| RI9 | Manual QA 1, 2 and 3 | pass |
| RI10 | Ship-owned | not in Test scope |
| RI11 | `D-RI11-*` | pass |

## Manual QA

### 1. Live run with the real minisign 2.0.1 under a pseudo-terminal (RI9, R1–R11)

- Command: `expect test/fixtures/approver/live-pty.exp <scratchpad>/bin/minisign-2.0.1/minisign <scratchpad>/live1`.
- Fresh HOME and git config.
- Result: `LIVE RUN PASSED`. Every step's exit code matched:

  | Step | Action | Exit |
  |---|---|---|
  | 1 | create a key, wrong type-back | 1 |
  | 2 | Ctrl-C at the type-back prompt | 130, "Interrupted. Nothing was written to this repository." |
  | 3 | Ctrl-C at minisign's signing passphrase | 130, "Interrupted. workflow/approvers.yaml was removed; nothing was committed.", `git status --porcelain` empty |
  | 4 | reuse, type back, sign, commit | 0 |
  | 5 | second repo, same key | 0 |
  | 6 | "already set up" | 0 |

- Both commits are `agentsmyth: add approver Live Run (99CCE8CD9C523C1B)`. `verify: true 99CCE8CD9C523C1B record: true` for both.
- Key directory afterwards: `99CCE8CD9C523C1B.key` (0600) and `.pub` (0644), nothing else.

### 2. Installed from the packed tarball (R1, R12, RI2)

- `npm pack`, then `npm install <tgz>` into an empty project.
- `node_modules/@jeelvankhede/agentsmyth/bin/` holds `agentsmyth.mjs`, `approver.mjs`, `prompts.mjs` and `tools.mjs`.
- `approver init </dev/null | cat` → exit 3 with the full STOP text.
- `approver --help` prints usage.
- Importing the installed `approver.mjs` resolves `../src/workflow/validators/approval.mjs` and `./tools.mjs` (`import ok function function`).
- The full Manual QA 1 script was then run against the installed CLI (scratchpad `live-installed.exp`; only the `cli` path differs). All six steps passed; signatures verify (`DA32018C395D276F`).

### 3. Without `--minisign-path`: `ensureTool` downloads the pinned minisign (R2)

- The same script without the flag, with PATH limited to the system directories plus node, so no minisign is on it (scratchpad `live-download.exp`).
- `ensureTool` downloaded and verified minisign 2.0.1 into the scratch HOME's `~/.agentsmyth/bin/minisign-2.0.1/minisign`.
- All six steps passed; signatures verify (`080D1799E824B9A1`).
- First attempt failed before running anything: the copied script computed the repo root from its own scratchpad location (`Cannot find module '/private/tmp/claude-501/bin/agentsmyth.mjs'`). The copy now pins `repo_root`. This was a problem in the test harness, not in the product.

## Generated Output Evidence

`npm run build` regenerates `dist/workflow-bundle.md`, which carries `approval.mjs` (gitignored). The build exits 0.

## Findings

- No new product defects in Test. The review's F1, F2 and F3 fixes were exercised live (Manual QA 1, steps 2 and 3).
- **T1 — CI run 51116141086 failed one check in the test fixture, not the product. Fixed.**
  - Run: on `4b6015f`, ubuntu-latest, Node v24.24.0. `approver:test` gave `111/112`, with `[FAIL] R7-no-name`. The refusal was "other files are already staged", with subject `workflow/config/repo-profile.yaml`.
  - Cause: `newRepo()` made the fixture's base commit with whatever global git config was active. `R7-no-name` swaps in a config with no `user.name`.
    - On macOS, git falls back to the account's full name. Trial this session: a commit with no `user.name` succeeded with author `Jeel`.
    - On Linux there is no fallback, so the base commit failed silently, `repo-profile.yaml` stayed staged, and init correctly refused on the staged file.
  - Fix:
    - the base commit uses an explicit identity (`-c user.name=Fixture Base -c user.email=…`);
    - fixture setup now throws if that commit fails, so a broken fixture can't pass as a product refusal.
  - Re-check: `approver:test` 112/112 locally. The `missing-name-allowed` mutant is still killed with the new setup: applied to a scratch copy, it gives `111/112` with `[FAIL] R7-no-name`.
  - This is the WP-R28c lesson again: the fixture depended on the host platform, and only CI on the other platform showed it. Pushing at Test caught it before Ship.

## Skipped Checks

| Check | Reason | Risk | Owner | Blocks Ship? | Manifest IDs |
|---|---|---|---|---|---|
| Native Windows run | no Windows host; `approver:test` skips on Windows by design | Windows-only defects (Ctrl-C delivery, ACLs on `~/.agentsmyth/keys`) | maintainer (OI-125) | no | RI7 |
| Linux live run with the real minisign | no Linux host with a TTY here | Linux terminal behaviour differs from macOS | maintainer | no; CI covers the suite on Linux | RI9 |

## Architecture Notes

- role: Senior QA
- decision: the live runs (Manual QA 1–3) count as RI9 evidence. They drive the real binary, a real TTY and real git, which the suite can't.
- decision: CI is Test evidence (WP-R28c lesson). The first run caught T1, a Linux-only fixture defect, and Test stayed `blocked` until run 51118352235 passed.
- constraint: no Windows host; RI7 is stubbed-only evidence.
- downstream: Ship cites the CI run id and updates Notion.

## User Approvals

- Commit, push and open the PR (2026-12-22). The user was asked "Can I commit, push and open the PR?" and answered, verbatim: "yes".
- Commit and push the T1 fixture fix (2026-12-22). The user was asked "Can I commit and push it?" and answered, verbatim: "Yes".

## Sign-Off

- Recommendation: ship. Every R and RI has evidence. CI is green on `c083db0`. The remaining skipped checks (native Windows, a Linux live run) don't block Ship.
