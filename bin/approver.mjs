// `agentsmyth approver init`: creates or reuses the human's approver key and commits the
// repo's trust root, workflow/approvers.yaml and its minisign 2.x signature, as a commit of its own.
//
// Only a human runs this. It refuses without an interactive terminal (STOP), and minisign is run
// with the human's terminal attached for both key creation and signing, so the passphrase goes
// straight from the keyboard to minisign and never passes through agentsmyth. The one passphrase
// agentsmyth itself ever tries is the empty string, to refuse a key that has none.
//
// The core, approverInit(), returns a result and never exits; main() turns it into output and an
// exit code (STOP 3 and BLOCKED 2 through approval.mjs's refuse(), 1 for a usage error or a wrong
// type-back, 130 when the human interrupts). `ctx` defaults to the real process; the suite passes
// its own. No flag or environment variable reaches it. Importing this module does nothing.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import { createInterface } from 'node:readline/promises';
import {
  APPROVERS_FILE, RULE_ID, SIGNATURE_SUFFIX, approverNameProblem, inspectSecretKey, parseApprovers, parsePublicKey,
  refuse, secretKeyHasEmptyPassphrase, serializeApprovers, serializeApproversRecord, verify,
} from '../src/workflow/validators/approval.mjs';
import { ensureTool } from './tools.mjs';

export const COMMAND = 'agentsmyth approver init';
// minisign gets the human's own terminal: it prompts for the passphrase itself.
export const INTERACTIVE_STDIO = 'inherit';
export const SIGNATURE_FILE = `${APPROVERS_FILE}${SIGNATURE_SUFFIX}`;
const KEY_FILE_RE = /^([0-9A-F]{16})\.key$/;
const KEY_ID_RE = /^[0-9A-F]{16}$/;
const POSIX_KEY_MODE = 0o600;
const POSIX_DIR_MODE = 0o700;

export const USAGE = [
  'Usage: agentsmyth approver init [--name <name>] [--key <key id>] [--minisign-path <path>]',
  '',
  'Creates or reuses your approver key (~/.agentsmyth/keys/<key id>.key, passphrase-protected)',
  'and commits this repo\'s trust root, workflow/approvers.yaml and its signature, as a commit of',
  'its own. Run it yourself, in your own terminal. It never pushes.',
  '',
  '  --name <name>           approver name (default: git config user.name)',
  '  --key <key id>          which key to use when ~/.agentsmyth/keys holds several',
  '  --minisign-path <path>  use this minisign 2.x binary instead of PATH or the pinned download',
].join('\n');

// ─── Arguments ───────────────────────────────────────────────────────────────

const VALUE_FLAGS = { '--name': 'name', '--key': 'key', '--minisign-path': 'minisignPath' };

// `argv` is everything after `approver`. Pure: no I/O, so a usage error is reported the same way
// with or without a terminal.
export function parseArgs(argv) {
  const usage = (message) => ({ ok: false, message: `${message}\n\n${USAGE}` });
  if (argv.length === 0) return usage('agentsmyth approver: missing subcommand');
  if (argv[0] === '-h' || argv[0] === '--help') return { ok: true, help: true };
  if (argv[0] !== 'init') return usage(`agentsmyth approver: unknown subcommand ${JSON.stringify(argv[0])}`);
  const args = { ok: true, help: false };
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') return { ok: true, help: true };
    const eq = arg.indexOf('=');
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    const field = VALUE_FLAGS[flag];
    if (!field) return usage(`agentsmyth approver init: unknown option ${JSON.stringify(arg)}`);
    if (field in args) return usage(`agentsmyth approver init: ${flag} given more than once`);
    let value;
    if (eq !== -1) {
      value = arg.slice(eq + 1);
    } else {
      value = argv[i + 1];
      i += 1;
    }
    if (value === undefined || value === '' || (eq === -1 && value.startsWith('--'))) {
      return usage(`agentsmyth approver init: ${flag} needs a value`);
    }
    args[field] = value;
  }
  return args;
}

// ─── Context ─────────────────────────────────────────────────────────────────

