#!/usr/bin/env node
// Tests for bin/tools.mjs, the pinned tool downloader. Every request goes to loopback: a local HTTPS
// server (test-only certificate in test/fixtures/tools/) stands in for GitHub releases, and a local
// CONNECT proxy stands in for a corporate one. Archives are built at run time with the system tar,
// so no binary is committed. The real pinned downloads are exercised once, by hand, at Test.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const FX = join(repoRoot, 'test/fixtures/tools');
// TOOLS_LIB lets the mutation harness point the suite at a mutated COPY, never the tracked file.
const LIB = process.env.TOOLS_LIB || join(repoRoot, 'bin/tools.mjs');
const tools = await import(pathToFileURL(LIB).href);
const approval = await import(pathToFileURL(join(repoRoot, 'src/workflow/validators/approval.mjs')).href);
const execFileP = promisify(execFile);

let passed = 0;
let failed = 0;
function check(id, description, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`[PASS] ${id}: ${description}`);
  } else {
    failed++;
    console.log(`[FAIL] ${id}: ${description}${detail ? `\n       ${detail}` : ''}`);
  }
}

const cleanup = [];
function scratch(prefix) {
  const dir = mkdtempSync(join(tmpdir(), `tools-${prefix}-`));
  cleanup.push(dir);
  return dir;
}
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const CA = readFileSync(join(FX, 'localhost.crt'));
const HOST_TAR = tools.findOnPath('tar', process.env, process.platform);
const BSDTAR = HOST_TAR ? /bsdtar/.test(execFileSync(HOST_TAR, ['--version'], { encoding: 'utf8' })) : false;
const HOST = `${process.platform}-${process.arch}`;

// A stub executable: a shell script printing `version` for any arguments.
function stub(dir, name, version) {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, name);
  writeFileSync(path, `#!/bin/sh\necho "${version}"\n`);
  chmodSync(path, 0o755);
  return path;
}

// Builds an archive holding `member` (plus an AppleDouble-style junk file next to it, which a
// whole-archive extract would also unpack). Returns { path, bytes, binary }. The top-level entries
// are named explicitly rather than archived as `.`: that would store `./member`, which bsdtar
// matches against `member` but GNU tar does not, and the real release archives carry no `./`.
function makeArchive(kind, member, binaryContent) {
  const dir = scratch('arc');
  const src = join(dir, 'src');
  mkdirSync(join(src, dirname(member)), { recursive: true });
  writeFileSync(join(src, member), binaryContent);
  chmodSync(join(src, member), 0o644);
  writeFileSync(join(src, dirname(member), `._${basename(member)}`), 'junk');
  const out = join(dir, kind === 'zip' ? 'a.zip' : 'a.tar.gz');
  const entries = readdirSync(src);
  const args = kind === 'zip' ? ['-a', '-cf', out, '-C', src, ...entries] : ['-czf', out, '-C', src, ...entries];
  execFileSync(HOST_TAR, args);
  return { path: out, bytes: readFileSync(out), binary: Buffer.from(binaryContent) };
}

// ─── Local HTTPS server and CONNECT proxy ────────────────────────────────────

