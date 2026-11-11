// Scene type "spectrum_split": light split into its colours, in one of two modes (stage 3, sky-blue video, scenes 2 and 4).
//   mode "prism": a sun (assets/sun.js) at the upper left, a white beam that grows from the sun to a glass prism and on through
//     the glass, and a fan of colour beams (red at the top to violet at the bottom) that opens out of the prism.
//   mode "waves": two glowing wave ribbons that travel from left to right on the same height scale: a blue one with a short
//     wavelength (many tight wiggles) above a red one with a long wavelength (a few wide wiggles), and an optional orange one
//     between them. Over the "scatter" window the blue wave throws off small blue sparks that fly every way, and dims a little,
//     while the red wave stays whole.
// Every beam and wave is a soft ribbon: brightest along its middle line, fading to zero at its sides and at both of its ends.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The scene adds no lights: it uses the storyboard's lights (engine/lights.js). Its state is a function of time only, and the
// spark directions are seeded (KIT.math.hash). See kit/README.md ("Scene catalogue") and kit/schema/scenes/spectrum_split.schema.json.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../assets/sun.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.assets.sun);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, sunAsset) {
  'use strict';

  const TYPE = 'spectrum_split';
  class SpectrumError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/spectrum_split.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type spectrum_split: params',
    type: 'object',
    additionalProperties: false,
    required: ['mode'],
    properties: {
      mode: { enum: ['prism', 'waves'] },
      sun_in: { $ref: '#/$defs/anchor' },
      beam: { $ref: '#/$defs/window' },
      fan: { $ref: '#/$defs/window' },
      colours: { type: 'array', minItems: 3, maxItems: 9, items: { $ref: '#/$defs/colour' } },
      waves_in: { $ref: '#/$defs/window' },
      scatter: { $ref: '#/$defs/window' },
      orange: { type: 'boolean' },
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

  const FIELDS = ['mode', 'sun_in', 'beam', 'fan', 'colours', 'waves_in', 'scatter', 'orange'];
  const PRISM_FIELDS = ['sun_in', 'beam', 'fan', 'colours'], WAVES_FIELDS = ['waves_in', 'scatter', 'orange'];
  const COLOUR_PATTERN = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;
  // The default fan, top to bottom. The colour rule (wlColor) runs from blue (0) to red (1) and has no violet, so the first five
  // beams are rule colours (red, orange, yellow, green, blue) and the last two are written here: indigo and violet.
  const DEFAULT_FAN = [{ wavelength: 1 }, { wavelength: .78 }, { wavelength: .55 }, { wavelength: .3 }, { wavelength: 0 },
    { text: '#5a3cff' }, { text: '#a050ff' }];
  // The waves' wavelengths on the 0 to 1 scale of the colour rule (blue, orange, red).
  const WAVE_BLUE = 0, WAVE_ORANGE = .78, WAVE_RED = 1;

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new SpectrumError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new SpectrumError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new SpectrumError(`${label} ${where}: missing "${k}"`);
  }
  // A colour: text only (a number is refused, as the schema says), then read by the colours module (returns the number).
  // A name the colours module does not know gets this module's own message (the module's text also offers a number).
  function colour(v, where, label) {
    if (typeof v !== 'string' || !COLOUR_PATTERN.test(v)) {
      const why = typeof v === 'number' ? 'a number is not accepted; ' : typeof v === 'string' ? 'not a hex colour or a name; ' : '';
      throw new SpectrumError(`${label} ${where}: must be text, a hex colour such as "#1a2b3c" or a colour name such as "red" ` +
        `(${why}got ${M.describeValue(v)})`);
    }
    try { return colors.parseColor(v); } catch (e) {
      throw new SpectrumError(`${label} ${where}: not a colour name the kit knows; write a hex colour such as "#1a2b3c" or one ` +
        `of these names: ${Object.keys(colors.NAMED).join(', ')} (got ${M.describeValue(v)})`);
    }
  }
  // A window: two anchors, resolved to seconds, with "from" before "to". Returns { from, to }.
  function windowOf(w, where, words, label) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new SpectrumError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return { from, to };
  }

  // Reads and checks the params. Returns plain values only: colours as numbers (0xrrggbb) or wavelengths, times in seconds.
  // Throws SpectrumError (or the anchor's own error), naming the scene and the param path.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, ['mode'], 'params', label);
    if (params.mode !== 'prism' && params.mode !== 'waves') {
      throw new SpectrumError(`${label} mode: must be "prism" (a sun, a prism and a fan of colours) or "waves" (a short blue wave ` +
        `and a long red wave); you gave ${M.describeValue(params.mode)}`);
    }
    const prism = params.mode === 'prism';
    const [own, other] = prism ? [PRISM_FIELDS, WAVES_FIELDS] : [WAVES_FIELDS, PRISM_FIELDS];
    for (const k of other) {
      if (params[k] !== undefined) throw new SpectrumError(`${label} ${k}: only for mode "${prism ? 'waves' : 'prism'}"; leave it out for mode "${params.mode}"`);
    }
    for (const k of own) {
      if (params[k] === undefined && k !== 'colours' && k !== 'orange') throw new SpectrumError(`${label} params: missing "${k}" (needed in mode "${params.mode}")`);
    }
    if (prism) {
      const sunIn = anchors.resolve(params.sun_in, words, `${label} sun_in`);
      const beam = windowOf(params.beam, 'beam', words, label);
      const fan = windowOf(params.fan, 'fan', words, label);
      let fanColours;
      if (params.colours === undefined) {
        fanColours = DEFAULT_FAN.map(f => (f.text ? { wavelength: null, colour: colors.parseColor(f.text) } : { wavelength: f.wavelength, colour: null }));
      } else {
        if (!Array.isArray(params.colours) || params.colours.length < 3 || params.colours.length > 9) {
          throw new SpectrumError(`${label} colours: must be a list of 3 to 9 colours, top to bottom (you gave ${M.describeValue(params.colours)})`);
        }
        // Array.from visits every place, so a hole in the list ([, "red", "blue"]) is read as missing and refused.
        fanColours = Array.from(params.colours, (c, i) => ({ wavelength: null, colour: colour(c, `colours[${i}]`, label) }));
      }
      return { mode: 'prism', sunIn, beam, fan, colours: fanColours };
    }
    const wavesIn = windowOf(params.waves_in, 'waves_in', words, label);
    const scatter = windowOf(params.scatter, 'scatter', words, label);
    if (params.orange !== undefined && typeof params.orange !== 'boolean') {
      throw new SpectrumError(`${label} orange: must be true or false (you gave ${M.describeValue(params.orange)})`);
    }
    return { mode: 'waves', wavesIn, scatter, orange: params.orange === true };
  }

  // INTERNAL look (not per video), in scene units (the stills camera is about 12 units away).
  // Prism mode: the sun (its place, radius, and the seconds it takes to grow in), the prism (its place, size, depth, turn about
  // the vertical axis in radians, the opacity of its glass and of its edges, and its glass colours: light blue at the top, dark
  // blue at the bottom, and how strongly the glass glows in those colours), its rims and sheen (soft glow ribbons on its front
  // face: one along each slanted edge, and a wide faint one just inside the left edge; their half widths and brightness), the
  // light's path (relative to the prism's middle: ENTRY on its left face, where the white beam goes in, and EXIT on its right
  // face, where the fan comes out), the beams (their half widths, the fan's length and its angles below the horizontal for its
  // top and bottom beam, in degrees), the beams' brightness, and JOIN: the length over which one beam fades out while the next
  // one fades in, at the entry and at the exit, so the light runs on through the glass unbroken; BEAM_HEAD: the length of a
  // growing beam's soft head.
  const SUN_AT = [-1.75, 2.75], SUN_RADIUS = .5, SUN_GROW = .5;
  const PRISM_AT = [0, .25], PRISM_RADIUS = .95, PRISM_DEPTH = 1.1, PRISM_TURN = .35, PRISM_OPACITY = .45, EDGE_OPACITY = 1;
  const GLASS_TOP = 0x4cc4ff, GLASS_BOTTOM = 0x082a52, GLASS_GLOW = .65;
  const RIM_HALF = .05, RIM_BRIGHT = .3, SHEEN_HALF = .16, SHEEN_BRIGHT = .14, SHEEN_IN = .22;
  const ENTRY = [-.37, .52], EXIT = [.6, .1];
  const WHITE_HALF = .17, INNER_HALF = .26, FAN_HALF = .12, FAN_LENGTH = 2.3, FAN_TOP = 6, FAN_BOTTOM = 44;
  // The beams' brightness. A beam's glow across its width peaks at 1 on its middle line, so a beam's brightest point is its
  // brightness; every one is at most 1, so no beam is clipped to flat white by itself (what lies behind it, such as the sun's
  // halo or the lit glass, still adds to it). The light inside the glass is the dimmest because the blue glass adds most.
  const BEAM_BRIGHT = .95, INNER_BRIGHT = .45, FAN_BRIGHT = 1, BEAM_Z = .05, JOIN = .3, BEAM_HEAD = .45;
  // While the fan's beams lie on top of each other (near the exit, and while the fan is still closed) each is dimmed so that
  // their colours, as written (before the shader's colour space step to the screen's sRGB), add up to INNER_BRIGHT in their
  // brightest channel. That step lifts colours below 1, so on screen the closed default fan is about (.58, .53, .56), about 29%
  // brighter than the .45 inside the glass, but still below 1, so the closed fan is not clipped either. Once the fan is open
  // they reach their own brightness over the first FAN_SEP of their length.
  const FAN_SEP = .6;
  // Waves mode: one height scale for every wave (WAVE_AMP), the left and right ends, the rows (top to bottom), the wavelengths
  // drawn (in scene units), the travel speed (units per second), the glow points per wave, their size, their brightness and the
  // sharpness of their glow (exp(-WAVE_SHARP r^2) (1 - r^2), r from a point's middle to its edge); the blue wave dims to BLUE_AFTER
  // of its brightness over "scatter".
  const WAVE_AMP = .8, WAVE_X = [-2.55, 2.55], WAVE_SPEED = 1.2, BLUE_AFTER = .6;
  const LAMBDA_SHORT = .7, LAMBDA_ORANGE = 1.5, LAMBDA_LONG = 2.45;
  const ROWS_TWO = [3.4, -1.5], ROWS_THREE = [3.7, 1, -1.7];
  const WAVE_POINTS = 2800, WAVE_SIZE = .42, WAVE_BRIGHT = .9, WAVE_SHARP = 8;
  // The sparks: how many, their life (s), speed (units per second, from the seed), trail points and spacing (s), size, brightness.
  const SPARKS = 40, SPARK_LIFE = .8, SPARK_SPEED = [1, 1.8], SPARK_TRAIL = 6, SPARK_STEP = .03, SPARK_SIZE = .38, SPARK_BRIGHT = .35;
  const SEED_SPARK = 7000;
  // Every wave, the white beam's start at the sun and the fan's far ends fade in over the first ALONG_IN of the length and out
  // from ALONG_OUT to the end (the beams' ends inside the glass use JOIN instead); while a beam or wave grows, its head fades
  // over HEAD (a share of a wave's length) or BEAM_HEAD (units, for a beam). So no beam or wave has a hard end.
  const ALONG_IN = .06, ALONG_OUT = .8, HEAD = .08;

  // Builds the scene's objects (three.js). ctx: { THREE, words, label }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE;
    const made = [];                                    // every geometry, material and texture made here, freed by dispose()
    const keep = x => { made.push(x); return x; };
    const root = new THREE.Group();                     // the timeline puts the group at its set's x position
    const ruleRGB = s => { const c = colors.wlColor(s, new THREE.Color()); return [c.r, c.g, c.b]; };
    const envelope = (u, grow) => M.seg(u, 0, ALONG_IN) * (1 - M.seg(u, ALONG_OUT, 1)) * (1 - M.seg(u, grow - HEAD, grow));
    let sun = null, update;

    if (P.mode === 'prism') {
      sun = sunAsset.makeSun(THREE, { radius: SUN_RADIUS });
      sun.group.position.set(SUN_AT[0], SUN_AT[1], 0);
      root.add(sun.group);
      // The prism: a three-sided glass bar (apex up), see-through and lit by the storyboard's lights, with bright edges so its
      // shape reads on a dark background. Its glass shades from light blue at the apex to dark blue at the base (vertex
      // colours), and it also glows in those colours (the emissive glow is multiplied by the vertex colour when the shader is
      // compiled), so it reads as blue glass whatever the lights, and not as a flat grey face.
      const pg = keep(new THREE.CylinderGeometry(PRISM_RADIUS, PRISM_RADIUS, PRISM_DEPTH, 3, 1));
      pg.rotateX(-Math.PI / 2);
      const top = new THREE.Color(GLASS_TOP), bottom = new THREE.Color(GLASS_BOTTOM), py = pg.attributes.position;
      const shade = new Float32Array(3 * py.count);
      for (let i = 0; i < py.count; i++) {
        new THREE.Color().lerpColors(bottom, top, (py.getY(i) + PRISM_RADIUS / 2) / (1.5 * PRISM_RADIUS)).toArray(shade, 3 * i);
      }
      pg.setAttribute('color', new THREE.BufferAttribute(shade, 3));
      const glass = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .05, metalness: 0,
        transparent: true, opacity: PRISM_OPACITY, emissive: 0xffffff, emissiveIntensity: GLASS_GLOW, depthWrite: false }));
      glass.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
      };
      const prism = new THREE.Mesh(pg, glass);
      prism.name = 'prism';
      const edges = new THREE.LineSegments(keep(new THREE.EdgesGeometry(pg)),
        keep(new THREE.LineBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: EDGE_OPACITY, toneMapped: false })));
      edges.name = 'prism-edges';
      for (const o of [prism, edges]) { o.position.set(PRISM_AT[0], PRISM_AT[1], 0); o.rotation.y = PRISM_TURN; root.add(o); }
      // A beam: a flat square (one shared geometry, stretched per beam) whose glow is brightest on its middle line (1 there, so
      // the beam's brightest point is its strength) and zero at its sides. Along its length it fades in over its first uIn and
      // out from uOut (shares of its length, set by place()), with a soft growing head. uTogether and uSpread dim the fan beams
      // while they lie on top of each other (see FAN_SEP); other beams keep 1. Added on top (additive), so beams that lie
      // together add up to white.
      const unit = keep(new THREE.PlaneGeometry(1, 1));
      const beam = (rgb, half, name) => {
        const u = { uColor: { value: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]) }, uStrength: { value: 0 }, uGrow: { value: 0 }, uHead: { value: .1 },
          uIn: { value: ALONG_IN }, uOut: { value: ALONG_OUT }, uTogether: { value: 1 }, uSpread: { value: 1 } };
        const m = keep(new THREE.ShaderMaterial({
          uniforms: u,
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform vec3 uColor; uniform float uStrength, uGrow, uHead, uIn, uOut, uTogether, uSpread; varying vec2 vUv;\n' +
            'void main() { float r = abs(vUv.y - 0.5) * 2.0; float across = (exp(-r * r * 9.0) * (1.0 - r) + 0.35 * (1.0 - r) * (1.0 - r)) / 1.35;\n' +
            'float along = smoothstep(0.0, uIn, vUv.x) * (1.0 - smoothstep(uOut, 1.0, vUv.x));\n' +
            'float head = 1.0 - smoothstep(uGrow - uHead, uGrow, vUv.x);\n' +
            `float apart = mix(uTogether, 1.0, uSpread * smoothstep(0.0, ${FAN_SEP.toFixed(3)}, vUv.x));\n` +
            'gl_FragColor = vec4(uColor, across * along * head * apart * uStrength);\n#include <colorspace_fragment>\n}',
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
        }));
        const mesh = new THREE.Mesh(unit, m);
        mesh.name = name;
        mesh.scale.y = 2 * half;
        root.add(mesh);
        return {
          mesh,
          // from [x, y], angle in radians, length in units; fadeIn and fadeOut: the lengths (units) of its soft start and end.
          place(from, angle, length, fadeIn = ALONG_IN * length, fadeOut = (1 - ALONG_OUT) * length) {
            mesh.position.set(from[0] + Math.cos(angle) * length / 2, from[1] + Math.sin(angle) * length / 2, BEAM_Z);
            mesh.rotation.z = angle; mesh.scale.x = length;
            u.uIn.value = fadeIn / length; u.uOut.value = 1 - fadeOut / length; u.uHead.value = BEAM_HEAD / length;
          },
          // grow: 0 (nothing) to 1 (whole, its soft head past its end). Call it after place().
          set(strength, grow) { u.uStrength.value = strength; u.uGrow.value = grow * (1 + u.uHead.value); },
        };
      };
      // The prism's rims and sheen: soft beams, always on, laid on its front face (a group turned with the prism). A rim runs
      // along each slanted front edge from the base corner to the apex; the sheen runs parallel to the left one, SHEEN_IN to the
      // right of it, over the first 70% of the edge's length (so it stays on the face).
      const face = new THREE.Group();
      face.position.set(PRISM_AT[0], PRISM_AT[1], 0); face.rotation.y = PRISM_TURN; root.add(face);
      const side = Math.sqrt(3) * PRISM_RADIUS;
      for (const [name, x0, half, bright, inset, share] of [['prism-rim-left', -1, RIM_HALF, RIM_BRIGHT, 0, 1],
        ['prism-rim-right', 1, RIM_HALF, RIM_BRIGHT, 0, 1], ['prism-sheen', -1, SHEEN_HALF, SHEEN_BRIGHT, SHEEN_IN, .7]]) {
        const corner = [x0 * side / 2 + inset, -PRISM_RADIUS / 2];
        const r = beam([.85, .95, 1], half, name);
        face.add(r.mesh);
        r.place(corner, Math.atan2(1.5 * PRISM_RADIUS, -x0 * side / 2), share * side, .2 * side, .2 * side);
        r.mesh.position.z = PRISM_DEPTH / 2;
        r.set(bright, 1);
      }
      // The light's path: the white beam from the sun's middle to ENTRY, a softer white beam through the glass from ENTRY to
      // EXIT (bent, as light is on its way into glass), and the fan from EXIT. At ENTRY and at EXIT one beam fades out over JOIN
      // while the next fades in over the same stretch, so the two add up to an unbroken line of light.
      const at = p => [PRISM_AT[0] + p[0], PRISM_AT[1] + p[1]];
      const entry = at(ENTRY), exit = at(EXIT);
      const back = (p, a, d) => [p[0] - Math.cos(a) * d, p[1] - Math.sin(a) * d];   // d units back from p along angle a
      const white = beam([1, 1, 1], WHITE_HALF, 'beam-white');
      const aWhite = Math.atan2(entry[1] - SUN_AT[1], entry[0] - SUN_AT[0]);
      white.place(SUN_AT, aWhite, Math.hypot(entry[0] - SUN_AT[0], entry[1] - SUN_AT[1]) + JOIN / 2, undefined, JOIN);
      const inner = beam([1, 1, 1], INNER_HALF, 'beam-inner');
      const aInner = Math.atan2(exit[1] - entry[1], exit[0] - entry[0]);
      inner.place(back(entry, aInner, JOIN / 2), aInner, Math.hypot(exit[0] - entry[0], exit[1] - entry[1]) + JOIN, JOIN, JOIN);
      const fan = P.colours.map((c, i) => beam(c.wavelength !== null ? ruleRGB(c.wavelength) : new THREE.Color(c.colour).toArray(), FAN_HALF, `beam-fan-${i}`));
      // Dimmed so that the fan beams' colours as written (before the sRGB step) add up to INNER_BRIGHT in their brightest
      // channel (see FAN_SEP), and never brighter than a beam on its own (1); all-black colours (a sum of 0) keep 1.
      const sums = [0, 1, 2].map(k => fan.reduce((s, b) => s + b.mesh.material.uniforms.uColor.value.toArray()[k], 0));
      const most = Math.max(...sums);
      const together = most > 0 ? Math.min(1, INNER_BRIGHT / (FAN_BRIGHT * most)) : 1;
      const mid = (FAN_TOP + FAN_BOTTOM) / 2;
      update = t => {
        sun.update(t, M.seg(t, P.sunIn, P.sunIn + SUN_GROW));
        white.set(BEAM_BRIGHT * M.lin(t, P.beam.from, P.beam.from + .15), M.seg(t, P.beam.from, P.beam.to));
        // The light inside the glass grows over the last 30% of the beam window (when the white beam reaches ENTRY).
        const inFrom = P.beam.to - .3 * (P.beam.to - P.beam.from);
        inner.set(INNER_BRIGHT * M.lin(t, inFrom, inFrom + .1), M.seg(t, inFrom, P.beam.to));
        // The fan: the beams grow out over the first 60% of its window and spread from one angle to their own over the last 80%.
        const len = P.fan.to - P.fan.from;
        const grow = M.seg(t, P.fan.from, P.fan.from + .6 * len), open = M.seg(t, P.fan.from + .2 * len, P.fan.to);
        fan.forEach((b, i) => {
          const a = -(mid + (FAN_TOP + (FAN_BOTTOM - FAN_TOP) * i / (fan.length - 1) - mid) * open) * Math.PI / 180;
          b.place(back(exit, a, JOIN / 2), a, FAN_LENGTH, JOIN);
          b.set(FAN_BRIGHT * M.lin(t, P.fan.from, P.fan.from + .15), grow);
          b.mesh.material.uniforms.uTogether.value = together; b.mesh.material.uniforms.uSpread.value = open;
        });
      };
    } else {
      // Soft round glow textures for the points, made here (no canvas), so the scene also runs in Node. f(r): the glow at r, from
      // the middle (0) to the edge (1).
      const glowTexture = f => {
        const glowN = 64, glowData = new Uint8Array(glowN * glowN * 4);
        for (let y = 0; y < glowN; y++) {
          for (let x = 0; x < glowN; x++) {
            const r = Math.min(1, Math.hypot((x + .5) / glowN * 2 - 1, (y + .5) / glowN * 2 - 1));
            const o = 4 * (y * glowN + x);
            glowData[o] = glowData[o + 1] = glowData[o + 2] = 255;
            glowData[o + 3] = Math.round(f(r) * 255);
          }
        }
        const glow = keep(new THREE.DataTexture(glowData, glowN, glowN, THREE.RGBAFormat));
        glow.minFilter = THREE.LinearFilter; glow.magFilter = THREE.LinearFilter; glow.needsUpdate = true;
        return glow;
      };
      // max: true draws each pixel as the brightest point over it (the MAX blend, with the colour multiplied by the glow), so points
      // that overlap do not add up; otherwise the points are added (additive).
      const points = (n, size, name, map, max) => {
        const pos = new Float32Array(3 * n), col = new Float32Array(3 * n);
        const g = keep(new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const o = new THREE.Points(g, keep(new THREE.PointsMaterial({ size, map, vertexColors: true, transparent: true, depthWrite: false,
          ...(max ? { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, premultipliedAlpha: true } : { blending: THREE.AdditiveBlending }) })));
        o.name = name; o.frustumCulled = false;      // the points move every frame
        root.add(o);
        return { pos, col, g };
      };
      // The waves: each is a chain of WAVE_POINTS soft glow points along a sine line (a ribbon of flat strips folds over itself at
      // the tight crests of a short wave; points do not). The points are drawn with the MAX blend and all have the same brightness,
      // so where they overlap (densely on the steep slopes, and from both sides at a tight crest or dip) the line is not brighter:
      // it is evenly bright, with no beads on the slopes and no flat clipped patch at the crests. The waves travel to the right
      // (the phase moves with t), and the drawn part grows from the left over "waves_in".
      const rows = P.orange ? ROWS_THREE : ROWS_TWO;
      const waves = [{ s: WAVE_BLUE, lambda: LAMBDA_SHORT }];
      if (P.orange) waves.push({ s: WAVE_ORANGE, lambda: LAMBDA_ORANGE });
      waves.push({ s: WAVE_RED, lambda: LAMBDA_LONG });
      waves.forEach((w, i) => { w.y = rows[i]; w.rgb = ruleRGB(w.s); });
      const blue = waves[0];
      const wy = (w, x, t) => w.y + WAVE_AMP * Math.sin(2 * Math.PI * (x - WAVE_SPEED * t) / w.lambda);
      const W = points(waves.length * WAVE_POINTS, WAVE_SIZE, 'waves', glowTexture(r => Math.exp(-WAVE_SHARP * r * r) * (1 - r * r)), true);
      // The sparks: each leaves the blue wave at a seeded time in the "scatter" window, from a seeded point on it, in a seeded
      // direction (all around), and flies straight on, fading out over its life. Each is a soft point with a short trail.
      const sparks = [];
      for (let i = 0; i < SPARKS; i++) {
        const k = SEED_SPARK + 10 * i, h = M.hash;
        const t0 = P.scatter.from + (i + h(k)) / SPARKS * (P.scatter.to - P.scatter.from);
        const x0 = WAVE_X[0] + (.15 + .7 * h(k + 1)) * (WAVE_X[1] - WAVE_X[0]);
        const ang = 2 * Math.PI * h(k + 2), speed = SPARK_SPEED[0] + (SPARK_SPEED[1] - SPARK_SPEED[0]) * h(k + 3);
        sparks.push({ t0, p: [x0, wy(blue, x0, t0), .1], d: [Math.cos(ang) * speed, Math.sin(ang) * speed, (h(k + 4) - .5) * speed * .4] });
      }
      const S = points(SPARKS * SPARK_TRAIL, SPARK_SIZE, 'sparks', glowTexture(r => (1 - r) * (1 - r)), false);
      const sparkRGB = blue.rgb.map(v => .1 + v);         // the rule blue, a little lighter, so the small sparks read on the dark
      update = t => {
        const grow = 1.1 * M.seg(t, P.wavesIn.from, P.wavesIn.to), on = M.lin(t, P.wavesIn.from, P.wavesIn.from + .2);
        waves.forEach((w, wi) => {
          const dim = w === blue ? 1 - (1 - BLUE_AFTER) * M.seg(t, P.scatter.from, P.scatter.to) : 1;
          for (let k = 0; k < WAVE_POINTS; k++) {
            const u = k / (WAVE_POINTS - 1), x = WAVE_X[0] + (WAVE_X[1] - WAVE_X[0]) * u, o = 3 * (wi * WAVE_POINTS + k);
            const phase = 2 * Math.PI * (x - WAVE_SPEED * t) / w.lambda;
            W.pos[o] = x; W.pos[o + 1] = w.y + WAVE_AMP * Math.sin(phase); W.pos[o + 2] = 0;
            const b = WAVE_BRIGHT * envelope(u, grow) * on * dim;
            for (let c = 0; c < 3; c++) W.col[o + c] = w.rgb[c] * b;
          }
        });
        for (let i = 0; i < SPARKS; i++) {
          const s = sparks[i];
          for (let j = 0; j < SPARK_TRAIL; j++) {          // j = 0 is the head; larger j is further back along the trail
            const age = t - j * SPARK_STEP - s.t0, o = 3 * (j * SPARKS + i), a = Math.max(0, age);
            for (let c = 0; c < 3; c++) S.pos[o + c] = s.p[c] + s.d[c] * a;
            const life = age < 0 || age > SPARK_LIFE ? 0 : M.lin(age, 0, .06) * (1 - age / SPARK_LIFE);
            const b = life * ((SPARK_TRAIL - j) / SPARK_TRAIL) ** 2 * SPARK_BRIGHT;
            for (let c = 0; c < 3; c++) S.col[o + c] = sparkRGB[c] * b;
          }
        }
        for (const g of [W.g, S.g]) { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; }
      };
    }

    return {
      group: root,
      update(t) { update(t); },
      dispose() { for (const x of made) x.dispose(); if (sun) sun.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, SpectrumError, DEFAULT_FAN, WAVE_POINTS, SPARKS, SPARK_TRAIL };
});
