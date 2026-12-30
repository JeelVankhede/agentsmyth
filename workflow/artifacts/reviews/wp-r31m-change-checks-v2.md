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
  blockers: [H1, H2, H3, H4, H5, H6, H7, H8, H9, Q6, Q7]
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R31m — Change checks before merge, v2 - Review

## Round 3

**Hold.** H1 can hide a protected edit. H2–H9 change the result with staging, lose paths or miscount lines. The original F1–F5 and G1–G3/G5 reproductions are closed. G4 remains a documented P3 under OI-139. The current disposition and totals below supersede the historical ones.

### Findings (round 3)

Line numbers refer to `bin/lib/change.mjs` at `3c1cd0f`. Trials used a fixed base SHA, step `build` and plan `['**']` unless specified. The three states are the same files before staging, after `git add -A` and after committing. All findings below are reproduced. Build owns the fixes and regression tests.

**H1 — P2 — A clean filter can hide a protected file entirely.** `:234–246, 418–420, 453–457` · R1, R2, R3, R5, R7, R8, R17, RI1, RI3.

- `edge.mjs`, `edit`. Commit one line in `workflow/config/locked.txt` and one in `ok`. Set `*.txt filter=cut` in `.git/info/attributes` and `filter.cut.clean` to `head -n 1`. Append 900 lines to the protected file and replace the line in `ok`. Plan only `ok`.
- Only `M ok +1-1` appears. Findings are `[]` in all three states. With `git rm --cached` on the protected path before the append, the first run catches `outside-plan`, `protected` and `too-big:902`. Staging loses all three. The same cases fail on `e0d2b41`. Git sees the original first line. The path never enters the attribute query or the recount. Repeating with `test/old.js` under `*.js filter=cut` in `remaining.mjs` also lost `test-changed` in every state.
- Severity check, `scope.mjs`. I initially rated the missing protection P1. Further controls on `5163052` and `3c1cd0f` showed that this requires a lossy conversion back to exactly the base blob. Even the resulting commit had no protected-file delta. Both versions reported protection in all states without a filter, with `cat` and with a different first line under `head -n 1`. This is an existing disk-only gap under a crafted filter, comparable to F1 and G3 in likelihood and reach. P2 still blocks this handoff. The unreported disk bytes can affect checks before commit.
- Fix the discovery step. Include tracked paths subject to conversion even if the initial diff omits them. Compare against independent evidence of the starting bytes, or fail closed where a change cannot be judged (Q6). Test both cases alongside an untouched pointer checkout. Recounting only listed entries cannot recover a missing name.

**H2 — P2 — Removing an attributes file changes the result at staging.** `:236–249, 312–320` · R1, R8, R16, RI1.

- `matrix.mjs`, `removed`. Commit `*.dat filter=pass` and a 501-line `a.dat` with a pass-through clean. Move the file to `b.dat` and remove `.gitattributes`. Before staging, `check-attr` still reports `pass` for both names from the index. Result is `too-big:1003` including the removed rule. After staging and commit both names report `unspecified`, the move is `R +0-0` and findings are `[]`. `mixed.mjs` repeats this with `working-tree-encoding=UTF-8`. Part D returned `[]` throughout the filter case.
- Fix by resolving attributes from stable inputs (Q7). Do not let the live index supply missing on-disk rules. Test removed and overridden rules at both ends, including a nested attributes file.

**H3 — P2 — A filtered duplicate takes the source of an ordinary move.** `:236–257, 455–456` · R1, R8, R16, RI2.

- `mixed.mjs`, `twin`. Commit `*.dat filter=pass` and a 501-line `a.txt`. Move it to `z.txt` and write identical bytes to `b.dat`. Unstaged, Git pairs `a.txt → z.txt` at zero and the new file adds 501. Staged and committed, it pairs `a.txt → b.dat` at 1,002 and charges `z.txt` another 501. Findings change from `[]` to `too-big:1503`. Repeated with `working-tree-encoding=UTF-8`.
- Fix by keeping Q5 sources and destinations outside ordinary similarity matching in every state, including already indexed paths. Count attributed additions and deletions separately. Test both name orders and a genuine edited move. Splitting a pair after it consumed the source is too late.

