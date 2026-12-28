#!/usr/bin/env node
// WP-R31l: `agentsmyth verify` runs a repo's own commands and decides pass or fail itself.
//
// Written before the feature (plan Phase 1), so every check below failed first. Each check runs
// against a scratch repo under the OS temp folder and drives the real CLI, or imports a module
// from bin/lib/ directly when the check is about a library contract later pieces rely on.
//
// A module that does not exist yet makes its checks fail, never crashes the suite: the point of
// running it before the feature is to see each check fail by name.
import { spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import YAML from 'yaml';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const CLI = join(repoRoot, 'bin', 'cli.mjs');
const OLD_CLI = join(repoRoot, 'bin', 'agentsmyth.mjs');
const IS_WIN = process.platform === 'win32';
const NPM = IS_WIN ? 'npm.cmd' : 'npm';

const COPY = {
  noCommands: 'agentsmyth: no commands to run. Add one under "commands" in workflow/config/verification.yaml.',
  invalid: 'agentsmyth: workflow/config/verification.yaml is not valid: ',
  missing: 'agentsmyth: workflow/config/verification.yaml not found. Run "agentsmyth init" first.',
  noRequired: 'agentsmyth: no required command to run. Set "required: true" on a command in workflow/config/verification.yaml.',
  nested: 'agentsmyth: verify is already running for this repo; command "',
  shell: (id, ch) => `agentsmyth: command "${id}" uses "${ch}", which needs a shell.`,
};

let passed = 0;
let failed = 0;
let skipped = 0;
const cleanup = [];
const pidFiles = [];

function report(id, description, ok, detail) {
  if (ok) {
    console.log(`[PASS] ${id}: ${description}`);
    passed++;
  } else {
    console.error(`[FAIL] ${id}: ${description}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

async function t(id, description, fn, { skipWhen = false, skipReason = '' } = {}) {
  if (skipWhen) {
    console.log(`[SKIP] ${id}: ${description} — ${skipReason}`);
    skipped++;
    return;
  }
  try {
    const result = await fn();
    if (result === true) report(id, description, true);
    else report(id, description, false, typeof result === 'string' ? result : 'condition false');
  } catch (err) {
    report(id, description, false, String(err?.message ?? err).split('\n')[0]);
  }
}

async function lib(name) {
  return import(pathToFileURL(join(repoRoot, 'bin', 'lib', name)).href);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; }
}

async function eventuallyDead(pid, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (!alive(pid)) return true;
    await sleep(100);
  }
  return !alive(pid);
}

function scratch(prefix) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), `am-verify-${prefix}-`)));
  cleanup.push(dir);
  return dir;
}

function write(dir, rel, text) {
  const p = join(dir, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
  return p;
}

function git(cwd, args, env = process.env) {
  return spawnSync('git', args, { cwd, encoding: 'utf8', env, timeout: 60000 });
}

// Small programs the configs run. Each is a node script so it runs the same on every system and
// needs no shell.
const SCRIPTS = {
  'pass.mjs': 'process.exit(0);\n',
  'fail.mjs': 'console.log("failing on purpose");\nprocess.exit(1);\n',
  // node count.mjs <name> <exit for run 1> <exit for run 2> ...  — appends to <name>.count and
  // order.log, so a check can see how often and in which order a command ran.
  'count.mjs': [
    "import { appendFileSync, existsSync, readFileSync } from 'node:fs';",
    'const [name, ...codes] = process.argv.slice(2);',
    "const file = name + '.count';",
    "const n = existsSync(file) ? readFileSync(file, 'utf8').split('\\n').filter(Boolean).length : 0;",
    "appendFileSync(file, 'run\\n');",
    "appendFileSync('order.log', name + '\\n');",
    'const code = Number(codes[Math.min(n, codes.length - 1)] ?? 0);',
    'process.exit(code);',
  ].join('\n') + '\n',
  // node sleep.mjs <name> — records its pid and run count, then waits two minutes.
  'sleep.mjs': [
    "import { appendFileSync, writeFileSync } from 'node:fs';",
    'const name = process.argv[2];',
    "appendFileSync(name + '.count', 'run\\n');",
    "writeFileSync(name + '.pid', String(process.pid));",
    'setTimeout(() => {}, 120000);',
  ].join('\n') + '\n',
  // Starts a server-like child in its own process group's reach, records its pid, and exits 0.
  'leftover.mjs': [
    "import { spawn } from 'node:child_process';",
    "import { writeFileSync } from 'node:fs';",
    "const c = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });",
    "writeFileSync('leftover.pid', String(c.pid));",
    'c.unref();',
    'process.exit(0);',
  ].join('\n') + '\n',
  'cwd.mjs': "import { writeFileSync } from 'node:fs';\nwriteFileSync('cwd.txt', process.cwd());\n",
  'env.mjs': [
    "import { writeFileSync } from 'node:fs';",
    "const keys = ['CI', 'NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_INDEX_FILE', 'GIT_WORK_TREE', 'AGENTSMYTH_TEST_X'];",
    'const out = {};',
    'for (const k of keys) if (k in process.env) out[k] = process.env[k];',
    "writeFileSync('env.json', JSON.stringify(out));",
  ].join('\n') + '\n',
  // Reads stdin to its end. Finishes at once when stdin is closed, hangs while it is open.
  'stdin.mjs': "process.stdin.resume();\nprocess.stdin.on('end', () => process.exit(0));\n",
  // 100 lines, alternating stdout and stderr, then fails.
  'lines.mjs': [
    'for (let i = 0; i < 100; i++) {',
    "  if (i % 2) process.stderr.write('line' + i + ' err\\n');",
    "  else process.stdout.write('line' + i + ' out\\n');",
    '}',
    'process.exitCode = 1;',
  ].join('\n') + '\n',
  // Behaves like vitest and jest with a missing snapshot: writes it and passes unless CI is set.
  'snap.mjs': [
    "import { existsSync, writeFileSync } from 'node:fs';",
    "if (existsSync('snap.txt')) process.exit(0);",
    "if (process.env.CI) { console.log('snapshot missing and not written in CI'); process.exit(1); }",
    "writeFileSync('snap.txt', 'x');",
    'process.exit(0);',
  ].join('\n') + '\n',
  // Writes the argv it was handed, for the wrap check.
  'mark.mjs': "import { writeFileSync } from 'node:fs';\nwriteFileSync('wrapped.json', JSON.stringify(process.argv.slice(2)));\n",
  // A test suite that builds a scratch git repo of its own, the way agentsmyth's suites do.
  'scratch-suite.mjs': [
    "import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';",
    "import { tmpdir } from 'node:os';",
    "import { join } from 'node:path';",
    "import { spawnSync } from 'node:child_process';",
    "const d = mkdtempSync(join(tmpdir(), 'am-verify-inner-'));",
    "const run = (a) => spawnSync('git', a, { cwd: d, encoding: 'utf8' });",
    "run(['init', '-q']);",
    "writeFileSync(join(d, 'x.txt'), 'x');",
    "run(['add', 'x.txt']);",
    "const c = run(['-c', 'user.email=s@s', '-c', 'user.name=s', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'scratch']);",
    "rmSync(d, { recursive: true, force: true });",
    'process.exit(c.status ?? 1);',
  ].join('\n') + '\n',
  'inner.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert';\ntest('fails', () => assert.equal(1, 2));\n",
};

function yamlString(s) {
  return JSON.stringify(s);
}

// Builds a verification.yaml with only the keys a 2.0.0 config needs.
function cfg(commands) {
  if (commands.length === 0) return 'version: 1\nkind: verification\ncommands: []\n';
  let out = 'version: 1\nkind: verification\ncommands:\n';
  for (const c of commands) {
    out += `  - id: ${c.id}\n    command: ${yamlString(c.command)}\n`;
    if (c.required === false) out += '    required: false\n';
    if (c.timeout) out += `    timeout_seconds: ${c.timeout}\n`;
    if (c.cwd) out += `    cwd: ${yamlString(c.cwd)}\n`;
    if (c.extra) out += c.extra;
    if (c.env) {
      out += '    env:\n';
      for (const [k, v] of Object.entries(c.env)) out += `      ${k}: ${typeof v === 'string' ? yamlString(v) : v}\n`;
    }
  }
  return out;
}

function repo(tag, { config, files = {}, gitInit = true } = {}) {
  const dir = scratch(tag);
  if (gitInit) git(dir, ['init', '-q']);
  for (const [name, text] of Object.entries(SCRIPTS)) write(dir, name, text);
  if (config !== undefined) write(dir, 'workflow/config/verification.yaml', config);
  for (const [rel, text] of Object.entries(files)) write(dir, rel, text);
  return dir;
}

function verify(cwd, args = [], { env = process.env, cli = CLI } = {}) {
  const r = spawnSync(process.execPath, [cli, 'verify', ...args], { cwd, encoding: 'utf8', env, timeout: 120000 });
  let json = null;
  if (args.includes('--json')) {
    try { json = JSON.parse(r.stdout); } catch { json = null; }
  }
  return { code: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', out: (r.stdout ?? '') + (r.stderr ?? ''), json };
}

const statusOf = (json, id) => json?.results?.find((r) => r.id === id)?.status;
const countOf = (dir, name) => (existsSync(join(dir, `${name}.count`))
  ? readFileSync(join(dir, `${name}.count`), 'utf8').split('\n').filter(Boolean).length : 0);
const envWithout = (...keys) => {
  const e = { ...process.env };
  for (const k of keys) delete e[k];
  return e;
};

// ── R1: entry point ──────────────────────────────────────────────────────────

await t('R1-help', 'agentsmyth help lists verify', () => {
  const r = spawnSync(process.execPath, [CLI, 'help'], { encoding: 'utf8' });
  return r.status === 0 && /^\s+verify\b/m.test(r.stdout) || `exit ${r.status}`;
});

await t('R1-bin', 'package.json bin points at bin/cli.mjs', () => {
  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
  return pkg.bin?.agentsmyth === './bin/cli.mjs' || `bin is ${JSON.stringify(pkg.bin)}`;
});

await t('R1-old-commands', 'other commands still reach bin/agentsmyth.mjs', () => {
  const r = spawnSync(process.execPath, [CLI, 'bogus-command'], { encoding: 'utf8' });
  return r.status === 1 && r.stderr.includes('Unknown command: bogus-command') || `exit ${r.status}`;
});

await t('R1-routes-verify', 'verify is routed to bin/lib/verify.mjs (missing config gives exit 2)', () => {
  const dir = repo('r1-route');
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.missing) || `exit ${r.code}`;
});

// ── R6: YAML reader ──────────────────────────────────────────────────────────

function readerAgrees(parseYaml, text) {
  let expected;
  let yamlRefused = false;
  try { expected = YAML.parse(text); } catch { yamlRefused = true; }
  let got;
  try {
    got = parseYaml(text);
  } catch (err) {
    // A refusal is always acceptable, as long as it names the line.
    return /\bline \d+/.test(err.message) ? true : `refused without naming a line: ${err.message}`;
  }
  if (yamlRefused) return 'accepted text that YAML refuses';
  return isDeepStrictEqual(got, expected) ? true : `read ${JSON.stringify(got)}, YAML reads ${JSON.stringify(expected)}`;
}

await t('R6-forms', 'every fixture form reads as YAML does, or is refused with its line', async () => {
  const { parseYaml } = await lib('yaml.mjs');
  const forms = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'verify', 'yaml-forms.json'), 'utf8'));
  if (forms.length < 34) return `only ${forms.length} forms`;
  const bad = forms.map((f) => [f.name, readerAgrees(parseYaml, f.text)]).filter(([, r]) => r !== true);
  return bad.length === 0 || `${bad.length} wrong, first: ${bad[0][0]}: ${bad[0][1]}`;
});

await t('R6-repo-files', 'every tracked YAML file reads as YAML does, or is refused with its line', async () => {
  const { parseYaml } = await lib('yaml.mjs');
  const files = git(repoRoot, ['ls-files', '*.yaml', '*.yml']).stdout.split('\n').filter(Boolean);
  if (files.length < 100) return `only ${files.length} files listed`;
  const bad = files.map((f) => [f, readerAgrees(parseYaml, readFileSync(join(repoRoot, f), 'utf8'))]).filter(([, r]) => r !== true);
  return bad.length === 0 || `${bad.length} wrong, first: ${bad[0][0]}: ${bad[0][1]}`;
});

await t('R6-comment', 'a comment after a value is not part of the value', async () => {
  const { parseYaml } = await lib('yaml.mjs');
  const v = parseYaml('commands:\n  - id: t\n    command: npm test # run tests\n');
  return v.commands[0].command === 'npm test' || JSON.stringify(v);
});

await t('R6-duplicate-key', 'a key given twice is refused, naming the line', async () => {
  const { parseYaml } = await lib('yaml.mjs');
  try {
    parseYaml('commands: []\ncommands: []\n');
    return 'accepted';
  } catch (err) {
    return /\bline 2\b/.test(err.message) || err.message;
  }
});

// ── RI1 and R5: config, schema ───────────────────────────────────────────────

await t('RI1-modules', 'bin/lib has its five modules and none imports lib.mjs or agentsmyth.mjs', () => {
  const dir = join(repoRoot, 'bin', 'lib');
  const want = ['command.mjs', 'config.mjs', 'schema.mjs', 'verify.mjs', 'yaml.mjs'];
  const have = existsSync(dir) ? readdirSync(dir) : [];
  const missing = want.filter((f) => !have.includes(f));
  if (missing.length) return `missing ${missing.join(', ')}`;
  const offenders = have.filter((f) => f.endsWith('.mjs')).filter((f) =>
    /(?:from\s+|import\s*\()\s*['"][^'"]*(?:validators\/lib\.mjs|agentsmyth\.mjs)['"]/.test(readFileSync(join(dir, f), 'utf8')));
  return offenders.length === 0 || `imports found in ${offenders.join(', ')}`;
});

await t('RI1-schema-unknown-keyword', 'the schema checker refuses a keyword it does not know', async () => {
  const { checkSchema } = await lib('schema.mjs');
  try {
    checkSchema('x', { type: 'string', pattern: '^x$' });
    return 'accepted pattern';
  } catch (err) {
    return /pattern/.test(err.message) || err.message;
  }
});

await t('RI1-schema-extra-key', 'the schema checker names a key additionalProperties forbids', async () => {
  const { checkSchema } = await lib('schema.mjs');
  const errors = checkSchema({ comand: 'x' }, { type: 'object', additionalProperties: false, properties: { command: { type: 'string' } } });
  return errors.some((e) => e.includes('comand')) || JSON.stringify(errors);
});

await t('R5-schema-required', 'the schema requires only version, kind, commands, and id and command in a command', () => {
  const text = readFileSync(join(repoRoot, 'src', 'workflow', 'schemas', 'verification.schema.yaml'), 'utf8');
  const s = YAML.parse(text);
  return isDeepStrictEqual(s.required, ['version', 'kind', 'commands'])
    && isDeepStrictEqual(s.properties.commands.items.required, ['id', 'command'])
    && !text.includes('x_enforcement') || `required ${JSON.stringify(s.required)}`;
});

await t('R5-minimal-config', 'a config with only version, kind and commands runs', () => {
  const dir = repo('r5-min', { config: cfg([{ id: 'ok', command: 'node pass.mjs' }]) });
  const r = verify(dir, ['--json']);
  return r.code === 0 && statusOf(r.json, 'ok') === 'pass' || `exit ${r.code}`;
});

await t('R5-full-1.1.1-config', 'a full 1.1.1 config (phases, covers, policies) still runs', () => {
  const template = readFileSync(join(repoRoot, 'src', 'assets', 'workflow', 'config', 'verification.yaml'), 'utf8');
  const config = template.replace('commands: []', 'commands:\n  - id: ok\n    command: "node pass.mjs"\n    cwd: .\n    required: true\n    phases: [review, ship]\n    covers: [R1]');
  const dir = repo('r5-full', { config });
  const r = verify(dir, ['--json']);
  return r.code === 0 && statusOf(r.json, 'ok') === 'pass' || `exit ${r.code} ${r.stderr.trim()}`;
});

await t('R5-env-not-text', 'a non-text env value is exit 2, naming the key', () => {
  const dir = repo('r5-env', { config: cfg([{ id: 'ok', command: 'node pass.mjs', env: { PORT: 8080 } }]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.invalid) && r.out.includes('PORT') || `exit ${r.code}`;
});

await t('R5-duplicate-id', 'the same id twice is exit 2, naming the id', () => {
  const dir = repo('r5-dup', { config: cfg([{ id: 'dup-check', command: 'node pass.mjs' }, { id: 'dup-check', command: 'node pass.mjs' }]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.invalid) && r.out.includes('dup-check') || `exit ${r.code}`;
});

await t('R5-absolute-cwd', 'an absolute cwd is exit 2, naming the command', () => {
  const abs = IS_WIN ? 'C:\\somewhere' : '/somewhere';
  const dir = repo('r5-abs', { config: cfg([{ id: 'abs-cwd', command: 'node pass.mjs', cwd: abs }]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.invalid) && r.out.includes('abs-cwd') && r.out.includes('cwd') || `exit ${r.code}`;
});

await t('R5-misspelt-key', 'a misspelt key is exit 2, naming it (E2)', () => {
  const config = 'version: 1\nkind: verification\ncommands:\n  - id: ok\n    comand: node pass.mjs\n';
  const dir = repo('r5-typo', { config });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.invalid) && r.out.includes('comand') || `exit ${r.code}`;
});

await t('R5-pack-lists-files', 'npm pack ships the schema, bin/cli.mjs and every bin/lib module', () => {
  const r = spawnSync(NPM, ['pack', '--dry-run', '--json'], { cwd: repoRoot, encoding: 'utf8', shell: IS_WIN, timeout: 120000 });
  let files = [];
  try { files = JSON.parse(r.stdout)[0].files.map((f) => f.path); } catch { return `npm pack exit ${r.status}`; }
  const want = ['src/workflow/schemas/verification.schema.yaml', 'bin/cli.mjs', 'bin/lib/verify.mjs', 'bin/lib/command.mjs',
    'bin/lib/config.mjs', 'bin/lib/schema.mjs', 'bin/lib/yaml.mjs'];
  const missing = want.filter((w) => !files.includes(w));
  return missing.length === 0 || `missing ${missing.join(', ')}`;
});

await t('R10-defaults', 'defaults: cwd ".", required true, timeout 1,800 seconds', async () => {
  const { loadConfig } = await lib('config.mjs');
  const dir = repo('r10-defaults', { config: cfg([{ id: 'ok', command: 'node pass.mjs' }]) });
  const c = loadConfig(dir);
  const cmd = c.commands?.[0];
  return c.ok === true && cmd.cwd === '.' && cmd.required === true && cmd.timeout_seconds === 1800 || JSON.stringify(c);
});

// ── E2, E3: nothing to judge ─────────────────────────────────────────────────

await t('E3-missing-config', 'no config is exit 2 with its message, and nothing is created', () => {
  const dir = repo('e3-missing');
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.missing) && !existsSync(join(dir, 'workflow')) || `exit ${r.code}`;
});

await t('E3-empty-list', 'an empty list is exit 2 with the page\'s message', () => {
  const dir = repo('e3-empty', { config: cfg([]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.noCommands) || `exit ${r.code}`;
});

await t('E3-no-required', 'a list without a required command is exit 2 with its own message', () => {
  const dir = repo('e3-noreq', { config: cfg([{ id: 'opt', command: 'node pass.mjs', required: false }]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.noRequired) || `exit ${r.code}`;
});

await t('E3-json-exit2', '--json on exit 2 gives ok false, empty results and an error', () => {
  const dir = repo('e3-json');
  const r = verify(dir, ['--json']);
  return r.code === 2 && r.json?.ok === false && Array.isArray(r.json.results) && r.json.results.length === 0
    && r.json.error === COPY.missing || `exit ${r.code} ${r.stdout.slice(0, 120)}`;
});

await t('E2-not-found', 'a missing program is not-found, exit 1, run once', () => {
  const dir = repo('e2-nf', { config: cfg([{ id: 'ghost', command: 'no-such-program-agentsmyth-xyz --flag' }]) });
  const r = verify(dir, ['--json']);
  return r.code === 1 && statusOf(r.json, 'ghost') === 'not-found' && r.json.results.length === 1 || `exit ${r.code}`;
});

const NOWHERE_PROFILE = 'version: 1\nkind: repo-profile\nrepository:\n  mode: single-repository\n  definitions_root: ~/agentsmyth-nowhere-r31l/workflow\n';

await t('E2-definitions-root-nowhere', 'verify works when definitions_root points nowhere', () => {
  const dir = repo('e2-defs', {
    config: cfg([{ id: 'ok', command: 'node pass.mjs' }, { id: 'ghost', command: 'no-such-program-agentsmyth-xyz' }]),
    files: { 'workflow/config/repo-profile.yaml': NOWHERE_PROFILE },
  });
  const r = verify(dir, ['--json']);
  return r.code === 1 && statusOf(r.json, 'ok') === 'pass' && statusOf(r.json, 'ghost') === 'not-found'
    && !r.out.includes('definitions root not found') || `exit ${r.code} ${r.stderr.trim()}`;
});

await t('E2-definitions-root-nowhere-typo', 'a misspelt key still gives exit 2 when definitions_root points nowhere', () => {
  const config = 'version: 1\nkind: verification\ncommands:\n  - id: ok\n    comand: node pass.mjs\n';
  const dir = repo('e2-defs-typo', { config, files: { 'workflow/config/repo-profile.yaml': NOWHERE_PROFILE } });
  const r = verify(dir);
  return r.code === 2 && r.out.includes('comand') || `exit ${r.code}`;
});

// ── R4: where the config is ──────────────────────────────────────────────────

await t('R4-subdirectory', 'run from a subdirectory, the config and cwd "." are the git top level', () => {
  const dir = repo('r4-sub', { config: cfg([{ id: 'where', command: 'node cwd.mjs' }]) });
  const sub = join(dir, 'a', 'b');
  mkdirSync(sub, { recursive: true });
  const r = verify(sub, ['--json']);
  // realpathSync.native expands Windows short names (RUNNER~1), which the JS realpath doesn't.
  return r.code === 0 && existsSync(join(dir, 'cwd.txt'))
    && realpathSync.native(readFileSync(join(dir, 'cwd.txt'), 'utf8')) === realpathSync.native(dir) || `exit ${r.code}`;
});

await t('R4-polyrepo-member', 'a polyrepo member reads the config at workspace_root and runs at its own top level', () => {
  const parent = scratch('r4-poly');
  const ws = join(parent, 'ws');
  const member = join(parent, 'member');
  write(ws, 'workflow/config/verification.yaml', cfg([{ id: 'where', command: 'node cwd.mjs' }]));
  mkdirSync(member, { recursive: true });
  git(member, ['init', '-q']);
  for (const [name, text] of Object.entries(SCRIPTS)) write(member, name, text);
  // Unquoted, as agentsmyth writes it: every copy of root resolution reads this line by pattern.
  write(member, 'workflow/config/repo-profile.yaml',
    `version: 1\nkind: repo-profile\nrepository:\n  mode: polyrepo-member\n  workspace_root: ${ws.replace(/\\/g, '/')}\n`);
  const r = verify(member, ['--json']);
  return r.code === 0 && existsSync(join(member, 'cwd.txt')) || `exit ${r.code} ${r.stderr.trim()}`;
});

// ── R3, R8, RI7: running one program ─────────────────────────────────────────

await t('R3-contract-pass', 'runCommand returns pass, code 0, seconds and tail', async () => {
  const { runCommand } = await lib('command.mjs');
  const dir = repo('r3-pass');
  const r = await runCommand('node -e "process.exit(0)"', { cwd: dir, env: {}, seconds: 30 });
  return r.status === 'pass' && r.code === 0 && typeof r.seconds === 'number' && typeof r.tail === 'string' || JSON.stringify(r);
});

await t('R3-contract-fail', 'runCommand returns the program\'s own exit code', async () => {
  const { runCommand } = await lib('command.mjs');
  const dir = repo('r3-fail');
  const r = await runCommand('node -e "process.exit(3)"', { cwd: dir, env: {}, seconds: 30 });
  return r.status === 'fail' && r.code === 3 || JSON.stringify(r);
});

await t('R3-refused', 'runCommand refuses shell syntax without starting anything', async () => {
  const { runCommand } = await lib('command.mjs');
  const dir = repo('r3-refused');
  const r = await runCommand('node count.mjs r3 0 | tee log', { cwd: dir, env: {}, seconds: 30 });
  return r.status === 'refused' && countOf(dir, 'r3') === 0 || JSON.stringify(r);
});

await t('R3-missing-cwd', 'a working folder that does not exist is a failure that says so, not "not found"', () => {
  const dir = repo('r3-cwd', { config: cfg([{ id: 'lost', command: 'node pass.mjs', cwd: 'no-such-folder' }]) });
  const r = verify(dir, ['--json']);
  const res = r.json?.results?.[0];
  return r.code === 1 && res?.status === 'fail' && res.tail.includes('no-such-folder') && res.tail.includes('does not exist') || `exit ${r.code} ${JSON.stringify(res)}`;
});

await t('R3-cwd-is-file', 'a cwd that names a file is a failure that says it is not a folder', () => {
  const dir = repo('r3-cwdfile', { config: cfg([{ id: 'lost', command: 'node pass.mjs', cwd: 'pass.mjs' }]) });
  const r = verify(dir, ['--json']);
  const res = r.json?.results?.[0];
  return r.code === 1 && res?.status === 'fail' && res.tail.includes('is not a folder') || `exit ${r.code} ${JSON.stringify(res)}`;
});

await t('R11-not-executable', 'a program that exists but cannot be run is a failure, not "not found"', () => {
  const dir = repo('r11-noexec', { config: cfg([{ id: 'noexec', command: './noexec.sh' }]), files: { 'noexec.sh': '#!/bin/sh\nexit 0\n' } });
  const r = verify(dir, ['--json']);
  const res = r.json?.results?.[0];
  return r.code === 1 && res?.status === 'fail' && res.tail.includes('is not executable') || `exit ${r.code} ${JSON.stringify(res)}`;
}, { skipWhen: IS_WIN, skipReason: 'Windows has no execute permission bit' });

await t('RI7-npm-through-verify', 'npm runs through verify (on Windows, the .cmd route through cmd.exe)', () => {
  const dir = repo('ri7-npm', { config: cfg([{ id: 'npm', command: 'npm --version' }]) });
  const r = verify(dir, ['--json']);
  const res = r.json?.results?.[0];
  return r.code === 0 && res?.status === 'pass' && /^\d+\.\d+\.\d+/m.test(res.tail) || `exit ${r.code} ${JSON.stringify(res)}`;
});

await t('R10-limit-too-long', 'a timeout_seconds past the timer limit is a config error naming it', () => {
  const dir = repo('r10-max', { config: cfg([{ id: 'long', command: 'node pass.mjs', timeout: 3000000 }]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes(COPY.invalid) && r.out.includes('timeout_seconds') || `exit ${r.code}`;
});

await t('R10-longest-limit', 'the longest allowed timeout_seconds does not time out a short command', () => {
  const dir = repo('r10-longest', { config: cfg([{ id: 'long', command: 'node -e "setTimeout(() => {}, 300)"', timeout: 2147483 }]) });
  const r = verify(dir, ['--json']);
  return r.code === 0 && statusOf(r.json, 'long') === 'pass' || `exit ${r.code} ${statusOf(r.json, 'long')}`;
});

await t('R10-library-limit', 'runCommand caps a longer limit instead of firing at once', async () => {
  const { runCommand } = await lib('command.mjs');
  const dir = repo('r10-lib');
  const r = await runCommand('node -e "setTimeout(() => {}, 300)"', { cwd: dir, seconds: 3000000 });
  return r.status === 'pass' || JSON.stringify(r);
});

const REFUSALS = [
  ['pipe', 'node count.mjs never 0 | tee log', '|'],
  ['and-list', 'node count.mjs never 0 && node pass.mjs', '&'],
  ['semicolon', 'node count.mjs never 0; node pass.mjs', ';'],
  ['assignment', 'FOO=1 node count.mjs never 0', 'FOO=1'],
  ['dollar', 'node count.mjs never $HOME', '$'],
  ['redirect', 'node count.mjs never 0 > out.txt', '>'],
  ['input', 'node count.mjs never 0 < in.txt', '<'],
  ['glob', 'node --test test/*.mjs', '*'],
  ['backtick', 'node count.mjs `whoami`', '`'],
  ['subshell', '(node count.mjs never 0)', '('],
  ['tilde', 'node count.mjs ~/x', '~'],
];

for (const [id, command, ch] of REFUSALS) {
  await t(`R8-refuse-${id}`, `shell syntax "${ch}" is refused with exit 2 before anything runs`, () => {
    const dir = repo(`r8-${id}`, { config: cfg([{ id: 'first', command: 'node count.mjs first 0' }, { id, command }]) });
    const r = verify(dir);
    return r.code === 2 && r.out.includes(COPY.shell(id, ch)) && countOf(dir, 'first') === 0 && countOf(dir, 'never') === 0
      || `exit ${r.code} ${r.out.trim().split('\n')[0]}`;
  });
}

await t('R8-refuse-lines', 'a command with several lines is refused with exit 2', () => {
  const dir = repo('r8-lines', { config: cfg([{ id: 'two-lines', command: 'node count.mjs never 0\nnode pass.mjs' }]) });
  const r = verify(dir);
  return r.code === 2 && r.out.includes('"two-lines"') && countOf(dir, 'never') === 0 || `exit ${r.code}`;
});

await t('R8-quoted-is-text', 'shell characters inside quotes are plain text', () => {
  const dir = repo('r8-quoted', { config: cfg([{ id: 'q', command: 'node -e \'console.log("a|b; $x > y")\'' }]) });
  const r = verify(dir, ['--json']);
  return r.code === 0 && r.json?.results?.[0]?.tail.includes('a|b; $x > y') || `exit ${r.code}`;
});

await t('R8-words', 'words follow quoting: single quotes literal, double quotes keep \\" and \\\\', async () => {
  const { parseCommand } = await lib('command.mjs');
  const a = parseCommand('node -e "a \\"b\\" c" \'x\\y\'');
  return isDeepStrictEqual(a.argv, ['node', '-e', 'a "b" c', 'x\\y']) || JSON.stringify(a);
});

await t('R8-no-shell', 'no shell is ever started', () => {
  const dir = repo('r8-noshell', { config: cfg([{ id: 'ok', command: 'node pass.mjs' }]) });
  const fake = join(dir, 'fakebin');
  const marker = join(dir, 'shell-started');
  for (const sh of ['sh', 'bash', 'dash', 'zsh']) {
    write(fake, sh, `#!/bin/sh\necho ${sh} >> "${marker}"\nexec /bin/sh "$@"\n`);
    spawnSync('chmod', ['+x', join(fake, sh)]);
  }
  const r = verify(dir, ['--json'], { env: { ...process.env, PATH: `${fake}:${process.env.PATH}` } });
  return r.code === 0 && statusOf(r.json, 'ok') === 'pass' && !existsSync(marker) || `exit ${r.code}, marker ${existsSync(marker)}`;
}, { skipWhen: IS_WIN, skipReason: 'fake POSIX shells; Windows uses cmd.exe only for .cmd targets (RI7)' });

await t('RI7-find-windows', 'Windows lookup uses PATH and PATHEXT', async () => {
  const { findProgram } = await lib('command.mjs');
  const hit = 'C:\\b\\npm.CMD';
  const r = findProgram('npm', { platform: 'win32', PATH: 'C:\\a;C:\\b', PATHEXT: '.COM;.EXE;.BAT;.CMD', cwd: 'C:\\w', exists: (p) => p === hit });
  return r === hit || String(r);
});

await t('RI7-find-posix', 'POSIX lookup uses PATH, and a path with a slash is taken from cwd', async () => {
  const { findProgram } = await lib('command.mjs');
  const a = findProgram('node', { platform: 'linux', PATH: '/a:/b', cwd: '/w', exists: (p) => p === '/b/node' });
  const b = findProgram('./tool', { platform: 'linux', PATH: '/a', cwd: '/w', exists: (p) => p === '/w/tool' });
  const c = findProgram('ghost', { platform: 'linux', PATH: '/a', cwd: '/w', exists: () => false });
  return a === '/b/node' && b === '/w/tool' && c === null || JSON.stringify([a, b, c]);
});

await t('RI7-cmd-start', 'a .cmd target starts through cmd.exe with every argument quoted', async () => {
  const { buildSpawn } = await lib('command.mjs');
  const s = buildSpawn(['C:\\b\\npm.CMD', 'run', 'test'], { platform: 'win32' });
  const line = (s.args ?? []).join(' ');
  return /cmd(\.exe)?$/i.test(s.file) && s.windowsVerbatimArguments === true && /\/d \/s \/c/i.test(line)
    && line.includes('"C:\\b\\npm.CMD" "run" "test"') || JSON.stringify(s);
});

await t('RI7-cmd-refuses', '%, ^ and ! are refused for a .cmd target', async () => {
  const { buildSpawn } = await lib('command.mjs');
  const bad = ['%PATH%', 'a^b', 'hi!'].map((arg) => buildSpawn(['C:\\b\\npm.CMD', 'run', arg], { platform: 'win32' }));
  return bad.every((s) => s.refused) || JSON.stringify(bad);
});

await t('RI7-exe-direct', 'an .exe target starts directly', async () => {
  const { buildSpawn } = await lib('command.mjs');
  const s = buildSpawn(['C:\\b\\node.EXE', '-v'], { platform: 'win32' });
  return s.file === 'C:\\b\\node.EXE' && isDeepStrictEqual(s.args, ['-v']) || JSON.stringify(s);
});

await t('RI7-taskkill', 'a Windows tree is ended with taskkill /T /F', async () => {
  const { killTreeArgs } = await lib('command.mjs');
  return isDeepStrictEqual(killTreeArgs(123, { platform: 'win32' }), ['taskkill', ['/pid', '123', '/T', '/F']])
    || JSON.stringify(killTreeArgs(123, { platform: 'win32' }));
});

// ── R9: environment ──────────────────────────────────────────────────────────

await t('R9-ci-default', 'CI=true is set when CI is not', () => {
  const dir = repo('r9-ci', { config: cfg([{ id: 'env', command: 'node env.mjs' }]) });
  const r = verify(dir, ['--json'], { env: envWithout('CI') });
  const seen = existsSync(join(dir, 'env.json')) ? JSON.parse(readFileSync(join(dir, 'env.json'), 'utf8')) : {};
  return r.code === 0 && seen.CI === 'true' || `exit ${r.code} ${JSON.stringify(seen)}`;
});

await t('R9-ci-kept', 'an existing CI value is kept', () => {
  const dir = repo('r9-ci-kept', { config: cfg([{ id: 'env', command: 'node env.mjs' }]) });
  verify(dir, ['--json'], { env: { ...process.env, CI: 'custom-ci' } });
  const seen = existsSync(join(dir, 'env.json')) ? JSON.parse(readFileSync(join(dir, 'env.json'), 'utf8')) : {};
  return seen.CI === 'custom-ci' || JSON.stringify(seen);
});

await t('R9-config-env', 'the command gets its env from the config', () => {
  const dir = repo('r9-env', { config: cfg([{ id: 'env', command: 'node env.mjs', env: { AGENTSMYTH_TEST_X: 'hello' } }]) });
  verify(dir, ['--json']);
  const seen = existsSync(join(dir, 'env.json')) ? JSON.parse(readFileSync(join(dir, 'env.json'), 'utf8')) : {};
  return seen.AGENTSMYTH_TEST_X === 'hello' || JSON.stringify(seen);
});

await t('R9-stripped', 'git\'s own variables and NODE_TEST_CONTEXT are not passed on', () => {
  const dir = repo('r9-strip', { config: cfg([{ id: 'env', command: 'node env.mjs' }]) });
  const r = verify(dir, ['--json'], {
    env: { ...process.env, GIT_DIR: join(dir, 'nope'), GIT_INDEX_FILE: join(dir, 'nope-index'), GIT_WORK_TREE: dir, NODE_TEST_CONTEXT: 'child-v8' },
  });
  const seen = existsSync(join(dir, 'env.json')) ? JSON.parse(readFileSync(join(dir, 'env.json'), 'utf8')) : null;
  return r.code === 0 && seen && !('GIT_DIR' in seen) && !('GIT_INDEX_FILE' in seen) && !('GIT_WORK_TREE' in seen)
    && !('NODE_TEST_CONTEXT' in seen) || `exit ${r.code} ${JSON.stringify(seen)}`;
});

await t('R9-nested-node-test', 'a failing node --test started from inside node --test is a failure', () => {
  const dir = repo('r9-nodetest', { config: cfg([{ id: 'inner', command: 'node --test inner.test.mjs' }]) });
  const r = verify(dir, ['--json'], { env: { ...process.env, NODE_TEST_CONTEXT: 'child-v8' } });
  return r.code === 1 && statusOf(r.json, 'inner') === 'fail' || `exit ${r.code} ${statusOf(r.json, 'inner')}`;
});

await t('R9-snapshot', 'a missing snapshot fails instead of being written', () => {
  const dir = repo('r9-snap', { config: cfg([{ id: 'snap', command: 'node snap.mjs' }]) });
  const r = verify(dir, ['--json'], { env: envWithout('CI') });
  return r.code === 1 && statusOf(r.json, 'snap') === 'fail' && !existsSync(join(dir, 'snap.txt')) || `exit ${r.code}`;
});

await t('R9-stdin-closed', 'stdin is closed, so a command reading it does not hang', async () => {
  const dir = repo('r9-stdin', { config: cfg([{ id: 'stdin', command: 'node stdin.mjs', timeout: 10 }]) });
  const child = spawn(process.execPath, [CLI, 'verify', '--json'], { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  const code = await new Promise((r) => { child.on('close', r); child.on('error', () => r(-1)); });
  let json = null;
  try { json = JSON.parse(stdout); } catch { /* reported below */ }
  return code === 0 && statusOf(json, 'stdin') === 'pass' || `exit ${code} ${statusOf(json, 'stdin')}`;
});

await t('R9-commit-hook', 'a scratch-repo suite run by verify in a pre-commit hook leaves `git commit -a` intact', () => {
  const dir = repo('r9-hook', { config: cfg([{ id: 'suite', command: 'node scratch-suite.mjs' }]) });
  const id = ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false'];
  write(dir, 'a.txt', 'one\n');
  git(dir, ['add', '-A']);
  git(dir, [...id, 'commit', '-qm', 'one', '--no-verify']);
  const fwd = (p) => p.replace(/\\/g, '/');
  write(dir, '.git/hooks/pre-commit', `#!/bin/sh\nexec "${fwd(process.execPath)}" "${fwd(CLI)}" verify\n`);
  spawnSync('chmod', ['+x', join(dir, '.git', 'hooks', 'pre-commit')]);
  appendFileSync(join(dir, 'a.txt'), 'two\n');
  const tmp = scratch('r9-hook-tmp');
  const c = git(dir, [...id, 'commit', '-qam', 'two'], { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp });
  const count = git(dir, ['rev-list', '--count', 'HEAD']).stdout.trim();
  const left = readdirSync(tmp).filter((n) => n.startsWith('am-verify-inner-') || n.startsWith('agentsmyth-run-'));
  return c.status === 0 && count === '2' && left.length === 0
    || `commit exit ${c.status}, ${count} commits, ${left.length} temp folder(s) left: ${(c.stderr || '').trim().split('\n')[0]}`;
});

// ── R10: time ────────────────────────────────────────────────────────────────

await t('E1-timeout', 'a command past timeout_seconds is a timeout, exit 1, not retried, and leaves nothing running', async () => {
  const dir = repo('e1-timeout', { config: cfg([{ id: 'slow', command: 'node sleep.mjs slow', timeout: 1 }]) });
  pidFiles.push(join(dir, 'slow.pid'));
  const started = Date.now();
  const r = verify(dir, ['--json']);
  const took = (Date.now() - started) / 1000;
  const pid = existsSync(join(dir, 'slow.pid')) ? Number(readFileSync(join(dir, 'slow.pid'), 'utf8')) : null;
  return r.code === 1 && statusOf(r.json, 'slow') === 'timeout' && took < 30 && countOf(dir, 'slow') === 1
    && pid && await eventuallyDead(pid) || `exit ${r.code}, ${statusOf(r.json, 'slow')}, ${took}s, pid ${pid}`;
});

await t('E1-leftover', 'whatever a finished command leaves running is ended', async () => {
  const dir = repo('e1-leftover', { config: cfg([{ id: 'server', command: 'node leftover.mjs' }]) });
  pidFiles.push(join(dir, 'leftover.pid'));
  const r = verify(dir, ['--json']);
  const pid = existsSync(join(dir, 'leftover.pid')) ? Number(readFileSync(join(dir, 'leftover.pid'), 'utf8')) : null;
  return r.code === 0 && pid && await eventuallyDead(pid) || `exit ${r.code}, pid ${pid} alive ${pid && alive(pid)}`;
}, { skipWhen: IS_WIN, skipReason: 'Windows has no process groups; an orphan outlives its parent tree (brief RI7, known limit)' });

await t('E1-ctrl-c', 'Ctrl-C ends the running command and verify exits 130', async () => {
  const dir = repo('e1-sigint', { config: cfg([{ id: 'slow', command: 'node sleep.mjs slow', timeout: 60 }]) });
  const pidFile = join(dir, 'slow.pid');
  pidFiles.push(pidFile);
  const tmp = scratch('e1-sigint-tmp');
  const child = spawn(process.execPath, [CLI, 'verify'], { cwd: dir, stdio: 'ignore', env: { ...process.env, TMPDIR: tmp } });
  const closed = new Promise((r) => { child.on('close', (code, signal) => r({ code, signal })); child.on('error', () => r({ code: -1 })); });
  const end = Date.now() + 15000;
  while (!existsSync(pidFile) && Date.now() < end) await sleep(100);
  if (!existsSync(pidFile)) { child.kill('SIGKILL'); return 'the command never started'; }
  const pid = Number(readFileSync(pidFile, 'utf8'));
  child.kill('SIGINT');
  const { code } = await closed;
  const leftover = readdirSync(tmp).filter((n) => n.startsWith('agentsmyth-run-'));
  return code === 130 && await eventuallyDead(pid) && leftover.length === 0
    || `exit ${code}, pid ${pid} alive ${alive(pid)}, output folders left ${leftover.length}`;
}, { skipWhen: IS_WIN, skipReason: 'a signal sent with kill() is not a console Ctrl-C on Windows' });

// ── R7, R11 (C14) ────────────────────────────────────────────────────────────

await t('R7-order', 'commands run in file order, a failure does not stop the rest, optional never fails the run', () => {
  const dir = repo('r7-order', {
    config: cfg([
      { id: 'a', command: 'node count.mjs a 1' },
      { id: 'b', command: 'node count.mjs b 1', required: false },
      { id: 'c', command: 'node count.mjs c 0' },
    ]),
  });
  const r = verify(dir, ['--json']);
  const order = existsSync(join(dir, 'order.log')) ? readFileSync(join(dir, 'order.log'), 'utf8').split('\n').filter(Boolean) : [];
  const first = (n) => order.indexOf(n);
  const b = r.json?.results?.find((x) => x.id === 'b');
  return r.code === 1 && r.json.ok === false && statusOf(r.json, 'a') === 'fail' && b?.status === 'fail' && b?.required === false
    && statusOf(r.json, 'c') === 'pass' && first('a') < first('b') && first('b') < first('c') || `exit ${r.code} order ${order}`;
});

await t('R7-optional-only-fails', 'an optional failure alone leaves exit 0', () => {
  const dir = repo('r7-opt', { config: cfg([{ id: 'ok', command: 'node pass.mjs' }, { id: 'opt', command: 'node fail.mjs', required: false }]) });
  const r = verify(dir, ['--json']);
  return r.code === 0 && r.json.ok === true && statusOf(r.json, 'opt') === 'fail' || `exit ${r.code}`;
});

await t('C14-unsteady', 'a test that fails, then passes on the same files, is unsteady and exit 0', () => {
  const dir = repo('c14-flaky', { config: cfg([{ id: 'flaky', command: 'node count.mjs flaky 1 0' }]) });
  const r = verify(dir, ['--json']);
  return r.code === 0 && r.json.ok === true && statusOf(r.json, 'flaky') === 'unsteady' && countOf(dir, 'flaky') === 2
    || `exit ${r.code} ${statusOf(r.json, 'flaky')} runs ${countOf(dir, 'flaky')}`;
});

await t('C14-fails-twice', 'a test that fails twice is fail and exit 1', () => {
  const dir = repo('c14-broken', { config: cfg([{ id: 'broken', command: 'node count.mjs broken 1 1' }]) });
  const r = verify(dir, ['--json']);
  return r.code === 1 && statusOf(r.json, 'broken') === 'fail' && countOf(dir, 'broken') === 2
    || `exit ${r.code} ${statusOf(r.json, 'broken')} runs ${countOf(dir, 'broken')}`;
});

// ── R12: verify inside verify ────────────────────────────────────────────────

await t('R12-same-repo', 'verify as one of its own commands, for the same repo, is refused', () => {
  const dir = repo('r12-same', { config: cfg([{ id: 'again', command: `node '${CLI}' verify` }]) });
  const r = verify(dir, ['--json']);
  const res = r.json?.results?.[0];
  return r.code === 1 && res?.status === 'fail' && res.tail.includes(`${COPY.nested}again" can't run it again.`) || `exit ${r.code}`;
});

await t('R12-other-repo', 'verify for a different repo still runs', () => {
  const parent = scratch('r12-other');
  const a = join(parent, 'a');
  const b = join(parent, 'b');
  for (const d of [a, b]) { mkdirSync(d); git(d, ['init', '-q']); for (const [n, x] of Object.entries(SCRIPTS)) write(d, n, x); }
  write(b, 'workflow/config/verification.yaml', cfg([{ id: 'ok', command: 'node pass.mjs' }]));
  write(a, 'workflow/config/verification.yaml', cfg([{ id: 'other', command: `node '${CLI}' verify`, cwd: '../b' }]));
  const r = verify(a, ['--json']);
  return r.code === 0 && statusOf(r.json, 'other') === 'pass' || `exit ${r.code}`;
});

// ── R2: the library ──────────────────────────────────────────────────────────

await t('R2-runChecks', 'runChecks returns what --json prints', async () => {
  const { runChecks } = await lib('verify.mjs');
  const dir = repo('r2-same', { config: cfg([{ id: 'ok', command: 'node pass.mjs' }, { id: 'bad', command: 'node fail.mjs' }]) });
  const direct = await runChecks(dir);
  const r = verify(dir, ['--json']);
  const shape = (x) => ({ ok: x.ok, results: x.results.map(({ id, required, status }) => ({ id, required, status })) });
  return isDeepStrictEqual(shape(direct), shape(r.json)) || `${JSON.stringify(shape(direct))} vs ${r.stdout.slice(0, 80)}`;
});

await t('R2-wrap', 'wrap receives the program and arguments after lookup, and its result runs', async () => {
  const { runChecks } = await lib('verify.mjs');
  const dir = repo('r2-wrap', { config: cfg([{ id: 'wrapped', command: 'node fail.mjs' }]) });
  let seen = null;
  const res = await runChecks(dir, { wrap: (argv) => { seen = argv; return [process.execPath, join(dir, 'mark.mjs'), ...argv]; } });
  const handed = existsSync(join(dir, 'wrapped.json')) ? JSON.parse(readFileSync(join(dir, 'wrapped.json'), 'utf8')) : null;
  return res.ok === true && Array.isArray(seen) && /node(\.exe)?$/i.test(seen[0]) && seen[0] !== 'node'
    && handed?.at(-1) === 'fail.mjs' || JSON.stringify({ ok: res.ok, seen, handed });
});

// ── R13: contract ────────────────────────────────────────────────────────────

await t('R13-json-shape', '--json has exactly ok and results, and each result exactly id, required, status, seconds, tail', () => {
  const dir = repo('r13-shape', { config: cfg([{ id: 'ok', command: 'node pass.mjs' }]) });
  const r = verify(dir, ['--json']);
  const top = Object.keys(r.json ?? {}).sort();
  const res = Object.keys(r.json?.results?.[0] ?? {}).sort();
  return isDeepStrictEqual(top, ['ok', 'results']) && isDeepStrictEqual(res, ['id', 'required', 'seconds', 'status', 'tail'])
    && typeof r.json.results[0].seconds === 'number' || `${top} / ${res}`;
});

await t('R13-tail', 'tail is the last 60 lines of both streams, in the order written', () => {
  const dir = repo('r13-tail', { config: cfg([{ id: 'noisy', command: 'node lines.mjs' }]) });
  const r = verify(dir, ['--json']);
  const tail = r.json?.results?.[0]?.tail ?? '';
  const want = [];
  for (let i = 40; i < 100; i++) want.push(`line${i} ${i % 2 ? 'err' : 'out'}`);
  return isDeepStrictEqual(tail.replace(/\n$/, '').split('\n'), want) || `tail starts ${JSON.stringify(tail.slice(0, 40))}`;
});

await t('R13-human', 'without --json: one line per command, and the tail under the failing one only', () => {
  const dir = repo('r13-human', { config: cfg([{ id: 'good-one', command: 'node -e "console.log(\'quiet output\')"' }, { id: 'bad-one', command: 'node fail.mjs' }]) });
  const r = verify(dir);
  const lines = r.stdout.split('\n');
  const good = lines.findIndex((l) => l.includes('good-one'));
  const bad = lines.findIndex((l) => l.includes('bad-one'));
  return r.code === 1 && good !== -1 && /pass/.test(lines[good]) && bad !== -1 && /fail/i.test(lines[bad])
    && lines.slice(bad + 1).some((l) => l.includes('failing on purpose')) && !r.stdout.includes('quiet output') || `exit ${r.code}\n${r.stdout}`;
});

// ── RI8: secrets ─────────────────────────────────────────────────────────────

await t('RI8-env-in-error', 'a config error never prints env values', () => {
  const dir = repo('ri8-err', { config: cfg([{ id: 'ok', command: 'node pass.mjs', env: { TOKEN: 's3cret-value-42', PORT: 8080 } }]) });
  const a = verify(dir);
  const b = verify(dir, ['--json']);
  return a.code === 2 && b.code === 2 && !(a.out + b.out).includes('s3cret-value-42') && !(a.out + b.out).includes('8080')
    || `exit ${a.code}/${b.code}`;
});

await t('RI8-env-in-run', 'a run never prints env values', () => {
  const dir = repo('ri8-run', { config: cfg([{ id: 'bad', command: 'node fail.mjs', env: { TOKEN: 's3cret-value-43' } }]) });
  const a = verify(dir);
  const b = verify(dir, ['--json']);
  return a.code === 1 && b.code === 1 && statusOf(b.json, 'bad') === 'fail' && !(a.out + b.out).includes('s3cret-value-43')
    || `exit ${a.code}/${b.code} ${statusOf(b.json, 'bad')}`;
});

// ── The page's own checks ────────────────────────────────────────────────────

await t('CHAIN-check-passes-verify-fails', 'a chain that passes agentsmyth check while its tests fail gets exit 1 from verify', () => {
  const dir = scratch('chain');
  const home = scratch('chain-home');
  cpSync(join(repoRoot, 'examples', 'node-package'), dir, { recursive: true });
  git(dir, ['init', '-q']);
  appendFileSync(join(dir, 'src', 'index.js'), '\nprocess.exit(1);\n');
  // The example's commands run from `examples/node-package`, its path inside this repo. Here the
  // copy is the repo, so they run from its top level.
  const vcfg = join(dir, 'workflow', 'config', 'verification.yaml');
  writeFileSync(vcfg, readFileSync(vcfg, 'utf8').replaceAll('cwd: examples/node-package', 'cwd: .'));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  // The first check bootstraps the missing configs. Finishing setup the way the setup skill would
  // (placeholders filled, a knowledge map, an adapter) makes the second check a real pass.
  const first = spawnSync(process.execPath, [OLD_CLI, 'check'], { cwd: dir, encoding: 'utf8', env, timeout: 180000 });
  for (const f of readdirSync(join(dir, 'workflow', 'config')).filter((n) => n.endsWith('.yaml'))) {
    const p = join(dir, 'workflow', 'config', f);
    writeFileSync(p, readFileSync(p, 'utf8').replaceAll('<PLACEHOLDER>', 'scratch'));
  }
  write(dir, 'docs/knowledge-map/repo-mental-map.md', '# Map\n\nA scratch repo.\n');
  write(dir, 'AGENTS.md', '# Scratch\n');
  const check = spawnSync(process.execPath, [OLD_CLI, 'check'], { cwd: dir, encoding: 'utf8', env, timeout: 180000 });
  const r = verify(dir, ['--json'], { env });
  return first.status === 0 && check.status === 0 && r.code === 1 && r.json?.results?.some((x) => x.status === 'fail')
    || `check ${first.status}/${check.status}, verify ${r.code}`;
});

await t('PACK-install', 'npm pack, install in an empty repo, then agentsmyth verify and agentsmyth help both work', () => {
  const out = scratch('pack-out');
  const p = spawnSync(NPM, ['pack', '--pack-destination', out, '--json'], { cwd: repoRoot, encoding: 'utf8', shell: IS_WIN, timeout: 180000 });
  let tarball;
  try { tarball = join(out, JSON.parse(p.stdout)[0].filename); } catch { return `npm pack exit ${p.status}`; }
  const dir = repo('pack-repo', {
    config: cfg([{ id: 'ok', command: 'node pass.mjs' }]),
    files: { 'package.json': '{ "name": "scratch", "version": "1.0.0", "private": true }\n' },
  });
  const i = spawnSync(NPM, ['install', '--no-audit', '--no-fund', '--offline', tarball], { cwd: dir, encoding: 'utf8', shell: IS_WIN, timeout: 180000 });
  if (i.status !== 0) return `npm install exit ${i.status}`;
  const v = spawnSync(NPM, ['exec', '--offline', '--', 'agentsmyth', 'verify', '--json'], { cwd: dir, encoding: 'utf8', shell: IS_WIN, timeout: 120000 });
  const h = spawnSync(NPM, ['exec', '--offline', '--', 'agentsmyth', 'help'], { cwd: dir, encoding: 'utf8', shell: IS_WIN, timeout: 120000 });
  let ok = false;
  try { ok = JSON.parse(v.stdout).ok === true; } catch { /* reported below */ }
  return v.status === 0 && ok && h.status === 0 && /^\s+verify\b/m.test(h.stdout) || `verify ${v.status}, help ${h.status}`;
});

// ── Nothing left behind ──────────────────────────────────────────────────────

await t('LEAKS', 'no process a check started is still running', async () => {
  const live = [];
  for (const f of pidFiles) {
    if (!existsSync(f)) continue;
    const pid = Number(readFileSync(f, 'utf8'));
    if (!(await eventuallyDead(pid, 2000))) { live.push(pid); try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
  }
  return live.length === 0 || `still running: ${live.join(', ')}`;
});

for (const dir of cleanup) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best-effort cleanup */ }
}

console.log(`\n${passed}/${passed + failed} verify checks passed${skipped ? `, ${skipped} skipped on this system` : ''}`);
if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
