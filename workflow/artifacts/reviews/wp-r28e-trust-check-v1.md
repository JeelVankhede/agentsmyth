---
slug: wp-r28e-trust-check
version: 1
artifact: review
status: ready-for-next-phase
created: 2026-12-24
updated: 2026-12-24
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
  - workflow/artifacts/plans/wp-r28e-trust-check-v1.md
  - workflow/artifacts/tasks/wp-r28e-trust-check-v1.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R28e trust check from git history - Review

Single-agent review: the task class is Standard, and councils run only for Complex work. The object under review is the diff `release/2.0.0..3bebfad` (17 files), not the Build session. Both P1 findings were reproduced by trial scripts against the committed code (scratchpad `rv/`), not inferred.

## Findings

### F1 — P1 — Local git state that rewrites history invisibly makes the gate trust an agent's key — resolved

- Category: security / contract (R3, R5, parent R2 "replacing the trusted key means rewriting the trust root, a visible history change").
- Where: `src/workflow/validators/trust-root.mjs`, `gitRunner`. git runs with the repo's own object substitution switched on.
- What: three pieces of local repo state change what `git log`, `rev-list`, `ls-tree` and `cat-file` report, without changing any commit anyone else can see:
  - replacement refs (`git replace <commit> <other>`, kept under `refs/replace/`, not pushed by default);
  - grafts (`.git/info/grafts`, deprecated but still honoured by git 2.46);
  - a `commit-graph` file, which git trusts for parent links during traversal.
- Evidence (trial, `rv/replace.mjs`, `rv/grafts.mjs`, `rv/hardened.mjs`):

  | Forgery | `git log` | Gate result today | With the hardened runner |
  |---|---|---|---|
  | `git replace <root> <forged root>`, whose list is self-signed by the agent's key | unchanged (`1b5202a agentsmyth: add approver \| 257c0fd base`) | `trusted Agent` | `refused stop` |
  | agent commits its own self-signed list, then grafts that commit to have no parents | shows one commit | `trusted Agent` | `refused stop` |

  `--no-replace-objects` alone does not stop grafts: with it, `rev-list --count HEAD` still saw 1 commit.
- Why it matters: this is the forgery the trust root exists to prevent. The replacement or graft lives in `.git/` and persists, so it also fools the gate when the human runs it. Nothing shows in history, unlike the rewrite the parent spec accepts as a documented limit. A CI clone is not affected, since it fetches neither, but local runs are where approvals are checked.
- Proposed fix:
  - `gitRunner` runs every command as `git -c core.commitGraph=false …` with `GIT_NO_REPLACE_OBJECTS=1` and `GIT_GRAFT_FILE` set to the null device (`os.devNull`).
  - Add tests `R3-replace-forgery` and `R3-graft-forgery` (STOP), and three harness mutants, one dropping each switch.
  - The commit-graph switch has no practical forgery fixture (writing a lying commit-graph needs a hand-built binary file). It is defended by the mutant only if a test can observe it. Otherwise record it as a hardening without a test, in the task artifact.

### F2 — P1 — Restoring an earlier signed version of the list is trusted, against R5 — resolved

- Category: correctness / contract (R5: "every later version must be signed by a key listed in the version at that commit's first parent").
- Where: `trust-root.mjs` walk, `if (verified.has(versionKey(list, sig))) continue;`. Added during Build so a root made on a feature branch survives a `--no-ff` merge (task, Phase 1 log). It accepts content equal to *any* version verified anywhere in history.
- What: once a list moves from key K1 to K2, a commit that restores the old v1 files, signed by K1, is accepted, even though v2 no longer lists K1. That is a rollback to a dropped key.
- Evidence (trial, `rv/rollback.mjs`): root v1 (K1), then v2 listing K2 signed by K1, then a commit restoring v1's two files byte for byte. Result `trusted`, `trusts K1 again`.
- Why it matters: it breaks R5 as written. 2.0.0 has a single version, since only `approver init` writes the list, so it is not reachable today. But the walk exists "to keep later key changes possible without a format change" (brief R5), and a compromised old key is exactly what a rotation is meant to shut out.
- Proposed fix:
  - Skip a commit only when its (list, signature) content equals the version held by one of *its own parents*. That still covers the feature-branch merge it was added for, and a no-op merge.
  - Any other content must be signed by a key in the first parent's verified version, or is STOP if the first parent has none.
  - Add test `R5-rollback-to-dropped-key` (STOP), and keep `R5-root-on-branch` passing. Add a harness mutant restoring the any-version shortcut.

