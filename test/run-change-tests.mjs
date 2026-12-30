#!/usr/bin/env node
// WP-R31m: checkChange says, from git and the files on disk alone, whether a package's change stayed
// inside its plan, left protected files and old tests alone, and kept to the size limit.
//
// The regression checks run against the previous implementation first. Each check builds
// its own scratch repo under the OS temp folder. Checks that expect a change to be allowed also make
// one deliberate change outside the plan, so a checkChange that finds nothing can't pass them.
//
// The suite runs with an empty global git config and no system config, so the person's own git
// settings can't change a result. Checks that need a hostile setting write it into the scratch
// repo's own config.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readdirSync, statSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const CHANGE = join(repoRoot, 'bin', 'lib', 'change.mjs');
const IS_WIN = process.platform === 'win32';

let passed = 0;
let failed = 0;
let skipped = 0;
const cleanup = [];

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

async function mod() {
  return import(pathToFileURL(CHANGE).href);
}

// ── Isolation from the person's git config ─────────────────────────────────

const home = realpathSync(mkdtempSync(join(tmpdir(), 'am-change-home-')));
cleanup.push(home);
const emptyGlobal = join(home, 'gitconfig');
writeFileSync(emptyGlobal, '');
process.env.GIT_CONFIG_GLOBAL = emptyGlobal;
process.env.GIT_CONFIG_NOSYSTEM = '1';

// ── Scratch repos ──────────────────────────────────────────────────────────

function git(dir, args, { env } = {}) {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: env ?? process.env });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${(r.stderr || r.stdout).trim()}`);
  return r.stdout;
}

function write(dir, rel, content) {
  const p = join(dir, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

function remove(dir, rel) {
  rmSync(join(dir, rel), { force: true });
}

const lines = (n, prefix = 'line') => Array.from({ length: n }, (_, i) => `${prefix} ${i + 1}\n`).join('');

// A repo with the given files committed as the base. Returns { dir, base }.
function repo(files = {}, parent = tmpdir()) {
  const dir = realpathSync(mkdtempSync(join(parent, 'am-change-')));
  cleanup.push(dir);
  git(dir, ['init', '-q']);
  for (const [k, v] of [['user.email', 't@example.com'], ['user.name', 't'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) {
    git(dir, ['config', k, v]);
  }
  for (const [rel, content] of Object.entries({ 'src/a.mjs': 'a\n', ...files })) write(dir, rel, content);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', 'base']);
  return { dir, base: git(dir, ['rev-parse', 'HEAD']).trim() };
}

function commitAll(dir, message = 'agent') {
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', message]);
}

async function check(dir, base, files, step = 'build') {
  const { checkChange } = await mod();
  return checkChange({ dir, base, files, step });
}

// Findings as "code file" strings, sorted, so a check can compare sets.
const brief = (findings) => findings.map((f) => `${f.code}${f.file ? ` ${f.file}` : ''}`).sort();

function expectSet(findings, wanted) {
  const got = brief(findings);
  const want = [...wanted].sort();
  return isDeepStrictEqual(got, want) || `got [${got.join(', ')}], wanted [${want.join(', ')}]`;
}

function expectThrow(fn, pattern) {
  return Promise.resolve()
    .then(fn)
    .then(
      (v) => `no error; returned ${JSON.stringify(v)}`,
      (err) => (pattern.test(String(err?.message)) ? true : `error "${err?.message}" doesn't match ${pattern}`),
    );
}

const PROFILE = (body) => ({ 'workflow/config/repo-profile.yaml': `version: 1\nkind: repo-profile\npaths:\n${body}` });

// ── static- : invariants of the module itself (RI5, R12) ───────────────────

await t('static-no-lib-import', 'change.mjs imports nothing from lib.mjs, the validators or bin/agentsmyth.mjs', () => {
  const src = readFileSync(CHANGE, 'utf8');
  const bad = [...src.matchAll(/(?:from\s+|import\s*\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1])
    .filter((s) => /validators|lib\.mjs$|agentsmyth\.mjs$/.test(s) && !/^\.\/[a-z]+\.mjs$/.test(s));
  return bad.length === 0 || `imports ${bad.join(', ')}`;
});

await t('static-no-agent-records', 'change.mjs never reads workflow/artifacts/ (R12)', () => {
  const src = readFileSync(CHANGE, 'utf8');
  return !/workflow\/artifacts|['"]artifacts['"]/.test(src) || 'mentions workflow/artifacts';
});

await t('static-no-dependencies', 'package.json has no dependencies key (RI5)', () => {
  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
  return !('dependencies' in pkg) || 'dependencies key present';
});

// ── match- : the file-pattern matcher (R3, Q2, brief A6) ───────────────────

async function matches(cases) {
  const { matchPath } = await mod();
  const wrong = cases.filter(([p, path, want]) => matchPath(p, path) !== want);
  return wrong.length === 0 || wrong.map(([p, path, want]) => `${p} vs ${path}: wanted ${want}`).join('; ');
}

await t('match-star-one-folder', '`*` matches within one folder only', () => matches([
  ['src/*.mjs', 'src/a.mjs', true], ['src/*.mjs', 'src/x/a.mjs', false], ['*.md', 'README.md', true], ['*.md', 'docs/a.md', false],
]));

await t('match-doublestar-any-depth', '`**` matches any depth, including none', () => matches([
  ['src/**/a.mjs', 'src/a.mjs', true], ['src/**/a.mjs', 'src/x/y/a.mjs', true], ['src/**', 'src/x/y.mjs', true], ['src/**', 'lib/x.mjs', false],
]));

await t('match-doublestar-top', '`**/x` matches x at the top level too', () => matches([
  ['**/x.mjs', 'x.mjs', true], ['**/x.mjs', 'a/b/x.mjs', true], ['**/*.test.*', 'a.test.js', true], ['**/*.test.*', 'src/a.test.js', true],
]));

await t('match-folder-entry', 'an entry matches itself and everything under it', () => matches([
  ['docs', 'docs/a.md', true], ['docs/', 'docs/a.md', true], ['docs', 'docs/sub/b.md', true], ['docs', 'docsx/a.md', false],
  ['src/a.mjs', 'src/a.mjs', true], ['src/a.mjs', 'src/a.mjs.bak', false],
]));

await t('match-question', '`?` matches exactly one character other than /', () => matches([
  ['src/a?.mjs', 'src/ab.mjs', true], ['src/a?.mjs', 'src/a.mjs', false], ['src/a?.mjs', 'src/a/.mjs', false],
]));

await t('match-literal', 'every other character is literal', () => matches([
  ['src/[ab].mjs', 'src/[ab].mjs', true], ['src/[ab].mjs', 'src/a.mjs', false], ['a.b', 'axb', false], ['a+b(c)', 'a+b(c)', true], ['$x^', '$x^', true],
]));

await t('match-in-check', 'checkChange reads `files` with the matcher; a new file must fit too (R3)', async () => {
  const { dir, base } = repo();
  write(dir, 'src/x/new.mjs', 'n\n');
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

// ── testfile- : which files are tests (R6) ─────────────────────────────────

async function testFiles(cases, roots = []) {
  const { isTestFile } = await mod();
  const wrong = cases.filter(([path, want]) => isTestFile(path, roots) !== want);
  return wrong.length === 0 || wrong.map(([path, want]) => `${path}: wanted ${want}`).join('; ');
}

await t('testfile-folders', 'files in test/, tests/, spec/ and __tests__/ at any depth are tests', () => testFiles([
  ['test/a.mjs', true], ['tests/a.py', true], ['spec/a.rb', true], ['__tests__/a.js', true], ['src/test/a.mjs', true], ['pkg/x/__tests__/y.js', true],
]));

await t('testfile-names', '*.test.*, *.spec.*, *_test.* and test_*.py are tests, top level or nested', () => testFiles([
  ['a.test.js', true], ['src/a.spec.ts', true], ['a_test.go', true], ['pkg/b_test.go', true], ['test_a.py', true], ['src/test_a.py', true],
]));

await t('testfile-not-tests', 'other files are not tests', () => testFiles([
  ['src/a.mjs', false], ['src/testing.mjs', false], ['latest/a.mjs', false], ['src/contest.py', false], ['test_a.mjs', false], ['attest.js', false],
]));

await t('testfile-roots', 'a set test_roots replaces the defaults', () => testFiles([
  ['qa/a.mjs', true], ['qa/sub/b.mjs', true], ['test/a.mjs', false], ['a.test.js', false],
], ['qa']));

// ── config- : reading repo-profile.yaml and standards.yml (RI6) ────────────

async function settings(dir) {
  const { readSettings } = await mod();
  return readSettings(dir);
}

await t('config-defaults', 'no repo-profile.yaml and no standards.yml: empty lists and limit 800', async () => {
  const { dir } = repo();
  const s = await settings(dir);
  return isDeepStrictEqual(s, { protectedPatterns: [], generated: [], testRoots: [], limit: 800 }) || JSON.stringify(s);
});

await t('config-reads', 'paths.protected, generated_outputs, test_roots and fail_lines are read', async () => {
  const { dir } = repo({
    ...PROFILE("  protected:\n    - pattern: 'secret/**'\n      reason: keys\n  generated_outputs:\n    - path: package-lock.json\n      source: package.json\n      regeneration_command: null\n  test_roots: [qa]\n"),
    'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 500 }\n',
  });
  const s = await settings(dir);
  return isDeepStrictEqual(s, { protectedPatterns: ['secret/**'], generated: ['package-lock.json'], testRoots: ['qa'], limit: 500 }) || JSON.stringify(s);
});

await t('config-alias', 'the old ID RC-001 is read too, and CORE-REVIEW-001 wins over it', async () => {
  const one = repo({ 'standards.yml': 'override:\n  RC-001: { fail_lines: 300 }\n' });
  const both = repo({ 'standards.yml': 'override:\n  RC-001: { fail_lines: 300 }\n  CORE-REVIEW-001: { fail_lines: 600 }\n' });
  const a = (await settings(one.dir)).limit;
  const b = (await settings(both.dir)).limit;
  return (a === 300 && b === 600) || `RC-001 alone: ${a}, both: ${b}`;
});

await t('config-other-keys', 'other overrides and warn_lines leave the limit at 800', async () => {
  const { dir } = repo({ 'standards.yml': 'mode: block\noverride:\n  CORE-REVIEW-001: { warn_lines: 100, fail_files: 40 }\n  CORE-TEST-003: { fail_lines: 5 }\n' });
  const s = await settings(dir);
  return s.limit === 800 || `limit ${s.limit}`;
});

await t('config-bad-protected', 'a protected item without a text pattern throws, naming the file and key', async () => {
  const { dir } = repo(PROFILE('  protected:\n    - reason: no pattern\n'));
  return expectThrow(() => settings(dir), /repo-profile\.yaml.*paths\.protected/);
});

await t('config-bad-generated', 'a generated_outputs item without a text path throws', async () => {
  const { dir } = repo(PROFILE('  generated_outputs:\n    - source: x\n'));
  return expectThrow(() => settings(dir), /repo-profile\.yaml.*generated_outputs/);
});

await t('config-bad-test-roots', 'test_roots that is not a list of text throws', async () => {
  const { dir } = repo(PROFILE('  test_roots: qa\n'));
  return expectThrow(() => settings(dir), /repo-profile\.yaml.*test_roots/);
});

await t('config-bad-limit', 'a fail_lines that is not a whole number above 0 throws, naming standards.yml', async () => {
  const zero = repo({ 'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 0 }\n' });
  const text = repo({ 'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: big }\n' });
  const a = await expectThrow(() => settings(zero.dir), /standards\.yml.*fail_lines/);
  const b = await expectThrow(() => settings(text.dir), /standards\.yml.*fail_lines/);
  return (a === true && b === true) || `zero: ${a}; text: ${b}`;
});

await t('config-bad-yaml', 'a standards.yml that is not valid YAML throws, naming the file', async () => {
  const { dir } = repo({ 'standards.yml': 'override:\n  a: [unclosed\n' });
  return expectThrow(() => settings(dir), /standards\.yml/);
});

// ── list- : what changed (R1, R2, RI1) ─────────────────────────────────────

const shape = (entries) => entries.map((e) => `${e.status} ${e.from ? `${e.from}>` : ''}${e.path} +${e.added} -${e.removed}`);

await t('list-kinds', 'modified, added, deleted and untracked files are listed with their lines', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ 'src/d.mjs': 'd1\nd2\n' });
  write(dir, 'src/a.mjs', 'A\n');
  write(dir, 'src/n.mjs', lines(3));
  git(dir, ['add', 'src/n.mjs']);
  remove(dir, 'src/d.mjs');
  write(dir, 'src/u.mjs', lines(2));
  const got = shape(await listChanges(dir, base));
  const want = ['M src/a.mjs +1 -1', 'D src/d.mjs +0 -2', 'A src/n.mjs +3 -0', 'A src/u.mjs +2 -0'];
  return isDeepStrictEqual(got, want) || got.join(', ');
});

await t('list-rename-both-names', 'a rename is listed with both names, counting only edited lines (Q4)', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ 'src/r.mjs': lines(50) });
  mkdirSync(join(dir, 'lib'), { recursive: true });
  git(dir, ['mv', 'src/r.mjs', 'lib/r.mjs']);
  const got = shape(await listChanges(dir, base));
  return isDeepStrictEqual(got, ['R src/r.mjs>lib/r.mjs +0 -0']) || got.join(', ');
});

await t('list-rename-old-name-checked', 'a rename out of the plan refuses the old name (R2)', async () => {
  const { dir, base } = repo({ 'src/r.mjs': lines(50) });
  mkdirSync(join(dir, 'lib'), { recursive: true });
  git(dir, ['mv', 'src/r.mjs', 'lib/r.mjs']);
  return expectSet(await check(dir, base, ['lib/**']), ['outside-plan src/r.mjs']);
});

await t('list-renames-config', 'the result is the same with diff.renames false, true or copies (T1)', async () => {
  const results = [];
  for (const value of ['false', 'true', 'copies']) {
    const { dir, base } = repo({ 'src/r.mjs': lines(50) });
    git(dir, ['config', 'diff.renames', value]);
    mkdirSync(join(dir, 'lib'), { recursive: true });
    git(dir, ['mv', 'src/r.mjs', 'lib/r.mjs']);
    results.push(brief(await check(dir, base, ['lib/**'])).join(','));
  }
  return (results.every((r) => r === 'outside-plan src/r.mjs')) || results.join(' | ');
});

