#!/usr/bin/env node
// TEST-ONLY stand-in for minisign 2.0.1, used by test/run-approver-tests.mjs so the suite needs
// neither the network nor the real binary. It writes files in minisign 2.0.1's exact layout
// (src/minisign.h, src/minisign.c), with real SLH-DSA-SHA2-128s keys and signatures from Node's
// crypto, and the suite compares that layout field by field with files the real binary made
// (test/fixtures/approver/real/).
//
// Two recorded differences, neither of which agentsmyth reads:
//   - the key checksum (`chk`) is SHA-256 of sig_alg‖keynum‖sk, not minisign's BLAKE2b-256, which
//     Node's crypto does not offer;
//   - encrypted keys record lower scrypt limits (opslimit 524288, memlimit 16 MiB) than minisign's
//     SENSITIVE ones, so the suite stays fast. The format is unchanged and the limits are read from
//     the file, exactly as minisign and agentsmyth read them.
//
// Like minisign, it reads passphrases from stdin, one per line. Test-only switches, read here and
// nowhere in agentsmyth:
//   DOUBLE_LOG=<file>             append {"argv": [...]} per run
//   DOUBLE_FAIL=G|S               exit 1 for that action, writing nothing
//   DOUBLE_SIGN_WITH_OTHER_KEY=1  sign with a fresh, unrelated key
//   DOUBLE_TAMPER_FILE=1          append a line to the -m file before signing it
import { createHash, createPrivateKey, generateKeyPairSync, randomBytes, scryptSync, sign } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { scryptParams } = await import(pathToFileURL(join(here, '..', '..', '..', 'src', 'workflow', 'validators', 'approval.mjs')).href);

const argv = process.argv.slice(2);
if (process.env.DOUBLE_LOG) appendFileSync(process.env.DOUBLE_LOG, `${JSON.stringify({ argv })}\n`);

function die(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

function opt(flag) {
  const i = argv.indexOf(flag);
  return i === -1 ? undefined : argv[i + 1];
}

const stdinLines = (() => {
  let lines = null;
  return () => {
    if (lines === null) {
      let text = '';
      try { text = readFileSync(0, 'utf8'); } catch { text = ''; }
      lines = text.split('\n');
    }
    return lines;
  };
})();
let nextLine = 0;
function readPassword(prompt) {
  process.stderr.write(prompt);
  const line = stdinLines()[nextLine];
  nextLine += 1;
  if (line === undefined) die('get_password()');
  process.stderr.write(line === '' ? '(empty)\n' : '\n');
  return line.replace(/\r$/, '');
}

const DOUBLE_OPSLIMIT = 524288n;
const DOUBLE_MEMLIMIT = 16777216n;
const PKCS8_PREFIX = (() => {
  const { privateKey } = generateKeyPairSync('slh-dsa-sha2-128s');
  const der = privateKey.export({ format: 'der', type: 'pkcs8' });
  return der.subarray(0, der.length - 64);
})();

function keyIdHex(keynum) {
  return Buffer.from(keynum).reverse().toString('hex').toUpperCase();
}

function stream(password, salt, opslimit, memlimit) {
  const { N, r, p } = scryptParams(opslimit, memlimit);
  return scryptSync(password, salt, 104, { N, r, p, maxmem: 2 * 128 * N * r * p });
}

function xor(a, b) {
  return Buffer.from(a.map((x, i) => x ^ b[i]));
}

function freshKey() {
  const { publicKey, privateKey } = generateKeyPairSync('slh-dsa-sha2-128s');
  const sk = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-64);
  const pk = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  return { sk: Buffer.from(sk), pk: Buffer.from(pk), keynum: randomBytes(8) };
}

