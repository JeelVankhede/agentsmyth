---
slug: wp-r31m-change-checks
version: 1
artifact: plan
status: ready-for-next-phase
created: 2026-12-29
updated: 2026-12-29
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10]
upstream:
  - workflow/artifacts/briefs/wp-r31m-change-checks-v1.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
skill_trigger_log:
  - skill: domain.interface-contract-designer
    decision: ran
    reason: "Trigger path~contract_globs is TRUE: bin/** is in this repo's contract_globs and every build phase touches bin/lib/change.mjs. Ran: the library contract (checkChange's arguments, the finding shape, the code order, throw-on-can't-judge) is fixed in Approach, and each phase's exit gate tests it."
  - skill: domain.data-schema-designer
    decision: skipped
    reason: "Trigger path~schema_globs is FALSE: no planned touch matches **/schemas/**, **/schema/**, **/migrations/**, **/models/** or *.sql. repo-profile.yaml and standards.yml are read, not changed, and their shapes are recorded in brief T9."
  - skill: domain.system-design-advisor
    decision: ran
    reason: "Trigger complexity_score >= 60 is TRUE: files_touched 9 gives 27, ri_count 10 gives 24 (cap), new_surface 10, standard 6, touches_contract 0 (repo-profile public_contracts is empty), total 67. Ran: change.mjs reuses resolveRoots (config.mjs), parseYaml (yaml.mjs) and commandEnv (command.mjs) from WP-R31l rather than adding copies, and imports nothing from lib.mjs or the validators."
  - skill: domain.ui-ux-designer
    decision: skipped
    reason: "Trigger path~ui_globs is FALSE: no planned touch matches **/components/**, *.css, site/** or the other ui_globs. There is no user-facing output; finding messages are fixed by brief A3."
  - skill: domain.clean-code-architect
    decision: ran
    reason: "Trigger complexity_score >= 50 is TRUE (67). Ran: change.mjs is split into small pure parts (matcher, settings reader, change lister, rules, size) so each phase's gate tests one part, and the git-calling parts take dir and base only."
  - skill: domain.quality-gates-validator
    decision: ran
    reason: "Trigger task_class != trivial is TRUE (standard). Ran: the Verification Plan names a command for every R and RI. Tests are written and wired first (Phase 1), so R11's failed-before evidence is real, and every phase gate is a named test group that the phase's own work can pass (CL-3)."
  - skill: domain.performance-optimizer
    decision: ran
    reason: "Trigger complexity_score >= 60 is TRUE (67); path~hotpath_globs is FALSE (lib.mjs and bin/agentsmyth.mjs are not touched). Ran: cost is a fixed number of git calls (diff name-status, diff numstat, two ls-files, one ls-tree, one check-ignore for ignored paths, collapsed by --directory) plus reading new untracked files whole (brief A9). One extra git diff --no-index per file git calls binary but whose content is text (RI3). None needs more work."
---

# WP-R31m — Change checks: files, protected files, size - Plan

## Summary

Build `checkChange` in `bin/lib/change.mjs` as one package in six phases. Phase 1 writes the whole suite against a stub, wires `change:test` into `package.json`, `ci.yml` and `release.yml` in the same step (CL-3: the conformance check `r22-every-suite-runs-in-ci` stays green), and records the tests failing. Phases 2–4 make the suite pass one part at a time: patterns and settings, what changed, then the rules and the size. Phase 5 updates the docs. Phase 6 records the before and after evidence.

## Inputs

- Approved brief: `workflow/artifacts/briefs/wp-r31m-change-checks-v1.md` (approved 2026-12-29, "Approved, move to plan", committed `bf149ce`).
- Entry gate: `agentsmyth check --phase plan --slug wp-r31m-change-checks` exited 0 this session.
- `workflow/config/repo-profile.yaml`: single-repository, `paths.protected` is `.git/**`, `.env*` and `**/*secret*`, none touched. `tuning.skill_scoring.path_glob_categories` read for the triggers above.
- `workflow/config/verification.yaml`: required commands `npm run validate` and `npm run violations:test`. CLAUDE.md adds `conformance:test`, `verify:test` and `npm run build`.
- `test/run-conformance-tests.mjs` `r22-every-suite-runs-in-ci`: every `:test` script must appear in `ci.yml` and in `release.yml`. `test/run-finding-closure-probes.mjs` F1.2 runs the conformance suite, so it fails whenever r22 does. This is why Phase 1 wires the suite in.
- Curated learning CL-3 (2026-12-28): gate each phase on checks it can pass alone; wire a new suite into CI in the phase that adds it.

