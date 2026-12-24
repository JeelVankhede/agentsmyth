---
slug: wp-r28e-trust-check
version: 1
artifact: plan
status: ready-for-next-phase
created: 2026-12-24
updated: 2026-12-24
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r28e-trust-check-v1.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
---

# WP-R28e trust check from git history - Plan

## Summary

A new git-aware module, `src/workflow/validators/trust-root.mjs`, exports `verifyTrustRoot({ root, git })`. It finds the commit that first added `workflow/approvers.yaml`, walks every later change over full history, and checks each version's signature against the keys listed in the version before it. The index and working tree count as two more versions on top of HEAD.

- It returns `trusted` or `no-key`, or exits through WP-R28a's `refuse()`: STOP (3) for tampering, BLOCKED (2) for setup.
- `check-config` and both modes of `check-lifecycle` call it first and print one trust-root line.
- `check-lifecycle --phase` BLOCKs a keyless repo where an upstream artifact declares a checkpoint (Q1).
- `approval.mjs` stays git-free. The new module only composes its parsers and `verify`.

Three consequences found while planning, each covered below:

- The shallow check must run before the root lookup. In a shallow clone, git reports the shallow boundary commit as the commit that "added" the file (trial T2).
- The checkpoint-approval suite runs its gate with this repo as the git root, and this repo has no key. After Q1, its "valid" cases BLOCK. Those cases move into keyed temp repos. No environment-variable override is added, because an agent could set one (D4).
- `check-config.mjs` is also copied into the root `validators/` for setup. Its two new imports must be copied with it.

## Inputs

