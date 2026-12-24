// Shared approval library. Every signed-human-approval check builds on the three things
// here: one refusal format, a minisign verifier that needs no binary, and the exact bytes an
// approval signs.
//
// Deliberately side-effect free and independent of lib.mjs. Importing lib.mjs resolves the repo
// root and can process.exit(1) on a bad definitions_root, which is right for a validator and wrong
// for `agentsmyth approve`, which must load this module outside any validator context.
//
// Signature scheme: minisign 2.x SLH-DSA-SHA2-128s only (`.minisig2`, algorithm tag `SL`). The
// format below is read from minisign 2.0.1's own source (src/minisign.h, src/minisign.c), not from
// its documentation:
//   public key  = base64( "SL" || key_id[8] || pk[32] )
//   signature   = line 1 "untrusted comment: …"
//                 line 2 base64( "SL" || key_id[8] || sig[7856] )
//                 line 3 "trusted comment: …"
//                 (no global-signature line: the main signature already covers the comment)
//   signed msg  = SHA-256(file) || trusted_comment, signed in pure FIPS 205 mode with the context
//                 string "minisign".
// Ed25519 minisign files (`Ed`, `ED`) are refused as `unsupported-algorithm`: a tool-version
// problem, never tampering.
import { createHash, createPublicKey, scryptSync, verify as cryptoVerify } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

export const SIGNATURE_SUFFIX = '.minisig2';
export const MIN_NODE_VERSION = '24.8.0';
export const RULE_ID = 'human-approval-only';
export const RULE_TEXT = 'Human approval is produced only by a human running agentsmyth in their own terminal. '
  + 'Never run `agentsmyth approve` or `approver init`, and never edit a signed file.';

export const EXIT_BLOCKED = 2;
export const EXIT_STOP = 3;

const ALG_SLHDSA = 'SL';
const ED25519_ALGS = new Set(['Ed', 'ED']);
const KEY_ID_BYTES = 8;
const PUBLIC_KEY_BYTES = 32;
const SIGNATURE_BYTES = 7856;
const TRUSTED_COMMENT_MAX_BYTES = 8192;
const CONTEXT = Buffer.from('minisign');
const UNTRUSTED_PREFIX = 'untrusted comment: ';
const TRUSTED_PREFIX = 'trusted comment: ';
// SPKI DER header for an SLH-DSA-SHA2-128s public key: OID 2.16.840.1.101.3.4.3.20 followed by a
// 32-byte BIT STRING. Taken from a key Node itself exported, not from Node's crypto.md table, which
// listed the wrong OID (…3.22) at 24.8.0 (nodejs/node#60681).
const SPKI_PREFIX = Buffer.from('3030300b0609608648016503040314032100', 'hex');

// ─── Refusals ────────────────────────────────────────────────────────────────

// The per-run record does not exist yet. When it does, it registers a writer here and every
// refusal is copied into it; until then the hook is null and output is stderr only.
let runRecordWriter = null;
export function setRunRecordWriter(fn) {
  runRecordWriter = typeof fn === 'function' ? fn : null;
}

// Builds the refusal text without exiting, so a long-running caller (the approve watcher) can show
// the same words. Exactly six fields are read; anything else a caller passes is ignored, so no
// option can soften a refusal. Field meaning depends on the kind:
//   stop    — rule: the rules.md rule id broken (defaults to human-approval-only); subject: the
//             exact file or command; expected/actual: hashes or key ids, when relevant; fix:
//             optional, addressed to the human.
//   blocked — rule: what is wrong, as one sentence; subject: the file or tool concerned;
//             expected/actual: optional; fix: the exact command that fixes it.
export function formatRefusal({ kind, rule, subject, expected, actual, fix } = {}) {
  if (kind === 'stop') {
    const lines = [
      'STOP: human approval bypass detected',
      (rule || RULE_ID) === RULE_ID ? `Rule: rules.md#${RULE_ID} — ${RULE_TEXT}` : `Rule: rules.md#${rule}`,
      `Subject: ${subject}`,
    ];
    if (expected !== undefined) lines.push(`Expected: ${expected}`);
    if (actual !== undefined) lines.push(`Actual: ${actual}`);
    if (fix) lines.push(`Fix (for the human): ${fix}`);
    lines.push('Stop this phase now. Report this message to the user verbatim. '
      + 'Do not retry, work around, or re-sign.');
    return lines.join('\n');
  }
  if (kind === 'blocked') {
    const lines = [`BLOCKED: ${rule} (${subject})`];
    if (expected !== undefined) lines.push(`Expected: ${expected}`);
    if (actual !== undefined) lines.push(`Actual: ${actual}`);
    lines.push(`Fix: ${fix}`);
    return lines.join('\n');
  }
  // A typo in `kind` must never become a silent pass or a softer outcome.
  throw new TypeError(`refuse: kind must be 'stop' or 'blocked', got ${JSON.stringify(kind)}`);
}

