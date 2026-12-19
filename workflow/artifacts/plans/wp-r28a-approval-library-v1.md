---
slug: wp-r28a-approval-library
version: 1
artifact: plan
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - workflow/artifacts/briefs/wp-r28a-approval-library-v1.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
---

# WP-R28a shared approval library - Plan

## Summary

Add one new module, `src/workflow/validators/approval.mjs`, with these exports:

- `refuse` (STOP exits 3, BLOCKED exits 2)
- a minisign2 (SLH-DSA-SHA2-128s) public-key and signature parser
- a verifier built on Node's native crypto
- canonical artifact bytes and hashes
- helpers for the trusted-comment record

Alongside the module:

- Add the human-only approval rule to `rules.md`.
- Raise the Node floor to `>=24.8.0`, with CI moved to Node 24.
- Add one test suite with fixtures made by the official minisign 2.0.1 binary.
- Make no changes to any gate.

## Inputs

- Approved brief: `workflow/artifacts/briefs/wp-r28a-approval-library-v1.md` (brief-review approved: "Yes, update notion where needed during ship").
- Notion WP-R28a and WP-R28 (linked from the brief).
- minisign 2.0.1 source in the session scratchpad (`minisign-2.0.1/src/minisign.{h,c}`, `slh-dsa.h`).
- Planning trials, this session, on Node 24.11.0:
  - Node's SPKI DER for an `slh-dsa-sha2-128s` key is the 18-byte prefix `3030300b0609608648016503040314032100` followed by the 32 raw bytes. The OID is 2.16.840.1.101.3.4.3.**20**. Node 24.8.0's own `crypto.md` table says `.22`, which is the doc error Node #60681 later fixed. So the prefix is taken from the trial, not the doc.
  - A raw key re-wrapped with that prefix imports, and verifies a signature made with `context: 'minisign'`. Without the context, verification fails.
  - Verify cost: 0.15 ms per signature, so the brief's cost risk is retired.

## Requirement Coverage

| Manifest ID | Covered by phases | Notes |
|---|---|---|
| R1 | 2, 5 | `refuse` + child-process tests |
| R2 | 2, 5 | no-waiver tests + source review |
| R3 | 3, 4, 5 | parser; Ed25519 rejection fixtures |
| R4 | 3, 4, 5 | verifier; context and key-id checks |
| R5 | 2, 5 | canonical bytes |
| R6 | 2, 5 | council hash, `.minisig2` name, record helpers |
| R7 | 1, 6 | rules.md rule + bundle check |
| RI1 | 2, 3, 7 | no `dependencies` change |
| RI2 | 6, 7 | bundle FILE block, consumer sweep |
| RI3 | 4 | fixtures + README |
| RI4 | 7 | wrapper behaviour cited; follow-up recorded |
| RI5 | 7 | full suite run |
| RI6 | 1, 3, 7 | engines, lockfile, CI, capability BLOCKED, changelog |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | `src/workflow/rules.md` `## Approval` (:26-57) talks only about the `## Checkpoint Approval` section and names no `approve` command, so a rule about commands that don't exist yet can't contradict it. |
| A2 | evidence-backed | WP-R28 › Formats lists the trusted-comment fields and says the record "carries a JSON record with a format version"; R6 uses exactly those plus `version`. |
| A3 | evidence-backed | WP-R28a Requirements: "When a run record exists (WP-R31b) the same text is written to it; until then, stderr only." |
| A4 | evidence-backed | Decided here: new module `approval.mjs` (see Architecture Notes). |
| A5 | evidence-backed | minisign-2.0.1 `src/slh-dsa.h:712-718`: `slhdsa_sha256_final_words` calls `slhdsa_sha256_final` and copies `words*4` bytes. `minisign.c:183` passes 8 words, so the full standard 32-byte digest. Phase 4's first fixture check confirms it end to end. |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `src/workflow/validators/approval.mjs` | new | R1–R6, RI1, RI6 | Pure module: imports only `node:crypto`, `node:fs`. Does **not** import `lib.mjs`, whose module-level repo-root resolution and `definitions_root` guard can `process.exit(1)` on import. |
| `src/workflow/rules.md` | edit | R7 | New `## Human Approval` section with the rule text and a stable anchor id `human-approval-only`. |
| `test/run-approval-lib-tests.mjs` | new | R1–R6, RI3, RI6 | Zero-dep runner in the style of the existing `run-*.mjs` suites. |
| `test/fixtures/approval-lib/` | new | RI3 | `minisign2.pub`, test-only secret key, signed sample artifacts with `.minisig2`, an Ed25519 `-E` pair + `.minisig` for rejection, `README.md`. |
| `package.json` | edit | RI6 | `engines.node` `>=24.8.0`; script `approval-lib:test`. |
| `package-lock.json` | edit | RI6 | Root `engines` synced (via `npm install --package-lock-only`). |
| `.github/workflows/ci.yml` | edit | RI6, RI5 | `node-version: '24'`; add an `npm run approval-lib:test` step. |
| `.github/workflows/release.yml` | edit | RI6, RI5 | `node-version: '24'`; add the test step; rewrite the npm-11 comment. Node 24 bundles npm 11, so the explicit `npm@11` pin is kept for now as a harmless guarantee and the comment says why. |
| `.github/workflows/site-deploy.yml` | edit | RI6 | `node-version: '24'`. |
| `test/run-conformance-tests.mjs` | edit | RI2, RI5 | Add `approval.mjs` to `NOT_A_CHECK`. It's a library, not a check, and the `every-validator-wired` check would otherwise flag it. |
| `CHANGELOG.md` | edit | RI6 | New `## [Unreleased]` (2.0.0) entry: the Node `>=24.8.0` breaking change + the library. |
| `dist/workflow-bundle.md`, `workflow/schemas/` | generated | RI2, R7 | `npm run build`. |

