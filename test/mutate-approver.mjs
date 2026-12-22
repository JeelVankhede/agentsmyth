#!/usr/bin/env node
// Hand mutation pass for `agentsmyth approver init` (bin/approver.mjs) and the WP-R28d functions in
// src/workflow/validators/approval.mjs. `npm run mutation:audit` only targets validators that collect
// errors with `errors.push(`, so it cannot reach these. Each mutant breaks one behaviour the suites
// claim to defend. The harness builds a scratch tree mirroring bin/ and src/workflow/validators/,
// applies the mutant to a COPY (never a tracked file), and runs the suites against it:
//   - an approver.mjs mutant must fail test/run-approver-tests.mjs (APPROVER_LIB);
//   - an approval.mjs mutant must fail it or test/run-approval-lib-tests.mjs (APPROVAL_LIB).
// Any mutant both survive is a gap in the tests, and the harness exits 1.
import { execFile } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const APPROVER_SRC = readFileSync(join(repoRoot, 'bin/approver.mjs'), 'utf8');
const APPROVAL_SRC = readFileSync(join(repoRoot, 'src/workflow/validators/approval.mjs'), 'utf8');
const APPROVER_SUITE = join(repoRoot, 'test/run-approver-tests.mjs');
const APPROVAL_SUITE = join(repoRoot, 'test/run-approval-lib-tests.mjs');
const TIMEOUT_MS = 300_000;