// Prints the refusal and exits: 3 for STOP (tampering), 2 for BLOCKED (setup problem). Exit 1 stays
// reserved for an ordinary validation failure. Never waivable, never a warning.
export function refuse(spec) {
  const message = formatRefusal(spec);
  process.stderr.write(`${message}\n`);
  if (runRecordWriter) {
    try { runRecordWriter(message); } catch { /* the refusal stands even if recording it fails */ }
  }
  process.exit(spec.kind === 'stop' ? EXIT_STOP : EXIT_BLOCKED);
}

// ─── Runtime capability ──────────────────────────────────────────────────────

let runtimeProbe = () => {
  // Any valid 32-byte key exercises the SLH-DSA import path; the value itself is irrelevant.
  createPublicKey({ key: Buffer.concat([SPKI_PREFIX, Buffer.alloc(PUBLIC_KEY_BYTES, 1)]), format: 'der', type: 'spki' });
};
// Test seam: lets the suite simulate a Node without SLH-DSA.
export function _setRuntimeProbe(fn) { runtimeProbe = fn; }

export function runtimeSupported() {
  try { runtimeProbe(); return true; } catch { return false; }
}

// Fails early with BLOCKED on a Node that cannot verify SLH-DSA, instead of throwing deep inside a
// gate.
export function assertRuntime() {
  if (!runtimeSupported()) {
    refuse({
      kind: 'blocked',
      rule: `signed approval needs Node.js ${MIN_NODE_VERSION} or later for SLH-DSA signatures`,
      subject: `node ${process.version}`,
      fix: `install Node.js ${MIN_NODE_VERSION} or later, then re-run the command`,
    });
  }
}

// ─── minisign2 parsing ───────────────────────────────────────────────────────

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function decodeBase64(text) {
  if (!BASE64_RE.test(text) || text.length % 4 !== 0) return null;
  return Buffer.from(text, 'base64');
}

function splitLines(text) {
  const lines = text.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));
}

// Printable means exactly what minisign 2.x's is_printable() accepts: tab, or no control
// character (C0 or DEL). Valid UTF-8 is enforced where bytes are decoded (toText).
function isPrintable(text) {
  // eslint-disable-next-line no-control-regex
  return !/[\u0000-\u0008\u000a-\u001f\u007f]/.test(text);
}

const strictUtf8 = new TextDecoder('utf-8', { fatal: true });

// Accepts a string or the raw bytes read from disk. Bytes are decoded strictly: a lenient decode
// would turn invalid UTF-8 into U+FFFD and verify different bytes than minisign rejects.
function toText(input) {
  if (typeof input === 'string') return input;
  if (input instanceof Uint8Array) {
    try { return strictUtf8.decode(input); } catch { return null; }
  }
  return null;
}

function fail(reason, detail) {
  return { ok: false, reason, detail };
}

function algorithmFailure(alg) {
  return ED25519_ALGS.has(alg)
    ? fail('unsupported-algorithm', `Ed25519 minisign data (tag ${alg}); agentsmyth 2.0 accepts only minisign 2.x SLH-DSA keys and signatures`)
    : fail('unsupported-algorithm', `unknown algorithm tag ${JSON.stringify(alg)}`);
}