Not touched: `bin/agentsmyth.mjs`, every `check-*.mjs`, the adapters, `lib.mjs`.

## Source-of-Truth Strategy

Notion is read-only during Build. Per the user ("update notion where needed during ship"), Ship applies the spec updates listed in the brief's Architecture Notes → downstream, and WP-R28a's status. Until then the brief is the working source for the SLH-DSA deviation.

## Approach

**`refuse`**
- Builds the message, writes it to stderr in one write, calls the R31b hook (a no-op for now), then `process.exit(kind === 'stop' ? 3 : 2)`.
- It reads only the six named fields. An unknown `kind` throws a programmer error (exit 1), so a typo can never become a silent pass.
- STOP text:

  ```
  STOP: human approval bypass detected
  Rule: rules.md#human-approval-only — <rule text>
  Subject: <file or command>
  Expected: <…>   (only when given)
  Actual: <…>     (only when given)
  Stop this phase now. Report this message to the user verbatim. Do not retry, work around, or re-sign.
  ```

- BLOCKED text:

  ```
  BLOCKED: <what is wrong> (<subject>)
  Fix: <command>
  ```

**Parsing.** Line-based, matching `sig_load` and `pubkey_load` in minisign 2.0.1.
- An `untrusted comment: ` line.
- A base64 line that decodes to `SL`(2) ‖ keyid(8) ‖ payload. The payload is a 32-byte key in a public key file and a 7856-byte signature in a signature file. Wrong lengths are rejected.
- In a signature file, a `trusted comment: ` line: printable UTF-8, at most 8192 bytes.
- Whether a fourth (global-signature) line is present for `SL` is read from the real binary's output in Phase 4. The parser accepts exactly what 2.0.1 writes and rejects anything else.
- An `Ed`/`ED` tag returns `{ ok: false, reason: 'unsupported-algorithm' }`.

