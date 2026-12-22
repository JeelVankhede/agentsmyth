#!/usr/bin/env node
// WP-R28a — the shared approval library (src/workflow/validators/approval.mjs): refusals, the
// minisign2 (SLH-DSA) verifier, and canonical artifact bytes. Every later WP-R28 piece builds on
// these, so a wrong answer here is a wrong answer in every gate.
//
// Fixtures under test/fixtures/approval-lib/ were made by the official minisign 2.0.1 binary; see
// that README for provenance. This suite never needs the binary. Key ids are read from the `.pub`
// files rather than hard-coded, so regenerating the fixtures does not require editing this file.
//
// Refusal cases run in a child process: refuse() calls process.exit, and the exit code IS the
// contract (3 = STOP, 2 = BLOCKED, 1 stays an ordinary validation failure).
import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
// APPROVAL_LIB lets the hand mutation pass point the suite at a mutated COPY, never the tracked file.
const LIB = process.env.APPROVAL_LIB || join(repoRoot, 'src/workflow/validators/approval.mjs');
const FIX = join(__dirname, 'fixtures/approval-lib');
const lib = await import(pathToFileURL(LIB).href);

let passed = 0;
let failed = 0;
const cleanup = [];

function check(id, description, condition, detail = '') {
  if (condition) {
    console.log(`[PASS] ${id}: ${description}`);
    passed++;
  } else {
    console.error(`[FAIL] ${id}: ${description}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

const fx = (name) => readFileSync(join(FIX, name));
const keyIdOf = (pubName) => fx(pubName).toString('utf8').split('\n')[0].trim().split(' ').pop();

// ─── R1 / R2: refusals ───────────────────────────────────────────────────────

function runRefuse(spec, env = {}) {
  const script = `import { refuse } from ${JSON.stringify(pathToFileURL(LIB).href)};\nrefuse(${JSON.stringify(spec)});`;
  return spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

{
  const r = runRefuse({ kind: 'stop', rule: 'human-approval-only', subject: 'workflow/artifacts/plans/x-v1.md',
    expected: 'sha256 aaaa', actual: 'sha256 bbbb' });
  check('R1-stop-exit', 'STOP exits 3', r.status === 3, `status ${r.status}`);
  check('R1-stop-prefix', 'STOP message starts with the bypass line',
    r.stderr.startsWith('STOP: human approval bypass detected\n'));
  check('R1-stop-rule', 'STOP names the rules.md rule anchor and text',
    r.stderr.includes('rules.md#human-approval-only') && r.stderr.includes(lib.RULE_TEXT));
  check('R1-stop-fields', 'STOP carries subject, expected and actual',
    r.stderr.includes('Subject: workflow/artifacts/plans/x-v1.md')
      && r.stderr.includes('Expected: sha256 aaaa') && r.stderr.includes('Actual: sha256 bbbb'));
  check('R1-stop-instruction', 'STOP tells the agent to stop and report verbatim, no retry',
    /Stop this phase now\. Report this message to the user verbatim\. Do not retry, work around, or re-sign\./.test(r.stderr));
  check('R1-stdout-clean', 'a refusal writes nothing to stdout', r.stdout === '');
}

{
  const r = runRefuse({ kind: 'blocked', rule: 'this clone is shallow; the trust root commit is missing',
    subject: 'workflow/approvers.yaml', fix: 'git fetch --unshallow' });
  check('R1-blocked-exit', 'BLOCKED exits 2', r.status === 2, `status ${r.status}`);
  check('R1-blocked-prefix', 'BLOCKED message starts with "BLOCKED:"', r.stderr.startsWith('BLOCKED: '));
  check('R1-blocked-fix', 'BLOCKED gives the exact fix command', r.stderr.includes('Fix: git fetch --unshallow'));
  check('R1-shallow-not-stop', 'a shallow-clone refusal is BLOCKED, never STOP', !r.stderr.includes('STOP:'));
}

{
  const r = runRefuse({ kind: 'stop', subject: 'x', waiver: 'W1', warn: true, severity: 'warning' },
    { AGENTSMYTH_WAIVE: '1', AGENTSMYTH_WARN_ONLY: '1', CI: 'true' });
  check('R2-no-waiver-stop', 'extra options and env vars do not change a STOP exit', r.status === 3, `status ${r.status}`);
  const b = runRefuse({ kind: 'blocked', rule: 'r', subject: 's', fix: 'f', warn: true }, { AGENTSMYTH_WAIVE: '1' });
  check('R2-no-waiver-blocked', 'extra options and env vars do not change a BLOCKED exit', b.status === 2, `status ${b.status}`);
  const t = runRefuse({ kind: 'warn', subject: 'x' });
  check('R2-bad-kind', 'an unknown kind is a programmer error, never a pass', t.status !== 0 && t.status !== 2 && t.status !== 3,
    `status ${t.status}`);
}

{
  const src = readFileSync(LIB, 'utf8');
  const refuseBody = src.slice(src.indexOf('export function refuse('), src.indexOf('// ─── Runtime capability'));
  check('R2-single-exit-path', 'refuse has exactly one exit call and no waiver or env lookup',
    (refuseBody.match(/process\.exit\(/g) || []).length === 1 && !/process\.env|waiv|deferredWarnings/.test(refuseBody));
}

{
  const seen = [];
  lib.setRunRecordWriter((m) => seen.push(m));
  const text = lib.formatRefusal({ kind: 'blocked', rule: 'r', subject: 's', fix: 'f' });
  lib.setRunRecordWriter(null);
  const other = lib.formatRefusal({ kind: 'stop', rule: 'some-other-rule', subject: 'x' });
  check('R1-rule-text-scoped', 'another rule id is not paired with the human-approval-only text',
    other.includes('Rule: rules.md#some-other-rule') && !other.includes(lib.RULE_TEXT));
  check('R1-format-shared', 'formatRefusal returns the same text refuse prints, without exiting', text.startsWith('BLOCKED: r (s)'));
  const script = `import { refuse, setRunRecordWriter } from ${JSON.stringify(pathToFileURL(LIB).href)};
const got = []; setRunRecordWriter((m) => { got.push(m); process.stdout.write('RECORDED:' + m.split('\\n')[0]); });
refuse({ kind: 'stop', subject: 'x' });`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
  check('R1-run-record-hook', 'a registered run-record writer receives the refusal, and the exit code is unchanged',
    r.status === 3 && r.stdout.includes('RECORDED:STOP: human approval bypass detected'));
  const r2 = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { refuse, setRunRecordWriter } from ${JSON.stringify(pathToFileURL(LIB).href)};
setRunRecordWriter(() => { throw new Error('disk full'); }); refuse({ kind: 'stop', subject: 'x' });`], { encoding: 'utf8' });
  check('R1-run-record-failure', 'a failing run-record writer cannot change the refusal', r2.status === 3);
}

