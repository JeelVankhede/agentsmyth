---
slug: wp-r31m-change-checks
version: 2
artifact: review
status: blocked
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v2.md
orchestration:
  phase: review
  status: blocked
  next_phase: test
  blockers: [G1, G2, G3]
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R31m — Change checks before merge, v2 - Review

## Round 2

Round 2 reviews Build parts C (`b58eaf0`) and D (`cf1f66c`), which answered round 1's hold. The object is `git diff f7a9904..cf1f66c -- bin src test`, plus all of `bin/lib/change.mjs` at `cf1f66c`, not only the changed hunks. Single-agent, as in round 1. Q1 to Q4 were decided by the orchestrator (task, Part C and Part D). Review takes those decisions as given and checks the code against them.

Every probe ran in a scratch repo under `$TMPDIR/rv3/`, with its own `HOME`, `GIT_CONFIG_NOSYSTEM=1`, Git 2.46.0 and Node v24.11.0 on macOS. `$TMPDIR` is `/var/folders/nt/_rr9ycln2x94rklvjw0g_1mh0000gn/T`. Scripts: round 1's `probe.mjs`, copied unchanged; `attack.mjs` (S1 to S9); `sparse.mjs`; `sparse2.mjs`; `val.mjs`. Three libraries were compared: `rv3/v1` (5163052, copied from round 1), `rv3/partC` (`git archive b58eaf0 bin/lib`) and the worktree at `cf1f66c`. Outputs sit next to each script (`r1.out`, `attack1.out` to `attack3.out`, `attack-partC.out`, `attack-v1.out`, `sparse.out`, `sparse2.out`, `val-new.out`, `val-old.out`, `orch/*.out`).

### Round 1 findings, re-checked

| Finding | Round 2 status | Evidence from this session |
|---|---|---|
| F1 | closed | Probes A and N (`r1.out`): cf1f66c gives `too-big:900` without a deletion and `too-big:901` with one, in the unstaged, staged and committed states. v1 gives `[]` staged and committed. Probe A2: the marker filter ran 0 times, with and without the deletion. The orchestrator's `check.mjs` F1 rows agree |
| F2 | closed for the round 1 states. G2 is a new sparse-index case | Probes B, C and E: cf1f66c matches v1 in every row, with and without a deletion. `check.mjs` F2 rows agree |
| F3 | closed | Probe F: `[]`, no scratch folder left. Probe K: `ctl\u0001x` now gives `R +1-1`. S5 tried 8 more repo folder names (backslash, trailing backslash, tab, DEL, newline, quote, a literal `\012`, `a\"b`), and each gave `R new.txt<old.txt +1-1` with no scratch folder left. A non-UTF-8 folder name could not be made: APFS refused it (`EILSEQ`) |
| F4 | closed | Probe D: with `diff.renameLimit=1`, `R +1-1` both unstaged and staged. `f4.mjs`: cf1f66c gives `[]` in all 4 rows, where v1 gives `too-big:2002` in 3. Above the bound, see S8 under Probed, no finding |
| F5 | closed | `npm run validate` exit 0, `check-manifest-coverage: ok`, both v2 review and task checked |

### Findings (round 2)

Five found. Three need Build changes before Test (G1, G2, G3). G4 and G5 are smaller, and G5 is older than v2. Nothing is resolved yet and no waiver is requested.

- **G1 — P2 — `bin/lib/change.mjs:313` (`cat-file --filters` in `baseReader`), with `:265` (`recount` counts 0 when either side has a NUL) — R8, RI1, RI3. CONFIRMED.** The trusted base is the stored blob after *every* checkout conversion, not only after the trusted smudge. `working-tree-encoding` is one of those conversions, and the repo can set it in `.git/info/attributes`, which no check sees. A UTF-16 base has NUL bytes, so `recount` calls the pair binary and counts 0 lines.
  - Reproduction (S1): the global `.gitconfig` has `[filter "pass"]` with `clean = cat` and `smudge = cat`. Any driver in global config works, for example the one `git lfs install` writes. The base has a 50-line `f.txt`. `.git/info/attributes` holds `f.txt filter=pass working-tree-encoding=UTF-16LE`. `f.txt` is rewritten with 1,800 ASCII lines. Plan `['f.txt']`, step `build`.
  - Observed: cf1f66c lists `M f.txt +0-0` and returns `[]` unstaged, staged and committed. b58eaf0 (Part C) lists `+1800-50` and returns `too-big:1850` in all three states. At cf1f66c, the same driver in the repo's own config (not trusted) also gives `too-big:1850`. So Part D reopens a hole Part C had closed. v1 gives `+1-50` here (see G5).
  - Fix: read `working-tree-encoding` in the same `check-attr` call (`check-attr -z --stdin filter working-tree-encoding`). Never take the `--filters` base for a path that has it. Use the stored blob instead, as for an untrusted driver. A broader guard is also possible: if the smudged base has a NUL in the probe window and the stored blob does not, use the stored blob. Add `size-G1-encoding-smudge` with the S1 state, expecting too-big in all three states.

