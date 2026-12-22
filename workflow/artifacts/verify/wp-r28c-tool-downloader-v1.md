---
slug: wp-r28c-tool-downloader
version: 1
artifact: verify
status: ready-for-next-phase
created: 2026-12-21
updated: 2026-12-22
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6, RI7]
upstream:
  - workflow/artifacts/briefs/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/plans/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/tasks/wp-r28c-tool-downloader-v1.md
  - workflow/artifacts/reviews/wp-r28c-tool-downloader-v1.md
orchestration:
  phase: test
  status: ready-for-next-phase
  next_phase: ship
  blockers: []
  user_checkpoint: none
---

# WP-R28c pinned tool downloader - Verification

## Inputs

- **Target:** `feat/wp-r28c-tool-downloader` at `ba2b6c5`, with a clean working tree. It holds six commits on `release/2.0.0` (`9f426a8`), including the review fix pass `8e956e1`.
- **Environment:** darwin-arm64, Node v24.11.0, bsdtar as the host `tar`. Network access to github.com was used for the live run only.
- **Upstream:**
  - review `pass`, with F1 (P2) and F2 (P3) resolved in the fix pass;
  - task artifact, Phases 1–5 and the fix pass done.
- **Gate:** `check-lifecycle --phase test --slug wp-r28c-tool-downloader` printed `ok`.

## Automated Checks

All of these were run this session at `ba2b6c5`. Raw output is in scratchpad `r28c/test-suites/`.

| Command | Outcome | Evidence |
|---|---|---|
| `npm run build` | pass | exit 0, `build-bundle: ok` |
| `npm run validate` | pass | exit 0 |
| `npm run tools:test` | pass | `92/92 tool-downloader checks passed`. One `[SKIP]` line is printed only where the host tar is GNU tar; none here, because bsdtar ran the zip check. |
| `npm run tools:mutation` | pass | `mutate-tools: 55 mutants, 55 killed, 0 survived`. Run after the fix pass; `bin/tools.mjs` and both test files are byte-identical in `8e956e1`. |
| `npm run approval-lib:test` | pass | `100/100 approval-library checks passed` |
| `npm run violations:test` | pass | `123/123 council and lifecycle fixtures emit exactly one error` |
| `npm run conformance:test` | pass | `57/57 conformance checks passed` |
| `npm run consumer-sweep:test` | pass | `consumer-sweep: 10 passed, 0 failed` |
| `npm run finding-closure:test` | pass | `53/53 finding-closure clauses verified` |
| every other `:test` script | pass | setup-checks 24/24, setup-refs 5/5, root-resolution 24/24, init-prepare-interop 61/61, upgrade-path 178 passed / 0 failed / 1 platform skip, path-containment 21/21, checkpoint-approval 13/13, tuning-merge 18/18, commit-coverage 8/8, domain-placeholders 5/5, setup-validator-definitions-root 3/3, agents-md 33/33 |
| `git diff release/2.0.0 -- package.json` | pass | `files` and `scripts` change only; no `dependencies` change |

## Manifest Coverage

