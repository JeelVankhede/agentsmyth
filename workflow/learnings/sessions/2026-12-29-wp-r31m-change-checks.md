---
slug: wp-r31m-change-checks
version: 1
artifact: learning-session
date: 2026-12-29
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r31m-change-checks-v1.md
---

# Raw Learnings - wp-r31m-change-checks v1

## Context

Second piece of agentsmyth 2.0.0's walk-away loop, stage 1.

- **What it adds:** `checkChange`, so code, not an agent's account of its own work, decides whether a package's change stayed inside its plan, left protected files and old tests alone, and kept to the size limit.
- **How the chain ran:** Standard class, single-agent, on `feat/wp-r31m-change-checks` from `origin/release/2.0.0` at `9ea31b4`.
- **Result:** 22 requirements shipped to PR #82, green on ubuntu, macos and windows with Node 20. Review F1–F3 fixed, Test T1 settled by the user, no waivers.

## Candidate Learnings

**LC-1: probe the intent, not only the wording.**
F2 matched RI10's wording ("a `.gitignore` that existed at `base`") but broke the user's Q8 answer ("trust only starting rules"). A line appended to the existing `.gitignore` hid a 900-line file and `checkChange` returned `[]`. Reading the code and rerunning the suite didn't show it; a scratch-repo probe did. F1 was found the same way: myers gave 45 lines, histogram 121. Propose-only.

**LC-2: make local tests as strict as CI.**
`list-submodule-config` passed on macOS because git guessed an identity from the host name, and failed on the ubuntu and windows runners. `user.useConfigOnly=true` reproduced it locally (81/82) and proved the fix (82/82). Pin what the machine would otherwise guess. Propose-only.

**LC-3: gate a phase by the function a check calls.**
This refines CL-3. The suite was wired into CI in Phase 1, which was CL-3's first half. But the gate groups were named by topic (`match-`, `list-`, `ignore-`), and several of those checks call the full `checkChange` that only Phase 4 finished. Propose-only, as a plan-template update (OI-126).

## Raw Notes

- **Assumptions became questions.** The user's "No open questions or assumptions?" turned Q3–Q8 from silent assumptions into decisions. Q5 and Q6 went against the recommendation.
- **The tool flags itself.** Claude Code writes `.claude/scheduled_tasks.lock` and `.claude/worktrees/` into `.git/info/exclude`. Run on this repo, `checkChange` reports them as `outside-plan`. The user chose to keep the check strict and give the problem to WP-R31d (OI-129).
- **check-ignore names the pattern.** `git check-ignore -v -z` prints source, line, pattern and path, so "was this rule there at the start?" is a line comparison against `git cat-file blob <base>:<source>`.
- **Validator YAML vs 2.0.0 YAML.** `lib.mjs` reads `- "a: b"` as `{ '"a': 'b"' }`, while `bin/lib/yaml.mjs` reads it correctly (OI-132).
- **check-artifacts' manifest pattern** has no line anchor, so the text "See `## Requirement Manifest`." in a brief hid the real section (OI-131).
- **Size.** This package is 1,585 lines against 800, and the suite is 836 of them (OI-134).
- **A derived count drifted again.** "19 suites" was written without counting; there are 18.
- **Approval quotes.** `check-lifecycle` needs at least 10 characters of approval evidence. A bare "Yes" is quoted with the question it answered.

## Curator Marks

- promoted-to-curated: none
- consolidated-with: none
- rejected-as-not-general: none
