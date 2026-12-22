#!/usr/bin/env node
// WP-R28d — `agentsmyth approver init` (bin/approver.mjs): the approver key and the repo's trust root.
//
// Runs offline. git is real (temporary repos, isolated config); minisign is the test double in
// test/fixtures/approver/minisign-double.mjs, whose output is compared field by field with files made
// by the real minisign 2.0.1 (test/fixtures/approver/real/, see its README). The core runs in-process
// through its context seam; the exits that are the contract (STOP 3, usage 1, a tool refusal 2) run
// in child processes. Check ids carry the manifest ID they defend, spelled out.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
// APPROVER_LIB lets the mutation harness point the suite at a mutated COPY of the module, inside a
// scratch tree that mirrors bin/ and src/workflow/validators/ (so a mutated approval.mjs is the one
// the module imports). Never the tracked files.
const LIB = process.env.APPROVER_LIB || join(repoRoot, 'bin/approver.mjs');
const LIB_ROOT = join(dirname(LIB), '..');
const approver = await import(pathToFileURL(LIB).href);
const approval = await import(pathToFileURL(join(LIB_ROOT, 'src/workflow/validators/approval.mjs')).href);
const CLI = join(LIB_ROOT, 'bin/agentsmyth.mjs');
const REAL_CLI = join(repoRoot, 'bin/agentsmyth.mjs');
const DOUBLE = join(__dirname, 'fixtures/approver/minisign-double.mjs');
const REAL = join(__dirname, 'fixtures/approver/real');
const PASS = 'suite-passphrase';
const POSIX = process.platform !== 'win32';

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

if (!POSIX) {
  // The double is an executable script and the gate test uses a shell shim; both are POSIX-only.
  // Windows paths are covered by the stubbed-platform cases below on POSIX runners (OI-125).
  console.log('[SKIP] approver suite: POSIX runner required');
  process.exit(0);
}

// ─── Isolation ───────────────────────────────────────────────────────────────

const SUITE_TMP = realpathSync(mkdtempSync(join(tmpdir(), 'approver-suite-')));
const GITCONFIG = join(SUITE_TMP, 'gitconfig');
const GITCONFIG_NO_NAME = join(SUITE_TMP, 'gitconfig-no-name');
writeFileSync(GITCONFIG, '[user]\n\tname = Suite User\n\temail = suite@example.com\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n');
writeFileSync(GITCONFIG_NO_NAME, '[user]\n\temail = suite@example.com\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n');
process.env.GIT_CONFIG_GLOBAL = GITCONFIG;
process.env.GIT_CONFIG_NOSYSTEM = '1';
chmodSync(DOUBLE, 0o755);

const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const head = (repo) => git(repo, 'rev-parse', 'HEAD').stdout.trim();
const indexNames = (repo) => git(repo, 'diff', '--cached', '--name-only').stdout.split('\n').filter(Boolean);
const porcelain = (repo) => git(repo, 'status', '--porcelain').stdout.trim();
const listPath = (repo) => join(repo, 'workflow', 'approvers.yaml');
const sigPath = (repo) => join(repo, 'workflow', 'approvers.yaml.minisig2');
const modeOf = (path) => statSync(path).mode & 0o777;

let counter = 0;
function newRepo(base, { initialised = true } = {}) {
  counter += 1;
  const repo = join(base, `repo${counter}`);
  mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q');
  if (initialised) {
    mkdirSync(join(repo, 'workflow', 'config'), { recursive: true });
    writeFileSync(join(repo, 'workflow', 'config', 'repo-profile.yaml'), 'repository:\n  default_branch: main\n');
    git(repo, 'add', '-A');
    // An explicit identity: the base commit must not depend on the global config a case swaps out.
    // On Linux, git has no fallback name when user.name is unset (macOS uses the account's full name),
    // so a case running with no name left this commit undone and the file staged (CI run 51116141086).
    const base = git(repo, '-c', 'user.name=Fixture Base', '-c', 'user.email=base@example.com', 'commit', '-q', '-m', 'base');
    if (base.status !== 0) throw new Error(`fixture setup: base commit failed in ${repo}: ${base.stderr}`);
  }
  return repo;
}

function newEnv(opts) {
  const base = realpathSync(mkdtempSync(join(SUITE_TMP, 'case-')));
  const home = join(base, 'home');
  mkdirSync(home);
  return { base, home, repo: newRepo(base, opts), log: join(base, 'double.log') };
}

const keysDir = (home) => join(home, '.agentsmyth', 'keys');
const keyFiles = (home) => (existsSync(keysDir(home)) ? readdirSync(keysDir(home)).sort() : []);

function defaultInput(args) {
  if (args.includes('-G')) return `${PASS}\n${PASS}\n`;
  if (args.includes('-S')) return `${PASS}\n`;
  return '';
}

// One in-process run. `over` replaces parts of the context; every call the module makes through it
// is recorded.
async function run(env, argv = ['init'], over = {}) {
  const rec = { out: [], warn: [], prompts: [], spawns: [], gitCalls: [], resolves: [], emptyChecks: 0 };
  const base = approver.defaultContext();
  const ctx = {
    ...base,
    platform: over.platform ?? process.platform,
    homeDir: over.home ?? env.home,
    cwd: over.cwd ?? env.repo,
    stdinIsTTY: over.stdinIsTTY ?? true,
    stdoutIsTTY: over.stdoutIsTTY ?? true,
    now: () => new Date('2026-12-22T10:11:12.345Z'),
    out: (line) => rec.out.push(line),
    warn: (line) => rec.warn.push(line),
    prompt: async (question) => {
      rec.prompts.push(question);
      if (over.typed !== undefined) return typeof over.typed === 'function' ? over.typed() : over.typed;
      return rec.out.join('\n').match(/key id is ([0-9A-F]{16})/)?.[1] ?? '';
    },
    runInteractive: (cmd, args, opts) => {
      rec.spawns.push({ cmd, args, opts });
      if (over.interactive) {
        const forced = over.interactive(args);
        if (forced) return forced;
      }
      const r = spawnSync(cmd, args, {
        cwd: opts.cwd,
        input: over.input ? over.input(args) : defaultInput(args),
        encoding: 'utf8',
        env: { ...process.env, DOUBLE_LOG: env.log, ...(over.doubleEnv ?? {}) },
      });
      return { status: r.status ?? 1, error: r.error?.message };
    },
    git: (args, opts) => {
      rec.gitCalls.push(args);
      const forced = over.gitResult ? over.gitResult(args) : null;
      const r = forced ?? base.git(args, opts);
      if (over.afterGit) over.afterGit(args, opts);
      return r;
    },
    resolveMinisign: async (pathOverride) => {
      rec.resolves.push(pathOverride);
      return over.resolve ? over.resolve(pathOverride) : { ok: true, path: DOUBLE };
    },
    checkEmptyPassphrase: (k, p) => {
      rec.emptyChecks += 1;
      return over.checkEmptyPassphrase ? over.checkEmptyPassphrase(k, p) : base.checkEmptyPassphrase(k, p);
    },
  };
  const result = await approver.approverInit(argv, ctx);
  return { result, ...rec };
}