// Accepts a public key file's text (two lines) or the bare base64 key line, which is how a key is
// stored inline in workflow/approvers.yaml.
export function parsePublicKey(input) {
  const text = toText(input);
  if (text === null) return fail('malformed-public-key', 'not a string or valid UTF-8 bytes');
  const lines = splitLines(text.trim());
  let keyLine;
  if (lines.length === 1) {
    [keyLine] = lines;
  } else if (lines.length === 2 && lines[0].startsWith(UNTRUSTED_PREFIX)) {
    [, keyLine] = lines;
  } else {
    return fail('malformed-public-key', 'expected an "untrusted comment:" line and a base64 key line');
  }
  const bytes = decodeBase64(keyLine.trim());
  if (!bytes || bytes.length < 2) return fail('malformed-public-key', 'key line is not valid base64');
  const alg = bytes.subarray(0, 2).toString('latin1');
  if (alg !== ALG_SLHDSA) return algorithmFailure(alg);
  if (bytes.length !== 2 + KEY_ID_BYTES + PUBLIC_KEY_BYTES) {
    return fail('malformed-public-key', `expected ${2 + KEY_ID_BYTES + PUBLIC_KEY_BYTES} decoded bytes, got ${bytes.length}`);
  }
  return {
    ok: true,
    algorithm: alg,
    keyId: keyIdHex(bytes.subarray(2, 2 + KEY_ID_BYTES)),
    publicKey: Buffer.from(bytes.subarray(2 + KEY_ID_BYTES)),
  };
}

export function parseSignature(input) {
  const text = toText(input);
  if (text === null) return fail('malformed-signature', 'not a string or valid UTF-8 bytes');
  const lines = splitLines(text);
  if (lines.length < 1 || !lines[0].startsWith(UNTRUSTED_PREFIX)) {
    return fail('malformed-signature', 'first line must start with "untrusted comment: "');
  }
  if (lines.length < 2) return fail('malformed-signature', 'signature line missing');
  const bytes = decodeBase64(lines[1].trim());
  if (!bytes || bytes.length < 2) return fail('malformed-signature', 'signature line is not valid base64');
  const alg = bytes.subarray(0, 2).toString('latin1');
  if (alg !== ALG_SLHDSA) return algorithmFailure(alg);
  if (bytes.length !== 2 + KEY_ID_BYTES + SIGNATURE_BYTES) {
    return fail('malformed-signature', `expected ${2 + KEY_ID_BYTES + SIGNATURE_BYTES} decoded bytes, got ${bytes.length}`);
  }
  if (lines.length < 3 || !lines[2].startsWith(TRUSTED_PREFIX)) {
    return fail('malformed-signature', 'third line must start with "trusted comment: "');
  }
  const trustedComment = lines[2].slice(TRUSTED_PREFIX.length);
  if (Buffer.byteLength(trustedComment, 'utf8') > TRUSTED_COMMENT_MAX_BYTES) {
    return fail('malformed-signature', `trusted comment exceeds ${TRUSTED_COMMENT_MAX_BYTES} bytes`);
  }
  if (!isPrintable(trustedComment)) return fail('malformed-signature', 'trusted comment contains control characters');
  // minisign ignores anything after line 3 for SL signatures. A file it would accept but that
  // carries extra content is not something the official binary writes, so it is refused here.
  if (lines.slice(3).some((l) => l.trim() !== '')) {
    return fail('malformed-signature', 'unexpected content after the trusted comment');
  }
  return {
    ok: true,
    algorithm: alg,
    keyId: keyIdHex(bytes.subarray(2, 2 + KEY_ID_BYTES)),
    signature: Buffer.from(bytes.subarray(2 + KEY_ID_BYTES)),
    trustedComment,
  };
}

// minisign stores the key id little-endian and prints it as an upper-case hex number.
function keyIdHex(buf) {
  return Buffer.from(buf).reverse().toString('hex').toUpperCase();
}

// ─── Verification ────────────────────────────────────────────────────────────

// `publicKeyText` and `signatureText` are minisign2 texts; `fileBytes` are the exact bytes that
// were signed (for an artifact: canonicalBytes()). Returns { ok, keyId, trustedComment, reason }.
export function verify(publicKeyText, fileBytes, signatureText) {
  return verifyDigest(publicKeyText, createHash('sha256').update(fileBytes).digest(), signatureText);
}

const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

