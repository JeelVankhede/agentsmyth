---
slug: wp-r28a-approval-library
version: 1
artifact: brief
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - user-request
  - notion-wp-r28a
orchestration:
  phase: think
  status: ready-for-next-phase
  next_phase: plan
  blockers: []
  user_checkpoint: brief-review
skill_trigger_log:
  - skill: repo-alignment-scan
    decision: ran
    reason: task_class is standard (predicate `task_class != trivial` is true). Mapped requirements to real surfaces — src/workflow/validators/lib.mjs (983 lines; finish() exits 1 at :374), src/workflow/rules.md `## Approval` (:26-57), scripts/build-bundle.mjs (bundles every src/workflow file; setupValidators list at :134), test/ (one run-*.mjs suite per concern, fixtures under test/fixtures/<suite>/), package.json engines (:16), .github/workflows/{ci,release,site-deploy}.yml node-version '20'.
  - skill: architecture-decision-advisor
    decision: skipped
    reason: complexity_score ≈ 6 files×3 + 6 RI×4 + standard 6 = 48, below threshold 60. The structural choices (new module vs growing lib.mjs; SLH-DSA via native crypto) are recorded in Architecture Notes — the second was decided by the user (Q1, Q3).
  - skill: constraint-conflict-scan
    decision: ran
    reason: task_class is standard. Zero-dep rule (CLAUDE.md rule 4) holds — Node built-in crypto verifies SLH-DSA-SHA2-128s with a context string (trial on Node 24.11.0 this session). Conflict found with package.json engines >=20 — native SLH-DSA exists only from Node 24.8.0 — resolved by the user raising the floor (Q3). Conflict with WP-R28's Ed25519/0.12 wording resolved by the user choosing SLH-DSA (Q1).
---

# WP-R28a shared approval library - Brief

## Source Links

