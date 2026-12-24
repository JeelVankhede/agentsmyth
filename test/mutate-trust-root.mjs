#!/usr/bin/env node
// Hand mutation pass for the trust root (src/workflow/validators/trust-root.mjs) and the two gates
// that call it. `npm run mutation:audit` only targets validators that collect errors with
// `errors.push(`, so it cannot reach a module that refuses through approval.mjs. Each mutant breaks
// one behaviour test/run-trust-root-tests.mjs claims to defend. The harness copies
// src/workflow/validators/ into a scratch tree, applies the mutant to a COPY (never a tracked file),
// and runs the suite against it (TRUST_ROOT_LIB). The suite's gate cases run the copied
// check-lifecycle.mjs and check-config.mjs, so gate mutants are reached too. Any mutant the suite
// survives is a gap in the tests, and the harness exits 1.
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(repoRoot, 'src/workflow/validators');
const SUITE = join(repoRoot, 'test/run-trust-root-tests.mjs');
const TIMEOUT_MS = 300_000;

// [file, id, [[find, replace], …]]. `find` must occur exactly once, so a mutant can never silently
// stop applying after the source changes.
const MUTANTS = [
  ['trust-root.mjs', 'no-git-list-trusted-as-no-key', [["? blocked('the trust root needs workflow/ inside a git repo'", "? NO_KEY : blocked('x'"]]],
  ['trust-root.mjs', 'index-presence-ignored', [['if (!onDisk && !inIndex && !inHistory) return NO_KEY;', 'if (!onDisk && !inHistory) return NO_KEY;']]],
  ['trust-root.mjs', 'history-presence-ignored', [['if (!onDisk && !inIndex && !inHistory) return NO_KEY;', 'if (!onDisk && !inIndex) return NO_KEY;']]],
  ['trust-root.mjs', 'shallow-check-off', [["if (out(git(['rev-parse', '--is-shallow-repository'])) === 'true') return shallowBlocked();", '']]],
  ['trust-root.mjs', 'runtime-check-off', [['  if (!runtimeSupported()) {', '  if (false) {']]],
  ['trust-root.mjs', 'uncommitted-list-allowed', [['  if (!inHistory) {', '  if (false) {']]],
  ['trust-root.mjs', 'root-unchecked', [["      const checked = checkVersion(list, sig, null, `at ${short} (the trust root)`);\n      if (checked.state !== 'ok') return checked;",
    "      const checked = { state: 'ok', approvers: parseApprovers(list.bytes).approvers };"]]],
  ['trust-root.mjs', 'later-versions-self-signed', [['const signers = trusted ?? parsed.approvers;', 'const signers = parsed.approvers;']]],
  ['trust-root.mjs', 'signer-falls-back-to-own-list', [['const signer = signers.find((a) => a.key_id === signature.keyId);',
    'const signer = signers.find((a) => a.key_id === signature.keyId) ?? parsed.approvers.find((a) => a.key_id === signature.keyId);']]],
  ['trust-root.mjs', 'unsigned-list-allowed', [["  if (!sig) return stop(", "  if (false) return stop("]]],
  ['trust-root.mjs', 'signature-not-verified', [['  if (!checked.ok) {\n    return stop(subject, `the signature does not match', '  if (false) {\n    return stop(subject, `the signature does not match']]],
  ['trust-root.mjs', 'note-key-unchecked', [['if (record.record.key_id !== signature.keyId) {', 'if (false) {']]],
  ['trust-root.mjs', 'note-hash-unchecked', [['if (record.record.sha256 !== digest) {', 'if (false) {']]],
  ['trust-root.mjs', 'ed25519-list-is-stop', [['    if (listUsesEd25519(list.bytes)) return ed25519Blocked(subject);\n', '']]],
  ['trust-root.mjs', 'ed25519-signature-is-stop', [["if (signature.reason === 'unsupported-algorithm') return ed25519Blocked(", 'if (false) return ed25519Blocked(']]],
  ['trust-root.mjs', 'raw-bytes-verified', [['const bytes = normalizedBytes(list.bytes);', 'const bytes = list.bytes;']]],
  ['trust-root.mjs', 'missing-object-ignored', [['    if (list?.missing || sig?.missing) return shallowBlocked();\n', '']]],
  ['trust-root.mjs', 'removal-in-history-allowed', [["      return stop(`${APPROVERS_FILE} at ${short}`, 'the key list was removed');", '      continue;']]],
  ['trust-root.mjs', 'merge-shortcut-off', [['    if (verified.has(key) && parentVersions.some((v) => v.list && versionKey(v.list, v.sig) === key)) continue;\n', '']]],
  ['trust-root.mjs', 'rollback-allowed', [['if (verified.has(key) && parentVersions.some((v) => v.list && versionKey(v.list, v.sig) === key)) continue;', 'if (verified.has(key)) continue;']]],
  ['trust-root.mjs', 'second-root-allowed', [['    if (!reachedRoot || !parentList) {', '    if (!reachedRoot) {']]],
  ['trust-root.mjs', 'root-keys-forever', [['const trusted = verified.get(versionKey(parentList, parentSig));', 'const trusted = [...verified.values()][0];']]],
  ['trust-root.mjs', 'presence-simplified', [["git(['log', '-1', '--full-history', '--format=%H',", "git(['log', '-1', '--format=%H',"]]],
  ['trust-root.mjs', 'merge-removal-allowed', [['if (!parentVersions.some((v) => v.list)) continue;', 'if (!parentList) continue;']]],
  ['trust-root.mjs', 'replace-refs-honoured', [["env: Object.freeze({ GIT_NO_REPLACE_OBJECTS: '1', GIT_GRAFT_FILE: devNull }),", 'env: Object.freeze({ GIT_GRAFT_FILE: devNull }),']]],
  ['trust-root.mjs', 'grafts-honoured', [["env: Object.freeze({ GIT_NO_REPLACE_OBJECTS: '1', GIT_GRAFT_FILE: devNull }),", "env: Object.freeze({ GIT_NO_REPLACE_OBJECTS: '1' }),"]]],
  ['trust-root.mjs', 'commit-graph-used', [["args: Object.freeze(['-c', 'core.commitGraph=false']),", 'args: Object.freeze([]),']]],
  ['trust-root.mjs', 'safety-not-applied', [['const r = spawnSync(\'git\', [...GIT_SAFETY.args, ...args], {\n      cwd: root, env: { ...process.env, ...GIT_SAFETY.env },', 'const r = spawnSync(\'git\', args, {\n      cwd: root, env: process.env,']]],
  ['trust-root.mjs', 'history-failure-as-shallow', [["  if (listed.status !== 0) return historyBlocked('rev-list');\n", '']]],
  ['trust-root.mjs', 'index-unchecked', [["    ['(staged)', indexBlob(git, APPROVERS_FILE), indexBlob(git, APPROVERS_SIGNATURE_FILE)],\n", '']]],
  ['trust-root.mjs', 'working-tree-unchecked', [["    ['(working tree)', onDisk, workingFile(root, APPROVERS_SIGNATURE_FILE)],\n", '']]],
  ['trust-root.mjs', 'tip-removal-allowed', [["    if (!list) return stop(`${APPROVERS_FILE} ${label}`, 'the key list was removed');", '    if (!list) continue;']]],
  ['trust-root.mjs', 'tip-base-not-advanced', [['    base = { list, sig };\n', '']]],
  ['trust-root.mjs', 'memo-off', [['  if (memo.has(root)) return memo.get(root);\n', '']]],
  ['trust-root.mjs', 'line-format-changed', [["return `trust root ${result.short} · approvers: ", "return `trust root ${result.commit} · approvers: "]]],
  ['trust-root.mjs', 'refusal-not-enforced', [["  if (result.state === 'refused') refuse(result.refusal);\n", '']]],
  ['check-lifecycle.mjs', 'gate-trust-root-skipped', [['const trustRoot = enforceTrustRoot({ root: repoRoot });', "const trustRoot = { state: 'trusted' };"]]],
  ['check-lifecycle.mjs', 'keyless-checkpoint-allowed', [["  if (trustRoot.state === 'no-key') refuse(NO_KEY_REFUSAL);\n", '']]],
  ['check-config.mjs', 'config-trust-root-skipped', [['enforceTrustRoot({ root: repoRoot });\n', '']]],
];