| Manifest ID | How Verified | Evidence | Result | Notes |
|---|---|---|---|---|
| R1 | command | `tools:test` R1-* (shape, platform sets, frozen, `R1-signed-*` through `verifyDigest`); `approval-lib:test` VD-*; Build gate: 11/11 real archives installed | pass | |
| R2 | command | `tools:test` R2-* (order, 0.12 skipped, flag BLOCKED, glow at any version, versioned cache, `R2-flag-absolute`, `R2-path-absolute`) | pass | The versioned install directory is a recorded deviation. |
| R3 | command + manual | `tools:test` R3-* (redirects ≤ 5, https only, proxy CONNECT per hop, lower-case var, NO_PROXY forms, timeouts, non-2xx); live run through a proxy (Manual QA 1) | pass | |
| R4 | command | `tools:test` R4-* (tampered minisign and glow archives, member mismatch, cached-binary change: STOP, exit 3, nothing left) | pass | |
| R5 | command | `tools:test` R5-* (tar.gz and zip install, member only, 0755, no tar, unpack failure, concurrent installs, rename race, read-only binDir, non-file at the install path, file in place of the version directory) | pass | Zip is checked here with bsdtar. On Linux CI it prints `[SKIP]`. |
| R6 | command + manual | `tools:test` R6-* plus the R5 filesystem checks (BLOCKED, exit 2, URL, SHA-256, both alternatives; no URL for an unpinned platform); packed-install probe (Manual QA 2) | pass | |
| R7 | command + manual | `tools:test` R7-inert-import, R7-ships; packed-install probe | pass | |
| RI1 | command | `RI1-no-deps`; `git diff release/2.0.0 -- package.json` | pass | |
| RI2 | command + manual | `tools:test` RI2-*; the packed tarball holds `src/workflow/validators/approval.mjs`, and `bin/tools.mjs` imports it from `node_modules` (Manual QA 2) | pass | |
| RI3 | command | `tools:test` RI3-* (`.exe`, System32 `tar.exe`, PATHEXT and `;`, aarch64 member, no chmod) | pass | Stubbed platform only. A native run is skipped; see Skipped Checks. |
| RI4 | command + manual | the suite uses loopback only; the live run on real GitHub is recorded below | pass | |
| RI5 | command | `conformance:test` 57/57; `ci.yml` step "Run tool downloader tests"; the `release.yml` line | pass | CI execution happens at Ship. |
| RI6 | command | the full suite list above; mutation 55/55 | pass | |
| RI7 | command | `RI7-readme-matches`; `test/fixtures/tools/README.md` | pass | |

## Manual QA

### 1. Live download from GitHub (RI4, R3)

- **Environment:** darwin-arm64, Node v24.11.0. Each run used a fresh empty temp `binDir`.
- **Steps:** `node scratchpad/r28c/live-smoke.mjs`. It calls `resolveTool` for minisign and for glow with `defaultContext()`, first directly and then with `HTTPS_PROXY` pointed at a local CONNECT proxy. It runs each installed binary, then calls `resolveTool` a second time.
- **Expected:**
  - Both tools download, pass both hash checks and run.
  - The proxy sees CONNECTs to GitHub hosts only.
  - The second call is served from the cache.
- **Observed:**
  - direct: minisign `ok download …/minisign-2.0.1/minisign -> "minisign 2.0.1"` (1287 ms); second call `cache`.
  - direct: glow `ok download …/glow-3.0.0/glow -> "glow version 3.0.0 (add5e7a)"` (1454 ms); second call `cache`.
  - via proxy: minisign `ok download` (323 ms). CONNECTs: `github.com:443, release-assets.githubusercontent.com:443`. Second call `cache`.
  - via proxy: glow `ok download` (674 ms), with the same CONNECTs. Second call `cache`.
- **Outcome:** pass.
- **Evidence:** scratchpad `r28c/live-smoke-test.txt`.

### 2. Installed from the packed tarball (RI2, R6, R7)

- **Environment:** a fresh consumer directory in the scratchpad.
- **Steps:**
  - `npm pack`.
  - `npm install ../jeelvankhede-agentsmyth-1.1.1.tgz`.
  - Import `node_modules/@jeelvankhede/agentsmyth/bin/tools.mjs`.
  - Call `resolveTool` and then `ensureTool` with an unpinned platform (`freebsd-x64`).
- **Expected:**
  - The import resolves `../src/workflow/validators/approval.mjs` inside the installed package.
  - `ensureTool` prints BLOCKED and exits 2.
- **Observed:**
  - `import ok; pins: minisign,glow ; unsupported -> blocked unsupported-platform`.
  - Then `BLOCKED: no pinned minisign 2.0.1 download for freebsd-x64 (minisign)` and `Fix: install minisign 2.x yourself and put it on PATH, or pass --minisign-path <path to minisign 2.x>`, with exit 2.