// Same as verify(), given the file's SHA-256 instead of its bytes. minisign 2.x signs the digest,
// not the file, so a recorded hash can be checked against a signature without the file itself.
// `sha256` is a 32-byte Buffer or a 64-character hex string.
export function verifyDigest(publicKeyText, sha256, signatureText) {
  let digest = null;
  if (Buffer.isBuffer(sha256) || sha256 instanceof Uint8Array) digest = Buffer.from(sha256);
  else if (typeof sha256 === 'string' && SHA256_HEX_RE.test(sha256)) digest = Buffer.from(sha256, 'hex');
  if (!digest || digest.length !== 32) return fail('malformed-digest', 'expected a 32-byte SHA-256 digest or 64 hex characters');
  if (!runtimeSupported()) {
    return fail('unsupported-runtime', `Node.js ${MIN_NODE_VERSION} or later is required (found ${process.version})`);
  }
  const pk = parsePublicKey(publicKeyText);
  if (!pk.ok) return pk;
  const sig = parseSignature(signatureText);
  if (!sig.ok) return sig;
  if (pk.keyId !== sig.keyId) {
    return { ...fail('key-id-mismatch', `signature key id ${sig.keyId} does not match public key ${pk.keyId}`), keyId: sig.keyId };
  }
  const message = Buffer.concat([digest, Buffer.from(sig.trustedComment, 'utf8')]);
  let key;
  try {
    key = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, pk.publicKey]), format: 'der', type: 'spki' });
  } catch (error) {
    return fail('malformed-public-key', `key import failed: ${error.message}`);
  }
  let valid = false;
  try {
    valid = cryptoVerify(null, message, { key, context: CONTEXT }, sig.signature);
  } catch (error) {
    return fail('bad-signature', `verification error: ${error.message}`);
  }
  if (!valid) {
    return { ...fail('bad-signature', 'signature does not match the file and trusted comment'), keyId: sig.keyId };
  }
  return { ok: true, keyId: sig.keyId, trustedComment: sig.trustedComment };
}

// ─── Canonical artifact bytes ────────────────────────────────────────────────

// Canonicalisation works on BYTES, never on decoded text. A lenient UTF-8 decode turns every invalid
// sequence into U+FFFD, so two files differing only in invalid bytes would hash the same and an
// edit to a signed file could go unnoticed. latin1 maps each byte to exactly one char and back, so
// every operation below is byte-exact. String input is UTF-8-encoded first.
const UTF8_BOM = '\u00ef\u00bb\u00bf';

function normalizedBinary(input) {
  const bytes = Buffer.isBuffer(input) || input instanceof Uint8Array ? Buffer.from(input) : Buffer.from(String(input), 'utf8');
  let s = bytes.toString('latin1');
  if (s.startsWith(UTF8_BOM)) s = s.slice(UTF8_BOM.length);
  return s.replace(/\r\n/g, '\n');
}

// LF-normalised, BOM-stripped bytes of a whole file, with nothing removed. The trust root hashes and
// verifies these, so a CRLF checkout of workflow/approvers.yaml verifies the same as the LF bytes
// `approver init` signed.
export function normalizedBytes(input) {
  return Buffer.from(normalizedBinary(input), 'latin1');
}

// The bytes an approval signs: LF-normalised, BOM stripped, with the top-level frontmatter key
// `orchestration:` and its indented block removed (the agent keeps updating that block after
// approval, and it carries no human authority). Line-based on purpose: it must not depend on
// parseYaml, whose behaviour could change in a later release and silently invalidate every
// signature made before. Indentation is matched as a literal space or tab: under latin1, `\s`
// would also match byte 0xA0.
export function canonicalBytes(input) {
  const text = normalizedBinary(input);
  if (!text.startsWith('---\n')) return Buffer.from(text, 'latin1');
  const lines = text.split('\n');
  let close = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i] === '---') { close = i; break; }
  }
  if (close === -1) return Buffer.from(text, 'latin1');
  const kept = [lines[0]];
  let skipping = false;
  for (let i = 1; i < close; i += 1) {
    const line = lines[i];
    if (skipping) {
      if (line === '' || /^[ \t]/.test(line)) continue;
      skipping = false;
    }
    if (/^orchestration:([ \t]|$)/.test(line)) { skipping = true; continue; }
    kept.push(line);
  }
  return Buffer.from([...kept, ...lines.slice(close)].join('\n'), 'latin1');
}

export function artifactSha256(input) {
  return createHash('sha256').update(canonicalBytes(input)).digest('hex');
}

