#!/usr/bin/env node
// WP-R28e — the trust root from git history (src/workflow/validators/trust-root.mjs) and the gates
// that call it.
//
// Runs offline. git is real (temporary repos with an isolated config, test/fixtures/keyed-repo.mjs);
// keys and signatures come from the minisign double, plus one list signed by the real minisign 2.0.1
// (test/fixtures/approver/real/). The walk runs in-process; the gates run as child processes, since
// their exit codes are the contract. Check ids carry the manifest ID they defend.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as fx from './fixtures/keyed-repo.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
// TRUST_ROOT_LIB lets the mutation harness point the suite at a mutated COPY of the module, inside a
// scratch tree that mirrors src/workflow/validators/. Never the tracked file.
const LIB = process.env.TRUST_ROOT_LIB || join(repoRoot, 'src/workflow/validators/trust-root.mjs');
const trust = await import(pathToFileURL(LIB).href);
const approval = await import(pathToFileURL(join(dirname(LIB), 'approval.mjs')).href);
const REAL = join(__dirname, 'fixtures/approver/real');
const ED = join(__dirname, 'fixtures/approval-lib');

let passed = 0;
let failed = 0;
function check(id, description, condition, detail = '') {
  if (condition) {
    console.log(`[PASS] ${id}: ${description}`);
    passed++;
  } else {
    console.error(`[FAIL] ${id}: ${description}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

function verifyAt(root, git) {
  trust._resetTrustRootMemo();
  return trust.verifyTrustRoot(git ? { root, git } : { root });
}
const text = (r) => (r.state === 'refused' ? approval.formatRefusal(r.refusal) : JSON.stringify(r));
const isStop = (r) => r.state === 'refused' && r.refusal.kind === 'stop';
const isBlocked = (r) => r.state === 'refused' && r.refusal.kind === 'blocked';
const listPath = (repo) => join(repo, fx.LIST);
const sigPath = (repo) => join(repo, fx.SIG);

// ─── R3: the root ────────────────────────────────────────────────────────────
{
  const { repo, key, root } = fx.keyedRepo({ name: 'Jeel Vankhede' });
  const r = verifyAt(repo);
  check('R3-valid-root', 'a self-signed root list is trusted, rooted at the commit that added it',
    r.state === 'trusted' && r.commit === root && r.approvers[0].key_id === key.keyId, text(r));
}
{
  const repo = fx.newRepo();
  const listed = fx.newKey();
  const other = fx.newKey();
  fx.writeSignedList(repo, fx.listText(listed), other);
  fx.commitAll(repo, 'root signed by another key');
  const r = verifyAt(repo);
  check('R3-root-unlisted-signer', 'a root signed by a key it does not list is STOP naming both ids',
    isStop(r) && text(r).includes(listed.keyId) && text(r).includes(other.keyId), text(r));
}
{
  const repo = fx.newRepo();
  const key = fx.newKey();
  mkdirSync(join(repo, 'workflow'), { recursive: true });
  writeFileSync(listPath(repo), fx.listText(key));
  fx.commitAll(repo, 'root without signature');
  const r = verifyAt(repo);
  check('R3-root-unsigned', 'a root with no signature file is STOP', isStop(r) && text(r).includes('no signature'), text(r));
}
{
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.writeSignedList(repo, fx.listText(key), key, { record: { sha256: '0'.repeat(64) } });
  fx.commitAll(repo, 'record hash mismatch');
  const r = verifyAt(repo);
  check('R3-record-sha', 'a signed note whose sha256 is not the file\'s is STOP', isStop(r) && text(r).includes('different file hash'), text(r));
}
{
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.writeSignedList(repo, fx.listText(key), key, { record: { kind: 'verdict' } });
  fx.commitAll(repo, 'wrong kind');
  const r = verifyAt(repo);
  check('R3-record-kind', 'a signed note of the wrong kind is STOP', isStop(r) && text(r).includes('signed note is not valid'), text(r));
}
{
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.writeSignedList(repo, fx.listText(key), key, { signFile: 'something else\n' });
  fx.commitAll(repo, 'signature over other bytes');
  const r = verifyAt(repo);
  check('R3-bad-signature', 'a signature over different bytes is STOP', isStop(r) && text(r).includes('does not match'), text(r));
}
{
  const repo = fx.newRepo();
  {
    const key = fx.newKey();
    fx.writeSignedList(repo, fx.listText(key), key, { record: { key_id: 'AAAAAAAAAAAAAAAA' } });
    fx.commitAll(repo, 'note names another key');
    const r = verifyAt(repo);
    check('R3-record-key', 'a signed note naming a different key than the signer is STOP', isStop(r) && text(r).includes('names a different key'), text(r));
  }
}
{
  const repo = fx.newRepo();
  mkdirSync(join(repo, 'workflow'), { recursive: true });
  copyFileSync(join(REAL, 'approvers.yaml'), listPath(repo));
  copyFileSync(join(REAL, 'approvers.yaml.minisig2'), sigPath(repo));
  fx.commitAll(repo, 'list signed by real minisign 2.0.1');
  const r = verifyAt(repo);
  check('R3-real-minisign', 'a list signed by the real minisign 2.0.1 binary is trusted', r.state === 'trusted' && r.approvers[0].key_id === '54D4DD496680D641', text(r));
}

// ─── R5: the chain ───────────────────────────────────────────────────────────
{
  const { repo, key } = fx.keyedRepo();
  const next = fx.newKey();
  fx.writeSignedList(repo, fx.listText(next, 'Next Approver'), key);
  fx.commitAll(repo, 'v2 signed by the previous key');
  const r = verifyAt(repo);
  check('R5-v2-by-previous', 'a second version signed by the previous key is trusted, with the new approver',
    r.state === 'trusted' && r.approvers[0].key_id === next.keyId, text(r));
}
{
  const { repo, key } = fx.keyedRepo();
  const next = fx.newKey();
  fx.writeSignedList(repo, fx.listText(next), next);
  const bad = fx.commitAll(repo, 'v2 self-signed');
  const r = verifyAt(repo);
  check('R5-v2-self-signed', 'a second version signed by its own new key is STOP naming the commit and both ids',
    isStop(r) && text(r).includes(bad.slice(0, 7)) && text(r).includes(`Expected: signed by ${key.keyId}`) && text(r).includes(`Actual: signed by ${next.keyId}`), text(r));
  check('R10-stop-text', 'the STOP names the file and says the change came after a human signature',
    text(r).startsWith('STOP: human approval bypass detected') && text(r).includes('workflow/approvers.yaml at') && text(r).includes('came after a human signature'), text(r));
}
{
  const { repo, key } = fx.keyedRepo();
  const other = fx.newKey();
  fx.writeSignedList(repo, fx.listText(key), other);
  fx.commitAll(repo, 're-sign the same list with another key');
  const r = verifyAt(repo);
  check('R5-sig-only-untrusted', 'a signature-only change by an untrusted key is STOP', isStop(r) && text(r).includes(other.keyId), text(r));
}
{
  const { repo, key } = fx.keyedRepo();
  const next = fx.newKey();
  fx.git(repo, 'checkout', '-q', '-b', 'side');
  fx.writeSignedList(repo, fx.listText(next), key);
  fx.commitAll(repo, 'side: v2 by previous key');
  fx.git(repo, 'checkout', '-q', 'main');
  writeFileSync(join(repo, 'other.txt'), 'main work\n');
  fx.commitAll(repo, 'main work');
  fx.git(repo, 'merge', '-q', '--no-ff', '--no-edit', 'side');
  const r = verifyAt(repo);
  check('R5-merge-good', 'a valid change made on a side branch and merged is trusted', r.state === 'trusted' && r.approvers[0].key_id === next.keyId, text(r));
}
{
  const { repo } = fx.keyedRepo();
  const next = fx.newKey();
  fx.git(repo, 'checkout', '-q', '-b', 'side');
  fx.writeSignedList(repo, fx.listText(next), next);
  const bad = fx.commitAll(repo, 'side: self-signed v2');
  fx.git(repo, 'checkout', '-q', 'main');
  writeFileSync(join(repo, 'other.txt'), 'main work\n');
  fx.commitAll(repo, 'main work');
  fx.git(repo, 'merge', '-q', '--no-ff', '--no-edit', 'side');
  const r = verifyAt(repo);
  check('R5-merge-bad', 'a bad change made on a side branch and merged is STOP naming the side commit', isStop(r) && text(r).includes(bad.slice(0, 7)), text(r));
}
{
  // The usual flow: `approver init` on a feature branch, merged with --no-ff. The merge's first
  // parent has no list; its content is the version verified on the branch.
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.git(repo, 'checkout', '-q', '-b', 'feature');
  fx.writeSignedList(repo, fx.listText(key), key);
  const root = fx.commitAll(repo, 'agentsmyth: add approver');
  fx.git(repo, 'checkout', '-q', 'main');
  writeFileSync(join(repo, 'other.txt'), 'main work\n');
  fx.commitAll(repo, 'main work');
  fx.git(repo, 'merge', '-q', '--no-ff', '--no-edit', 'feature');
  const r = verifyAt(repo);
  check('R5-root-on-branch', 'a root made on a feature branch and merged with --no-ff is trusted', r.state === 'trusted' && r.commit === root, text(r));
}

{
  // Trust moves with the list: once v2 drops the root key, that key can no longer sign.
  const { repo, key } = fx.keyedRepo();
  const next = fx.newKey();
  fx.writeSignedList(repo, fx.listText(next), key);
  fx.commitAll(repo, 'v2 hands over to the next key');
  const third = fx.newKey();
  fx.writeSignedList(repo, fx.listText(third), key);
  fx.commitAll(repo, 'v3 signed by the dropped root key');
  const r = verifyAt(repo);
  check('R5-v3-by-dropped-key', 'a third version signed by a key the second version dropped is STOP',
    isStop(r) && text(r).includes(`Expected: signed by ${next.keyId}`), text(r));
}
{
  // A clone missing an object the tree names (a partial clone): BLOCKED with the unshallow fix.
  const { repo } = fx.keyedRepo();
  const base = trust.gitRunner(repo);
  const noBlobs = (args) => (args[0] === 'cat-file' ? { status: 128, stdout: Buffer.alloc(0) } : base(args));
  const r = verifyAt(repo, noBlobs);
  check('R4-missing-object', 'a list object missing from the clone is BLOCKED with the unshallow fix',
    isBlocked(r) && text(r).includes('Fix: git fetch --unshallow'), text(r));
}

{
  // A merge that drops the list only its second parent had.
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.git(repo, 'checkout', '-q', '-b', 'feature');
  fx.writeSignedList(repo, fx.listText(key), key);
  fx.commitAll(repo, 'agentsmyth: add approver');
  fx.git(repo, 'checkout', '-q', 'main');
  writeFileSync(join(repo, 'other.txt'), 'main work\n');
  fx.commitAll(repo, 'main work');
  fx.git(repo, 'merge', '-q', '-s', 'ours', '--no-edit', 'feature');
  const merge = fx.git(repo, 'rev-parse', 'HEAD');
  const r = verifyAt(repo);
  check('R7-dropped-by-merge', 'a merge that drops the list (merge -s ours of the branch holding it) is STOP naming the merge',
    isStop(r) && text(r).includes('the key list was removed') && text(r).includes(merge.slice(0, 7)), text(r));
}
{
  // A new version committed with CRLF endings (a Windows checkout with autocrlf off), signed over
  // its LF form as agentsmyth signs: the signature covers the normalised bytes.
  const { repo, key } = fx.keyedRepo();
  const next = fx.newKey();
  fx.writeSignedList(repo, fx.listText(next), key);
  writeFileSync(listPath(repo), readFileSync(listPath(repo), 'utf8').replace(/\n/g, '\r\n'));
  fx.commitAll(repo, 'v2 committed with CRLF');
  const r = verifyAt(repo);
  check('RI8-crlf-committed', 'a version committed with CRLF line endings verifies over its LF-normalised bytes',
    r.state === 'trusted' && r.approvers[0].key_id === next.keyId, text(r));
}

{
  // Review F2: restoring an earlier signed version must not bring back a key a later version dropped.
  const { repo, key } = fx.keyedRepo();
  const v1List = readFileSync(listPath(repo));
  const v1Sig = readFileSync(sigPath(repo));
  const next = fx.newKey();
  fx.writeSignedList(repo, fx.listText(next), key);
  fx.commitAll(repo, 'v2 hands over to the next key');
  writeFileSync(listPath(repo), v1List);
  writeFileSync(sigPath(repo), v1Sig);
  const rollback = fx.commitAll(repo, 'restore v1, signed by the dropped key');
  const r = verifyAt(repo);
  check('R5-rollback-to-dropped-key', 'restoring an earlier signed version, signed by a key the current version dropped, is STOP',
    isStop(r) && text(r).includes(rollback.slice(0, 7)) && text(r).includes(`Expected: signed by ${next.keyId}`), text(r));
}

// ─── Review F1: local git state that rewrites history invisibly ───────────────
{
  // A replacement ref swaps the real root for one whose list the agent signed with its own key.
  const { repo, root } = fx.keyedRepo();
  const agent = fx.newKey();
  const scratch = fx.newRepo();
  fx.writeSignedList(scratch, fx.listText(agent, 'Agent'), agent);
  fx.git(repo, 'checkout', '-q', '--detach', `${root}^`);
  for (const f of [fx.LIST, fx.SIG]) writeFileSync(join(repo, f), readFileSync(join(scratch, f)));
  const forged = fx.commitAll(repo, 'agentsmyth: add approver');
  fx.git(repo, 'checkout', '-q', 'main');
  fx.git(repo, 'replace', root, forged);
  fx.git(repo, 'reset', '-q', '--hard');
  const r = verifyAt(repo);
  check('R3-replace-forgery', 'a git replace of the root by an agent-signed list is STOP, not trusted', isStop(r), text(r));
}
{
  // A graft makes the agent's own self-signed commit look parentless, so it would read as the root.
  const { repo } = fx.keyedRepo();
  const agent = fx.newKey();
  fx.writeSignedList(repo, fx.listText(agent, 'Agent'), agent);
  const commit = fx.commitAll(repo, 'agent list');
  writeFileSync(join(repo, '.git', 'info', 'grafts'), `${commit}\n`);
  const r = verifyAt(repo);
  check('R3-graft-forgery', 'a graft that hides the real root is STOP, not trusted', isStop(r), text(r));
}
{
  const { args, env } = trust.GIT_SAFETY;
  check('R3-git-safety-switches', 'every gate git call ignores replace refs, grafts and the commit-graph',
    args.join(' ').includes('core.commitGraph=false') && env.GIT_NO_REPLACE_OBJECTS === '1' && typeof env.GIT_GRAFT_FILE === 'string' && env.GIT_GRAFT_FILE !== '',
    JSON.stringify(trust.GIT_SAFETY));
}

// ─── Review F4: a git failure is not a shallow clone ─────────────────────────
{
  const { repo } = fx.keyedRepo();
  const base = trust.gitRunner(repo);
  const failing = (args) => (args[0] === 'rev-list' && args.includes('--full-history') ? { status: 128, stdout: Buffer.alloc(0) } : base(args));
  const r = verifyAt(repo, failing);
  check('R4-history-unreadable', 'a git history read that fails is BLOCKED naming the command, not reported as a shallow clone',
    isBlocked(r) && text(r).includes('could not read git history') && text(r).includes('git rev-list') && !text(r).includes('shallow'), text(r));
}

// ─── R6: index and working tree ──────────────────────────────────────────────
{
  const { repo } = fx.keyedRepo();
  const head = readFileSync(listPath(repo));
  writeFileSync(listPath(repo), head.toString().replace('Fixture Approver', 'Someone Else'));
  fx.git(repo, 'add', fx.LIST);
  writeFileSync(listPath(repo), head);
  const r = verifyAt(repo);
  check('R6-staged-restored', 'a tampered list that is staged and then restored on disk is STOP (staged)', isStop(r) && text(r).includes('(staged)'), text(r));
}
{
  const { repo } = fx.keyedRepo();
  writeFileSync(listPath(repo), readFileSync(listPath(repo), 'utf8').replace('Fixture Approver', 'Someone Else'));
  const r = verifyAt(repo);
  check('R6-working-tree', 'a tampered working-tree list is STOP (working tree)', isStop(r) && text(r).includes('(working tree)'), text(r));
}
{
  const { repo, key } = fx.keyedRepo();
  const next = fx.newKey();
  fx.writeSignedList(repo, fx.listText(next), key);
  fx.git(repo, 'add', '-A');
  const r = verifyAt(repo);
  check('R6-staged-valid', 'a staged new version signed by the current key is trusted', r.state === 'trusted' && r.approvers[0].key_id === next.keyId, text(r));
}

// ─── RI8: line endings ───────────────────────────────────────────────────────
{
  const { repo } = fx.keyedRepo();
  writeFileSync(listPath(repo), readFileSync(listPath(repo), 'utf8').replace(/\n/g, '\r\n'));
  writeFileSync(sigPath(repo), readFileSync(sigPath(repo), 'utf8').replace(/\n/g, '\r\n'));
  const r = verifyAt(repo);
  check('RI8-crlf', 'an unchanged CRLF checkout of the list and signature is trusted', r.state === 'trusted', text(r));
}

// ─── R7: removal, re-adding, untracked ───────────────────────────────────────
{
  const { repo } = fx.keyedRepo();
  fx.git(repo, 'rm', '-q', fx.LIST, fx.SIG);
  const removed = fx.commitAll(repo, 'remove the list');
  const r = verifyAt(repo);
  check('R7-removed', 'a list removed in a commit is STOP, never no-key', isStop(r) && text(r).includes('removed') && text(r).includes(removed.slice(0, 7)), text(r));
}
{
  const { repo } = fx.keyedRepo();
  fx.git(repo, 'rm', '-q', fx.LIST, fx.SIG);
  fx.commitAll(repo, 'remove the list');
  const fresh = fx.newKey();
  fx.writeSignedList(repo, fx.listText(fresh), fresh);
  fx.commitAll(repo, 're-add with a new key');
  const r = verifyAt(repo);
  check('R7-readded', 'removing the list and re-adding it with a new key is STOP', isStop(r), text(r));
}
{
  const { repo } = fx.keyedRepo();
  unlinkSync(listPath(repo));
  const r = verifyAt(repo);
  check('R7-deleted-on-disk', 'a list deleted from the working tree is STOP', isStop(r) && text(r).includes('(working tree)'), text(r));
}
{
  const { repo } = fx.keyedRepo();
  fx.git(repo, 'rm', '-q', '--cached', fx.LIST);
  const r = verifyAt(repo);
  check('R7-unstaged-deletion', 'a list deleted from the index only is STOP', isStop(r) && text(r).includes('(staged)'), text(r));
}
{
  const repo = fx.newRepo();
  fx.git(repo, 'checkout', '-q', '-b', 'second');
  const a = fx.newKey();
  fx.writeSignedList(repo, fx.listText(a), a);
  fx.commitAll(repo, 'one root');
  fx.git(repo, 'checkout', '-q', 'main');
  const b = fx.newKey();
  fx.writeSignedList(repo, fx.listText(b), b);
  fx.commitAll(repo, 'another root');
  const merge = spawnSync('git', ['merge', '-q', '--no-edit', '-X', 'ours', 'second'], { cwd: repo, encoding: 'utf8' });
  const r = verifyAt(repo);
  check('R7-two-roots', 'two independently added lists merged together are STOP (a list added after the root)',
    merge.status === 0 && isStop(r) && text(r).includes('a key list was added after the trust root'), text(r));
}
{
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.writeSignedList(repo, fx.listText(key), key);
  const untracked = verifyAt(repo);
  check('R7-untracked', 'an untracked list is BLOCKED, not trusted', isBlocked(untracked) && text(untracked).includes('approver init'), text(untracked));
  fx.git(repo, 'add', '-A');
  const staged = verifyAt(repo);
  check('R7-staged-only', 'a staged list with no history is BLOCKED, not trusted', isBlocked(staged), text(staged));
}
{
  const repo = fx.newRepo();
  const key = fx.newKey();
  fx.writeSignedList(repo, fx.listText(key), key);
  fx.git(repo, 'add', '-A');
  unlinkSync(listPath(repo));
  const r = verifyAt(repo);
  check('R7-staged-not-on-disk', 'a list staged but deleted from disk, never committed, is BLOCKED, not no-key', isBlocked(r) && text(r).includes('never been committed'), text(r));
}

// ─── R8: algorithm and runtime ───────────────────────────────────────────────
{
  const repo = fx.newRepo();
  const edPub = readFileSync(join(ED, 'ed25519.pub'), 'utf8').trim().split('\n')[1];
  mkdirSync(join(repo, 'workflow'), { recursive: true });
  writeFileSync(listPath(repo), `version: 1\napprovers:\n  - name: "Old Key"\n    key_id: 6B7F9C6D7BCB3175\n    public_key: ${edPub}\n    added: 2026-01-01\n`);
  copyFileSync(join(ED, 'artifact.legacy.minisig'), sigPath(repo));
  fx.commitAll(repo, 'an Ed25519 list');
  const r = verifyAt(repo);
  check('R8-ed25519-list', 'a list holding an Ed25519 key is BLOCKED, not STOP', isBlocked(r) && text(r).includes('Ed25519'), text(r));
}
{
  const { repo } = fx.keyedRepo();
  copyFileSync(join(ED, 'artifact.legacy.minisig'), sigPath(repo));
  fx.commitAll(repo, 'an Ed25519 signature');
  const r = verifyAt(repo);
  check('R8-ed25519-sig', 'an Ed25519 signature is BLOCKED', isBlocked(r) && text(r).includes('Ed25519'), text(r));
}
{
  const { repo } = fx.keyedRepo();
  const keyless = fx.newRepo();
  approval._setRuntimeProbe(() => { throw new Error('no SLH-DSA'); });
  const keyed = verifyAt(repo);
  const none = verifyAt(keyless);
  approval._setRuntimeProbe(() => {});
  check('R8-runtime-keyed', 'a Node without SLH-DSA is BLOCKED when a list exists', isBlocked(keyed) && text(keyed).includes('Node.js'), text(keyed));
  check('R8-runtime-keyless', 'a Node without SLH-DSA is not a problem in a keyless repo', none.state === 'no-key', text(none));
}

// ─── R4: shallow clones ──────────────────────────────────────────────────────
{
  const { repo, root } = fx.keyedRepo();
  writeFileSync(join(repo, 'later.txt'), 'later\n');
  fx.commitAll(repo, 'a later commit');
  const clone = fx.shallowClone(repo);
  const r = verifyAt(clone);
  check('R4-shallow-keyed', 'a shallow clone of a keyed repo is BLOCKED with the unshallow fix',
    isBlocked(r) && text(r).includes('shallow clone, trust root not in history') && text(r).includes('Fix: git fetch --unshallow'), text(r));
  fx.git(clone, 'fetch', '-q', '--unshallow');
  const after = verifyAt(clone);
  check('R4-unshallowed', 'after git fetch --unshallow the same clone is trusted', after.state === 'trusted' && after.commit === root, text(after));
}
{
  const repo = fx.newRepo();
  writeFileSync(join(repo, 'later.txt'), 'later\n');
  fx.commitAll(repo, 'a later commit');
  const clone = fx.shallowClone(repo);
  const r = verifyAt(clone);
  check('R4-shallow-keyless', 'a shallow clone of a keyless repo is no-key (Q2)', r.state === 'no-key', text(r));
}

// ─── A1: not a git repo ──────────────────────────────────────────────────────
{
  const plain = fx.tempDir('plain');
  const none = verifyAt(plain);
  check('A1-no-git-keyless', 'a directory outside git with no list is no-key', none.state === 'no-key', text(none));
  mkdirSync(join(plain, 'workflow'), { recursive: true });
  writeFileSync(listPath(plain), 'version: 1\n');
  const r = verifyAt(plain);
  check('A1-no-git-keyed', 'a list outside any git repo is BLOCKED', isBlocked(r) && text(r).includes('inside a git repo'), text(r));
}

// ─── R1: memo ────────────────────────────────────────────────────────────────
{
  const { repo } = fx.keyedRepo();
  let calls = 0;
  const base = trust.gitRunner(repo);
  const counting = (args) => { calls += 1; return base(args); };
  trust._resetTrustRootMemo();
  const first = trust.verifyTrustRoot({ root: repo, git: counting });
  const afterFirst = calls;
  const second = trust.verifyTrustRoot({ root: repo, git: counting });
  check('R1-memo', 'a second call in the same process runs no git and returns the same result',
    afterFirst > 0 && calls === afterFirst && first === second && first.state === 'trusted', `${afterFirst} then ${calls}`);
}

// ─── R9: the line ────────────────────────────────────────────────────────────
{
  const trusted = { state: 'trusted', short: 'abc1234', approvers: [{ key_id: '0123456789ABCDEF', name: 'Jeel Vankhede' }] };
  check('R9-line-trusted', 'the trusted line has the root and each approver',
    trust.trustRootLine(trusted) === 'trust root abc1234 · approvers: 0123456789ABCDEF (Jeel Vankhede)', trust.trustRootLine(trusted));
  check('R9-line-keyless', 'the keyless line names approver init',
    trust.trustRootLine({ state: 'no-key' }) === 'trust root: none · no approver key (agentsmyth approver init)', trust.trustRootLine({ state: 'no-key' }));
}

// ─── R10 and RI2: source shape ───────────────────────────────────────────────
{
  const src = readFileSync(LIB, 'utf8');
  check('R10-no-copied-refusals', 'the module builds every refusal through approval.mjs, with no copied literal',
    !src.includes('STOP: human approval bypass detected') && !src.includes('BLOCKED:'));
  // Passing the environment through to git is fine; reading a named variable would be a switch.
  check('R10-no-env', 'the module reads no environment variable (no bypass switch)', !/process\.env\s*(\.|\[)/.test(src));
  const lib = readFileSync(join(dirname(LIB), 'approval.mjs'), 'utf8');
  check('RI2-approval-git-free', 'approval.mjs still imports no child_process', !lib.includes('child_process'));
}

// ─── Gates (child processes): R1, R2, R9 ─────────────────────────────────────
const VALIDATORS = join(dirname(LIB));
const DEFS = join(repoRoot, 'src', 'workflow');
const CLI = join(repoRoot, 'bin', 'agentsmyth.mjs');
const VALID_BRIEF = readFileSync(join(__dirname, 'fixtures/checkpoint-approval/valid/artifacts/briefs/checkpoint-test-v1.md'), 'utf8');

function addBrief(repo, checkpoint) {
  const dir = join(repo, 'workflow', 'artifacts', 'briefs');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'checkpoint-test-v1.md'), VALID_BRIEF.replace('user_checkpoint: brief-review', `user_checkpoint: ${checkpoint}`));
}

function gate(repo, name, args = []) {
  const r = spawnSync(process.execPath, [join(VALIDATORS, name), ...args], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, AGENTSMYTH_HOME: DEFS },
  });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', all: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}
const phasePlan = ['--phase', 'plan', '--slug', 'checkpoint-test'];
const KEYLESS_LINE = 'trust root: none · no approver key (agentsmyth approver init)';

{
  const repo = fx.newRepo();
  addBrief(repo, 'none');
  const r = gate(repo, 'check-lifecycle.mjs', phasePlan);
  check('R2-keyless-no-checkpoint', 'keyless: a --phase gate on an artifact with no checkpoint passes and prints the keyless line',
    r.status === 0 && r.stdout.includes(KEYLESS_LINE), r.all);
}
{
  const repo = fx.newRepo();
  addBrief(repo, 'brief-review');
  const r = gate(repo, 'check-lifecycle.mjs', phasePlan);
  check('R2-keyless-checkpoint', 'keyless: an artifact reaching a checkpoint is BLOCKED (exit 2) with the init fix',
    r.status === 2 && r.stderr.includes('BLOCKED: no approver key in this repo') && r.stderr.includes('Fix: agentsmyth approver init'), r.all);
}
{
  const { repo, key } = fx.keyedRepo({ name: 'Gate Approver' });
  addBrief(repo, 'brief-review');
  const line = `trust root ${fx.git(repo, 'rev-parse', '--short=7', 'HEAD')} · approvers: ${key.keyId} (Gate Approver)`;
  const phase = gate(repo, 'check-lifecycle.mjs', phasePlan);
  check('R9-line-phase', 'keyed: check-lifecycle --phase prints the trust-root line and passes the approved checkpoint',
    phase.status === 0 && phase.stdout.includes(line), phase.all);
  const stat = gate(repo, 'check-lifecycle.mjs');
  check('R9-line-static', 'keyed: static check-lifecycle prints the trust-root line', stat.stdout.includes(line), stat.all);
  const conf = gate(repo, 'check-config.mjs');
  check('R9-line-config', 'keyed: check-config prints the trust-root line', conf.stdout.includes(line), conf.all);
  const keyless = gate(fx.newRepo(), 'check-config.mjs');
  check('R9-line-config-keyless', 'keyless: check-config prints the keyless line', keyless.stdout.includes(KEYLESS_LINE), keyless.all);
}
{
  const { repo } = fx.keyedRepo();
  addBrief(repo, 'none');
  writeFileSync(listPath(repo), readFileSync(listPath(repo), 'utf8').replace('Fixture Approver', 'Someone Else'));
  for (const [name, args, label] of [
    ['check-config.mjs', [], 'check-config'],
    ['check-lifecycle.mjs', [], 'static check-lifecycle'],
    ['check-lifecycle.mjs', phasePlan, 'check-lifecycle --phase'],
  ]) {
    const r = gate(repo, name, args);
    check(`R1-tamper-${label.replace(/\W+/g, '-')}`, `${label} exits 3 on a tampered list, before any output of its own`,
      r.status === 3 && r.stdout === '' && r.stderr.startsWith('STOP: human approval bypass detected'), r.all);
  }
}
{
  const cli = (repo) => spawnSync(process.execPath, [CLI, 'check', ...phasePlan], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, AGENTSMYTH_HOME: DEFS },
  });
  const { repo } = fx.keyedRepo();
  addBrief(repo, 'none');
  writeFileSync(listPath(repo), readFileSync(listPath(repo), 'utf8').replace('Fixture Approver', 'Someone Else'));
  const tampered = cli(repo);
  check('R1-cli-stop', 'agentsmyth check keeps a validator\'s STOP exit code (3)', tampered.status === 3, `${tampered.status} ${tampered.stderr}`);
  const keyless = fx.newRepo();
  addBrief(keyless, 'brief-review');
  const blockedRun = cli(keyless);
  check('R1-cli-blocked', 'agentsmyth check keeps a validator\'s BLOCKED exit code (2)', blockedRun.status === 2, `${blockedRun.status} ${blockedRun.stderr}`);
}

fx.cleanup();
console.log(`\n${passed}/${passed + failed} trust-root checks passed`);
if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
