#!/usr/bin/env node
// Hand mutation pass for bin/tools.mjs. `npm run mutation:audit` only targets validators that
// collect errors with `errors.push(`, so it cannot reach this module. Each mutant below breaks one
// behaviour the suite claims to defend. The harness applies it to a COPY of the module (never the
// tracked file), runs test/run-tools-tests.mjs against the copy through TOOLS_LIB, and expects the
// suite to fail. Any mutant the suite survives is a gap in the tests, and the harness exits 1.
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const SOURCE = readFileSync(join(repoRoot, 'bin/tools.mjs'), 'utf8');
const SUITE = join(repoRoot, 'test/run-tools-tests.mjs');
const TIMEOUT_MS = 120_000;

// [id, [[find, replace], …]]. `find` must occur exactly once, so a mutant can never silently stop
// applying after the source changes.
const MUTANTS = [
  ['max-redirects-raised', [['const MAX_REDIRECTS = 5;', 'const MAX_REDIRECTS = 7;']]],
  ['redirect-limit-off-by-one', [['if (hops >= MAX_REDIRECTS)', 'if (hops > MAX_REDIRECTS)']]],
  ['redirect-limit-strict', [['if (hops >= MAX_REDIRECTS)', 'if (hops >= MAX_REDIRECTS - 1)']]],
  ['https-only-dropped', [["if (target.protocol !== 'https:') {", 'if (false) {']]],
  ['proxy-ignored', [['proxyEnv: ctx.env', 'proxyEnv: undefined']]],
  ['redirect-302-not-followed', [['new Set([301, 302, 303, 307, 308])', 'new Set([301, 303, 307, 308])']]],
  ['relative-redirect-broken', [['new URL(response.headers.location, target)', 'new URL(response.headers.location)']]],
  ['non-2xx-accepted', [['if (status < 200 || status > 299) {', 'if (status > 499) {']]],
  ['timeout-not-enforced', [['request.destroy(new Error(', 'void (new Error(']]],
  ['archive-hash-unchecked', [['if (fetched.sha256 !== pin.sha256)', 'if (false)']]],
  ['archive-hash-blocked-not-stop', [["return tampered('archive-checksum-mismatch', pin.url, pin.sha256, fetched.sha256);",
    "return downloadBlocked(tool, spec, pin, 'archive-checksum-mismatch', 'mismatch');"]]],
  ['binary-hash-unchecked', [['if (binaryHash !== pin.binarySha256)', 'if (false)']]],
  ['cache-hash-unchecked', [['if (actual !== pin.binarySha256) return tampered', 'if (false) return tampered']]],
  ['cache-not-versioned', [['`${tool}-${ctx.pins[tool].version}`', '`${tool}`']]],
  ['cache-skipped', [['if (existsSync(target)) {', 'if (false) {']]],
  ['flag-ignored', [['if (pathOverride) {', 'if (false) {']]],
  ['flag-version-unchecked', [['if (!suits(spec, pathOverride)) {', 'if (false) {']]],
  ['flag-existence-unchecked', [['if (!isExecutableFile(pathOverride, ctx.platform)) {', 'if (false) {']]],
  ['path-version-unchecked', [['if (onPath && suits(spec, onPath))', 'if (onPath)']]],
  ['path-skipped', [['if (onPath && suits(spec, onPath))', 'if (false)']]],
  ['version-pattern-loose', [['versionPattern: /^minisign 2\\./', 'versionPattern: /^minisign /']]],
  ['glow-version-gated', [["requirement: 'glow',\n    versionPattern: null,", "requirement: 'glow',\n    versionPattern: /^glow /,"]]],
  ['executable-bit-unchecked', [['if (platform !== \'win32\') accessSync(path, constants.X_OK);', '']]],
  ['pathext-dropped', [["['', ...(env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)]", "['']"]]],
  ['path-separator-posix-only', [["const sep = platform === 'win32' ? ';' : ':';", "const sep = ':';"]]],
  ['win32-tar-from-path', [["if (platform === 'win32') {\n    return win32.join", "if (false) {\n    return win32.join"]]],
  ['tar-existence-unchecked', [['if (!tar || !existsSync(tar)) {', 'if (!tar) {']]],
  ['exe-suffix-dropped', [["return platform === 'win32' ? `${tool}.exe` : tool;", 'return tool;']]],
  ['chmod-dropped', [["if (ctx.platform !== 'win32') chmodSync(extracted, 0o755);", '']]],
  ['chmod-on-windows', [["if (ctx.platform !== 'win32') chmodSync(extracted, 0o755);", 'chmodSync(extracted, 0o755);']]],
  ['extract-whole-archive', [["['-xf', archive, '-C', unpacked, pin.member]", "['-xf', archive, '-C', unpacked]"]]],
  ['temp-not-removed', [['rmSync(work, { recursive: true, force: true });', '']]],
  ['member-absence-unchecked', [['if (!existsSync(extracted)) return downloadBlocked', 'if (false) return downloadBlocked']]],
  ['rename-race-rejected', [['if (hasHash(target, binarySha256)) return { ok: true };', '']]],
  ['rename-race-unverified', [['if (hasHash(target, binarySha256)) return { ok: true };', 'if (existsSync(target)) return { ok: true };']]],
  ['has-hash-throws', [['try { return sha256File(path) === sha256; } catch { return false; }', 'return sha256File(path) === sha256;']]],
  ['install-mkdir-uncaught', [['export function installBinary(extracted, target, binarySha256) {\n  try {\n    mkdirSync(join(target, \'..\'), { recursive: true });',
    'export function installBinary(extracted, target, binarySha256) {\n  mkdirSync(join(target, \'..\'), { recursive: true });\n  try {']]],
  ['mkdtemp-uncaught', [
    ["    work = mkdtempSync(join(ctx.binDir, '.tmp-'));\n  } catch (error) {", '  } catch (error) {'],
    ['  try {\n    const archive = join(work, pin.asset);', "  work = mkdtempSync(join(ctx.binDir, '.tmp-'));\n  try {\n    const archive = join(work, pin.asset);"]]],
  ['cache-unreadable-throws', [["return blocked('cache-unreadable', {", "throw error; return blocked('cache-unreadable', {"]]],
  ['cache-unreadable-is-stop', [["return blocked('cache-unreadable', {", "return tampered('cache-unreadable', target, pin.binarySha256, 'unreadable'); return blocked('cache-unreadable', {"]]],
  ['flag-path-relative', [["path: resolve(pathOverride), source: 'flag'", "path: pathOverride, source: 'flag'"]]],
  ['path-entry-relative', [['if (isExecutableFile(candidate, platform)) return resolve(candidate);', 'if (isExecutableFile(candidate, platform)) return candidate;']]],
  ['platform-key-ignored', [['spec.platforms[`${ctx.platform}-${ctx.arch}`]', "spec.platforms['darwin-arm64'] ?? spec.platforms['linux-x64']"]]],
  ['unsupported-message-no-platform', [['download for ${ctx.platform}-${ctx.arch}`', 'download for this platform`']]],
  ['alternatives-no-flag', [['or pass ${spec.flag} <path to ${spec.requirement}>`;', '`;']]],
  ['alternatives-no-path', [['install ${spec.requirement} yourself and put it on PATH, or ', '']]],
  ['blocked-no-expected-hash', [['    expected: `SHA-256 ${pin.sha256}`,\n    fix: `download ${pin.url}, check its SHA-256 is ${pin.sha256} and unpack ${pin.member}; or ${alternatives(tool, spec)}`,\n  });\n}',
    '    fix: alternatives(tool, spec),\n  });\n}']]],
  ['ensure-does-not-refuse', [['if (!result.ok) refuse(result);', '']]],
  ['ca-ignored', [['if (ctx.ca) agentOptions.ca = ctx.ca;', '']]],
  ['default-bin-dir-moved', [["binDir: join(homedir(), '.agentsmyth', 'bin'),", "binDir: join(homedir(), '.agentsmyth'),"]]],
  ['pin-hash-edited', [["'a6e6f0eb5affcd13b730fcd04acc0537c9260ef03eee0b510af2c35255c4273d', 'minisign-linux/x86_64/minisign'",
    "'a6e6f0eb5affcd13b730fcd04acc0537c9260ef03eee0b510af2c35255c4273e', 'minisign-linux/x86_64/minisign'"]]],
  ['pin-member-swapped', [["'minisign-win64/aarch64/minisign.exe'", "'minisign-win64/x86_64/minisign.exe'"]]],
  ['glow-win-arm64-added', [["      'win32-x64': entry(GLOW_BASE,", "      'win32-arm64': entry(GLOW_BASE, 'glow_3.0.0_Windows_x86_64.zip', 'd8907e07436ecbb6738bc0e3bbf8aa6159e351f95082e9db3c3fc4200086f809', 'glow_3.0.0_Windows_x86_64/glow.exe', '0bebd662eb9da86b32b6abeaef10fe448a36d2a2a6aa629098ccd17b13f6cb9c'),\n      'win32-x64': entry(GLOW_BASE,"]]],
  ['import-has-side-effect', [["const MAX_REDIRECTS = 5;", "const MAX_REDIRECTS = 5;\nexistsSync(homedir());"]]],
  ['import-has-deferred-side-effect', [["const MAX_REDIRECTS = 5;", "const MAX_REDIRECTS = 5;\nsetTimeout(() => mkdirSync(join(homedir(), '.agentsmyth', 'bin'), { recursive: true }), 0).unref?.();"]]],
];

