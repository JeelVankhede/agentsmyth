// The trust root: which approver keys this repo trusts, read from git history.
//
// workflow/approvers.yaml is trusted only through an unbroken chain of signed versions that starts
// at the commit that first added it. That first version must be signed by a key it lists itself.
// Every later version must be signed by a key listed in the version before it. The staged and
// working-tree copies count as two more versions on top of HEAD. Anything else is tampering (STOP)
// or a setup problem (BLOCKED), in approval.mjs's refusal format.
//
// Kept apart from approval.mjs, which must stay free of git and of lib.mjs so `agentsmyth approve`
// can load it anywhere. This module runs git, read-only, through a runner passed in by the caller.
// That runner is the only way to change what this module sees: it reads no environment variable,
// so an agent cannot switch the check off by setting one.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { devNull } from 'node:os';
import { join } from 'node:path';
import {
  APPROVERS_FILE,
  SIGNATURE_SUFFIX,
  normalizedBytes,
  parseApprovers,
  parseApproversRecord,
  parsePublicKey,
  parseSignature,
  refuse,
  runtimeSupported,
  MIN_NODE_VERSION,
  verify,
} from './approval.mjs';

export const APPROVERS_SIGNATURE_FILE = `${APPROVERS_FILE}${SIGNATURE_SUFFIX}`;

const SIGNED_AFTER = 'this change came after a human signature';
const INIT_FIX = 'agentsmyth approver init';
const REWRITE_FIX = 'if you made this change, revert it. Replacing the trusted key needs a visible history rewrite.';

// Three pieces of local state make git report a history no one else can see: replacement refs
// (`git replace`), grafts (.git/info/grafts) and the commit-graph file. Each lives in .git/, is not
// pushed, persists, and so would fool the human's own gate runs as well as an agent's. The trust root
// reads the real objects only. Exported so the suite can check every switch is still present.
export const GIT_SAFETY = Object.freeze({
  args: Object.freeze(['-c', 'core.commitGraph=false']),
  env: Object.freeze({ GIT_NO_REPLACE_OBJECTS: '1', GIT_GRAFT_FILE: devNull }),
});

// Production runner. Arguments are always an array, never a shell string. stdout stays a Buffer so
// blobs are read byte-exact.
export function gitRunner(root) {
  return (args) => {
    const r = spawnSync('git', [...GIT_SAFETY.args, ...args], {
      cwd: root, env: { ...process.env, ...GIT_SAFETY.env }, maxBuffer: 64 * 1024 * 1024,
    });
    return { status: r.status ?? 1, stdout: r.stdout ?? Buffer.alloc(0) };
  };
}

// ─── Result shapes ───────────────────────────────────────────────────────────

const NO_KEY = Object.freeze({ state: 'no-key' });

function stop(subject, problem, { expected, actual, fix = REWRITE_FIX } = {}) {
  return { state: 'refused', refusal: { kind: 'stop', subject: `${subject} (${problem}; ${SIGNED_AFTER})`, expected, actual, fix } };
}

function blocked(rule, subject, fix, extra = {}) {
  return { state: 'refused', refusal: { kind: 'blocked', rule, subject, fix, ...extra } };
}

const shallowBlocked = () => blocked('shallow clone, trust root not in history', APPROVERS_FILE, 'git fetch --unshallow');
const historyBlocked = (command) => blocked('could not read git history', `git ${command}`, 'run git fsck, then re-run the check');

// ─── git reads ───────────────────────────────────────────────────────────────

function out(r) {
  return r.stdout.toString('utf8').trim();
}

// The blob at `rev:path`: null when the path is absent there, { missing: true } when the tree names
// it but the object is not in this clone (a partial clone), else { oid, bytes }.
function blobAt(git, rev, path) {
  const ls = git(['ls-tree', '-z', rev, '--', path]);
  if (ls.status !== 0) return { missing: true };
  const entry = ls.stdout.toString('utf8').split('\0')[0];
  const match = /^\d+ blob ([0-9a-f]+)\t/.exec(entry);
  if (!match) return null;
  return readObject(git, match[1]);
}