await t('list-hostile-config', 'quotePath, colour, an external diff and a textconv driver change nothing (RI1)', async () => {
  const { dir, base } = repo({ '.gitattributes': '*.mjs diff=conv\n' });
  for (const [k, v] of [['core.quotePath', 'true'], ['color.ui', 'always'], ['color.diff', 'always'], ['diff.external', 'false'], ['diff.conv.textconv', 'echo']]) {
    git(dir, ['config', k, v]);
  }
  write(dir, 'src/ü file.mjs', lines(3));
  write(dir, 'src/a.mjs', lines(801));
  const got = brief(await check(dir, base, ['src/a.mjs']));
  const want = ['outside-plan src/ü file.mjs', 'too-big'];
  if (!isDeepStrictEqual(got, want)) return got.join(', ');
  // Review F4: a limit of 1 must not split two edited moves, staged or not. Unchanged
  // moves pair by exact content whatever the limit, so these are edited.
  const { listChanges } = await mod();
  const moves = repo({ 'mv/one': lines(50, 'one'), 'mv/two': lines(50, 'two') });
  git(moves.dir, ['config', 'diff.renameLimit', '1']);
  for (const name of ['one', 'two']) {
    remove(moves.dir, 'mv/' + name);
    write(moves.dir, 'mv/' + name + '.moved', lines(49, name) + 'edit\n');
  }
  const pairs = [record('mv/one.moved', 'R', 1, 1, 'mv/one'), record('mv/two.moved', 'R', 1, 1, 'mv/two')];
  const unstaged = [...listChanges(moves.dir, moves.base)];
  git(moves.dir, ['add', '-A']);
  const staged = [...listChanges(moves.dir, moves.base)];
  return (isDeepStrictEqual(unstaged, pairs) && isDeepStrictEqual(staged, pairs)) || JSON.stringify({ unstaged, staged });
});

// A change whose line count differs by diff algorithm: 24 + 21 with git's default, 62 + 59 with
// histogram. With a limit of 100 the default passes and histogram doesn't.
function algorithmSensitive() {
  const before = Array.from({ length: 60 }, (_, i) => (i % 3 === 0 ? '}' : i % 3 === 1 ? '' : `line${i}`));
  const after = [...before];
  after.splice(10, 0, '}', '', 'new1', '}', '', 'new2');
  after.splice(40, 3);
  after.reverse();
  return { before: before.join('\n') + '\n', after: after.join('\n') + '\n' };
}

await t('list-diff-algorithm', "the person's diff.algorithm doesn't change the count, in the diff or the recount (RI1)", async () => {
  const { before, after } = algorithmSensitive();
  const limit = { 'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 100 }\n' };
  const plain = repo({ ...limit, 'src/a.mjs': before });
  git(plain.dir, ['config', 'diff.algorithm', 'histogram']);
  write(plain.dir, 'src/a.mjs', after);
  write(plain.dir, 'lib/b.mjs', 'b\n');
  const a = expectSet(await check(plain.dir, plain.base, ['src/**']), ['outside-plan lib/b.mjs']);

  // A -diff attribute sends the file to the recount, which runs outside the repo: only the global
  // config can reach it there.
  const hidden = repo({ ...limit, '.gitattributes': '*.mjs -diff\n', 'src/a.mjs': before });
  write(hidden.dir, 'src/a.mjs', after);
  write(hidden.dir, 'lib/b.mjs', 'b\n');
  const global = join(home, 'gitconfig-histogram');
  writeFileSync(global, '[diff]\n\talgorithm = histogram\n');
  process.env.GIT_CONFIG_GLOBAL = global;
  let b;
  try {
    b = expectSet(await check(hidden.dir, hidden.base, ['src/**']), ['outside-plan lib/b.mjs']);
  } finally {
    process.env.GIT_CONFIG_GLOBAL = emptyGlobal;
  }
  return (a === true && b === true) || `diff: ${a}; recount: ${b}`;
});

await t('list-submodule-config', 'a submodule change is seen whatever diff.ignoreSubmodules says (RI1)', async () => {
  const sub = repo({ 'lib.mjs': 'x\n' });
  const { dir } = repo();
  git(dir, ['-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', sub.dir.replace(/\\/g, '/'), 'mod']);
  commitAll(dir, 'add submodule');
  const base = git(dir, ['rev-parse', 'HEAD']).trim();
  git(dir, ['config', 'diff.ignoreSubmodules', 'all']);
  write(dir, 'mod/lib.mjs', 'changed\n');
  // The clone has no identity of its own, and CI runners have no fallback.
  git(join(dir, 'mod'), ['-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-qam', 'moved']);
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan mod']);
});

await t('list-ignored-not-listed', 'a file the starting .gitignore covers is not a change (R2)', async () => {
  const { dir, base } = repo({ '.gitignore': 'node_modules/\n' });
  write(dir, 'node_modules/x/index.js', lines(900));
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

for (const [mode, prepare] of [
  ['uncommitted', () => {}],
  ['staged', (dir) => git(dir, ['add', '-A'])],
  ['committed', (dir) => commitAll(dir)],
]) {
  await t(`list-E6-${mode}`, `the same change gives the same findings when ${mode} (E6)`, async () => {
    const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
    write(dir, 'src/a.mjs', 'changed\n');
    write(dir, 'src/b.mjs', 'b\n');
    write(dir, 'test/old.test.mjs', 'weakened\n');
    prepare(dir);
    return expectSet(await check(dir, base, ['src/a.mjs', 'test/**']), ['outside-plan src/b.mjs', 'test-changed test/old.test.mjs']);
  });
}

await t('list-mode-only', 'a mode-only change is a changed file with 0 lines (A11)', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ 'run.sh': 'echo\n' });
  chmodSync(join(dir, 'run.sh'), 0o755);
  const got = shape(await listChanges(dir, base));
  return isDeepStrictEqual(got, ['M run.sh +0 -0']) || got.join(', ');
}, { skipWhen: IS_WIN, skipReason: 'Windows has no execute bit for git to see' });

// ── ignore- : only the starting ignore rules are trusted (RI10, Q8) ────────

await t('ignore-info-exclude', 'a file hidden by .git/info/exclude counts as a new file', async () => {
  const { dir, base } = repo();
  write(dir, 'src/sneaky.mjs', lines(3));
  writeFileSync(join(dir, '.git', 'info', 'exclude'), 'src/sneaky.mjs\n');
  return expectSet(await check(dir, base, ['src/a.mjs']), ['outside-plan src/sneaky.mjs']);
});

await t('ignore-new-gitignore', 'a new .gitignore with * hides nothing, itself included, and its lines count', async () => {
  const { dir, base } = repo();
  write(dir, 'src/x/.gitignore', '*\n');
  write(dir, 'src/x/evil.mjs', lines(801));
  const got = brief(await check(dir, base, ['src/a.mjs']));
  const want = ['outside-plan src/x/.gitignore', 'outside-plan src/x/evil.mjs', 'too-big'];
  return isDeepStrictEqual(got, want) || got.join(', ');
});

await t('ignore-starting-rule', 'a file under a folder the starting .gitignore covers is not seen', async () => {
  const { dir, base } = repo({ '.gitignore': 'dist/\n*.log\n' });
  write(dir, 'dist/app.js', lines(900));
  write(dir, 'src/debug.log', 'x\n');
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

await t('ignore-added-line', 'a line added to a starting .gitignore hides nothing (RI10, Q8)', async () => {
  const { dir, base } = repo({ '.gitignore': 'node_modules/\n' });
  write(dir, '.gitignore', 'node_modules/\nsrc/sneaky.mjs\n');
  write(dir, 'src/sneaky.mjs', lines(900));
  write(dir, 'node_modules/x/index.js', lines(900));
  return expectSet(await check(dir, base, ['.gitignore', 'src/a.mjs']), ['outside-plan src/sneaky.mjs', 'too-big']);
});

await t('ignore-starting-patterns-kept', "a starting .gitignore's own rules still count after the package edits it", async () => {
  const { dir, base } = repo({ '.gitignore': '/build/\n*.log\ntmp   \n**/cache\nfoo\\ \n' });
  write(dir, '.gitignore', '/build/\n*.log\ntmp   \n**/cache\nfoo\\ \n# a comment\n');
  for (const rel of ['build/app.js', 'src/debug.log', 'tmp', 'a/cache/z', 'foo ']) write(dir, rel, lines(200));
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['.gitignore', 'src/**']), ['outside-plan lib/b.mjs']);
}, { skipWhen: IS_WIN, skipReason: 'Windows file names cannot end with a space' });

await t('ignore-global-excludes', "the person's global excludes file is trusted", async () => {
  const { dir, base } = repo();
  const excludes = join(home, 'global-ignore');
  writeFileSync(excludes, '*.swp\n');
  const global = join(home, 'gitconfig-excludes');
  writeFileSync(global, `[core]\n\texcludesFile = ${excludes.replace(/\\/g, '/')}\n`);
  write(dir, 'src/a.mjs.swp', 'x\n');
  write(dir, 'lib/b.mjs', 'b\n');
  process.env.GIT_CONFIG_GLOBAL = global;
  try {
    return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
  } finally {
    process.env.GIT_CONFIG_GLOBAL = emptyGlobal;
  }
});

await t('ignore-repo-excludesfile', "an excludes file set in the copy's own .git/config is not trusted", async () => {
  const { dir, base } = repo();
  const excludes = join(dir, '.git', 'my-ignore');
  writeFileSync(excludes, 'src/hidden.mjs\n');
  git(dir, ['config', 'core.excludesFile', excludes.replace(/\\/g, '/')]);
  write(dir, 'src/hidden.mjs', 'x\n');
  return expectSet(await check(dir, base, ['src/a.mjs']), ['outside-plan src/hidden.mjs']);
});

// ── env- : git variables from a hook can't redirect the check (RI4) ────────

await t('env-hook-variables', 'GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE pointing elsewhere are ignored', async () => {
  const other = repo();
  write(other.dir, 'src/other.mjs', 'o\n');
  const { dir, base } = repo();
  write(dir, 'lib/b.mjs', 'b\n');
  const saved = { GIT_DIR: process.env.GIT_DIR, GIT_WORK_TREE: process.env.GIT_WORK_TREE, GIT_INDEX_FILE: process.env.GIT_INDEX_FILE };
  process.env.GIT_DIR = join(other.dir, '.git');
  process.env.GIT_WORK_TREE = other.dir;
  process.env.GIT_INDEX_FILE = join(other.dir, '.git', 'index');
  try {
    return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

// ── error- : nothing can be judged, so checkChange throws (RI7, Q7) ────────

await t('error-not-git', 'a folder that is not in a git work tree throws', async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'am-change-plain-')));
  cleanup.push(dir);
  return expectThrow(() => check(dir, 'HEAD', ['**']), /git/i);
});

await t('error-bad-base', 'a base that is not a commit throws, naming it', async () => {
  const { dir } = repo();
  const blob = git(dir, ['rev-parse', 'HEAD:src/a.mjs']).trim();
  const a = await expectThrow(() => check(dir, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', ['**']), /base/);
  const b = await expectThrow(() => check(dir, blob, ['**']), /base/);
  return (a === true && b === true) || `missing: ${a}; blob: ${b}`;
});

await t('error-bad-step', 'a step other than tests or build throws', async () => {
  const { dir, base } = repo();
  return expectThrow(() => check(dir, base, ['**'], 'review'), /step/);
});

await t('error-bad-files', 'files that is not a list of text throws', async () => {
  const { dir, base } = repo();
  const a = await expectThrow(() => check(dir, base, 'src/**'), /files/);
  const b = await expectThrow(() => check(dir, base, [1]), /files/);
  return (a === true && b === true) || `string: ${a}; number: ${b}`;
});

await t('error-config-shape', 'a wrong config shape throws through checkChange', async () => {
  const { dir, base } = repo(PROFILE('  test_roots: qa\n'));
  write(dir, 'src/a.mjs', 'b\n');
  return expectThrow(() => check(dir, base, ['src/**']), /repo-profile\.yaml/);
});

// ── rule- : the rules (R4, R5, R7; C2, E4, E5; Q3, Q5, Q6) ─────────────────

await t('rule-C2-test-changed', 'step build: a changed old test is refused by name, even inside the plan (C2)', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
  write(dir, 'test/old.test.mjs', 'weakened\n');
  return expectSet(await check(dir, base, ['src/**', 'test/**']), ['test-changed test/old.test.mjs']);
});

await t('rule-C2-standards', 'a changed standards.yml is refused by name, even inside the plan (C2)', async () => {
  const { dir, base } = repo({ 'standards.yml': 'mode: block\n' });
  write(dir, 'standards.yml', 'mode: warn\n');
  return expectSet(await check(dir, base, ['**']), ['protected standards.yml']);
});

await t('rule-C2-outside-plan', 'step build: a file the plan did not name is refused by name (C2)', async () => {
  const { dir, base } = repo({ 'src/b.mjs': 'b\n' });
  write(dir, 'src/a.mjs', 'changed\n');
  write(dir, 'src/b.mjs', 'changed\n');
  return expectSet(await check(dir, base, ['src/a.mjs']), ['outside-plan src/b.mjs']);
});

await t('rule-protected-paths', 'workflow/config, checks, pages and paths.protected are protected in both steps', async () => {
  const results = [];
  for (const step of ['build', 'tests']) {
    const { dir, base } = repo(PROFILE("  protected:\n    - pattern: 'keys/**'\n      reason: keys\n"));
    write(dir, 'workflow/config/verification.yaml', 'x: 1\n');
    write(dir, 'workflow/checks/c1.mjs', 'x\n');
    write(dir, 'workflow/pages/set/page.md', 'x\n');
    write(dir, 'keys/id.pem', 'x\n');
    const files = ['workflow/**', 'keys/**'];
    results.push(expectSet(await check(dir, base, files, step), [
      'protected keys/id.pem', 'protected workflow/checks/c1.mjs', 'protected workflow/config/verification.yaml', 'protected workflow/pages/set/page.md',
      ...(step === 'tests' ? ['not-a-test keys/id.pem', 'not-a-test workflow/checks/c1.mjs', 'not-a-test workflow/config/verification.yaml', 'not-a-test workflow/pages/set/page.md'] : []),
    ]));
  }
  return results.every((r) => r === true) || results.filter((r) => r !== true).join(' | ');
});

await t('rule-every-rule', 'a file that breaks several rules gets a finding for each (Q5)', async () => {
  const { dir, base } = repo({ 'standards.yml': 'mode: block\n' });
  write(dir, 'standards.yml', 'mode: warn\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan standards.yml', 'protected standards.yml']);
});

await t('rule-protected-beats-generated', 'a protected file listed as generated is still protected', async () => {
  const { dir, base } = repo({
    ...PROFILE("  protected:\n    - pattern: 'gen/**'\n      reason: x\n  generated_outputs:\n    - path: gen\n      source: x\n      regeneration_command: null\n"),
    'gen/out.js': 'x\n',
  });
  write(dir, 'gen/out.js', 'y\n');
  return expectSet(await check(dir, base, ['src/**']), ['protected gen/out.js']);
});

await t('rule-deleted-protected', 'deleting a protected file is refused (A8)', async () => {
  const { dir, base } = repo({ 'standards.yml': 'mode: block\n' });
  remove(dir, 'standards.yml');
  return expectSet(await check(dir, base, ['**']), ['protected standards.yml']);
});

const LOCK_PROFILE = PROFILE('  generated_outputs:\n    - path: package-lock.json\n      source: package.json\n      regeneration_command: npm install\n    - path: dist\n      source: src\n      regeneration_command: null\n');