## Requirement Coverage

| Manifest ID | Covered by phases | Notes |
|---|---|---|
| R1 | Phase 3 | `checkChange` signature, compares with `base`, E6 |
| R2 | Phase 3 | Changed files: diff plus untracked, renames as both names |
| R3 | Phase 2 | Fixed matcher (Q2) |
| R4 | Phase 4 | Generated files: build only, not counted (Q6) |
| R5 | Phase 4 | Protected files |
| R6 | Phase 2 | Test-file rule |
| R7 | Phase 4 | Step rules |
| R8 | Phase 4 | Size and limit |
| R9 | Phase 4 | Finding shape, order, every rule per file (Q5) |
| R10 | Phase 1 | Suite, `change:test`, CI and release wiring |
| R11 | Phase 6 | Failed-before and passes-after evidence |
| R12 | Phase 4 | No input from agent-written records |
| RI1 | Phase 3 | git output independent of user config |
| RI2 | Phase 4 | Untracked lines counted |
| RI3 | Phase 4 | Binary by content, recount outside the repo |
| RI4 | Phase 3 | Hook variables stripped |
| RI5 | Phase 1 | No dependency, no `lib.mjs` import (static checks in the suite) |
| RI6 | Phase 2 | Settings read by key with shape checks |
| RI7 | Phase 3 | Throws when nothing can be judged (Q7) |
| RI8 | Phase 2 | `/` paths on every system |
| RI9 | Phase 5 | CLAUDE.md, mental map, CHANGELOG |
| RI10 | Phase 3 | Only starting ignore rules trusted (Q8) |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | Brief T1 (`-M` prints `R100 old new` and counts a pure move as `0 0`); user decision Q4. |
| A2 | evidence-backed | User decision Q3. |
| A3 | evidence-backed | Copy approved with the brief on 2026-12-29. Written into the tests byte for byte. |
| A4 | evidence-backed | User decision Q5 (every rule a file breaks). |
| A5 | evidence-backed | User decision Q6 (generated files refused in step `tests`). |
| A6 | evidence-backed | User decision Q2; brief T5 shows each rule `globToRegex` gets wrong, and the tests cover each. |
| A7 | evidence-backed | Brief T9: `generated_outputs` items are `{path, source, regeneration_command}`; setup's config map calls them directories. |
| A8 | evidence-backed | Brief T1: with `-M`, a deletion is `D old`; the rename row carries the old name. |
| A9 | evidence-backed | house-rules 0.5.0 counts untracked lines the same way (NUL means binary; a last line without a newline counts), read this session in its `src/checks.mjs`. |
| A10 | evidence-backed | Brief T7: house-rules reads `RC-001` as an alias of `CORE-REVIEW-001` in `override`. |
| A11 | evidence-backed | Brief T13: `chmod +x` shows `M` with `0 0`. |
| A12 | evidence-backed | `ci.yml` lines 96–116: the `verify` job runs on ubuntu, macos and windows with Node 20. r22 requires `release.yml` too. |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `test/run-change-tests.mjs` | new | R10, RI5 | The whole suite, written first; scratch repos made at run time |
| `bin/lib/change.mjs` | new | R1–R9, R12, RI1–RI4, RI6–RI8, RI10 | A stub in Phase 1, finished in Phase 4 |
| `package.json` | edit | R10 | `change:test` script only |
| `.github/workflows/ci.yml` | edit | R10 | One step in the `verify` job |
| `.github/workflows/release.yml` | edit | R10 | One line in Verify |
| `CLAUDE.md` | edit | RI9 | Finish-checklist line, fast-map row mentions `change.mjs` |
| `docs/knowledge-map/repo-mental-map.md` | edit | RI9 | Key Paths row, verify commands |
| `CHANGELOG.md` | edit | RI9 | `[2.0.0]` Added: `checkChange` |
| `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md` | new | R10, R11 | Build's task record with before/after output |

No file under `src/workflow/`, `src/setup/` or `src/adapters/` changes, so no rebuild is needed for this work. `npm run build` still runs in Phase 6 to prove nothing generated drifted.

## Source-of-Truth Strategy

- Read only. Notion supplied the requirements; the approved brief governs.
- No Notion write in this chain unless the user asks. The WP-R31m page differs from the brief on Q2 (the matcher), Q5, Q6 and Q8, and is silent on Q3, Q4 and Q7. Reflect records a follow-up to update the page, as WP-R31l's chain did.

## Approach