### F3 — P2 — No CHANGELOG entry, though the change breaks existing behaviour — resolved

- Category: docs / release risk.
- Where: `CHANGELOG.md` `[Unreleased]`. WP-R28a, c and d each added an entry; this diff adds none.
- What: consumers see three behaviour changes:
  - a repo with no approver key is BLOCKED (exit 2) where an artifact reaches a checkpoint;
  - a repo with a key list is BLOCKED in a shallow clone, so CI needs `fetch-depth: 0`;
  - `agentsmyth check` now exits 3 or 2 for refusals.

  Every gate also prints a trust-root line.
- Proposed fix: add a `### Breaking` bullet for the first two, and an `### Added` bullet for the trust-root check, the printed line and the exit codes, in the existing style.

### F4 — P3 — A failing git command reads as a shallow clone — resolved

- Category: error clarity.
- Where: `trust-root.mjs` `walk`. The exit status of the `log --diff-filter=A` and `rev-list` calls is not checked. On failure the output is empty, and the walk falls through to `shallowBlocked()`.
- What: a corrupt object store, or git failing for another reason, is reported as "shallow clone … Fix: git fetch --unshallow", which sends the human the wrong way. It still refuses, so nothing gets through.
- Proposed fix: check both statuses. On failure, return BLOCKED `could not read git history` naming the git command, with the fix `run git fsck, then re-run the check`. Add a test through a runner that fails `rev-list`.

### Resolution (fix pass, 2026-12-24, approved by the user: "Fix all")

- F1 — fixed: `GIT_SAFETY` on every git call; `R3-replace-forgery` and `R3-graft-forgery` STOP; `R3-git-safety-switches`; mutants `replace-refs-honoured`, `grafts-honoured`, `commit-graph-used`, `safety-not-applied`.
- F2 — fixed: the merge shortcut is limited to a verified version held by one of the commit's own parents; `R5-rollback-to-dropped-key` STOP and `R5-root-on-branch` still passes; mutants `rollback-allowed`, `merge-shortcut-off`.
- F3 — fixed: CHANGELOG `[Unreleased]` Breaking and Added entries.
- F4 — fixed: `historyBlocked`; `R4-history-unreadable`; mutant `history-failure-as-shallow`.

Evidence is in the task artifact's fix-pass log and Command Results.

## Checked and fine

- **Keyless BLOCK placement.** It sits after the `none` early return in `requireCheckpointApproval`, so it fires exactly where a checkpoint is declared, and only in `--phase` mode.
- **Exit-code pass-through.** Only `check-lifecycle` and `check-config` feed `noteRefusal`. Neither exits 2 or 3 for any other reason (`lib.mjs` `finish` exits 1). The `--staged` path runs `check-commit-coverage`, which never refuses with 2 or 3.
- **Tip ordering.** The index is checked before the working tree, and a valid staged v2 becomes the base for the working tree (`R6-staged-valid`, harness `tip-base-not-advanced`).
- **No bypass switch.** The module reads no environment variable (`R10-no-env`).
- **Setup copy.** `validators/check-config.mjs` resolves both new imports after build and runs standalone.
- **Shipping.** The bundle walks all of `src/workflow/`, so the global install gets `trust-root.mjs`. Consumer sweep 10/10.
- **Printed names.** `approverNameProblem` refuses control characters, so the trust-root line cannot carry terminal escapes from the list.
- **Source shape.** Neutral wording in shipped `src/` (conformance `shipped-neutrality`). `approval.mjs` still has no `child_process`.

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | — |
| P1 | 0 | 2 | F1, F2 | resolved |
| P2 | 0 | 1 | F3 | resolved |
| P3 | 0 | 1 | F4 | resolved |

