---
slug: wp-r31m-change-checks
version: 2
artifact: reflect
status: done
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v2.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v2.md
  - workflow/artifacts/verify/wp-r31m-change-checks-v2.md
  - workflow/artifacts/ship/wp-r31m-change-checks-v2.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R31m — Change checks, v2 - Reflect

## Inputs

- Brief through Ship for `wp-r31m-change-checks` v2, plus the v1 reflection as a structural precedent.
- Current repo state: `feat/wp-r31m-v2-hardening` at `0dd6b7e`; clean at restore. Ship records slice 1 as PR #84 and slice 2 as PR #85, stacked.
- Review rounds 1–5, Build task Parts A–G, Verify, and Ship are the evidence for this reflection.

## Outcome

- **Requirements:** all 30 active IDs (R1–R19, RI1–RI11) are marked shipped in Ship. Slice 1 has hosted CI evidence on Ubuntu, macOS and Windows with Node 20. Slice 2 passed its local checks; Ship records its hosted CI as pending until #85 is retargeted to `release/2.0.0`.
- **Review:** five rounds found and closed successive issues. Round 5 is `pass-with-risk`; no P0–P2 remains open. G4 and K1–K3 remain in the ledger as OI-139–OI-142, and the config-write residual risk is OI-143.
- **Policy:** Q6/Q8/Q9/Q10/Q11 define which Git inputs are trusted and when the checker refuses to judge. Q5 defines converted-file counts from stored blobs, so a one-line edit to a large LFS-style file can count as a whole-file rewrite and exceed the limit (Verify T1; Review G4/OI-139 covers the deletion side).
- **Recorded decisions:** decided by the user in chat on 2026-12-30: Q5 counts converted files from stored blob bytes against disk bytes, without smudging, so a pure move counts as a rewrite. The resulting Q6/Q8/Q9/Q10/Q11 contract requires independent starting-content evidence for converted paths and fails closed without it; refuses conversion attributes from global/system attribute files; refuses globally defined drivers whose defining file is inside the worktree or Git directory; trusts an identical local driver copy only when its keys and values match a trusted global/system definition; and judges `core.worktree` only when it resolves to the actual worktree, refusing a redirect (Task Parts E–G).
- **PRs:** #84 was green in the Ship evidence. #85 was stacked on #84 and needed retargeting before its CI run. No merge, release, or deployment is claimed here.
- **Waivers:** none.
- **Release:** not applicable; the change targets the unreleased 2.0.0 line. **Source of truth:** not required by config (`providers: []`). **Rollback:** no release or deployment occurred; Ship records closing the PRs before merge or reverting a merge through a PR.

## What Worked

- **Repeated probes against Git's actual view.** The rounds turned new attack classes into concrete checks: filters and attribute sources (Rounds 1–3), replace objects and `core.worktree` redirection (Round 4), then batching limits and name-byte handling (Round 5). A single threat-model pass over every input that can alter Git's observed tree, attributes, settings, object reads, path lists and output limits would likely have exposed these classes together. For each input, compare the checker against the same fixture unstaged, staged and committed, and inject hostile config/environment/ref state. The rounds show that reading only `checkChange`'s direct code paths was insufficient; indirect settings lookup and Git subprocess behavior also mattered. Evidence: Review rounds 1–5 and the corresponding Build regressions.
- **Measured size after each slice.** Slice 1 was 1,369 changed lines and slice 2 was 1,383, each under the 1,500 warning. The Plan estimated v2 at about 440 lines, so both estimates were materially below actual. Measuring the final `git diff --numstat` by slice made the warning visible before handoff (Plan §Size; Task Parts C and G).
- **Failure-first regression evidence.** Review findings were rerun against the preceding implementation and then against the fix; Part G's 11 checks failed on `bc73275` and passed at 164/164 on the final library (Task Part G; Review Round 5; Verify).
- **Explicit boundaries for trusted Git inputs.** The trust questions separated Git's data and configuration sources from repo-controlled sources and made refusal behavior testable. The coverage rows retain the resulting consequences instead of treating them as incidental implementation details.

## What Did Not Work