- Notion: [WP-R28a — Shared approval library](https://app.notion.com/p/42b972bdebbb815e89eef04a684def62) (Standard, P0, Ready, size L, no prerequisites).
- Parent: [WP-R28 — Signed Human Approval Gate](https://app.notion.com/p/420972bdebbb81f7945cc5cfb97c0e6e) — R3, R6, R7, R18 and › Formats.
- Release plan: [2.0.0 — Major Release Work Plan](https://app.notion.com/p/3b7972bdebbb812bb443f70d32758433), Order step 2 (R28a first).
- Upstream minisign (fetched 2026-12-20): releases 0.12 (2025-01-15), 2.0.0 (2026-12-05), 2.0.1 (2026-12-08); source tag 2.0.1, `src/minisign.h`, `src/minisign.c`, `src/slh-dsa.h`.
- Node: `doc/changelogs/CHANGELOG_V24.md` — "crypto: support SLH-DSA KeyObject, sign, and verify" (#59537) landed in 24.8.0 (2025-09-10). Not in the v22 changelog. nodejs.org/dist index: latest v20.20.2, v22.24.0, v24.24.0 (Krypton LTS).
- User decisions (this session, verbatim): "Q1: Follow new SLH-DAS." / "Q2: Download 2.0 version and test on it when needed". Follow-up choices: Node floor "Bump to >=24.8"; algorithms "SLH-DSA only".

## Problem

RK14: today a checkpoint approval is a `## Checkpoint Approval` section the agent writes into its own artifact, and `check-lifecycle.mjs` accepts it. Every later WP-R28 piece (downloader, key setup, trust check, approve, gate switch, watcher, auto mode, migration) needs three shared primitives that don't exist yet:

1. one refusal format that scripts can tell apart from an ordinary validation failure;
2. a minisign signature verifier that needs no binary;
3. a definition of the exact bytes an approval signs.

The spec assumed minisign 0.12 Ed25519. minisign 2.0 (2026-12-05) made SLH-DSA, a post-quantum scheme, the default key type. The user chose SLH-DSA only for 2.0.0.

## Goals

- A library in `src/workflow/validators/` gives every later WP-R28 piece `refuse`, a minisign2 (SLH-DSA) verifier and canonical artifact hashing, with zero runtime dependencies.
- `rules.md` carries the new human-only approval rule that STOP messages name.
- The package's Node floor matches the crypto it needs.

## Non-Goals

- Any check that calls the library: gate switch (R28h), trust check (R28e), approve (R28g/r), and so on.
- Signing. The minisign 2.x binary signs, in R28d and R28g.
- Ed25519 verification of any kind (`Ed`, `ED`). Ruled out by the user's "SLH-DSA only".
- Removing or changing today's `## Checkpoint Approval` enforcement. R28h switches the gate.
- Writing to a run record. WP-R31b doesn't exist yet, so stderr only.
- Shallow-clone detection. That's R28e; here only its message shape is fixed.
- Moving the GitHub Actions off `@v4` (open item in `workflow/artifacts/open-items.yaml`). This piece changes only `node-version`.
- Editing Notion. The spec updates are listed under Architecture Notes → downstream, for the user to apply or approve.

## User Impact

- Consumers: 2.0.0 requires Node >=24.8.0. `npm install agentsmyth` on Node 20/22 shows an engines warning, and the gates refuse with BLOCKED (RI6).
- Nothing else is visible until later pieces call the library. The new `rules.md` rule is shipped text agents read immediately.

## Success Metrics

- A `.minisig2` file made by the official minisign 2.0.1 binary verifies with the Node verifier. A tampered file, tampered trusted comment, wrong key and wrong context each fail.
- An Ed25519 key or `.minisig` file is refused with BLOCKED, never treated as valid.
- `refuse` exits 3 for STOP and 2 for BLOCKED, and no caller option changes that.
- Editing only `orchestration:` leaves the artifact hash unchanged. CRLF and LF copies hash the same.

## Requirements

See Requirement Manifest.

## Constraints

- [CLAUDE.md rule 4] Zero runtime dependencies: Node `crypto` only.
- [CLAUDE.md rules 1–2] Edit `src/`, then `npm run build`. `workflow/schemas/` and `dist/` are generated.
- [User, Q3] `engines.node` becomes `>=24.8.0`.
- [WP-R28 R18] Refusals are never waivable and never downgraded to warnings.
- [WP-R28a] Fixtures come from the official minisign binary, generated once and committed. The suite never needs the binary. Per the user: minisign 2.0.1.
- [minisign 2.0.1 format, from source] Each item below is from `src/minisign.h` / `src/minisign.c`.
  - Signature algorithm tag `SL`. Key id is 8 bytes. SLH-DSA-SHA2-128s: 32-byte public key, 7856-byte signature.
  - Signature file: an `untrusted comment:` line, base64(`SL`‖keyid‖sig), and a `trusted comment:` line. There is no global-signature line.
  - Signed message = SHA-256(file) ‖ trusted-comment bytes, signed in pure FIPS 205 mode with context `"minisign"`. The trusted comment is covered by the main signature.
  - Trusted comment is at most 8192 bytes, printable UTF-8 only.
  - Public key file `minisign2.pub`. Signature suffix `.minisig2`.

## Risks

- **Engines bump is breaking.** Node 22 is still in maintenance LTS, and CI pins `node-version: '20'` in three workflows. The bump and the CI change must land together, or CI goes red on the first SLH-DSA test.
- **SLH-DSA public key import.** Node exports no JWK for SLH-DSA on 24.11 (trial: `ERR_CRYPTO_JWK_UNSUPPORTED_KEY_TYPE`). A raw 32-byte minisign key has to be wrapped as SPKI DER with the SLH-DSA-SHA2-128s OID. Plan must confirm the OID against Node's crypto docs (Node #60681 fixed wrong OIDs in those docs), and a fixture test proves it.
- **Detail not yet trialled.** It's unconfirmed whether minisign 2.0.1's `sig_load` still expects a global-signature line for `SL` files. The parser must follow what the real binary writes and reads. Fixture generation in Build settles it, and the brief does not guess.
- **Canonical-bytes rule edge cases:** no frontmatter, `orchestration:` as the last key, a nested key named `orchestration`, CRLF inside frontmatter, a BOM. A wrong rule here means every later signature is over the wrong bytes.
- **Exit codes swallowed.** The new exit codes 2 and 3 could be swallowed by wrappers that only check for 1 (RI4).
- **Verification cost.** SLH-DSA-SHA2-128s verification is slower than Ed25519 (a few ms per signature). It may matter once a gate verifies many artifacts; noted for R28h, not optimised here.

## Open Questions

- Q1: resolved: SLH-DSA (user: "Q1: Follow new SLH-DAS.").
- Q2: resolved: generate fixtures with the minisign 2.0 binary (user: "Q2: Download 2.0 version and test on it when needed").
- Q3: resolved: Node floor `>=24.8.0` (user choice).
- Q4: resolved: SLH-DSA only, no Ed25519 (user choice).

## Requirement Manifest

### Explicit (R)

- **R1** - `refuse({ kind: 'stop' | 'blocked', rule, subject, expected, actual, fix })` prints to stderr and exits 3 (STOP) or 2 (BLOCKED).
  - STOP text starts `STOP: human approval bypass detected`. It names the rules.md rule and the exact file or command, states expected vs actual hash or key when given, and tells the agent to stop the phase and report the message verbatim, with no retry or workaround.
  - BLOCKED text starts `BLOCKED:`, says what is wrong and gives the exact fix command.
  - With no run record (WP-R31b), output goes to stderr only. A no-op hook point is left for R31b.
  - Acceptance: a test spawns a child process for each kind and asserts the exit code (3, 2), the stderr prefix and every supplied field in the message. A shallow-clone-shaped call (`kind: 'blocked'`, fix `git fetch --unshallow`) produces BLOCKED, never STOP.
- **R2** - Refusals cannot be waived or downgraded. `refuse` takes no option that changes its exit code or turns it into a warning, and doesn't consult waivers, env vars or `deferredWarnings`.
  - Acceptance: a test passes extra keys (`waiver`, `warn: true`, `severity`) and sets env vars, and still sees the same exit code. Source review finds no conditional exit path.
- **R3** - The minisign2 parser reads `minisign2.pub` public-key files and `.minisig2` signature files exactly as minisign 2.0.1 writes them: algorithm tag `SL`, 8-byte key id, 32-byte public key, 7856-byte signature and the trusted comment. Malformed input returns a typed failure and never throws an unhandled exception. A file carrying an Ed25519 tag (`Ed`/`ED`), or a 0.12-shaped key or signature, returns a distinct `unsupported-algorithm` failure.
  - Acceptance: official 2.0.1 fixtures parse. Truncated base64, a wrong length, a missing trusted-comment line, a trusted comment over 8192 bytes or non-printable, and an Ed25519 key and signature (made with `minisign -G -E` from the same 2.0.1 binary) each return the named failure.
- **R4** - `verify(publicKey, fileBytes, signature)` builds the message as SHA-256(fileBytes) ‖ trusted-comment bytes. It verifies it with `crypto.verify(null, msg, { key, context: 'minisign' }, sig)` against an SLH-DSA-SHA2-128s key imported from the raw 32 bytes. It also confirms the signature's key id matches the public key's. It returns `{ ok, keyId, trustedComment, reason }`. Callers turn `unsupported-algorithm` into a BLOCKED refusal naming minisign 2.x.
  - Acceptance: an official 2.0.1 signature verifies. A file modified by one byte, a modified trusted comment, a different 2.0.1 key, a mismatched key id, and a signature checked without the `minisign` context each return `ok: false` with a distinct reason.
- **R5** - Canonical bytes: normalise CRLF to LF, then drop the top-level frontmatter key `orchestration:`. That means the line plus every following line indented past column 0, up to the next top-level key or the closing `---` of the first frontmatter block. The result is what gets signed and what `artifact_sha256` (hex SHA-256) records. Everything outside the removed block is kept byte for byte.
  - Acceptance: tests show the hash unchanged after editing only `orchestration:`, changed after any other one-byte edit, and identical for CRLF and LF copies. Plus no-frontmatter, `orchestration:` as the last key, and a nested non-top-level `orchestration:` key that is kept.
- **R6** - Council sidecar hash: `councilSha256(path)` is the SHA-256 of the file's LF-normalised bytes, or `null` when the file is absent.
  - One signature file per artifact, named `<artifact>.minisig2`. This replaces the spec's `.minisig`, following minisign 2.x's suffix.
  - The trusted comment is a JSON record (`version`, `verdict`, `checkpoint`, `wp`, `artifact`, `artifact_sha256`, `council_sha256`, `signed_at`, `key_id`, `note`). Helpers serialise it to one printable line within 8192 bytes, then parse and validate it. No separate rejection file exists.
  - Acceptance: tests cover a sidecar present and absent, CRLF/LF parity, a record round-trip, a record missing a field or carrying an unknown `verdict` being rejected, and an over-length note being refused before signing.
- **R7** - `src/workflow/rules.md` gains the rule STOP messages name: "Human approval is produced only by a human running agentsmyth in their own terminal. Never run `agentsmyth approve` or `approver init`, and never edit a signed file." It gets a stable anchor that `refuse` cites.
  - Acceptance: the rule is present in `src/workflow/rules.md` and in `dist/workflow-bundle.md` after build. The STOP test asserts the cited anchor appears in the message.

### Implicit (RI)

- **RI1** - Zero runtime dependencies.
  - Acceptance: `package.json` `dependencies` unchanged.
- **RI2** - The library ships in the global bundle. It's not source-only, because every consumer gate will need it. It must not read any path that exists only in the source repo.
  - Acceptance: `dist/workflow-bundle.md` contains the module's FILE block after `npm run build`. `npm run consumer-sweep:test` passes.
- **RI3** - Committed fixtures are deterministic, small and documented. They are produced by the official minisign 2.0.1 release binary, downloaded into the session scratchpad and checked against its published `.minisig2` (or `.minisig`) and SHA-256 before use. A README records the binary version and hash, the commands, and that the keys are test-only. Fixtures include one SLH-DSA key pair and one `-E` Ed25519 pair for the R3 rejection cases.
  - Acceptance: fixtures exist under `test/fixtures/<suite>/` with that README. The suite passes with no `minisign` on PATH.
- **RI4** - New exit codes 2 and 3 keep their meaning (non-zero = stop) through every existing wrapper.
  - Acceptance: Plan cites how `bin/agentsmyth.mjs check` and `.githooks/pre-commit` treat a non-1 non-zero exit. Any wrapper that collapses it is listed as a follow-up for R28h, not changed here.
- **RI5** - Full contract suites stay green: `npm run build`, `npm run validate`, `npm run violations:test`, `npm run conformance:test`, the new suite, and `npm run mutation:audit` covering the new module.
  - Acceptance: current command output recorded in the verify artifact.
- **RI6** - The Node floor becomes `>=24.8.0`.
  - `package.json` `engines.node` and `package-lock.json`'s root entry are updated.
  - `.github/workflows/ci.yml`, `release.yml` and `site-deploy.yml` move `node-version` to `'24'`. The release.yml comments about npm 11 on Node 20 are revisited.
  - The verifier refuses with `BLOCKED:` naming the required Node version when `crypto` lacks SLH-DSA, rather than throwing.
  - The 2.0.0 changelog notes the breaking floor.
  - Acceptance: `git grep` for `>=20.0.0` and `node-version: '20'` returns nothing outside historical artifacts. A test stubs the capability probe and sees BLOCKED with exit 2. CI runs green on Node 24.

### Assumptions (A)

- **A1** - Until R28h, `rules.md` holds both the new human-only rule and the existing `## Checkpoint Approval` rule. They don't conflict, because the new rule names commands that don't exist yet.
- **A2** - The trusted-comment record follows WP-R28 › Formats plus a `version` field. R28f may extend it but not rename fields.
- **A3** - The run-record write is a no-op hook that WP-R31b fills in, matching the spec's "until then, stderr only".
- **A4** - Whether this lives inside `lib.mjs` or a new sibling module is a Plan decision.
- **A5** - The SHA-256 that minisign 2.0.1 prehashes the file with is the standard SHA-256 digest (`slhdsa_sha256_final_words(…, 8)` copies the full 32-byte digest). The first fixture verification confirms this.

### Open Questions (Q)

- **Q1** - Which signature scheme? Resolved: SLH-DSA.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: "Q1: Follow new SLH-DAS.")
- **Q2** - How are fixtures produced? Resolved: with the minisign 2.0 binary, when needed.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: "Q2: Download 2.0 version and test on it when needed")
- **Q3** - Node floor for native SLH-DSA? Resolved: `>=24.8.0`.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: chose "Bump to >=24.8")
- **Q4** - Accept Ed25519 too? Resolved: SLH-DSA only.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: chose "SLH-DSA only")