**Verification**
- Message = `sha256(fileBytes)` ‖ `Buffer.from(trustedComment, 'utf8')`.
- Key = `createPublicKey({ key: concat(SPKI_PREFIX, raw32), format: 'der', type: 'spki' })`.
- `crypto.verify(null, msg, { key, context: Buffer.from('minisign') }, sig)`.
- Key ids are compared first (`key-id-mismatch`).
- A capability probe (`crypto.getCurveNames` doesn't cover this) tries `createPublicKey` on a known-good SPKI inside a try/catch. When it fails, `verify` returns `unsupported-runtime`, which callers turn into BLOCKED "agentsmyth 2.0 needs Node >=24.8.0 (found vX)". `assertRuntime()` is exported so later pieces can fail early.

**Canonical bytes**
- Strip a leading UTF-8 BOM, then turn every `\r\n` into `\n`.
- Find the first frontmatter block: the file starts with `---\n`, and the block runs to the next line that is exactly `---`.
- Inside it, delete the line that matches `/^orchestration:(\s|$)/` and each following line that is blank or starts with whitespace, up to the next column-0 line.
- `artifactSha256` is the hex SHA-256 of the result.
- `canonicalBytes` is exported, because `approve` (R28g) signs these exact bytes. The signature therefore covers sha256(canonical) ‖ comment, and the signed digest equals `artifact_sha256`.

**Record helpers**
- `signatureFileFor(artifactPath)` → `${path}.minisig2`.
- `councilSha256(artifactPath)` hashes `<artifact-without-.md>.council.md`, LF-normalised, or returns null.
- `serializeRecord(obj)` and `parseRecord(line)` use `JSON.stringify` with stable key order and validate the required fields.
- `verdict` must be one of `approve`, `changes-requested` or `reject`. `version` is 1.
- `serializeRecord` returns failure rather than truncating when the line exceeds the 8192-byte trusted-comment limit.

## Phases

### Phase 1 - Rule text and Node floor

- **Manifest IDs:** R7, RI6
- Touches: `src/workflow/rules.md`, `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `.github/workflows/site-deploy.yml`, `CHANGELOG.md`. (Revised in Build: the approved text said "three workflows" in prose. The Repo Impact Map already named these three paths, so scope is unchanged. `check-scope-fence` matches backticked paths only.)
- Work: add the rule section; bump engines and the lockfile; move CI to Node 24; add a changelog entry.
- **Exit gate:** `git grep -nE '">=20\.0\.0"|node-version: .20.'` returns no hits in `package.json`, `package-lock.json` or `.github/`. `rules.md` contains `human-approval-only`.

### Phase 2 - `refuse`, canonical bytes, record helpers

- **Manifest IDs:** R1, R2, R5, R6, RI1
- Touches: `src/workflow/validators/approval.mjs`.
- Work: implement as in Approach.
- **Exit gate:** `node -e "import('./src/workflow/validators/approval.mjs').then(m=>console.log(Object.keys(m).sort().join(',')))"` lists the exports. The module imports nothing outside `node:`.

### Phase 3 - minisign2 parser and verifier

- **Manifest IDs:** R3, R4, RI1, RI6
- Touches: `approval.mjs`.
- Work: parser, SPKI wrapping, `verify`, `assertRuntime`.
- **Exit gate:** a Node-generated SLH-DSA key and signature built the minisign way (raw key, context `minisign`, sha256‖comment) verify through the module's own path. This self-consistency check runs before real fixtures exist.

### Phase 4 - Official-binary fixtures

- **Manifest IDs:** RI3, R3, R4
- Touches: `test/fixtures/approval-lib/`.
- Work: download the `minisign-2.0.1-macos.zip` release asset into the scratchpad.
  1. Check its SHA-256 and verify its `.minisig2` against the SLH-DSA release key published in the 2.0.0 release notes (`U0ydTozIP3s57PgrY/1q9ZDA1h28+6Yg2Omth5KCXI18cSA/YcLZe3ks`), using **the Phase 3 verifier itself**. That doubles as the first real-world test.
  2. Generate fixtures:
     - a key pair with `-G -W`. The fixture secret key is unencrypted so the generation can be replayed; it is test-only, and the README says so. R28d's refusal of unencrypted keys applies to real keys, not fixtures.
     - signatures over three sample artifacts with JSON trusted comments
     - a `-G -E -W` Ed25519 pair and a `.minisig` for the rejection cases
  3. Record the commands, the binary SHA-256 and the release key in `README.md`.
- **Exit gate:** `minisign -Vm <file> -p minisign2.pub` passes for each fixture with the binary. The Phase 3 verifier agrees on each fixture. If the release-asset signature does **not** verify with our verifier, stop: either the parser is wrong or the asset is, and nothing is committed from an unverified binary.

### Phase 5 - Test suite

- **Manifest IDs:** R1–R6, RI3, RI6
- Touches: `test/run-approval-lib-tests.mjs`, `package.json` script.
- Work: one case per acceptance bullet in the brief.
  - Child-process cases for `refuse` (exit codes, prefixes, fields, no-waiver, a shallow-clone-shaped BLOCKED).
  - Parser rejections; verify positive and negative cases (byte-tamper, comment-tamper, wrong key, key-id mismatch, no context); Ed25519 → `unsupported-algorithm`.
  - Canonical-bytes edge cases (orchestration-only edit, other edits, CRLF/LF, BOM, last key, nested key, no frontmatter).
  - Council hash present and absent; record round-trip and rejects; over-length note.
  - `unsupported-runtime` via an injected probe.
- **Exit gate:** `npm run approval-lib:test` passes. Deleting any single `return { ok: false …}` branch or exit-code literal in `approval.mjs` makes it fail. A hand mutation pass is recorded in Test, because the mutation audit can't target this module (see Architecture Notes).

### Phase 6 - Wiring and build

- **Manifest IDs:** R7, RI2
- Touches: `test/run-conformance-tests.mjs`, CI step lists, generated output.
- Work: add `approval.mjs` to `NOT_A_CHECK`, add the suite to `ci.yml` and `release.yml`, then run `npm run build`.
- **Exit gate:** `grep -c 'FILE: workflow/validators/approval.mjs' dist/workflow-bundle.md` returns 1, and `grep -c 'human-approval-only' dist/workflow-bundle.md` is at least 1.

### Phase 7 - Full verification

- **Manifest IDs:** RI1, RI2, RI4, RI5, RI6
- Work: run `build`, `validate`, `violations:test`, `conformance:test`, `consumer-sweep:test`, `approval-lib:test` and every other `:test` script; `mutation:audit` for no regression; `git diff package.json` to confirm `dependencies` are unchanged.
- RI4: cite `bin/agentsmyth.mjs:322-338`, where `check` catches each validator's failure and exits 1. Also cite `.githooks/pre-commit`, which sets `status=1` on any non-zero result. Both still stop on 2 and 3; they just don't pass the distinction through. Record a follow-up for R28h.
- **Exit gate:** every command exits 0 with output recorded in the task/verify artifacts.

## Dependency Order

1 → 2 → 3 → 4 → 5 → 6 → 7. Phase 1 goes first so local runs and CI are on Node 24 before any SLH-DSA code lands. Phase 4 needs Phase 3's verifier to check the downloaded binary.

## Branch Strategy

Work on the feature branch `feat/wp-r28a-approval-library`, cut from `release/2.0.0`. That branch was created this session from `origin/main` at `a334c2b`. The work merges back into `release/2.0.0` by PR. This corrects the approved plan's original wording ("Work on `release/2.0.0`"), which broke the user's standing rule to branch for work. The user flagged it before any edit was made. One commit per phase group: (1), (2+3), (4+5), (6+7 + artifacts), with the required Co-Authored-By trailer. No push without the user's say-so.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| 2.0.1 `.minisig2` layout differs from the source reading (e.g. a global-sig line is present) | medium | medium | Phase 4 reads real output; the parser matches it; the verifier is tested on the release asset's own signature | agent | R3, R4 |
| Release-asset signature check fails | low | high | Hard stop in Phase 4; nothing committed from an unverified binary | agent | RI3 |
| CI breaks on Node 24 for an unrelated suite (vitepress, esbuild target) | low | medium | Phase 7 runs every suite locally on Node 24.11; the `site:build` step included | agent | RI6, RI5 |
| `npm ci` lockfile mismatch after the engines edit | low | medium | `npm install --package-lock-only`, then `npm ci` locally | agent | RI6 |
| Library unprotected by the mutation audit (no `errors.push`) | certain | low | Hand mutation pass in Test; the audit's scope limit is documented in Architecture Notes | agent | RI5 |
| Canonical-bytes rule wrong in a case not imagined | low | high | Edge-case tests; R28g/h consume `canonicalBytes` unchanged; R28o release walk exercises real artifacts | agent | R5 |

## Verification Plan

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | `npm run approval-lib:test` refuse cases | test | exit 3/2, prefixes, fields, shallow-clone BLOCKED |
| R2 | suite no-waiver cases + source review in Review | test | |
| R3 | suite parser cases on official fixtures | test | includes Ed25519 rejection |
| R4 | suite verify cases + release-asset verification log | test | |
| R5 | suite canonical-bytes cases | test | |
| R6 | suite record/council cases | test | |
| R7 | `grep human-approval-only src/workflow/rules.md dist/workflow-bundle.md` | test | |
| RI1 | `git diff main -- package.json` shows no `dependencies` change | test | |
| RI2 | bundle grep + `npm run consumer-sweep:test` | test | |
| RI3 | fixtures README + suite run with `minisign` absent from PATH | test | |
| RI4 | cited lines in bin and the hook; follow-up recorded | review | |
| RI5 | `npm run validate`, `violations:test`, `conformance:test`, all `:test`, `mutation:audit` output | test | configured commands `validate` and `violations-test` are required |
| RI6 | grep exit gate, runtime-probe test, CI run on Node 24 | test / ship | CI evidence lands at Ship (after push, with the user's approval) |

## Architecture Notes

- role: Principal Engineer
- decision: `approval.mjs` is a separate, side-effect-free module. It doesn't import `lib.mjs`, because importing `lib.mjs` resolves the repo root and can exit the process. `approve`/`approver init` in `bin/` (R28d/g) need to import the verifier and hashing outside any validator context.
- decision: the SPKI prefix is a hard-coded constant, chosen from the trial rather than Node's doc table, which carries a wrong OID at 24.8.0. A test pins the prefix by importing it.
- decision: `refuse` exits through `process.exit`. Callers that need to keep running (the R28j watcher) get a non-exiting `formatRefusal` beside it, so the same text is shared.
- constraint: the mutation audit only targets files containing `errors.push(` (`test/run-mutation-audit.mjs:191`). This library returns typed failures, so it is outside the audit by design. Its defence is the dedicated suite plus a hand mutation pass recorded in Test. RI5's brief wording "mutation:audit covering the new module" is met as "no regression, and the gap is covered by hand", not as audit coverage.
- constraint: exit codes 2 and 3 are flattened to 1 by `agentsmyth check` (`bin/agentsmyth.mjs:338`) and by the pre-commit hook. Both still stop. Passing the codes through is R28h's job, because R28h is where gates first call `refuse`.
- tradeoff: unencrypted fixture keys (`-W`) make the fixtures reproducible without a passphrase prompt. They're test-only and labelled. The spec's "refuse `-W`" rule is for real approver keys in R28d.
- downstream: R28c pins `minisign-2.0.1-*` assets and can reuse this verifier for the release `.minisig2`. R28d generates SLH-DSA keys with 2.x defaults. R28e/g/h/j/k/m import `approval.mjs`. Ship updates Notion per the brief.

## Open Questions

None.

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words (verbatim, this turn): "Plan is approved"

## Exit Gate

- [x] Every active R and RI mapped to a phase.
- [x] Every phase has a binary exit gate.
- [x] Verification plan covers every R and RI.
- [x] User approved or waiver recorded.
