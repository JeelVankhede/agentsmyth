---
slug: wp-r28d-approver-init
version: 1
artifact: plan
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - workflow/artifacts/briefs/wp-r28d-approver-init-v1.md
orchestration:
  phase: plan
  status: ready-for-next-phase
  next_phase: build
  blockers: []
  user_checkpoint: plan-review
---

# WP-R28d approver init: the approver key and trust root - Plan

## Summary

The plan adds `agentsmyth approver init` as a new CLI module, `bin/approver.mjs`, which `bin/agentsmyth.mjs` dispatches to.

- The module composes three existing pieces:
  - WP-R28c's `ensureTool('minisign', { pathOverride })`, for the binary;
  - WP-R28a's `refuse`, for every STOP and BLOCKED;
  - new format helpers in `approval.mjs`, for the trust-root file, its signed record and secret-key inspection.
- WP-R28e will read the trust root with those same helpers.
- minisign runs with the human's terminal for both `-G` and `-S`, so agentsmyth never handles a passphrase. The one exception is the empty-passphrase check, which only ever tries `""`.

Tests run offline with real git in temporary repos and a minisign test double written in Node. The double uses Node's SLH-DSA to write files in minisign 2.0.1's exact format. A structure test compares its output with committed files made by the real 2.0.1 binary (the WP-R28c fixture lesson). A mutation harness is committed from the start. A live run with the real binary through a pseudo-terminal happens at Test, and the branch is pushed at Test so green CI counts as Test evidence.

## Inputs

- Brief `workflow/artifacts/briefs/wp-r28d-approver-init-v1.md`, approved ("Approved, continue to plan"). Q1, Q2 and Q3 resolved.
- Repo state: `feat/wp-r28d-approver-init` at `2f81e8d` (`release/2.0.0`, with WP-R28a and WP-R28c merged).
- Read this session:
  - `bin/agentsmyth.mjs`: commands are top-level `if (command === …)` blocks; help at `:52`; `check` at `:118`; top-level await is already used.
  - `bin/tools.mjs`: `ensureTool` exits through `refuse`; `resolveTool` returns a result; `defaultContext()` is the seam pattern.
  - `test/mutate-tools.mjs` plus `TOOLS_LIB` in `test/run-tools-tests.mjs`: the harness pattern.
  - `CHANGELOG.md` `[Unreleased]` › Added; `ci.yml:94` and `release.yml:70` run `tools:test`.
- Trials this session:
  - Node `createHash('blake2b512', { outputLength: 32 })` throws "not XOF or invalid length". Node can't compute minisign's BLAKE2b-256 key checksum. This affects only the test double (D7).
  - `/usr/bin/expect` and `python3` are available here for the Test-phase pseudo-terminal run.

## Requirement Coverage

| Manifest ID | Covered by phases | Notes |
|---|---|---|
| R1 | 2 (owner), 3 | STOP before any I/O |
| R2 | 2 (owner), 3 | production resolver is `ensureTool`; tests inject a resolver |
| R3 | 2 (owner), 3 | Q2: tighten to 0600 and warn |
| R4 | 2 (owner), 3 | |
| R5 | 1, 2 (owner), 3 | inspection and empty check in Phase 1; refusals in Phase 2 |
| R6 | 2 (owner), 3 | |
| R7 | 2 (owner), 3 | |
| R8 | 1, 2 (owner), 3 | format in Phase 1; write, sign and verify in Phase 2 |
| R9 | 2 (owner), 3 | Q3: unstage and delete on failure |
| R10 | 2 (owner), 3 | |
| R11 | 2 (owner), 3 | |
| R12 | 2 (owner), 3 | dispatch and help in `bin/agentsmyth.mjs` |
| RI1 | 4 (owner) | |
| RI2 | 2 (owner), 3 | |
| RI3 | 2 (owner), 3, 5 | spawn options asserted; live pseudo-terminal run |
| RI4 | 3 (owner) | double plus structure comparison |
| RI5 | 4 (owner) | |
| RI6 | 5 (owner), 3 | harness written in Phase 3, run in Phase 5 |
| RI7 | 2 (owner), 3 | stubbed `win32` |
| RI8 | 5 (owner) | the push happens at Test, after asking |
| RI9 | 5 (owner) | executed at Test |
| RI10 | 6 (owner) | Ship |
| RI11 | 1 (owner), 3 | |

