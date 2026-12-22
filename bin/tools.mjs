// Pinned tool downloader. Commands that need a third-party binary (minisign to make keys and sign,
// glow to render the approve preview) get it from here, never from npm: agentsmyth has no runtime
// dependencies, so it fetches the tool's own release and proves it is the expected one first.
//
// Resolution order, first hit wins:
//   1. an explicit --<tool>-path (minisign must report 2.x, or the command is BLOCKED);
//   2. the tool on PATH (minisign only if it reports 2.x; a 0.12 binary is skipped);
//   3. a copy installed earlier under ~/.agentsmyth/bin/<tool>-<version>/, re-hashed on every use;
//   4. a download of the pinned release asset, checked against the pinned archive SHA-256, unpacked
//      with the system tar, and checked again against the pinned binary SHA-256.
// A hash mismatch at step 3 or 4 is tampering (STOP, exit 3). Every other failure is a setup
// problem (BLOCKED, exit 2) that names the asset URL, its SHA-256 and both ways round it.
//
// Importing this module does nothing: no network, no file access. Only resolveTool/ensureTool act.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { accessSync, chmodSync, constants, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import https from 'node:https';
import { homedir } from 'node:os';
import { join, resolve, win32 } from 'node:path';
// Shipped in the npm package via package.json `files`, so this path resolves both in the source
// repo and in an install. The refusal text must come from here, never from a copy.
import { refuse } from '../src/workflow/validators/approval.mjs';

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 30_000;
const VERSION_PROBE_TIMEOUT_MS = 5_000;
const TAR_TIMEOUT_MS = 120_000;

// ─── Pins ────────────────────────────────────────────────────────────────────
//
// Values read from each project's official release on 2026-12-20 (provenance and the commands that
// reproduce them: test/fixtures/tools/README.md):
//   minisign 2.0.1 — each archive's .minisig2 verified against minisign's SLH-DSA release key
//                    (key id EC397B3FC88C4E9D) before its SHA-256 was recorded;
//   glow v3.0.0    — archive SHA-256 from the release's checksums.txt, matching GitHub's asset digest.
// binarySha256 is the extracted member. Keys are `${process.platform}-${process.arch}`; a platform
// with no entry gets the "no pinned download" message. glow publishes no Windows arm64 asset.

const MINISIGN_BASE = 'https://github.com/jedisct1/minisign/releases/download/2.0.1';
const GLOW_BASE = 'https://github.com/charmbracelet/glow/releases/download/v3.0.0';

function entry(base, asset, sha256, member, binarySha256) {
  return Object.freeze({ asset, url: `${base}/${asset}`, sha256, member, binarySha256 });
}

