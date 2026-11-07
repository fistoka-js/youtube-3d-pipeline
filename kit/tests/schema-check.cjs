// A small JSON Schema checker for the keywords the scene schema files use: $ref (to #/$defs/...), type (object, array, number,
// integer, string, boolean), required, properties, additionalProperties (false, or a schema for every other field), items,
// minItems, maxItems, minimum, maximum, exclusiveMinimum, minLength, pattern, enum, oneOf. Returns a list of problems (empty = the value passes). No schema package is installed in the kit,
// so this covers exactly the keywords the kit's schema files use. A helper file, not a test file.
//
// It also builds a "battery": bad values made from a schema (see schemaBattery and batteryMisses at the end of this file).
'use strict';

function check(schema, value, where = '$', root = schema) {
  const out = [];
  if (schema.$ref) {
    const name = schema.$ref.replace('#/$defs/', '');
    return check(root.$defs[name], value, where, root);
  }
  if (schema.oneOf) {
    const hits = schema.oneOf.filter(s => check(s, value, where, root).length === 0).length;
    if (hits !== 1) out.push(`${where}: must match exactly one of the allowed forms (matched ${hits})`);
    return out;
  }
  const kind = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  if (schema.type === 'object') {
    if (kind !== 'object') return [`${where}: must be an object`];
    for (const k of schema.required || []) if (!(k in value)) out.push(`${where}: missing "${k}"`);
    for (const k of Object.keys(value)) {
      if (schema.properties && k in schema.properties) out.push(...check(schema.properties[k], value[k], `${where}.${k}`, root));
      else if (schema.additionalProperties === false) out.push(`${where}: unknown field "${k}"`);
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        out.push(...check(schema.additionalProperties, value[k], `${where}.${k}`, root));
      }
    }
    return out;
  }
  if (schema.type === 'array') {
    if (kind !== 'array') return [`${where}: must be a list`];
    if (schema.minItems !== undefined && value.length < schema.minItems) out.push(`${where}: needs at least ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) out.push(`${where}: at most ${schema.maxItems} items`);
    value.forEach((v, i) => { if (schema.items) out.push(...check(schema.items, v, `${where}[${i}]`, root)); });
    return out;
  }
  if (schema.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return [`${where}: must be a number`];
  if (schema.type === 'integer' && !Number.isInteger(value)) return [`${where}: must be a whole number`];
  if (schema.type === 'string' && typeof value !== 'string') return [`${where}: must be text`];
  if (schema.type === 'boolean' && typeof value !== 'boolean') return [`${where}: must be true or false`];
  if (schema.minimum !== undefined && value < schema.minimum) out.push(`${where}: must be at least ${schema.minimum}`);
  if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) out.push(`${where}: must be above ${schema.exclusiveMinimum}`);
  if (schema.maximum !== undefined && value > schema.maximum) out.push(`${where}: must be at most ${schema.maximum}`);
  if (schema.minLength !== undefined && String(value).length < schema.minLength) out.push(`${where}: must not be empty`);
  if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) out.push(`${where}: wrong form ${JSON.stringify(value)}`);
  if (schema.enum && !schema.enum.includes(value)) out.push(`${where}: must be one of ${schema.enum.join(', ')}`);
  return out;
}

// ---- The battery: bad values made from the schema itself. ----
// schemaBattery(schema, valid, opts) takes a valid value and makes copies of it that the schema refuses, one change per copy:
//  - a whole value replaced by a wrong one (text for a number, a number for text, null, true, [], {}, NaN, Infinity, ...),
//    or by a value just outside a minimum, maximum or exclusive minimum, an enum or pattern miss, or empty text;
//  - a required field left out; an unknown field added (the name "zz_extra", and every field the other forms of a oneOf use);
//  - a list shortened below minItems, or lengthened above maxItems;
//  - each place inside the value changed in the same way (recursively), and the other form of a oneOf tried as well.
// Every copy is checked with check() and kept only if the schema refuses it; the number of copies dropped that way is
// returned as "dropped" (they are valid values, so they are not bad cases). Returns { cases: [{ name, value }], dropped }.
// name is the param the change sits in: the field's name, or the name of the object a field was taken from, and "params"
// (or opts.rootName) for the whole value.
// opts.knownWord: a word that is in the storyboard's caption words. Schema-made "other form" anchors use it (otherwise they
// would name a word that is not in the captions, and fail for that reason first).
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function deref(s, root) {
  let guard = 0;
  while (s && s.$ref) {
    s = root.$defs[s.$ref.replace('#/$defs/', '')];
    if (++guard > 50) throw new Error('schema $ref loop');
  }
  return s;
}

// The smallest valid value of a schema (for the other form of a oneOf, and for the items of a list).
function minimal(node, root, opts) {
  const n = deref(node, root);
  if (n.oneOf) return minimal(n.oneOf[0], root, opts);
  if (Array.isArray(n.enum)) return n.enum[0];
  if (n.type === 'object') {
    const o = {};
    for (const r of n.required || []) {
      const sub = (n.properties || {})[r] || {};
      if (r === 'word' && opts.knownWord !== undefined) o[r] = opts.knownWord;
      else if (r === 'set' && opts.knownSet !== undefined) o[r] = opts.knownSet;   // a set name that the storyboard has
      else o[r] = minimal(sub, root, opts);
    }
    return o;
  }
  if (n.type === 'array') return Array.from({ length: n.minItems || 0 }, () => minimal(n.items || {}, root, opts));
  if (n.type === 'string') {
    if (n.pattern) return ['red', '#fff', 'x'].find(s => new RegExp(n.pattern).test(s)) || 'x';
    return 'x';
  }
  if (n.type === 'number' || n.type === 'integer') {
    let v = 0;
    if (n.minimum !== undefined) v = Math.max(v, n.minimum);
    if (n.exclusiveMinimum !== undefined) v = Math.max(v, n.exclusiveMinimum + 1);
    if (n.maximum !== undefined) v = Math.min(v, n.maximum);
    return v;
  }
  if (n.type === 'boolean') return false;
  return null;
}

// Values that are bad for one node on their own (the node's own rules; each is checked against the node).
function leafValues(node, root) {
  const vals = [null, true, false, 'text', '', 0, -1, 1.5, NaN, Infinity, -Infinity, [], {}, ['x'], { zz_extra: 1 }, 'nope', '   '];
  if (typeof node.minimum === 'number') vals.push(node.minimum - 1, node.minimum - 0.5);
  if (typeof node.maximum === 'number') vals.push(node.maximum + 1, node.maximum + 0.5);
  if (typeof node.exclusiveMinimum === 'number') vals.push(node.exclusiveMinimum, node.exclusiveMinimum - 1);
  if (Array.isArray(node.enum)) {
    for (const e of node.enum) {
      if (typeof e === 'number') vals.push(e + 1, e - 1, String(e));
      else if (typeof e === 'string') vals.push(e + 'x', e.toUpperCase(), e.slice(1));
    }
    vals.push('nope');
  }
  if (node.pattern) vals.push('12', '#12', '#ggggggg', 'bad value!', '#12345', '#zzzzzz', ' red', 'red ', 'a b', '\n', '#fff ');
  return vals.filter(v => check(node, v, '$', root).length > 0);
}

// Every bad change to a valid value. name = the param the change sits in (the message must name it).
// asItem: the node is an item of a list (its index is set by the list loop below).
function variants(node0, sample, name, root, opts, asItem = false) {
  const node = deref(node0, root);
  const out = [];
  // A list given as the whole value (not as one item) is bad at its first item: a message may name that item by its number.
  for (const v of leafValues(node, root)) out.push({ value: v, name, index: !asItem && Array.isArray(v) && v.length ? 0 : undefined });
  if (node.oneOf && !opts.noOtherForms) {   // (noOtherForms: the other forms are not tried; used where a form's placeholder would fail for its own reasons)
    for (const b of node.oneOf) {
      const bd = deref(b, root);
      const base = check(bd, sample, '$', root).length === 0 ? sample : minimal(bd, root, opts);
      out.push(...variants(bd, base, name, root, opts, asItem));
    }
  }
  // The form the sample matches (for a oneOf, the first branch the sample passes).
  let eff = node;
  if (node.oneOf) eff = deref(node.oneOf.find(b => check(deref(b, root), sample, '$', root).length === 0) || node, root);
  if (eff.type === 'object' && isObj(sample)) {
    for (const r of eff.required || []) {
      if (r in sample) { const o = { ...sample }; delete o[r]; out.push({ value: o, name }); }
    }
    const known = new Set(Object.keys(eff.properties || {}));
    for (const b of node.oneOf || []) for (const k of Object.keys(deref(b, root).properties || {})) known.add(k);
    for (const k of [...known, 'zz_extra']) {
      if (!(k in sample)) out.push({ value: { ...sample, [k]: 1 }, name: k });
    }
    for (const k of Object.keys(sample)) {
      const sub = (eff.properties || {})[k] ||
        (eff.additionalProperties && typeof eff.additionalProperties === 'object' ? eff.additionalProperties : null);
      if (!sub) continue;
      for (const cv of variants(sub, sample[k], k, root, opts)) {
        out.push({ value: { ...sample, [k]: cv.value }, name: cv.name, index: cv.index });
      }
    }
  }
  if (eff.type === 'array' && Array.isArray(sample)) {
    if (eff.maxItems !== undefined) {
      const filler = sample.length ? sample[sample.length - 1] : minimal(eff.items || {}, root, opts);
      const more = Array.from({ length: eff.maxItems + 1 - sample.length }, () => filler);
      out.push({ value: sample.concat(more), name });
    }
    if (eff.minItems > 0 && sample.length >= 1) out.push({ value: sample.slice(0, eff.minItems - 1), name });
    if (eff.items) {
      sample.forEach((item, i) => {
        for (const cv of variants(eff.items, item, name, root, opts, true)) {
          const arr = sample.slice(); arr[i] = cv.value;
          // The innermost list index is kept: a message may name the item by its number ("key 3", "[3]") instead of by name.
          out.push({ value: arr, name: cv.name, index: cv.index !== undefined ? cv.index : i });
        }
      });
    }
  }
  return out;
}

function schemaBattery(schema, valid, opts = {}) {
  const o = { rootName: 'params', knownWord: undefined, ...opts };
  const cases = [];
  let dropped = 0;
  for (const c of variants(schema, valid, o.rootName, schema, o)) {
    if (check(schema, c.value).length > 0) cases.push(c); else dropped++;
  }
  return { cases, dropped };
}

// Runs run(value) for every battery case. run must throw for every case (run is plan, or a wrapper around it). Returns the
// list of misses: a case that was accepted, a case whose error does not mention mustMention (for example 'scene "prop_bust"'),
// or a case whose error does not mention the param the change sits in. An empty list means every case was refused properly.
function batteryMisses(run, cases, mustMention) {
  const misses = [];
  const show = v => (typeof v === 'number' ? String(v) : JSON.stringify(v));
  for (const c of cases) {
    let msg = null;
    try { run(c.value); } catch (e) { msg = String(e && e.message); }
    if (msg === null) { misses.push(`ACCEPTED ${c.name}: ${show(c.value).slice(0, 160)}`); continue; }
    const namesItem = c.index !== undefined && (msg.includes(`[${c.index}]`) || msg.includes(`key ${c.index}`));
    if (!msg.includes(mustMention)) misses.push(`NO SCENE NAME for ${c.name}: ${msg}`);
    else if (!msg.includes(c.name) && !namesItem) misses.push(`NO PARAM NAME ${c.name}: ${msg}`);
  }
  return misses;
}

module.exports = { check, schemaBattery, batteryMisses, minimal };
