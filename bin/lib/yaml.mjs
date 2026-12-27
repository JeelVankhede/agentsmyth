// A small YAML reader for agentsmyth's own config files. Hand-written because agentsmyth takes no
// package for parsing (CLAUDE.md rule 4).
//
// The rule it keeps: a text is read exactly as YAML 1.2 (core schema) reads it, or it is refused
// with an error naming the line. It never guesses. Anything it does not need is refused rather than
// half-supported: anchors, aliases, tags, directives, complex keys, several documents, plain or
// quoted scalars over several lines, and flow collections over several lines.
//
// test/run-verify-tests.mjs holds it to that against the `yaml` package, over every YAML file in
// this repo and the forms in test/fixtures/verify/yaml-forms.json.

class YamlError extends Error {}

function fail(lineNo, message) {
  throw new YamlError(`line ${lineNo}: ${message}`);
}

export function parseYaml(text) {
  const parts = String(text).replace(/^﻿/, '').split(/\r?\n/);
  // A final line break ends the last line; it does not start an empty one.
  if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop();
  const lines = parts.map((raw, i) => {
    const no = i + 1;
    const lead = raw.match(/^[ \t]*/)[0];
    const body = raw.slice(lead.length);
    const blank = body.trim() === '' || body.startsWith('#');
    if (!blank && lead.includes('\t')) fail(no, 'a tab in indentation is not allowed');
    return { no, raw, indent: lead.length, text: body.replace(/\s+$/, ''), blank };
  });
  return new Reader(lines).document();
}

class Reader {
  constructor(lines) {
    this.lines = lines;
    this.end = lines.length;
  }

  next(i) {
    while (i < this.end && this.lines[i].blank) i++;
    return i;
  }