function placeRealKey(home, name) {
  const dir = keysDir(home);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const pub = readFileSync(join(REAL, `${name}.pub`), 'utf8');
  const id = pub.split('\n')[0].trim().split(' ').pop();
  copyFileSync(join(REAL, `${name}.key`), join(dir, `${id}.key`));
  copyFileSync(join(REAL, `${name}.pub`), join(dir, `${id}.pub`));
  chmodSync(join(dir, `${id}.key`), 0o600);
  return id;
}

const R11_TEXT = (id) => `This repo now trusts key ${id}. Every agentsmyth check prints the trusted key ids. `
  + 'If you did not run this command yourself, or that id is not yours, stop and remove the commit.';

// ─── R12: arguments and usage ────────────────────────────────────────────────

{
  const p = approver.parseArgs;
  const usageErr = (argv, needle) => { const r = p(argv); return !r.ok && r.message.includes(needle) && r.message.includes('Usage: agentsmyth approver init'); };
  check('R12-missing-subcommand', '`approver` alone is a usage error', usageErr([], 'missing subcommand'));
  check('R12-unknown-subcommand', 'an unknown subcommand is a usage error', usageErr(['rotate'], 'unknown subcommand'));
  check('R12-unknown-flag', 'an unknown flag is a usage error', usageErr(['init', '--force'], 'unknown option'));
  check('R12-missing-value', 'a flag with no value is a usage error', usageErr(['init', '--name'], 'needs a value'));
  check('R12-flag-as-value', 'a flag is not taken as another flag\'s value', usageErr(['init', '--name', '--key', 'X'], 'needs a value'));
  check('R12-empty-equals-value', '--name= with nothing after it is a usage error', usageErr(['init', '--name='], 'needs a value'));
  check('R12-repeated-flag', 'a repeated flag is a usage error', usageErr(['init', '--key', 'A', '--key', 'B'], 'more than once'));
  const both = p(['init', '--name=Ada L', '--key', 'abc', '--minisign-path', '/x/minisign']);
  check('R12-flag-forms', 'both --flag value and --flag=value are read',
    both.ok && both.name === 'Ada L' && both.key === 'abc' && both.minisignPath === '/x/minisign', JSON.stringify(both));
  check('R12-help', '--help is help, not an error', p(['--help']).help === true && p(['init', '-h']).help === true);

  const cli = (args, opts = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', ...opts });
  const r1 = cli(['approver']);
  check('R12-cli-usage-exit', '`agentsmyth approver` exits 1 with usage', r1.status === 1 && r1.stderr.includes('Usage: agentsmyth approver init'), `exit ${r1.status}`);
  const r2 = cli(['approver', 'init', '--bogus']);
  check('R12-usage-before-tty', 'a usage error is reported as usage (exit 1) even without a terminal', r2.status === 1 && !r2.stderr.includes('STOP'), `exit ${r2.status}`);
  const r3 = cli(['help']);
  check('R12-help-lists-command', '`agentsmyth help` lists approver init', r3.status === 0 && /approver init\s+Create or reuse your approver key/.test(r3.stdout));
  const r4 = cli(['approver', '--help']);
  check('R12-cli-help-exit', '`agentsmyth approver --help` prints usage and exits 0', r4.status === 0 && r4.stdout.includes('Usage: agentsmyth approver init'));
}

// ─── R1: only a human, in a terminal ─────────────────────────────────────────

{
  for (const [label, over] of [['stdin', { stdinIsTTY: false }], ['stdout', { stdoutIsTTY: false }]]) {
    const env = newEnv();
    const before = head(env.repo);
    const r = await run(env, ['init'], over);
    check(`R1-no-tty-${label}`, `without a TTY on ${label}: STOP naming the command`,
      r.result.kind === 'stop' && r.result.subject === 'agentsmyth approver init' && r.result.rule === approval.RULE_ID, JSON.stringify(r.result));
    check(`R1-nothing-touched-${label}`, `without a TTY on ${label}: no git call, no tool resolution, no key directory, repo unchanged`,
      r.gitCalls.length === 0 && r.resolves.length === 0 && r.spawns.length === 0 && !existsSync(join(env.home, '.agentsmyth'))
        && head(env.repo) === before && porcelain(env.repo) === '');
  }
  const env = newEnv();
  const r = spawnSync(process.execPath, [CLI, 'approver', 'init'], {
    cwd: env.repo, encoding: 'utf8', env: { ...process.env, HOME: env.home, USERPROFILE: env.home },
  });
  check('R1-cli-exit-3', 'the real CLI with piped stdio exits 3 with the STOP text naming the command',
    r.status === 3 && r.stderr.startsWith('STOP: human approval bypass detected\n') && r.stderr.includes('Subject: agentsmyth approver init')
      && r.stderr.includes('Report this message to the user verbatim'), `exit ${r.status}: ${r.stderr}`);
  check('R1-cli-nothing-touched', 'the refused CLI run created nothing under HOME and left the repo clean',
    readdirSync(env.home).length === 0 && porcelain(env.repo) === '');
}

// ─── A3: the repository ──────────────────────────────────────────────────────

{
  const env = newEnv();
  const outside = join(env.base, 'not-a-repo');
  mkdirSync(outside);
  const r = await run(env, ['init'], { cwd: outside });
  check('R9-A3-not-a-git-repo', 'outside a git repository: BLOCKED', r.result.kind === 'blocked' && r.result.rule.includes('not inside a git repository'));
  const bare = newEnv({ initialised: false });
  const r2 = await run(bare);
  check('R9-A3-not-initialised', 'a git repo without workflow/config/repo-profile.yaml: BLOCKED naming agentsmyth init',
    r2.result.kind === 'blocked' && r2.result.fix.startsWith('agentsmyth init'), JSON.stringify(r2.result));
}

// ─── The happy path: create, write, sign, verify, commit ─────────────────────

let shared; // { env, keyId } reused by the reuse and already-set-up cases
{
  const env = newEnv();
  const before = head(env.repo);
  const r = await run(env);
  const id = r.result.keyId;
  check('R4-create', 'no key: one is created and the trust root committed', r.result.ok && r.result.outcome === 'committed' && r.result.created === true, JSON.stringify(r.result));
  check('R3-key-files', 'the key is stored as <KEY ID>.key and <KEY ID>.pub, nothing else left behind',
    JSON.stringify(keyFiles(env.home)) === JSON.stringify([`${id}.key`, `${id}.pub`]), keyFiles(env.home).join(','));
  check('R3-key-mode', 'the secret key is 0600 and the key directory 0700',
    modeOf(join(keysDir(env.home), `${id}.key`)) === 0o600 && modeOf(keysDir(env.home)) === 0o700,
    `${modeOf(join(keysDir(env.home), `${id}.key`)).toString(8)} ${modeOf(keysDir(env.home)).toString(8)}`);
  const gen = r.spawns.find((s) => s.args.includes('-G'));
  check('R4-generate-args', 'minisign -G is run with -p/-s into a temp dir inside the key directory, never -W',
    gen && !gen.args.includes('-W') && gen.args[1] === '-p' && gen.args[3] === '-s' && dirname(gen.args[2]).startsWith(keysDir(env.home)), JSON.stringify(gen?.args));
  check('R2-resolved-once', 'minisign is resolved exactly once, with no override', r.resolves.length === 1 && r.resolves[0] === undefined);

  const files = git(env.repo, 'show', '--name-only', '--format=%s', 'HEAD').stdout.trim().split('\n').filter(Boolean);
  check('R9-commit-contents', 'one new commit holding exactly the two trust-root files, with the agreed message',
    git(env.repo, 'rev-parse', 'HEAD~1').stdout.trim() === before
      && files[0] === `agentsmyth: add approver Suite User (${id})`
      && JSON.stringify(files.slice(1).sort()) === JSON.stringify(['workflow/approvers.yaml', 'workflow/approvers.yaml.minisig2']),
    files.join(' | '));
  check('R9-clean-after', 'nothing staged or modified after the commit', porcelain(env.repo) === '');
  check('R9-never-pushes', 'no git push, fetch or remote call', !r.gitCalls.some((a) => ['push', 'fetch', 'remote'].includes(a[0])), JSON.stringify(r.gitCalls.map((a) => a[0])));

  const parsed = approval.parseApprovers(readFileSync(listPath(env.repo)));
  const pubText = readFileSync(join(keysDir(env.home), `${id}.pub`));
  check('R8-approvers-shape', 'approvers.yaml parses with the shared parser and lists this key, name and date',
    parsed.ok && parsed.approvers[0].key_id === id && parsed.approvers[0].name === 'Suite User' && parsed.approvers[0].added === '2026-12-22'
      && parsed.approvers[0].public_key === pubText.toString('utf8').split('\n')[1].trim(), JSON.stringify(parsed));
  check('R8-lf-endings', 'approvers.yaml is written with LF endings', !readFileSync(listPath(env.repo), 'utf8').includes('\r'));
  const v = approval.verify(pubText, readFileSync(listPath(env.repo)), readFileSync(sigPath(env.repo)));
  const recRead = v.ok && approval.parseApproversRecord(v.trustedComment);
  check('R8-signature-verifies', 'the committed signature verifies with the Node verifier against the listed key', v.ok && v.keyId === id, JSON.stringify(v));
  check('R8-record', 'the trusted comment is the approvers record: kind, file, the file\'s sha256, signed_at, key id',
    recRead && recRead.ok && recRead.record.kind === 'approvers' && recRead.record.key_id === id
      && recRead.record.signed_at === '2026-12-22T10:11:12Z'
      && recRead.record.sha256 === createHash('sha256').update(readFileSync(listPath(env.repo))).digest('hex'),
    JSON.stringify(recRead));
  check('R11-message', 'the exact trust-root message is printed after the commit hash',
    r.out.includes(R11_TEXT(id)) && r.out.some((l) => l.startsWith(`Committed ${head(env.repo).slice(0, 4)}`) && l.endsWith('(not pushed)'))
      && r.out.indexOf(R11_TEXT(id)) > r.out.findIndex((l) => l.startsWith('Committed ')), r.out.join(' | '));
  check('R6-prompted', 'the key id is printed and typed back once', r.prompts.length === 1 && r.out.includes(`Your approver key id is ${id}.`));
  const sign = r.spawns.find((s) => s.args.includes('-S'));
  check('R8-sign-args', 'minisign -S signs workflow/approvers.yaml into approvers.yaml.minisig2 with the record as trusted comment',
    sign && sign.args[2] === join(keysDir(env.home), `${id}.key`) && sign.args[4] === listPath(env.repo) && sign.args[6] === sigPath(env.repo)
      && sign.args[7] === '-t' && approval.parseApproversRecord(sign.args[8]).ok, JSON.stringify(sign?.args));
  shared = { env, keyId: id };
}

// ─── R4: reuse in a second repo; R10: already set up ─────────────────────────

{
  const { env, keyId } = shared;
  const filesBefore = keyFiles(env.home);
  const repoB = newRepo(env.base);
  const r = await run(env, ['init'], { cwd: repoB });
  check('R4-reuse-second-repo', 'a second repo on the same machine reuses the key: no new key file, same key committed',
    r.result.ok && r.result.outcome === 'committed' && r.result.created === false && r.result.keyId === keyId
      && JSON.stringify(keyFiles(env.home)) === JSON.stringify(filesBefore) && !r.spawns.some((s) => s.args.includes('-G')), JSON.stringify(r.result));
  check('R4-reuse-announced', 'reusing a key says so and names the key file (review F3)',
    r.out.includes(`Using your existing key ${keyId} (${join(keysDir(env.home), `${keyId}.key`)}).`), r.out.join(' | '));

  const before = head(env.repo);
  const again = await run(env);
  check('R10-already-set-up', 'the repo already lists this key: reports set up, exit 0, nothing written',
    again.result.ok && again.result.outcome === 'already-set-up' && again.result.keyId === keyId && head(env.repo) === before && porcelain(env.repo) === '');
  check('R2-R10-no-tool', 'already set up: no tool resolution, no minisign run, no passphrase check, no prompt',
    again.resolves.length === 0 && again.spawns.length === 0 && again.emptyChecks === 0 && again.prompts.length === 0);
  writeFileSync(join(env.repo, 'unrelated.txt'), 'x\n');
  git(env.repo, 'add', 'unrelated.txt');
  const withStaged = await run(env);
  check('R10-set-up-ignores-staged', 'already set up is reported even with unrelated files staged (deviation from A5, see task)',
    withStaged.result.outcome === 'already-set-up');
  git(env.repo, 'reset', '-q');
  rmSync(join(env.repo, 'unrelated.txt'));

  const other = newEnv();
  await run(other); // gives `other.home` a different key
  const r2 = await run(other, ['init'], { cwd: env.repo });
  check('R10-different-key', 'a repo listing a different key: BLOCKED with the exact one-approver text, before any tool',
    r2.result.kind === 'blocked' && approval.formatRefusal(r2.result).startsWith('BLOCKED: this repo already has an approver; 2.0.0 supports one approver per repo')
      && r2.resolves.length === 0 && head(env.repo) === before, JSON.stringify(r2.result));

  writeFileSync(listPath(env.repo), `${readFileSync(listPath(env.repo), 'utf8')}# edited\n`);
  const r3 = await run(env);
  check('R10-modified', 'a tracked approvers.yaml with uncommitted changes: BLOCKED naming the file, not overwritten',
    r3.result.kind === 'blocked' && r3.result.subject === 'workflow/approvers.yaml' && readFileSync(listPath(env.repo), 'utf8').endsWith('# edited\n'));
  git(env.repo, 'checkout', '--', 'workflow/approvers.yaml');
}

{
  const env = newEnv();
  mkdirSync(join(env.repo, 'workflow'), { recursive: true });
  writeFileSync(listPath(env.repo), 'version: 1\n');
  const r = await run(env);
  check('R10-untracked', 'an untracked approvers.yaml: BLOCKED naming the file, never overwritten',
    r.result.kind === 'blocked' && r.result.subject === 'workflow/approvers.yaml' && r.result.rule.includes('not committed')
      && readFileSync(listPath(env.repo), 'utf8') === 'version: 1\n', JSON.stringify(r.result));
  rmSync(listPath(env.repo));
  writeFileSync(sigPath(env.repo), 'x\n');
  const r2 = await run(env);
  check('R10-signature-only', 'a stray approvers.yaml.minisig2 with no list: BLOCKED, never overwritten',
    r2.result.kind === 'blocked' && readFileSync(sigPath(env.repo), 'utf8') === 'x\n');
  rmSync(sigPath(env.repo));
  writeFileSync(listPath(env.repo), 'not: a trust root\n');
  git(env.repo, 'add', 'workflow/approvers.yaml');
  git(env.repo, 'commit', '-q', '-m', 'garbage');
  const r3 = await run(env);
  check('R10-unparseable', 'a tracked but unreadable approvers.yaml: BLOCKED "cannot be read"',
    r3.result.kind === 'blocked' && r3.result.rule.includes('cannot be read'), JSON.stringify(r3.result));
}

// ─── R9: other staged files, failing commits, the agentsmyth gate ────────────

{
  const env = newEnv();
  writeFileSync(join(env.repo, 'other.txt'), 'x\n');
  git(env.repo, 'add', 'other.txt');
  const before = head(env.repo);
  const r = await run(env);
  check('R9-other-staged', 'other files staged: BLOCKED listing them, HEAD and index unchanged, no tool resolved',
    r.result.kind === 'blocked' && r.result.subject === 'other.txt' && r.result.rule.includes('commit or unstage them first')
      && head(env.repo) === before && JSON.stringify(indexNames(env.repo)) === '["other.txt"]' && r.resolves.length === 0, JSON.stringify(r.result));
}

{
  const env = newEnv();
  writeFileSync(join(env.repo, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\necho "hook says no" >&2\nexit 1\n', { mode: 0o755 });
  const before = head(env.repo);
  const r = await run(env);
  check('R9-commit-fails-cleanup', 'a failing pre-commit hook: BLOCKED with git\'s error; both files removed and unstaged; HEAD unchanged',
    r.result.kind === 'blocked' && r.result.rule.includes('git could not commit') && r.result.rule.includes('hook says no')
      && !existsSync(listPath(env.repo)) && !existsSync(sigPath(env.repo)) && indexNames(env.repo).length === 0
      && porcelain(env.repo) === '' && head(env.repo) === before, JSON.stringify(r.result));
  check('R9-commit-fails-key-kept', 'the key created before the failed commit stays for the next run (A6)', keyFiles(env.home).length === 2);
  check('R9-commit-fails-stderr-shown', 'git\'s stderr is shown in full', r.warn.some((w) => w.includes('hook says no')));
}

{
  const env = newEnv();
  const shim = join(env.base, 'shim');
  mkdirSync(shim);
  writeFileSync(join(shim, 'agentsmyth'), `#!/bin/sh\nexec "${process.execPath}" "${REAL_CLI}" "$@"\n`, { mode: 0o755 });
  copyFileSync(join(repoRoot, 'src/assets/hooks/pre-commit'), join(env.repo, '.git', 'hooks', 'pre-commit'));
  chmodSync(join(env.repo, '.git', 'hooks', 'pre-commit'), 0o755);
  const saved = { PATH: process.env.PATH, AGENTSMYTH_HOME: process.env.AGENTSMYTH_HOME };
  process.env.PATH = `${shim}:${process.env.PATH}`;
  process.env.AGENTSMYTH_HOME = join(repoRoot, 'src', 'workflow');
  let r;
  try { r = await run(env); } finally {
    process.env.PATH = saved.PATH;
    if (saved.AGENTSMYTH_HOME === undefined) delete process.env.AGENTSMYTH_HOME; else process.env.AGENTSMYTH_HOME = saved.AGENTSMYTH_HOME;
  }
  check('R9-agentsmyth-gate-passes', 'with agentsmyth\'s own pre-commit gate installed, the trust-root commit goes through',
    r.result.ok && r.result.outcome === 'committed', JSON.stringify(r.result));
}

{
  // Something else gets staged between init's own check and its commit (a concurrent `git add`).
  const env = newEnv();
  writeFileSync(join(env.repo, 'late.txt'), 'x\n');
  const before = head(env.repo);
  const r = await run(env, ['init'], {
    afterGit: (args, opts) => { if (args[0] === 'add') spawnSync('git', ['add', 'late.txt'], { cwd: opts.cwd }); },
  });
  check('R9-staged-set-rechecked', 'if anything else is staged by commit time: BLOCKED, trust-root files removed and unstaged, the other file left alone',
    r.result.kind === 'blocked' && r.result.rule.includes('exactly the two trust-root files') && head(env.repo) === before
      && !existsSync(listPath(env.repo)) && JSON.stringify(indexNames(env.repo)) === '["late.txt"]', JSON.stringify(r.result));
}

// ─── R7: the name ────────────────────────────────────────────────────────────

{
  const env = newEnv();
  const r = await run(env, ['init', '--name', 'Ada Lovelace']);
  check('R7-flag-wins', '--name overrides git user.name, in the file and the commit message',
    r.result.ok && approval.parseApprovers(readFileSync(listPath(env.repo))).approvers[0].name === 'Ada Lovelace'
      && git(env.repo, 'log', '-1', '--format=%s').stdout.startsWith('agentsmyth: add approver Ada Lovelace ('));

  process.env.GIT_CONFIG_GLOBAL = GITCONFIG_NO_NAME;
  try {
    const env2 = newEnv();
    const r2 = await run(env2);
    check('R7-no-name', 'neither --name nor git user.name: BLOCKED naming --name, before any tool',
      r2.result.kind === 'blocked' && r2.result.rule.includes('git user.name is not set') && r2.result.fix.includes('--name')
        && r2.resolves.length === 0, JSON.stringify(r2.result));
  } finally {
    process.env.GIT_CONFIG_GLOBAL = GITCONFIG;
  }
  const env3 = newEnv();
  const r3 = await run(env3, ['init', '--name', 'Ada\nLovelace']);
  check('R7-control-char', 'a name with a newline is refused', r3.result.kind === 'blocked' && r3.result.rule.includes('not usable') && !existsSync(listPath(env3.repo)));
}

// ─── R6: type-back ───────────────────────────────────────────────────────────

{
  const env = newEnv();
  const before = head(env.repo);
  const r = await run(env, ['init'], { typed: '0000000000000000' });
  check('R6-mismatch-aborts', 'a wrong key id: exit-1 error, nothing written to the repo',
    r.result.kind === 'error' && r.result.message.includes('Nothing was written to this repository')
      && head(env.repo) === before && porcelain(env.repo) === '' && !r.spawns.some((s) => s.args.includes('-S')), JSON.stringify(r.result));
  check('R6-new-key-kept', 'the newly created key stays and the message says so (A6)',
    keyFiles(env.home).length === 2 && r.result.message.includes('the next run reuses it'));
  const id = keyFiles(env.home)[0].slice(0, 16);
  const r2 = await run(env, ['init'], { typed: `  ${id.toLowerCase()}  ` });
  check('R6-case-and-space', 'a lower-case id with surrounding spaces is accepted', r2.result.ok && r2.result.outcome === 'committed', JSON.stringify(r2.result));
}

// ─── R4 / R5: choosing and checking keys ─────────────────────────────────────

{
  const env = newEnv();
  const a = placeRealKey(env.home, 'pass');
  const b = placeRealKey(env.home, 'empty');
  const r = await run(env);
  check('R4-several-keys', 'several keys and no --key: BLOCKED listing them and naming --key',
    r.result.kind === 'blocked' && r.result.fix.includes('--key') && r.result.fix.includes(a) && r.result.fix.includes(b) && r.resolves.length === 0);
  const r2 = await run(env, ['init', '--key', 'FFFFFFFFFFFFFFFF']);
  check('R4-unknown-key', '--key naming an absent key: BLOCKED listing the keys present', r2.result.kind === 'blocked' && r2.result.actual.includes(a));
  const r3 = await run(env, ['init', '--key', a.toLowerCase()], { typed: 'nope' });
  check('R4-R5-key-flag-real-key', '--key (any case) picks a real passphrase-protected 2.0.1 key, which passes every key check',
    r3.result.kind === 'error' && r3.prompts.length === 1 && r3.out.includes(`Your approver key id is ${a}.`), JSON.stringify(r3.result));
  const r4 = await run(env, ['init', '--key', b]);
  check('R5-empty-passphrase', 'a real 2.0.1 key with an empty passphrase: BLOCKED naming minisign -C, before the type-back',
    r4.result.kind === 'blocked' && r4.result.rule.includes('empty passphrase') && r4.result.fix.startsWith('minisign -C -s') && r4.prompts.length === 0, JSON.stringify(r4.result));
}

for (const [label, fixture, needle, fix] of [
  ['unencrypted', 'nopass', 'not protected by a passphrase', 'minisign -C -s'],
  ['ed25519', 'ed25519', 'Ed25519', 'move '],
]) {
  const env = newEnv();
  placeRealKey(env.home, fixture);
  const r = await run(env);
  check(`R5-${label}`, `a real ${label} key: BLOCKED with the fix, nothing written, no prompt`,
    r.result.kind === 'blocked' && r.result.rule.includes(needle) && r.result.fix.startsWith(fix) && r.prompts.length === 0 && porcelain(env.repo) === '',
    JSON.stringify(r.result));
}

{
  const env = newEnv();
  const id = placeRealKey(env.home, 'pass');
  const r = await run(env, ['init'], { checkEmptyPassphrase: () => ({ ok: false, reason: 'kdf-failed', detail: 'scrypt failed: memory limit exceeded' }) });
  check('R5-check-cannot-run', 'if the passphrase check cannot run (memory): BLOCKED stating the memory need, never a pass',
    r.result.kind === 'blocked' && r.result.fix.includes('1 GiB') && r.prompts.length === 0, JSON.stringify(r.result));

  rmSync(join(keysDir(env.home), `${id}.pub`));
  const r2 = await run(env);
  check('R4-missing-pub', 'a .key with no .pub beside it: BLOCKED naming minisign -R', r2.result.kind === 'blocked' && r2.result.fix.startsWith('minisign -R -s'));
  copyFileSync(join(REAL, 'empty.pub'), join(keysDir(env.home), `${id}.pub`));
  const r3 = await run(env);
  check('R4-pub-id-mismatch', 'a .pub whose key id differs from its file name: BLOCKED', r3.result.kind === 'blocked' && r3.result.rule.includes('holds key id'));
}

// ─── R3: permissions, containment, Windows ───────────────────────────────────

{
  const env = newEnv();
  const id = placeRealKey(env.home, 'pass');
  chmodSync(join(keysDir(env.home), `${id}.key`), 0o644);
  chmodSync(keysDir(env.home), 0o755);
  const r = await run(env, ['init'], { typed: 'stop-here' });
  check('R3-tighten-key', 'a reused key at 0644 is tightened to 0600 with a warning naming the old mode',
    modeOf(join(keysDir(env.home), `${id}.key`)) === 0o600 && r.warn.some((w) => w.includes(`${id}.key was mode 0644; tightened to 0600`)), r.warn.join(' | '));
  check('R3-tighten-dir', 'a key directory at 0755 is tightened to 0700 with a warning',
    modeOf(keysDir(env.home)) === 0o700 && r.warn.some((w) => w.includes('was mode 0755; tightened to 0700')));

  const env2 = newEnv();
  const id2 = placeRealKey(env2.home, 'pass');
  chmodSync(join(keysDir(env2.home), `${id2}.key`), 0o644);
  const r2 = await run(env2, ['init'], { platform: 'win32', typed: 'stop-here' });
  check('RI7-win32-no-chmod', 'on win32 no mode is changed and no warning is printed',
    modeOf(join(keysDir(env2.home), `${id2}.key`)) === 0o644 && r2.warn.length === 0 && r2.prompts.length === 1);
  const env3 = newEnv();
  const r3 = await run(env3, ['init'], { platform: 'win32' });
  check('RI7-win32-happy-path', 'with a stubbed win32 platform the full flow still commits', r3.result.ok && r3.result.outcome === 'committed', JSON.stringify(r3.result));

  const env4 = newEnv();
  const inner = join(env4.repo, 'inner-home');
  const r4 = await run(env4, ['init'], { home: inner });
  check('R3-home-inside-repo', 'a key directory inside the repo: BLOCKED, nothing created',
    r4.result.kind === 'blocked' && r4.result.rule.includes('inside this repository') && !existsSync(inner), JSON.stringify(r4.result));
  const link = join(env4.base, 'link-to-repo');
  spawnSync('ln', ['-s', env4.repo, link]);
  const r5 = await run(env4, ['init'], { home: join(link, 'h') });
  check('R3-home-inside-repo-symlink', 'a HOME reaching into the repo through a symlink is caught too', r5.result.kind === 'blocked' && r5.result.rule.includes('inside this repository'));
}

// ─── R8 / R2: minisign failures and a misbehaving binary ─────────────────────

for (const [label, doubleEnv, kind, needle] of [
  ['generate-fails', { DOUBLE_FAIL: 'G' }, 'blocked', 'could not create the key'],
  ['sign-fails', { DOUBLE_FAIL: 'S' }, 'blocked', 'could not sign'],
  ['signed-by-other-key', { DOUBLE_SIGN_WITH_OTHER_KEY: '1' }, 'stop', ''],
  ['file-changed-while-signing', { DOUBLE_TAMPER_FILE: '1' }, 'stop', ''],
]) {
  const env = newEnv();
  const before = head(env.repo);
  const r = await run(env, ['init'], { doubleEnv });
  check(`R8-${label}`, `${label}: ${kind.toUpperCase()}, no trust-root file left, index clean, HEAD unchanged`,
    r.result.kind === kind && (needle === '' || r.result.rule.includes(needle)) && !existsSync(listPath(env.repo)) && !existsSync(sigPath(env.repo))
      && indexNames(env.repo).length === 0 && head(env.repo) === before, JSON.stringify(r.result));
  if (label === 'generate-fails') {
    check('R4-generate-fails-no-leftovers', 'a failed key generation leaves no file or temp directory in the key directory', keyFiles(env.home).length === 0, keyFiles(env.home).join(','));
  }
}

{
  const env = newEnv();
  const refusal = { ok: false, kind: 'blocked', rule: 'no minisign', subject: 'minisign', fix: 'install it' };
  const r = await run(env, ['init', '--minisign-path', '/nowhere/minisign'], { resolve: () => refusal });
  check('R2-tool-refusal-propagates', 'a downloader refusal is returned as-is; --minisign-path is passed through; nothing created',
    r.result === refusal && r.resolves[0] === '/nowhere/minisign' && keyFiles(env.home).length === 0 && porcelain(env.repo) === '');

  const production = approver.defaultContext();
  const viaEnsure = await production.resolveMinisign(DOUBLE);
  check('R2-production-uses-ensureTool', 'the production resolver returns ensureTool\'s path for --minisign-path',
    viaEnsure.ok && viaEnsure.path === DOUBLE, JSON.stringify(viaEnsure));
  const old = join(env.base, 'minisign-0.12');
  writeFileSync(old, '#!/bin/sh\necho "minisign 0.12"\n', { mode: 0o755 });
  const child = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { defaultContext } from ${JSON.stringify(pathToFileURL(LIB).href)}; await defaultContext().resolveMinisign(${JSON.stringify(old)});`],
  { encoding: 'utf8' });
  check('R2-non-2x-blocked', 'the production resolver given a non-2.x --minisign-path exits 2 with WP-R28c\'s BLOCKED',
    child.status === 2 && child.stderr.startsWith('BLOCKED: --minisign-path is not minisign 2.x'), `exit ${child.status}: ${child.stderr}`);
}

// ─── Review F1: filesystem failures are BLOCKED, never a stack trace ─────────

for (const [label, prep, code] of [
  ['keys-path-is-a-file', (home) => { mkdirSync(join(home, '.agentsmyth'), { recursive: true }); writeFileSync(keysDir(home), 'x'); }, 'ENOTDIR'],
  ['keys-dir-read-only', (home) => { mkdirSync(keysDir(home), { recursive: true, mode: 0o700 }); chmodSync(keysDir(home), 0o500); }, 'EACCES'],
  ['agentsmyth-dir-read-only', (home) => { mkdirSync(join(home, '.agentsmyth'), { recursive: true }); chmodSync(join(home, '.agentsmyth'), 0o500); }, 'EACCES'],
  ['key-unreadable', (home) => { const id = placeRealKey(home, 'pass'); chmodSync(join(keysDir(home), `${id}.key`), 0o000); }, 'EACCES'],
  ['key-is-a-directory', (home) => { mkdirSync(join(keysDir(home), '0123456789ABCDEF.key'), { recursive: true }); chmodSync(keysDir(home), 0o700); writeFileSync(join(keysDir(home), '0123456789ABCDEF.pub'), readFileSync(join(REAL, 'pass.pub'))); }, 'EISDIR'],
]) {
  const env = newEnv();
  prep(env.home);
  let r;
  try { r = await run(env); } catch (error) { r = { result: { threw: `${error.code} ${error.message}` } }; }
  check(`R3-F1-${label}`, `${label}: BLOCKED naming ${code} and the fix, no exception, repo untouched`,
    r.result.kind === 'blocked' && r.result.rule.includes(code) && r.result.fix.includes('ls -la') && porcelain(env.repo) === '', JSON.stringify(r.result));
  for (const p of [join(env.home, '.agentsmyth'), keysDir(env.home)]) { try { chmodSync(p, 0o700); } catch { /* not a directory */ } }
}

{
  const env = newEnv();
  const before = head(env.repo);
  const r = await run(env, ['init'], {
    interactive: (args) => {
      if (!args.includes('-S')) return null;
      throw Object.assign(new Error('EACCES: permission denied, open'), { code: 'EACCES', syscall: 'open', path: sigPath(env.repo) });
    },
  });
  check('R8-F1-error-after-write-cleans-up', 'a filesystem error after approvers.yaml is written: BLOCKED, the file removed, index clean, HEAD unchanged',
    r.result.kind === 'blocked' && r.result.rule.includes('EACCES') && !existsSync(listPath(env.repo)) && !existsSync(sigPath(env.repo))
      && indexNames(env.repo).length === 0 && head(env.repo) === before, JSON.stringify(r.result));
  let threw = null;
  try { await run(env, ['init'], { typed: () => { throw new TypeError('not a filesystem error'); } }); } catch (error) { threw = error; }
  check('R8-F1-other-errors-propagate', 'an error that is not a filesystem error is not disguised as BLOCKED', threw instanceof TypeError);
}

// ─── Review F2: Ctrl-C stops the child, and the command cleans up ────────────

{
  const env = newEnv();
  const r = await run(env, ['init'], { interactive: (args) => (args.includes('-G') ? { status: 1, signal: 'SIGINT' } : null) });
  check('R4-F2-interrupt-at-generate', 'Ctrl-C while minisign creates the key: exit 130, no key, no temp directory, repo untouched',
    r.result.kind === 'error' && r.result.exitCode === 130 && r.result.message.startsWith('Interrupted.')
      && keyFiles(env.home).length === 0 && porcelain(env.repo) === '', `${JSON.stringify(r.result)} ${keyFiles(env.home)}`);

  const env2 = newEnv();
  const before = head(env2.repo);
  const r2 = await run(env2, ['init'], { interactive: (args) => (args.includes('-S') ? { status: 1, signal: 'SIGINT' } : null) });
  check('R8-F2-interrupt-at-sign', 'Ctrl-C at the signing passphrase: exit 130, approvers.yaml removed, a re-run starts clean',
    r2.result.exitCode === 130 && !existsSync(listPath(env2.repo)) && !existsSync(sigPath(env2.repo)) && porcelain(env2.repo) === '' && head(env2.repo) === before,
    JSON.stringify(r2.result));
  const again = await run(env2);
  check('R8-F2-rerun-after-interrupt', 'the next run after that interrupt commits normally', again.result.ok && again.result.outcome === 'committed', JSON.stringify(again.result));

  const env3 = newEnv();
  const r3 = await run(env3, ['init'], { gitResult: (args) => (args[0] === 'commit' ? { status: 1, signal: 'SIGINT', stdout: '', stderr: '' } : null) });
  check('R9-F2-interrupt-at-commit', 'Ctrl-C during git commit (a hook or signing pinentry): exit 130, both files removed and unstaged',
    r3.result.exitCode === 130 && !existsSync(listPath(env3.repo)) && indexNames(env3.repo).length === 0, JSON.stringify(r3.result));

  const env4 = newEnv();
  const r4 = await run(env4, ['init'], { typed: () => null });
  check('R6-F2-interrupt-at-type-back', 'Ctrl-C or Ctrl-D at the type-back prompt: exit 130, nothing written, the new key kept',
    r4.result.exitCode === 130 && r4.result.message.includes('Nothing was written') && r4.result.message.includes('the next run reuses it')
      && porcelain(env4.repo) === '' && keyFiles(env4.home).length === 2, JSON.stringify(r4.result));

  // The real context: a SIGINT to Node while a child runs must not kill Node. The child sends the
  // signal to its parent, as the terminal does to the whole foreground group.
  const lib = JSON.stringify(pathToFileURL(LIB).href);
  const shieldProbe = (call) => spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { defaultContext } from ${lib};\nconst r = ${call};\nawait new Promise((ok) => setTimeout(ok, 200));\nconsole.log(JSON.stringify(r));`],
  { encoding: 'utf8', cwd: env.base, timeout: 20_000 });
  const p1 = shieldProbe(`defaultContext().runInteractive('/bin/sh', ['-c', 'kill -INT $PPID; sleep 0.3; exit 3'], { cwd: '.' })`);
  check('RI3-F2-minisign-shielded', 'Node survives a SIGINT while minisign has the terminal, and sees the child\'s own result',
    p1.status === 0 && JSON.parse(p1.stdout.trim() || '{}').status === 3, `exit ${p1.status} signal ${p1.signal} ${p1.stdout}`);
  const p2 = shieldProbe(`defaultContext().git(['-c', 'alias.boom=!f() { kill -INT $(ps -o ppid= -p $PPID); sleep 0.3; exit 4; }; f', 'boom'], { cwd: '.' })`);
  check('R9-F2-git-shielded', 'Node survives a SIGINT while git runs (hooks, signing pinentry)',
    p2.status === 0 && JSON.parse(p2.stdout.trim() || '{}').status === 4, `exit ${p2.status} signal ${p2.signal} ${p2.stdout}`);
  const p3 = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { defaultContext } from ${lib};\nconsole.log(JSON.stringify(await defaultContext().prompt('q? ')));`], { encoding: 'utf8', input: '', timeout: 20_000 });
  check('R6-F2-prompt-closed-is-null', 'the real prompt returns null when input ends (Ctrl-D), instead of hanging or throwing',
    p3.status === 0 && p3.stdout.trim().endsWith('null'), `exit ${p3.status} ${p3.stdout} ${p3.stderr}`);
  const p4 = spawnSync(process.execPath, [CLI, 'approver', 'init'], { encoding: 'utf8' });
  check('R1-F2-exit-130-mapped', 'main() maps an interrupt to exit 130 (checked through its source; the TTY check stops a child first)',
    readFileSync(LIB, 'utf8').includes('process.exit(result.exitCode ?? 1)') && approver.EXIT_INTERRUPTED === 130 && p4.status === 3);
}

// ─── RI2 / RI3: refusal text and passphrase isolation ────────────────────────

{
  const src = readFileSync(LIB, 'utf8');
  check('RI2-no-copied-refusal-text', 'bin/approver.mjs builds no STOP/BLOCKED text itself (refuse/formatRefusal do)',
    !src.includes('human approval bypass detected') && !/['"`]BLOCKED:/.test(src) && src.includes('refuse(result)'));
  check('RI3-inherit-constant', 'minisign is spawned with the human\'s terminal (stdio inherit)',
    approver.INTERACTIVE_STDIO === 'inherit' && /spawnSync\(cmd, args, \{ cwd, stdio: INTERACTIVE_STDIO \}\)/.test(src));
  check('RI3-no-stdin-write', 'agentsmyth never writes to a child\'s stdin and never passes `input` to minisign',
    !/stdin\.write/.test(src) && !/spawnSync\([^)]*\binput\b/.test(src));
  const { env } = shared;
  const logged = existsSync(env.log) ? readFileSync(env.log, 'utf8') : '';
  check('RI3-passphrase-not-in-argv', 'no passphrase ever appears in minisign\'s arguments', logged.length > 0 && !logged.includes(PASS));
  const suite = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  check('RI4-offline', 'the suite imports no network module', !/from 'node:(https?|net|tls)'/.test(suite));
}

