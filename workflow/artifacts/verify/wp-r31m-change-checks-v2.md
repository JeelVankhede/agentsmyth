---
slug: wp-r31m-change-checks
version: 2
artifact: verify
status: ready-for-next-phase
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v2.md
  - workflow/artifacts/reviews/wp-r31m-change-checks-v2.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R31m — Change checks before merge, v2 - Verify

## Inputs

- Two slices, each tested on its own tip. Slice 2 is `feat/wp-r31m-v2-hardening` at `e0802ae`, this worktree, checked out. Slice 1 is `feat/wp-r31m-v2-fixes` at `26fc140`, in a scratch clone (`git clone --no-hardlinks` of this worktree, then checkout `26fc140`) under `$TMPDIR/v2test/slice1`. Nothing was run against this repository except the slice 2 repo checks. `git status --short` was empty before the slice 2 run and after it.
- Environment: macOS (Darwin 25.5), Node v24.11.0, npm 11.6.1, git 2.46.0. No Windows machine, no Linux, no Node 20, and no `git lfs` here (`git: 'lfs' is not a git command`).
- Review: `workflow/artifacts/reviews/wp-r31m-change-checks-v2.md`, round 5, `pass-with-risk`. No P0, P1 or P2 is open. K1–K3 (P3) are open and G4 is open as OI-139. They are carried into Skipped Checks, with the review's Residual Risk.
- Configured commands (`workflow/config/verification.yaml`): `npm run validate`, `npm run violations:test`. CLAUDE.md adds `npm run build` and the `conformance`, `verify` and `change` suites. `package.json` lists 18 `:test` scripts at both tips (counted with `grep -o`), and this run used all 18.
- Method note. `checkChange` has no CLI command: `bin/cli.mjs` only routes `verify`. Manual QA therefore calls `checkChange` and `listChanges` from a script in the session scratch folder (`$TMPDIR/v2test/qa.mjs`), as the v1 verify did. The script runs in scratch repos only, each with its own `HOME`, its own global Git config and `GIT_CONFIG_NOSYSTEM=1`.
- Method note. The first slice 1 run used a symlink to this worktree's `node_modules`. Its `npm run build` then rewrote the comments in `bin/prompts.mjs` with this worktree's path (esbuild records the resolved path), so `git status --short` showed ` M bin/prompts.mjs`. That was my set-up, not a repo defect. I restored the file, replaced the symlink with a copy of `node_modules`, and ran the whole slice 1 list again. Only the second run is reported below.

## Automated Checks

Slice 2, at `e0802ae` in this worktree, in this order. Every command ran in this phase.

| Command | Outcome | Evidence |
|---|---|---|
| `npm run build` | pass (exit 0) | `copied  bin/prompts.mjs`; `git status --short` empty afterwards |
| `npm run validate` | pass (exit 0) | `render-adapters: adapter shims are current` |
| `npm run violations:test` | pass (exit 0) | `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run tuning-merge:test` | pass (exit 0) | `18/18 tuning-merge assertions passed` |
| `npm run setup-checks:test` | pass (exit 0) | `24/24 setup-complete checks passed` |
| `npm run setup-refs:test` | pass (exit 0) | `5/5 setup-refs checks passed` |
| `npm run conformance:test` | pass (exit 0) | `58/58 conformance checks passed` |
| `npm run root-resolution:test` | pass (exit 0) | `28/28 root-resolution drift checks passed` |
| `npm run init-prepare-interop:test` | pass (exit 0) | `61/61 init/prepare interoperability checks passed` |
| `npm run upgrade-path:test` | pass (exit 0) | `178 passed, 0 failed, 1 skipped (platform-conditional)`; the skip is `H1-eight-governed`, which needs a non-darwin platform (waiver FQ-80) |
| `npm run path-containment:test` | pass (exit 0) | `21/21 path-containment assertions hold` |
| `npm run finding-closure:test` | pass (exit 0) | `53/53 finding-closure clauses verified` |
| `npm run checkpoint-approval:test` | pass (exit 0) | `13/13 check-lifecycle phase-gate cases correct` |
| `npm run setup-validator-definitions-root:test` | pass (exit 0) | `3/3 setup-validator definitions_root cases correct` |
| `npm run commit-coverage:test` | pass (exit 0) | `8 passed, 0 failed` |
| `npm run domain-placeholders:test` | pass (exit 0) | `5/5 domain-placeholder checks passed` |
| `npm run agents-md:test` | pass (exit 0) | `33/33 AGENTS.md fallback checks passed` |
| `npm run consumer-sweep:test` | pass (exit 0) | `consumer-sweep: 10 passed, 0 failed` |
| `npm run verify:test` | pass (exit 0) | `87/87 verify checks passed` |
| `npm run change:test` | pass (exit 0) | `164/164 change checks passed`; no skip reported |
| `git status --short` (after all of the above) | pass | empty: no tracked generated file drifted |
| `node -p "'dependencies' in require('./package.json')"`; `npm ls --omit=dev --all` | pass | `false`; `(empty)` |