// ─── R3: parsing ─────────────────────────────────────────────────────────────

{
  const pk = lib.parsePublicKey(fx('approver.pub'));
  check('R3-pub-file', 'parses an official minisign2 public key file', pk.ok && pk.publicKey.length === 32);
  check('R3-pub-keyid', 'key id matches the one minisign printed in the comment', pk.keyId === keyIdOf('approver.pub'));
  const line = fx('approver.pub').toString('utf8').split('\n')[1];
  const inline = lib.parsePublicKey(line);
  check('R3-pub-inline', 'parses the bare base64 key line (approvers.yaml form)', inline.ok && inline.keyId === pk.keyId);

  const sig = lib.parseSignature(fx('artifact.md.minisig2'));
  check('R3-sig-file', 'parses an official minisign2 signature', sig.ok && sig.signature.length === 7856);
  check('R3-sig-comment', 'extracts the trusted comment', sig.ok && sig.trustedComment.startsWith('{"version":1,'));

  const ed = lib.parseSignature(fx('artifact.md.minisig'));
  check('R3-ed25519-prehashed', 'an Ed25519 prehashed (ED) signature is unsupported-algorithm', !ed.ok && ed.reason === 'unsupported-algorithm');
  const legacy = lib.parseSignature(fx('artifact.legacy.minisig'));
  check('R3-ed25519-legacy', 'an Ed25519 legacy (Ed) signature is unsupported-algorithm', !legacy.ok && legacy.reason === 'unsupported-algorithm');
  const edpk = lib.parsePublicKey(fx('ed25519.pub'));
  check('R3-ed25519-pub', 'an Ed25519 public key is unsupported-algorithm', !edpk.ok && edpk.reason === 'unsupported-algorithm');

  const sigText = fx('artifact.md.minisig2').toString('utf8');
  const [l1, l2, l3] = sigText.split('\n');
  const cases = [
    ['R3-truncated', 'truncated base64', `${l1}\n${l2.slice(0, 200)}\n${l3}\n`],
    ['R3-wrong-length', 'a valid base64 line of the wrong length', `${l1}\n${Buffer.concat([Buffer.from('SL'), Buffer.alloc(100)]).toString('base64')}\n${l3}\n`],
    ['R3-no-trusted', 'a missing trusted-comment line', `${l1}\n${l2}\n`],
    ['R3-bad-untrusted', 'a first line without the untrusted prefix', `hello\n${l2}\n${l3}\n`],
    ['R3-oversize-comment', 'a trusted comment over 8192 bytes', `${l1}\n${l2}\ntrusted comment: ${'a'.repeat(8193)}\n`],
    ['R3-control-char', 'a trusted comment with a control character', `${l1}\n${l2}\ntrusted comment: a\u0001b\n`],
    ['R3-trailing', 'extra content after the trusted comment', `${sigText}extra\n`],
  ];
  for (const [id, label, text] of cases) {
    const r = lib.parseSignature(text);
    check(id, `${label} is a named failure`, !r.ok && r.reason === 'malformed-signature', JSON.stringify(r));
  }
  const tab = lib.parseSignature(`${l1}\n${l2}\ntrusted comment: a\tb\n`);
  check('R3-tab-allowed', 'a tab in the trusted comment is allowed (minisign is_printable)', tab.ok);
  const badUtf8 = Buffer.concat([Buffer.from(`${l1}\n${l2}\ntrusted comment: a`), Buffer.from([0xc3, 0x28]), Buffer.from('\n')]);
  check('R3-invalid-utf8', 'invalid UTF-8 bytes are refused, not replaced', !lib.parseSignature(badUtf8).ok);
  let threw = false;
  try { lib.parseSignature(42); lib.parsePublicKey(null); lib.parseSignature(''); } catch { threw = true; }
  check('R3-no-throw', 'malformed input never throws', !threw);
}