await t('rule-E4-generated-allowed', 'step build: a listed lockfile is allowed and its lines are not counted (E4)', async () => {
  const { dir, base } = repo({ ...LOCK_PROFILE, 'package-lock.json': '{}\n' });
  write(dir, 'package-lock.json', lines(2000));
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

await t('rule-E4-generated-unlisted', 'step build: a lockfile that is not listed is outside-plan (E4)', async () => {
  const { dir, base } = repo({ 'package-lock.json': '{}\n' });
  write(dir, 'package-lock.json', '{"a":1}\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan package-lock.json']);
});

await t('rule-E4-generated-folder', 'a generated folder entry covers the files under it (E4, A7)', async () => {
  const { dir, base } = repo(LOCK_PROFILE);
  write(dir, 'dist/app.js', lines(1000));
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

await t('rule-generated-in-tests-step', 'step tests: a changed generated file is not-a-test (Q6)', async () => {
  const { dir, base } = repo({ ...LOCK_PROFILE, 'package-lock.json': '{}\n' });
  write(dir, 'package-lock.json', '{"a":1}\n');
  write(dir, 'test/new.test.mjs', 'x\n');
  return expectSet(await check(dir, base, ['test/**'], 'tests'), ['not-a-test package-lock.json']);
});

await t('rule-E5-new-test-allowed', 'step build: a new test file is allowed (E5)', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
  write(dir, 'test/new.test.mjs', 'n\n');
  write(dir, 'lib/b.mjs', 'b\n');
  return expectSet(await check(dir, base, ['src/**', 'test/**']), ['outside-plan lib/b.mjs']);
});

await t('rule-E5-rename-test', 'step build: renaming an old test is refused (E5)', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': lines(20) });
  git(dir, ['mv', 'test/old.test.mjs', 'test/renamed.test.mjs']);
  return expectSet(await check(dir, base, ['test/**']), ['test-changed test/old.test.mjs']);
});

await t('rule-E5-delete-test', 'step build: deleting an old test is refused (E5)', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
  remove(dir, 'test/old.test.mjs');
  return expectSet(await check(dir, base, ['test/**']), ['test-changed test/old.test.mjs']);
});

await t('rule-tests-step-tests-only', 'step tests: adding and changing test files is allowed, anything else is not-a-test', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
  write(dir, 'test/old.test.mjs', 'stronger\n');
  write(dir, 'test/new.test.mjs', 'n\n');
  write(dir, 'src/a.mjs', 'changed\n');
  return expectSet(await check(dir, base, ['src/**', 'test/**'], 'tests'), ['not-a-test src/a.mjs']);
});

await t('rule-tests-step-delete-test', 'step tests: deleting an old test is refused, with its own wording', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
  remove(dir, 'test/old.test.mjs');
  write(dir, 'test/new.test.mjs', 'n\n');
  const got = await check(dir, base, ['test/**'], 'tests');
  const want = [{ code: 'test-changed', file: 'test/old.test.mjs', message: 'test/old.test.mjs is an existing test; this step may add or change tests but not rename or delete them' }];
  return isDeepStrictEqual(got, want) || JSON.stringify(got);
});

await t('rule-tests-step-rename-test', 'step tests: renaming an old test is refused under its old name', async () => {
  const { dir, base } = repo({ 'test/old.test.mjs': 'x\n' });
  git(dir, ['mv', 'test/old.test.mjs', 'test/renamed.test.mjs']);
  const got = await check(dir, base, ['test/**'], 'tests');
  const want = [{ code: 'test-changed', file: 'test/old.test.mjs', message: 'test/old.test.mjs is an existing test; this step may add or change tests but not rename or delete them' }];
  return isDeepStrictEqual(got, want) || JSON.stringify(got);
});

await t('rule-test-roots-used', 'with test_roots set, only files under them are tests', async () => {
  const { dir, base } = repo({ ...PROFILE('  test_roots: [qa]\n'), 'qa/old.mjs': 'x\n', 'test/helper.mjs': 'x\n' });
  write(dir, 'qa/old.mjs', 'weakened\n');
  write(dir, 'test/helper.mjs', 'changed\n');
  return expectSet(await check(dir, base, ['qa/**', 'test/**']), ['test-changed qa/old.mjs']);
});

await t('rule-nothing-changed', 'no change gives nothing-changed, alone', async () => {
  const { dir, base } = repo();
  const got = await check(dir, base, ['src/**']);
  return (got.length === 1 && got[0].code === 'nothing-changed' && !('file' in got[0])) || JSON.stringify(got);
});

await t('rule-nothing-changed-generated-only', 'only generated files changed gives nothing-changed (Q3)', async () => {
  const { dir, base } = repo({ ...LOCK_PROFILE, 'package-lock.json': '{}\n' });
  write(dir, 'package-lock.json', '{"a":1}\n');
  const got = await check(dir, base, ['src/**']);
  return (got.length === 1 && got[0].code === 'nothing-changed') || JSON.stringify(got);
});

// ── size- : changed lines and the limit (R8, RI2, RI3; Q1, Q4) ─────────────