## Assumptions Verified

| Assumption ID | Status | Evidence / Question |
|---|---|---|
| A1 | evidence-backed | WP-R28 › Formats requires only "a JSON record with a format version" for the trusted comment. `kind` separates it from an artifact verdict, whose record has no `kind` and is rejected by `parseRecord` for unknown fields (`approval.mjs` `validateRecord`). The record fits easily under the 8 KB limit (D3). |
| A2 | evidence-backed | minisign exits before the type-back prompt (D5 step order). readline on a TTY echoes by default. The key id is not secret: it is printed and later committed. |
| A3 | evidence-backed | The hook trial in the brief ran in a repo with `workflow/config/repo-profile.yaml`. `check-commit-coverage` treats a repo without one as "not agentsmyth-initialized". Polyrepo-member mode is a known gap (risk register). |
| A4 | evidence-backed | `git cat-file -e HEAD:<path>` and `git status --porcelain -- <path>` distinguish tracked-clean, modified and untracked (D6). WP-R28 places signature verification in the gate (WP-R28e). |
| A5 | evidence-backed | The order follows the brief. Each step before tool resolution is local and non-interactive (D5). |
| A6 | evidence-backed | WP-R28d: "a mismatch aborts with nothing written", in a section about the repo's files. The key is per person and reused across repos (WP-R28 R2). |

## Repo Impact Map

| File | Change type | Manifest IDs | Notes |
|---|---|---|---|
| `src/workflow/validators/approval.mjs` | modify | RI11, R5, R8 | approvers file and record helpers; `inspectSecretKey`; `secretKeyHasEmptyPassphrase` |
| `test/run-approval-lib-tests.mjs` | modify | RI11, R5, R8 | cases for the new exports, using real 2.0.1 fixtures |
| `bin/approver.mjs` | new | R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI7 | `approverInit(args, ctx)`, which returns a result; `main(argv)`, which maps it to an exit |
| `bin/agentsmyth.mjs` | modify | R12 | `approver` dispatch before `check`; help lines |
| `test/run-approver-tests.mjs` | new | R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI4, RI7 | real git in temp repos; isolated `HOME` and git config |
| `test/fixtures/approver/minisign-double.mjs` | new | RI4 | executable Node script; `-v`, `-G`, `-S` |
| `test/fixtures/approver/real/` | new | R5, RI4 | keys and signature made by real minisign 2.0.1 (test-only), plus `README.md` with provenance and regeneration commands |
| `test/mutate-approver.mjs` | new | RI6 | hand mutation harness over `bin/approver.mjs` and the new `approval.mjs` functions |
| `test/fixtures/approver/live-pty.exp` | new | RI9 | `expect` script for the live run with the real binary; not run in CI |
| `package.json` | modify | RI5 | scripts `approver:test`, `approver:mutation` |
| `.github/workflows/ci.yml`, `.github/workflows/release.yml` | modify | RI5 | `npm run approver:test` step |
| `CHANGELOG.md` | modify | R12 | `[Unreleased]` › Added: `agentsmyth approver init` |
| `dist/workflow-bundle.md` | regenerate | RI11 | `npm run build` after the `approval.mjs` change; gitignored |

## Source-of-Truth Strategy

- Read: WP-R28d and WP-R28, already cited in the brief.
- Done in Think: WP-R28d was brought in line with the parent, recorded in the brief.
- Update at Ship: PR, Notes, Last Reviewed, and the requirement text for any deviation found in Build or Review. Status → Done and the Shipped Date follow the merge.
- No other Notion writes before Ship.

## Approach