- **G2 — P2 — `bin/lib/change.mjs:189-202` (the private add, `ls-files` and diff) — RI7, R2, R16, R17, RI11. CONFIRMED.** With a sparse index (`index.sparse=true`, set here by `sparse-checkout reapply --sparse-index`), `git add -N --sparse` on the private index copy corrupts that copy or crashes. v1 judged the same states.
  - Reproduction (`sparse.mjs`): a cone sparse checkout of `in`, a sparse index, `rm in/keep.txt` and an untracked `out/n.txt` outside the cone. v1 lists `D in/keep.txt +0-1` and `A out/n.txt +4-0`. cf1f66c throws `invalid git numstat: unmatched or duplicate path: out/b.txt`. With an untracked `in/new.txt` added too, cf1f66c throws `git add failed: hint: The sparse index is expanding to a full index…`. In `sparse2.mjs` that add died on `SIGSEGV`. Without the sparse index, all three states match v1.
  - `sparse2.mjs` ran the same add on a private index copy. With no extra setting, the copy listed `in/keep.txt` and `out/b.txt` three times each and had no `out/n.txt`. The diff then reported `A out/b.txt` twice, though `out/b.txt` is an unchanged tracked file. `-c advice.sparseIndexExpanded=false` changed nothing. With `-c index.sparse=false` on the add, the listing and the diff: exit 0, the index lists `out/n.txt` (and `in/new.txt`), and the diff gives `D in/keep.txt`, `A out/n.txt` (and `A in/new.txt`). The strict numstat reader turned the corrupt result into a throw, not a wrong count. So this fails closed, as F2 did.
  - Fix: add `-c index.sparse=false` to every Git call made with the private environment (the add, `ls-files` and `diffStreams`). Add `list-G2-sparse-index` with both states, expecting v1's results, and check that the real index bytes stay unchanged.

- **G3 — P2 — `bin/lib/change.mjs:302-307` (the trust rule in `baseReader`) — R8, RI1, RI3. CONFIRMED for a pointer driver that reads a store inside the repo's Git folder. PLAUSIBLE for real Git LFS.** The rule trusts the smudge *command* when it comes from global or system config. But a pointer driver's output depends on its object store too. For Git LFS that store is inside the repo's own Git folder (`.git/lfs/objects`). Anyone who can write `.git/info/attributes` can write there as well.
  - Reproduction (S2): a global pointer driver like the one in the orchestrator's `q3.mjs`, but with its store under `$(git rev-parse --absolute-git-dir)/ptr`, where LFS keeps its store. The base has a 900-line `a.dat`, stored as a 3-line pointer. `a.dat` is rewritten with 1,800 new lines, and the same bytes are written to `.git/ptr/<sha256 of the old content>`.
  - Observed: cf1f66c lists `M a.dat +0-0` and returns `[]`. b58eaf0 lists `+1800-3` and returns `too-big:1803`. Without the store write, cf1f66c lists `+1800-900` and returns `too-big:2700`, which is right.
  - Not established: whether real `git-lfs smudge` checks a local object's hash before printing it. git-lfs is not installed here. From memory, not verified: it compares the object's size with the pointer, not its hash, so a replacement of the same size would pass. A repo-level `lfs.storage` setting may also move the store (not verified).
  - Fix: Q5.

- **G4 — P3 — `bin/lib/change.mjs:521` (deletions skip the recount) — R8. Older than v2.** A deleted filtered file still counts Git's lines, which are the stored pointer's lines. Part D can now read the real base through a trusted smudge, but deletions don't use it.
  - Reproduction (S7): a trusted global pointer driver, and two 900-line `.dat` files deleted. cf1f66c lists `D a.dat +0-3` and `D b.dat +0-3` and returns `[]`, both unstaged and committed. b58eaf0 and v1 give the same. 1,800 lines were removed.
  - Fix: for a `D` entry of a filtered path with a trusted driver, count `countLines(baseOf(path))` as removed (0 with a NUL). Whatever Q5 decides about trust applies here too. Add `size-G4-filtered-delete`.