**H4 — P2 — The scratch recount accepts a second binary marker as zero.** `:292–303, 437–440` · R8, RI1, RI3, RI7.

- `edge.mjs`, `small-threshold`. Replace 10 lines with 900 different lines. With `filter=pass`, `-diff`, `binary` or `filter=pass -diff` the default gives `too-big:910`. Set global `core.bigFileThreshold=1k` in the scratch home. Every state gives `M +0-0` and `[]` on both revisions. The second Git diff emits `-` for each count. The numeric fallback also silently accepts missing output.
- Fix by overriding the threshold above both buffer sizes after the NUL check. Validate the subprocess result, accept an empty successful diff for equal bytes, require numeric counts for differences and throw with cause on failure. `controls.mjs` still got dashes with `--text` alone. On the same line counts, `git -c core.bigFileThreshold=1k -c core.bigFileThreshold=1g diff --no-index --numstat old new` exited 1 for differences and printed `900 10`.

**H5 — P2 — Invalid UTF-8 changes the path and loses a deletion.** `:285–287, 309–316, 421, 437–440` · R2, R8, R15, RI3, RI7, RI8.

- `edge.mjs`, `bytes`. Commit `*.dat filter=pass -diff`. Use `hash-object -w --stdin` and `update-index -z --index-info` to commit a 900-line blob named hex `ff 2e 64 61 74`, then load the previous tree into the scratch index with `read-tree HEAD^`. The raw name stream is `4400ff2e64617400`. The library reports `D �.dat +0-0` and `[]` on both revisions. Without `-diff` the name is still wrong but Git supplies 900. Direct NUL input to `check-attr` preserved byte `ff` in `matrix.mjs`.
- The string decoder substitutes U+FFFD before lookup. Reading that different name fails and `readBase` supplies an empty buffer. Preserve raw names through lookup and read blobs by object ID. At minimum reject non-round-tripping names with an explanatory Error before checking the plan or size. Test with the tree fixture even where disk creation fails.

**H6 — P2 — Literal driver names collide with Git's status strings.** `:248–251, 312–320, 455–456` · R1, R8, RI1, RI2, RI3, RI11.

- `matrix.mjs`, `driver-unset` and `driver-unspecified`. Delete a one-line file and add a new 900-line `new.dat`. Set `*.dat filter=unset` or `filter=unspecified` and configure that driver to mark a file and keep only the first line. The result is `A +1`, `D -1` and `[]` across states. The marker fires even while untracked. `filter=set` and `filter=cut` both give `too-big:901` and no untracked marker. `mixed.mjs` showed `too-big:900` without a deletion and a false `R +0-0` when the deleted line matched. Part D also misses the literal names.
- Actual `-filter` and `!filter` correctly keep ordinary moves at zero. `edge.mjs` shows that even `--all` prints the same `unset` for `-filter` and `filter=unset`. Resolve ambiguous driver assignments from the effective rules or reject an unresolved collision before private indexing. Keep genuine unset and unspecified controls. A blanket switch to treating both strings as active would break A1.

**H7 — P2 — A genuine UTF-16 move loses the stored side.** `:327–334, 453–468` · R1, R8, R16, RI3.

- `matrix.mjs`, `utf16-real` and `mixed.mjs`, `recheck real`. Commit 900 lines encoded as UTF-16LE with `*.dat working-tree-encoding=UTF-16LE`. Move `a.dat` to `b.dat` unchanged. Unstaged, `D -900` plus `A +0` gives `too-big:900`. Staged and committed, `R +0-0` gives `[]`. Part D gave zero throughout. The G1/G5 checks at `test/run-change-tests.mjs:1474–1506` use ASCII under an encoding rule.
- Fix by counting the two sides of a Q5 rewrite independently, as for separate D and A. A NUL on disk zeros that side only. The text blob still supplies 900 removals. Test the converse and a binary on both sides.

