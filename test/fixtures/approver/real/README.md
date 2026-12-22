# approver fixtures made by the real minisign 2.0.1

Fixtures for `test/run-approver-tests.mjs` and the WP-R28d cases in `test/run-approval-lib-tests.mjs`.
Every key and signature here was produced by the **official minisign 2.0.1 release binary**. The
suites never run minisign: they read these files, and they compare the test double
(`../minisign-double.mjs`) against them field by field.

**Test-only.** These secret keys are committed on purpose and protect nothing. `pass.key`'s
passphrase is `fixture-passphrase`.

## Binary provenance

- Installed on 2026-12-22 by WP-R28c's own `resolveTool('minisign')` (source `download`), which checks
  the pinned archive and binary SHA-256s in `bin/tools.mjs`:
  - asset `minisign-2.0.1-macos.zip`, SHA-256 `ee31659a00637be255009ebfe056a3cd99d7fce08bc4e48dfdabf7e89c95aea6`;
  - binary SHA-256 `f0bf67c934607dbd08b3933cfeebcd65998a2b67f745fe3fb74b58da002da4d8`.
- Same binary as `test/fixtures/approval-lib/` (see that README for the release-key check).

## Files

| File | Made with | What it is for |
|---|---|---|
| `pass.key`, `pass.pub` | `-G`, passphrase `fixture-passphrase` | a good key: encrypted, SENSITIVE scrypt limits |
| `empty.key`, `empty.pub` | `-G`, empty passphrase (two empty lines) | the empty-passphrase refusal; header `SLScB2`, the same as `pass.key` |
| `nopass.key`, `nopass.pub` | `-G -W` | the unencrypted-key refusal; header `SL\0\0B2`, zero salt and limits |
| `ed25519.key`, `ed25519.pub` | `-G -E -W` | the Ed25519 refusal |
| `approvers.yaml` | `serializeApprovers` for `pass.pub` | a trust root exactly as `approver init` writes it |
| `approvers.yaml.minisig2` | `-S` with `pass.key`, trusted comment = the approvers record | proves real minisign output verifies through the path WP-R28e will use |
| `.gitattributes` | — | `* -text`, so checkout never changes the bytes |

## File modes

minisign writes the `.key` as 0600 and the `.pub` with the umask's default (0644 here). git stores
neither, so the structure test compares the double's modes with these recorded values rather than
with the checked-out files.

## How the double differs (both recorded in its header)

- `chk` is SHA-256 rather than minisign's BLAKE2b-256 (Node's crypto has no BLAKE2b-256). agentsmyth
  never reads `chk`; the empty-passphrase check compares the decrypted key id and public key instead.
- Encrypted keys record opslimit 524288 and memlimit 16 MiB instead of minisign's 33554432 and
  1 GiB, to keep the suite fast. The real-key cases in `approval-lib:test` cover the SENSITIVE limits.

## Regenerate

```sh
M=/path/to/verified/minisign-2.0.1
cd test/fixtures/approver/real
printf 'fixture-passphrase\nfixture-passphrase\n' | $M -G -f -p pass.pub -s pass.key
printf '\n\n' | $M -G -f -p empty.pub -s empty.key
$M -G -W -f -p nopass.pub -s nopass.key
$M -G -E -W -f -p ed25519.pub -s ed25519.key
node --input-type=module -e '
import * as a from "../../../../src/workflow/validators/approval.mjs";
import { readFileSync as r, writeFileSync as w } from "node:fs";
import { createHash } from "node:crypto";
const [c, line] = r("pass.pub", "utf8").split("\n"); const id = c.split(" ").pop();
const s = a.serializeApprovers({ name: "Fixture Approver", key_id: id, public_key: line.trim(), added: "2026-12-22" });
w("approvers.yaml", s.text);
w("record.txt", a.serializeApproversRecord({ version: 1, kind: "approvers", file: "workflow/approvers.yaml",
  sha256: createHash("sha256").update(s.text).digest("hex"), signed_at: "2026-12-22T00:00:00Z", key_id: id }).line);'
printf 'fixture-passphrase\n' | $M -S -s pass.key -m approvers.yaml -x approvers.yaml.minisig2 -t "$(cat record.txt)"
rm record.txt
```

Regenerating replaces every key and the key ids with them. The suites read key ids from the `.pub`
files and never hard-code them.
