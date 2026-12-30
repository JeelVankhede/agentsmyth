// checkChange: says, from git and the files on disk alone, whether a package's change stayed inside
// its plan, left protected files and old tests alone, and kept to the size limit (WP-R31m).
//
// Nothing here reads what an agent wrote about its own work. The inputs are the commit the package
// started from, the files on disk, repo-profile.yaml, standards.yml and the plan's `files`.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { commandEnv } from './command.mjs';
import { resolveRoots } from './config.mjs';
import { parseYaml } from './yaml.mjs';

const PROFILE_REL = 'workflow/config/repo-profile.yaml';
const STANDARDS_REL = 'standards.yml';
export const DEFAULT_LIMIT = 800;

// ── Patterns ───────────────────────────────────────────────────────────────

// `*` matches within one folder, `**` any depth including none, `?` one character other than `/`,
// and every other character is literal. An entry matches the path itself and everything under it,
// so `docs` and `docs/` both cover `docs/a.md` (brief A6).
const compiled = new Map();

function toRegex(pattern) {
  let src = '';
  const p = pattern.replace(/\/+$/, '');
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '*' && p[i + 1] === '*') {
      if (p[i + 2] === '/') {
        src += '(?:.*/)?';
        i += 2;
      } else {
        src += '.*';
        i += 1;
      }
    } else if (c === '*') {
      src += '[^/]*';
    } else if (c === '?') {
      src += '[^/]';
    } else {
      src += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${src}(?:/.*)?$`, 's');
}

export function matchPath(pattern, path) {
  let re = compiled.get(pattern);
  if (!re) {
    re = toRegex(pattern);
    compiled.set(pattern, re);
  }
  return re.test(path);
}

// ── Test files ─────────────────────────────────────────────────────────────

const TEST_FOLDERS = new Set(['test', 'tests', 'spec', '__tests__']);
const TEST_NAMES = [/^[^/]+\.test\.[^/]+$/, /^[^/]+\.spec\.[^/]+$/, /^[^/]+_test\.[^/]+$/, /^test_[^/]*\.py$/];

// Under paths.test_roots when that is set; otherwise the usual test folders and names (R6).
export function isTestFile(path, testRoots = []) {
  if (testRoots.length > 0) return testRoots.some((root) => matchPath(root, path));
  const parts = path.split('/');
  const name = parts.pop();
  return parts.some((folder) => TEST_FOLDERS.has(folder)) || TEST_NAMES.some((re) => re.test(name));
}

// ── Settings ───────────────────────────────────────────────────────────────

const isMapping = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function readYamlFile(path, rel) {
  if (!existsSync(path)) return undefined;
  try {
    return parseYaml(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(`${rel} is not valid YAML: ${err.message}`);
  }
}

function listOf(paths, key, field) {
  const value = paths?.[key];
  if (value === undefined || value === null) return [];
  const where = `"paths.${key}"`;
  if (!Array.isArray(value)) throw new Error(`${PROFILE_REL}: ${where} must be a list`);
  return value.map((item, i) => {
    if (field === undefined) {
      if (typeof item !== 'string') throw new Error(`${PROFILE_REL}: ${where} must be a list of text`);
      return item;
    }
    if (!isMapping(item) || typeof item[field] !== 'string') {
      throw new Error(`${PROFILE_REL}: "paths.${key}[${i}].${field}" must be text`);
    }
    return item[field];
  });
}

function failLines(override, id) {
  const value = isMapping(override?.[id]) ? override[id].fail_lines : undefined;
  if (value === undefined) return undefined;
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${STANDARDS_REL}: "override.${id}.fail_lines" must be a whole number above 0`);
  }
  return value;
}