**H8 — P2 — Identical filtered restoration invents a change.** `:459–466` · R1, R2, R5, R17.

- `edge.mjs`, `restore`. Use H1's base, rules and planned edit. Remove the protected file from the index only and leave its one line unchanged. Both revisions report `M +0-0`, `outside-plan` and `protected`. Staging or committing clears both. The `restore-mode` control changed the executable bit and correctly kept the findings throughout.
- Fix by comparing stored bytes, type and applicable mode before promoting D to M. Drop only an actual restoration. A zero line count alone also describes binary and mode changes.

**H9 — P2 — Generated status of the destination governs both sides of a rewrite.** `:327–334, 546–548` · R1, R4, R8, R16.

- `matrix.mjs`, `generated-true/false`. List `gen` in `paths.generated_outputs` and commit `*.dat filter=pass`. Move 900 lines from `a.dat` into `gen/b.dat`. Unstaged the deletion gives `too-big:900`. Staged and committed the R entry is excluded entirely and returns `[]`. Moving 501 lines out of `gen/a.dat` reverses the error. The ordinary addition passes, then the R entry gives `too-big:1002`. Part D gave zero throughout both fixtures.
- Fix by testing the old name for removals and the new name for additions on Q5 rewrites. Keep the ordinary A1 edit count. Assert 900 and 501 respectively in every state.

### Questions (round 3)

- **Q6 — H1.** How should a Git-clean converted file whose raw bytes differ from the blob be judged? Options are to require independent starting-content evidence or fail closed when unavailable, or to exempt Git-clean paths and document that filters can hide changes. Recommend the first. `edge.mjs` lost even protection on `locked.txt`. An unchanged expanded pointer can also differ from its blob, so charging every difference as new work can reject an untouched checkout. Keep Q5's ban on a smudge as the source of evidence.
- **Q7 — H2.** When a rule disappears, should the original source retain its starting attributes or should disk rules alone govern both names? Recommend starting rules for the source plus effective disk rules for newly attributed paths, preserving higher-priority overrides. `matrix.mjs` shows a 1,002-line swing on an unchanged disk. Either policy needs a lookup independent of the staging state.

### Earlier findings at 3c1cd0f

| ID | Disposition | Fresh evidence |
|---|---|---|
| F1 | Closed on the reported fixtures | `probe.mjs` A/A2/N and `check.mjs` give 900 or 901, marker silent on untracked files. H1 and H6 cover distinct missed inputs. |
| F2 | Closed | B/C/E/I and `check.mjs` cover nested repos with and without a commit, sparse paths, refused names and partial clone. The checker returned results. |
| F3 | Closed | F left no scratch folder. K and S5 paired edited moves at +1 −1 in control-character and quoted folders. |
| F4 | Closed | D with limit 1 kept +1 −1. All four `f4.mjs` rows returned `[]` on v2. S8 still reaches the fixed bound. |
| F5 | Closed | Task Changed Files has ID tags. `val.mjs` accepted the versioned fixture and rejected missing R3. Validation checked both reviews. |
| G1 | Closed | S1 with a global pass-through and UTF-16LE gave +1800 −50 and 1850 in all states. The entry library gave zero in `list-G1-encoding-filter`. |
| G2 | Closed | `sparse.mjs` matches v1 inside, outside and across the cone with either index. S6 gives 908 both ways. `list-G2-sparse-index` preserved the real bytes. |
| G3 | Closed | S2 gave +1800 −3 and 1803 with and without store replacement. S4 gave 1830 in every scope. S9 recorded no smudge. |
| G4 | Open P3, OI-139 | S7 gave two D entries of three lines each and `[]` before staging and after commit. Q5 permits only the stored side on deletion. The workflow owner tracks separate reporting. |
| G5 | Closed | Encoding alone in S1 gave 1850 throughout. The entry library gave +1 −50 in `size-G5-encoding-only`. |

### Part E inspection

