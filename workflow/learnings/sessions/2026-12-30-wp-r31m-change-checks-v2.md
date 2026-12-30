---
slug: wp-r31m-change-checks
version: 2
artifact: learning-session
date: 2026-12-30
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r31m-change-checks-v2.md
---

# Raw Learnings - wp-r31m-change-checks v2

## Context

- Two slices extended `checkChange` and its regression suite. Ship records all 30 active requirements as shipped.
- Five Review rounds on one package found successively new Git-view classes: filters, replace refs, attribute sources, `core.worktree`, and batch limits.
- Slice 1 measured 1,369 lines; slice 2 measured 1,383, both below the 1,500 warning. The plan's v2 estimate was about 440 lines.
- PR #84 has green hosted CI. PR #85's hosted CI is pending its retargeting to `release/2.0.0`.

## Candidate Learnings

- Build a threat-model matrix around every Git invocation and its environment, config, refs, worktree/index, attributes, filters, path inputs and output limits; exercise each in unstaged, staged and committed states. Propose-only.
- Estimate multi-slice changes by concrete file/category and recalibrate after each measured slice. Propose-only.
- Keep task status and manifest IDs in structured fields consumed by lifecycle gates; prose mentions do not satisfy coverage checks. Propose-only.

## Raw Notes

- Q6/Q8/Q9/Q10/Q11 define the trust rule. Inputs from the starting commit and explicitly trusted global/system configuration are judged under that rule; repo-planted attribute or driver sources are refused, and an identical local copy can be trusted under Q10. Q11 allows a `core.worktree` that resolves to the actual worktree and refuses a redirect.
- Q5 counts converted content from the stored side. A one-line edit to a large LFS-style file can count as a full rewrite and cross the size limit. A converted deletion has the opposite limitation: only stored pointer content is available; OI-139 asks whether to signal that separately.
- Build task records left `in-progress` stopped the first Review entry gate. The coverage validator did not recognize manifest IDs expressed only in prose; structured Changed Files tags resolved that gap.
- Review found another class in each of five rounds. A single matrix spanning every Git input source, invocation and output boundary would have been a better first-pass framing than checking individual code paths only.
- Slice estimates ran far under measured totals: 1,369 and 1,383 actual against about 440 estimated for v2. Final per-slice `numstat` measurements caught that each slice was close to the warning.
- Hosted macOS runner acquisition delayed #84; the successful third attempt did not include code changes. Treat provider capacity cancellations separately from test failures.
- The v2 lifecycle artifacts inspected do not document the provider content-filter interruption, so this raw session does not state it as an established event.
- OI-136–OI-143 remain open. They cover trailing-space/tab decoding, version-aware scope fencing, converted deletion policy, batch byte limits, non-UTF-8 ignore names, a missing converted file-to-folder check and config mutation during a check.

## Curator Marks

- promoted-to-curated: none
- consolidated-with: none
- rejected-as-not-general: none
