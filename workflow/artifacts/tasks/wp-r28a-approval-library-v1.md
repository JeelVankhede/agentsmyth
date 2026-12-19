---
slug: wp-r28a-approval-library
version: 1
artifact: task
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - workflow/artifacts/briefs/wp-r28a-approval-library-v1.md
  - workflow/artifacts/plans/wp-r28a-approval-library-v1.md
orchestration:
  phase: build
  status: ready-for-next-phase
  next_phase: review
  blockers: []
  user_checkpoint: none
---

# WP-R28a shared approval library - Task

## Active Phase

- Phase: Phase 7 - Full verification
- Manifest IDs: RI1, RI2, RI4, RI5, RI6
- Exit gate: every command exits 0 with output recorded below.

## Plan Phases Overview

| Phase | Status | Manifest IDs |
|---|---|---|
| Phase 1 - Rule text and Node floor | done | R7, RI6 |
| Phase 2 - refuse, canonical bytes, record helpers | done | R1, R2, R5, R6, RI1 |
| Phase 3 - minisign2 parser and verifier | done | R3, R4, RI1, RI6 |
| Phase 4 - Official-binary fixtures | done | RI3, R3, R4 |
| Phase 5 - Test suite | done | R1, R2, R3, R4, R5, R6, RI3, RI6 |
| Phase 6 - Wiring and build | done | R7, RI2 |
| Phase 7 - Full verification | done | RI1, RI2, RI4, RI5, RI6 |

## Branch / Repo Status

| Moment | Branch | Status | Notes |
|---|---|---|---|
| Before edits | `feat/wp-r28a-approval-library` (from `release/2.0.0` @ `a334c2b`) | `?? workflow/artifacts/{briefs,plans,tasks}/wp-r28a-approval-library-v1.md` | Only this chain's own artifacts. The feature branch was created after the user flagged that work was about to start on `release/2.0.0` directly; no file had been edited yet. |

## Scope

- In scope: every file in the plan's Repo Impact Map.
- Out of scope: `bin/agentsmyth.mjs`, every `check-*.mjs`, adapters, `lib.mjs`, Notion (Ship).

## Changed Files

- `src/workflow/rules.md` — new `## Human Approval` section, rule `human-approval-only` with anchor — IDs: R7
- `src/workflow/validators/approval.mjs` (new) — refuse/formatRefusal, run-record hook, runtime probe + assertRuntime, minisign2 parsers, verify, canonicalBytes/artifactSha256, signature/council file names, councilSha256, record serialise/parse — IDs: R1, R2, R3, R4, R5, R6, RI1, RI6
- `test/run-approval-lib-tests.mjs` (new) — 85 checks, one per brief acceptance bullet; `APPROVAL_LIB` env seam for the hand mutation pass — IDs: R1–R7, RI3, RI6
- `test/fixtures/approval-lib/` (new) — official minisign 2.0.1 fixtures, README with provenance and regeneration commands, `.gitattributes` (`* -text`) — IDs: RI3, R3, R4
- `package.json` — engines `>=24.8.0`; script `approval-lib:test` — IDs: RI6, RI5
- `package-lock.json` — root engines `>=24.8.0`; `npm install --package-lock-only` also re-synced a pre-existing stale root `version` (1.0.1 → 1.1.1, matching package.json) — IDs: RI6
- `.github/workflows/ci.yml` — node-version 24; approval-lib:test step — IDs: RI6, RI5
- `.github/workflows/release.yml` — node-version 24; approval-lib:test in Verify; npm-11 pin comment rewritten — IDs: RI6, RI5
- `.github/workflows/site-deploy.yml` — node-version 24 — IDs: RI6
- `test/run-conformance-tests.mjs` — `approval.mjs` added to `NOT_A_CHECK` with reason — IDs: RI2, RI5
- `CHANGELOG.md` — `[Unreleased]` entry: Node floor (Breaking), rule (Added) — IDs: RI6, R7

## Implementation Log