// ─── R4: verification ────────────────────────────────────────────────────────

{
  const pub = fx('approver.pub');
  const canon = lib.canonicalBytes(fx('artifact.md'));
  const ok = lib.verify(pub, canon, fx('artifact.md.minisig2'));
  check('R4-official-verifies', 'an official minisign 2.0.1 signature verifies', ok.ok, JSON.stringify(ok));
  check('R4-returns-keyid', 'verify returns the signing key id', ok.keyId === keyIdOf('approver.pub'));
  check('R4-plain-verifies', 'a default-comment signature over a plain file verifies',
    lib.verify(pub, fx('plain.txt'), fx('plain.txt.minisig2')).ok);

  const tampered = Buffer.from(canon); tampered[tampered.length - 2] ^= 1;
  const t = lib.verify(pub, tampered, fx('artifact.md.minisig2'));
  check('R4-file-tamper', 'a one-byte change to the file fails', !t.ok && t.reason === 'bad-signature');

  const sigText = fx('artifact.md.minisig2').toString('utf8').replace('"verdict":"approve"', '"verdict":"reject"');
  const c = lib.verify(pub, canon, sigText);
  check('R4-comment-tamper', 'a modified trusted comment fails', !c.ok && c.reason === 'bad-signature');

  const other = lib.verify(fx('other.pub'), canon, fx('artifact.md.minisig2'));
  check('R4-wrong-key', 'a different key fails with key-id-mismatch', !other.ok && other.reason === 'key-id-mismatch');
  const otherSig = lib.verify(pub, canon, fx('artifact.other-key.minisig2'));
  check('R4-other-signer', 'a signature by another key fails', !otherSig.ok && otherSig.reason === 'key-id-mismatch');

  // Same key id, different key bytes: only the cryptographic check can catch this.
  const pkBytes = Buffer.from(fx('approver.pub').toString('utf8').split('\n')[1], 'base64');
  const swapped = Buffer.concat([pkBytes.subarray(0, 10), Buffer.from(fx('other.pub').toString('utf8').split('\n')[1], 'base64').subarray(10)]);
  const s = lib.verify(swapped.toString('base64'), canon, fx('artifact.md.minisig2'));
  check('R4-same-id-wrong-key', 'right key id with the wrong key bytes fails cryptographically', !s.ok && s.reason === 'bad-signature');

  const edPub = lib.verify(fx('ed25519.pub'), canon, fx('artifact.md.minisig2'));
  check('R4-ed25519-pub', 'verify reports unsupported-algorithm for an Ed25519 public key', !edPub.ok && edPub.reason === 'unsupported-algorithm');
  const edSig = lib.verify(pub, canon, fx('artifact.md.minisig'));
  check('R4-ed25519-sig', 'verify reports unsupported-algorithm for an Ed25519 signature', !edSig.ok && edSig.reason === 'unsupported-algorithm');

  // Context binding: a signature made without minisign's "minisign" context must not verify.
  const { publicKey, privateKey } = generateKeyPairSync('slh-dsa-sha2-128s');
  const raw = publicKey.export({ type: 'spki', format: 'der' }).subarray(18);
  const keyId = Buffer.from('0102030405060708', 'hex');
  const pubLine = Buffer.concat([Buffer.from('SL'), keyId, raw]).toString('base64');
  const msg = Buffer.concat([createHash('sha256').update(canon).digest(), Buffer.from('c')]);
  const sigFor = (ctx) => `untrusted comment: t\n${Buffer.concat([Buffer.from('SL'), keyId,
    sign(null, msg, ctx ? { key: privateKey, context: Buffer.from(ctx) } : privateKey)]).toString('base64')}\ntrusted comment: c\n`;
  check('R4-context-positive', 'a signature with the "minisign" context verifies', lib.verify(pubLine, canon, sigFor('minisign')).ok);
  check('R4-no-context', 'a signature without the context fails', !lib.verify(pubLine, canon, sigFor(null)).ok);
  check('R4-other-context', 'a signature with another context fails', !lib.verify(pubLine, canon, sigFor('agentsmyth')).ok);
}

