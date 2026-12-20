---
slug: wp-r28a-approval-library
version: 1
artifact: reflect
status: done
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - workflow/artifacts/briefs/wp-r28a-approval-library-v1.md
  - workflow/artifacts/plans/wp-r28a-approval-library-v1.md
  - workflow/artifacts/tasks/wp-r28a-approval-library-v1.md
  - workflow/artifacts/reviews/wp-r28a-approval-library-v1.md
  - workflow/artifacts/verify/wp-r28a-approval-library-v1.md
  - workflow/artifacts/ship/wp-r28a-approval-library-v1.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R28a shared approval library - Reflect

## Inputs

- Ship: `workflow/artifacts/ship/wp-r28a-approval-library-v1.md`, recommendation `ship`. The user approved the merge verbatim: "Yes, merge it".
- Full chain present: brief, plan, task, review, verify, ship.
- External evidence:
  - PR https://github.com/JeelVankhede/agentsmyth/pull/76 is `MERGED` into `release/2.0.0` at 2026-12-20T10:11:55Z. The merge commit is `f02f8f7`.
  - CI run 50611661767 on the final head `20092f7` finished with `conclusion: success`.

## Outcome

- **Merged:** PR #76 into `release/2.0.0` (`f02f8f7`). All 13 manifest IDs shipped. There were no waivers.
- **Release:** not applicable yet. Nothing is published; the work reaches users with 2.0.0 after the WP-R28o release walk.
- **Source of truth:** the WP-R28a Notion page is set to ✅ Done with Shipped Date 2026-12-20, and its Notes record the merge commit. During Ship, the WP-R28, WP-R28c and WP-R29a pages and the 2.0.0 plan were updated.
- **Rollback:** not triggered. If needed, the action is to revert `f02f8f7` on `release/2.0.0`.

## What Worked

- **Checking the verifier against an independent signature first.**
  - Before running the minisign binary, the library verified minisign's own 2.0.1 release signature (key id `EC397B3FC88C4E9D`).
  - That one check proved the parser, the message construction, the `minisign` context and the SPKI import, all against bytes we didn't produce.
  - It also caught the tab-in-trusted-comment bug, because the real trusted comment contains tabs (task log).
- **A hand mutation pass through the `APPROVAL_LIB` seam.**
  - The repo's mutation audit can't target `approval.mjs`.
  - Running 46 mutants on scratch copies found a real gap, the verify public-key guard, which led to `R4-ed25519-pub`.
  - The tracked file was never touched.
- **Review found a real P1 before any signature existed.**
  - F1, lossy UTF-8 hashing, was shown by an actual trial (`\xff` vs `\xfe` hashed the same).
  - Fixing it at this point cost nothing. After WP-R28g it would have invalidated real signatures.
- **An autocrlf clone as a stand-in for Windows.** It exercised the `* -text` fixtures and the CRLF canonicalisation without needing a Windows host.

## What Did Not Work

- **Work began on the release branch.** The first artifacts were written on `release/2.0.0` itself until the user flagged it ("WHY HAVE YOU NOT CREATED A NEW BRANCH FROM 2.0.0?"). No source file had been edited, but the global rule says to branch first and it wasn't followed. (Task, Before edits row.)
- **The scope-fence Touches problem recurred.**
  - Plan Phase 1 said "three workflows" instead of naming backticked paths, so `check-scope-fence` failed at Review.
  - The same friction is recorded in `workflow/learnings/sessions/2026-10-11-upgrade-hardening-1-1-1.md`.
  - The raw note didn't stop it happening again.
- **The `notion:WP-R28a` upstream entry was misread.** The hand YAML parser treated it as a mapping even when quoted, so the entry was renamed to `notion-wp-r28a` to work around it. The parser behaviour wasn't investigated.
- **Shipped-neutrality bit late.** Comments in `approval.mjs` mentioned WP-R28/WP-R31. `conformance:test` flagged them at Build, which also made `finding-closure` F1.2 fail. Shipped source must not name internal work packages, and this was only learned from the failure.
- **RI5 was met by a substitute.** The brief asked for `npm run mutation:audit` "covering the new module". The audit only targets validators containing `errors.push(`, so it can't. The hand pass (`mutate.mjs`, 46/46 killed) stood in, but it lives in the session scratchpad and isn't committed, so the evidence can't be reproduced from the repo.

## Surprises

