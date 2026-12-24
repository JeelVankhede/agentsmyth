#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  artifactContracts,
  COUNCIL_TIERS,
  defsPath,
  finish,
  listFiles,
  loadYaml,
  parseFrontmatter,
  readText,
  repoRoot,
  resolveCouncilTier,
  schemaRegistry,
  trackedFiles,
  validateSchema,
  wf,
} from './lib.mjs';
import { refuse } from './approval.mjs';
import { enforceTrustRoot, NO_KEY_REFUSAL } from './trust-root.mjs';

const args = process.argv.slice(2);
const phaseArgIdx = args.indexOf('--phase');
const slugArgIdx = args.indexOf('--slug');
const targetPhase = phaseArgIdx !== -1 ? args[phaseArgIdx + 1] : null;
const targetSlug = slugArgIdx !== -1 ? args[slugArgIdx + 1] : null;

// Trust root: which approver keys this repo trusts, read from git history. Refuses (exit 3 or 2) on a
// broken trust root before either mode runs, and otherwise prints the trust-root line.
const trustRoot = enforceTrustRoot({ root: repoRoot });

// ── Phase gate check (--phase mode) ───────────────────────────────────────
// Checks that the required upstream artifact exists and is ready before the
// named phase begins. Used by the consumer pre-commit hook.
if (args.includes('--phase')) {
  const errors = [];
  const details = [];

  // phase → { upstream artifact dir, accepted statuses }
  const UPSTREAM = {
    plan:    { dir: 'briefs',   ready: ['ready-for-next-phase'] },
    build:   { dir: 'plans',    ready: ['ready-for-next-phase'] },
    review:  { dir: 'tasks',    ready: ['ready-for-next-phase'] },
    test:    { dir: 'reviews',  ready: ['ready-for-next-phase'] },
    ship:    { dir: 'verify',   ready: ['ready-for-next-phase'] },
    reflect: { dir: 'ship',     ready: ['ready-for-next-phase'] },
  };

  const validPhases = ['think', ...Object.keys(UPSTREAM)];

// Parses a "## Checkpoint Approval" body section, if present. Deliberately requires a real,
// quoted user statement rather than trusting orchestration.status alone — an artifact's own
// status/user_checkpoint fields are written by the same agent whose work they're supposed to
// gate, so a status of "ready-for-next-phase" on its own proves nothing about whether the user
// actually saw and approved this specific artifact. See workflow/rules.md's "## Approval"
// section, which stated this rule in prose before this mechanical check existed and was not
// sufficient on its own to prevent a real violation (an agent treated answering earlier
// clarifying questions as blanket approval for a later, distinct plan-review checkpoint it
// never actually surfaced) — this function is the hard-blocking backstop for that prose rule,
// not a replacement for it. Cannot itself prove authenticity of the quoted text (nothing
// file-based can, since the same agent authors the file) — see workflow/rules.md's explicit
// instruction that the agent must never author this evidence itself, only copy the user's real
// words verbatim.
function checkpointApprovalSection(body) {
  const match = body.match(/## Checkpoint Approval\s*\n([\s\S]*?)(?=\n## |\n---|\s*$)/);
  if (!match) return null;
  const section = match[1];
  const checkpoint = section.match(/^-\s*Checkpoint:\s*(.+)$/im)?.[1]?.trim();
  const status = section.match(/^-\s*Status:\s*(.+)$/im)?.[1]?.trim();
  // The terminator used to be `(?=\n-\s|\n*$)`, and under /m the `$` matched at the FIRST
  // line end — so a multi-line verbatim quote truncated to its opening line, which then usually
  // tripped the length<10 placeholder guard below. Users approve in multi-line messages routinely,
  // which put "quote the user verbatim" in direct tension with what could be stored.
  // Now terminates only on the next bullet at column 0, or at true end-of-string, so indented
  // continuation lines and blank lines inside a quote are preserved.
  const evidenceMatch = section.match(/^-[ \t]*User'?s? own words[^:]*:[ \t]*([\s\S]*?)(?=\n-[ \t]|$(?![\s\S]))/im);
  const evidence = evidenceMatch?.[1]?.trim().replace(/^"|"$/g, '');
  if (!checkpoint || !status) return null;
  return { checkpoint, status, evidence };
}

const PLACEHOLDER_EVIDENCE = /^(tbd|n\/a|na|-|none|pending|todo|<[^>]*>)$/i;

// Hard-blocking gate: if the upstream artifact declares a real (non-"none") user_checkpoint,
// it must carry a matching, approved, evidenced "## Checkpoint Approval" section before the
// next phase may begin — regardless of what orchestration.status says. Pushes to `errors`
// directly (same array the phase-readiness check above uses) so a missing/invalid checkpoint
// approval blocks phase progression exactly like a not-ready status does.
function requireCheckpointApproval(parsed, partFile, targetPhase, errors, details) {
  const checkpoint = parsed.frontmatter.orchestration?.user_checkpoint;
  if (!checkpoint || checkpoint === 'none') return;

  // A checkpoint needs a human approval, and a repo with no approver key cannot have one.
  if (trustRoot.state === 'no-key') refuse(NO_KEY_REFUSAL);

  const approval = checkpointApprovalSection(parsed.body);
  if (!approval) {
    errors.push(
      `${targetPhase}: upstream ${partFile} declares user_checkpoint "${checkpoint}" but has no ` +
      `"## Checkpoint Approval" section — real user approval cannot be verified. Do not self-author ` +
      `this evidence (workflow/rules.md's Approval section); present the artifact to the user and wait.`
    );
  } else if (approval.checkpoint !== checkpoint) {
    errors.push(
      `${targetPhase}: upstream ${partFile}'s "## Checkpoint Approval" section names checkpoint ` +
      `"${approval.checkpoint}", but orchestration.user_checkpoint is "${checkpoint}" — mismatch.`
    );
  } else if (approval.status !== 'approved') {
    errors.push(
      `${targetPhase}: upstream ${partFile}'s checkpoint "${checkpoint}" is not marked approved ` +
      `(status: "${approval.status}").`
    );
  } else if (!approval.evidence || approval.evidence.length < 10 || PLACEHOLDER_EVIDENCE.test(approval.evidence)) {
    errors.push(
      `${targetPhase}: upstream ${partFile}'s checkpoint "${checkpoint}" has no real evidence quote ` +
      `— empty or placeholder text is not acceptable.`
    );
  } else {
    details.push(`${targetPhase}: ${partFile} checkpoint "${checkpoint}" → approved ✓`);
  }
}

  if (!validPhases.includes(targetPhase)) {
    console.error(`check-lifecycle: unknown phase "${targetPhase}". Valid: ${validPhases.join(', ')}`);
    process.exit(1);
  }

  // think has no upstream. It does have one precondition, and this is the only place that can hold
  // it: the Think gate runs BEFORE stage 1, which is before any research and before any fan-out, so
  // a cost decision refused here is refused ahead of the spend rather than reported after it.
  //
  // Every other pending-setup item is non-blocking by contract — until it resolves the value falls
  // back to the global install and behaviour is unchanged. `tuning.council.model_tier` is the one
  // item with nothing safe to fall back TO. A fan-out has a defensible default; a capability tier
  // does not, because any default the package picks is the package choosing how much the user
  // spends, which is the exact complaint this key exists to answer.
  //
  // Scoped so it cannot fire where it would be noise: only while councils can actually dispatch. A
  // repo that set dispatch.enabled or council.enabled to disabled has already decided it will not
  // spend on councils, so there is nothing left to ask it. And a repo with no such item — which is
  // every repo written before this key existed — is unaffected, which is what keeps the change
  // additive.
  // ── The council capability precondition ──────────────────────────────────────────────────
  //
  // Applies to EVERY phase that can dispatch a council, derived from the resolved per-phase map
  // rather than from a phase literal. It was keyed on `targetPhase === 'think'`, which left the one
  // phase gate the commit hook actually invokes — `review`, via the hook's `tasks` mapping — with no
  // tier check at all, while the Review council's own skill pointed at the Think gate to hold it.
  // Review is the costlier council and its verdict blocks a commit, so that was the worse half of
  // the gap. Deriving the phase set from `per_phase` also means a future phase that gains a council
  // is covered without anyone remembering to extend this.
  //
  // Gates on the resolved VALUE, not on an item's status flag. Flipping the item to `resolved` or
  // `waived` used to clear the block permanently without `tuning.council.model_tier` ever being
  // written, so the remedy the message advertised was never the thing being checked.
  const dirIdx = args.indexOf('--dir');
  const configDir = dirIdx !== -1 ? join(args[dirIdx + 1], 'config') : join(repoRoot, wf, 'config');

  function councilTierPrecondition() {
    // Resolution lives in lib.mjs's resolveCouncilTier, shared with check-pending-setup so what is
    // reported and what is enforced cannot drift. This function keeps only the gating decisions and
    // their messages.
    const { state, tier: resolvedTier, councilPhases, profileReadable } = resolveCouncilTier(configDir);
    if (state === 'no-definitions') return null; // unreadable definitions is another validator's finding, not this rule's to guess

    if (!councilPhases.includes(targetPhase)) return null;

    if (state === 'disabled') {
      return { gated: false, detail: `${targetPhase}: councils disabled for this repo — capability tier not gated` };
    }

    // A tier this gate cannot MAP is not a resolved tier.
    //
    // Keying on presence alone left the other half of the hole open: `model_tier: supreme` passed
    // here, because something was written, and was then handed to five adapter mappings that have
    // no row for it. The value is enum-checked by check-config.mjs, which no consumer path ran —
    // so an invented tier cleared the one gate whose entire job is to confirm the capability
    // question was answered. "Answered" has to mean answered with one of the three values the
    // adapters can express, or the gate is checking that a key exists rather than that a decision
    // was made. check-config is now wired into `agentsmyth check` as well; this is the same rule at
    // the point of use, because the gate is what hands the value onward.
    if (state === 'invalid') {
      return {
        gated: true,
        message:
          `${targetPhase}: tuning.council.model_tier is "${resolvedTier}", which is not one of `
          + `${COUNCIL_TIERS.join(' | ')}, and a council must not dispatch on a tier no adapter can map. `
          + `Correct it in ${wf}/config/repo-profile.yaml.`,
      };
    }
    if (state === 'resolved') return null;

    let itemId = null;
    let pendingUnreadable = false;
    const pendingPath = join(configDir, 'pending-setup.yaml');
    if (existsSync(pendingPath)) {
      try {
        const pending = loadYaml(pendingPath);
        itemId = (pending?.items ?? []).find((i) => i?.field === 'tuning.council.model_tier')?.id ?? null;
      } catch {
        // Fail CLOSED on an unreadable pending-setup file. This used to swallow the parse error and
        // pass, delegating the report to a validator `agentsmyth check` never invokes — so a corrupt
        // or deleted file was both an undetected fault and a silent clearance of the only blocking
        // item in the package. The sibling repo-profile branch already failed closed.
        pendingUnreadable = true;
      }
    }

    const where = pendingUnreadable
      ? `${wf}/config/pending-setup.yaml could not be parsed, so no capability tier can be confirmed`
      : `no council capability tier is resolved${itemId ? ` (${itemId} names it)` : ''}`;

    return {
      gated: true,
      message:
        `${targetPhase}: ${where}, and a council must not dispatch. This is the one setup answer that `
        + 'blocks, because there is no default the package can pick without choosing how much you spend. '
        + 'Two ways forward: write tuning.council.model_tier (cheap | standard | deep) into '
        + `${wf}/config/repo-profile.yaml; or set tuning.council.enabled to disabled if this repo should `
        + 'never run councils.'
        + (profileReadable ? '' : ' Note: repo-profile.yaml could not be parsed either.'),
    };
  }

  const tierPrecondition = councilTierPrecondition();
  if (tierPrecondition?.gated) errors.push(tierPrecondition.message);

  if (targetPhase === 'think') {
    const thinkDetails = ['think: no upstream required'];
    if (tierPrecondition && !tierPrecondition.gated) thinkDetails.push(tierPrecondition.detail);
    finish('check-lifecycle --phase think', errors, thinkDetails);
    process.exit(errors.length > 0 ? 1 : 0);
  }

  const upstream = UPSTREAM[targetPhase];

  // Resolve slug — from arg or detected from staged artifact files
  // Note: unlike trackedFiles() elsewhere in this file (which callers can pass a
  // resolveGitCwd()-derived cwd to once an artifact's frontmatter is known), this specific call
  // has no frontmatter to resolve target_repo from yet — finding the artifact IS what this block
  // does. For a polyrepo-member repo, staged-file auto-detection stays scoped to repoRoot (this
  // member's own checkout); explicit --slug bypasses this block entirely. No real polyrepo
  // fixture exists to exercise this further — documented as a known boundary, not fixed silently.
  let slug = targetSlug;
  if (!slug) {
    let staged = [];
    try {
      staged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], {
        cwd: repoRoot, encoding: 'utf8',
      }).split('\n').filter(Boolean);
    } catch { /* not in a git repo or no staged files */ }

    // Accept the optional `-p<P>` Build-phase suffix (lifecycle.md "Build Phase Sub-Versioning");
    // the slug capture excludes it so a split task resolves to its parent slug.
    const artifactRe = new RegExp(`^${wf}/artifacts/[^/]+/(.+)-v[0-9]+(?:-p[0-9]+)?\\.md$`);
    const slugsFound = new Set(
      staged.flatMap(f => { const m = f.match(artifactRe); return m ? [m[1]] : []; })
    );

    if (slugsFound.size === 0) {
      // No artifact files staged — Trivial commit, skip the gate
      console.log('check-lifecycle: no lifecycle artifacts staged — skipping phase gate (trivial commit)');
      process.exit(0);
    }

    if (slugsFound.size > 1) {
      errors.push(`multiple slugs in staged artifacts: ${[...slugsFound].join(', ')} — use --slug <slug> to specify`);
      finish(`check-lifecycle --phase ${targetPhase}`, errors, details);
      process.exit(1);
    }

    slug = [...slugsFound][0];
  }

  const label = `check-lifecycle --phase ${targetPhase} --slug ${slug}`;

  // Find the latest upstream artifact for this slug
  const upstreamDir = `${wf}/artifacts/${upstream.dir}`;
  const candidates = listFiles(upstreamDir)
    .filter(f => new RegExp(`/${slug}-v[0-9]+(?:-p[0-9]+)?\\.md$`).test(f))
    .sort((a, b) => {
      const va = parseInt(a.match(/-v([0-9]+)(?:-p[0-9]+)?\.md$/)?.[1] ?? '0');
      const vb = parseInt(b.match(/-v([0-9]+)(?:-p[0-9]+)?\.md$/)?.[1] ?? '0');
      return vb - va;
    });

  if (candidates.length === 0) {
    errors.push(`${targetPhase}: no "${upstream.dir}" artifact found for slug "${slug}" — the upstream phase must complete before ${targetPhase} can begin`);
    finish(label, errors, details);
    process.exit(1);
  }

  // When a Build phase was split into `-p<P>` parts (lifecycle.md "Build Phase Sub-Versioning"),
  // several files share the latest version. The gate must require EVERY part of that latest version
  // to be ready — not just an arbitrary one — otherwise a later phase could start while a sibling
  // build-phase task is still incomplete. Select all files at the highest version and check each.
  const latestVersion = parseInt(candidates[0].match(/-v([0-9]+)(?:-p[0-9]+)?\.md$/)?.[1] ?? '0');
  const latestParts = candidates.filter(
    f => parseInt(f.match(/-v([0-9]+)(?:-p[0-9]+)?\.md$/)?.[1] ?? '0') === latestVersion
  );

  for (const partFile of latestParts) {
    let parsed;
    try {
      parsed = parseFrontmatter(readText(partFile), partFile);
    } catch (e) {
      errors.push(`${partFile}: ${e.message}`);
      continue;
    }

    const status = parsed.frontmatter.orchestration?.status ?? parsed.frontmatter.status;
    if (!upstream.ready.includes(status)) {
      const blockers = parsed.frontmatter.orchestration?.blockers ?? [];
      const blockerNote = blockers.length > 0 ? ` — blockers: ${blockers.join(', ')}` : '';
      errors.push(
        `${targetPhase}: upstream ${partFile} has status "${status}"${blockerNote}` +
        ` (need ${upstream.ready.join(' or ')} before ${targetPhase} can proceed)`
      );
    } else {
      details.push(`${targetPhase}: ${partFile} → ${status} ✓`);
    }

    requireCheckpointApproval(parsed, partFile, targetPhase, errors, details);
  }

  finish(label, errors, details);
  process.exit(0);
}

