---
slug: wp-r28c-tool-downloader
version: 1
artifact: brief
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - user-request
  - notion-wp-r28c
orchestration:
  phase: think
  status: ready-for-next-phase
  next_phase: plan
  blockers: []
  user_checkpoint: brief-review
skill_trigger_log:
  - skill: repo-alignment-scan
    decision: ran
    reason: task_class is standard. Mapped to real surfaces — bin/agentsmyth.mjs (3850 lines, hand-written, published via package.json `files` `bin/`; already writes under ~/.agentsmyth at :3034/:3105), validators/ (build output, shipped, holds approval.mjs after build), src/workflow/validators/approval.mjs (refuse, verify — WP-R28a), test/run-*.mjs one suite per concern, .github/workflows/ci.yml one step per suite.
  - skill: architecture-decision-advisor
    decision: skipped
    reason: complexity_score ≈ 4 files×3 + 7 RI×4 + standard 6 = 46, below threshold 60. The structural choices (module location, built-in proxy agent, binary pinning) are recorded as Q IDs and Architecture Notes.
  - skill: constraint-conflict-scan
    decision: ran
    reason: task_class is standard. Zero-dep rule (CLAUDE.md rule 4) holds — https, proxy (Node built-in proxyEnv, trial this session), crypto and child_process are built-in; tar is a system tool, as the spec allows. New write location ~/.agentsmyth/bin is already named by WP-R28 as an exception to 02 Invariant #5, rewritten at WP-R28 ship, not here. No conflict with protected paths.
---

# WP-R28c shared pinned tool downloader - Brief

## Source Links