Slice 1, at `26fc140` in the scratch clone, the same list in the same order.

| Command | Outcome | Evidence |
|---|---|---|
| `npm run build` | pass (exit 0) | `copied  bin/prompts.mjs`; `git status --short` empty afterwards (second run, with a real `node_modules`) |
| `npm run validate` | pass (exit 0) | `render-adapters: adapter shims are current` |
| `npm run violations:test` | pass (exit 0) | `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run tuning-merge:test` | pass (exit 0) | `18/18 tuning-merge assertions passed` |
| `npm run setup-checks:test` | pass (exit 0) | `24/24 setup-complete checks passed` |
| `npm run setup-refs:test` | pass (exit 0) | `5/5 setup-refs checks passed` |
| `npm run conformance:test` | pass (exit 0) | `58/58 conformance checks passed` |
| `npm run root-resolution:test` | pass (exit 0) | `28/28 root-resolution drift checks passed` |
| `npm run init-prepare-interop:test` | pass (exit 0) | `61/61 init/prepare interoperability checks passed` |
| `npm run upgrade-path:test` | pass (exit 0) | `178 passed, 0 failed, 1 skipped (platform-conditional)` |
| `npm run path-containment:test` | pass (exit 0) | `21/21 path-containment assertions hold` |
| `npm run finding-closure:test` | pass (exit 0) | `53/53 finding-closure clauses verified` |
| `npm run checkpoint-approval:test` | pass (exit 0) | `13/13 check-lifecycle phase-gate cases correct` |
| `npm run setup-validator-definitions-root:test` | pass (exit 0) | `3/3 setup-validator definitions_root cases correct` |
| `npm run commit-coverage:test` | pass (exit 0) | `8 passed, 0 failed` |
| `npm run domain-placeholders:test` | pass (exit 0) | `5/5 domain-placeholder checks passed` |
| `npm run agents-md:test` | pass (exit 0) | `33/33 AGENTS.md fallback checks passed` |
| `npm run consumer-sweep:test` | pass (exit 0) | `consumer-sweep: 10 passed, 0 failed` |
| `npm run verify:test` | pass (exit 0) | `87/87 verify checks passed` |
| `npm run change:test` | pass (exit 0) | `121/121 change checks passed` |
| `git status --short` (after all of the above) | pass | empty |

Failing-first evidence, rerun here. The slice 2 suite (`test/run-change-tests.mjs` at `e0802ae`) was run in the scratch clone with `bin/lib` replaced by an older library from `git archive`. Both runs exit 1, as they should.