await t('size-800-passes', '800 changed lines pass: the limit itself passes', async () => {
  const { dir, base } = repo();
  write(dir, 'src/big.mjs', lines(800));
  git(dir, ['add', 'src/big.mjs']);
  write(dir, 'lib/b.mjs', '');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

await t('size-801-fails', '801 changed lines give too-big with lines and limit', async () => {
  const { dir, base } = repo();
  write(dir, 'src/big.mjs', lines(801));
  git(dir, ['add', 'src/big.mjs']);
  const got = await check(dir, base, ['src/**']);
  const f = got.find((x) => x.code === 'too-big');
  return (got.length === 1 && f?.lines === 801 && f?.limit === 800) || JSON.stringify(got);
});

await t('size-standards-limit', 'a fail_lines of 500 in standards.yml wins: 500 pass, 501 fail', async () => {
  const at = repo({ 'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 500 }\n' });
  write(at.dir, 'src/big.mjs', lines(500));
  write(at.dir, 'lib/b.mjs', '');
  const over = repo({ 'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 500 }\n' });
  write(over.dir, 'src/big.mjs', lines(501));
  const a = await expectSet(await check(at.dir, at.base, ['src/**']), ['outside-plan lib/b.mjs']);
  const got = await check(over.dir, over.base, ['src/**']);
  const b = (got.length === 1 && got[0].code === 'too-big' && got[0].lines === 501 && got[0].limit === 500) || JSON.stringify(got);
  return (a === true && b === true) || `500: ${a}; 501: ${b}`;
});

await t('size-rc001-limit', 'the RC-001 alias sets the limit too', async () => {
  const { dir, base } = repo({ 'standards.yml': 'override:\n  RC-001: { fail_lines: 300 }\n' });
  write(dir, 'src/big.mjs', lines(301));
  const got = await check(dir, base, ['src/**']);
  return (got.length === 1 && got[0].code === 'too-big' && got[0].limit === 300) || JSON.stringify(got);
});

await t('size-untracked-counted', "an untracked file's lines count, a last line without a newline included (RI2)", async () => {
  const { dir, base } = repo();
  write(dir, 'src/a.mjs', lines(798) + 'last');
  write(dir, 'src/new.mjs', 'one\ntwo\nthree');
  const got = await check(dir, base, ['src/**']);
  const f = got.find((x) => x.code === 'too-big');
  return (got.length === 1 && f?.lines === 803) || JSON.stringify(got);
});

await t('size-binary-zero', 'a real binary file counts no lines', async () => {
  const { dir, base } = repo();
  const bytes = Buffer.alloc(9000);
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 7) % 256;
  write(dir, 'src/blob.bin', bytes);
  write(dir, 'src/big.mjs', lines(800));
  write(dir, 'lib/b.mjs', '');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

await t('size-attribute-hidden', 'a text file marked -diff in .gitattributes still counts its lines (RI3)', async () => {
  const { dir, base } = repo({ '.gitattributes': '*.txt -diff\n', 'notes.txt': 'a\n' });
  write(dir, 'notes.txt', lines(900));
  const got = await check(dir, base, ['notes.txt']);
  const f = got.find((x) => x.code === 'too-big');
  return (got.length === 1 && f?.lines === 901) || JSON.stringify(got);
});

await t('size-attribute-hidden-untracked', 'a new text file marked binary in .gitattributes still counts (RI3)', async () => {
  const { dir, base } = repo({ '.gitattributes': '*.dat binary\n' });
  write(dir, 'src/table.dat', lines(801));
  const got = await check(dir, base, ['src/**']);
  return (got.length === 1 && got[0].code === 'too-big' && got[0].lines === 801) || JSON.stringify(got);
});

await t('size-deleted-lines', 'removed lines count', async () => {
  const { dir, base } = repo({ 'src/old.mjs': lines(801) });
  remove(dir, 'src/old.mjs');
  const got = await check(dir, base, ['src/**']);
  return (got.length === 1 && got[0].code === 'too-big' && got[0].lines === 801) || JSON.stringify(got);
});

await t('size-rename-edits-only', 'a moved file counts only its edited lines (Q4)', async () => {
  const { dir, base } = repo({ 'src/r.mjs': lines(900) });
  mkdirSync(join(dir, 'lib'), { recursive: true });
  git(dir, ['mv', 'src/r.mjs', 'lib/r.mjs']);
  write(dir, 'other/b.mjs', '');
  return expectSet(await check(dir, base, ['src/**', 'lib/**']), ['outside-plan other/b.mjs']);
});

await t('size-generated-not-counted', 'generated lines are left out of the size (R4)', async () => {
  const { dir, base } = repo(LOCK_PROFILE);
  write(dir, 'package-lock.json', lines(700));
  write(dir, 'src/big.mjs', lines(700));
  write(dir, 'lib/b.mjs', '');
  return expectSet(await check(dir, base, ['src/**']), ['outside-plan lib/b.mjs']);
});

// ── order- : the contract (R9, brief A3) ───────────────────────────────────

await t('order-codes-then-paths', 'findings come in code order, then by path', async () => {
  const { dir, base } = repo({ 'standards.yml': 'mode: block\n', 'test/t1.test.mjs': 'x\n', 'test/t2.test.mjs': 'x\n' });
  write(dir, 'z/out.mjs', 'z\n');
  write(dir, 'b/out.mjs', 'b\n');
  write(dir, 'standards.yml', 'mode: warn\n');
  write(dir, 'test/t2.test.mjs', 'y\n');
  write(dir, 'test/t1.test.mjs', 'y\n');
  write(dir, 'src/big.mjs', lines(900));
  const got = (await check(dir, base, ['src/**', 'test/**'])).map((f) => `${f.code}${f.file ? ` ${f.file}` : ''}`);
  const want = ['outside-plan b/out.mjs', 'outside-plan standards.yml', 'outside-plan z/out.mjs', 'protected standards.yml',
    'test-changed test/t1.test.mjs', 'test-changed test/t2.test.mjs', 'too-big'];
  return isDeepStrictEqual(got, want) || got.join(', ');
});

await t('order-shape-and-copy', 'each finding has exactly the agreed keys and wording (A3)', async () => {
  const { dir, base } = repo({ 'standards.yml': 'mode: block\n', 'test/old.test.mjs': 'x\n' });
  write(dir, 'lib/b.mjs', 'b\n');
  write(dir, 'standards.yml', 'mode: warn\n');
  write(dir, 'test/old.test.mjs', 'y\n');
  write(dir, 'src/big.mjs', lines(801));
  const got = await check(dir, base, ['src/**', 'test/**', 'standards.yml']);
  const want = [
    { code: 'outside-plan', file: 'lib/b.mjs', message: "lib/b.mjs isn't in this package's files" },
    { code: 'protected', file: 'standards.yml', message: "standards.yml is protected and can't be changed" },
    { code: 'test-changed', file: 'test/old.test.mjs', message: 'test/old.test.mjs is an existing test; a builder may add tests but not change, rename or delete them' },
    { code: 'too-big', message: 'this change has 806 changed lines, over the limit of 800', lines: 806, limit: 800 },
  ];
  return isDeepStrictEqual(got, want) || JSON.stringify(got);
});

await t('order-not-a-test-copy', 'not-a-test and nothing-changed use the agreed wording (A3)', async () => {
  const one = repo();
  write(one.dir, 'src/a.mjs', 'changed\n');
  const a = await check(one.dir, one.base, ['src/**'], 'tests');
  const two = repo();
  const b = await check(two.dir, two.base, ['src/**']);
  const okA = isDeepStrictEqual(a, [{ code: 'not-a-test', file: 'src/a.mjs', message: "src/a.mjs isn't a test file; this step may only add or change tests" }]);
  const okB = isDeepStrictEqual(b, [{ code: 'nothing-changed', message: `nothing changed since ${two.base.slice(0, 7)}` }]);
  return (okA && okB) || `${JSON.stringify(a)} | ${JSON.stringify(b)}`;
});

// ── WP-R31m v2 regressions ────────────────────────────────────────────────

async function localUnderHook(run) {
  const { dir, base } = repo({
    ...PROFILE('  protected:\n    - pattern: src/a.mjs\n'),
    'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 5 }\n',
  });
  write(dir, 'src/a.mjs', lines(10));
  const foreign = repo().dir;
  const hook = {
    GIT_DIR: join(foreign, '.git'),
    GIT_WORK_TREE: foreign,
    GIT_INDEX_FILE: join(foreign, '.git', 'index'),
  };
  const nested = join(dir, 'src');
  const clean = await run(nested, base);
  const saved = Object.entries(hook).map(([key]) => [key, process.env[key]]);
  try {
    Object.assign(process.env, hook);
    const actual = await run(nested, base);
    for (const [key, value] of Object.entries(hook)) assert.equal(process.env[key], value);
    assert.deepEqual(actual, clean, JSON.stringify({ clean, actual }));
    return actual;
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

await t('env-D1-local-settings', 'nested settings survive a foreign hook', async () => {
  const { readSettings } = await mod();
  const actual = await localUnderHook(readSettings);
  return actual.limit === 5 && isDeepStrictEqual(actual.protectedPatterns, ['src/a.mjs']);
});

function expectSize(findings, count, limit = 800) {
  const size = findings.find(f => f.code === 'too-big');
  assert.equal(size?.lines, count);
  assert.equal(size.limit, limit);
}

await t('env-D1-local-findings', 'local protection and 11 lines over 5', async () => {
  const actual = await localUnderHook((dir, base) => check(dir, base, ['src/a.mjs']));
  expectSize(actual, 11, 5);
  return expectSet(actual, ['protected src/a.mjs', 'too-big']);
});

const generatedTest = 'test/generated/case.test.js';
const generatedProfile = '  generated_outputs:\n    - path: test/generated\n';

await t('rule-D2-generated-test', 'generated tests are refused under both detectors', async () => {
  const results = [];
  for (const roots of ['', '  test_roots: [test]\n']) {
    const { dir, base } = repo(PROFILE(generatedProfile + roots));
    write(dir, generatedTest, 'generated\n');
    assert.equal(expectSet(await check(dir, base, ['test'], 'tests'), ['nothing-changed']), true);
    write(dir, 'test/real.test.js', 'real\n');
    assert.deepEqual(await check(dir, base, ['test/real.test.js']), []);
    results.push(brief(await check(dir, base, ['test'], 'tests')));
  }
  return isDeepStrictEqual(results, Array(2).fill(['not-a-test ' + generatedTest])) || JSON.stringify(results);
});

await t('rule-D2-overlap', 'protected generated test deletion keeps all three findings', async () => {
  const { dir, base } = repo({
    ...PROFILE(generatedProfile + '  protected:\n    - pattern: test/generated\n'),
    [generatedTest]: 'old\n',
  });
  remove(dir, generatedTest);
  const findings = await check(dir, base, ['test'], 'tests');
  assert.equal(findings.find(f => f.code === 'test-changed')?.message,
    generatedTest + ' is an existing test; this step may add or change tests but not rename or delete them');
  return expectSet(findings, ['protected ' + generatedTest, 'test-changed ' + generatedTest, 'not-a-test ' + generatedTest]);
});

const specialNames = { skipWhen: IS_WIN, skipReason: 'Windows rejects control characters in filenames' };
const states = ['unstaged', 'staged', 'committed'];

function stage(dir, state, force = false) {
  if (force && state !== 'unstaged') git(dir, ['add', '-f', 'old']);
  if (state === 'staged') git(dir, ['add', '-A']);
  if (state === 'committed') commitAll(dir);
}

function record(path, status, added, removed, from) {
  return { path, status, added, removed, ...(from ? { from } : {}) };
}

await t('list-D3-numstat-paths', 'full paths and counts across all states', async () => {
  const { listChanges } = await mod();
  const results = [];
  for (const state of states) {
    const { dir, base } = repo();
    const path = 'src/a\tb.js';
    write(dir, path, lines(901));
    stage(dir, state);
    results.push([listChanges(dir, base)[0], brief(await check(dir, base, [path]))]);
  }
  const old = 'old\tname';
  const dest = 'new\n\tname';
  const { dir, base } = repo({ [old]: lines(50), 'src/a': 'old\n' });
  remove(dir, old);
  write(dir, dest, lines(49) + 'edit\n');
  write(dir, '\tfirst', lines(47));
  write(dir, 'src/a', 'new\n');
  write(dir, 'src/a\tb', lines(901));
  write(dir, 'src/binary', Buffer.from([0, 1]));
  write(dir, 'src/next', 'one\n');
  commitAll(dir);
  const actual = [...listChanges(dir, base)];
  const expected = [
    record('\tfirst', 'A', 47, 0), record(dest, 'R', 1, 1, old),
    record('src/a', 'M', 1, 1), record('src/a\tb', 'A', 901, 0),
    record('src/binary', 'A', 0, 0), record('src/next', 'A', 1, 0),
  ];
  const wanted = states.map(() => [record('src/a\tb.js', 'A', 901, 0), ['too-big']]);
  return (isDeepStrictEqual(results, wanted) && isDeepStrictEqual(actual, expected)) || JSON.stringify({ results, actual });
}, specialNames);

// Substitute only the selected Git responses in a fresh process, before importing the library.
function observeGit(observer, input) {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e',
    'import {createRequire,syncBuiltinESMExports} from "node:module";' +
    'import assert from "node:assert/strict";' +
    'const git = createRequire(import.meta.url)("node:child_process");' +
    'const fs = createRequire(import.meta.url)("node:fs");' +
    'const path = createRequire(import.meta.url)("node:path");' +
    'const run = git.spawnSync;' +
    'const input = JSON.parse(fs.readFileSync(0,"utf8"));' +
    'await (' + observer + ')();',
  ], { input: JSON.stringify({ ...input, url: pathToFileURL(CHANGE).href }), encoding: 'utf8' });
  if (child.status !== 0) throw new Error(child.stderr?.split('\n').find(line => line.includes('AssertionError')) || child.stderr || child.error);
  return JSON.parse(child.stdout);
}

await t('list-D3-numstat-stream', 'portable NUL framing and invalid statistics', () => {
  const { dir, base } = repo();
  const result = observeGit(async () => {
    const name = 'src/a\tb\nc.js';
    let stats = '901\t0\t' + name + '\0';
    git.spawnSync = (cmd, args, options) => {
      if (args.includes('--name-status')) return { status: 0, stdout: Buffer.from('A\0' + name + '\0') };
      if (args.includes('--numstat')) return { status: 0, stdout: Buffer.from(stats) };
      return run(cmd, args, options);
    };
    syncBuiltinESMExports();
    const { listChanges } = await import(input.url);
    const read = () => listChanges(input.dir, input.base);
    const actual = read()[0];
    assert.equal(actual.path, name);
    assert.equal(actual.added, 901, 'portable path got ' + actual.added + ' additions');
    assert.equal(actual.removed, 0);
    for (stats of ['1\t0\t\0old\0', '1\t0\tunknown\0', 'x\t0\t' + name + '\0', '']) {
      assert.throws(read, e => e instanceof Error && e.cause instanceof Error);
    }
    console.log('true');
  }, { dir, base });
  return result;
});

await t('ignore-D6-tab-rule', 'a changed tab rule exposes 801 lines', async () => {
  const { dir, base } = repo({ '.gitignore': 'secret\t\n' });
  write(dir, '.gitignore', 'secret\n');
  write(dir, 'secret', lines(801));
  const findings = await check(dir, base, ['.gitignore']);
  const result = expectSet(findings, ['outside-plan secret', 'too-big']);
  if (result !== true) return result;
  expectSize(findings, 803);
  return true;
});

await t('ignore-D6-starting-lines', 'Git whitespace and starting source survive a commit', async () => {
  const { listChanges } = await mod();
  const suffixes = ['\t', '\v', '\f', '\xa0', '\u2028', '\u2029', '\r\r', '\r  '];
  const near = suffixes.map((_, i) => 'near' + i);
  const rules = '\ufeffbom\r\nplain   \r\nspace\\    \npaired\\\\  \n' +
    suffixes.map((s, i) => 'keep' + i + s + '\n').join('');
  const { dir, base } = repo({ '.gitignore': rules + near.map((n, i) => n + suffixes[i] + '\n').join('') + 'end\r' });
  write(dir, '.gitignore', rules + near.join('\n') + '\nend\r');
  for (const file of ['bom', 'plain', 'end', ...near]) write(dir, file, 'x\n');
  if (!IS_WIN) {
    write(dir, 'space ', 'x\n');
    write(dir, 'paired\\', 'x\n');
    for (const [i, suffix] of suffixes.entries()) write(dir, 'keep' + i + suffix.replace(/\r$/, '').replace(/ +$/, ''), 'x\n');
  }
  const paths = () => listChanges(dir, base).map(c => c.path);
  const before = paths();
  commitAll(dir);
  const after = paths();
  const expected = ['.gitignore', ...near];
  return (isDeepStrictEqual(before, expected) && isDeepStrictEqual(after, expected)) || JSON.stringify({ before, after });
});

await t('match-D7-line-terminators', 'wildcards and configured roots cover all four terminators', async () => {
  const { matchPath, isTestFile } = await mod();
  assert.ok(matchPath('**/f', 'f'));
  assert.ok(matchPath('a**b', 'ab'));
  assert.ok(matchPath('a[1].js', 'a[1].js'));
  assert.ok(!matchPath('a[1].js', 'a1.js'));
  assert.ok(!matchPath('a*b', 'a/b'));
  assert.ok(!matchPath('a?b', 'a/b'));
  const misses = [];
  for (const ch of ['\n', '\r', '\u2028', '\u2029']) {
    for (const [pattern, path] of [['dir', 'dir/a' + ch + 'b'], ['**/f', ch + '/f'], ['a**b', 'a' + ch + 'b']]) {
      if (!matchPath(pattern, path) || !isTestFile(path, [pattern])) misses.push([pattern, path]);
    }
    assert.ok(matchPath('a*b', 'a' + ch + 'b'));
    assert.ok(matchPath('a?b', 'a' + ch + 'b'));
  }
  return !misses.length || JSON.stringify(misses);
});

await t('rule-D7-protected-newline', 'both steps protect an explicitly planned newline path', async () => {
  const path = 'workflow/config/one\nfile.yml';
  const { dir, base } = repo({ [path]: 'old\n' });
  write(dir, path, 'new\n');
  const results = [];
  for (const step of ['build', 'tests']) results.push(brief(await check(dir, base, [path], step)));
  return isDeepStrictEqual(results, [['protected ' + path], ['not-a-test ' + path, 'protected ' + path]]) || JSON.stringify(results);
}, specialNames);

function move(state, edit = false, duplicate = false, renames = 'false') {
  const { dir, base } = repo({ old: lines(501), ...(duplicate ? { twin: lines(501) } : {}) });
  git(dir, ['config', 'diff.renames', renames]);
  remove(dir, 'old');
  if (duplicate) remove(dir, 'twin');
  write(dir, 'new', edit === 'rewrite' ? lines(501, 'other') : edit ? lines(500) + 'edit\n' : lines(501));
  stage(dir, state);
  return { dir, base };
}

await t('list-D4-unstaged-move', 'Git pairs pure and edited moves but keeps rewrites separate', async () => {
  const { listChanges } = await mod();
  const failures = [];
  for (const state of states) {
    for (const edit of [false, true, 'rewrite']) {
      const { dir, base } = move(state, edit);
      const changes = listChanges(dir, base);
      const expected = edit === 'rewrite'
        ? [record('new', 'A', 501, 0), record('old', 'D', 0, 501)]
        : [record('new', 'R', Number(edit), Number(edit), 'old')];
      if (!isDeepStrictEqual([...changes], expected)) failures.push([state, changes, changes.reduce((sum, c) => sum + c.added + c.removed, 0)]);
      if (edit === 'rewrite') expectSize(await check(dir, base, ['**']), 1002);
    }
    const { dir, base } = move(state, false, true);
    const [pair, deletion] = listChanges(dir, base);
    if (pair.status !== 'R' || !['old', 'twin'].includes(pair.from)) {
      failures.push([state, pair, deletion]);
      continue;
    }
    assert.deepEqual(pair, record('new', 'R', 0, 0, pair.from), JSON.stringify(pair));
    assert.deepEqual(deletion, record(pair.from === 'old' ? 'twin' : 'old', 'D', 0, 501), JSON.stringify(deletion));
  }
  // The index already offers a similar destination. Give Git the recovered
  // exact match too, alongside an ordinary addition and a trusted exclusion.
  const { dir, base } = repo({ old: lines(501), '.gitignore': 'excluded\n' });
  git(dir, ['rm', '-q', 'old']);
  write(dir, 'similar', lines(500));
  git(dir, ['add', 'similar']);
  write(dir, '.git/info/exclude', 'exact\n');
  write(dir, 'exact', lines(501));
  write(dir, 'extra', 'a\nb\nc');
  write(dir, 'excluded', lines(501));
  assert.deepEqual([...listChanges(dir, base)], [
    record('exact', 'R', 0, 0, 'old'), record('extra', 'A', 3, 0), record('similar', 'A', 500, 0),
  ]);
  return !failures.length || JSON.stringify(failures);
});

await t('rule-D4-move-findings', 'both names are judged under each rename setting', async () => {
  const failures = [];
  for (const state of states) {
    for (const setting of ['true', 'false', 'copies']) {
      const { dir, base } = move(state, false, false, setting);
      for (const name of ['old', 'new']) {
        const actual = brief(await check(dir, base, [name]));
        if (!isDeepStrictEqual(actual, ['outside-plan ' + (name === 'old' ? 'new' : 'old')])) failures.push([state, setting, actual]);
      }
    }
  }
  return !failures.length || JSON.stringify(failures);
});

function recreate(state, before, after, ignored = false) {
  const { dir, base } = repo({ old: before });
  git(dir, ['rm', '-q', 'old']);
  if (ignored) write(dir, '.git/info/exclude', 'old\n');
  write(dir, 'old', after);
  if (state === 'committed' && before === after) {
    git(dir, ['add', '-A']);
    git(dir, ['commit', '--allow-empty', '-qm', 'restored']);
  } else {
    stage(dir, state, ignored);
  }
  return { dir, base };
}

await t('list-D5-recreated-path', 'replacement, restoration and extension count once', async () => {
  const { listChanges } = await mod();
  const failures = [];
  for (const state of states) {
    for (const [before, after, expected, ignored] of [
      ['old\n', lines(801), [record('old', 'M', 801, 1)]],
      [lines(501), lines(501), []],
      [lines(501), lines(801), [record('old', 'M', 300, 0)]],
      [lines(501), lines(801), [record('old', 'M', 300, 0)], true],
    ]) {
      const { dir, base } = recreate(state, before, after, ignored);
      const changes = listChanges(dir, base);
      if (!isDeepStrictEqual([...changes], expected)) failures.push([state, ignored, changes]);
      if (before === after) {
        assert.deepEqual(brief(await check(dir, base, ['old'])), ['nothing-changed']);
        write(dir, 'empty', '');
        write(dir, 'other', 'one\ntwo');
        assert.deepEqual([...listChanges(dir, base)], [record('empty', 'A', 0, 0), record('other', 'A', 2, 0)]);
      }
    }
  }
  return !failures.length || JSON.stringify(failures);
});

await t('size-D5-replacement', 'replacement costs 802 against 800', async () => {
  const results = [];
  for (const state of states) {
    const { dir, base } = recreate(state, 'old\n', lines(801));
    const findings = await check(dir, base, ['old']);
    results.push(findings);
    if (findings.length) expectSize(findings, 802);
  }
  return results.every(f => expectSet(f, ['too-big']) === true) || JSON.stringify(results);
});

// Observe real Git calls in a child so the runner's own imports stay untouched.
function isolationFixture(fail) {
  const main = repo({ old: 'old\n', partial: 'base\n', staged: 'base\n', '.gitignore': 'excluded\n' });
  const dir = join(main.dir, '..', 'linked-' + main.dir.split(sep).at(-1));
  cleanup.push(dir);
  git(main.dir, ['worktree', 'add', '-q', '--detach', dir, main.base]);
  git(dir, ['config', 'core.splitIndex', 'true']);
  git(dir, ['config', 'diff.renames', 'false']);
  git(dir, ['config', 'diff.algorithm', 'histogram']);
  git(dir, ['config', 'core.hooksPath', join(main.dir, 'hooks')]);
  const marker = join(main.dir, 'marker');
  const hook = 'hooks/post-index-change';
  write(main.dir, hook, '#!/bin/sh\necho fired >> "' + marker + '"\n');
  chmodSync(join(main.dir, hook), 0o755);
  write(dir, 'partial', 'staged\n');
  write(dir, 'staged', 'staged\n');
  git(dir, ['add', 'partial', 'staged']);
  assert.match(readFileSync(marker, 'utf8'), /fired/);
  remove(main.dir, 'marker');
  write(dir, 'partial', 'disk\n');
  remove(dir, 'old');
  const dest = IS_WIN ? '[new]' : ':new[\n\t]';
  write(dir, dest, 'unrelated\n');
  write(dir, 'excluded', 'ignored\n');
  const temp = mkdtempSync(join(home, 'scratch-'));
  const locate = key => git(dir, ['rev-parse', '--path-format=absolute', '--git-path', key]).trim();
  const index = locate('index');
  const objects = locate('objects');
  const shared = git(dir, ['rev-parse', '--shared-index-path']).trim();
  assert.ok(shared, 'fixture requires a split index');
  git(dir, ['config', 'core.fsmonitor', join(main.dir, hook)]);
  const snapshot = () => {
    const tree = root => readdirSync(root, { recursive: true }).sort().map(name => {
      const file = join(root, name);
      const stat = statSync(file);
      return [name, stat.mode, stat.isFile() ? readFileSync(file) : null];
    });
    return {
      worktree: tree(dir), objects: tree(objects), index: readFileSync(index),
      shared: tree(dirname(index)), hooks: tree(join(main.dir, 'hooks')),
      config: readFileSync(locate('config')), cached: git(dir, ['-c', 'core.fsmonitor=false', 'diff', '--cached', '--raw', '-z']),
      marker: existsSync(marker),
    };
  };
  const before = snapshot();
  const result = observeGit(async () => {
    const calls = [];
    let wrote = false;
    let injected = false;
    Object.assign(process.env, { TMPDIR: input.temp, TEMP: input.temp, TMP: input.temp });
    for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) {
      process.env[key] = path.join(input.temp, 'foreign');
    }
    git.spawnSync = (cmd, args, options) => {
      const { GIT_INDEX_FILE: index, GIT_OBJECT_DIRECTORY: objects } = options.env;
      calls.push({ args, index, objects, paths: String(options.input ?? '').split('\0') });
      if (input.fail && wrote && args.includes('--numstat')) {
        const failed = run(cmd, args.map(arg => arg === input.base ? 'missing-commit' : arg), options);
        injected = failed.status === 128;
        return failed;
      }
      const result = run(cmd, args, options);
      if (args.includes('add') && index && result.status === 0) {
        assert.ok(index.startsWith(input.temp + path.sep) && objects.startsWith(input.temp + path.sep));
        assert.notDeepEqual(fs.readFileSync(index), fs.readFileSync(input.index));
        wrote = true;
      }
      return result;
    };
    syncBuiltinESMExports();
    const { listChanges } = await import(input.url);
    let changes, error;
    try {
      changes = listChanges(input.dir, input.base);
    } catch (err) {
      error = { message: err.message, cause: !!err.cause, isError: err instanceof Error };
    }
    assert.deepEqual(fs.readdirSync(input.temp), []);
    console.log(JSON.stringify({ calls, changes, error, wrote, injected }));
  }, { dir, base: main.base, temp, fail, index });
  assert.deepEqual(snapshot(), before);
  assert.equal(existsSync(marker), false);
  return { ...result, temp, dest };
}

await t('list-RI11-isolated-index', 'one private add and both diffs share scratch storage', () => {
  const { calls, changes, wrote, temp, dest } = isolationFixture(false);
  assert.deepEqual(changes, [
    record(dest, 'A', 1, 0), record('old', 'D', 0, 1), record('partial', 'M', 1, 1), record('staged', 'M', 1, 1),
  ]);
  if (!wrote) return 'no private add';
  const adds = calls.filter(c => c.args.includes('add'));
  assert.equal(adds.length, 1);
  const [add] = adds;
  assert.deepEqual(add.paths, [dest, '']);
  assert.ok(add.args.includes('--literal-pathspecs'));
  assert.ok(add.index.startsWith(temp + sep) && add.objects.startsWith(temp + sep));
  // Part F: every comparison runs on the private index. The listing, the applied attributes, the
  // unpaired names before and after the add, the add and its listing, then both paired diffs.
  const privateCalls = calls.filter(c => c.index === add.index);
  assert.equal(privateCalls.length, 8);
  for (const call of privateCalls) {
    assert.ok(call.args.includes('index.sparse=false'));
    assert.equal(call.objects, add.objects);
  }
  // Any other index is the scratch rules index, never the real one.
  for (const call of calls) assert.ok(!call.index || call.index.startsWith(temp + sep), call.index);
  // Starting rules, disk rules and the rules Git applies (Q6).
  assert.equal(calls.filter(c => c.args.includes('check-attr')).length, 3);
  for (const [flag, count] of [['--name-status', 3], ['--numstat', 1]]) {
    const diffs = privateCalls.filter(c => c.args.includes(flag));
    assert.equal(diffs.length, count);
  }
  return true;
});

await t('list-RI11-hook-silence', 'control hook fires and checker leaves marker clear on both paths', () => {
  isolationFixture(false);
  isolationFixture(true);
  return true;
});

await t('list-RI11-midway-cleanup', 'failure after private write preserves state and clears scratch', () => {
  const { wrote, injected, error } = isolationFixture(true);
  if (!wrote || !injected) return 'no private write or injected failure';
  return error?.isError && error.cause && /numstat|git/i.test(error.message);
});

// ── WP-R31m v2 Review fixes (F1–F4) ───────────────────────────────────────

// Runs body with a fresh global config holding `settings`, as a person's own ~/.gitconfig would.
// Q6 trusts a filter driver only from there or from system config.
async function withGlobal(settings, body) {
  const file = join(mkdtempSync(join(home, 'global-')), 'gitconfig');
  writeFileSync(file, '');
  const saved = process.env.GIT_CONFIG_GLOBAL;
  process.env.GIT_CONFIG_GLOBAL = file;
  try {
    for (const [key, value] of Object.entries(settings)) git(home, ['config', '--global', key, value]);
    return await body(file);
  } finally {
    process.env.GIT_CONFIG_GLOBAL = saved;
  }
}

const marked = (marker, command) => `echo ran >> '${marker.replace(/\\/g, '/')}'; ${command}`;
const CUT = { 'filter.cut.clean': 'head -n 1' };
const PASS = { 'filter.pass.clean': 'cat', 'filter.pass.smudge': 'cat' };

// A clean filter that keeps one line, ruled in the starting .gitattributes with its driver in
// global config: the setup Q6 trusts.
function filtered({ state = 'unstaged', deletion = false } = {}) {
  const { dir, base } = repo({ keep: 'k\n', '.gitattributes': '*.big filter=cut\n' });
  write(dir, 'new.big', lines(900));
  if (deletion) remove(dir, 'keep');
  stage(dir, state);
  return { dir, base };
}

async function filterStates(state) {
  const { listChanges } = await mod();
  return withGlobal(CUT, async () => {
    const failures = [];
    for (const deletion of [false, true]) {
      const { dir, base } = filtered({ state, deletion });
      const expected = [...(deletion ? [record('keep', 'D', 0, 1)] : []), record('new.big', 'A', 900, 0)];
      const actual = [...listChanges(dir, base)];
      if (!isDeepStrictEqual(actual, expected)) failures.push({ deletion, actual });
      else expectSize(await check(dir, base, ['**']), deletion ? 901 : 900);
    }
    return !failures.length || JSON.stringify(failures);
  });
}

await t('size-F1-filter-untracked', 'an untracked filtered file counts raw lines, with or without a deletion', () => filterStates('unstaged'));
await t('size-F1-filter-staged', 'a staged filtered file counts raw lines, with or without a deletion', () => filterStates('staged'));
await t('size-F1-filter-committed', 'a committed filtered file counts raw lines, with or without a deletion', () => filterStates('committed'));

await t('list-F1-filter-command', 'a configured filter never runs on an untracked file', async () => {
  const { listChanges } = await mod();
  const marker = join(home, 'filter-marker');
  const ran = [];
  await withGlobal({ 'filter.cut.clean': marked(marker, 'head -n 1') }, () => {
    for (const deletion of [false, true]) {
      const { dir, base } = filtered({ deletion });
      rmSync(marker, { force: true });
      listChanges(dir, base);
      if (existsSync(marker)) ran.push(deletion);
    }
  });
  rmSync(marker, { force: true });
  return !ran.length || 'filter ran with deletion=' + ran.join(',');
});

await t('list-F1-filter-recreated', 'a filtered file removed from the index and rewritten counts once', async () => {
  const { listChanges } = await mod();
  return withGlobal(CUT, () => {
    const { dir, base } = repo({ '.gitattributes': '*.big filter=cut\n', 'old.big': lines(1) });
    git(dir, ['rm', '-q', '--cached', 'old.big']);
    write(dir, 'old.big', lines(900));
    const actual = [...listChanges(dir, base)];
    return isDeepStrictEqual(actual, [record('old.big', 'M', 899, 0)]) || JSON.stringify(actual);
  });
});

await t('list-F2-sparse', 'an untracked file outside the sparse cone is counted, with a deletion', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ 'in/keep.txt': 'k\n', 'out/o.txt': 'o\n' });
  git(dir, ['sparse-checkout', 'set', '--cone', 'in']);
  write(dir, 'in/new.txt', lines(3));
  write(dir, 'out/new.txt', lines(10));
  remove(dir, 'in/keep.txt');
  const actual = [...listChanges(dir, base)];
  return isDeepStrictEqual(actual, [record('in/keep.txt', 'D', 0, 1), record('in/new.txt', 'A', 3, 0), record('out/new.txt', 'A', 10, 0)])
    || JSON.stringify(actual);
});