- **D1 — Result core, exit shell.**
  - `approverInit(args, ctx)` returns one of:
    - `{ ok: true, outcome: 'committed' | 'already-set-up', … }`;
    - `{ ok: false, kind: 'stop' | 'blocked', … }`, in `refuse()`'s shape;
    - `{ ok: false, kind: 'error', message }`, for usage and type-back mismatches, which exit 1.
  - `main(argv)` prints and exits: `refuse()` for stop and blocked, exit 1 for error, exit 0 otherwise.
  - The suite runs the core in-process, plus child processes for the no-TTY STOP and usage exits.
  - `ctx` (`defaultContext()`) holds:
    - `platform`, `env`, `homeDir`, `cwd`, `stdinIsTTY`, `stdoutIsTTY`, `now`;
    - `out` and `warn` writers;
    - `prompt(question)`, which uses readline;
    - `runInteractive(cmd, args, { cwd })`, which runs `spawnSync` with `INTERACTIVE_STDIO`;
    - `git(args, { cwd, stdio })`;
    - `resolveMinisign(pathOverride)`. The production value is `ensureTool('minisign', { pathOverride })`, as the user asked. The suite injects one that returns the double's path, or a refusal object.
  - Nothing at import time.
- **D2 — Arguments.**
  - `approver init` plus `--name <v>`, `--key <v>`, `--minisign-path <v>`, also accepted as `--flag=value`.
  - `-h`/`--help` prints usage and exits 0.
  - Anything else, a missing value, or a repeated flag is a usage error (exit 1).
  - Parsing is pure, and the TTY check follows it immediately (R12).
- **D3 — Formats (in `approval.mjs`).**
  - `serializeApprovers(entry)` / `parseApprovers(text)` read and write exactly this shape:

    ```yaml
    # Trusted approver keys for this repo. Written by `agentsmyth approver init` and signed by
    # workflow/approvers.yaml.minisig2. A change is accepted only if a key listed before it signs it.
    version: 1
    approvers:
      - name: "<JSON string>"
        key_id: <16 upper-case hex>
        public_key: <base64 SL key line>
        added: <YYYY-MM-DD>
    ```

    `name` is a YAML double-quoted scalar written with `JSON.stringify`, which is valid YAML for printable text. The parser is line-based and strict: comment lines, then exactly these keys in this order. Anything else gives `{ ok: false, reason: 'malformed-approvers', detail }`. `public_key` must pass `parsePublicKey` and match `key_id`.
  - `serializeApproversRecord` / `parseApproversRecord` handle the A1 record. Fields are fixed and in a fixed order; `version` is 1 and `kind` is `"approvers"`. It is a separate validator from the verdict record, so neither accepts the other.
  - `inspectSecretKey(text)`: two lines (the `untrusted comment:` line, then base64 of 158 bytes); `sig_alg` must be `SL` (`Ed`/`ED` → `unsupported-algorithm`); `kdf_alg` `Sc` → encrypted, `\0\0` → unencrypted, anything else → malformed; `chk_alg` must be `B2`. It returns `{ ok, encrypted, salt, opslimit, memlimit, sealed }`.
  - `secretKeyHasEmptyPassphrase(secretKeyText, publicKeyText)`:
    - Uses libsodium `pickparams` (trial in the brief) and `crypto.scryptSync('', salt, 104, { N, r, p, maxmem })`.
    - XORs the result over `keynum_sk` and returns `{ ok: true, empty }`. `empty` is true only if the decrypted key number and the last 32 bytes of the secret key equal the `.pub`'s key id and public key.
    - Parameters above minisign's SENSITIVE limits (opslimit 33554432, memlimit 1073741824), or a memlimit under 1024, give `{ ok: false, reason: 'unsupported-kdf-params' }` and never run.
    - An unencrypted key returns `{ ok: false, reason: 'unencrypted' }`, because the caller refuses it earlier.
- **D4 — Key store.**
  - `keysDir = join(ctx.homeDir, '.agentsmyth', 'keys')`.
  - A file counts as a key only if its name matches `/^[0-9A-F]{16}\.key$/`. Anything else, including a leftover `.tmp-*` directory from an interrupted create, is ignored.
  - "Inside the repo" is decided on `realpathSync` of both paths, so a symlinked home is caught.
  - On POSIX:
    - Create the directory with mode 0700, and tighten an existing one to 0700 with a warning, applying the same Q2 rule to the directory.
    - A reused `.key` with `mode & 0o077` is chmodded to 0600 with a warning naming the path and the old mode.
  - On `win32`: no mode calls.