- **Outcome:** pass.
- **Evidence:** scratchpad `r28c/packcheck/`.

## Generated Output Evidence

- `npm run build` exited 0 at `ba2b6c5` and left the working tree clean (`git status --short` shows only this artifact). So `dist/workflow-bundle.md` already matches source, including its FILE block for `src/workflow/validators/approval.mjs` with `verifyDigest`.
- No `src/workflow/` or `dist/` file changed in the review fix pass (`git diff --stat 3a685bc ba2b6c5 -- dist src/workflow` is empty).
- `validate` reports the adapter shims as current.

## Findings

none. Review F1 and F2 were resolved before Test (review artifact).

**Added at Ship (2026-12-22).** The first CI runs on ubuntu-latest found two defects in the test suite. Both were fixed on this branch.

- **`3f2320b`: fixture archives stored `./member`.** The suite built them with `tar -C src .`. bsdtar matches `member` against `./member` and GNU tar does not, so every install case failed on Linux ("Not found in archive"), and a follow-on crash hid the rest of the suite.
  - Fixed by naming the top-level entries instead of `.`.
  - The new check `FX-member-names` fails on the old form with any tar. Locally, the old form lists `./fixture-test/tool` and the new one `fixture-test/tool`.
  - The product was never affected: the real release archives store plain names (`tar -t` of every pinned asset was checked).
- **`063f420`: the inert-import probe counted Node's own reads.** Node v24.24.0's ESM loader reads module source through the public `fs.readFileSync`.
  - The probe now counts only calls with `tools.mjs` or `approval.mjs` on the stack, matched by real path.
  - The CI log confirms the cause: `calls from outside the modules (Node itself): ["readFileSync","readFileSync"]`.

After the fixes: local `tools:test` 93/93, `tools:mutation` 55/55 killed, and CI run 50875117555 passed, with tools 92/92 on Linux and the zip check skipped.

## Skipped Checks

| Check | Why Skipped | Risk | Owner | Blocks Ship | Manifest IDs |
|---|---|---|---|---|---|
| CI on GitHub Actions (ubuntu-latest) | It needs a push, which waits for the user's approval at Ship. | medium — the Linux runner uses GNU tar, runs as a non-root user, and is where the zip check prints `[SKIP]`. | agent at Ship | yes, until the PR's CI is green | RI5, RI6, R5 |
| Native Windows run | No Windows environment is available. | medium — System32 `tar.exe` with `.zip`, PATHEXT lookup and the rename race are proven only with a stubbed platform. | user (WP-R28 release check) | no | RI3, R5 |
| Native Linux run, including a live download of the Linux pins | The Docker daemon is not running here. CI covers the suite on Linux, but not the live download. | low — the Linux pins were installed from the real archives at the Build gate (11/11, served locally). | agent at Ship (via CI) | no | R1, R5 |
| Live download on x64 and Linux/Windows arm64 hosts | Only darwin-arm64 is available. | low — same as above; every pin's archive and member hash was checked from the real assets. | user | no | R1 |
| Node 24.8.0 exactly (the floor) | Only v24.11.0 is installed. `proxyEnv` landed in 24.5.0, below the floor. | low | agent | no | R3 |

## Architecture Notes

- role: Senior QA
- decision: The live run uses `resolveTool` with `defaultContext()` and only `env`/`binDir` swapped. That is the real transport, CA set, pins and tar.
- decision: The packed-tarball install was added because RI2's import path is the one thing the source-tree suite can't prove. In the repo, `../src` always exists.
- constraint: Only darwin-arm64 is available. Windows remains a unit-level claim.
- downstream:
  - Ship pushes the branch and waits for the PR's CI before asking to merge.
  - Notion's WP-R28c requirement text needs the built-in proxy, the binary hash, the versioned install directory and the `src/` path of `approval.mjs`.

## Sign-Off

- Verifier: Claude (agent), single-agent Test
- Date: 2026-12-21
- Recommendation: ship