const routes = new Map();
let requests = [];
const server = https.createServer({ key: readFileSync(join(FX, 'localhost.key')), cert: CA }, (req, res) => {
  requests.push(req.url);
  const route = routes.get(req.url);
  if (!route) { res.statusCode = 404; res.end('not found'); return; }
  route(req, res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const BASE = `https://127.0.0.1:${PORT}`;

const connects = [];
const proxy = http.createServer().on('connect', (req, sock, head) => {
  connects.push(req.url);
  const [h, p] = req.url.split(':');
  const up = net.connect(Number(p), h, () => { sock.write('HTTP/1.1 200 Connection Established\r\n\r\n'); up.write(head); up.pipe(sock); sock.pipe(up); });
  up.on('error', () => sock.destroy());
  sock.on('error', () => up.destroy());
});
await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
const PROXY = `http://127.0.0.1:${proxy.address().port}`;

// A port nothing listens on, for the unreachable case.
const closedPort = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

const serve = (path, bytes) => routes.set(path, (_req, res) => res.end(bytes));
const redirect = (from, to) => routes.set(from, (_req, res) => { res.statusCode = 302; res.setHeader('location', to); res.end(); });

// Pins for one tool on one platform, pointing at the local server.
function pinsFor(tool, key, archive, overrides = {}) {
  const spec = tools.PINS[tool];
  const member = overrides.member ?? (tool === 'minisign' ? 'minisign-test/minisign' : 'glow-test/glow');
  const pin = {
    asset: overrides.asset ?? basename(archive?.path ?? 'none.tar.gz'),
    url: overrides.url ?? `${BASE}/${tool}/${basename(archive?.path ?? 'none')}`,
    sha256: overrides.sha256 ?? sha(archive.bytes),
    member,
    binarySha256: overrides.binarySha256 ?? sha(archive.binary),
  };
  return { ...tools.PINS, [tool]: { ...spec, platforms: { [key]: pin } } };
}

function ctxFor(pins, extra = {}) {
  return {
    platform: process.platform,
    arch: process.arch,
    env: { PATH: '' },
    binDir: join(scratch('bin'), 'bin'),
    pins,
    ca: CA,
    tar: HOST_TAR,
    timeoutMs: 2000,
    ...extra,
  };
}

const tmpLeft = (binDir) => existsSync(binDir) && readdirSync(binDir).some((n) => n.startsWith('.tmp-'));

// Runs ensureTool in a child process (exit codes are the point) with the given context.
async function childEnsure(tool, ctx, options = {}) {
  const dir = scratch('child');
  const runner = join(dir, 'run.mjs');
  writeFileSync(runner, `
    import { readFileSync } from 'node:fs';
    const tools = await import(${JSON.stringify(pathToFileURL(LIB).href)});
    const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
    cfg.ctx.ca = readFileSync(cfg.caPath);
    const path = await tools.ensureTool(cfg.tool, cfg.options, cfg.ctx);
    console.log('PATH=' + path);
  `);
  const cfgPath = join(dir, 'cfg.json');
  writeFileSync(cfgPath, JSON.stringify({ tool, options, caPath: join(FX, 'localhost.crt'), ctx: { ...ctx, ca: undefined } }));
  try {
    const { stdout, stderr } = await execFileP(process.execPath, [runner, cfgPath]);
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
  }
}

const message = (r) => approval.formatRefusal(r);

// ─── Fixture: archives store members exactly as the real releases do ─────────

{
  // GNU tar (Linux CI) extracts a named member only when the stored name matches it exactly, so a
  // fixture storing `./member` passes on bsdtar and fails on Linux. The real release archives store
  // plain names (`minisign-linux/x86_64/minisign`), and so must the fixtures.
  const probe = makeArchive('tar.gz', 'fixture-test/tool', 'fixture');
  const names = execFileSync(HOST_TAR, ['-tzf', probe.path], { encoding: 'utf8' }).trim().split('\n');
  check('FX-member-names', 'a built archive stores the member under its exact name, with no ./ prefix',
    names.includes('fixture-test/tool') && !names.some((n) => n.startsWith('./')), names.join(', '));
}

// ─── R1: the pinned table ────────────────────────────────────────────────────

{
  const HEX = /^[0-9a-f]{64}$/;
  let shapeOk = true;
  const bad = [];
  for (const [tool, spec] of Object.entries(tools.PINS)) {
    for (const [key, pin] of Object.entries(spec.platforms)) {
      const urlRe = new RegExp(`^https://github\\.com/[\\w.-]+/[\\w.-]+/releases/download/[^/]*${spec.version.replace(/\./g, '\\.')}[^/]*/${pin.asset.replace(/\./g, '\\.')}$`);
      const ok = HEX.test(pin.sha256) && HEX.test(pin.binarySha256) && urlRe.test(pin.url) && pin.member.length > 0
        && basename(pin.member).startsWith(tool) && Object.isFrozen(pin);
      if (!ok) { shapeOk = false; bad.push(`${tool} ${key}`); }
    }
  }
  check('R1-shape', 'every pin has 64-hex hashes, a GitHub release URL for its version, a member path, and is frozen', shapeOk, bad.join(', '));
  const keys = (tool) => Object.keys(tools.PINS[tool].platforms).sort().join(',');
  check('R1-minisign-platforms', 'minisign is pinned for darwin, linux and win32 on x64 and arm64 (Q1)',
    keys('minisign') === 'darwin-arm64,darwin-x64,linux-arm64,linux-x64,win32-arm64,win32-x64', keys('minisign'));
  check('R1-glow-platforms', 'glow is pinned for the same set minus win32-arm64, which has no asset (Q1)',
    keys('glow') === 'darwin-arm64,darwin-x64,linux-arm64,linux-x64,win32-x64', keys('glow'));
  check('R1-versions', 'the pinned versions are minisign 2.0.1 and glow 3.0.0',
    tools.PINS.minisign.version === '2.0.1' && tools.PINS.glow.version === '3.0.0');
  check('R1-frozen', 'the table cannot be modified at run time', Object.isFrozen(tools.PINS) && Object.isFrozen(tools.PINS.minisign.platforms));

  // Q4: each pinned minisign archive hash is the digest minisign's release key signed.
  const releaseKey = 'untrusted comment: minisign public key EC397B3FC88C4E9D\nU0ydTozIP3s57PgrY/1q9ZDA1h28+6Yg2Omth5KCXI18cSA/YcLZe3ks\n';
  const assets = new Map(Object.values(tools.PINS.minisign.platforms).map((p) => [p.asset, p.sha256]));
  for (const [asset, digest] of assets) {
    const sigText = readFileSync(join(FX, `${asset}.minisig2`), 'utf8');
    const r = approval.verifyDigest(releaseKey, digest, sigText);
    check(`R1-signed-${asset}`, `the pinned SHA-256 of ${asset} is what minisign's release key signed`,
      r.ok && r.keyId === 'EC397B3FC88C4E9D' && r.trustedComment.includes(asset), JSON.stringify(r));
  }
  check('R1-signed-count', 'all three minisign assets have a committed signature', assets.size === 3);
}

// ─── RI7: provenance note matches the table ──────────────────────────────────

{
  const readme = readFileSync(join(FX, 'README.md'), 'utf8');
  const missing = [];
  for (const [tool, spec] of Object.entries(tools.PINS)) {
    for (const [key, pin] of Object.entries(spec.platforms)) {
      for (const value of [pin.asset, pin.sha256, pin.binarySha256, pin.member]) {
        if (!readme.includes(value)) missing.push(`${tool} ${key}: ${value}`);
      }
    }
  }
  check('RI7-readme-matches', 'the provenance README records every pinned asset, member and hash', missing.length === 0, missing.slice(0, 3).join('; '));
}

// ─── R2: resolution order ────────────────────────────────────────────────────

{
  const archive = makeArchive('tar.gz', 'minisign-test/minisign', 'binary-v1');
  serve('/minisign/a.tar.gz', archive.bytes);
  const pins = pinsFor('minisign', HOST, archive);

  const good = stub(scratch('stub'), 'minisign', 'minisign 2.0.1');
  requests = [];
  const flag = await tools.resolveTool('minisign', { pathOverride: good }, ctxFor(pins));
  check('R2-flag-wins', 'an explicit --minisign-path that reports 2.x is used, with no request', flag.ok && flag.source === 'flag' && flag.path === good && requests.length === 0, JSON.stringify(flag));

  const missing = await tools.resolveTool('minisign', { pathOverride: join(scratch('x'), 'nope') }, ctxFor(pins));
  check('R2-flag-missing', 'a --minisign-path that does not exist is BLOCKED, not replaced', !missing.ok && missing.kind === 'blocked' && missing.reason === 'override-missing');

  const old = stub(scratch('stub'), 'minisign', 'minisign 0.12');
  const wrong = await tools.resolveTool('minisign', { pathOverride: old }, ctxFor(pins));
  check('R2-flag-wrong-version', 'a --minisign-path reporting 0.12 is BLOCKED and names the flag (A2)',
    !wrong.ok && wrong.kind === 'blocked' && wrong.reason === 'override-wrong-version' && message(wrong).includes('--minisign-path') && message(wrong).includes('minisign 0.12'), message(wrong));

  const pathDir = scratch('path');
  stub(pathDir, 'minisign', 'minisign 2.0.1');
  requests = [];
  const onPath = await tools.resolveTool('minisign', {}, ctxFor(pins, { env: { PATH: pathDir } }));
  check('R2-path-wins', 'minisign 2.x on PATH is used, with no request', onPath.ok && onPath.source === 'path' && onPath.path === join(pathDir, 'minisign') && requests.length === 0, JSON.stringify(onPath));

  const oldDir = scratch('path');
  stub(oldDir, 'minisign', 'minisign 0.12');
  const skip = await tools.resolveTool('minisign', {}, ctxFor(pins, { env: { PATH: oldDir } }));
  check('R2-path-012-skipped', 'minisign 0.12 on PATH is skipped and 2.0.1 is installed instead', skip.ok && skip.source === 'download', JSON.stringify(skip));

  const broken = scratch('path');
  writeFileSync(join(broken, 'minisign'), 'not executable');
  const notExec = await tools.resolveTool('minisign', {}, ctxFor(pins, { env: { PATH: broken } }));
  check('R2-path-non-executable', 'a non-executable file named minisign on PATH is not used', notExec.ok && notExec.source === 'download');

  const nonExecGlow = scratch('path');
  writeFileSync(join(nonExecGlow, 'glow'), 'not executable');
  const glowNoExecArchive = makeArchive('tar.gz', 'glow-test/glow', 'g0');
  serve('/r2/glow-noexec.tar.gz', glowNoExecArchive.bytes);
  const glowNoExecPins = pinsFor('glow', HOST, glowNoExecArchive, { url: `${BASE}/r2/glow-noexec.tar.gz` });
  const ne = await tools.resolveTool('glow', {}, ctxFor(glowNoExecPins, { env: { PATH: nonExecGlow } }));
  check('R2-path-non-executable-glow', 'a non-executable glow on PATH is not used (glow has no version probe to catch it)', ne.ok && ne.source === 'download', JSON.stringify(ne));

  const glowDir = scratch('path');
  stub(glowDir, 'glow', '');
  const glowPins = pinsFor('glow', HOST, makeArchive('tar.gz', 'glow-test/glow', 'g'));
  const glow = await tools.resolveTool('glow', {}, ctxFor(glowPins, { env: { PATH: glowDir } }));
  check('R2-glow-any-version', 'glow on PATH is used whatever version it reports (A1)', glow.ok && glow.source === 'path');

  const ctx = ctxFor(pins);
  const first = await tools.resolveTool('minisign', {}, ctx);
  requests = [];
  const second = await tools.resolveTool('minisign', {}, ctx);
  check('R2-cache-wins', 'a verified earlier install is reused, with no request', first.source === 'download' && second.ok && second.source === 'cache' && second.path === first.path && requests.length === 0);
  check('R2-versioned-cache', 'the install lives in a versioned directory under binDir',
    first.path === join(ctx.binDir, 'minisign-2.0.1', 'minisign'), first.path);

  // A relative --minisign-path or PATH entry comes back absolute, so it still names the binary if
  // the caller later changes directory.
  const relFlag = await tools.resolveTool('minisign', { pathOverride: relative(process.cwd(), good) }, ctxFor(pins));
  check('R2-flag-absolute', 'a relative --minisign-path is returned as an absolute path',
    relFlag.ok && isAbsolute(relFlag.path) && relFlag.path === good, JSON.stringify(relFlag));
  const relPath = await tools.resolveTool('minisign', {}, ctxFor(pins, { env: { PATH: relative(process.cwd(), pathDir) } }));
  check('R2-path-absolute', 'a relative PATH entry gives an absolute path',
    relPath.ok && relPath.source === 'path' && isAbsolute(relPath.path) && relPath.path === join(pathDir, 'minisign'), JSON.stringify(relPath));
}

// ─── R3: download behaviour ──────────────────────────────────────────────────

{
  const archive = makeArchive('tar.gz', 'minisign-test/minisign', 'binary-r3');
  serve('/r3/asset.tar.gz', archive.bytes);
  redirect('/r3/hop1', `${BASE}/r3/hop2`);
  redirect('/r3/hop2', '/r3/asset.tar.gz');
  const chain = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/hop1` })));
  check('R3-redirect-chain', 'an absolute and a relative redirect are both followed', chain.ok && chain.source === 'download', JSON.stringify(chain));

  for (let i = 0; i < 7; i++) redirect(`/r3/loop${i}`, `${BASE}/r3/loop${i + 1}`);
  const loop = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/loop0` })));
  check('R3-too-many-redirects', 'more than five redirects is BLOCKED', !loop.ok && loop.kind === 'blocked' && loop.reason === 'too-many-redirects', JSON.stringify(loop));

  const fiveHops = ['/r3/f0', '/r3/f1', '/r3/f2', '/r3/f3', '/r3/f4'];
  fiveHops.forEach((p, i) => redirect(p, i + 1 < fiveHops.length ? fiveHops[i + 1] : '/r3/asset.tar.gz'));
  const five = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/f0` })));
  check('R3-five-redirects-ok', 'exactly five redirects are allowed', five.ok, JSON.stringify(five));

  const sixHops = ['/r3/s0', '/r3/s1', '/r3/s2', '/r3/s3', '/r3/s4', '/r3/s5'];
  sixHops.forEach((p, i) => redirect(p, i + 1 < sixHops.length ? sixHops[i + 1] : '/r3/asset.tar.gz'));
  const six = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/s0` })));
  check('R3-six-redirects-refused', 'a sixth redirect is refused even when its target exists', !six.ok && six.reason === 'too-many-redirects', JSON.stringify(six));

  redirect('/r3/downgrade', `http://127.0.0.1:${PORT}/r3/asset.tar.gz`);
  const down = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/downgrade` })));
  check('R3-http-redirect-refused', 'a redirect to http: is refused', !down.ok && down.reason === 'insecure-url', JSON.stringify(down));

  const plain = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `http://127.0.0.1:${PORT}/r3/asset.tar.gz` })));
  check('R3-http-url-refused', 'a non-HTTPS pinned URL is refused before any connection', !plain.ok && plain.reason === 'insecure-url');

  connects.length = 0;
  const viaProxy = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/asset.tar.gz` }), { env: { PATH: '', HTTPS_PROXY: PROXY } }));
  check('R3-proxy-connect', 'HTTPS_PROXY tunnels the download with one CONNECT to the server',
    viaProxy.ok && connects.length === 1 && connects[0] === `127.0.0.1:${PORT}`, JSON.stringify({ viaProxy, connects }));

  connects.length = 0;
  const lower = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/asset.tar.gz` }), { env: { PATH: '', https_proxy: PROXY } }));
  check('R3-proxy-lowercase', 'https_proxy is honoured too', lower.ok && connects.length === 1);

  connects.length = 0;
  redirect('/r3/viaproxy', '/r3/asset.tar.gz');
  const proxiedRedirect = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/viaproxy` }), { env: { PATH: '', HTTPS_PROXY: PROXY } }));
  check('R3-proxy-each-hop', 'every redirect hop goes through the proxy', proxiedRedirect.ok && connects.length === 2, JSON.stringify(connects));

  for (const [id, env] of [['NO_PROXY', { NO_PROXY: '127.0.0.1' }], ['no_proxy', { no_proxy: 'localhost,127.0.0.1' }], ['NO_PROXY-star', { NO_PROXY: '*' }]]) {
    connects.length = 0;
    const r = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/asset.tar.gz` }), { env: { PATH: '', HTTPS_PROXY: PROXY, ...env } }));
    check(`R3-bypass-${id}`, `${id} bypasses the proxy for a matching host`, r.ok && connects.length === 0, JSON.stringify(connects));
  }

  routes.set('/r3/stall', () => { /* never answers */ });
  const started = Date.now();
  const stall = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/stall` }), { timeoutMs: 300 }));
  const took = Date.now() - started;
  check('R3-timeout', 'a server that accepts and never answers fails within the timeout', !stall.ok && stall.kind === 'blocked' && stall.reason === 'network' && took < 3000, `${took} ms ${JSON.stringify(stall)}`);

  routes.set('/r3/midstall', (_req, res) => { res.writeHead(200); res.write(archive.bytes.subarray(0, 10)); });
  const mid = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/midstall` }), { timeoutMs: 300 }));
  check('R3-idle-timeout', 'a download that stalls part-way fails rather than hanging', !mid.ok && mid.kind === 'blocked');

  routes.set('/r3/500', (_req, res) => { res.statusCode = 500; res.end(); });
  const e500 = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r3/500` })));
  check('R3-non-2xx', 'a non-2xx final status is BLOCKED with the status', !e500.ok && e500.reason === 'http-status' && message(e500).includes('HTTP 500'));
}

// ─── R4: checksums ───────────────────────────────────────────────────────────

{
  for (const tool of ['minisign', 'glow']) {
    const member = tool === 'minisign' ? 'minisign-test/minisign' : 'glow-test/glow';
    const archive = makeArchive('tar.gz', member, `real-${tool}`);
    const evil = Buffer.from(archive.bytes);
    evil[evil.length - 5] ^= 0xff;
    serve(`/r4/${tool}-evil.tar.gz`, evil);
    const ctx = ctxFor(pinsFor(tool, HOST, archive, { url: `${BASE}/r4/${tool}-evil.tar.gz` }));
    const r = await tools.resolveTool(tool, {}, ctx);
    check(`R4-${tool}-tamper`, `a tampered ${tool} archive is a STOP naming both hashes`,
      !r.ok && r.kind === 'stop' && r.reason === 'archive-checksum-mismatch' && r.expected === sha(archive.bytes) && r.actual === sha(evil), JSON.stringify(r));
    check(`R4-${tool}-nothing-installed`, `nothing is installed or left behind after the ${tool} tamper`,
      !existsSync(tools.installPath(tool, ctx)) && !tmpLeft(ctx.binDir));
    const child = await childEnsure(tool, ctx);
    check(`R4-${tool}-exit-3`, `ensureTool exits 3 with the STOP message for a tampered ${tool} archive`,
      child.code === 3 && child.stderr.startsWith('STOP: human approval bypass detected')
      && child.stderr.includes(sha(archive.bytes)) && child.stderr.includes(sha(evil)) && child.stderr.includes(`/r4/${tool}-evil.tar.gz`), `${child.code} ${child.stderr}`);
  }

  const archive = makeArchive('tar.gz', 'minisign-test/minisign', 'member-bytes');
  serve('/r4/member.tar.gz', archive.bytes);
  const wrongBinary = 'f'.repeat(64);
  const mctx = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r4/member.tar.gz`, binarySha256: wrongBinary }));
  const m = await tools.resolveTool('minisign', {}, mctx);
  check('R4-binary-mismatch', 'a right archive whose member hashes wrong is a STOP (Q3)',
    !m.ok && m.kind === 'stop' && m.reason === 'binary-checksum-mismatch' && m.expected === wrongBinary && m.actual === sha(archive.binary), JSON.stringify(m));
  check('R4-binary-mismatch-clean', 'nothing is installed after a member mismatch', !existsSync(tools.installPath('minisign', mctx)) && !tmpLeft(mctx.binDir));

  const ctx = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r4/member.tar.gz` }));
  const installed = await tools.resolveTool('minisign', {}, ctx);
  // A failed install here is reported as these two checks failing, not as a crash that hides every
  // later check.
  if (installed.ok) {
    const bytes = readFileSync(installed.path);
    bytes[0] ^= 1;
    writeFileSync(installed.path, bytes);
    const cached = await tools.resolveTool('minisign', {}, ctx);
    check('R4-cache-tamper', 'a cached binary changed by one byte is a STOP naming the file and both hashes (Q3)',
      !cached.ok && cached.kind === 'stop' && cached.reason === 'cached-binary-changed' && cached.subject === installed.path
      && cached.expected === sha(archive.binary) && cached.actual === sha(bytes), JSON.stringify(cached));
    const child = await childEnsure('minisign', ctx);
    check('R4-cache-tamper-exit-3', 'ensureTool exits 3 for a changed cached binary', child.code === 3 && child.stderr.includes(installed.path));
  } else {
    check('R4-cache-tamper', 'a cached binary changed by one byte is a STOP naming the file and both hashes (Q3)', false, `setup install failed: ${JSON.stringify(installed)}`);
    check('R4-cache-tamper-exit-3', 'ensureTool exits 3 for a changed cached binary', false, 'setup install failed');
  }
}

// ─── R5: unpack and install ──────────────────────────────────────────────────

{
  const archive = makeArchive('tar.gz', 'minisign-test/minisign', 'targz-binary');
  serve('/r5/a.tar.gz', archive.bytes);
  const ctx = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }));
  const r = await tools.resolveTool('minisign', {}, ctx);
  check('R5-targz-install', 'a .tar.gz installs the member with its exact bytes', r.ok && readFileSync(r.path).equals(archive.binary), JSON.stringify(r));
  check('R5-mode-755', 'the installed binary is executable (0755)', r.ok && (statSync(r.path).mode & 0o777) === 0o755);
  check('R5-member-only', 'only the pinned member is installed, not the junk file next to it',
    r.ok && readdirSync(dirname(r.path)).join(',') === 'minisign' && readdirSync(ctx.binDir).join(',') === 'minisign-2.0.1');
  check('R5-no-tmp-left', 'no temporary directory is left in binDir after an install', !tmpLeft(ctx.binDir));

  if (BSDTAR) {
    const zip = makeArchive('zip', 'glow-test/glow', 'zip-binary');
    serve('/r5/a.zip', zip.bytes);
    const z = await tools.resolveTool('glow', {}, ctxFor(pinsFor('glow', HOST, zip, { url: `${BASE}/r5/a.zip` })));
    check('R5-zip-install', 'a .zip installs the member with its exact bytes (bsdtar)', z.ok && readFileSync(z.path).equals(zip.binary), JSON.stringify(z));
  } else {
    console.log('[SKIP] R5-zip-install: the host tar is not bsdtar; .zip assets are only pinned for macOS and Windows, which ship bsdtar');
  }

  // A tar wrapper that records its arguments: only the pinned member is extracted, never the whole
  // archive (which could carry anything).
  const wrapDir = scratch('tarwrap');
  const argLog = join(wrapDir, 'args.log');
  const wrapper = join(wrapDir, 'tar');
  writeFileSync(wrapper, `#!/bin/sh\nprintf '%s\\n' "$@" > "${argLog}"\nexec "${HOST_TAR}" "$@"\n`);
  chmodSync(wrapper, 0o755);
  const wrapped = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }), { tar: wrapper }));
  const args = existsSync(argLog) ? readFileSync(argLog, 'utf8').trim().split('\n') : [];
  check('R5-extracts-member-only', 'tar is asked for the pinned member only: -xf <archive> -C <dir> <member>',
    wrapped.ok && args.length === 5 && args[0] === '-xf' && args[2] === '-C' && args[4] === 'minisign-test/minisign', args.join(' '));

  // A tar that exits 0 without writing anything: the member must still be checked for.
  const silentTar = stub(scratch('silent'), 'tar', '');
  const silent = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }), { tar: silentTar }));
  check('R5-member-checked-after-tar', 'a tar that reports success but extracts nothing is BLOCKED, naming the missing member',
    !silent.ok && silent.kind === 'blocked' && silent.reason === 'unpack' && message(silent).includes('minisign-test/minisign missing from'), JSON.stringify(silent));

  const noTar = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }), { tar: null }));
  check('R5-no-tar', 'no tar is BLOCKED, naming --minisign-path and the asset URL',
    !noTar.ok && noTar.kind === 'blocked' && noTar.reason === 'no-tar' && message(noTar).includes('--minisign-path') && message(noTar).includes(`${BASE}/r5/a.tar.gz`), message(noTar));
  const noTarGlow = await tools.resolveTool('glow', {}, ctxFor(pinsFor('glow', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }), { tar: null }));
  check('R5-no-tar-glow', 'for glow the same message names --glow-path', !noTarGlow.ok && message(noTarGlow).includes('--glow-path'));
  const missingTar = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }), { tar: join(scratch('t'), 'tar') }));
  check('R5-tar-path-missing', 'a tar path that does not exist is BLOCKED the same way', !missingTar.ok && missingTar.reason === 'no-tar');
  const noTarChild = await childEnsure('minisign', ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }), { tar: null }));
  check('R5-no-tar-exit-2', 'ensureTool exits 2 with a BLOCKED message when tar is missing', noTarChild.code === 2 && noTarChild.stderr.startsWith('BLOCKED:'), `${noTarChild.code} ${noTarChild.stderr}`);

  const notArchive = Buffer.from('this is not an archive');
  serve('/r5/garbage.tar.gz', notArchive);
  const garbage = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, { bytes: notArchive, binary: Buffer.from('x') }, { url: `${BASE}/r5/garbage.tar.gz` })));
  check('R5-unpack-failure', 'an archive tar cannot read is BLOCKED (its hash matched, so it is not tampering)', !garbage.ok && garbage.kind === 'blocked' && garbage.reason === 'unpack', JSON.stringify(garbage));

  const wrongMember = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz`, member: 'minisign-test/absent' })));
  check('R5-member-absent', 'a member missing from the archive is BLOCKED', !wrongMember.ok && wrongMember.kind === 'blocked' && wrongMember.reason === 'unpack');

  const shared = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }));
  const [a, b] = await Promise.all([tools.resolveTool('minisign', {}, shared), tools.resolveTool('minisign', {}, { ...shared })]);
  check('R5-concurrent', 'two installs started together both succeed and leave one verified binary',
    a.ok && b.ok && a.path === b.path && sha(readFileSync(a.path)) === sha(archive.binary) && !tmpLeft(shared.binDir), JSON.stringify([a, b]));

  // installBinary: a rename that fails is still a success when the verified binary is already there
  // (a concurrent install won on Windows); otherwise it is a failure. A read-only directory makes
  // the rename fail on POSIX.
  const lockedDir = join(scratch('locked'), 'minisign-2.0.1');
  mkdirSync(lockedDir);
  const lockedTarget = join(lockedDir, 'minisign');
  writeFileSync(lockedTarget, archive.binary);
  const incoming = join(scratch('incoming'), 'minisign');
  writeFileSync(incoming, archive.binary);
  chmodSync(lockedDir, 0o555);
  const already = tools.installBinary(incoming, lockedTarget, sha(archive.binary));
  const wrongThere = tools.installBinary(incoming, lockedTarget, 'f'.repeat(64));
  chmodSync(lockedDir, 0o755);
  check('R5-rename-race-accepted', 'a failed rename counts as installed when the verified binary is already in place', already.ok, JSON.stringify(already));
  check('R5-rename-failure', 'a failed rename with no matching binary in place is a failure', !wrongThere.ok && wrongThere.detail === 'EACCES', JSON.stringify(wrongThere));

  const fileAsBin = join(scratch('f'), 'bin');
  writeFileSync(fileAsBin, 'a file, not a directory');
  const binDirFail = await tools.resolveTool('minisign', {}, { ...ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` })), binDir: join(fileAsBin, 'sub') });
  check('R5-bin-dir-unwritable', 'a binDir that cannot be created is BLOCKED', !binDirFail.ok && binDirFail.kind === 'blocked' && binDirFail.reason === 'bin-dir', JSON.stringify(binDirFail));

  // A binDir that exists but is read-only (left root-owned by a sudo run, say): creating it succeeds,
  // so the temporary directory is what fails, and that must be BLOCKED too, not a crash.
  const roCtx = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }));
  mkdirSync(roCtx.binDir, { recursive: true });
  chmodSync(roCtx.binDir, 0o555);
  let roResult;
  try { roResult = await tools.resolveTool('minisign', {}, roCtx); } catch (error) { roResult = { threw: error.code ?? error.message }; }
  const roChild = await childEnsure('minisign', roCtx);
  chmodSync(roCtx.binDir, 0o755);
  check('R5-bin-dir-read-only', 'an existing read-only binDir is BLOCKED with the URL and both alternatives',
    roResult.ok === false && roResult.kind === 'blocked' && roResult.reason === 'bin-dir' && message(roResult).includes(`${BASE}/r5/a.tar.gz`) && message(roResult).includes('--minisign-path'), JSON.stringify(roResult));
  check('R5-bin-dir-read-only-exit-2', 'ensureTool exits 2 with a BLOCKED message for a read-only binDir',
    roChild.code === 2 && roChild.stderr.startsWith('BLOCKED:'), `${roChild.code} ${roChild.stderr}`);

  // Something other than a readable file at the install path is a setup problem, not tampering.
  const dirCtx = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }));
  mkdirSync(join(dirCtx.binDir, 'minisign-2.0.1', 'minisign'), { recursive: true });
  let dirResult;
  try { dirResult = await tools.resolveTool('minisign', {}, dirCtx); } catch (error) { dirResult = { threw: error.code ?? error.message }; }
  const dirChild = await childEnsure('minisign', dirCtx);
  check('R5-cache-unreadable', 'a directory at the install path is BLOCKED, naming the path and both alternatives',
    dirResult.ok === false && dirResult.kind === 'blocked' && dirResult.reason === 'cache-unreadable'
    && message(dirResult).includes(join(dirCtx.binDir, 'minisign-2.0.1', 'minisign')) && message(dirResult).includes('--minisign-path'), JSON.stringify(dirResult));
  check('R5-cache-unreadable-exit-2', 'ensureTool exits 2, not 3, for a directory at the install path',
    dirChild.code === 2 && dirChild.stderr.startsWith('BLOCKED:'), `${dirChild.code} ${dirChild.stderr}`);

  // A file where the versioned directory should be: the install step cannot create its directory.
  const fileCtx = ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r5/a.tar.gz` }));
  mkdirSync(fileCtx.binDir, { recursive: true });
  writeFileSync(join(fileCtx.binDir, 'minisign-2.0.1'), 'a file, not a directory');
  let fileResult;
  try { fileResult = await tools.resolveTool('minisign', {}, fileCtx); } catch (error) { fileResult = { threw: error.code ?? error.message }; }
  check('R5-version-dir-is-file', 'a file in place of the versioned directory is BLOCKED at install, leaving no temporary files',
    fileResult.ok === false && fileResult.kind === 'blocked' && fileResult.reason === 'install' && !tmpLeft(fileCtx.binDir), JSON.stringify(fileResult));

  // installBinary with a directory in the way returns a failure rather than throwing.
  const dirTarget = join(scratch('dirtarget'), 'minisign');
  mkdirSync(join(dirTarget, 'inner'), { recursive: true });
  const intoDirSource = join(scratch('incoming'), 'minisign');
  writeFileSync(intoDirSource, archive.binary);
  let intoDir;
  try { intoDir = tools.installBinary(intoDirSource, dirTarget, sha(archive.binary)); } catch (error) { intoDir = { threw: error.code ?? error.message }; }
  check('R5-install-onto-directory', 'installBinary onto a non-empty directory reports a failure instead of throwing',
    intoDir.ok === false && typeof intoDir.detail === 'string', JSON.stringify(intoDir));
}

// ─── R6: failure messages ────────────────────────────────────────────────────

{
  const archive = makeArchive('tar.gz', 'minisign-test/minisign', 'r6');
  const unreachableUrl = `https://127.0.0.1:${closedPort}/minisign.tar.gz`;
  const unreachable = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: unreachableUrl })));
  const um = message(unreachable);
  check('R6-unreachable', 'an unreachable host is BLOCKED with the URL, the SHA-256 and both alternatives',
    !unreachable.ok && unreachable.kind === 'blocked' && um.startsWith('BLOCKED:') && um.includes(unreachableUrl)
    && um.includes(sha(archive.bytes)) && um.includes('--minisign-path') && um.includes('on PATH') && um.includes('minisign 2.x'), um);

  const notFound = await tools.resolveTool('minisign', {}, ctxFor(pinsFor('minisign', HOST, archive, { url: `${BASE}/r6/missing.tar.gz` })));
  const nm = message(notFound);
  check('R6-404', 'a 404 is BLOCKED with the status, the URL, the SHA-256 and both alternatives',
    !notFound.ok && nm.includes('HTTP 404') && nm.includes(`${BASE}/r6/missing.tar.gz`) && nm.includes(sha(archive.bytes)) && nm.includes('--minisign-path'), nm);

  const unsupported = await tools.resolveTool('minisign', {}, ctxFor(tools.PINS, { platform: 'freebsd', arch: 'x64' }));
  const xm = message(unsupported);
  check('R6-unsupported-platform', 'an unpinned platform is BLOCKED with both alternatives and no URL',
    !unsupported.ok && unsupported.reason === 'unsupported-platform' && xm.includes('freebsd-x64') && xm.includes('--minisign-path') && xm.includes('on PATH') && !xm.includes('https://'), xm);

  const glowArm = await tools.resolveTool('glow', {}, ctxFor(tools.PINS, { platform: 'win32', arch: 'arm64' }));
  check('R6-glow-win-arm64', 'glow on Windows arm64 has no pinned download and names --glow-path',
    !glowArm.ok && glowArm.reason === 'unsupported-platform' && message(glowArm).includes('--glow-path'));

  const child = await childEnsure('minisign', ctxFor(tools.PINS, { platform: 'freebsd', arch: 'x64' }));
  check('R6-exit-2', 'ensureTool exits 2 with a BLOCKED message for a setup failure', child.code === 2 && child.stderr.startsWith('BLOCKED:') && !child.stderr.includes('STOP'), `${child.code} ${child.stderr}`);

  const unsupportedWithPath = scratch('path');
  stub(unsupportedWithPath, 'minisign', 'minisign 2.0.1');
  const fallback = await tools.resolveTool('minisign', {}, ctxFor(tools.PINS, { platform: 'freebsd', arch: 'x64', env: { PATH: unsupportedWithPath } }));
  check('R6-unsupported-uses-path', 'an unpinned platform still uses a suitable tool on PATH', fallback.ok && fallback.source === 'path');
}