- `controls.mjs` recorded the same four private commands on success and on injected failure. Each carried `-c index.sparse=false` from `:145–151` via the private environment at `:191–197`. They were `add -N -f --sparse --ignore-errors` with literal NUL pathspecs (`:200–201`), `ls-files -z` (`:203`), `diff --name-status` (`:204, 214–216, 210–211`) and `diff --numstat` (`:204, 210–211`). The initial name read, attribute lookup and repository location queries use the regular environment. The scratch recount has no private index. `sparse2.mjs` reproduced duplicate paths and SIGSEGV only in unpinned controls. Pinning the setting restored both additions.
- `matrix.mjs` paired all nine plain names at zero, including a newline, leading tab, dash, quote, literal star, question mark and brackets. The filtered copies totaled 1,800 in all states. Rules in the committed tree, newly on disk, in `.git/info/attributes` and in `core.attributesFile` worked, including `[attr]m filter=pass`. Info overrode disk, disk overrode the configured file. Old-only, new-only, bare `filter`, empty `filter=` and UTF-8 encoding each triggered a rewrite. See H2, H5 and H6 for exceptions.
- Unfiltered moves with `-text`, `binary`, `-diff`, `diff=`, `diff=foo`, `eol=`, LF/CRLF and `ident` stayed at zero. `edge.mjs` also restored real CRLF and expanded Id files before moving them. `remaining.mjs` gave 1,002 throughout when a pass-through filter was combined with binary, ident, diff, -text or CRLF rules. UTF-8 encoding still triggered Q5 with either `-filter` or `!filter`. H3 covers competition for an identical source.
- No reachable Part D trust lookup, `cat-file --filters`, base cache, `pairFilteredMoves` or second pairing pass remains. The surviving `--no-index` at `:299` counts an individual text change. `test/run-change-tests.mjs:1587–1666` keeps Q3 identifiers with Q5 assertions. The local-smudge comment at `:1643` describes the old failure hypothetically. The test checks size, while `:1560–1571, 1615–1622` check the command marker. No stale assertion requires a trusted smudge. The task's earlier Active Phase and Changed Files text still describe Part D. Part E supersedes them.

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

### Architecture Notes (round 1)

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

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | None |
| P1 | 0 | 0 | — | None |
| P2 | 9 | 15 | F1, F2, F5, G1, G2, G3, H1–H9 | F and G closed at this severity. H1–H9 need fixes. |
| P3 | 1 | 4 | F3, F4, G4, G5 | G4 open as OI-139. Others closed. |

## Requirement Coverage

`verify-manifest-coverage` found 30 declared IDs. The v2 task's Changed Files table covers 22. R3–R7, R9, R12 and RI5 carry forward from the v1 task's Changed Files under Part D's Q2 version rule. The union equals the review declaration, with no unexplained delta. The Part E scope repeats existing IDs. This is a manifest check only. The coverage and evidence checks account for all 30 rows, 13 covered and 17 partial. Each row cites its test, probe or source.

