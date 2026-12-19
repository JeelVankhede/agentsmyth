# approval-lib fixtures

Fixtures for `test/run-approval-lib-tests.mjs` (WP-R28a). All signatures here were produced by the
**official minisign 2.0.1 release binary**; the test suite itself never needs minisign.

## Binary provenance

- Asset: `minisign-2.0.1-macos.zip` from https://github.com/jedisct1/minisign/releases/tag/2.0.1
- Asset SHA-256: `ee31659a00637be255009ebfe056a3cd99d7fce08bc4e48dfdabf7e89c95aea6`
- Unpacked `minisign` SHA-256: `f0bf67c934607dbd08b3933cfeebcd65998a2b67f745fe3fb74b58da002da4d8`
- The asset's `.minisig2` was verified against minisign's published SLH-DSA release key
  `U0ydTozIP3s57PgrY/1q9ZDA1h28+6Yg2Omth5KCXI18cSA/YcLZe3ks` (2.0.0 release notes) **using
  `approval.mjs`'s own verifier** before the binary was run. The suite repeats that check
  only indirectly, through these fixtures.

## Files

| File | What it is |
|---|---|
| `approver.pub`, `other.pub` | SLH-DSA (minisign2) public keys, test-only |
| `ed25519.pub` | Ed25519 public key (`-G -E`), for the unsupported-algorithm cases |
| `artifact.md` | A lifecycle artifact with an `orchestration:` block |
| `artifact.canonical` | `canonicalBytes(artifact.md)`: the exact bytes that were signed |
| `artifact.md.minisig2` | `approver` signature over `artifact.canonical`, trusted comment = JSON approval record |
| `artifact.other-key.minisig2` | the same, signed by `other` (key-id mismatch case) |
| `artifact.md.minisig` | Ed25519 prehashed (`ED`) signature over `artifact.canonical` |
| `artifact.legacy.minisig` | Ed25519 legacy (`Ed`, `-l`) signature over `artifact.canonical` |
| `plain.txt`, `plain.txt.minisig2` | a non-artifact file signed with minisign's default trusted comment |

The secret keys were **not committed**. Regenerating therefore replaces every key, signature and
the key id inside the record together; the tests read key ids from the `.pub` files and never
hard-code them.

## Regenerate

```sh
M=/path/to/verified/minisign-2.0.1
$M -G -W -f -p approver.pub -s approver.key
$M -G -W -f -p other.pub -s other.key
$M -G -E -W -f -p ed25519.pub -s ed25519.key
node --input-type=module -e 'import {canonicalBytes} from "../../../src/workflow/validators/approval.mjs"; import {readFileSync,writeFileSync} from "node:fs"; writeFileSync("artifact.canonical", canonicalBytes(readFileSync("artifact.md")));'
SHA=$(shasum -a 256 artifact.canonical | cut -d' ' -f1)
KID=$(sed -n 1p approver.pub | awk '{print $NF}')
TC="{\"version\":1,\"verdict\":\"approve\",\"checkpoint\":\"brief-review\",\"wp\":\"WP-FIXTURE\",\"artifact\":\"artifact.md\",\"artifact_sha256\":\"$SHA\",\"council_sha256\":null,\"signed_at\":\"2026-12-20T00:00:00Z\",\"key_id\":\"$KID\",\"note\":\"\"}"
$M -S -s approver.key -m artifact.canonical -x artifact.md.minisig2 -t "$TC"
$M -S -s other.key -m artifact.canonical -x artifact.other-key.minisig2 -t "$TC"
$M -S -s ed25519.key -m artifact.canonical -x artifact.md.minisig -t "$TC"
$M -S -l -s ed25519.key -m artifact.canonical -x artifact.legacy.minisig -t "legacy"
printf 'plain fixture\n' > plain.txt
$M -S -s approver.key -m plain.txt -x plain.txt.minisig2
rm -f *.key
```

`-W` (no passphrase) is for these test-only keys. Real approver keys are always passphrase-protected
(WP-R28d refuses unencrypted keys).