export const PINS = Object.freeze({
  minisign: Object.freeze({
    version: '2.0.1',
    flag: '--minisign-path',
    requirement: 'minisign 2.x',
    versionPattern: /^minisign 2\./,
    platforms: Object.freeze({
      'darwin-x64': entry(MINISIGN_BASE, 'minisign-2.0.1-macos.zip',
        'ee31659a00637be255009ebfe056a3cd99d7fce08bc4e48dfdabf7e89c95aea6', 'minisign',
        'f0bf67c934607dbd08b3933cfeebcd65998a2b67f745fe3fb74b58da002da4d8'),
      'darwin-arm64': entry(MINISIGN_BASE, 'minisign-2.0.1-macos.zip',
        'ee31659a00637be255009ebfe056a3cd99d7fce08bc4e48dfdabf7e89c95aea6', 'minisign',
        'f0bf67c934607dbd08b3933cfeebcd65998a2b67f745fe3fb74b58da002da4d8'),
      'linux-x64': entry(MINISIGN_BASE, 'minisign-2.0.1-linux.tar.gz',
        'a6e6f0eb5affcd13b730fcd04acc0537c9260ef03eee0b510af2c35255c4273d', 'minisign-linux/x86_64/minisign',
        '6f3e974ca588f930b0619063f8d81b99541755c53589b6d81869e126f58e5b0b'),
      'linux-arm64': entry(MINISIGN_BASE, 'minisign-2.0.1-linux.tar.gz',
        'a6e6f0eb5affcd13b730fcd04acc0537c9260ef03eee0b510af2c35255c4273d', 'minisign-linux/aarch64/minisign',
        '1de7708fafa3777ee01626e7a4fbf4f2b28a4f639a07a36a35eb7d06e36643d6'),
      'win32-x64': entry(MINISIGN_BASE, 'minisign-2.0.1-win64.zip',
        'c96dba875b7b8ad9c0e5f1341182ee1854f03f8b0315dfd7faa39a9770297bf9', 'minisign-win64/x86_64/minisign.exe',
        '6a77aa1044fcb96f507263baeca5e895193e41608de759ef8e8f7e6d210bf438'),
      'win32-arm64': entry(MINISIGN_BASE, 'minisign-2.0.1-win64.zip',
        'c96dba875b7b8ad9c0e5f1341182ee1854f03f8b0315dfd7faa39a9770297bf9', 'minisign-win64/aarch64/minisign.exe',
        '8d0475baa27cb2dd58cca996b25e9f21f13fb1e0e8647e0f66d83f45999d05e2'),
    }),
  }),
  glow: Object.freeze({
    version: '3.0.0',
    flag: '--glow-path',
    requirement: 'glow',
    versionPattern: null,
    platforms: Object.freeze({
      'darwin-x64': entry(GLOW_BASE, 'glow_3.0.0_Darwin_x86_64.tar.gz',
        'b911b90622e686d44bc072112898584a601ed8353276b735835d8cdbcc27f660', 'glow_3.0.0_Darwin_x86_64/glow',
        '2764f9b9d093c5e836732b3d857e47498bb64469462b285f1b6b7b4116468feb'),
      'darwin-arm64': entry(GLOW_BASE, 'glow_3.0.0_Darwin_arm64.tar.gz',
        '4b8a9a32412c0525e4c239e65171706fc5beb6d423608d99fe16788d47b345d3', 'glow_3.0.0_Darwin_arm64/glow',
        '388f3c8cdad7a6c32ae9c21e8821c127395d1f93a51834bf0ff4929c9bc716b2'),
      'linux-x64': entry(GLOW_BASE, 'glow_3.0.0_Linux_x86_64.tar.gz',
        '13e05e4b2acc18d2aee44291aefe6325b077ec321b631a0cfa780e8e3bc33f78', 'glow_3.0.0_Linux_x86_64/glow',
        'ee68de36f7ee162fe6656d35928ba4dfb44b4861dffab3e2b6255d1a3d7a13ea'),
      'linux-arm64': entry(GLOW_BASE, 'glow_3.0.0_Linux_arm64.tar.gz',
        '810c39f4691feb75e675a5f5f54b9fa091354e7599d9cf9c9fc9b97e47a99759', 'glow_3.0.0_Linux_arm64/glow',
        '6399cbf0277be0d5125a0c18d2830e419557c3090fed4f6fa3c8253413c2e9f4'),
      'win32-x64': entry(GLOW_BASE, 'glow_3.0.0_Windows_x86_64.zip',
        'd8907e07436ecbb6738bc0e3bbf8aa6159e351f95082e9db3c3fc4200086f809', 'glow_3.0.0_Windows_x86_64/glow.exe',
        '0bebd662eb9da86b32b6abeaef10fe448a36d2a2a6aa629098ccd17b13f6cb9c'),
    }),
  }),
});

// ─── Small helpers ───────────────────────────────────────────────────────────

export function binaryName(tool, platform) {
  return platform === 'win32' ? `${tool}.exe` : tool;
}

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

// The cache directory carries the pinned version, so a later agentsmyth that pins a newer release
// never mistakes the older, legitimately different binary for a tampered one.
export function installPath(tool, ctx) {
  return join(ctx.binDir, `${tool}-${ctx.pins[tool].version}`, binaryName(tool, ctx.platform));
}

