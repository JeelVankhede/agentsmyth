// A small JSON-Schema checker for the schemas agentsmyth's own commands read.
//
// It supports exactly the keywords those schemas use, and throws on any other. A checker that
// skipped a keyword it didn't know would pass a value the schema forbids without saying so, which
// is the failure this file exists to avoid. It is not lib.mjs's validateSchema: importing lib.mjs
// exits the process when definitions_root points nowhere (WP-R31l, brief T5).
//
// Messages name the path and never the value, so a value that is a secret is never printed.

const ANNOTATIONS = new Set(['$schema', '$id', 'title', 'description', '$comment', '$defs']);
const KEYWORDS = new Set(['type', 'const', 'enum', 'required', 'properties', 'additionalProperties', 'items',
  'uniqueItems', 'minimum', 'maximum', 'minItems', '$ref']);

const TYPE_WORDS = { object: 'a mapping', array: 'a list', string: 'text', boolean: 'true or false', integer: 'a whole number', number: 'a number' };

export function checkSchema(value, schema, root = schema, path = '') {
  const errors = [];
  check(value, schema, root, path, errors);
  return errors;
}

function check(value, schema, root, path, errors) {
  if (schema === true) return;
  if (schema === false) { errors.push(`${label(path)} is not allowed`); return; }
  for (const key of Object.keys(schema)) {
    if (!KEYWORDS.has(key) && !ANNOTATIONS.has(key)) throw new Error(`unsupported schema keyword "${key}"`);
  }
  if (schema.$ref !== undefined) {
    check(value, resolveRef(schema.$ref, root), root, path, errors);
    return;
  }
  if (schema.type !== undefined && !hasType(value, schema.type)) {
    errors.push(`${label(path)} must be ${TYPE_WORDS[schema.type] ?? schema.type}`);
    return;
  }
  if (schema.const !== undefined && value !== schema.const) errors.push(`${label(path)} must be ${JSON.stringify(schema.const)}`);
  if (schema.enum !== undefined && !schema.enum.includes(value)) {
    errors.push(`${label(path)} must be one of: ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`);
  }
  if (schema.minimum !== undefined && typeof value === 'number' && value < schema.minimum) {
    errors.push(`${label(path)} must be at least ${schema.minimum}`);
  }
  if (schema.maximum !== undefined && typeof value === 'number' && value > schema.maximum) {
    errors.push(`${label(path)} must be at most ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${label(path)} needs at least ${schema.minItems} item(s)`);
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) {
      errors.push(`${label(path)} has the same item twice`);
    }
    if (schema.items !== undefined) value.forEach((item, i) => check(item, schema.items, root, `${path}[${i}]`, errors));
  }
  if (isMapping(value)) {
    for (const key of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) errors.push(`${label(path)} is missing "${key}"`);
    }
    const props = schema.properties ?? {};
    for (const [key, entry] of Object.entries(value)) {
      const child = path ? `${path}.${key}` : key;
      if (Object.prototype.hasOwnProperty.call(props, key)) check(entry, props[key], root, child, errors);
      else if (schema.additionalProperties === false) errors.push(`${label(path)} has an unknown key "${key}"`);
      else if (schema.additionalProperties !== undefined) check(entry, schema.additionalProperties, root, child, errors);
    }
  }
}

function label(path) {
  return path ? `"${path}"` : 'the file';
}

function isMapping(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function hasType(v, type) {
  switch (type) {
    case 'object': return isMapping(v);
    case 'array': return Array.isArray(v);
    case 'string': return typeof v === 'string';
    case 'boolean': return typeof v === 'boolean';
    case 'integer': return Number.isInteger(v);
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    default: throw new Error(`unsupported schema type "${type}"`);
  }
}

function resolveRef(ref, root) {
  const m = /^#\/\$defs\/([^/]+)$/.exec(ref);
  if (!m || !root.$defs || !(m[1] in root.$defs)) throw new Error(`unsupported schema reference "${ref}"`);
  return root.$defs[m[1]];
}
