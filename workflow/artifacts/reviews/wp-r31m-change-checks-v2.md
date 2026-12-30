---
slug: wp-r31m-change-checks
version: 2
artifact: review
status: ready-for-next-phase
created: 2026-12-30
updated: 2026-12-30
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v2.md
  - workflow/artifacts/plans/wp-r31m-change-checks-v2.md
  - workflow/artifacts/tasks/wp-r31m-change-checks-v2.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R31m — Change checks before merge, v2 - Review

## Round 5

**Pass with risk.** Part G closes J1–J6 in this session's trials. It implements Q10 and Q11 as decided. No P0, P1 or P2 finding is open. Three new findings are P3. K1 is new in Part G: removing more than 1 GiB of converted files within one batch of 200 throws, where `bc73275` judged the change. K2 is a gap in the J5 fix: an ignored file whose starting `.gitignore` sits in a folder with a non-UTF-8 name is refused, not judged. K3 is a missing check: Part G fixed, without adding a check, a file that Part F lost.

The objects reviewed were `git diff bc73275..be40ded -- bin test` and the whole of `bin/lib/change.mjs` at `be40ded`. Slice 1 is `feat/wp-r31m-v2-fixes` at `26fc140`. Slice 2 is `feat/wp-r31m-v2-hardening` at `be40ded`, checked out and clean. Line numbers below refer to `bin/lib/change.mjs` at `be40ded`.

Every trial ran in scratch repos under `$TMPDIR/r31m-review5.SPvqZj`, using Git 2.46.0, Node v24.11.0 and macOS (APFS). Each trial had its own `HOME`, `GIT_CONFIG_NOSYSTEM=1` and a per-repo `GIT_CONFIG_GLOBAL` file outside the repo. Three libraries were compared: this worktree's, `libbc/` (`git archive bc73275 bin/lib`) and `lib26/` (`git archive 26fc140 bin/lib`). New scripts are under `p/`: `route.mjs` and `routeB.mjs` (redirects and `core.worktree`), `j3.mjs`, `clean5.mjs`, `j5.mjs`, `q10.mjs`, `misc5.mjs`, `cost5.mjs` and `batch.mjs`. `h.mjs` is round 4's helper, unchanged. Three stand-in `git` scripts (`shim/`, `shim5/`, `shimq/`) pass every call to the real Git, changing only the call named in each probe. The orchestrator's probes were copied into `orch/`. Outputs are in `logs/`.

### Findings (round 5)

**K1 — P3 — new in Part G — The batched blob read shares one output buffer across up to 200 removed blobs.** `:137, 548–568, 779–785` · R8, RI7. CONFIRMED.

- `batch.mjs`. The base has `*.bin working-tree-encoding=UTF-8` and 201 files of 5.4 MB each, and all of them are deleted. `be40ded` throws `checkChange: git could not start: spawnSync git ENOBUFS` after 431 ms. `bc73275` judged 201 entries and 17,783,475 removed lines in 8,467 ms.
- The limit is the sum of one batch's blobs against `MAX_BUFFER` (1 GiB). Git LFS stores small pointer blobs, so a normal LFS deletion is far below it. Files stored with their full content (an encoding rule, or a trusted filter that keeps the content) reach it at about 5.4 MB per file. The check fails closed: nothing is hidden.
- Fix: bound each batch by bytes as well as by count. For example, read the sizes first with one `cat-file --batch-check`, and close a batch before its total passes a fixed size. Read any blob larger than that size on its own. Add a check that a batch is split by size, with a size small enough for a fixture.

**K2 — P3 — gap in the J5 fix — An ignored file under a starting `.gitignore` in a folder with a non-UTF-8 name is refused.** `:543–546, 635, 650–656` · RI7, RI8, RI10. CONFIRMED with a stand-in Git.