export function signatureFileFor(artifactPath) {
  return `${artifactPath}${SIGNATURE_SUFFIX}`;
}

export function councilFileFor(artifactPath) {
  return artifactPath.endsWith('.md') ? `${artifactPath.slice(0, -3)}.council.md` : `${artifactPath}.council.md`;
}

// sha256 of the council sidecar's LF-normalised bytes, or null when there is none.
export function councilSha256(artifactPath) {
  const path = councilFileFor(artifactPath);
  if (!existsSync(path)) return null;
  return createHash('sha256').update(Buffer.from(normalizedBinary(readFileSync(path)), 'latin1')).digest('hex');
}

// ─── Signed-note record ──────────────────────────────────────────────────────

export const RECORD_VERSION = 1;
export const VERDICTS = ['approve', 'changes-requested', 'reject'];
const RECORD_FIELDS = ['version', 'verdict', 'checkpoint', 'wp', 'artifact', 'artifact_sha256',
  'council_sha256', 'signed_at', 'key_id', 'note'];
const SHA256_RE = /^[0-9a-f]{64}$/;

function validateRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return 'record must be an object';
  for (const field of RECORD_FIELDS) {
    if (!(field in record)) return `missing field ${field}`;
  }
  const extra = Object.keys(record).filter((k) => !RECORD_FIELDS.includes(k));
  if (extra.length) return `unknown field(s) ${extra.join(', ')}`;
  if (record.version !== RECORD_VERSION) return `unsupported record version ${JSON.stringify(record.version)}`;
  if (!VERDICTS.includes(record.verdict)) return `verdict must be one of ${VERDICTS.join(', ')}`;
  for (const field of ['checkpoint', 'wp', 'artifact', 'signed_at', 'key_id']) {
    if (typeof record[field] !== 'string' || record[field] === '') return `${field} must be a non-empty string`;
  }
  if (!SHA256_RE.test(record.artifact_sha256)) return 'artifact_sha256 must be 64 lower-case hex characters';
  if (record.council_sha256 !== null && !SHA256_RE.test(record.council_sha256)) {
    return 'council_sha256 must be null or 64 lower-case hex characters';
  }
  if (typeof record.note !== 'string') return 'note must be a string (empty when none)';
  return null;
}

// One printable JSON line in a fixed key order, or a failure; never a truncated record.
export function serializeRecord(record) {
  const problem = validateRecord(record);
  if (problem) return fail('invalid-record', problem);
  const ordered = {};
  for (const field of RECORD_FIELDS) ordered[field] = record[field];
  const line = JSON.stringify(ordered);
  if (Buffer.byteLength(line, 'utf8') > TRUSTED_COMMENT_MAX_BYTES) {
    return fail('record-too-long', `record is ${Buffer.byteLength(line, 'utf8')} bytes; the trusted comment limit is ${TRUSTED_COMMENT_MAX_BYTES}`);
  }
  if (!isPrintable(line)) return fail('invalid-record', 'record contains control characters');
  return { ok: true, line };
}

export function parseRecord(line) {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return fail('invalid-record', 'trusted comment is not a JSON record');
  }
  const problem = validateRecord(record);
  if (problem) return fail('invalid-record', problem);
  return { ok: true, record };
}

// ─── Trust root: workflow/approvers.yaml ─────────────────────────────────────
//
// Written by `agentsmyth approver init` and read by every gate that checks a signature, so both
// sides use the code below. Line-based on purpose, like canonicalBytes: the trust root must not depend on
// parseYaml, whose behaviour could change in a later release. The shape is fixed: comment lines,
// then exactly these keys in this order, with one approver (2.0.0 supports one per repo).

export const APPROVERS_FILE = 'workflow/approvers.yaml';
export const APPROVERS_VERSION = 1;
export const APPROVERS_RECORD_KIND = 'approvers';
const KEY_ID_RE = /^[0-9A-F]{16}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const NAME_MAX_CHARS = 200;
const APPROVERS_HEADER = [
  '# Trusted approver keys for this repo. Written by `agentsmyth approver init` and signed by',
  '# workflow/approvers.yaml.minisig2. A change is accepted only if a key listed before it signs it.',
];

