---
slug: wp-r28c-tool-downloader
version: 1
artifact: learning-session
date: 2026-12-22
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r28c-tool-downloader-v1.md
---

# Raw Learnings - wp-r28c-tool-downloader v1

## Context

This was the second 2.0.0 work piece: the shared pinned downloader for minisign 2.0.1 and glow 3.0.0 (`bin/tools.mjs`). It was a Standard chain on `feat/wp-r28c-tool-downloader` off `release/2.0.0`.
- PR #78, merging after this commit.
- 14 IDs shipped, Review findings F1 (P2) and F2 (P3) fixed, no waivers.
- At Ship, two CI-only test defects were fixed.
- Follow-ups: OI-125, OI-126.

## Candidate Learnings

**LC-1: push at Test.**
Both CI failures (GNU tar member matching, and the Node v24.24.0 loader reading through public fs) passed on macOS / Node v24.11.0. They surfaced only at Ship.

**LC-2: fixtures must mirror the real artifacts' structure.**
Here that meant plain member names, not `./member`. Add a check that compares the two.

**LC-3: manifest-ID ranges in Changed Files.**
`check-manifest-coverage` doesn't expand them, so `R1–R7` fails `validate`.

## Raw Notes

- GNU tar extracts a named member only on an exact stored-name match. bsdtar also matches `./name`. `tar -C dir .` stores `./`-prefixed names.
- On Node v24.24.0 the ESM loader calls the public `fs.readFileSync` for module source; v24.11.0 doesn't. An inert-import probe must attribute calls by stack.
- macOS `tmpdir()` is `/var/...`, a symlink to `/private/var/...`. ESM stack frames carry the real path, so use `realpathSync` before matching.
- `mkdirSync(dir, { recursive: true })` succeeds on an existing read-only directory. The failure moves to the next write (`mkdtempSync`), so wrap both together.
- `https.Agent({ proxyEnv })` (Node ≥ 24.5) honours lower-case variables and `NO_PROXY` exact, `.suffix` and `*` forms, and tunnels each redirect hop through CONNECT.
- Windows' bsdtar is at `%SystemRoot%\System32\tar.exe`. Git Bash's GNU tar first on PATH can't read `.zip`.
- The committed mutation harness caught a test regression (a probe that couldn't fail) that a green suite hid.
- `validators/approval.mjs` (root) isn't in the npm package. Shipping `src/workflow/validators/approval.mjs` via `files` lets `bin/` import it in both the repo and an install.

## Curator Marks

- promoted-to-curated: none
- consolidated-with: none
- rejected-as-not-general: none