- **G5 — P3 — `bin/lib/change.mjs:285-292` (only `filter` is read) and `:488-498` — RI3, R8. Older than v2: v1 has it too.** `working-tree-encoding` alone, set in `.git/info/attributes`, makes Git read the ASCII file as UTF-16 and count it as one line.
  - Reproduction (S1, second state): the base has a 50-line `f.txt`. `.git/info/attributes` holds `f.txt working-tree-encoding=UTF-16LE`. `f.txt` is rewritten with 1,800 lines. v1, b58eaf0 and cf1f66c all list `M f.txt +1-50` and return `[]` in all three states.
  - Fix: use G1's `check-attr` call. For a path with `working-tree-encoding` whose disk bytes have no NUL, recount from raw bytes (stored blob against disk), as Q1(b) does for filters. Or record it as an open item. It is the same "the agent's config hides work" case as F1.

### Probed, no finding

- **Trust scope (S4).** Can the repo make a smudge look global or system? A smudge that prints the file on disk was placed four ways. Through `include.path` in the repo's config, `--show-scope` reports `local`. Through `includeIf.gitdir:`, `local`. Through `extensions.worktreeConfig` with `config --worktree`, `worktree`. Each of the three gave `too-big:1830`, so each was not trusted. In global config (the control) it gave `[]`, trusted as Q4 decided. `commandEnv` strips `GIT_CONFIG_PARAMETERS` and `GIT_CONFIG_COUNT` (round 1). Only the scope column of `--show-scope` is read. A multi-line value's second line would read as an unknown scope, so it fails closed (code reading, not tried).
- **What the smudge runs with (S9).** It runs in the repo's top folder. Its environment carries the checker's `-c` flags as `GIT_CONFIG_PARAMETERS`, plus `GIT_OPTIONAL_LOCKS`, `GIT_PREFIX` and `GIT_EXEC_PATH`. One run per `listChanges` call for a pure move.
- **Scratch `--no-index` pairing (S3).** Eight file names (newline, tab, leading dash, quote, leading space, backslash, nested folder, `é`): pure moves list `R +0-0` unstaged and return `[]` staged, staged and then edited, staged after the edit, and committed. A symlink destination stays `D -3` plus `A +1`. A binary move gives `R +0-0`. A 20 MB move (400,000 lines) gives `R +0-0` in 503 ms, and `[]` with one line appended. 40 pure moves total 0 lines. 40 edited moves total 40. 1,100 pure moves total 0, because exact pairing has no limit. 1,100 edited moves go past `-l1000` and become 1,100 D plus 1,100 A, 9,900 lines against a real 1,100. That is an overcount. No scratch folder was left in any row. 1,100 filtered files took about 44 s (Residual Risk).
- **Above F4's bound (S8), unfiltered.** 999 edited moves stay `R`, 999 lines, unstaged and staged. 1,001 become D plus A, 11,011 lines. Git skips inexact pairing silently (the checker doesn't read stderr when Git exits 0). It never undercounts. With `fail_lines` raised above about 2,000, it could raise a false too-big.
- **F2's `--ignore-errors` and the index listing.** Probes B, C and E and S6 without a sparse index: names Git refuses go to `remaining` and are counted from disk. A crashed add has no exit status, so it throws. Sparse checkout plus a filtered untracked file outside the cone plus a deletion (S6, no sparse index): `A out/new.big +900-0`, `too-big:908`. With a sparse index, see G2.
- **Q2 validator (`val.mjs`, against both the cf1f66c and f7a9904 validators).** Removing R3 from the v2 review, which only `multi-v2-p2` tags, fails with `does not declare manifest_id R3`. A v1 review with only a v2 task fails with `no corresponding task … at version 1 or lower`. Two gaps pass, and both pass on the f7a9904 validator too, so the change doesn't add them. A v2 review that declares only v1's IDs passes when the v2 tasks carry no tags. A v3 review with no v3 task passes against the v1 and v2 tasks. `check-artifacts` already checks that a review's `version` matches its file name, so a review can't pick its version to dodge tasks. `-p<P>` parts are read through the same pattern, digits only.

### Questions (round 2)

- **Q5 — G3. What makes a trusted smudge's output trustworthy?** Options: (a) For a Git LFS pointer (`version https://git-lfs.github.com/spec/v1`, `oid sha256:<hex>`, `size <n>`), use the smudged base only when its sha256 and size match the pointer. Otherwise, and for every driver that isn't LFS, use the stored blob, which is Part C's count. (b) Keep Q4(a) and record the store as residual risk and an open item. (c) Q4(c): trust no smudge. **Recommendation: (a).** It costs one hash per filtered base and no extra Git call. It keeps A1 for Git LFS, and it fails closed for every other driver. It changes Q4's result for pointer drivers that aren't LFS (they then overcount, never undercount). The suite's `list-Q3-*` checks use a pointer that isn't LFS, so they would need LFS-format pointers. That makes it a product decision.