function apply(source, edits) {
  let out = source;
  for (const [find, replace] of edits) {
    const count = out.split(find).length - 1;
    if (count !== 1) throw new Error(`mutant pattern occurs ${count} times (expected 1): ${JSON.stringify(find.slice(0, 80))}`);
    out = out.replace(find, () => replace);
  }
  return out;
}

function runSuite(env) {
  return new Promise((resolve) => {
    execFile(process.execPath, [SUITE], { env: { ...process.env, ...env }, timeout: TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 }, (error) => {
      resolve(error ? 'killed' : 'survived');
    });
  });
}

const work = mkdtempSync(join(tmpdir(), 'mutate-trust-root-'));
const validators = join(work, 'validators');
cpSync(SRC, validators, { recursive: true });
const env = { TRUST_ROOT_LIB: join(validators, 'trust-root.mjs') };

let broken = false;
if ((await runSuite(env)) !== 'survived') {
  console.error('mutate-trust-root: the suite fails on the UNMUTATED copies; fix that first');
  broken = true;
}

const survivors = [];
let killed = 0;
if (!broken) {
  for (const [file, id, edits] of MUTANTS) {
    const path = join(validators, file);
    const source = readFileSync(join(SRC, file), 'utf8');
    let mutated;
    try {
      mutated = apply(source, edits);
    } catch (error) {
      console.log(`[ERROR] ${file}:${id}: ${error.message}`);
      survivors.push(`${file}:${id} (did not apply)`);
      continue;
    }
    writeFileSync(path, mutated);
    const result = await runSuite(env);
    writeFileSync(path, source);
    console.log(`[${result === 'killed' ? 'KILLED' : 'SURVIVED'}] ${file}:${id}`);
    if (result === 'killed') killed++;
    else survivors.push(`${file}:${id}`);
  }
}

rmSync(work, { recursive: true, force: true });
console.log(`\nmutate-trust-root: ${MUTANTS.length} mutants, ${killed} killed, ${survivors.length} survived`);
if (broken || survivors.length > 0) {
  if (survivors.length > 0) console.error(`survivors: ${survivors.join(', ')}`);
  process.exit(1);
}