- **Tests first, wired first.** Phase 1 writes every test the brief names into `test/run-change-tests.mjs`, against a stub `checkChange` that returns `[]`, and wires `change:test` into CI and release in the same phase. Each test name starts with its group (`match-`, `testfile-`, `config-`, `list-`, `ignore-`, `env-`, `error-`, `rule-`, `size-`, `order-`, `static-`), and each later phase's gate is "every test in these groups passes".
- **Parts of `change.mjs`, each testable alone:**
  - `matchPath(pattern, path)` and `isTestFile(path, testRoots)`: pure.
  - `readSettings(dir)` → `{ protectedPatterns, generated, testRoots, limit }`: reads `repo-profile.yaml` (found by `resolveRoots`) and `standards.yml` (git top level) with `parseYaml`, checks shapes, throws on a wrong one (RI6).
  - `listChanges(dir, base)` → `[{ path, status: 'A'|'M'|'D', from?, added, removed }]`: git with `-z --no-color --no-ext-diff -M`, the environment from `commandEnv`, untracked files filtered by trusted ignore rules (RI10), lines counted per RI2/RI3.
  - `checkChange({ dir, base, files, step })`: validates its arguments (RI7), then applies the rules and the size to `listChanges`' result.
- **Contract** (fixed here for WP-R31d and WP-R31r): `checkChange` returns `[]` or findings `{ code, file, message }`, with `too-big` as `{ code, message, lines, limit }`. Order: `nothing-changed`, `outside-plan`, `protected`, `test-changed`, `not-a-test`, `too-big`, then by path. It throws an `Error` when nothing can be judged.
- **Reuse, not copies.** `resolveRoots` (`bin/lib/config.mjs`), `parseYaml` (`bin/lib/yaml.mjs`) and `commandEnv` (`bin/lib/command.mjs`) from WP-R31l. No sixth root-resolution copy.

## Phases

### Phase 1 - Tests first, wired in

- **Manifest IDs:** R10, RI5
- Touches: `test/run-change-tests.mjs`, `bin/lib/change.mjs`, `package.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md`
- Work: write the suite with every acceptance test of R1–R9, R12 and RI1–RI10, named by group. Each test makes its own scratch repo under the OS temp folder, with a fixed identity and `commit.gpgsign=false`, and removes it afterwards. Add the stub `bin/lib/change.mjs` exporting a `checkChange` that returns `[]`. Add `"change:test": "node test/run-change-tests.mjs"`, a `Run change tests` step after `Run verify tests` in `ci.yml`'s `verify` job, and `npm run change:test` after `npm run verify:test` in `release.yml`. Run the suite and record its output in the task artifact.
- **Exit gate:**
  - `npm run change:test` exits non-zero, and its output, recorded in the task artifact, shows the C2, E4, E5 and E6 tests failing.
  - The `static-` group passes: no `bin/lib/change.mjs` import of `lib.mjs` or a validator, no read of `workflow/artifacts/`, and no `dependencies` key in `package.json`.
  - `npm run conformance:test` and `npm run finding-closure:test` exit 0.
  - `npm run validate` exits 0.

### Phase 2 - Patterns and settings

- **Manifest IDs:** R3, R6, RI6, RI8
- Touches: `bin/lib/change.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md`
- Work: `matchPath` with brief A6's rules, `isTestFile` with R6's defaults and `test_roots`, and `readSettings` with RI6's shape checks and missing-file defaults. Patterns and paths use `/` (RI8).
- **Exit gate:** every `match-`, `testfile-` and `config-` test passes. `npm run validate` exits 0.

### Phase 3 - What changed

- **Manifest IDs:** R1, R2, RI1, RI4, RI7, RI10
- Touches: `bin/lib/change.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md`
- Work: `listChanges` with git output that ignores user config (RI1), hook variables stripped (RI4), untracked files kept unless a trusted rule hides them (RI10), and both names for a rename (R2). `checkChange` checks its arguments and throws per RI7.
- **Exit gate:** every `list-`, `ignore-`, `env-` and `error-` test passes, including the same file list with the change uncommitted, staged and committed (E6) and with `diff.renames=false`. `npm run validate` exits 0.

### Phase 4 - Rules and size

- **Manifest IDs:** R4, R5, R7, R8, R9, R12, RI2, RI3
- Touches: `bin/lib/change.mjs`, `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md`
- Work: the six findings with A3's messages, every rule a file breaks (Q5), generated files allowed in `build` only (Q6), protected files in both steps, step rules, the size over non-generated files with untracked lines (RI2) and the content-based binary recount (RI3), the limit from `standards.yml` with the `RC-001` alias, and the order.
- **Exit gate:** `npm run change:test` exits 0 with every test passing. `npm run validate` exits 0.