// A name is one printable line. U+2028/U+2029 are YAML line breaks, and a lone surrogate cannot be
// written as UTF-8, so both are refused along with control characters.
export function approverNameProblem(name) {
  if (typeof name !== 'string' || name.trim() === '') return 'name must be a non-empty string';
  if (name !== name.trim()) return 'name must not start or end with whitespace';
  if (name.length > NAME_MAX_CHARS) return `name is longer than ${NAME_MAX_CHARS} characters`;
  if (!isPrintable(name) || name.includes('\t') || /[\u2028\u2029]/.test(name)) return 'name must be a single line of printable text';
  if (!name.isWellFormed()) return 'name contains an unpaired surrogate';
  return null;
}

function approverEntryProblem(entry) {
  if (!entry || typeof entry !== 'object') return 'approver entry must be an object';
  const nameProblem = approverNameProblem(entry.name);
  if (nameProblem) return nameProblem;
  if (!KEY_ID_RE.test(entry.key_id ?? '')) return 'key_id must be 16 upper-case hex characters';
  const pk = parsePublicKey(entry.public_key ?? '');
  if (!pk.ok) return `public_key: ${pk.detail}`;
  if (pk.keyId !== entry.key_id) return `public_key has key id ${pk.keyId}, not ${entry.key_id}`;
  if (!DATE_RE.test(entry.added ?? '')) return 'added must be a YYYY-MM-DD date';
  return null;
}

// The exact text init writes: LF line endings, a trailing newline.
export function serializeApprovers(entry) {
  const problem = approverEntryProblem(entry);
  if (problem) return fail('malformed-approvers', problem);
  const lines = [
    ...APPROVERS_HEADER,
    `version: ${APPROVERS_VERSION}`,
    'approvers:',
    `  - name: ${JSON.stringify(entry.name)}`,
    `    key_id: ${entry.key_id}`,
    `    public_key: ${entry.public_key}`,
    `    added: ${entry.added}`,
  ];
  return { ok: true, text: `${lines.join('\n')}\n` };
}

const APPROVER_LINES = [
  ['name', /^ {2}- name: (".*")$/],
  ['key_id', /^ {4}key_id: (\S+)$/],
  ['public_key', /^ {4}public_key: (\S+)$/],
  ['added', /^ {4}added: (\S+)$/],
];

// Accepts CRLF as well as LF, so a Windows checkout parses the same. Whether the signature covers
// those bytes is the verifier's concern, not this parser's.
export function parseApprovers(input) {
  const text = toText(input);
  if (text === null) return fail('malformed-approvers', 'not a string or valid UTF-8 bytes');
  const lines = splitLines(text);
  let i = 0;
  while (i < lines.length && (lines[i] === '' || lines[i].startsWith('#'))) i += 1;
  if (lines[i] !== `version: ${APPROVERS_VERSION}`) {
    return fail('malformed-approvers', `line ${i + 1}: expected "version: ${APPROVERS_VERSION}"`);
  }
  i += 1;
  if (lines[i] !== 'approvers:') return fail('malformed-approvers', `line ${i + 1}: expected "approvers:"`);
  i += 1;
  const entry = {};
  for (const [field, re] of APPROVER_LINES) {
    const match = re.exec(lines[i] ?? '');
    if (!match) return fail('malformed-approvers', `line ${i + 1}: expected the approver's ${field}`);
    if (field === 'name') {
      try { entry.name = JSON.parse(match[1]); } catch { return fail('malformed-approvers', `line ${i + 1}: name is not a quoted string`); }
    } else {
      entry[field] = match[1];
    }
    i += 1;
  }
  const rest = lines.slice(i);
  if (rest.some((l) => l.startsWith('  - '))) {
    return fail('malformed-approvers', 'more than one approver; 2.0.0 supports one approver per repo');
  }
  if (rest.some((l) => l.trim() !== '')) return fail('malformed-approvers', `line ${i + 1}: unexpected content after the approver`);
  const problem = approverEntryProblem(entry);
  if (problem) return fail('malformed-approvers', problem);
  return { ok: true, version: APPROVERS_VERSION, approvers: [entry] };
}

// The trusted comment of workflow/approvers.yaml.minisig2. `kind` keeps it from ever being read as
// an artifact verdict, and the verdict record's validator rejects it (unknown and missing fields).
const APPROVERS_RECORD_FIELDS = ['version', 'kind', 'file', 'sha256', 'signed_at', 'key_id'];

