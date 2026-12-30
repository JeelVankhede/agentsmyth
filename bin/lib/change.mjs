// checkChange: says, from git and the files on disk alone, whether a package's change stayed inside
// its plan, left protected files and old tests alone, and kept to the size limit (WP-R31m).
//
// Nothing here reads what an agent wrote about its own work. The inputs are the commit the package
// started from, the files on disk, repo-profile.yaml, standards.yml and the plan's `files`.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, utimesSync,
  writeFileSync,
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
// the check at another repo (brief RI4). Pathspec magic stays on whatever the person's environment
// says, so an excluded name is excluded (Review H3). Replace refs are never followed: one on the
// starting commit would swap it for another for every comparison (Review J1). GIT_ATTR_SOURCE is
// dropped: it names a tree that only the real repo has, and every lookup here passes its own (J6).
function gitEnv() {
  const env = commandEnv(process.env, {
    GIT_LITERAL_PATHSPECS: '0', GIT_GLOB_PATHSPECS: '0', GIT_NOGLOB_PATHSPECS: '0', GIT_ICASE_PATHSPECS: '0',
    GIT_NO_REPLACE_OBJECTS: '1',
  });
  for (const key of Object.keys(env)) if (key.toUpperCase() === 'GIT_ATTR_SOURCE') delete env[key];
  return env;
}

function git(cwd, args, { input, allowFail = false, env = gitEnv() } = {}) {
  // Even a read can refresh the live index or run a configured filesystem monitor.
  const safe = ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null',
    '-c', 'core.splitIndex=false'];
  // A sparse index must expand consistently across the private add, listing and both diffs (G2).
  if (env.GIT_INDEX_FILE) safe.push('-c', 'index.sparse=false');
  const r = spawnSync('git', [...safe, ...args], { cwd, env, input, maxBuffer: MAX_BUFFER });
  if (r.error) throw new Error(`checkChange: git could not start: ${r.error.message}`);
  if (r.status !== 0 && !allowFail) {
    const command = args.find((arg, i) => !arg.startsWith('-') && args[i - 1] !== '-c');
    throw new Error(`checkChange: git ${command} failed: ${String(r.stderr).trim()}`);
  }
  return r;
}

// Thrown as it is, never wrapped: the change exists, but this check can't judge it.
function cannotJudge(message) {
  return Object.assign(new Error(`checkChange: ${message}`), { cannotJudge: true });
}

// Git prints names as bytes. A name that is valid UTF-8 is that text. Any other name is kept as
// "\0" and the hex of its bytes: a real name never holds a NUL, so it can't be confused with one,
// and it still goes back to Git as the same bytes (Review H5, J5). It is refused only when it is
// part of the change or Git could convert it, so one such name elsewhere in the base is harmless.
const BAD = '\0';
const isBad = (name) => name.startsWith(BAD);
const bytesOf = (name) => (isBad(name) ? Buffer.from(name.slice(1), 'hex') : Buffer.from(name, 'utf8'));

function nameOf(bytes) {
  const text = bytes.toString('utf8');
  return Buffer.from(text, 'utf8').equals(bytes) ? text : BAD + bytes.toString('hex');
}

function badName(name, why = '') {
  const bytes = bytesOf(name);
  const shown = [...bytes].map((b) => (b > 0x20 && b < 0x7f && b !== 0x5c ? String.fromCharCode(b) : '\\x' + b.toString(16).padStart(2, '0'))).join('');
  return cannotJudge(`can't judge ${shown}: the name is not valid UTF-8 (bytes ${bytes.toString('hex')})${why}`);
}

function splitRaw(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf));
  const parts = [];
  let start = 0;
  for (let end = bytes.indexOf(0); ; end = bytes.indexOf(0, start)) {
    parts.push(bytes.subarray(start, end === -1 ? bytes.length : end));
    if (end === -1) return parts;
    start = end + 1;
  }
}

