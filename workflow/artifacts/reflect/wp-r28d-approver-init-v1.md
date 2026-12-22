---
slug: wp-r28d-approver-init
version: 1
artifact: reflect
status: done
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r28d-approver-init-v1.md
  - workflow/artifacts/plans/wp-r28d-approver-init-v1.md
  - workflow/artifacts/tasks/wp-r28d-approver-init-v1.md
  - workflow/artifacts/reviews/wp-r28d-approver-init-v1.md
  - workflow/artifacts/verify/wp-r28d-approver-init-v1.md
  - workflow/artifacts/ship/wp-r28d-approver-init-v1.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R28d approver init: the approver key and trust root - Reflect

## Inputs

- **Ship:** `workflow/artifacts/ship/wp-r28d-approver-init-v1.md`, recommendation `ship`. The user approved, verbatim: "Ship is approved".
- **Chain:** brief, plan, task, review, verify and ship are all on `feat/wp-r28d-approver-init`. This artifact goes on the same branch before the merge, as the user requires.
- **External evidence:**
  - PR https://github.com/JeelVankhede/agentsmyth/pull/79 is open into `release/2.0.0`.
  - CI run 51118352235 passed on `c083db0`.
  - The merge follows this artifact's commit, once CI on it is green.

## Outcome

- **Shipping:** PR #79 into `release/2.0.0`, merging after this commit. All 23 manifest IDs shipped, with no waivers. RI7 shipped with partial evidence (stubbed Windows only).
- **Release:** not applicable yet. Users get `approver init` with 2.0.0, after the WP-R28o release walk.
- **Source of truth:**
  - Notion WP-R28d was brought in line with the parent in Think.
  - It was updated with the shipped behaviour in Ship: PR, Notes, Last Reviewed, and acceptance ticked.
  - Status → Done and the Shipped Date follow the merge.
- **Rollback:** not triggered. If needed, revert the PR's merge commit on `release/2.0.0`.

## What Worked

- **Applying the WP-R28c lessons from the start paid off, twice.**
  - **Pushing at Test** (RI8) surfaced the Linux-only fixture defect (verify T1) inside Test, not at Ship.
  - **Fixtures made by the real binary, plus a structure test** (RI4), let a Node stand-in for minisign carry the suite with no network and no minisign in CI. The live runs then confirmed the stand-in hadn't hidden anything.
- **Reading minisign's source before framing the brief.** Three facts drove the design:
  - the key id is encrypted inside the `.key`, which is why the `.pub` is kept beside it;
  - minisign reads passphrases from a pipe, which is why the TTY check is the real barrier;
  - an empty passphrase still marks a key as encrypted, which led to Q1.

  None of these is in minisign's documentation, and the last one became a security requirement.
- **Review by trial.** All three findings came from putting the command into states a person reaches easily: five filesystem states, and Ctrl-C at each prompt under `expect`. Reading the diff had found none of them.
- **The committed mutation harness, from the start.** It forced three tests to assert the specific refusal, not just "some refusal", before it ran (task log). It killed all 67 mutants after the fix pass, including the 14 that remove each fix.
- **A live script that can be re-pointed.** The same `expect` script ran against the repo, the installed tarball and the downloader path, giving RI9 three independent passes for little extra cost.

## What Did Not Work

- **The fixture still depended on the host platform, despite the lesson.**
  - `newRepo()` made its base commit with whatever global git config a check had swapped in. macOS falls back to the account name, but Linux doesn't.
  - The WP-R28c lesson was about the *structure* of fixtures. This was about the *environment* the fixture setup runs in. The suite also didn't check that its setup succeeded, so a failed setup looked like a product refusal.
- **Interrupt handling wasn't in the brief or plan.**
  - Ctrl-C is the most natural thing to do at a passphrase prompt. Yet neither Think nor Plan asked what happens when the human stops halfway, after Q3 had promised that a re-run starts clean.
  - Review found it (F2), but it should have been a requirement.
- **Counting from memory, again.** The first task draft had four wrong check counts: 55, 27, 14 and 10, against real counts of 44, 24, 13 and 11. All were corrected from the suites' output before commit. It's the same failure mode as WP-R28c's verify claim.
- **Validator formats found by trial and error.** The ship artifact needed three attempts to satisfy `check-lifecycle`'s checkpoint parsing:
  - the Checkpoint line must be the bare name;
  - `Status: approved` takes no trailing period;
  - the quote must use the `User's own words (verbatim…)` form.

  The scope fence and skipped-checks table cost one try each. None of these formats is stated in the output schemas the skills point to.

## Surprises

- **minisign 2.0.1 accepts an empty passphrase** and stores the key as encrypted (`SLScB2`), the same header as a real key.
- **Node has no BLAKE2b-256.** `createHash('blake2b512', { outputLength: 32 })` throws "not XOF or invalid length". So minisign's key checksum can't be recomputed, and the empty-passphrase check compares the decrypted key id and public key instead.
- **SIGINT reaches Node too.** Ctrl-C at a terminal goes to the whole foreground process group, so a Node parent dies along with the minisign it spawned through `spawnSync`. A no-op SIGINT listener installed for the duration keeps Node alive; once removed, the queued signal is not re-delivered. Proven by a child-process test and the live run.
- **`readline/promises` `question()` rejects with `AbortError` on Ctrl-C**, which surfaced as a raw stack trace.

## Manifest Coverage Retrospective