- Notion: [WP-R28c — Shared pinned tool downloader (minisign, glow)](https://app.notion.com/p/42b972bdebbb8111a566f3b295870a70) (Standard, P0, Ready, size M, depends on WP-R28a).
- Parents: [WP-R28](https://app.notion.com/p/420972bdebbb81f7945cc5cfb97c0e6e) R1 (download), R18 (STOP/BLOCKED); [WP-R29](https://app.notion.com/p/423972bdebbb81e9900dd1c48370cacf) R6 (fetcher), R9 (fallback when glow is unavailable).
- Release plan: [2.0.0 — Major Release Work Plan](https://app.notion.com/p/3b7972bdebbb812bb443f70d32758433), Order step 2 (R28a, then c).
- Upstream releases, read this session with `gh release view`:
  - minisign 2.0.1 (2026-12-08): `minisign-2.0.1-{linux.tar.gz,macos.zip,win64.zip}`, each with `.minisig2`.
  - glow v3.0.0 (2026-08-11): `checksums.txt` (+ sigstore bundle) and per-platform archives.
- Node docs at tag v24.8.0, `doc/api/http.md`: `http.Agent` option `proxyEnv` added v24.5.0 (#58980); "Built-in Proxy Support", Stability 1.1 (active development).
- Depends on: WP-R28a merged into `release/2.0.0` (`f02f8f7`): `refuse`, `verify`, `EXIT_STOP`, `EXIT_BLOCKED`.

## Problem

Two upcoming commands need third-party binaries:

- `approver init` and `approve` (WP-R28d, R28g) run `minisign` 2.x to make keys and sign.
- `agentsmyth view` and the approve preview (WP-R29d) run `glow`.

Most users have neither installed. agentsmyth has no runtime dependencies, so it can't pull them in through npm. It has to fetch pinned release binaries itself, and prove they are the expected ones before running them. A substituted minisign binary would sit between the human and their signing key.

## Goals

- One downloader module used by every tool-needing command, with a single pinned table of versions, assets and SHA-256 values.
- Prefer what the user already has: an explicit path flag, then a suitable binary on PATH, then a previously installed copy. Download only when none of those works.
- Fail safely:
  - A checksum mismatch is a STOP (tamper).
  - Every other failure is a BLOCKED message that gives the user two ways forward.
- Work behind corporate proxies and offline-tolerant (a clear message, never a hang).

## Non-Goals

- What each tool is used for: key generation (WP-R28d), signing (WP-R28g), rendering (WP-R29d), and the plain-pager fallback (WP-R29 R9).
- A user-facing `agentsmyth tools` command. No caller exists yet. WP-R28d is the first.
- Auto-updating pinned versions, or checking for newer releases.
- Verifying glow's sigstore bundle. That needs a sigstore client, which would be a dependency.
- Docs naming the tools, versions and hashes. That belongs to WP-R28 R14 and WP-R29's acceptance at their ship.

## User Impact

- First use of a signing or viewing command may download about 0.2–0.4 MB (minisign) or about 6–7 MB (glow) into `~/.agentsmyth/bin`. Later runs reuse that copy.
- Users with minisign 2.x or glow already installed download nothing.
- Users behind a proxy set `HTTPS_PROXY` as they would for any CLI.
- Air-gapped users get the asset URL and its SHA-256 to fetch by hand, or pass `--minisign-path` / `--glow-path`.

## Success Metrics

- A tampered archive for either tool is refused with exit 3, and nothing is installed.
- An offline run ends within the timeout with exit 2 and a message carrying the URL, the expected SHA-256 and both alternatives.
- A suitable tool on PATH means no network request at all.
- The suite runs with no network access.

## Requirements

See Requirement Manifest.

## Constraints

- **Zero runtime dependencies** (CLAUDE.md rule 4).
- **Node `>=24.8.0`** is the floor (WP-R28a). Built-in proxy support (`proxyEnv`) exists from 24.5.0.
- **Unpacking uses the system `tar -xf`**, per the spec.
  - Linux assets are `.tar.gz`, which GNU tar reads.
  - macOS and Windows assets are `.zip`, which bsdtar reads.
  - macOS ships bsdtar, and Windows 10+ ships bsdtar as `%SystemRoot%\System32\tar.exe`.
- **The downloader can't be bundled as a workflow validator.** It belongs to the CLI and ships with `bin/`.
  - The STOP and BLOCKED text must come from WP-R28a's `refuse`/`formatRefusal`, not a copy.
  - In the published package that module sits at `validators/approval.mjs`, a build output.
- **The checksum values must come from each project's official release** when this piece is built (spec).
- **Out of scope:** OS sandboxing of the agent (WP-R28). A local agent with shell access can already replace files in `~/.agentsmyth/bin`. Pinning reduces silent substitution but doesn't remove that threat.

## Risks

- **Git Bash on Windows puts GNU tar first on PATH**, and GNU tar can't read `.zip`. Calling bare `tar` there would fail on the minisign and glow Windows assets.
- **The built-in proxy support is Stability 1.1** (active development). Behaviour could shift within Node 24.x.
- **GitHub release downloads redirect** to `release-assets.githubusercontent.com` (302 seen this session). A client that doesn't follow redirects fails everywhere, and one that follows them carelessly could be steered off HTTPS.
- **Concurrent first runs** (two terminals) could race on the same install path.
- **A half-written or corrupted cached binary** could be run if only the archive is checked.
- **macOS `minisign-2.0.1-macos.zip` contains an AppleDouble `._minisign`** next to `minisign`. Extracting the whole archive could leave junk; extracting only the named member avoids it (trial: `tar -xf … minisign` works with bsdtar).

## Open Questions

- Q1: resolved: x64 and arm64 on macOS, Linux and Windows (user chose "x64+arm64 on mac/linux/win (Recommended)").
- Q2: resolved: Node's built-in `proxyEnv` agent (user chose "Node built-in proxyEnv (Recommended)").
- Q3: resolved: pin and re-check the extracted binary's SHA-256 on every use (user chose "Yes, re-check on every use (Recommended)").
- Q4: resolved: test-time check with committed `.minisig2` files and a `verifyDigest` export (user chose "Test-time check (Recommended)").

## Requirement Manifest

### Explicit (R)

- **R1** - A pinned table in agentsmyth source holds minisign 2.0.1 and glow v3.0.0. Each supported platform entry carries:
  - the asset name and its HTTPS release URL;
  - the archive SHA-256;
  - the path of the binary inside the archive;
  - the SHA-256 of the extracted binary (Q3).

  Where the values come from:
  - minisign values come from release assets whose `.minisig2` verifies against minisign's SLH-DSA release key (`U0ydTozI…cLZe3ks`, key id `EC397B3FC88C4E9D`).
  - glow values come from `checksums.txt`, cross-checked against GitHub's per-asset `digest`.
  - The platform set is decided by Q1.

  Acceptance: a test asserts every entry is well formed (64-hex hashes, an `https://github.com/<owner>/<repo>/releases/download/<tag>/<asset>` URL, a non-empty member path). For minisign, the test asserts each pinned archive SHA-256 is the digest that release key signed (Q4).
- **R2** - `ensureTool(name, { pathOverride })` resolves in this order and returns an absolute path:
  1. `--minisign-path` / `--glow-path` when given. For minisign, the binary must report 2.x (`minisign -v` → `minisign 2.<…>`), or the result is BLOCKED.
  2. The tool on PATH. minisign is used only if it reports 2.x; a 0.12 binary is skipped, not used. glow is used at any version.
  3. A previously installed `~/.agentsmyth/bin/<tool>[.exe]` whose SHA-256 matches the pinned binary hash.
  4. A download (R3–R5).

  Acceptance: tests show that each earlier step wins without touching later ones. A stub minisign reporting `minisign 0.12` on PATH is skipped. A tool on PATH causes no request to the test server.
- **R3** - The download uses built-in `https` only.
  - It follows up to 5 redirects and refuses any hop that isn't `https:`.
  - It honours `HTTPS_PROXY`/`https_proxy` and `NO_PROXY`/`no_proxy`, tunnelling with CONNECT (mechanism: Q2).
  - It has a connect and idle timeout, and a non-2xx final status is a failure.

  Acceptance (local servers only):
  - A redirect chain is followed.
  - An `http:` redirect is refused.
  - With a proxy set, the test proxy sees one `CONNECT host:port`; with the host in `NO_PROXY`, it sees none.
  - A server that accepts and then stalls fails within the timeout.
- **R4** - The archive's SHA-256 is checked before it is unpacked.
  - On mismatch, it refuses with WP-R28a's STOP message (exit 3), naming the asset URL and the expected and actual SHA-256. Nothing is installed, and the temporary file is removed.
  - A cached binary whose hash no longer matches the pin is also a STOP (Q3).

  Acceptance:
  - A tampered minisign archive and a tampered glow archive served by the test server each give exit 3, a `STOP: human approval bypass detected` prefix and both hashes, with no file left in the bin directory.
  - A cached binary edited by one byte gives a STOP.
- **R5** - Unpacking runs the system `tar -xf <archive> -C <tmpdir> <member>` (on Windows, `%SystemRoot%\System32\tar.exe`). It then:
  - checks the extracted binary's hash (Q3);
  - sets mode 0755 on POSIX;
  - renames the binary into `~/.agentsmyth/bin/` atomically.

  Concurrent installs must not leave a partial file at the final path. If `tar` can't be found, the result is BLOCKED and names `--minisign-path` / `--glow-path`.

  Acceptance:
  - A real `.tar.gz` and a real `.zip` fixture (small, built for the test) both install.
  - With `tar` absent from the probe path, the result is BLOCKED (exit 2) naming the flag.
  - Two installs started together both succeed, and the final file hashes to the pin.
- **R6** - Every non-tamper failure is a BLOCKED message (exit 2) that gives the asset URL, the expected SHA-256 and both alternatives:
  - install the tool yourself on PATH (for minisign, 2.x);
  - or pass `--<tool>-path`.

  The failures covered are network error, timeout, HTTP error and no `tar`. A platform with no pinned asset gets the same message without the URL.

  Acceptance:
  - An unreachable host, a 404 and an unsupported platform (stubbed `process.platform`/`arch`) each print the right fields.
  - The unsupported-platform message carries no URL.
- **R7** - The downloader is a side-effect-free module in the CLI. Importing it does nothing; only `ensureTool` acts. WP-R28d and WP-R29d will call it, and this piece adds no user-facing command.

  Acceptance: importing the module makes no network request and writes no file (test). A grep shows it is shipped in the npm `files` set.

### Implicit (RI)

- **RI1** - Zero runtime dependencies.
  - Acceptance: `package.json` `dependencies` unchanged.
- **RI2** - The STOP and BLOCKED text and exit codes come from WP-R28a's `approval.mjs`, imported, never copied. This must work in both the published package (`validators/approval.mjs`) and the source repo.
  - Acceptance: a source grep finds no copy of the `STOP: human approval bypass detected` literal outside `approval.mjs`. `npm pack --dry-run` lists the module and `validators/approval.mjs`.
- **RI3** - Windows correctness:
  - `.exe` names;
  - System32 `tar.exe` rather than whatever `tar` is first on PATH;
  - no POSIX-only calls on the Windows path (chmod skipped);
  - Windows-arm64 minisign uses the `aarch64` member of `win64.zip`.

  Acceptance: unit tests drive the platform table and command construction with a stubbed `process.platform`. A native Windows run is listed as a Test gap unless one is available.
- **RI4** - The suite needs no network: a local HTTPS server (with a test-only certificate fixture and a CA seam) and a local CONNECT proxy. A live smoke test that downloads the real pinned assets runs once at Test, by hand, and is recorded.
  - Acceptance: the suite passes with networking disabled except loopback. The verify artifact records the live smoke output.
- **RI5** - The new suite is wired into `package.json` scripts, `.github/workflows/ci.yml` and `release.yml` when it is written (conformance r22).
  - Acceptance: `conformance:test` passes. CI runs the step.
- **RI6** - Full contract suites stay green: `build`, `validate`, `violations:test`, `conformance:test`, `approval-lib:test`, the new suite, and `consumer-sweep:test`.
  - Acceptance: current output in the verify artifact. The mutation audit can't target a module without `errors.push(` (OI-124), so a hand mutation pass runs as it did for WP-R28a, with its harness committed this time so the evidence can be reproduced.
- **RI7** - The pinned values are reproducible. A short provenance note records:
  - the `gh release view` commands;
  - the `.minisig2` verification against the release key;
  - the glow `checksums.txt` cross-check.

  Acceptance: the note exists beside the table or in the test fixtures README, and its values match the table.

### Assumptions (A)

- **A1** - glow on PATH is used at any version, because WP-R29 R6 says "glow on PATH is used if present". Only minisign has a version gate.
- **A2** - An explicit `--minisign-path` that isn't 2.x is BLOCKED rather than silently ignored. The user asked for that binary, so falling through to a download would surprise them.
- **A3** - `ensureTool` returns a result object, and the calling command chooses to refuse. A thin `ensureToolOrRefuse` wrapper calls WP-R28a's `refuse` so every command fails the same way. Plan may adjust the split.
- **A4** - The downloads go straight to github.com release URLs. No mirror or `AGENTSMYTH_TOOLS_BASE_URL` override ships, except a test-only seam that can't be reached from the CLI flags.
- **A5** - `~/.agentsmyth/bin` is created with default permissions. Recording it as an exception to 02 Invariant #5 belongs to WP-R28's ship acceptance, not this piece.

### Open Questions (Q)

- **Q1** - Which platforms get a pinned download? Resolved: darwin, linux and win32 on x64 and arm64; glow has no win32 arm64 entry.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: chose "x64+arm64 on mac/linux/win (Recommended)")
- **Q2** - Proxy mechanism: Node's built-in `https.Agent({ proxyEnv })`, or a hand-rolled CONNECT tunnel? Resolved: built-in.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: chose "Node built-in proxyEnv (Recommended)")
- **Q3** - Pin and re-check the extracted binary's SHA-256, as well as the archive's? Resolved: yes, on every use; mismatch is a STOP.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: chose "Yes, re-check on every use (Recommended)")
- **Q4** - How is minisign's `.minisig2` used as the "second layer"? Resolved: at test time, via committed `.minisig2` files and `verifyDigest`.
  - Owner: user
  - Blocking: no (resolved 2026-12-20: chose "Test-time check (Recommended)")

## Questions For User

All four were answered this session with the recommended option. The recommendations are kept for the record.

- **Q1 — Platforms.** Recommendation: darwin x64/arm64, linux x64/arm64 and win32 x64/arm64 for minisign; the same for glow except win32 arm64, which has no glow asset.
  - minisign covers every one of these (Linux tarball: `x86_64` + `aarch64`, static ELF; win64.zip: `x86_64` + `aarch64`; macOS: universal binary).
  - glow publishes no Windows arm64 asset. WP-R29 R9's fallback handles it.
  - Anything else (FreeBSD, 32-bit Linux or Windows) gets the "no pinned download" BLOCKED message.
  - Evidence: `gh release view` asset lists, and `tar -t`/`unzip -l` plus `file` on the downloaded archives (bucket R1).
- **Q2 — Proxy.** Recommendation: Node's built-in `proxyEnv` agent.
  - A trial this session through a local CONNECT proxy showed that it tunnels with CONNECT. It also honours lowercase `https_proxy`, and `NO_PROXY` exact, `.suffix` and `*` forms. It handles proxy auth and `https://` proxies.
  - That is far less code than a hand-rolled tunnel, and the hand-rolled version is where proxy bugs live.
  - The cost: Node marks it Stability 1.1. The suite's proxy tests pin the behaviour we rely on.
  - The Notion text says "using a CONNECT tunnel". This satisfies it, and Ship would update the wording.
- **Q3 — Binary hash.** Recommendation: yes.
  - Pin the extracted binary's SHA-256 and re-check it each time a cached copy is used. A mismatch is a STOP.
  - Without it, a cached binary is trusted forever after one good download, and a corrupted or replaced file is run silently.
  - The cost: one hash of a file under 20 MB per command (glow is the largest, at about 19 MB on Windows).
  - Evidence: archive member lists and sizes from this session (bucket R4).
- **Q4 — minisign second layer.** Recommendation: verify at authoring and test time, not at runtime.
  - Commit the three tiny `.minisig2` files (about 10 KB each), and add a test proving each pinned minisign archive SHA-256 is the digest minisign's release key signed.
  - This works without the 0.4 MB archives, because minisign 2 signs SHA-256(file) ‖ trusted comment (WP-R28a A5).
  - It needs a small `verifyDigest(pub, sha256, sig)` export in `approval.mjs`, with `verify` refactored onto it.
  - At runtime a second check adds nothing: the pinned hash and the key would both live in the same source, so an attacker who can edit one can edit both.
  - Evidence: all three 2.0.1 assets verified this session with WP-R28a's `verify` (`true EC397B3FC88C4E9D`), with hashes matching GitHub's digests.

## Architecture Notes

- role: Architect
- decision: Standard, single-agent Think. Councils are Complex-only, so no refusal is needed.
- decision: the module lives with the CLI (published `bin/`), not in `src/workflow/validators/`. Gates never download anything; only human-run commands do. Plan picks the exact file and how it imports `approval.mjs` in both layouts (RI2).
- decision: the platform, proxy, binary-hash and second-layer choices were put to the user as Q1–Q4 and each was answered with the recommended option.
- constraint: no npm dependencies. tar is invoked as a system tool, which the spec explicitly allows.
- tradeoff: the explicit Windows `tar.exe` path was chosen over bare `tar`. It ignores a user's PATH preference, but avoids GNU tar failing on `.zip` under Git Bash.
- tradeoff: a test-only HTTPS seam (CA and base URL) is needed for offline tests. It must not be reachable from CLI flags or the environment, or it becomes a way to redirect downloads.
- downstream:
  - WP-R28d calls `ensureTool('minisign')` for `approver init`.
  - WP-R29d calls `ensureTool('glow')` and handles "unavailable" with the R9 fallback.
  - WP-R35b (`doctor`) will report what is installed in `~/.agentsmyth/bin`.
  - Ship updates Notion's WP-R28c text if Q2 or Q3 change the wording.

## Checkpoint Approval

- Checkpoint: brief-review
- Status: approved
- User's own words (verbatim, this turn): "Continue to plan"

## Exit Gate

- [x] Every active R and RI has acceptance criteria.
- [x] Blocking Q IDs appear in orchestration.blockers (none remain; Q1–Q4 resolved).
- [x] User approved or waiver recorded.
