---
slug: wp-r28e-trust-check
version: 1
artifact: reflect
status: done
created: 2026-12-25
updated: 2026-12-25
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
  - workflow/artifacts/plans/wp-r28e-trust-check-v1.md
  - workflow/artifacts/tasks/wp-r28e-trust-check-v1.md
  - workflow/artifacts/reviews/wp-r28e-trust-check-v1.md
  - workflow/artifacts/verify/wp-r28e-trust-check-v1.md
  - workflow/artifacts/ship/wp-r28e-trust-check-v1.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R28e trust check from git history - Reflect

## Inputs

- **Ship:** `workflow/artifacts/ship/wp-r28e-trust-check-v1.md`, recommendation `ship`. The user approved, verbatim: "Ship is approved".
- **Chain:** brief, plan, task, review, verify and ship are all on `feat/wp-r28e-trust-check`. This artifact goes on the same branch before the merge.
- **External evidence:**
  - PR https://github.com/JeelVankhede/agentsmyth/pull/80 is open into `release/2.0.0`.
  - CI run 51637488976 passed on `e2063a3`.
  - The merge follows this artifact's push, once CI on it is green.

## Outcome

- **Shipping:** PR #80 into `release/2.0.0`, merging after this commit. All 20 manifest IDs shipped, with one scope waiver (`CHANGELOG.md`, for Review F3). RI8 shipped with stubbed Windows evidence only.
- **Release:** not applicable yet. Consumers get the trust check with 2.0.0, after the WP-R28o release walk.
- **Source of truth:**
  - Notion WP-R28e was brought in line with the parent in Think.
  - In Ship it gained a "Shipped 2026-12-25 (PR #80)" section, the PR link, and Last Reviewed.
  - Status → Done and the Shipped Date follow the merge.
- **Rollback:** not triggered. If needed, revert the merge commit on `release/2.0.0`.

## What Worked

- **The mutation harness found a security bypass, not just weak tests.** Two of its first 32 mutants survived.
  - Following `removal-at-head-allowed` showed that `git merge -s ours` of the branch holding the root dropped the list. git's default history simplification then hid that the list ever existed, so the repo read as keyless.
  - The suite had passed 41/41 and then 55/55 before the harness ran. A green first run proved nothing about the walk.
- **Review by trial, not by reading.** Each suspicion became a scratch script against the committed code before it became a finding:
  - `rv/rollback.mjs` showed F2, a dropped key restored;
  - `rv/replace.mjs` and `rv/grafts.mjs` showed F1, the gate trusting an agent's key;
  - `rv/hardened.mjs` proved the fix before it was written.

  Both P1s arrived with evidence and a tested remedy.
- **Trials in Think and Plan settled git behaviour early.** T1 (`--full-history` keeps the merge) and T2 (in a shallow clone, `--diff-filter=A` names the boundary commit) became a plan ordering rule and a test, instead of a surprise in Build.
- **WP-R28d's live script was reusable as a source of real fixtures.** Running `live-pty.exp` with real minisign 2.0.1, then this WP's gates on its output, tested the two pieces' format contract end to end, which no suite does.

## What Did Not Work

- **A design change in Build widened what was trusted, and no one noticed until Review.**
  - The "already-verified version" shortcut fixed a real false STOP (a root made on a feature branch).
  - But it accepted any version seen anywhere, which allowed rollbacks (F2).
  - The task log recorded the change and its reason, but not what it newly allowed.
- **The first harness run cost about 12 minutes, and so did each later one.** Every mutant re-runs the whole suite, about 15 s, most of it scrypt in the double's key generation. Acceptable, but a cheaper key fixture (pre-generated keys) would make each harness run a few minutes.
- **Two Bash calls were denied.** One deleted a directory with `rm -rf`, the other used temp files in `/tmp`. Both were retried within the scratchpad. One throwaway syntax check imported the harness module and so ran the whole harness by accident; it happened to be the run that was needed.
- **CI does not run on feature-branch pushes.** Test needed a second approval to open a draft PR. Planning did not foresee it, although WP-R28d hit the same thing.

## Surprises

- `--no-replace-objects` does not disable grafts. git 2.46 still honours `.git/info/grafts` with only a deprecation hint, and `GIT_GRAFT_FILE` is the switch.
- Default history simplification can hide a file's entire history through one TREESAME merge. That is git working as designed, and exactly wrong for a security check.

## Manifest Coverage Retrospective