function indexBlob(git, path) {
  const ls = git(['ls-files', '-s', '-z', '--', path]);
  if (ls.status !== 0) return null;
  const match = /^\d+ ([0-9a-f]+) 0\t/.exec(ls.stdout.toString('utf8').split('\0')[0]);
  return match ? readObject(git, match[1]) : null;
}

function readObject(git, oid) {
  const cat = git(['cat-file', 'blob', oid]);
  if (cat.status !== 0) return { missing: true };
  return { oid, bytes: cat.stdout };
}

function workingFile(root, path) {
  const full = join(root, path);
  if (!existsSync(full)) return null;
  const bytes = readFileSync(full);
  // Keyed by content, so an unchanged CRLF checkout still compares equal to its LF blob below.
  return { oid: `worktree:${sha256(normalizedBytes(bytes))}`, bytes };
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

// A version is the pair (list, signature). Two versions with the same content are the same version.
function versionKey(list, sig) {
  return `${contentId(list)}|${contentId(sig)}`;
}

function contentId(blob) {
  return blob ? sha256(normalizedBytes(blob.bytes)) : '-';
}

// ─── One version ─────────────────────────────────────────────────────────────

// Checks one (list, signature) pair against the approvers it must be signed by. Returns the pair's
// own approvers, or a refusal. `where` names the version in every message.
function checkVersion(list, sig, trusted, where) {
  const subject = `${APPROVERS_FILE} ${where}`;
  const parsed = parseApprovers(list.bytes);
  if (!parsed.ok) {
    if (listUsesEd25519(list.bytes)) return ed25519Blocked(subject);
    return stop(subject, `the key list is not valid: ${parsed.detail}`);
  }
  if (!sig) return stop(`${APPROVERS_SIGNATURE_FILE} ${where}`, 'the key list has no signature');
  const signature = parseSignature(sig.bytes);
  if (!signature.ok) {
    if (signature.reason === 'unsupported-algorithm') return ed25519Blocked(`${APPROVERS_SIGNATURE_FILE} ${where}`);
    return stop(`${APPROVERS_SIGNATURE_FILE} ${where}`, `the signature is not valid: ${signature.detail}`);
  }
  const signers = trusted ?? parsed.approvers;
  const expectedIds = signers.map((a) => a.key_id).join(', ');
  const signer = signers.find((a) => a.key_id === signature.keyId);
  if (!signer) {
    return stop(subject, trusted ? 'signed by a key the previous version does not list' : 'signed by a key it does not list',
      { expected: `signed by ${expectedIds}`, actual: `signed by ${signature.keyId}` });
  }
  const bytes = normalizedBytes(list.bytes);
  const checked = verify(signer.public_key, bytes, sig.bytes);
  if (!checked.ok) {
    return stop(subject, `the signature does not match the file: ${checked.detail}`,
      { expected: `a valid signature by ${signer.key_id}`, actual: checked.reason });
  }
  const record = parseApproversRecord(checked.trustedComment);
  if (!record.ok) return stop(`${APPROVERS_SIGNATURE_FILE} ${where}`, `the signed note is not valid: ${record.detail}`);
  if (record.record.key_id !== signature.keyId) {
    return stop(`${APPROVERS_SIGNATURE_FILE} ${where}`, 'the signed note names a different key',
      { expected: signature.keyId, actual: record.record.key_id });
  }
  const digest = sha256(bytes);
  if (record.record.sha256 !== digest) {
    return stop(subject, 'the signed note records a different file hash', { expected: record.record.sha256, actual: digest });
  }
  return { state: 'ok', approvers: parsed.approvers };
}

function listUsesEd25519(bytes) {
  const match = /^ {4}public_key: (\S+)\r?$/m.exec(Buffer.from(bytes).toString('utf8'));
  return Boolean(match) && parsePublicKey(match[1]).reason === 'unsupported-algorithm';
}

function ed25519Blocked(subject) {
  return blocked('the trust root uses an Ed25519 key or signature; agentsmyth 2.0 accepts only minisign 2.x SLH-DSA', subject,
    'create a minisign 2.x key with agentsmyth approver init (move the old key out of ~/.agentsmyth/keys first)');
}

// ─── The walk ────────────────────────────────────────────────────────────────

const memo = new Map();

// Returns { state: 'trusted', commit, short, approvers }, { state: 'no-key' } or
// { state: 'refused', refusal }. Memoised per root for the life of the process; never cached on disk,
// since a cache file is something an agent could write.
export function verifyTrustRoot({ root, git = gitRunner(root) }) {
  if (memo.has(root)) return memo.get(root);
  const result = walk(root, git);
  memo.set(root, result);
  return result;
}

function walk(root, git) {
  const inWorkTree = git(['rev-parse', '--is-inside-work-tree']);
  if (inWorkTree.status !== 0 || out(inWorkTree) !== 'true') {
    return existsSync(join(root, APPROVERS_FILE))
      ? blocked('the trust root needs workflow/ inside a git repo', APPROVERS_FILE, 'run agentsmyth from a git checkout that holds workflow/')
      : NO_KEY;
  }

  const onDisk = workingFile(root, APPROVERS_FILE);
  const staged = git(['ls-files', '--cached', '--', APPROVERS_FILE]);
  const inIndex = staged.status === 0 && out(staged) !== '';
  // --full-history everywhere: git's default simplification skips a merge that matches its first
  // parent, so a list that only ever lived on a merged-away branch would read as never existing.
  const history = git(['log', '-1', '--full-history', '--format=%H', 'HEAD', '--', APPROVERS_FILE]);
  const inHistory = history.status === 0 && out(history) !== '';
  if (!onDisk && !inIndex && !inHistory) return NO_KEY;

  // Before the root lookup: in a shallow clone git reports the shallow boundary as the commit that
  // added the file.
  if (out(git(['rev-parse', '--is-shallow-repository'])) === 'true') return shallowBlocked();

  if (!runtimeSupported()) {
    return blocked(`signed approval needs Node.js ${MIN_NODE_VERSION} or later for SLH-DSA signatures`, `node ${process.version}`,
      `install Node.js ${MIN_NODE_VERSION} or later, then re-run the command`);
  }

  if (!inHistory) {
    return blocked('the key list has never been committed, so it is not trusted', APPROVERS_FILE,
      `remove ${APPROVERS_FILE} and ${APPROVERS_SIGNATURE_FILE}, then run ${INIT_FIX}`);
  }

  const added = git(['log', '--full-history', '--diff-filter=A', '--topo-order', '--reverse', '--format=%H', 'HEAD', '--', APPROVERS_FILE]);
  if (added.status !== 0) return historyBlocked('log');
  const rootCommit = out(added).split('\n')[0];
  if (!rootCommit) return shallowBlocked();

  const listed = git(['rev-list', '--full-history', '--topo-order', '--reverse', 'HEAD', '--',
    APPROVERS_FILE, APPROVERS_SIGNATURE_FILE]);
  if (listed.status !== 0) return historyBlocked('rev-list');
  const commits = out(listed).split('\n').filter(Boolean);

  // Every version checked so far, by content, with the approvers it lists.
  const verified = new Map();
  let reachedRoot = false;
  for (const commit of commits) {
    const short = commit.slice(0, 7);
    const list = blobAt(git, commit, APPROVERS_FILE);
    const sig = blobAt(git, commit, APPROVERS_SIGNATURE_FILE);
    if (list?.missing || sig?.missing) return shallowBlocked();
    const parentVersions = [];
    for (const parent of parentsOf(git, commit)) {
      const version = { list: blobAt(git, parent, APPROVERS_FILE), sig: blobAt(git, parent, APPROVERS_SIGNATURE_FILE) };
      if (version.list?.missing || version.sig?.missing) return shallowBlocked();
      parentVersions.push(version);
    }
    const { list: parentList = null, sig: parentSig = null } = parentVersions[0] ?? {};

    if (commit === rootCommit) {
      if (!list) return shallowBlocked();
      const checked = checkVersion(list, sig, null, `at ${short} (the trust root)`);
      if (checked.state !== 'ok') return checked;
      verified.set(versionKey(list, sig), checked.approvers);
      reachedRoot = true;
      continue;
    }
    if (!list) {
      // Any parent, not just the first: a merge that drops a list only its second parent had (say
      // `git merge -s ours` of the branch holding the root) is a removal too.
      if (!parentVersions.some((v) => v.list)) continue; // only a stray signature changed, with no list on any side
      return stop(`${APPROVERS_FILE} at ${short}`, 'the key list was removed');
    }
    // A merge that takes a parent's verified version unchanged: how a list verified on a feature
    // branch arrives on main. Only a version one of this commit's own parents holds counts, never any
    // version seen earlier, or restoring an old list would bring back a key a later version dropped.
    const key = versionKey(list, sig);
    if (verified.has(key) && parentVersions.some((v) => v.list && versionKey(v.list, v.sig) === key)) continue;
    if (!reachedRoot || !parentList) {
      return stop(`${APPROVERS_FILE} at ${short}`, 'a key list was added after the trust root',
        { expected: `the list first added at ${rootCommit.slice(0, 7)}`, actual: `a new list at ${short}` });
    }
    const trusted = verified.get(versionKey(parentList, parentSig));
    if (!trusted) return stop(`${APPROVERS_FILE} at ${short}`, 'the previous version was never verified');
    const checked = checkVersion(list, sig, trusted, `at ${short}`);
    if (checked.state !== 'ok') return checked;
    verified.set(versionKey(list, sig), checked.approvers);
  }
  if (!reachedRoot) return shallowBlocked();

  // HEAD, then the index (the pre-commit gate commits the index), then the working tree.
  const headList = blobAt(git, 'HEAD', APPROVERS_FILE);
  const headSig = blobAt(git, 'HEAD', APPROVERS_SIGNATURE_FILE);
  let current = verified.get(versionKey(headList, headSig));
  if (!current) return stop(`${APPROVERS_FILE} at HEAD`, 'HEAD holds a version the history walk never verified');

  let base = { list: headList, sig: headSig };
  for (const [label, list, sig] of [
    ['(staged)', indexBlob(git, APPROVERS_FILE), indexBlob(git, APPROVERS_SIGNATURE_FILE)],
    ['(working tree)', onDisk, workingFile(root, APPROVERS_SIGNATURE_FILE)],
  ]) {
    if (!list) return stop(`${APPROVERS_FILE} ${label}`, 'the key list was removed');
    if (list.missing || sig?.missing) return shallowBlocked();
    if (versionKey(list, sig) === versionKey(base.list, base.sig)) continue;
    const checked = checkVersion(list, sig, current, label);
    if (checked.state !== 'ok') return checked;
    current = checked.approvers;
    base = { list, sig };
  }

  return { state: 'trusted', commit: rootCommit, short: rootCommit.slice(0, 7), approvers: current };
}

// The commit's parents, first parent first.
function parentsOf(git, commit) {
  return out(git(['rev-list', '--parents', '-n', '1', commit])).split(/\s+/).slice(1);
}

// ─── Gate side ───────────────────────────────────────────────────────────────

// The one line every gate prints.
export function trustRootLine(result) {
  if (result.state === 'trusted') {
    return `trust root ${result.short} · approvers: ${result.approvers.map((a) => `${a.key_id} (${a.name})`).join(', ')}`;
  }
  return `trust root: none · no approver key (${INIT_FIX})`;
}

// For gates: refuses (exit 3 or 2) on a broken trust root, otherwise prints the trust-root line and
// returns the result.
export function enforceTrustRoot(options) {
  const result = verifyTrustRoot(options);
  if (result.state === 'refused') refuse(result.refusal);
  console.log(trustRootLine(result));
  return result;
}

// The refusal for an approval that is needed in a repo with no key.
export const NO_KEY_REFUSAL = Object.freeze({ kind: 'blocked', rule: 'no approver key in this repo', subject: APPROVERS_FILE, fix: INIT_FIX });

// Test seam: forget memoised results between in-process cases.
export function _resetTrustRootMemo() { memo.clear(); }