// ─── R7: inert import, ships with the CLI ────────────────────────────────────

{
  const dir = scratch('inert');
  const probe = join(dir, 'probe.mjs');
  writeFileSync(probe, `
    import fs from 'node:fs'; import https from 'node:https'; import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module';
    // A call counts only when the modules' own code is on the stack. Node's ESM loader reads each
    // module's source through the public fs.readFileSync in some 24.x releases (seen on v24.24.0),
    // and that is Node loading the module, not the module doing something on import.
    // Real paths: the ESM loader names a module by its real path, and tmpdir() can be a symlink.
    const OWN = [${JSON.stringify(pathToFileURL(realpathSync(LIB)).href)}, ${JSON.stringify(pathToFileURL(realpathSync(join(repoRoot, 'src/workflow/validators/approval.mjs'))).href)}];
    const calls = [];
    const other = [];
    for (const [mod, names] of [[fs, ['mkdirSync', 'mkdtempSync', 'writeFileSync', 'createWriteStream', 'renameSync', 'rmSync', 'readFileSync', 'existsSync', 'statSync']], [https, ['get', 'request']], [cp, ['execFileSync', 'execFile', 'spawn']]]) {
      for (const n of names) {
        const orig = mod[n];
        mod[n] = (...a) => {
          const stack = new Error().stack;
          (OWN.some((u) => stack.includes(u)) ? calls : other).push(n);
          return orig(...a);
        };
      }
    }
    syncBuiltinESMExports();
    const before = calls.length;
    await import(${JSON.stringify(pathToFileURL(LIB).href)});
    // Give any deferred work an import might have started (a promise, a timer) time to run.
    await new Promise((r) => setTimeout(r, 200));
    console.error('calls from outside the modules (Node itself): ' + JSON.stringify(other));
    console.log(JSON.stringify(calls.slice(before)));
  `);
  const out = execFileSync(process.execPath, [probe], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim().split('\n').pop();
  // approval.mjs is imported too; neither module may touch the filesystem, network or processes.
  check('R7-import-inert', 'importing the module makes no network, file or process call', out === '[]', out);

  const real = tools.defaultContext();
  check('R7-default-context', 'by default tools install under ~/.agentsmyth/bin for this process\'s platform, with the real pins',
    real.binDir === join(homedir(), '.agentsmyth', 'bin') && real.platform === process.platform && real.arch === process.arch
    && real.env === process.env && real.pins === tools.PINS && real.ca === undefined && real.tar === undefined);

  // What npm would publish, from package.json `files`: the downloader and the module it imports.
  const packed = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0].files.map((f) => f.path);
  check('R7-ships', 'npm pack publishes bin/tools.mjs and the approval.mjs it imports',
    packed.includes('bin/tools.mjs') && packed.includes('src/workflow/validators/approval.mjs'), packed.filter((p) => p.startsWith('bin/') || p.includes('approval')).join(', '));
}

