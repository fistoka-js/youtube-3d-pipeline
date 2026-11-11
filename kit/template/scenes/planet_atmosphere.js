// Scene type "planet_atmosphere": the sea and sky seen from the ground, or a planet with a see-through air shell.
// Stage 3 (sky-blue video, scenes 1 and 7). Format: a plain script in the browser (it registers itself with window.KIT.timeline)
// and module.exports in Node (the tests). The storyboard gives: the window and the set, the view ("ground" or "planet") and
// the colours. Ground view: a lit, rippling sea in perspective (travelling waves, the sky reflected at grazing angles, glints of
// the low sun), a far coast that is a piece of the Earth asset's own land, soft clouds in three depth layers that drift, and an
// inside-facing sky dome with a haze at the horizon and a low sun; the dome's zenith and horizon colours follow "sky.keys".
// Planet view: the Earth asset (assets/earth.js: a lit globe whose land is in its surface texture) with an air shell whose
// rim glow follows "glow.keys".
// The scene adds no lights: the planet uses the storyboard's lights (engine/lights.js); the sea, sky and clouds are shaded
// by their own shaders (a sky does not take light the way a surface does). Its state is a function of time only, and the
// randomness is seeded (KIT.math.hash). See kit/README.md ("Scene catalogue") and kit/schema/scenes/planet_atmosphere.schema.json.
// This file keeps only the look of the scene.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../assets/earth.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.assets.earth);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, earthAsset) {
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
    const tex = x => { made.push(x); return x; };

    // INTERNAL look: which Earth. The planet view and the ground view's coast use the same seed, so the coast is a piece of the planet.
    const EARTH_SEED = 1, PLANET_RADIUS = 3;
    // INTERNAL look (ground view): the sea plane's size (large, so its far edge is beyond the camera's far plane); the sea's waves
    // (6 sine waves; each: its wavelength in units, its height in units); how fast they travel (a part of deep-water speed);
    // the distance from where a wave fades out, as a multiple of its wavelength (full up to LOD_NEAR times, gone by LOD_FAR times,
    // so the far sea does not shimmer with noise); the sea haze (it turns to the sky's horizon colour from HAZE_NEAR to HAZE_FAR).
    const SEA_SIZE = 1200, WAVE_SPEED = .7, LOD_NEAR = 6, LOD_FAR = 30, HAZE_NEAR = 80, HAZE_FAR = 260;
    const WAVES = [[14, .2], [7.5, .12], [4.2, .09], [2.4, .055], [1.3, .035], [.7, .02]];
    const WAVE_SUM = WAVES.reduce((s, w) => s + w[1], 0);
    // INTERNAL look: the sky dome (radius, segments), where the zenith colour is reached (as a height, 0 to 1, of the dome's
    // radius), how fast the colour rises from the horizon (a power below 1 keeps the horizon band wide), the horizon haze (how fast
    // it fades upwards, how much of it), and the sun's disc, halo and wide glow. It stands low over the sea, left of straight ahead.
    const DOME_RADIUS = 200, DOME_WIDE = 48, DOME_TALL = 32, DOME_FULL = .5, DOME_GRADIENT = .6, HAZE_FALL = 14, HAZE_AMOUNT = .55;
    const SUN_AZIMUTH = -14, SUN_ELEVATION = 3.5, SUN_COLOUR = [1.0, .86, .55];
    // INTERNAL look: the distant coast, a piece of the planet's surface (see assets/earth.js): its extent (x and z, in units), its
    // grid, how many world units are one unit on the planet (so the coast's size on the sphere), the hills' height, and how much
    // of the patch should be land (the seeded search keeps the first direction on the planet that is within that range).
    const COAST_X = 260, COAST_Z0 = 80, COAST_Z1 = 250, COAST_WIDE = 200, COAST_TALL = 64, COAST_SCALE = .0026, COAST_HILL = 5;
    const COAST_SHARE = [.22, .5];
    // INTERNAL look: the clouds, in three depth layers (near, middle, far). Each: how many, the distance (z) range, the height (y)
    // range, the size (width; the height is h times the width), the drift speed in units per second (all drift the same way; the
    // nearer layers drift faster, so the layers slide over each other), and the opacity.
    const CLOUD_LAYERS = [
      { count: 4, z: [-62, -48], y: [17, 30], w: [16, 26], h: .4, speed: 1.5, opacity: .8 },
      { count: 7, z: [-120, -100], y: [18, 34], w: [30, 46], h: .36, speed: .9, opacity: .74 },
      { count: 9, z: [-190, -160], y: [12, 40], w: [50, 80], h: .32, speed: .5, opacity: .68 },
    ];
    const CLOUD_TEX_WIDE = 128, CLOUD_TEX_TALL = 64;

    const root = new THREE.Group();                    // the timeline puts the group at its set's x position
    let update;

    if (P.view === 'ground') {
      // The sky colour as one function of a direction, in the shaders of the dome, the sea (its reflection and its far haze)
      // and the coast's haze, so all of them agree at the horizon. Uniforms: the sky's two colours, the sun's direction and colour.
      const SKY_GLSL = 'uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol;\n' +
        'vec3 skyColor(vec3 d) {\n' +
        `  float y = max(d.y, 0.0); float g = pow(clamp(y / ${DOME_FULL.toFixed(2)}, 0.0, 1.0), ${DOME_GRADIENT.toFixed(2)});\n` +
        '  vec3 c = mix(uHor, uZen, g);\n' +
        `  c = mix(c, mix(uHor, vec3(1.0), 0.2), exp(-y * ${HAZE_FALL.toFixed(1)}) * ${HAZE_AMOUNT.toFixed(2)});\n` +
        '  float s = max(dot(d, uSunDir), 0.0);\n' +
        '  c += uSunCol * (pow(s, 5.0) * 0.1 + pow(s, 50.0) * 0.3 + pow(s, 700.0) * 0.5 + smoothstep(0.9995, 0.99985, s) * 0.9) * (1.0 - 0.6 * g);\n' +
        '  return c;\n}\n';
      const sunDir = new THREE.Vector3(Math.sin(SUN_AZIMUTH * Math.PI / 180) * Math.cos(SUN_ELEVATION * Math.PI / 180),
        Math.sin(SUN_ELEVATION * Math.PI / 180), -Math.cos(SUN_AZIMUTH * Math.PI / 180) * Math.cos(SUN_ELEVATION * Math.PI / 180));
      const skyU = {
        uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
        uSunDir: { value: sunDir }, uSunCol: { value: new THREE.Vector3(...SUN_COLOUR) },
      };

      // The sky dome: the inside of a big sphere, drawn first, over everything drawn before it (the background stars, which must
      // not show through a daytime sky) and under everything else (render order 1; the sea, coast and clouds come after).
      const dome = new THREE.Mesh(geo(new THREE.SphereGeometry(DOME_RADIUS, DOME_WIDE, DOME_TALL)), mat(new THREE.ShaderMaterial({
        uniforms: skyU, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: SKY_GLSL + 'varying vec3 vP;\nvoid main() { gl_FragColor = vec4(skyColor(normalize(vP - cameraPosition)), 1.0);\n#include <colorspace_fragment>\n}',
      })));
      dome.renderOrder = 1;
      dome.frustumCulled = false;
      root.add(dome);

      // The sea: a big flat plane. The waves are not geometry: the fragment shader adds 6 travelling sine waves (seeded phases and
      // directions) to get the surface's slope at each pixel, and lights it from that slope: a darker body colour, lighter
      // water on the crests, the sky reflected more and more at grazing angles (fresnel), and the sun's glints on the wave faces
      // that catch it. Waves fade out with distance (in wavelengths), and far away the sea turns into the horizon colour.
      const waveU = [], phaseU = [];
      WAVES.forEach((w, i) => {
        const ang = (hash(10 + i) - .5) * 2.2 + (i % 2 ? .5 : -.5);       // directions spread around straight ahead
        waveU.push(new THREE.Vector4(Math.sin(ang), Math.cos(ang), 2 * Math.PI / w[0], w[1]));
        phaseU.push(hash(20 + i) * 6.28);
      });
      const seaMat = mat(new THREE.ShaderMaterial({
        uniforms: { ...skyU, uTime: { value: 0 }, uSea: { value: new THREE.Color(P.sea) }, uW: { value: waveU }, uPhi: { value: phaseU } },
        transparent: true, depthWrite: true, toneMapped: false,
        vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: SKY_GLSL + 'uniform float uTime; uniform vec3 uSea; uniform vec4 uW[6]; uniform float uPhi[6]; varying vec3 vP;\n' +
          'void main() {\n' +
          '  vec3 toCam = cameraPosition - vP; float d = length(toCam); vec3 V = toCam / d;\n' +
          '  float h = 0.0; vec2 grad = vec2(0.0);\n' +
          '  for (int i = 0; i < 6; i++) {\n' +
          '    float k = uW[i].z; float wl = 6.2831853 / k;\n' +
          `    float lod = 1.0 - smoothstep(wl * ${LOD_NEAR.toFixed(1)}, wl * ${LOD_FAR.toFixed(1)}, d);\n` +
          `    float ph = k * (uW[i].x * vP.x + uW[i].y * vP.z) + sqrt(9.8 * k) * ${WAVE_SPEED.toFixed(2)} * uTime + uPhi[i];\n` +
          '    float a = uW[i].w * lod; h += a * sin(ph); grad += a * k * cos(ph) * uW[i].xy;\n' +
          '  }\n' +
          `  float hn = h / ${WAVE_SUM.toFixed(3)};\n` +
          '  vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));\n' +
          '  float F = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);\n' +
          '  vec3 R = reflect(-V, n); R.y = abs(R.y);\n' +
          '  vec3 refl = skyColor(R);\n' +
          '  float crest = smoothstep(0.1, 0.8, hn);\n' +
          '  vec3 body = mix(uSea * 0.5, uSea * 1.15 + vec3(0.02, 0.07, 0.06), crest);\n' +
          '  vec3 Ls = normalize(vec3(uSunDir.x * 0.5, 0.8, uSunDir.z * 0.5));\n' +
          '  body *= 0.55 + 0.6 * max(dot(n, Ls), 0.0);\n' +
          '  vec3 col = mix(body, refl, F);\n' +
          '  col += uSunCol * pow(max(dot(R, uSunDir), 0.0), 220.0) * 1.1;\n' +
          '  vec3 far = skyColor(normalize(vec3(-toCam.x, 0.015, -toCam.z)));\n' +
          `  col = mix(col, far, smoothstep(${HAZE_NEAR.toFixed(1)}, ${HAZE_FAR.toFixed(1)}, d));\n` +
          '  gl_FragColor = vec4(col, 1.0);\n#include <colorspace_fragment>\n}',
      }));
      const sea = new THREE.Mesh(geo(new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE, 1, 1).rotateX(-Math.PI / 2)), seaMat);
      sea.renderOrder = 2;
      sea.frustumCulled = false;
      root.add(sea);

      // The distant coast: a patch of the planet's own surface (the same land shapes and colours as the Earth asset), laid out
      // as hills along the far horizon. A seeded search picks a spot on the planet where about a third of the patch is land,
      // so there is a real shoreline across the view. The hills are lit once (shaded by the sun's direction) and hazed in the shader.
      const earthField = earthAsset.makeLandField(EARTH_SEED);
      let centre = null;
      const tangents = c => {
        const up = Math.abs(c.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        const ex = new THREE.Vector3().crossVectors(up, c).normalize(), ez = new THREE.Vector3().crossVectors(c, ex).normalize();
        return { ex, ez };
      };
      const at = (c, ex, ez, x, z) => c.clone().addScaledVector(ex, x * COAST_SCALE).addScaledVector(ez, z * COAST_SCALE).normalize();
      for (let k = 0; k < 120 && centre === null; k++) {
        const th = hash(500 + k * 2) * 2 * Math.PI, cp = 1.6 * hash(501 + k * 2) - .8, sp = Math.sqrt(1 - cp * cp);
        const c = new THREE.Vector3(sp * Math.cos(th), cp, sp * Math.sin(th));
        const { ex, ez } = tangents(c);
        let land = 0, count = 0;
        for (let i = 0; i < 26; i++) {
          for (let j = 0; j < 9; j++) {
            const q = at(c, ex, ez, -COAST_X + 2 * COAST_X * i / 25, -(COAST_Z0 + (COAST_Z1 - COAST_Z0) * j / 8));
            if (earthField.height(q.x, q.y, q.z) > 0) land++;
            count++;
          }
        }
        const frac = land / count;
        if (frac >= COAST_SHARE[0] && frac <= COAST_SHARE[1]) centre = c;
      }
      if (centre === null) centre = new THREE.Vector3(.3, .4, .86).normalize();      // not expected: a fixed spot on the planet
      const { ex, ez } = tangents(centre);
      const nx = COAST_WIDE + 1, nz = COAST_TALL + 1;
      const cp = new Float32Array(nx * nz * 3), cc = new Float32Array(nx * nz * 3), ca = new Float32Array(nx * nz);
      const hgt = new Float32Array(nx * nz), cr = [0, 0, 0];
      const lin = v => Math.pow(v / 255, 2.2);
      const landColour = P.land === null ? colors.parseColor(DEFAULT.land) : P.land;
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const x = -COAST_X + 2 * COAST_X * i / COAST_WIDE, z = -(COAST_Z0 + (COAST_Z1 - COAST_Z0) * j / COAST_TALL);
          const q = at(centre, ex, ez, x, z), h = earthField.height(q.x, q.y, q.z), p = j * nx + i;
          const up = h > 0 ? Math.pow(Math.min(h / .5, 1.6), .9) * COAST_HILL : -1;
          hgt[p] = up;
          cp[3 * p] = x; cp[3 * p + 1] = h > 0 ? Math.max(.03, up) : -1; cp[3 * p + 2] = z;
          earthField.colourAt(h, q.x, q.y, q.z, P.sea, landColour, cr);
          cc[3 * p] = lin(cr[0]); cc[3 * p + 1] = lin(cr[1]); cc[3 * p + 2] = lin(cr[2]);
          ca[p] = M.seg(h, -.004, .012);
        }
      }
      // Shade the hills: the slope towards the sun makes a face brighter or darker.
      const toSun = new THREE.Vector3(sunDir.x, .55, sunDir.z).normalize(), nl = new THREE.Vector3();
      const stepX = 2 * COAST_X / COAST_WIDE, stepZ = (COAST_Z1 - COAST_Z0) / COAST_TALL;
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const p = j * nx + i, l = hgt[j * nx + Math.max(i - 1, 0)], r = hgt[j * nx + Math.min(i + 1, nx - 1)];
          const f = hgt[Math.max(j - 1, 0) * nx + i], b = hgt[Math.min(j + 1, nz - 1) * nx + i];
          // row j + 1 is farther away (more negative z), so the slope along z is (f - b) over two steps
          nl.set(-(r - l) / (2 * stepX), 1, -(f - b) / (2 * stepZ)).normalize();
          const lit = M.clamp(.8 + .6 * nl.dot(toSun), .5, 1.3);
          cc[3 * p] *= lit; cc[3 * p + 1] *= lit; cc[3 * p + 2] *= lit;
        }
      }
      const coastGeo = geo(new THREE.BufferGeometry());
      coastGeo.setAttribute('position', new THREE.BufferAttribute(cp, 3));
      coastGeo.setAttribute('aCol', new THREE.BufferAttribute(cc, 3));
      coastGeo.setAttribute('aAlpha', new THREE.BufferAttribute(ca, 1));
      const idx = [];
      for (let j = 0; j < nz - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      coastGeo.setIndex(idx);
      const coast = new THREE.Mesh(coastGeo, mat(new THREE.ShaderMaterial({
        uniforms: skyU, transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false,
        vertexShader: 'attribute vec3 aCol; attribute float aAlpha; varying vec3 vC; varying float vA; varying vec3 vP;\n' +
          'void main() { vC = aCol; vA = aAlpha; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: SKY_GLSL + 'varying vec3 vC; varying float vA; varying vec3 vP;\n' +
          'void main() { vec3 toP = vP - cameraPosition; float d = length(toP);\n' +
          '  vec3 sky = skyColor(normalize(vec3(toP.x, 0.015, toP.z)));\n' +
          '  float hz = smoothstep(40.0, 260.0, d) * 0.9;\n' +
          '  gl_FragColor = vec4(mix(vC, sky, hz), vA);\n#include <colorspace_fragment>\n}',
      })));
      coast.renderOrder = 3;
      coast.frustumCulled = false;
      root.add(coast);

      // The clouds: soft flat cards with a seeded cloud picture, in three depth layers. Each card drifts sideways along a long
      // loop (its position is a function of the time only; the loop is wider than the view, so the wrap is never seen). Cards face
      // +z, the camera's side, and the camera sees the layers at an angle as it moves, so they slide over each other.
      const cloudTexs = [0, 1, 2, 3].map(k => tex(cloudTexture(THREE, 700 + k * 17, CLOUD_TEX_WIDE, CLOUD_TEX_TALL)));
      const cardGeo = geo(new THREE.PlaneGeometry(1, 1));
      const clouds = [];
      CLOUD_LAYERS.forEach((L, li) => {
        const span = 2 * (Math.abs((L.z[0] + L.z[1]) / 2) + 40);
        for (let k = 0; k < L.count; k++) {
          const s = li * 100 + k * 7;
          const m = mat(new THREE.MeshBasicMaterial({ map: cloudTexs[(li + k) % cloudTexs.length], transparent: true, depthWrite: false,
            fog: false, toneMapped: false, opacity: L.opacity }));
          const w = L.w[0] + hash(s + 1) * (L.w[1] - L.w[0]);
          const mesh = new THREE.Mesh(cardGeo, m);
          mesh.scale.set(w * (hash(s + 5) < .5 ? -1 : 1), w * L.h, 1);
          mesh.renderOrder = 4 + (CLOUD_LAYERS.length - 1 - li);           // far layer first, then the nearer ones
          mesh.frustumCulled = false;
          mesh.position.set(0, L.y[0] + hash(s + 2) * (L.y[1] - L.y[0]), L.z[0] + hash(s + 3) * (L.z[1] - L.z[0]));
          root.add(mesh);
          clouds.push({ mesh, x0: hash(s + 4) * span, span, speed: L.speed });
        }
      });

      const keys = P.sky.map(k => ({ t: k.t, zen: new THREE.Color(k.zenith), hor: new THREE.Color(k.horizon) }));
      const white = new THREE.Color(0xffffff), tint = new THREE.Color();
      update = t => {
        const s = around(keys, t);
        skyU.uZen.value.copy(keys[s.a].zen).lerp(keys[s.b].zen, s.w);
        skyU.uHor.value.copy(keys[s.a].hor).lerp(keys[s.b].hor, s.w);
        seaMat.uniforms.uTime.value = t;
        tint.copy(skyU.uHor.value).lerp(white, .75);
        for (const c of clouds) {
          c.mesh.position.x = ((c.x0 + c.speed * t) % c.span + c.span) % c.span - c.span / 2;
          c.mesh.material.color.copy(tint);
        }
      };
    } else {
      // The planet: the Earth asset (a lit globe with its land in the surface texture), with its air shell. The planet turns
      // slowly. The glow's strength comes from "glow.keys" and goes to the asset as its air strength.
      const earth = earthAsset.makeEarth(THREE, { radius: PLANET_RADIUS, sea: P.sea, land: P.land, seed: EARTH_SEED, airColour: P.glow.colour });
      root.add(earth.group);
      made.push(earth);
      const glowKeys = P.glow.keys;
      update = t => {
        const s = around(glowKeys, t);
        earth.update(t, M.lerp(glowKeys[s.a].v, glowKeys[s.b].v, s.w));
      };
    }

    return {
      group: root,
      update(t) { update(t); },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  // A soft cloud picture (RGBA bytes as a DataTexture): a cloud shape from seeded noise, flat underneath and rounded on top,
  // brighter on its top and a little grey-blue underneath (the card's colour then tints it). Seeded, no canvas.
  function cloudTexture(THREE, seed, w, h) {
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      const v = (j + .5) / h;                                  // 0 = the bottom row
      for (let i = 0; i < w; i++) {
        const u = (i + .5) / w, ex = (u - .5) * 2, ey = (v - .3) * 1.7;
        const blob = 1 - (ex * ex * .9 + (ey > 0 ? ey * ey : ey * ey * 6));
        const n = earthAsset.fbm(seed, u * 5, v * 3, 0, 4) - .5;
        const a = M.sstep((blob + n * .9 - .12) / .55) * M.sstep(v / .12);
        const shade = .72 + .28 * M.sstep((v - .1) / .6);
        const p = 4 * (j * w + i);
        data[p] = data[p + 1] = data[p + 2] = Math.round(255 * shade); data[p + 3] = Math.round(255 * a);
      }
    }
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  }

  return { type: TYPE, schema, plan, build, PlanetError };
});