// ── Static contract check (original behavior) ─────────────────────────────
// Validates that agent-behavior.yaml artifact chain matches lib.mjs contracts
// and that the artifact-frontmatter schema enums are consistent.
const errors = [];
const details = [];

// Loaded at module scope, so an unreadable definitions tree here is a crash rather than a finding.
// Catching the flagged case keeps the output a readable sentence naming the file and the remedy; an
// ENOENT stack trace naming an internal frame told the user nothing about the repo they were in.
let behavior;
try {
  behavior = loadYaml(defsPath('agent-behavior.yaml'));
} catch (err) {
  if (!err?.isMissingDefinitions) throw err;
  console.error('');
  console.error(err.message);
  console.error('');
  process.exit(1);
}
const chain = behavior.lifecycle?.artifact_chain ?? [];

if (chain.length !== artifactContracts.length) {
  errors.push(`agent-behavior artifact_chain expected ${artifactContracts.length} entries, got ${chain.length}`);
}

artifactContracts.forEach((contract, index) => {
  const item = chain[index];
  if (!item) return;
  if (item.artifact !== contract.artifact) {
    errors.push(`artifact_chain[${index}].artifact expected ${contract.artifact}, got ${item.artifact}`);
  }
  if (item.phase !== contract.phase) {
    errors.push(`artifact_chain[${index}].phase expected ${contract.phase}, got ${item.phase}`);
  }
  if (item.next_phase !== contract.nextPhase) {
    errors.push(`artifact_chain[${index}].next_phase expected ${contract.nextPhase}, got ${item.next_phase}`);
  }
  // artifact_chain paths are consumer-facing — always workflow/ regardless of build context
  const consumerWf = existsSync(join(repoRoot, 'workflow')) ? 'workflow' : ['.', 'workflow'].join('');
  const expectedPath = `${consumerWf}/artifacts/${contract.dir}/<slug>-v<N>.md`;
  if (item.path !== expectedPath) {
    errors.push(`artifact_chain[${index}].path expected ${expectedPath}, got ${item.path}`);
  }
});

