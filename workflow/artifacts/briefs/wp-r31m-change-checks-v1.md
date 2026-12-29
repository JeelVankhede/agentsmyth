---
slug: wp-r31m-change-checks
version: 1
artifact: brief
status: ready-for-next-phase
created: 2026-12-28
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - user-request
orchestration:
  phase: think
  status: ready-for-next-phase
  next_phase: plan
  blockers: []
  user_checkpoint: brief-review
council:
  mode: single-agent
  resolution:
    dispatch_enabled: optional
    council_enabled: on-for-complex
    task_class: standard
skill_trigger_log:
  - skill: repo-alignment-scan
    decision: ran
    reason: "task_class standard != trivial, and new_surface true (a new bin/lib/change.mjs module and a new test suite). Ran: every requirement mapped to a real surface (bin/lib/config.mjs resolveRoots, bin/lib/yaml.mjs, bin/lib/command.mjs commandEnv, src/workflow/schemas/repo-profile.schema.yaml paths, src/workflow/validators/check-trigger-predicates.mjs globToRegex, house-rules-mcp 0.5.0's CORE-REVIEW-001 and standards.yml, .github/workflows/ci.yml and release.yml). Misalignments recorded in Spec Check (T1, T2, T3, T5, T6, T9, T10)."
  - skill: architecture-decision-advisor
    decision: ran
    reason: "new_surface true and touches_contract true (a library contract that WP-R31d and WP-R31r depend on). Ran: the matcher, git invocation, size counting and error shape are recorded in Architecture Notes with rejected alternatives. Every choice that changes product behavior was escalated: Q1 (size measure, answered: spec as written), Q2 (file patterns: a fixed matcher), Q3 (generated-only change: nothing-changed), Q4 (renames: edited lines only), Q5 (several rules: every one reported), Q6 (generated files in step tests: refused), Q7 (can't judge: throw) and Q8 (hidden files: only starting ignore rules trusted)."
  - skill: constraint-conflict-scan
    decision: ran
    reason: "task_class standard != trivial. Ran: domain.yaml constraints and repo-profile.yaml paths.protected read this session. CLAUDE.md rule 4 (no runtime dependencies) shapes RI5. No protected path is touched and no blocking conflict was found."
---

# WP-R31m — Change checks: files, protected files, size - Brief

## Source Links

- Notion WP-R31m — Change checks: files, protected files, size: https://app.notion.com/p/443972bdebbb81a8a028ec9006e702f2 (Status 🟡 Ready, Class Standard, Priority P1, Type Feature). R1–R12 come from that page's Requirements and Verification sections.
- Notion WP-R31 — Walk-away loop: https://app.notion.com/p/426972bdebbb818489abf3827dd9ae3a. This piece covers its R20, C2, E4, E5 and E6, and measures the size WP-R31r needs for C13.
- Notion 2.0.0 — Major Release Work Plan: https://app.notion.com/p/3b7972bdebbb812bb443f70d32758433. Second piece of stage 1; needs WP-R31l (merged, PR #81, `9ea31b4`).
- Notion WP-R31w — Setup with house-rules: https://app.notion.com/p/443972bdebbb81009519e28e7617133b. Pins `house-rules-mcp@0.5.0`, whose `standards.yml` this piece reads.
- Branch `feat/wp-r31m-change-checks` from `origin/release/2.0.0` at `9ea31b4`. It also carries `1c71fc9` (WP-R31l closeout: OI-122 closed, CL-1 to CL-3 curated), placed here at the user's request.

## Problem

In 1.1.1 the scope check reads the agent's own list of changed files. An agent that leaves a file out of its list is never asked about it. The loop needs code that looks at the files themselves and says whether a change stayed inside its package: the files its plan named, no protected file, no weakened test, and a size a reviewer can read.

## Spec Check

Every claim below was tried this session before this brief relies on it. The tries ran in scratch git repos under the session scratchpad and against an unpacked `house-rules-mcp@0.5.0` tarball (downloaded, not installed). Findings T1–T16 are cited by ID.

