// Scene type "lattice": the nanocrystal lattice (set L of the chameleon video). A cube of crystals whose spacing follows a
// number track, the lines that join neighbouring crystals, a coloured glow light, and a small background chameleon that
// shakes with the lattice. Stage 2, group H. Its colour rule, its spacing, its times and its shake come from the storyboard.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The scene publishes its spacing and its size in ctx.shared.lattice, so the light_rays scene (the light going in and out)
// can start its beams at the top of the lattice. light_rays must therefore be listed after this scene (kit/README.md).
// The small chameleon stays in this module: it sits inside the lattice's group, shares its shake and its time window, and
// no other scene type needs it. See kit/README.md ("Scene catalogue") and kit/schema/scenes/lattice.schema.json.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../engine/tracks.js'), require('../assets/chameleon.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.tracks, root.KIT.assets.chameleon);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, tracks, chameleon) {
  'use strict';

  const TYPE = 'lattice';
  const XYZ = 3;                                      // numbers per point (x, y, z): a structural count, not a look value
  class LatticeError extends Error {}

  // INTERNAL look: the numbers that define how this scene looks (not per video). Each one is listed with its reason in
  // kit/reports/stage2-report.md (Group H, section 16.8). Every number that build() or update() uses is here or in the
  // storyboard, or is 0, 1, 2 or .5 (indices, identities, halving and centring); a test checks this.
  const LOOK = {
    crystalRadius: .17,         // the crystal's size (an icosahedron of this radius)
    crystalDetail: 1,           // the crystal's detail steps (its facets)
    crystalGlow: .28,           // the crystal's own glow (emissive strength)
    crystalRoughness: .4,       // how rough the crystal looks
    crystalMetalness: .2,       // how metal the crystal looks
    growStagger: .01,           // each crystal starts its grow this much later than the one before it
    drift: { amp: .03, x: [2, 1.3], y: [2.2, 1.1], z: [1.9, 1.7] },   // the small wobble: size, and the speed and phase factors
    shakeSeed: { speed: 20, yOffset: 70 },   // the shake's random seed: how fast it changes, and the offset that keeps y apart from x
    pulse: { amp: .1, speed: 3 },            // each crystal's size pulses by this much at this speed
    linkOpacity: .45,           // how see-through the joining lines are
    linkLighten: .55,           // how much the lines are lightened toward white (of the crystal colour)
    glowStrength: 1.2,          // the glow light's strength (multiplied by PI, as the page always did)
    glowRange: 9,               // how far the glow light reaches
    glowDecay: 2,               // how fast the glow light fades with distance
    chameleonLookPhase: 1,      // the small chameleon's eye phase (passed to its look())
    chameleonJitter: { speedX: 50, speedY: 43 },   // how fast the small chameleon shakes, in x and in y
    glowStartColour: 0xffffff,  // the glow light's colour before the first frame sets it (every frame overwrites it, so it never shows)
  };

  // The JSON Schema of the params. The same object is in kit/schema/scenes/lattice.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type lattice: params',
    type: 'object',
    additionalProperties: false,
    required: ['track', 'colour', 'per_side', 'spacing', 'grow', 'links', 'shake', 'chameleon'],
    properties: {
      track: { type: 'string', minLength: 1 },
      colour: { enum: ['by_wavelength'] },
      per_side: { type: 'integer', minimum: 1, maximum: 8 },
      spacing: { type: 'object', required: ['from', 'to'], additionalProperties: false,
        properties: { from: { type: 'number', minimum: 0 }, to: { type: 'number', minimum: 0 } } },
      grow: { $ref: '#/$defs/window' },
      links: { $ref: '#/$defs/window' },
      shake: { type: 'object', required: ['ramp_in', 'ramp_out', 'crystal_amount', 'chameleon_amount'], additionalProperties: false,
        properties: { ramp_in: { $ref: '#/$defs/window' }, ramp_out: { $ref: '#/$defs/window' },
          crystal_amount: { type: 'number', minimum: 0 }, chameleon_amount: { type: 'number', minimum: 0 } } },
      chameleon: { type: 'object', required: ['appear', 'position', 'scale', 'yaw', 'colour_amount'], additionalProperties: false,
        properties: { appear: { $ref: '#/$defs/window' }, position: { $ref: '#/$defs/position' },
          scale: { type: 'number', minimum: 0 }, yaw: { type: 'number' }, colour_amount: { type: 'number', minimum: 0 } } },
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
    },
  };

  const ROOT_FIELDS = ['track', 'colour', 'per_side', 'spacing', 'grow', 'links', 'shake', 'chameleon'];

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new LatticeError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new LatticeError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new LatticeError(`${label} ${where}: missing "${k}"`);
  }
  // A number of at least min (default: any finite number). Refuses text, so a colour-like value cannot pass as a number.
  function num(v, where, label, min = -Infinity) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min) {
      throw new LatticeError(`${label} ${where}: must be a number${min > -Infinity ? ` of ${min} or more` : ''}`);
    }
    return v;
  }
  function vec3(v, where, label) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every(n => typeof n === 'number' && Number.isFinite(n))) {
      throw new LatticeError(`${label} ${where}: must be [x, y, z] (three numbers)`);
    }
    return v.slice();
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new LatticeError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }

  // Reads and checks the params. Returns plain values only (times in seconds). No three.js needed.
  // Throws LatticeError (or the anchor's own error) with the scene's label in the message.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, ROOT_FIELDS, ROOT_FIELDS, 'params', label);
    if (typeof params.track !== 'string' || params.track.trim() === '') {
      throw new LatticeError(`${label} track: must be the name of a number track (text), for example "wavelength"`);
    }
    if (params.colour !== 'by_wavelength') {
      throw new LatticeError(`${label} colour: must be "by_wavelength" (the wavelength colour rule); you gave ${M.describeValue(params.colour)}`);
    }
    if (!Number.isInteger(params.per_side) || params.per_side < 1 || params.per_side > 8) {
      throw new LatticeError(`${label} per_side: must be a whole number from 1 to 8`);
    }
    const spacing = (() => {
      const p = params.spacing;
      fields(p, ['from', 'to'], ['from', 'to'], 'spacing', label);
      return { from: num(p.from, 'spacing.from', label, 0), to: num(p.to, 'spacing.to', label, 0) };
    })();
    const shake = (() => {
      const p = params.shake;
      const keys = ['ramp_in', 'ramp_out', 'crystal_amount', 'chameleon_amount'];
      fields(p, keys, keys, 'shake', label);
      return { rampIn: window2(p.ramp_in, 'shake.ramp_in', label, words), rampOut: window2(p.ramp_out, 'shake.ramp_out', label, words),
        crystal: num(p.crystal_amount, 'shake.crystal_amount', label, 0), chameleon: num(p.chameleon_amount, 'shake.chameleon_amount', label, 0) };
    })();
    const chameleonP = (() => {
      const p = params.chameleon;
      const keys = ['appear', 'position', 'scale', 'yaw', 'colour_amount'];
      fields(p, keys, keys, 'chameleon', label);
      return { appear: window2(p.appear, 'chameleon.appear', label, words), position: vec3(p.position, 'chameleon.position', label),
        scale: num(p.scale, 'chameleon.scale', label, 0), yaw: num(p.yaw, 'chameleon.yaw', label), colourAmount: num(p.colour_amount, 'chameleon.colour_amount', label, 0) };
    })();
    return {
      track: params.track,
      perSide: params.per_side,
      spacing,
      grow: window2(params.grow, 'grow', label, words),
      links: window2(params.links, 'links', label, words),
      shake,
      chameleon: chameleonP,
    };
  }

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites, materials, shared }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    if (!tracks.has(P.track)) throw new LatticeError(`${ctx.label} track: no number track named "${P.track}" is defined`);
    // Only one lattice per storyboard: light_rays reads the one shared spacing, so a second lattice would silently replace it.
    // Checked before anything is made, so a refused build leaves no objects behind.
    if (ctx.shared && ctx.shared.lattice) {
      throw new LatticeError(`${ctx.label}: a lattice scene is already listed before this one. Only one lattice is allowed per storyboard (light_rays reads its spacing from the shared value).`);
    }
    const THREE = ctx.THREE;
    const { seg, lerp, hash } = M;
    const made = [];                                   // every geometry and material made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };
    const PI = Math.PI;
    const half = (P.perSide - 1) / 2;                  // the lattice is centred: half the spacing count from its middle (1.5 for 4 per side)
    const N = P.perSide;

    // The colour of the wavelength number s (a fresh THREE.Color, so no state is shared).
    const wl = s => colors.wlColor(s, new THREE.Color());
    const WHITE = new THREE.Color(1, 1, 1);

    const root = new THREE.Group();
    // The crystals: N x N x N of them, each with its own index, and the joining lines between neighbours.
    const cryMat = mat(new THREE.MeshStandardMaterial({ roughness: LOOK.crystalRoughness, metalness: LOOK.crystalMetalness,
      emissiveIntensity: LOOK.crystalGlow, flatShading: true }));
    const cryGeo = geo(new THREE.IcosahedronGeometry(LOOK.crystalRadius, LOOK.crystalDetail));
    const cry = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const m = new THREE.Mesh(cryGeo, cryMat); root.add(m); cry.push({ m, i, j, k, idx: cry.length });
    }
    const cryId = (i, j, k) => (i * N + j) * N + k;
    const pairs = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      if (i < N - 1) pairs.push([cryId(i, j, k), cryId(i + 1, j, k)]);
      if (j < N - 1) pairs.push([cryId(i, j, k), cryId(i, j + 1, k)]);
      if (k < N - 1) pairs.push([cryId(i, j, k), cryId(i, j, k + 1)]);
    }
    const linkArr = new Float32Array(pairs.length * 2 * XYZ);
    const linkGeo = geo(new THREE.BufferGeometry());
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkArr, XYZ));
    const linkMat = mat(new THREE.LineBasicMaterial({ transparent: true, opacity: LOOK.linkOpacity }));
    const links = new THREE.LineSegments(linkGeo, linkMat); links.frustumCulled = false; root.add(links);
    // The glow light of the lattice: it lights what is near the crystals, in the crystal colour.
    const latGlow = new THREE.PointLight(LOOK.glowStartColour, LOOK.glowStrength * PI, LOOK.glowRange, LOOK.glowDecay); root.add(latGlow);
    // The small background chameleon: the character from assets/chameleon.js, shaken with the lattice (see update).
    const bgCh = chameleon.makeChameleon2(THREE);
    bgCh.group.scale.setScalar(P.chameleon.scale);
    bgCh.group.position.set(P.chameleon.position[0], P.chameleon.position[1], P.chameleon.position[2]);
    bgCh.group.rotation.y = P.chameleon.yaw;
    root.add(bgCh.group);

    // Publishes the lattice's spacing for the light_rays scene: spacingAt(t) is the same number this scene uses for its
    // crystals at time t (both call lerp on the same track value), so the beams start exactly at the top of the lattice.
    if (ctx.shared) ctx.shared.lattice = { perSide: N, spacingAt: t => lerp(P.spacing.from, P.spacing.to, tracks.value(P.track, t)) };

    const col = new THREE.Color();                     // this frame's colour (set in update)
    const pos = [];
    return {
      group: root,
      update(t) {
        // Every value below is a function of t only. The number comes from the named track.
        const s = tracks.value(P.track, t);
        colors.wlColor(s, col);
        cryMat.color.copy(col); cryMat.emissive.copy(col); latGlow.color.copy(col);
        linkMat.color.copy(col).lerp(WHITE, LOOK.linkLighten);
        const sp = lerp(P.spacing.from, P.spacing.to, s);
        // The shake: 0 before its ramp, 1 at its peak, 0 after its ramp out (the same shape the page always used).
        const shake = seg(t, P.shake.rampIn[0], P.shake.rampIn[1]) * (1 - seg(t, P.shake.rampOut[0], P.shake.rampOut[1]));
        pos.length = 0;
        for (const c of cry) {
          const rv = seg(t, P.grow[0] + c.idx * LOOK.growStagger, P.grow[1] + c.idx * LOOK.growStagger);
          const d = LOOK.drift;
          const x = (c.i - half) * sp + d.amp * Math.sin(t * d.x[0] + c.i * d.x[1] + c.j) + shake * P.shake.crystal * (hash(c.idx + t * LOOK.shakeSeed.speed) - .5);
          const y = (c.j - half) * sp + d.amp * Math.sin(t * d.y[0] + c.j * d.y[1] + c.k) + shake * P.shake.crystal * (hash(c.idx + LOOK.shakeSeed.yOffset + t * LOOK.shakeSeed.speed) - .5);
          const z = (c.k - half) * sp + d.amp * Math.sin(t * d.z[0] + c.k * d.z[1] + c.i);
          c.m.position.set(x, y, z); c.m.visible = rv > 0;
          c.m.scale.setScalar(rv * (1 + LOOK.pulse.amp * Math.sin(t * LOOK.pulse.speed + c.idx)));
          pos.push(x, y, z);
        }
        pairs.forEach(([a, b], n) => { for (let q = 0; q < XYZ; q++) { linkArr[n * 2 * XYZ + q] = pos[a * XYZ + q]; linkArr[n * 2 * XYZ + XYZ + q] = pos[b * XYZ + q]; } });
        linkGeo.attributes.position.needsUpdate = true; linkMat.opacity = LOOK.linkOpacity * seg(t, P.links[0], P.links[1]);
        // The small chameleon: it grows in over its window, takes the wavelength colour, and shakes with the lattice.
        const chK = seg(t, P.chameleon.appear[0], P.chameleon.appear[1]);
        bgCh.group.visible = chK > 0; bgCh.group.scale.setScalar(P.chameleon.scale * chK);
        bgCh.setColor(col, P.chameleon.colourAmount); bgCh.look(t, LOOK.chameleonLookPhase);
        const jx = LOOK.chameleonJitter.speedX, jy = LOOK.chameleonJitter.speedY;
        bgCh.group.position.set(P.chameleon.position[0] + shake * P.shake.chameleon * Math.sin(t * jx),
          P.chameleon.position[1] + shake * P.shake.chameleon * Math.cos(t * jy), P.chameleon.position[2]);
      },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, LOOK, LatticeError };
});