### Phase 5 - Docs

- **Manifest IDs:** RI9
- Touches: `CLAUDE.md`, `docs/knowledge-map/repo-mental-map.md`, `CHANGELOG.md`, `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md`
- Work: a finish-checklist line for `change:test` and `change.mjs` in the fast-map row of `CLAUDE.md`; a Key Paths row and the command in the mental map; `checkChange` under Added in CHANGELOG's `[2.0.0]` entry, with the known limit on ignored files.
- **Exit gate:** `grep -n "change:test" CLAUDE.md docs/knowledge-map/repo-mental-map.md .github/workflows/ci.yml .github/workflows/release.yml` shows each file, and `grep -n "checkChange" CHANGELOG.md` shows the entry. `npm run validate` and `npm run conformance:test` exit 0.

### Phase 6 - Evidence and close-out

- **Manifest IDs:** R11
- Touches: `workflow/artifacts/tasks/wp-r31m-change-checks-v1.md`
- Work: rerun everything and record it next to Phase 1's failing output.
- **Exit gate:**
  - The task artifact holds, for each of C2, E4, E5 and E6, Phase 1's failing output and the passing output now.
  - `npm run build` leaves `git status` clean.
  - `npm run validate`, every `:test` suite in `package.json` and `node bin/cli.mjs verify` exit 0.
  - `package.json` has no `dependencies` key.

## Dependency Order

1 → 2 → 3 → 4 → 5 → 6, strictly in that order.

- Phase 1 first, because R11 needs the tests to fail before the code exists, and wiring the suite in at once keeps conformance green throughout.
- Phase 2 before 3 and 4, because the change lister and the rules read the settings and use the matcher.
- Phase 3 before 4, because the rules work on `listChanges`' result.
- Phase 5 after 4, so the docs describe what exists.
- Phase 6 last, because it is the evidence.

## Branch Strategy