| ID | Spec claim | What the trial showed | Verdict |
|---|---|---|---|
| T1 | `git diff --name-status <base>`, and "a rename counts as both names" | With default config a rename prints `R100 old new`. With `diff.renames=false` in the user's config the same change prints `D old` and `A new`. The output depends on the machine. | **spec gap**: the rename flag must be explicit (RI1, A1) |
| T2 | Size: added plus removed lines | `git diff --numstat <base>` lists no untracked file. A new 3-line file that isn't added is missing from the count, so a new file of any size would pass. | **spec gap**: untracked lines must be counted separately (RI2) |
| T3 | A binary file counts as no lines | Holds for real binaries (`-	-`). But writing `*.txt -diff` into `.gitattributes` turns a 900-line text change into `-	-` as well, so it counts as zero. `--text` does not undo it for `--numstat`. A recount with `git diff --no-index --numstat` on copies outside the repo, with `core.attributesFile=/dev/null`, gives `900	1`. | **spec gap**: "binary" must mean the content, not an attribute (RI3) |
| T4 | (implied) file names come back as written | Without `-z`, `src/ü file.mjs` prints as `"src/\303\274 file.mjs"`, and a rename in `--numstat` prints `src/{r.mjs => r2.mjs}`. | **spec gap**: every git call uses `-z` (RI1) |
| T5 | `files` read the way `globToRegex` in `check-trigger-predicates.mjs` reads them | That function is private to a validator script, so it can't be imported, only copied. Tried on paths: `?` becomes a regex "optional" (`src/a?.mjs` matches `src/a.mjs` but not `src/ab.mjs`); `**/*.test.*` misses top-level `a.test.js`; `docs/` matches nothing inside `docs/`; `*.mjs` doesn't cross folders (correct). | **spec wrong**: Q2, answered with a fixed matcher (R3, A6) |
| T6 | The limit is house-rules' `override.CORE-REVIEW-001.fail_lines`, and this is the size house-rules means | house-rules 0.5.0 counts only files it classes `code` or `test`. Lockfiles, `dist/`, `.snap`, images, Markdown, `docs/` and pure renames don't count, and it also fails above 30 such files. The spec counts every line outside `paths.generated_outputs` and has no file limit. | **spec differs from house-rules**: Q1, answered "spec as written" (R8) |
| T7 | `override.CORE-REVIEW-001.fail_lines` is the key | Holds. house-rules reads `override.<id>.warn_<measure>` / `fail_<measure>`, and treats the old ID `RC-001` as the same rule in `override`. | holds; alias read too (A10) |
| T8 | The limit itself still passes, as in house-rules | Holds: house-rules' `pr_size` check is marked `strict: true // over the limit, not at it`. | holds |
| T9 | `paths.protected`, `paths.generated_outputs`, `paths.test_roots` | All three exist and are required in `repo-profile.schema.yaml`, with different shapes: `protected` is a list of `{pattern, reason}`, `generated_outputs` a list of `{path, source, regeneration_command}`, `test_roots` a list of strings. Setup describes `generated_outputs` as directories; E4 uses a file. | holds; shapes read as they are (RI6, A7) |
| T10 | (implied) the config can be read safely | `bin/lib/schema.mjs` (WP-R31l) throws on `type: [string, 'null']`, which `repo-profile.schema.yaml` uses for `regeneration_command`. Checking the whole file with it would throw on every valid repo. `lib.mjs` still can't be imported. | **spec gap**: read only the keys this needs, with shape checks (RI6) |
| T11 | `standards.yml`, `workflow/checks/**`, `workflow/pages/**` are protected | None exists in this repo yet. They are files later pieces create (house-rules setup in WP-R31w, the curator's checks in WP-R31v, pages in WP-R31q). The names are fixed now so nothing written before them can slip in. | holds |
| T12 | E6: a committed change gives the same findings | Holds. After `git commit` in the scratch repo, `git diff --name-status <base>` lists the same files as before the commit. | holds |
| T13 | (implied) every change is a line change | `chmod +x` alone shows `M` with `0	0`. It is a changed file with no lines. | holds; A11 |
| T14 | (implied) user diff settings don't change the counts | A `textconv` driver did not change `--numstat`. External diff and colour settings are still switched off explicitly. | holds; RI1 |
| T15 | (implied) running inside a hook can't redirect git | With `GIT_INDEX_FILE` pointing nowhere, `ls-files --others` still answered. Other variables git exports to hooks (`GIT_DIR`, `GIT_WORK_TREE`) would redirect it. | holds partly; strip them as `bin/lib/command.mjs` does (RI4) |
| T17 | Untracked files "that git doesn't ignore" | One line in `.git/info/exclude` hides a new `src/sneaky.mjs` from `git ls-files --others --exclude-standard`. That file is untracked, so the hiding leaves no trace. Reading only `.gitignore` files closes that route, but a new folder with its own `.gitignore` containing `*` still hides itself and everything in it. | **spec gap**: a builder can make any new file invisible (Q8, RI10) |
| T18 | (fix for T17) git can say which rule hid a path | `git ls-files --others --ignored --exclude-standard --directory` lists ignored paths, collapsing ignored folders (`node_modules/`). `git check-ignore -v -z --stdin --no-index` names each one's source: `.gitignore` line 1 for `node_modules/`, `.git/info/exclude` line 7 for `src/sneaky.mjs`, `src/x/.gitignore` for `src/x/`. `git ls-tree -r <base>` lists the `.gitignore` files that existed at the start. | holds; RI10 |
| T16 | "In the last 31 packages, 11 of 479 changed files appeared in no plan and no record" | The underlying list is not in the repo, so the figure can't be reproduced. The parent page gives a different sample ("4 of the last 34 packages"). | direction holds; number not reproducible |

## Goals

- A function that reports, from git and the files on disk alone, whether a package's change stayed inside its plan, left protected files and old tests alone, and kept to the size limit.
- The same answer whether or not the agent committed, and whatever the person's git settings are.
- A contract WP-R31d can act on: findings, or an error when nothing can be judged.

## Non-Goals

- What happens after a refusal (WP-R31d) and cutting a package again (WP-R31r).
- Running house-rules or its checks (WP-R31w).
- A CLI command. The page asks for a library function only.
- Fixing `globToRegex` in the 1.1.1 validator. It goes with WP-R31t.
- Files ignored by rules that existed at the starting commit, such as `node_modules/` or `dist/`. A builder can write there unseen; they are never committed, and that is a known limit (Risks). Rules added during the package don't count (RI10).

## User Impact

None directly in this piece: nothing calls `checkChange` until WP-R31d. For the maintainer, the loop gains its first check that doesn't trust the agent's account of its own work.

## Success Metrics

- C2, E4, E5 and E6 each have a test that failed before the code existed (R11).
- The suite passes on Linux, macOS and Windows with Node 20 in CI.
- No finding comes from anything an agent wrote about its work (R12).

## Requirements

See the Requirement Manifest below.

## Constraints

- Zero runtime dependencies and Node ≥ 20 (parent R31; CLAUDE.md rule 4).
- `lib.mjs` and the validators must not be imported (T10, as in WP-R31l).
- git is the only external program, and it is already required by agentsmyth.

## Risks

- **Files ignored by the starting rules are invisible.** A builder can write into a path that a `.gitignore` from the starting commit, or the person's own global excludes file, already covers (for example `node_modules/` or `dist/`), and nothing here sees it. Such files are never committed, so they can't reach the pull request. One that changes what the checks see during the package is caught by WP-R31u's final run in a fresh copy (parent E30). Rules added during the package are not trusted (Q8, RI10). Recorded as a known limit.
- **Size differs from house-rules (Q1).** Counting every non-generated line makes agentsmyth stricter than house-rules on docs-heavy packages, and it has no 30-file limit, so house-rules can still fail a package after Build on file count. The user chose this knowingly.
- **A deleted base commit.** If an agent rewrites history and git prunes the starting commit, the diff can't run. `checkChange` throws (RI7) and WP-R31d decides what that means.
- **Windows.** Paths, the line count of files with CRLF endings and the temp-file recount (RI3) are untried on Windows until CI runs.

## Open Questions

Q1–Q8 are answered. None remain.

## Requirement Manifest

### Explicit (R)

- **R1** — `bin/lib/change.mjs` exports `checkChange({ dir, base, files, step })`. It compares the files on disk with the commit the package started from (`base`), so an agent's own commits hide nothing.
  - Acceptance: the function takes the repo directory as an argument and never reads `process.cwd()`. It returns `[]` or a list of findings (R9). With the same change uncommitted, staged or committed by the agent, it returns the same findings (E6, T12).
- **R2** — Changed files are `git diff <base>` plus untracked files git doesn't ignore. A rename counts as both names.
  - Acceptance: a modified, an added, a deleted, a renamed and an untracked-not-ignored file each appear. A renamed file's old and new names are both checked against every rule. An ignored file does not appear. The result is the same with `diff.renames` set to `true`, `false` or `copies` in the user's config (T1).
- **R3** — Files the plan named: `files` holds paths or patterns, read with the fixed matcher (Q2, A6). A new file has to fit one of them too. A change outside them is refused as `outside-plan`.
  - Acceptance: tests show `*` stays within one folder, `**` matches any depth including none (`**/x.mjs` matches `x.mjs`), an entry matches itself and everything under it (`docs` and `docs/` both cover `docs/a.md`), `?` matches exactly one character, and every other character is literal. A changed file matching no entry gives one `outside-plan` finding naming it.
- **R4** — Generated files: `paths.generated_outputs[].path` in `repo-profile.yaml` are allowed in step `build` whether or not the plan names them, and aren't counted in the size.
  - Acceptance (E4): in step `build`, `package-lock.json` listed there is allowed and its lines aren't counted. Not listed and not in `files`, it is `outside-plan`. A folder entry such as `dist` covers files under it. In step `tests`, a changed generated file gives `not-a-test` (Q6).
- **R5** — Never changed by a builder or by the session that writes the tests: `paths.protected[].pattern`, `standards.yml`, `workflow/config/**`, `workflow/checks/**` and `workflow/pages/**`.
  - Acceptance (C2): a changed `standards.yml`, a file under `workflow/config/` and a file matching a `paths.protected` pattern each give a `protected` finding naming it, in both steps, even when `files` or `generated_outputs` also list it.
- **R6** — Test files are those under `paths.test_roots`, or, when that is empty, files in a `test/`, `tests/`, `spec/` or `__tests__/` folder at any depth, or named `*.test.*`, `*.spec.*`, `*_test.*` or `test_*.py`.
  - Acceptance: tests cover each default form at the top level and in a subfolder, a non-test file next to them, and a set `test_roots` replacing the defaults.
- **R7** — Step `tests` may only add or change test files. Step `build` may add a test file but not change, rename or delete one.
  - Acceptance (C2, E5): in step `build`, a new test file is allowed; a changed, renamed or deleted existing test file gives `test-changed`. In step `tests`, a changed non-test file gives `not-a-test`, generated files included (Q6); adding or changing a test file is allowed. Any other `step` value is an error (RI7).
- **R8** — Size: added plus removed lines over every changed file except generated ones (Q1: spec as written). The limit is `override.CORE-REVIEW-001.fail_lines` in `standards.yml` when set, otherwise 800. The limit itself still passes. A binary file counts as no lines.
  - Acceptance: 800 changed lines pass and 801 give `too-big` with `lines: 801` and `limit: 800`. A `fail_lines` of 500 in `standards.yml` wins: 500 pass, 501 don't. A new untracked file's lines count (RI2). A real binary counts as 0. A text file hidden by a `-diff` attribute still counts (RI3).
- **R9** — Contract: an empty list, or findings in this order: `nothing-changed`, `outside-plan`, `protected`, `test-changed`, `not-a-test`, `too-big`. Each is `{ code, file, message }`; `too-big` has no `file` and carries `lines` and `limit`.
  - Acceptance: a test with several findings checks the order, ties sorted by path. A file that breaks several rules gets one finding for each (Q5), for example `outside-plan` and `protected`. `nothing-changed` is returned alone (A2). Messages follow the page's style (A3) and name the file.
- **R10** — New suite `test/run-change-tests.mjs`, run as `npm run change:test` and added to `ci.yml`, in scratch repos.
  - Acceptance: the suite covers C2, E4, E5, E6 and 800/801 with a `standards.yml` override, plus T1–T4 and RI1–RI7. It runs in CI on ubuntu, macos and windows with Node 20 (RI9).
- **R11** — C2, E4, E5 and E6 each have a test that failed before.
  - Acceptance: the task record shows those tests failing against a stub `checkChange` before the real code, then passing.
- **R12** — No finding relies on anything an agent wrote about its own work.
  - Acceptance: every input to a finding comes from git, the files on disk, `repo-profile.yaml`, `standards.yml` or the plan's `files`. A static check in the suite fails if `change.mjs` reads anything under `workflow/artifacts/`.

### Implicit (RI)

- **RI1** (determinism, from T1, T4, T14) — git output doesn't depend on the person's git settings.
  - Acceptance: every git call uses `-z`, `--no-color` and `--no-ext-diff`, and sets the rename behaviour explicitly. Tests run with `diff.renames=false`, `core.quotePath=true`, `color.ui=always` and a `textconv` driver in the scratch repo's config, and get the same findings.
- **RI2** (completeness, from T2) — Lines of new untracked files are counted by reading them: a file with a NUL byte in its first 8,000 bytes is binary (git's rule) and counts as 0, otherwise its lines count as git counts them (a last line without a newline counts).
  - Acceptance: a 900-line untracked file gives `too-big`; a 3-line one adds 3.
- **RI3** (tamper-resistance, from T3) — A file git reports as binary is checked by content. If neither side has a NUL byte, its lines are recounted with `git diff --no-index --numstat` on copies outside the repo with `core.attributesFile` switched off.
  - Acceptance: with `*.txt -diff` in `.gitattributes`, a 900-line `.txt` change gives `too-big`. A real binary still counts 0.
- **RI4** (isolation, from T15) — git runs without the variables git exports to hooks: the `git rev-parse --local-env-vars` list is removed, as `commandEnv` in `bin/lib/command.mjs` does.
  - Acceptance: a test sets `GIT_DIR` and `GIT_INDEX_FILE` to another repo and gets the findings for `dir`.
- **RI5** (repo invariant) — No runtime dependency, Node ≥ 20, no import of `lib.mjs` or any validator.
  - Acceptance: a static check in the suite fails on such an import. `package.json` has no `dependencies` key.
- **RI6** (config reading, from T9, T10) — `repo-profile.yaml` is found the way `bin/lib/config.mjs`'s `resolveRoots` finds the config. It and `standards.yml` (at the git top level) are read with `bin/lib/yaml.mjs`. Only the keys used are read, and each is checked for shape: `paths.protected` items need a text `pattern`, `paths.generated_outputs` items a text `path`, `paths.test_roots` a list of text, `override.CORE-REVIEW-001.fail_lines` a whole number above 0. A missing `repo-profile.yaml` or `standards.yml` means empty lists and the default limit.
  - Acceptance: a wrong shape throws an error naming the file and key (RI7). A missing file is not an error.
- **RI7** (contract, error path) — When nothing can be judged, `checkChange` throws an `Error` whose message says why, instead of returning findings: `dir` not in a git work tree, `base` not a commit, `step` not `tests` or `build`, `files` not a list of text, or a config shape error.
  - Acceptance: one test per case checks the throw and its message. Decided by the user (Q7).
- **RI8** (portability) — Paths compared are git's, relative to the top level with `/`, on every system. Pattern entries are written with `/`.
  - Acceptance: the suite passes on Windows CI with patterns written with `/`.
- **RI9** (release surface) — `change:test` runs in CI and before release, and the docs name it.
  - Acceptance: `ci.yml`'s `verify` job (three systems, Node 20) runs `npm run change:test`; `release.yml` runs it; `CLAUDE.md`'s finish checklist and the mental map list it; `CHANGELOG.md`'s `[2.0.0]` entry mentions `checkChange` under Added.
- **RI10** (tamper-resistance, from T17, T18; Q8) — An untracked path stays ignored only when the rule that hides it is in a `.gitignore` that existed at `base`, or in the person's own global excludes file (`core.excludesFile`, outside the run's copy). A path hidden by `.git/info/exclude`, by a `.gitignore` that is new, or by any other source counts as an untracked change: it is checked against the plan and its lines count.
  - Acceptance: a new file hidden by a line in `.git/info/exclude` gives `outside-plan`. A new folder with its own `.gitignore` containing `*` gives `outside-plan` for that `.gitignore` and for the files in it, and their lines count. A file under `node_modules/`, ignored by the starting `.gitignore`, gives nothing. A file ignored by the person's global excludes gives nothing.

### Assumptions (A)

- **A1** — Renames: `git diff -M` (git's default similarity) is used for both the names and the line counts. A rename lists both names (R2), and a pure move counts only its edited lines. Decided by the user (Q4).
- **A2** — `nothing-changed` when no file changed, or when every changed file is a generated output. Generated files alone aren't the package's work. It is returned on its own. Decided by the user (Q3).
- **A3** — Messages, in the page's style:
  - `outside-plan`: `<file> isn't in this package's files`
  - `protected`: `<file> is protected and can't be changed`
  - `test-changed`: `<file> is an existing test; a builder may add tests but not change, rename or delete them`
  - `not-a-test`: `<file> isn't a test file; this step may only add or change tests`
  - `too-big`: `this change has <lines> changed lines, over the limit of <limit>`
  - `nothing-changed`: `nothing changed since <short base>`
- **A4** — A file that breaks several rules gets a finding for each, sorted with the rest by code and then path. A protected file outside the plan gives both `outside-plan` and `protected`. Decided by the user (Q5); the recommendation was the most specific finding only.
- **A5** — Generated files are allowed only in step `build`. In step `tests` they give `not-a-test`, so a tests step that installs a dev package or writes a snapshot outside a test folder fails. Decided by the user (Q6); the recommendation was to allow them in both steps.
- **A6** — The fixed matcher (Q2): `*` matches within one folder, `**` matches any depth including none, `?` matches one character other than `/`, and every other character is literal. An entry matches the path itself and everything under it. The same matcher reads `files`, `paths.protected`, `paths.generated_outputs` and `paths.test_roots`.
- **A7** — `generated_outputs` entries are read by their `path` and may be a file or a folder; `source` and `regeneration_command` aren't used here.
- **A8** — A file deleted by the change is judged by its old name, so deleting a protected file is `protected` and deleting an old test in step `build` is `test-changed`.
- **A9** — Untracked files are read whole to count lines. No size cap: a huge new file is exactly what the size limit is for.
- **A10** — The limit is also read from the old ID `RC-001` in `override`, as house-rules does. When both are set, `CORE-REVIEW-001` wins.
- **A11** — A mode-only change is a changed file with 0 lines.
- **A12** — `change:test` joins the existing `verify` job in `ci.yml` rather than a new job, so it gets the same three systems and Node 20 without another matrix. The page says "added to `ci.yml`"; `release.yml` is added too, as WP-R31l did.

### Open Questions (Q)

- **Q1** — How is size measured?
  - Owner: user. Blocking: yes.
  - **ANSWERED 2026-12-28 by the user: spec as written.** Every changed line except `paths.generated_outputs`, lines limit only. The recommendation was to match house-rules 0.5.0 (code and test files only, pure renames free, plus its 30-file limit). Consequence: R8 as the page says; the difference from house-rules is a recorded risk.
- **Q2** — How are `files` patterns read?
  - Owner: user. Blocking: yes.
  - **ANSWERED 2026-12-28 by the user: a fixed matcher (the recommendation).** Consequence: R3's acceptance and A6; `globToRegex` stays as it is in the 1.1.1 validator.
- **Q3** — If only generated files changed, is that `nothing-changed`? Owner: user. **ANSWERED 2026-12-28: yes (the recommendation).** Consequence: A2.
- **Q4** — How does a rename count toward the size? Owner: user. **ANSWERED 2026-12-28: only its edited lines (the recommendation).** Consequence: A1.
- **Q5** — A file that breaks several rules: one finding or one per rule? Owner: user. **ANSWERED 2026-12-28: every rule it breaks.** The recommendation was the most specific only. Consequence: A4, R9.
- **Q6** — May step `tests` change generated files? Owner: user. **ANSWERED 2026-12-28: no, refused as `not-a-test`.** The recommendation was to allow them. Consequence: A5, R4, R7.
- **Q7** — When nothing can be judged: throw, or return a finding? Owner: user. **ANSWERED 2026-12-28: throw (the recommendation).** Consequence: RI7.
- **Q8** — Files hidden by ignore rules: which rules are trusted? Owner: user. **ANSWERED 2026-12-28: only rules from `.gitignore` files that existed at the starting commit, and the person's global excludes (the recommendation).** Consequence: RI10, T17, T18.

### Requirement Classification

Single-agent mode, so `## Council Log` is left out. This part stays because the Think Exit Gate needs a classification for every active R and RI.

| Manifest ID | Question bucket | Evidence classes |
|---|---|---|
| R1, R2, R9, R12, RI7 | What does WP-R31d need from the check, and what does git really report? | repo, trial |
| R3, R4, R5, R6, RI6, RI8 | How are paths and patterns written in the config and the plan, and how does the existing matcher read them? | repo, trial |
| R7 | What may each step touch? | repo |
| R8, RI2, RI3 | What counts as a changed line, and what can hide one? | trial, repo |
| RI1, RI4 | Which git settings and variables change the answer? | trial |
| R10, R11, RI5, RI9 | Where do the tests run, and what can the repo add without a runtime dependency? | repo |
| RI10 | Which ignore rules can a builder add, and can git say which rule hid a path? | trial |

## Questions For User

**Q1 — How size is measured. BLOCKING. ANSWERED: spec as written.**

house-rules 0.5.0, whose limit this piece reads, counts only code and test files, leaves out docs, Markdown, lockfiles, images and pure renames, and also fails above 30 files (T6). The page counts every line except generated files, with no file limit.

- Recommendation was: match house-rules, so a package agentsmyth passes never fails house-rules' size check after Build.
- **Answer: spec as written.** agentsmyth is stricter on docs and has no file limit. Evidence: T6, T7, T8.

**Q2 — How `files` patterns are read. BLOCKING. ANSWERED: fixed matcher.**

The page names `globToRegex`. It is private to a validator and gets `?`, top-level `**/` and folder entries wrong (T5).

- **Answer, the recommendation: a fixed matcher** in `bin/lib/change.mjs` with the rules in A6. Evidence: T5.

**Q3–Q8 — choices first written as assumptions, then asked. ALL ANSWERED 2026-12-28.**

The draft brief resolved these as assumptions. On review the user asked about them, and each was put as its own question with a recommendation.

- Q3, generated-only change: `nothing-changed` (recommendation taken).
- Q4, renames in the size: edited lines only (recommendation taken).
- Q5, several rules broken by one file: **every rule reported** (recommendation was most specific only).
- Q6, generated files in step `tests`: **refused** (recommendation was allowed).
- Q7, nothing can be judged: throw (recommendation taken).
- Q8, hidden files: trust only the starting `.gitignore` files and the person's global excludes (recommendation taken). Evidence: T17, T18.

## Architecture Notes

- role: Architect
- decision: **one library module, no command.** `bin/lib/change.mjs` exports `checkChange`, following WP-R31l's `bin/lib/` layout. It reuses `resolveRoots` from `bin/lib/config.mjs`, `parseYaml` from `bin/lib/yaml.mjs` and `commandEnv` from `bin/lib/command.mjs`. Rejected: a CLI command (nothing asks for one, and WP-R31d calls it in-process).
- decision: **git, then the disk.** Names and line counts come from `git diff -z -M --no-color --no-ext-diff --name-status/--numstat <base>` and `git ls-files -z --others --exclude-standard`. Untracked lines and suspicious binaries are counted from the files themselves (RI2, RI3). Rejected: `git add -N` to make untracked files show in the diff, because it writes to the index of the run's copy, which the agent and later steps share.
- decision: **errors throw; findings return.** RI7 separates "the change broke a rule" from "nothing could be judged", so WP-R31d can count the first as a failed try and stop on the second.
- decision: **fixed matcher (Q2, user).** Rejected: copying `globToRegex`, bugs included (T5); exact paths only (a plan couldn't allow a file whose name the builder picks).
- decision: **size as the page says (Q1, user).** Rejected by the user: house-rules' measure.
- decision: **only starting ignore rules are trusted (Q8, user).** Ignored paths are listed with `--ignored --directory`, and `git check-ignore -v` names the rule behind each. A rule from a `.gitignore` that existed at `base`, or from the person's global excludes, keeps the path ignored; anything else makes it an untracked change. Rejected: git's normal rules (one line in `.git/info/exclude` hides any file, T17); reading only `.gitignore` files (a new `.gitignore` with `*` still hides itself, T17).
- constraint: zero runtime dependencies, Node ≥ 20, no `lib.mjs` (T10).
- tradeoff: ignored files are invisible (Risks). Seeing them would mean listing every ignored file in the copy, including `node_modules`, and judging each.
- assumption: A1–A12, as amended by Q3–Q8, must be kept by Plan or overturned with the user.
- downstream — Plan: one package (the page says so). Files: `bin/lib/change.mjs`, `test/run-change-tests.mjs`, `package.json` (script), `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `CHANGELOG.md`, `CLAUDE.md`, `docs/knowledge-map/repo-mental-map.md`. Each phase is gated on checks it can pass by itself (CL-3): the suite is wired into CI in the same phase that adds it.
- downstream — Build: write the failing tests first and record them failing (R11). Windows is first proven by CI.
- downstream — later pieces: WP-R31d calls `checkChange` after each step and treats a throw as "can't judge". WP-R31r reuses the size count for C13. WP-R31t retires `globToRegex` with the 1.1.1 validators.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words (verbatim, this turn): "Approved, move to plan"
- Edited after approval, 2026-12-29 (Build, Phase 6): the Requirements section's cross-reference "See `## Requirement Manifest`." was reworded to "See the Requirement Manifest below." so `check-artifacts` finds the manifest. Nothing else changed.
- Approved: 2026-12-29, after Q1–Q8 were answered. The approval covers the brief as amended for Q3–Q8 (A1, A2, A4, A5, R4, R7, R9, RI7 and the new RI10).

## Exit Gate

- [x] Every active R and RI has acceptance criteria: 12 R and 10 RI.
- [x] Blocking Q IDs appear in orchestration.blockers: Q1–Q8 were blocking until the user answered them on 2026-12-28; none remain.
- [x] User approved or waiver recorded: approved 2026-12-29, verbatim words in `## Checkpoint Approval`.
- [x] `skill_trigger_log` records all three mandated skills with decision and reason.
- [x] Every active R and RI has a Requirement Classification entry naming at least one evidence class.
- [x] Every Q carried a recommendation resting on non-`recall` evidence: Q1 on T6–T8, Q2 on T5, Q8 on T17–T18, Q3–Q7 on the page's cases (E4, E15) and T1. All are answered.
- [x] Single-agent mode recorded in frontmatter `council.mode`. `## Council Log` is left out, as the output schema says.