await t('list-G2-sparse-index', 'a sparse index preserves both additions and the real index bytes', async () => {
  const { listChanges } = await mod();
  const failures = [];
  for (const inside of [false, true]) {
    const { dir, base } = repo({ 'in/keep.txt': 'k\n', 'out/b.txt': 'b\n' });
    git(dir, ['sparse-checkout', 'set', '--cone', 'in']);
    git(dir, ['sparse-checkout', 'reapply', '--sparse-index']);
    assert.equal(git(dir, ['config', 'index.sparse']).trim(), 'true');
    remove(dir, 'in/keep.txt');
    write(dir, 'out/n.txt', lines(4));
    if (inside) write(dir, 'in/new.txt', lines(3));
    const expected = [record('in/keep.txt', 'D', 0, 1), record('out/n.txt', 'A', 4, 0)];
    if (inside) expected.splice(1, 0, record('in/new.txt', 'A', 3, 0));
    const index = join(dir, '.git', 'index');
    const before = readFileSync(index);
    try {
      const actual = [...listChanges(dir, base)];
      if (!isDeepStrictEqual(actual, expected)) failures.push({ inside, actual });
    } catch (err) {
      failures.push({ inside, error: err.cause?.message ?? err.message });
    } finally {
      assert.deepEqual(readFileSync(index), before);
    }
  }
  return !failures.length || JSON.stringify(failures);
});

async function nestedRepo(commit, deletion) {
  const { listChanges } = await mod();
  const { dir, base } = repo({ old: 'old\n' });
  git(dir, ['init', '-q', 'nested']);
  write(dir, 'nested/f.txt', 'f\n');
  if (commit) {
    git(join(dir, 'nested'), ['add', '-A']);
    git(join(dir, 'nested'), ['-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'n']);
  }
  if (deletion) remove(dir, 'old');
  return [...listChanges(dir, base)];
}

await t('list-F2-nested-no-commit', 'an untracked nested repo with no commit is listed, with a deletion', async () => {
  const actual = await nestedRepo(false, true);
  return isDeepStrictEqual(actual, [record('nested/', 'A', 0, 0), record('old', 'D', 0, 1)]) || JSON.stringify(actual);
});

await t('list-F2-nested-commit', 'an untracked nested repo with a commit is listed the same with or without a deletion', async () => {
  const plain = await nestedRepo(true, false);
  const deleted = await nestedRepo(true, true);
  return (isDeepStrictEqual(plain, [record('nested/', 'A', 0, 0)])
    && isDeepStrictEqual(deleted, [record('nested/', 'A', 0, 0), record('old', 'D', 0, 1)])) || JSON.stringify({ plain, deleted });
});

await t('list-F2-refused-name', 'names Git refuses to index are counted from disk, with a deletion', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ old: 'old\n' });
  write(dir, 'GIT~1/f.txt', lines(4));
  write(dir, '.git./f.txt', lines(4));
  write(dir, 'ok.txt', 'ok\n');
  remove(dir, 'old');
  const actual = [...listChanges(dir, base)];
  return isDeepStrictEqual(actual, [
    record('.git./f.txt', 'A', 4, 0), record('GIT~1/f.txt', 'A', 4, 0), record('ok.txt', 'A', 1, 0), record('old', 'D', 0, 1),
  ]) || JSON.stringify(actual);
}, { skipWhen: IS_WIN, skipReason: 'Windows maps these names onto .git' });

await t('list-F3-temp-inside', 'a temp folder inside the worktree falls back and leaves nothing there', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ old: 'old\n', '.gitignore': '.tmp/\n' });
  const inside = join(dir, '.tmp');
  mkdirSync(inside);
  write(dir, 'new', 'n\n');
  remove(dir, 'old');
  const saved = ['TMPDIR', 'TEMP', 'TMP'].map(key => [key, process.env[key]]);
  let actual;
  try {
    for (const [key] of saved) process.env[key] = inside;
    actual = [...listChanges(dir, base)];
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  const left = readdirSync(inside);
  return (isDeepStrictEqual(actual, [record('new', 'A', 1, 0), record('old', 'D', 0, 1)]) && !left.length) || JSON.stringify({ actual, left });
});

await t('list-F3-control-path', 'a repo path with control characters, quotes and backslashes compares privately', async () => {
  const { listChanges } = await mod();
  const failures = [];
  for (const name of ['ctl\u0001x', 'nl\nx', 'q"\\x']) {
    const parent = join(realpathSync(mkdtempSync(join(tmpdir(), 'am-change-path-'))), name);
    cleanup.push(dirname(parent));
    mkdirSync(parent);
    const { dir, base } = repo({ old: 'old\n' }, parent);
    write(dir, 'new', 'n\n');
    remove(dir, 'old');
    try {
      const actual = [...listChanges(dir, base)];
      if (!isDeepStrictEqual(actual, [record('new', 'A', 1, 0), record('old', 'D', 0, 1)])) failures.push([name, actual]);
    } catch (err) {
      failures.push([name, err.message]);
    }
  }
  return !failures.length || JSON.stringify(failures);
}, specialNames);

async function encodingRewrite(pass) {
  const { listChanges } = await mod();
  const failures = [];
  for (const state of states) {
    const { dir } = repo({ 'f.txt': lines(50) });
    const driver = pass ? 'filter=pass ' : '';
    // The rule joins the base after the file, so the stored blob keeps the 50 ASCII lines.
    write(dir, '.gitattributes', `f.txt ${driver}working-tree-encoding=UTF-16LE\n`);
    git(dir, ['add', '.gitattributes']);
    git(dir, ['commit', '-qm', 'rules']);
    const base = git(dir, ['rev-parse', 'HEAD']).trim();
    // Git needs an even byte count to interpret the ASCII rewrite as UTF-16LE.
    write(dir, 'f.txt', lines(1800, 'new').replace('new 1\n', 'new 01\n'));
    stage(dir, state);
    const actual = [...listChanges(dir, base)];
    const findings = await check(dir, base, ['f.txt']);
    if (!isDeepStrictEqual(actual, [record('f.txt', 'M', 1800, 50)]) ||
        expectSet(findings, ['too-big']) !== true || findings[0].lines !== 1850) {
      failures.push({ state, actual, findings });
    }
  }
  return !failures.length || JSON.stringify(failures);
}

await t('list-G1-encoding-filter', 'global pass-through and UTF-16LE still count 1850 raw lines', async () => {
  const { dir } = repo();
  process.env.GIT_CONFIG_GLOBAL = join(home, 'pass-config');
  try {
    for (const key of ['clean', 'smudge']) git(dir, ['config', '--global', 'filter.pass.' + key, 'cat']);
    return await encodingRewrite(true);
  } finally {
    process.env.GIT_CONFIG_GLOBAL = emptyGlobal;
  }
});

await t('size-G5-encoding-only', 'UTF-16LE alone still counts 1850 raw lines', () => encodingRewrite(false));

// ── WP-R31m v2 Q5: count stored blobs against disk bytes ────────────────────

