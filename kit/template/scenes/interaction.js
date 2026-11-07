// Scene type "interaction": the two icon pop-ups of the chameleon video. A red "x" pops in and later fades out. A yellow
// question icon fades in and out, bobs up and down, and its size pulses; it comes back at the finale. Stage 2, group C.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The storyboard gives, for each icon: the picture, its colour, its position and size, whether it bobs and pulses, the
// time it switches on and the time its pop-in ends, and its opacity as a list of bands (see kit/README.md, "Scene catalogue",
// and kit/schema/scenes/interaction.schema.json). This file keeps only the look of the icons.
//
// Opacity rule (chosen in group C, see kit/reports/stage2-report.md): an icon's opacity is the SUM of its bands. A band is a
// product of ramps, applied in the order written: {"in": w} is the eased rise 0 to 1 over the window w, and {"out": w} is
// 1 minus that rise. If the icon has an "on" time, the sum is shown only after "on" (strictly later); before it the opacity
// is 0. A pop-in ("pop_to") grows the icon from "on" to "pop_to" with the pop curve (popE).
// The arithmetic is written in the same order as the old chameleon expressions, so the numbers are identical.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors) {
  'use strict';

  const TYPE = 'interaction';
  class InteractionError extends Error {}
  // The pictures an icon can show (the texture names of assets/sprites.js; "glow" is left out, it is not an icon).
  const KINDS = ['q', 'x', 'heart', 'sun', 'bolt'];

  // The JSON Schema of the params. The same object is in kit/schema/scenes/interaction.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type interaction: params',
    type: 'object',
    additionalProperties: false,
    required: ['x', 'q'],
    properties: {
      x: { $ref: '#/$defs/icon' },
      q: { $ref: '#/$defs/icon' },
    },
    $defs: {
      anchor: {
        oneOf: [
          { type: 'object', required: ['word'], additionalProperties: false,
            properties: { word: { type: 'string', minLength: 1 }, occ: { type: 'integer', minimum: 1 },
              edge: { enum: ['start', 'end'] }, offset: { type: 'number' } } },
          { type: 'object', required: ['time'], additionalProperties: false,
            properties: { time: { type: 'number', minimum: 0 }, offset: { type: 'number' } } },
        ],
      },
      window: { type: 'object', required: ['from', 'to'], additionalProperties: false,
        properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } } },
      position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
      ramp: {
        oneOf: [
          { type: 'object', required: ['in'], additionalProperties: false, properties: { in: { $ref: '#/$defs/window' } } },
          { type: 'object', required: ['out'], additionalProperties: false, properties: { out: { $ref: '#/$defs/window' } } },
        ],
      },
      band: { type: 'array', minItems: 1, items: { $ref: '#/$defs/ramp' } },
      icon: { type: 'object', required: ['sprite', 'color', 'position', 'size', 'bob', 'pulse', 'opacity'], additionalProperties: false,
        properties: {
          sprite: { enum: KINDS },
          color: { $ref: '#/$defs/colour' },
          position: { $ref: '#/$defs/position' },
          size: { type: 'number', minimum: 0 },
          bob: { type: 'boolean' },
          pulse: { type: 'boolean' },
          on: { $ref: '#/$defs/anchor' },
          pop_to: { $ref: '#/$defs/anchor' },
          opacity: { type: 'array', minItems: 1, items: { $ref: '#/$defs/band' } },
        } },
    },
  };

  const ICON_FIELDS = ['sprite', 'color', 'position', 'size', 'bob', 'pulse', 'on', 'pop_to', 'opacity'];
  const ICON_REQUIRED = ['sprite', 'color', 'position', 'size', 'bob', 'pulse', 'opacity'];

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new InteractionError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new InteractionError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new InteractionError(`${label} ${where}: missing "${k}"`);
  }
  function vec3(v, where, label) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every(n => typeof n === 'number' && Number.isFinite(n))) {
      throw new InteractionError(`${label} ${where}: must be [x, y, z] (three numbers)`);
    }
    return v.slice();
  }
  function colour(v, where, label) {
    try { return colors.parseTextColor(v); } catch (e) { throw new InteractionError(`${label} ${where}: ${e.message}`); }
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new InteractionError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }

  // One icon's params, checked and turned into plain numbers: { sprite, color, position, size, bob, pulse, on, popTo, bands }.
  // on and popTo are seconds, or null when left out. bands is a list of bands; a band is a list of [kind, from, to].
  function icon(p, key, label, words) {
    const where = key;
    fields(p, ICON_FIELDS, ICON_REQUIRED, where, label);
    if (!KINDS.includes(p.sprite)) throw new InteractionError(`${label} ${where}.sprite: must be one of ${KINDS.join(', ')}, you gave ${M.describeValue(p.sprite)}`);
    if (typeof p.size !== 'number' || !Number.isFinite(p.size) || p.size < 0) throw new InteractionError(`${label} ${where}.size: must be a number of 0 or more`);
    for (const k of ['bob', 'pulse']) {
      if (typeof p[k] !== 'boolean') throw new InteractionError(`${label} ${where}.${k}: must be true or false`);
    }
    const on = p.on === undefined ? null : anchors.resolve(p.on, words, `${label} ${where}.on`);
    let popTo = null;
    if (p.pop_to !== undefined) {
      if (on === null) throw new InteractionError(`${label} ${where}.pop_to: needs "on" (the pop-in starts when the icon switches on)`);
      popTo = anchors.resolve(p.pop_to, words, `${label} ${where}.pop_to`);
      if (!(on < popTo)) throw new InteractionError(`${label} ${where}: "on" (${on} s) must be before "pop_to" (${popTo} s)`);
    }
    if (!Array.isArray(p.opacity) || p.opacity.length === 0) throw new InteractionError(`${label} ${where}.opacity: must be a list of at least one band`);
    const bands = p.opacity.map((band, b) => {
      const bw = `${where}.opacity[${b}]`;
      if (!Array.isArray(band) || band.length === 0) throw new InteractionError(`${label} ${bw}: must be a list of at least one ramp`);
      return band.map((ramp, r) => {
        const rw = `${bw}[${r}]`;
        if (ramp === null || typeof ramp !== 'object' || Array.isArray(ramp)) throw new InteractionError(`${label} ${rw}: must be {"in": window} or {"out": window}`);
        const kinds = Object.keys(ramp);
        if (kinds.length !== 1 || (kinds[0] !== 'in' && kinds[0] !== 'out')) {
          throw new InteractionError(`${label} ${rw}: must have exactly one of "in" or "out" (you gave ${kinds.join(', ') || 'nothing'})`);
        }
        const [from, to] = window2(ramp[kinds[0]], `${rw}.${kinds[0]}`, label, words);
        return [kinds[0], from, to];
      });
    });
    return {
      sprite: p.sprite, color: colour(p.color, `${where}.color`, label), position: vec3(p.position, `${where}.position`, label),
      size: p.size, bob: p.bob, pulse: p.pulse, on, popTo, bands,
    };
  }

  // Reads and checks the params. Returns plain values only (times in seconds, colours as numbers). No three.js needed.
  // Throws InteractionError (or the anchor's own error) with the scene's label in the message.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, ['x', 'q'], ['x', 'q'], 'params', label);
    return { x: icon(params.x, 'x', label, words), q: icon(params.q, 'q', label, words) };
  }

  // INTERNAL look (not per video): how fast and how far the question icon bobs, and how much its size pulses.
  const BOB_SPEED = 3, BOB_SIZE = .12, PULSE_SPEED = 5, PULSE_SIZE = .06;

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites, materials }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const sp = ctx.sprites;
    const { seg, lin, popE } = M;
    const made = [];                                   // every material made here, freed by dispose()
    const root = new ctx.THREE.Group();
    const items = ['x', 'q'].map(key => {
      const ic = P[key];
      const s = sp.makeSprite(ic.sprite, ic.color, ic.size);   // the texture is shared (sprites.js); only the material is ours
      made.push(s.material);
      s.position.set(...ic.position);
      root.add(s);
      return { ic, s };
    });

    return {
      group: root,
      update(t) {
        // Every value below is a function of t only.
        for (const { ic, s } of items) {
          let op = 0;
          for (const band of ic.bands) {
            let v = null;
            for (const [kind, from, to] of band) {
              const ramp = kind === 'in' ? seg(t, from, to) : 1 - seg(t, from, to);
              v = v === null ? ramp : v * ramp;
            }
            op = op + v;
          }
          const on = ic.on === null || t > ic.on;          // strict: the icon is off until its switch-on time has passed
          let pop = 1;
          if (ic.popTo !== null) pop = popE(lin(t, ic.on, ic.popTo));
          if (ic.pulse) pop = pop * (1 + PULSE_SIZE * Math.sin(t * PULSE_SPEED));
          if (ic.bob) s.position.y = ic.position[1] + Math.sin(t * BOB_SPEED) * BOB_SIZE;
          sp.setSprite(s, on ? op : 0, pop);
        }
      },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, InteractionError, KINDS };
});