| Manifest ID | Evidence | Status | Notes |
|---|---|---|---|
| R1 | `list-E6-*`, `edge.mjs`, `matrix.mjs`, `mixed.mjs` | partial | H1–H3, H6–H9 show omissions or staging differences. |
| R2 | `list-kinds`, `list-rename-both-names`, `strict.mjs`, `sparse.mjs` | partial | F2/G2 closed. H1 loses a path, H5 changes one and H8 invents one. |
| R3 | `match-*`, `rule-C2-outside-plan`, `edge.mjs` | partial | H1 hides an uncovered path before matching. |
| R4 | `rule-E4-*`, `size-generated-not-counted`, `matrix.mjs` | partial | H9 crosses a generated boundary. |
| R5 | `rule-protected-*`, `rule-C2-standards`, `edge.mjs` | partial | H1 and H8 give opposite errors on a protected path. |
| R6 | `testfile-*` and `rule-test-roots-used` | covered | Defaults and replacement roots exercised. |
| R7 | `rule-C2-test-changed`, `rule-E5-*`, `rule-tests-step-*`, `change.mjs:531–543` | partial | Listed changes pass. `remaining.mjs` reproduced H1 on an old test. |
| R8 | `size-800-passes`, `size-801-fails`, `size-standards-limit`, `size-rc001-limit`, S1/S2/S7 | partial | G4 and H1–H7/H9 limit size assurance. |
| R9 | `order-*`, `rule-every-rule`, `size-D5-replacement` | covered | Shape, copy, ordering and aggregate fields retained. |
| R10 | `test/run-change-tests.mjs`, `npm run change:test`, `controls.mjs` | partial | D1–D7 green. Add regression checks for H1–H9. Ship owns platform runs. |
| R11 | v1 task Phase 6, v2 Regression Evidence and Parts C–E, `logs/red` | covered | Historical failures by ID retained. Part E red baseline independently repeated. F5 closed. |
| R12 | `static-no-agent-records` and `change.mjs:114–132, 410–420, 496–503` | covered | No lifecycle input in checker. |
| R13 | `env-D1-local-settings`, `env-D1-local-findings` | covered | Nested lookup kept local protection and limit under foreign hook variables. |
| R14 | `rule-D2-generated-test`, `rule-D2-overlap`, `controls.mjs` D2 | covered | Edited generated test retained both protection and not-a-test. Suite covers deletion. |
| R15 | `list-D3-numstat-paths`, `list-D3-numstat-stream`, `strict.mjs` and `edge.mjs` | partial | Tab and newline records pass. H5 loses a byte before joining. |
| R16 | `list-D4-unstaged-move`, `rule-D4-move-findings`, `f4.mjs`, `mixed.mjs` | partial | Ordinary cases pass. H2, H3, H7 and H9 break parity. |
| R17 | `list-D5-recreated-path`, `size-D5-replacement`, `list-F1-filter-recreated` | partial | H1 and H8 extend D5 to hidden edits and identical restorations. |
| R18 | `ignore-D6-tab-rule`, `ignore-D6-starting-lines` and `controls.mjs` D6 | covered | Extra two-rule fixture exposed secret and retained the original match, 805 total in all states. |
| R19 | `match-D7-line-terminators` and `rule-D7-protected-newline` | covered | Four terminators and protected descendant exercised. |
| RI1 | `list-hostile-config`, `list-diff-algorithm`, `list-submodule-config`, D/G/S8 | partial | H1, H2, H4 and H6 expose conversion or configuration dependence. |
| RI2 | `size-untracked-counted`, `size-binary-zero`, `mixed.mjs` | partial | H3 and H6 break ordinary pairing or whole-file counts. |
| RI3 | `size-attribute-hidden*`, `size-binary-zero`, S1/S2, `edge.mjs` | partial | H1, H4–H7. Raw inputs are sometimes missing or discarded. |
| RI4 | `env-hook-variables`, `env-D1-local-settings` and `bin/lib/command.mjs:142–169` | covered | Local Git variables stripped before lookups. |
| RI5 | `static-no-dependencies`, `static-no-lib-import` | covered | No new dependency or validator import. Local runtime was Node 24. |
| RI6 | `config-*`, `npm run verify:test`, `npm run root-resolution:test` | covered | Defaults, malformed settings and shared resolver pass. |
| RI7 | `error-*`, `list-D3-numstat-stream`, `list-RI11-midway-cleanup` | partial | G2 closed. H4 and H5 silently substitute zero. |
| RI8 | `matrix.mjs` odd names, `edge.mjs` bytes, `list-D3-numstat-stream` | partial | H5. Windows remains with Ship. |
| RI9 | `.github/workflows/ci.yml:100–119`, `release.yml:71`, `CHANGELOG.md:28–34`, contributor checklist and mental map | covered | Matrix, release command and Q5 documentation retained. |
| RI10 | `ignore-*`, `controls.mjs` D6, `change.mjs:358–405` | covered | Starting, local and personal exclusions distinguished. |
| RI11 | `list-RI11-*`, `list-G2-sparse-index`, `safety.mjs`, G/K and `controls.mjs` | partial | Private writes isolated in controls. H6 runs a marker command on a never-tracked file. |

