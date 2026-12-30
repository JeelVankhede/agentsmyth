---
slug: wp-r31l-checks-run-by-code
version: 1
artifact: learning-session
date: 2026-12-28
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r31l-checks-run-by-code-v1.md
---

# Raw Learnings - wp-r31l-checks-run-by-code v1

## Context

First piece of agentsmyth 2.0.0, now a walk-away loop after the approval-key work was dropped.

- **What it adds:** `agentsmyth verify [--json]`, so code, not an agent, decides whether a repo's checks passed.
- **How the chain ran:** Standard class, single-agent, on `feat/wp-r31l-checks-run-by-code` from `origin/release/2.0.0` at `a334c2b`.
- **Result:** 24 requirements shipped to PR #81, green on ubuntu, macos and windows with Node 20. Review findings F1–F6 were fixed, with no waivers.

## Candidate Learnings

**LC-1: remove the mechanism that causes the defect before guarding it.**
The spec said commands run through the shell. A shell decides the exit code of `a | b` and `a || b`, so the verdict could be wrong.

- My first answer was `bash -eo pipefail`.
- The user rejected it: "That's not a solution, it's a patch!"
- No shell removed pipes, `||`, `;` and quoting from the problem at once.

Ask first, with removal as the recommendation. Propose-only.

**LC-2: an exit-code-only check can pass for the wrong reason.**
`RI8-env-in-run` passed while the fixture was broken, because Node's "Cannot find module" exits 1 just like the intended failure. The check now asserts the JSON `status`. Propose-only.

**LC-3: gate each plan phase on checks it can pass alone.**
- `verify:test` arrived in Phase 1 but was only wired into CI in Phase 7. That left `conformance` r22 and finding-closure F1.2 red for six phases.
- Phases 4 and 5 were gated on a CLI that Phase 6 built.

Propose-only, as a template update.

## Raw Notes

- **Spawn errors:** a missing `cwd` makes spawn raise `ENOENT`, the same code as a missing program. Check cwd before starting, and treat a spawn error after a successful lookup as `fail`, not `not-found`.
- **Quoted `workspace_root`:** all five root-resolution copies read it by pattern, so quotes become part of the path. This was found only because the R4 polyrepo fixture quoted it.
- **Stale `dist/`:** a build left over from another branch printed approval-key text in this one. Rebuild after switching branches.
- **macOS runner:** attempt 1's macOS job was never given a runner (GitHub capacity). Read the job's annotations before treating a `cancel` as a test result.
- **CI logs:** the Windows job log, not the green check, showed that the Windows-only checks ran. A skipped check and a passing one look the same from the checks list.
- **Temp folders:**
  - 7 `agentsmyth-run-*` and 6 `am-verify-inner-*` folders in the macOS temp folder all predate the F6 fix (`2df7543`, 23:38). A full run since then adds none. They can be deleted by hand.
  - About 200 more folders belong to other suites (OI-128).
- **Recurring config gap:** OI-120 (`release.yaml` says `ci.provider: none`) recurred.

## Curator Marks

- promoted-to-curated: LC-1 → CL-1, LC-2 → CL-2, LC-3 → CL-3 (2026-12-28, at the user's request)
- consolidated-with: none
- rejected-as-not-general: none