const frontmatterSchema = loadYaml(defsPath('schemas', 'artifact-frontmatter.schema.yaml'));
const artifactEnum = frontmatterSchema.properties?.artifact?.enum ?? [];
const phaseEnum = frontmatterSchema.properties?.orchestration?.properties?.phase?.enum ?? [];
const nextPhaseEnum = frontmatterSchema.properties?.orchestration?.properties?.next_phase?.enum ?? [];

for (const contract of artifactContracts) {
  if (!artifactEnum.includes(contract.artifact)) {
    errors.push(`artifact-frontmatter schema missing artifact ${contract.artifact}`);
  }
  if (!phaseEnum.includes(contract.phase)) {
    errors.push(`artifact-frontmatter schema missing phase ${contract.phase}`);
  }
  if (!nextPhaseEnum.includes(contract.nextPhase)) {
    errors.push(`artifact-frontmatter schema missing next_phase ${contract.nextPhase}`);
  }
}

details.push('checked agent-behavior artifact chain');
details.push('checked artifact-frontmatter schema enums');

// ── RI1 — Artifact-location guard ─────────────────────────────────────────
// Flags artifact-shaped files (*-v<N>.md with lifecycle frontmatter) that
// have landed outside the expected workflow/artifacts/ tree.
const artifactsRoot = `${wf}/artifacts`;
const artifactSlugRe = /-v[0-9]+\.md$/;
const strayFiles = trackedFiles().filter(f => {
  if (!artifactSlugRe.test(f)) return false;
  if (f.startsWith(artifactsRoot + '/')) return false;
  // examples/ are worked consumer repos — they have their own workflow/artifacts/
  if (f.startsWith('examples/')) return false;
  // src/ is workflow source code — version numbers in filenames are coincidental
  if (f.startsWith('src/')) return false;
  // dev workspace dogfood artifacts are valid (only present in the source repo)
  if (f.startsWith('workflow/artifacts/')) return false;
  // test fixtures are exempt
  if (f.startsWith('test/fixtures/')) return false;
  return true;
});