## Architecture Notes

- Staff Reviewer, single-agent for Standard work. Reviewed `git diff e0d2b41..3c1cd0f -- bin src test` and all of `bin/lib/change.mjs` on clean `feat/wp-r31m-v2-fixes` at `3c1cd0f`. Only the library and runner changed in that range. The cumulative `5163052..3c1cd0f` range under those paths has 1,307 additions and 62 removals across 21 files, below the plan's 1,500-line and 25-file warnings.
- The `bin/**` library review found no exported signature, sync contract, finding schema or dependency change. Keep those interfaces stable. The Q5 change affects counts. Separating raw additions and deletions from ordinary rename matching addresses H3, H7 and H9 without reintroducing a smudge.
- Quality gates for this Standard change. The unit and real Git checks cover the prior failures, but the H cases are missing from the suite. No configured lint, type or latency gate applies. The added-line scan found no suppression or credential pattern. The marker trial in H6 still requires action. Probe H measured 241 ms locally and S3 measured 164 ms for 1,100 pure pointer moves. These timings are observations only.
- No configured external source, release operation or generated file in this diff. The build left tracked files unchanged. No waiver. Build should add failing checks for each H case and repeat the controls after fixes. Test must repeat the suites. Ship owns the Node 20 matrix.

## Verification Reviewed

Round 3 used macOS, Git 2.46.0 and Node v24.11.0. The scratch root was `$TMPDIR/r31m-review3.1ixxkZ11`. Trial scripts and logs are there, with outputs under `logs/`. The round 2 and orchestrator scripts were copied unchanged. The new probes take the absolute path to `bin/lib/change.mjs` in `LIB` and run from the scratch root. The `env` helper takes the scratch root in `D`. All trial repositories were isolated under that root. The suites and CLI verification used a Git snapshot of `3c1cd0f` there with local dependencies and a private npm cache. Build, validation and the review gate ran at the worktree root. An initial scratch build lacked esbuild and the first shell loop expanded script names incorrectly. Copied installed build dependencies and reran the exact scripts. No network install.