- **Node 24.8's documentation lists the wrong OID for SLH-DSA-SHA2-128s** (.22 instead of .20). The SPKI prefix had to be derived from the spec and checked against the release signature.
- **minisign 2.x `.minisig2` has no global-signature line.** The main signature covers the trusted comment directly. Copying the 0.12 layout from earlier notes would have been wrong.

## Manifest Coverage Retrospective

| Manifest ID | Outcome | Evidence path | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; CI 91/91 | shipped as scoped; verified yes |
| R2 | shipped | verify R2 row | shipped as scoped; verified yes |
| R3 | shipped | verify R3 row | shipped as scoped; tab/UTF-8 fix from the release-asset check |
| R4 | shipped | verify R4 row; release-asset check | shipped as scoped; verified yes |
| R5 | shipped | verify R5 row; review F1 | changed to byte-level (latin1) canonicalisation at Review F1, within the requirement's "byte for byte" wording |
| R6 | shipped | verify R6 row; review F5 | sidecar name `brief-v1.council.md` decided by the user |
| R7 | shipped | verify R7 row; review F2 | orchestration carve-out added at Review F2 |
| RI1 | shipped | ship RI1 row | no dependency change |
| RI2 | shipped | verify RI2 row | bundle FILE block present; consumer-sweep 10/10 |
| RI3 | shipped | fixtures README; verify Manual QA | secret keys kept out of the repo |
| RI4 | shipped | verify RI4 row | wrappers still stop but flatten 2/3 to 1; propagation is OI-122 |
| RI5 | shipped (partial evidence) | verify Automated Checks | `mutation:audit` can't target the module; the hand pass stood in, but the harness isn't committed (OI-124) |
| RI6 | shipped | CI run 50611661767 on Node 24 | the 24.8.0 floor itself wasn't run (24.11/24.24 only) |

## Deferred

none. Every ID shipped. The partial evidence on RI4 and RI5 is carried as follow-ups.

## Source-of-Truth Outcome

Notion was updated (see Outcome). Applied 2026-12-20: WP-R28a Status ✅ Done, Shipped Date 2026-12-20; one acceptance box ticked. The box "Library used by every later WP-R28 piece" is left unticked, because that can only be true once those pieces exist.

## Learning Candidates

- **Candidate learning:** Create the work branch off the release branch before writing the first artifact, Brief included. Every work piece gets its own branch.
  - Source: task artifact "Before edits" row; the user's correction this session.
  - propose-only
- **Candidate validator update:** Give `check-scope-fence` an earlier warning, or have Plan's own exit check flag a phase Touches line with no backticked path.
  - Source: review re-review note and the 2026-10-11 session. It is the second occurrence, so a raw note alone hasn't prevented it.
  - propose-only
- **Candidate learning:** Before trusting a new crypto or format parser, verify a real upstream-signed artifact with it before running the upstream tool. An independent known-good input catches format assumptions that self-generated fixtures can't.
  - Source: task release-asset check; the tab bug.
  - propose-only

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status |
|---|---|---|---|
| Propagate exit codes 2 (BLOCKED) and 3 (STOP) through `agentsmyth check` and `.githooks/pre-commit` instead of flattening to 1 (RI4) | maintainer | WP-R28h scope (OI-122) | open |
| Investigate why the hand YAML parser reads a quoted `"a:b"` list scalar as a mapping; fix or document it | workflow owner | brief: `yaml-quoted-colon-scalar` (OI-123) | open |
| Make the approval-library mutation evidence reproducible: commit the hand-mutation harness, or extend `mutation:audit` to modules without `errors.push(` (RI5) | workflow owner | brief: `mutation-audit-non-validator-modules` (OI-124) | open |

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-20-wp-r28a-approval-library.md`.

## Architecture Notes

- role: Project Manager
- decision: RI5 is recorded as shipped with partial evidence rather than deferred. The 46/46 mutation result exists, but it isn't reproducible from the repo; OI-124 owns closing that gap.
- decision: the WP-R28a acceptance box "used by every later piece" stays open in Notion. Ticking it now would claim something that isn't yet true.
- constraint: no curated learning was edited, because the user did not request curation.
- downstream:
  - WP-R28c and WP-R28d build on `approval.mjs` next.
  - WP-R28h must take OI-122.
  - Every later WP-R28 piece branches off `release/2.0.0` as its own branch.

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI.
- [x] Every follow-up has a named owner and suggested artifact title, and is persisted in `workflow/artifacts/open-items.yaml` (OI-122..OI-124).
- [x] Learning candidates tagged propose-only.
- [x] orchestration.status: done, next_phase: done.
