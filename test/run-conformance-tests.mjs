#!/usr/bin/env node
// Contract-conformance tests (audit-remediation R10/R11/R12). Runs the REAL validators against
// static fixtures to prove the whole "validator ↔ documented contract" bug class stays fixed:
//   R12 — check-starter-blocks validates every real starter block, and fails a seeded broken one.
//   R11 — check-artifacts accepts the documented `-p<P>` task filename.
//   R10 — check-waivers suppresses enum/table false-positives yet still catches a real prose claim.
import { spawnSync, execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const V = (name) => join(repoRoot, 'src', 'workflow', 'validators', `${name}.mjs`);

function run(validator, args, env = {}) {
  const r = spawnSync(process.execPath, [validator, ...args], {
    cwd: repoRoot, encoding: 'utf8',
    env: { ...process.env, AGENTSMYTH_WF: 'src/workflow', ...env },
  });
  return { status: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
}

let passed = 0, failed = 0;
const check = (id, desc, cond) => {
  if (cond) { console.log(`[PASS] ${id}: ${desc}`); passed++; }
  else { console.error(`[FAIL] ${id}: ${desc}`); failed++; }
};

// R12 positive — all real starter blocks validate.
const sbAll = run(V('check-starter-blocks'), []);
check('r12-all', 'every real starter block frontmatter validates', sbAll.status === 0);

// R12 negative — seeded broken starter block (map-form upstream) is rejected.
const sbBad = run(V('check-starter-blocks'), ['--file', 'test/fixtures/conformance/broken-output-schema.md']);
check('r12-bad', 'seeded map-form starter block is rejected',
  sbBad.status !== 0 && /upstream/.test(sbBad.out));

// R13/R12 body-format guard — the plan starter block's phase labels must be the bold
// `**Manifest IDs:**` / `**Exit gate:**` that check-phase-map parses, so a plan authored from it
// isn't orphaned. Closes the review P3 "body-format is unguarded" for the concrete instance found.
const planSchema = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-plan/references/output-schema.md'), 'utf8');
const planStarter = (planSchema.split('## Starter Block')[1] || '').match(/```markdown\n([\s\S]*?)```/)?.[1] || '';
check('r13-format', 'plan starter block uses bold phase labels check-phase-map requires',
  /- \*\*Manifest IDs:\*\*/.test(planStarter) && /- \*\*Exit gate:\*\*/.test(planStarter));

// R19 (OI-63/OI-68) — the plan starter block must carry the `## Assumptions Verified` table that
// check-assumptions requires whenever the upstream brief declares A IDs. It was absent, so a plan
// copied verbatim from the starter block failed `npm run validate`. Lock the section AND its three
// parsed columns (id, status, evidence/question) so the pair can't drift apart again.
check('r19-assumptions-section', 'plan starter block carries ## Assumptions Verified',
  /^## Assumptions Verified$/m.test(planStarter));
check('r19-assumptions-columns', 'Assumptions Verified table has the 3 columns check-assumptions parses',
  /\| Assumption ID \| Status \| Evidence \/ Question \|/.test(planStarter));

// R11 — `-p<P>` task filename is accepted (no filename error for the probe).
const art = run(V('check-artifacts'), ['--dir', 'test/fixtures/conformance/tasks-dir']);
check('r11-psuffix', '-p<P> task filename not rejected',
  !/probe-v1-p1\.md filename must match/.test(art.out));

// R11 aggregation — when a slug has multiple `-p<P>` tasks at the same version, the phase gate must
// require EVERY part ready, not pass on one arbitrarily. Fixture: p1 ready, p2 in-progress.
const agg = run(V('check-lifecycle'), ['--phase', 'review', '--slug', 'multi'],
  { AGENTSMYTH_WF: 'test/fixtures/conformance/multipart' });
check('r11-aggregate', 'phase gate fails when a sibling -p task is not ready',
  agg.status !== 0 && /multi-v1-p2\.md has status "in-progress"/.test(agg.out));

// R10 negative — a real prose waiver claim is still caught.
const wv = run(V('check-waivers'), ['--dir', 'test/fixtures/conformance/waivers-dir'], { AGENTSMYTH_HOME: 'src/workflow' });
check('r10-detect', 'genuine prose waiver claim still flagged',
  /unstructured waiver claim/.test(wv.out) && /waived the R5 gate/.test(wv.out));

// R10 — an action claim inside a TABLE cell is still caught (enum cells stay exempt).
const wvt = run(V('check-waivers'), ['--dir', 'test/fixtures/conformance/table-claim'], { AGENTSMYTH_HOME: 'src/workflow' });
check('r10-table', 'action waiver claim in a table cell still flagged',
  /unstructured waiver claim/.test(wvt.out) && /waived R7's verification gate/.test(wvt.out));

// R4 — a waived-Test verify is a well-formed, ship-gate-ready artifact: its ## Waivers table passes
// completeness (6 fields), and it declares ready-for-next-phase + hold-with-waiver (so
// check-lifecycle --phase ship accepts it and the waiver stays visible).
const wt = run(V('check-waivers'), ['--dir', 'test/fixtures/conformance/waived-test'], { AGENTSMYTH_HOME: 'src/workflow' });
check('r4-waiver-complete', 'waived-Test verify passes waiver completeness (no false-positive)',
  wt.status === 0);
import { existsSync, readdirSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

// lib.mjs resolves its definitions root from repo-profile.yaml's `definitions_root`, which points
// at the machine-local ~/.agentsmyth/workflow — and exits at import time when that path is absent.
// A developer machine has it; a CI runner does not, so importing lib.mjs directly made this suite
// pass locally and die on a fresh checkout with "global definitions root not found". The env
// override is what the validators themselves are run under (see scripts/validate-template.mjs), so
// it is set here BEFORE the dynamic import — a static import is hoisted and would run first.
process.env.AGENTSMYTH_HOME ??= 'src/workflow';
const { validateSchema } = await import('../src/workflow/validators/lib.mjs');
const wtDoc = readFileSync(join(repoRoot, 'test/fixtures/conformance/waived-test/verify/probe-v1.md'), 'utf8');
check('r4-gate-ready', 'waived-Test verify is ready-for-next-phase + hold-with-waiver',
  /status: ready-for-next-phase/.test(wtDoc) && /Recommendation: hold-with-waiver/.test(wtDoc));

// Manifest-ID parser hardening — check-manifest-coverage.mjs's structured-tag scan must not
// treat an incidental compound-token mention (e.g. "WP-R7-T7.2") or unrelated prose ("...so R6
// has...") as a manifest ID claim, while still crediting a real "— ID:" tag.
const mid = run(V('check-manifest-coverage'), ['--dir', 'test/fixtures/conformance/manifest-id-false-positive']);
check('mid-false-positive', 'compound-token and incidental prose mentions are not treated as manifest ID claims',
  mid.status === 0);

// WP-R31m v2 Q2 — a review of version N is judged only against the slug's tasks of version N or
// lower (every -p<P> part included). A review cannot be judged against a task written after it.
// multi: review v1 sees task v1 only; review v2 sees v1 plus both v2 parts. single: reviews v1 and
// v2 over one v1 task, the shape that already passed.
const mcv = run(V('check-manifest-coverage'), ['--dir', 'test/fixtures/conformance/manifest-coverage-versioned']);
check('coverage-versioned', 'a review is checked only against tasks of its own version or lower',
  mcv.status === 0 &&
  /reviews\/multi-v1\.md against 1 task artifact\(s\)/.test(mcv.out) &&
  /reviews\/multi-v2\.md against 3 task artifact\(s\)/.test(mcv.out) &&
  /reviews\/single-v2\.md against 1 task artifact\(s\)/.test(mcv.out));

// Manifest-ID parser hardening — check-phase-map.mjs must parse a `**Manifest IDs:**` line
// carrying a parenthetical annotation (e.g. "RI2 (partial)", "RI1 (infra supporting R2, R3, R4,
// R7 verification)"), crediting only the intended ID without orphaning it or spuriously
// extracting the IDs named inside the parenthetical prose.
const pmp = run(V('check-phase-map'), ['--dir', 'test/fixtures/conformance/phase-map-parenthetical']);
check('phase-map-parenthetical', 'parenthetical annotation on a Manifest IDs line is parsed correctly',
  pmp.status === 0);

// Manifest-ID parser hardening (Review follow-up) — check-coverage-ledger.mjs's waiverIds()
// must credit a base ID mentioned only via a hyphenated sub-label (e.g. "RI5-a" crediting
// "RI5"), while still excluding a genuine WP-R#-style compound-token mention ("WP-R7-T7.2")
// as a real waiver claim for the ID it happens to contain.
const cls = run(V('check-coverage-ledger'), ['--dir', 'test/fixtures/conformance/coverage-ledger-sublabel']);
check('coverage-ledger-sublabel', 'hyphenated sub-label credits base ID; compound-token mention still excluded',
  cls.status !== 0 &&
  /manifest ID R7 is marked dropped\/removed with no matching Waivers entry/.test(cls.out) &&
  !/manifest ID RI5 is marked dropped/.test(cls.out));

// R14 (OI-29) — check-waivers.mjs's negation regex must exempt "rather than ... a waiver"
// prose, the exact construction that caused a genuine CI failure on PR #41 (see
// workflow/artifacts/open-items.yaml OI-29), while still catching a real prose claim.
const rt = run(V('check-waivers'), ['--dir', 'test/fixtures/conformance/waiver-rather-than'], { AGENTSMYTH_HOME: 'src/workflow' });
check('r14-rather-than', '"rather than ... a waiver" prose is not flagged as an unstructured claim',
  rt.status === 0);

// R16 (OI-38) — lifecycle-test's Skipped Checks Starter Block must show all 6 columns
// check-skipped-accounting.mjs actually requires (driven by verification.yaml's
// skipped_checks.required_fields), not the stale 5-column shape that omitted Manifest IDs.
const schemaText = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-test/references/output-schema.md'), 'utf8');
const skippedChecksHeader = schemaText.match(/## Skipped Checks\n\n(\| [^\n]+ \|)/)?.[1] ?? '';
check('r16-skipped-checks-columns', 'Skipped Checks Starter Block table has all 6 required columns',
  /Manifest IDs/.test(skippedChecksHeader) && skippedChecksHeader.split('|').length - 2 === 6);

// R15 (OI-37) — check-scope-fence.mjs's phaseTouches() boundary regex must recognize a
// bullet-dash-prefixed "- Work:"/"- Exit gate:" label (this repo's own plan convention),
// not just a whitespace-only-prefixed one, so a phase's Touches capture stays bounded
// instead of silently absorbing a later, unrelated backtick-quoted path as covered.
const sfb = run(V('check-scope-fence'), ['--dir', 'test/fixtures/conformance/scope-fence-bullet-boundary']);
// WP-R21 positive control — a well-formed council brief must PASS check-council-record, and must
// print the summary line. Without this, the 15 rejection fixtures in the violations suite would be
// satisfied by a validator that rejects everything.
const cwf = run(V('check-council-record'), ['--dir', 'test/fixtures/conformance/council-wellformed']);
check('r21-council-wellformed', 'well-formed council brief passes check-council-record',
  cwf.status === 0);
check('r21-council-summary', 'check-council-record reports texture, not a bare pass',
  /summary: \d+ council brief\(s\), \d+ council review\(s\), \d+ round\(s\), \d+ finding\(s\)/.test(cwf.out) &&
  /\d+ recall-only hypothes\(es\) accepted without corroboration/.test(cwf.out) &&
  /\d+ citation\(s\) mechanically resolved vs \d+ shape-checked only/.test(cwf.out));

// WP-R21 R15 anti-drift — lifecycle-think's SKILL.md must keep naming the eight pipeline stages the
// validator and council skill are written against. Same doc-drift class as R12/R13/R16/R19: the
// contract and its documentation rot apart unless something pins them together.
const thinkSkill = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-think/SKILL.md'), 'utf8');
check('r21-think-stages', 'lifecycle-think SKILL.md names all eight pipeline stages in order',
  ['Stage 1 — Classify and locate', 'Stage 2 — Frame requirements and assign evidence classes',
   'Stage 3 — Fan out', 'Stage 4 — Challenge', 'Stage 5 — Consolidate',
   'Stage 6 — Assess and decide', 'Stage 7 — Write the brief', 'Stage 8 — Log the run']
    .every((s, i, arr) => {
      const idx = thinkSkill.indexOf(s);
      return idx !== -1 && (i === 0 || idx > thinkSkill.indexOf(arr[i - 1]));
    }));

// WP-R21 R8 — the preserved single-agent path must stay a verbatim copy, not a paraphrase. A
// "preserved" path that drifts into a reconstruction is not a rollback surface.
const sap = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-think/references/single-agent-path.md'), 'utf8');
check('r21-single-agent-verbatim', 'preserved single-agent path retains the pre-R21 workflow steps verbatim',
  /1\. Classify task as Trivial, Standard, or Complex\./.test(sap) &&
  /11\. Set `orchestration\.status` to `blocked-for-user` when questions remain, otherwise `ready-for-next-phase` with `next_phase: plan`\./.test(sap) &&
  /skill_trigger_log` entry for every evaluated trigger \(ran or skipped, with reason\)\./.test(sap));

// The council validator is only reachable in a consumer repo if a skill names it. `agentsmyth
// check` hardcodes two validator filenames, and scripts/validate-template.mjs — where it is
// registered here — is not in package.json "files", so it never ships. The skill's Exit Gate is
// therefore the only route a consumer has to it, and an unpinned mention rots silently.
check('r21-validator-named', 'lifecycle-think Exit Gate names check-council-record.mjs',
  /check-council-record\.mjs/.test(thinkSkill));

// Taper coherence is stated in three places and implemented in one. The implementation gates on the
// previous round's `Items closed` cell; the prose said "a decrease in open items", which is a
// different test and one the validator has never run — items also open mid-run. Same anti-drift
// shape as r21-validator-named: pin the wording to the implementation, since a README that argues
// for the validator while describing a rule it does not enforce undoes its own argument.
const validatorsReadme = readFileSync(join(repoRoot, 'src/workflow/validators/README.md'), 'utf8');
check('r21-taper-wording', 'skill and validators README describe taper coherence as the Items closed test',
  /Items closed/.test(thinkSkill) && /Items closed/.test(validatorsReadme) &&
  !/decrease in open items/.test(thinkSkill) && !/decrease in open items/.test(validatorsReadme));

// The termination enum lives in two places that must agree: TERMINATIONS in the validator, and
// termination_reason.enum in the artifact schema. Pinning the prose instead only pinned the
// SENTENCES — both negatives were literal strings from the superseded text, so any paraphrase
// reintroducing max-rounds walked through, and a blanket token ban is unavailable because the skill
// legitimately names it in the paragraph explaining its removal. Compare the two lists directly:
// string-independent, and there is no wording that satisfies it while the contracts disagree.
const councilValidatorSrc = readFileSync(join(repoRoot, 'src/workflow/validators/check-council-record.mjs'), 'utf8');
const validatorTerminations = (councilValidatorSrc.match(/const TERMINATIONS = \[([^\]]*)\]/)?.[1] ?? '')
  .split(',').map((t) => t.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
const artifactSchema = readFileSync(join(repoRoot, 'src/workflow/schemas/artifact-frontmatter.schema.yaml'), 'utf8');
const schemaTerminations = (artifactSchema.match(/termination_reason:[\s\S]*?enum:\n((?:\s*- [^\n]+\n)+)/)?.[1] ?? '')
  .split('\n').map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean);
check('r21-termination-enum', 'validator TERMINATIONS and schema termination_reason.enum are the same list',
  validatorTerminations.length > 0 &&
  schemaTerminations.length > 0 &&
  validatorTerminations.join('|') === schemaTerminations.join('|'));

// WP-R22 P3-5 — the shipped fan-out defaults are restated in six documents. Nothing derived them,
// so changing agent-behavior.yaml would leave five files asserting the old numbers. Pinned against
// the config rather than against each other, so the config stays the single source.
const behaviorYaml = readFileSync(join(repoRoot, 'src/workflow/agent-behavior.yaml'), 'utf8');
const perPhase = behaviorYaml.match(/per_phase:\s*\n\s*think:\s*\n\s*default_fan_out:\s*(\d+)\s*\n\s*review:\s*\n\s*default_fan_out:\s*(\d+)/);
const phaseCapsDoc = readFileSync(join(repoRoot, 'src/workflow/skills/dispatch-subagents/references/phase-caps.md'), 'utf8');
const configMapDoc = readFileSync(join(repoRoot, 'src/setup/references/config-map.md'), 'utf8');
const reviewSkillDoc = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-review/SKILL.md'), 'utf8');
check('r22-fan-out-defaults-agree', 'every document restating the fan-out defaults matches agent-behavior.yaml',
  Boolean(perPhase) &&
  new RegExp(`\\| \`think\` \\| ${perPhase[1]} \\|`).test(phaseCapsDoc) &&
  new RegExp(`\\| \`review\` \\| ${perPhase[2]} \\|`).test(phaseCapsDoc) &&
  new RegExp(`default_fan_out\` is \\*\\*${perPhase[2]}\\*\\*`).test(phaseCapsDoc) &&
  new RegExp(`${perPhase[1]} for Think and ${perPhase[2]} for Review`).test(configMapDoc) &&
  new RegExp(`default ${perPhase[2]}`).test(reviewSkillDoc));

// Every test suite must be RUN by CI, for the same reason every validator must be wired: a suite in
// package.json that no workflow invokes is counted as coverage and provides none. tuning-merge and
// commit-coverage sat in exactly that state, and tuning-merge held the only automated evidence for
// per-repo council tuning. Release is checked too — a suite that gates CI but not the publish is a
// gap at the moment it matters most.
const pkgScripts = Object.keys(JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).scripts)
  .filter((name) => name.endsWith(':test'));
const ciYml = readFileSync(join(repoRoot, '.github/workflows/ci.yml'), 'utf8');
const releaseYml = readFileSync(join(repoRoot, '.github/workflows/release.yml'), 'utf8');
const notInCi = pkgScripts.filter((name) => !ciYml.includes(`npm run ${name}`));
const notInRelease = pkgScripts.filter((name) => !releaseYml.includes(`npm run ${name}`));
check('r22-every-suite-runs-in-ci', 'every :test script is invoked by CI and by release',
  notInCi.length === 0 && notInRelease.length === 0,
  notInCi.length || notInRelease.length ? `ci: ${notInCi.join(', ') || 'none'} | release: ${notInRelease.join(', ') || 'none'}` : '');

// WP-R25 F1 — every phase skill must tell the agent to run its own phase gate at entry.
//
// This exists because a rule can be correct, reachable, fixture-covered and mutation-defended while
// nothing in the shipped product ever invokes it. The council capability gate was exactly that: the
// commit hook's phase map cannot emit `think`, the router's gate instruction is scoped to
// Build/Review/Test/Ship writes, and `lifecycle-think/SKILL.md` was the only phase skill of seven
// with no `agentsmyth check --phase` line — so the one blocking rule this package added had no
// invoker at all. Every suite passed while that was true, because each asserted the behaviour it
// named and none asked whether a consumer reaches it.
//
// Asserting the WIRING rather than the rule is the point. A fix without this assertion regresses the
// next time someone edits a skill or the hook's phase map, silently and with every suite green.
const PHASE_SKILLS = ['think', 'plan', 'build', 'review', 'test', 'ship', 'reflect'];
const missingGateLine = PHASE_SKILLS.filter((phase) => {
  const src = readFileSync(join(repoRoot, 'src', 'workflow', 'skills', `lifecycle-${phase}`, 'SKILL.md'), 'utf8');
  return !new RegExp(`agentsmyth check --phase ${phase}\\b`).test(src);
});
check('r25-every-phase-skill-invokes-its-gate', 'every phase skill runs its own phase gate at entry',
  missingGateLine.length === 0,
  missingGateLine.length ? `no \`agentsmyth check --phase <phase>\` line in: ${missingGateLine.join(', ')}` : '');

// The mutation audit is the one suite the sweep above cannot catch, because it is deliberately not
// named `:test` — it costs tens of minutes and must not run on every push. That exemption is what
// makes it easy to lose: it was added, recorded a baseline, and was invoked by nothing. Pin it to
// release explicitly, so the ratchet has a run that actually enforces it.
check('r22-mutation-audit-runs-at-release', 'the mutation-coverage ratchet is invoked by the release workflow',
  releaseYml.includes('npm run mutation:audit'),
  releaseYml.includes('npm run mutation:audit') ? '' : 'release.yml never invokes mutation:audit');

// WP-R22 P1-7 — the Ship closure gate must be scoped to the chain being shipped. Unscoped, one
// chain's unsettled finding blocked every other chain AND re-failed every ship artifact already
// committed, because a historical release cannot answer for a finding raised after it shipped. This
// repo's own Review council broke the tree with it: writing 56 ledger rows failed 26 past ship
// artifacts at once. The fixture ships an unrelated chain's ship artifact beside a pending row that
// belongs to a different chain — it must pass.
const shipScoped = run(V('check-release-readiness'), ['--dir', 'test/fixtures/conformance/ship-gate-chain-scoped']);
check('r22-ship-gate-chain-scoped', "another chain's pending finding does not block this chain's ship",
  shipScoped.status === 0);

// WP-R25 F10 — `depth: shallow` must be USABLE. The web spot-check rule had no depth branch, so a
// shallow council — defined by this package as running no challenge stage — was rejected the moment
// any member filed a web citation, demanding a challenger it had just been told not to dispatch.
// This is a positive control because no negative fixture can prove a rule stopped over-firing: the
// fixture is a shallow record with web findings and no challenger, and it must pass.
// WP-R25 F19 — the blocking item's documented way out must exist for the repos that receive it.
//
// Step 5a.3 of the setup skill told the reader to open
// `.agentsmyth/assets/adapters/<tool>/council-member.md`. Only `init` creates `.agentsmyth/`, setup
// deletes it on completion, and `check-setup-complete` REQUIRES it gone — while the blocking
// capability item is appended to already-existing repos by `upgrade`. So the one population holding
// the gate had no copy of the file the remedy names.
//
// Both halves are asserted, because fixing either alone leaves the path broken: the templates must
// ride in the bundle (so `prepare` installs them into the definitions tree), and the skill must
// resolve them from there rather than from the staging directory.
{
  const bundle = readFileSync(join(repoRoot, 'dist', 'workflow-bundle.md'), 'utf8');
  const bundled = [...bundle.matchAll(/<!-- FILE: (workflow\/adapters\/[^/]+\/council-member\.md) -->/g)].map((m) => m[1]);
  check('r25-council-member-templates-bundled',
    'every adapter ships its council-member template inside the workflow bundle',
    bundled.length === 5,
    `bundle declares ${bundled.length} of 5: ${bundled.join(', ')}`);

  // Scoped to the first council-member reference in the file rather than to a section slice.
  // Slicing between "Step 5a.3" and "Step 5a.2" produced an EMPTY string, because 5a.2 is
  // cross-referenced earlier in the document than 5a.3 is defined — so the assertion failed while
  // the instruction it was checking was already correct. An empty haystack is the worst shape for a
  // conformance check: it can only ever report a failure that is about itself.
  const setupSkill = readFileSync(join(repoRoot, 'src', 'setup', 'SKILL.md'), 'utf8');
  const firstRef = setupSkill.slice(0, setupSkill.indexOf('council-member.md') + 'council-member.md'.length);
  check('r25-council-member-resolved-from-definitions',
    'the tier-resolution step reads the template from the definitions tree, not the deleted staging dir',
    firstRef.endsWith('<definitions_root>/adapters/<tool>/council-member.md'),
    `the first council-member reference is "...${firstRef.slice(-70)}"`);
}

// 1.1.1 — the council-member render instruction lives in THREE places, and all three must agree with
// the templates they describe. Setup step 5a.3 reaches a fresh init; router step 5 reaches every later
// session; the model_tier item's own hint reaches an agent that resolves the item without the router.
// They exist because the upgrade population has no setup skill, and they drift independently.
//
// The first version of this check found a defect that shipped in 1.1.0 in every copy: each said to
// write the definition to "the path named in the template's first line", which is true of NO
// template — four open with a heading and Claude's with frontmatter; all five name the destination on
// a `Placed at` line. So the expectations are derived from the templates rather than restated here:
// a renamed token or a moved path line fails this check instead of shipping.
{
  const adapters = ['claude', 'codex', 'copilot', 'cursor', 'windsurf'];
  const templates = adapters.map((a) => ({
    adapter: a,
    text: readFileSync(join(repoRoot, 'src', 'adapters', a, 'council-member.md'), 'utf8'),
  }));
  const tokens = [...new Set(templates.flatMap((t) => t.text.match(/<COUNCIL-[A-Z]+>/g) ?? []))].sort();
  const placed = templates.map((t) => ({ adapter: t.adapter, path: (t.text.match(/^Placed at `([^`]+)`/m) ?? [])[1] }));

  const setupComplete = readFileSync(join(repoRoot, 'src', 'workflow', 'validators', 'check-setup-complete.mjs'), 'utf8');
  const expectedPaths = [...(setupComplete.match(/memberDefinitionPaths = \[([\s\S]*?)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const badPlaced = placed.filter((p) => !p.path || !expectedPaths.includes(p.path));
  check('r26-council-member-placed-at-matches-setup-check',
    "every template names its destination on a `Placed at` line that check-setup-complete looks for",
    tokens.length > 0 && badPlaced.length === 0 && expectedPaths.length === adapters.length,
    `tokens: ${tokens.join(', ') || 'none'} | unmatched: ${badPlaced.map((p) => `${p.adapter}=${p.path ?? 'no Placed at line'}`).join(', ') || 'none'} | setup-check paths: ${expectedPaths.length}`);

  const setupSkill = readFileSync(join(repoRoot, 'src', 'setup', 'SKILL.md'), 'utf8');
  const stepStart = setupSkill.indexOf('#### Step 5a.3');
  const stepEnd = setupSkill.indexOf('\n#### ', stepStart + 1);
  const router = readFileSync(join(repoRoot, 'src', 'workflow', 'router.md'), 'utf8');
  const tierStart = router.indexOf('**`tuning.council.model_tier`**');
  const tierEnd = router.indexOf('\n6. ', tierStart);
  const cli = readFileSync(join(repoRoot, 'bin', 'agentsmyth.mjs'), 'utf8');
  const tierSpec = cli.indexOf("field: 'tuning.council.model_tier'");
  const hintStart = cli.indexOf("hint: '", tierSpec);
  const hintEnd = cli.indexOf("',\n", hintStart);

  const copies = [
    { name: 'setup step 5a.3', text: stepStart === -1 ? '' : setupSkill.slice(stepStart, stepEnd === -1 ? undefined : stepEnd) },
    { name: 'router step 5', text: tierStart === -1 ? '' : router.slice(tierStart, tierEnd === -1 ? undefined : tierEnd) },
    { name: 'model_tier hint', text: tierSpec === -1 || hintStart === -1 ? '' : cli.slice(hintStart, hintEnd) },
  ];
  const problems = [];
  for (const c of copies) {
    // An empty slice can only ever fail about itself (see r25 above), so it is reported as such.
    if (c.text.length < 40) { problems.push(`${c.name}: section not found`); continue; }
    const missing = [
      ...(c.text.includes('<definitions_root>/adapters/<tool>/council-member.md') ? [] : ['the definitions-tree template path']),
      ...tokens.filter((t) => !c.text.includes(t)),
      ...(c.text.includes('Placed at') ? [] : ['the `Placed at` destination']),
      ...(/first line/.test(c.text) && !/used to say/.test(c.text) ? ['still says "first line"'] : []),
      ...(/waived/i.test(c.text) ? [] : ['what to do when the item is waived']),
    ];
    if (missing.length) problems.push(`${c.name}: ${missing.join(', ')}`);
  }
  check('r26-council-member-render-instruction-agrees',
    'setup step 5a.3, router step 5 and the model_tier hint give the same render instruction the templates support',
    problems.length === 0, problems.join(' | '));
}

// WP-R25 F22 — the positive half: a record that DOES name the definition each member was dispatched
// from must pass. Without this the negative fixture alone would be satisfied by a rule that rejects
// every record, which is the failure mode a one-sided rule actually has.
const namedDefinition = run(V('check-council-record'), ['--dir', 'test/fixtures/conformance/council-member-definition-named']);
check('r25-council-member-definition-named-validates',
  'a council record naming the definition each member ran from is accepted',
  namedDefinition.status === 0,
  namedDefinition.status === 0 ? '' : `rejected: ${(namedDefinition.stdout || '').split('\n').filter((l) => l.startsWith('- ')).join(' | ')}`);

// And this repo owes itself the file, because it dogfoods its own lifecycle and resolves a tier.
// F22 found it had none — a tier configured and nothing expressing it — so its own Review council
// members ran on the host default. Asserted here so the next council here cannot quietly do the same.
check('r25-this-repo-has-a-member-definition',
  'this repo renders the council member definition its own resolved tier requires',
  existsSync(join(repoRoot, '.claude', 'agents', 'agentsmyth-council-member.md')),
  '.claude/agents/agentsmyth-council-member.md is absent while repo-profile.yaml resolves a tier');

const shallowWeb = run(V('check-council-record'), ['--dir', 'test/fixtures/conformance/council-shallow-web']);
check('r25-shallow-council-with-web-findings-validates',
  'a shallow council record carrying web findings and no challenger is accepted',
  shallowWeb.status === 0,
  shallowWeb.status === 0 ? '' : `check-council-record rejected it: ${(shallowWeb.stdout || '').split('\n').filter((l) => l.startsWith('- ')).join(' | ')}`);

// WP-R22 RI10 (OI-81) — the negative half of the per-question join, which is the whole reason the
// change was made. A genuinely external question, resting on web alone and naming a bucket whose
// classification names only web, must NOT be flagged. Under the old brief-wide approximation it
// was, because some other requirement in the brief happened to be repo-classified.
const ceq = run(V('check-council-record'), ['--dir', 'test/fixtures/conformance/council-external-question']);
check('r22-external-question-not-flagged', 'a question whose own bucket is external passes on web evidence',
  ceq.status === 0);

// WP-R22 RI8 — the quality figure must be computed over BOTH ledger files. The fixture holds one
// pending row in the active file and two closed rows in the archive, so a tally taken from the
// active file alone reports "0 proved real" and fails this check. That is the whole hazard the
// two-file split creates: rotation keeps the working file lean, and a figure read from it silently
// stops being a baseline while still looking like one.
const fq = run(V('check-finding-quality'), ['--dir', 'test/fixtures/conformance/finding-quality-both-files']);
check('r22-finding-quality-spans-both-files', 'quality tally counts active and archived rows together',
  fq.status === 0 &&
  /1 proved real, 1 noise, 0 waived, 0 unresolved at reflect, 1 pending/.test(fq.out) &&
  /% of settled findings proved real/.test(fq.out));

// Absence is valid. A repo that has never run a Review council has no ledger, and a checker that
// failed on absence would make the feature mandatory by the back door.
const fqAbsent = run(V('check-finding-quality'), ['--dir', 'test/fixtures/conformance/council-wellformed']);
check('r22-finding-quality-absent-ok', 'a repo with no ledger passes rather than failing',
  fqAbsent.status === 0 && /no finding-quality ledger/.test(fqAbsent.out));

// WP-R20 RI5 — the consumer upgrade guarantee, as a POSITIVE control. Every other new open-items
// fixture is a rejection, and a rejection-only set leaves this direction untested: the one that
// matters for a repo that installs the new release and has never rotated. Its live ledger is full of
// `done` entries and it has no archive, and it must keep passing untouched. The conditional in
// check-open-items.mjs is the single line that makes that true, so this check is what fails if a
// later tidying pass "simplifies" it into symmetry with check-finding-quality.
const oiLegacy = run(V('check-open-items'), ['--dir', 'test/fixtures/conformance/open-items-legacy-no-archive']);
check('r20-open-items-legacy-no-archive-ok', 'an un-rotated ledger full of done entries still passes',
  oiLegacy.status === 0 &&
  /1 open, 2 done, 0 blocked, 0 deferred/.test(oiLegacy.out) &&
  /has not rotated yet/.test(oiLegacy.out));

// WP-R22 RI1 — positive control for the REVIEW record. Without it, the Review-specific rejection
// rules would be satisfied by a validator that rejects every review, and the filter widening would
// be unverified in the direction that matters: a council-mode review must be CHECKED, not skipped.
const crw = run(V('check-council-record'), ['--dir', 'test/fixtures/conformance/council-review-wellformed']);
check('r22-council-review-wellformed', 'well-formed council REVIEW passes check-council-record',
  crw.status === 0);
check('r22-council-review-counted', 'a review is counted as a review, not mislabelled a brief',
  /0 council brief\(s\), 1 council review\(s\)/.test(crw.out));

// WP-R22 RI3 — the preserved single-agent Review path must stay a verbatim copy, not a paraphrase.
// A "preserved" path that drifts into a reconstruction is not a rollback surface. The steps are
// byte-compared against the pre-council text; the closing step is included because a truncated copy
// is the likeliest drift.
const reviewSingleAgent = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-review/references/single-agent-path.md'), 'utf8');
const preservedSteps = reviewSingleAgent.split('\n').filter((l) => /^\d+\. /.test(l));
check('r22-review-single-agent-verbatim', 'preserved single-agent Review path retains ALL ten pre-council steps verbatim',
  preservedSteps.length === 10 &&
  preservedSteps.join('\n') === '1. Ground the review in the active manifest IDs, plan phase, task evidence, and diff target.\n2. Inspect actual changed files and relevant unchanged context.\n3. Review generated-output changes against their configured source or regeneration path.\n4. Review source-of-truth handling against configured source policy and task evidence.\n5. Review verification evidence: exact commands, manual QA, generated-output checks, skipped checks, and not-run risks.\n6. Run a blocking pass for missing requirements, contract mismatch, data loss, security risk, compatibility break, generated-output drift, release risk, and invalid lifecycle state.\n7. Run a non-blocking pass for maintainability, docs gaps, unclear evidence, and follow-up-worthy cleanup.\n8. Map every active `R` and `RI` to `covered`, `partial`, or `missing`.\n9. Write `workflow/artifacts/reviews/<slug>-v<N>.md` with findings first, severity summary, requirement coverage, architecture notes, verification reviewed, residual risk, and recommendation.\n10. Set `orchestration.status` to `blocked` when findings require Build changes, otherwise `ready-for-next-phase` with `next_phase: test`.');

// The Severity Summary starter block must match what real reviews and check-release-readiness
// actually use. It declared two columns while every real review used five, and the validator had
// been widened to tolerate the extra ones — the block a reviewer copies was the thing left stale.
const reviewOutputSchema = readFileSync(join(repoRoot, 'src/workflow/skills/lifecycle-review/references/output-schema.md'), 'utf8');
check('r22-review-severity-columns', 'Severity Summary starter block carries the columns real reviews use',
  /\| Severity \| Open \| Found \| IDs \| Status \|/.test(reviewOutputSchema) &&
  !/\| Severity \| Count \|/.test(reviewOutputSchema));

// Council mode and single-agent mode must produce ONE artifact shape. The Council Log is the only
// difference, and it is omitted entirely in single-agent mode.
check('r22-review-council-log-block', 'review output schema carries the Council Log starter block',
  /## Council Log/.test(reviewOutputSchema) &&
  /### Risk Category Assignment/.test(reviewOutputSchema) &&
  /### Reconcile Contract/.test(reviewOutputSchema) &&
  /Required only when frontmatter has council\.mode: council/.test(reviewOutputSchema));

// WP-R22 RI12 — review-council's charter must keep naming the sections the validator and
// lifecycle-review are written against, in order. Same anti-drift shape as r21-think-stages: the
// contract and its documentation rot apart unless something pins them together. The fences are
// pinned by name because each is a rule a member loading only this charter has to see.
const reviewCouncilSkill = readFileSync(join(repoRoot, 'src/workflow/skills/review-council/SKILL.md'), 'utf8');
check('r22-review-council-sections', 'review-council SKILL.md names its charter sections in order',
  ['## Purpose', '## Invocation Context', '## Authorization', '## Member Capability', '## Roles',
   '## Risk Category Assignment', '## The Challenge Pass', '## Findings Carry No Fix',
   '## Members That Fail', '## Evidence And Dispositions', '## Refusal / Stop Conditions',
   '## Determinism Rules', '## Exit Gate']
    .every((sec, i, arr) => {
      const idx = reviewCouncilSkill.indexOf(sec);
      return idx !== -1 && (i === 0 || idx > reviewCouncilSkill.indexOf(arr[i - 1]));
    }));

// The three fences that license a Review council to fire unprompted, each stated in the charter
// itself rather than only by reference. A member loads this file; a rule it must follow a pointer
// to find is one it can miss.
check('r22-review-council-fences', 'charter states the repo, outward and input fences explicitly',
  /Repo axis — absolute/.test(reviewCouncilSkill) &&
  /Outward axis/.test(reviewCouncilSkill) &&
  /Input fence/.test(reviewCouncilSkill) &&
  /does not\s+receive the Build session transcript/i.test(reviewCouncilSkill) &&
  /Do not nest dispatch/.test(reviewCouncilSkill));

// Review produces a verdict; a Review council does not. The phase name invites the opposite
// reading, and getting it wrong is what would let a member's finding read as authority.
check('r22-review-council-no-verdict', 'charter scopes the no-verdict rule to the council output',
  /Review produces a verdict; a Review council does not/.test(reviewCouncilSkill));

// The schema engine must enforce `required` independently of `properties`. It did not: the check
// was nested inside `if (schema.properties && ...)`, so a schema declaring `required` alone
// enforced nothing — and that is the exact shape every `then:` branch of an if/then takes, since
// the branch names newly-mandatory keys and re-declares no properties. Conditional requirements
// were accepted whatever they said, while `pattern` and `additionalProperties` in the same schema
// worked, so the schema looked live.
//
// check-schema-keywords cannot cover this: it asserts a keyword is IMPLEMENTED, not that it is
// reachable in the position a schema uses it. Asserted directly against the engine instead.
{
  const requiredOnly = { required: ['b'] };
  const missing = [];
  validateSchema({ a: 1 }, requiredOnly, 'probe', missing, {}, requiredOnly);
  const present = [];
  validateSchema({ a: 1, b: 2 }, requiredOnly, 'probe', present, {}, requiredOnly);
  check('schema-required-without-properties', 'required is enforced with no properties sibling',
    missing.length === 1 && present.length === 0);

  const conditional = {
    allOf: [{ if: { properties: { kind: { const: 'x' } }, required: ['kind'] }, then: { required: ['extra'] } }],
  };
  const fires = [];
  validateSchema({ kind: 'x' }, conditional, 'probe', fires, {}, conditional);
  const quiet = [];
  validateSchema({ kind: 'y' }, conditional, 'probe', quiet, {}, conditional);
  const satisfied = [];
  validateSchema({ kind: 'x', extra: 1 }, conditional, 'probe', satisfied, {}, conditional);
  check('schema-conditional-required', 'if/then required fires on match, stays quiet otherwise',
    fires.length === 1 && quiet.length === 0 && satisfied.length === 0);
}

// Every validator must be WIRED, not merely present. Three separate instances of the same defect
// surfaced in one work package: agent-behavior.schema.yaml was never loaded by anything,
// check-definitions had to be created to load it, and check-pending-setup.mjs existed for months
// registered nowhere — run by hand it failed immediately. A validator nothing invokes is a file
// that looks like a guarantee and is not one. This asserts the wiring itself, so the next one
// cannot slip in silently.
//
// The exemptions are real and named: two are invoked by the CLI rather than by validate-template,
// and repo-digest is a tool that prints a hash, not a check that can pass or fail.
const validateTemplateSrc = readFileSync(join(repoRoot, 'scripts/validate-template.mjs'), 'utf8');
const CLI_INVOKED = new Set(['check-setup-complete.mjs', 'check-commit-coverage.mjs']);
const NOT_A_CHECK = new Set(['lib.mjs', 'repo-digest.mjs']);
const validatorFiles = readdirSync(join(repoRoot, 'src/workflow/validators'))
  .filter((f) => f.endsWith('.mjs'))
  .filter((f) => !CLI_INVOKED.has(f) && !NOT_A_CHECK.has(f));
// Comments stripped first. A bare substring test counted a validator named only inside a comment as
// wired — and validate-template.mjs does mention validators in comments, so the check could pass on
// a file nothing invokes. That is the exact defect this check exists to catch, present in the check
// itself.
const validateTemplateCode = validateTemplateSrc.replace(/^\s*\/\/.*$/gm, '');
const unwired = validatorFiles.filter((f) => !validateTemplateCode.includes(f));
check('every-validator-wired', 'no validator exists without being registered in validate-template',
  unwired.length === 0, unwired.length ? `unregistered: ${unwired.join(', ')}` : '');

// The exemption list above was asserted, never checked — which makes it the softest spot in a check
// written specifically to catch soft spots. A validator named in CLI_INVOKED is excused from the
// wiring requirement on the strength of a claim in this file; if the CLI ever stops invoking it, the
// claim silently becomes false and the validator is exempt from BOTH checks at once, which is worse
// than never having been exempted. Verify the claim against the CLI, comments stripped for the same
// reason as above.
const cliCode = readFileSync(join(repoRoot, 'bin/agentsmyth.mjs'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
const falselyExempt = [...CLI_INVOKED].filter((f) => !cliCode.includes(f));
check('cli-invoked-exemptions-are-real', 'every validator excused as CLI-invoked is actually invoked by the CLI',
  falselyExempt.length === 0,
  falselyExempt.length ? `claimed CLI-invoked but absent from bin/agentsmyth.mjs: ${falselyExempt.join(', ')}` : '');

// The definitions schema check must run under AGENTSMYTH_WF, i.e. in the SOURCE command list.
// Registered anywhere else it validates whichever copy the two-root resolver returns — the global
// install on a developer machine, the build-synced copy in CI — so local and CI check different
// files and a source change reads clean until `agentsmyth prepare` runs.
const sourceBlock = validateTemplateCode.slice(
  validateTemplateCode.indexOf('const sourceCommands'),
  validateTemplateCode.indexOf('const artifactEnv')
);
check('definitions-checked-at-source', 'check-definitions runs under AGENTSMYTH_WF against src/workflow',
  sourceBlock.includes('check-definitions.mjs'));

// Coverage-ledger drop detection must read a STATUS, not a keyword. A row whose prose merely
// mentions "dropped" or "removed" — "availability recorded, never silently dropped" — is not a drop
// claim, and rejecting it made the validator assert the opposite of what the cell said. The
// positive case still has to fail (coverage-ledger-sublabel, above), so both directions are pinned.
const prose = run(V('check-coverage-ledger'), ['--dir', 'test/fixtures/conformance/coverage-ledger-prose-drop']);
check('coverage-ledger-prose-drop', 'prose mentioning dropped/removed is not read as a drop claim',
  prose.status === 0);

// Shipped-neutrality — src/ is copied verbatim into consumer repos and into ~/.agentsmyth, so a
// consumer reading their own installed agent-behavior.yaml, schema, skill or validator must not be
// shown agentsmyth's internal tracker IDs. "WP-R21", "OI-74", "Review F5", "brief A5" mean nothing
// outside this repo's own Notion and workflow/artifacts, and their presence makes shipped files
// read as internal notes rather than as a product.
//
// Reasoning about WHY a rule exists is welcome and should stay; only the ticket reference goes.
// This was a real defect: 47 such references had accumulated across 19 shipped files before anyone
// checked, because nothing looked.
const NEUTRALITY_ALLOWLIST = new Set([
  // Illustrates the open-items ledger's own ID format. OI-1/OI-2 here are sample data in a format
  // example, not references to this repo's tracker.
  'src/workflow/skills/follow-up-owner-assigner/references/ledger-format.md',
]);

function walkSrc(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkSrc(full, out);
    else if (/\.(md|mjs|ya?ml)$/.test(entry.name) || entry.name === 'pre-commit') out.push(full);
  }
  return out;
}

const neutralityHits = [];
for (const file of walkSrc(join(repoRoot, 'src'))) {
  const rel = file.slice(repoRoot.length + 1);
  if (NEUTRALITY_ALLOWLIST.has(rel)) continue;
  for (const m of readFileSync(file, 'utf8').matchAll(/\bWP-R\d+|\bOI-\d+|\bReview F\d+\b|\bRI\d+ \(WP/g)) {
    neutralityHits.push(`${rel}: ${m[0]}`);
  }
}
check('shipped-neutrality', 'no internal tracker IDs (WP-R#, OI-#, Review F#) in shipped src/',
  neutralityHits.length === 0);
if (neutralityHits.length) {
  console.error(`       ${neutralityHits.length} reference(s):`);
  for (const h of neutralityHits.slice(0, 12)) console.error(`         ${h}`);
}

check('r15-scope-fence-bullet', 'bullet-dash-prefixed phase boundary keeps Touches correctly bounded',
  sfb.status !== 0 && /outside Phase 1's declared Touches/.test(sfb.out));

// R8/F3 — validator RESOLUTION, not just which CLI binary runs. The pre-commit hook prefers the
// repo's own bin/, but bin/agentsmyth.mjs resolved validator FILES from definitions_root first, so
// a change to a validator was gated by the previously installed copy of that same validator. Both
// directions are pinned here, because the risk of the fix is not that it fails to work — it is that
// it leaks to consumers, who must keep resolving from their linked definitions tree.
//
// Built as two throwaway repos rather than asserted against the real one: the property is about
// which of two identically-named files executes, and the only honest way to see that is to make the
// two files say different things.
function buildPrecedenceWorkspace() {
  const root = mkdtempSync(join(tmpdir(), 'agentsmyth-precedence-'));
  const stub = (marker) => `console.log(${JSON.stringify(marker)}); process.exit(0);\n`;

  mkdirSync(join(root, 'defs', 'validators'), { recursive: true });
  writeFileSync(join(root, 'defs', 'validators', 'check-lifecycle.mjs'), stub('LINKED-COPY'));
  writeFileSync(join(root, 'defs', 'validators', 'check-setup-complete.mjs'), stub('linked-setup'));

  // The "source repo": it IS the package (bin/ + src/workflow/validators/) and it is what gets checked.
  const source = join(root, 'source-repo');
  mkdirSync(join(source, 'bin'), { recursive: true });
  mkdirSync(join(source, 'src', 'workflow', 'validators'), { recursive: true });
  mkdirSync(join(source, 'workflow', 'config'), { recursive: true });
  cpSync(join(repoRoot, 'bin', 'agentsmyth.mjs'), join(source, 'bin', 'agentsmyth.mjs'));
  cpSync(join(repoRoot, 'bin', 'prompts.mjs'), join(source, 'bin', 'prompts.mjs'));
  cpSync(join(repoRoot, 'package.json'), join(source, 'package.json'));
  writeFileSync(join(source, 'src', 'workflow', 'validators', 'check-lifecycle.mjs'), stub('SOURCE-COPY'));
  writeFileSync(join(source, 'src', 'workflow', 'validators', 'check-setup-complete.mjs'), stub('source-setup'));
  const profile = `version: 1\nkind: repo-profile\nrepository:\n  mode: single-repository\n  definitions_root: ${join(root, 'defs')}\n`;
  writeFileSync(join(source, 'workflow', 'config', 'repo-profile.yaml'), profile);
  execFileSync('git', ['init', '-q'], { cwd: source });

  // The "consumer repo": same linked definitions tree, but it is not the package.
  const consumer = join(root, 'consumer-repo');
  mkdirSync(join(consumer, 'workflow', 'config'), { recursive: true });
  writeFileSync(join(consumer, 'workflow', 'config', 'repo-profile.yaml'), profile);
  execFileSync('git', ['init', '-q'], { cwd: consumer });

  return { root, source, consumer, cli: join(source, 'bin', 'agentsmyth.mjs') };
}

const pw = buildPrecedenceWorkspace();
try {
  const runCli = (cwd) => {
    const r = spawnSync(process.execPath, [pw.cli, 'check', '--phase', 'review', '--slug', 'probe'], {
      cwd, encoding: 'utf8',
    });
    return (r.stdout ?? '') + (r.stderr ?? '');
  };

  const inSource = runCli(pw.source);
  check('r8-source-precedence', "a repo that IS the package runs its own src/ validator, not the linked copy",
    /SOURCE-COPY/.test(inSource) && !/LINKED-COPY/.test(inSource));

  const inConsumer = runCli(pw.consumer);
  check('r8-consumer-precedence', 'a consumer repo still resolves from its linked definitions_root',
    /LINKED-COPY/.test(inConsumer) && !/SOURCE-COPY/.test(inConsumer));
} finally {
  rmSync(pw.root, { recursive: true, force: true });
}

console.log(`\n${passed}/${passed + failed} conformance checks passed`);
process.exit(failed === 0 ? 0 : 1);