## Questions For User

All resolved this session. The recommendations offered are kept for the record:

- Q1: the recommendation was Ed25519-only with a BLOCKED message for the 2.x format. The user overrode it with SLH-DSA.
- Q2: the recommendation was the 0.12 binary. The user chose 2.0.x, which follows from Q1.
- Q3: the recommendation was to bump to `>=24.8`, based on the Node 24.8.0 changelog entry #59537 and the 2.0.0 major release. Accepted.
- Q4: the recommendation was SLH-DSA only, for one algorithm and one code path. Accepted.

## Architecture Notes

- role: Architect
- decision: the library is shared infrastructure for nine later pieces, so its public surface (`refuse`, the minisign2 parsers, `verify`, `canonicalBytes`, `artifactSha256`, `councilSha256`, the record helpers) is the contract. Later pieces may add to it but not change it.
- decision (user): SLH-DSA-SHA2-128s only, verified natively, with Node `>=24.8.0`. An Ed25519 input is a BLOCKED setup problem, not tampering. It means the wrong tool version, not a forged approval.
- decision: canonical bytes are defined line-based, without a YAML parse, so they don't depend on `parseYaml`'s behaviour. This session showed it misreads a quoted `"a:b"` scalar as a mapping.
- decision: the artifact hash is SHA-256 over the canonical bytes, and minisign2 also prehashes with SHA-256. Plan decides whether `verify` takes the file bytes or a precomputed digest. Either way the digest that is signed equals `artifact_sha256`.
- constraint: exit codes 1 (validation failure), 2 (BLOCKED) and 3 (STOP) become a cross-tool contract. `finish()` keeps exiting 1.
- tradeoff: a separate module (for example `validators/approval.mjs`) keeps `lib.mjs` (983 lines) from growing and lets the mutation audit target it. Putting everything in `lib.mjs` matches "the validators library" literally. Plan picks one.
- tradeoff (rejected): a pure-JS SLH-DSA verifier to keep Node 20/22, because hand-rolled crypto is a security surface. Also rejected: native verification with BLOCKED on old Node and engines left at 20, because it requires 24.8 in practice anyway.
- downstream (Notion spec updates, for the user to apply or approve):
  - WP-R28 R1: drop the pinned-0.12/`-W` wording, pin 2.0.1, and add SLH-DSA key generation.
  - WP-R28 R3: change Ed25519 to SLH-DSA-SHA2-128s.
  - WP-R28 › Formats: change `.minisig` to `.minisig2`.
  - WP-R28 Verification: re-check the passphrase-refusal behaviour for 2.x keys.
  - WP-R28a Verifier bullet: remove the Ed25519 and BLAKE2b wording.
  - WP-R28b (separate verifier piece): reconcile with this piece or drop it.
  - WP-R28c: the pin becomes 2.0.1.
  - 2.0.0 Release Plan: add the Node floor as a breaking change.
- downstream (code): R28h may need to cache verifications if SLH-DSA cost shows up in gate run time.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words (verbatim, this turn): "Yes, update notion where needed during ship"

## Exit Gate

- [x] Every active R and RI has acceptance criteria.
- [x] Blocking Q IDs appear in orchestration.blockers (none remain).
- [x] User approved or waiver recorded.