// [id, [[find, replace], …]]. `find` must occur exactly once, so a mutant can never silently stop
// applying after the source changes.
const APPROVER_MUTANTS = [
  ['tty-check-off', [['if (!ctx.stdinIsTTY || !ctx.stdoutIsTTY) {', 'if (false) {']]],
  ['tty-stdin-ignored', [['if (!ctx.stdinIsTTY || !ctx.stdoutIsTTY) {', 'if (!ctx.stdoutIsTTY) {']]],
  ['tty-stdout-ignored', [['if (!ctx.stdinIsTTY || !ctx.stdoutIsTTY) {', 'if (!ctx.stdinIsTTY) {']]],
  ['tty-stop-becomes-blocked', [["      kind: 'stop',\n      rule: RULE_ID,\n      subject: COMMAND,", "      kind: 'blocked',\n      rule: RULE_ID,\n      subject: COMMAND,"]]],
  ['not-initialised-allowed', [["if (!existsSync(join(root, 'workflow', 'config', 'repo-profile.yaml'))) {", 'if (false) {']]],
  ['containment-off', [['if (isInside(realpathLoose(keysDir), realpathLoose(root))) {', 'if (false) {']]],
  ['containment-ignores-symlinks', [['if (isInside(realpathLoose(keysDir), realpathLoose(root))) {', 'if (isInside(keysDir, root)) {']]],
  ['dir-not-tightened', [['      chmodSync(keysDir, POSIX_DIR_MODE);\n', '']]],
  ['key-not-tightened', [['      chmodSync(keyPath, POSIX_KEY_MODE);\n', '']]],
  ['win32-still-chmods', [["const posix = ctx.platform !== 'win32';", 'const posix = true;']]],
  ['uncommitted-list-used', [['if (!tracked || dirty) {', 'if (false) {']]],
  ['already-set-up-missed', [['if (localIds.includes(listed)) {', 'if (false) {']]],
  ['second-approver-accepted', [["    return blocked('this repo already has an approver; 2.0.0 supports one approver per repo', APPROVERS_FILE,",
    "    return { ok: true, outcome: 'already-set-up', keyId: listed }; blocked('x', APPROVERS_FILE,"]]],
  ['staged-files-ignored', [['if (staged.status !== 0 || stagedFiles.length > 0) {', 'if (false) {']]],
  ['name-flag-ignored', [["const name = (args.name ?? ctx.git(['config', 'user.name'], { cwd: root }).stdout).trim();",
    "const name = (ctx.git(['config', 'user.name'], { cwd: root }).stdout).trim();"]]],
  ['missing-name-allowed', [['  if (!name) {', '  if (false) {']]],
  ['bad-name-allowed', [['if (nameProblem) return blocked(', 'if (false) return blocked(']]],
  ['several-keys-picks-first', [['} else if (localIds.length === 1) {', '} else if (localIds.length >= 1) {']]],
  ['key-flag-case-sensitive', [['const wanted = args.key.toUpperCase();', 'const wanted = args.key;']]],
  ['generates-unencrypted', [["['-G', '-p', newPub, '-s', newKey]", "['-G', '-W', '-p', newPub, '-s', newKey]"]]],
  ['missing-pub-unchecked', [['if (!existsSync(pubPath)) return blocked(', 'if (false) return blocked(']]],
  ['pub-key-id-unchecked', [['if (pk.keyId !== keyId) return blocked(', 'if (false) return blocked(']]],
  ['unencrypted-allowed', [['  if (!sk.encrypted) {', '  if (false) {']]],
  ['empty-check-skipped', [['const empty = ctx.checkEmptyPassphrase(keyText, pubText);', 'const empty = { ok: true, empty: false };']]],
  ['empty-check-failure-passes', [['  if (!empty.ok) {', '  if (false) {']]],
  ['empty-passphrase-allowed', [['  if (empty.empty) {', '  if (false) {']]],
  ['type-back-ignored', [["if (String(typed ?? '').trim().toUpperCase() !== keyId) {", 'if (false) {']]],
  ['type-back-case-sensitive', [["String(typed ?? '').trim().toUpperCase()", "String(typed ?? '').trim()"]]],
  ['type-back-untrimmed', [["String(typed ?? '').trim().toUpperCase()", "String(typed ?? '').toUpperCase()"]]],
  ['signature-not-verified', [['if (!check.ok || !writtenUnchanged || check.keyId !== keyId || check.trustedComment !== record.line) {', 'if (!writtenUnchanged) {']]],
  ['file-change-not-detected', [['if (!check.ok || !writtenUnchanged || check.keyId !== keyId || check.trustedComment !== record.line) {', 'if (!check.ok || check.keyId !== keyId) {']]],
  ['cleanup-keeps-files', [['    rmSync(listPath, { force: true });\n    rmSync(sigPath, { force: true });\n', '']]],
  ['cleanup-keeps-index', [["    ctx.git(['rm', '--cached', '-q', '--ignore-unmatch', '--', APPROVERS_FILE, SIGNATURE_FILE], { cwd: root });\n", '']]],
  ['staged-set-not-rechecked', [["if (add.status !== 0 || nowStaged.join('\\n') !== [APPROVERS_FILE, SIGNATURE_FILE].sort().join('\\n')) {", 'if (add.status !== 0) {']]],
  ['commit-failure-ignored', [['  if (commit.status !== 0) {', '  if (false) {']]],
  ['commit-message-changed', [['const message = `agentsmyth: add approver ${name} (${keyId})`;', 'const message = `add approver ${name}`;']]],
  ['pushes', [["const head = ctx.git(['rev-parse', '--short', 'HEAD'], { cwd: root }).stdout.trim();",
    "ctx.git(['push'], { cwd: root }); const head = ctx.git(['rev-parse', '--short', 'HEAD'], { cwd: root }).stdout.trim();"]]],
  ['trust-message-changed', [["'If you did not run this command yourself, or that id is not yours, stop and remove the commit.'", "'Done.'"]]],
  ['minisign-not-inherited', [["export const INTERACTIVE_STDIO = 'inherit';", "export const INTERACTIVE_STDIO = 'pipe';"]]],
  ['interrupt-shield-off', [["  process.on('SIGINT', ignore);\n", '']]],
  ['git-unshielded', [["const r = shielded(() => spawnSync('git', args, { cwd, encoding: 'utf8', stdio }));", "const r = spawnSync('git', args, { cwd, encoding: 'utf8', stdio });"]]],
  ['minisign-unshielded', [['const r = shielded(() => spawnSync(cmd, args, { cwd, stdio: INTERACTIVE_STDIO }));', 'const r = (() => spawnSync(cmd, args, { cwd, stdio: INTERACTIVE_STDIO }))();']]],
  ['prompt-close-not-handled', [["          rl.once('close', () => resolve(null));\n", '']]],
  ['generate-interrupt-ignored', [['      if (gen.signal) return interrupted(', '      if (false) return interrupted(']]],
  ['sign-interrupt-no-cleanup', [['  if (signed.signal) {\n    cleanup();\n', '  if (signed.signal) {\n']]],
  ['commit-interrupt-ignored', [['  if (commit.signal) {', '  if (false) {']]],
  ['type-back-interrupt-ignored', [['  if (typed === null) {', '  if (false) {']]],
  ['interrupt-exit-code', [['export const EXIT_INTERRUPTED = 130;', 'export const EXIT_INTERRUPTED = 1;']]],
  ['fs-errors-rethrown', [["    if (!error || typeof error.code !== 'string' || typeof error.syscall !== 'string') throw error;", '    throw error;']]],
  ['fs-errors-swallow-all', [["    if (!error || typeof error.code !== 'string' || typeof error.syscall !== 'string') throw error;", '']]],
  ['fs-error-no-cleanup', [['    if (state.cleanup) state.cleanup();', '']]],
  ['cleanup-registered-late', [['  state.cleanup = cleanup;\n', '']]],
  ['reuse-silent', [['  if (!created) ctx.out(`Using your existing key ${keyId} (${keyPath}).`);', '']]],
  ['tool-resolved-before-existing-list', [['  // 4. An existing trust root: report it, refuse a different key, never overwrite.\n',
    '  await ctx.resolveMinisign(args.minisignPath);\n']]],
];