function isExecutableFile(path, platform) {
  try {
    if (!statSync(path).isFile()) return false;
    if (platform !== 'win32') accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

// Walks PATH by hand: no shell, and the same behaviour on every platform. On Windows each PATHEXT
// extension is tried, as cmd.exe would. `platform` picks the PATH separator and extensions; paths
// are joined the host's way, which is the same platform outside the suite. A relative PATH entry
// (such as `.`) is resolved, so the result stays valid if the caller later changes directory.
export function findOnPath(name, env, platform) {
  const pathValue = env.PATH ?? env.Path ?? '';
  const sep = platform === 'win32' ? ';' : ':';
  const exts = platform === 'win32' ? ['', ...(env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)] : [''];
  for (const dir of pathValue.split(sep)) {
    if (!dir) continue;
    for (const ext of exts) {
      const candidate = join(dir, name + ext);
      if (isExecutableFile(candidate, platform)) return resolve(candidate);
    }
  }
  return null;
}

// Windows ships bsdtar as System32\tar.exe, which reads .zip. A bare `tar` there may be Git Bash's
// GNU tar, which does not, so Windows always uses the System32 path.
export function tarCommandFor(platform, env) {
  if (platform === 'win32') {
    return win32.join(env.SystemRoot ?? env.SYSTEMROOT ?? 'C:\\Windows', 'System32', 'tar.exe');
  }
  return findOnPath('tar', env, platform);
}

// Returns the first line minisign/glow print for -v / --version, or null if the binary will not run.
export function probeVersion(path, args) {
  try {
    const out = execFileSync(path, args, { encoding: 'utf8', timeout: VERSION_PROBE_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'pipe'] });
    return out.trim().split('\n')[0] ?? '';
  } catch {
    return null;
  }
}

function suits(spec, path) {
  if (!spec.versionPattern) return true;
  const version = probeVersion(path, ['-v']);
  return version !== null && spec.versionPattern.test(version);
}

// ─── Failures ────────────────────────────────────────────────────────────────

function alternatives(tool, spec) {
  return `install ${spec.requirement} yourself and put it on PATH, or pass ${spec.flag} <path to ${spec.requirement}>`;
}

function blocked(reason, fields) {
  return { ok: false, kind: 'blocked', reason, ...fields };
}

function downloadBlocked(tool, spec, pin, reason, detail) {
  return blocked(reason, {
    rule: `could not install ${tool} ${spec.version}: ${detail}`,
    subject: pin.url,
    expected: `SHA-256 ${pin.sha256}`,
    fix: `download ${pin.url}, check its SHA-256 is ${pin.sha256} and unpack ${pin.member}; or ${alternatives(tool, spec)}`,
  });
}

function tampered(reason, subject, expected, actual) {
  return { ok: false, kind: 'stop', reason, subject, expected, actual };
}

// ─── Download ────────────────────────────────────────────────────────────────

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

// Streams `url` to `dest`, hashing as it goes. Follows up to MAX_REDIRECTS redirects, each of which
// must stay on https:. The agent honours HTTPS_PROXY/https_proxy and NO_PROXY/no_proxy through
// Node's built-in proxy support, which tunnels with CONNECT.
export function download(url, dest, ctx, hops = 0) {
  return new Promise((resolve) => {
    let target;
    try { target = new URL(url); } catch { resolve({ ok: false, reason: 'bad-url', detail: `not a URL: ${url}` }); return; }
    if (target.protocol !== 'https:') {
      resolve({ ok: false, reason: 'insecure-url', detail: `refusing a non-HTTPS location (${target.protocol}//${target.host})` });
      return;
    }
    const agentOptions = { proxyEnv: ctx.env, keepAlive: false };
    if (ctx.ca) agentOptions.ca = ctx.ca;
    const agent = new https.Agent(agentOptions);
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      agent.destroy();
      resolve(result);
    };
    const request = https.get(target, { agent }, (response) => {
      const status = response.statusCode;
      if (REDIRECTS.has(status) && response.headers.location) {
        response.resume();
        if (hops >= MAX_REDIRECTS) { done({ ok: false, reason: 'too-many-redirects', detail: `more than ${MAX_REDIRECTS} redirects` }); return; }
        const next = new URL(response.headers.location, target).href;
        download(next, dest, ctx, hops + 1).then(done);
        return;
      }
      if (status < 200 || status > 299) {
        response.resume();
        done({ ok: false, reason: 'http-status', detail: `HTTP ${status} from ${target.host}` });
        return;
      }
      const hash = createHash('sha256');
      const file = createWriteStream(dest);
      response.on('data', (chunk) => hash.update(chunk));
      response.on('error', (error) => { file.destroy(); done({ ok: false, reason: 'network', detail: error.message }); });
      file.on('error', (error) => { response.destroy(); done({ ok: false, reason: 'write', detail: error.message }); });
      file.on('finish', () => done({ ok: true, sha256: hash.digest('hex') }));
      response.pipe(file);
    });
    request.setTimeout(ctx.timeoutMs ?? TIMEOUT_MS, () => {
      request.destroy(new Error(`no response within ${ctx.timeoutMs ?? TIMEOUT_MS} ms`));
    });
    request.on('error', (error) => done({ ok: false, reason: 'network', detail: error.message }));
  });
}

