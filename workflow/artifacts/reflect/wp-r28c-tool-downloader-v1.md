---
slug: wp-r28c-tool-downloader
version: 1
artifact: reflect
status: done
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/plans/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/tasks/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/reviews/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/verify/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/ship/wp-r28c-tool-downloader-v1.md
orchestration:
  phase: reflect
  status: done
  next_phase: done
  blockers: []
  user_checkpoint: none
---

# WP-R28c pinned tool downloader - Reflect

## Inputs

- **Ship:** `workflow/artifacts/ship/wp-r28c-tool-downloader-v1.md`, recommendation `ship`. The user approved verbatim: "Run reflect first, commit it and then merge".
- **Chain:** brief, plan, task, review, verify and ship are all present on `feat/wp-r28c-tool-downloader`. This artifact goes on the same branch, before the merge, as the user requires.
- **External evidence:**
  - PR https://github.com/JeelVankhede/agentsmyth/pull/78 is open into `release/2.0.0`.
  - CI run 50875520213 passed on `1e2c624`, ubuntu-latest, Node v24.24.0.
  - The merge follows this artifact's commit, once CI on it is green.

## Outcome

- **Shipping:** PR #78 into `release/2.0.0`, merging after this commit. All 14 manifest IDs shipped, with no waivers.
- **Release:** not applicable yet. Users get this with 2.0.0, after the WP-R28o release walk. No command calls the downloader until WP-R28d and WP-R29d.
- **Source of truth:** Notion WP-R28c was updated during Ship: requirement text, PR, Notes and Last Reviewed. Status → Done and the Shipped Date follow the merge.
- **Rollback:** not triggered. If needed, revert the PR's merge commit on `release/2.0.0`.

## What Worked

- **Committing the mutation harness from the start (the OI-124 lesson).** `test/mutate-tools.mjs` paid for itself three times:
  - Its first run found five real test gaps (42/47 killed).
  - It confirmed that each review fix is defended: seven new mutants, all killed.
  - At Ship, it caught a regression in the test itself. The new stack-attributed import probe let both import side-effect mutants survive, because `tmpdir()` is a symlink and the loader reports real paths. Without the harness, that probe would have shipped as a check that can't fail.
- **Review by trial, not by reading.** F1 was found by putting the bin directory into states a real user can reach, such as a root-owned directory after `sudo`, or a directory where the binary should be. Each one crashed instead of returning BLOCKED. Every review fix landed with a test and a mutant.
- **Proving pins against the real archives before trusting them.**
  - All 11 pins were installed from the official assets, served locally (Build gate).
  - The minisign pins are proven against the release key through `verifyDigest`.
  - When CI later failed on member names, `tar -t` over the real assets settled in one command that the product was unaffected.
- **Installing the packed tarball at Test.** Importing `bin/tools.mjs` from `node_modules` is the only check that proves the published import path, because in the repo `../src` always exists.

## What Did Not Work

- **Test signed off without a run on the CI platform.**
  - Both CI failures were in the test suite: fixture archives stored `./member`, which GNU tar won't match, and the inert-import probe counted Node v24.24.0's own loader reads.
  - Both passed on macOS (bsdtar, Node v24.11.0). They surfaced only at Ship, after Test had recommended `ship` with "92/92".
  - The verify artifact did list CI as a skipped check that blocks Ship, so the gate held. But the push came late: the branch existed only locally through Test.
- **The fixtures didn't copy the real archives' structure.** The suite built archives as `tar -C src .`, while every real asset stores plain names. The pins were checked against real archives, but the fixtures that exercise the code path were never compared with them.
- **A wrong claim in the verify artifact, caught before commit.** It first said `approval.mjs` was not in the workflow bundle. A grep showed the bundle does carry it, and it was corrected before the commit. It was a claim made from memory rather than from a command.
- **The validators' manifest-ID syntax.** The task artifact's Changed Files used ranges (`R1–R7`), which `check-manifest-coverage` doesn't expand, so `validate` failed at Review until they were spelled out. Ranges read naturally, and nothing warns about them until the coverage check runs.

## Surprises

- **Node's ESM loader reads through the public fs module in v24.24.0 but not in v24.11.0.** Any test that patches `fs` to prove "import does nothing" sees the loader's reads in some 24.x releases. The CI log confirmed it: `calls from outside the modules (Node itself): ["readFileSync","readFileSync"]`.
- **A test that depends on file paths can be defeated by a symlink in `tmpdir()`.** On macOS `/var` → `/private/var`, and stack frames carry the real path.

## Manifest Coverage Retrospective