// Ctrl-C at a terminal reaches the whole foreground process group. While a child has the terminal
// (minisign at a passphrase prompt, git running hooks or a signing pinentry), Node ignores SIGINT,
// so only the child stops and the command can clean up after it instead of dying mid-write.
function shielded(fn) {
  const ignore = () => {};
  process.on('SIGINT', ignore);
  try { return fn(); } finally { process.removeListener('SIGINT', ignore); }
}

function runGit(args, { cwd, stdio = 'pipe' } = {}) {
  const r = shielded(() => spawnSync('git', args, { cwd, encoding: 'utf8', stdio }));
  return { status: r.status ?? 1, signal: r.signal ?? null, stdout: r.stdout ?? '', stderr: r.stderr ?? (r.error ? r.error.message : '') };
}

export function defaultContext() {
  return {
    platform: process.platform,
    homeDir: homedir(),
    cwd: process.cwd(),
    stdinIsTTY: process.stdin.isTTY === true,
    stdoutIsTTY: process.stdout.isTTY === true,
    now: () => new Date(),
    out: (line) => process.stdout.write(`${line}\n`),
    warn: (line) => process.stderr.write(`${line}\n`),
    // Ctrl-C (an AbortError) and Ctrl-D (the stream closing) both come back as null: the human stopped.
    prompt: async (question) => {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      try {
        return await new Promise((resolve) => {
          rl.once('close', () => resolve(null));
          rl.question(question).then(resolve, () => resolve(null));
        });
      } finally {
        rl.close();
      }
    },
    runInteractive: (cmd, args, { cwd }) => {
      const r = shielded(() => spawnSync(cmd, args, { cwd, stdio: INTERACTIVE_STDIO }));
      return { status: r.status ?? 1, signal: r.signal ?? null, error: r.error?.message };
    },
    git: runGit,
    // ensureTool prints its own STOP/BLOCKED and exits on failure (bin/tools.mjs).
    resolveMinisign: async (pathOverride) => ({ ok: true, path: await ensureTool('minisign', { pathOverride }) }),
    checkEmptyPassphrase: secretKeyHasEmptyPassphrase,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function blocked(rule, subject, fix, extra = {}) {
  return { ok: false, kind: 'blocked', rule, subject, fix, ...extra };
}

function failure(message) {
  return { ok: false, kind: 'error', message };
}

// The human stopped the command. 130 is the shell's exit status for Ctrl-C.
export const EXIT_INTERRUPTED = 130;
function interrupted(message) {
  return { ok: false, kind: 'error', exitCode: EXIT_INTERRUPTED, message: `Interrupted. ${message}` };
}

function octal(mode) {
  return `0${(mode & 0o777).toString(8)}`;
}

// Resolves symlinks for a path that may not exist yet: the nearest existing ancestor is resolved,
// and the rest is appended.
function realpathLoose(path) {
  let head = path;
  const tail = [];
  while (!existsSync(head)) {
    const parent = dirname(head);
    if (parent === head) return path;
    tail.unshift(basename(head));
    head = parent;
  }
  try { return join(realpathSync(head), ...tail); } catch { return path; }
}

function isInside(child, parent) {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function firstLine(text) {
  return String(text ?? '').trim().split('\n')[0] || 'no error output';
}

// ─── The command ─────────────────────────────────────────────────────────────

// A filesystem error anywhere below (a root-owned ~/.agentsmyth, a key file that is a directory, a
// read-only repo) is a setup problem: BLOCKED with the fix, never a stack trace. If the trust-root
// file was already written, it is removed first, as for every other failure after the write.
export async function approverInit(argv, ctx = defaultContext()) {
  const state = { cleanup: null };
  try {
    return await initSteps(argv, ctx, state);
  } catch (error) {
    if (!error || typeof error.code !== 'string' || typeof error.syscall !== 'string') throw error;
    if (state.cleanup) state.cleanup();
    const keysDir = join(ctx.homeDir, '.agentsmyth', 'keys');
    return blocked(`file-system error ${error.code} (${error.syscall})`, error.path ?? keysDir,
      `check that you own ${keysDir} and every file in it (ls -la ${keysDir}), that each key is a readable file, `
      + `and that this repository is writable; then run ${COMMAND} again`);
  }
}

async function initSteps(argv, ctx, state) {
  const args = parseArgs(argv);
  if (!args.ok) return failure(args.message);
  if (args.help) return { ok: true, outcome: 'help' };

  // 1. Only a human, in their own terminal. Nothing is read, written or fetched before this.
  if (!ctx.stdinIsTTY || !ctx.stdoutIsTTY) {
    return {
      ok: false,
      kind: 'stop',
      rule: RULE_ID,
      subject: COMMAND,
      fix: `run "${COMMAND}" yourself, in your own terminal (in an IDE, its integrated terminal)`,
    };
  }

  // 2. An agentsmyth-initialised git repo. The root comes from git, so any subdirectory works.
  const top = ctx.git(['rev-parse', '--show-toplevel'], { cwd: ctx.cwd });
  if (top.status !== 0) {
    return blocked('not inside a git repository', ctx.cwd, `cd into your repository, then run ${COMMAND}`);
  }
  const root = top.stdout.trim();
  if (!existsSync(join(root, 'workflow', 'config', 'repo-profile.yaml'))) {
    return blocked('this repository is not set up for agentsmyth', root, `agentsmyth init, then ${COMMAND}`);
  }
  const posix = ctx.platform !== 'win32';

  // 3. The key directory: never inside the repo, owner-only on POSIX.
  const keysDir = join(ctx.homeDir, '.agentsmyth', 'keys');
  if (isInside(realpathLoose(keysDir), realpathLoose(root))) {
    return blocked('the approver key directory is inside this repository, where a key could be committed', keysDir,
      `run ${COMMAND} with HOME set to a directory outside ${root}`);
  }
  if (posix && existsSync(keysDir)) {
    const mode = statSync(keysDir).mode;
    if (mode & 0o077) {
      chmodSync(keysDir, POSIX_DIR_MODE);
      ctx.warn(`warning: ${keysDir} was mode ${octal(mode)}; tightened to 0700`);
    }
  }
  const localIds = existsSync(keysDir)
    ? readdirSync(keysDir).map((f) => KEY_FILE_RE.exec(f)?.[1]).filter(Boolean).sort()
    : [];

  // 4. An existing trust root: report it, refuse a different key, never overwrite.
  const listPath = join(root, ...APPROVERS_FILE.split('/'));
  const sigPath = join(root, ...SIGNATURE_FILE.split('/'));
  const tracked = ctx.git(['cat-file', '-e', `HEAD:${APPROVERS_FILE}`], { cwd: root }).status === 0;
  if (tracked || existsSync(listPath) || existsSync(sigPath)) {
    const dirty = ctx.git(['status', '--porcelain', '--', APPROVERS_FILE, SIGNATURE_FILE], { cwd: root }).stdout.trim();
    if (!tracked || dirty) {
      return blocked(`${APPROVERS_FILE} or its signature has changes that are not committed`, APPROVERS_FILE,
        `commit or remove ${APPROVERS_FILE} and ${SIGNATURE_FILE} (git status shows which), then run ${COMMAND}`);
    }
    const parsed = parseApprovers(readFileSync(listPath));
    if (!parsed.ok) {
      return blocked(`${APPROVERS_FILE} cannot be read: ${parsed.detail}`, APPROVERS_FILE,
        `restore it from git history (git log -- ${APPROVERS_FILE}), then run ${COMMAND}`);
    }
    const listed = parsed.approvers[0].key_id;
    if (localIds.includes(listed)) {
      ctx.out(`This repository is already set up: it trusts your key ${listed} (${APPROVERS_FILE}). Nothing to do.`);
      return { ok: true, outcome: 'already-set-up', keyId: listed };
    }
    return blocked('this repo already has an approver; 2.0.0 supports one approver per repo', APPROVERS_FILE,
      `nothing to do on this machine: the repo trusts key ${listed}, which is not in ${keysDir}. `
      + 'A second approver and key rotation are not supported in 2.0.0', { actual: `listed key ${listed}` });
  }

  // 5. Nothing else may ride along in the trust-root commit.
  const staged = ctx.git(['diff', '--cached', '--name-only'], { cwd: root });
  const stagedFiles = staged.stdout.split('\n').filter(Boolean);
  if (staged.status !== 0 || stagedFiles.length > 0) {
    return blocked('other files are already staged; commit or unstage them first', stagedFiles.join(', ') || root,
      `git commit them, or git restore --staged -- <files>, then run ${COMMAND}`);
  }

  // 6. The approver's name.
  const name = (args.name ?? ctx.git(['config', 'user.name'], { cwd: root }).stdout).trim();
  if (!name) {
    return blocked('no approver name: git user.name is not set and --name was not given', COMMAND,
      `${COMMAND} --name "<your name>"`);
  }
  const nameProblem = approverNameProblem(name);
  if (nameProblem) return blocked(`the approver name is not usable: ${nameProblem}`, JSON.stringify(name), `${COMMAND} --name "<your name>"`);

  // 7. Which key.
  let keyId = null;
  if (args.key !== undefined) {
    const wanted = args.key.toUpperCase();
    if (!KEY_ID_RE.test(wanted) || !localIds.includes(wanted)) {
      return blocked(`no key ${args.key} in ${keysDir}`, `--key ${args.key}`,
        localIds.length ? `${COMMAND} --key <one of: ${localIds.join(', ')}>` : `omit --key to create a new key`,
        { actual: localIds.length ? `keys present: ${localIds.join(', ')}` : 'no keys present' });
    }
    keyId = wanted;
  } else if (localIds.length === 1) {
    [keyId] = localIds;
  } else if (localIds.length > 1) {
    return blocked(`${keysDir} holds several keys; choose one`, keysDir, `${COMMAND} --key <one of: ${localIds.join(', ')}>`);
  }

  // 8. minisign 2.x, only now that it is needed.
  const tool = await ctx.resolveMinisign(args.minisignPath);
  if (!tool.ok) return tool;
  const minisign = tool.path;

  // 9. Create a key when there is none.
  let created = false;
  if (keyId === null) {
    mkdirSync(keysDir, { recursive: true, mode: POSIX_DIR_MODE });
    const work = mkdtempSync(join(keysDir, '.tmp-'));
    try {
      const newPub = join(work, 'new.pub');
      const newKey = join(work, 'new.key');
      ctx.out(`Creating your approver key in ${keysDir}. minisign will ask for a new passphrase.`);
      const gen = ctx.runInteractive(minisign, ['-G', '-p', newPub, '-s', newKey], { cwd: work });
      if (gen.signal) return interrupted('No key was created and nothing was written to this repository.');
      if (gen.status !== 0 || !existsSync(newPub) || !existsSync(newKey)) {
        return blocked(`minisign could not create the key (exit ${gen.status}${gen.error ? `, ${gen.error}` : ''})`, minisign,
          `run ${COMMAND} again; minisign printed the reason above`);
      }
      const pk = parsePublicKey(readFileSync(newPub));
      if (!pk.ok) return blocked(`minisign wrote an unreadable public key: ${pk.detail}`, minisign, `pass --minisign-path <path to minisign 2.x>`);
      keyId = pk.keyId;
      if (existsSync(join(keysDir, `${keyId}.key`)) || existsSync(join(keysDir, `${keyId}.pub`))) {
        return blocked(`a key named ${keyId} already exists in ${keysDir}`, keysDir, `${COMMAND} --key ${keyId}`);
      }
      renameSync(newKey, join(keysDir, `${keyId}.key`));
      renameSync(newPub, join(keysDir, `${keyId}.pub`));
      created = true;
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }

  // 10. The key must be a passphrase-protected minisign 2.x key, with its .pub beside it.
  const keyPath = join(keysDir, `${keyId}.key`);
  const pubPath = join(keysDir, `${keyId}.pub`);
  const recreatePub = `minisign -R -s ${keyPath} -p ${pubPath}`;
  if (!created) ctx.out(`Using your existing key ${keyId} (${keyPath}).`);
  if (!existsSync(pubPath)) return blocked(`no public key beside ${keyPath}`, pubPath, recreatePub);
  const pubText = readFileSync(pubPath);
  const keyText = readFileSync(keyPath);
  const notMinisign2 = (path) => blocked(`${path} is an Ed25519 key; agentsmyth 2.0 needs a minisign 2.x (SLH-DSA) key`, path,
    `move ${keyPath} and ${pubPath} out of ${keysDir}, then run ${COMMAND} to create a minisign 2.x key`);
  const pk = parsePublicKey(pubText);
  if (!pk.ok) return pk.reason === 'unsupported-algorithm' ? notMinisign2(pubPath) : blocked(`${pubPath} is not a minisign public key: ${pk.detail}`, pubPath, recreatePub);
  if (pk.keyId !== keyId) return blocked(`${pubPath} holds key id ${pk.keyId}, not ${keyId}`, pubPath, recreatePub);
  const sk = inspectSecretKey(keyText);
  if (!sk.ok) return sk.reason === 'unsupported-algorithm' ? notMinisign2(keyPath) : blocked(`${keyPath} is not a minisign secret key: ${sk.detail}`, keyPath, `move it out of ${keysDir}, then run ${COMMAND}`);
  if (!sk.encrypted) {
    return blocked(`${keyPath} is not protected by a passphrase (made with minisign -W)`, keyPath, `minisign -C -s ${keyPath}`);
  }
  if (posix) {
    const mode = statSync(keyPath).mode;
    if (mode & 0o077) {
      chmodSync(keyPath, POSIX_KEY_MODE);
      ctx.warn(`warning: ${keyPath} was mode ${octal(mode)}; tightened to 0600`);
    }
  }
  ctx.out('Checking that the key has a passphrase (this takes a moment)…');
  const empty = ctx.checkEmptyPassphrase(keyText, pubText);
  if (!empty.ok) {
    return blocked(`could not check that ${keyPath} has a passphrase: ${empty.detail}`, keyPath,
      'the check needs about 1 GiB of free memory; free some and run the command again');
  }
  if (empty.empty) {
    return blocked(`${keyPath} has an empty passphrase, so anyone with access to this machine can sign with it`, keyPath,
      `minisign -C -s ${keyPath}`);
  }

  // 11. The human confirms the key id. Nothing has been written to the repo yet.
  ctx.out('');
  ctx.out(`Your approver key id is ${keyId}.`);
  const typed = await ctx.prompt('Type it back to confirm: ');
  if (typed === null) {
    return interrupted('Nothing was written to this repository.'
      + (created ? ` Your new key stays in ${keysDir}; the next run reuses it.` : ''));
  }
  if (String(typed ?? '').trim().toUpperCase() !== keyId) {
    return failure(`The key id you typed does not match ${keyId}. Nothing was written to this repository.`
      + (created ? ` Your new key stays in ${keysDir}; the next run reuses it.` : ''));
  }

  // 12. Write, sign and verify the trust root. From here on every failure removes both files.
  const cleanup = () => {
    rmSync(listPath, { force: true });
    rmSync(sigPath, { force: true });
    ctx.git(['rm', '--cached', '-q', '--ignore-unmatch', '--', APPROVERS_FILE, SIGNATURE_FILE], { cwd: root });
  };
  const publicKeyLine = pubText.toString('utf8').trim().split('\n')[1].trim();
  const added = ctx.now().toISOString().slice(0, 10);
  const listing = serializeApprovers({ name, key_id: keyId, public_key: publicKeyLine, added });
  if (!listing.ok) return blocked(`cannot write ${APPROVERS_FILE}: ${listing.detail}`, APPROVERS_FILE, `${COMMAND} --name "<your name>"`);
  const record = serializeApproversRecord({
    version: 1,
    kind: 'approvers',
    file: APPROVERS_FILE,
    sha256: createHash('sha256').update(listing.text).digest('hex'),
    signed_at: ctx.now().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    key_id: keyId,
  });
  if (!record.ok) return blocked(`cannot build the signature record: ${record.detail}`, SIGNATURE_FILE, `report this as an agentsmyth bug`);

  state.cleanup = cleanup;
  writeFileSync(listPath, listing.text);
  ctx.out(`Signing ${APPROVERS_FILE}. minisign will ask for your passphrase.`);
  const signed = ctx.runInteractive(minisign, ['-S', '-s', keyPath, '-m', listPath, '-x', sigPath, '-t', record.line], { cwd: root });
  if (signed.signal) {
    cleanup();
    return interrupted(`${APPROVERS_FILE} was removed; nothing was committed.`);
  }
  if (signed.status !== 0 || !existsSync(sigPath)) {
    cleanup();
    return blocked(`minisign could not sign ${APPROVERS_FILE} (exit ${signed.status}${signed.error ? `, ${signed.error}` : ''})`, minisign,
      `run ${COMMAND} again; minisign printed the reason above (a wrong passphrase, for example)`);
  }
  const check = verify(pubText, readFileSync(listPath), readFileSync(sigPath));
  const writtenUnchanged = readFileSync(listPath, 'utf8') === listing.text;
  if (!check.ok || !writtenUnchanged || check.keyId !== keyId || check.trustedComment !== record.line) {
    cleanup();
    return {
      ok: false,
      kind: 'stop',
      rule: RULE_ID,
      subject: `${SIGNATURE_FILE} (signed by ${minisign})`,
      expected: `a signature by key ${keyId} over the file agentsmyth wrote, with its record`,
      actual: !writtenUnchanged ? `${APPROVERS_FILE} changed while it was being signed` : (check.ok ? `key ${check.keyId}, comment ${check.trustedComment}` : `${check.reason}: ${check.detail}`),
      fix: `check that ${minisign} is the minisign you expect; both files were removed`,
    };
  }

  // 13. The trust-root commit: exactly these two files. Never pushed.
  const add = ctx.git(['add', '--', APPROVERS_FILE, SIGNATURE_FILE], { cwd: root });
  const nowStaged = ctx.git(['diff', '--cached', '--name-only'], { cwd: root }).stdout.split('\n').filter(Boolean).sort();
  if (add.status !== 0 || nowStaged.join('\n') !== [APPROVERS_FILE, SIGNATURE_FILE].sort().join('\n')) {
    cleanup();
    return blocked(`could not stage exactly the two trust-root files (${firstLine(add.stderr) || nowStaged.join(', ')})`, root,
      `make sure nothing else is staged, then run ${COMMAND}`);
  }
  const message = `agentsmyth: add approver ${name} (${keyId})`;
  const commit = ctx.git(['commit', '-q', '-m', message], { cwd: root, stdio: ['inherit', 'inherit', 'pipe'] });
  if (commit.signal) {
    cleanup();
    return interrupted(`${APPROVERS_FILE} and its signature were removed; nothing was committed.`);
  }
  if (commit.status !== 0) {
    if (commit.stderr) ctx.warn(commit.stderr.trimEnd());
    cleanup();
    return blocked(`git could not commit the trust root: ${firstLine(commit.stderr)}`, root,
      `fix what git reported above, then run ${COMMAND} again; both files were removed`);
  }
  const head = ctx.git(['rev-parse', '--short', 'HEAD'], { cwd: root }).stdout.trim();
  ctx.out('');
  ctx.out(`Committed ${head}: ${message} (not pushed)`);
  ctx.out(`This repo now trusts key ${keyId}. Every agentsmyth check prints the trusted key ids. `
    + 'If you did not run this command yourself, or that id is not yours, stop and remove the commit.');
  return { ok: true, outcome: 'committed', keyId, created, commit: head };
}

// ─── CLI entry ───────────────────────────────────────────────────────────────

export async function main(argv, ctx = defaultContext()) {
  const result = await approverInit(argv, ctx);
  if (result.ok) {
    if (result.outcome === 'help') ctx.out(USAGE);
    process.exit(0);
  }
  if (result.kind === 'error') {
    process.stderr.write(`${result.message}\n`);
    process.exit(result.exitCode ?? 1);
  }
  refuse(result);
}