const APPROVAL_MUTANTS = [
  ['empty-always-true', [['return { ok: true, empty: keyIdMatches && publicKeyMatches };', 'return { ok: true, empty: true };']]],
  ['empty-always-false', [['return { ok: true, empty: keyIdMatches && publicKeyMatches };', 'return { ok: true, empty: false };']]],
  ['kdf-memlimit-uncapped', [['sk.memlimit > KDF_MEMLIMIT_MAX || ', '']]],
  ['kdf-unknown-accepted', [['if (kdf !== KDF_SCRYPT && kdf !== KDF_NONE) return fail(', 'if (false) return fail(']]],
  ['secret-key-ed25519-accepted', [['  if (alg !== ALG_SLHDSA) return algorithmFailure(alg);\n  if (bytes.length !== SECRET_KEY_FILE_BYTES) {', '  if (bytes.length !== SECRET_KEY_FILE_BYTES) {']]],
  ['encrypted-always-true', [['encrypted: kdf === KDF_SCRYPT,', 'encrypted: true,']]],
  ['scrypt-r-wrong', [['  const r = 8n;', '  const r = 4n;']]],
  ['second-approver-parsed', [["if (rest.some((l) => l.startsWith('  - '))) {", 'if (false) {']]],
  ['approvers-key-id-unchecked', [['if (pk.keyId !== entry.key_id) return', 'if (false) return']]],
  ['record-kind-unchecked', [['if (record.kind !== APPROVERS_RECORD_KIND) return', 'if (false) return']]],
  ['record-file-unchecked', [['if (record.file !== APPROVERS_FILE) return', 'if (false) return']]],
  ['name-tab-allowed', [["name.includes('\\t') || ", '']]],
  ['name-unquoted', [['`  - name: ${JSON.stringify(entry.name)}`', '`  - name: ${entry.name}`']]],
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

function runSuite(suite, env) {
  return new Promise((resolve) => {
    execFile(process.execPath, [suite], { env: { ...process.env, ...env }, timeout: TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 }, (error) => {
      resolve(error ? 'killed' : 'survived');
    });
  });
}

// The scratch tree mirrors the package layout, so the copies' relative imports resolve to each other.
const work = mkdtempSync(join(tmpdir(), 'mutate-approver-'));
mkdirSync(join(work, 'bin'));
mkdirSync(join(work, 'src', 'workflow', 'validators'), { recursive: true });
for (const file of ['agentsmyth.mjs', 'tools.mjs', 'prompts.mjs']) copyFileSync(join(repoRoot, 'bin', file), join(work, 'bin', file));
const approverPath = join(work, 'bin', 'approver.mjs');
const approvalPath = join(work, 'src', 'workflow', 'validators', 'approval.mjs');
const env = { APPROVER_LIB: approverPath, APPROVAL_LIB: approvalPath };

async function outcome(target) {
  const approverRun = await runSuite(APPROVER_SUITE, env);
  if (approverRun === 'killed' || target === 'approver') return approverRun;
  return runSuite(APPROVAL_SUITE, env);
}

let broken = false;
writeFileSync(approverPath, APPROVER_SRC);
writeFileSync(approvalPath, APPROVAL_SRC);
if ((await runSuite(APPROVER_SUITE, env)) !== 'survived' || (await runSuite(APPROVAL_SUITE, env)) !== 'survived') {
  console.error('mutate-approver: a suite fails on the UNMUTATED copies; fix that first');
  broken = true;
}

const survivors = [];
let killed = 0;
const all = [...APPROVER_MUTANTS.map((m) => ['approver', ...m]), ...APPROVAL_MUTANTS.map((m) => ['approval', ...m])];
if (!broken) {
  for (const [target, id, edits] of all) {
    const source = target === 'approver' ? APPROVER_SRC : APPROVAL_SRC;
    const path = target === 'approver' ? approverPath : approvalPath;
    let mutated;
    try {
      mutated = apply(source, edits);
    } catch (error) {
      console.log(`[ERROR] ${target}:${id}: ${error.message}`);
      survivors.push(`${target}:${id} (did not apply)`);
      continue;
    }
    writeFileSync(path, mutated);
    const result = await outcome(target);
    writeFileSync(path, source);
    console.log(`[${result === 'killed' ? 'KILLED' : 'SURVIVED'}] ${target}:${id}`);
    if (result === 'killed') killed++;
    else survivors.push(`${target}:${id}`);
  }
}

rmSync(work, { recursive: true, force: true });
console.log(`\nmutate-approver: ${all.length} mutants, ${killed} killed, ${survivors.length} survived`);
if (broken || survivors.length > 0) {
  if (survivors.length > 0) console.error(`survivors: ${survivors.join(', ')}`);
  process.exit(1);
}