function apply(source, edits) {
  let out = source;
  for (const [find, replace] of edits) {
    const count = out.split(find).length - 1;
    if (count !== 1) throw new Error(`mutant pattern occurs ${count} times (expected 1): ${JSON.stringify(find.slice(0, 80))}`);
    out = out.replace(find, () => replace);
  }
  return out;
}

function runSuite(libPath) {
  return new Promise((resolve) => {
    execFile(process.execPath, [SUITE], { env: { ...process.env, TOOLS_LIB: libPath }, timeout: TIMEOUT_MS }, (error) => {
      resolve(error ? 'killed' : 'survived');
    });
  });
}

// The copy keeps the module's relative import of ../src/workflow/validators/approval.mjs working by
// linking `src` to the real source tree.
const work = mkdtempSync(join(tmpdir(), 'mutate-tools-'));
mkdirSync(join(work, 'bin'));
symlinkSync(join(repoRoot, 'src'), join(work, 'src'), 'dir');
const libPath = join(work, 'bin', 'tools.mjs');

let broken = false;
writeFileSync(libPath, SOURCE);
if ((await runSuite(libPath)) !== 'survived') {
  console.error('mutate-tools: the suite fails on the UNMUTATED copy; fix that first');
  broken = true;
}

const survivors = [];
let killed = 0;
if (!broken) {
  for (const [id, edits] of MUTANTS) {
    let mutated;
    try {
      mutated = apply(SOURCE, edits);
    } catch (error) {
      console.log(`[ERROR] ${id}: ${error.message}`);
      survivors.push(`${id} (did not apply)`);
      continue;
    }
    writeFileSync(libPath, mutated);
    const outcome = await runSuite(libPath);
    console.log(`[${outcome === 'killed' ? 'KILLED' : 'SURVIVED'}] ${id}`);
    if (outcome === 'killed') killed++;
    else survivors.push(id);
  }
}

rmSync(work, { recursive: true, force: true });
console.log(`\nmutate-tools: ${MUTANTS.length} mutants, ${killed} killed, ${survivors.length} survived`);
if (broken || survivors.length > 0) {
  if (survivors.length > 0) console.error(`survivors: ${survivors.join(', ')}`);
  process.exit(1);
}