- Phase 1: rule + Node floor + CI + changelog. Exit-gate grep returned no hits (exit 1); `human-approval-only` count 2.
- Phase 2–3: `approval.mjs`. Self-consistency gate: a Node-generated SLH-DSA key, minisign-shaped, verified; file and comment tampering → `bad-signature`.
- Phase 3 deviation found in Phase 4: minisign's `is_printable` allows TAB (source `minisign.c:86-99`); the official release's own trusted comment contains tabs. `isPrintable` was corrected to allow `\t`, and strict UTF-8 decoding added for byte input (a lenient decode would turn invalid UTF-8 into U+FFFD instead of rejecting it as minisign does).
- Phase 4: downloaded `minisign-2.0.1-macos.zip` + `.minisig2` to the scratchpad. **Verified with `approval.mjs` itself** against the published release key `U0ydTozIP3s57PgrY/1q9ZDA1h28+6Yg2Omth5KCXI18cSA/YcLZe3ks` → `ok: true`, key id `EC397B3FC88C4E9D`; one flipped byte → `bad-signature`. This confirmed the format, the `minisign` context and the SHA-256 prehash (brief A5) against the real thing before the binary was run. Asset sha256 `ee31659a…aea6`, binary sha256 `f0bf67c9…a4d8`, `minisign -v` → `minisign 2.0.1`. Fixtures generated; the binary verified every fixture; `approval.mjs` agreed on each. The three unencrypted test-only secret keys were moved out of the repo to the scratchpad, not committed (README documents regeneration).
- Phase 5: suite 85/85. Hand mutation pass (scratch copies via `APPROVAL_LIB`, never the tracked file): 42 mutants; first run 1 survivor (verify's public-key guard — no case called `verify` with an Ed25519 key); case `R4-ed25519-pub` added; rerun 42/42 killed.
- Phase 6: wiring + build. Bundle FILE block count 1; `human-approval-only` count 3 in `dist/workflow-bundle.md`.
- Review fix pass (review `workflow/artifacts/reviews/wp-r28a-approval-library-v1.md` F1–F4):
  - F1: canonicalisation moved to byte level via `latin1`, and indentation matched as `[ \t]`; `councilSha256` reads bytes.
  - F2: rules.md carve-out added for the `orchestration:` block.
  - F3: rule text is printed only for `human-approval-only`.
  - F4: per-kind field meanings documented above `formatRefusal`.
  - New checks: R5-invalid-utf8-distinct, R5-invalid-utf8-kept, R5-nbsp-not-indent, R6-council-byte-exact, R1-rule-text-scoped, R7-orchestration-carveout.
  - Hand pass now 46 mutants, adding lenient-utf8, indent-`\s`, council-lenient and rule-text-unscoped: 46/46 killed.
  - `validate` then flagged `check-scope-fence`: the plan's Phase 1 Touches said "three workflows" in prose. The plan now names the three paths, which were already listed in its Repo Impact Map.
- Phase 7: first full run surfaced `conformance:test` `shipped-neutrality` (tracker IDs `WP-R28`, `WP-R31` in `approval.mjs` comments) and, through it, `finding-closure` F1.2. Comments reworded; both green on rerun.

## Verification Items

| Manifest ID | Verification target | Expected result |
|---|---|---|
| R1 | refuse cases in `npm run approval-lib:test` | exit 3 / 2, prefixes and fields present |
| R2 | no-waiver cases | exit code unchanged by any option or env |
| R3 | parser cases on official 2.0.1 fixtures | parse ok; each malformed case and Ed25519 named |
| R4 | verify cases | official signature ok; every tamper case fails with a distinct reason |
| R5 | canonical-bytes cases | orchestration-only edit keeps the hash; CRLF = LF |
| R6 | record and council cases | round-trip; rejects; null when no sidecar |
| R7 | grep in src and dist | `human-approval-only` present in both |
| RI1 | package.json diff | no `dependencies` change |
| RI2 | bundle grep + consumer sweep | FILE block present; sweep passes |
| RI3 | fixtures README; suite with no minisign on PATH | passes |
| RI4 | cited wrapper lines | follow-up recorded for R28h |
| RI5 | full suites | all exit 0 |
| RI6 | grep gate, runtime-probe case | no Node 20 references; BLOCKED exit 2 on stubbed old runtime |

## Command Results

| Command | Area | Outcome | Notes |
|---|---|---|---|
| `npm run build` | bundle | pass | `build-bundle: ok` |
| `npm run validate` | contract | pass | `render-adapters: adapter shims are current` |
| `npm run violations:test` | contract | pass | `123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run conformance:test` | contract | pass | `57/57` (after the neutrality fix) |
| `npm run approval-lib:test` | new suite | pass | `85/85` before review; `91/91` after the F1–F4 fixes; `which minisign` → not found |
| `npm run finding-closure:test` | regression | pass | `53/53` |
| `npm run consumer-sweep:test` | bundle in consumer | pass | `10 passed, 0 failed` |
| every other `:test` script | regression | pass | tuning-merge 18/18, setup-checks 24/24, setup-refs 5/5, root-resolution 24/24, init-prepare-interop 61/61, upgrade-path 178 pass / 1 platform skip, path-containment 21/21, checkpoint-approval 13/13, setup-validator-definitions-root 3/3, commit-coverage 8/8, domain-placeholders 5/5, agents-md 33/33 |
| `git diff main -- package.json` | RI1 | pass | only `engines` and the new script; `dependencies` untouched |
| hand mutation pass (scratchpad `mutate.mjs`) | R1–R6 | pass | 42/42 killed before review; 46/46 after the fixes |
| full rerun after the fixes (build, validate, every `:test`) | regression | pass | all exit 0; validate passed after the plan Touches correction (scope-fence) |
| `npm run mutation:audit` after the fixes | regression | not re-run | The fixes touch only `approval.mjs` (not an audit target: no `errors.push(`), rules.md (prose) and the new suite (not in the audit's SUITES). The 0/248 result stands for every audited file, none of which changed. |
| `npm run mutation:audit` | regression | pass | `0/248 rules undefended`, `mutation-audit: ok`, exit 0. `approval.mjs` is not a target (no `errors.push(`); its defence is the hand pass above. The first attempt refused to run because conformance was red on the unmutated tree; rerun after the fix. |

## Dispatch Log

none

## Architecture Notes

- role: Senior Engineer
- decision: follows the plan's Architecture Notes. Deviations: TAB allowed and strict UTF-8 in trusted comments (matches minisign source); parser refuses content after line 3, stricter than minisign, which ignores it — the official binary never writes it.
- decision: test-only secret keys are not committed; fixtures carry public keys and signatures only.
- constraint: Node 24.11.0 locally; fixtures must come from a verified minisign 2.0.1 binary.
- tradeoff: none yet.
- downstream: RI4 — `agentsmyth check` (`bin/agentsmyth.mjs:322-338`) catches each validator failure and exits 1; `.githooks/pre-commit` sets `status=1` on any non-zero. Exit codes 2/3 still stop both, but the distinction is not propagated. Follow-up for WP-R28h, where gates first call `refuse`.
- downstream: Ship updates Notion (WP-R28 R1/R3/Formats/Verification, WP-R28a, WP-R28b overlap, WP-R28c pin, 2.0.0 plan Node floor) per the user.

## Blockers

none

## Phase Completion Log

| Phase | Status | Completed | Notes |
|---|---|---|---|
| Phase 1 | done | 2026-12-20 | exit gate grep clean |
| Phase 2 | done | 2026-12-20 | |
| Phase 3 | done | 2026-12-20 | printable rule corrected in Phase 4 |
| Phase 4 | done | 2026-12-20 | release asset verified by our verifier first |
| Phase 5 | done | 2026-12-20 | 85/85; 42/42 mutants killed |
| Phase 6 | done | 2026-12-20 | |
| Phase 7 | done | 2026-12-20 | all suites + audit green |
