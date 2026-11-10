// Scene type "planet_atmosphere": the sea and sky seen from the ground, or a planet with a see-through air shell.
// Stage 3 (sky-blue video, scenes 1 and 7). Format: a plain script in the browser (it registers itself with window.KIT.timeline)
// and module.exports in Node (the tests). The storyboard gives: the window and the set, the view ("ground" or "planet") and
// the colours. Ground view: a large sea plane with a slow wave shimmer that flattens with distance, a hazy far horizon, and an
// inside-facing sky dome whose zenith and horizon colours follow "sky.keys". Planet view: a sphere in the sea colour with a few
// land patches, and an air shell a little larger whose rim glow follows "glow.keys".
// The scene adds no lights: it uses the storyboard's lights (engine/lights.js). Its state is a function of time only, and the
// randomness is seeded (KIT.math.hash). See kit/README.md ("Scene catalogue") and kit/schema/scenes/planet_atmosphere.schema.json.
// This file keeps only the look of the scene.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors) {
  'use strict';

  const TYPE = 'planet_atmosphere';
  class PlanetError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/planet_atmosphere.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type planet_atmosphere: params',
    type: 'object',
    additionalProperties: false,
    required: ['view'],
    properties: {
      view: { enum: ['ground', 'planet'] },
      sea: { $ref: '#/$defs/colour' },
      land: { $ref: '#/$defs/colour' },
      sky: {
        type: 'object', required: ['keys'], additionalProperties: false,
        properties: { keys: { type: 'array', minItems: 1, items: { $ref: '#/$defs/skyKey' } } },
      },
      glow: {
        type: 'object', required: ['keys'], additionalProperties: false,
        properties: {
          colour: { $ref: '#/$defs/colour' },
          keys: { type: 'array', minItems: 1, items: { $ref: '#/$defs/glowKey' } },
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
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
      skyKey: {
        type: 'object', required: ['at', 'zenith', 'horizon'], additionalProperties: false,
        properties: { at: { $ref: '#/$defs/anchor' }, zenith: { $ref: '#/$defs/colour' }, horizon: { $ref: '#/$defs/colour' } },
      },
      glowKey: {
        type: 'object', required: ['at', 'v'], additionalProperties: false,
        properties: { at: { $ref: '#/$defs/anchor' }, v: { type: 'number', minimum: 0, maximum: 1 } },
      },
    },
  };

  const FIELDS = ['view', 'sea', 'land', 'sky', 'glow'];
  // The defaults (used when a param is left out). They are written as text, as the storyboard writes colours.
  const DEFAULT = { sea: '#1d5a84', land: '#7fa04e', zenith: '#2f6fc4', horizon: '#bfe0f5', glowColour: '#7fd3ff', glowV: 1 };
  const COLOUR_PATTERN = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new PlanetError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new PlanetError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new PlanetError(`${label} ${where}: missing "${k}"`);
  }
  // A colour: text only (a number is refused, as the schema says), then read by the colours module (returns the number).
  function colour(v, where, label) {
    if (typeof v !== 'string' || !COLOUR_PATTERN.test(v)) {
      throw new PlanetError(`${label} ${where}: must be text, a hex colour such as "#1a2b3c" or a colour name such as "red" ` +
        `(a number is not accepted; got ${M.describeValue(v)})`);
    }
    try { return colors.parseColor(v); } catch (e) { throw new PlanetError(`${label} ${where}: ${e.message}`); }
  }
  // A value between 0 and 1 (the glow strength).
  function unit(v, where, label) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) {
      throw new PlanetError(`${label} ${where}: must be a number from 0 (off) to 1 (full) (got ${M.describeValue(v)})`);
    }
    return v;
  }
  // The list of keys of a block (sky or glow): each key's time is an anchor, and the times go forward. read(key, i) returns the
  // key's values. Returns [{ t, ...values }].
  function keyList(list, where, label, words, allowed, read) {
    const out = [];
    list.forEach((k, i) => {
      const at = `${where}.keys[${i}]`;
      fields(k, allowed, allowed, at, label);
      const t = anchors.resolve(k.at, words, `${label} ${at}.at`);
      if (out.length > 0 && !(t > out[out.length - 1].t)) {
        throw new PlanetError(`${label} ${at}.at: time ${t} is not after the key before it (${out[out.length - 1].t}); keys must go forward in time`);
      }
      out.push({ t, ...read(k, at) });
    });
    return out;
  }

  // Reads and checks the params. Returns plain values only: colours as numbers (0xrrggbb), times in seconds. No three.js needed.
  // Throws PlanetError (or the anchor's own error), naming the scene and the param path.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, ['view'], 'params', label);
    if (!['ground', 'planet'].includes(params.view)) {
      throw new PlanetError(`${label} view: must be "ground" (the sea and sky, seen from the ground) or "planet" (a planet with its air shell); ` +
        `you gave ${M.describeValue(params.view)}`);
    }
    const ground = params.view === 'ground';
    if (ground && params.glow !== undefined) throw new PlanetError(`${label} glow: only for view "planet" (the air shell); leave it out for view "ground"`);
    if (ground && params.land !== undefined) throw new PlanetError(`${label} land: only for view "planet"; leave it out for view "ground"`);
    if (!ground && params.sky !== undefined) throw new PlanetError(`${label} sky: only for view "ground" (the sky dome); leave it out for view "planet"`);
    const sea = params.sea === undefined ? defaultColour(DEFAULT.sea) : colour(params.sea, 'sea', label);
    const out = { view: params.view, sea, land: null, sky: null, glow: null };
    if (ground) {
      if (params.sky === undefined) {
        out.sky = [{ t: 0, zenith: defaultColour(DEFAULT.zenith), horizon: defaultColour(DEFAULT.horizon) }];
      } else {
        fields(params.sky, ['keys'], ['keys'], 'sky', label);
        if (!Array.isArray(params.sky.keys) || params.sky.keys.length < 1) throw new PlanetError(`${label} sky.keys: must be a list with at least one key`);
        out.sky = keyList(params.sky.keys, 'sky', label, words, ['at', 'zenith', 'horizon'], (k, at) => ({
          zenith: colour(k.zenith, `${at}.zenith`, label), horizon: colour(k.horizon, `${at}.horizon`, label),
        }));
      }
    } else {
      out.land = params.land === undefined ? defaultColour(DEFAULT.land) : colour(params.land, 'land', label);
      if (params.glow === undefined) {
        out.glow = { colour: defaultColour(DEFAULT.glowColour), keys: [{ t: 0, v: DEFAULT.glowV }] };
      } else {
        fields(params.glow, ['colour', 'keys'], ['keys'], 'glow', label);
        const glowColour = params.glow.colour === undefined ? defaultColour(DEFAULT.glowColour) : colour(params.glow.colour, 'glow.colour', label);
        if (!Array.isArray(params.glow.keys) || params.glow.keys.length < 1) throw new PlanetError(`${label} glow.keys: must be a list with at least one key`);
        out.glow = {
          colour: glowColour,
          keys: keyList(params.glow.keys, 'glow', label, words, ['at', 'v'], (k, at) => ({ v: unit(k.v, `${at}.v`, label) })),
        };
      }
    }
    return out;
  }
  // The number of a default colour (the defaults above are valid colours, so this never throws). Unlike colour(), it checks nothing.
  function defaultColour(text) { return colors.parseColor(text); }

  // The two keys either side of t, and the eased weight between them (0 at the first key, 1 at the second). Before the first
  // key and after the last one, the value is held: a = b and w = 0. Pure: it depends only on t.
  function around(keys, t) {
    if (t <= keys[0].t) return { a: 0, b: 0, w: 0 };
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i].t) return { a: i - 1, b: i, w: M.seg(t, keys[i - 1].t, keys[i].t) };
    }
    const last = keys.length - 1;
    return { a: last, b: last, w: 0 };
  }

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE;
    const { hash } = M;
    const made = [];                                   // every geometry, material and texture made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };

    // INTERNAL look (not per video). The sea: its size, its segments, and its wave (height, speed, and the distance at which
    // the waves flatten out: full height up to WAVE_FLAT_NEAR, none beyond WAVE_FLAT_FAR).
    // The sea is 240 units across, so its edge is 120 units from the middle. The haze below is already complete at 120 units
    // (HAZE_FAR), so the edge is see-through and shows the sky's horizon colour, not a dull, lit strip.
    const SEA_SIZE = 240, SEA_SEGMENTS = 120;
    const WAVE_HEIGHT = .12, WAVE_SPEED = .9, WAVE_FLAT_NEAR = 8, WAVE_FLAT_FAR = 60;
    // INTERNAL look: the wave bands. Each vertex's wave height (-1 trough to 1 crest) is put in 3 steps each way, so the crests
    // are a lighter blue band and the troughs a darker one. The bands are weak within BAND_CALM_NEAR of the middle and full
    // from BAND_FULL_NEAR on, so the sea under the camera (the bottom of the frame, where the captions are) stays calm.
    const CREST_COLOUR = '#8fd3ff', TROUGH_COLOUR = '#0c3d66', CREST_MIX = .4, TROUGH_MIX = .5, BAND_CALM_NEAR = 3, BAND_FULL_NEAR = 10;
    // INTERNAL look: the sea turns into the horizon colour and fades to see-through with distance (from HAZE_NEAR to HAZE_FAR),
    // so the far horizon is soft and meets the sky dome's horizon colour.
    const HAZE_NEAR = 30, HAZE_FAR = 120;
    // INTERNAL look: the sky dome (its radius, its segments), the height (as a part of the radius) where the zenith colour is
    // reached, and how fast the colour rises from the horizon (a power below 1 keeps the horizon band wider).
    const DOME_RADIUS = 200, DOME_WIDE = 48, DOME_TALL = 24, DOME_FULL = .5, DOME_GRADIENT = .6;
    // INTERNAL look: the planet (its radius, segments, surface, and its slow turn in radians per second), and the land patches
    // (at most LAND_PATCHES; each is a seeded direction at least LAND_SPACING apart from the others, as unit vectors, so
    // no two patches overlap; LAND_TRIES is how many seeded directions are tried; the patch's radius, its length and its
    // thickness, and how far it sits into the surface).
    const PLANET_RADIUS = 3, PLANET_WIDE = 64, PLANET_TALL = 48, PLANET_ROUGHNESS = .6, PLANET_SPIN = .08;
    const LAND_PATCHES = 8, LAND_TRIES = 200, LAND_SPACING = .9, LAND_RADIUS = .6, LAND_LENGTH = 1.6, LAND_THICKNESS = .3, LAND_SURFACE = -.07;
    // INTERNAL look: the air shell (its size against the planet), the glow's strength at full (glow v = 1), and its falloff
    // outwards from the planet's edge (the power of the rim term). No haze over the disc: the shell is drawn from the inside
    // (its back faces), so only the ring outside the planet's edge shows, and the planet's face is not tinted.
    const AIR_SCALE = 1.14, GLOW_STRENGTH = 1.6, GLOW_POWER = 2.5;
    // The rim's value at the planet's edge, for a camera a long way off: |dot(normal, view)| = sqrt(1 - 1/AIR_SCALE^2) there.
    // The shader divides by it, so the rim is 1 at the planet's edge. The camera is 12 to 15 units away, not infinitely far,
    // so this is an approximation; the shader clamps the value to 1.
    const LIMB = Math.sqrt(1 - 1 / (AIR_SCALE * AIR_SCALE));

    const root = new THREE.Group();                    // the timeline puts the group at its set's x position
    let update;

    if (P.view === 'ground') {
      // The sea: a flat plane in the x-z plane, its vertices moved each frame by a sum of three sine waves with seeded phases.
      // The material is diffuse only (Lambert: no shine). A shiny material put a white glare on the sea and a grey band at the
      // far edge (where the view is at a grazing angle), so the sea is lit like a matt surface and its colour comes from the bands.
      const seaGeo = geo(new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE, SEA_SEGMENTS, SEA_SEGMENTS));
      seaGeo.rotateX(-Math.PI / 2);
      const sp = seaGeo.attributes.position, n = sp.count;
      // Each vertex has a colour and an alpha (4 values): the far sea fades out (see HAZE_NEAR), so the dome behind it shows through
      // and the horizon is exactly the sky's colour. A lit surface would be darker than the unlit sky there.
      const baseX = new Float32Array(n), baseZ = new Float32Array(n), seaRGBA = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { baseX[i] = sp.getX(i); baseZ[i] = sp.getZ(i); }
      seaGeo.setAttribute('color', new THREE.BufferAttribute(seaRGBA, 4));
      root.add(new THREE.Mesh(seaGeo, mat(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, transparent: true }))));

      // The sky dome: the inside of a big sphere, its vertex colours set each frame from the horizon colour (at the bottom
      // edge) to the zenith colour (at the top). The colour is not lit, because a sky does not take light the way a surface does.
      const domeGeo = geo(new THREE.SphereGeometry(DOME_RADIUS, DOME_WIDE, DOME_TALL));
      const dp = domeGeo.attributes.position, dn = dp.count;
      const domeF = new Float32Array(dn), domeRGB = new Float32Array(dn * 3);
      for (let i = 0; i < dn; i++) domeF[i] = Math.pow(M.clamp(dp.getY(i) / (DOME_RADIUS * DOME_FULL)), DOME_GRADIENT);
      domeGeo.setAttribute('color', new THREE.BufferAttribute(domeRGB, 3));
      root.add(new THREE.Mesh(domeGeo, mat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false }))));

      const keys = P.sky.map(k => ({ t: k.t, zen: new THREE.Color(k.zenith), hor: new THREE.Color(k.horizon) }));
      const seaBase = new THREE.Color(P.sea), zenNow = new THREE.Color(), horNow = new THREE.Color(), tmp = new THREE.Color();
      const crest = new THREE.Color(CREST_COLOUR), trough = new THREE.Color(TROUGH_COLOUR);
      const ph = [hash(1) * 6.28, hash(2) * 6.28, hash(3) * 6.28];   // the wave phases (seeded, fixed for the scene)
      update = t => {
        const s = around(keys, t);
        zenNow.copy(keys[s.a].zen).lerp(keys[s.b].zen, s.w);
        horNow.copy(keys[s.a].hor).lerp(keys[s.b].hor, s.w);
        for (let i = 0; i < dn; i++) {
          tmp.copy(horNow).lerp(zenNow, domeF[i]);
          domeRGB[3 * i] = tmp.r; domeRGB[3 * i + 1] = tmp.g; domeRGB[3 * i + 2] = tmp.b;
        }
        domeGeo.attributes.color.needsUpdate = true;
        for (let i = 0; i < n; i++) {
          const x = baseX[i], z = baseZ[i], d = Math.hypot(x, z);
          const amp = WAVE_HEIGHT * (1 - M.seg(d, WAVE_FLAT_NEAR, WAVE_FLAT_FAR));
          const wave = (Math.sin(x * .45 + t * WAVE_SPEED + ph[0]) + .6 * Math.sin(z * .7 - t * .7 + ph[1]) +
            .4 * Math.sin((x + z) * 1.3 + t * 1.3 + ph[2])) / 2;     // -1 (trough) to 1 (crest) at most
          sp.setY(i, amp * wave);
          // The band: the wave height in 3 steps each way, weaker near the camera (see BAND_CALM_NEAR).
          const band = Math.round(wave * 3) / 3, near = M.seg(d, BAND_CALM_NEAR, BAND_FULL_NEAR);
          tmp.copy(seaBase).lerp(crest, Math.max(band, 0) * CREST_MIX * near).lerp(trough, Math.max(-band, 0) * TROUGH_MIX * near);
          const haze = M.seg(d, HAZE_NEAR, HAZE_FAR);
          tmp.lerp(horNow, haze);
          seaRGBA[4 * i] = tmp.r; seaRGBA[4 * i + 1] = tmp.g; seaRGBA[4 * i + 2] = tmp.b; seaRGBA[4 * i + 3] = 1 - haze;
        }
        sp.needsUpdate = true;
        seaGeo.attributes.color.needsUpdate = true;
        seaGeo.computeVertexNormals();
      };
    } else {
      // The planet: a sphere in the sea colour, with land patches. Each patch is a flat oval placed on the surface at a seeded
      // direction and turned to lie along it. The planet turns slowly, so the patches move.
      const planetGroup = new THREE.Group();
      root.add(planetGroup);
      planetGroup.add(new THREE.Mesh(geo(new THREE.SphereGeometry(PLANET_RADIUS, PLANET_WIDE, PLANET_TALL)),
        mat(new THREE.MeshStandardMaterial({ color: P.sea, roughness: PLANET_ROUGHNESS }))));
      const landGeo = geo(new THREE.SphereGeometry(LAND_RADIUS, 24, 16));
      landGeo.scale(LAND_LENGTH, 1, LAND_THICKNESS);
      // The land is a matt (Lambert) material, not Standard, so it has no shine. This lowers the pale sheen on the patches a little.
      const landMat = mat(new THREE.MeshLambertMaterial({ color: P.land }));
      // The seeded directions: a try is kept only if it is at least LAND_SPACING from every patch kept so far, so the patches
      // do not overlap. At most LAND_PATCHES are kept.
      const dirs = [];
      for (let k = 0; k < LAND_TRIES && dirs.length < LAND_PATCHES; k++) {
        const theta = hash(k * 2 + 1) * 2 * Math.PI, cosPhi = 2 * hash(k * 2 + 2) - 1, sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
        const dir = new THREE.Vector3(sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta));
        if (dirs.every(d => d.distanceTo(dir) >= LAND_SPACING)) dirs.push(dir);
      }
      for (const dir of dirs) {
        const patch = new THREE.Mesh(landGeo, landMat);
        patch.position.copy(dir).multiplyScalar(PLANET_RADIUS + LAND_SURFACE);
        patch.lookAt(patch.position.clone().add(dir));    // its flat side (z) faces out, along the surface normal
        planetGroup.add(patch);
      }

      // The air shell: a see-through sphere a little larger than the planet, drawn from the inside (BackSide). The planet
      // hides the far side of the shell, so only the ring outside the planet's edge shows, and it is brightest at the edge
      // (the rim) and falls off outwards. The colour is added on top (additive). The strength is set each frame from "glow".
      const glowKeys = P.glow.keys;
      const shellMat = mat(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(P.glow.colour) }, uStrength: { value: 0 }, uLimb: { value: LIMB } },
        side: THREE.BackSide,
        vertexShader: 'varying vec3 vN; varying vec3 vV;\n' +
          'void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); ' +
          'vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 uColor; uniform float uStrength; uniform float uLimb; varying vec3 vN; varying vec3 vV;\n' +
          'void main() { float f = clamp(abs(dot(normalize(vN), normalize(vV))) / uLimb, 0.0, 1.0); ' +
          'float rim = pow(f, ' + GLOW_POWER + '); ' +
          'float a = clamp(rim * uStrength, 0.0, 1.0);\n' +
          'gl_FragColor = vec4(uColor, a);\n#include <colorspace_fragment>\n}',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      const shell = new THREE.Mesh(geo(new THREE.SphereGeometry(PLANET_RADIUS * AIR_SCALE, PLANET_WIDE, PLANET_TALL)), shellMat);
      root.add(shell);
      update = t => {
        planetGroup.rotation.y = PLANET_SPIN * t;
        const s = around(glowKeys, t);
        const v = M.lerp(glowKeys[s.a].v, glowKeys[s.b].v, s.w);
        shell.visible = v > .01;
        shellMat.uniforms.uStrength.value = v * GLOW_STRENGTH;
      };
    }

    return {
      group: root,
      update(t) { update(t); },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, PlanetError };
});
