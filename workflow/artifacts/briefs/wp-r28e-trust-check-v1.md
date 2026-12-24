---
slug: wp-r28e-trust-check
version: 1
artifact: brief
status: ready-for-next-phase
created: 2026-12-24
updated: 2026-12-24
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - user-request
  - notion-wp-r28e
orchestration:
  phase: think
  status: ready-for-next-phase
  next_phase: plan
  blockers: []
  user_checkpoint: brief-review
skill_trigger_log:
  - skill: repo-alignment-scan
    decision: ran
    reason: task_class is standard. Mapped to real surfaces — src/workflow/validators/approval.mjs (parseApprovers, parseApproversRecord, verify, refuse, formatRefusal; git-free and side-effect free by its own header), check-lifecycle.mjs (two modes; --phase mode's requireCheckpointApproval at :86 is the one place an artifact "reaches a checkpoint"), check-config.mjs (single pass, finish()), lib.mjs (repoRoot, resolveGitCwd), bin/agentsmyth.mjs `check` (spawns each validator as its own process, so "cached for the run" means per process), src/assets/hooks/pre-commit (runs `check --phase` only for staged artifacts at ready-for-next-phase), .github/workflows/ci.yml (actions/checkout@v4 with no fetch-depth, so a depth-1 shallow clone) and release.yml (fetch-depth 0).
  - skill: architecture-decision-advisor
    decision: skipped
    reason: one new library module plus two call sites; the structural choice (a git-aware module beside approval.mjs, which stays git-free) follows the boundary WP-R28a's header already draws. The two genuine policy choices are put to the user as Q1 and Q2.
  - skill: constraint-conflict-scan
    decision: ran
    reason: task_class is standard. Zero-dep rule (CLAUDE.md rule 4) holds — child_process and crypto are built-in. No write outside the repo's own validators; gates only read git history. One conflict found and surfaced as Q2 — the parent's "every gate stops in a shallow clone" against "checks that need no approval pass unchanged", given ci.yml checks out shallow. No protected path touched.
---

# WP-R28e trust check from git history - Brief

## Source Links

- Notion: [WP-R28e — Trust check from git history](https://app.notion.com/p/42b972bdebbb81c69f0bd68b97762587) (Standard, P0, size M, depends on WP-R28a; blocks WP-R28h, WP-R28k, WP-R28o). Last edited 2026-12-19, before the parent's 2026-12-20 revision: it still says `approvers.yaml.minisig`. See RI10.
- Parent: [WP-R28 — Signed Human Approval Gate](https://app.notion.com/p/420972bdebbb81f7945cc5cfb97c0e6e). This piece covers parent R2's gate side (root from history, signed key changes, shallow clone, printing the root and key ids), R3 (Node-only verification, Ed25519 refused) for the key list, and R18's refusal kinds. Parent order: "a first; c, d and e next; h after e".
- Builds on, all merged into `release/2.0.0` (`ba165d4`):
  - WP-R28a `src/workflow/validators/approval.mjs`: `verify`, `refuse`, `formatRefusal`, `EXIT_STOP`, `EXIT_BLOCKED`, `assertRuntime`.
  - WP-R28d's additions to the same file: `APPROVERS_FILE`, `parseApprovers`, `parseApproversRecord`, `APPROVERS_RECORD_KIND`. Its brief's downstream note asks this piece to verify over LF-normalised bytes.
  - WP-R28d's minisign test double (`test/run-approver-tests.mjs`), which signs in minisign 2.0.1's format with Node's SLH-DSA.

## Problem

WP-R28d lets a human commit a signed key list. Nothing checks it yet. Until a gate reads that list from git history and refuses anything not signed by an earlier trusted key, an agent can replace `workflow/approvers.yaml` with its own key and sign whatever it likes. WP-R28h's signed-approval gate is only as strong as the key list it trusts, so this piece comes first.

## Goals

- One shared function that answers "which keys does this repo trust, and since which commit", or refuses.
- Trust only keys reached by an unbroken chain of signed versions from the commit that first added the list.
- Every gate run says which root and key it trusts, so a human sees it change.
- Repos without a key, and checks that need no approval, keep working as before.

## Non-Goals

- Creating keys or writing the list (WP-R28d).
- Checking artifact signatures, and switching the checkpoint gate from `## Checkpoint Approval` sections to signatures (WP-R28h).
- `upgrade` printing `approver init` (WP-R28m), validators ignoring `.minisig2` files (parent R16).
- A second approver or key rotation in practice. The chain walk allows later versions, but only `approver init` writes the list in 2.0.0.
- Polyrepo-member repos whose `workflow/` sits outside any git repo (A1).
- README and docs wording (parent R14), apart from what Test records.

## User Impact

- Every `check-lifecycle` and `check-config` run prints one extra line, e.g. `trust root 3f2a9c1 · approvers: 9A1B2C3D4E5F6071 (Jeel Vankhede)`.
- Repo with no key: unchanged, except that an artifact reaching a checkpoint is BLOCKED with `agentsmyth approver init` (Q1: lands in this piece).
- Repo with a key, in a shallow clone: gates BLOCK with `git fetch --unshallow`. CI must check out full history.
- A tampered or re-keyed list stops every gate with STOP (exit 3).

## Success Metrics

- Each verification bullet on the Notion page has a test that fails if the check is removed (mutation harness, RI5).
- On a repo with one valid version, a gate run adds no more than a few git calls and one SLH-DSA verify; measured at Test.

## Requirements

See Requirement Manifest.

## Constraints

- **Zero runtime dependencies** (CLAUDE.md rule 4). git through `child_process` argument arrays, verification through WP-R28a's `verify`.
- **approval.mjs stays git-free.** Its header says it must load outside any validator context (for `agentsmyth approve`). The git walk goes in its own module (RI2).
- **Gates are separate processes.** `agentsmyth check` and the pre-commit hook each spawn validators, so "once per run" means once per validator process.
- **CI is shallow today.** `ci.yml` uses `actions/checkout@v4` with no `fetch-depth`, which is a depth-1 clone. `release.yml` already uses `fetch-depth: 0`.
- **This repo has no `workflow/approvers.yaml`**, and its gates run from the global install (`definitions_root: ~/.agentsmyth/workflow`). This piece only reaches this repo's own gates once `agentsmyth prepare` runs from this branch.

## Risks

- **Shallow clone against "checks that need no approval pass unchanged".** Blocking every gate in any shallow clone would fail CI on every repo, including those with no key, where there is no root to find. Settled by Q2.
- **A half-switched gate.** Blocking at checkpoints for "no key" before WP-R28h switches approvals to signatures means humans must run `approver init` while approvals are still the old section. Settled by Q1.
- **Deleting the list to reset trust.** If a deleted list counted as "no key", a human, or an agent who got one to run `approver init`, could start a new root. A6 treats removal and re-adding as a chain break.
- **Merge commits.** A list changed on a side branch and merged must still be checked. A walk that follows only first parents, or git's default history simplification, could skip it. A4; Plan proves it with a test.
- **Line endings.** With `core.autocrlf` on Windows the working-tree file may be CRLF while the signed bytes were LF. A2.
- **Staged-but-not-on-disk edits.** The pre-commit gate commits the index. A check of the working tree alone would miss a tampered list that is staged and then restored on disk. R6 checks both.

## Open Questions

- Q1: resolved: "no key" BLOCKs at a checkpoint in this piece (user chose "Now, in R28e (Recommended)").
- Q2: resolved: a shallow clone BLOCKs only when the repo has a key list (user chose "Only when keyed (Recommended)").

## Requirement Manifest

### Explicit (R)

- **R1** - Shared check. A function `verifyTrustRoot()` in a new git-aware module (RI2) returns one of:
  - `trusted`, with the root commit, its short hash and the listed approvers;
  - `no-key`;
  - a refusal (STOP or BLOCKED).

  It runs at most once per process (memoised). `check-lifecycle` (both modes) and `check-config` call it before their own checks. A refusal goes through `refuse()` and exits 3 (STOP) or 2 (BLOCKED).
  - Acceptance: a test calls it twice in one process and sees git invoked for one walk. Each gate, run on a tampered fixture, exits 3 before printing its own results.
- **R2** - No key. When `workflow/approvers.yaml` is absent from the working tree, the index and all of history, the result is `no-key`. Gates pass as before, with one exception. Where `check-lifecycle --phase` checks an upstream artifact whose `orchestration.user_checkpoint` is not `none`, it refuses with exactly `BLOCKED: no approver key in this repo. Fix: agentsmyth approver init`, built through `formatRefusal`. Wired in this piece (Q1).
  - Acceptance: on a keyless fixture, `check-config`, static `check-lifecycle` and a `--phase` check of an artifact with `user_checkpoint: none` all exit 0. A `--phase` check of an artifact with `user_checkpoint: brief-review` exits 2 with the exact text.
- **R3** - Root. The root is the first line of `git log --diff-filter=A --format=%H --reverse -- workflow/approvers.yaml`. The list at the root must:
  - parse with `parseApprovers`;
  - be signed (`workflow/approvers.yaml.minisig2` at the same commit) by a key it lists itself;
  - carry a trusted comment that passes `parseApproversRecord`, whose `key_id` equals the signing key and whose `sha256` equals the list's hash (A2).

  Any failure is STOP, naming the root commit.
  - Acceptance: tests for a valid root, a root signed by a key it doesn't list, a root with no signature file, a record whose `sha256` doesn't match, and one whose `kind` is wrong. All but the first exit 3.
- **R4** - Shallow clone. If `git rev-parse --is-shallow-repository` is `true`, or the root commit can't be read, the gate refuses with `BLOCKED: shallow clone, trust root not in history. Fix: git fetch --unshallow`. It applies only when the repo has a list in the working tree, the index or reachable history; a keyless shallow clone takes the `no-key` path (Q2).
  - Acceptance: a `git clone --depth 1` of a keyed fixture gives exit 2 with the exact text, and after `git fetch --unshallow` the same gate passes. A `--depth 1` clone of a keyless fixture passes `check-config` and still BLOCKs at a checkpoint (R2).
- **R5** - Chain walk. Every commit that changed `workflow/approvers.yaml` or `workflow/approvers.yaml.minisig2`, oldest first, over full history (A4). At each commit after the root, the list there must be signed by a key listed in the version at that commit's first parent, with R3's record checks. A break is STOP naming the commit, the expected key ids and the actual signing key id.
  - Acceptance: tests for a second version signed by the previous key (passes), a second version signed by its own new key (STOP naming both ids), a signature-only change by an untrusted key (STOP), and a change made on a side branch and merged (STOP when bad, pass when good).
- **R6** - Working tree and index. If the index or working-tree list (or signature) differs from HEAD, it is checked as a further version against HEAD's list. The index is checked first, since the pre-commit gate commits the index.
  - Acceptance: a tampered list that is staged and then restored on disk gives STOP. A tampered working-tree file gives STOP. An unchanged CRLF checkout passes (A2).
- **R7** - Removal and re-adding. A list that exists in history but not in the working tree or index is STOP ("trust root removed"). A version whose first parent has no list, other than the root, is a chain break under R5 (A6). An untracked or staged list with no history is BLOCKED: it is not trusted, and the fix is to remove it and run `agentsmyth approver init`.
  - Acceptance: one test per case. A deleted list never yields `no-key`.
- **R8** - Algorithm and runtime. An Ed25519 key or signature in the list is BLOCKED (`unsupported-algorithm`, fix "create a minisign 2.x key"), per parent R3. A Node without SLH-DSA is BLOCKED through `assertRuntime()`, but only when a list exists. A keyless repo never needs SLH-DSA. Every other failure to verify is STOP.
  - Acceptance: an Ed25519 fixture exits 2. A stubbed runtime probe on a keyed fixture exits 2, and on a keyless one exits 0.
- **R9** - Print. Every gate run that reaches the check prints one line to stdout:
  - trusted: `trust root <short hash> · approvers: <KEY ID> (<name>)`, one `<KEY ID> (<name>)` per approver, comma-separated;
  - keyless: `trust root: none · no approver key (agentsmyth approver init)` (A5).

  Refusals print the refusal instead.
  - Acceptance: the suite asserts both lines exactly, for `check-config`, static `check-lifecycle` and `check-lifecycle --phase`.
- **R10** - Refusal text. Every STOP names the file (`workflow/approvers.yaml` at `<commit>`, or the working tree or index), the expected key ids or hash and the actual one, and that the change came after a human signature (parent R18). Each goes through `formatRefusal`, never a copied literal.
  - Acceptance: a source grep of the new module finds no `STOP: human approval bypass detected` and no `BLOCKED:` literal outside the R2 and R4 messages, which are built with `formatRefusal`.

### Implicit (RI)

- **RI1** - Zero runtime dependencies.
  - Acceptance: `package.json` `dependencies` unchanged.
- **RI2** - Module boundary. The git walk lives in a new `src/workflow/validators/trust-root.mjs` (Plan may rename it). It imports `approval.mjs`, which stays free of git and of `lib.mjs`. It takes the repo root and a git runner as parameters, which is the test seam. Gates pass `repoRoot` from `lib.mjs`.
  - Acceptance: `approval.mjs` gains no `child_process` import. `approval-lib:test` is unchanged and green.
- **RI3** - Shipping. The new module ships everywhere the other validators do: the build copies it, the global install has it, and a consumer's gate can import it.
  - Acceptance: after `npm run build`, the module is present in the built validator set and in `~/.agentsmyth/workflow/validators/` after `prepare`. `consumer-sweep:test` passes.
- **RI4** - Test suite. A new `trust-root:test` builds temp git repos, signs lists with WP-R28d's minisign double, and runs the real gates against them. Offline, no real minisign. Wired into `package.json`, `ci.yml` and `release.yml` (conformance r22).
  - Acceptance: `conformance:test` passes. CI runs the step.
- **RI5** - Mutation harness for the new module, on the `test/mutate-approver.mjs` pattern, committed from the start.
  - Acceptance: the kill count is in the verify artifact, and every surviving mutant is explained.
- **RI6** - Existing suites green unchanged: `build`, `validate`, `violations:test`, `conformance:test`, `checkpoint-approval:test`, `approval-lib:test`, `approver:test`, `tools:test`, `consumer-sweep:test` and the rest of `ci.yml`. Fixtures that run gates outside a git repo, or without a key, must take the `no-key` path silently.
  - Acceptance: current output in the verify artifact. No existing fixture is edited to make it pass, or each edit is listed with its reason.
- **RI7** - CI depth. `ci.yml`'s checkout gets `fetch-depth: 0`, so this repo's own CI keeps passing once it has a key list.
  - Acceptance: the diff and a green CI run.
- **RI8** - Windows. git is run with argument arrays. Paths in git commands use `/`. Hashing is LF-normalised (A2). No platform-specific branch.
  - Acceptance: a stubbed CRLF test. A native Windows run is a Test gap unless one is available (OI-125).
- **RI9** - Push at Test, and count a green CI run on the pushed commit as Test evidence (WP-R28c lesson). Pushing is asked for first.
  - Acceptance: the verify artifact cites the run id and result.
- **RI10** - Source of truth. Bring the Notion page in line with the parent and with this brief, after the user approves it: `.minisig` → `.minisig2`, the Q1 and Q2 decisions, R6 (index), R7 (removal), R8 (Ed25519, runtime) and the keyless print line. Add a "Revision 2026-12-24" section, set Status 🔵 In Progress and Last Reviewed 2026-12-24. Ship records the PR and any deviation.
  - Acceptance: the revision section exists, and Ship updates it.

### Assumptions (A)

- **A1** - Polyrepo-member. Where `workflow/` is not inside a git work tree, a present list is BLOCKED ("the trust root needs workflow/ inside a git repo"), and an absent one is `no-key`. No real polyrepo-member use case exists (OI-18).
- **A2** - Hashing and verifying use the LF-normalised, BOM-stripped bytes of the list, as `councilSha256` already does, for history blobs and working-tree files alike. WP-R28d writes LF and signs exactly that, so a valid list verifies the same way everywhere. A CRLF checkout verifies. The only change it ignores is CR-before-LF, which `parseApprovers` already ignores.
- **A3** - "Once per run" means once per validator process (memoised in the module). No cache on disk: a cache would be a file an agent could write.
- **A4** - The walk uses `git rev-list --full-history --topo-order --reverse HEAD -- workflow/approvers.yaml workflow/approvers.yaml.minisig2`, and each commit is checked against its first parent. A merge whose list differs from its first parent's is checked like any other change. Plan confirms with the merge test in R5.
- **A5** - The keyless print line is `trust root: none · no approver key (agentsmyth approver init)`. The Notion page gives only the trusted form.
- **A6** - Removal, and re-adding after removal, are chain breaks (STOP), not `no-key`. Parent R18 lists "a key list not signed by the key before it" as tampering, and a deleted list is a change no listed key signed. This keeps the root to "the commit that first added the file", as the parent says.

### Open Questions (Q)

- **Q1** - Does R2's "no key → BLOCKED at a checkpoint" land in this piece, or with WP-R28h's switch to signed approvals?
  - Owner: user
  - Blocking: no (resolved 2026-12-24: chose "Now, in R28e (Recommended)")
- **Q2** - In a shallow clone, BLOCK every gate run (parent R2 as written), or only when the repo has a key list?
  - Owner: user
  - Blocking: no (resolved 2026-12-24: chose "Only when keyed (Recommended)")

## Questions For User

Both were answered this session; the user took the recommendation on each. Kept for the record.

- **Q1 — When "no key" blocks.** Recommendation: now, as the WP-R28e page specifies.
  - The page lists it in this piece's scope and verification. Moving it would change a Ready spec.
  - `release/2.0.0` is unreleased, so no consumer ever sees the in-between state where the key is required but approvals are still the old section.
  - The cost falls on this repo. Once `prepare` runs from this branch, its own plan/build gates BLOCK until you run `agentsmyth approver init` here. That is the 2.0.0 end state anyway, and doing it early dogfoods WP-R28d.
  - The alternative: ship `no-key` as a result, but have WP-R28h wire the BLOCK, since its notes call it "the breaking change". It's cleaner for this repo, but WP-R28e then can't meet its own Notion verification bullet.
  - Evidence: `check-lifecycle.mjs:86` (`requireCheckpointApproval`, the only checkpoint path); `repo-profile.yaml` `definitions_root: ~/.agentsmyth/workflow`; no `workflow/approvers.yaml` in this repo (bucket R2).
- **Q2 — Shallow clones.** Recommendation: BLOCK only when the repo has a key list (working tree, index, or reachable history). Otherwise take the `no-key` path.
  - `ci.yml` checks out with `actions/checkout@v4` and no `fetch-depth`, a depth-1 clone. GitHub's default is the same for every consumer. As written, parent R2 would fail every CI run on every repo, keyless ones included, where there is no root to find. That contradicts "commits and checks that need no approval pass unchanged" from the same page.
  - Nothing is bypassed. A keyless shallow repo still BLOCKs at every checkpoint (R2), and a keyed one BLOCKs on every gate as the parent wants.
  - One gap: in a shallow clone, a deleted list (R7) reads as `no-key`, since its history is missing. It still can't pass a checkpoint, so nothing gets through, but the message says "no key" rather than "removed". A full clone gives STOP.
  - Evidence: `.github/workflows/ci.yml:16`, `release.yml:32` (bucket R4).

## Architecture Notes

- role: Architect
- decision: Standard, single-agent Think (councils are Complex-only; no refusal needed).
- decision: a new git-aware module beside `approval.mjs`, not inside it (RI2). `approval.mjs`'s header forbids `lib.mjs` and side effects so `agentsmyth approve` can load it anywhere; a git walk needs a repo root and child processes.
- decision: memoised per process, with no disk cache (A3). The gates already run as separate processes, and a cache file is something an agent could forge.
- decision: Q1 and Q2 were put to the user, who took the recommendation on both: the no-key BLOCK lands here, and shallow clones BLOCK only when keyed.
- decision: removal and re-adding are chain breaks (A6). Without that, deleting the list would reset trust to whoever runs `approver init` next.
- constraint: zero dependencies. Node verifies (parent R3); minisign is never needed at gate time.
- tradeoff: checking the index as well as the working tree (R6) adds one `git show :path` per run. Without it, a staged tamper restored on disk passes the pre-commit gate.
- tradeoff: LF-normalised verification (A2) over raw bytes. Raw would fail every Windows `autocrlf` checkout; normalising ignores only CR-before-LF, which carries no meaning in this file.
- downstream:
  - WP-R28h calls `verifyTrustRoot()` for the trusted key set when checking artifact signatures, and takes over the checkpoint path where R2's BLOCK sits.
  - WP-R28k verifies the signed policy against the same trusted keys.
  - WP-R28m (upgrade) and parent R14 docs: CI needs `fetch-depth: 0`, and a deleted list cannot be re-added without a history rewrite.
  - WP-R28o's human walk includes a shallow clone and a tamper attempt.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words (verbatim, this turn): "Approved, move to plan"

## Exit Gate

- [x] Every active R and RI has acceptance criteria.
- [x] Blocking Q IDs appear in orchestration.blockers.
- [x] User approved or waiver recorded.
