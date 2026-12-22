---
slug: wp-r28d-approver-init
version: 1
artifact: learning-session
date: 2026-12-22
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r28d-approver-init-v1.md
---

# Raw Learnings - wp-r28d-approver-init v1

## Context

This was the third 2.0.0 work piece: `agentsmyth approver init` (`bin/approver.mjs`), plus the trust-root formats in `approval.mjs`. It was a Standard chain on `feat/wp-r28d-approver-init` off `release/2.0.0`.
- PR #79, merging after this commit.
- 23 IDs shipped, Review findings F1 and F2 (P2) and F3 (P3) fixed, no waivers.
- One Linux-only fixture defect caught at Test by CI.
- Follow-ups: OI-127, OI-128.

## Candidate Learnings

**LC-1: fixture setup must be independent of the host and fail loudly.**
An explicit git identity in scratch repos; throw on a failed setup.

**LC-2: Think asks what happens at each interactive prompt if the human stops.**
That covers Ctrl-C, Ctrl-D and closing the terminal.

**LC-3: state the exact checkpoint-approval format `check-lifecycle` parses.**
Put it in the output schemas, or accept the obvious variants.

## Raw Notes

- minisign 2.0.1 `get_password` reads stdin with `fgets` and disables echo only if `isatty(0)`. A piped passphrase works, so only agentsmyth's TTY check stops an agent.
- minisign 2.0.1 accepts an empty passphrase (prints `(empty)`) and still writes `kdf_alg = "Sc"`.
- The key number sits inside the XOR-encrypted `keynum_sk`. Without the passphrase, the key id is only in the `.pub`.
- libsodium's `pickparams` maps minisign's SENSITIVE limits (opslimit 33554432, memlimit 1 GiB) to N=2^20, r=8, p=1. Node's `scryptSync` with `maxmem` set reproduces minisign's stream in about 1.4 s.
- Node can't compute BLAKE2b-256: `blake2b512` rejects `outputLength: 32`.
- Node SLH-DSA PKCS#8 DER is a 20-byte header plus the 64-byte secret key. The secret key ends with the 32-byte public key.
- Ctrl-C reaches the whole foreground process group. Under `spawnSync` with `stdio: 'inherit'`, Node dies too, unless a SIGINT listener is installed for the duration; removing it afterwards does not re-deliver the queued signal.
- `readline/promises` `question()` rejects with `AbortError` on Ctrl-C. Ctrl-D closes the interface, so listen for `close` too.
- On macOS, a git commit with no `user.name` uses the account's full name. On Linux it fails.
- `formatRefusal` appends ` (<subject>)` to a BLOCKED line, so an "exact" refusal text in a spec is in practice its prefix.
- `check-lifecycle`'s checkpoint parser needs exactly:
  - `- Checkpoint: <name>`;
  - `- Status: approved` (no period);
  - `- User's own words (verbatim…): "<quote>"`.
- `check-scope-fence` reads every backticked path on a Touches line, including file names in parentheses.
- `check-skipped-accounting` needs a sixth `Manifest IDs` column.

## Curator Marks

- promoted-to-curated: none
- consolidated-with: none
- rejected-as-not-general: none