// Reads only the keys this needs, and checks each one's shape. A missing file means empty lists and
// the default limit (brief RI6).
export function readSettings(dir) {
  const { gitRoot } = resolveRoots(dir);
  const { configRoot } = resolveRoots(gitRoot);
  const profile = readYamlFile(join(configRoot, PROFILE_REL), PROFILE_REL);
  const paths = profile?.paths;
  if (paths !== undefined && paths !== null && !isMapping(paths)) throw new Error(`${PROFILE_REL}: "paths" must be a mapping`);

  const standards = readYamlFile(join(gitRoot, STANDARDS_REL), STANDARDS_REL);
  const override = standards?.override;
  // house-rules reads the old ID RC-001 as the same rule; the current ID wins when both are set.
  const limit = failLines(override, 'CORE-REVIEW-001') ?? failLines(override, 'RC-001') ?? DEFAULT_LIMIT;

  return {
    protectedPatterns: listOf(paths, 'protected', 'pattern'),
    generated: listOf(paths, 'generated_outputs', 'path'),
    testRoots: listOf(paths, 'test_roots'),
    limit,
  };
}

// ── What changed ───────────────────────────────────────────────────────────

const MAX_BUFFER = 1024 * 1024 * 1024;
const BINARY_PROBE = 8000;

// git without the variables it exports to hooks (GIT_DIR, GIT_INDEX_FILE…), so a hook can't point
// the check at another repo (brief RI4).
function gitEnv() {
  return commandEnv(process.env, {});
}

function git(cwd, args, { input, allowFail = false, env = gitEnv() } = {}) {
  // Even a read can refresh the live index or run a configured filesystem monitor.
  const safe = ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null',
    '-c', 'core.splitIndex=false'];
  const r = spawnSync('git', [...safe, ...args], { cwd, env, input, maxBuffer: MAX_BUFFER });
  if (r.error) throw new Error(`checkChange: git could not start: ${r.error.message}`);
  if (r.status !== 0 && !allowFail) throw new Error(`checkChange: git ${args[0]} failed: ${String(r.stderr).trim()}`);
  return r;
}

// The fixed options for every diff: raw names, no colour, no external diff or text conversion, one
// diff algorithm (others count different lines), submodules always seen, and renames found the same
// way whatever the person's config says (brief RI1). -l1000 is Git's own default rename limit: it pins
// diff.renameLimit and keeps the pairing cost bounded (Review F4).
const DIFF = ['-c', 'diff.renames=true', 'diff', '-z', '--no-color', '--no-ext-diff', '--no-textconv', '--diff-algorithm=myers', '--ignore-submodules=none', '-M', '-l1000'];

// Scratch files never go inside the checked worktree. When the temp folder is there, use the
// system's own one instead (Review F3).
function scratchParent(top) {
  const fallback = process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'Temp') : '/tmp';
  for (const dir of [tmpdir(), fallback]) {
    let real;
    try { real = realpathSync(dir); } catch { continue; }
    const rel = relative(top, real);
    if (isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep)) return real;
  }
  throw new Error('temporary directory is inside the checked worktree');
}

