---
slug: wp-r28a-approval-library
version: 1
artifact: review
status: ready-for-next-phase
created: 2026-12-20
updated: 2026-12-20
manifest_ids: [R1, R2, R3, R4, R5, R6, R7, RI1, RI2, RI3, RI4, RI5, RI6]
upstream:
  - workflow/artifacts/briefs/wp-r28a-approval-library-v1.md
  - workflow/artifacts/plans/wp-r28a-approval-library-v1.md
  - workflow/artifacts/tasks/wp-r28a-approval-library-v1.md
orchestration:
  phase: review
  status: ready-for-next-phase
  next_phase: test
  blockers: []
  user_checkpoint: none
council:
  mode: single-agent
---

# WP-R28a shared approval library - Review

Single-agent review. The task class is Standard, and councils run only for Complex work. Review target: the working-tree diff on `feat/wp-r28a-approval-library` against `release/2.0.0` (`a334c2b`). That covers 8 modified tracked files, the new `approval.mjs`, the new suite and the fixtures.

## Findings

### F1 — P1 — Canonical hashing is lossy on invalid UTF-8, so a byte edit can leave the signed hash unchanged

- Category: security / contract (R5, R6).
- Where: `src/workflow/validators/approval.mjs`, `canonicalBytes` (`input.toString('utf8')`) and `councilSha256` (`readFileSync(path, 'utf8')`).
- What: a Buffer is decoded leniently. Every invalid UTF-8 sequence becomes U+FFFD before hashing, so two files that differ only in invalid bytes canonicalise to the same bytes and hash the same.
- Evidence (trial this session): `artifactSha256(Buffer.from("---\nslug: a\n---\nbody \xff\n","latin1")) === artifactSha256(... "\xfe" ...)` → `true`.
- Why it blocks: the signature covers canonical bytes. An edit that swaps one invalid byte for another in a signed artifact or council file would pass verification. R5 says "everything outside the removed block is kept byte for byte", and this breaks that. Later pieces (R28g sign, R28h verify) would inherit it.
- Fix:
  - Canonicalise at the byte level. Decode with `latin1` (exactly one char per byte), do the BOM, CRLF and line work, then re-encode with `latin1`. String input is UTF-8-encoded first.
  - Match indentation with `/^[ \t]/` rather than `/^\s/`, because under latin1 `\s` also matches byte 0xA0.
  - Apply the same to `councilSha256`.
  - Add a test that distinct invalid byte sequences hash differently, and a mutant for it.

### F2 — P2 — The new rule's "never edit a signed file" contradicts the agent's own job of updating `orchestration:`

- Category: contract / lifecycle (R7).
- Where: `src/workflow/rules.md` `## Human Approval`.
- What: read literally, the rule forbids an agent from updating the `orchestration:` block of an approved artifact. The signature excludes that block on purpose (WP-R28 R7: "the agent keeps updating [it] after approval"). This text ships now, ahead of the gates, and agents read rules.md every session. An agent following it literally would refuse routine lifecycle updates, or treat them as a rule breach.
- Fix: keep the rule sentence verbatim (it's the spec's wording, and `refuse` quotes it), and add a bullet. It should say that the `orchestration:` frontmatter block of a signed artifact is outside the signature and may be updated, that it carries no approval authority, and that gates never read approval state from it.

### F3 — P3 — `formatRefusal` prints the human-approval-only text whatever `rule` it is given

- Category: maintainability (R1).
- Where: `formatRefusal`, STOP branch: `Rule: rules.md#${rule || RULE_ID} — ${RULE_TEXT}`.
- What: a later caller passing another rule id would get that id paired with this rule's text. There is only one rule today, so there's no wrong output yet.
- Fix: print `RULE_TEXT` only when the id is `RULE_ID`; otherwise print the id alone.

### F4 — P3 — BLOCKED uses the `rule` field to carry "what is wrong", undocumented

- Category: maintainability (R1).
- Where: `formatRefusal`, BLOCKED branch.
- What: the spec fixes the signature `refuse({ kind, rule, subject, expected, actual, fix })`, so the field can't be renamed. But nothing tells a caller that for BLOCKED, `rule` is the problem statement.
- Fix: document the field meaning per kind in the comment above `formatRefusal`.

### F5 — P3 — Council sidecar name is a guess the spec doesn't settle (question, not defect)

- Category: contract (R6).
- Where: `councilFileFor`: `brief-v1.md` → `brief-v1.council.md`.
- What: WP-R28 R6 and WP-R29a both write `<artifact>.council.md`. The same specs write the signature as `<artifact>.minisig`, where `<artifact>` is the full file name. Read consistently, that gives `brief-v1.md.council.md`. WP-R29a, which writes the file, isn't built yet. Both forms match the `*.council.md` ignore rule.
- Recommendation: keep the helper as the single definition of the name, and have WP-R29a import it rather than re-deriving it. Ask the user which form they want; the current form reads better. Not blocking: nothing writes a sidecar yet.
- Resolution (2026-12-20, user, verbatim): "brief-v1.council.md". The current `councilFileFor` behaviour stands. WP-R29a must import `councilFileFor`, and Ship records the name on the WP-R28/WP-R29a Notion pages.