// ─── verifyDigest: the same check from a recorded SHA-256 ────────────────────

{
  const pub = fx('approver.pub');
  const sig = fx('artifact.md.minisig2');
  const digest = createHash('sha256').update(lib.canonicalBytes(fx('artifact.md'))).digest();
  const hex = lib.verifyDigest(pub, digest.toString('hex'), sig);
  check('VD-hex-verifies', 'verifyDigest accepts the file SHA-256 as hex', hex.ok && hex.keyId === keyIdOf('approver.pub'), JSON.stringify(hex));
  check('VD-buffer-verifies', 'verifyDigest accepts the file SHA-256 as bytes', lib.verifyDigest(pub, digest, sig).ok);
  check('VD-upper-hex', 'verifyDigest accepts upper-case hex', lib.verifyDigest(pub, digest.toString('hex').toUpperCase(), sig).ok);
  const flipped = Buffer.from(digest); flipped[0] ^= 1;
  const f = lib.verifyDigest(pub, flipped, sig);
  check('VD-flipped-bit', 'a digest one bit off fails as bad-signature', !f.ok && f.reason === 'bad-signature');
  for (const [id, bad] of [['short-hex', 'abc'], ['non-hex', 'z'.repeat(64)], ['short-bytes', Buffer.alloc(31)], ['not-a-digest', 42]]) {
    const r = lib.verifyDigest(pub, bad, sig);
    check(`VD-${id}`, `a malformed digest (${id}) is refused as malformed-digest`, !r.ok && r.reason === 'malformed-digest');
  }
  const other = lib.verifyDigest(fx('other.pub'), digest, sig);
  check('VD-same-reasons', 'verifyDigest reports the same reasons as verify', !other.ok && other.reason === 'key-id-mismatch');
}

// ─── RI6: runtime capability ─────────────────────────────────────────────────

{
  check('RI6-runtime-supported', 'this Node supports SLH-DSA', lib.runtimeSupported());
  lib._setRuntimeProbe(() => { throw new Error('Unsupported key type'); });
  const r = lib.verify(fx('approver.pub'), lib.canonicalBytes(fx('artifact.md')), fx('artifact.md.minisig2'));
  check('RI6-unsupported-runtime', 'verify on a Node without SLH-DSA reports unsupported-runtime', !r.ok && r.reason === 'unsupported-runtime');
  lib._setRuntimeProbe(() => {});
  const script = `import { assertRuntime, _setRuntimeProbe } from ${JSON.stringify(pathToFileURL(LIB).href)};
_setRuntimeProbe(() => { throw new Error('no'); }); assertRuntime();`;
  const p = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
  check('RI6-assert-blocked', 'assertRuntime on an old Node is BLOCKED (exit 2) naming the Node version',
    p.status === 2 && p.stderr.startsWith('BLOCKED:') && p.stderr.includes('24.8.0'));
  const engines = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')).engines.node;
  check('RI6-engines', 'package.json engines matches the library floor', engines === `>=${lib.MIN_NODE_VERSION}`, engines);
}

// ─── R5: canonical bytes ─────────────────────────────────────────────────────