function generate() {
  const pubPath = opt('-p');
  const keyPath = opt('-s');
  if (!pubPath || !keyPath) die('-G needs -p and -s in this double');
  if (!argv.includes('-f') && (existsSync(pubPath) || existsSync(keyPath))) die('Key generation aborted: a key pair already exists');
  if (process.env.DOUBLE_FAIL === 'G') process.exit(1);
  const unencrypted = argv.includes('-W');
  const { sk, pk, keynum } = freshKey();
  const chk = createHash('sha256').update(Buffer.concat([Buffer.from('SL'), keynum, sk])).digest();
  let kdf = Buffer.from([0, 0]);
  let salt = Buffer.alloc(32);
  let ops = 0n;
  let mem = 0n;
  let sealed = Buffer.concat([keynum, sk, chk]);
  if (!unencrypted) {
    process.stderr.write(`Please enter a password to protect ${keyPath}.\n\n`);
    const pw = readPassword('Password: ');
    const pw2 = readPassword('Password (one more time): ');
    if (pw !== pw2) die("Passwords don't match");
    kdf = Buffer.from('Sc');
    salt = randomBytes(32);
    ops = DOUBLE_OPSLIMIT;
    mem = DOUBLE_MEMLIMIT;
    sealed = xor(sealed, stream(pw, salt, ops, mem));
  }
  const limits = Buffer.alloc(16);
  limits.writeBigUInt64LE(ops, 0);
  limits.writeBigUInt64LE(mem, 8);
  const secret = Buffer.concat([Buffer.from('SL'), kdf, Buffer.from('B2'), salt, limits, sealed]);
  writeFileSync(keyPath, `untrusted comment: minisign2 encrypted secret key\n${secret.toString('base64')}\n`, { mode: 0o600 });
  writeFileSync(pubPath, `untrusted comment: minisign2 public key ${keyIdHex(keynum)}\n${Buffer.concat([Buffer.from('SL'), keynum, pk]).toString('base64')}\n`);
  process.stdout.write(`The secret key was saved as ${keyPath} - Keep it secret!\nThe public key was saved as ${pubPath} - That one can be public.\n`);
}

function loadSecretKey(keyPath) {
  const bytes = Buffer.from(readFileSync(keyPath, 'utf8').trim().split('\n')[1], 'base64');
  const kdf = bytes.subarray(2, 4).toString('latin1');
  let keynumSk = bytes.subarray(54);
  if (kdf === 'Sc') {
    const pw = readPassword(`Password (${keyPath}): `);
    keynumSk = xor(keynumSk, stream(pw, bytes.subarray(6, 38), bytes.readBigUInt64LE(38), bytes.readBigUInt64LE(46)));
  }
  const keynum = keynumSk.subarray(0, 8);
  const sk = keynumSk.subarray(8, 72);
  const chk = createHash('sha256').update(Buffer.concat([Buffer.from('SL'), keynum, sk])).digest();
  if (!chk.equals(keynumSk.subarray(72, 104))) die('Wrong password for that key');
  return { keynum: Buffer.from(keynum), sk: Buffer.from(sk) };
}

function signFile() {
  const keyPath = opt('-s');
  const file = opt('-m');
  const sigPath = opt('-x') ?? `${file}.minisig2`;
  const trusted = opt('-t');
  if (!keyPath || !file || trusted === undefined) die('-S needs -s, -m and -t in this double');
  if (process.env.DOUBLE_FAIL === 'S') process.exit(1);
  let { keynum, sk } = loadSecretKey(keyPath);
  if (process.env.DOUBLE_SIGN_WITH_OTHER_KEY === '1') ({ keynum, sk } = freshKey());
  if (process.env.DOUBLE_TAMPER_FILE === '1') appendFileSync(file, '# changed while signing\n');
  const key = createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, sk]), format: 'der', type: 'pkcs8' });
  const digest = createHash('sha256').update(readFileSync(file)).digest();
  const signature = sign(null, Buffer.concat([digest, Buffer.from(trusted, 'utf8')]), { key, context: Buffer.from('minisign') });
  const body = Buffer.concat([Buffer.from('SL'), keynum, signature]).toString('base64');
  writeFileSync(sigPath, `untrusted comment: signature from minisign2 secret key\n${body}\ntrusted comment: ${trusted}\n`);
}

if (argv.includes('-v')) {
  process.stdout.write('minisign 2.0.1\n');
} else if (argv.includes('-G')) {
  generate();
} else if (argv.includes('-S')) {
  signFile();
} else {
  die('this double implements -v, -G and -S only');
}