// ─── Install ─────────────────────────────────────────────────────────────────

// Moves a verified binary into place. The rename is atomic within binDir. Windows refuses to replace
// a file another process has open; if a concurrent install already put the same verified binary
// there, that is the outcome we wanted, so it counts as installed.
export function installBinary(extracted, target, binarySha256) {
  try {
    mkdirSync(join(target, '..'), { recursive: true });
    renameSync(extracted, target);
    return { ok: true };
  } catch (error) {
    if (hasHash(target, binarySha256)) return { ok: true };
    return { ok: false, detail: error.code ?? error.message };
  }
}

// True only for a readable file with that hash; a missing path or a directory is simply false.
function hasHash(path, sha256) {
  try { return sha256File(path) === sha256; } catch { return false; }
}

// ─── Resolution ──────────────────────────────────────────────────────────────

export function defaultContext() {
  return {
    platform: process.platform,
    arch: process.arch,
    env: process.env,
    binDir: join(homedir(), '.agentsmyth', 'bin'),
    pins: PINS,
  };
}

// Resolves a tool to an absolute path without exiting. Returns { ok: true, path, source } with
// source 'flag' | 'path' | 'cache' | 'download', or { ok: false, kind: 'stop' | 'blocked', … } in
// the shape refuse() takes. `ctx` defaults to the real process; the suite passes its own.
export async function resolveTool(tool, { pathOverride } = {}, ctx = defaultContext()) {
  const spec = ctx.pins[tool];
  if (!spec) throw new TypeError(`resolveTool: unknown tool ${JSON.stringify(tool)}`);

  // 1. Explicit path: the user chose this binary, so a wrong one is reported, not replaced.
  if (pathOverride) {
    if (!isExecutableFile(pathOverride, ctx.platform)) {
      return blocked('override-missing', {
        rule: `${spec.flag} does not point to an executable file`,
        subject: pathOverride,
        fix: `pass ${spec.flag} <path to ${spec.requirement}>, or omit it to let agentsmyth install ${tool} ${spec.version}`,
      });
    }
    if (!suits(spec, pathOverride)) {
      return blocked('override-wrong-version', {
        rule: `${spec.flag} is not ${spec.requirement}`,
        subject: pathOverride,
        expected: spec.requirement,
        actual: probeVersion(pathOverride, ['-v']) ?? 'no version output',
        fix: `pass ${spec.flag} <path to ${spec.requirement}>, or omit it to let agentsmyth install ${tool} ${spec.version}`,
      });
    }
    return { ok: true, path: resolve(pathOverride), source: 'flag' };
  }

  // 2. PATH.
  const onPath = findOnPath(binaryName(tool, ctx.platform), ctx.env, ctx.platform);
  if (onPath && suits(spec, onPath)) return { ok: true, path: onPath, source: 'path' };

  const pin = spec.platforms[`${ctx.platform}-${ctx.arch}`];
  if (!pin) {
    return blocked('unsupported-platform', {
      rule: `no pinned ${tool} ${spec.version} download for ${ctx.platform}-${ctx.arch}`,
      subject: tool,
      fix: alternatives(tool, spec),
    });
  }

  // 3. An earlier install, re-hashed every time: a file that no longer matches the pin was changed.
  const target = installPath(tool, ctx);
  if (existsSync(target)) {
    let actual;
    try {
      actual = sha256File(target);
    } catch (error) {
      // Something that is not a readable file (a directory, say) is in the way. That is a setup
      // problem, not evidence that the binary was changed.
      return blocked('cache-unreadable', {
        rule: `cannot read the installed ${tool} at ${target} (${error.code ?? error.message})`,
        subject: target,
        expected: `a file with SHA-256 ${pin.binarySha256}`,
        fix: `remove ${target} so agentsmyth can install ${tool} ${spec.version} again; or ${alternatives(tool, spec)}`,
      });
    }
    if (actual !== pin.binarySha256) return tampered('cached-binary-changed', target, pin.binarySha256, actual);
    return { ok: true, path: target, source: 'cache' };
  }

  // 4. Download, check, unpack, check again, install.
  const tar = ctx.tar !== undefined ? ctx.tar : tarCommandFor(ctx.platform, ctx.env);
  if (!tar || !existsSync(tar)) {
    return blocked('no-tar', {
      rule: `cannot unpack ${pin.asset}: no tar command found${ctx.platform === 'win32' ? ` at ${tar}` : ' on PATH'}`,
      subject: tool,
      expected: `SHA-256 ${pin.sha256}`,
      fix: `download ${pin.url}, check its SHA-256 is ${pin.sha256} and unpack ${pin.member}; or ${alternatives(tool, spec)}`,
    });
  }
  // Every temporary file lives inside binDir, on the same filesystem as the target, so the final
  // rename is atomic and two installs racing each other never expose a half-written binary. An
  // existing binDir can still be unwritable (left root-owned by a sudo run), so the temporary
  // directory is created inside the same check.
  let work;
  try {
    mkdirSync(ctx.binDir, { recursive: true });
    work = mkdtempSync(join(ctx.binDir, '.tmp-'));
  } catch (error) {
    return downloadBlocked(tool, spec, pin, 'bin-dir', `cannot write to ${ctx.binDir} (${error.code ?? error.message})`);
  }
  try {
    const archive = join(work, pin.asset);
    const fetched = await download(pin.url, archive, ctx);
    if (!fetched.ok) return downloadBlocked(tool, spec, pin, fetched.reason, fetched.detail);
    if (fetched.sha256 !== pin.sha256) return tampered('archive-checksum-mismatch', pin.url, pin.sha256, fetched.sha256);

    const unpacked = join(work, 'x');
    mkdirSync(unpacked);
    try {
      execFileSync(tar, ['-xf', archive, '-C', unpacked, pin.member], { stdio: ['ignore', 'pipe', 'pipe'], timeout: TAR_TIMEOUT_MS });
    } catch (error) {
      const stderr = error.stderr ? String(error.stderr).trim().split('\n')[0] : error.message;
      return downloadBlocked(tool, spec, pin, 'unpack', `tar could not unpack ${pin.member} (${stderr})`);
    }
    const extracted = join(unpacked, pin.member);
    if (!existsSync(extracted)) return downloadBlocked(tool, spec, pin, 'unpack', `${pin.member} missing from ${pin.asset}`);
    const binaryHash = sha256File(extracted);
    if (binaryHash !== pin.binarySha256) return tampered('binary-checksum-mismatch', `${pin.url} → ${pin.member}`, pin.binarySha256, binaryHash);
    if (ctx.platform !== 'win32') chmodSync(extracted, 0o755);

    const placed = installBinary(extracted, target, pin.binarySha256);
    if (!placed.ok) return downloadBlocked(tool, spec, pin, 'install', `cannot move the binary to ${target} (${placed.detail})`);
    return { ok: true, path: target, source: 'download' };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// What commands call: the tool's absolute path, or a STOP/BLOCKED refusal and exit. `ctx` exists for
// the suite; no flag or environment variable reaches it.
export async function ensureTool(tool, options = {}, ctx = defaultContext()) {
  const result = await resolveTool(tool, options, ctx);
  if (!result.ok) refuse(result);
  return result.path;
}
