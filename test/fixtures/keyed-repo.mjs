// TEST-ONLY helper: temporary git repos holding a signed workflow/approvers.yaml, for every suite
// that runs a gate (test/run-trust-root-tests.mjs, test/run-checkpoint-approval-tests.mjs).
//
// Keys and signatures come from the minisign double (test/fixtures/approver/minisign-double.mjs),
// whose output test/run-approver-tests.mjs compares field by field with the real minisign 2.0.1.
// The double runs through `node`, so nothing here needs it to be executable. git runs with an
// isolated config, so the developer's own hooks, signing and identity never reach a fixture.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DOUBLE = join(here, 'approver', 'minisign-double.mjs');
const approval = await import(pathToFileURL(join(here, '..', '..', 'src', 'workflow', 'validators', 'approval.mjs')).href);

export const LIST = 'workflow/approvers.yaml';
export const SIG = 'workflow/approvers.yaml.minisig2';
export const PASS = 'correct horse battery staple';

const TMP = realpathSync(mkdtempSync(join(tmpdir(), 'keyed-repo-')));
const GITCONFIG = join(TMP, 'gitconfig');
writeFileSync(GITCONFIG, '[user]\n\tname = Fixture User\n\temail = fixture@example.com\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n');
// Every git call below, and every gate a suite spawns with process.env, sees this config only.
export const GIT_ENV = { GIT_CONFIG_GLOBAL: GITCONFIG, GIT_CONFIG_NOSYSTEM: '1' };
Object.assign(process.env, GIT_ENV);

export function cleanup() {
  rmSync(TMP, { recursive: true, force: true });
}

let counter = 0;
export function tempDir(prefix = 'd') {
  counter += 1;
  const dir = join(TMP, `${prefix}${counter}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed in ${cwd}: ${r.stderr}`);
  return r.stdout.trim();
}

function double(args, input) {
  const r = spawnSync(process.execPath, [DOUBLE, ...args], { input, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`minisign double ${args.join(' ')} failed: ${r.stderr}`);
}

// A fresh passphrase-protected SLH-DSA key, in minisign 2.0.1's file format.
export function newKey() {
  const dir = tempDir('key');
  const keyPath = join(dir, 'k.key');
  const pubPath = join(dir, 'k.pub');
  double(['-G', '-p', pubPath, '-s', keyPath], `${PASS}\n${PASS}\n`);
  const pubText = readFileSync(pubPath, 'utf8');
  const pk = approval.parsePublicKey(pubText);
  return { keyPath, pubPath, keyId: pk.keyId, publicKey: pubText.trim().split('\n')[1].trim() };
}

// A git repo with one unrelated base commit, so the list is never in the very first commit.
export function newRepo() {
  const repo = tempDir('repo');
  git(repo, 'init', '-q');
  mkdirSync(join(repo, 'workflow', 'config'), { recursive: true });
  writeFileSync(join(repo, 'workflow', 'config', 'repo-profile.yaml'), 'repository:\n  default_branch: main\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'base');
  return repo;
}

export function listText(key, name = 'Fixture Approver') {
  const r = approval.serializeApprovers({ name, key_id: key.keyId, public_key: key.publicKey, added: '2026-12-24' });
  if (!r.ok) throw new Error(r.detail);
  return r.text;
}

// Writes `text` as the list and signs it with `signer`. `record` overrides fields of the signed note;
// `signFile` signs those bytes instead of the list (a signature that does not match the file).
export function writeSignedList(repo, text, signer, { record = {}, signFile } = {}) {
  const listPath = join(repo, LIST);
  mkdirSync(dirname(listPath), { recursive: true });
  writeFileSync(listPath, text);
  const note = {
    version: 1,
    kind: 'approvers',
    file: LIST,
    sha256: createHash('sha256').update(text).digest('hex'),
    signed_at: '2026-12-24T00:00:00Z',
    key_id: signer.keyId,
    ...record,
  };
  let target = listPath;
  if (signFile !== undefined) {
    target = join(tempDir('other'), 'other.yaml');
    writeFileSync(target, signFile);
  }
  double(['-S', '-s', signer.keyPath, '-m', target, '-x', join(repo, SIG), '-t', JSON.stringify(note)], `${PASS}\n`);
}

export function commitAll(repo, message) {
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', message);
  return git(repo, 'rev-parse', 'HEAD');
}

// A repo whose trust root is one valid, self-signed list.
export function keyedRepo({ name = 'Fixture Approver' } = {}) {
  const repo = newRepo();
  const key = newKey();
  writeSignedList(repo, listText(key, name), key);
  const root = commitAll(repo, 'agentsmyth: add approver');
  return { repo, key, root };
}

export function shallowClone(repo) {
  const dest = tempDir('shallow');
  const r = spawnSync('git', ['clone', '-q', '--depth', '1', pathToFileURL(repo).href, dest], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`shallow clone failed: ${r.stderr}`);
  return dest;
}
