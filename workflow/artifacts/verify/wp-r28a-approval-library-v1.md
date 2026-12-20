---
slug: wp-r28a-approval-library
version: 1
artifact: verify
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - workflow/artifacts/briefs/wp-r28a-approval-library-v1.md
  - workflow/artifacts/plans/wp-r28a-approval-library-v1.md
  - workflow/artifacts/tasks/wp-r28a-approval-library-v1.md
  - workflow/artifacts/reviews/wp-r28a-approval-library-v1.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R28a shared approval library - Verification

## Inputs

- Commit under test: `a08e309` on `feat/wp-r28a-approval-library` (4 commits on `release/2.0.0` @ `a334c2b`), clean working tree.
- Environment: macOS (darwin 25.5.0), Node v24.11.0, npm 11.6.1.
- Review: approved for Test after the F1–F4 fix pass. F5 was resolved by the user after Test (`brief-v1.council.md`, the behaviour already tested by R6-council-*).

## Automated Checks

| Command | Outcome | Evidence |
|---|---|---|
| `npm ci` | pass | exit 0 on HEAD; the lockfile with `>=24.8.0` installs cleanly |
| `npm run build` | pass | `build-bundle: ok`, `copied bin/prompts.mjs` |
| `npm run validate` | pass | exit 0; last line `render-adapters: adapter shims are current` |
| `npm run violations:test` | pass | `123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run conformance:test` | pass | `57/57 conformance checks passed` |
| `npm run approval-lib:test` | pass | `91/91 approval-library checks passed`; `minisign` not on PATH |
| `npm run consumer-sweep:test` | pass | `consumer-sweep: 10 passed, 0 failed` |
| `npm run finding-closure:test` | pass | `53/53 finding-closure clauses verified` |
| other `:test` scripts | pass | tuning-merge 18/18, setup-checks 24/24, setup-refs 5/5, root-resolution 24/24, init-prepare-interop 61/61, upgrade-path 178 passed / 0 failed / 1 platform skip, path-containment 21/21, checkpoint-approval 13/13, setup-validator-definitions-root 3/3, commit-coverage 8/8, domain-placeholders 5/5, agents-md 33/33 |
| hand mutation pass (`mutate.mjs`, scratch copies via `APPROVAL_LIB`) | pass | `46 mutants, 0 survived` on HEAD |
| `npm run mutation:audit` | pass (Build) | `0/248 rules undefended`, `mutation-audit: ok`. Not re-run: no audited file changed afterwards (see Skipped Checks) |
| release-asset verification with the committed library | pass | `verify(<minisign release key>, minisign-2.0.1-macos.zip, .minisig2)` → `true EC397B3FC88C4E9D` |
| clone with `core.autocrlf=true`, then the suite | pass | `git ls-files --eol`: fixtures `i/lf w/lf attr/-text`, ordinary files `w/crlf`; suite `91/91` |

## Manifest Coverage