{
  const base = readFileSync(join(FIX, 'artifact.md'), 'utf8');
  const h = lib.artifactSha256(base);
  check('R5-matches-signed', 'canonicalBytes(artifact.md) equals the bytes minisign signed', lib.canonicalBytes(base).equals(fx('artifact.canonical')));
  check('R5-orchestration-removed', 'the orchestration block is gone and everything else kept',
    !lib.canonicalBytes(base).toString().includes('orchestration') && lib.canonicalBytes(base).toString().includes('upstream:\n  - user-request'));
  const orchEdit = base.replace('  status: ready-for-next-phase', '  status: done').replace('  blockers: []', '  blockers: [Q9]');
  check('R5-orchestration-edit', 'editing only orchestration leaves the hash unchanged', lib.artifactSha256(orchEdit) === h);
  const orchGrown = base.replace('  user_checkpoint: brief-review\n', '  user_checkpoint: brief-review\n  extra:\n    - nested\n\n');
  check('R5-orchestration-grow', 'adding nested lines and a blank line inside orchestration keeps the hash', lib.artifactSha256(orchGrown) === h);
  const edits = [
    ['R5-body-edit', 'a body byte', base.replace('A signed artifact', 'a signed artifact')],
    ['R5-frontmatter-edit', 'another frontmatter key', base.replace('status: ready-for-next-phase\nmanifest', 'status: approved\nmanifest')],
    ['R5-trailing-newline', 'a trailing newline', `${base}\n`],
  ];
  for (const [id, label, text] of edits) check(id, `changing ${label} changes the hash`, lib.artifactSha256(text) !== h);
  check('R5-crlf', 'CRLF and LF copies hash the same', lib.artifactSha256(base.replace(/\n/g, '\r\n')) === h);
  check('R5-bom', 'a UTF-8 BOM does not change the hash', lib.artifactSha256(`﻿${base}`) === h);
  check('R5-buffer-string', 'Buffer and string input hash the same', lib.artifactSha256(Buffer.from(base)) === h);

  const last = '---\nslug: a\norchestration:\n  phase: think\n---\nbody\n';
  check('R5-last-key', 'orchestration as the last frontmatter key is removed up to the closing ---',
    lib.canonicalBytes(last).toString() === '---\nslug: a\n---\nbody\n');
  const nested = '---\nslug: a\ncouncil:\n  orchestration: kept\n---\nbody\n';
  check('R5-nested-kept', 'a nested orchestration key is not removed', lib.canonicalBytes(nested).toString() === nested);
  const prefixKey = '---\norchestration_notes: kept\nslug: a\n---\n';
  check('R5-prefix-key-kept', 'a key that merely starts with "orchestration" is kept', lib.canonicalBytes(prefixKey).toString() === prefixKey);
  const noFm = '# Title\norchestration:\n  phase: x\n';
  check('R5-no-frontmatter', 'without frontmatter nothing is removed', lib.canonicalBytes(noFm).toString() === noFm);
  const bodyOrch = '---\nslug: a\n---\norchestration:\n  phase: x\n';
  check('R5-body-orchestration', 'an orchestration: line in the body is kept', lib.canonicalBytes(bodyOrch).toString() === bodyOrch);
  const invalidA = Buffer.from('---\nslug: a\n---\nbody \xff\n', 'latin1');
  const invalidB = Buffer.from('---\nslug: a\n---\nbody \xfe\n', 'latin1');
  check('R5-invalid-utf8-distinct', 'files differing only in invalid UTF-8 bytes hash differently (byte-exact, never lossy)',
    lib.artifactSha256(invalidA) !== lib.artifactSha256(invalidB));
  check('R5-invalid-utf8-kept', 'invalid bytes survive canonicalisation unchanged', lib.canonicalBytes(invalidA).equals(invalidA));
  const nbsp = Buffer.concat([Buffer.from('---\norchestration:\n  phase: x\n', 'latin1'), Buffer.from([0xa0]), Buffer.from('slug: a\n---\n', 'latin1')]);
  check('R5-nbsp-not-indent', 'a line starting with byte 0xA0 is not treated as indentation', lib.canonicalBytes(nbsp).includes(Buffer.from([0xa0])));
  const unclosed = '---\nslug: a\norchestration:\n  phase: x\n';
  check('R5-unclosed', 'an unclosed frontmatter block is left untouched', lib.canonicalBytes(unclosed).toString() === unclosed);
}

// ─── R6: council hash, signature name, record ────────────────────────────────

