// Scene type "light_rays": the light going into the lattice and coming back out of it (the photons of set L of the chameleon
// video). Two rows of small spheres: a white row that comes in from the side, and a coloured row that goes out at a longer
// wavelength as the lattice spreads. Stage 2, group H. Its beams' times, fades and colours come from the storyboard.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The beams start at the top of the lattice, which is read from ctx.shared.lattice (published by the "lattice" scene, which
// must be listed before this one). The track is read through the tracks module, so its number is the same as the lattice's.
// See kit/README.md ("Scene catalogue") and kit/schema/scenes/light_rays.schema.json.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/colors.js'), require('../engine/tracks.js'), require('../engine/anchors.js'))
    : factory(root.KIT.math, root.KIT.colors, root.KIT.tracks, root.KIT.anchors);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, colors, tracks, anchors) {
  'use strict';

  const TYPE = 'light_rays';
  class LightRaysError extends Error {}

  // INTERNAL look: the numbers that define how the beams look (not per video). Each one is listed with its reason in
  // kit/reports/stage2-report.md (Group H, section 16.8). Every number that build() or update() uses is here or in the
  // storyboard, or is 0, 1, 2 or .5 (indices, identities, halving and centring); a test checks this.
  const LOOK = {
    photons: 64,                // how many small spheres in each row
    sphereSegments: [12, 9],    // the small sphere's detail (its width and height segments)
    inSize: .035,               // the white light's sphere size
    outSize: .04,               // the coloured light's sphere size
    inOpacity: .85,             // the white light's opacity at full strength
    opacityCut: .01,            // below this strength a row is hidden
    inWave: { amp: .14, length: .9, speed: 1.1 },   // the white row's wiggle: size, length (per unit of its path) and speed
    outWave: { amp: .15, speed: 1.3 },              // the coloured row's wiggle: size and speed
    liftAbove: .35,             // the beams start this far above the top of the lattice
    heightFirst: 2.2,           // the white light's source sits this high above the lattice top, before the second phase
    heightSecond: 1.2,          // ... and this high, from the second phase on
    source: [-2.5, .6],         // the white light's source (x, and z), to the side of the lattice
    bend: [-.2, .2],            // where the white light bends into the lattice (x, and z)
    outStart: [.2, .2],         // where the coloured light leaves the lattice (x, and z)
    outEnd: [1.2, .4],          // where the coloured light ends (x, and z)
    outRise: 1.5,               // the coloured light ends this much higher than it starts
  };

  // The JSON Schema of the params. The same object is in kit/schema/scenes/light_rays.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type light_rays: params',
    type: 'object',
    additionalProperties: false,
    required: ['track', 'colour', 'in_colour', 'out_wavelength', 'second_phase_at', 'incoming', 'outgoing'],
    properties: {
      track: { type: 'string', minLength: 1 },
      colour: { enum: ['by_wavelength'] },
      in_colour: { $ref: '#/$defs/colour' },
      out_wavelength: { type: 'object', required: ['from', 'to'], additionalProperties: false,
        properties: { from: { type: 'number', minimum: 0 }, to: { type: 'number', minimum: 0 } } },
      second_phase_at: { $ref: '#/$defs/anchor' },
      incoming: { $ref: '#/$defs/beams' },
      outgoing: { $ref: '#/$defs/beams' },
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
      beam: { type: 'object', required: ['from', 'to', 'fade_in', 'fade_out'], additionalProperties: false,
        properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' },
          fade_in: { type: 'number', minimum: 0 }, fade_out: { type: 'number', minimum: 0 } } },
      beams: { type: 'object', required: ['windows', 'grow_early', 'grow_late'], additionalProperties: false,
        properties: { windows: { type: 'array', minItems: 1, maxItems: 4, items: { $ref: '#/$defs/beam' } },
          grow_early: { $ref: '#/$defs/window' }, grow_late: { $ref: '#/$defs/window' } } },
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
    },
  };

  const ROOT_FIELDS = ['track', 'colour', 'in_colour', 'out_wavelength', 'second_phase_at', 'incoming', 'outgoing'];

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new LightRaysError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new LightRaysError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new LightRaysError(`${label} ${where}: missing "${k}"`);
  }
  // A number of at least min (default: any finite number). Refuses text.
  function num(v, where, label, min = -Infinity) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min) {
      throw new LightRaysError(`${label} ${where}: must be a number${min > -Infinity ? ` of ${min} or more` : ''}`);
    }
    return v;
  }
  // A colour: text only (a number is refused, as the schema says), then read by the colours module.
  function colour(v, where, label) {
    if (typeof v === 'number') throw new LightRaysError(`${label} ${where}: must be a colour written as text (for example "#ffffff"), not as a number (you gave ${colors.describeKind(v)})`);
    if (typeof v !== 'string') throw new LightRaysError(`${label} ${where}: must be a colour written as text (for example "#ffffff") (you gave ${colors.describeKind(v)})`);
    try { return colors.parseColor(v); } catch (e) { throw new LightRaysError(`${label} ${where}: ${e.message}`); }
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new LightRaysError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }
  // One beam window: from and to as in window2, plus the two fade lengths (seconds, 0 or more).
  function beam(b, where, label, words) {
    fields(b, ['from', 'to', 'fade_in', 'fade_out'], ['from', 'to', 'fade_in', 'fade_out'], where, label);
    const [from, to] = window2({ from: b.from, to: b.to }, where, label, words);
    return { from, to, fadeIn: num(b.fade_in, `${where}.fade_in`, label, 0), fadeOut: num(b.fade_out, `${where}.fade_out`, label, 0) };
  }
  function beams(p, where, label, words) {
    fields(p, ['windows', 'grow_early', 'grow_late'], ['windows', 'grow_early', 'grow_late'], where, label);
    if (!Array.isArray(p.windows) || p.windows.length < 1 || p.windows.length > 4) {
      throw new LightRaysError(`${label} ${where}.windows: must be a list of 1 to 4 beam windows`);
    }
    return {
      windows: p.windows.map((b, i) => beam(b, `${where}.windows[${i}]`, label, words)),
      growEarly: window2(p.grow_early, `${where}.grow_early`, label, words),
      growLate: window2(p.grow_late, `${where}.grow_late`, label, words),
    };
  }

  // Reads and checks the params. Returns plain values only (times in seconds). No three.js needed.
  // Throws LightRaysError (or the anchor's own error) with the scene's label in the message.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, ROOT_FIELDS, ROOT_FIELDS, 'params', label);
    if (typeof params.track !== 'string' || params.track.trim() === '') {
      throw new LightRaysError(`${label} track: must be the name of a number track (text), for example "wavelength"`);
    }
    if (params.colour !== 'by_wavelength') {
      throw new LightRaysError(`${label} colour: must be "by_wavelength" (the wavelength colour rule); you gave ${M.describeValue(params.colour)}`);
    }
    const outWave = (() => {
      const p = params.out_wavelength;
      fields(p, ['from', 'to'], ['from', 'to'], 'out_wavelength', label);
      return { from: num(p.from, 'out_wavelength.from', label, 0), to: num(p.to, 'out_wavelength.to', label, 0) };
    })();
    return {
      track: params.track,
      inColour: colour(params.in_colour, 'in_colour', label),
      outWave,
      secondPhaseAt: anchors.resolve(params.second_phase_at, words, `${label} second_phase_at`),
      incoming: beams(params.incoming, 'incoming', label, words),
      outgoing: beams(params.outgoing, 'outgoing', label, words),
    };
  }

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites, materials, shared }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    if (!tracks.has(P.track)) throw new LightRaysError(`${ctx.label} track: no number track named "${P.track}" is defined`);
    if (!ctx.shared || !ctx.shared.lattice) {
      throw new LightRaysError(`${ctx.label}: needs a "lattice" scene listed before it (the beams start at the top of the lattice). ` +
        'Put the lattice scene first in the storyboard\'s "scenes" list.');
    }
    const lattice = ctx.shared.lattice;
    const THREE = ctx.THREE;
    const { seg, lerp } = M;
    const made = [];                                   // every geometry and material made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };
    const PI = Math.PI;
    const half = (lattice.perSide - 1) / 2;            // half of the lattice's count per side (1.5 for 4 per side)

    const root = new THREE.Group();
    const sphere = geo(new THREE.SphereGeometry(1, LOOK.sphereSegments[0], LOOK.sphereSegments[1]));
    const waveOutMat = mat(new THREE.MeshBasicMaterial({ transparent: true }));
    const waveInMat = mat(new THREE.MeshBasicMaterial({ color: P.inColour, transparent: true, opacity: LOOK.inOpacity }));
    const N = LOOK.photons;
    const waveOut = [], waveIn = [];
    for (let i = 0; i < N; i++) {
      const a = new THREE.Mesh(sphere, waveOutMat); a.scale.setScalar(LOOK.outSize); root.add(a); waveOut.push(a);
      const b = new THREE.Mesh(sphere, waveInMat); b.scale.setScalar(LOOK.inSize); root.add(b); waveIn.push(b);
    }
    const col = new THREE.Color();                     // this frame's colour (set in update)

    // The strength of a beam at time t: 0 before it, rising over fade_in from its start, 1 in its middle, falling over
    // fade_out before its end, 0 after it (the eased shape the page always used).
    const beamEnv = (t, b) => seg(t, b.from, b.from + b.fadeIn) * (1 - seg(t, b.to - b.fadeOut, b.to));
    // The strength of a row: the largest of its beams at time t (the first beam, then each later one in list order).
    const rowEnv = (t, list) => {
      let m = beamEnv(t, list[0]);
      for (let k = 1; k < list.length; k++) m = Math.max(m, beamEnv(t, list[k]));
      return m;
    };
    // How far a row has grown along its path at time t: the early ramp before the second phase, the late ramp from it on.
    const growAt = (t, row) => (t < P.secondPhaseAt ? seg(t, row.growEarly[0], row.growEarly[1]) : seg(t, row.growLate[0], row.growLate[1]));

    return {
      group: root,
      update(t) {
        // Every value below is a function of t only. The number comes from the named track.
        const s = tracks.value(P.track, t);
        const lam = lerp(P.outWave.from, P.outWave.to, s);
        colors.wlColor(s, col);
        waveOutMat.color.copy(col);
        const wiOp = rowEnv(t, P.incoming.windows);
        const wiGrow = growAt(t, P.incoming);
        const woOp = rowEnv(t, P.outgoing.windows);
        const woGrow = growAt(t, P.outgoing);
        waveInMat.opacity = LOOK.inOpacity * wiOp; waveOutMat.opacity = woOp;
        // The beams' height follows the lattice: its spacing at this time, times half its count per side, plus a lift.
        const top = lattice.spacingAt(t) * half + LOOK.liftAbove;
        const late = t >= P.secondPhaseAt;
        // The white light: from its source to the bend, and the coloured light: from the lattice's top to its end.
        const a1 = new THREE.Vector3(LOOK.source[0], top + (late ? LOOK.heightSecond : LOOK.heightFirst), LOOK.source[1]);
        const b1 = new THREE.Vector3(LOOK.bend[0], top, LOOK.bend[1]);
        const d1 = b1.clone().sub(a1), L1 = d1.length(), pr1 = new THREE.Vector3(d1.y, -d1.x, 0).normalize();
        const a2 = new THREE.Vector3(LOOK.outStart[0], top, LOOK.outStart[1]);
        const b2 = new THREE.Vector3(LOOK.outEnd[0], top + LOOK.outRise, LOOK.outEnd[1]);
        const d2 = b2.clone().sub(a2), L2 = d2.length(), pr2 = new THREE.Vector3(d2.y, -d2.x, 0).normalize();
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1);
          waveIn[i].position.copy(a1).addScaledVector(d1, u).addScaledVector(pr1, LOOK.inWave.amp * Math.sin(PI * 2 * (u * L1 / LOOK.inWave.length - t * LOOK.inWave.speed)));
          waveIn[i].visible = wiOp > LOOK.opacityCut && u < wiGrow;
          waveOut[i].position.copy(a2).addScaledVector(d2, u).addScaledVector(pr2, LOOK.outWave.amp * Math.sin(PI * 2 * (u * L2 / lam - t * LOOK.outWave.speed)));
          waveOut[i].visible = woOp > LOOK.opacityCut && u < woGrow;
        }
      },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, LOOK, LightRaysError };
});