- **Q5 — decision.** Decided by the user in chat on 2026-12-30: a file with a `filter` or `working-tree-encoding` attribute is counted from its real contents (stored blob against disk bytes), never through a smudge or any configured filter. The trusted-smudge base of Part D is removed. A pure move of such a file counts as a rewrite; A1 still holds for every other file. This closes G1 and G3 by removing the mechanism and covers G5.
- **Round 2 was cut short.** The review session hit its usage limit after writing the findings above and before updating the Severity Summary, Requirement Coverage, Verification Reviewed and Recommendation. Those sections still show round 1. Round 3 completes them.

### Architecture Notes (round 2)

- role: Staff Reviewer
- decision: single-agent again (Standard class). The object is the committed diff and the full current `change.mjs`, not Part C's or Part D's account. Before-and-after claims use `git archive` copies of `b58eaf0` and `5163052`.
- decision: G1 and G3 are P2, not P1. Each needs a crafted `.git` state and a driver in the person's global config, like F1. But each lets an 1,800-line rewrite count 0 in every state, which Part C had caught. G2 fails closed, like F2, but throws on a state v1 judged (RI7).
- tradeoff: G1's narrow fix (skip `--filters` for `working-tree-encoding` paths) keeps A1 for LFS. The broad NUL guard also covers conversions not tried here.
- assumption: G3 for real Git LFS depends on whether git-lfs checks local object hashes. Q5(a) removes that dependence.
- downstream — Build: fix G1 and G2, then G3 once Q5 is answered. Fix G4 and G5 or record them as open items. Add the named checks, red first, then green.
- downstream — Test: rerun every suite and S1, S2, S6, S7 and `sparse.mjs`.

## Findings

Round 1 findings (F1–F5) follow. Round 2's findings (G1–G5) are under "## Round 2" above.

Five found. Three need Build changes before Test (F1, F2, F5). Two are smaller (F3, F4). Nothing is resolved yet and no waiver is requested.