for (const f of strayFiles) {
  // Only flag files that actually contain lifecycle artifact frontmatter
  try {
    const text = readText(f);
    const parsed = parseFrontmatter(text, f);
    if (parsed.frontmatter.artifact) {
      errors.push(`RI1: artifact-shaped file outside ${artifactsRoot}/: ${f}`);
    }
  } catch { /* not parseable as frontmatter — not an artifact */ }
}

if (strayFiles.length === 0) {
  details.push('RI1: no stray artifact files found outside artifacts tree');
}

// ── Provenance manifest ───────────────────────────────────────────────────
// Shape, containment, AND content. The first version of this block checked shape only, on the
// reasoning that "only `agentsmyth upgrade` can compare a digest against the file it describes".
// That was wrong twice over, and the second way is what made RI14 unenforceable.
//
// It is not true that only `upgrade` can compare: the comparison is sha256 over a normalised read,
// which needs node:crypto and nothing else. And deferring it to `upgrade` put the check on the one
// code path where a mismatch is no longer actionable — by then the file is already being backed up
// and rewritten. RI14 says a baseline stamping step runs after the agent finishes filling configs
// (`src/setup/SKILL.md` step 5f), and NOTHING enforced it: a skipped 5f was invisible until the
// first real upgrade fired spurious reconcile items across all five configs, for every fresh
// consumer — RK2 shipping inverted, mitigated only by a sentence of prose.
//
// So the digest comparison lives here, where it runs on every `agentsmyth check`, and it reports a
// DETAIL rather than an error. A recorded digest that no longer matches is the normal, expected
// state of a repo whose user has edited a governed file — that is drift, which is the feature
// working. What the reader needs is to be told it exists before the upgrade acts on it, and to be
// told when EVERY governed file reads as drifted, which is the specific signature of a baseline
// that was never taken.
//
// Hosted in this validator specifically. `check-config.mjs` would have been the obvious home and is
// the wrong one: `agentsmyth check` hardcodes exactly two validator filenames and that is not one
// of them, `scripts/` never ships, and the one documented manual invocation is broken for a linked
// install — so a rule placed there would never run in a single consumer repo. This file is invoked
// by name on every full `check`, and it imports lib.mjs, so it can actually schema-validate. Those
// two properties together are why it is here and not in the validator that reads configs.
// join(repoRoot, ...) deliberately: `wf` is a repo-root-relative NAME, and bare existsSync resolves
// against process.cwd(). The body below reads through lib.mjs helpers that DO join repoRoot, so a
// cwd-relative guard made the check silently pass from any subdirectory while claiming in its own
// details line that no manifest was present.
const provenancePath = `${wf}/provenance.yaml`;
if (existsSync(join(repoRoot, provenancePath))) {
  let manifest = null;
  try {
    manifest = loadYaml(provenancePath);
  } catch (e) {
    errors.push(`${provenancePath} is not parseable: ${e.message} — an unreadable manifest must be repaired or deleted, never left in place, because an upgrade cannot tell your edits from staleness without it`);
  }

  if (manifest) {
    if (manifest.kind !== 'provenance') {
      errors.push(`${provenancePath} has kind "${manifest.kind ?? '(none)'}", expected "provenance"`);
    } else {
      const schemaPath = defsPath('schemas', 'provenance.schema.yaml');
      if (existsSync(schemaPath)) {
        const schema = loadYaml(schemaPath);
        validateSchema(manifest, schema, provenancePath, errors, schemaRegistry(), schema);
        details.push(`checked ${provenancePath} against ${schemaPath}`);
      }
      let compared = 0;
      let drifted = 0;
      let absent = 0;
      // Counted separately from the governed set as a whole, because the two answer different
      // questions and conflating them is what made the first version of this rule unfireable.
      let configsCompared = 0;
      let configsDrifted = 0;
      for (const entry of manifest.entries ?? []) {
        // A manifest entry names a file an upgrade will read, back up, and overwrite. A path that
        // escapes the repository, or is absolute, would point that machinery outside the tree it
        // is scoped to — so the shape check is a containment check, not a cosmetic one.
        if (typeof entry?.path === 'string' && (entry.path.startsWith('/') || entry.path.split('/').includes('..'))) {
          errors.push(`${provenancePath} entry path "${entry.path}" escapes the repository — governed paths must be repo-relative and must not traverse upward`);
          continue;
        }
        // `written_by_version` reaches `writeBackup()` as a PATH SEGMENT on the upgrade path, and
        // join() collapses "../". The CLI's own reader rejects a malformed value now, but this is
        // the surface a user runs BEFORE upgrading, so it says so here too rather than leaving the
        // first report to the command that would have acted on it.
        if (typeof entry?.written_by_version === 'string' && !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z][0-9A-Za-z.-]*)?$/.test(entry.written_by_version)) {
          errors.push(`${provenancePath} entry "${entry.path}" has written_by_version "${entry.written_by_version}", which is not a version string — this value becomes a directory name under ${wf}/backups/, so a path fragment there writes backups outside the repository`);
          continue;
        }
        if (typeof entry?.path !== 'string' || typeof entry?.sha256 !== 'string') continue;

        const abs = join(repoRoot, entry.path);
        if (!existsSync(abs)) { absent += 1; continue; }
        try {
          // Normalisation must match what the manifest DECLARES, not what this file assumes. A
          // reader that hardcoded the rule would silently disagree with a manifest written under a
          // different one, and report every file as drifted.
          if (manifest.normalization !== 'lf-single-trailing-newline') continue;
          const normalized = `${readFileSync(abs, 'utf8').replace(/\r\n/g, '\n').replace(/\n*$/, '')}\n`;
          compared += 1;
          // Matched on the manifest's OWN path shape, not on `wf`. Entry paths are written by the
          // CLI, which always emits `workflow/config/<name>` relative to the repo root; `wf` is the
          // validator's notion of the workflow directory and is overridable per invocation. Keying
          // on `wf` coupled two things that are not the same and made this rule silently unfireable
          // under any fixture that redirects it — which is how its own rejection fixture stopped
          // rejecting.
          const isConfig = /^[^/]+\/config\//.test(entry.path);
          if (isConfig) configsCompared += 1;
          if (createHash('sha256').update(normalized, 'utf8').digest('hex') !== entry.sha256) {
            drifted += 1;
            if (isConfig) configsDrifted += 1;
          }
        } catch { /* unreadable — not this check's business, and check-config reports it */ }
      }

      if (compared > 0) {
        details.push(`${provenancePath}: ${compared} digest(s) compared against disk — ${drifted} drifted, ${compared - drifted} unchanged${absent > 0 ? `, ${absent} recorded file(s) no longer present` : ''}`);
        // Every CONFIG file reading as edited is not drift, it is a baseline that was never
        // re-taken: `init` hashes the config TEMPLATES and setup then rewrites all five, so RI14's
        // step 5f is what re-stamps them.
        //
        // Scoped to `config/`, and that scoping is the whole rule. The first version required
        // EVERY governed file to differ, which cannot happen in the case it targets: setup rewrites
        // the five configs and never touches the pre-commit hook or the Cursor adapter, so the real
        // signature is five drifted of seven governed — never all of them. The condition was
        // therefore dead, and the artifact that added it claimed the gap was closed. Found by Test
        // running a faithful setup simulation rather than by any assertion, because no fixture
        // modelled the post-setup state.
        //
        // An error rather than a warning, per the requirement's own terms. The blast radius is
        // genuinely small: every repo predating this release has no manifest at all, so this whole
        // block is skipped for them, and a repo that did run 1.1.0 setup ran step 5f as its
        // mandatory final action. The message names the other honest reading too — a user who
        // really did hand-edit every config gets told exactly how to re-baseline.
        if (configsCompared >= 3 && configsDrifted === configsCompared) {
          errors.push(
            `${provenancePath} records ${configsCompared} config file(s) and EVERY one differs from what is on disk. ` +
            'That is the signature of a baseline never re-taken after setup filled them, not of ordinary ' +
            'editing — init can only hash the templates, and setup rewrites all of them. Run ' +
            '"agentsmyth upgrade --baseline" to record the current files as the baseline. (If you really ' +
            'did edit every config by hand since the last baseline, the same command is still the fix.) ' +
            'Left alone, the first real upgrade raises a reconcile item for every one of them.'
          );
        }
      }
    }
  }
} else {
  details.push('no provenance manifest present — repo predates delta upgrades, or has not been upgraded yet');
}

finish('check-lifecycle', errors, details);
