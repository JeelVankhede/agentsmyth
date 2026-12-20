# test/fixtures/tools

Fixtures and provenance for `bin/tools.mjs`, the pinned tool downloader, and its suite
`test/run-tools-tests.mjs`.

## Files

| File | What it is |
|---|---|
| `localhost.crt`, `localhost.key` | **Test-only** self-signed certificate for `localhost` and `127.0.0.1`. The suite's local HTTPS server uses it, and the suite trusts it only through the downloader's test context. It is not, and must never be, a real credential. |
| `minisign-2.0.1-linux.tar.gz.minisig2`, `minisign-2.0.1-macos.zip.minisig2`, `minisign-2.0.1-win64.zip.minisig2` | The official minisign 2.0.1 release signatures, copied unchanged from the release. The suite checks that each pinned minisign archive SHA-256 is the digest minisign's release key signed. |

`.gitattributes` keeps every file byte-exact on any checkout (`* -text`).

The certificate was made with:

```sh
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 36500 \
  -subj "/CN=agentsmyth test localhost (TEST ONLY)" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" -addext "basicConstraints=critical,CA:true" \
  -keyout localhost.key -out localhost.crt
```

## Where the pinned values come from

Recorded on 2026-12-20 from the official GitHub releases. Each step can be re-run.

**minisign 2.0.1** (`jedisct1/minisign`, released 2026-12-08). minisign publishes no checksum file;
each archive carries a `.minisig2` signed by minisign's SLH-DSA release key
`U0ydTozIP3s57PgrY/1q9ZDA1h28+6Yg2Omth5KCXI18cSA/YcLZe3ks` (key id `EC397B3FC88C4E9D`).

1. `gh release download 2.0.1 -R jedisct1/minisign -p 'minisign-2.0.1-linux.tar.gz*' -p 'minisign-2.0.1-macos.zip*' -p 'minisign-2.0.1-win64.zip*'`
2. Each archive was verified against its `.minisig2` with `verify()` from
   `src/workflow/validators/approval.mjs` and the release key above: all three returned
   `ok: true`, key id `EC397B3FC88C4E9D`.
3. Each archive's SHA-256 matched GitHub's asset `digest` (`gh release view 2.0.1 -R jedisct1/minisign --json assets`).

**glow v3.0.0** (`charmbracelet/glow`, released 2026-08-11). The release publishes `checksums.txt`
(and a sigstore bundle for it, which agentsmyth does not verify: that would need a sigstore client).

1. `gh release download v3.0.0 -R charmbracelet/glow -p checksums.txt` and each pinned archive.
2. Each archive's SHA-256 matched its line in `checksums.txt` and GitHub's asset `digest`.

**Binary hashes.** Each pinned member was extracted with `tar -xf <archive> -C <dir> <member>` and
hashed with `shasum -a 256`. The macOS minisign binary matches the hash recorded for the same binary
in `test/fixtures/approval-lib/README.md`.

## Pinned values

| Tool | Platform | Asset | Archive SHA-256 | Member | Binary SHA-256 |
|---|---|---|---|---|---|
| minisign | darwin-x64 | `minisign-2.0.1-macos.zip` | `ee31659a00637be255009ebfe056a3cd99d7fce08bc4e48dfdabf7e89c95aea6` | `minisign` | `f0bf67c934607dbd08b3933cfeebcd65998a2b67f745fe3fb74b58da002da4d8` |
| minisign | darwin-arm64 | `minisign-2.0.1-macos.zip` | `ee31659a00637be255009ebfe056a3cd99d7fce08bc4e48dfdabf7e89c95aea6` | `minisign` | `f0bf67c934607dbd08b3933cfeebcd65998a2b67f745fe3fb74b58da002da4d8` |
| minisign | linux-x64 | `minisign-2.0.1-linux.tar.gz` | `a6e6f0eb5affcd13b730fcd04acc0537c9260ef03eee0b510af2c35255c4273d` | `minisign-linux/x86_64/minisign` | `6f3e974ca588f930b0619063f8d81b99541755c53589b6d81869e126f58e5b0b` |
| minisign | linux-arm64 | `minisign-2.0.1-linux.tar.gz` | `a6e6f0eb5affcd13b730fcd04acc0537c9260ef03eee0b510af2c35255c4273d` | `minisign-linux/aarch64/minisign` | `1de7708fafa3777ee01626e7a4fbf4f2b28a4f639a07a36a35eb7d06e36643d6` |
| minisign | win32-x64 | `minisign-2.0.1-win64.zip` | `c96dba875b7b8ad9c0e5f1341182ee1854f03f8b0315dfd7faa39a9770297bf9` | `minisign-win64/x86_64/minisign.exe` | `6a77aa1044fcb96f507263baeca5e895193e41608de759ef8e8f7e6d210bf438` |
| minisign | win32-arm64 | `minisign-2.0.1-win64.zip` | `c96dba875b7b8ad9c0e5f1341182ee1854f03f8b0315dfd7faa39a9770297bf9` | `minisign-win64/aarch64/minisign.exe` | `8d0475baa27cb2dd58cca996b25e9f21f13fb1e0e8647e0f66d83f45999d05e2` |
| glow | darwin-x64 | `glow_3.0.0_Darwin_x86_64.tar.gz` | `b911b90622e686d44bc072112898584a601ed8353276b735835d8cdbcc27f660` | `glow_3.0.0_Darwin_x86_64/glow` | `2764f9b9d093c5e836732b3d857e47498bb64469462b285f1b6b7b4116468feb` |
| glow | darwin-arm64 | `glow_3.0.0_Darwin_arm64.tar.gz` | `4b8a9a32412c0525e4c239e65171706fc5beb6d423608d99fe16788d47b345d3` | `glow_3.0.0_Darwin_arm64/glow` | `388f3c8cdad7a6c32ae9c21e8821c127395d1f93a51834bf0ff4929c9bc716b2` |
| glow | linux-x64 | `glow_3.0.0_Linux_x86_64.tar.gz` | `13e05e4b2acc18d2aee44291aefe6325b077ec321b631a0cfa780e8e3bc33f78` | `glow_3.0.0_Linux_x86_64/glow` | `ee68de36f7ee162fe6656d35928ba4dfb44b4861dffab3e2b6255d1a3d7a13ea` |
| glow | linux-arm64 | `glow_3.0.0_Linux_arm64.tar.gz` | `810c39f4691feb75e675a5f5f54b9fa091354e7599d9cf9c9fc9b97e47a99759` | `glow_3.0.0_Linux_arm64/glow` | `6399cbf0277be0d5125a0c18d2830e419557c3090fed4f6fa3c8253413c2e9f4` |
| glow | win32-x64 | `glow_3.0.0_Windows_x86_64.zip` | `d8907e07436ecbb6738bc0e3bbf8aa6159e351f95082e9db3c3fc4200086f809` | `glow_3.0.0_Windows_x86_64/glow.exe` | `0bebd662eb9da86b32b6abeaef10fe448a36d2a2a6aa629098ccd17b13f6cb9c` |

glow publishes no Windows arm64 asset, so that platform has no entry. Any other platform not listed
gets the "no pinned download" BLOCKED message.