- **D5 — Step order** (the brief's A5):
  1. parse arguments;
  2. TTY check (STOP);
  3. repo root from `git rev-parse --show-toplevel`, and `workflow/config/repo-profile.yaml` must exist;
  4. staged files (`git diff --cached --name-only`) must be empty;
  5. name;
  6. keys-directory location check, then list local key ids;
  7. existing `approvers.yaml` (D6);
  8. select a key, or decide to create one;
  9. resolve minisign;
  10. create the key, if needed;
  11. key checks, on created and reused keys alike: the `.pub` parses, its key id equals the file name, `inspectSecretKey` passes, the key is encrypted, and the empty-passphrase check is false;
  12. print the key id and run the type-back;
  13. write `approvers.yaml`;
  14. sign;
  15. verify with `verify`;
  16. `git add` the two paths;
  17. re-check that the staged set is exactly those two;
  18. `git commit -m <msg>`;
  19. print the short hash and the R11 text.

  A failure in steps 13–18 removes both files and unstages them (`git rm --cached -q --ignore-unmatch --`, which works before the first commit too), then returns the refusal.
- **D6 — Existing list.** `git cat-file -e HEAD:workflow/approvers.yaml` decides whether the file is tracked.
  - Tracked, and `git status --porcelain -- workflow/approvers.yaml workflow/approvers.yaml.minisig2` is clean: parse it. A listed id that is in the local key list → `already-set-up`. A different id → BLOCKED, with the exact R10 rule text.
  - Tracked but modified, present but untracked, or unparseable → BLOCKED naming the file. A file that is absent from both HEAD and the working tree means create.
  - A signature file without its list is BLOCKED too, so init never overwrites one.
- **D7 — minisign test double** (`test/fixtures/approver/minisign-double.mjs`, executable, `#!/usr/bin/env node`):
  - `-v` prints `minisign 2.0.1`.
  - `-G -p -s [-W] [-f]` reads two passphrase lines from stdin, unless `-W`, and refuses a mismatch as minisign does. It writes the `.key` (0600) and `.pub` in minisign's exact layout and comments.
    - The secret key comes from `generateKeyPairSync('slh-dsa-sha2-128s')`, using the PKCS#8 DER's last 64 bytes.
    - The key is encrypted with scrypt using low recorded limits (opslimit 32768, memlimit 16 MiB), so the suite stays fast. The format is unchanged; only the recorded parameters differ, and the empty-passphrase check reads parameters from the file.
    - The `chk` field holds 32 bytes of SHA-256 rather than minisign's BLAKE2b-256, because Node lacks BLAKE2b-256. agentsmyth never reads `chk`, so this is recorded in the double's header and in the fixtures README.
  - `-S -s -m -x -t` reads one passphrase line, decrypts, and refuses a wrong passphrase. It signs `SHA-256(file) ‖ trusted comment` with context `minisign` and writes the three-line `.minisig2`.
  - Test-only switches, set through environment variables read only by the double, never by agentsmyth:
    - `DOUBLE_SIGN_WITH_OTHER_KEY`, for R8's verify failure;
    - `DOUBLE_FAIL`, to exit non-zero;
    - `DOUBLE_LOG`, to record argv, which the RI3 and R4 assertions read.
- **D8 — Passphrase isolation (RI3).**
  - `INTERACTIVE_STDIO = 'inherit'` is an exported constant. `runInteractive` passes it to `spawnSync`, and the suite asserts both the constant and that `defaultContext().runInteractive` uses it.
  - In tests, `ctx.runInteractive` is replaced with a runner that spawns the double with the test's passphrase as `input`. That is the only place a passphrase is fed, and it lives in the test file.
  - `git commit` runs with stdio `['inherit', 'inherit', 'pipe']`, so a signing pinentry still works, and stderr is captured for the Q3 message and echoed in full on failure.
- **D9 — Fixtures from the real binary** (`test/fixtures/approver/real/`, made with minisign 2.0.1 installed by WP-R28c's `resolveTool`):
  - `pass.key` / `pass.pub`: passphrase `fixture-passphrase`, documented, test-only.
  - `empty.key` / `empty.pub`: empty passphrase.
  - `nopass.key` / `nopass.pub`: `-W`.
  - `ed25519.key` / `ed25519.pub`: `-E -W`.
  - `approvers.yaml` and `approvers.yaml.minisig2`: written by `serializeApprovers` for `pass.pub` and signed by the real binary with an `approvers` record as the trusted comment. This proves real minisign output verifies through the path WP-R28e will use.
  - `.gitattributes` `* -text`, so checkout never alters the bytes.
- **D10 — Live run (RI9).** `test/fixtures/approver/live-pty.exp` drives the real CLI through `expect`, which runs it under a pseudo-terminal:
  1. a wrong type-back;
  2. create plus commit in repo A;
  3. reuse in repo B;
  4. "already set up" in repo A.

  It uses a temporary `HOME` and the real minisign 2.0.1. The transcript and a `verify` of each signature go into the verify artifact. The script is committed so the run can be reproduced; it isn't wired into CI.

## Phases

### Phase 1 - Shared formats and key inspection

- **Manifest IDs:** RI11, R5, R8
- Touches: `src/workflow/validators/approval.mjs`, `test/run-approval-lib-tests.mjs`, `test/fixtures/approver/` (the real-binary keys only, made in this phase).
- Work:
  - Write D3.
  - Generate the D9 key fixtures with the real binary.
  - Add `approval-lib` cases:
    - approvers file: round-trip, and each malformed shape refused;
    - record: round-trip, and the cross-rejection with the verdict record;
    - `inspectSecretKey` on all four real keys;
    - the empty-passphrase check: true for `empty`, false for `pass`, refused for out-of-range parameters.
  - `npm run build`.
- **Exit gate:** `npm run approval-lib:test` exits 0, including the new cases run against the real 2.0.1 fixtures.

### Phase 2 - The command

- **Manifest IDs:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI7
- Touches: `bin/approver.mjs`, `bin/agentsmyth.mjs`.
- Work:
  - Write D1, D2, D4, D5, D6 and D8.
  - Dispatch `approver` before the `check` block: `const { main } = await import('./approver.mjs'); await main(process.argv.slice(3));`.
  - Add the help lines.
- **Exit gate:**
  - `node bin/agentsmyth.mjs approver init </dev/null | cat` exits 3 with the STOP text naming `agentsmyth approver init`.
  - `node bin/agentsmyth.mjs approver` exits 1 with usage.
  - `node bin/agentsmyth.mjs help` lists `approver init`.

### Phase 3 - Double, fixtures, suite and harness

- **Manifest IDs:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI2, RI3, RI4, RI7, RI11
- Touches: `test/fixtures/approver/` (the minisign double, the live expect script, and the real approvers fixture with its signature and README), `test/run-approver-tests.mjs`, `test/mutate-approver.mjs`.
- Work:
  - Write D7.
  - Sign the D9 approvers fixture with the real binary.
  - Write the suite. Each acceptance case in R1–R12 gets a named test, with every ID spelled out in its name, plus:
    - RI2: grep for the refusal literals;
    - RI3: `INTERACTIVE_STDIO`, and no `stdin.write` in `bin/approver.mjs`;
    - RI4: the structure comparison of double output against `real/` (line count, comment lines, decoded lengths, `sig_alg`, `kdf_alg`, `chk_alg`, file modes, and the `.minisig2` layout) and offline only;
    - RI7: stubbed `win32`, with no chmod calls.
  - Isolation: temporary `HOME`, `GIT_CONFIG_GLOBAL` pointing at a temp file, `GIT_CONFIG_NOSYSTEM=1`, and a fresh `git init` per case.
  - Write the mutation harness on the `mutate-tools.mjs` pattern, with `APPROVER_LIB` and `APPROVAL_LIB` overrides.
  - Write the `expect` script.
- **Exit gate:**
  - `node test/run-approver-tests.mjs` exits 0 and prints its count.
  - `node test/mutate-approver.mjs` reports 0 survivors.
  - `node test/run-approval-lib-tests.mjs` exits 0.

### Phase 4 - Wiring

- **Manifest IDs:** RI1, RI5
- Touches: `package.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `CHANGELOG.md`.
- Work: add the scripts and CI steps beside `tools:test`, and the changelog entry.
- **Exit gate:** `npm run conformance:test` exits 0. `git diff release/2.0.0 -- package.json` shows no `dependencies` change.

### Phase 5 - Verification (Build's full run; Test repeats it, pushes and runs live)

- **Manifest IDs:** RI6, RI8, RI9
- Touches: the task artifact (Build), then the verify artifact (Test).
- Work:
  - Build: `build`, `validate`, `violations:test`, `conformance:test`, `approval-lib:test`, `tools:test`, `approver:test`, `consumer-sweep:test`, `finding-closure:test`, `approver:mutation`, `tools:mutation`.
  - Test, after asking: push the branch and open the PR into `release/2.0.0`, so CI runs (RI8). Run D10 with the real binary (RI9).
- **Exit gate:** every command exits 0, with output recorded; CI is green on the tested commit; the live transcript is recorded, and its signatures verify.

### Phase 6 - Ship and Reflect

- **Manifest IDs:** RI10
- Work: Notion update (PR, Notes, Last Reviewed, any deviation); ship artifact; Reflect artifact committed on this branch before the merge.
- **Exit gate:** the Notion page shows the PR; the reflect artifact is committed on `feat/wp-r28d-approver-init` before the merge.

## Dependency Order

1 → 2 → 3 → 4 → 5 → 6. Phase 2 imports Phase 1's helpers. Phase 3's approvers fixture needs `serializeApprovers` from Phase 1.

## Branch Strategy

- All work is on `feat/wp-r28d-approver-init`, cut from `release/2.0.0` at `2f81e8d`. It merges into `release/2.0.0` by PR.
- Every artifact, Reflect included, is committed on this branch before the merge. There is no separate Reflect branch.
- Planned commits, each with the Co-Authored-By trailer:
  - `feat(approval)`: Phase 1;
  - `feat(approver)`: Phase 2;
  - `test(approver)`: Phase 3;
  - `ci(approver)`: Phase 4;
  - then lifecycle artifacts.
- Nothing is committed, pushed or merged without asking first; approvals are recorded verbatim.

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Owner | Manifest IDs |
|---|---|---|---|---|---|
| The test double drifts from real minisign | medium | the suite passes while the real binary behaves differently | structure test against `real/` fixtures (RI4); real-signed approvers fixture verified (D9); live run (RI9) | agent | RI4, RI9 |
| The empty-passphrase check needs about 1 GiB | low | the check fails on a small machine or container | `scryptSync` throws a memory error → BLOCKED "cannot check the passphrase", naming `--minisign-path` as no help and stating the memory need; never treated as passing | agent | R5 |
| A crafted key with huge KDF parameters | low | memory exhaustion | parameters capped at minisign's SENSITIVE values before running (D3) | agent | R5 |
| Polyrepo-member repos (`workflow/` outside the git repo) | low | init refuses where it should work | out of scope for this piece; BLOCKED from A3 names `agentsmyth init`; recorded as a follow-up open item at Reflect | agent | R9 |
| A host hook or commit signing fails the commit | medium | half-written trust root | D5 cleanup (Q3); a test with a failing hook | agent | R9 |
| `git commit` waits on pinentry for a signing key | low | looks hung | stdin and stdout inherited, so pinentry can prompt; stated in the help text | agent | R9 |
| `HOME` inside the repo | low | key committed | realpath containment check (D4) | agent | R3 |
| CRLF checkout on Windows changes `approvers.yaml` bytes | medium on Windows | a WP-R28e verify failure | written with LF; recorded for WP-R28e in the brief's downstream notes; `.gitattributes` for fixtures only | agent | R8 |
| No native Windows run | high | a Windows-only bug slips | stubbed `win32` tests; recorded as a Test gap (OI-125) | user / agent | RI7 |
| CI or a pushed PR reveals platform failures late | medium | Ship churn | push at Test (RI8), as WP-R28c's reflect learned | agent | RI8 |

## Verification Plan

| Manifest ID | Evidence | Owner phase | Notes |
|---|---|---|---|
| R1 | `approver:test` no-TTY cases (in-process plus child process, exit 3, untouched key dir and repo) | 3 | |
| R2 | `approver:test` resolver cases; "already set up" makes no resolver call | 3 | |
| R3 | `approver:test` mode, tighten-and-warn, containment and `win32` cases | 3 | |
| R4 | `approver:test` none, one, many, `--key` and missing `.pub` cases; reuse across two repos | 3 | |
| R5 | `approval-lib:test` on real 2.0.1 keys; `approver:test` refusals | 3 | |
| R6 | `approver:test` wrong and lower-case type-back | 3 | |
| R7 | `approver:test` name cases | 3 | |
| R8 | `approver:test` write, verify and wrong-key cases; real-signed fixture verifies | 3 | |
| R9 | `approver:test` commit contents, staged-file BLOCKED, failing hook, no push; agentsmyth hook installed | 3 | |
| R10 | `approver:test` same key, other key, untracked and modified | 3 | |
| R11 | `approver:test` exact text | 3 | |
| R12 | `approver:test` usage cases; `help` output | 3 | |
| RI1 | `git diff` on `package.json` | 4 | |
| RI2 | `approver:test` grep case | 3 | |
| RI3 | `approver:test` spawn-option case; live run | 3, 5 | |
| RI4 | `approver:test` structure comparison; suite offline | 3 | |
| RI5 | `conformance:test`; CI step green | 4, 5 | |
| RI6 | full suite run; `approver:mutation` 0 survivors | 5 | |
| RI7 | `approver:test` `win32` stub cases | 3 | native Windows is a Test gap |
| RI8 | CI run id and result on the tested commit, in the verify artifact | 5 | |
| RI9 | `expect` transcript plus `verify` output, in the verify artifact | 5 | |
| RI10 | Notion page shows the PR and the final text | 6 | |
| RI11 | `approval-lib:test` new cases | 1 | |

## Architecture Notes

- role: Principal Engineer
- decision: D1 keeps the core result-returning and puts `ensureTool` in the production context only. Production uses the downloader exactly as asked, and the suite stays in-process without a flag or environment variable that could redirect minisign.
- decision: D3 puts every format WP-R28e must read in `approval.mjs`, line-based like `canonicalBytes`, so the gate never depends on the YAML parser's behaviour.
- decision: D7 replaces only minisign, not git. Real git in temporary repos tests hooks, the index and commit contents as they are.
- constraint: zero dependencies; `expect` is used only by a manual script.
- tradeoff: the double records lower scrypt limits to keep the suite fast. The real-key fixtures keep the SENSITIVE path covered in `approval-lib:test`, at about 3 s.
- tradeoff: Q2 extends to the keys directory (tighten to 0700 with a warning). Applying the user's rule to both is more consistent than refusing on one and tightening the other.
- downstream:
  - Review focus: D5 cleanup on every failure after a write; D4 containment; D6 tracked-state logic; and whether any path lets a passphrase reach agentsmyth.
  - WP-R28e: `parseApprovers`, `parseApproversRecord` and the trust-root commit.
  - WP-R28g: key selection and checks.

## Open Questions

none

## Checkpoint Approval

- Checkpoint: plan-review
- Status: approved
- User's own words (verbatim, this turn): "Plan approved, continue to build"

## Exit Gate

- [x] Every active R and RI mapped to a phase.
- [x] Every phase has a binary exit gate.
- [x] Verification plan covers every R and RI.
- [x] User approved or waiver recorded.
