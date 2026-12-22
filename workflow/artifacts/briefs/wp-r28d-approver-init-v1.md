---
slug: wp-r28d-approver-init
version: 1
artifact: brief
status: ready-for-next-phase
created: 2026-12-22
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, RI1, RI2, RI3, RI4, RI5, RI6, RI7, RI8, RI9, RI10, RI11]
upstream:
  - user-request
  - notion-wp-r28d
orchestration:
  phase: think
  status: ready-for-next-phase
  next_phase: plan
  blockers: []
  user_checkpoint: brief-review
skill_trigger_log:
  - skill: repo-alignment-scan
    decision: ran
    reason: task_class is standard. Mapped to real surfaces — bin/agentsmyth.mjs (3850 lines, top-level `if (command === …)` dispatch, help text at :52), bin/tools.mjs (ensureTool, resolveTool with a ctx seam — WP-R28c), src/workflow/validators/approval.mjs (refuse, formatRefusal, parsePublicKey, verify — WP-R28a; shipped via package.json `files`), src/assets/hooks/pre-commit (coverage via check-commit-coverage.mjs, whose SAFE_PREFIXES include `workflow/`), test/run-*.mjs one suite per concern plus test/mutate-tools.mjs as the mutation-harness pattern, .github/workflows/ci.yml and release.yml one step per suite.
  - skill: architecture-decision-advisor
    decision: skipped
    reason: complexity_score ≈ 4 files×3 + 11 RI×4 + standard 6 = 62, just over threshold 60, but every structural choice follows a pattern already decided upstream (CLI module with a ctx seam as in bin/tools.mjs; shared format code in approval.mjs as WP-R28a set out; minisign through ensureTool as WP-R28c set out). The three genuine policy choices were put to the user as Q1, Q2 and Q3. Recorded here rather than run.
  - skill: constraint-conflict-scan
    decision: ran
    reason: task_class is standard. Zero-dep rule (CLAUDE.md rule 4) holds — child_process, crypto (scrypt, SLH-DSA), fs and readline are built-in; minisign is a pinned system tool fetched by WP-R28c. New writes outside .agentsmyth/ (~/.agentsmyth/keys, workflow/approvers.yaml and its signature) are already named by WP-R28 as exceptions to 02 Invariant #5, rewritten at WP-R28 ship, not here. The commit init makes is a user-requested write the human runs themselves; it never pushes. No protected path touched.
---

# WP-R28d approver init: the approver key and trust root - Brief

## Source Links