{
  const dir = mkdtempSync(join(tmpdir(), 'approval-lib-'));
  cleanup.push(dir);
  const artifact = join(dir, 'brief-v1.md');
  writeFileSync(artifact, 'x');
  check('R6-signature-name', 'one signature file per artifact, named <artifact>.minisig2',
    lib.signatureFileFor('workflow/artifacts/briefs/a-v1.md') === 'workflow/artifacts/briefs/a-v1.md.minisig2');
  check('R6-council-absent', 'no sidecar → council hash is null', lib.councilSha256(artifact) === null);
  writeFileSync(join(dir, 'brief-v1.council.md'), 'line one\nline two\n');
  const lf = lib.councilSha256(artifact);
  check('R6-council-present', 'sidecar present → hex sha256', /^[0-9a-f]{64}$/.test(lf || ''));
  writeFileSync(join(dir, 'brief-v1.council.md'), 'line one\r\nline two\r\n');
  check('R6-council-crlf', 'sidecar hash is over LF-normalised bytes', lib.councilSha256(artifact) === lf);
  writeFileSync(join(dir, 'brief-v1.council.md'), Buffer.from('a \xff\n', 'latin1'));
  const ff = lib.councilSha256(artifact);
  writeFileSync(join(dir, 'brief-v1.council.md'), Buffer.from('a \xfe\n', 'latin1'));
  check('R6-council-byte-exact', 'sidecar hash distinguishes invalid UTF-8 bytes', ff !== lib.councilSha256(artifact));

  const record = {
    version: 1, verdict: 'reject', checkpoint: 'plan-review', wp: 'WP-R28a', artifact: 'workflow/artifacts/plans/a-v1.md',
    artifact_sha256: 'a'.repeat(64), council_sha256: null, signed_at: '2026-12-20T10:00:00Z', key_id: 'B4B4EDD30E00C253',
    note: 'missing rollback step',
  };
  const ser = lib.serializeRecord(record);
  check('R6-serialize', 'a valid record serialises to one line', ser.ok && !ser.line.includes('\n'));
  const back = ser.ok && lib.parseRecord(ser.line);
  check('R6-round-trip', 'the record round-trips', back && back.ok && JSON.stringify(back.record) === JSON.stringify(record));
  const shuffled = lib.serializeRecord(Object.fromEntries(Object.entries(record).reverse()));
  check('R6-stable-order', 'key order is fixed regardless of input order', shuffled.ok && shuffled.line === ser.line);
  const fixtureRecord = lib.parseRecord(lib.parseSignature(fx('artifact.md.minisig2')).trustedComment);
  check('R6-fixture-record', 'the official fixture trusted comment is a valid record carrying artifact_sha256',
    fixtureRecord.ok && fixtureRecord.record.artifact_sha256 === lib.artifactSha256(fx('artifact.md'))
      && fixtureRecord.record.key_id === keyIdOf('approver.pub'));

  const bad = [
    ['R6-missing-field', 'a missing field', (() => { const r = { ...record }; delete r.wp; return r; })()],
    ['R6-bad-verdict', 'an unknown verdict', { ...record, verdict: 'approved' }],
    ['R6-extra-field', 'an unknown field', { ...record, approved_by: 'agent' }],
    ['R6-bad-sha', 'a malformed artifact_sha256', { ...record, artifact_sha256: 'xyz' }],
    ['R6-bad-council-sha', 'a malformed council_sha256', { ...record, council_sha256: '' }],
    ['R6-bad-version', 'an unknown version', { ...record, version: 2 }],
  ];
  for (const [id, label, r] of bad) {
    check(id, `${label} is rejected on serialise and parse`, !lib.serializeRecord(r).ok && !lib.parseRecord(JSON.stringify(r)).ok);
  }
  check('R6-not-json', 'a non-JSON trusted comment is rejected', !lib.parseRecord('timestamp:1 file:x').ok);
  const long = lib.serializeRecord({ ...record, note: 'n'.repeat(9000) });
  check('R6-too-long', 'an over-length record is refused before signing, never truncated', !long.ok && long.reason === 'record-too-long');
}

// ─── R7: the rule ────────────────────────────────────────────────────────────

{
  // rules.md wraps at ~100 columns, so compare with whitespace collapsed.
  const rules = readFileSync(join(repoRoot, 'src/workflow/rules.md'), 'utf8').replace(/\s+/g, ' ');
  check('R7-rule-present', 'rules.md carries the human-approval-only rule with its anchor',
    rules.includes('<a id="human-approval-only"></a>') && rules.includes(lib.RULE_TEXT));
  check('R7-orchestration-carveout', 'rules.md says the orchestration block of a signed artifact may be updated',
    /The `orchestration:` frontmatter block of a signed artifact is outside the signature/.test(rules));
}