- **The first Review attempt stopped at its entry gate.** Build task records still had `in-progress` status, so Review could not enter. Candidate rule: before handing off a final Build part, set both task status fields to `ready-for-next-phase` and run the Review entry gate as a handoff check (Task record; RULES Task record rules).
- **Coverage did not read IDs in prose.** The validator credited structured tags in the Changed Files table, not task-record ID mentions in prose. Candidate rule: put one path and its manifest IDs in each structured Changed Files row, then use the validator's recognized form; do not rely on nearby narrative to establish coverage (Review F5; Task §Changed Files).
- **The estimate had no calibration step.** The 440-line estimate missed actual slices of 1,369 and 1,383. Candidate rule: estimate by concrete changed-file categories and known prior deltas, then compare each slice's measured count with its estimate before accepting the next slice (Plan §Size; Task Parts C and G).
- **Hosted CI time was variable.** PR #84 attempt 1 waited about 45 minutes; attempt 2's macOS job was cancelled for runner acquisition/capacity, and attempt 3 passed without code changes. Candidate rule: record queued time and runner-side cancellation separately from product failures, and use a bounded retry decision based on the provider's reported reason (Ship §PR / CI Readiness).
- **Provider content-filter interruption:** no v2 lifecycle artifact records this event. It is not included as a verified process fact.

## Surprises

- Each of five Review rounds exposed another class of Git-view redirection or failure: filter behavior, replace refs, attribute sources, `core.worktree`, and batched-output limits. The useful unifying check is a Git trust-boundary matrix that asks, for each command and each input source, what controls the base tree, worktree, index, attributes, filters, path enumeration and output size.
- Q5's stored-blob counting makes a small working-tree edit to a large converted/LFS-style file count as a rewrite. This is the expected consequence of the chosen rule, not an implementation regression (Verify T1).
- Slice estimates were low by roughly a factor of three; both actual slices landed near the warning limit despite separate PRs.

## Manifest Coverage Retrospective

The shipped status and final verification evidence come from Ship's Requirement Coverage and Verify's Manifest Coverage. `yes` means the ID has passing local verification; for slice 2 the hosted #85 run remains pending per Ship.

| Manifest ID | Shipped as scoped | Verified | Ship status | Post-ship issues | Evidence / notes |
|---|---|---|---|---|---|
| R1 | yes | yes | shipped | none recorded | Ship R1; Verify R1; Review round 5 |
| R2 | yes | yes | shipped | OI-142 test gap | Ship R2; Verify R2; Review K3 |
| R3 | yes | yes | shipped | none recorded | Ship R3; Verify R3 |
| R4 | yes | yes | shipped | none recorded | Ship R4; Verify R4 |
| R5 | yes | yes | shipped | none recorded | Ship R5; Verify R5 |
| R6 | yes | yes | shipped | none recorded | Ship R6; Verify R6 |
| R7 | yes | yes | shipped | none recorded | Ship R7; Verify R7 |
| R8 | yes | yes | shipped | OI-139; OI-140 | Ship R8; Verify R8; Review G4/K1 |
| R9 | yes | yes | shipped | none recorded | Ship R9; Verify R9 |
| R10 | yes | yes | shipped | OI-142 test gap | Ship R10; Verify R10; Review K3 |
| R11 | yes | yes | shipped | none recorded | Ship R11; Verify R11; Review coverage table |
| R12 | yes | yes | shipped | none recorded | Ship R12; Verify R12 |
| R13 | yes | yes | shipped | none recorded | Ship R13; Verify R13 |
| R14 | yes | yes | shipped | none recorded | Ship R14; Verify R14 |
| R15 | yes | yes | shipped | OI-141 edge case | Ship R15; Verify R15; Review K2 |
| R16 | yes | yes | shipped | OI-142 test gap | Ship R16; Verify R16; Review K3 |
| R17 | yes | yes | shipped | none recorded | Ship R17; Verify R17 |
| R18 | yes | yes | shipped | none recorded | Ship R18; Verify R18 |
| R19 | yes | yes | shipped | none recorded | Ship R19; Verify R19 |
| RI1 | yes | yes | shipped | OI-143 config race | Ship RI1; Verify RI1; Review residual risk |
| RI2 | yes | yes | shipped | none recorded | Ship RI2; Verify RI2 |
| RI3 | yes | yes | shipped | OI-139; Q6 accepted risk | Ship RI3; Verify RI3/T1; Review G4 |
| RI4 | yes | yes | shipped | none recorded | Ship RI4; Verify RI4 |
| RI5 | yes | yes | shipped | none recorded | Ship RI5; Verify RI5 |
| RI6 | yes | yes | shipped | none recorded | Ship RI6; Verify RI6 |
| RI7 | yes | yes | shipped | OI-140, OI-141, OI-143 | Ship RI7; Verify RI7; Review K1/K2 and residual risk |
| RI8 | yes | yes | shipped | OI-141 | Ship RI8; Verify RI8; Review K2 |
| RI9 | yes | yes | shipped | none recorded | Ship RI9; Verify RI9 |
| RI10 | yes | yes | shipped | OI-141 | Ship RI10; Verify RI10; Review K2 |
| RI11 | yes | yes | shipped | none recorded | Ship RI11; Verify RI11; Review round 5 |