- Brief `workflow/artifacts/briefs/wp-r28e-trust-check-v1.md`, approved ("Approved, move to plan"). Q1 and Q2 resolved.
- Notion page aligned on 2026-12-24 (RI10's Think-side half): `.minisig2`, the Q1 and Q2 decisions, a "Revision 2026-12-24" section, Status 🔵 In Progress.
- Repo state: `feat/wp-r28e-trust-check` at `ba165d4` (`release/2.0.0` with WP-R28a, c and d merged).
- Read this session:
  - `approval.mjs`: `verify`, `refuse`, `formatRefusal`, `assertRuntime`, `runtimeSupported`, `parseApprovers`, `parseApproversRecord`, `APPROVERS_FILE`, `SIGNATURE_SUFFIX`. `normalizedBinary` exists but is not exported.
  - `check-lifecycle.mjs`: `--phase` mode at `:33`; `requireCheckpointApproval` at `:86` is called once per latest upstream part at `:317`; static mode follows `:323`.
  - `check-config.mjs`: a single pass ending in `finish()`.
  - `lib.mjs`: `repoRoot` (git top-level, `workspace_root` for a polyrepo-member, else cwd) at `:44`.
  - `bin/agentsmyth.mjs` `check`: each validator runs through `execFileSync` in its own process. A failure sets `lifecycleFailed` and the command exits 1, so 2 and 3 are lost (`:247`).
  - `scripts/build-bundle.mjs:134`: `setupValidators = ['lib.mjs', 'check-config.mjs', 'check-setup-complete.mjs']`, copied to `validators/`. The bundle walks all of `src/workflow/`, so the global install gets every module.
  - `test/run-checkpoint-approval-tests.mjs:28`: `runGate` runs with `cwd: repoRoot` (this repo) and `AGENTSMYTH_WF` pointing at a fixture. Later cases (`:145` on) build temp git repos.
  - `test/fixtures/approver/minisign-double.mjs`: reads passphrases from stdin and signs `-S -s -m -x -t` in minisign 2.0.1's layout.
  - `.github/workflows/ci.yml:16`: `actions/checkout@v4`, no `fetch-depth`.
- Trials this session (scratchpad):
  - **T1:** a list changed on a side branch and merged. `git rev-list --full-history --topo-order --reverse HEAD -- <paths>` lists root, side-change, merge (2 parents). The default walk omits the merge.
  - **T2:** a `--depth 1` clone of that repo. `--is-shallow-repository` prints `true`, and `git log --diff-filter=A --reverse` returns the merge commit as the "root". Outside a git repo, `rev-parse` fails with `fatal: not a git repository`.

## Requirement Coverage

| Manifest ID | Covered by phases | Notes |
|---|---|---|
| R1 | 1, 2 (owner) | function in 1; gate calls, memo and CLI exit-code pass-through in 2 |
| R2 | 1, 2 (owner) | `no-key` result in 1; checkpoint BLOCK in 2 |
| R3 | 1 (owner) | |
| R4 | 1 (owner) | shallow before root lookup (T2) |
| R5 | 1 (owner) | full-history walk (T1) |
| R6 | 1 (owner) | index first, then working tree |
| R7 | 1 (owner) | |
| R8 | 1 (owner) | |
| R9 | 2 (owner) | |
| R10 | 1 (owner) | |
| RI1 | 5 (owner) | |
| RI2 | 1 (owner) | |
| RI3 | 4 (owner) | setupValidators, bundle, consumer sweep |
| RI4 | 1, 4 (owner) | suite written in 1, wired in 4 |
| RI5 | 4 (owner) | |
| RI6 | 3, 5 (owner) | re-keying in 3; full run in 5 |
| RI7 | 4 (owner) | |
| RI8 | 1 (owner) | |
| RI9 | 6 (owner) | Test pushes |
| RI10 | 6 (owner) | Think-side alignment done; Ship records the PR |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | T2: outside a git repo `git rev-parse` fails with "not a git repository". `lib.mjs:34` resolves a polyrepo-member's root to `workspace_root`, which need not be a git work tree. OI-18 records that no polyrepo-member use case exists. |
| A2 | evidence-backed | `approval.mjs` `councilSha256` already hashes `normalizedBinary` (LF, BOM stripped). WP-R28d's `serializeApprovers` writes LF with a trailing newline (`approval.mjs`, "The exact text init writes"), so the normalised and signed bytes are equal for any list init made. `parseApprovers` accepts CRLF. |
| A3 | evidence-backed | `bin/agentsmyth.mjs:248` and `:67` run each validator through its own `execFileSync`, and the pre-commit hook runs `agentsmyth check --phase` per artifact. A module-level memo is per process. |
| A4 | evidence-backed | T1: `--full-history --topo-order --reverse` lists the side-branch commit and the merge; the default walk drops the merge. Checking each against its first parent catches both. |
| A5 | evidence-backed | Approved brief R9 and the Notion revision (2026-12-24) carry the keyless line text. |
| A6 | evidence-backed | WP-R28 R18 lists "a key list not signed by the key before it" as tampering. WP-R28 R2 says the root is "the commit that first added the file", and `--diff-filter=A --reverse` keeps returning that commit after a delete and re-add. |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `src/workflow/validators/trust-root.mjs` | new | R1–R8, R10, RI2, RI8 | git walk and checks; takes `{ root, git }` |
| `src/workflow/validators/approval.mjs` | edit | R3, RI2 | export the LF-normalised hash helper (`normalizedSha256` or similar); no git |
| `src/workflow/validators/check-lifecycle.mjs` | edit | R1, R2, R9 | call and print at entry to both modes; keyless BLOCK inside `requireCheckpointApproval` |
| `src/workflow/validators/check-config.mjs` | edit | R1, R9 | call and print before the config loop |
| `bin/agentsmyth.mjs` | edit | R1 | `check` keeps a child's exit 3 or 2 instead of folding it to 1 |
| `scripts/build-bundle.mjs` | edit | RI3 | add `approval.mjs` and `trust-root.mjs` to `setupValidators` |
| `test/run-trust-root-tests.mjs` | new | RI4, R1–R10 | real git in temp repos, signing with the double |
| `test/fixtures/keyed-repo.mjs` | new | RI4, RI6 | shared helper: temp git repo plus a signed root commit; used by this suite and the checkpoint-approval suite |
| `test/mutate-trust-root.mjs` | new | RI5 | on the `test/mutate-approver.mjs` pattern |
| `test/run-checkpoint-approval-tests.mjs` | edit | RI6 | `runGate` copies each fixture into a keyed temp repo; temp-repo cases get a key |
| `test/run-mutation-audit.mjs`, `test/mutation-baseline.json` | edit | RI5, RI6 | register the new suite, and update the baseline only if the audit asks |
| `package.json` | edit | RI4, RI5 | `trust-root:test` and `mutation:trust-root` scripts |
| `.github/workflows/ci.yml` | edit | RI4, RI7 | `fetch-depth: 0`; new step |
| `.github/workflows/release.yml` | edit | RI4 | new step |
| `validators/`, `dist/` | generated | RI3 | by `npm run build` |

## Source-of-Truth Strategy

- Read: the Notion WP-R28e page and the WP-R28 parent (fetched this session).
- Updated in Think, with the user's approval: the WP-R28e page's revision section, the `.minisig2` fix, Status and Last Reviewed.
- Ship: record the PR, the merge commit and any deviation in the revision section, and set Status ✅ Done with Shipped Date. The parent page is not edited. Its R2 wording on shallow clones is narrowed by Q2, and that narrowing is recorded on the child page only; WP-R28o's release walk reconciles the parent.

## Approach

**D1. `verifyTrustRoot({ root, git })`.** `git(args)` returns `{ status, stdout }` (stdout as a Buffer). Production passes a wrapper around `execFileSync('git', args, { cwd: root })`. Order:

1. Is `root` in a git work tree (`rev-parse --is-inside-work-tree`)? If not: a list on disk is BLOCKED (A1); none is `no-key`.
2. Presence. Is the list in the working tree, the index (`ls-files --stage`), or history (`log --format=%H -1 -- <file>`)? If none: `no-key`.
3. Shallow (R4). If `--is-shallow-repository` is `true`: BLOCKED. This runs before step 4 because of T2.
4. Runtime (R8): `runtimeSupported()`, else BLOCKED. Reached only when a list exists.
5. Root (R3): the first line of `log --diff-filter=A --format=%H --reverse -- workflow/approvers.yaml`. Read both blobs with `git show <c>:<path>`. Its first parent must have no list. Self-signed check plus record checks.
6. Walk (R5): `rev-list --full-history --topo-order --reverse HEAD -- <list> <sig>`, skipping the root. For each commit whose list or signature blob differs from its first parent's: no list now means STOP (R7, removal); no list at the first parent means STOP (R7, re-add); otherwise check the pair against the first parent's keys.
7. Tip (R6, R7): if the index blob (`:path`) differs from HEAD's, check it against HEAD's keys. Then do the same for the working-tree file against the index version, or HEAD's if they match. A list in history but missing from both index and working tree is STOP (removed). A list in the index or working tree with no history (untracked or newly staged) is BLOCKED: not trusted, remove it and run `approver init`.
8. Return `{ state: 'trusted', commit, short, approvers }`.

**D2. The version check** (one function, used by steps 5 to 7):
- `parseApprovers(list)`, then `parseSignature(sig)`.
- An `unsupported-algorithm` on either is BLOCKED (R8). Any other failure is STOP.
- The signing key id must be one of the expected ids. `verify(expected entry's public_key, normalised list bytes, sig)`.
- `parseApproversRecord(trustedComment)`. The record's `key_id` must equal the signing key and its `sha256` the normalised hash.
- Every STOP carries subject `workflow/approvers.yaml at <short>` (or `(index)` / `(working tree)`), expected key ids or hash, actual, and the text "changed after a human signature" (R10).

**D3. Memo.** A module-level `Map` keyed by `root`. A second call in the same process returns the first result without running git (R1). Never written to disk (A3).

**D4. No test bypass in production code.** The module reads no environment variable. Tests choose behaviour only through the `git` parameter (unit cases) or by building real repos (gate cases). The checkpoint-approval suite therefore copies each fixture into `workflow/` of a keyed temp repo and runs the gate there, rather than keeping `cwd: repoRoot` with `AGENTSMYTH_WF`.

**D5. Gate wiring.**
- Both gates call `verifyTrustRoot({ root: repoRoot, git })` once at entry and print the R9 line to stdout.
- `check-lifecycle --phase`: when `no-key` and an upstream part declares `user_checkpoint` other than `none`, refuse with `kind: 'blocked'`. `formatRefusal`'s blocked form is `BLOCKED: <rule> (<subject>)\nFix: <fix>`, so the exact R2 text needs a check. If the format can't produce it, R2's text is matched as `BLOCKED: no approver key in this repo (workflow/approvers.yaml)` plus `Fix: agentsmyth approver init`. That deviation is recorded at Build, not invented now.
- The same check applies to R4's text.
- No change to how `requireCheckpointApproval` judges the section itself. That is WP-R28h.

**D6. `agentsmyth check` exit codes.** Keep the highest of 3, 2 and 1 across the validators it runs, so the hook and CI see STOP and BLOCKED as themselves. The pre-commit hook already fails on any non-zero code, so this is additive.

**D7. Test signing.** `keyed-repo.mjs` makes a temp repo with isolated git config and generates a key through the minisign double (`-G` with a passphrase on stdin). It writes `approvers.yaml` with `serializeApprovers`, signs with the double (`-S -t <record>`) and commits. It also exposes helpers to re-sign with another key, write unsigned, delete, re-add, branch and merge, and to make a `--depth 1` clone (`file://`).

## Phases

### Phase 1 - Trust-root module and its suite

- **Manifest IDs:** R3, R4, R5, R6, R7, R8, R10, RI2, RI8
- Touches: `src/workflow/validators/trust-root.mjs`, `src/workflow/validators/approval.mjs`, `test/run-trust-root-tests.mjs`, `test/fixtures/keyed-repo.mjs`.
- Work:
  - Write D1 to D3 and D7. Export the normalised-hash helper from `approval.mjs`, with no other change there.
  - Suite cases, one per brief acceptance bullet for R3 to R8 and R10:
    - valid root;
    - root signed by an unlisted key;
    - root without a signature;
    - record sha mismatch;
    - wrong `kind`;
    - v2 signed by the previous key (pass);
    - v2 self-signed (STOP naming both ids);
    - signature-only change by an untrusted key;
    - merge from a side branch, good and bad;
    - staged tamper restored on disk;
    - working-tree tamper;
    - CRLF working tree (pass);
    - removal;
    - re-add;
    - untracked list;
    - Ed25519 list;
    - stubbed runtime, keyed and keyless;
    - `--depth 1` clone, keyed (BLOCKED) and keyless (`no-key`), and the keyed clone after `git fetch --unshallow` (pass);
    - not a git repo, with and without a list;
    - memo: a second call runs no git (counting runner);
    - the source grep for R10.
- **Exit gate:** `node test/run-trust-root-tests.mjs` exits 0 with every case above listed as passing, and `npm run approval-lib:test` exits 0.

### Phase 2 - Gate wiring

- **Manifest IDs:** R1, R2, R9
- Touches: `src/workflow/validators/check-lifecycle.mjs`, `src/workflow/validators/check-config.mjs`, `bin/agentsmyth.mjs`, `test/run-trust-root-tests.mjs`.
- Work:
  - Apply D5 and D6.
  - Gate cases in the suite, run as child processes on keyed and keyless temp repos:
    - R9's two lines from `check-config`, static `check-lifecycle` and `check-lifecycle --phase`;
    - a keyless `--phase plan` with `user_checkpoint: none` exits 0, and with `brief-review` exits 2 with R2's text;
    - a tampered list makes each gate exit 3 before its own output;
    - `agentsmyth check --phase` on a tampered repo exits 3, and on a keyless checkpoint exits 2.
- **Exit gate:** `node test/run-trust-root-tests.mjs` exits 0 including the gate cases, and `npm run build` succeeds.

### Phase 3 - Re-key the suites the switch breaks

- **Manifest IDs:** RI6
- Touches: `test/run-checkpoint-approval-tests.mjs`, `test/fixtures/keyed-repo.mjs`, and any other suite under `test/` that the Phase 5 run shows failing for this reason. Each such file is listed in the task artifact with the reason.
- Work:
  - Move `runGate` to a keyed temp repo per D4, and give the temp-repo cases a key.
  - Keep every existing case id and expectation.
  - Add one case: the same "valid" fixture in a keyless repo now exits 2 with R2's text.
- **Exit gate:** `npm run checkpoint-approval:test`, `npm run conformance:test`, `npm run violations:test` and `npm run finding-closure:test` exit 0. The task artifact lists every edited fixture or suite with its reason, or states that none other was edited.

### Phase 4 - Shipping, CI and mutation harness

- **Manifest IDs:** RI3, RI4, RI5, RI7
- Touches: `scripts/build-bundle.mjs`, `package.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `test/mutate-trust-root.mjs`, `test/run-mutation-audit.mjs`, `test/mutation-baseline.json`, `validators/`, `dist/`.
- Work:
  - Add the two modules to `setupValidators`, then `npm run build`.
  - Add the `trust-root:test` script, and a step in `ci.yml` and `release.yml` (conformance r22).
  - Set `ci.yml` checkout `fetch-depth: 0`.
  - Write the mutation harness and register the suite with the audit.
- **Exit gate:** `npm run build` succeeds. `validators/trust-root.mjs` and `validators/approval.mjs` exist. `npm run conformance:test` and `npm run consumer-sweep:test` exit 0. The harness reports its kill count, and every survivor is explained in the task artifact.

### Phase 5 - Full verification run (Build's; Test repeats it)

- **Manifest IDs:** RI1, RI6
- Touches: none beyond earlier phases (fixes loop back to the owning phase).
- Work: run `npm run build`, `validate`, and every suite in `ci.yml`, plus `mutation:audit`. Confirm `package.json` `dependencies` is unchanged.
- **Exit gate:** every command exits 0, with output captured in the task artifact. `git diff release/2.0.0 -- package.json` shows no `dependencies` change.

### Phase 6 - Test, Ship and Reflect

- **Manifest IDs:** RI9, RI10
- Touches: `workflow/artifacts/verify/`, `workflow/artifacts/ship/`, `workflow/artifacts/reflect/`, the Notion WP-R28e page.
- Work:
  - Test repeats Phase 5, asks before pushing, then cites the CI run on the tested commit.
  - Test also runs one live check with the real minisign 2.0.1 from WP-R28c, outside the suite:
    - verify a list signed by the real binary;
    - tamper with it and get STOP;
    - make a shallow clone and get BLOCKED.
  - Test measures the gate overhead on a one-version repo.
  - Ship opens the PR to `release/2.0.0` and updates Notion.
- **Exit gate:** the verify artifact cites a green CI run id on the tested commit. The ship artifact cites the PR. The Notion revision section names the PR.

## Dependency Order

1 → 2 → 3 → 4 → 5 → 6. Phase 3 needs Phase 2, since the breakage only exists once the gate is wired. Phase 4's audit needs the suites green after Phase 3.

## Branch Strategy

- Branch `feat/wp-r28e-trust-check` from `release/2.0.0` (`ba165d4`). The PR targets `release/2.0.0`, as WP-R28a, c and d did, never `main`.
- Commits by phase:
  - `feat(trust-root): …` for phases 1 and 2;
  - `test(…): …` for phase 3;
  - `chore(…)` / `ci(…)` for phase 4;
  - `chore(lifecycle): wp-r28e-trust-check <phase> artifacts` for each artifact.
- No push before Test, and that push is asked for first.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| Another suite asserts exact stdout and breaks on the new trust-root line | M | M | Phase 5 runs every suite; fixes go in the owning phase and are listed | Build | RI6, R9 |
| Further suites hit the keyless BLOCK beyond the checkpoint-approval suite | M | M | Phase 3's exit gate runs the four suites that drive `--phase`; Phase 5 runs the rest | Build | RI6, R2 |
| `formatRefusal`'s blocked shape cannot produce R2's or R4's exact text | H | L | D5: match the shape `formatRefusal` gives and record the deviation in the task artifact and Notion | Build | R2, R4, R10 |
| A test-only override leaks into production as a bypass | L | H | D4: no env read in the module; RI5's harness mutates every refusal branch | Build/Review | R1, RI5 |
| `git show` on CRLF or binary blobs differs by platform | L | M | Blobs are read as Buffers and normalised (A2); stubbed CRLF case; native Windows is a recorded Test gap (OI-125) | Test | RI8 |
| Shallow detection misses a partial clone (`--filter`) where the root blob is missing | L | M | Root blob read failure is BLOCKED with the unshallow text (R4's "root not reachable") | Build | R4 |
| Gate cost grows with list history | L | L | One SLH-DSA verify per version; 2.0.0 has one version; measured at Test | Test | R1 |

## Verification Plan

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | `trust-root:test` memo case, the "exit 3 before own output" gate cases, and the `agentsmyth check` exit-code cases | 2 | |
| R2 | `trust-root:test` keyless `--phase` cases (none → 0, brief-review → 2) and the checkpoint-approval keyless case | 2 | |
| R3 | `trust-root:test` root cases | 1 | |
| R4 | `trust-root:test` depth-1 keyed, keyless and unshallowed cases; Test's live shallow clone | 1 | T2 ordering |
| R5 | `trust-root:test` v2 and merge cases | 1 | T1 |
| R6 | `trust-root:test` staged-restored and working-tree cases | 1 | |
| R7 | `trust-root:test` removal, re-add and untracked cases | 1 | |
| R8 | `trust-root:test` Ed25519 and stubbed-runtime cases | 1 | |
| R9 | `trust-root:test` exact-line assertions for three gate entries | 2 | |
| R10 | `trust-root:test` source grep, and refusal text assertions | 1 | |
| RI1 | `git diff release/2.0.0 -- package.json` | 5 | |
| RI2 | grep: no `child_process` in `approval.mjs`; `approval-lib:test` green | 1 | |
| RI3 | `validators/` listing after build; `consumer-sweep:test` | 4 | |
| RI4 | `conformance:test` r22; CI step present | 4 | |
| RI5 | harness kill count and survivor notes in the task artifact | 4 | |
| RI6 | full suite output in task and verify artifacts; edited-file list | 5 | |
| RI7 | `ci.yml` diff; green CI | 4 | |
| RI8 | CRLF case; Windows gap recorded | 1 | |
| RI9 | CI run id on the tested commit | 6 | |
| RI10 | Notion revision section with the PR | 6 | |

## Architecture Notes

- role: Principal Engineer
- decision: the git runner is a parameter, not a global (D1, D4). It is the only test seam, and it can't be reached from the environment.
- decision: the shallow check comes before the root lookup (T2). Otherwise a shallow clone names the boundary commit as root and verifies against whatever list sits there.
- decision: the checkpoint-approval suite moves to keyed temp repos rather than gaining an override (D4). Its fixtures and expectations are unchanged, and only where they run changes.
- decision: `agentsmyth check` keeps exit codes 3 and 2 (D6). Without it, the R18 distinction reaches the user only as text.
- constraint: `approval.mjs` gains one exported pure helper and no git. Zero dependencies.
- tradeoff: `--full-history` over the default walk. It costs a few more commits listed, and catches merges (T1).
- tradeoff: the index is checked before the working tree. That costs one extra `git show` per run, and closes the staged-and-restored tamper.
- downstream:
  - WP-R28h takes `verifyTrustRoot()`'s approvers to verify artifact signatures, and replaces the section check inside `requireCheckpointApproval` beside R2's BLOCK.
  - WP-R28k reuses D2's version check for the policy file.
  - WP-R28m and parent R14 document `fetch-depth: 0` and the keyless BLOCK.

## Open Questions

None. Q1 and Q2 were resolved in Think.

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words (verbatim, this turn): "Approved, Start build"

## Exit Gate

- [x] Every active R and RI mapped to a phase.
- [x] Every phase has a binary exit gate.
- [x] Verification plan covers every R and RI.
- [x] User approved or waiver recorded.
