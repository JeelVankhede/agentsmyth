---
slug: wp-r28a-approval-library
version: 1
artifact: learning-session
date: 2026-12-20
source: lifecycle-reflect
upstream:
  - workflow/artifacts/reflect/wp-r28a-approval-library-v1.md
---

# Raw Learnings - wp-r28a-approval-library v1

## Context

This was the first 2.0.0 work piece: the shared approval library (refusals, a minisign 2.x SLH-DSA verifier and canonical artifact hashing). It was built as a Standard chain on `feat/wp-r28a-approval-library` off `release/2.0.0`.
- Merged as PR #76 (`f02f8f7`), with CI green on Node 24.
- 13 IDs shipped, Review findings F1–F5 resolved, no waivers.
- Three follow-ups: OI-122..OI-124.

## Candidate Learnings

**LC-1: branch before the first artifact.**
Each work piece gets its own branch off the release branch, created before the Brief is written. Here, the work started on `release/2.0.0` until the user caught it.

**LC-2: the scope-fence Touches friction recurred.**
It is already noted in the 2026-10-11 session. A raw note didn't prevent it, which suggests it needs a check, not a reminder.

**LC-3: verify an upstream-signed artifact first.**
Checking minisign's own release signature before running the binary proved the parser, the message, the context and the SPKI on independent bytes. It also exposed the tabs-in-trusted-comment assumption.

## Raw Notes

- Node 24.8 docs list OID .22 for SLH-DSA-SHA2-128s; the correct one is .20 (SPKI prefix `3030300b0609608648016503040314032100`).
- `.minisig2` has three lines and no global signature. The main signature covers SHA-256(file) ‖ trusted comment, with context `minisign`.
- Hashing a Buffer through `toString('utf8')` is lossy on invalid UTF-8. Use latin1 for byte-exact text processing, and `[ \t]`, not `\s`, under latin1 (0xA0).
- Shipped source must not name internal work packages (`conformance:test` shipped-neutrality).
- `mutation:audit` only targets files containing `errors.push(`. A library module needs its own mutation harness.
- The hand YAML parser read the quoted `"notion:WP-R28a"` as a mapping. Worked around it; investigation is OI-123.
- `rm`/`rm -rf` in scratch commands got denied; moving files to the scratchpad worked.

## Curator Marks

- promoted-to-curated: none
- consolidated-with: none
- rejected-as-not-general: none