  document() {
    let i = this.next(0);
    if (i < this.end && /^---(\s+#.*)?$/.test(this.lines[i].text) && this.lines[i].indent === 0) i = this.next(i + 1);
    for (let j = i; j < this.end; j++) {
      const l = this.lines[j];
      if (l.blank || l.indent !== 0) continue;
      if (/^%/.test(l.text) && j === i) fail(l.no, 'directives are not supported');
      if (/^---(\s|$)/.test(l.text)) fail(l.no, 'several documents in one file are not supported');
      if (/^\.\.\.(\s+#.*)?$/.test(l.text)) {
        const after = this.next(j + 1);
        if (after < this.end) fail(this.lines[after].no, 'content after the document end marker');
        this.end = j;
        break;
      }
    }
    if (i >= this.end) return null;
    const l = this.lines[i];
    const [value, after] = this.block({ i, col: l.indent, text: l.text }, -1);
    const rest = this.next(after);
    if (rest < this.end) fail(this.lines[rest].no, 'unexpected content (check the indentation)');
    return value;
  }

  // A node that starts at `frag` (a line index, the column it starts at, and its text from there).
  // `parent` is the indentation of the node that owns it; continuation lines must be deeper.
  block(frag, parent) {
    if (frag.text === '-' || frag.text.startsWith('- ')) return this.sequence(frag);
    if (keySplit(frag.text, this.lines[frag.i].no)) return this.mapping(frag);
    return this.valueAt(frag, parent);
  }

  sequence(frag) {
    const col = frag.col;
    const items = [];
    let cur = frag;
    for (;;) {
      const no = this.lines[cur.i].no;
      const m = cur.text.match(/^-( +|$)/);
      if (!m) fail(no, 'expected a "- " list item');
      const rest = cur.text.slice(m[0].length);
      const restCol = cur.col + m[0].length;
      let after;
      if (rest === '' || rest.startsWith('#')) {
        const j = this.next(cur.i + 1);
        if (j < this.end && this.lines[j].indent > col) {
          const l = this.lines[j];
          [items[items.length], after] = this.block({ i: j, col: l.indent, text: l.text }, col);
        } else {
          items.push(null);
          after = cur.i + 1;
        }
      } else {
        let value;
        [value, after] = this.block({ i: cur.i, col: restCol, text: rest }, col);
        items.push(value);
      }
      const k = this.next(after);
      if (k >= this.end) return [items, k];
      const l = this.lines[k];
      if (l.indent === col && /^-( |$)/.test(l.text)) { cur = { i: k, col, text: l.text }; continue; }
      if (l.indent > col) fail(l.no, 'unexpected indentation');
      return [items, k];
    }
  }

  mapping(frag) {
    const col = frag.col;
    const obj = {};
    let cur = frag;
    for (;;) {
      const no = this.lines[cur.i].no;
      const split = keySplit(cur.text, no);
      if (!split) fail(no, 'expected "key: value"');
      const { key, rest, offset } = split;
      if (Object.prototype.hasOwnProperty.call(obj, key)) fail(no, `the key "${key}" is given twice`);
      let value;
      let after;
      if (rest === '' || rest.startsWith('#')) {
        const j = this.next(cur.i + 1);
        const l = j < this.end ? this.lines[j] : null;
        if (l && l.indent > col) {
          [value, after] = this.block({ i: j, col: l.indent, text: l.text }, col);
        } else if (l && l.indent === col && /^-( |$)/.test(l.text)) {
          [value, after] = this.sequence({ i: j, col, text: l.text });
        } else {
          value = null;
          after = cur.i + 1;
        }
      } else {
        [value, after] = this.valueAt({ i: cur.i, col: cur.col + offset, text: rest }, col);
      }
      Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true });
      const k = this.next(after);
      if (k >= this.end) return [obj, k];
      const l = this.lines[k];
      if (l.indent === col && !/^-( |$)/.test(l.text)) { cur = { i: k, col, text: l.text }; continue; }
      if (l.indent > col) fail(l.no, 'unexpected indentation');
      if (l.indent === col) fail(l.no, 'a list item where a key was expected');
      return [obj, k];
    }
  }

  // A value written on the same line as its key or dash: a block scalar, a flow collection, a
  // quoted scalar, or a plain scalar. Lines after it that are deeper than `parent` would continue
  // it, which this reader refuses.
  valueAt(frag, parent) {
    const no = this.lines[frag.i].no;
    const t = frag.text;
    if (t[0] === '|' || t[0] === '>') return this.blockScalar(frag, parent);
    if (t.startsWith('- ')) fail(no, 'a list item cannot follow a key on the same line');
    const value = inlineValue(t, no);
    const k = this.next(frag.i + 1);
    if (k < this.end && this.lines[k].indent > parent && !(parent === -1 && this.lines[k].indent === 0)) {
      fail(this.lines[k].no, 'a value over several lines, or unexpected indentation');
    }
    return [value, frag.i + 1];
  }

  blockScalar(frag, parent) {
    const no = this.lines[frag.i].no;
    const m = frag.text.match(/^([|>])([-+]?)(\s+#.*)?$/);
    if (!m) fail(no, 'unsupported block scalar header (an explicit indentation digit is not supported)');
    const [, style, chomp] = m;
    let i = frag.i + 1;
    let blockIndent = -1;
    const body = [];
    for (; i < this.end; i++) {
      const l = this.lines[i];
      const isEmpty = l.raw.trim() === '';
      if (isEmpty) { body.push(null); continue; }
      if (blockIndent === -1) {
        if (l.indent <= parent) break;
        blockIndent = l.indent;
      }
      if (l.indent < blockIndent) break;
      if (l.raw.slice(0, blockIndent).includes('\t')) fail(l.no, 'a tab in indentation is not allowed');
      body.push(l.raw.slice(blockIndent));
    }
    for (const b of body) {
      if (b !== null && style === '>' && /^[ \t]/.test(b)) fail(no, 'a folded block with more-indented lines is not supported');
    }
    let trailing = 0;
    while (body.length && body[body.length - 1] === null) { body.pop(); trailing++; }
    let content;
    if (style === '|') {
      content = body.map((b) => b ?? '').join('\n');
    } else {
      content = '';
      let pendingBreaks = 0;
      let started = false;
      for (const b of body) {
        if (b === null) { pendingBreaks++; continue; }
        if (!started) content += '\n'.repeat(pendingBreaks);
        else content += pendingBreaks ? '\n'.repeat(pendingBreaks) : ' ';
        content += b;
        pendingBreaks = 0;
        started = true;
      }
    }
    if (body.length === 0) {
      content = chomp === '+' ? '\n'.repeat(trailing) : '';
    } else if (chomp === '-') {
      // strip: no final line break
    } else if (chomp === '+') {
      content += '\n'.repeat(1 + trailing);
    } else {
      content += '\n';
    }
    return [content, i];
  }
}

const INDICATOR_START = /^[-?:,[\]{}#&*!|>'"%@`]/;

// Splits `key: rest` at the first ": " (or a final ":") outside quotes. Returns null when the text
// is not a mapping entry. `offset` is where `rest` starts within `text`.
function keySplit(text, no) {
  if (text.startsWith('? ') || text === '?') fail(no, 'complex keys are not supported');
  let key;
  let after;
  if (text[0] === '"' || text[0] === "'") {
    const [value, end] = quoted(text, 0, no);
    if (text[end] !== ':' || !(end + 1 === text.length || text[end + 1] === ' ')) return null;
    key = value;
    after = end + 1;
  } else {
    if (INDICATOR_START.test(text) && !/^-[^\s]/.test(text)) return null;
    let idx = -1;
    for (let p = 0; p < text.length; p++) {
      if (text[p] === '#' && p > 0 && text[p - 1] === ' ') break;
      if (text[p] === ':' && (p + 1 === text.length || text[p + 1] === ' ')) { idx = p; break; }
    }
    if (idx <= 0) return null;
    const raw = text.slice(0, idx).trim();
    const resolved = resolvePlain(raw);
    if (typeof resolved !== 'string') fail(no, `the key "${raw}" is not plain text; quote it`);
    key = raw;
    after = idx + 1;
  }
  let p = after;
  while (text[p] === ' ') p++;
  return { key, rest: text.slice(p), offset: p };
}

function inlineValue(text, no) {
  const c = text[0];
  if (c === '"' || c === "'") {
    const [value, end] = quoted(text, 0, no);
    expectEnd(text, end, no);
    return value;
  }
  if (c === '[' || c === '{') {
    const [value, end] = flow(text, 0, no);
    expectEnd(text, end, no);
    return value;
  }
  if (/^[&*!%@`]/.test(text)) fail(no, 'anchors, aliases, tags and directives are not supported');
  if (text.startsWith('? ') || text.startsWith(': ')) fail(no, 'complex keys are not supported');
  let plain = text;
  const hash = plain.search(/\s#/);
  if (hash !== -1) plain = plain.slice(0, hash);
  plain = plain.trim();
  if (plain.startsWith('#')) return null;
  if (/: /.test(plain) || plain.endsWith(':')) fail(no, 'a ": " inside a plain value; quote the value');
  if (/^[,\]}]/.test(plain)) fail(no, `a value cannot start with "${plain[0]}"; quote it`);
  return resolvePlain(plain);
}

function expectEnd(text, end, no) {
  const rest = text.slice(end);
  if (rest.trim() === '') return;
  if (/^\s+#/.test(rest)) return;
  fail(no, 'unexpected text after the value');
}

const ESCAPES = { '0': '\0', a: '\x07', b: '\b', t: '\t', '\t': '\t', n: '\n', v: '\v', f: '\f', r: '\r', e: '\x1b', ' ': ' ', '"': '"', '/': '/', '\\': '\\', N: '\x85', _: '\xa0', L: ' ', P: ' ' };

function quoted(text, start, no) {
  const q = text[start];
  let out = '';
  let p = start + 1;
  if (q === "'") {
    for (;;) {
      if (p >= text.length) fail(no, 'a quoted value over several lines is not supported');
      if (text[p] === "'") {
        if (text[p + 1] === "'") { out += "'"; p += 2; continue; }
        return [out, p + 1];
      }
      out += text[p++];
    }
  }
  for (;;) {
    if (p >= text.length) fail(no, 'a quoted value over several lines is not supported');
    const ch = text[p];
    if (ch === '"') return [out, p + 1];
    if (ch !== '\\') { out += ch; p++; continue; }
    const e = text[p + 1];
    if (e === undefined) fail(no, 'a quoted value over several lines is not supported');
    if (e in ESCAPES) { out += ESCAPES[e]; p += 2; continue; }
    const len = { x: 2, u: 4, U: 8 }[e];
    if (!len) fail(no, `unknown escape "\\${e}"`);
    const hex = text.slice(p + 2, p + 2 + len);
    if (!new RegExp(`^[0-9a-fA-F]{${len}}$`).test(hex)) fail(no, `bad escape "\\${e}${hex}"`);
    out += String.fromCodePoint(parseInt(hex, 16));
    p += 2 + len;
  }
}

// A flow collection on one line: [a, b] or { k: v }. Plain scalars inside may not contain ":".
function flow(text, start, no) {
  const skip = (p) => { while (text[p] === ' ') p++; return p; };
  const open = text[start];
  const close = open === '[' ? ']' : '}';
  const result = open === '[' ? [] : {};
  let p = skip(start + 1);
  if (text[p] === close) return [result, p + 1];
  for (;;) {
    if (p >= text.length) fail(no, 'a flow collection over several lines is not supported');
    let key;
    let value;
    [value, p] = flowItem(text, p, no);
    p = skip(p);
    if (open === '{') {
      if (text[p] !== ':') fail(no, 'expected ":" in a flow mapping');
      if (typeof value !== 'string') fail(no, 'a flow mapping key must be text');
      key = value;
      p = skip(p + 1);
      if (text[p] === ',' || text[p] === '}') value = null;
      else { [value, p] = flowItem(text, p, no); p = skip(p); }
      if (Object.prototype.hasOwnProperty.call(result, key)) fail(no, `the key "${key}" is given twice`);
      Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
    } else {
      result.push(value);
    }
    if (text[p] === close) return [result, p + 1];
    if (text[p] !== ',') fail(no, `expected "," or "${close}"`);
    p = skip(p + 1);
    if (text[p] === close) return [result, p + 1];
    if (text[p] === ',') fail(no, 'an empty entry in a flow collection');
  }
}

function flowItem(text, p, no) {
  const c = text[p];
  if (c === '"' || c === "'") return quoted(text, p, no);
  if (c === '[' || c === '{') return flow(text, p, no);
  if (c === undefined) fail(no, 'a flow collection over several lines is not supported');
  if (/[&*!%@`|>#?,\]}]/.test(c)) fail(no, `unexpected "${c}" in a flow collection`);
  let q = p;
  while (q < text.length && !/[,[\]{}]/.test(text[q])) {
    if (text[q] === ':' ) break;
    if (text[q] === '#' && text[q - 1] === ' ') fail(no, 'a comment inside a flow collection is not supported');
    q++;
  }
  const raw = text.slice(p, q).trim();
  if (text[q] === ':' && !/[\s,\]}]/.test(text[q + 1] ?? ' ')) fail(no, 'a ":" inside a flow value; quote it');
  if (raw === '') fail(no, 'an empty entry in a flow collection');
  return [resolvePlain(raw), q];
}

// YAML 1.2 core schema, as the `yaml` package resolves a plain scalar.
function resolvePlain(s) {
  if (s === '' || s === '~' || /^(null|Null|NULL)$/.test(s)) return null;
  if (/^(true|True|TRUE)$/.test(s)) return true;
  if (/^(false|False|FALSE)$/.test(s)) return false;
  if (/^[-+]?[0-9]+$/.test(s)) return Number(s);
  if (/^0o[0-7]+$/.test(s)) return parseInt(s.slice(2), 8);
  if (/^0x[0-9a-fA-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^[-+]?(\.[0-9]+|[0-9]+(\.[0-9]*)?)([eE][-+]?[0-9]+)?$/.test(s)) return Number(s);
  if (/^[-+]?\.(inf|Inf|INF)$/.test(s)) return s.startsWith('-') ? -Infinity : Infinity;
  if (/^\.(nan|NaN|NAN)$/.test(s)) return NaN;
  return s;
}
