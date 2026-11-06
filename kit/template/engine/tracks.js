// Engine: named number tracks. A track is a list of keys; value(name, t) gives the number at time t (seconds).
//
// Key:  {"at": <anchor>, "v": <number>, "ease": "smooth" | "linear" | "step"}   (ease is optional, default "smooth")
//   at    an anchor (see anchors.js): a word anchor or {"time": ...}
//   v     the number at that time
//   ease  how the value moves from the PREVIOUS key to this key:
//           "smooth"  eased in and out, the same curve as the page's old kf() (the default)
//           "linear"  straight line
//           "step"    holds the previous value, then jumps to this key's value at this key's time
//         The first key's ease is not used (there is no previous key).
// Before the first key the value is held at the first key's value. After the last key it is held at the last value,
// unless the track has a "tail" (below).
// Tail (optional): {"kind": "cos", "base": b, "amp": a, "rate": r} gives, after the last key,
//   base + amp * cos((t - lastKeyTime) * rate). The chameleon's wavelength track uses it after its last key.
// Keys must go strictly forward in time. Anything else throws a TrackError with the track name and key number.
//
// The storyboard's "tracks" section (see kit/README.md, "Number tracks") is a plain object: each field is a track name,
// and its value is {"keys": [ ...keys... ], "tail": {...}} (tail optional). plan(section, words) checks the whole section
// and returns the compiled tracks; defineAll(section, words) checks it and then defines every track. The engine calls
// defineAll before any scene is built, so a scene that reads a track (for example meter_gadget) finds it.
//
// value(name, t) reads a track defined with define(name, keys, options) or defineAll. The result depends only on the name and t.
// Format: a plain script in the browser (window.KIT.tracks) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE ? factory(require('./math.js'), require('./anchors.js')) : factory(root.KIT.math, root.KIT.anchors);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.tracks = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors) {
  'use strict';

  class TrackError extends Error {}
  const EASES = ['smooth', 'linear', 'step'];
  const KEY_FIELDS = ['at', 'v', 'ease'];
  const TRACK_FIELDS = ['keys', 'tail'];
  const TAIL_FIELDS = ['kind', 'base', 'amp', 'rate'];
  const registry = Object.create(null);

  // The JSON Schema of the storyboard's "tracks" section (kit/schema/storyboard-tracks.schema.json is a copy, checked by a test).
  // Validation (plan) is at least as strict as this schema; plan also checks what a schema cannot (order, anchors).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Storyboard number tracks',
    description: 'The storyboard\'s top-level "tracks" section: each field is a track name, and its value holds the keys and an optional tail.',
    type: 'object',
    additionalProperties: { $ref: '#/$defs/track' },
    $defs: {
      track: {
        type: 'object',
        required: ['keys'],
        properties: {
          keys: { type: 'array', minItems: 1, items: { $ref: '#/$defs/key' } },
          tail: { $ref: '#/$defs/tail' },
        },
        additionalProperties: false,
      },
      key: {
        type: 'object',
        required: ['at', 'v'],
        properties: {
          at: { $ref: '#/$defs/anchor' },
          v: { type: 'number' },
          ease: { type: 'string', enum: EASES },
        },
        additionalProperties: false,
      },
      anchor: { oneOf: [{ $ref: '#/$defs/wordAnchor' }, { $ref: '#/$defs/timeAnchor' }] },
      wordAnchor: {
        type: 'object',
        required: ['word'],
        properties: {
          word: { type: 'string', minLength: 1 },
          occ: { type: 'integer', minimum: 1 },
          edge: { type: 'string', enum: ['start', 'end'] },
          offset: { type: 'number' },
        },
        additionalProperties: false,
      },
      timeAnchor: {
        type: 'object',
        required: ['time'],
        properties: {
          time: { type: 'number', minimum: 0 },
          offset: { type: 'number' },
        },
        additionalProperties: false,
      },
      tail: {
        type: 'object',
        required: ['kind', 'base', 'amp', 'rate'],
        properties: {
          kind: { type: 'string', enum: ['cos'] },
          base: { type: 'number' },
          amp: { type: 'number' },
          rate: { type: 'number' },
        },
        additionalProperties: false,
      },
    },
  };

  const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  // Short text of a value for an error message: a number as itself, text in quotes, a list or an object as JSON with its kind.
  // The same wording as engine/colors.js describeKind (for example 'an object {"a":1}').
  function describeValue(x) {
    let json;
    try { json = JSON.stringify(x); } catch (e) { json = '(cannot be shown)'; }
    if (typeof x === 'number' || typeof x === 'boolean' || x === null) return String(x);
    if (typeof x === 'string') return json;
    if (Array.isArray(x)) return `a list ${json}`;
    if (typeof x === 'object') return `an object ${json}`;
    return `a ${typeof x}`;
  }

  // Turns a list of keys into a track: resolves every anchor to seconds and checks every key.
  // options: { words: caption words (for word anchors), where: label for errors, tail: optional tail (see above) }
  function compile(name, keys, options = {}) {
    const where = options.where || `track "${name}"`;
    if (!Array.isArray(keys) || keys.length === 0) throw new TrackError(`${where}: needs a non-empty list of keys`);
    let prev = -Infinity;
    const out = keys.map((k, i) => {
      const at = `${where}, key ${i}`;
      if (k === null || typeof k !== 'object' || Array.isArray(k)) throw new TrackError(`${at}: a key must be an object such as {"at": {"time": 1}, "v": 0.5}`);
      for (const f of Object.keys(k)) {
        if (!KEY_FIELDS.includes(f)) throw new TrackError(`${at}: unknown field "${f}" (allowed: at, v, ease)`);
      }
      if (!('at' in k)) throw new TrackError(`${at}: "at" is missing (a key needs "at" and "v")`);
      if (!('v' in k)) throw new TrackError(`${at}: "v" is missing (a key needs "at" and "v")`);
      // A number is written with String (JSON turns Infinity and NaN into null, which would name the wrong value). Anything
      // else is written as JSON with its kind: '"q"', 'an object {}', 'a list [1]', so an object never shows as [object Object].
      if (typeof k.v !== 'number' || !Number.isFinite(k.v)) throw new TrackError(`${at}: "v" must be a number (you gave ${describeValue(k.v)})`);
      const ease = k.ease === undefined ? 'smooth' : k.ease;
      if (!EASES.includes(ease)) throw new TrackError(`${at}: "ease" must be one of ${EASES.join(', ')} (you gave ${JSON.stringify(ease)})`);
      const t = anchors.resolve(k.at, options.words, `${at}.at`);
      if (!(t > prev)) throw new TrackError(`${at}: time ${t} is not after the key before it (${prev}); keys must go forward in time`);
      prev = t;
      return { t, v: k.v, ease };
    });
    let tail = null;
    if (options.tail !== undefined) {
      const tl = options.tail;
      const ok = tl !== null && typeof tl === 'object' && tl.kind === 'cos' &&
        ['base', 'amp', 'rate'].every(f => typeof tl[f] === 'number' && Number.isFinite(tl[f])) &&
        Object.keys(tl).every(f => TAIL_FIELDS.includes(f));
      if (!ok) {
        const extra = tl !== null && typeof tl === 'object' ? Object.keys(tl).filter(f => !TAIL_FIELDS.includes(f)) : [];
        const named = extra.length ? ` (you gave the extra field${extra.length > 1 ? 's' : ''} ${extra.map(f => `"${f}"`).join(', ')})` : '';
        throw new TrackError(`${where}: "tail" must be {"kind": "cos", "base": number, "amp": number, "rate": number} (no other fields)${named}`);
      }
      tail = { kind: 'cos', base: tl.base, amp: tl.amp, rate: tl.rate };
    }
    return { name, keys: out, tail };
  }

  // The number at time t for one compiled track. Pure: no state is kept between calls.
  function evaluate(track, t) {
    const k = track.keys;
    if (t <= k[0].t) return k[0].v;
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i].t) {
        const a = k[i - 1], b = k[i];
        if (b.ease === 'linear') return M.lerp(a.v, b.v, M.lin(t, a.t, b.t));
        if (b.ease === 'step') return t < b.t ? a.v : b.v;
        return M.smoothPiece(t, a.t, a.v, b.t, b.v);
      }
    }
    const last = k[k.length - 1];
    if (track.tail) return track.tail.base + track.tail.amp * Math.cos((t - last.t) * track.tail.rate);
    return last.v;
  }

  // Checks the storyboard's "tracks" section and compiles every track in it. Nothing is stored here. Returns a list of
  // compiled tracks, in the section's order. section undefined (left out) = no tracks. Throws TrackError (or the anchor's
  // own error) at the first problem; the message names the track, for example: tracks.wavelength, key 3: "v" is missing.
  function plan(section, words) {
    if (section === undefined) return [];
    if (!isPlainObject(section)) {
      throw new TrackError('"tracks" must be an object whose fields are track names, for example {"wavelength": {"keys": [...]}}');
    }
    return Object.keys(section).map(name => {
      if (name.trim() === '') throw new TrackError('"tracks" has a track with an empty name (a track needs a name, which is text)');
      const where = `tracks.${name}`;
      const tr = section[name];
      if (!isPlainObject(tr)) throw new TrackError(`${where}: must be an object with "keys" (the list of keys) and optionally "tail"`);
      for (const f of Object.keys(tr)) {
        if (!TRACK_FIELDS.includes(f)) throw new TrackError(`${where}: unknown field "${f}" (allowed: keys, tail)`);
      }
      if (!('keys' in tr)) throw new TrackError(`${where}: "keys" is missing (the list of keys)`);
      return compile(name, tr.keys, { words, where, tail: tr.tail });
    });
  }

  // Checks the whole section (plan) and then defines every track in it. A name that is already defined is refused, and
  // then nothing is defined at all. Returns the names defined, in order.
  function defineAll(section, words) {
    const planned = plan(section, words);
    for (const tr of planned) {
      if (Object.prototype.hasOwnProperty.call(registry, tr.name)) throw new TrackError(`track "${tr.name}" is already defined`);
    }
    for (const tr of planned) registry[tr.name] = tr;
    return planned.map(tr => tr.name);
  }

  // Compiles a track and stores it under its name. A name can be defined once.
  function define(name, keys, options = {}) {
    if (typeof name !== 'string' || name === '') throw new TrackError('a track needs a name (text)');
    if (Object.prototype.hasOwnProperty.call(registry, name)) throw new TrackError(`track "${name}" is already defined`);
    registry[name] = compile(name, keys, options);
    return registry[name];
  }

  // The number of track `name` at time t (seconds). Throws if no track has that name.
  function value(name, t) {
    if (!Object.prototype.hasOwnProperty.call(registry, name)) {
      throw new TrackError(`no track named "${name}" (defined: ${Object.keys(registry).join(', ') || 'none'})`);
    }
    return evaluate(registry[name], t);
  }

  // True if a track with that name has been defined (no error). Scene modules use it to check their track name when built.
  function has(name) {
    return Object.prototype.hasOwnProperty.call(registry, name);
  }

  return { compile, define, plan, defineAll, value, evaluate, has, TrackError, EASES, schema };
});
