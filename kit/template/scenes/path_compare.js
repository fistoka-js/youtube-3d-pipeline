// Scene type "path_compare": the noon path and the sunset path of sunlight through the air, both ending at the same dot
// (stage 3, sky-blue video, scene 6). A side view of the Earth as a big solid body: its curved surface crosses the frame, a
// see-through air shell follows the curve (its top edge soft), and a small glowing dot on top of the curve stands for the
// viewer. A noon sun (assets/sun.js) high above the dot sends a white beam straight down through the thin air. A low sun
// sits on the dot's horizon (a faint dashed level line through the dot, which sits just above the ground), far to the left; it
// sends a long beam along that line, a far longer way inside the air. Over the "scatter" window blue sparks leave the long
// beam and the beam turns from white to yellow, orange and red along its length; over "arrive" the dot takes the red-orange.
// Every glow (the air, the horizon glow, the dot glow) fades to zero at its edges; the beams and the line are soft too.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The scene adds no lights: it uses the storyboard's lights (engine/lights.js). Its state is a function of time only, and the
// spark paths are seeded (KIT.math.hash). See kit/README.md ("Scene catalogue") and kit/schema/scenes/path_compare.schema.json.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'),
      require('../assets/sun.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.assets.sun);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, sunAsset) {
  'use strict';

  const TYPE = 'path_compare';
  class PathError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/path_compare.schema.json (a test checks they match).
  // The size bounds are chosen so that every allowed drawing fits the width a camera 12 units away sees (see layout()).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type path_compare: params',
    type: 'object',
    additionalProperties: false,
    required: ['noon_in', 'sun_low', 'long_beam', 'scatter', 'arrive'],
    properties: {
      earth: {
        type: 'object', additionalProperties: false,
        properties: { radius: { type: 'number', minimum: 3, maximum: 6 }, colour: { $ref: '#/$defs/colour' } },
      },
      air: {
        type: 'object', additionalProperties: false,
        properties: { thickness: { type: 'number', minimum: 0.3, maximum: 0.9 }, colour: { $ref: '#/$defs/colour' } },
      },
      noon_in: { $ref: '#/$defs/anchor' },
      glow: { $ref: '#/$defs/window' },
      sun_low: { $ref: '#/$defs/anchor' },
      long_beam: { $ref: '#/$defs/window' },
      noon_dim: { $ref: '#/$defs/window' },
      scatter: { $ref: '#/$defs/window' },
      arrive: { $ref: '#/$defs/window' },
      sparks: { type: 'integer', minimum: 0, maximum: 120 },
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
      window: {
        type: 'object', required: ['from', 'to'], additionalProperties: false,
        properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } },
      },
    },
  };

  const FIELDS = Object.keys(schema.properties);
  const COLOUR_PATTERN = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;
  const SIZE = { radius: [3, 6], thickness: [0.3, 0.9] };
  // The defaults (used when a param is left out), written as text, as the storyboard writes colours.
  const DEFAULT = { radius: 5, earth: '#2f6a46', thickness: 0.8, air: '#4a90ff', sparks: 40 };

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new PathError(`${label} ${where}: must be an object (got ${M.describeValue(obj)})`);
    }
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new PathError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new PathError(`${label} ${where}: missing "${k}"`);
  }
  // A number from lo to hi (whole: a whole number only).
  function num(v, where, lo, hi, whole, label) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi || (whole && !Number.isInteger(v))) {
      throw new PathError(`${label} ${where}: must be a ${whole ? 'whole number' : 'number'} from ${lo} to ${hi} ` +
        `(got ${M.describeValue(v)})`);
    }
    return v;
  }
  // A colour: text only (a number is refused, as the schema says), then read by the colours module (returns the number).
  function colour(v, where, label) {
    if (typeof v !== 'string' || !COLOUR_PATTERN.test(v)) {
      const why = typeof v === 'number' ? 'a number is not accepted; '
        : typeof v === 'string' ? 'not a hex colour or a name; ' : '';
      throw new PathError(`${label} ${where}: must be text, a hex colour such as "#1a2b3c" or a colour name such as "red" ` +
        `(${why}got ${M.describeValue(v)})`);
    }
    try { return colors.parseColor(v); } catch (e) {
      throw new PathError(`${label} ${where}: not a colour name the kit knows; write a hex colour such as "#1a2b3c" or one ` +
        `of these names: ${Object.keys(colors.NAMED).join(', ')} (got ${M.describeValue(v)})`);
    }
  }
  // A window: two anchors, resolved to seconds, with "from" before "to". Returns { from, to }.
  function windowOf(w, where, words, label) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new PathError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return { from, to };
  }

  // Reads and checks the params. Returns plain values only: colours as numbers (0xrrggbb), times in seconds, sizes in units.
  // Throws PathError (or the anchor's own error), naming the scene and the param path.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, schema.required, 'params', label);
    const earth = params.earth === undefined ? {} : params.earth, air = params.air === undefined ? {} : params.air;
    fields(earth, ['radius', 'colour'], [], 'earth', label);
    fields(air, ['thickness', 'colour'], [], 'air', label);
    const size = (v, k, where) => (v === undefined ? DEFAULT[k] : num(v, where, SIZE[k][0], SIZE[k][1], false, label));
    const out = {
      radius: size(earth.radius, 'radius', 'earth.radius'),
      earth: colour(earth.colour === undefined ? DEFAULT.earth : earth.colour, 'earth.colour', label),
      thickness: size(air.thickness, 'thickness', 'air.thickness'),
      air: colour(air.colour === undefined ? DEFAULT.air : air.colour, 'air.colour', label),
      noonIn: anchors.resolve(params.noon_in, words, `${label} noon_in`),
      glow: params.glow === undefined ? null : windowOf(params.glow, 'glow', words, label),
      sunLow: anchors.resolve(params.sun_low, words, `${label} sun_low`),
      longBeam: windowOf(params.long_beam, 'long_beam', words, label),
      noonDim: params.noon_dim === undefined ? null : windowOf(params.noon_dim, 'noon_dim', words, label),
      scatter: windowOf(params.scatter, 'scatter', words, label),
      arrive: windowOf(params.arrive, 'arrive', words, label),
      sparks: params.sparks === undefined ? DEFAULT.sparks : num(params.sparks, 'sparks', 0, 120, true, label),
    };
    // The long beam leaves the low sun, and the sparks leave the whole long beam, so their times follow each other.
    if (out.longBeam.from < out.sunLow) {
      throw new PathError(`${label} long_beam: "from" (${out.longBeam.from} s) must not be before sun_low ` +
        `(${out.sunLow} s); the beam leaves the low sun`);
    }
    if (out.scatter.from < out.longBeam.to) {
      throw new PathError(`${label} scatter: "from" (${out.scatter.from} s) must not be before the end of long_beam ` +
        `(${out.longBeam.to} s); the sparks leave the whole beam`);
    }
    // The dot takes the colour the long beam turns, so it does not turn before the beam starts to (scatter's start).
    if (out.arrive.from < out.scatter.from) {
      throw new PathError(`${label} arrive: "from" (${out.arrive.from} s) must not be before the start of scatter ` +
        `(${out.scatter.from} s); the dot takes the colour the beam turns`);
    }
    return out;
  }

  // INTERNAL look (not per video), in scene units (the stills camera is 12 units away in the wide shots). The layout: the low
  // sun sits SUN_GAP beyond the point where the dot's horizon line leaves the air; the noon sun NOON_GAP above the air's top,
  // straight above the dot. SUN_REACH is how far a sun's halo reaches from its middle (sun.js: 4.2 core radii; a test checks).
  const SUN_GAP = 0.75, NOON_GAP = 2.3, SUN_RADIUS = 0.32, SUN_REACH = 4.2 * 0.32, SUN_GROW = 0.5;
  const LOW_CORE = 0xffe2b8, LOW_GLOW = 0xff9a4a;                 // the low sun is warmer than the noon sun
  // The Earth: a whole lit disc (it crosses the frame and is solid to its middle), darker by up to GROUND_SHADE toward
  // SHADE_DEPTH below the dot, lighter by RIM_LIGHT at its surface (fading over its outermost ring of EARTH_RINGS), with a
  // faint glow of its own (so its face is never a flat grey under the lights).
  const EARTH_SEGMENTS = 256, EARTH_RINGS = 32, GROUND_SHADE = 0.55, SHADE_DEPTH = 3.5, RIM_LIGHT = 0.3, EARTH_GLOW = 0.35;
  // The air: its strength (alpha) near the ground, the soft top (it fades from AIR_SOFT[0] to AIR_SOFT[1] times the
  // thickness above the ground, so it is about half strength at the thickness), and a brighter line along the ground (RIM_A,
  // RIM_W wide). The air shell starts AIR_BELOW under the surface so it meets the ground with no gap.
  const AIR_A = 0.26, AIR_SOFT = Object.freeze([0.5, 1.4]), RIM_A = 0.08, RIM_W = 0.035, AIR_BELOW = 0.12;
  // The dot's horizon line: from LINE_PAST beyond the low sun to LINE_RIGHT right of the dot, LINE_HALF half wide, dashes
  // LINE_DASH apart (on for LINE_ON of each; each dash fades in over the first LINE_FADE of the spacing and out over the
  // LINE_FADE before LINE_ON), soft over LINE_SOFT units at both ends, drawn over what lies behind (normal blending) in a
  // pale colour at most LINE_A strong.
  const LINE_PAST = 0.6, LINE_RIGHT = 1.2, LINE_HALF = 0.022, LINE_DASH = 0.2, LINE_ON = 0.55, LINE_FADE = 0.15;
  const LINE_SOFT = 0.5;
  const LINE_A = 0.45, LINE_COLOUR = 0xdfe6ff;
  // The beams: drawn over what lies behind them (normal blending, so the blue air does not tint them), half width BEAM_HALF,
  // at most BEAM_A strong on their middle line, white as BEAM_WHITE; the soft start (BEAM_IN units from the sun's middle),
  // the soft end at the dot (BEAM_OUT units), and the soft head while growing.
  const BEAM_HALF = 0.18, BEAM_A = 0.85, BEAM_WHITE = 0.9, BEAM_IN = 1.1, BEAM_OUT = 0.35, BEAM_HEAD = 0.45;
  // The colours along the long beam on the 0 to 1 scale of the colour rule (wlColor): yellow, orange and red; before the air
  // it is white, and it reaches the red WARM_AT of the way through the air. Over "noon_dim" the noon beam dims to
  // NOON_BEAM_DIM and the noon sun to NOON_SUN_DIM of its strength.
  const WL_YELLOW = 0.55, WL_ORANGE = 0.85, WL_RED = 0.97, WARM_AT = 0.7, NOON_BEAM_DIM = 0.35, NOON_SUN_DIM = 0.6;
  // The horizon glow: a soft warm ellipse round the low sun (half width, half height, peak strength, colour); once the low sun
  // is in, it drops by GLOW_UNDER_SUN of its strength (the sun's own halo takes over).
  const GLOW_W = 1.2, GLOW_H = 0.7, GLOW_PEAK = 0.7, GLOW_COLOUR = 0xff8a3d, GLOW_UNDER_SUN = 0.6;
  // The dot: its height above the ground; a soft core (radius DOT_CORE) drawn over what lies behind it; a soft additive
  // glow round it (radius, strength); its pale colour; its warm colour is the long beam's red end (WL_RED). Both colours
  // are scaled so their brightest channel is DOT_PEAK (below 1). It grows DOT_GROW times once warm.
  const DOT_LIFT = 0.1, DOT_CORE = 0.16, DOT_GLOW = 0.55, DOT_GLOW_BRIGHT = 0.2, DOT_PALE = 0xfff1d6, DOT_PEAK = 0.94;
  const DOT_GROW = 1.35;
  // The sparks: their life (s), speed (units per second, seeded), trail points and spacing (s), size, their angle off the
  // beam (upwards, into the sky, between SPARK_ANGLE[0] and [1] of a half turn), and where on the long beam they start
  // (SPARK_ALONG: shares of the part inside the air, from where the beam enters it to the dot). They are soft points with
  // a solid middle (SPARK_SOLID of their radius), drawn with normal blending in the rule blue (wavelength 0, unlightened),
  // not tone-mapped (as every glow here), so the screen shows that blue.
  const SPARK_LIFE = 0.9, SPARK_SPEED = [0.8, 1.4], SPARK_TRAIL = 5, SPARK_STEP = 0.05, SPARK_SIZE = 0.32;
  const SPARK_ANGLE = [0.2, 0.8], SPARK_ALONG = [0.08, 0.92], SPARK_SOLID = 0.35, SEED_SPARK = 9100;

  // Where everything sits, from the earth's radius R and the air's thickness h (group units; the dot at (D, 0)). The dot sits
  // DOT_LIFT above the ground, so the earth's middle is R + DOT_LIFT below it, and the dot's horizon is the line y = 0 (it
  // touches the circle of radius R + DOT_LIFT at the dot, not the ground). L is
  // the length of the low sun's path inside the air: that line leaves the air where it meets the circle R + h, so
  // L = sqrt((R + h)^2 - (R + DOT_LIFT)^2). left and right are the drawing's outer edges (the horizon glow, the line and the
  // halos included); the drawing is centred on x = 0, and width = right - left.
  function layout(R, h) {
    const L = Math.sqrt((R + h) ** 2 - (R + DOT_LIFT) ** 2), D = (L + SUN_GAP) / 2;
    const left = -D - Math.max(GLOW_W, LINE_PAST, SUN_REACH), right = D + Math.max(LINE_RIGHT, SUN_REACH);
    return { L, D, dot: [D, 0], low: [-D, 0], noon: [D, h - DOT_LIFT + NOON_GAP], centre: [D, -R - DOT_LIFT],
      line: [-D - LINE_PAST, D + LINE_RIGHT], left, right, width: right - left };
  }

  const VERT = 'varying vec2 vUv; varying vec2 vP; void main() { vUv = uv; vP = position.xy; ' +
    'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

  // Builds the scene's objects (three.js). ctx: { THREE, words, label }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  // Draw order (renderOrder): the additive glows (horizon glow, sun halos and rays, air) 0 and 1, the line 1.2, the beams
  // 1.5, the sun cores 2, the Earth 3 (it covers what lies below its surface), the dot glow 4, the sparks 5, the dot 6.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE;
    const G = layout(P.radius, P.thickness);
    const made = [];                                    // every geometry, material and texture made here, freed by dispose()
    const keep = x => { made.push(x); return x; };
    const root = new THREE.Group();                     // the timeline puts the group at its set's x position
    const rule = s => { const c = colors.wlColor(s, new THREE.Color()); return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b)); };
    const shader = (uniforms, fragment, extra) => keep(new THREE.ShaderMaterial(Object.assign({ uniforms, vertexShader: VERT,
      fragmentShader: fragment + '\n#include <colorspace_fragment>\n}', transparent: true, depthWrite: false, toneMapped: false },
    extra)));
    const additive = { blending: THREE.AdditiveBlending };

    // The Earth: a whole disc, lit (Standard), solid; darker deeper below the dot and lighter at its surface (vertex colours).
    const gg = keep(new THREE.RingGeometry(0, P.radius, EARTH_SEGMENTS, EARTH_RINGS)), gp = gg.attributes.position;
    const rgb = new Float32Array(3 * gp.count), base = new THREE.Color(P.earth);
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i), y = gp.getY(i), deep = M.clamp((P.radius + DOT_LIFT - y) / SHADE_DEPTH);
      const rim = Math.hypot(x, y) > P.radius - 1e-6 ? RIM_LIGHT : 0;
      const c = base.clone().multiplyScalar((1 - GROUND_SHADE * deep) * (1 + rim));
      rgb.set([c.r, c.g, c.b], 3 * i);
    }
    gg.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    const ground = new THREE.Mesh(gg, keep(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true,
      depthWrite: false, roughness: 0.85, metalness: 0, emissive: base, emissiveIntensity: EARTH_GLOW })));
    ground.name = 'ground';
    // The air: a whole ring round the Earth with a soft top and a brighter line along the ground. Added on top.
    const airTop = P.radius + AIR_SOFT[1] * P.thickness;
    const air = new THREE.Mesh(keep(new THREE.RingGeometry(P.radius - AIR_BELOW, airTop, EARTH_SEGMENTS, 1)),
      shader({ uColor: { value: new THREE.Color(P.air) }, uR: { value: P.radius }, uH: { value: P.thickness } },
        'uniform vec3 uColor; uniform float uR, uH; varying vec2 vP;\n' +
        'void main() { float d = length(vP) - uR;\n' +
        `float body = smoothstep(-${AIR_BELOW.toFixed(3)}, 0.02, d) * ` +
        `(1.0 - smoothstep(${AIR_SOFT[0].toFixed(3)} * uH, ${AIR_SOFT[1].toFixed(3)} * uH, d));\n` +
        `float line = exp(-d * d / ${(RIM_W * RIM_W).toFixed(6)}) *\n` +
        `smoothstep(-${AIR_BELOW.toFixed(3)}, -${(AIR_BELOW / 2).toFixed(3)}, d);\n` +
        `gl_FragColor = vec4(uColor, ${AIR_A.toFixed(3)} * body + ${RIM_A.toFixed(3)} * line);`, additive));
    air.name = 'air';
    for (const o of [ground, air]) { o.position.set(G.centre[0], G.centre[1], 0); root.add(o); }
    air.renderOrder = 1; ground.renderOrder = 3;

    // The suns: the noon sun straight above the dot, the low sun on the dot's horizon line to the left.
    const noonSun = sunAsset.makeSun(THREE, { radius: SUN_RADIUS });
    const lowSun = sunAsset.makeSun(THREE, { radius: SUN_RADIUS, core: LOW_CORE, glow: LOW_GLOW });
    noonSun.group.name = 'sun-noon'; lowSun.group.name = 'sun-low';
    noonSun.group.position.set(G.noon[0], G.noon[1], 0); lowSun.group.position.set(G.low[0], G.low[1], 0);
    root.add(noonSun.group, lowSun.group);

    // The horizon glow: a soft warm ellipse round the low sun (zero at its edge). Added on top.
    const soft = 'uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;\n' +
      'void main() { float q = min(1.0, length(vUv - 0.5) * 2.0);\n' +
      'gl_FragColor = vec4(uColor, (1.0 - q) * (1.0 - q) * uStrength);';
    const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 * GLOW_W, 2 * GLOW_H)),
      shader({ uColor: { value: new THREE.Color(GLOW_COLOUR) }, uStrength: { value: 0 } }, soft, additive));
    glow.name = 'horizon-glow';
    glow.position.set(G.low[0], G.low[1], -0.05);
    root.add(glow);

    // The dot's horizon line: soft dashes along y = 0, soft at both ends, drawn over what lies behind it.
    const lineLength = G.line[1] - G.line[0];
    const line = new THREE.Mesh(keep(new THREE.PlaneGeometry(lineLength, 2 * LINE_HALF)), shader(
      { uColor: { value: new THREE.Color(LINE_COLOUR) }, uStrength: { value: 0 }, uLength: { value: lineLength } },
      'uniform vec3 uColor; uniform float uStrength, uLength; varying vec2 vUv;\n' +
      'void main() { float r = abs(vUv.y - 0.5) * 2.0; float x = vUv.x * uLength;\n' +
      `float f = fract(x / ${LINE_DASH.toFixed(3)});\n` +
      `float dash = smoothstep(0.0, ${LINE_FADE.toFixed(3)}, f) *\n` +
      `(1.0 - smoothstep(${(LINE_ON - LINE_FADE).toFixed(3)}, ${LINE_ON.toFixed(3)}, f));\n` +
      `float ends = smoothstep(0.0, ${LINE_SOFT.toFixed(3)}, x) *\n` +
      `(1.0 - smoothstep(uLength - ${LINE_SOFT.toFixed(3)}, uLength, x));\n` +
      `gl_FragColor = vec4(uColor, ${LINE_A.toFixed(3)} * (1.0 - r) * (1.0 - r) * dash * ends * uStrength);`, {}));
    line.name = 'horizon-line';
    line.position.set((G.line[0] + G.line[1]) / 2, 0, 0.01);
    line.renderOrder = 1.2;
    root.add(line);

    // A beam: a flat square stretched from a sun to the dot, drawn over what lies behind it. Across, it is strongest on its
    // middle line and zero at its sides; along, it fades in over its first uIn and out from uOut (shares of its length),
    // with a soft growing head. Its colour: white up to uAir (where it enters the air), then toward yellow, orange and red
    // at its end, as far as uRedden (0 to 1) has gone: at 0 it is white all along.
    const unit = keep(new THREE.PlaneGeometry(1, 1));
    const yellow = rule(WL_YELLOW), orange = rule(WL_ORANGE), red = rule(WL_RED);
    const beam = (from, to, name) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]), angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
      const u = { uWhite: { value: new THREE.Color(BEAM_WHITE, BEAM_WHITE, BEAM_WHITE) }, uYellow: { value: yellow },
        uOrange: { value: orange }, uRed: { value: red }, uStrength: { value: 0 }, uGrow: { value: 0 },
        uHead: { value: BEAM_HEAD / length }, uIn: { value: BEAM_IN / length }, uOut: { value: 1 - BEAM_OUT / length },
        uAir: { value: 0 }, uRedden: { value: 0 } };
      const mesh = new THREE.Mesh(unit, shader(u,
        'uniform vec3 uWhite, uYellow, uOrange, uRed;\n' +
        'uniform float uStrength, uGrow, uHead, uIn, uOut, uAir, uRedden; varying vec2 vUv;\n' +
        'void main() { float r = abs(vUv.y - 0.5) * 2.0;\n' +
        'float across = (exp(-r * r * 9.0) * (1.0 - r) + 0.35 * (1.0 - r) * (1.0 - r)) / 1.35;\n' +
        'float along = smoothstep(0.0, uIn, vUv.x) * (1.0 - smoothstep(uOut, 1.0, vUv.x));\n' +
        'float head = 1.0 - smoothstep(uGrow - uHead, uGrow, vUv.x);\n' +
        `float w = 3.0 * uRedden * clamp((vUv.x - uAir) / (${WARM_AT.toFixed(3)} * (1.0 - uAir)), 0.0, 1.0);\n` +
        'vec3 c = mix(mix(uWhite, uYellow, clamp(w, 0.0, 1.0)),\n' +
        'mix(uOrange, uRed, clamp(w - 2.0, 0.0, 1.0)), clamp(w - 1.0, 0.0, 1.0));\n' +
        'gl_FragColor = vec4(c, across * along * head * uStrength);', { side: THREE.DoubleSide }));
      mesh.name = name;
      mesh.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0.02);
      mesh.rotation.z = angle; mesh.scale.set(length, 2 * BEAM_HALF, 1);
      mesh.renderOrder = 1.5;
      root.add(mesh);
      return { mesh, u, set(strength, grow) { u.uStrength.value = strength; u.uGrow.value = grow * (1 + u.uHead.value); } };
    };
    const noonBeam = beam(G.noon, G.dot, 'beam-noon');
    const longBeam = beam(G.low, G.dot, 'beam-long');
    longBeam.u.uAir.value = (2 * G.D - G.L) / (2 * G.D);

    // The dot: an additive soft glow, then a soft core drawn over it (normal blending; its middle is exactly its colour).
    const peak = c => c.multiplyScalar(DOT_PEAK / Math.max(c.r, c.g, c.b));
    const pale = peak(new THREE.Color(DOT_PALE)), warm = peak(rule(WL_RED)), dotColour = pale.clone();
    const disc = (radius, fragment, extra, name, order) => {
      const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 * radius, 2 * radius)),
        shader({ uColor: { value: dotColour }, uStrength: { value: 1 } }, fragment, extra));
      m.name = name; m.renderOrder = order; m.position.set(G.dot[0], G.dot[1], 0.06);
      root.add(m);
      return m;
    };
    const dotGlow = disc(DOT_GLOW, soft, additive, 'dot-glow', 4);
    dotGlow.material.uniforms.uStrength.value = DOT_GLOW_BRIGHT;
    const dotCore = disc(DOT_CORE, 'uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;\n' +
      'void main() { float q = min(1.0, length(vUv - 0.5) * 2.0); float a = 1.0 - q * q;\n' +
      'gl_FragColor = vec4(uColor, a * a * uStrength);',
    {}, 'dot', 6);

    // The sparks: each leaves the long beam inside the air at a seeded time in "scatter", from a seeded place, and flies off
    // (upwards) at a seeded angle and speed, fading out over its life. Each is a soft point with a solid middle and a trail.
    const glowN = 64, glowData = new Uint8Array(glowN * glowN * 4);
    for (let y = 0; y < glowN; y++) {
      for (let x = 0; x < glowN; x++) {
        const r = Math.hypot((x + 0.5) / glowN * 2 - 1, (y + 0.5) / glowN * 2 - 1), o = 4 * (y * glowN + x);
        glowData[o] = glowData[o + 1] = glowData[o + 2] = 255;
        glowData[o + 3] = Math.round((1 - M.seg(r, SPARK_SOLID, 1)) * 255);
      }
    }
    const tex = keep(new THREE.DataTexture(glowData, glowN, glowN, THREE.RGBAFormat));
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const n = P.sparks * SPARK_TRAIL, pos = new Float32Array(3 * n), col = new Float32Array(4 * n);
    const sg = keep(new THREE.BufferGeometry());
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const sparkPoints = new THREE.Points(sg, keep(new THREE.PointsMaterial({ size: SPARK_SIZE, map: tex, vertexColors: true,
      transparent: true, depthWrite: false, toneMapped: false })));
    sparkPoints.name = 'sparks'; sparkPoints.frustumCulled = false; sparkPoints.renderOrder = 5;
    root.add(sparkPoints);
    const blue = rule(0);
    const span = P.scatter.to - P.scatter.from, sparks = [];
    for (let i = 0; i < P.sparks; i++) {
      const k = SEED_SPARK + 10 * i, h = M.hash;
      const along = SPARK_ALONG[0] + (SPARK_ALONG[1] - SPARK_ALONG[0]) * h(k + 1);         // share of the part in the air
      const ang = (SPARK_ANGLE[0] + (SPARK_ANGLE[1] - SPARK_ANGLE[0]) * h(k + 3)) * Math.PI;   // 36 to 144 degrees, upwards
      const speed = SPARK_SPEED[0] + (SPARK_SPEED[1] - SPARK_SPEED[0]) * h(k + 4);
      sparks.push({ t0: P.scatter.from + (i + h(k)) / P.sparks * span, p: [G.dot[0] - G.L * (1 - along), 0, 0.08],
        d: [Math.cos(ang) * speed, Math.sin(ang) * speed, (h(k + 5) - 0.5) * speed * 0.3] });
    }

    function update(t) {
      const dim = P.noonDim ? M.seg(t, P.noonDim.from, P.noonDim.to) : 0;
      const noon = M.seg(t, P.noonIn, P.noonIn + SUN_GROW), low = M.seg(t, P.sunLow, P.sunLow + SUN_GROW);
      noonSun.update(t, noon * (1 - (1 - NOON_SUN_DIM) * dim));
      lowSun.update(t, low);
      const b0 = P.noonIn + 0.3;                         // the noon beam grows down to the dot from 0.3 s after noon_in
      noonBeam.set(BEAM_A * (1 - (1 - NOON_BEAM_DIM) * dim) * M.lin(t, b0, b0 + 0.1), M.seg(t, b0, b0 + 0.6));
      longBeam.set(BEAM_A * M.lin(t, P.longBeam.from, P.longBeam.from + 0.15), M.seg(t, P.longBeam.from, P.longBeam.to));
      longBeam.u.uRedden.value = M.seg(t, P.scatter.from, P.scatter.to);
      const rise = P.glow ? M.seg(t, P.glow.from, P.glow.to) : 0;
      glow.material.uniforms.uStrength.value = GLOW_PEAK * rise * (1 - GLOW_UNDER_SUN * low);
      line.material.uniforms.uStrength.value = Math.max(rise, low);   // the horizon shows with the glow or the low sun
      const a = M.seg(t, P.arrive.from, P.arrive.to);
      dotColour.copy(pale).lerp(warm, a);
      dotCore.scale.setScalar(1 + (DOT_GROW - 1) * a); dotGlow.scale.setScalar(1 + (DOT_GROW - 1) * a);
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        for (let j = 0; j < SPARK_TRAIL; j++) {          // j = 0 is the head; larger j is further back along the trail
          const age = t - j * SPARK_STEP - s.t0, o = j * sparks.length + i, g = Math.max(0, age);
          for (let c = 0; c < 3; c++) pos[3 * o + c] = s.p[c] + s.d[c] * g;
          const life = age < 0 || age > SPARK_LIFE ? 0 : M.lin(age, 0, 0.08) * (1 - age / SPARK_LIFE);
          col.set([blue.r, blue.g, blue.b, life * ((SPARK_TRAIL - j) / SPARK_TRAIL) ** 2], 4 * o);
        }
      }
      sg.attributes.position.needsUpdate = true; sg.attributes.color.needsUpdate = true;
    }

    return {
      group: root,
      update(t) { update(t); },
      dispose() { for (const x of made) x.dispose(); noonSun.dispose(); lowSun.dispose(); },
    };
  }

  // A frozen copy of the look numbers (arrays copied and frozen too); the tests read some of them. The scene never reads
  // this object, and changing it is refused, so it cannot change a drawing.
  const LOOK = Object.freeze({ AIR_A, AIR_SOFT: Object.freeze(AIR_SOFT.slice()), RIM_A, RIM_W, AIR_BELOW, BEAM_A, BEAM_WHITE,
    WARM_AT, WL_YELLOW, WL_ORANGE, WL_RED, GLOW_W, GLOW_H, GLOW_PEAK, DOT_GLOW, DOT_GLOW_BRIGHT, DOT_PEAK, DOT_LIFT,
    SPARK_TRAIL, SPARK_ALONG: Object.freeze(SPARK_ALONG.slice()), NOON_BEAM_DIM, SUN_REACH, LINE_A, LINE_DASH, LINE_ON,
    LINE_FADE, LINE_SOFT, SIZE: Object.freeze({ radius: Object.freeze(SIZE.radius.slice()),
      thickness: Object.freeze(SIZE.thickness.slice()) }) });
  return { type: TYPE, schema, plan, build, layout, PathError, LOOK };
});