| Manifest ID | Outcome | Evidence path | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; installed-package STOP | shipped as scoped; verified yes |
| R2 | shipped | verify R2 row; live `ensureTool` download | shipped as scoped; verified yes |
| R3 | shipped | verify R3 row; review F1 | filesystem errors BLOCKED (F1); Q2 tighten-and-warn |
| R4 | shipped | verify R4 row; review F3 | key reuse announced (F3) |
| R5 | shipped | verify R5 row; `D-R5-*` on real keys | empty-passphrase refusal (Q1) |
| R6 | shipped | verify R6 row; review F2 | Ctrl-C/Ctrl-D exits 130 |
| R7 | shipped | verify R7 row; verify T1 | the fixture fix made the test correct on Linux |
| R8 | shipped | verify R8 row; live signatures verify | shipped as scoped; verified yes |
| R9 | shipped | verify R9 row; review F2 | polyrepo-member out of scope (OI-127) |
| R10 | shipped | verify R10 row | checked before staged files; message suffix (deviations recorded) |
| R11 | shipped | verify R11 row | shipped as scoped; verified yes |
| R12 | shipped | verify R12 row | shipped as scoped; verified yes |
| RI1 | shipped | ship RI1 row | no dependency change |
| RI2 | shipped | verify RI2 row | shipped as scoped; verified yes |
| RI3 | shipped | verify RI3 row; live runs | the passphrase is typed only into minisign |
| RI4 | shipped | verify RI4 row | stand-in vs real 2.0.1, field by field |
| RI5 | shipped | CI run 51118352235 runs `approver:test` | shipped as scoped; verified yes |
| RI6 | shipped | `approver:mutation` 67/67 | harness committed |
| RI7 | shipped (partial evidence) | verify RI7 row | stubbed `win32` only (OI-128) |
| RI8 | shipped | CI runs 51116141086 (fail, T1) and 51118352235 (pass) | pushed at Test |
| RI9 | shipped | verify Manual QA 1, 2 and 3 | three live passes, real minisign 2.0.1 |
| RI10 | shipped | ship Source-of-Truth Status | Done and Shipped Date after the merge |
| RI11 | shipped | verify RI11 row | formats ready for WP-R28e |

## Deferred

none. Every ID shipped. The partial evidence on RI7 and the polyrepo gap are carried as follow-ups.

## Source-of-Truth Outcome

Notion WP-R28d was updated on 2026-12-22.

- **Think:** aligned with the parent's SLH-DSA revision; the Q1, Q2 and Q3 decisions recorded.
- **Ship:**
  - the shipped behaviour: interrupts, filesystem errors, key-reuse line, already-set-up order, R10 suffix;
  - polyrepo-member out of scope;
  - a "Shipped" section with the approvers-record format and the LF note for WP-R28e;
  - acceptance ticked;
  - PR #79, Notes, Last Reviewed.

Still to do after the merge: Status → ✅ Done and the Shipped Date.

## Learning Candidates

- **Candidate learning:** fixture setup must not depend on the host environment, and must fail loudly.
  - Give every scratch git repo an explicit identity.
  - Throw when setup fails, so a broken fixture can't pass as a product refusal.
  - This extends WP-R28c's "fixtures mirror the real thing" from the fixture's structure to its environment.
  - Source: verify T1; CI run 51116141086.
  - propose-only
- **Candidate learning:** for any command with an interactive step, Think asks what happens if the human stops at each prompt (Ctrl-C, Ctrl-D, closing the terminal), and the brief states the required end state.
  - Source: review F2.
  - propose-only
- **Candidate validator update:** state the exact checkpoint-approval format that `check-lifecycle` parses in the Ship and Think output schemas, or make the parser accept the obvious variants: a Checkpoint line with a description, `approved.`, and `User response (verbatim)`.
  - Source: three Reflect-gate failures on the ship artifact this run.
  - propose-only

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status |
|---|---|---|---|
| Support `approver init` in polyrepo-member repos (decide where the trust root is committed) | maintainer | brief: `approver-init-polyrepo` (OI-127) | open |
| Run `approver init` natively on Windows: ACLs, Ctrl-C delivery, minisign.exe | maintainer | brief: `approver-init-windows` (OI-128, pairs with OI-125) | open |
| WP-R28e verifies `approvers.yaml` over LF-normalised bytes, with `parseApprovers` and `parseApproversRecord` | maintainer | WP-R28e brief (already planned) | open |

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-22-wp-r28d-approver-init.md`.

## Architecture Notes

- role: Project Manager
- decision: RI7 is recorded as shipped with partial evidence, not deferred. Windows logic is unit-tested with a stubbed platform, and OI-128 tracks a native run.
- decision: the polyrepo gap is a follow-up (OI-127), not a WP-R28d defect. The brief's A3 scoped init to a single git repo.
- constraint: no curated learning was edited, because the user did not request curation.
- downstream:
  - WP-R28e reads the trust root with this piece's formats.
  - WP-R28g reuses key selection and checks.
  - The interrupt pattern (`shielded()` and exit 130) applies to `agentsmyth approve`, which also hands the terminal to minisign.

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI.
- [x] Every follow-up has a named owner and suggested artifact title, and is persisted in `workflow/artifacts/open-items.yaml` (OI-127, OI-128); the WP-R28e item is already planned work.
- [x] Learning candidates tagged propose-only.
- [x] orchestration.status: done, next_phase: done.