// ─── RI2: refusal text comes from approval.mjs ───────────────────────────────

{
  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
  check('RI2-approval-shipped', 'package.json `files` ships src/workflow/validators/approval.mjs', pkg.files.includes('src/workflow/validators/approval.mjs'));
  const source = readFileSync(LIB, 'utf8');
  check('RI2-imports-approval', 'the downloader imports refuse from the shipped approval.mjs',
    /import \{[^}]*\brefuse\b[^}]*\} from '\.\.\/src\/workflow\/validators\/approval\.mjs'/.test(source));
  const hits = execFileSync('git', ['grep', '-l', 'STOP: human approval bypass detected', '--', 'bin', 'src', 'scripts'], { cwd: repoRoot, encoding: 'utf8' })
    .trim().split('\n').filter(Boolean);
  check('RI2-no-copy', 'the STOP literal exists only in approval.mjs (and the rules text that documents it)',
    hits.every((f) => f === 'src/workflow/validators/approval.mjs' || f === 'src/workflow/rules.md') && !source.includes('STOP: human approval'), hits.join(', '));
  check('RI1-no-deps', 'package.json still declares no runtime dependencies', !pkg.dependencies || Object.keys(pkg.dependencies).length === 0);
}

// ─── RI3: Windows paths ──────────────────────────────────────────────────────