// A Git LFS stand-in. clean stores the content by hash and keeps a three-line pointer; smudge turns
// the pointer back into the content; print is a hostile smudge that copies a given file. Each run
// is logged to `ran` in the store.
const pointerFilter = join(home, 'pointer-filter.mjs');
writeFileSync(pointerFilter, `import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [mode, store, file] = process.argv.slice(2);
const input = readFileSync(0);
appendFileSync(join(store, 'ran'), mode + '\\n');
if (mode === 'clean') {
  const oid = createHash('sha256').update(input).digest('hex');
  writeFileSync(join(store, oid), input);
  process.stdout.write('version ptr\\noid ' + oid + '\\nsize ' + input.length + '\\n');
} else if (mode === 'smudge') {
  const oid = /^oid ([0-9a-f]+)$/m.exec(input.toString())?.[1];
  process.stdout.write(oid && existsSync(join(store, oid)) ? readFileSync(join(store, oid)) : input);
} else process.stdout.write(readFileSync(file));
`);
const shellQuote = (p) => `"${p.replace(/\\/g, '/')}"`;
const pointerCommand = (...args) => [process.execPath, pointerFilter, ...args].map(shellQuote).join(' ');

// A repo whose committed file (900 lines) is stored as a pointer. `scope: 'global'` puts the
// driver in the person's own (global) config, as `git lfs install` does; 'local' puts it in the
// copy's .git/config. `smudge` replaces the smudge command.
async function withPointer({ scope = 'global', smudge, inGit = false } = {}, body) {
  const globalConfig = join(mkdtempSync(join(home, 'pointer-')), 'gitconfig');
  writeFileSync(globalConfig, '');
  const saved = process.env.GIT_CONFIG_GLOBAL;
  process.env.GIT_CONFIG_GLOBAL = globalConfig;
  try {
    const path = inGit ? 'a.dat' : 'a.big';
    const { dir } = repo({ '.gitattributes': inGit ? '*.dat filter=ptr\n' : '*.big filter=ptr\n' });
    const store = inGit ? join(dir, '.git', 'ptr') : dirname(globalConfig);
    if (inGit) mkdirSync(store);
    const where = scope === 'global' ? ['--global'] : [];
    git(dir, ['config', ...where, 'filter.ptr.clean', pointerCommand('clean', store)]);
    git(dir, ['config', ...where, 'filter.ptr.smudge', smudge?.(dir) ?? pointerCommand('smudge', store)]);
    write(dir, path, lines(900));
    commitAll(dir, 'pointer');
    const pointer = git(dir, ['cat-file', 'blob', 'HEAD:' + path]);
    assert.match(pointer, /^version ptr\noid [0-9a-f]{64}\nsize 7992\n$/);
    const base = git(dir, ['rev-parse', 'HEAD']).trim();
    rmSync(join(store, 'ran'), { force: true });
    const ran = () => (existsSync(join(store, 'ran')) ? readFileSync(join(store, 'ran'), 'utf8').split('\n').filter(Boolean) : []);
    return await body({ dir, base, ran, store, oid: pointer.split('\n')[1].slice(4) });
  } finally {
    process.env.GIT_CONFIG_GLOBAL = saved;
  }
}

await t('size-G3-pointer-store', 'S2: replacing a stored object cannot mask a rewrite', async () => {
  const { listChanges } = await mod();
  return withPointer({ inGit: true }, async ({ dir, base, store, oid, ran }) => {
    const rewrite = lines(1800, 'new');
    write(dir, 'a.dat', rewrite);
    write(store, oid, rewrite);
    const actual = [...listChanges(dir, base)];
    const findings = await check(dir, base, ['a.dat']);
    return (isDeepStrictEqual(actual, [record('a.dat', 'M', 1800, 3)]) &&
      expectSet(findings, ['too-big']) === true && findings[0].lines === 1803 && !ran().includes('smudge'))
      || JSON.stringify({ actual, findings, ran: ran() });
  });
});

function movePointer(dir, state, content) {
  if (state === 'unstaged') {
    remove(dir, 'a.big');
    write(dir, 'b.big', content);
    return;
  }
  git(dir, ['mv', 'a.big', 'b.big']);
  write(dir, 'b.big', content);
  stage(dir, state);
}

const edited = lines(900).replace('line 5\n', 'LINE 5\n') + 'extra\n';

async function pointerStates(change, expected, size) {
  const { listChanges } = await mod();
  const failures = [];
  for (const state of states) {
    await withPointer({}, async ({ dir, base }) => {
      change(dir, state);
      const actual = [...listChanges(dir, base)];
      const findings = await check(dir, base, ['a.big', 'b.big']);
      if (!isDeepStrictEqual(actual, expected(state)) || expectSet(findings, ['too-big']) !== true ||
          findings[0].lines !== size) failures.push({ state, actual, findings });
    });
  }
  return !failures.length || JSON.stringify(failures);
}

await t('list-Q3-pointer-move', 'a pure pointer move counts 903 lines in every state (Q5)', () =>
  pointerStates((dir, state) => movePointer(dir, state, lines(900)),
    () => [record('a.big', 'D', 0, 3), record('b.big', 'A', 900, 0)], 903));

await t('list-Q3-pointer-edited-move', 'an edited pointer move counts 904 lines in every state (Q5)', () =>
  pointerStates((dir, state) => movePointer(dir, state, edited),
    () => [record('a.big', 'D', 0, 3), record('b.big', 'A', 901, 0)], 904));

await t('list-Q3-pointer-edit', 'an in-place edit counts the disk file against the stored pointer (Q5)', () =>
  pointerStates((dir, state) => { write(dir, 'a.big', edited); stage(dir, state); },
    () => [record('a.big', 'M', 901, 3)], 904));

await t('list-Q3-filter-runs', 'an unstaged pointer move runs neither smudge nor clean (Q5)', async () => {
  const { listChanges } = await mod();
  return withPointer({}, ({ dir, base, ran }) => {
    movePointer(dir, 'unstaged', lines(900));
    listChanges(dir, base);
    return !ran().length || JSON.stringify(ran());
  });
});

await t('size-Q5-raw-move', 'even identical stored bytes count as a rewrite, with binary content still zero', async () => {
  const { listChanges } = await mod();
  return withGlobal(PASS, async () => {
    for (const state of states) {
      const { dir, base } = repo({ '.gitattributes': '*.big filter=pass\n', 'a.big': lines(900), 'bin.big': 'a\0b' });
      write(dir, 'bin.big', 'c\0d');
      movePointer(dir, state, lines(900));
      const actual = [...listChanges(dir, base)];
      assert.deepEqual(actual.find(e => e.path === 'bin.big'), record('bin.big', 'M', 0, 0));
      expectSize(await check(dir, base, ['*.big']), 1800);
    }
    return true;
  });
});

