// A small JSON Schema checker for the keywords the scene schema files use: $ref (to #/$defs/...), type (object, array, number,
// integer, string, boolean), required, properties, additionalProperties (false, or a schema for every other field), items,
// minItems, maxItems, minimum, maximum, exclusiveMinimum, minLength, pattern, enum, oneOf. Returns a list of problems (empty = the value passes). No schema package is installed in the kit,
// so this covers exactly the keywords the kit's schema files use. A helper file, not a test file.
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

module.exports = { check };
