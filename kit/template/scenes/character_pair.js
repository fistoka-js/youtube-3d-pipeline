// Scene type "character_pair": two chameleons side by side, with effect pictures around them. Hearts drift from the first
// character to the second, two bolts flicker between them, a sun shines over the first, and three grey pictures fade out in
// turn. The first character can be dimmed (its own colour, in its window), and both turn grey together. Stage 2, group F.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The storyboard gives: the window the scene is shown in, the set it sits in ("set"), each character's place, turn, size and
// skin track, the first character's dimming, the grey colour and window, and the hearts, bolts, sun and grey pictures (their
// counts, colours, sizes, positions and windows). See kit/README.md ("Scene catalogue") and
// kit/schema/scenes/character_pair.schema.json. This file keeps only the look of the scene.
// Creation order: the objects are made in the legacy order (the two characters, the hearts, the bolts, the sun with its core
// and then its rays, and the grey pictures), so the draw order is the same as before.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../engine/tracks.js'), require('../assets/chameleon.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.tracks, root.KIT.assets.chameleon);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, tracks, chameleon) {
  'use strict';

  const TYPE = 'character_pair';
  class PairError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/character_pair.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type character_pair: params',
    type: 'object',
    additionalProperties: false,
    required: ['first', 'second', 'grey', 'hearts', 'bolts', 'sun', 'icons'],
    properties: {
      first: { $ref: '#/$defs/firstCharacter' },
      second: { $ref: '#/$defs/character' },
      grey: {
        type: 'object', required: ['colour', 'window'], additionalProperties: false,
        properties: { colour: { $ref: '#/$defs/colour' }, window: { $ref: '#/$defs/window' } },
      },
      hearts: {
        type: 'object', required: ['count', 'colour', 'size', 'from', 'to', 'z', 'in', 'out'], additionalProperties: false,
        properties: {
          count: { type: 'integer', minimum: 1, maximum: 12 },
          colour: { $ref: '#/$defs/colour' },
          size: { type: 'number', minimum: 0 },
          from: { $ref: '#/$defs/vec2' },
          to: { $ref: '#/$defs/vec2' },
          z: { type: 'number' },
          in: { $ref: '#/$defs/window' },
          out: { $ref: '#/$defs/window' },
        },
      },
      bolts: {
        type: 'object', required: ['colour', 'size', 'positions', 'in', 'out', 'pop'], additionalProperties: false,
        properties: {
          colour: { $ref: '#/$defs/colour' },
          size: { type: 'number', minimum: 0 },
          positions: { type: 'array', minItems: 1, maxItems: 4, items: { $ref: '#/$defs/vec3' } },
          in: { $ref: '#/$defs/window' },
          out: { $ref: '#/$defs/window' },
          pop: { $ref: '#/$defs/window' },
        },
      },
      sun: {
        type: 'object', required: ['position', 'colour', 'ray_colour', 'size', 'in', 'out'], additionalProperties: false,
        properties: {
          position: { $ref: '#/$defs/vec3' },
          colour: { $ref: '#/$defs/colour' },
          ray_colour: { $ref: '#/$defs/colour' },
          size: { type: 'number', minimum: 0 },
          in: { $ref: '#/$defs/window' },
          out: { $ref: '#/$defs/window' },
        },
      },
      icons: {
        type: 'object', required: ['colour', 'size', 'z', 'fade_in', 'fade_out', 'list'], additionalProperties: false,
        properties: {
          colour: { $ref: '#/$defs/colour' },
          size: { type: 'number', minimum: 0 },
          z: { type: 'number' },
          fade_in: { $ref: '#/$defs/window' },
          fade_out: { $ref: '#/$defs/staggered' },
          list: { type: 'array', minItems: 1, maxItems: 8, items: { $ref: '#/$defs/icon' } },
        },
      },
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
      staggered: { type: 'object', required: ['from', 'to', 'stagger'], additionalProperties: false,
        properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' }, stagger: { type: 'number', minimum: 0 } } },
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
      vec2: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number' } },
      vec3: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } },
      key: { type: 'object', required: ['at', 'v'], additionalProperties: false,
        properties: { at: { $ref: '#/$defs/anchor' }, v: { type: 'number', minimum: 0, maximum: 1 } } },
      skin: { type: 'object', required: ['keys'], additionalProperties: false,
        properties: { keys: { type: 'array', minItems: 1, items: { $ref: '#/$defs/key' } } } },
      dim: { type: 'object', required: ['colour', 'in', 'out'], additionalProperties: false,
        properties: { colour: { $ref: '#/$defs/colour' }, in: { $ref: '#/$defs/window' }, out: { $ref: '#/$defs/window' } } },
      // A character: its place, turn, size and skin track. Only the first character may also have a dim (see firstCharacter).
      character: {
        type: 'object', required: ['position', 'yaw', 'scale', 'skin'], additionalProperties: false,
        properties: {
          position: { $ref: '#/$defs/vec3' },
          yaw: { type: 'number' },
          scale: { type: 'number', minimum: 0 },
          skin: { $ref: '#/$defs/skin' },
        },
      },
      firstCharacter: {
        type: 'object', required: ['position', 'yaw', 'scale', 'skin'], additionalProperties: false,
        properties: {
          position: { $ref: '#/$defs/vec3' },
          yaw: { type: 'number' },
          scale: { type: 'number', minimum: 0 },
          skin: { $ref: '#/$defs/skin' },
          dim: { $ref: '#/$defs/dim' },
        },
      },
      icon: { type: 'object', required: ['kind', 'x', 'y'], additionalProperties: false,
        properties: { kind: { enum: ['heart', 'bolt', 'sun'] }, x: { type: 'number' }, y: { type: 'number' } } },
    },
  };

  const FIELDS = ['first', 'second', 'grey', 'hearts', 'bolts', 'sun', 'icons'];
  const CHARACTER_FIELDS = ['position', 'yaw', 'scale', 'skin'];
  const CHARACTER_REQUIRED = ['position', 'yaw', 'scale', 'skin'];
  const FIRST_FIELDS = ['position', 'yaw', 'scale', 'skin', 'dim'];   // only the first character may be dimmed

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new PairError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new PairError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new PairError(`${label} ${where}: missing "${k}"`);
  }
  function num(v, where, label, min = -Infinity, max = Infinity) {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new PairError(`${label} ${where}: must be a number`);
    if (v < min || v > max) {
      const range = min > -Infinity && max < Infinity ? `from ${min} to ${max}` : min > -Infinity ? `${min} or more` : `${max} or less`;
      throw new PairError(`${label} ${where}: must be a number ${range} (got ${v})`);
    }
    return v;
  }
  function wholeNumber(v, where, label, min, max) {
    if (!Number.isInteger(v) || v < min || v > max) throw new PairError(`${label} ${where}: must be a whole number from ${min} to ${max}`);
    return v;
  }
  // A list of n numbers (copied).
  function numbers(v, n, where, label) {
    if (!Array.isArray(v) || v.length !== n || !v.every(x => typeof x === 'number' && Number.isFinite(x))) {
      throw new PairError(`${label} ${where}: must be a list of ${n} numbers`);
    }
    return v.slice();
  }
  // The same pattern as the schema's "colour" (text: "#rgb", "#rrggbb" or a colour name). A number is refused, so the schema
  // is the contract: a colour written as a number (such as 0x2c3a22) is not a valid storyboard value.
  const COLOUR_PATTERN = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;
  function colour(v, where, label) {
    if (typeof v !== 'string' || !COLOUR_PATTERN.test(v)) {
      throw new PairError(`${label} ${where}: must be text, a hex colour such as "#1a2b3c" or a colour name such as "red" (a number is not accepted; got ${M.describeValue(v)})`);
    }
    // Text only (the pattern above). A text that matches the pattern but is not a known name is refused here, with the names this module accepts.
    try { return colors.parseColor(v); } catch (e) {
      throw new PairError(`${label} ${where}: ${M.describeValue(v)} is not a colour this module knows (use "#rgb" or "#rrggbb" text, or one of these names: ${Object.keys(colors.NAMED).join(', ')})`);
    }
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new PairError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }

  // Reads and checks the params. Returns plain values only (times in seconds, colours as numbers, the skin tracks compiled
  // by engine/tracks.js). No three.js needed. Throws PairError (or the anchor's or track's own error) with the scene's label.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, FIELDS, 'params', label);
    const character = name => {
      const p = params[name];
      const isFirst = name === 'first';
      if (!isFirst && p !== null && typeof p === 'object' && p.dim !== undefined) {
        throw new PairError(`${label} ${name}.dim: only the first character can be dimmed (remove "dim" from "${name}")`);
      }
      fields(p, isFirst ? FIRST_FIELDS : CHARACTER_FIELDS, CHARACTER_REQUIRED, name, label);
      if (p.skin === null || typeof p.skin !== 'object' || Array.isArray(p.skin)) throw new PairError(`${label} ${name}.skin: must be an object with "keys"`);
      fields(p.skin, ['keys'], ['keys'], `${name}.skin`, label);
      if (!Array.isArray(p.skin.keys) || p.skin.keys.length < 1) throw new PairError(`${label} ${name}.skin.keys: must be a list with at least one key`);
      // Each key is only { at, v }: v is the wavelength from 0 (short, blue) to 1 (long, red), the number the colour rule reads.
      p.skin.keys.forEach((k, i) => {
        const where = `${name}.skin.keys[${i}]`;
        fields(k, ['at', 'v'], ['at', 'v'], where, label);
        num(k.v, `${where}.v`, label, 0, 1);
      });
      const skin = tracks.compile(`${name} skin`, p.skin.keys, { words, where: `${label} ${name}.skin` });
      let dim = null;
      if (p.dim !== undefined) {
        fields(p.dim, ['colour', 'in', 'out'], ['colour', 'in', 'out'], `${name}.dim`, label);
        dim = { colour: colour(p.dim.colour, `${name}.dim.colour`, label), in: window2(p.dim.in, `${name}.dim.in`, label, words),
          out: window2(p.dim.out, `${name}.dim.out`, label, words) };
      }
      return {
        position: numbers(p.position, 3, `${name}.position`, label), yaw: num(p.yaw, `${name}.yaw`, label),
        scale: num(p.scale, `${name}.scale`, label, 0), skin, dim,
      };
    };
    const first = character('first');
    const second = character('second');
    const grey = (() => {
      const p = params.grey;
      fields(p, ['colour', 'window'], ['colour', 'window'], 'grey', label);
      return { colour: colour(p.colour, 'grey.colour', label), window: window2(p.window, 'grey.window', label, words) };
    })();
    const hearts = (() => {
      const p = params.hearts;
      const A = ['count', 'colour', 'size', 'from', 'to', 'z', 'in', 'out'];
      fields(p, A, A, 'hearts', label);
      return {
        count: wholeNumber(p.count, 'hearts.count', label, 1, 12), colour: colour(p.colour, 'hearts.colour', label),
        size: num(p.size, 'hearts.size', label, 0), from: numbers(p.from, 2, 'hearts.from', label), to: numbers(p.to, 2, 'hearts.to', label),
        z: num(p.z, 'hearts.z', label), in: window2(p.in, 'hearts.in', label, words), out: window2(p.out, 'hearts.out', label, words),
      };
    })();
    const bolts = (() => {
      const p = params.bolts;
      const A = ['colour', 'size', 'positions', 'in', 'out', 'pop'];
      fields(p, A, A, 'bolts', label);
      if (!Array.isArray(p.positions) || p.positions.length < 1 || p.positions.length > 4) {
        throw new PairError(`${label} bolts.positions: must be a list of 1 to 4 positions, each [x, y, z]`);
      }
      return {
        colour: colour(p.colour, 'bolts.colour', label), size: num(p.size, 'bolts.size', label, 0),
        positions: p.positions.map((v, i) => numbers(v, 3, `bolts.positions[${i}]`, label)),
        in: window2(p.in, 'bolts.in', label, words), out: window2(p.out, 'bolts.out', label, words), pop: window2(p.pop, 'bolts.pop', label, words),
      };
    })();
    const sun = (() => {
      const p = params.sun;
      const A = ['position', 'colour', 'ray_colour', 'size', 'in', 'out'];
      fields(p, A, A, 'sun', label);
      return {
        position: numbers(p.position, 3, 'sun.position', label), colour: colour(p.colour, 'sun.colour', label),
        rayColour: colour(p.ray_colour, 'sun.ray_colour', label), size: num(p.size, 'sun.size', label, 0),
        in: window2(p.in, 'sun.in', label, words), out: window2(p.out, 'sun.out', label, words),
      };
    })();
    const icons = (() => {
      const p = params.icons;
      const A = ['colour', 'size', 'z', 'fade_in', 'fade_out', 'list'];
      fields(p, A, A, 'icons', label);
      if (!Array.isArray(p.list) || p.list.length < 1 || p.list.length > 8) throw new PairError(`${label} icons.list: must be a list of 1 to 8 pictures`);
      const list = p.list.map((it, i) => {
        const where = `icons.list[${i}]`;
        fields(it, ['kind', 'x', 'y'], ['kind', 'x', 'y'], where, label);
        if (!['heart', 'bolt', 'sun'].includes(it.kind)) throw new PairError(`${label} ${where}.kind: must be "heart", "bolt" or "sun" (got ${M.describeValue(it.kind)})`);
        return { kind: it.kind, x: num(it.x, `${where}.x`, label), y: num(it.y, `${where}.y`, label) };
      });
      const fo = p.fade_out;
      fields(fo, ['from', 'to', 'stagger'], ['from', 'to', 'stagger'], 'icons.fade_out', label);
      const fadeOut = window2({ from: fo.from, to: fo.to }, 'icons.fade_out', label, words);
      return {
        colour: colour(p.colour, 'icons.colour', label), size: num(p.size, 'icons.size', label, 0), z: num(p.z, 'icons.z', label),
        fadeIn: window2(p.fade_in, 'icons.fade_in', label, words), fadeOut, fadeOutStagger: num(fo.stagger, 'icons.fade_out.stagger', label, 0),
        list,
      };
    })();
    return { first, second, grey, hearts, bolts, sun, icons };
  }

  // INTERNAL look (not per video). Each one is the look of this scene type, the same for every video.
  const GLOW = .1;                                    // a character's glow (emissive) as it turns grey: this times (1 - grey)
  const EYE_PHASE_FIRST = 0, EYE_PHASE_SECOND = 2;    // the two characters' eyes look about out of step
  const SWAY_SIZE = .03, SWAY_SPEED_FIRST = 1.3, SWAY_SPEED_SECOND = 1.1, SWAY_PHASE_SECOND = 1;  // each body rocks a little
  const HEART_SPEED = 1.1;                            // how fast the hearts travel (cycles of the path per second)
  const HEART_WOBBLE = .35, HEART_WOBBLE_FREQ = 9;    // the hearts' sideways wobble (how far, and how often along the path)
  const HEART_BASE = .6, HEART_GROW = .5, HEART_FLICKER = .12, HEART_FLICKER_SPEED = 12;  // the heart's size: its base, its swell, its flicker
  const BOLT_BASE = .75, BOLT_FLICKER = .25, BOLT_FLICKER_SPEED = 30, BOLT_PHASE = 2;   // the bolt's flicker (per bolt, phase 2)
  const BOLT_PULSE = .08, BOLT_PULSE_SPEED = 25;      // the bolt's size pulse
  const SUN_SPIN = .6;                                // the sun turns about its axis
  const SUN_CORE = .5;                                // the sun's core is a ball of this radius (the sun's size is a parameter)
  const SUN_SEGMENTS_W = 28, SUN_SEGMENTS_H = 20;     // the core's sphere segments (a smooth ball)
  const RAY_COUNT = 8, RAY_RING = .85, RAY_RADIUS = .1, RAY_LENGTH = .45, RAY_SEGMENTS = 8;  // eight cone rays around the core
  const SHOW_ABOVE = .01;                             // a sun below this size is hidden (the same rule as the sprites)
  const GHOST_OPACITY = .75, GHOST_PULSE = .06, GHOST_PULSE_SPEED = 3;  // the grey pictures: their strength, and their pulse

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE, sp = ctx.sprites;
    const { seg, lerp, lin, popE } = M, PI = Math.PI;
    const made = [];                                   // the geometries and materials made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };
    const spriteMats = [];                             // the sprites' own materials (the icon textures are shared, not freed)

    const root = new THREE.Group();                    // the timeline puts the group at its set's x position
    // Objects are made in the legacy order: the two characters, the hearts, the bolts, the sun (core, then rays), the grey pictures.
    const first = chameleon.makeChameleon2(THREE);
    first.group.scale.setScalar(P.first.scale); first.group.position.set(...P.first.position); first.group.rotation.y = P.first.yaw;
    root.add(first.group);
    const second = chameleon.makeChameleon2(THREE);
    second.group.scale.setScalar(P.second.scale); second.group.position.set(...P.second.position); second.group.rotation.y = P.second.yaw;
    root.add(second.group);
    const hearts = [];
    for (let i = 0; i < P.hearts.count; i++) {
      const h = sp.makeSprite('heart', P.hearts.colour, P.hearts.size); spriteMats.push(h.material); root.add(h); hearts.push(h);
    }
    const bolts = [];
    for (const pos of P.bolts.positions) {
      const b = sp.makeSprite('bolt', P.bolts.colour, P.bolts.size); spriteMats.push(b.material);
      b.position.set(pos[0], pos[1], pos[2]); root.add(b); bolts.push(b);
    }
    const sun = new THREE.Group(); sun.position.set(P.sun.position[0], P.sun.position[1], P.sun.position[2]); root.add(sun);
    const core = new THREE.Mesh(geo(new THREE.SphereGeometry(1, SUN_SEGMENTS_W, SUN_SEGMENTS_H)), mat(new THREE.MeshBasicMaterial({ color: P.sun.colour, fog: false })));
    core.scale.setScalar(SUN_CORE); sun.add(core);
    const rayGeo = geo(new THREE.ConeGeometry(RAY_RADIUS, RAY_LENGTH, RAY_SEGMENTS));
    const rayMat = mat(new THREE.MeshBasicMaterial({ color: P.sun.rayColour, fog: false }));
    for (let i = 0; i < RAY_COUNT; i++) {
      // The step is one full turn split into RAY_COUNT parts. For 8 rays this is bit-identical to the legacy i * PI / 4 (checked by a test).
      const r = new THREE.Mesh(rayGeo, rayMat); const a = i * (2 * PI / RAY_COUNT);
      r.position.set(Math.cos(a) * RAY_RING, Math.sin(a) * RAY_RING, 0); r.rotation.z = a - PI / 2; sun.add(r);
    }
    const icons = P.icons.list.map(it => {
      const s = sp.makeSprite(it.kind, P.icons.colour, P.icons.size); spriteMats.push(s.material);
      s.position.set(it.x, it.y, P.icons.z); root.add(s); return s;
    });

    // Working colours: each frame writes them before it reads them, so they hold nothing from one frame to the next.
    const c1 = new THREE.Color(), c2 = new THREE.Color();
    const dimColour = P.first.dim ? new THREE.Color(P.first.dim.colour) : null;
    const greyColour = new THREE.Color(P.grey.colour);

    return {
      group: root,
      update(t) {
        // Every value below is a function of t only.
        const ds = seg(t, P.grey.window[0], P.grey.window[1]);        // how far both characters have gone grey
        // The first character follows its skin track, is dimmed in its window (if it has a dim), then goes grey.
        colors.wlColor(tracks.evaluate(P.first.skin, t), c1);
        if (dimColour) {
          const dk = seg(t, P.first.dim.in[0], P.first.dim.in[1]) * (1 - seg(t, P.first.dim.out[0], P.first.dim.out[1]));
          c1.lerp(dimColour, dk);
        }
        c1.lerp(greyColour, ds); first.setColor(c1, GLOW * (1 - ds));
        colors.wlColor(tracks.evaluate(P.second.skin, t), c2).lerp(greyColour, ds); second.setColor(c2, GLOW * (1 - ds));
        first.look(t, EYE_PHASE_FIRST); second.look(t, EYE_PHASE_SECOND);
        first.group.rotation.z = Math.sin(t * SWAY_SPEED_FIRST) * SWAY_SIZE;
        second.group.rotation.z = Math.sin(t * SWAY_SPEED_SECOND + SWAY_PHASE_SECOND) * SWAY_SIZE;
        // hearts drift from the first character to the second, each one a step behind the one before
        const hv = seg(t, P.hearts.in[0], P.hearts.in[1]) * (1 - seg(t, P.hearts.out[0], P.hearts.out[1]));
        hearts.forEach((h, i) => {
          const ph = ((t - P.hearts.in[0]) * HEART_SPEED + i / P.hearts.count) % 1,
            x = lerp(P.hearts.from[0], P.hearts.to[0], ph) + Math.sin(ph * HEART_WOBBLE_FREQ + i) * HEART_WOBBLE,
            y = lerp(P.hearts.from[1], P.hearts.to[1], ph);
          h.position.set(x, y, P.hearts.z);
          sp.setSprite(h, hv * Math.sin(ph * PI), (HEART_BASE + HEART_GROW * Math.sin(ph * PI)) * (1 + HEART_FLICKER * Math.sin(t * HEART_FLICKER_SPEED + i)));
        });
        // lightning between the two characters
        const bv = seg(t, P.bolts.in[0], P.bolts.in[1]) * (1 - seg(t, P.bolts.out[0], P.bolts.out[1]));
        bolts.forEach((b, i) => sp.setSprite(b, bv * (BOLT_BASE + BOLT_FLICKER * Math.sin(t * BOLT_FLICKER_SPEED + i * BOLT_PHASE)),
          popE(lin(t, P.bolts.pop[0], P.bolts.pop[1])) * (1 + BOLT_PULSE * Math.sin(t * BOLT_PULSE_SPEED + i))));
        // the sun shines on the first character
        const sv = seg(t, P.sun.in[0], P.sun.in[1]) * (1 - seg(t, P.sun.out[0], P.sun.out[1]));
        sun.visible = sv > SHOW_ABOVE; sun.scale.setScalar(sv * P.sun.size); sun.rotation.z = t * SUN_SPIN;
        // the grey pictures fade out one after another
        icons.forEach((s, i) => sp.setSprite(s, GHOST_OPACITY * seg(t, P.icons.fadeIn[0], P.icons.fadeIn[1]) *
          (1 - seg(t, P.icons.fadeOut[0] + i * P.icons.fadeOutStagger, P.icons.fadeOut[1] + i * P.icons.fadeOutStagger)),
        1 + GHOST_PULSE * Math.sin(t * GHOST_PULSE_SPEED + i)));
      },
      // Frees the geometries, materials and sprite materials made here. The characters' own materials are made by
      // assets/chameleon.js and are not freed (the same as character_stage); the page is not torn down, so this does not matter yet.
      dispose() { for (const x of made) x.dispose(); for (const m of spriteMats) m.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, PairError };
});