// Git unquotes an alternate with C escapes. JSON's \u form isn't one (Review F3).
const cQuote = (path) => '"' + path.replace(/[\\"\x00-\x1f\x7f]/g,
  (c) => '\\' + (c === '\\' || c === '"' ? c : c.charCodeAt(0).toString(8).padStart(3, '0'))) + '"';

// Intent-to-add writes both an index and an empty blob. Keep both private, even for
// a linked worktree where the index and object store live in different directories.
function compareWithAdditions(top, base, paths) {
  const locate = key => git(top, ['rev-parse', '--path-format=absolute', '--git-path', key])
    .stdout.toString('utf8').replace(/\n$/, '');
  const scratch = mkdtempSync(join(scratchParent(top), 'agentsmyth-change-'));
  try {
    const index = join(scratch, 'index');
    const objects = join(scratch, 'objects');
    copyFileSync(locate('index'), index);
    mkdirSync(objects);
    const env = {
      ...gitEnv(),
      GIT_INDEX_FILE: index,
      GIT_OBJECT_DIRECTORY: objects,
      // Quoted, so the list separator and control characters stay part of the path.
      GIT_ALTERNATE_OBJECT_DIRECTORIES: cQuote(locate('objects')),
    };
    // Outside the sparse cone too. A name Git refuses to index is skipped here and then
    // missed from the private index, so it is counted from disk (Review F2).
    const add = git(top, ['--literal-pathspecs', 'add', '-N', '-f', '--sparse', '--ignore-errors',
      '--pathspec-from-file=-', '--pathspec-file-nul'], { env, input: paths.join('\0') + '\0', allowFail: true });
    if (add.status !== 0 && add.status !== 1) throw new Error(`checkChange: git add failed: ${String(add.stderr).trim()}`);
    const indexed = new Set(split0(git(top, ['ls-files', '-z'], { env }).stdout));
    return { ...diffStreams(top, base, env), indexed };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function diffStreams(top, base, env) {
  const diff = flag => git(top, [...DIFF, flag, base, '--'], { env }).stdout;
  return { names: diff('--name-status'), stats: diff('--numstat') };
}

function compare(top, base, candidates, filtered) {
  try {
    // Folders (a nested repo) and filtered files stay out of the batch: they are counted from
    // disk, and Git never runs a configured filter on a file that was never tracked (Review F1, F2).
    const batch = candidates.filter((p) => !p.endsWith('/') && !filtered.has(p));
    // Look for sources before pairing. Even a staged rename may have another,
    // better destination among the eligible files on disk.
    if (batch.length) {
      const deleted = git(top, [...DIFF, '--no-renames', '--diff-filter=D', '--name-only', base, '--']);
      // A path in the private index was examined, even an identical restoration that
      // appears in neither stream. Only the others need a disk count.
      if (deleted.stdout.length) {
        const { names, stats, indexed } = compareWithAdditions(top, base, batch);
        return { names, stats, remaining: candidates.filter((p) => !indexed.has(p)) };
      }
    }
    return { ...diffStreams(top, base), remaining: candidates };
  } catch (cause) {
    throw new Error(`checkChange: Git comparison failed: ${cause.message}`, { cause });
  }
}

const hasNul = (buf) => buf.subarray(0, BINARY_PROBE).includes(0);

// Lines as git counts them: a last line without a newline counts.
function countLines(buf) {
  if (buf.length === 0) return 0;
  let n = 0;
  for (const byte of buf) if (byte === 10) n++;
  return buf[buf.length - 1] === 10 ? n : n + 1;
}

function readDisk(top, path) {
  const full = join(top, path);
  try {
    const st = lstatSync(full);
    if (st.isSymbolicLink()) return Buffer.from(readlinkSync(full));
    if (!st.isFile()) return Buffer.alloc(0);
    return readFileSync(full);
  } catch {
    return Buffer.alloc(0);
  }
}

function readBase(top, base, path) {
  const r = git(top, ['cat-file', 'blob', `${base}:${path}`], { allowFail: true });
  return r.status === 0 ? r.stdout : Buffer.alloc(0);
}

// git called the file binary. If neither side has a NUL byte, an attribute such as `-diff` hid a
// text change, so count it again on copies outside the repo where no attribute can apply (RI3).
function recount(top, oldBuf, newBuf) {
  if (hasNul(oldBuf) || hasNul(newBuf)) return { added: 0, removed: 0 };
  const tmp = mkdtempSync(join(scratchParent(top), 'agentsmyth-change-'));
  try {
    writeFileSync(join(tmp, 'old'), oldBuf);
    writeFileSync(join(tmp, 'new'), newBuf);
    writeFileSync(join(tmp, 'attributes'), '');
    const r = spawnSync('git', ['-c', `core.attributesFile=${join(tmp, 'attributes')}`, 'diff', '--no-index', '--numstat', '--no-color', '--no-ext-diff', '--no-textconv', '--diff-algorithm=myers', 'old', 'new'], {
      cwd: tmp, env: { ...gitEnv(), GIT_ATTR_NOSYSTEM: '1' }, encoding: 'utf8', maxBuffer: MAX_BUFFER,
    });
    const [added, removed] = String(r.stdout).split('\t');
    return { added: Number(added) || 0, removed: Number(removed) || 0 };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const split0 = (buf) => buf.toString('utf8').split('\0');

// Paths whose `filter` attribute names a driver, mapped to that driver. Git counts what the filter
// stores, so these are counted again from the bytes on disk (Review F1, Q1).
function filteredPaths(top, paths, found = new Map()) {
  if (!paths.length) return found;
  const out = split0(git(top, ['check-attr', '-z', '--stdin', 'filter'], { input: paths.join('\0') + '\0' }).stdout);
  for (let i = 0; i + 2 < out.length; i += 3) {
    if (!['unspecified', 'unset', 'set'].includes(out[i + 2])) found.set(out[i], out[i + 2]);
  }
  return found;
}

// The base side of a filtered path. A pointer filter such as Git LFS stores a pointer, so the real
// base is what checkout writes: the stored bytes through the driver's smudge. That runs a configured
// command, and a smudge can print anything, so it is trusted only when every smudge and process
// setting of the driver is the person's own (global or system config), as with ignore rules (Q8).
// Otherwise the base stays the stored bytes, so a driver the copy itself configured hides no line (Q3).
function baseReader(top, base, filtered) {
  const trust = new Map();
  const read = new Map();
  const trusted = (driver) => {
    if (!trust.has(driver)) {
      const scopes = ['smudge', 'process'].flatMap((key) => git(top, ['config', '--show-scope', '--get-all', `filter.${driver}.${key}`], { allowFail: true })
        .stdout.toString('utf8').split('\n').filter(Boolean).map((line) => line.split('\t')[0]));
      trust.set(driver, scopes.length > 0 && scopes.every((scope) => scope === 'global' || scope === 'system'));
    }
    return trust.get(driver);
  };
  return (path) => {
    if (!read.has(path)) {
      const driver = filtered.get(path);
      const smudged = driver && trusted(driver) ? git(top, ['cat-file', '--filters', `${base}:${path}`], { allowFail: true }) : null;
      read.set(path, smudged?.status === 0 ? smudged.stdout : readBase(top, base, path));
    }
    return read.get(path);
  };
}

// Moves of filtered files, paired again on real content: each deleted filtered file's base side
// against each added filtered file on disk, in a scratch folder where no attribute applies. Git
// pairs these on what the filter stores, so it misses an edited move, and it never sees an unstaged
// one, since those files stay out of the private batch (Q3). Returns the paths it paired.
function pairFilteredMoves(top, entries, filtered, baseOf) {
  const gone = [...entries.values()].filter((e) => e.status === 'D' && filtered.has(e.path));
  const added = [...entries.values()].filter((e) => e.status === 'A' && filtered.has(e.path) && isFile(top, e.path));
  const paired = new Set();
  if (!gone.length || !added.length) return paired;
  const tmp = mkdtempSync(join(scratchParent(top), 'agentsmyth-change-'));
  try {
    mkdirSync(join(tmp, 'old'));
    mkdirSync(join(tmp, 'new'));
    // Distinct names, so only rename detection can pair two files.
    gone.forEach((e, i) => writeFileSync(join(tmp, 'old', `d${i}`), baseOf(e.path)));
    added.forEach((e, i) => writeFileSync(join(tmp, 'new', `a${i}`), readDisk(top, e.path)));
    writeFileSync(join(tmp, 'attributes'), '');
    const r = git(tmp, ['-c', `core.attributesFile=${join(tmp, 'attributes')}`, ...DIFF, '--no-index', '--numstat', 'old', 'new'],
      { env: { ...gitEnv(), GIT_ATTR_NOSYSTEM: '1' }, allowFail: true });
    if (r.status !== 0 && r.status !== 1) throw new Error(`checkChange: git diff failed: ${String(r.stderr).trim()}`);
    const out = split0(r.stdout);
    // Every entry is a pair. An unpaired file has /dev/null on its other side, which names no index.
    const index = (name, folder) => Number(new RegExp(`^${folder}(\\d+)$`).exec(name.replace(/\\/g, '/'))?.[1]);
    for (let i = 0; i < out.length; i++) {
      const header = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(out[i]);
      if (!header || header[3]) continue;
      const from = gone[index(out[++i], 'old/d')];
      const to = added[index(out[++i], 'new/a')];
      if (!from || !to) continue;
      entries.delete(from.path);
      Object.assign(to, { status: 'R', from: from.path, added: Number(header[1]) || 0, removed: Number(header[2]) || 0 });
      paired.add(to.path);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return paired;
}

const isFile = (top, path) => {
  try { return lstatSync(join(top, path)).isFile(); } catch { return false; }
};

// Lines from the bytes on disk, against the base side for a changed or moved file.
function rawCount(top, baseOf, entry) {
  const buf = readDisk(top, entry.path);
  if (entry.status === 'A') return { added: hasNul(buf) ? 0 : countLines(buf), removed: 0 };
  return recount(top, baseOf(entry.from ?? entry.path), buf);
}

function globalExcludes(top) {
  const r = git(top, ['config', '--global', '--path', '--get', 'core.excludesFile'], { allowFail: true });
  const configured = r.status === 0 ? r.stdout.toString('utf8').trim() : '';
  if (configured) return resolve(configured);
  const xdg = process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
  return join(xdg, 'git', 'ignore');
}

const samePath = (a, b) => {
  const norm = (p) => {
    try { return realpathSync.native(p); } catch { return resolve(p); }
  };
  const x = norm(a);
  const y = norm(b);
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
};

// Untracked files git hides, kept hidden only when the rule doing it was already a line of a
// .gitignore at the starting commit, or is in the person's own global excludes file. Anything hidden
// another way (.git/info/exclude, a new .gitignore, a line added to an old one, an excludes file set
// in the copy's own config) is returned as an untracked file (brief RI10, Q8).
function untrustedIgnored(top, base) {
  const ignored = split0(git(top, ['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory']).stdout).filter(Boolean);
  if (ignored.length === 0) return [];
  const startingIgnores = new Set(split0(git(top, ['ls-tree', '-r', '-z', '--name-only', base]).stdout).filter((p) => p === '.gitignore' || p.endsWith('/.gitignore')));
  const personal = globalExcludes(top);
  // Git removes one final CR, then strips only unescaped ASCII spaces.
  const normalizeRule = (line) => {
    const rule = line.replace(/\r$/, '');
    let end = rule.length;
    while (rule[end - 1] === ' ') end--;
    if (end < rule.length) {
      let start = end;
      while (rule[start - 1] === '\\') start--;
      if ((end - start) % 2) end++;
    }
    return rule.slice(0, end);
  };
  const baseLines = new Map();
  const startingRule = (source, pattern) => {
    if (!baseLines.has(source)) {
      const text = readBase(top, base, source).toString('utf8').replace(/^\uFEFF/, '');
      baseLines.set(source, new Set(text.split('\n').map(normalizeRule)));
    }
    return baseLines.get(source).has(pattern);
  };
  const trusted = ({ source, pattern }) => (startingIgnores.has(source)
    ? startingRule(source, pattern)
    : samePath(isAbsolute(source) ? source : join(top, source), personal));

  // check-ignore -v -z prints source, line, pattern and path for each path, in input order.
  const decide = (paths) => {
    const out = split0(git(top, ['check-ignore', '-v', '-z', '--no-index', '--stdin'], { input: paths.join('\0') + '\0', allowFail: true }).stdout);
    const rules = new Map();
    for (let i = 0; i + 3 < out.length; i += 4) rules.set(out[i + 3], { source: out[i], pattern: out[i + 2] });
    return paths.filter((p) => !rules.has(p) || !trusted(rules.get(p)));
  };

  const result = [];
  for (const entry of decide(ignored)) {
    if (!entry.endsWith('/')) {
      result.push(entry);
      continue;
    }
    // A hidden folder: look at each file in it, since a starting rule may still cover some of them.
    const inside = split0(git(top, ['ls-files', '-z', '--others', '--', entry]).stdout).filter(Boolean);
    if (inside.length) result.push(...decide(inside));
  }
  return result;
}

// Every file that differs between `base` and the files on disk: `[{ path, status, from?, added,
// removed }]`, sorted by path. status is A, M, D or R; a rename carries its old name in `from`.
export function listChanges(dir, base) {
  const probe = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, env: gitEnv(), encoding: 'utf8' });
  if (probe.error || probe.status !== 0) throw new Error(`checkChange: ${dir} is not inside a git work tree`);
  const top = probe.stdout.trim();
  const sha = git(top, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { allowFail: true });
  if (sha.status !== 0) throw new Error(`checkChange: base "${base}" is not a commit in ${top}`);
  const baseSha = sha.stdout.toString('utf8').trim();

  const untracked = split0(git(top, ['ls-files', '-z', '--others', '--exclude-standard']).stdout).filter(Boolean);
  const candidates = [...untracked, ...untrustedIgnored(top, baseSha)];
  const filtered = filteredPaths(top, candidates);
  const streams = compare(top, baseSha, candidates, filtered);

  const entries = new Map();
  const names = split0(streams.names);
  for (let i = 0; i < names.length; i++) {
    const code = names[i];
    if (!code) continue;
    const kind = code[0];
    if (kind === 'R' || kind === 'C') {
      const from = names[++i];
      const to = names[++i];
      entries.set(to, kind === 'R' ? { path: to, status: 'R', from } : { path: to, status: 'A' });
    } else {
      const path = names[++i];
      entries.set(path, { path, status: kind === 'A' || kind === 'D' ? kind : 'M' });
    }
  }

  const stats = split0(streams.stats);
  const invalidStat = (reason) => new Error('checkChange: invalid git numstat', { cause: new Error(reason) });
  if (stats.pop() !== '') throw invalidStat('missing final NUL');
  for (let i = 0; i < stats.length; i++) {
    // Only the first two tabs delimit fields. A rename has two more NUL-framed names.
    const header = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(stats[i]);
    if (!header) throw invalidStat('malformed header');
    const [, added, removed, name] = header;
    if ((added === '-') !== (removed === '-')) throw invalidStat('inconsistent binary markers');
    const from = name ? undefined : stats[++i];
    const path = name || stats[++i];
    if (!path || (!name && !from)) throw invalidStat('incomplete path pair');
    const entry = entries.get(path);
    if (!entry || entry.added !== undefined || entry.from !== from) {
      throw invalidStat('unmatched or duplicate path: ' + path);
    }
    if (added === '-') {
      const oldBuf = entry.status === 'A' ? Buffer.alloc(0) : readBase(top, baseSha, entry.from ?? path);
      const newBuf = entry.status === 'D' ? Buffer.alloc(0) : readDisk(top, path);
      Object.assign(entry, recount(top, oldBuf, newBuf));
    } else {
      entry.added = Number(added);
      entry.removed = Number(removed);
      if (!Number.isSafeInteger(entry.added) || !Number.isSafeInteger(entry.removed)) {
        throw invalidStat('invalid line count: ' + path);
      }
    }
  }
  for (const entry of entries.values()) {
    if (entry.added === undefined) throw invalidStat('missing statistics: ' + entry.path);
  }

  const baseOf = baseReader(top, baseSha, filtered);
  for (const path of streams.remaining) {
    const entry = entries.get(path);
    // A file left out of the batch can still replace a deleted path (D5).
    if (entry?.status === 'D' && isFile(top, path)) Object.assign(entry, { status: 'M' }, rawCount(top, baseOf, { path, status: 'M' }));
    if (entry) continue;
    const buf = readDisk(top, path);
    entries.set(path, { path, status: 'A', added: hasNul(buf) ? 0 : countLines(buf), removed: 0 });
  }

  // Every changed path that a filter stores, in each state (Review F1, Q1, Q3). Deletions and the
  // old names of moves too, since their base side may need the driver.
  const seen = new Set(candidates);
  const unchecked = [...entries.values()].flatMap((e) => [e.path, ...(e.from === undefined ? [] : [e.from])]).filter((p) => !seen.has(p));
  filteredPaths(top, [...new Set(unchecked)], filtered);
  const paired = pairFilteredMoves(top, entries, filtered, baseOf);
  for (const entry of entries.values()) {
    if (entry.status === 'D' || paired.has(entry.path) || !isFile(top, entry.path)) continue;
    if (filtered.has(entry.path)) Object.assign(entry, rawCount(top, baseOf, entry));
  }

  const list = [...entries.values()];
  list.base = baseSha;
  return list.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

// ── The check ──────────────────────────────────────────────────────────────

const STEPS = new Set(['tests', 'build']);

// Never changed by a builder or by the session that writes the tests, besides paths.protected.
const ALWAYS_PROTECTED = ['standards.yml', 'workflow/config', 'workflow/checks', 'workflow/pages'];

export const CODES = ['nothing-changed', 'outside-plan', 'protected', 'test-changed', 'not-a-test', 'too-big'];

const MESSAGES = {
  'outside-plan': (f) => `${f} isn't in this package's files`,
  protected: (f) => `${f} is protected and can't be changed`,
  'test-changed': (f) => `${f} is an existing test; a builder may add tests but not change, rename or delete them`,
  'test-deleted': (f) => `${f} is an existing test; this step may add or change tests but not rename or delete them`,
  'not-a-test': (f) => `${f} isn't a test file; this step may only add or change tests`,
};

// Returns [] or findings `{ code, file, message }` (too-big: `{ code, message, lines, limit }`), in
// CODES order and then by path. A file gets a finding for every rule it breaks. Throws when nothing
// can be judged (brief RI7).
export function checkChange({ dir, base, files, step } = {}) {
  if (!STEPS.has(step)) throw new Error(`checkChange: step must be "tests" or "build", not ${JSON.stringify(step)}`);
  if (!Array.isArray(files) || files.some((f) => typeof f !== 'string')) throw new Error('checkChange: files must be a list of text');
  if (typeof dir !== 'string' || typeof base !== 'string') throw new Error('checkChange: dir and base must be text');
  const settings = readSettings(dir);
  const changes = listChanges(dir, base);

  const any = (patterns, path) => patterns.some((p) => matchPath(p, path));
  const generated = (path) => any(settings.generated, path);
  const isTest = (path) => isTestFile(path, settings.testRoots);
  const protectedPatterns = [...ALWAYS_PROTECTED, ...settings.protectedPatterns];

  // Generated files alone aren't the package's work (brief A2). A protected file is never
  // "nothing", even when it is also listed as generated.
  const counts = (path) => !generated(path) || any(protectedPatterns, path);
  const work = changes.filter((c) => counts(c.path) || (c.from !== undefined && counts(c.from)));
  if (work.length === 0) {
    return [{ code: 'nothing-changed', message: `nothing changed since ${changes.base.slice(0, 7)}` }];
  }

  const findings = [];
  const add = (code, file, message = MESSAGES[code](file)) => {
    if (!findings.some((f) => f.code === code && f.file === file)) findings.push({ code, file, message });
  };

  // A rename is judged under both names: its old name as a deletion, its new one as an addition.
  const touched = [];
  for (const c of changes) {
    if (c.status === 'R') {
      touched.push({ path: c.from, kind: 'D' }, { path: c.path, kind: 'A' });
    } else {
      touched.push({ path: c.path, kind: c.status });
    }
  }

  for (const { path, kind } of touched) {
    const gen = generated(path);
    if (!gen && !any(files, path)) add('outside-plan', path);
    if (any(protectedPatterns, path)) add('protected', path);
    if (step === 'build') {
      // A builder may add a test, but not change, rename or delete one (E5). Generated files are
      // allowed in this step whether or not the plan names them (E4).
      if (kind !== 'A' && isTest(path)) add('test-changed', path);
    } else {
      const test = isTest(path);
      if (gen || !test) add('not-a-test', path);
      if (test && kind === 'D') add('test-changed', path, MESSAGES['test-deleted'](path));
    }
  }

  // Added plus removed lines over every changed file that isn't generated (brief R8, Q1).
  const lines = changes.filter((c) => !generated(c.path)).reduce((n, c) => n + c.added + c.removed, 0);
  if (lines > settings.limit) {
    findings.push({ code: 'too-big', message: `this change has ${lines} changed lines, over the limit of ${settings.limit}`, lines, limit: settings.limit });
  }

  const rank = (f) => CODES.indexOf(f.code);
  return findings.sort((a, b) => rank(a) - rank(b) || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}
