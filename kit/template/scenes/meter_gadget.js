// Scene type "meter_gadget": an antenna on a radio box, with a colour strip, a cursor, a knob, broadcast rings and a glowing
// tip. Stage 2, group B. The tip colour, the strip cursor and the knob follow a number track (the chameleon's "wavelength").
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The storyboard gives: the window the scene is shown in, the set it sits in ("set"), the number track that drives it, the
// number of rings, the radio box colour, and the time of each effect (all as anchors). See kit/README.md ("Scene catalogue")
// and kit/schema/scenes/meter_gadget.schema.json. This file keeps only the look of the gadget.
// Creation order: this scene makes the antenna's metal material and publishes it in ctx.materials.metal, so the prop_bust
// scene's lid can use the same object. The storyboard must list meter_gadget before prop_bust (see kit/README.md).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../engine/tracks.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.tracks);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, tracks) {
  'use strict';

  const TYPE = 'meter_gadget';
  class MeterError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/meter_gadget.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type meter_gadget: params',
    type: 'object',
    additionalProperties: false,
    required: ['track', 'rings', 'radio', 'rings_in', 'glow_flash', 'glow_fade', 'glow_shrink'],
    properties: {
      track: { type: 'string', minLength: 1 },
      rings: { type: 'integer', minimum: 1, maximum: 12 },
      radio: { $ref: '#/$defs/colour' },
      rings_in: { $ref: '#/$defs/window' },
      glow_flash: { $ref: '#/$defs/window' },
      glow_fade: { $ref: '#/$defs/window' },
      glow_shrink: { $ref: '#/$defs/window' },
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
    },
  };

  const FIELDS = ['track', 'rings', 'radio', 'rings_in', 'glow_flash', 'glow_fade', 'glow_shrink'];

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new MeterError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new MeterError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new MeterError(`${label} ${where}: missing "${k}"`);
  }
  function colour(v, where, label) {
    try { return colors.parseTextColor(v); } catch (e) { throw new MeterError(`${label} ${where}: ${e.message}`); }
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new MeterError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }

  // Reads and checks the params. Returns plain values only (times in seconds, the colour as a number). No three.js needed.
  // Throws MeterError (or the anchor's own error) with the scene's label in the message.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, FIELDS, 'params', label);
    if (typeof params.track !== 'string' || params.track.trim() === '') {
      throw new MeterError(`${label} track: must be the name of a number track (text), for example "wavelength"`);
    }
    if (!Number.isInteger(params.rings) || params.rings < 1 || params.rings > 12) {
      throw new MeterError(`${label} rings: must be a whole number from 1 to 12`);
    }
    return {
      track: params.track,
      rings: params.rings,
      radio: colour(params.radio, 'radio', label),
      ringsIn: window2(params.rings_in, 'rings_in', label, words),
      glowFlash: window2(params.glow_flash, 'glow_flash', label, words),
      glowFade: window2(params.glow_fade, 'glow_fade', label, words),
      glowShrink: window2(params.glow_shrink, 'glow_shrink', label, words),
    };
  }

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites, materials }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    if (!tracks.has(P.track)) throw new MeterError(`${ctx.label} track: no number track named "${P.track}" is defined`);
    const THREE = ctx.THREE, sp = ctx.sprites;
    const { seg, lin } = M;
    const made = [];                                   // every geometry, material and texture made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };
    const PI = Math.PI;

    // INTERNAL look (not per video). The rings: how fast they travel, how opaque they are at most, and how they grow.
    const RING_SPEED = .9, RING_OPACITY = .9, RING_SCALE_MIN = .15, RING_SCALE_GROW = 2.9;
    // INTERNAL look: the tip glow's steady pulse (base brightness, pulse size and speed), the flash's size, and the glow's
    // shrink amount.
    const GLOW_BASE = .55, GLOW_PULSE = .35, GLOW_PULSE_SPEED = 6, GLOW_FLASH = .8, GLOW_SHRINK = .5;
    // INTERNAL look: where the cursor and the knob sit and turn for a given wavelength number (0 to 1).
    const CURSOR_RANGE = 2.2, KNOB_TURN = 4;
    // INTERNAL look: the colour strip's gradient is drawn in 24 steps.
    const STRIP_STEPS = 24;
    // The colour of the wavelength number s (a fresh THREE.Color each time, so no state is shared).
    const hue = s => colors.wlColor(s, new THREE.Color());

    const root = new THREE.Group();

    // The antenna's metal. The same object is used by the mast, the bars and the knob, and it is published for the prop_bust
    // lid (see the comment in scenes/prop_bust.js). Only the first meter_gadget publishes it.
    const metal = mat(new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: .8, roughness: .3 }));
    if (ctx.materials && !ctx.materials.metal) ctx.materials.metal = metal;
    const mast = new THREE.Mesh(geo(new THREE.CylinderGeometry(.045, .06, 2.7, 12)), metal); mast.position.y = .65; root.add(mast);
    [[.62, 1.5], [.98, 1.05], [1.3, .7]].forEach(([y, l]) => {
      const b = new THREE.Mesh(geo(new THREE.CylinderGeometry(.03, .03, l, 8)), metal); b.rotation.z = PI / 2; b.position.y = y; root.add(b);
    });
    // The glowing tip at the top of the mast.
    const tipMat = mat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.3 }));
    const tip = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 28, 20)), tipMat); tip.scale.setScalar(.14); tip.position.y = 2.05; root.add(tip);
    // The radio box. Its colour comes from the storyboard.
    const radio = new THREE.Mesh(geo(new THREE.BoxGeometry(2.6, 1.3, .7)), mat(new THREE.MeshStandardMaterial({ color: P.radio, roughness: .5 })));
    radio.position.y = -1.35; root.add(radio);
    // The colour strip: the wavelength colours from short (blue) to long (red), left to right.
    const stripTex = sp.canvasTex(512, 32, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, 0);
      for (let i = 0; i <= STRIP_STEPS; i++) g.addColorStop(i / STRIP_STEPS, '#' + hue(i / STRIP_STEPS).getHexString());
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    made.push(stripTex);
    const strip = new THREE.Mesh(geo(new THREE.PlaneGeometry(2.2, .2)), mat(new THREE.MeshBasicMaterial({ map: stripTex })));
    strip.position.set(0, -1.1, .36); root.add(strip);
    const cursor = new THREE.Mesh(geo(new THREE.BoxGeometry(.05, .38, .02)), mat(new THREE.MeshBasicMaterial({ color: 0xffffff })));
    cursor.position.set(0, -1.1, .38); root.add(cursor);
    const knob = new THREE.Mesh(geo(new THREE.CylinderGeometry(.26, .26, .14, 28)), metal);
    knob.rotation.x = PI / 2; knob.position.set(-.6, -1.62, .42); root.add(knob);
    const knobPtr = new THREE.Mesh(geo(new THREE.BoxGeometry(.04, .2, .02)), mat(new THREE.MeshBasicMaterial({ color: 0x111111 })));
    knobPtr.position.set(0, .12, .08); knobPtr.rotation.x = PI / 2; knob.add(knobPtr);
    // The broadcast rings: P.rings of them, spread evenly around one cycle (see update).
    const rings = [];
    for (let i = 0; i < P.rings; i++) {
      const r = new THREE.Mesh(geo(new THREE.TorusGeometry(1, .03, 8, 80)), mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })));
      r.position.y = 2.05; root.add(r); rings.push(r);
    }
    const tipGlow = sp.makeSprite('glow', 0xffffff, 3.2, true); tipGlow.position.y = 2.05; root.add(tipGlow); made.push(tipGlow.material);
    const tipLight = new THREE.PointLight(0xffffff, 5 * PI, 8, 2); tipLight.position.y = 2.05; root.add(tipLight);

    const col = new THREE.Color();                     // this frame's colour (set in update)
    return {
      group: root,
      update(t) {
        // Every value below is a function of t only. The number comes from the named track.
        const s = tracks.value(P.track, t);
        colors.wlColor(s, col);
        tipMat.color.copy(col); tipMat.emissive.copy(col); tipLight.color.copy(col);
        cursor.position.x = (s - .5) * CURSOR_RANGE; knob.rotation.y = (s - .5) * KNOB_TURN;
        for (let i = 0; i < rings.length; i++) {
          const ph = ((t * RING_SPEED + i / rings.length) % 1), r = rings[i];
          r.scale.setScalar(RING_SCALE_MIN + ph * RING_SCALE_GROW); r.material.color.copy(col);
          r.material.opacity = (1 - ph) * RING_OPACITY * seg(t, P.ringsIn[0], P.ringsIn[1]);
        }
        tipGlow.material.color.copy(col);
        sp.setSprite(tipGlow,
          GLOW_BASE + GLOW_PULSE * Math.sin(t * GLOW_PULSE_SPEED) + GLOW_FLASH * (1 - lin(t, P.glowFade[0], P.glowFade[1])) * seg(t, P.glowFlash[0], P.glowFlash[1]),
          1 + GLOW_SHRINK * (1 - lin(t, P.glowShrink[0], P.glowShrink[1])));
      },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, MeterError };
});