## Severity Summary

| Severity | Open | Found | IDs | Status |
|---|---|---|---|---|
| P0 | 0 | 0 | — | — |
| P1 | 0 | 1 | F1 | resolved — byte-level canonicalisation; R5-invalid-utf8-distinct and R6-council-byte-exact |
| P2 | 0 | 1 | F2 | resolved — rules.md carve-out; R7-orchestration-carveout |
| P3 | 0 | 3 | F3, F4, F5 | F3/F4 resolved; F5 resolved by the user: `brief-v1.council.md` (current form kept) |

## Requirement Coverage

| Manifest ID | Status | Notes |
|---|---|---|
| R1 | covered | Exit codes, prefixes, fields and the hook are tested in child processes. F3/F4 are polish. |
| R2 | covered | No-waiver cases + a source check that `refuse` has one exit and no env/waiver lookup. |
| R3 | covered | Official fixtures; each malformed case named; Ed25519 rejected for key and both signature variants. |
| R4 | covered | Official signature verifies; file, comment, key, key-id and context tampering each fail. Release-asset verification is logged in the task. |
| R5 | covered | After the F1 fix: byte-exact, including invalid UTF-8 and the 0xA0 indentation case. |
| R6 | covered | `councilSha256` byte-exact after F1. Sidecar name settled by the user (F5): `<name>.council.md` with `.md` replaced. |
| R7 | covered | Rule plus the orchestration carve-out (F2) in src and dist. |
| RI1 | covered | `package.json` diff: engines + script only. |
| RI2 | covered | Bundle FILE block present; consumer sweep 10/10. |
| RI3 | covered | Fixtures + README with provenance; the suite passes with no minisign on PATH. `* -text` keeps bytes exact on Windows checkouts. |
| RI4 | covered | Wrapper behaviour cited (`bin/agentsmyth.mjs:322-338`, `.githooks/pre-commit`); follow-up for R28h recorded in the task. |
| RI5 | covered | All suites green, mutation audit 0/248, hand pass 42/42. Must be re-run after the F1–F4 fixes. |
| RI6 | covered | engines, lockfile, three workflows, changelog; runtime probe → BLOCKED exit 2 tested. CI on Node 24 is still to be shown at Ship. |

## Architecture Notes

- role: Reviewer
- decision: F1 is P1 rather than P0. Nothing calls the library yet, so no gate is weakened today. It still blocks, because R28g would sign over these bytes and a fix after real signatures exist would invalidate them.
- decision: F2 is P2 because the text ships with this change and agents read it immediately, even though no gate enforces it yet.
- constraint: the rule sentence and `refuse` signature are spec-verbatim, so the fixes add around them rather than rewording.
- tradeoff: the parser refuses trailing content after line 3, which minisign ignores. Accepted as deliberate strictness: the official binary never writes it, and it's recorded in the task.
- downstream: after the Build fixes, re-run `approval-lib:test`, the hand mutation pass (with new mutants for F1), `conformance:test`, `build` and `validate`. Then Review v1 is updated to resolved and Test may start.

## Verification Reviewed

- Task Command Results: build, validate, violations 123/123, conformance 57/57, finding-closure 53/53, consumer-sweep 10/10, approval-lib 85/85, every other `:test` suite green, mutation audit `0/248 rules undefended`, hand pass 42/42 killed. All taken from this session's output.
- Release-asset check: `approval.mjs` verified `minisign-2.0.1-macos.zip.minisig2` against the published key (key id `EC397B3FC88C4E9D`), and a flipped byte failed. The binary was run only after that.
- Not yet evidenced: CI on Node 24 (Ship, after push), and the Windows checkout behaviour of the `-text` attribute (relies on git semantics; no Windows run).

## Residual Risk

- Windows is untested locally. Relies on `.gitattributes` `-text` and LF-normalising canonicalisation.
- Node 22 users are cut off by 2.0.0. This is intended (user decision Q3) and stated in the changelog.
- `_setRuntimeProbe` and `setRunRecordWriter` are exported seams in shipped code. Neither can change a verification result or a refusal's exit code: the probe only gates the capability check, and writer errors are swallowed.

## Re-review

Re-reviewed after the Build fix pass logged in the task artifact:

- **F1:** `normalizedBinary` decodes with `latin1` and re-encodes with `latin1`, so canonicalisation is byte-exact. The earlier trial input now hashes differently, asserted by `R5-invalid-utf8-distinct`. A mutant restoring the lenient decode is killed.
- **F2:** the carve-out bullet is present and the rule sentence is unchanged.
- **F3/F4:** confirmed in source and covered by `R1-rule-text-scoped`.
- **Full rerun:** every suite and `validate` exit 0. The scope-fence correction to the plan's Phase 1 Touches is a precision fix; the Repo Impact Map already named those paths.

## Recommendation

**Approve for Test.** F5 (sidecar name) is resolved by the user: `brief-v1.council.md`.