- Branch `feat/wp-r31m-change-checks`, from `origin/release/2.0.0` at `9ea31b4`. It carries `1c71fc9` (the WP-R31l closeout, at the user's request) and the brief `bf149ce`.
- One commit per phase, its message naming the phase's manifest IDs. Commit only when the user asks (CLAUDE.md rule 8).
- The pull request goes to `release/2.0.0`, never `main`, and only when the user asks (Ship). The closeout commit will be part of it.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| `git check-ignore -v` or `--directory` behaves differently on Windows or an older git | medium | medium | The `ignore-` tests run on all three systems in CI. The trial used git from Homebrew; CI images carry their own. | Build, Ship | RI10 |
| CRLF line endings change line counts on Windows | medium | low | Tests write files with `\n` and set `core.autocrlf=false` in their scratch repos. Line counting follows git's own count either way. | Build | R8, RI2 |
| The `--no-index` recount (RI3) reads a user's attribute or diff config | low | medium | It runs in a temp folder outside the repo with `core.attributesFile` switched off and `--no-ext-diff`. The `-diff` attribute test proves it. | Build | RI3 |
| The person's global excludes hide a file a builder made | low | low | Accepted (Q8): the agent's sandbox can't write outside the run's copy, and ignored files are never committed. Recorded in CHANGELOG. | Build | RI10 |
| Large untracked files slow the check | low | low | Read once each, no cap (A9). A huge new file is what the size limit is for. | Build | RI2 |
| A test leaves a scratch repo behind | medium | low | Each test cleans up in `finally`, as `verify:test` does since WP-R31l's F6. | Build | R10 |

## Verification Plan

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | `npm run change:test` (`list-` E6 tests: uncommitted, staged, committed) | Build | Phase 3 gate |
| R2 | `npm run change:test` (`list-` A, M, D, rename, untracked, ignored, `diff.renames` variants) | Build | Phase 3 gate |
| R3 | `npm run change:test` (`match-` group) | Build | Phase 2 gate |
| R4 | `npm run change:test` (`rule-` E4 tests, both steps) | Build | Phase 4 gate |
| R5 | `npm run change:test` (`rule-` C2 protected tests) | Build | Phase 4 gate |
| R6 | `npm run change:test` (`testfile-` group) | Build | Phase 2 gate |
| R7 | `npm run change:test` (`rule-` C2/E5 step tests) | Build | Phase 4 gate |
| R8 | `npm run change:test` (`size-` 800/801, `standards.yml` 500/501, `RC-001`) | Build | Phase 4 gate |
| R9 | `npm run change:test` (`order-` group) | Build | Phase 4 gate |
| R10 | Suite exists, runs, wired in `ci.yml` and `release.yml`; `npm run conformance:test` | Build | Phase 1 gate; the three-system run is Ship's |
| R11 | Task artifact with Phase 1 failing and Phase 6 passing output for C2, E4, E5, E6 | Build | Phase 6 gate; Review re-reads it |
| R12 | `npm run change:test` (`static-` no read of `workflow/artifacts/`) | Build | Phase 1 test, Phase 4 behaviour |
| RI1 | `npm run change:test` (`list-` tests under hostile git config) | Build | Phase 3 gate |
| RI2 | `npm run change:test` (`size-` untracked 900 and 3 lines) | Build | Phase 4 gate |
| RI3 | `npm run change:test` (`size-` `-diff` attribute; real binary) | Build | Phase 4 gate |
| RI4 | `npm run change:test` (`env-` `GIT_DIR`/`GIT_INDEX_FILE`) | Build | Phase 3 gate |
| RI5 | `npm run change:test` (`static-` group); `npm ls --omit=dev --all` | Build | Phase 1 gate |
| RI6 | `npm run change:test` (`config-` group) | Build | Phase 2 gate |
| RI7 | `npm run change:test` (`error-` group) | Build | Phase 3 gate |
| RI8 | `npm run change:test` on Windows CI | Ship | Build runs it on macOS; Windows is proven by the PR's CI |
| RI9 | `grep` per Phase 5's gate | Build | Phase 5 gate |
| RI10 | `npm run change:test` (`ignore-` group) | Build | Phase 3 gate; Windows by CI at Ship |

Repo-wide, before Ship: `npm run validate`, `npm run violations:test`, `npm run conformance:test`, `npm run verify:test`, `npm run change:test`, `npm run build`, and `node bin/cli.mjs verify` on this repo.

## Architecture Notes

- role: Principal Engineer
- decision: **wire the suite in Phase 1 (CL-3).** `r22-every-suite-runs-in-ci` fails the moment a `:test` script exists without its CI and release lines, and F1.2 fails with it. WP-R31l added the suite in Phase 1 and wired it in Phase 7, and both checks were red for six phases. Rejected: wiring in the docs phase.
- decision: **a stub returning `[]`, not one that throws.** A throwing stub would make every `error-` test pass before any code exists. With `[]`, C2, E4, E5 and E6 fail as R11 requires. Tests that expect `[]` (for example a file ignored by a starting rule) pass against the stub; the task record says which.
- decision: **one module, small exported parts.** `matchPath`, `isTestFile`, `readSettings` and `listChanges` are exported for the tests and for WP-R31r, which reuses the size count. `checkChange` is the contract.
- decision: **reuse WP-R31l's modules.** `resolveRoots`, `parseYaml` and `commandEnv` already handle polyrepo roots, YAML 1.2 and hook variables. Rejected: copies, which would add a sixth root-resolution copy to the drift test.
- constraint: no runtime dependency, Node ≥ 20, no `lib.mjs` (brief T10, RI5).
- constraint: Build can't run CI. RI8 and the Windows half of RI10 are owned by Ship and need the PR's `verify` job green on all three systems.
- tradeoff: strict sequencing over speed, so each gate is one part's before and after.
- downstream — Review: check that every finding comes from git, disk or config (R12); that each git call carries `-z --no-color --no-ext-diff -M` (RI1); and the ignore-rule trust logic against T17–T18.
- downstream — Ship: PR to `release/2.0.0` only when asked; cite the green `verify` job on three systems.
- downstream — Reflect: follow-up to update the Notion WP-R31m page for Q2, Q3–Q8.

## Open Questions

None. Every assumption is evidence-backed, and the eight product decisions (Q1–Q8) were settled at Think.

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words (verbatim, this turn): "Plan is approved"
- Approved: 2026-12-29, after the six phases, the Phase 1 wiring (CL-3) and the Ship-owned Windows proof were presented to the user.

## Exit Gate

- [x] Every active R and RI mapped to a phase: 12 R and 10 RI, each in exactly one phase's Manifest IDs line.
- [x] Every phase has a binary exit gate.
- [x] Verification plan covers every R and RI.
- [x] Assumptions Verified has a row for each of A1–A12.
- [x] User approved or waiver recorded: approved 2026-12-29, verbatim words in `## Checkpoint Approval`.