| Manifest ID | Outcome | Evidence path | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; Build gate 11/11 real archives | shipped as scoped; verified yes |
| R2 | shipped | verify R2 row; review F2 | install directory versioned (`<tool>-<version>/`), a recorded deviation; Notion text updated |
| R3 | shipped | verify R3 row; live run through a proxy | built-in `proxyEnv` (Q2) |
| R4 | shipped | verify R4 row | binary hash re-checked on every use (Q3) |
| R5 | shipped | verify R5 row; CI 92/92 on GNU tar | zip install checked on bsdtar only (macOS); `[SKIP]` on Linux CI |
| R6 | shipped | verify R6 row; review F1 | filesystem failure states added at Review F1 |
| R7 | shipped | verify R7 row; CI R7-import-inert | the probe was reworked at Ship to ignore Node's loader reads |
| RI1 | shipped | ship RI1 row | no dependency change |
| RI2 | shipped | verify Manual QA 2 (packed tarball) | ships `src/workflow/validators/approval.mjs` (plan D1), not `validators/approval.mjs` |
| RI3 | shipped (partial evidence) | verify RI3 row | stubbed platform only; no native Windows run (OI-125) |
| RI4 | shipped | verify Manual QA 1 | live run on darwin-arm64 only |
| RI5 | shipped | CI run 50875520213 runs `tools:test` | |
| RI6 | shipped | verify Automated Checks; mutation 55/55 | harness committed, so it can be reproduced from the repo |
| RI7 | shipped | `test/fixtures/tools/README.md`; RI7-readme-matches | |

## Deferred

none. Every ID shipped. The partial evidence on RI3 is carried as a follow-up.

## Source-of-Truth Outcome

Notion WP-R28c was updated on 2026-12-22 during Ship:

- **Requirement text:** built-in `proxyEnv`; the binary SHA-256 re-checked on every use; the versioned install directory; extracting only the pinned member; the `verifyDigest` second layer; where `approval.mjs` ships.
- **Properties:** PR #78, Notes, Last Reviewed.

Still to do after the merge: Status → ✅ Done and the Shipped Date. The acceptance box "used by WP-R28d and WP-R29" stays unticked until those pieces call it.

## Learning Candidates

- **Candidate learning:** Push the branch at Test, not at Ship, and treat a green CI run on the CI platform as Test evidence.
  - A local pass on one OS proved nothing about GNU tar or another Node patch release.
  - Both defects reached Ship only because the first push happened there.
  - Source: ship PR / CI Readiness (runs 50871558106, 50872968178); verify Findings.
  - propose-only
- **Candidate learning:** Build test fixtures with the same structure as the real artifacts they stand in for, and add a check that compares the two (here, `FX-member-names` against the real assets' plain member names).
  - Checking the pins against real archives didn't cover the fixtures, which exercise the same code path.
  - Source: commit `3f2320b`; verify Findings.
  - propose-only
- **Candidate validator update:** Have `check-manifest-coverage` expand or reject ID ranges (`R1–R7`) in Changed Files with a clear message, instead of reporting each ID as untouched.
  - Source: Review, the `validate` failure on the task artifact.
  - propose-only

## Follow-Ups

| Action | Owner | Suggested Artifact Or Ticket | Status |
|---|---|---|---|
| Run `tools:test` on Windows and macOS in CI (a `windows-latest`/`macos-latest` job), so System32 `tar.exe` with `.zip`, PATHEXT and the bsdtar zip path are exercised natively (RI3, R5) | maintainer | brief: `ci-tools-cross-platform` (OI-125) | open |
| Let `check-manifest-coverage` expand or clearly reject manifest-ID ranges in Changed Files | workflow owner | brief: `manifest-id-ranges` (OI-126) | open |

## Raw Session Entry

See `workflow/learnings/sessions/2026-12-22-wp-r28c-tool-downloader.md`.

## Architecture Notes

- role: Project Manager
- decision: RI3 is recorded as shipped with partial evidence, not deferred. The Windows paths are unit-tested with a stubbed platform. OI-125 tracks getting the native evidence in CI.
- decision: OI-124 (approval-library mutation evidence) stays open. This piece committed its own harness, and that only shows the pattern works; `approval.mjs`'s 46-mutant pass is still uncommitted.
- constraint: no curated learning was edited, because the user did not request curation.
- downstream:
  - WP-R28d calls `ensureTool('minisign', { pathOverride })`.
  - WP-R29d calls it for glow, or calls `resolveTool` when it wants its own fallback.
  - The next piece should push at Test (learning candidate 1).

## Exit Gate

- [x] Manifest Coverage Retrospective has one row per active R and RI.
- [x] Every follow-up has a named owner and suggested artifact title, and is persisted in `workflow/artifacts/open-items.yaml` (OI-125, OI-126).
- [x] Learning candidates tagged propose-only.
- [x] orchestration.status: done, next_phase: done.