{
  check('RI3-exe-names', 'Windows binaries get .exe; others do not',
    tools.binaryName('minisign', 'win32') === 'minisign.exe' && tools.binaryName('glow', 'win32') === 'glow.exe' && tools.binaryName('glow', 'linux') === 'glow');
  check('RI3-install-path-win32', 'the Windows install path ends in <tool>-<version>\\<tool>.exe',
    tools.installPath('minisign', { binDir: '/b', platform: 'win32', pins: tools.PINS }) === join('/b', 'minisign-2.0.1', 'minisign.exe'));
  const tarDir = scratch('tar');
  stub(tarDir, 'tar', 'bsdtar');
  check('RI3-tar-win32', 'Windows uses %SystemRoot%\\System32\\tar.exe even when another tar is on PATH',
    tools.tarCommandFor('win32', { SystemRoot: 'D:\\Win', PATH: tarDir }) === 'D:\\Win\\System32\\tar.exe');
  check('RI3-tar-win32-default', 'without SystemRoot Windows falls back to C:\\Windows\\System32\\tar.exe',
    tools.tarCommandFor('win32', {}) === 'C:\\Windows\\System32\\tar.exe');
  check('RI3-tar-posix', 'elsewhere tar is looked up on PATH', tools.tarCommandFor('linux', { PATH: tarDir }) === join(tarDir, 'tar') && tools.tarCommandFor('linux', { PATH: '' }) === null);

  const extDir = scratch('pathext');
  writeFileSync(join(extDir, 'minisign.EXE'), 'x');
  check('RI3-pathext', 'on Windows the PATH lookup tries each PATHEXT extension and splits PATH on ;',
    tools.findOnPath('minisign', { Path: `C:\\nowhere;${extDir}`, PATHEXT: '.COM;.EXE' }, 'win32') === join(extDir, 'minisign.EXE'));
  check('RI3-path-posix-separator', 'elsewhere PATH splits on :', tools.findOnPath('tar', { PATH: `/nowhere:${tarDir}` }, 'linux') === join(tarDir, 'tar'));
  check('RI3-win-arm64-member', 'Windows arm64 minisign uses the aarch64 member of win64.zip',
    tools.PINS.minisign.platforms['win32-arm64'].member === 'minisign-win64/aarch64/minisign.exe'
    && tools.PINS.minisign.platforms['win32-arm64'].asset === 'minisign-2.0.1-win64.zip');

  // The win32 install path skips chmod: the archive's own mode (0644 here) is left as it is.
  const archive = makeArchive('tar.gz', 'minisign-test/minisign.exe', 'win-binary');
  serve('/ri3/a.tar.gz', archive.bytes);
  const pins = pinsFor('minisign', 'win32-x64', archive, { url: `${BASE}/ri3/a.tar.gz`, member: 'minisign-test/minisign.exe' });
  const r = await tools.resolveTool('minisign', {}, ctxFor(pins, { platform: 'win32', arch: 'x64' }));
  check('RI3-no-chmod-win32', 'the Windows path installs <tool>.exe without changing its mode',
    r.ok && basename(r.path) === 'minisign.exe' && (statSync(r.path).mode & 0o777) === 0o644, JSON.stringify(r));
}

server.close();
proxy.close();
for (const dir of cleanup) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best-effort cleanup */ }
}

console.log(`\n${passed}/${passed + failed} tool-downloader checks passed`);
if (failed > 0) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
process.exit(0);
