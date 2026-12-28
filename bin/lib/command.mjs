// Runs one configured command and reports what its own program said.
//
// No shell, on any system (WP-R31l, brief Q1). A shell line can run several programs and combine
// their exit codes in ways that lose a failure: `npm test | tee log` passes with failing tests. So
// a command is one program and its arguments, started directly, and the verdict is that
// program's exit code. Anything a shell would treat specially is refused before anything starts.
//
// Every run rule lives here rather than in verify.mjs, so later callers can't skip one: the
// cleaned environment, CI=true, a closed stdin, one output file for both streams, the time limit,
// and ending whatever the command leaves running.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { accessSync, closeSync, constants, mkdtempSync, openSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, win32 } from 'node:path';

export const TAIL_LINES = 60;
// setTimeout's limit: a longer delay overflows and fires at once (WP-R31l review F1).
const MAX_DELAY_MS = 2147483647;

// ── Words ──────────────────────────────────────────────────────────────────

const SPECIAL = new Set(['|', '&', ';', '<', '>', '(', ')', '$', '`', '*', '?', '[', '\\']);

// Splits a command into words, or refuses it. Single quotes keep everything literally; double
// quotes keep everything except \" and \\. Returns { argv } or { refused: { char, lines? } }.
export function parseCommand(line) {
  if (typeof line !== 'string' || line.trim() === '') return { refused: { char: '', empty: true } };
  if (/[\r\n]/.test(line)) return { refused: { char: '\n', lines: true } };
  const argv = [];
  let word = null;
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') {
      if (word !== null) { argv.push(word); word = null; }
      i++;
      continue;
    }
    if (c === "'") {
      const end = line.indexOf("'", i + 1);
      if (end === -1) return { refused: { char: "'", unclosed: true } };
      word = (word ?? '') + line.slice(i + 1, end);
      i = end + 1;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let out = '';
      for (;;) {
        if (j >= line.length) return { refused: { char: '"', unclosed: true } };
        if (line[j] === '\\' && (line[j + 1] === '"' || line[j + 1] === '\\')) { out += line[j + 1]; j += 2; continue; }
        if (line[j] === '"') break;
        out += line[j++];
      }
      word = (word ?? '') + out;
      i = j + 1;
      continue;
    }
    if (word === null && (c === '~' || c === '#')) return { refused: { char: c } };
    if (SPECIAL.has(c)) return { refused: { char: c } };
    word = (word ?? '') + c;
    i++;
  }
  if (word !== null) argv.push(word);
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[0]) && !line.trimStart().startsWith('"') && !line.trimStart().startsWith("'")) {
    return { refused: { char: argv[0] } };
  }
  return { argv };
}

// The message for a refused command, named by its id.
export function refusalMessage(id, refused) {
  const name = id ? `command "${id}"` : 'the command';
  const help = 'agentsmyth runs one program per command: use "env" for variables, "cwd" for folders, and one entry in "commands" per step.';
  if (refused.empty) return `agentsmyth: ${name} is empty.`;
  if (refused.unclosed) return `agentsmyth: ${name} has an unclosed ${refused.char} quote.`;
  if (refused.lines) return `agentsmyth: ${name} has several lines, which needs a shell. ${help}`;
  const keeps = ['|', '>', '<'].includes(refused.char) ? ' agentsmyth keeps the output itself.' : '';
  return `agentsmyth: ${name} uses "${refused.char}", which needs a shell. ${help}${keeps}`;
}

// ── Finding and starting the program ───────────────────────────────────────