function approversRecordProblem(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return 'record must be an object';
  for (const field of APPROVERS_RECORD_FIELDS) {
    if (!(field in record)) return `missing field ${field}`;
  }
  const extra = Object.keys(record).filter((k) => !APPROVERS_RECORD_FIELDS.includes(k));
  if (extra.length) return `unknown field(s) ${extra.join(', ')}`;
  if (record.version !== RECORD_VERSION) return `unsupported record version ${JSON.stringify(record.version)}`;
  if (record.kind !== APPROVERS_RECORD_KIND) return `kind must be ${JSON.stringify(APPROVERS_RECORD_KIND)}`;
  if (record.file !== APPROVERS_FILE) return `file must be ${JSON.stringify(APPROVERS_FILE)}`;
  if (!SHA256_RE.test(record.sha256)) return 'sha256 must be 64 lower-case hex characters';
  if (typeof record.signed_at !== 'string' || !TIMESTAMP_RE.test(record.signed_at)) return 'signed_at must be YYYY-MM-DDTHH:MM:SSZ';
  if (typeof record.key_id !== 'string' || !KEY_ID_RE.test(record.key_id)) return 'key_id must be 16 upper-case hex characters';
  return null;
}

export function serializeApproversRecord(record) {
  const problem = approversRecordProblem(record);
  if (problem) return fail('invalid-record', problem);
  const ordered = {};
  for (const field of APPROVERS_RECORD_FIELDS) ordered[field] = record[field];
  return { ok: true, line: JSON.stringify(ordered) };
}

export function parseApproversRecord(line) {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return fail('invalid-record', 'trusted comment is not a JSON record');
  }
  const problem = approversRecordProblem(record);
  if (problem) return fail('invalid-record', problem);
  return { ok: true, record };
}

// ─── minisign secret keys ────────────────────────────────────────────────────
//
// Layout (minisign 2.0.1 src/minisign.h, SeckeyStruct), base64 on the second line of the file:
//   sig_alg[2] kdf_alg[2] chk_alg[2] kdf_salt[32] kdf_opslimit_le[8] kdf_memlimit_le[8]
//   keynum_sk = keynum[8] sk[64] chk[32]   (XOR-encrypted with the scrypt stream when kdf_alg = "Sc")
// The key id sits inside keynum_sk, so it cannot be read without the passphrase; the `.pub` beside
// the key is where it comes from.

const KDF_SCRYPT = 'Sc';
const KDF_NONE = '\0\0';
const CHK_BLAKE2B = 'B2';
const SALT_BYTES = 32;
const SECRET_KEY_BYTES = 64;
const KEYNUM_SK_BYTES = KEY_ID_BYTES + SECRET_KEY_BYTES + 32;
const SECRET_KEY_FILE_BYTES = 2 + 2 + 2 + SALT_BYTES + 8 + 8 + KEYNUM_SK_BYTES;
// minisign writes its SENSITIVE limits, halving them only on a machine short of memory, so nothing
// it writes exceeds these. A key claiming more is refused before any work is done.
export const KDF_OPSLIMIT_MAX = 33554432n;
export const KDF_MEMLIMIT_MAX = 1073741824n;
const KDF_MEMLIMIT_MIN = 1024n;