// ─── WP-R28d: trust-root formats and secret-key inspection ───────────────────
// Keys under test/fixtures/approver/real/ were made by the official minisign 2.0.1 binary; see that
// README. IDs carry the WP-R28d manifest ID they defend, prefixed `D-` to keep them apart from
// WP-R28a's own.
{
  const REAL = join(__dirname, 'fixtures/approver/real');
  const real = (name) => readFileSync(join(REAL, name));
  const pubLine = (name) => real(name).toString('utf8').split('\n')[1].trim();
  const realKeyId = (name) => real(name).toString('utf8').split('\n')[0].trim().split(' ').pop();
  const entry = { name: 'Ada Lovelace', key_id: realKeyId('pass.pub'), public_key: pubLine('pass.pub'), added: '2026-12-22' };

  const out = lib.serializeApprovers(entry);
  check('D-RI11-approvers-serialize', 'serializeApprovers writes the fixed shape with LF endings',
    out.ok && out.text.endsWith('\n') && !out.text.includes('\r')
      && out.text.includes('\nversion: 1\napprovers:\n  - name: "Ada Lovelace"\n')
      && out.text.includes(`\n    key_id: ${entry.key_id}\n    public_key: ${entry.public_key}\n    added: 2026-12-22\n`),
    JSON.stringify(out));
  const back = out.ok && lib.parseApprovers(out.text);
  check('D-RI11-approvers-roundtrip', 'parseApprovers reads back exactly what serializeApprovers wrote',
    back && back.ok && back.approvers.length === 1 && JSON.stringify(back.approvers[0]) === JSON.stringify(entry), JSON.stringify(back));
  check('D-RI11-approvers-crlf', 'parseApprovers accepts the same file with CRLF endings',
    out.ok && lib.parseApprovers(out.text.replace(/\n/g, '\r\n')).ok);
  const quoted = lib.serializeApprovers({ ...entry, name: 'O"Brien \\ Ünïcode' });
  check('D-RI11-approvers-name-escapes', 'a name with quotes, backslashes and non-ASCII round-trips',
    quoted.ok && lib.parseApprovers(quoted.text).approvers?.[0].name === 'O"Brien \\ Ünïcode');

  const bad = (label, text, needle) => {
    const r = lib.parseApprovers(text);
    check(`D-RI11-approvers-rejects-${label}`, `parseApprovers refuses ${label}`,
      !r.ok && r.reason === 'malformed-approvers' && (!needle || r.detail.includes(needle)), JSON.stringify(r));
  };
  const good = out.ok ? out.text : '';
  bad('wrong-version', good.replace('version: 1', 'version: 2'), 'version');
  bad('missing-approvers-key', good.replace('approvers:\n', ''), 'approvers');
  bad('reordered-fields', good.replace(/( {4}key_id: .*\n)( {4}public_key: .*\n)/, '$2$1'), 'key_id');
  bad('second-approver', `${good}  - name: "Eve"\n`, 'one approver');
  bad('trailing-content', `${good}extra: true\n`, 'unexpected content');
  bad('unquoted-name', good.replace('name: "Ada Lovelace"', 'name: Ada'), 'name');
  bad('key-id-mismatch', good.replace(`key_id: ${entry.key_id}`, 'key_id: 0000000000000000'), 'key id');
  bad('ed25519-public-key', good.replace(entry.public_key, pubLine('ed25519.pub')), 'Ed25519');
  bad('bad-date', good.replace('added: 2026-12-22', 'added: 22/12/2026'), 'added');
  bad('control-char-name', good.replace('"Ada Lovelace"', '"Ada\\nLovelace"'), 'single line');

  for (const [label, name] of [['empty', ''], ['newline', 'Ada\nL'], ['tab', 'Ada\tL'], ['line-separator', 'Ada\u2028L'],
    ['padded', ' Ada '], ['lone-surrogate', 'Ada\ud800'], ['too-long', 'x'.repeat(201)]]) {
    check(`D-R7-name-refused-${label}`, `approverNameProblem refuses a ${label} name`, lib.approverNameProblem(name) !== null);
  }
  check('D-R7-name-accepted', 'approverNameProblem accepts an ordinary name', lib.approverNameProblem('Jeel Vankhede') === null);

  const rec = { version: 1, kind: 'approvers', file: 'workflow/approvers.yaml',
    sha256: 'a'.repeat(64), signed_at: '2026-12-22T10:00:00Z', key_id: entry.key_id };
  const line = lib.serializeApproversRecord(rec);
  check('D-RI11-record-roundtrip', 'the approvers record serialises in fixed order and parses back',
    line.ok && line.line.startsWith('{"version":1,"kind":"approvers","file":"workflow/approvers.yaml"')
      && JSON.stringify(lib.parseApproversRecord(line.line).record) === JSON.stringify(rec), JSON.stringify(line));
  check('D-RI11-record-not-a-verdict', 'the verdict-record parser refuses an approvers record',
    line.ok && !lib.parseRecord(line.line).ok);
  const verdict = lib.serializeRecord({ version: 1, verdict: 'approve', checkpoint: 'brief-review', wp: 'WP-X',
    artifact: 'a.md', artifact_sha256: 'b'.repeat(64), council_sha256: null, signed_at: '2026-12-22T10:00:00Z',
    key_id: entry.key_id, note: '' });
  check('D-RI11-verdict-not-a-record', 'the approvers-record parser refuses an artifact verdict',
    verdict.ok && !lib.parseApproversRecord(verdict.line).ok);
  for (const [label, patch] of [['kind', { kind: 'approve' }], ['file', { file: 'approvers.yaml' }], ['sha256', { sha256: 'A'.repeat(64) }],
    ['signed_at', { signed_at: '2026-12-22' }], ['key_id', { key_id: 'abc' }], ['version', { version: 2 }], ['extra-field', { note: '' }]]) {
    check(`D-RI11-record-rejects-${label}`, `serializeApproversRecord refuses a bad ${label}`, !lib.serializeApproversRecord({ ...rec, ...patch }).ok);
  }

  const inspect = (name) => lib.inspectSecretKey(real(name));
  const pass = inspect('pass.key');
  check('D-R5-inspect-encrypted', 'a passphrase-protected 2.0.1 key reads as SL, encrypted, at minisign\'s SENSITIVE limits',
    pass.ok && pass.algorithm === 'SL' && pass.encrypted === true && pass.opslimit === lib.KDF_OPSLIMIT_MAX
      && pass.memlimit === lib.KDF_MEMLIMIT_MAX && pass.salt.length === 32 && pass.sealed.length === 104, `${pass.reason ?? ''} ${pass.opslimit} ${pass.memlimit}`);
  const nopass = inspect('nopass.key');
  check('D-R5-inspect-unencrypted', 'a -W key reads as not encrypted', nopass.ok && nopass.encrypted === false);
  const ed = inspect('ed25519.key');
  check('D-R5-inspect-ed25519', 'an Ed25519 secret key is unsupported-algorithm', !ed.ok && ed.reason === 'unsupported-algorithm');
  const pubAsKey = lib.inspectSecretKey(real('pass.pub'));
  check('D-R5-inspect-public-key-refused', 'a public key file is not accepted as a secret key', !pubAsKey.ok);
  const tamperedKdf = (() => {
    const [c, b64] = real('pass.key').toString('utf8').trim().split('\n');
    const bytes = Buffer.from(b64, 'base64'); bytes.write('Xx', 2, 'latin1');
    return lib.inspectSecretKey(`${c}\n${bytes.toString('base64')}\n`);
  })();
  check('D-R5-inspect-unknown-kdf', 'an unknown KDF tag is malformed', !tamperedKdf.ok && tamperedKdf.reason === 'malformed-secret-key');

  check('D-R5-scrypt-params', 'scryptParams maps minisign\'s SENSITIVE limits to N=2^20, r=8, p=1',
    JSON.stringify(lib.scryptParams(lib.KDF_OPSLIMIT_MAX, lib.KDF_MEMLIMIT_MAX)) === JSON.stringify({ N: 1048576, r: 8, p: 1 }));
  const emptyReal = lib.secretKeyHasEmptyPassphrase(real('empty.key'), real('empty.pub'));
  check('D-R5-empty-detected', 'a real 2.0.1 key with an empty passphrase is detected', emptyReal.ok && emptyReal.empty === true, JSON.stringify(emptyReal));
  const passReal = lib.secretKeyHasEmptyPassphrase(real('pass.key'), real('pass.pub'));
  check('D-R5-passphrase-not-empty', 'a real 2.0.1 key with a passphrase is not reported empty', passReal.ok && passReal.empty === false, JSON.stringify(passReal));
  const wrongPub = lib.secretKeyHasEmptyPassphrase(real('empty.key'), real('pass.pub'));
  check('D-R5-empty-needs-matching-pub', 'an empty-passphrase key checked against another key\'s .pub is not reported empty',
    wrongPub.ok && wrongPub.empty === false, JSON.stringify(wrongPub));
  const unenc = lib.secretKeyHasEmptyPassphrase(real('nopass.key'), real('nopass.pub'));
  check('D-R5-empty-check-unencrypted', 'the empty check refuses an unencrypted key as unencrypted', !unenc.ok && unenc.reason === 'unencrypted');
  const huge = (() => {
    const [c, b64] = real('pass.key').toString('utf8').trim().split('\n');
    const bytes = Buffer.from(b64, 'base64'); bytes.writeBigUInt64LE(lib.KDF_MEMLIMIT_MAX * 2n, 46);
    return lib.secretKeyHasEmptyPassphrase(`${c}\n${bytes.toString('base64')}\n`, real('pass.pub'));
  })();
  check('D-R5-kdf-params-capped', 'a key claiming more memory than minisign ever writes is refused without running scrypt',
    !huge.ok && huge.reason === 'unsupported-kdf-params', JSON.stringify(huge));
  const tiny = (() => {
    const [c, b64] = real('pass.key').toString('utf8').trim().split('\n');
    const bytes = Buffer.from(b64, 'base64'); bytes.writeBigUInt64LE(512n, 46);
    return lib.secretKeyHasEmptyPassphrase(`${c}\n${bytes.toString('base64')}\n`, real('pass.pub'));
  })();
  check('D-R5-kdf-memlimit-floor', 'a memlimit under 1024 is refused, as minisign refuses it', !tiny.ok && tiny.reason === 'unsupported-kdf-params');
}

for (const dir of cleanup) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best-effort cleanup */ }
}

console.log(`\n${passed}/${passed + failed} approval-library checks passed`);

if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