| Manifest ID | How Verified | Evidence | Result | Notes |
|---|---|---|---|---|
| R1 | command | `approval-lib:test` R1-* (child-process exit 3/2, prefixes, fields, rule-text scoping, run-record hook, shallow-clone BLOCKED) | pass | |
| R2 | command | R2-no-waiver-stop/blocked, R2-bad-kind, R2-single-exit-path | pass | |
| R3 | command | R3-* on official 2.0.1 fixtures: parse, every malformed case named, tab allowed, invalid UTF-8 refused, Ed25519 key / ED / Ed refused | pass | |
| R4 | command | R4-* official verify; file/comment/key/key-id/context tamper each fail; release asset verifies | pass | |
| R5 | command | R5-* incl. invalid-UTF-8 distinctness, 0xA0, CRLF/LF, BOM, last key, nested, prefix key, no frontmatter, unclosed | pass | Review F1 regression covered |
| R6 | command | R6-* council hash present/absent/CRLF/byte-exact, `.minisig2` name, record round-trip and rejects, over-length refused | pass | sidecar name confirmed by the user (F5) |
| R7 | command / generated-output | R7-rule-present, R7-orchestration-carveout; `grep -c human-approval-only dist/workflow-bundle.md` → 4 | pass | |
| RI1 | source | `package.json` diff vs `a334c2b`: `engines` and one script only; `dependencies` unchanged | pass | |
| RI2 | generated-output / command | `grep -c 'FILE: workflow/validators/approval.mjs' dist/workflow-bundle.md` → 1; consumer-sweep 10/10 | pass | |
| RI3 | command / source | fixtures README with provenance; suite passes with no minisign on PATH and in an autocrlf clone | pass | |
| RI4 | review | `bin/agentsmyth.mjs:322-338` and `.githooks/pre-commit` collapse to exit 1 but still stop; follow-up for WP-R28h in the task artifact | pass | not changed here, by plan |
| RI5 | command | every row above | pass | |
| RI6 | command / source | RI6-engines, RI6-unsupported-runtime, RI6-assert-blocked; `git grep` for Node 20 pins clean; workflows on '24' | pass | CI run on Node 24 is evidenced at Ship |

## Manual QA

| Scenario | Environment | Steps | Expected | Observed | Outcome | Evidence |
|---|---|---|---|---|---|---|
| Windows-style line endings | macOS, git with `core.autocrlf=true` | clone HEAD with autocrlf, inspect `ls-files --eol`, run the suite | fixtures stay LF; suite passes | fixtures `w/lf attr/-text`; tests file `w/crlf`; `91/91` | pass | command output this session |
| Real-world signature | macOS | verify the official minisign 2.0.1 release asset with the committed library | ok, key id `EC397B3FC88C4E9D` | `true EC397B3FC88C4E9D` | pass | command output this session |

## Generated Output Evidence

`npm run build` on HEAD left `git status --short` empty (`dist/` is gitignored, and no tracked generated file drifted). `dist/workflow-bundle.md` carries the `approval.mjs` FILE block (1) and `human-approval-only` (4 occurrences).

## Findings

none

## Skipped Checks

| Check | Why Skipped | Risk | Owner | Blocks Ship | Manifest IDs |
|---|---|---|---|---|---|
| `npm run mutation:audit` re-run after the review fixes | No audited file changed after the 0/248 run. The audit targets only `src/workflow/validators/*.mjs` containing `errors.push(` (not `approval.mjs`), and its SUITES list does not include the new suite. | low | agent | no | RI5 |
| CI on Node 24 (GitHub Actions) | Needs a push, which waits for the user's approval at Ship | medium — an unrelated suite or the docs build could behave differently on the runner | user / agent at Ship | yes, until the PR's CI is green | RI6, RI5 |
| Native Windows and Linux runs | No such environment here. The autocrlf clone covers the line-ending risk; Linux is covered by CI (ubuntu-latest) at Ship | low | agent at Ship (Linux via CI) | no | RI3, R5 |
| Node 24.8.0 exactly (the floor) | Only 24.11.0 is installed. The floor comes from the Node 24 changelog (SLH-DSA support landed in 24.8.0, #59537), and the runtime probe guards it | low | agent | no | RI6 |

## Architecture Notes

- role: Senior QA
- decision: the hand mutation pass is the evidence of test strength for `approval.mjs`, because the repo audit cannot target it by design. It ran on scratch copies, never on the tracked file.
- decision: the autocrlf clone stands in for Windows; that is the specific risk (`-text` fixtures and signed bytes) a native Windows run would test.
- constraint: CI evidence needs a push, so it is deferred to Ship and blocks it until green.
- downstream: Ship pushes the branch with the user's approval, opens a PR into `release/2.0.0`, confirms CI on Node 24, and updates Notion as the user asked.

## Sign-Off

- Verifier: Claude (agent), single-agent Test
- Date: 2026-12-20
- Recommendation: ship