| Library under the suite | Outcome | Evidence |
|---|---|---|
| `bc73275` (Part F, before Part G) | fail (exit 1), as expected | `153/164 change checks passed`, `11 check(s) failed`: `rule-J1-replace-base`, `rule-J2-core-worktree-local`, `rule-J2-core-worktree-worktree`, `list-J3-many-converted-moves`, `list-J4-ignorecase-mismatch`, `rule-J4-attr-tree-source`, `list-J5-untouched-invalid-name`, `list-J5-invalid-name-converted`, `list-J5-disk-names`, `env-J6-attr-source`, `rule-Q10-identical-local-copy`. The same 11 as Review round 5 |
| `5163052` (v1, PR #82 head on entry to v2) | fail (exit 1), as expected | `96/164 change checks passed`, `68 check(s) failed`. They include `env-D1-local-settings`, `env-D1-local-findings`, `rule-D2-generated-test`, `rule-D2-overlap`, `list-D3-numstat-paths`, `list-D3-numstat-stream`, `list-D4-unstaged-move`, `rule-D4-move-findings`, `list-D5-recreated-path`, `size-D5-replacement`, `ignore-D6-tab-rule`, `ignore-D6-starting-lines`, `match-D7-line-terminators` and `rule-D7-protected-newline` |

## Manifest Coverage

`change:test` names below are the check names printed in this run's slice 2 output (164/164). Names from the review's `p/` and `orch/` probes were not rerun here and are not cited as evidence.

| Manifest ID | How Verified | Evidence | Result | Notes |
|---|---|---|---|---|
| R1 | command, manual | `list-E6-uncommitted`, `list-E6-staged`, `list-E6-committed`, `list-H2-*`, `list-H3-filtered-twin`, `rule-J1-replace-base`, `rule-J2-*`; Manual QA (scenarios 1–4b: the findings are the same one run to the next, and `git status --short` afterwards lists only the files the scenario edited) | pass | |
| R2 | command, manual | `list-kinds`, `list-rename-both-names`, `list-renames-config`, `list-ignored-not-listed`, `list-H5-invalid-name`, `list-J5-*`; Manual QA | pass | K3 (P3): a converted file replaced by a folder has no check. Carried |
| R3 | command | `match-*`, `rule-C2-outside-plan`, `rule-H1-*`, `rule-J1-replace-base`, `rule-J2-*` | pass | |
| R4 | command | `rule-E4-generated-allowed`, `rule-E4-generated-unlisted`, `rule-E4-generated-folder`, `rule-generated-in-tests-step`, `size-generated-not-counted`, `size-H9-generated-sides` | pass | |
| R5 | command, manual | `rule-C2-standards`, `rule-protected-paths`, `rule-protected-beats-generated`, `rule-deleted-protected`, `rule-H1-hidden-protected`, `rule-D7-protected-newline`; Manual QA (protected file that is also planned: `protected`) | pass | |
| R6 | command | `testfile-folders`, `testfile-names`, `testfile-not-tests`, `testfile-roots`, `rule-test-roots-used` | pass | |
| R7 | command | `rule-C2-test-changed`, `rule-E5-new-test-allowed`, `rule-E5-rename-test`, `rule-E5-delete-test`, `rule-tests-step-tests-only`, `rule-tests-step-delete-test`, `rule-tests-step-rename-test`, `rule-H1-hidden-test`, `error-bad-step` | pass | |
| R8 | command, manual | `size-800-passes`, `size-801-fails`, `size-standards-limit`, `size-rc001-limit`, `size-untracked-counted`, `size-binary-zero`, `size-attribute-hidden*`, `size-H4-*`, `size-H9-generated-sides`; Manual QA (oversize 900/800; LFS-style 903/800 and 1803/800) | pass | K1 (P3): a deletion of more than 1 GiB of converted files in one batch of 200 throws `ENOBUFS` where `bc73275` judged it. Fails closed. Carried. G4 (OI-139): a deleted pointer file counts only its stored blob |
| R9 | command | `order-codes-then-paths`, `order-shape-and-copy`, `order-not-a-test-copy`, `rule-every-rule`, `rule-nothing-changed`, `rule-nothing-changed-generated-only`, `size-D5-replacement` | pass | |
| R10 | command | `npm run change:test` exit 0, 164/164 on macOS (slice 2) and 121/121 (slice 1); the 14 D1–D7 checks listed above fail on `5163052` | skip | Linux, Windows and Node 20 are the PR's `verify` job. K3 asks for one more check. See Skipped Checks |
| R11 | command, source | Failing-first runs above: 11 checks fail on `bc73275` and 68 on `5163052`, all pass at `e0802ae`. The v1 C2, E4, E5 and E6 failing-first runs and Build's own red runs are in the v2 task record and were not repeated here | pass | The red counts were repeated here; Build's per-fix records were not re-derived |
| R12 | command | `static-no-agent-records` | pass | |
| R13 | command | `env-D1-local-settings`, `env-D1-local-findings` (both fail on `5163052`) | pass | |
| R14 | command | `rule-D2-generated-test`, `rule-D2-overlap` (both fail on `5163052`) | pass | |
| R15 | command | `list-D3-numstat-paths`, `list-D3-numstat-stream`, `list-H5-invalid-name`, `list-J5-invalid-name-in-diff` | pass | |
| R16 | command | `list-D4-unstaged-move`, `rule-D4-move-findings`, `list-H2-*`, `list-H7-converted-move-sides`, `list-J3-many-converted-moves`, `list-Q3-pointer-move` | pass | K3 as under R2 |
| R17 | command | `list-D5-recreated-path`, `size-D5-replacement`, `list-H8-filtered-restoration`, `size-Q3-F1-filtered-deletion` | pass | |
| R18 | command | `ignore-D6-tab-rule`, `ignore-D6-starting-lines`, `ignore-starting-rule`, `ignore-starting-patterns-kept` | pass | |
| R19 | command | `match-D7-line-terminators`, `rule-D7-protected-newline`, `match-doublestar-any-depth`, `match-question` | pass | |
| RI1 | command | `list-hostile-config`, `list-renames-config`, `list-diff-algorithm`, `list-submodule-config`, `rule-J1-replace-base`, `env-J6-attr-source`, `rule-Q6-*`, `rule-Q10-*` | pass | Residual Risk: a write to `.git/config` while a check runs (see Skipped Checks) |
| RI2 | command | `size-untracked-counted`, `size-800-passes`, `size-801-fails`, `list-H3-filtered-twin`, `list-H6-driver-names` | pass | |
| RI3 | command, manual | `size-attribute-hidden`, `size-attribute-hidden-untracked`, `size-binary-zero`, `size-H4-big-file-threshold`, `list-H7-converted-move-sides`, `rule-Q10-identical-local-copy`; Manual QA (LFS-style stand-in) | pass | A trusted lossy filter can still hide an edit, as Q6 accepted. Real Git LFS was not exercised |
| RI4 | command | `env-hook-variables`, `env-D1-local-settings`, `rule-J2-core-worktree-local`, `rule-J2-core-worktree-worktree`, `list-J2-normal-worktrees` | pass | |
| RI5 | command | `static-no-dependencies`, `static-no-lib-import`; `'dependencies' in package.json` is `false`; `npm ls --omit=dev --all` is `(empty)` | pass | Local runtime was Node 24. The Node 20 floor is the PR's job (Skipped Checks) |
| RI6 | command | `config-defaults`, `config-reads`, `config-alias`, `config-bad-*`; `npm run verify:test` 87/87; `npm run root-resolution:test` 28/28 | pass | |
| RI7 | command, manual | `error-not-git`, `error-bad-base`, `error-bad-step`, `error-bad-files`, `error-config-shape`, `size-H4-recount-failure`, `list-RI11-midway-cleanup`; Manual QA (repo-planted driver throws, naming path and source) | pass | K1 and K2 (P3) are refusals where `bc73275` judged. Both fail closed. Carried |
| RI8 | command | `match-*`, `list-D3-numstat-paths`, `list-H5-invalid-name`, `list-J5-*` on macOS | skip | Windows paths, CRLF and real special-character names on NTFS are proven only by the PR's CI. K2 is a gap for non-UTF-8 folder names. See Skipped Checks |
| RI9 | command, source | `npm run conformance:test` 58/58; `change:test` is at `.github/workflows/ci.yml:119` and `release.yml:71`; the `verify` job matrix lists ubuntu, macos and windows on Node 20 (`ci.yml:100,107`); `CLAUDE.md:139` and `CHANGELOG.md` carry the suite | pass | Wiring is verified. A green CI run is Ship's |
| RI10 | command, manual | `ignore-info-exclude`, `ignore-new-gitignore`, `ignore-starting-rule`, `ignore-added-line`, `ignore-starting-patterns-kept`, `ignore-global-excludes`, `ignore-repo-excludesfile`, `ignore-D6-*`, `list-J5-disk-names` | pass | K2 (P3): an ignored file under a starting `.gitignore` in a folder with a non-UTF-8 name is refused, not judged. Carried |
| RI11 | command, manual | `list-RI11-isolated-index`, `list-RI11-hook-silence`, `list-RI11-midway-cleanup`, `list-F-racy-private-index`; Manual QA (after every check that returned, `git status --short` listed only the edited or new files as ` M` or `??`, so nothing was staged) | pass | A signal leaves the scratch copy of the index in the temporary folder (Residual Risk) |

## Manual QA

Five scenarios, each a fresh scratch repo under `$TMPDIR/v2test/qa-s2/<scenario>/repo`, run against this worktree's library at `e0802ae` as `QA_TAG=s2 node $TMPDIR/v2test/qa.mjs <worktree> <scenario>`. Step is `build`, base is the starting commit, `dir` is the scratch repo. The script prints `listChanges`, the findings and `git status --short` afterwards. After each check that returned (scenarios 1–4b), `git status --short` listed only the files the scenario had edited or added, as ` M` or `??`: the check staged nothing. Scenario 5 threw before it printed a status.

| # | Scenario | Setup | Command | Exit | Key output | Expected | Outcome |
|---|---|---|---|---|---|---|---|
| 1 | normal edit | `src/a.mjs` of 20 lines, one line changed; plan `src/**` | `node qa.mjs <worktree> normal` | 0 | `listChanges: [{"path":"src/a.mjs","status":"M","added":1,"removed":1}]`; `findings: []` | no findings | pass |
| 2 | protected-file edit | `src/a.mjs` edited, `workflow/config/locked.yaml` edited and also planned | `node qa.mjs <worktree> protected` | 0 | `result: protected workflow/config/locked.yaml` | `protected` for that file even though it is planned | pass |
| 3 | oversize change | new `src/big.mjs` of 900 lines, plan `src/**` | `node qa.mjs <worktree> oversize` | 0 | `listChanges: [{"path":"src/big.mjs","status":"A","added":900,"removed":0}]`; `result: too-big 900/800` | `too-big` at 900 of 800 | pass |
| 4a | LFS-style file, trusted global driver, one line edited | `.gitattributes` `*.big filter=ptr`; driver `ptr` set with `git config --global` (a pointer filter script that stores content by hash); base blob is a 3-line pointer; `a.big` of 900 lines with one line changed | `node qa.mjs <worktree> lfs` | 0 | base blob `"version ptr\noid 9381…825b\nsize 7990\n"`; `listChanges: [{"path":"a.big","status":"M","added":900,"removed":3}]`; `result: too-big 903/800` | judged, not refused; stored pointer against disk bytes (Review Q5 decision) | pass; see Finding T1 |
| 4b | the same, file rewritten | `a.big` replaced by 1,800 other lines | `node qa.mjs <worktree> lfs-big` | 0 | `listChanges: [{"path":"a.big","status":"M","added":1800,"removed":3}]`; `result: too-big 1803/800` | judged, 1,803 | pass |
| 5 | repo-planted filter driver | `.gitattributes` `*.big filter=ptr` in the base; driver `ptr` set with `git config` in the repo's own `.git/config`; `a.big` edited | `node qa.mjs <worktree> planted` | 3 | `THROWN: checkChange: can't judge "a.big": its filter driver "ptr" is defined in local config (file:.git/config), not in global or system config` | refuse, naming the path and the source | pass |

The pointer filter in scenarios 4 and 5 is a Node script written for this QA, not Git LFS (`git lfs` is not installed here). It follows the suite's `pointer-filter.mjs` design. The driver commands are quoted absolute paths under the scenario's own `home`.

Comparison on slice 1 (`26fc140` library, same script, `QA_TAG=s1`): `normal` gives `findings: []` (exit 0); `protected` gives `protected workflow/config/locked.yaml` (exit 0); `planted` is not refused and gives `too-big 903/800` (exit 0). Slice 1 has no trust rule for filter drivers; that arrives in slice 2 (`446c148`). This is the expected difference between the slices. See Architecture Notes.

| Field | Value |
|---|---|
| environment | macOS, Node v24.11.0, git 2.46.0; scratch repos with own `HOME`, own global Git config, `GIT_CONFIG_NOSYSTEM=1`, `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` unset; script in `$TMPDIR/v2test/` |
| outcome | pass for all six slice 2 runs. Every result matches the expected line |
| evidence | Terminal output of the runs, quoted in the table from this phase's session |
| manifest_ids | R1, R2, R5, R8, RI3, RI7, RI10, RI11 |

## Generated Output Evidence

`npm run build` exit 0 on both tips left `git status --short` empty, so no tracked generated file (`bin/prompts.mjs`, `dist/`, validators) drifted. `npm run validate` printed `render-adapters: adapter shims are current` on both. The first slice 1 build drifted `bin/prompts.mjs` only because of my symlinked `node_modules` (see Inputs); with a real `node_modules` it did not.

## Findings

- **T1 — P3 — informational — a one-line edit of a pointer-stored text file reports the whole file, so it can trip `too-big`.** `bin/lib/change.mjs`, Review Q5 decision, G4 (OI-139). Scenario 4a: a 900-line `a.big`, stored as a 3-line pointer, with one line changed, reports `added 900, removed 3` and `too-big 903/800`. The code does what the decision says: a file with a `filter` or `working-tree-encoding` attribute is counted from its real contents, stored blob against disk bytes, and a pure move of such a file counts as a rewrite. Nothing is hidden and the check fails closed. It means a package that edits a large LFS-tracked text file cannot stay under the limit, whatever it changed. No fix proposed here: it is a decided policy. For Reflect, and for WP-R31d and WP-R31r, which read these counts. It is the other face of OI-139 (a deleted pointer file counts only its stored blob).

## Skipped Checks

Platform runs and not-retried items. The platform rows block Ship by their own definition, and Ship clears them by pointing at the PR's green `verify` job.

| check | why_skipped | risk | owner | blocks_ship | manifest_ids |
|---|---|---|---|---|---|
| `npm run change:test` and the other suites on Windows (the `ci.yml` `verify` job) | No Windows machine here. The job first runs on the pull request, which Ship opens only when the user asks | Medium. Path case, CRLF line counts, `check-ignore -v -z` output, the temp-folder recount, the global excludes fallback and Windows hooks are untried. The `list-J3-many-converted-moves` check and the J5 stand-in check are skipped on Windows by design (Review Residual Risk) | Ship | yes | R10, RI8, RI9, RI10, RI11 |
| `npm run change:test` on Linux and on Node 20 (the engines floor) | Only macOS with Node v24.11.0 here. The `verify` job runs Node 20 on ubuntu, macos and windows | Low to medium. The code uses `node:` built-ins present in Node 20; git behaviour is the same on Linux. Not shown | Ship | yes | R10, RI5, RI9 |
| Git version on each CI runner | Only git 2.46.0 here. `check-attr --source` is used in every check and needs Git 2.40 or later, from memory and not verified. No minimum Git version is documented | Medium on an older Git: every check would throw `Git comparison failed` (fails closed) | Ship | no | RI1, RI7 |
| K1 — the batched blob read shares one 1 GiB buffer across up to 200 removed converted blobs (`bin/lib/change.mjs:137, 548–568, 779–785`) | Found in Review round 5 and not fixed. Not retried here: I did not rebuild the 201-file, 5.4 MB fixture | Low. A deletion of more than 1 GiB of converted files within one batch throws `ENOBUFS` where `bc73275` judged it. Fails closed. LFS pointers are small, so a normal LFS deletion is far below it | workflow owner (OI-140, filed by the orchestrator on 2026-12-30) | no | R8, RI7 |
| K2 — an ignored file under a starting `.gitignore` in a folder with a non-UTF-8 name is refused, not judged (`:543–546, 635, 650–656`) | Found in Review round 5. APFS refuses such names, so the review used a stand-in Git. Not retried here | Low. Refuses where it should judge. Fails closed | workflow owner (OI-141, filed by the orchestrator on 2026-12-30) | no | RI7, RI8, RI10 |
| K3 — no check covers a converted file replaced by a folder (`:502–515`) | Found in Review round 5. The code is right at `e0802ae`; only the check is missing | Low. A return to exclude pathspecs would lose `sub/z.bin/plain.txt` again with every check green | workflow owner (OI-142, filed by the orchestrator on 2026-12-30) | no | R2, R10, R16 |
| Review round 5 `p/` and `orch/` probes (`route.mjs`, `routeB.mjs`, `j3.mjs`, `clean5.mjs`, `j5.mjs`, `q10.mjs`, `misc5.mjs`, `cost5.mjs`, `batch.mjs`; `strict.mjs`, `safety.mjs`, `f4.mjs`, `q3.mjs`, `g.mjs`) | They live in the reviewer's scratch folder and were not part of this phase's list. The suite carries a red-first check for each of J1–J6 and Q10; those ran here | Low. The suite results above stand on their own; the probes add routes the suite does not cover (graft, shallow file, `commondir`, `alternates`, signals, cost) | Review owner, if Ship wants them repeated | no | RI1, RI4, RI11 |
| Real Git LFS | `git lfs` is not installed here. Manual QA used a pointer-filter stand-in | Low to medium. Behaviour with the real client, including `git lfs install --local` (Q10 trusts an identical local copy), is shown only by the stand-in and `rule-Q10-*` | Ship (record it on a CI runner that has LFS, or accept) | no | RI3, RI7 |
| `npm run upgrade-path:test` `H1-eight-governed` on a non-darwin platform | Darwin only here. The suite reports `[SKIP]` and cites waiver FQ-80 | Low. Predates this package. Exercised on ubuntu CI | Ship | no | none (outside this manifest) |

Residual Risk carried from Review round 5, in the same columns. None of it was retried here, and none has an open item yet unless noted.

| check | why_skipped | risk | owner | blocks_ship | manifest_ids |
|---|---|---|---|---|---|
| Config written during a check: `filterDrivers` reads config once | Review Residual Risk. In the reviewer's probe a write to `.git/config` in that window hid an 898-line edit. Not retried here | Needs a process running during the check. Hardening: pass the trusted drivers' keys with `-c` on every diff, or re-read config after the diffs | workflow owner (OI-143) | no | RI1 |
| Accepted under Q6: a trusted lossy filter can still hide an edit | Decided by the user; unchanged from round 4 | Accepted risk | user (decided) | no | RI3 |
| A base given as a revision expression (`HEAD~1`) moved by a graft or a ref | Review Residual Risk; not retried here | A full SHA is not affected. Callers should pass the recorded SHA | WP-R31d | no | R1 |
| Signals leave the scratch folder with a copy of the index | Review Residual Risk; not retried here | Low. The folder is in the temporary folder, never in the repo | workflow owner | no | RI11 |
| Cost of a converted file changed in place (one `cat-file` and one recount process each) | Review Residual Risk. 5,000 such files took about 46 s in the reviewer's trial; not retried here | Low for loop steps | workflow owner | no | R8 |
| G4 / OI-139: a deleted pointer file counts only its stored blob | Open item OI-139 exists. See Finding T1 | Under-counts a deletion of large pointer-stored files | workflow owner | no | R8 |
| OI-136 and OI-137: a worktree path ending in a space, a personal excludes path ending in a tab | Open items exist; outside v2 scope by the brief's T9 | Both fail closed | workflow owner | no | RI7 |
| S8's overcount above 1,000 edited moves (Review round 3) | Unchanged since round 3; not retried here | Over-counts, so it fails closed | workflow owner | no | R16 |
| `src/workflow/validators/check-release-readiness.mjs:147–156,196–216` applies the latest review to older Ship records | Review Residual Risk. Outside this diff. No open item exists yet | Release readiness may read the wrong review | workflow owner | no | none (outside this manifest) |
| Non-UTF-8 names on a real disk | APFS refuses them here, so K2 and the J5 disk cases used a stand-in Git in review | Real-disk behaviour is not shown | Ship, on a Linux runner | no | RI8 |

## Architecture Notes

- role: Senior QA
- decision: every check was run at each slice's own tip, not reused from Build or Review. Slice 1 is green alone: 20 commands, all exit 0, 121/121 `change:test`. Slice 2 is green alone: 20 commands, all exit 0, 164/164. Review round 5's red count was repeated, with the same 11 names, and so was the run against `5163052`.
- decision: R10 and RI8 are recorded `skip`, not `pass`. Their macOS evidence is complete, but the brief asks for three systems and Node 20, as in the v1 verify.
- decision: rows with an open P3 (R8, RI7, RI10, and R2 and R16 for K3) stay `pass`, because every acceptance criterion in the brief passes and each P3 fails closed or is a missing check. The K note is in the row and in Skipped Checks, so it can't be lost.
- decision: T1 is recorded, not fixed. It follows a decided policy (Review Q5).
- constraint: no Windows, Linux, Node 20 or Git LFS here. CI runs only on pull requests to `release/**` and on pushes to `main` and `release/**`, and opening the pull request is Ship's step and the user's call.
- constraint: Test may not edit code, the task or the review, and may not edit `open-items.yaml` unless the phase skill says so. K1–K3 and the Residual Risk rows with no open item are therefore listed with an owner and left for the orchestrator to send to Build or file.
- tradeoff: the recommendation is `hold`, as in v1. Nothing has failed. Three platform and tooling skips block Ship by their own definition, and K1–K3 need a fix or an open item before Ship, as Review round 5 says. Ship clears the platform rows by pointing at the PR's green `verify` job, which needs no waiver.
- downstream — Build, or the orchestrator: send K1, K2 and K3 to Build with red-first checks, or file open items for them, before Ship. If Build changes `bin/lib/change.mjs` or the suite, Test repeats the repo checks on that tip.
- downstream — Ship: the two PRs merge in order, slice 1 then slice 2. Slice 1 alone has no trust rule for repo-planted filter drivers (QA `planted` on `26fc140` gives `too-big 903/800`, not a refusal) and still carries J1 and J2, which are older than v2 and fixed only in slice 2. So slice 1 must not be released on its own. Cite the `verify` job run on ubuntu, macos and windows with Node 20, and record the Git version on each runner. A Windows failure goes back to Build as a fix.
- downstream — Reflect: T1 and OI-139 together (how pointer-stored text counts against the limit); the verify method notes (a symlinked `node_modules` makes a build drift `bin/prompts.mjs`, and `checkChange` has no CLI command to drive in QA).

## Sign-Off

- Verifier: agent (Test phase, single-agent; the chain is Standard)
- Date: 2026-12-30
- Checks: 22 automated rows on slice 2 and 21 on slice 1 (each 20 commands plus a `git status --short` row; slice 2 also has the dependency check), all pass; 2 failing-first runs against older libraries, both fail as expected · 6 manual QA runs on slice 2, all pass, plus 3 comparison runs on slice 1 · 30 manifest rows: 28 pass, 2 skip (R10, RI8) · 1 finding (T1, P3, informational) · skipped checks: 2 platform rows block Ship until the PR's CI is green, K1–K3 need a fix or an open item before Ship, the rest are owned and do not block
- Recommendation: hold — until the pull request's `verify` job is green on ubuntu, macos and windows with Node 20, and K1–K3 are fixed in Build or filed as open items; nothing else blocks Ship
- Update by the orchestrator (Claude Code) on 2026-12-30: K1–K3 are filed as OI-140, OI-141 and OI-142 (and the config-window residual risk as OI-143), so they no longer block Ship. The remaining hold is the platform rows, which Ship clears with the pull request's green `verify` job.