// Names, with any that is not valid UTF-8 kept as it is.
const splitNames = (buf) => splitRaw(buf).map(nameOf);

// Names that are judged: one that is not valid UTF-8 is refused.
function split0(buf) {
  return splitNames(buf).map((name) => {
    if (isBad(name)) throw badName(name);
    return name;
  });
}

// Names back to the bytes Git expects on its input.
const joinNames = (names) => Buffer.concat(names.flatMap((name) => [bytesOf(name), Buffer.alloc(1)]));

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

const exists = (top, path) => {
  try { lstatSync(join(top, path)); return true; } catch { return false; }
};

const isFile = (top, path) => {
  try { return lstatSync(join(top, path)).isFile(); } catch { return false; }
};

const inside = (file, dir) => {
  const rel = relative(dir, file);
  return rel === '' || !(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep));
};

// One scratch folder per check. It holds a private copy of the index and the objects that copy
// writes, even for a linked worktree where the index and object store live in different
// directories, and an empty repository whose only attribute sources are the ones it is given.
function openScratch(top) {
  const locate = (key) => git(top, ['rev-parse', '--path-format=absolute', '--git-path', key])
    .stdout.toString('utf8').replace(/\n$/, '');
  const dir = mkdtempSync(join(scratchParent(top), 'agentsmyth-change-'));
  try {
    const index = join(dir, 'index');
    const real = locate('index');
    if (existsSync(real)) {
      copyFileSync(real, index);
      // Git trusts the stat data of a file older than the index. A copy keeps the original's time
      // (Date drops anything below a millisecond, so never later), or a same-size edit made in the
      // second the index was written would look unchanged.
      const { atime, mtime } = statSync(real);
      utimesSync(index, atime, mtime);
    }
    mkdirSync(join(dir, 'objects'));
    // Quoted, so the list separator and control characters stay part of the path.
    const alternates = cQuote(locate('objects'));
    const noAttributes = join(dir, 'attributes');
    writeFileSync(noAttributes, '');
    const bare = join(dir, 'bare');
    const format = git(top, ['rev-parse', '--show-object-format']).stdout.toString('utf8').trim();
    git(dir, ['init', '-q', '--bare', '--template=', `--object-format=${format}`, bare]);
    // Attribute patterns match names by this setting, and a new repo takes it from the file system
    // under the temporary folder, not from the checked repo (Review J4).
    const ignoreCase = git(top, ['config', '--type=bool', '--get', 'core.ignorecase'], { allowFail: true });
    git(dir, [`--git-dir=${bare}`, 'config', 'core.ignorecase', ignoreCase.status === 0 && ignoreCase.stdout.toString('utf8').trim() === 'true' ? 'true' : 'false']);
    return {
      dir, bare, noAttributes, rulesIndex: join(dir, 'rules-index'),
      env: { ...gitEnv(), GIT_INDEX_FILE: index, GIT_OBJECT_DIRECTORY: join(dir, 'objects'), GIT_ALTERNATE_OBJECT_DIRECTORIES: alternates },
      bareEnv: { ...gitEnv(), GIT_ALTERNATE_OBJECT_DIRECTORIES: alternates, GIT_ATTR_NOSYSTEM: '1' },
      common: realpathSync(git(top, ['rev-parse', '--path-format=absolute', '--git-common-dir']).stdout.toString('utf8').replace(/\n$/, '')),
    };
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}

const isRules = (path) => {
  const text = isBad(path) ? bytesOf(path).toString('latin1') : path;
  return text === '.gitattributes' || text.endsWith('/.gitattributes');
};

// Git falls back to the index for an attributes file missing on disk, so staging one, or staging
// its removal, would change the result (Review H2, Q7). The private index drops every such file
// except one outside the sparse cone, which Git keeps on purpose. The disk lookup gets those too.
// Returns the tracked paths that are on disk.
function prepareIndex(top, scratch) {
  const tracked = new Set();
  const stale = new Set();
  const sparse = [];
  for (const record of splitRaw(git(top, ['ls-files', '-z', '-s', '-t'], { env: scratch.env }).stdout)) {
    if (!record.length) continue;
    const path = nameOf(record.subarray(record.indexOf(9) + 1));
    // A name that is not valid UTF-8 can't be looked up on disk by its text. It stays a path to
    // look attributes up for (Review J5).
    if (isBad(path) || exists(top, path)) tracked.add(path);
    else if (isRules(path) && record[0] === 0x53) sparse.push(record.subarray(2));
    else if (isRules(path)) stale.add(path);
  }
  if (stale.size) {
    git(top, ['update-index', '-z', '--force-remove', '--stdin'], { env: scratch.env, input: joinNames([...stale]) });
  }
  if (sparse.length) {
    git(scratch.dir, [`--git-dir=${scratch.bare}`, 'update-index', '-z', '--index-info'],
      { env: { ...scratch.bareEnv, GIT_INDEX_FILE: scratch.rulesIndex }, input: Buffer.concat(sparse.flatMap((record) => [record, Buffer.alloc(1)])) });
  }
  return tracked;
}

// ── Conversions (Q5, Q6, Q7) ───────────────────────────────────────────────

const CONVERSIONS = ['filter', 'working-tree-encoding'];
// check-attr prints `unset` and `unspecified` for these states and for drivers with those names.
// The names are refused below whenever such a driver exists (Review H6).
const inactive = (value) => value === undefined || value === 'unset' || value === 'unspecified';
const converts = (values) => CONVERSIONS.some((name) => !inactive(values?.[name]));

function attributes(cwd, before, after, env, paths) {
  const found = new Map();
  if (!paths.length) return found;
  const out = splitNames(git(cwd, [...before, 'check-attr', '-z', '--stdin', ...after, ...CONVERSIONS],
    { env, input: joinNames(paths) }).stdout);
  for (let i = 0; i + 2 < out.length; i += 3) {
    if (!found.has(out[i])) found.set(out[i], {});
    found.get(out[i])[out[i + 1]] = out[i + 2];
  }
  return found;
}

// Every filter driver setting, with where it came from. Only a driver from global or system
// config, read from a file outside this repository, can't have been planted from inside it. A
// driver set in the repository too (as `git lfs install --local` does) is trusted when its keys and
// values are exactly those of one trusted definition: Git then runs the trusted driver unchanged. An
// extra, missing or different key keeps it untrusted (Review Q10).
function filterDrivers(top, common) {
  const r = git(top, ['config', '--show-scope', '--show-origin', '-z', '--get-regexp', '^filter\\.'], { allowFail: true });
  if (r.status !== 0 && r.status !== 1) throw new Error(`checkChange: git config failed: ${String(r.stderr).trim()}`);
  const drivers = new Map();
  const out = r.stdout.toString('utf8').split('\0');
  for (let i = 0; i + 2 < out.length; i += 3) {
    const [scope, origin, setting] = [out[i], out[i + 1], out[i + 2]];
    const newline = setting.indexOf('\n');
    const key = newline < 0 ? setting : setting.slice(0, newline);
    const last = key.lastIndexOf('.');
    if (last < 'filter.'.length) continue;
    const name = key.slice('filter.'.length, last);
    let trusted = (scope === 'global' || scope === 'system') && origin.startsWith('file:');
    if (trusted) {
      let file = resolve(top, origin.slice('file:'.length));
      try { file = realpathSync(file); } catch { /* judged by its given path */ }
      trusted = !inside(file, realpathSync(top)) && !inside(file, common);
    }
    if (!drivers.has(name)) drivers.set(name, []);
    drivers.get(name).push({ trusted, scope, where: `${scope} config (${origin})`, setting: [key.slice(last + 1), newline < 0 ? null : setting.slice(newline + 1)] });
  }
  const keyed = (list) => list.map((d) => JSON.stringify(d.setting)).sort().join('\n');
  const same = (a, b) => keyed(a) === keyed(b);
  for (const list of drivers.values()) {
    const others = list.filter((d) => !d.trusted);
    const definitions = ['system', 'global'].map((scope) => list.filter((d) => d.trusted && d.scope === scope)).filter((d) => d.length);
    if (others.length && definitions.some((definition) => same(others, definition))) for (const d of others) d.trusted = true;
  }
  return drivers;
}

// Git may run a filter or re-encode a file before comparing it. That is trusted only when it
// can't have been planted from inside the repo: the rule is in a .gitattributes file of the
// starting commit and the driver is in global or system config. Anything else, for any path
// Git could convert, refuses the whole check, since a lossy filter can hide a file from every
// diff (Q6, Review H1). A rule removed on disk plants nothing: the old name keeps the starting
// rules and a new name follows the disk (Q7).
function judgeConversions(top, scratch, base, paths, tree) {
  const list = [...paths].sort();
  const bareArgs = [`--git-dir=${scratch.bare}`, '-c', `core.attributesFile=${scratch.noAttributes}`];
  const starting = attributes(scratch.dir, bareArgs, [`--source=${base}`], scratch.bareEnv, list);
  const disk = attributes(top, [...bareArgs, `--work-tree=${top}`], [],
    { ...scratch.bareEnv, GIT_INDEX_FILE: scratch.rulesIndex }, list);
  const effective = attributes(top, [], [], scratch.env, list);
  const drivers = filterDrivers(top, scratch.common);
  let withInfo;
  const refuse = (path, why) => cannotJudge(`can't judge ${JSON.stringify(path)}: ${why}`);
  // Which setting makes Git's own lookup differ from the one on disk. Named only when it can be
  // told apart, never guessed (Review J4).
  const sourceOf = (path, name, now) => {
    if (git(top, ['config', '--get', 'attr.tree'], { allowFail: true }).stdout.toString('utf8').trim()) return 'the attr.tree setting';
    withInfo ??= attributes(top, ['-c', `core.attributesFile=${scratch.noAttributes}`], [],
      { ...scratch.env, GIT_ATTR_NOSYSTEM: '1' }, list);
    if (withInfo.get(path)?.[name] === now) return 'core.attributesFile or the system attributes file';
    if (existsSync(join(scratch.common, 'info', 'attributes'))) return '.git/info/attributes';
    return 'an attribute source that could not be identified';
  };
  for (const path of list) {
    // Only a name Git could convert is refused for its bytes: one that is merely there is not part
    // of the change (Review J5).
    if (isBad(path) && [starting, disk, effective].some((found) => converts(found.get(path)))) {
      throw badName(path, ' and a conversion attribute applies to it');
    }
    for (const name of CONVERSIONS) {
      const was = starting.get(path)?.[name];
      const now = disk.get(path)?.[name];
      const applied = effective.get(path)?.[name];
      if (name === 'filter') {
        for (const value of new Set([was, now, applied])) {
          if (inactive(value) && drivers.has(value)) {
            throw refuse(path, `Git prints "filter: ${value}" both for that state and for the configured filter driver "${value}"`);
          }
        }
      }
      if (applied !== now) {
        throw refuse(path, `its ${name} attribute comes from ${sourceOf(path, name, now)}, not from a .gitattributes file of the starting commit`);
      }
      if (!inactive(now) && now !== was) {
        throw refuse(path, `its ${name} attribute comes from a .gitattributes rule that is not in the starting commit`);
      }
      const planted = name === 'filter' && !inactive(now) && (drivers.get(now) ?? []).find((d) => !d.trusted);
      if (planted) throw refuse(path, `its filter driver "${now}" is defined in ${planted.where}, not in global or system config`);
    }
  }
  const known = (found, path) => {
    if (!found.has(path)) throw new Error(`checkChange: no attributes were looked up for ${JSON.stringify(path)}`);
    return converts(found.get(path));
  };
  return {
    // The stored side of a change, under the starting rules.
    source: (path) => /^100(644|755)$/.test(tree.get(path)?.mode ?? '') && known(starting, path),
    // The disk side, under the rules on disk.
    dest: (path) => isFile(top, path) && known(disk, path),
  };
}

// ── Comparing ──────────────────────────────────────────────────────────────

function diff(top, base, flag, env, { options = [], pathspecs = [] } = {}) {
  return git(top, [...DIFF, flag, ...options, base, '--', ...pathspecs], { env }).stdout;
}

function readEntries(top, base, env, extra) {
  const entries = new Map();
  const names = split0(diff(top, base, '--name-status', env, extra));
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

  return entries;
}

// Everything runs on the private index. Untracked files join it only when a deletion could pair
// with one, so Git can see the move (D4).
function compare(top, base, scratch, candidates, attrs) {
  const { env } = scratch;
  const unpaired = { options: ['--no-renames'] };
  let entries = readEntries(top, base, env, unpaired);
  let remaining = candidates;
  if ([...entries.values()].some((entry) => entry.status === 'D')) {
    // Keep nested repos and converted files out of the private batch (F1, F2). Outside the sparse
    // cone too. A name Git refuses to index is skipped here and then missed from the private
    // index, so it is counted from disk (Review F2).
    const batch = candidates.filter((path) => !path.endsWith('/') && !attrs.dest(path));
    if (batch.length) {
      const add = git(top, ['--literal-pathspecs', 'add', '-N', '-f', '--sparse', '--ignore-errors',
        '--pathspec-from-file=-', '--pathspec-file-nul'], { env, input: joinNames(batch), allowFail: true });
      if (add.status !== 0 && add.status !== 1) throw new Error(`checkChange: git add failed: ${String(add.stderr).trim()}`);
      // Even an identical restoration can be indexed without appearing in either stream.
      const indexed = new Set(splitNames(git(top, ['ls-files', '-z'], { env }).stdout));
      remaining = candidates.filter((path) => !indexed.has(path));
      entries = readEntries(top, base, env, unpaired);
    }
  }
  // A converted file is counted from its real bytes, so Git must not pair it by converted
  // content: its removal and addition stay separate in every state (Q5, Review H3, H7, H9).
  const split = new Set([...entries.values()]
    .filter((e) => (e.status === 'D' && attrs.source(e.path)) || (e.status === 'A' && attrs.dest(e.path)))
    .map((e) => e.path));
  // Not by one pathspec per path: thousands of them overflow the command line (Review J3). The
  // paired diffs run against a tree without the removed paths, over an index without the added ones.
  let against = base;
  if (split.size) {
    const dropped = joinNames([...split]);
    const rest = { ...env, GIT_INDEX_FILE: join(scratch.dir, 'tree-index') };
    git(top, ['read-tree', base], { env: rest });
    git(top, ['update-index', '-z', '--force-remove', '--stdin'], { env: rest, input: dropped });
    against = git(top, ['write-tree', '--missing-ok'], { env: rest }).stdout.toString('utf8').trim();
    git(top, ['update-index', '-z', '--force-remove', '--stdin'], { env, input: dropped });
  }
  const result = readEntries(top, against, env);
  for (const path of split) result.set(path, { path, status: entries.get(path).status });
  return { entries: result, stats: diff(top, against, '--numstat', env), remaining, split };
}

const hasNul = (buf) => buf.subarray(0, BINARY_PROBE).includes(0);

// Lines as git counts them: a last line without a newline counts.
function countLines(buf) {
  if (buf.length === 0) return 0;
  let n = 0;
  for (const byte of buf) if (byte === 10) n++;
  return buf[buf.length - 1] === 10 ? n : n + 1;
}

// One side on its own: a NUL byte makes that side binary, and zero (Review H7).
const sideLines = (buf) => (hasNul(buf) ? 0 : countLines(buf));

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

// Blobs by object ID, one Git process for the whole list: a process per file would cost seconds
// for thousands of moved files (Review J3). An object that can't be read is empty, as in `stored`.
const BLOB_BATCH = 200;
function readBlobs(top, oids) {
  const out = git(top, ['cat-file', '--batch'], { input: oids.join('\n') + '\n' }).stdout;
  const blobs = [];
  let at = 0;
  for (const oid of oids) {
    const eol = out.indexOf(10, at);
    const [name, type, size] = out.subarray(at, eol).toString('utf8').split(' ');
    if (name !== oid) throw new Error(`checkChange: git cat-file answered for ${name}, not ${oid}`);
    if (type === 'missing') {
      blobs.push(Buffer.alloc(0));
      at = eol + 1;
    } else {
      blobs.push(out.subarray(eol + 1, eol + 1 + Number(size)));
      at = eol + 1 + Number(size) + 1;
    }
  }
  return blobs;
}

// The starting commit's entries: path → { mode, oid }. Blobs are read by object ID (Review H5).
function readTree(top, base) {
  const tree = new Map();
  const out = git(top, ['ls-tree', '-r', '-z', '--full-tree', base]).stdout;
  for (let start = 0, end = out.indexOf(0); end !== -1; start = end + 1, end = out.indexOf(0, start)) {
    const tab = out.indexOf(9, start);
    const [mode, , oid] = out.subarray(start, tab).toString('utf8').split(' ');
    tree.set(nameOf(out.subarray(tab + 1, end)), { mode, oid });
  }
  return tree;
}

// git called the file binary. If neither side has a NUL byte, an attribute such as `-diff` hid a
// text change, so count it again on copies outside the repo where no attribute can apply (RI3).
// The size threshold is pinned above both files, or Git calls a large file binary (Review H4).
function recount(top, oldBuf, newBuf) {
  if (hasNul(oldBuf) || hasNul(newBuf)) return { added: 0, removed: 0 };
  const tmp = mkdtempSync(join(scratchParent(top), 'agentsmyth-change-'));
  try {
    writeFileSync(join(tmp, 'old'), oldBuf);
    writeFileSync(join(tmp, 'new'), newBuf);
    writeFileSync(join(tmp, 'attributes'), '');
    const threshold = Math.max(oldBuf.length, newBuf.length) + 1;
    const r = spawnSync('git', ['-c', `core.attributesFile=${join(tmp, 'attributes')}`, '-c', `core.bigFileThreshold=${threshold}`,
      'diff', '--no-index', '--numstat', '--no-color', '--no-ext-diff', '--no-textconv', '--diff-algorithm=myers', 'old', 'new'], {
      cwd: tmp, env: { ...gitEnv(), GIT_ATTR_NOSYSTEM: '1' }, encoding: 'utf8', maxBuffer: MAX_BUFFER,
    });
    if (r.error) throw new Error(`checkChange: git could not start: ${r.error.message}`, { cause: r.error });
    if (r.status === 0 && r.stdout === '') return { added: 0, removed: 0 };
    const counts = r.status === 1 ? /^(\d+)\t(\d+)\t/.exec(r.stdout) : null;
    if (!counts) {
      throw new Error('checkChange: recounting a file failed', {
        cause: new Error(`git diff --no-index exited ${r.status}: ${String(r.stderr || r.stdout).trim()}`),
      });
    }
    return { added: Number(counts[1]), removed: Number(counts[2]) };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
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
  const ignored = splitNames(git(top, ['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory']).stdout).filter(Boolean);
  if (ignored.length === 0) return [];
  const startingIgnores = new Set(splitNames(git(top, ['ls-tree', '-r', '-z', '--name-only', base]).stdout).filter((p) => p === '.gitignore' || p.endsWith('/.gitignore')));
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
    const out = splitNames(git(top, ['check-ignore', '-v', '-z', '--no-index', '--stdin'], { input: joinNames(paths), allowFail: true }).stdout);
    const rules = new Map();
    for (let i = 0; i + 3 < out.length; i += 4) rules.set(out[i + 3], { source: out[i], pattern: out[i + 2] });
    return paths.filter((p) => !rules.has(p) || !trusted(rules.get(p)));
  };

  const result = [];
  for (const entry of decide(ignored)) {
    if (!bytesOf(entry).toString('latin1').endsWith('/')) {
      result.push(entry);
      continue;
    }
    // A name Git can't be given as an argument can't be listed, so it can't be judged (Review J5).
    if (isBad(entry)) throw badName(entry);
    // A hidden folder: look at each file in it, since a starting rule may still cover some of them.
    const inside = splitNames(git(top, ['ls-files', '-z', '--others', '--', entry]).stdout).filter(Boolean);
    if (inside.length) result.push(...decide(inside));
  }
  return result;
}

// The work tree Git reports for `dir`. A core.worktree in this repo's own config can name any other
// folder, such as a clean checkout of the starting commit, and every comparison would then judge
// that folder. It is accepted only when it names the folder that holds `.git` (Review J2).
function workTree(dir) {
  const probe = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, env: gitEnv(), encoding: 'utf8' });
  if (probe.error || probe.status !== 0) throw new Error(`checkChange: ${dir} is not inside a git work tree`);
  const top = probe.stdout.trim();
  const set = spawnSync('git', ['config', '--show-scope', '--show-origin', '-z', '--get-regexp', '^core\\.worktree$'],
    { cwd: dir, env: gitEnv(), encoding: 'utf8' });
  const out = set.status === 0 ? set.stdout.split('\0') : [];
  for (let i = 0; i + 2 < out.length; i += 3) {
    const [scope, origin, setting] = [out[i], out[i + 1], out[i + 2]];
    // Git ignores the setting outside the repository's own config.
    if (scope === 'global' || scope === 'system') continue;
    let holder = null;
    try {
      for (let at = realpathSync(dir); holder === null; at = resolve(at, '..')) {
        if (existsSync(join(at, '.git'))) holder = at;
        else if (resolve(at, '..') === at) break;
      }
    } catch { /* no folder to compare with */ }
    if (holder === null || !samePath(holder, top)) {
      throw cannotJudge(`can't judge this folder: core.worktree is set in ${scope} config (${origin}) to ${setting.slice(setting.indexOf('\n') + 1)}, `
        + `so Git compares ${top} instead of ${holder ?? 'the folder that holds .git'}`);
    }
  }
  return top;
}