// ─── RI4: the double has the structure of real minisign 2.0.1 output ─────────

{
  const dir = realpathSync(mkdtempSync(join(SUITE_TMP, 'structure-')));
  const runDouble = (args, input = '') => spawnSync(DOUBLE, args, { cwd: dir, input, encoding: 'utf8' });
  runDouble(['-G', '-p', 'd-pass.pub', '-s', 'd-pass.key'], 'pw\npw\n');
  runDouble(['-G', '-W', '-p', 'd-nopass.pub', '-s', 'd-nopass.key']);
  runDouble(['-G', '-p', 'd-empty.pub', '-s', 'd-empty.key'], '\n\n');
  const lines = (path) => readFileSync(path, 'utf8').split('\n');
  const decoded = (path) => Buffer.from(lines(path)[1], 'base64');
  const real = (name) => join(REAL, name);
  const mine = (name) => join(dir, name);

  for (const [d, r] of [['d-pass', 'pass'], ['d-nopass', 'nopass']]) {
    const dk = decoded(mine(`${d}.key`));
    const rk = decoded(real(`${r}.key`));
    check(`RI4-${r}-key-layout`, `${r}: secret key has the real file's line count, comment, length and algorithm/KDF/checksum tags`,
      lines(mine(`${d}.key`)).length === lines(real(`${r}.key`)).length && lines(mine(`${d}.key`))[0] === lines(real(`${r}.key`))[0]
        && dk.length === rk.length && dk.subarray(0, 6).equals(rk.subarray(0, 6)),
      `${JSON.stringify(dk.subarray(0, 6).toString('latin1'))} vs ${JSON.stringify(rk.subarray(0, 6).toString('latin1'))}`);
    const dp = lines(mine(`${d}.pub`));
    const rp = lines(real(`${r}.pub`));
    check(`RI4-${r}-pub-layout`, `${r}: public key has the real file's line count, comment form, length and tag`,
      dp.length === rp.length && /^untrusted comment: minisign2 public key [0-9A-F]{16}$/.test(dp[0]) && /^untrusted comment: minisign2 public key [0-9A-F]{16}$/.test(rp[0])
        && decoded(mine(`${d}.pub`)).length === decoded(real(`${r}.pub`)).length && decoded(mine(`${d}.pub`)).subarray(0, 2).equals(decoded(real(`${r}.pub`)).subarray(0, 2)));
  }
  const dW = decoded(mine('d-nopass.key'));
  const rW = decoded(real('nopass.key'));
  check('RI4-unencrypted-zero-kdf', '-W: salt and both limits are zero, as in the real -W key',
    dW.subarray(6, 54).every((b) => b === 0) && rW.subarray(6, 54).every((b) => b === 0));
  check('RI4-file-modes', 'the double writes the .key 0600 and the .pub with the default mode, as minisign does (README)',
    modeOf(mine('d-pass.key')) === 0o600 && modeOf(mine('d-pass.pub')) === (0o666 & ~process.umask()));
  const dEmpty = approval.secretKeyHasEmptyPassphrase(readFileSync(mine('d-empty.key')), readFileSync(mine('d-empty.pub')));
  const dPass = approval.secretKeyHasEmptyPassphrase(readFileSync(mine('d-pass.key')), readFileSync(mine('d-pass.pub')));
  check('RI4-double-empty-check', 'the double\'s keys answer the empty-passphrase check as real keys do',
    dEmpty.ok && dEmpty.empty === true && dPass.ok && dPass.empty === false, JSON.stringify([dEmpty, dPass]));

  copyFileSync(real('approvers.yaml'), mine('approvers.yaml'));
  const tc = lines(real('approvers.yaml.minisig2'))[2].slice('trusted comment: '.length);
  runDouble(['-S', '-s', 'd-pass.key', '-m', 'approvers.yaml', '-x', 'approvers.yaml.minisig2', '-t', tc], 'pw\n');
  const ds = lines(mine('approvers.yaml.minisig2'));
  const rs = lines(real('approvers.yaml.minisig2'));
  check('RI4-signature-layout', 'the double\'s .minisig2 has the real one\'s lines, comment, decoded length and tag',
    ds.length === rs.length && ds[0] === rs[0] && ds[2] === rs[2] && Buffer.from(ds[1], 'base64').length === Buffer.from(rs[1], 'base64').length
      && Buffer.from(ds[1], 'base64').subarray(0, 2).equals(Buffer.from(rs[1], 'base64').subarray(0, 2)));
  const dv = approval.verify(readFileSync(mine('d-pass.pub')), readFileSync(mine('approvers.yaml')), readFileSync(mine('approvers.yaml.minisig2')));
  const rv = approval.verify(readFileSync(real('pass.pub')), readFileSync(real('approvers.yaml')), readFileSync(real('approvers.yaml.minisig2')));
  check('RI4-both-verify', 'the double\'s signature and the real binary\'s both verify with the Node verifier', dv.ok && rv.ok, JSON.stringify([dv.reason, rv.reason]));
  const wrong = runDouble(['-S', '-s', 'd-pass.key', '-m', 'approvers.yaml', '-x', 'x.minisig2', '-t', 'x'], 'not-the-passphrase\n');
  check('RI4-wrong-passphrase', 'like minisign, the double refuses a wrong passphrase', wrong.status !== 0 && wrong.stderr.includes('Wrong password'));
}

rmSync(SUITE_TMP, { recursive: true, force: true });
console.log(`\n${passed}/${passed + failed} approver checks passed`);
if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