## Deferred

No active requirement is deferred. OI-136–OI-143 are follow-ups for edge cases, residual risk, or validator/process improvements; they do not change the shipped manifest status.

## Source-of-Truth Outcome

Not required by repository config (`workflow/config/source-of-truth.yaml`: optional, no providers). Ship notes that the WP-R31m Notion page lags the v2 decisions and trust rule; that follow-up is outside the eight OI entries listed for this chain and is not edited here.

## Learning Candidates

- **Candidate learning:** Before implementing a Git-based checker, make a threat-model matrix of every external input that can redirect each Git invocation: environment variables, config scopes/includes, refs, worktree and index paths, attributes, filters, pathspecs and process/output limits. Exercise each mutation in unstaged, staged and committed states; include indirect helper calls. Source: Review rounds 1–5 and Build Parts C–G — propose-only.
- **Candidate learning:** For multi-slice work, record estimates by file and change category, then update the estimate after the first measured slice. Treat an estimate far below a slice's measured size as a planning signal before starting the next slice. Source: Plan §Size; Task Part C and Part G — propose-only.
- **Candidate template update:** Require Build handoff to record both task status fields as ready and use structured, one-path-per-row Changed Files entries with manifest IDs in a validator-recognized location. Source: Task record and Review F5 — propose-only.

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status | Affected IDs |
|---|---|---|---|---|
| Preserve a trailing space from `rev-parse --show-toplevel` and test a worktree with that name | workflow owner | WP-R31m follow-up brief OI-136 | open | RI7 |
| Preserve a trailing tab from `git config --global --path --get core.excludesFile`; test trusted and untrusted rules | workflow owner | WP-R31m follow-up brief OI-137 | open | RI7 |
| Pair scope-fence task and plan by version; add conformance and violation fixtures | a follow-up chore | Validator follow-up brief OI-138 | open | R11 |
| Decide whether converted-file deletions need a separate signal; cover unstaged and committed deletion | workflow owner | WP-R31m follow-up brief OI-139 | open | R8, RI3 |
| Split removed-blob batches by bytes as well as count and add a red-first check | workflow owner | WP-R31m follow-up brief OI-140 | open | R8, RI7 |
| Recognize starting `.gitignore` files by raw name bytes and read by object ID; add the ignored non-UTF-8-folder case | workflow owner | WP-R31m follow-up brief OI-141 | open | RI7, RI8, RI10 |
| Add a check for a converted file replaced by a folder in every state | workflow owner | WP-R31m follow-up brief OI-142 | open | R2, R10, R16 |
| Prevent or detect `.git/config` changes during a check that can alter trusted filter drivers | workflow owner | WP-R31m follow-up brief OI-143 | open | RI1 |

These eight entries already exist once each as open items in `workflow/artifacts/open-items.yaml`; no ledger changes were needed. No active R/RI is deferred or waived.

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-30-wp-r31m-change-checks-v2.md`.

## Architecture Notes

- role: Project Manager
- decision: keep all three learning candidates propose-only. The first consolidates the five review rounds into one threat-model method; the second captures the planning miss; the third makes task handoff and coverage tags machine-readable.
- decision: preserve Q5 counting behavior and its consequence as recorded policy. Follow-ups OI-136–OI-143 stay open; none is claimed complete by Reflect.
- constraint: PR #84 is green in Ship evidence; PR #85 hosted CI is pending retarget. No merge or release outcome is claimed.
- assumption: the eventual #85 CI run will exercise the slice 2 changes with the same configured matrix; Ship owns that evidence.
- downstream: workflow owner handles OI-136–OI-143. Slice 2's PR must be retargeted and checked before its merge.

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI (30).
- [x] Every follow-up has an owner and suggested title and is already present in the live open-items ledger.
- [x] Learning candidates are tagged propose-only.
- [x] Outcome states PR/CI, release, source-of-truth and rollback status with evidence or not-applicable status.
- [x] No curated learning file was edited; no finding-quality row for this chain needed closure.
- [x] `orchestration.status: done`, `next_phase: done`.