function defaultExists(platform) {
  return (p) => {
    try {
      if (!statSync(p).isFile()) return false;
      if (platform !== 'win32') accessSync(p, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  };
}

// Finds a program the way a shell would, without one: a name with a slash is taken from cwd, any
// other name is looked up on PATH (with PATHEXT on Windows). Returns the full path, or null.
export function findProgram(name, { platform = process.platform, PATH = '', PATHEXT, cwd = process.cwd(), exists } = {}) {
  const win = platform === 'win32';
  const path = win ? win32 : posix;
  const has = exists ?? defaultExists(platform);
  const exts = win ? (PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean) : [''];
  const candidates = (base) => {
    if (!win) return [base];
    const known = exts.some((e) => base.toLowerCase().endsWith(e.toLowerCase()));
    return known ? [base, ...exts.map((e) => base + e)] : exts.map((e) => base + e);
  };
  const hasSlash = win ? /[\\/]/.test(name) : name.includes('/');
  if (hasSlash || path.isAbsolute(name)) {
    for (const c of candidates(path.resolve(cwd, name))) if (has(c)) return c;
    return null;
  }
  for (const dir of PATH.split(win ? ';' : ':')) {
    if (!dir) continue;
    for (const c of candidates(path.join(dir, name))) if (has(c)) return c;
  }
  return null;
}

// How to start argv[0] with the rest as arguments. On Windows a .cmd or .bat file can only be
// started through cmd.exe, so it goes through `cmd.exe /d /s /c` with every argument quoted. That is
// safe only because shell syntax was already refused; %, ^, ! and " are refused here too, since
// cmd.exe reads them even inside quotes.
export function buildSpawn(argv, { platform = process.platform } = {}) {
  if (platform === 'win32' && /\.(cmd|bat)$/i.test(argv[0])) {
    const bad = argv.find((a) => /[%^!"\r\n]/.test(a));
    if (bad !== undefined) return { refused: `an argument to "${argv[0]}" contains a character cmd.exe would read (%, ^, ! or ")` };
    const line = argv.map((a) => `"${a}"`).join(' ');
    return { file: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], windowsVerbatimArguments: true };
  }
  return { file: argv[0], args: argv.slice(1) };
}

// The program and arguments that end a whole process tree on Windows; null elsewhere, where the
// tree is a process group and is ended with a signal.
export function killTreeArgs(pid, { platform = process.platform } = {}) {
  return platform === 'win32' ? ['taskkill', ['/pid', String(pid), '/T', '/F']] : null;
}

// ── Environment ────────────────────────────────────────────────────────────

// Fallback for when git can't be asked: what `git rev-parse --local-env-vars` printed on git 2.5x.
const GIT_LOCAL_FALLBACK = ['GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT',
  'GIT_OBJECT_DIRECTORY', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_IMPLICIT_WORK_TREE', 'GIT_GRAFT_FILE', 'GIT_INDEX_FILE',
  'GIT_NO_REPLACE_OBJECTS', 'GIT_REPLACE_REF_BASE', 'GIT_PREFIX', 'GIT_SHALLOW_FILE', 'GIT_COMMON_DIR'];

let gitLocalVars = null;
function gitLocalEnvVars() {
  if (gitLocalVars) return gitLocalVars;
  try {
    const out = execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    gitLocalVars = out.split('\n').map((s) => s.trim()).filter(Boolean);
  } catch { /* git missing */ }
  if (!gitLocalVars || gitLocalVars.length === 0) gitLocalVars = GIT_LOCAL_FALLBACK;
  return gitLocalVars;
}

// The command's environment: ours without git's repo-local variables (inside a commit hook they
// point a scratch repo at the real index) and without NODE_TEST_CONTEXT (with it, a failing
// `node --test` exits 0), then the config's env, then CI=true unless CI is set (without it, vitest
// and jest write a missing snapshot and pass).
export function commandEnv(base, extra, { platform = process.platform } = {}) {
  const drop = new Set([...gitLocalEnvVars(), 'NODE_TEST_CONTEXT'].map((k) => (platform === 'win32' ? k.toUpperCase() : k)));
  const env = {};
  for (const [k, v] of Object.entries(base)) {
    if (v !== undefined && !drop.has(platform === 'win32' ? k.toUpperCase() : k)) env[k] = v;
  }
  Object.assign(env, extra);
  if (!Object.keys(env).some((k) => (platform === 'win32' ? k.toUpperCase() : k) === 'CI')) env.CI = 'true';
  return env;
}

function envValue(env, name, platform) {
  const key = Object.keys(env).find((k) => (platform === 'win32' ? k.toUpperCase() === name : k === name));
  return key ? env[key] : undefined;
}

// ── Running ────────────────────────────────────────────────────────────────

const live = new Set();

function removeOutput(dir) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* already gone */ }
}

function endTree(pid, platform) {
  if (platform === 'win32') {
    const [file, args] = killTreeArgs(pid, { platform });
    spawnSync(file, args, { stdio: 'ignore', windowsHide: true });
    return;
  }
  // The command was started as its own process group, so this ends it and everything it started
  // that stayed in the group, even after the command itself has exited.
  try { process.kill(-pid, 'SIGKILL'); } catch { /* nothing left */ }
}

// Ends every command still running and removes its output file. verify.mjs calls it on Ctrl-C.
export function endAll() {
  for (const { pid, platform, outDir } of live) {
    endTree(pid, platform);
    removeOutput(outDir);
  }
  live.clear();
}

function lastLines(text, n) {
  const lines = text.split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.slice(-n).join('\n');
}

// Runs one command line. Returns { status, code, seconds, tail } and, when it didn't run,
// `reason`. status is pass, fail, timeout, not-found or refused.
export async function runCommand(line, { cwd = process.cwd(), env = {}, seconds = 1800, wrap, platform = process.platform, baseEnv = process.env } = {}) {
  const parsed = parseCommand(line);
  if (parsed.refused) return { status: 'refused', code: null, seconds: 0, tail: '', reason: refusalMessage(null, parsed.refused) };

  let cwdStat = null;
  try { cwdStat = statSync(cwd); } catch { /* reported below */ }
  if (!cwdStat || !cwdStat.isDirectory()) {
    const what = cwdStat ? 'is not a folder' : 'does not exist';
    return { status: 'fail', code: null, seconds: 0, tail: `agentsmyth: the working folder "${cwd}" ${what}.`, reason: 'no cwd' };
  }

  const childEnv = commandEnv(baseEnv, env, { platform });
  const program = findProgram(parsed.argv[0], {
    platform, cwd, PATH: envValue(childEnv, 'PATH', platform) ?? '', PATHEXT: envValue(childEnv, 'PATHEXT', platform),
  });
  if (!program) {
    // A path that names a file which can't be run is there, so it is not "not found".
    if (platform !== 'win32' && parsed.argv[0].includes('/')) {
      try {
        if (statSync(posix.resolve(cwd, parsed.argv[0])).isFile()) {
          return { status: 'fail', code: null, seconds: 0, tail: `agentsmyth: "${parsed.argv[0]}" is not executable.`, reason: 'not executable' };
        }
      } catch { /* missing: not found */ }
    }
    return { status: 'not-found', code: null, seconds: 0, tail: `agentsmyth: "${parsed.argv[0]}" was not found.`, reason: 'not found' };
  }
  let argv = [program, ...parsed.argv.slice(1)];
  if (wrap) argv = wrap(argv);
  const spec = buildSpawn(argv, { platform });
  if (spec.refused) return { status: 'refused', code: null, seconds: 0, tail: `agentsmyth: ${spec.refused}.`, reason: spec.refused };

  // One file for both streams keeps them in the order they were written.
  const outDir = mkdtempSync(join(tmpdir(), 'agentsmyth-run-'));
  const outPath = join(outDir, 'output.log');
  const fd = openSync(outPath, 'w');
  const started = process.hrtime.bigint();
  let timedOut = false;
  let startError = null;

  const result = await new Promise((resolve) => {
    let child;
    try {
      child = spawn(spec.file, spec.args, {
        cwd,
        env: childEnv,
        stdio: ['ignore', fd, fd],
        detached: platform !== 'win32',
        windowsHide: true,
        windowsVerbatimArguments: spec.windowsVerbatimArguments === true,
      });
    } catch (err) {
      startError = err;
      resolve({ code: null });
      return;
    }
    const entry = { pid: child.pid, platform, outDir };
    if (child.pid) live.add(entry);
    const timer = setTimeout(() => {
      timedOut = true;
      endTree(child.pid, platform);
    }, Math.min(Math.max(1, seconds) * 1000, MAX_DELAY_MS));
    child.on('error', (err) => {
      clearTimeout(timer);
      startError = err;
      live.delete(entry);
      resolve({ code: null });
    });
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      // Whatever the command left running ends with it.
      endTree(child.pid, platform);
      live.delete(entry);
      resolve({ code, signal });
    });
  });

  closeSync(fd);
  let output = '';
  try { output = readFileSync(outPath, 'utf8'); } catch { /* no output */ }
  removeOutput(outDir);
  const secs = Math.round(Number(process.hrtime.bigint() - started) / 1e8) / 10;
  const tail = lastLines(output, TAIL_LINES);

  // The program was found before it started, so a start error here is not "not found": it is a
  // program that could not run (a bad interpreter line, no permission).
  if (startError) return { status: 'fail', code: null, seconds: secs, tail: tail || `agentsmyth: ${startError.message}`, reason: startError.code };
  if (timedOut) return { status: 'timeout', code: result.code, seconds: secs, tail };
  return { status: result.code === 0 ? 'pass' : 'fail', code: result.code, seconds: secs, tail };
}