- `j5.mjs`. The base holds `caf\xe9/.gitignore` with the rule `*.o`. It is kept out of the worktree with skip-worktree, so `git status --porcelain` shows only ` M src/a.mjs`. A stand-in `git` (`shim5/`) adds `caf\xe9/x.o` to the ignored listing and answers `check-ignore` for it with that file's rule, as Git would on a file system that can hold the name. `be40ded` throws `can't judge caf\xe9/x.o: the name is not valid UTF-8 (bytes 636166e92f782e6f)`. The same stand-in with a valid folder, `obj/.gitignore` and `obj/y.o`, gives `[M src/a.mjs +1-1]` and no finding. `bc73275` refuses both repos earlier, on the base name `caf\xe9/.gitignore`.
- Cause. `startingIgnores` (`:635`) tests `endsWith('/.gitignore')` on the NUL-plus-hex form of the name, so the rules file is never recognised and its rule is not trusted. Fixing only that test would reach `readBase` (`:543–546`), which builds `${base}:${path}` from the same form. In this session, Node's `spawnSync` threw `ERR_INVALID_ARG_VALUE` for an argument holding a NUL. So the check would then throw a `TypeError` instead.
- Fix: test the suffix on the name's bytes, as `isRules` (`:296–299`) does. Read the starting rules file by object ID from `tree`, as `stored` does. Add this case to `list-J5-disk-names`.

**K3 — P3 — test gap — Part G fixed a file that Part F lost, without a check.** `:502–515` · R2, R10, R16. CONFIRMED.

- `j3.mjs`. A converted `sub/z.bin` is replaced by a folder that holds a converted `sub/z.bin/inner.bin` and a plain `sub/z.bin/plain.txt` of 9 lines. `bc73275` never lists `plain.txt`, under either rule and in every state. Its exclude pathspec `:(exclude,literal)sub/z.bin` also excluded every path under that name. `be40ded` lists `A sub/z.bin/plain.txt +9-0` in every state, as `26fc140` did.
- The other 14 entries of the fixture match `bc73275` exactly, under both rules and in all three states. They cover a converted move, a deletion, a mode change, an edit, a plain move, converted-to-plain and plain-to-converted renames, a file replaced by a symlink, and a new file with the same bytes as a deleted converted one.
- No check in the suite covers a converted file replaced by a folder. A return to exclude pathspecs, for example to work around a platform limit, would lose the file again with every check green.
- Fix: add the `j3.mjs` fixture, or its `sub/z.bin` part, as a check in every state.

### Earlier findings at be40ded

| ID | Disposition | Fresh evidence (this session) |
|---|---|---|
| J1 | Closed | Suite `rule-J1-replace-base` passes and fails on `bc73275`. `misc5.mjs`: a replace together with `core.useReplaceRefs=true` in local config still gives `outside-plan`, `protected` and `too-big:1503`. A replace ref planted in a clone that `.git/commondir` names hides both changes from plain `git diff --name-status <base>`. The check still gives all three findings. `bc73275` gives `nothing-changed` in both rows. |
| J2 | Closed | `routeB.mjs` B2: a redirect to `pristine` through a symlink, through the relative `../../pristine` and through an upper-case path each refuse, naming `core.worktree` in local config. B4: a linked worktree with `extensions.worktreeConfig` and a per-worktree `core.worktree` refuses, naming worktree config. `bc73275` gives `nothing-changed` in all four rows. |
| J3 | Closed | Orchestrator `g.mjs`: 6,000 converted entries, one changed, judged in 226 ms. Suite `list-J3-many-converted-moves` passes. `cost5.mjs`: 5,000 converted deletions in 705 ms unstaged and 661 ms staged, against 23,960 and 24,120 ms on `bc73275`. `clean5.mjs`: an injected failure in `read-tree`, `update-index --force-remove`, `write-tree`, either paired diff or `cat-file --batch` throws, and none leaves a scratch folder. See K1 and K3. |
| J4 | Closed | Suite `list-J4-ignorecase-mismatch` and `rule-J4-attr-tree-source` pass. `route.mjs` A5: a local `attr.tree` naming a planted tree refuses, naming "the attr.tree setting". `bc73275` named `.git/info/attributes`. |
| J5 | Closed for the starting tree | `misc5.mjs`: an untouched `caf\xe9.txt` in the base is judged, `[M src/a.mjs +1-1]`, under `* text=auto`, under `*.dat filter=pass` and under `*.txt -text eol=lf`. Under `*.txt filter=pass` it refuses, adding "and a conversion attribute applies to it". `bc73275` refused all four. See K2 for ignored files. |
| J6 | Closed | Orchestrator `g.mjs`. `route.mjs` A5: `GIT_ATTR_SOURCE` naming a planted tree with `*.txt filter=cut` has no effect. The protected file is reported, with `too-big:902`. |
| Q10 | Built as decided | `q10.mjs`. These local copies are judged, at 904: identical, keys in other case, section name in other case, unquoted extra spaces, keys reordered, and an identical copy through an `include.path` file inside `.git`. These refuse: a quoted trailing space, a key given twice, an extra `required`, a missing `smudge`, a lossy `clean`, a copy without the global's `required`, and an identical copy plus a worktree-scope `clean`. A local driver `PTR` is not the driver `ptr` to Git, and the check counts 904. `bc73275` refused every row except `PTR`. |
| Q11 | Built as decided (b) | `routeB.mjs` B1: seven values naming the real folder are judged with the three findings. They are an absolute path, a symlink, `..`, a trailing slash, upper case, dot segments, and a relative path out of the repo and back in. B3: a caller `dir` given through a symlink or in upper case is judged. B5: `core.worktree` only in an included file is ignored by Git, and the check judges the real folder. |
| G4 | Open P3, OI-139 | Not retried this round. The code still counts only the stored side of a converted removal (`:779–785`). |

### Part G attack, no finding

- **Routes Part G did not try (`route.mjs`).** These leave the three findings unchanged: a planted `.git/commondir` naming a clone's Git folder (unstaged and staged), a planted `objects/info/alternates` (all states), a graft on the base, and a shallow file naming the base or `HEAD`. A graft on `HEAD` changes what `HEAD~1` names. With the base given as `HEAD~1`, both `bc73275` and `be40ded` then give `nothing-changed`. That is the same reach as moving a ref, and a full SHA is not affected (Residual Risk).
- **`attr.tree` (`route.mjs`).** A global `attr.tree` naming a planted tree also refuses. Its message names "a .gitattributes rule that is not in the starting commit", because the global setting reaches the disk lookup too. A global `attr.tree=HEAD` with a base LFS-style rule is judged, `[M ok +1-1]`, with no false refusal.
- **Converted entries (`j3.mjs`).** Covered under K3. Part G matches `bc73275` on every other entry.
- **Driver lookup window (`q10.mjs`).** A stand-in `git` (`shimq/`) appends `clean = head -n 3` to `.git/config` just after the driver lookup. `listChanges` then returns `[]`, where the control returns `M a.big +898-0`. With `head -n 1`, the entry is still listed and recounted at `+901-3`. This needs a process that writes during the check. It was already open in round 4 ("filterDrivers reads config once"). See Residual Risk.
- **Signals (`clean5.mjs` and a direct run).** A `SIGTERM` while Git sleeps in `write-tree` ends the check with status 143. Its scratch folder stays in the temporary folder, outside the repo. Code reading shows the same on `bc73275`, since the private index was added. See Residual Risk.
- **Cost (`cost5.mjs`).** 20,000 tracked files with `*.bin working-tree-encoding=UTF-8`, in ms. The last three rows give `too-big:5002` on every library.

| Case | be40ded | bc73275 | 26fc140 |
|---|---|---|---|
| Plain, one edit | 489 | 454 | 106 |
| 5,000 converted untouched, one edit | 467 | 447 | 101 |
| 5,000 converted modified | 45,609 | 46,579 | 46,913 |
| 5,000 converted deleted, unstaged | 705 | 23,960 | 126 |
| 5,000 converted deleted, staged | 661 | 24,120 | 111 |

## Round 4

**Hold.** Part F closes H1–H9 and B1 in this session's trials. Its trust rule held against every planted source tried. Three P2 findings remain. J1 and J2 are older than v2: a `git replace` of the starting commit, or a planted `core.worktree`, makes every version report `nothing-changed` over a protected edit and 1,503 lines. J3 is new in Part F. A large converted move fails in the staged state with `E2BIG`, though the unstaged state was judged. J4–J6 are P3. Q10 is open and does not block.

The objects reviewed were `git diff 26fc140..446c148 -- bin test` and the whole of `bin/lib/change.mjs` at `446c148`. Slice 1 is `feat/wp-r31m-v2-fixes` at `26fc140`. Slice 2 is `feat/wp-r31m-v2-hardening` at `446c148`, checked out and clean. Line numbers below refer to `bin/lib/change.mjs` at `446c148`.

Every trial ran in scratch repos under `$TMPDIR/r31m-review4.mAzDGH`, using Git 2.46.0, Node v24.11.0 and macOS (APFS). Each trial had its own `HOME`, `GIT_CONFIG_NOSYSTEM=1` and a per-repo `GIT_CONFIG_GLOBAL` file outside the repo. Three libraries were compared. `v1/` is `git archive 5163052 bin/lib` and `lib26/` is `git archive 26fc140 bin/lib`. The third is this worktree's library. New scripts are under `p/`: `h.mjs` (helpers), `trust.mjs`, `lfs.mjs`, `racy.mjs`, `cost.mjs`, `misc.mjs`, `clean.mjs`, `redirect.mjs`, `h8del.mjs` and `stale.mjs`. Round 3's scripts were copied unchanged into `r3/`, and the orchestrator's into `orch/`. Outputs are in `logs/`.

### Findings (round 4)

**J1 — P2 — older than v2 — `git replace` swaps the starting commit for every comparison.** `:143–147` (`gitEnv`), with every Git call that reads `base` · R1, R2, R3, R5, R7, R8, RI1. CONFIRMED.

- `misc.mjs` M1. The base has `workflow/config/locked.yaml` and `src/a.mjs`. Edit the protected file and write 1,500 lines to `src/a.mjs`. Plan `src/**`. All three libraries return `outside-plan` and `protected` on the locked file, plus `too-big:1503`.
- Then commit the current tree with `commit-tree` as a fake commit and run `git replace <base> <fake>`. All three libraries return `nothing-changed`, both before and after the work is committed. Plain `git diff --name-status <base>` prints nothing. With `GIT_NO_REPLACE_OBJECTS=1`, or with `-c core.useReplaceRefs=false`, the same diff prints both `M` lines.
- `commandEnv` drops `GIT_NO_REPLACE_OBJECTS` from the person's environment (`bin/lib/command.mjs:143–145`), but nothing sets it. The bare attribute repo has no refs, so its starting rules come from the real base while every diff uses the replacement.
- This needs a writable `.git`, the same reach as F1 and H1. It needs no conversion, hides every path in every state, and takes one standard command. Not tried: a fresh clone of the pushed branch.
- Fix: set `GIT_NO_REPLACE_OBJECTS=1` in `gitEnv`'s extra settings, so it also reaches the probe at `:595` and the recount at `:502`. Add a check with M1's state that expects the three findings in every state.

**J2 — P2 — older than v2 — A planted `core.worktree` moves the folder being checked.** `:594–597` (`top` from `rev-parse --show-toplevel`) · R1, R2, R3, R5, R7, R8, RI1, RI4. CONFIRMED.

- `redirect.mjs` W1 uses M1's edits. Check out the base into a sibling folder `pristine`, add a `.git` file there that points at the real Git folder, and set `core.worktree` to `pristine` in the repo's config. Run from the real folder, `rev-parse --show-toplevel` prints `pristine`. All three libraries go from the three findings to `nothing-changed`.
- Fix: refuse when the real path of `dir` is not inside the real path of `top`. That keeps a genuine `core.worktree` whose tree contains `dir`. Check that `readSettings` (`:115–117`) resolves the same root. Add W1 as a check.

**J3 — P2 — new in Part F — Converted entries are excluded one pathspec at a time, which can overflow the command line.** `:440–446` · R8, R16, RI7. CONFIRMED on macOS.

- `cost.mjs`. 6,000 files of about 80 characters each sit under a base `*.bin filter=pass -text` rule with a global driver, and their folder is renamed. Unstaged, all 12,000 entries were judged, in 30 s. Staged, the check threw `Git comparison failed: git could not start: spawnSync git E2BIG`. The 6,000 `A` names had joined the 6,000 `D` names in the exclude list. `26fc140` judged both states (0.6 s and 34 s).
- 3,000 such files fit, at 16 s in both states. In `h8del.mjs`, 12,000 deletions with 55-character names also fit. `getconf ARG_MAX` is 1,048,576 here.
- Windows was not tried. From memory, a Windows command line is capped at 32,767 characters. By the same arithmetic, about 330 split paths of 80 characters would fail there, for example a move or deletion of a folder of a few hundred LFS files.
- Fix: avoid one pathspec per path. One option is to give the paired diff a scratch tree, built from the base without the split `D` paths (`read-tree`, `update-index --force-remove --stdin`, `write-tree` on a scratch index), and to drop the split `A` paths from the private index. Add a check whose exclude list would exceed 1 MB, in every state.

**J4 — P3 — new — The bare lookup repo has its own `core.ignoreCase`, and the source named in a refusal is a guess.** `:250–256, 345–348, 365–369` · RI1, RI7. CONFIRMED.

- `trust.mjs` T6c. The scratch bare repo gets `core.ignorecase=true` on APFS. The checked repo has `core.ignorecase=false`. The base `.gitattributes` holds `*.TXT filter=pass` with a global driver, `a.txt` is untouched, and `b.txt` is new. The check throws `can't judge "a.txt": its filter attribute comes from .git/info/attributes`. No such file exists.
- T3 (a local `attr.tree` pointing at a planted tree) was refused in every state, which is correct, but that message also named `.git/info/attributes`.
- Fix: pass the repo's `core.ignoreCase` to both bare lookups. Name `.git/info/attributes` only when the file exists and the lookup without it agrees with the disk. Otherwise say which setting differs, or that the source was not identified.

**J5 — P3 — new — One name that is not valid UTF-8, anywhere in the base, refuses every check.** `:171–178, 480–489, 542` · R2, RI7, RI8. CONFIRMED for the tree, code reading for ignored files.

- `misc.mjs` M2. The base commit holds `caf\xe9.txt` (Latin-1), kept untouched out of the worktree with skip-worktree. `git status` is empty. Edit `src/a.mjs` and plan `src/**`. `5163052` and `26fc140` return `[]`. `446c148` throws `can't judge caf\xe9.txt: the name is not valid UTF-8`.
- The same strict split runs over the ignored listing at `:542`. So an ignored build file with such a name would refuse too. Not tried, because APFS refuses the name.
- H5 asked for such names to be refused before the plan or size is checked. It did not ask for unchanged names to be refused. Fix: keep the raw bytes, and refuse only a name that is in a diff entry or a candidate, or that has a conversion attribute.

**J6 — P3 — new — `GIT_ATTR_SOURCE` in the person's environment stops every check.** `:143–147, 256` · RI1, RI7. CONFIRMED.

- `misc.mjs` M4. With `GIT_ATTR_SOURCE=HEAD`, `446c148` throws `Git comparison failed: … bad --attr-source or GIT_ATTR_SOURCE`, because the bare lookup repo has no `HEAD`. `5163052` and `26fc140` return `[]`. With the base SHA instead, all three return `[]`.
- Fix: remove `GIT_ATTR_SOURCE` from `gitEnv`'s result, since `commandEnv` keeps it. Not tried: a value that names a planted tree.

### Questions (round 4)

- **Q10 — a driver repeated in local config.** `lfs.mjs` L12 copies the global `filter.ptr.*` keys unchanged into `.git/config`, and the check refuses with `defined in local config (file:.git/config)`. From memory, not verified: `git lfs install --local`, which CI checkout steps with LFS turned on may run, writes exactly such keys. CHANGELOG says "A normal Git LFS setup is judged". That holds for a global install (L1–L11). Options: (a) keep the refusal, and note the local install in the CHANGELOG. (b) Trust a local `filter.<name>.*` set only when every key and value equals a trusted global or system definition, because then Git runs the trusted driver unchanged. **Recommend (b).** It plants nothing new and costs one comparison. It changes the decided Q6 rule, so it is a product decision. It does not block Build on J1–J3.

### Earlier findings at 446c148

| ID | Disposition | Fresh evidence (this session) |
|---|---|---|
| H1 | Closed | `r3/edge.mjs` edit, `rm --cached`, restore and restore-mode each refuse in all three states, naming `workflow/config/locked.txt` and `.git/info/attributes`. `r3/scope.mjs` keeps 902 without a filter and refuses under `cat` and `head -n 1`. Suite `rule-H1-hidden-protected` and `rule-H1-hidden-test` pass. |
| H2 | Closed | `r3/matrix.mjs` removed: `D a.dat -501`, `A b.dat +501`, `too-big:1003` in every state, though the live-index lookup changes between states. `r3/mixed.mjs` remove gives 1003 for both the filter and the encoding rule. |
| H3 | Closed | `r3/mixed.mjs` twin: `R z.txt<a.txt +0-0` and `A b.dat +501`, `[]` in every state, for both the filter and the encoding rule. Twins: 1002 in every state. |
| H4 | Closed | `r3/edge.mjs` small-threshold: `M a.dat +900-10`, `too-big:910` in every state under `filter=pass`, `-diff`, `binary` and `filter=pass -diff`. Suite `size-H4-recount-failure` passes. |
| H5 | Closed | `r3/edge.mjs` and `r3/matrix.mjs` bytes: `can't judge \xff.dat: the name is not valid UTF-8 (bytes ff2e646174)`. See J5 for the wider refusal. |
| H6 | Closed | `r3/matrix.mjs` driver-unset and driver-unspecified refuse in every state. `clean.mjs` R5: the marker never ran. `-filter` and `!filter` keep `R +0-0` (suite `list-H6-driver-names`). |
| H7 | Closed | `r3/matrix.mjs` utf16-real and `r3/mixed.mjs` recheck real: `D a.dat -900`, `A b.dat +0`, `too-big:900` in every state. Recheck text gives 1800. |
| H8 | Closed | `h8del.mjs`, with a trusted base rule. An identical restoration gives only `M ok +1-1`. With the executable bit set, `M +0-0` with `outside-plan` and `protected` in every state. |
| H9 | Closed | `r3/matrix.mjs` generated-true gives 900 in every state. Generated-false gives `D gen/a.dat -501` and `A b.dat +501` in every state, under the default limit. |
| B1 | Closed | `racy.mjs`: a same-size edit in the second the index was written, with a deletion and an untracked file, checked 1.1 s later. `26fc140` missed `M f` in 6 of 6 repos, `446c148` in 0 of 6. Staged-then-edited, staged-then-reverted and no-deletion variants missed 0 of 6 on both, with no delay and with 1.1 s. |
| G4 | Open P3, OI-139 | `lfs.mjs` L13: a pure move of a 900-line pointer file still gives `D a.big -3` and `A moved.big +900`. |

### Part F attack, no finding

- **Trust rule (`trust.mjs`, `clean.mjs`).** Each of these refuses in every state, naming the path and the source: a local `include.path` to a driver file outside the repo; macros defined in `.git/info/attributes` (T4a) or redefined on disk (T4b) or in a global attributes file (T4d); a new nested rule overriding a base root rule (T5a); a base nested rules file moved to another folder (T5b); a new `.GitAttributes` (T6a); a recased and edited base rules file (T6b); and a local `attr.tree` (T3).
- `GIT_CONFIG_COUNT` and `GIT_CONFIG_PARAMETERS` carrying a driver and `core.attributesFile` were stripped. Both gave `M a.txt +900-0`, `too-big:900`, and the marker never ran.
- A macro in a nested base file is ignored by Git and by all three lookups (T4c, 900). A global `include.path` given as a relative path shows its absolute origin and is trusted (T7, accepted under Q6).
- `clean.mjs` R1–R7, unstaged and staged. No refusal left a scratch folder, and the index bytes, `count-objects -v` and `status --porcelain=v2 -uall` were unchanged. The marker filter ran 0 times during the check.
- Not tried: a driver edited in global or local config while the check runs. `filterDrivers` reads config once, at `:350`, before the diffs.
- **Normal LFS (`lfs.mjs`).** A global pointer driver with its store inside the Git folder, and a base `*.big filter=ptr -text`. None of the following was refused or counted: an untouched checkout plus an edit (L1, all states); stat-dirty pointers (L2); a pointer-only checkout (L3); sparse cone with a nested rules file outside the cone, with and without a sparse index (L4); a linked worktree (L5); an unrelated rule added (L7); a global attributes file without conversions (L9); a fresh clone (L10); local `lfs.*` keys (L11).
- Refused as decided: a new `*.bin` LFS rule (L6), and the driver also in local config (L12, Q10). Counted as Q5 decided: a pure move, 903 (L13); one appended line, `+901-3` (L14).
- `stale.mjs`: a raw blob committed before its LFS rule, untouched, lists `M a.big +0-0` and `outside-plan` on both `26fc140` and `446c148`. `git status` also shows it modified. That is Residual Risk, not a finding.
- **Cost (`cost.mjs`).** 20,000 tracked files with one edit: 525 ms and 495 ms against 133 ms and 104 ms on `26fc140`. With 10% of the files filtered, plus an edit, a deletion and an untracked file: 536 ms against 156 ms. The three lookups add about 0.4 s at this size.
- **Orchestrator probes (`orch/`).** `strict.mjs` threw on none of its 8 states, and v1 and v2 agree. `safety.mjs` gave `too-big:902`, with index, objects, status and scratch unchanged. `check.mjs`: F1's planted rule now refuses, and F2 and F4 match v1. `f4.mjs` gives `[]` in all 4 rows. `q3.mjs`: the global pointer gives 901, 904 and 1801, and the repo driver refuses all three rows.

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

Round 1 findings (F1–F5) follow. The findings from rounds 2, 3, 4 and 5 (G1–G5, H1–H9, J1–J6 and K1–K3) are under their own round headings above. The Severity Summary below holds the current totals.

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

The totals cover both slices and every round. Found counts each finding once. Open is what still needs Build or an open item.

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | None |
| P1 | 0 | 0 | — | None |
| P2 | 0 | 18 | F1, F2, F5, G1, G2, G3, H1–H9, J1, J2, J3 | All closed. J1–J3 closed in round 5 with fresh trials. |
| P3 | 4 | 10 | F3, F4, G4, G5, J4, J5, J6, K1, K2, K3 | G4 open as OI-139. K1 (new in Part G), K2 (gap in the J5 fix) and K3 (missing check) need fixes or open items. F3, F4, G5 and J4–J6 are closed. |

## Requirement Coverage

`verify-manifest-coverage` found 30 declared IDs. The v2 task's Changed Files table covers 22. R3–R7, R9, R12 and RI5 carry forward from the v1 task's Changed Files under Part D's Q2 version rule. The union equals the review declaration, with no unexplained delta. The Part G scope repeats existing IDs. This is a manifest check only. The coverage and evidence checks account for all 30 rows: 26 covered and 4 partial. Each row cites its test, probe or source.

| Manifest ID | Evidence | Status | Notes |
|---|---|---|---|
| R1 | `list-E6-*`, `list-H2-*`, `list-H3-*`, `rule-J1-replace-base`, `rule-J2-*`, `p/route.mjs`, `p/routeB.mjs`, `p/misc5.mjs` | covered | J1 and J2 are closed. A replace ref, a moved work tree and the routes Part G did not try all leave the change visible, or refuse. |
| R2 | `list-kinds`, `list-rename-both-names`, `orch/strict.mjs`, `list-H5-invalid-name`, `list-J5-*`, `p/j3.mjs` | covered | J1, J2 and J5 are closed. Every path of the `j3.mjs` fixture is listed (K3 asks for a check). |
| R3 | `match-*`, `rule-C2-outside-plan`, `rule-H1-*`, `rule-J1-replace-base`, `rule-J2-*` | covered | `outside-plan` is kept under a replace ref and a redirect. |
| R4 | `rule-E4-*`, `size-generated-not-counted`, `size-H9-generated-sides`, `r3/matrix.mjs` generated | covered | Removals are charged to the old name and additions to the new one, in every state. Unchanged by Part G. |
| R5 | `rule-protected-*`, `rule-H1-hidden-protected`, `list-H8-filtered-restoration`, `rule-J1-replace-base`, `p/route.mjs` A5 | covered | `protected` is kept under a replace ref, a redirect and a planted attribute source. |
| R6 | `testfile-*` and `rule-test-roots-used` | covered | Defaults and replacement roots exercised. |
| R7 | `rule-C2-test-changed`, `rule-E5-*`, `rule-H1-hidden-test`, `rule-J2-*` | covered | The J1 and J2 fixes apply to tests too, since every finding reads the same entries. |
| R8 | `size-800-passes`, `size-801-fails`, `size-H4-*`, `size-H9-*`, `p/cost5.mjs`, `p/batch.mjs` | partial | J1–J3 are closed. G4 (P3, OI-139) remains. K1 throws on more than 1 GiB of converted removals in one batch. |
| R9 | `order-*`, `rule-every-rule`, `size-D5-replacement` | covered | Shape, copy, ordering and aggregate fields kept. |
| R10 | `test/run-change-tests.mjs`, `npm run change:test` 164/164, red run 11 failed on `bc73275` | covered | The J1–J6 and Q10 checks went red first and are green now. K1–K3 need checks. Ship owns the platform runs. |
| R11 | v2 task Parts C–G, `logs/red` | covered | Build's red count of 11 was repeated independently, with the same 11 names. |
| R12 | `static-no-agent-records` | covered | The checker takes no lifecycle input. |
| R13 | `env-D1-local-settings`, `env-D1-local-findings` | covered | Unchanged by Part G. `checkChange` now runs the work-tree guard before reading settings. |
| R14 | `rule-D2-generated-test`, `rule-D2-overlap`, `r3/controls.mjs` D2 | covered | `protected` and `not-a-test` both kept. |
| R15 | `list-D3-numstat-paths`, `list-D3-numstat-stream`, `list-H5-invalid-name`, `list-J5-invalid-name-in-diff` | covered | A name in the diff that is not valid UTF-8 is still refused. |
| R16 | `list-D4-unstaged-move`, `list-H2-*`, `list-H3-*`, `list-H7-*`, `list-J3-many-converted-moves`, `orch/f4.mjs`, `p/j3.mjs` | covered | J3 is closed: 12,000 converted entries are judged in every state tried. |
| R17 | `list-D5-recreated-path`, `list-H8-filtered-restoration`, `h8del.mjs` | covered | Only an actual restoration leaves the list. |
| R18 | `ignore-D6-*`, `r3/controls.mjs` D6 | covered | 805 in every state. |
| R19 | `match-D7-line-terminators`, `rule-D7-protected-newline` | covered | Unchanged. |
| RI1 | `list-hostile-config`, `rule-Q6-*`, `rule-J1-*`, `rule-J2-*`, `env-J6-attr-source`, `rule-Q10-*`, `p/route.mjs`, `p/q10.mjs` | covered | Replace refs, `core.worktree` and `GIT_ATTR_SOURCE` are pinned or refused. A write to config during the check is Residual Risk. |
| RI2 | `size-untracked-counted`, `list-H3-*`, `list-H6-driver-names` | covered | H3 and H6 closed. |
| RI3 | `size-attribute-hidden*`, `rule-Q6-*`, `list-H7-*`, `size-H4-*`, `rule-Q10-identical-local-copy` | covered | Raw bytes count every converted side. A trusted lossy filter stays as Q6 accepted it (Residual Risk). |
| RI4 | `env-hook-variables`, `bin/lib/command.mjs:142–169`, `rule-J2-*`, `list-J2-normal-worktrees`, `p/routeB.mjs` | covered | Hook variables are stripped, and a `core.worktree` that moves the checked folder refuses. |
| RI5 | `static-no-dependencies`, `static-no-lib-import` | covered | No new dependency. Local runtime was Node 24. |
| RI6 | `config-*`, `npm run verify:test`, `npm run root-resolution:test` | covered | Shared resolver suites pass. |
| RI7 | `error-*`, `size-H4-recount-failure`, `env-J6-attr-source`, `list-J3-*`, `p/batch.mjs`, `p/j5.mjs` | partial | J3, J5 and J6 are closed. K1 throws where `bc73275` judged. K2 refuses an ignored file that should be judged. |
| RI8 | `r3/matrix.mjs` odd names, `list-H5-invalid-name`, `list-J5-*`, `p/j5.mjs` | partial | K2. Windows stays with Ship, where the J3 and J5 stand-in checks are skipped. |
| RI9 | `CHANGELOG.md` Part G lines, `.github/workflows/ci.yml`, `release.yml` | covered | The Q10 local copy and the J2 refusal are documented. |
| RI10 | `ignore-*`, `r3/controls.mjs` D6, `list-J5-disk-names`, `p/j5.mjs` | partial | K2: a starting `.gitignore` in a folder with a non-UTF-8 name is not trusted. |
| RI11 | `list-RI11-*`, `orch/safety.mjs`, `p/clean5.mjs`, `r3/controls.mjs` | covered | The scratch tree and its index sit in the scratch folder. No injected failure left one. The index, objects and status stayed unchanged in `safety.mjs`. |

## Architecture Notes

- Staff Reviewer, single-agent for Standard work. Round 5 reviewed `git diff bc73275..be40ded -- bin test` and all of `bin/lib/change.mjs` on clean `feat/wp-r31m-v2-hardening` at `be40ded`. Part G changes `bin/lib/change.mjs` (176 added, 46 removed) and `test/run-change-tests.mjs` (302 added), plus CHANGELOG lines and the task record. Slice 2 against `26fc140` is 464 and 109 lines in the library, and 748 and 62 in the suite.
- Interfaces. The exports, findings and sync contract are unchanged. Part G adds one refusal (a moved work tree) and narrows another (non-UTF-8 names). `checkChange` runs the work-tree guard before it reads settings.
- Design. The J3 fix gives the paired diffs a scratch tree and index instead of exclude pathspecs. That removes the command-line limit and, in passing, the Part F loss in K3. Its batch read has a buffer limit that the per-path read did not (K1). K2 belongs in `untrustedIgnored`.
- Quality gates. Every J case and Q10 has a red-first check. No lint, type or latency gate is configured. The added lines show no suppression or credential pattern. A 20,000-file repo costs about 0.49 s, against 0.11 s on `26fc140`.
- No external source, release operation or generated file in this diff. The build left tracked files unchanged. No waiver. K1–K3 are P3: Build fixes them or files them as open items. Test repeats the suites and this round's probes.

## Verification Reviewed

Round 5 used macOS, Git 2.46.0 and Node v24.11.0. The scratch root was `$TMPDIR/r31m-review5.SPvqZj`, with `$TMPDIR` = `/var/folders/nt/_rr9ycln2x94rklvjw0g_1mh0000gn/T`. `env.sh` there sets a scratch `HOME`, `GIT_CONFIG_NOSYSTEM=1`, a scratch `TMPDIR`, a private npm cache and `LIB`. Probes take the scratch folder as their first argument.

The suites ran in `snap/`, a scratch clone checked out at `be40ded`, with a copy of the installed dependencies. `npm run build`, the review gate and `npm run validate` ran at the worktree root. One build log went to `/tmp/null-157`, outside `$TMPDIR`, by mistake. The build was rerun with its log under the scratch root. No network install.

| Item | Outcome | Notes |
|---|---|---|
| `node bin/cli.mjs check --phase review --slug wp-r31m-change-checks` | Exit 0, `check-council-record: ok` | At entry, before the edit, and again after it. |
| `npm run build` | Exit 0, `copied  bin/prompts.mjs` | Worktree and `snap/`. `git status --short` was empty afterwards. |
| `npm run validate` | Exit 0, `render-adapters: adapter shims are current` | Worktree root, run last, after the final edit. |
| `npm run violations:test` | Exit 0, `attribution sweep: 123/123 council and lifecycle fixtures emit exactly one error` | `241/241 violations detected`. |
| `npm run conformance:test` | Exit 0, `58/58 conformance checks passed` | `snap/`, `logs/s-conformance`. |
| `npm run verify:test` | Exit 0, `87/87 verify checks passed` | `snap/`, `logs/s-verify`. |
| `npm run change:test` | Exit 0, `164/164 change checks passed` | No skip reported. |
| `node test/run-change-tests.mjs` with the `bc73275` library | Exit 1, `11 check(s) failed` | `red/`. The same 11 names as Build's red run: the J1–J6 and Q10 checks. |
| `npm run root-resolution:test` | Exit 0, `28/28 root-resolution drift checks passed` | RI6. |
| Other `npm run <name>:test` scripts | All exit 0 | `tuning-merge` 18/18, `setup-checks` 24/24, `setup-refs` 5/5, `init-prepare-interop` 61/61, `upgrade-path` 178 passed and 1 platform skip (`H1-eight-governed`, non-darwin), `path-containment` 21/21, `finding-closure` 53/53, `checkpoint-approval` 13/13, `setup-validator-definitions-root` 3/3, `commit-coverage` 8 passed, `domain-placeholders` 5/5, `agents-md` 33/33, `consumer-sweep` 10 passed. 18 package suites in total. |
| `orch/strict.mjs`, `orch/safety.mjs`, `orch/check.mjs`, `orch/f4.mjs`, `orch/q3.mjs`, `orch/g.mjs` | All exit 0 | `strict.mjs`: v1 and v2 agree on all 8 states. `safety.mjs`: `too-big:902`, with index, objects, status and scratch unchanged. `check.mjs`: F1 refuses, F2 and F4 match v1. `f4.mjs`: `[]` in all 4 rows. `q3.mjs`: the global pointer gives 901, 904 and 1801, and the repo driver refuses. `g.mjs`: J1, J3 (226 ms) and J6 as described. |
| `p/route.mjs`, `p/routeB.mjs`, `p/j3.mjs`, `p/clean5.mjs`, `p/j5.mjs`, `p/q10.mjs`, `p/misc5.mjs` | Outputs in `logs/` | The first two runs of `route.mjs` stopped at a wrong relative path in the probe itself. `routeB.mjs` reran the `core.worktree` rows with the paths corrected. The first signal rows of `clean5.mjs` did not land, so the `SIGTERM` row was repeated by hand. Every row used above comes from a completed run. |
| `p/cost5.mjs`, `p/batch.mjs` | Both exit 0 | Timings above. `batch.mjs` reproduced K1's `ENOBUFS` on `be40ded` and a result on `bc73275`. |
| `git diff --check bc73275..be40ded -- bin test src CHANGELOG.md` | Exit 0, no output | Whitespace in Part G checked. |

## Residual Risk

- **Git version.** `check-attr --source` is used in every check. From memory, not verified here, it needs Git 2.40 or later. Trials here used Git 2.46.0. No minimum Git version is documented. On an older Git every check would throw `Git comparison failed`. Ship should record the Git version on each CI runner.
- **Accepted under Q6.** A trusted lossy filter (a base rule and a global driver) can still hide an edit. That is unchanged from round 4.
- **Config written during a check.** `filterDrivers` reads config once, before the diffs. In `q10.mjs`, a write to `.git/config` in that window hid an 898-line edit. This needs a process running while the check runs, which could also change files on disk. One hardening is to pass the trusted drivers' keys with `-c` on every diff, or to re-read config after the diffs and refuse on any change.
- **Base given as a revision expression.** A graft or a moved ref changes what `HEAD~1` names (`route.mjs` A3). A full SHA is not affected. Callers should pass the recorded SHA.
- **Signals.** A check ended by a signal leaves its scratch folder, which holds a copy of the index, in the temporary folder. It is never inside the repo.
- **LFS edges.** Real Git LFS was not exercised. G4 remains as OI-139.
- **Cost.** A converted file changed in place still costs one `cat-file` and one recount process: 5,000 such files took about 46 s on all three libraries. Converted removals are batched (K1 is about that batch's buffer).
- **Release readiness.** The version selection in `src/workflow/validators/check-release-readiness.mjs:147–156,196–216` still applies the latest review to older Ship records. That is a workflow-owner follow-up, outside this diff.
- **Ship.** Ship owns fresh Node 20 evidence on Linux, macOS and Windows for R10, RI5 and RI8–RI11, including Windows hooks, CRLF and path handling. The J3 check and the J5 stand-in check are skipped on Windows. The upgrade-path fixture `H1-eight-governed` skipped on Darwin.
- **Not established.** Non-UTF-8 names on a real disk: APFS refused them, so K2 and the J5 disk cases used a stand-in Git. S8's overcount above 1,000 edited moves, and OI-136 and OI-137, are unchanged from round 3.

## Recommendation

pass-with-risk

Test may start. No P0, P1 or P2 finding is open in either slice. J1–J6 are closed, and Q10 and Q11 are built as decided. K1, K2 and K3 are P3. Build fixes each with a red-first check, or records it as an open item, before Ship. They do not block Test. Test reruns the suites, the orchestrator's probes and this round's `p/` scripts. Slice 1 (`26fc140`) still carries J1 and J2, which are older than v2 and are fixed only in slice 2. So the two PRs ship together, in order. No code, task or open-item file was changed in Review.