## Requirement Coverage

| Manifest ID | Reviewed against | Status |
|---|---|---|
| R1 | `enforceTrustRoot` at gate entry; memo; `R1-*` | covered |
| R2 | `requireCheckpointApproval` keyless BLOCK; `R2-*`; checkpoint-approval `no-approver-key` | covered |
| R3 | root self-signature and note checks; `R3-*`, including the replace and graft forgeries | covered (F1 resolved) |
| R4 | shallow check before root lookup; `R4-*` | covered (F4 is message clarity only) |
| R5 | chain walk; `R5-*`, including the rollback | covered (F2 resolved) |
| R6 | index then working tree; `R6-*` | covered |
| R7 | removal across all parents, re-add, untracked; `R7-*` | covered |
| R8 | Ed25519 and runtime BLOCKED; `R8-*` | covered |
| R9 | `trustRootLine`; `R9-*` gate cases | covered |
| R10 | refusal text and source grep; `R10-*` | covered |
| RI1 | `package.json` diff | covered |
| RI2 | module boundary; `RI2-approval-git-free` | covered |
| RI3 | `setupValidators`; consumer sweep | covered |
| RI4 | suite wired in package.json, ci.yml, release.yml; conformance r22 | covered |
| RI5 | harness 39/39 after the fix pass | covered |
| RI6 | full run, 26 commands; mutation audit 0/248 | covered |
| RI7 | `ci.yml` `fetch-depth: 0` | covered (CI run at Test) |
| RI8 | `RI8-crlf`, `RI8-crlf-committed` | covered (native Windows a Test gap) |
| RI9 | push and CI | partial (Test-owned, not yet run) |
| RI10 | Notion Think-side alignment done | partial (Ship-owned) |

## Architecture Notes

- role: Staff Reviewer
- decision: F1 and F2 are P1. Each breaks a requirement as written, and each was reproduced, not reasoned about. F1 is the more serious: it needs no compromised key, only write access to `.git/`, which any local agent has.
- decision: F1's fix constrains git, not the repo. The gate ignores replacement refs, grafts and commit-graph for its own reads. An agent can still rewrite history, which is visible and is the limit the parent spec documents.
- constraint: environment variables an agent sets for its *own* gate run (`GIT_DIR`, `GIT_INDEX_FILE`, a fake `git` on PATH) are out of scope. They fool only that agent's own invocation, exactly as `--no-verify` would, and OS sandboxing is excluded by WP-R28. F1 differs because its state persists in `.git/` and fools the human's runs.
- downstream: WP-R28h inherits `gitRunner` for reading signatures from history; the hardening in F1 must stay in that one runner, not be re-derived.

## Verification Reviewed

| Item | Outcome | Notes |
|---|---|---|
| Task Phase 5 full run (26 commands) | accepted | exact commands and outcomes cited in the task |
| `mutation:audit` 0/248 | accepted | unchanged baseline |
| `trust-root:mutation` 33/33 | accepted | after two survivors were fixed in Build |
| Review trials `rv/rollback.mjs`, `rv/replace.mjs`, `rv/grafts.mjs`, `rv/hardened.mjs` | reproduce F1 and F2 | run against `3bebfad` |
| Fix pass: suite 62/62, harness 39/39, 26 CI commands exit 0 | accepted | task artifact Command Results |
| Push and CI | not run | Test-owned (RI9) |

## Residual Risk

- The pre-commit hook's `check --staged` path does not read the trust root, so a commit that only changes `workflow/approvers.yaml` passes the hook. The next `check-lifecycle` or `check-config` run STOPs on it. That is the scope the spec gives this piece ("gates" are `check-lifecycle` and `check-config`). Recorded, not a finding.
- After F1's fix, an agent can still forge history by rewriting it. That is visible in history, and the parent spec accepts it for 2.0.0.

## Recommendation

pass — F1 to F4 resolved in the fix pass the user approved ("Fix all"); the review trials that reproduced F1 and F2 are now suite cases. Test may start.