| Manifest ID | Outcome | Evidence path | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row | shipped as scoped, plus `agentsmyth check` keeping exit 3 and 2 |
| R2 | shipped | verify R2 row | message follows `formatRefusal` (recorded deviation) |
| R3 | shipped | verify R3 row; review F1 | hardened against replace refs, grafts and commit-graph |
| R4 | shipped | verify R4 row; review F4 | shallow before root lookup; failed history reads are their own BLOCKED |
| R5 | shipped | verify R5 row; review F2 | merges take only a parent's verified version; rollbacks STOP |
| R6 | shipped | verify R6 row | shipped as scoped; verified yes |
| R7 | shipped | verify R7 row | removal judged across all parents (harness finding) |
| R8 | shipped | verify R8 row | shipped as scoped; verified yes |
| R9 | shipped | verify R9 row | shipped as scoped; verified yes, live |
| R10 | shipped | verify R10 row | shipped as scoped; verified yes |
| RI1 | shipped | verify RI1 row | no dependency added |
| RI2 | shipped | verify RI2 row | `approval.mjs` still git-free |
| RI3 | shipped | verify RI3 row | setup copy carries both modules |
| RI4 | shipped | verify RI4 row | suite in CI and release |
| RI5 | shipped | verify RI5 row | harness 39/39; not in `mutation:audit` by decision |
| RI6 | shipped | verify RI6 row | 26 commands green; audit 0/248 |
| RI7 | shipped | verify RI7 row | `fetch-depth: 0` |
| RI8 | shipped | verify RI8 row | stubbed CRLF only; native Windows open (OI-125) |
| RI9 | shipped | ship RI9 row | CI run 51637488976 |
| RI10 | shipped | ship Source-of-Truth Status | Done after merge |

## Deferred

none. Every manifest ID shipped. The gaps are recorded as follow-ups and residual risk.

## Source-of-Truth Outcome

- Notion WP-R28e: Think-side revision (2026-12-24), then the Ship section and properties (2026-12-25). Status → Done and Shipped Date after the merge.
- Parent WP-R28 not edited. Its R2 shallow-clone wording is narrowed by Q2, recorded on the child page for WP-R28o to reconcile.

## Learning Candidates

- **Candidate learning:** any check that reads git history for a security decision must pin git's view of history:
  - full history, with no simplification;
  - no replacement refs;
  - no grafts;
  - no commit-graph.

  Every history read should also be tested against a merge that drops the file. Each of these is local state an agent can set, and each fooled this gate until found.
  - Source: Build harness finding (merge -s ours); review F1.
  - propose-only
- **Candidate learning:** when Build widens what a check accepts in order to remove a false refusal, the task log records what the change newly *allows*, not only what it fixes, and Review trials that.
  - Source: review F2 (the verified-version shortcut).
  - propose-only
- **Candidate process update:** in this repo, Test's plan includes opening a draft PR into `release/**`, since `ci.yml` does not run on feature-branch pushes. Ask for both pushes in one approval.
  - Source: Test (this run) and WP-R28d.
  - propose-only

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status |
|---|---|---|---|
| Decide whether `check --staged` reads the trust root when the key list is staged | workflow owner | open item OI-129 | open |
| Run `agentsmyth approver init` in this repo after `prepare` from `release/2.0.0` | maintainer | open item OI-130 | open |
| Native Windows run of the trust check | maintainer | existing OI-125 (Windows CI) | open |
| Reconcile parent WP-R28 R2's shallow-clone wording with Q2 | maintainer | WP-R28o release walk (already planned) | open |

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-25-wp-r28e-trust-check.md`.

## Architecture Notes

- role: Project Manager
- decision: RI8 is recorded as shipped with stubbed evidence, not deferred. Native Windows is tracked by OI-125.
- decision: the `check --staged` gap is a follow-up (OI-129), not a defect: the brief scoped the gates to `check-lifecycle` and `check-config`.
- constraint: no curated learning was edited, because the user did not request curation.
- downstream:
  - WP-R28h reads the trusted approvers from `verifyTrustRoot()`, and must keep every history read in `gitRunner`.
  - WP-R28k reuses the version check for the signed policy.

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI.
- [x] Every follow-up has a named owner and suggested artifact title, and is persisted in `workflow/artifacts/open-items.yaml` (OI-129, OI-130) or already tracked (OI-125, WP-R28o).
- [x] Learning candidates tagged propose-only.
- [x] orchestration.status: done, next_phase: done.
