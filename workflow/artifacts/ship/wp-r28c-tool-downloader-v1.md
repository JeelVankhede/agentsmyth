---
slug: wp-r28c-tool-downloader
version: 1
artifact: ship
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/plans/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/tasks/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/reviews/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/verify/wp-r28c-tool-downloader-v1.md
orchestration:
  phase: ship
  status: ready-for-next-phase
  next_phase: reflect
  blockers: []
  user_checkpoint: none
---

# WP-R28c pinned tool downloader - Ship

## Inputs

- **Verify:** `workflow/artifacts/verify/wp-r28c-tool-downloader-v1.md`, recommendation `ship`. It left CI on ubuntu-latest to be checked here.
- **Review:** `pass`. F1 (P2) and F2 (P3) were fixed in the approved fix pass.
- **Approval:** the user approved going to Ship this session ("Yes"): commit the verify artifact, push, open the PR, wait for CI and update Notion.
- **Base check (step 4a):**
  - `git fetch origin` shows `origin/release/2.0.0` still at `9f426a8`.
  - The branch was 0 behind and 6 ahead before the verify commit.
  - The base has not moved, so there were no identifiers to reconcile (step 4b).

## Ship Status

- Recommendation: ship. Merge PR #78 into `release/2.0.0` once CI is green and the user approves.
- Review result: pass after one fix pass.
- Verification recommendation: ship.
- PR / CI: https://github.com/JeelVankhede/agentsmyth/pull/78 (base `release/2.0.0`, head `feat/wp-r28c-tool-downloader`). CI is recorded in PR / CI Readiness.
- Source-of-truth: Notion updated (below).
- Release: none. The merge goes into the release branch only.

## Requirement Coverage

| Manifest ID | Status | Evidence | Notes |
|---|---|---|---|
| R1 | shipped | verify R1 row; 11/11 real archives at the Build gate | |
| R2 | shipped | verify R2 row | versioned install directory (recorded deviation, reflected in Notion) |
| R3 | shipped | verify R3 row; live run through a proxy | |
| R4 | shipped | verify R4 row | |
| R5 | shipped | verify R5 row | the zip check prints `[SKIP]` on Linux CI |
| R6 | shipped | verify R6 row; packed-install probe | includes the review F1 cases |
| R7 | shipped | verify R7 row | |
| RI1 | shipped | `package.json` diff: no `dependencies` change | |
| RI2 | shipped | verify RI2 row; packed tarball import | ships `src/workflow/validators/approval.mjs` (plan D1) |
| RI3 | shipped | verify RI3 row | unit level; no native Windows run |
| RI4 | shipped | loopback-only suite; live run recorded in verify | |
| RI5 | shipped | CI step "Run tool downloader tests"; `release.yml` line | |
| RI6 | shipped | full local suite list; mutation 55/55; CI | |
| RI7 | shipped | `test/fixtures/tools/README.md`; `RI7-readme-matches` | |

## PR / CI Readiness

PR #78 is open, written with the user's PR template.

- **Run 50871558106 on `59e8f0c`: fail.** On Linux the fixture archives stored `./member`, which GNU tar won't match to `member`, and a follow-on crash hid the rest of the suite. Fixed in `3f2320b`.
- **Run 50872968178 on `3f2320b`: fail.** Only `R7-import-inert` failed: Node v24.24.0's loader reads module source through the public `fs.readFileSync`. Fixed in `063f420`.
- **Run 50875117555 on `063f420`: pass.** ubuntu-latest, `node: v24.24.0`, `92/92 tool-downloader checks passed` with `[SKIP] R5-zip-install`. The log shows `calls from outside the modules (Node itself): ["readFileSync","readFileSync"]`, which confirms the diagnosis.
- **Both were test-suite defects; the product was unaffected.** The real release archives store plain member names, checked with `tar -t` on every pinned asset. Details are in the verify artifact's Findings.
- **Re-run locally after the fixes:** `tools:test` 93/93 and `tools:mutation` 55/55 killed.
- **One more run needed:** this artifact's commit triggers another run, which must also be green before the merge.

## Release Readiness

Not a release. `workflow/config/release.yaml` governs publishing from `main`, and this PR targets `release/2.0.0`. `package.json` stays at 1.1.1 until the 2.0.0 bump. The changelog entry sits under `[Unreleased]`.

## Source-of-Truth Status

Notion WP-R28c was updated on 2026-12-22.

- **Requirements text** now records:
  - the built-in `proxyEnv`;
  - the binary SHA-256, re-hashed on every use, with a mismatch treated as a STOP;
  - the versioned `~/.agentsmyth/bin/<tool>-<version>/` directory;
  - unpacking only the pinned member;
  - the test-time `.minisig2` check through `verifyDigest`;
  - `approval.mjs` shipped at `src/workflow/validators/approval.mjs`.
- **PR** is set to #78.
- **Notes** has a build summary.
- **Last Reviewed** is 2026-12-22.
- **Still to do after the merge:** set Status to Done and fill in the Shipped Date.

## Risk And Rollback

- **Residual risk:**
  - No native Windows run.
  - No live download on Linux or on x64 hosts. Every pin was checked against the real archives.
  - The timeout doesn't bound total download time.
  - HTTPS-inspecting proxies need `NODE_EXTRA_CA_CERTS`.
  - The non-root test assumption.
- **Rollback trigger:** WP-R28d or WP-R29d finds the `resolveTool`/`ensureTool` contract or a pin wrong, or the new CI step breaks `release/2.0.0`.
- **Rollback action:** revert the PR's merge commit on `release/2.0.0`. No command calls the module yet, and no consumer has it.
- **Rollback owner:** maintainer (user).

## Blocked Handoff

none

## Architecture Notes

- role: Senior DevOps
- decision: merge into `release/2.0.0`, not `main`. The release branch holds every 2.0.0 package until the WP-R28o release walk.
- constraint: Merging is an outward action. It needs green CI and the user's approval at this checkpoint.
- downstream:
  - Reflect runs on this branch before the merge, per the user's rule that every artifact of a piece lands on its own branch.
  - WP-R28d calls `ensureTool('minisign', { pathOverride })`.
  - WP-R29d does the same for glow, or calls `resolveTool` when it wants its own fallback.

## Checkpoint Approval

- Checkpoint: ship-review (merge PR #78 into `release/2.0.0`).
- Status: approved.
- User response (2026-12-22, verbatim): "Run reflect first, commit it and then merge"
- CI at approval: run https://github.com/JeelVankhede/agentsmyth/actions/runs/50875520213 passed on head `1e2c624`.
- Order agreed: the Reflect artifact is committed on this branch, CI goes green on that commit, and then PR #78 is merged.

## Exit Gate

- [x] Recommendation is ship / hold / hold-with-waiver.
- [x] Every R and RI has a coverage row.
- [x] Rollback trigger and action defined.
- [x] All configured gates checked or marked not applicable with config reference. CI is green on `063f420`.

## Next Phase

Reflect, on this branch, then the merge (approved).
