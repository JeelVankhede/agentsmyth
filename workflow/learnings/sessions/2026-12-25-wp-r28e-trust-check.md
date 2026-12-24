---
slug: wp-r28e-trust-check
version: 1
artifact: learning-session
date: 2026-12-25
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r28e-trust-check-v1.md
---

# Raw Learnings - wp-r28e-trust-check v1

## Context

This was the fourth 2.0.0 work piece: the trust root from git history (`src/workflow/validators/trust-root.mjs`), called by `check-lifecycle` and `check-config`. It was a Standard chain on `feat/wp-r28e-trust-check` off `release/2.0.0`.
- PR #80, merging after this commit.
- 20 IDs shipped, with one scope waiver (`CHANGELOG.md`).
- The Build harness found a bypass (merge -s ours plus history simplification). Review found two P1s, both reproduced by trial: `git replace`/graft forgeries trusted, and rollback to a dropped key. All fixed.
- Follow-ups: OI-129, OI-130.

## Candidate Learnings

**LC-1: a git-history security check pins git's view.**
Use full history, and disable replace refs, grafts and the commit-graph. Test a merge that drops the file.

**LC-2: when Build widens what a check accepts, log what it newly allows, and trial it at Review.**

**LC-3: in this repo, Test opens a draft PR to get CI.**
`ci.yml` runs only for PRs into `release/**`. Ask for the push and the PR together.