export function inspectSecretKey(input) {
  const text = toText(input);
  if (text === null) return fail('malformed-secret-key', 'not a string or valid UTF-8 bytes');
  const lines = splitLines(text.trim());
  if (lines.length !== 2 || !lines[0].startsWith(UNTRUSTED_PREFIX)) {
    return fail('malformed-secret-key', 'expected an "untrusted comment:" line and a base64 key line');
  }
  const bytes = decodeBase64(lines[1].trim());
  if (!bytes || bytes.length < 2) return fail('malformed-secret-key', 'key line is not valid base64');
  const alg = bytes.subarray(0, 2).toString('latin1');
  if (alg !== ALG_SLHDSA) return algorithmFailure(alg);
  if (bytes.length !== SECRET_KEY_FILE_BYTES) {
    return fail('malformed-secret-key', `expected ${SECRET_KEY_FILE_BYTES} decoded bytes, got ${bytes.length}`);
  }
  const kdf = bytes.subarray(2, 4).toString('latin1');
  if (kdf !== KDF_SCRYPT && kdf !== KDF_NONE) return fail('malformed-secret-key', `unknown key derivation ${JSON.stringify(kdf)}`);
  if (bytes.subarray(4, 6).toString('latin1') !== CHK_BLAKE2B) return fail('malformed-secret-key', 'unknown checksum algorithm');
  return {
    ok: true,
    algorithm: alg,
    encrypted: kdf === KDF_SCRYPT,
    salt: Buffer.from(bytes.subarray(6, 6 + SALT_BYTES)),
    opslimit: bytes.readBigUInt64LE(6 + SALT_BYTES),
    memlimit: bytes.readBigUInt64LE(6 + SALT_BYTES + 8),
    sealed: Buffer.from(bytes.subarray(6 + SALT_BYTES + 16)),
  };
}

// libsodium's pickparams() for crypto_pwhash_scryptsalsa208sha256, which minisign uses to turn the
// stored limits into scrypt's N, r and p.
export function scryptParams(opslimit, memlimit) {
  const ops = opslimit < 32768n ? 32768n : opslimit;
  const r = 8n;
  let log2N = 1n;
  let p;
  if (ops < memlimit / 32n) {
    p = 1n;
    const maxN = ops / (r * 4n);
    while (log2N < 63n && (1n << log2N) <= maxN / 2n) log2N += 1n;
  } else {
    const maxN = memlimit / (r * 128n);
    while (log2N < 63n && (1n << log2N) <= maxN / 2n) log2N += 1n;
    let maxrp = (ops / 4n) / (1n << log2N);
    if (maxrp > 0x3fffffffn) maxrp = 0x3fffffffn;
    p = maxrp / r;
  }
  return { N: Number(1n << log2N), r: Number(r), p: Number(p) };
}

// True when the key opens with an empty passphrase. minisign 2.0.1 accepts an empty line as a
// passphrase and still marks the key encrypted, so the header alone cannot tell; such a key lets
// anyone with shell access sign by piping an empty line. Decrypts with "" and checks the result
// reproduces the `.pub`'s key id and public key (an SLH-DSA secret key ends with its public key).
// minisign's own checksum is not used: it is BLAKE2b-256, which Node's crypto does not offer.
// Costs what minisign's KDF costs: about 1 GiB of memory for a second or two at its default limits.
export function secretKeyHasEmptyPassphrase(secretKeyInput, publicKeyInput) {
  const sk = inspectSecretKey(secretKeyInput);
  if (!sk.ok) return sk;
  if (!sk.encrypted) return fail('unencrypted', 'the secret key is not encrypted');
  const pk = parsePublicKey(publicKeyInput);
  if (!pk.ok) return pk;
  if (sk.opslimit > KDF_OPSLIMIT_MAX || sk.memlimit > KDF_MEMLIMIT_MAX || sk.memlimit < KDF_MEMLIMIT_MIN) {
    return fail('unsupported-kdf-params', `opslimit ${sk.opslimit} / memlimit ${sk.memlimit} are outside what minisign writes`);
  }
  const { N, r, p } = scryptParams(sk.opslimit, sk.memlimit);
  let stream;
  try {
    stream = scryptSync('', sk.salt, KEYNUM_SK_BYTES, { N, r, p, maxmem: 2 * 128 * N * r * p });
  } catch (error) {
    return fail('kdf-failed', `scrypt N=${N} r=${r} p=${p} failed: ${error.message}`);
  }
  const keynumSk = Buffer.alloc(KEYNUM_SK_BYTES);
  for (let i = 0; i < KEYNUM_SK_BYTES; i += 1) keynumSk[i] = sk.sealed[i] ^ stream[i];
  const keyIdMatches = keyIdHex(keynumSk.subarray(0, KEY_ID_BYTES)) === pk.keyId;
  const publicKeyMatches = keynumSk
    .subarray(KEY_ID_BYTES + SECRET_KEY_BYTES - PUBLIC_KEY_BYTES, KEY_ID_BYTES + SECRET_KEY_BYTES)
    .equals(pk.publicKey);
  return { ok: true, empty: keyIdMatches && publicKeyMatches };
}