The object reviewed is `git diff 5163052..HEAD -- bin test` on `feat/wp-r31m-v2-fixes` (commits `5759141`, `b030a4c`). Every finding rests on a probe run in this session in scratch repos under `$TMPDIR`. Each probe ran v1 (`git archive 5163052 bin/lib` extracted to scratch) and v2 (this worktree's `bin/lib/change.mjs`) on the same disk state. Script: `$TMPDIR/rv2/probe.mjs` (`$TMPDIR` = `/var/folders/nt/_rr9ycln2x94rklvjw0g_1mh0000gn/T`). Outputs: `$TMPDIR/rv2/runA.out` to `runF.out`. Git 2.46.0, Node v24.11.0, macOS.

The private comparison is used only when there is at least one untracked or recovered-ignored candidate **and** at least one deletion against `base` (`bin/lib/change.mjs:200-205`). Otherwise the ordinary path runs and counts candidates from raw disk bytes (`:393-397`). F1 and F2 are both cases where the two paths disagree about the same disk state.

- **F1 — P2 — `bin/lib/change.mjs:183-185, 204` (private add and diffs, `remaining: []`) — R8, RI1, RI3, R1.** On the private path, untracked files are counted by `git diff`. That diff runs the repo's clean filters. On the ordinary path, the same files are counted from raw bytes. A filter set in `.git/info/attributes` plus `.git/config` changes no file the checker can see. With it, a 900-line new file counts as one line as soon as the change also deletes any file.
  - Reproduction (probe A and N): base has `f.txt` and `keep.txt`. Write `*.big filter=cut` to `.git/info/attributes` and run `git config filter.cut.clean 'head -n 1'`. Write a 900-line `new.big`. Plan `['**']`, step `build`.
  - Observed with no deletion: v1 and v2 `["too-big:900"]`. After `rm keep.txt`, unstaged: v1 `["too-big:901"]`, v2 `[]`. v2's list shows `A "new.big" +1-0`.
  - Probe A2: a filter that appends to a marker file ran 8 times across the v2 calls with the deletion and 0 times without it. So the private path also runs a repo-configured command on files that were never tracked. On a Git LFS repo that command is `git-lfs filter-process`, which stores objects under `.git/lfs`. git-lfs isn't installed here, so that part is inference, not a trial.
  - Partly older than v2: staged and committed, v1 already gave `[]` for the same files (probe N). v1 still caught the unstaged state, and v2 now misses that too. So v2 loses the one state v1 caught for untracked files, and makes the count depend on an unrelated deletion. RI1 asks both diffs to agree under hostile "text conversion settings". RI3 asks that attribute-masked text be counted again outside the repo. A clean filter is that kind of mask, and nothing recounts it.
  - Fix (minimum, v1 parity): after the private diff, any entry whose disk path is a candidate takes its counts from raw bytes. For `A`, use `countLines` (zero when `hasNul`). For `R` or `M`, use `recount(readBase(from ?? path), readDisk(path))`. Keep Git's pairing and statuses. Add `size-F1-filter-untracked` with the probe above, expecting `too-big:901` unstaged. Closing the older staged and committed gap is Q1.

- **F2 — P2 — `bin/lib/change.mjs:183-184` (`git add -N -f` batch) — RI7, R2, R16, R17, R1.** The private add fails on states v1 handled, so `checkChange` throws `Git comparison failed`. RI7 allows a throw when judging is impossible. v1 judged all of these states.
  - Reproduction (probe C): a cone sparse checkout of `in`, an untracked `out/new.txt` outside the cone, an untracked `in/new.txt`, and `rm in/keep.txt`. v1 lists `D in/keep.txt`, `A in/new.txt +3`, `A out/new.txt +10`. v2 throws `...matched paths that exist outside of your sparse-checkout definition...`. With no deletion, v2 gives v1's result. Probe I hit the same error in a blob-filtered partial clone that uses sparse checkout.
  - Reproduction (probe B): an untracked nested repo `nested/` with no commit, plus a deletion. v1 lists `A "nested/" +0-0`. v2 throws `'nested/' does not have a commit checked out`. If the nested repo has a commit, v2 doesn't throw, but the same disk state reports `A "nested" +1-0` with a deletion and `A "nested/" +0-0` without one.
  - Reproduction (probe E): untracked `GIT~1/f.txt`, `.g\u200cit/f.txt` (zero-width non-joiner) or `.git./f.txt`, plus a deletion. Git's `protectNTFS`/`protectHFS` path checks reject each one: `error: invalid path 'GIT~1/f.txt'`. v1 counted each as `A +4`.
  - Fix: add `--sparse` to the add. A trial in the probe C repo under a private index and objects: without it the add exits 1, with it exit 0 and `in/new.txt 3`, `out/new.txt 10`. Keep directory entries (paths ending `/`) out of the batch and in `remaining`, so they count as on the ordinary path. For paths Git refuses, run the add with `--ignore-errors`, then list the private index (`ls-files -z`). Any candidate missing from it goes to `remaining`, so nothing is silently skipped. Add a check for each of the three states, expecting v1's result.

- **F3 — P3 — `bin/lib/change.mjs:165-169, 180-181` — RI7, RI11.** The private path's own setup throws in two environments v1 handled.
  - (a) Probe F: `TMPDIR` inside the checked worktree (an ignored `.tmp/`) plus a deletion. v2 throws `temporary directory is inside the checked worktree`. v1 returned `[]`. The guard is right not to write into the worktree. But only the private path needs it, so the same repo works or fails depending on an unrelated deletion.
  - (b) Probe K: a repo under a folder whose name has a control character (`ctl\u0001x`). v2 throws `unable to normalize alternate object path`. `JSON.stringify` writes `\u0001`, and Git's C-style unquoting doesn't read that form. The comment at line 180 says Git accepts this quoting. That holds only for the escapes JSON and C share. Folder names with `:`, `;`, `"` and `é` all worked.
  - Fix: (a) fall back to a fixed system temp folder (for example `/tmp` or `%SystemRoot%\Temp`) when `tmpdir()` is inside the worktree, and throw only if that is inside too. Or record the limit in the CHANGELOG. (b) Quote the alternate with C-style octal escapes, or write the path to `scratch/objects/info/alternates`.

- **F4 — P3 — `bin/lib/change.mjs:158` (`DIFF`) — RI1. Older than v2, and v2 makes it reach more states.** The person's `diff.renameLimit` decides whether Git pairs an edited move. Probe D: an edited 501-line move plus one new file. By default v2 gives `R new.txt<old.txt +1-1` unstaged and staged. With `git config diff.renameLimit 1`, v1 staged and v2 unstaged and staged all give `A +501`, `D -501`, `too-big:1003`. The fixed options pin `diff.renames` and the algorithm, but not the limit. v2 now feeds every untracked candidate into rename detection, so the limit counts them too.
  - Fix: add `-l0` (no limit) or a fixed `-l1000` to `DIFF`. In the probe D repo with `diff.renameLimit=1`, `git diff -M -l0 --name-status <base>` and `-l1000` both returned `R099 old.txt new.txt`. Add `diff.renameLimit=1` to `list-hostile-config` with a pair that needs it.

- **F5 — P2 — `workflow/artifacts/tasks/wp-r31m-change-checks-v2.md` (`## Changed Files`) — R11, R13–R19, RI11.** `npm run validate` fails once a v2 review exists. `check-manifest-coverage.mjs:83-112` collects IDs from every task for the slug, but only from a table row whose first cell is IDs, a `— IDs:` tag or a bare `(R1, …)` tag. The v2 task's Changed Files rows put the path first and write `Phases 1–9`, not IDs. So only v1's IDs are credited.
  - Observed (this session, after writing this artifact): `npm run validate` exit 1, `check-manifest-coverage: failed with 8 issue(s)`. Each issue reads `declares manifest_id <id> but no task Changed Files entry touches it`, for R13, R14, R15, R16, R17, R18, R19 and RI11. Before this artifact existed, validate exited 0. The task already noted the same validator mixing v1 and v2 (Scope, `check-manifest-coverage.mjs:83–112`) but left Changed Files untagged.
  - Fix (Build, task artifact only): tag each Changed Files entry with `— IDs:`, as the v1 task does, using the plan's Repo Impact Map. `bin/lib/config.mjs`: R13, RI4, RI6. `bin/lib/change.mjs`: R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI7, RI8, RI10, RI11. `test/run-change-tests.mjs`: R10, R13, R14, R15, R16, R17, R18, R19, RI11. The task itself: R11. Review did not edit the task, which is outside its scope. It did not shrink this artifact's `manifest_ids` either. The diff does cover all 30.

### Questions

- **Q1 — F1 scope.** v1 already counted a filtered file's cleaned content once it was staged or committed (probe N: v1 `[]` in both states). Options: (a) restore v1 parity for untracked candidates only, and record the older staged and committed gap in `open-items.yaml`; (b) also recount every changed path that has a `filter` attribute. That takes one `git check-attr -z --stdin filter` call over the changed paths, then the existing raw `recount` for those paths. It closes the gap in all three states (R1/E6). **Recommendation: (b).** It reuses `recount`, costs one extra Git call, and closes the same "agent config hides work" hole RI10 and v1 Review F2 closed for ignores. It changes counts for repos that use filters (LFS), so it is a product decision.

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | — |
| P1 | 0 | 0 | — | — |
| P2 | 3 | 3 | F1, F2, F5 | open; Build fix required |
| P3 | 2 | 2 | F3, F4 | open |

## Requirement Coverage

| Manifest ID | Evidence | Status | Notes |
|---|---|---|---|
| R1 | `list-E6-*`, `list-D5-recreated-path`, `size-D5-replacement`; probes D, H, M | partial | F1: a filtered untracked file is counted differently depending on an unrelated deletion. F2: the private path throws |
| R2 | `list-kinds`, `list-rename-*`, `list-renames-config`, `rule-D4-move-findings`; probe M (D/F, gitlink to file now listed) | partial | F2: sparse checkout and a nested repo throw |
| R3 | `match-*` group, `rule-C2-outside-plan` | covered | |
| R4 | `rule-E4-*`, `size-generated-not-counted`, `rule-D2-*` | covered | |
| R5 | `rule-protected-*`, `rule-C2-standards`, `rule-D7-protected-newline` | covered | |
| R6 | `testfile-*`, `rule-test-roots-used`, `match-D7-line-terminators` | covered | |
| R7 | `rule-C2-test-changed`, `rule-E5-*`, `rule-tests-step-*`, `rule-D2-overlap`; read `change.mjs:463-471` | covered | |
| R8 | `size-*` group; probe A/N | partial | F1 |
| R9 | `order-*`, `rule-every-rule`, `size-D5-replacement` | covered | |
| R10 | `test/run-change-tests.mjs`, `change:test` 99/99; CI matrix lists `windows-latest` (`ci.yml:100`) | partial | Windows result is Ship-owned. F1–F4 add checks |
| R11 | Task, Regression Evidence: 16 red on `5163052`, all pass at Phase 10 | partial | F5: the task's Changed Files has no ID tags, so `validate` fails. Review did not re-run the red baseline. It reran the green suite |
| R12 | `static-no-agent-records` | covered | |
| R13 | `env-D1-local-settings`, `env-D1-local-findings`; read `config.mjs:51-58` | covered | |
| R14 | `rule-D2-generated-test`, `rule-D2-overlap` | covered | |
| R15 | `list-D3-numstat-paths`, `list-D3-numstat-stream`; probe M (7 real states) and the orchestrator's 8 states: strict reader never threw | covered | |
| R16 | `list-D4-unstaged-move`, `rule-D4-move-findings`; probes D, G, H, K | partial | F2 (sparse throws), F4 (person's rename limit) |
| R17 | `list-D5-recreated-path`, `size-D5-replacement`; probe M7 (rm then symlink now `M +1-3`) | partial | F2 |
| R18 | `ignore-D6-tab-rule`, `ignore-D6-starting-lines`; read `normalizeRule` `change.mjs:287-297` against Git's trailing-space rule | covered | |
| R19 | `match-D7-line-terminators`, `rule-D7-protected-newline` | covered | |
| RI1 | `list-hostile-config`, `list-diff-algorithm`, `list-submodule-config`, `list-D3-numstat-stream`; probe G (9 settings) | partial | F1 (clean filter), F4 (`diff.renameLimit`) |
| RI2 | `size-untracked-counted`, `size-binary-zero`, `list-D4-unstaged-move` | covered | |
| RI3 | `size-attribute-hidden*`, `size-binary-zero`; probe J (UTF-16 untracked file agrees) | partial | F1: a clean filter masks text and nothing recounts it |
| RI4 | `env-hook-variables`, `env-D1-local-settings` | covered | |
| RI5 | `static-no-dependencies`, `static-no-lib-import` | covered | |
| RI6 | `config-*`, `verify:test` 87/87, `root-resolution:test` 28/28 | covered | |
| RI7 | `error-*`, `list-D3-numstat-stream`, `list-RI11-midway-cleanup` | partial | F2, F3: throws where v1 could judge |
| RI8 | Portable stream and matcher checks; special names skipped on Windows (`run-change-tests.mjs:905`) | partial | Windows run is Ship-owned |
| RI9 | `ci.yml:100`, `release.yml:71`, CLAUDE.md, mental map, CHANGELOG, per the task | covered | |
| RI10 | `ignore-*` group, `ignore-D6-*` | partial | Windows `check-ignore` output proven only by CI (unchanged from v1) |
| RI11 | `list-RI11-*`; probes G, H, K, all with 0 scratch folders left; real index unchanged under 9 settings; object counts unchanged for `clone --shared` | partial | F1: the private diff runs repo-configured filter commands on untracked files. `core.hooksPath=/dev/null` unproven on Windows (Residual Risk) |

## Architecture Notes

- role: Staff Reviewer
- decision: single-agent Review (Standard class; councils are Complex-only). The object reviewed is the committed diff `5163052..HEAD -- bin test`, read against the v2 brief and plan and both `## Checkpoint Approval` conditions. It is not the Build session's account.
- decision: The brief's Review condition asked for probes of the private index with hostile settings, a hook, unrelated staged work and a failure midway. The suite's `list-RI11-*` and the orchestrator's `safety.mjs` cover the hook, staged work and the failure midway. Review added 9 hostile index and config settings (probe G: `index.version=4`, `index.skipHash`, `feature.manyFiles`, `core.untrackedCache`, `core.ignoreCase`, `core.safecrlf`, `core.autocrlf`, `index.sparse`, `core.precomposeUnicode=false`). It also added borrowed objects (`clone --shared`), special folder names, pathspec-magic file names (`*.txt`, `:(glob)x`, `:!keep`, `[ab].md`, `\back`) and 1,200 untracked files (150 ms, pairing kept in all three states). Every one left the real index unchanged and no scratch folder behind. The isolation holds for Git's own state. F1 is about what Git *runs* during the private diff, not what it writes to the index.
- decision: F1 and F2 are P2, not P1. F2 fails closed. F1 needs a crafted `.git` config, and the staged and committed states were already open in v1. But each breaks a v2 requirement (RI1/RI3, RI7) and makes results depend on an unrelated deletion. That goes against what v2 is for: the same findings in every state.
- constraint: **`-c core.hooksPath=/dev/null` on Windows (`change.mjs:147-148`) is not established.** What this session can establish: on macOS it disables hooks (the suite's control hook fires and the checker leaves it silent). If Git for Windows refused the value, every `git()` call would exit non-zero and the whole `change:test` suite would fail on `windows-latest`, so the failure would show. Nothing in the repo shows the flag has run on Windows. v1's PR CI ran code without it, and this session cannot run `gh`. What this session cannot establish: whether Git for Windows reads `/dev/null` as the null device or as a path under its install folder. From memory, not verified: Git for Windows treats config paths that start with `/` as relative to its install prefix and warns about them. Either way no hook would fire unless `<prefix>/dev/null/post-index-change` existed. `list-RI11-hook-silence` can't tell those two apart. It only proves the hook did not fire. A portable alternative is to point `core.hooksPath` at a checker-owned empty folder (the scratch folder on the private path).
- tradeoff: F2's fix sends unaddable candidates back to the ordinary raw count rather than throwing. That keeps RI7's throw for real failures (a missing path or a bad base) and keeps v1's results everywhere else.
- assumption: The strict numstat reader is safe on real Git output. 15 real states (the orchestrator's 8 and Review's probe M: rename/delete and rename/rename merges, an intent-to-add entry whose file is gone, file to folder, gitlink to file, untracked content in a submodule, rm then symlink) never made it throw. v2 also fixes two v1 misses there: gitlink to file (`D sub` became `M sub +5-1`) and a staged rm replaced by a symlink (`D link` became `M link +1-3`).
- downstream — Build: fix F1 (and Q1 once answered), F2 and F5. Fix F3 and F4 or record them as open items. Add the named checks and record red, then green.
- downstream — Test: rerun every suite. Rerun probes A, B, C, D, E, F, K against the fixed code.
- downstream — Ship: `windows-latest` CI must run `change:test` green. Check that its log shows no `old-style` path warning, or record the warning.

## Verification Reviewed

| Item | Outcome | Notes |
|---|---|---|
| `node bin/cli.mjs check --phase review --slug wp-r31m-change-checks` (Review entry) | exit 0, `check-council-record: ok` | run before any probe, and again after this artifact |
| `npm run build` | exit 0, `copied  bin/prompts.mjs` | `git status --short` empty afterwards |
| `npm run validate` (before this artifact) | exit 0, `render-adapters: adapter shims are current` | first run this session |
| `npm run validate` (after this artifact) | exit 1, `check-manifest-coverage: failed with 8 issue(s)` | F5. An earlier run also failed on empty Notes cells in this table, fixed before this run. `check-evidence-citations` now passes |
| The 16 validators `validate` runs after `check-manifest-coverage`, each run alone with `AGENTSMYTH_HOME=src/workflow` (after this artifact) | all exit 0 | validate stops at the first failure, so these were run alone. `check-release-readiness: ok`, `check-finding-quality: ok`, `check-open-items: ok` among them |
| `node bin/cli.mjs check --phase review --slug wp-r31m-change-checks` (after this artifact) | exit 0, `check-council-record: ok` | reads this artifact as single-agent |
| `npm run violations:test` | exit 0, `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` | run from the repo root, this session |
| `npm run conformance:test` | exit 0, `57/57 conformance checks passed` | run from the repo root, this session |
| `npm run verify:test` | exit 0, `87/87 verify checks passed` | default npm cache, no offline override needed |
| `npm run root-resolution:test` | exit 0, `28/28 root-resolution drift checks passed` | shared resolver changed in `config.mjs` (RI6) |
| `npm run change:test` | exit 0, `99/99 change checks passed` | no checks skipped on macOS |
| `node bin/cli.mjs verify` | exit 0, `agentsmyth verify: every required check passed.` | dogfood run on this branch |
| Probe A/N (clean filter) | v2 `[]` vs v1 `too-big:901`, unstaged with a deletion | F1 |
| Probe A2 (filter marker) | filter ran 8 times with a deletion, 0 without | F1 |
| Probes B, C, E, I | v2 throws, v1 returns a result | F2 |
| `git add -N -f --sparse` trial in probe C repo (private index and objects) | exit 0; without `--sparse` exit 1 | F2 fix |
| Probes F, K | v2 throws on `TMPDIR` in the worktree and on a control character in the repo path | F3 |
| Probe D, plus `git diff -M -l0` / `-l1000` trial | `diff.renameLimit=1` turns `R +1-1` into `too-big:1003`; `-l0` and `-l1000` restore `R099` | F4 |
| Probes G, H, J, K, L, M | no throw, no disagreement with the staged state, 0 scratch folders left, real index unchanged | isolation evidence |
| Task artifact, Regression Evidence and Command Results | read; 16 red on `5163052`, green at Phase 10 | R11 |
| Code read: `change.mjs:140-210, 280-402, 459-471`, `config.mjs:51-58`, `command.mjs:140-170` | read | `commandEnv` strips `GIT_CONFIG_PARAMETERS` and `GIT_CONFIG_COUNT`, so a caller can't override the `-c` flags |
| Review-session slip | recorded | A guard-less command ran `git sparse-checkout list` and a read-only `git diff --numstat` in this worktree after a directory variable came back empty. `git status --short` and `git diff --cached --stat` were empty afterwards. Nothing else ran there |
| Windows CI | not run | Ship-owned |

## Residual Risk

- Windows: `core.hooksPath=/dev/null`, the private path's temp folder and alternate quoting, `check-ignore` output, CRLF counts and special-name skips are all unproven until `windows-latest` CI runs the v2 code.
- Even after F1's minimum fix, the private diff still *runs* configured clean filters on untracked files while it pairs moves. Git runs the filter during the diff. The count would be right, but the command still runs (LFS writes under `.git/lfs`). Tracked modified files already did this in v1.
- The private path adds Git work when a deletion exists: 10 Git calls instead of 6 in the task's T8 sample, and 150 ms for 1,200 untracked files in probe H. There is no latency target.
- Known limits carried from v1: files hidden by starting rules stay invisible; deleting a negation line can hide a file; OI-136 and OI-137 (T9) stay out of scope.

## Recommendation

hold

F1 and F2 need a Build fix pass, with the named checks failing first. F5 needs ID tags in the task so `npm run validate` passes. F3 and F4 should be fixed in the same pass or recorded as open items. Q1 needs a decision before F1's fix is final. Test may not start yet.