| Item | Outcome | Notes |
|---|---|---|
| `node bin/cli.mjs check --phase review --slug wp-r31m-change-checks` | Exit 0, `check-council-record: ok` | Entry and post-edit. Version skew warning is informational. |
| `npm run build` | Exit 0, `copied  bin/prompts.mjs` | Worktree and corrected scratch build. |
| `npm run validate` | Exit 0, `render-adapters: adapter shims are current` | Entry and final. F5 remains closed. The first post-edit run exited 1, `check-release-readiness: failed with 1 issue(s)`. See version selection below. A later wording check triggered `check-waivers` on a negative statement. Removed the redundant sentence. |
| `node scope.mjs` with v1 and current libraries | Both exit 0, `scope complete` | H1 controls checked the disk comparison and the committed delta separately. |
| `npm run violations:test` | Exit 0, `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` | `241/241 violations detected`, including jx and jy. |
| `npm run conformance:test` | Exit 0, `58/58 conformance checks passed` | Includes Q2. |
| `npm run verify:test` | Exit 0, `87/87 verify checks passed` | Scratch Git snapshot. |
| `npm run root-resolution:test` | Exit 0, `28/28 root-resolution drift checks passed` | RI6. |
| `npm run change:test` on `e0d2b41` library with current runner | Exit 1, `10 check(s) failed` | Expected red, 111/121. G1/G2/G3/G5, the isolation observer, four Q3 checks and Q5 raw move failed. |
| `npm run change:test` on `3c1cd0f` | Exit 0, `121/121 change checks passed` | No local skip. All ten red checks now green. |
| `node bin/cli.mjs verify` | Exit 0, `agentsmyth verify: every required check passed.` | Both configured commands passed. |
| Other `npm run <name>:test` scripts | All exit 0 | `tuning-merge` 18/18, `setup-checks` 24/24, `setup-refs` 5/5, `init-prepare-interop` 61/61, `upgrade-path` 178 passed and one platform skip, `path-containment` 21/21, `finding-closure` 53/53, `checkpoint-approval` 13/13, `setup-validator-definitions-root` 3/3, `commit-coverage` 8 passed, `domain-placeholders` 5/5, `agents-md` 33/33, `consumer-sweep` 10 passed. All 18 package suites accounted for. |
| `node strict.mjs strict`, `node safety.mjs safety` | Both exit 0 | Eight real Git states returned matching findings. Safety gave 902 and unchanged index, objects, status and scratch. |
| `node check.mjs check`, `node f4.mjs f4`, `node q3.mjs q3` | All exit 0 | F1/F2/F4 as above. Global and repo one-line pointers gave 901 for moves, 904 for edited moves and 1801 for the head filter. |
| `node probe.mjs <scratch>/probe`, `node attack.mjs <scratch>/attack` | Both exit 0 | A–N and S1–S9 evidence above. G reported nine unchanged real indexes. K kept shared object counts at 10/3. |
| `node sparse.mjs sparse probe/v1`, `node sparse2.mjs sparse2` | Both exit 0 | All library rows match v1. Raw unpinned add controls failed, including a stale scratch lock after a crash. See G2. |
| `node val.mjs val` | Exit 0 | Intended negative cases rejected. Untagged v2 tasks with v1 IDs and v3 without a matching task still passed, as recorded in round 2. |
| `node matrix.mjs`, `node edge.mjs`, `node mixed.mjs`, `node controls.mjs`, `node remaining.mjs` with the reviewed library | All exit 0 | Diagnostic runs, findings H1–H9 above. The first matrix used invalid YAML for the protected edit. Discarded those rows and used `edge.mjs` on a protected text path. Repeated matrix and edge with the Part D library for comparison. |
| `controls.mjs` and `test/run-change-tests.mjs:1195–1297` | Success and failure paths exercised | Real control hook fired. Checker left it silent. Injected numstat failure carried cause. Index bytes, cached diff, object listing, partial work and moved bytes stayed identical. Private scratch removed. Suite snapshots include object contents. |
| `git diff --check e0d2b41..3c1cd0f -- bin src test` | Exit 0, no output | Scope and whitespace checked. |

## Residual Risk

- Version selection in `src/workflow/validators/check-release-readiness.mjs:147–156,196–216` applies the latest review to older Ship records. With the preliminary H1 severity, it rejected the v1 Ship record for a v2 finding. The final severity rests on the additional H1 controls above. The validator still needs a version boundary if a later review carries an open P0/P1. Workflow owner follow-up outside the reviewed diff. No older artifact, waiver or validator was changed.
- G4 remains open with the workflow owner as OI-139. Deleting a pointer counts only stored lines. Real Git LFS was not exercised. Pointer drivers exercise the counting rule without establishing LFS-specific behavior.
- Ship owns fresh Node 20 evidence on Linux, macOS and Windows for R10, RI5, RI8–RI11. This macOS run cannot establish Windows hook behavior, CRLF and path handling there. The separate upgrade-path fixture `H1-eight-governed` skipped on Darwin. Its non-Darwin run belongs to CI and does not block this package by itself.
- Creating an invalid UTF-8 disk name returned `EPERM` locally. H5 is proved with a real Git tree. Test should exercise disk names on a supporting filesystem. Git can run clean commands while inspecting tracked files. Q5 removed the explicit smudge path.
- S8 paired 999 edited moves at 999 lines. At 1,001 it gave 11,011 lines in both states. The pinned limit bounds cost but can overcount. Starting ignores, removal of negations, OI-136 and OI-137 remain outside Part E. Q2's historical validator gaps do not establish coverage on their own. The task IDs were compared directly.

## Recommendation

hold

Test may not start. Resolve Q6 and Q7 for Build, fix H1–H9 and rerun the failing fixtures, suites and review gate. G4 remains a separate non-blocking follow-up. No code or task change was made in Review.
