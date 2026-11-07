// Scene type "layer_stack": a cross-section of the skin, drawn as see-through labelled slabs that slide in one after another.
// Granules spread and contract on the pigment slab as a number track darkens the skin, and a swatch beside the stack gets
// lighter or darker with the skin. Stage 2, group E. Format: a plain script in the browser (it registers itself with
// window.KIT.timeline) and module.exports in Node (the tests). The storyboard gives: the window the scene is shown in, the
// set it sits in ("set"), the layers (name, height, colour, opacity, slide direction and label window), which layers play
// the skin, pigment and crystal roles, the darkening track, the granule and swatch timing and colours, the glow windows and
// the hint grid's colours and timing. See kit/README.md ("Scene catalogue") and kit/schema/scenes/layer_stack.schema.json.
// This file keeps only the look of the stack.
// The colour of the skin slab (the one given by skin_layer) is its light end: the skin colour moves from that colour (at darken 0) to skin_dark (at darken 1).
// Creation order: the objects are made in the legacy order (each layer's slab, outline and label; then the granules, disc by
// disc; then the crystal hints; then the swatch), so the draw order of the see-through parts is the same as before.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../engine/tracks.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.tracks);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, tracks) {
  'use strict';

  const TYPE = 'layer_stack';
  class LayerError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/layer_stack.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type layer_stack: params',
    type: 'object',
    additionalProperties: false,
    required: ['slide_distance', 'skin_layer', 'pigment_layer', 'crystal_layer', 'layers', 'label_out', 'darken', 'skin_dark',
      'swatch', 'granules', 'pigment_glow', 'nano_glow', 'hints'],
    properties: {
      slide_distance: { type: 'number', minimum: 0, maximum: 50 },
      skin_layer: { type: 'integer', minimum: 0, maximum: 7 },
      pigment_layer: { type: 'integer', minimum: 0, maximum: 7 },
      crystal_layer: { type: 'integer', minimum: 0, maximum: 7 },
      layers: { type: 'array', minItems: 1, maxItems: 8, items: { $ref: '#/$defs/layer' } },
      label_out: { $ref: '#/$defs/window' },
      darken: {
        type: 'object', required: ['keys'], additionalProperties: false,
        properties: { keys: { type: 'array', minItems: 1, items: { $ref: '#/$defs/key' } } },
      },
      skin_dark: { $ref: '#/$defs/colour' },
      swatch: {
        type: 'object', required: ['position', 'in', 'out'], additionalProperties: false,
        properties: {
          position: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } },
          in: { $ref: '#/$defs/window' },
          out: { $ref: '#/$defs/window' },
        },
      },
      granules: {
        type: 'object', required: ['dark', 'light', 'disc', 'pop'], additionalProperties: false,
        properties: {
          dark: { $ref: '#/$defs/colour' },
          light: { $ref: '#/$defs/colour' },
          disc: { $ref: '#/$defs/colour' },
          pop: {
            type: 'object', required: ['window', 'stagger'], additionalProperties: false,
            properties: { window: { $ref: '#/$defs/window' }, stagger: { type: 'number', minimum: 0 } },
          },
        },
      },
      pigment_glow: {
        type: 'object', required: ['in', 'out'], additionalProperties: false,
        properties: { in: { $ref: '#/$defs/window' }, out: { $ref: '#/$defs/window' } },
      },
      nano_glow: {
        type: 'object', required: ['in', 'out'], additionalProperties: false,
        properties: { in: { $ref: '#/$defs/window' }, out: { $ref: '#/$defs/window' } },
      },
      hints: {
        type: 'object', required: ['colour', 'emissive', 'window', 'stagger'], additionalProperties: false,
        properties: {
          colour: { $ref: '#/$defs/colour' },
          emissive: { $ref: '#/$defs/colour' },
          window: { $ref: '#/$defs/window' },
          stagger: { type: 'number', minimum: 0 },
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
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
      key: { type: 'object', required: ['at', 'v'], additionalProperties: false,
        properties: { at: { $ref: '#/$defs/anchor' }, v: { type: 'number', minimum: 0, maximum: 1 } } },
      layer: {
        type: 'object', required: ['name', 'y', 'colour', 'opacity', 'slide_from', 'slide', 'label_in'], additionalProperties: false,
        properties: {
          name: { type: 'string', minLength: 1, pattern: '\\S' },
          y: { type: 'number' },
          colour: { $ref: '#/$defs/colour' },
          opacity: { type: 'number', minimum: 0, maximum: 1 },
          slide_from: { enum: [1, -1] },
          slide: { $ref: '#/$defs/window' },
          label_in: { $ref: '#/$defs/window' },
        },
      },
    },
  };

  const FIELDS = ['slide_distance', 'skin_layer', 'pigment_layer', 'crystal_layer', 'layers', 'label_out', 'darken', 'skin_dark',
    'swatch', 'granules', 'pigment_glow', 'nano_glow', 'hints'];
  const LAYER_FIELDS = ['name', 'y', 'colour', 'opacity', 'slide_from', 'slide', 'label_in'];

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new LayerError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new LayerError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new LayerError(`${label} ${where}: missing "${k}"`);
  }
  // The same pattern as the schema's "colour" (a string: "#rgb", "#rrggbb" or a colour name). A number is refused here too, so
  // the schema is the contract: a colour written as a number (such as 0x57b85a) is not a valid storyboard value.
  const COLOUR_PATTERN = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;
  function colour(v, where, label) {
    if (typeof v !== 'string' || !COLOUR_PATTERN.test(v)) {
      throw new LayerError(`${label} ${where}: must be text, a hex colour such as "#1a2b3c" or a colour name such as "red" (a number is not accepted; got ${M.describeValue(v)})`);
    }
    try { return colors.parseColor(v); } catch (e) { throw new LayerError(`${label} ${where}: ${e.message}`); }
  }
  function number(v, where, label) {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new LayerError(`${label} ${where}: must be a number`);
    return v;
  }
  // A number of seconds that may not be negative (the schema's minimum 0).
  function atLeastZero(v, where, label) {
    number(v, where, label);
    if (v < 0) throw new LayerError(`${label} ${where}: must be 0 or more (seconds)`);
    return v;
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new LayerError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }

  // Reads and checks the params. Returns plain values only (times as [from, to] in seconds, colours as numbers, and the
  // darkening track compiled by engine/tracks.js). No three.js needed. Throws LayerError (or the anchor's own error).
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, FIELDS, 'params', label);
    const slide = number(params.slide_distance, 'slide_distance', label);
    if (slide < 0 || slide > 50) throw new LayerError(`${label} slide_distance: must be from 0 to 50`);
    if (!Array.isArray(params.layers) || params.layers.length < 1 || params.layers.length > 8) {
      throw new LayerError(`${label} layers: must be a list of 1 to 8 layers`);
    }
    const layers = params.layers.map((L, i) => {
      const where = `layers[${i}]`;
      fields(L, LAYER_FIELDS, LAYER_FIELDS, where, label);
      if (typeof L.name !== 'string' || L.name.trim() === '') throw new LayerError(`${label} ${where}.name: must be text (the label shown on the slab)`);
      if (L.slide_from !== 1 && L.slide_from !== -1) throw new LayerError(`${label} ${where}.slide_from: must be 1 (slides in from the right) or -1 (from the left)`);
      return {
        name: L.name,
        y: number(L.y, `${where}.y`, label),
        colour: colour(L.colour, `${where}.colour`, label),
        opacity: number(L.opacity, `${where}.opacity`, label),
        slideFrom: L.slide_from,
        slide: window2(L.slide, `${where}.slide`, label, words),
        labelIn: window2(L.label_in, `${where}.label_in`, label, words),
      };
    });
    layers.forEach((L, i) => {
      if (L.opacity < 0 || L.opacity > 1) throw new LayerError(`${label} layers[${i}].opacity: must be from 0 to 1`);
    });
    const layerIndex = (v, field) => {
      if (!Number.isInteger(v) || v < 0 || v >= layers.length) {
        throw new LayerError(`${label} ${field}: must be the index of a layer, a whole number from 0 to ${layers.length - 1}`);
      }
      return v;
    };
    if (params.darken === null || typeof params.darken !== 'object' || Array.isArray(params.darken)) {
      throw new LayerError(`${label} darken: must be an object with "keys"`);
    }
    fields(params.darken, ['keys'], ['keys'], 'darken', label);
    if (!Array.isArray(params.darken.keys) || params.darken.keys.length < 1) {
      throw new LayerError(`${label} darken.keys: must be a list with at least one key`);
    }
    // Each key is only { at, v }: no ease (the darkening always eases in the same smooth way), and v is a darkness from 0 to 1.
    params.darken.keys.forEach((k, i) => {
      const where = `darken.keys[${i}]`;
      fields(k, ['at', 'v'], ['at', 'v'], where, label);
      if (typeof k.v !== 'number' || !Number.isFinite(k.v) || k.v < 0 || k.v > 1) {
        throw new LayerError(`${label} ${where}.v: must be a number from 0 (light) to 1 (dark)`);
      }
    });
    const darken = tracks.compile('darken', params.darken.keys, { words, where: `${label} darken` });
    if (params.swatch === null || typeof params.swatch !== 'object' || Array.isArray(params.swatch)) {
      throw new LayerError(`${label} swatch: must be an object`);
    }
    fields(params.swatch, ['position', 'in', 'out'], ['position', 'in', 'out'], 'swatch', label);
    if (!Array.isArray(params.swatch.position) || params.swatch.position.length !== 3) {
      throw new LayerError(`${label} swatch.position: must be a list of three numbers [x, y, z]`);
    }
    if (params.granules === null || typeof params.granules !== 'object' || Array.isArray(params.granules)) {
      throw new LayerError(`${label} granules: must be an object`);
    }
    fields(params.granules, ['dark', 'light', 'disc', 'pop'], ['dark', 'light', 'disc', 'pop'], 'granules', label);
    fields(params.granules.pop, ['window', 'stagger'], ['window', 'stagger'], 'granules.pop', label);
    fields(params.pigment_glow, ['in', 'out'], ['in', 'out'], 'pigment_glow', label);
    fields(params.nano_glow, ['in', 'out'], ['in', 'out'], 'nano_glow', label);
    fields(params.hints, ['colour', 'emissive', 'window', 'stagger'], ['colour', 'emissive', 'window', 'stagger'], 'hints', label);
    return {
      slideDistance: params.slide_distance,
      layers,
      skinLayer: layerIndex(params.skin_layer, 'skin_layer'),
      pigmentLayer: layerIndex(params.pigment_layer, 'pigment_layer'),
      crystalLayer: layerIndex(params.crystal_layer, 'crystal_layer'),
      labelOut: window2(params.label_out, 'label_out', label, words),
      darken,
      skinDark: colour(params.skin_dark, 'skin_dark', label),
      swatch: {
        position: params.swatch.position.map((v, i) => number(v, `swatch.position[${i}]`, label)),
        in: window2(params.swatch.in, 'swatch.in', label, words),
        out: window2(params.swatch.out, 'swatch.out', label, words),
      },
      granules: {
        dark: colour(params.granules.dark, 'granules.dark', label),
        light: colour(params.granules.light, 'granules.light', label),
        disc: colour(params.granules.disc, 'granules.disc', label),
        pop: window2(params.granules.pop.window, 'granules.pop.window', label, words),
        popStagger: atLeastZero(params.granules.pop.stagger, 'granules.pop.stagger', label),
      },
      pigmentGlow: { in: window2(params.pigment_glow.in, 'pigment_glow.in', label, words), out: window2(params.pigment_glow.out, 'pigment_glow.out', label, words) },
      nanoGlow: { in: window2(params.nano_glow.in, 'nano_glow.in', label, words), out: window2(params.nano_glow.out, 'nano_glow.out', label, words) },
      hints: {
        colour: colour(params.hints.colour, 'hints.colour', label),
        emissive: colour(params.hints.emissive, 'hints.emissive', label),
        window: window2(params.hints.window, 'hints.window', label, words),
        stagger: atLeastZero(params.hints.stagger, 'hints.stagger', label),
      },
    };
  }

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE, sp = ctx.sprites;
    const { seg, lerp, hash } = M;
    const made = [];                                   // every geometry, material and texture made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };

    // INTERNAL look (not per video). The slabs: their size, the roughness of their surface, and the white outline.
    const SLAB_WIDTH = 3.4, SLAB_HEIGHT = .46, SLAB_ROUGHNESS = .4, EDGE_OPACITY = .4;
    // INTERNAL look: the label plate (its width on the slab's face, and how far in front of the slab it stands).
    const LABEL_WIDTH = 1.35, LABEL_Z = 1.95;
    // INTERNAL look: the whole stack turns a little, slowly, about its vertical axis.
    const SWAY_SPEED = .35, SWAY_SIZE = .3;
    // INTERNAL look: the swatch's sphere, its size pulse and its bob.
    const SWATCH_RADIUS = .4, SWATCH_ROUGHNESS = .4, SWATCH_PULSE_SPEED = 4, SWATCH_PULSE = .1, SWATCH_BOB_SPEED = 2, SWATCH_BOB = .06;
    // INTERNAL look: the pigment glow's strength, and its flicker (base, size and speed).
    const GLOW_AMOUNT = .28, GLOW_FLICKER_BASE = .7, GLOW_FLICKER = .3, GLOW_FLICKER_SPEED = 5;
    // INTERNAL look: the crystal glow's strength.
    const NANO_AMOUNT = .3;
    // INTERNAL look: the granules. Nine discs in a 3 by 3 grid (1.05 apart), 22 granules on each disc, and the discs' size.
    const DISC_CELLS = 9, DISC_GRID = 3, DISC_SPACING = 1.05, DISC_RADIUS = .43, DISC_HEIGHT = .03, DISC_SEGMENTS = 28;
    const GRANULES_PER_DISC = 22, GRANULE_SIZE = .05;
    const GRANULE_ROUGHNESS_DARK = .5, GRANULE_ROUGHNESS_LIGHT = .4, DISC_ROUGHNESS = .6;
    // INTERNAL look: the granules' seeded layout and motion. Each granule's angle is hash * 6.28; its resting radius runs
    // from .04 + .07 * rr (contracted) to .1 + .3 * sqrt(rr) (spread), with rr a seeded number; its material is the dark one
    // unless hash > .75. The discs sit at height .245 on the pigment slab, in the grid above. The seeds are ci * 31 + gi
    // (with +.5, +3 and +9 offsets). The granules jitter (GRANULE_JITTER, speed, phase) and sit at GRANULE_Y.
    const GRANULE_JITTER = .012, GRANULE_JITTER_SPEED = 3, GRANULE_JITTER_PHASE = 9, GRANULE_Y = .27;
    // INTERNAL look: the crystal hints, a 6 by 6 grid of small cubes, 0.54 apart, and how they pulse.
    const HINT_GRID = 6, HINT_SPACING = .54, HINT_SIZE = .09, HINT_EMISSIVE_INTENSITY = .9, HINT_ROUGHNESS = .2;
    const HINT_PULSE = .25, HINT_PULSE_SPEED = 4;
    // INTERNAL look: the label plate's drawing (the canvas size, the rounded corners and the text).
    const LABEL_CANVAS_W = 640, LABEL_CANVAS_H = 110;

    const root = new THREE.Group();                    // the timeline puts the group at its set's x position

    // The label plate for one slab: a rounded dark box with the slab's name in white (drawn once, on a canvas).
    function makeLabel(text, w) {
      const tex = geo(sp.canvasTex(LABEL_CANVAS_W, LABEL_CANVAS_H, (x, cw, ch) => {
        x.fillStyle = 'rgba(8,10,14,.72)'; const r = 40;
        x.beginPath(); x.moveTo(r, 4); x.arcTo(cw - 4, 4, cw - 4, ch - 4, r); x.arcTo(cw - 4, ch - 4, 4, ch - 4, r);
        x.arcTo(4, ch - 4, 4, 4, r); x.arcTo(4, 4, cw - 4, 4, r); x.fill();
        x.fillStyle = '#fff'; x.font = '800 50px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(text, cw / 2, ch / 2 + 3);
      }));
      const m = mat(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
      const s = new THREE.Sprite(m); s.scale.set(w, w * LABEL_CANVAS_H / LABEL_CANVAS_W, 1); s.renderOrder = 21; s.visible = false; return s;
    }

    // The slabs, in list order. Each: its material (opacity from the storyboard; only a fully solid slab writes depth),
    // its mesh, its white outline, and its label.
    const slabGeo = geo(new THREE.BoxGeometry(SLAB_WIDTH, SLAB_HEIGHT, SLAB_WIDTH));
    const edgeGeo = geo(new THREE.EdgesGeometry(slabGeo));
    const layers = P.layers.map(L => {
      const m = mat(new THREE.MeshStandardMaterial({ color: L.colour, transparent: L.opacity < 1, opacity: L.opacity, roughness: SLAB_ROUGHNESS, depthWrite: L.opacity >= 1 }));
      const mesh = new THREE.Mesh(slabGeo, m); mesh.position.y = L.y; root.add(mesh);
      const edge = new THREE.LineSegments(edgeGeo, mat(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: EDGE_OPACITY })));
      mesh.add(edge);
      const label = makeLabel(L.name, LABEL_WIDTH); label.position.set(0, L.y, LABEL_Z); root.add(label);
      return { colour: L.colour, opacity: L.opacity, slideFrom: L.slideFrom, slide: L.slide, labelIn: L.labelIn, mat: m, mesh, edge, label };
    });
    const skinLayer = layers[P.skinLayer], pigLayer = layers[P.pigmentLayer], crystalLayer = layers[P.crystalLayer];

    // The granules: nine discs, each with 22 granules, on the pigment slab. Each granule has its own seeded place and timing.
    const granMats = [mat(new THREE.MeshStandardMaterial({ color: P.granules.dark, roughness: GRANULE_ROUGHNESS_DARK })),
      mat(new THREE.MeshStandardMaterial({ color: P.granules.light, roughness: GRANULE_ROUGHNESS_LIGHT }))];
    const discMat = mat(new THREE.MeshStandardMaterial({ color: P.granules.disc, roughness: DISC_ROUGHNESS }));
    const discGeo = geo(new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS, DISC_HEIGHT, DISC_SEGMENTS));
    const granGeo = geo(new THREE.SphereGeometry(1, 12, 9));
    const gran = [];
    for (let ci = 0; ci < DISC_CELLS; ci++) {
      const cx = ((ci % DISC_GRID) - 1) * DISC_SPACING, cz = (Math.floor(ci / DISC_GRID) - 1) * DISC_SPACING;
      const disc = new THREE.Mesh(discGeo, discMat); disc.position.set(cx, .245, cz); pigLayer.mesh.add(disc);
      for (let gi = 0; gi < GRANULES_PER_DISC; gi++) {
        const seed = ci * 31 + gi, rr = hash(seed + .5);
        const m = new THREE.Mesh(granGeo, granMats[hash(seed + 3) > .75 ? 1 : 0]); pigLayer.mesh.add(m);
        gran.push({ m, ang: hash(seed) * 6.28, cr: .04 + .07 * rr, sr: .1 + .3 * Math.sqrt(rr), cx, cz, ph: hash(seed + 9) });
      }
    }

    // The crystal hints: a 6 by 6 grid of small glowing cubes on the crystal slab.
    const hintGeo = geo(new THREE.BoxGeometry(HINT_SIZE, HINT_SIZE, HINT_SIZE));
    const hintMat = mat(new THREE.MeshStandardMaterial({ color: P.hints.colour, emissive: P.hints.emissive, emissiveIntensity: HINT_EMISSIVE_INTENSITY, roughness: HINT_ROUGHNESS }));
    const crystalHints = [];
    const half = (HINT_GRID - 1) / 2;
    for (let i = 0; i < HINT_GRID; i++) for (let j = 0; j < HINT_GRID; j++) {
      const m = new THREE.Mesh(hintGeo, hintMat); m.position.set((i - half) * HINT_SPACING, 0, (j - half) * HINT_SPACING);
      crystalLayer.mesh.add(m); crystalHints.push(m);
    }

    // The swatch: a small sphere beside the stack, in the skin's colour.
    const skinLight = new THREE.Color(skinLayer.colour), skinDark = new THREE.Color(P.skinDark), skinNow = new THREE.Color();
    const swatch = new THREE.Mesh(geo(new THREE.SphereGeometry(SWATCH_RADIUS, 28, 20)), mat(new THREE.MeshStandardMaterial({ color: skinLayer.colour, roughness: SWATCH_ROUGHNESS })));
    swatch.position.set(P.swatch.position[0], P.swatch.position[1], P.swatch.position[2]); root.add(swatch);

    return {
      group: root,
      update(t) {
        // Every value below is a function of t only. The skin's darkness comes from the darken track.
        root.rotation.y = SWAY_SIZE * Math.sin(t * SWAY_SPEED);
        const g = tracks.evaluate(P.darken, t);
        layers.forEach(L => {
          const u = seg(t, L.slide[0], L.slide[1]);
          L.mesh.visible = u > 0; L.mesh.position.x = (1 - u) * P.slideDistance * L.slideFrom;
          L.mat.opacity = L.opacity * u; L.edge.material.opacity = EDGE_OPACITY * u;
          const lo = seg(t, L.labelIn[0], L.labelIn[1]) * (1 - seg(t, P.labelOut[0], P.labelOut[1]));
          L.label.position.x = L.mesh.position.x; const lv = lo * (L.mat.opacity > .01 ? 1 : 0);
          L.label.visible = lv > .01; L.label.material.opacity = lv;
        });
        skinNow.copy(skinLight).lerp(skinDark, g); skinLayer.mat.color.copy(skinNow); swatch.material.color.copy(skinNow);
        const sw = seg(t, P.swatch.in[0], P.swatch.in[1]) * (1 - seg(t, P.swatch.out[0], P.swatch.out[1]));
        swatch.visible = sw > .01; swatch.scale.setScalar(sw * (1 + SWATCH_PULSE * Math.sin(t * SWATCH_PULSE_SPEED)));
        swatch.position.y = P.swatch.position[1] + SWATCH_BOB * Math.sin(t * SWATCH_BOB_SPEED);
        const hi = seg(t, P.pigmentGlow.in[0], P.pigmentGlow.in[1]) * (1 - seg(t, P.pigmentGlow.out[0], P.pigmentGlow.out[1]));
        pigLayer.mat.emissive.setHex(pigLayer.colour).multiplyScalar(GLOW_AMOUNT * hi * (GLOW_FLICKER_BASE + GLOW_FLICKER * Math.sin(t * GLOW_FLICKER_SPEED)));
        for (const d of gran) {
          const pop = seg(t, P.granules.pop[0] + d.ph * P.granules.popStagger, P.granules.pop[1] + d.ph * P.granules.popStagger),
            rad = lerp(d.cr, d.sr, g) + GRANULE_JITTER * Math.sin(t * GRANULE_JITTER_SPEED + d.ph * GRANULE_JITTER_PHASE);
          d.m.visible = pop > 0; d.m.position.set(d.cx + Math.cos(d.ang) * rad, GRANULE_Y, d.cz + Math.sin(d.ang) * rad); d.m.scale.setScalar(GRANULE_SIZE * pop);
        }
        crystalHints.forEach((m, i) => {
          const p = seg(t, P.hints.window[0] + i * P.hints.stagger, P.hints.window[1] + i * P.hints.stagger);
          m.visible = p > 0; m.scale.setScalar(p * (1 + HINT_PULSE * Math.sin(t * HINT_PULSE_SPEED + i)));
        });
        const irid = seg(t, P.nanoGlow.in[0], P.nanoGlow.in[1]) * (1 - seg(t, P.nanoGlow.out[0], P.nanoGlow.out[1]));
        crystalLayer.mat.emissive.setHex(crystalLayer.colour).multiplyScalar(NANO_AMOUNT * irid);
      },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, LayerError };
});