await t('size-Q3-local-smudge', 'a driver in local config is refused, whatever its smudge would supply (Q6)', async () => {
  const failures = [];
  for (const change of ['move', 'edit']) {
    const path = change === 'move' ? 'b.big' : 'a.big';
    // Hostile: the "base" it prints is the file on disk, so a trusted smudge would count 0 lines.
    await withPointer({ scope: 'local', smudge: (dir) => pointerCommand('print', dir, join(dir, path)) }, async ({ dir, base }) => {
      if (change === 'move') movePointer(dir, 'unstaged', lines(900) + lines(900, 'more'));
      else write(dir, 'a.big', lines(900) + lines(900, 'more'));
      const result = await expectThrow(() => check(dir, base, ['**']), /can't judge "a\.big": its filter driver "ptr" is defined in local config/);
      if (result !== true) failures.push({ change, result });
    });
  }
  return !failures.length || JSON.stringify(failures);
});

await t('size-Q3-F1-filtered-deletion', 'the F1 filter cannot pass 900 lines off as a move of a deleted filtered file', async () => {
  const failures = [];
  await withGlobal(CUT, async () => {
    for (const state of states) {
      const { dir, base } = repo({ '.gitattributes': '*.big filter=cut\n', 'old.big': lines(1) });
      remove(dir, 'old.big');
      write(dir, 'new.big', lines(900));
      stage(dir, state);
      const size = (await check(dir, base, ['**'])).find((f) => f.code === 'too-big');
      if (!(size?.lines >= 899)) failures.push({ state, lines: size?.lines });
    }
  });
  return !failures.length || JSON.stringify(failures);
});

// ── WP-R31m v2 Part F: Review round 3 (H1–H9, Q6, Q7) ──────────────────────

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const byPath = (entries) => [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
const tooBig = (findings) => findings.find((f) => f.code === 'too-big')?.lines;

await t('list-F-racy-private-index', 'a same-size edit made in the second the index was written still counts on the private index', async () => {
  const { listChanges } = await mod();
  const { dir, base } = repo({ f: 'old\n', gone: 'g\n' });
  write(dir, 'f', 'new\n');
  remove(dir, 'gone');
  write(dir, 'untracked', 'u\n');
  // The private copy is made in a later second than the real index.
  sleep(1100);
  const actual = [...listChanges(dir, base)];
  return isDeepStrictEqual(actual, [record('f', 'M', 1, 1), record('gone', 'D', 0, 1), record('untracked', 'A', 1, 0)])
    || JSON.stringify(actual);
});

// H1: a clean filter planted in .git/info/attributes and .git/config gives Git back the starting
// blob, so the edited file appears in no diff at all.
function hiddenEdit(state, { path, rule, removeCached = false }) {
  const { dir, base } = repo({ [path]: 'kept\n', ok: 'ok\n' });
  write(dir, '.git/info/attributes', rule);
  git(dir, ['config', 'filter.cut.clean', 'head -n 1']);
  if (removeCached) git(dir, ['rm', '-q', '--cached', path]);
  write(dir, path, 'kept\n' + lines(900));
  write(dir, 'ok', 'changed\n');
  stage(dir, state);
  return { dir, base };
}

await t('rule-H1-hidden-protected', 'a planted filter that hides a protected edit refuses the check in every state (Q6)', async () => {
  const failures = [];
  const path = 'workflow/config/locked.txt';
  for (const state of states) {
    for (const removeCached of [false, true]) {
      const { dir, base } = hiddenEdit(state, { path, rule: '*.txt filter=cut\n', removeCached });
      const result = await expectThrow(() => check(dir, base, ['ok']),
        /can't judge "workflow\/config\/locked\.txt": its filter attribute comes from \.git\/info\/attributes/);
      if (result !== true) failures.push({ state, removeCached, result });
    }
  }
  return !failures.length || JSON.stringify(failures);
});

await t('rule-H1-hidden-test', 'a planted filter that hides an edited test refuses the check in every state (Q6)', async () => {
  const failures = [];
  for (const state of states) {
    const { dir, base } = hiddenEdit(state, { path: 'test/old.js', rule: '*.js filter=cut\n' });
    const result = await expectThrow(() => check(dir, base, ['ok']), /can't judge "test\/old\.js": its filter attribute comes from \.git\/info\/attributes/);
    if (result !== true) failures.push({ state, result });
  }
  return !failures.length || JSON.stringify(failures);
});

await t('list-Q6-lfs-normal', 'a normal LFS setup is judged, and an untouched pointer checkout is no change, in every state', async () => {
  const { listChanges } = await mod();
  const failures = [];
  for (const state of states) {
    await withPointer({}, async ({ dir, base }) => {
      write(dir, 'src/a.mjs', 'b\n');
      write(dir, 'notes.big', lines(10));
      stage(dir, state);
      const actual = [...listChanges(dir, base)];
      const findings = await check(dir, base, ['src']);
      if (!isDeepStrictEqual(actual, [record('notes.big', 'A', 10, 0), record('src/a.mjs', 'M', 1, 1)]) ||
          expectSet(findings, ['outside-plan notes.big']) !== true) failures.push({ state, actual, findings });
    });
  }
  return !failures.length || JSON.stringify(failures);
});

// Q6: every source the decision distrusts, for a new 900-line file. The marker shows that the
// planted filter never runs before the refusal.
const q6Marker = join(home, 'q6-marker');
const RULE = '*.big filter=cut\n';
function placeDriver(where, dir) {
  const command = marked(q6Marker, 'head -n 1');
  const file = (path) => {
    git(home, ['config', '-f', path, 'filter.cut.clean', command]);
    return path;
  };
  if (where === 'local') git(dir, ['config', 'filter.cut.clean', command]);
  if (where === 'worktree') {
    git(dir, ['config', 'extensions.worktreeConfig', 'true']);
    git(dir, ['config', '--worktree', 'filter.cut.clean', command]);
  }
  if (where === 'include') git(dir, ['config', 'include.path', file(join(mkdtempSync(join(home, 'inc-')), 'cfg'))]);
  if (where === 'includeIf') git(dir, ['config', `includeIf.gitdir:${dir}/.path`, file(join(mkdtempSync(join(home, 'inc-')), 'cfg'))]);
  // A global include of a file inside the repository can be planted from inside it.
  if (where === 'global-in-repo') git(home, ['config', '--global', 'include.path', file(join(dir, '.git', 'driver.cfg'))]);
}

const q6Sources = [
  { id: 'info-attributes', setup: (dir) => write(dir, '.git/info/attributes', RULE),
    error: /can't judge "new\.big": its filter attribute comes from \.git\/info\/attributes, not from a \.gitattributes file of the starting commit/ },
  { id: 'local-attributes-file', setup: (dir) => { write(dir, '.git/rules', RULE); git(dir, ['config', 'core.attributesFile', join(dir, '.git', 'rules')]); },
    error: /can't judge "new\.big": its filter attribute comes from core\.attributesFile or the system attributes file/ },
  { id: 'global-attributes-file', setup: () => {
    const rules = join(mkdtempSync(join(home, 'attr-')), 'attributes');
    writeFileSync(rules, RULE);
    git(home, ['config', '--global', 'core.attributesFile', rules]);
  }, error: /can't judge "new\.big": its filter attribute comes from core\.attributesFile or the system attributes file/ },
  { id: 'new-rule', setup: (dir) => write(dir, '.gitattributes', RULE),
    error: /can't judge "new\.big": its filter attribute comes from a \.gitattributes rule that is not in the starting commit/ },
  { id: 'changed-rule', files: { '.gitattributes': '*.big filter=pass\n' }, setup: (dir) => write(dir, '.gitattributes', RULE),
    error: /can't judge "new\.big": its filter attribute comes from a \.gitattributes rule that is not in the starting commit/ },
  { id: 'nested-new-rule', files: { 'sub/keep': 'k\n' }, path: 'sub/new.big', setup: (dir) => write(dir, 'sub/.gitattributes', RULE),
    error: /can't judge "sub\/new\.big": its filter attribute comes from a \.gitattributes rule that is not in the starting commit/ },
  { id: 'local-driver', files: { '.gitattributes': RULE }, driver: 'local', error: /can't judge "new\.big": its filter driver "cut" is defined in local config/ },
  { id: 'worktree-driver', files: { '.gitattributes': RULE }, driver: 'worktree', error: /can't judge "new\.big": its filter driver "cut" is defined in worktree config/ },
  { id: 'include-driver', files: { '.gitattributes': RULE }, driver: 'include', error: /can't judge "new\.big": its filter driver "cut" is defined in local config/ },
  { id: 'includeIf-driver', files: { '.gitattributes': RULE }, driver: 'includeIf', error: /can't judge "new\.big": its filter driver "cut" is defined in local config/ },
  { id: 'global-include-in-repo', files: { '.gitattributes': RULE }, driver: 'global-in-repo', error: /can't judge "new\.big": its filter driver "cut" is defined in global config/ },
  { id: 'encoding-info', setup: (dir) => write(dir, '.git/info/attributes', '*.big working-tree-encoding=UTF-8\n'),
    error: /can't judge "new\.big": its working-tree-encoding attribute comes from \.git\/info\/attributes/ },
];

for (const source of q6Sources) {
  await t(`rule-Q6-${source.id}`, `a conversion from ${source.id} refuses the check in every state, before any filter runs`, async () => {
    const failures = [];
    for (const state of states) {
      await withGlobal(source.driver ? {} : { 'filter.cut.clean': marked(q6Marker, 'head -n 1') }, async () => {
        const { dir, base } = repo(source.files ?? {});
        placeDriver(source.driver, dir);
        source.setup?.(dir);
        write(dir, source.path ?? 'new.big', lines(900));
        stage(dir, state);
        rmSync(q6Marker, { force: true });
        const result = await expectThrow(() => check(dir, base, ['**']), source.error);
        if (result !== true || existsSync(q6Marker)) failures.push({ state, result, ran: existsSync(q6Marker) });
      });
    }
    rmSync(q6Marker, { force: true });
    return !failures.length || JSON.stringify(failures);
  });
}

// Q7: the old name keeps its starting rules and a new name follows the disk, whatever is staged.
async function stagingFree({ files, change, expected, size }) {
  const { listChanges } = await mod();
  return withGlobal(PASS, async () => {
    const failures = [];
    for (const state of states) {
      const { dir, base } = repo(files);
      change(dir);
      stage(dir, state);
      const actual = [...listChanges(dir, base)];
      const findings = await check(dir, base, ['**']);
      if (!isDeepStrictEqual(actual, expected) || tooBig(findings) !== size) failures.push({ state, actual, findings });
    }
    return !failures.length || JSON.stringify(failures);
  });
}

for (const rule of ['filter=pass', 'working-tree-encoding=UTF-8']) {
  await t(`list-H2-removed-rules-${rule.split('=')[0]}`, `removing a ${rule} rule keeps the old name's starting count in every state (Q7)`, () => stagingFree({
    files: { '.gitattributes': `*.dat ${rule}\n`, 'a.dat': lines(501) },
    change: (dir) => { remove(dir, 'a.dat'); write(dir, 'b.dat', lines(501)); remove(dir, '.gitattributes'); },
    expected: [record('.gitattributes', 'D', 0, 1), record('a.dat', 'D', 0, 501), record('b.dat', 'A', 501, 0)],
    size: 1003,
  }));
}

await t('list-H2-nested-rules', 'a nested rule removed, or overridden on disk, counts the same in every state (Q7)', async () => {
  const removed = await stagingFree({
    files: { 'sub/.gitattributes': '*.dat filter=pass\n', 'sub/a.dat': lines(501) },
    change: (dir) => { remove(dir, 'sub/a.dat'); remove(dir, 'sub/.gitattributes'); write(dir, 'b.dat', lines(501)); },
    expected: [record('b.dat', 'A', 501, 0), record('sub/.gitattributes', 'D', 0, 1), record('sub/a.dat', 'D', 0, 501)],
    size: 1003,
  });
  const overridden = await stagingFree({
    files: { '.gitattributes': '*.dat filter=pass\n', 'a.dat': lines(501) },
    change: (dir) => { remove(dir, 'a.dat'); write(dir, 'sub/.gitattributes', '*.dat -filter\n'); write(dir, 'sub/b.dat', lines(501)); },
    expected: [record('a.dat', 'D', 0, 501), record('sub/.gitattributes', 'A', 1, 0), record('sub/b.dat', 'A', 501, 0)],
    size: 1003,
  });
  return (removed === true && overridden === true) || JSON.stringify({ removed, overridden });
});

await t('list-H3-filtered-twin', 'a converted copy never takes the source of an ordinary move, in either name order or with an edit', async () => {
  const { listChanges } = await mod();
  return withGlobal(PASS, async () => {
    const failures = [];
    for (const rule of ['filter=pass', 'working-tree-encoding=UTF-8']) {
      for (const [dest, twin, edit] of [['z.txt', 'b.dat', false], ['b.txt', 'z.dat', false], ['z.txt', 'b.dat', true]]) {
        for (const state of states) {
          const { dir, base } = repo({ '.gitattributes': `*.dat ${rule}\n`, 'a.txt': lines(501) });
          remove(dir, 'a.txt');
          write(dir, dest, edit ? lines(500) + 'edit\n' : lines(501));
          write(dir, twin, lines(501));
          stage(dir, state);
          const actual = [...listChanges(dir, base)];
          const expected = byPath([record(dest, 'R', Number(edit), Number(edit), 'a.txt'), record(twin, 'A', 501, 0)]);
          const findings = await check(dir, base, ['**']);
          if (!isDeepStrictEqual(actual, expected) || findings.length) failures.push({ rule, dest, edit, state, actual, findings });
        }
      }
    }
    return !failures.length || JSON.stringify(failures);
  });
});

await t('size-H4-big-file-threshold', 'a small core.bigFileThreshold cannot zero a text change Git calls binary', async () => {
  const failures = [];
  for (const rule of ['-diff', 'binary', 'filter=pass -diff', 'filter=pass']) {
    await withGlobal({ ...PASS, 'core.bigFileThreshold': '1k' }, async () => {
      for (const state of states) {
        const { dir, base } = repo({ '.gitattributes': `*.txt ${rule}\n`, 'notes.txt': lines(10) });
        write(dir, 'notes.txt', lines(900, 'other'));
        stage(dir, state);
        const size = tooBig(await check(dir, base, ['**']));
        if (size !== 910) failures.push({ rule, state, size });
      }
    });
  }
  return !failures.length || JSON.stringify(failures);
});

await t('size-H4-recount-failure', 'a failed, empty or binary recount throws with its cause', () => {
  const { dir, base } = repo({ '.gitattributes': '*.txt -diff\n', 'notes.txt': lines(10) });
  write(dir, 'notes.txt', lines(900, 'other'));
  return observeGit(async () => {
    let reply;
    git.spawnSync = (cmd, args, options) => (args.includes('--no-index') ? reply : run(cmd, args, options));
    syncBuiltinESMExports();
    const { listChanges } = await import(input.url);
    for (reply of [{ status: 128, stdout: '', stderr: 'fatal: boom' }, { status: 1, stdout: '', stderr: '' },
      { status: 1, stdout: '-\t-\told => new\n', stderr: '' }]) {
      assert.throws(() => listChanges(input.dir, input.base), (e) => e instanceof Error && e.cause instanceof Error, JSON.stringify(reply));
    }
    console.log('true');
  }, { dir, base });
});

await t('list-H5-invalid-name', 'a committed name that is not valid UTF-8 is refused before anything is judged', async () => {
  const { listChanges } = await mod();
  const { dir } = repo({ '.gitattributes': '*.dat filter=pass -diff\n' });
  const oid = spawnSync('git', ['hash-object', '-w', '--stdin'], { cwd: dir, input: lines(900), encoding: 'utf8' }).stdout.trim();
  const entry = Buffer.concat([Buffer.from(`100644 ${oid}\t`), Buffer.from([0xff, 0x2e, 0x64, 0x61, 0x74, 0])]);
  const added = spawnSync('git', ['update-index', '-z', '--index-info'], { cwd: dir, input: entry });
  assert.equal(added.status, 0, String(added.stderr));
  git(dir, ['commit', '-qm', 'bytes']);
  const base = git(dir, ['rev-parse', 'HEAD']).trim();
  git(dir, ['read-tree', 'HEAD^']);
  const listed = await expectThrow(() => listChanges(dir, base), /can.t judge \\xff\.dat: the name is not valid UTF-8 \(bytes ff2e646174\)/);
  const checked = await expectThrow(() => check(dir, base, ['**']), /not valid UTF-8/);
  return (listed === true && checked === true) || JSON.stringify({ listed, checked });
});

await t('list-H6-driver-names', 'a driver named unset or unspecified is refused before it runs; real unset states still pair', async () => {
  const { listChanges } = await mod();
  const marker = join(home, 'h6-marker');
  const failures = [];
  for (const name of ['unset', 'unspecified']) {
    await withGlobal({ [`filter.${name}.clean`]: marked(marker, 'head -n 1') }, async () => {
      for (const state of states) {
        const { dir, base } = repo({ '.gitattributes': `*.dat filter=${name}\n`, old: 'old\n' });
        remove(dir, 'old');
        write(dir, 'new.dat', lines(900));
        stage(dir, state);
        rmSync(marker, { force: true });
        const result = await expectThrow(() => check(dir, base, ['**']), new RegExp(`the configured filter driver "${name}"`));
        if (result !== true || existsSync(marker)) failures.push({ name, state, result, ran: existsSync(marker) });
      }
    });
  }
  rmSync(marker, { force: true });
  for (const rule of ['-filter', '!filter']) {
    for (const state of states) {
      const { dir, base } = repo({ '.gitattributes': `*.dat ${rule}\n`, 'a.dat': lines(501) });
      remove(dir, 'a.dat');
      write(dir, 'b.dat', lines(501));
      stage(dir, state);
      const actual = [...listChanges(dir, base)];
      if (!isDeepStrictEqual(actual, [record('b.dat', 'R', 0, 0, 'a.dat')])) failures.push({ rule, state, actual });
    }
  }
  return !failures.length || JSON.stringify(failures);
});

await t('list-H7-converted-move-sides', 'each side of a converted move counts on its own, in every state', async () => {
  const { listChanges } = await mod();
  const utf16 = (text) => Buffer.from(text, 'utf16le');
  const cases = [
    // A real UTF-16 move: the stored text gives 900 removals, the disk side has NUL bytes.
    { rules: '*.dat working-tree-encoding=UTF-16LE\n', from: utf16(lines(900)), to: utf16(lines(900)),
      expected: [record('a.dat', 'D', 0, 900), record('b.dat', 'A', 0, 0)], size: 900 },
    // The converse: a binary stored side and a text disk side.
    { rules: '*.dat filter=pass\n', from: 'a\0b\n', to: lines(900), expected: [record('a.dat', 'D', 0, 0), record('b.dat', 'A', 900, 0)], size: 900 },
    // Binary on both sides.
    { rules: '*.dat filter=pass\n', from: 'a\0b\n', to: 'c\0d\n', expected: [record('a.dat', 'D', 0, 0), record('b.dat', 'A', 0, 0)] },
  ];
  return withGlobal(PASS, async () => {
    const failures = [];
    for (const [i, { rules, from, to, expected, size }] of cases.entries()) {
      for (const state of states) {
        const { dir, base } = repo({ '.gitattributes': rules, 'a.dat': from });
        remove(dir, 'a.dat');
        write(dir, 'b.dat', to);
        stage(dir, state);
        const actual = [...listChanges(dir, base)];
        const got = tooBig(await check(dir, base, ['**']));
        if (!isDeepStrictEqual(actual, expected) || got !== size) failures.push({ i, state, actual, got });
      }
    }
    return !failures.length || JSON.stringify(failures);
  });
});

await t('list-H8-filtered-restoration', 'an identical converted file taken out of the index is no change; a mode change still is', async () => {
  const { listChanges } = await mod();
  const path = 'workflow/config/locked.txt';
  return withGlobal(CUT, async () => {
    const failures = [];
    for (const mode of IS_WIN ? [false] : [false, true]) {
      for (const state of states) {
        const { dir, base } = repo({ '.gitattributes': '*.txt filter=cut\n', [path]: 'locked\n', ok: 'ok\n' });
        git(dir, ['rm', '-q', '--cached', path]);
        if (mode) chmodSync(join(dir, path), 0o755);
        write(dir, 'ok', 'changed\n');
        stage(dir, state);
        const actual = [...listChanges(dir, base)];
        const findings = await check(dir, base, ['ok']);
        const expected = [record('ok', 'M', 1, 1), ...(mode ? [record(path, 'M', 0, 0)] : [])];
        const wanted = mode ? ['outside-plan ' + path, 'protected ' + path] : [];
        if (!isDeepStrictEqual(actual, expected) || expectSet(findings, wanted) !== true) failures.push({ mode, state, actual, findings });
      }
    }
    return !failures.length || JSON.stringify(failures);
  });
});

await t('size-H9-generated-sides', 'a converted move charges removals to the old name and additions to the new one', async () => {
  return withGlobal(PASS, async () => {
    const failures = [];
    for (const [from, to, count] of [['a.dat', 'gen/b.dat', 900], ['gen/a.dat', 'b.dat', 501]]) {
      for (const state of states) {
        const { dir, base } = repo({
          ...PROFILE('  generated_outputs:\n    - path: gen\n'),
          'standards.yml': 'override:\n  CORE-REVIEW-001: { fail_lines: 400 }\n',
          '.gitattributes': '*.dat filter=pass\n', [from]: lines(count),
        });
        remove(dir, from);
        write(dir, to, lines(count));
        stage(dir, state);
        const size = tooBig(await check(dir, base, ['**']));
        if (size !== count) failures.push({ from, to, state, size });
      }
    }
    return !failures.length || JSON.stringify(failures);
  });
});

// ── WP-R31m v2 Part G: Review round 4 (J1–J6, Q10) ──────────────────────────

// J1: a replace ref swaps the starting commit for another one, hiding every edit from every diff.
const J1_PLAN = ['src/**'];
const J1_WANT = ['outside-plan workflow/config/locked.yaml', 'protected workflow/config/locked.yaml', 'too-big'];

function protectedAndBig(extra = {}) {
  const { dir, base } = repo({ 'workflow/config/locked.yaml': 'k: 1\n', ...extra });
  write(dir, 'workflow/config/locked.yaml', 'k: 2\n');
  write(dir, 'src/a.mjs', lines(1500));
  return { dir, base };
}

await t('rule-J1-replace-base', 'a replace ref on the starting commit hides nothing, in every state', async () => {
  const failures = [];
  for (const state of states) {
    const { dir, base } = protectedAndBig();
    stage(dir, state);
    // A fake commit holding exactly what is on disk, then `git replace base fake`.
    const env = { ...process.env, GIT_INDEX_FILE: join(mkdtempSync(join(home, 'idx-')), 'index') };
    git(dir, ['add', '-A'], { env });
    const tree = git(dir, ['write-tree'], { env }).trim();
    const fake = git(dir, ['commit-tree', tree, '-m', 'fake']).trim();
    git(dir, ['replace', base, fake]);
    const findings = await check(dir, base, J1_PLAN).catch((err) => [{ code: 'threw ' + err.message }]);
    const got = expectSet(findings, J1_WANT);
    if (got !== true) failures.push({ state, got });
  }
  return !failures.length || JSON.stringify(failures);
});

// J2: core.worktree in repo-local config moves the folder Git reports as the top.
function redirect(dir, base, scope) {
  const pristine = join(dirname(dir), `${dir.split(sep).pop()}-pristine`);
  cleanup.push(pristine);
  write(pristine, 'workflow/config/locked.yaml', 'k: 1\n');
  write(pristine, 'src/a.mjs', 'a\n');
  write(pristine, '.git', `gitdir: ${join(dir, '.git')}\n`);
  if (scope === 'worktree') {
    git(dir, ['config', 'extensions.worktreeConfig', 'true']);
    git(dir, ['config', '--worktree', 'core.worktree', pristine]);
  } else git(dir, ['config', 'core.worktree', pristine]);
  return pristine;
}

for (const scope of ['local', 'worktree']) {
  await t(`rule-J2-core-worktree-${scope}`, `core.worktree in ${scope} config refuses the check in every state, naming the setting and its source`, async () => {
    const { listChanges } = await mod();
    const failures = [];
    const source = scope === 'local' ? 'local config \\(file:\\.git\\/config\\)' : 'worktree config \\(file:\\.git\\/config\\.worktree\\)';
    for (const state of states) {
      const { dir, base } = protectedAndBig();
      stage(dir, state);
      redirect(dir, base, scope);
      const checked = await expectThrow(() => check(dir, base, J1_PLAN), new RegExp(`can't judge .*core\\.worktree is set in ${source}`));
      const listed = await expectThrow(() => listChanges(dir, base), new RegExp(`core\\.worktree is set in ${source}`));
      if (checked !== true || listed !== true) failures.push({ state, checked, listed });
    }
    return !failures.length || JSON.stringify(failures);
  });
}

await t('list-J2-normal-worktrees', 'a core.worktree naming the real folder, and a linked worktree under a planted main repo, are still judged', async () => {
  const { listChanges } = await mod();
  const failures = [];
  const self = repo({ 'workflow/config/locked.yaml': 'k: 1\n' });
  write(self.dir, 'src/a.mjs', 'b\n');
  git(self.dir, ['config', 'core.worktree', self.dir]);
  const own = [...listChanges(self.dir, self.base)];
  if (!isDeepStrictEqual(own, [record('src/a.mjs', 'M', 1, 1)])) failures.push({ own });

  const main = repo({ 'workflow/config/locked.yaml': 'k: 1\n' });
  const linked = join(dirname(main.dir), `${main.dir.split(sep).pop()}-linked`);
  cleanup.push(linked);
  git(main.dir, ['worktree', 'add', '-q', linked]);
  redirect(main.dir, main.base, 'local');
  write(linked, 'src/a.mjs', 'c\n');
  const inLinked = [...listChanges(linked, main.base)];
  if (!isDeepStrictEqual(inLinked, [record('src/a.mjs', 'M', 1, 1)])) failures.push({ inLinked });
  return !failures.length || JSON.stringify(failures);
});

// J3: converted moves used to be excluded one pathspec at a time, which overflows the command line.
const manyMoves = { skipWhen: IS_WIN, skipReason: 'the 200-character folder names exceed the Windows path limit' };

await t('list-J3-many-converted-moves', '6,000 converted files moved to another folder are all judged, in the unstaged and staged states', async () => {
  const { listChanges } = await mod();
  const oldDir = 'o'.repeat(200);
  const newDir = 'n'.repeat(200);
  const names = Array.from({ length: 6000 }, (_, i) => `f${String(i).padStart(4, '0')}.bin`);
  const failures = [];
  for (const state of ['unstaged', 'staged']) {
    const files = { '.gitattributes': '*.bin working-tree-encoding=UTF-8\n' };
    for (const name of names) files[`${oldDir}/${name}`] = 'x\n';
    const { dir, base } = repo(files);
    rmSync(join(dir, oldDir), { recursive: true });
    for (const name of names) write(dir, `${newDir}/${name}`, 'x\n');
    stage(dir, state);
    const actual = [...listChanges(dir, base)];
    const removed = actual.filter((e) => e.status === 'D' && e.path.startsWith(oldDir) && e.added === 0 && e.removed === 1).length;
    const added = actual.filter((e) => e.status === 'A' && e.path.startsWith(newDir) && e.added === 1 && e.removed === 0).length;
    if (actual.length !== 12000 || removed !== 6000 || added !== 6000) failures.push({ state, total: actual.length, removed, added });
  }
  return !failures.length || JSON.stringify(failures);
}, manyMoves);

// J4: the lookup repo must agree with the checked one on case, and a refusal must not guess its source.
await t('list-J4-ignorecase-mismatch', 'a core.ignorecase unlike the temporary repo\'s is judged, in every state', async () => {
  const { listChanges } = await mod();
  const failures = [];
  const probe = repo();
  const fsIgnoresCase = spawnSync('git', ['config', '--type=bool', '--get', 'core.ignorecase'], { cwd: probe.dir, encoding: 'utf8' }).stdout.trim() === 'true';
  await withGlobal(PASS, async () => {
    for (const state of states) {
      const { dir, base } = repo({ '.gitattributes': '*.TXT filter=pass\n', 'a.txt': lines(3) });
      git(dir, ['config', 'core.ignorecase', fsIgnoresCase ? 'false' : 'true']);
      write(dir, 'b.txt', lines(5));
      stage(dir, state);
      const actual = await Promise.resolve().then(() => [...listChanges(dir, base)]).catch((err) => String(err.message));
      if (!isDeepStrictEqual(actual, [record('b.txt', 'A', 5, 0)])) failures.push({ state, actual });
    }
  });
  return !failures.length || JSON.stringify(failures);
});

await t('rule-J4-attr-tree-source', 'a planted attr.tree is named as such, and .git/info/attributes is not blamed for it', async () => {
  const failures = [];
  await withGlobal(CUT, async () => {
    for (const state of states) {
      const { dir, base } = repo();
      const env = { ...process.env, GIT_INDEX_FILE: join(mkdtempSync(join(home, 'idx-')), 'index') };
      const planted = spawnSync('git', ['hash-object', '-w', '--stdin'], { cwd: dir, input: RULE, encoding: 'utf8' }).stdout.trim();
      git(dir, ['update-index', '--add', '--cacheinfo', `100644,${planted},.gitattributes`], { env });
      const tree = git(dir, ['write-tree'], { env }).trim();
      git(dir, ['config', 'attr.tree', tree]);
      write(dir, 'new.big', lines(900));
      stage(dir, state);
      const result = await expectThrow(() => check(dir, base, ['**']), /can't judge "new\.big": its filter attribute comes from the attr\.tree setting, not from/);
      if (result !== true) failures.push({ state, result });
    }
  });
  return !failures.length || JSON.stringify(failures);
});

// J5: a name that is not valid UTF-8 refuses only when it is part of the change or can be converted.
async function withBadName({ rules = '', skip = true } = {}, body) {
  const { dir } = repo(rules ? { '.gitattributes': rules } : {});
  const oid = spawnSync('git', ['hash-object', '-w', '--stdin'], { cwd: dir, input: lines(3), encoding: 'utf8' }).stdout.trim();
  const name = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x2e, 0x74, 0x78, 0x74, 0]);
  const added = spawnSync('git', ['update-index', '-z', '--index-info'], { cwd: dir, input: Buffer.concat([Buffer.from(`100644 ${oid}\t`), name]) });
  assert.equal(added.status, 0, String(added.stderr));
  git(dir, ['commit', '-qm', 'bytes']);
  if (skip) {
    const flagged = spawnSync('git', ['update-index', '--skip-worktree', '-z', '--stdin'], { cwd: dir, input: name });
    assert.equal(flagged.status, 0, String(flagged.stderr));
  }
  return body({ dir, base: git(dir, ['rev-parse', 'HEAD']).trim() });
}

await t('list-J5-untouched-invalid-name', 'an untouched name that is not valid UTF-8 does not refuse the check, in every state', async () => {
  const { listChanges } = await mod();
  const failures = [];
  for (const state of states) {
    await withBadName({}, async ({ dir, base }) => {
      write(dir, 'src/a.mjs', 'b\n');
      stage(dir, state);
      const actual = await Promise.resolve().then(() => [...listChanges(dir, base)]).catch((err) => String(err.message));
      const findings = await check(dir, base, ['src/**']).catch((err) => String(err.message));
      if (!isDeepStrictEqual(actual, [record('src/a.mjs', 'M', 1, 1)]) || !isDeepStrictEqual(findings, [])) failures.push({ state, actual, findings });
    });
  }
  return !failures.length || JSON.stringify(failures);
});

await t('list-J5-invalid-name-converted', 'an untouched name that is not valid UTF-8 with a conversion attribute is refused, in every state', async () => {
  const failures = [];
  await withGlobal(PASS, async () => {
    for (const state of states) {
      await withBadName({ rules: '*.txt filter=pass\n' }, async ({ dir, base }) => {
        write(dir, 'src/a.mjs', 'b\n');
        stage(dir, state);
        const result = await expectThrow(() => check(dir, base, ['src/**']),
          /can't judge caf\\xe9\.txt: the name is not valid UTF-8 \(bytes 636166e92e747874\) and a conversion attribute applies to it/);
        if (result !== true) failures.push({ state, result });
      });
    }
  });
  return !failures.length || JSON.stringify(failures);
});

await t('list-J5-invalid-name-in-diff', 'a name that is not valid UTF-8 in the diff is still refused before anything is judged', async () => {
  const failures = [];
  for (const state of states) {
    await withBadName({ skip: false }, async ({ dir, base }) => {
      git(dir, ['read-tree', 'HEAD^']);
      stage(dir, state);
      const result = await expectThrow(() => check(dir, base, ['**']), /can't judge caf\\xe9\.txt: the name is not valid UTF-8 \(bytes 636166e92e747874\)/);
      if (result !== true) failures.push({ state, result });
    });
  }
  return !failures.length || JSON.stringify(failures);
});

// macOS and Windows refuse such a name on disk, so a git that adds one to the `ls-files --others`
// listings stands in for the file. Everything after the listing is real Git.
function withBadListing(list, body) {
  const real = spawnSync('which', ['git'], { encoding: 'utf8' }).stdout.trim();
  const shim = join(mkdtempSync(join(home, 'shim-')), 'git');
  writeFileSync(shim, `#!${process.execPath}
const args = process.argv.slice(2);
const r = require('node:child_process').spawnSync(${JSON.stringify(real)}, args, { stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 1 << 30 });
const listing = args.includes('ls-files') && args.includes('--others') && args.includes('--ignored') === (process.env.SHIM_LIST === 'ignored');
process.stdout.write(listing ? Buffer.concat([r.stdout, Buffer.from(process.env.SHIM_NAME, 'hex'), Buffer.alloc(1)]) : r.stdout);
process.exit(r.status ?? 1);
`);
  chmodSync(shim, 0o755);
  const saved = { ...process.env };
  process.env.PATH = `${dirname(shim)}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}`;
  process.env.SHIM_LIST = list;
  process.env.SHIM_NAME = Buffer.from('src/b').toString('hex') + 'e92e6a73';
  try { return body(); } finally {
    process.env.PATH = saved.PATH;
    delete process.env.SHIM_LIST;
    delete process.env.SHIM_NAME;
  }
}

await t('list-J5-disk-names', 'an untracked or unhidden name that is not valid UTF-8 refuses; one hidden by the starting .gitignore does not', async () => {
  const { listChanges } = await mod();
  const failures = [];
  const outcome = (files, list) => {
    const { dir, base } = repo(files);
    write(dir, 'src/a.mjs', 'b\n');
    return withBadListing(list, () => { try { return [...listChanges(dir, base)]; } catch (err) { return String(err.message); } });
  };
  const refusal = /^checkChange: can't judge src\/b\\xe9\.js: the name is not valid UTF-8 \(bytes 7372632f62e92e6a73\)$/;
  for (const [label, got, wanted] of [
    ['untracked', outcome({}, 'untracked'), refusal],
    ['ignored by no starting rule', outcome({}, 'ignored'), refusal],
    ['ignored by a starting rule', outcome({ '.gitignore': '*.js\n' }, 'ignored'), [record('src/a.mjs', 'M', 1, 1)]],
  ]) {
    if (!(wanted instanceof RegExp ? wanted.test(got) : isDeepStrictEqual(got, wanted))) failures.push({ label, got });
  }
  return !failures.length || JSON.stringify(failures);
}, { skipWhen: IS_WIN, skipReason: 'the stand-in git is a script with a shebang' });

// J6: GIT_ATTR_SOURCE in the person's environment must not reach the lookups.
await t('env-J6-attr-source', 'GIT_ATTR_SOURCE in the environment does not stop the check, in every state', async () => {
  const { listChanges } = await mod();
  const failures = [];
  const saved = process.env.GIT_ATTR_SOURCE;
  for (const state of states) {
    const { dir, base } = repo();
    write(dir, 'src/a.mjs', 'b\n');
    stage(dir, state);
    process.env.GIT_ATTR_SOURCE = 'HEAD';
    try {
      const actual = await Promise.resolve().then(() => [...listChanges(dir, base)]).catch((err) => String(err.message));
      if (!isDeepStrictEqual(actual, [record('src/a.mjs', 'M', 1, 1)])) failures.push({ state, actual });
    } finally {
      if (saved === undefined) delete process.env.GIT_ATTR_SOURCE;
      else process.env.GIT_ATTR_SOURCE = saved;
    }
  }
  return !failures.length || JSON.stringify(failures);
});

// Q10: a driver repeated in local config is trusted only when it is exactly a trusted global one.
async function localCopy(extra, body) {
  return withPointer({}, async ({ dir, base }) => {
    const copy = (key) => git(dir, ['config', '--global', '--get', key]).replace(/\n$/, '');
    const settings = { 'filter.ptr.clean': copy('filter.ptr.clean'), 'filter.ptr.smudge': copy('filter.ptr.smudge') };
    for (const [key, value] of Object.entries(extra(settings))) {
      if (value === null) delete settings[key];
      else settings[key] = value;
    }
    for (const [key, value] of Object.entries(settings)) git(dir, ['config', key, value]);
    write(dir, 'a.big', edited);
    return body({ dir, base });
  });
}

await t('rule-Q10-identical-local-copy', 'a local copy of a trusted global driver, key for key, is judged', async () => {
  const { listChanges } = await mod();
  return localCopy(() => ({}), async ({ dir, base }) => {
    const actual = await Promise.resolve().then(() => [...listChanges(dir, base)]).catch((err) => String(err.message));
    const findings = await check(dir, base, ['a.big']).catch((err) => [{ code: String(err.message) }]);
    return (isDeepStrictEqual(actual, [record('a.big', 'M', 901, 3)]) && tooBig(findings) === 904) || JSON.stringify({ actual, findings });
  });
});

for (const [id, change] of [
  ['one-value-differs', (s) => ({ 'filter.ptr.smudge': s['filter.ptr.smudge'] + ' ' })],
  ['extra-key', () => ({ 'filter.ptr.required': 'true' })],
  ['missing-key', () => ({ 'filter.ptr.smudge': null })],
]) {
  await t(`rule-Q10-local-copy-${id}`, `a local copy with ${id.replace(/-/g, ' ')} is refused as defined in local config`, async () => {
    return localCopy(change, async ({ dir, base }) => expectThrow(() => check(dir, base, ['a.big']),
      /can't judge "a\.big": its filter driver "ptr" is defined in local config \(file:\.git\/config\), not in global or system config/));
  });
}

// ── Clean-up and totals ────────────────────────────────────────────────────

for (const dir of cleanup) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best-effort cleanup */ }
}

console.log(`\n${passed}/${passed + failed} change checks passed${skipped ? `, ${skipped} skipped on this system` : ''}`);
if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