- Notion: [WP-R28d — approver init: the approver key and trust root](https://app.notion.com/p/42b972bdebbb81a38180ebba148b42a5) (Standard, P0, size M, depends on WP-R28a and WP-R28c). Brought in line with the parent during this Think; see "Source-of-truth alignment" below.
- Parent: [WP-R28 — Signed Human Approval Gate](https://app.notion.com/p/420972bdebbb81f7945cc5cfb97c0e6e), revised 2026-12-20 to SLH-DSA only, minisign 2.x and `.minisig2`. This piece covers parent R1 (key creation, refusing unencrypted keys, public key into `workflow/approvers.yaml`), R2 (key id typed back, own commit, one approver) and R4 (refusing without a terminal), with the R18 refusal kinds and the Formats section's approver list.
- Depends on, both merged into `release/2.0.0` (`2f81e8d`):
  - WP-R28a `src/workflow/validators/approval.mjs`: `refuse`, `formatRefusal`, `parsePublicKey`, `parseSignature`, `verify`, `RULE_ID`, `EXIT_STOP`, `EXIT_BLOCKED`.
  - WP-R28c `bin/tools.mjs`: `ensureTool('minisign', { pathOverride })` for `--minisign-path`.
- minisign 2.0.1, read and run this session:
  - Source at tag `2.0.1` (`b9f8a10`): `src/minisign.h` (`SeckeyStruct`, `KDFALG "Sc"`, `KDFNONE "\0\0"`, `SIG_SUFFIX2 ".minisig2"`), `src/minisign.c` (`generate`, `encrypt_key`, `decrypt_key`, `write_pk_file`), `src/get_line.c` (`get_password` reads stdin and accepts an empty line).
  - Binary installed into the scratchpad by WP-R28c's own `resolveTool` (source `download`, hashes checked).

## Problem

WP-R28 replaces the agent-written `## Checkpoint Approval` section with a human signature. Signatures mean nothing without a trusted key. Before any gate can check one (WP-R28e) and before anyone can sign (WP-R28g), a repo needs:

- an approver key that belongs to a human, is protected by a passphrase, and lives outside every repo; and
- a trust root: the repo's list of trusted public keys, committed by that human, signed by that key.

`agentsmyth approver init` is the one command that creates both, and it must be impossible for an agent to run it on the human's behalf.

## Goals

- One command a human runs once per repo: it creates or reuses their key, shows them the key id, makes them confirm it, and commits the signed key list as its own commit.
- One key per person, reused across repos, never inside a repo, always passphrase-protected.
- Every refusal uses WP-R28a's STOP or BLOCKED format, and states the exact fix.
- agentsmyth never sees the passphrase. minisign asks for it directly on the terminal.

## Non-Goals

- Gate-side checks: verifying the trust root from git history, printing trusted key ids on every check, shallow-clone handling, refusing signed files that changed (WP-R28e).
- `agentsmyth approve`, `approve --watch`, verdict signatures (WP-R28g and later pieces).
- A second approver, key rotation, replacing a lost key (not in 2.0.0, per WP-R28).
- `upgrade` printing the `approver init` command (WP-R28 R10, a later piece).
- README and docs-site wording (WP-R28 R14, a later piece). This piece adds the CLI help line only.
- Validators ignoring `workflow/approvers.yaml` and `.minisig2` files (WP-R28 R16). The pre-commit gate already lets this commit through (trial below), so nothing here depends on it.

## User Impact

- New command: `agentsmyth approver init [--name <name>] [--key <key id>] [--minisign-path <path>]`.
- First run on a machine: minisign asks for a new passphrase twice. If minisign 2.x isn't installed, about 0.2–0.4 MB is downloaded to `~/.agentsmyth/bin` (WP-R28c).
- Every run that signs: minisign asks for the passphrase once. The empty-passphrase check adds about 1.5 s and briefly uses about 1 GiB of memory (trial below), the same cost as minisign's own key derivation.
- The repo gets one new commit holding `workflow/approvers.yaml` and `workflow/approvers.yaml.minisig2`. Nothing is pushed.

## Success Metrics

- Run from an agent's shell (no TTY), the command exits 3 with `STOP: human approval bypass detected` before touching any file, network or key.
- A human on a fresh repo ends with exactly one new commit containing exactly two files, whose signature verifies with WP-R28a's Node verifier against the public key in the file.
- A second repo on the same machine reuses the key: no new file appears in `~/.agentsmyth/keys`.

## Requirements

See Requirement Manifest.

## Constraints

- **Zero runtime dependencies** (CLAUDE.md rule 4). The empty-passphrase check uses `crypto.scryptSync` with libsodium's parameter mapping; trial below.
- **Node `>=24.8.0`** (WP-R28a). Node signs and verifies SLH-DSA-SHA2-128s with the `minisign` context (trial: 7856-byte signature, verified).
- **minisign reads the passphrase from stdin** (`get_line.c`: `fgets(stdin)`, echo disabled only if `isatty(0)`). With a pipe it reads the pipe. So the TTY check in agentsmyth is the barrier against an agent feeding a passphrase, and minisign must inherit the human's terminal.
- **The key id is not readable from the secret key without the passphrase.** In `SeckeyStruct` the key number sits inside `keynum_sk`, which is XOR-encrypted. So the public key file must be kept beside the secret key (`<key id>.pub`), and it is the source of the key id.
- **The trust-root format belongs to the parent spec** (WP-R28 › Formats): `version`, `approvers` (one entry: `name`, `key_id`, `public_key`, `added`), signed by `workflow/approvers.yaml.minisig2`, whose trusted comment is a JSON record with a format version.
- **Out of scope (WP-R28): OS sandboxing of the agent.** A local agent with shell access can read `~/.agentsmyth/keys`. The passphrase is what stops it signing, which is why an empty one is refused (Q1).

## Risks

- **An empty passphrase looks encrypted.** minisign 2.0.1 accepts an empty line (`get_line.c` prints `(empty)`) and still writes `kdf_alg = "Sc"`. Trial: the empty-passphrase key's header is `SLScB2`, the same as a real one. A `-W` check alone would let such a key through, and anyone with shell access could sign with it by piping an empty line. Settled by Q1.
- **The first approver sets the trust root.** Whoever runs `approver init` first on a repo is trusted. WP-R28 accepts this as a documented 2.0.0 limit; this piece makes it loud with the type-back and the post-commit message.
- **A failed commit could leave a half-written trust root** (a signed `approvers.yaml` staged but not committed). Settled by Q3.
- **Line endings on Windows.** minisign signs raw bytes. With `core.autocrlf`, git may check `approvers.yaml` out with CRLF on Windows, and a raw-byte verify would then fail there. This piece writes LF and signs exactly what it wrote; WP-R28e must decide whether the gate hashes LF-normalised bytes (recorded under downstream).
- **Testing a TTY-only command that runs an interactive binary.** The suite can't type a passphrase into real minisign, and CI has no minisign. A test double is needed, and the WP-R28c lesson says fixtures must have the structure of the real output (RI4).
- **A key directory inside a repo.** If `HOME` sits inside the repo (unusual, but possible in containers), `~/.agentsmyth/keys` would be inside the repo. The command must refuse that (R3).

## Open Questions

- Q1: resolved: refuse keys with an empty passphrase (user chose "Refuse it (Recommended)").
- Q2: resolved: a reused key file wider than 0600 is tightened to 0600 with a warning (user chose "Tighten and say so").
- Q3: resolved: on a failed commit, unstage and delete the two files, then BLOCKED (user chose "Unstage and delete (Recommended)").

## Requirement Manifest

### Explicit (R)

- **R1** - Terminal. `agentsmyth approver init` refuses unless both `process.stdin.isTTY` and `process.stdout.isTTY` are true. The refusal is WP-R28a's STOP (exit 3): rule `human-approval-only`, subject `agentsmyth approver init`, telling the agent to stop and report the message verbatim. The check runs first: no file read, no network, no key access before it.
  - Acceptance: run with stdin piped, and separately with stdout piped. Each exits 3, prints the STOP text naming `agentsmyth approver init`, and leaves `~/.agentsmyth/keys`, the repo and the test download server untouched.
- **R2** - minisign. The binary comes from `ensureTool('minisign', { pathOverride })`, with `--minisign-path` passed through. It is resolved only when init has to create a key or sign. The "already set up" path (R10) and every precondition refusal never resolve it.
  - Acceptance: with a minisign double passed through `--minisign-path`, the happy path uses it. With `--minisign-path` pointing at a non-2.x binary, the result is WP-R28c's BLOCKED (exit 2). A repo that already lists the user's key exits 0 with no tool resolution (no PATH probe, no download).
- **R3** - Key store. Keys live in `~/.agentsmyth/keys/` as `<KEY ID>.key` and `<KEY ID>.pub`, where `<KEY ID>` is minisign's 16-character upper-case hex key id.
  - On POSIX, the directory is 0700 and the secret key 0600. On Windows, no mode is set; the key relies on the user profile folder's permissions.
  - A reused secret key wider than 0600 is tightened to 0600, with a warning line naming the file and its old mode (Q2).
  - If the keys directory resolves inside the repo being initialised, init refuses with BLOCKED.
  - Acceptance: after a create, the key is mode 0600 and the directory 0700 (POSIX). A reused key at 0644 ends at 0600 and the output names the old mode. A `HOME` inside the repo gives BLOCKED. On a stubbed `win32`, no chmod is called.
- **R4** - Key selection.
  - `--key <KEY ID>` picks that key, and an id that isn't present is BLOCKED, listing the ids that are.
  - Without `--key`: exactly one key is reused; none means a new one is created; several is BLOCKED, listing them and naming `--key`.
  - Create runs `minisign -G -p <tmp>.pub -s <tmp>.key` in a temporary directory inside the keys directory, with inherited stdio, never with `-W`. Then it reads the key id from the new `.pub` and renames both files to `<KEY ID>.key` and `<KEY ID>.pub`.
  - A `.key` with no matching `.pub`, or a `.pub` whose key id doesn't match its file name, is BLOCKED, naming `minisign -R -s <key> -p <pub>` to recreate the public key.
  - Acceptance: one test per branch. A second init in another repo on the same `HOME` reuses the key and leaves the keys directory listing unchanged.
- **R5** - Refused keys, each BLOCKED (exit 2) with the fix:
  - an unencrypted key (`kdf_alg` = `\0\0`, minisign `-W`): fix `minisign -C -s <key>` to set a passphrase;
  - a key whose passphrase is empty (Q1): found by decrypting with `""` through Node's scrypt and checking that the result reproduces the key id and public key; fix `minisign -C -s <key>`;
  - an Ed25519 key (`sig_alg` `Ed`/`ED`), in the `.key` or the `.pub`: fix "create a minisign 2.x key" (move the old key out of `~/.agentsmyth/keys`).

  The checks run on a newly created key and on a reused key, before anything is written to the repo.
  - Acceptance: fixtures produced by real minisign 2.0.1 for each case (`-W`, empty passphrase, Ed25519 `-E`) are refused. A key with a real passphrase passes. The empty-passphrase check is the only place a passphrase value appears in agentsmyth's code, and that value is the empty string.
- **R6** - Key id type-back. Init prints the key id and reads one line from the terminal. Surrounding whitespace is trimmed and case is ignored. A mismatch aborts with exit 1 and writes nothing to the repo. A newly created key stays in `~/.agentsmyth/keys`, and the message says so and that the next run will reuse it.
  - Acceptance: a wrong id leaves the repo's working tree, index and HEAD unchanged. The right id in lower case passes.
- **R7** - Name. `--name <name>` wins; otherwise `git config user.name`. If neither is set: BLOCKED naming `--name`. The name must be a single printable line; a control character is refused.
  - Acceptance: tests for flag, git config, neither (BLOCKED, exit 2, names `--name`), and a name containing a newline (refused).
- **R8** - Trust-root files.
  - `workflow/approvers.yaml` is written with LF endings in the WP-R28 › Formats shape: `version: 1`, `approvers:` holding one entry with `name`, `key_id`, `public_key` (the base64 key line) and `added` (UTC date, `YYYY-MM-DD`).
  - `workflow/approvers.yaml.minisig2` is made by `minisign -S -s <key> -m workflow/approvers.yaml -x workflow/approvers.yaml.minisig2 -t <trusted comment>`, with inherited stdio so minisign asks for the passphrase.
  - The trusted comment is a single-line JSON record with a format version (A1).
  - Before committing, init verifies the signature with WP-R28a's `verify` against the public key it wrote. A failure removes both files and refuses.
  - Acceptance: the written file round-trips through the shared parser (RI11). The signature verifies with `verify`. A double that signs with a different key makes init refuse and leaves no file behind.
- **R9** - Commit.
  - Before anything else touches the repo, already-staged files mean BLOCKED: "commit or unstage them first", listing them.
  - Init stages exactly the two files and commits with the message `agentsmyth: add approver <name> (<KEY ID>)`. git runs normally, so hooks and commit signing apply, with inherited stdio. It never pushes.
  - If the commit fails, init unstages and deletes both files, then BLOCKED with git's first error line (Q3).
  - Acceptance:
    - The happy path gives one new commit whose file list is exactly the two paths, with that message.
    - A repo with an unrelated staged file gives BLOCKED, with HEAD and the index unchanged.
    - A pre-commit hook that exits 1 leaves no `approvers.yaml`, no signature and a clean index.
    - With agentsmyth's own pre-commit gate installed, the commit goes through (trial in this session: `check-commit-coverage: ok`).
    - No `git push` is run (the git double records calls).
- **R10** - Existing list.
  - `workflow/approvers.yaml` tracked in HEAD and listing one of the user's local key ids: prints that the repo is already set up with that key and exits 0, writing nothing.
  - Listing a different key: BLOCKED with the exact text `BLOCKED: this repo already has an approver; 2.0.0 supports one approver per repo`.
  - Present but untracked, or unparseable: BLOCKED naming the file (A4).
  - Acceptance: one test per case. The "set up" case resolves no tool and asks for no passphrase.
- **R11** - After a successful commit, init prints exactly: "This repo now trusts key <KEY ID>. Every agentsmyth check prints the trusted key ids. If you did not run this command yourself, or that id is not yours, stop and remove the commit." It is preceded by the commit's short hash.
  - Acceptance: the suite asserts the exact text.
- **R12** - CLI surface.
  - `approver init` is listed in `agentsmyth help`.
  - `agentsmyth approver` with no subcommand, or an unknown one, prints usage and exits 1.
  - An unknown flag, or a flag missing its value, exits 1 with usage.
  - The TTY check (R1) still comes before any of this except plain usage errors, so an agent can never reach key handling.
  - Acceptance: tests for each case.

### Implicit (RI)

- **RI1** - Zero runtime dependencies.
  - Acceptance: `package.json` `dependencies` unchanged.
- **RI2** - Every STOP and BLOCKED goes through WP-R28a's `refuse`/`formatRefusal`, imported, never copied. Exit codes are `EXIT_STOP` 3 and `EXIT_BLOCKED` 2. Ordinary user errors (wrong type-back, bad usage) exit 1.
  - Acceptance: a source grep finds no `STOP: human approval bypass detected` or `BLOCKED:` literal in the new module, apart from the exact R10 message, which is built through `formatRefusal`.
- **RI3** - The passphrase never passes through agentsmyth. minisign is spawned with `stdio: 'inherit'` for both `-G` and `-S`. agentsmyth never reads the terminal while minisign runs, and never writes a passphrase to minisign's stdin.
  - Acceptance: the spawn options are asserted in the suite (through the spawn seam). A grep shows no `stdin.write` to a minisign process.
- **RI4** - The suite needs no network and no real minisign. A minisign test double written in Node implements `-G`, `-S` and `-v` using Node's SLH-DSA, producing files in minisign 2.0.1's exact format.
  - Its output is compared field by field with committed fixtures made by the real 2.0.1 binary: line count, comment text, decoded length, algorithm and KDF tags, and file modes. This is the WP-R28c lesson: fixtures have the structure of real output, and a test proves it.
  - The real-minisign fixtures for R5 are committed with their provenance and regeneration commands, as `test/fixtures/approval-lib/README.md` does.
  - Acceptance: the structure comparison test exists and passes. The suite passes with networking off.
- **RI5** - The new suite is wired into `package.json` scripts, `.github/workflows/ci.yml` and `release.yml` (conformance r22).
  - Acceptance: `conformance:test` passes, and CI runs the step.
- **RI6** - Contract suites stay green: `build`, `validate`, `violations:test`, `conformance:test`, `approval-lib:test`, `tools:test`, the new suite, and `consumer-sweep:test`. A mutation harness for the new module is committed from the start, following `test/mutate-tools.mjs`.
  - Acceptance: current output in the verify artifact, and the harness's kill count.
- **RI7** - Windows. No chmod on `win32`. Key paths use `path.join`. minisign is `minisign.exe` through `ensureTool`. git and minisign are invoked with argument arrays, never a shell string.
  - Acceptance: stubbed-platform tests. A native Windows run is listed as a Test gap unless one is available (OI-125 already tracks Windows CI).
- **RI8** - Push at Test, and count a green CI run on the pushed commit as Test evidence (WP-R28c reflect lesson). Pushing is still asked for first.
  - Acceptance: the verify artifact cites the CI run id and its result on the tested commit.
- **RI9** - A live run with the real minisign 2.0.1 (downloaded through WP-R28c) at Test: create, refuse a wrong type-back, commit, reuse in a second repo, and "already set up". It is driven through a pseudo-terminal so it runs under real TTY conditions, and the transcript is recorded.
  - Acceptance: the verify artifact holds the transcript, and the resulting signature verifies with `verify`.
- **RI10** - Source of truth. The Notion page was brought in line with the parent during Think (done this session; see below). Ship records the PR, the final text and any deviation.
  - Acceptance: the Notion page's "Revision 2026-12-22" section exists, and Ship updates it.
- **RI11** - The format code WP-R28e will need lives in the shared library, not the CLI, and stays side-effect free:
  - building and parsing `approvers.yaml` (line-based, independent of `lib.mjs`'s YAML parser, like `canonicalBytes`);
  - building and parsing the approvers trusted-comment record;
  - inspecting a minisign secret-key file's header (algorithm, KDF).
  - The empty-passphrase check also sits there, as a separate function, since it is the costly one.
  - Acceptance: `approval-lib:test` covers the new exports. The command module only composes them.

### Assumptions (A)

- **A1** - The approvers trusted-comment record is JSON: `{"version":1,"kind":"approvers","file":"workflow/approvers.yaml","sha256":<hex of the file>,"signed_at":<ISO-8601 UTC>,"key_id":<KEY ID>}`. WP-R28 › Formats requires only "a JSON record with a format version". The `kind` field keeps an approvers signature from ever being read as an artifact verdict, and the hash makes the record self-describing. WP-R28e consumes it; Plan may adjust field names before that piece exists.
- **A2** - The type-back is read with Node's `readline` on the same terminal, after minisign has exited. It is not a passphrase prompt, so echo stays on.
- **A3** - Init requires an agentsmyth-initialised git repo: `git rev-parse --show-toplevel` succeeds and `workflow/config/repo-profile.yaml` exists. Otherwise BLOCKED, naming `agentsmyth init`. The repo root comes from git, not `cwd`, so the command works from any subdirectory.
- **A4** - "Already lists this person's key" means: the version of `workflow/approvers.yaml` in HEAD (or in the working tree, if it is tracked and unchanged) lists a key id that has a `.key` in `~/.agentsmyth/keys`. A file that is untracked, has uncommitted changes, or can't be parsed is BLOCKED naming the file, never overwritten. Verifying its signature is WP-R28e's job.
- **A5** - The order of checks keeps the cheap and non-interactive refusals first: TTY (R1), usage (R12), repo (A3), staged files (R9), name (R7), existing list (R10), key selection and key checks (R4, R5), tool resolution (R2), creation, type-back (R6), write and sign (R8), commit (R9).
- **A6** - A newly created key that fails a later step (a wrong type-back, or a commit that fails) is kept in `~/.agentsmyth/keys` and reused on the next run. "Nothing written" in the WP refers to the repo.

### Open Questions (Q)

- **Q1** - Refuse a key whose passphrase is empty? Resolved: yes.
  - Owner: user
  - Blocking: no (resolved 2026-12-22: chose "Refuse it (Recommended)")
- **Q2** - A reused key file wider than 0600: refuse, or tighten? Resolved: tighten to 0600 and print a warning.
  - Owner: user
  - Blocking: no (resolved 2026-12-22: chose "Tighten and say so")
- **Q3** - If the commit fails, what happens to the two files? Resolved: unstage and delete them, then BLOCKED with git's error.
  - Owner: user
  - Blocking: no (resolved 2026-12-22: chose "Unstage and delete (Recommended)")

## Questions For User

All three were answered this session. The recommendations are kept for the record.

- **Q1 — Empty passphrase.** Recommendation: refuse.
  - minisign 2.0.1 accepts an empty line as the passphrase and still marks the key encrypted (`get_line.c`; trial: header `SLScB2`, identical to a real key).
  - Such a key gives no protection. Anyone with shell access can sign by piping an empty line, which is the exact threat WP-R28 exists to stop.
  - Detection without a dependency works: decrypt with `""` through `crypto.scryptSync` using libsodium's `pickparams` mapping (N = 2^20, r = 8, p = 1 for minisign's SENSITIVE limits), and check that the result reproduces the key id and public key from the `.pub`. Trial: the empty-passphrase key matched, the real key didn't, each taking about 1.4 s.
  - The cost is about 1 GiB of memory for about 1.5 s per init. That is minisign's own cost for every signature.
  - Evidence: minisign source and a trial this session (buckets R5, RI11).
- **Q2 — Wide key permissions.** Recommendation was to refuse and print `chmod 600`. The user chose to tighten and warn instead. Recorded in R3.
- **Q3 — Commit failure.** Recommendation: unstage and delete, so the repo returns to its state before init and a re-run starts clean. The key stays and is reused.

## Source-of-truth alignment (Notion, done in Think)

The WP-R28d page (last edited 2026-12-19) predated the parent's 2026-12-20 revision. Updated on 2026-12-22:

- `approvers.yaml.minisig` → `approvers.yaml.minisig2`.
- Key creation: a minisign 2.x SLH-DSA pair through the WP-R28c downloader (`--minisign-path`, then minisign 2.x on PATH, then the pinned 2.0.1). The `.pub` is kept beside the `.key`.
- Refused keys: `-W` (as before), plus empty passphrase (Q1) and Ed25519 (parent R3).
- The STOP message is R18's. Init never pushes (parent R2).
- Verification bullets gain the empty-passphrase and Ed25519 cases.
- A "Revision 2026-12-22" section records the change and the Q1, Q2 and Q3 decisions. Status → 🔵 In Progress, Last Reviewed → 2026-12-22.

## Trials this session

- **Pre-commit gate:** in a throwaway repo with agentsmyth's hook installed, a commit of only `workflow/approvers.yaml` and `workflow/approvers.yaml.minisig2` passed: `all staged files are safe … check-commit-coverage: ok`.
- **minisign 2.0.1** (installed by `resolveTool`, source `download`):
  - `-G` with a passphrase, with an empty one and with `-W`: the `.key` decodes to 158 bytes; headers `SLScB2`, `SLScB2`, `SL\0\0B2`. The `.key` is 0600 and the `.pub` 0644. The `.pub` comment is `minisign2 public key <KEY ID>`.
  - `-S -t '{"x":1}'` with the passphrase piped writes `a.yaml.minisig2`. That minisign accepts a piped passphrase confirms R1's TTY check is the barrier.
- **Node SLH-DSA:** `generateKeyPairSync('slh-dsa-sha2-128s')` signs with `context: "minisign"` (7856-byte signature, verifies). The PKCS#8 DER is 84 bytes (a 20-byte header plus the 64-byte secret key), so the test double can store and reload keys in minisign's format.

## Architecture Notes

- role: Architect
- decision: Standard, single-agent Think (councils are Complex-only; no refusal needed).
- decision: the command lives in a new CLI module beside `bin/tools.mjs`, with a context seam (platform, env, home, spawn, TTY, prompt) as `resolveTool` has. `bin/agentsmyth.mjs` only dispatches to it. Plan picks the file name.
- decision: format code goes in `approval.mjs` (RI11), so WP-R28e reads `approvers.yaml` and its record with the same code that wrote them.
- decision: the Q1, Q2 and Q3 policy choices were put to the user. The user took the recommendation on Q1 and Q3, and chose "tighten and warn" over the recommendation on Q2.
- constraint: no npm dependencies; minisign is spawned, never linked.
- tradeoff: a Node test double of minisign over requiring minisign in CI. The double keeps the suite offline and cross-platform. The risk that it drifts from the real binary is covered by RI4's structure comparison and RI9's live run.
- tradeoff: keeping `<KEY ID>.pub` beside the key over recreating it with `minisign -R` each time. The latter needs the passphrase again and an extra prompt per init.
- downstream:
  - WP-R28e reads the trust root from the commit that first added `workflow/approvers.yaml`, using RI11's parser and A1's record. It should verify over LF-normalised bytes, so a Windows CRLF checkout of the file still verifies; this piece writes LF, so the two are identical at signing.
  - WP-R28g reuses the key selection (R4) and key checks (R5) to sign verdicts.
  - WP-R28 R10 (`upgrade`) prints `agentsmyth approver init` as a setup item.
  - WP-R28 R14 docs describe the key location, the type-back, the first-approver limit and the empty-passphrase refusal.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words (verbatim, this turn): "Approved, continue to plan"

## Exit Gate

- [x] Every active R and RI has acceptance criteria.
- [x] Blocking Q IDs appear in orchestration.blockers (none remain; Q1, Q2 and Q3 resolved).
- [x] User approved or waiver recorded.