// Every file that differs between `base` and the files on disk: `[{ path, status, from?, added,
// removed }]`, sorted by path. status is A, M, D or R; a rename carries its old name in `from`.
// Throws when a file Git could convert can't be judged (Q6).
export function listChanges(dir, base) {
  const top = workTree(dir);
  const sha = git(top, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`], { allowFail: true });
  if (sha.status !== 0) throw new Error(`checkChange: base "${base}" is not a commit in ${top}`);
  const baseSha = sha.stdout.toString('utf8').trim();

  const tree = readTree(top, baseSha);
  const untracked = splitNames(git(top, ['ls-files', '-z', '--others', '--exclude-standard']).stdout).filter(Boolean);
  const candidates = [...untracked, ...untrustedIgnored(top, baseSha)];
  // A candidate is part of the change, so its name must be one that can be judged (Review J5).
  const unreadable = candidates.find(isBad);
  if (unreadable !== undefined) throw badName(unreadable);
  let compared;
  let attrs;
  const scratch = openScratch(top);
  try {
    const tracked = prepareIndex(top, scratch);
    // Every path Git could convert, listed or not: a lossy filter can hide a file from every diff.
    const paths = new Set([...tree.keys(), ...tracked, ...candidates.filter((path) => !path.endsWith('/'))]);
    attrs = judgeConversions(top, scratch, baseSha, paths, tree);
    compared = compare(top, baseSha, scratch, candidates, attrs);
  } catch (cause) {
    if (cause.cannotJudge) throw cause;
    throw new Error(`checkChange: Git comparison failed: ${cause.message}`, { cause });
  } finally {
    rmSync(scratch.dir, { recursive: true, force: true });
  }
  const { entries, stats: numstat, remaining, split } = compared;
  const stored = (path) => {
    const start = tree.get(path);
    if (!start) return Buffer.alloc(0);
    const r = git(top, ['cat-file', 'blob', start.oid], { allowFail: true });
    return r.status === 0 ? r.stdout : Buffer.alloc(0);
  };

  const stats = split0(numstat);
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
    if (!entry || split.has(path) || entry.added !== undefined || entry.from !== from) {
      throw invalidStat('unmatched or duplicate path: ' + path);
    }
    if (added === '-') {
      const oldBuf = entry.status === 'A' ? Buffer.alloc(0) : stored(entry.from ?? path);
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
  // A converted removal has only the stored blob (G4); a converted addition, only the disk bytes.
  const removals = [...split].filter((path) => entries.get(path).status === 'D');
  for (let from = 0; from < removals.length; from += BLOB_BATCH) {
    const chunk = removals.slice(from, from + BLOB_BATCH);
    const blobs = readBlobs(top, chunk.map((path) => tree.get(path).oid));
    chunk.forEach((path, i) => Object.assign(entries.get(path), { added: 0, removed: sideLines(blobs[i]) }));
  }
  for (const path of split) {
    const entry = entries.get(path);
    if (entry.status !== 'D') Object.assign(entry, { added: sideLines(readDisk(top, path)), removed: 0 });
  }
  for (const entry of entries.values()) {
    if (entry.added === undefined) throw invalidStat('missing statistics: ' + entry.path);
  }

  // A converted file changed in place: its stored blob against the disk bytes (Q5).
  for (const entry of entries.values()) {
    if (entry.status !== 'M' || !isFile(top, entry.path)) continue;
    if (attrs.source(entry.path) || attrs.dest(entry.path)) Object.assign(entry, recount(top, stored(entry.path), readDisk(top, entry.path)));
  }

  // Only an actual restoration drops out: the same stored bytes, type and, where Git tracks it,
  // executable bit (Review H8).
  const fileMode = git(top, ['config', '--type=bool', '--get', 'core.fileMode'], { allowFail: true })
    .stdout.toString('utf8').trim() !== 'false';
  const restored = (path) => {
    const start = tree.get(path);
    if (!start || !/^100(644|755)$/.test(start.mode)) return false;
    const executable = (lstatSync(join(top, path)).mode & 0o100) !== 0;
    if (fileMode && executable !== (start.mode === '100755')) return false;
    return readDisk(top, path).equals(stored(path));
  };
  for (const path of remaining) {
    const entry = entries.get(path);
    // A file left out of the batch can still replace a deleted path (D5).
    if (entry?.status === 'D' && isFile(top, path)) {
      if (restored(path)) entries.delete(path);
      else Object.assign(entry, { status: 'M' }, recount(top, stored(path), readDisk(top, path)));
      continue;
    }
    if (entry) continue;
    entries.set(path, { path, status: 'A', added: sideLines(readDisk(top, path)), removed: 0 });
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
  // Before any file is read, so settings can't come from a folder the check was moved to (J2).
  try { workTree(dir); } catch (err) { if (err.cannotJudge) throw err; }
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

  // Added plus removed lines over every changed file that isn't generated (brief R8, Q1). A move's
  // removals belong to its old name and its additions to its new one (Review H9).
  const lines = changes.reduce((n, c) => n + (generated(c.path) ? 0 : c.added) + (generated(c.from ?? c.path) ? 0 : c.removed), 0);
  if (lines > settings.limit) {
    findings.push({ code: 'too-big', message: `this change has ${lines} changed lines, over the limit of ${settings.limit}`, lines, limit: settings.limit });
  }

  const rank = (f) => CODES.indexOf(f.code);
  return findings.sort((a, b) => rank(a) - rank(b) || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}
