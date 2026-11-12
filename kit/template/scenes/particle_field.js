// Scene type "particle_field": a cloud of air molecules, and photons (light particles) that stream in from the left.
// A photon flies in a straight line. When it meets a molecule it is scattered with the chance "scatter" and leaves in a new
// seeded direction (up to "bounces" times); otherwise it goes on along its line. A molecule glows briefly (a halo and a rim)
// when a photon is scattered by it. Stage 3 (sky-blue video), scenes 3 and 5. Format: a plain script in the browser (it
// registers itself with window.KIT.timeline) and module.exports in Node (the tests). The storyboard gives the window, the set,
// and the photon groups (each with a colour, or a wavelength on the 0 to 1 scale of KIT.colors). The scene adds no lights: it
// uses the storyboard's lights (engine/lights.js). Its state is a function of time only: every photon path is worked out once,
// at build, from seeds (KIT.math.hash), and each frame only reads the path at that time. See kit/README.md ("Scene catalogue")
// and kit/schema/scenes/particle_field.schema.json. This file keeps only the look of the scene.
//
// The 3D look (stage 3, group G2): the molecules are lit, shaded spheres (a standard material that takes the storyboard's
// lights, a soft cool rim at their edges, and dimmer the further back they sit in the cloud); far behind the cloud sit more
// molecules, dim and small (depth in the background); a backdrop (the inside of a big sphere) adds a soft glow behind the
// cloud; the photons are streaks of glow points that taper from a bright head and get smaller and dimmer with distance; the
// beams are glowing round shafts and the flood is a glowing volume (both look the same from any side), and the flood also
// tints the backdrop and the molecules.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors) {
  'use strict';

  const TYPE = 'particle_field';
  class ParticleError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/particle_field.schema.json (a test checks they match).
  // A photon group is one of two forms: with "colour" (text) or with "wavelength" (a number). oneOf makes it exactly one.
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type particle_field: params',
    type: 'object',
    additionalProperties: false,
    required: ['photons'],
    properties: {
      molecules: { $ref: '#/$defs/molecules' },
      photons: { type: 'array', minItems: 1, maxItems: 4, items: { $ref: '#/$defs/photon' } },
      flood: { $ref: '#/$defs/flood' },
      backdrop: { $ref: '#/$defs/backdrop' },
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
      molecules: {
        type: 'object', additionalProperties: false,
        properties: {
          count: { type: 'integer', minimum: 1, maximum: 300 },
          box: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number', minimum: 1, maximum: 20 } },
          colour: { $ref: '#/$defs/colour' },
          vibrate: { type: 'number', minimum: 0, maximum: 0.3 },
          radius: { type: 'number', minimum: 0.03, maximum: 0.4 },
          far: { type: 'integer', minimum: 0, maximum: 400 },
        },
      },
      photon: { oneOf: [{ $ref: '#/$defs/photonColour' }, { $ref: '#/$defs/photonWave' }] },
      photonColour: {
        type: 'object', required: ['colour', 'window'], additionalProperties: false,
        properties: {
          colour: { $ref: '#/$defs/colour' }, window: { $ref: '#/$defs/window' },
          count: { type: 'integer', minimum: 1, maximum: 120 },
          speed: { type: 'number', minimum: 0.5, maximum: 20 },
          scatter: { type: 'number', minimum: 0, maximum: 1 },
          bounces: { type: 'integer', minimum: 1, maximum: 6 },
          spread: { type: 'number', minimum: 0, maximum: 1 },
          brightness: { type: 'number', minimum: 0, maximum: 3 },
        },
      },
      photonWave: {
        type: 'object', required: ['wavelength', 'window'], additionalProperties: false,
        properties: {
          wavelength: { type: 'number', minimum: 0, maximum: 1 }, window: { $ref: '#/$defs/window' },
          count: { type: 'integer', minimum: 1, maximum: 120 },
          speed: { type: 'number', minimum: 0.5, maximum: 20 },
          scatter: { type: 'number', minimum: 0, maximum: 1 },
          bounces: { type: 'integer', minimum: 1, maximum: 6 },
          spread: { type: 'number', minimum: 0, maximum: 1 },
          brightness: { type: 'number', minimum: 0, maximum: 3 },
        },
      },
      flood: {
        type: 'object', required: ['colour', 'window'], additionalProperties: false,
        properties: { colour: { $ref: '#/$defs/colour' }, window: { $ref: '#/$defs/window' }, strength: { type: 'number', minimum: 0, maximum: 1 } },
      },
      backdrop: {
        type: 'object', additionalProperties: false,
        properties: { colour: { $ref: '#/$defs/colour' }, strength: { type: 'number', minimum: 0, maximum: 1 } },
      },
    },
  };

  const FIELDS = ['molecules', 'photons', 'flood', 'backdrop'];
  const MOL_FIELDS = ['count', 'box', 'colour', 'vibrate', 'radius', 'far'];
  const PHOTON_FIELDS = ['colour', 'wavelength', 'window', 'count', 'speed', 'scatter', 'bounces', 'spread', 'brightness'];
  // The defaults (used when a param is left out). Colours are text, as the storyboard writes them.
  // spread 1: the photons enter across the whole face of the box; 0: all on one line through the middle.
  const DEFAULT = {
    molecules: { count: 120, box: [5.2, 3.2, 3.2], colour: '#2f3c4d', vibrate: .03, radius: .08, far: 120 },
    photon: { count: 30, speed: 6, scatter: .5, bounces: 3, spread: 1, brightness: 1 },
    flood: { strength: .5 },
    backdrop: { colour: '#2a3a52', strength: .5 },
  };
  const MAX_PHOTONS = 400;                 // all photon groups of one scene together (the points are drawn in one go)
  const COLOUR_PATTERN = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new ParticleError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new ParticleError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new ParticleError(`${label} ${where}: missing "${k}"`);
  }
  // A colour: text only (a number is refused, as the schema says), then read by the colours module (returns the number).
  // A colour name must be one the colours module knows (its NAMED table); the schema allows any letters, plan is stricter.
  function colour(v, where, label) {
    if (typeof v !== 'string' || !COLOUR_PATTERN.test(v)) {
      throw new ParticleError(`${label} ${where}: must be text, a hex colour such as "#1a2b3c" or a colour name such as "white" ` +
        `(a number is not accepted; got ${M.describeValue(v)})`);
    }
    try { return colors.parseColor(v); } catch (e) { throw new ParticleError(`${label} ${where}: ${e.message}`); }
  }
  // A number from lo to hi (both included), finite.
  function num(v, lo, hi, where, label) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) {
      throw new ParticleError(`${label} ${where}: must be a number from ${lo} to ${hi} (got ${M.describeValue(v)})`);
    }
    return v;
  }
  // A whole number from lo to hi (both included).
  function whole(v, lo, hi, where, label) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) {
      throw new ParticleError(`${label} ${where}: must be a whole number from ${lo} to ${hi} (got ${M.describeValue(v)})`);
    }
    return v;
  }
  // The box: a list of three numbers [x, y, z], each from 1 to 20 units.
  function box3(v, where, label) {
    if (!Array.isArray(v) || v.length !== 3) throw new ParticleError(`${label} ${where}: must be a list of three numbers [x, y, z] (got ${M.describeValue(v)})`);
    return v.map((x, i) => num(x, 1, 20, `${where}[${i}]`, label));
  }
  // A window: two anchors, resolved to seconds, with "from" before "to". Returns { from, to }.
  function windowOf(w, where, words, label) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new ParticleError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return { from, to };
  }
  // One photon group. Exactly one of "colour" and "wavelength" is needed.
  function photonGroup(g, i, words, label) {
    const where = `photons[${i}]`;
    fields(g, PHOTON_FIELDS, ['window'], where, label);
    const hasColour = g.colour !== undefined, hasWave = g.wavelength !== undefined;
    if (hasColour === hasWave) {
      throw new ParticleError(`${label} ${where}: give either "colour" (text such as "#ffffff") or "wavelength" ` +
        `(a number from 0 for blue to 1 for red), not ${hasColour ? 'both' : 'neither'}`);
    }
    const w = windowOf(g.window, `${where}.window`, words, label);
    return {
      colour: hasColour ? colour(g.colour, `${where}.colour`, label) : null,
      wavelength: hasWave ? num(g.wavelength, 0, 1, `${where}.wavelength`, label) : null,
      from: w.from, to: w.to,
      count: g.count === undefined ? DEFAULT.photon.count : whole(g.count, 1, 120, `${where}.count`, label),
      speed: g.speed === undefined ? DEFAULT.photon.speed : num(g.speed, 0.5, 20, `${where}.speed`, label),
      scatter: g.scatter === undefined ? DEFAULT.photon.scatter : num(g.scatter, 0, 1, `${where}.scatter`, label),
      bounces: g.bounces === undefined ? DEFAULT.photon.bounces : whole(g.bounces, 1, 6, `${where}.bounces`, label),
      spread: g.spread === undefined ? DEFAULT.photon.spread : num(g.spread, 0, 1, `${where}.spread`, label),
      brightness: g.brightness === undefined ? DEFAULT.photon.brightness : num(g.brightness, 0, 3, `${where}.brightness`, label),
    };
  }

  // Reads and checks the params. Returns plain values only: colours as numbers (0xrrggbb), times in seconds. No three.js needed.
  // Throws ParticleError (or the anchor's own error), naming the scene and the param path.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, FIELDS, ['photons'], 'params', label);
    const mol = params.molecules === undefined ? {} : params.molecules;
    fields(mol, MOL_FIELDS, [], 'molecules', label);
    const molecules = {
      count: mol.count === undefined ? DEFAULT.molecules.count : whole(mol.count, 1, 300, 'molecules.count', label),
      box: mol.box === undefined ? DEFAULT.molecules.box : box3(mol.box, 'molecules.box', label),
      colour: colour(mol.colour === undefined ? DEFAULT.molecules.colour : mol.colour, 'molecules.colour', label),
      vibrate: mol.vibrate === undefined ? DEFAULT.molecules.vibrate : num(mol.vibrate, 0, 0.3, 'molecules.vibrate', label),
      radius: mol.radius === undefined ? DEFAULT.molecules.radius : num(mol.radius, 0.03, 0.4, 'molecules.radius', label),
      far: mol.far === undefined ? DEFAULT.molecules.far : whole(mol.far, 0, 400, 'molecules.far', label),
    };
    if (!Array.isArray(params.photons) || params.photons.length < 1 || params.photons.length > 4) {
      throw new ParticleError(`${label} photons: must be a list of 1 to 4 photon groups (you gave ${M.describeValue(params.photons)})`);
    }
    const photons = params.photons.map((g, i) => photonGroup(g, i, words, label));
    const total = photons.reduce((s, g) => s + g.count, 0);
    if (total > MAX_PHOTONS) throw new ParticleError(`${label} photons: ${total} photons in all; at most ${MAX_PHOTONS} for one scene (lower the counts)`);
    let flood = null;
    if (params.flood !== undefined) {
      fields(params.flood, ['colour', 'window', 'strength'], ['colour', 'window'], 'flood', label);
      const w = windowOf(params.flood.window, 'flood.window', words, label);
      flood = {
        colour: colour(params.flood.colour, 'flood.colour', label), from: w.from, to: w.to,
        strength: params.flood.strength === undefined ? DEFAULT.flood.strength : num(params.flood.strength, 0, 1, 'flood.strength', label),
      };
    }
    const bd = params.backdrop === undefined ? {} : params.backdrop;
    fields(bd, ['colour', 'strength'], [], 'backdrop', label);
    const backdrop = {
      colour: colour(bd.colour === undefined ? DEFAULT.backdrop.colour : bd.colour, 'backdrop.colour', label),
      strength: bd.strength === undefined ? DEFAULT.backdrop.strength : num(bd.strength, 0, 1, 'backdrop.strength', label),
    };
    return { molecules, photons, flood, backdrop };
  }

  // INTERNAL look (not per video). Sizes are in scene units (the camera is about 5 to 18 units from the middle).
  const BASE_RADIUS = .08, PHOTON_RADIUS = .12;              // the default molecule radius; a photon's radius for the meeting test
  const MOL_SPACING = .45, MOL_TRIES = 4000;                  // molecules keep this far apart at the default radius (more if bigger)
  const MOL_SEGMENTS = [28, 18];                              // the sphere's segments around and from pole to pole (smooth shading)
  const MOL_ROUGH = .42, MOL_GLOW = .05;                      // the molecules' surface: fairly smooth (a soft highlight), a faint glow
  const RIM_COLOUR = [.55, .7, 1], RIM_POWER = 2.6, RIM_STRENGTH = .35;  // a cool light at a sphere's edge (reads as a 3D ball)
  const DEPTH_FAR = .4, DEPTH_HAZE = .22, DEPTH_HAZE_RANGE = 30; // molecules at the back of the cloud keep 40% of their light; far
                                                              // ones fade further, to 22% over 30 units past the cloud
  const FLOOD_TINT = .35;                                    // how much of the flood colour the molecules take on (glowing air)
  const VIB_FREQ = [.5, 1.5];                                 // the vibration's speeds (radians per second, from the seed)
  const FAR_GAP = 3, FAR_DEPTH = 32, FAR_WIDE = 16, FAR_TALL = 12;  // the far molecules: from 3 to 35 units behind the cloud, up to
                                                              // 16 units wider and 12 taller than it on each side (always behind it)
  const FAR_SIZE = [.6, 1.6];                                 // a far molecule's size, as a multiple of the radius (seeded)
  const EDGE = .4;                                            // photons start this far left of the box and leave this far past it (inside the frame)
  const FADE_IN = .25, FADE_OUT = .35;                        // seconds: a photon (or beam) fades in as it appears and out as it ends
  const PHOTON_SAMPLES = 91, TRAIL_STEP = .005;               // each photon is drawn as this many glow points: its head, then points
                                                              // TRAIL_STEP seconds apart behind it (a streak that shows its direction)
  const PHOTON_SIZE = .55, PHOTON_BRIGHT = .32;               // the photon points (world size, and brightness): thin streaks
  const HEAD_SIZE = 1.3, HEAD_BRIGHT = 1.5, TAIL_SIZE = .8;   // the head is a bigger, brighter point; the tail tapers to 80% wide (the
                                                              // points must overlap, or the tail looks beaded; its brightness does the rest)
  const POINT_MAX = .09;                                      // a point is at most this share of the picture's height wide (close up)
  const BEAM_BRIGHT = .3, BEAM_MIN = .25;                    // a group's beam: its strength, and its radius beyond the spread
  const FLASH_SIZE = .9, FLASH_BRIGHT = 1.2, FLASH_RISE = .06, FLASH_DECAY = .45;  // a molecule's flash: rises, then fades
  const HALO_SCALE = 1.25, HALO_POWER = 1.6, HALO_BRIGHT = .5; // the flash's rim: a shell this much bigger than the sphere, glowing at
                                                              // its edge, at half the flash's brightness
  const FLOOD_SCALE = 1.8;                                    // the flood volume's size, as a multiple of the box's width, height and depth
  const FLOOD_LOW = .3;                                       // the flood's glow in its lower part, as a share of the glow at its top
  const BACK_RADIUS = 70, BACK_UP = .25, BACK_POWER = 3;      // the backdrop: a sphere 70 units round, its glow towards the back and
                                                              // a little up (y .25 for each unit back), falling off as a power of 3
  const BACK_BASE = [.08, .07], BACK_FLOOD = .35;            // the backdrop's faint light elsewhere (a little more at eye level), and
                                                              // the share of the flood colour it takes on
  const SEED_MOL = 1, SEED_PHOTON = 100000, SEED_VIB = 300000, SEED_FAR = 500000; // the seeds' starting numbers (kept apart)

  // Shared shader text: how much light is left at view distance d, where c is the cloud middle's view distance and r the
  // cloud's half depth. The front of the cloud keeps it all, the back keeps DEPTH_FAR, and far behind it falls to DEPTH_HAZE.
  const DEPTH_GLSL = 'uniform float uCloudR;\n' +
    'float kitDepth(float d, float c) { float rel = d - c;\n' +
    `  return mix(1.0, ${DEPTH_FAR.toFixed(3)}, smoothstep(-uCloudR, uCloudR, rel)) *\n` +
    `    mix(1.0, ${(DEPTH_HAZE / DEPTH_FAR).toFixed(3)}, smoothstep(uCloudR, uCloudR + ${DEPTH_HAZE_RANGE.toFixed(1)}, rel)); }\n`;
  // The view distance of the scene's middle (the group's origin), from the model-view matrix of an object placed at it.
  const CENTRE_GLSL = 'length((viewMatrix * vec4(uCentre, 1.0)).xyz)';

  // Builds the scene's objects (three.js). ctx: { THREE, words, label }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE;
    const { hash } = M;
    const made = [];                                   // every geometry, material, texture and instanced mesh made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };
    const tex = t => { made.push(t); return t; };
    const H = P.molecules.box.map(v => v / 2);         // the half sizes of the box (x, y, z)
    const R = P.molecules.radius;
    const HIT_RADIUS = R + PHOTON_RADIUS;              // a photon's centre line this close to a molecule's centre is a meeting
    const spacing = MOL_SPACING * Math.max(1, R / BASE_RADIUS);
    const root = new THREE.Group();                    // the timeline puts the group at its set's x position
    // Shared uniforms: the cloud's middle in the world (set each frame from the group's place) and its half depth.
    const shared = { uCentre: { value: new THREE.Vector3() }, uCloudR: { value: Math.max(H[0], H[1], H[2]) } };

    // The molecules: seeded positions in the box, at least "spacing" apart. Stops early only if the box is too full.
    const mols = [];
    for (let k = 0; k < MOL_TRIES && mols.length < P.molecules.count; k++) {
      const c = [0, 1, 2].map(a => (hash(SEED_MOL + 3 * k + a) * 2 - 1) * H[a]);
      if (mols.every(q => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) >= spacing)) mols.push(c);
    }
    if (mols.length < P.molecules.count) {
      throw new ParticleError(`${ctx.label} molecules.count: only ${mols.length} of ${P.molecules.count} molecules fit in the box ` +
        `with the spacing ${+spacing.toFixed(3)}; make the box bigger, the count smaller or the radius smaller`);
    }
    const NM = mols.length;
    const vibFreq = new Float32Array(3 * NM), vibPhase = new Float32Array(3 * NM);
    for (let i = 0; i < 3 * NM; i++) {
      vibFreq[i] = VIB_FREQ[0] + (VIB_FREQ[1] - VIB_FREQ[0]) * hash(SEED_VIB + i);
      vibPhase[i] = 2 * Math.PI * hash(SEED_VIB + 5000 + i);
    }

    // The first molecule a ray from p along d meets, other than "last". A meeting is the ray's entry into a sphere of HIT_RADIUS.
    // Returns { m, s } (s is the distance along the ray) or null.
    function firstHit(p, d, last) {
      let best = -1, bestS = Infinity;
      for (let m = 0; m < NM; m++) {
        if (m === last) continue;
        const ox = p[0] - mols[m][0], oy = p[1] - mols[m][1], oz = p[2] - mols[m][2];
        const b = ox * d[0] + oy * d[1] + oz * d[2];
        const disc = b * b - (ox * ox + oy * oy + oz * oz - HIT_RADIUS * HIT_RADIUS);
        if (disc < 0) continue;
        const s = -b - Math.sqrt(disc);
        if (s > 1e-6 && s < bestS) { bestS = s; best = m; }
      }
      return best < 0 ? null : { m: best, s: bestS };
    }
    // A seeded direction, uniform over the sphere (u and v are numbers from 0 to 1).
    const sphereDir = (u, v) => {
      const z = 2 * u - 1, r = Math.sqrt(1 - z * z), phi = 2 * Math.PI * v;
      return [r * Math.cos(phi), r * Math.sin(phi), z];
    };
    // One photon's whole life, worked out at build: a straight flight in from the left, a meeting at each molecule (scattered with the
    // chance "scatter" while bounces are left, otherwise passed through), and the flight out past the box. Returns the corners
    // (pts) and the time at each corner (ts), the scatter events (hits), and the time the photon ends.
    function simulate(start, t0, speed, scatter, bounces, s) {
      let p = start.slice(), d = [1, 0, 0], t = t0, last = -1, done = 0;
      const pts = [start.slice()], ts = [t0], hits = [];
      for (let step = 0; step < 30; step++) {
        const h = firstHit(p, d, last);
        if (h === null) break;
        const q = [0, 1, 2].map(a => p[a] + d[a] * h.s);
        t += h.s / speed;
        last = h.m;
        const k = s + 10 + 3 * step;                   // this step's seeded draws
        if (done < bounces && hash(k) < scatter) {
          done++;
          pts.push(q); ts.push(t); hits.push({ m: h.m, t });
          d = sphereDir(hash(k + 1), hash(k + 2));
        }
        p = q;
      }
      // The flight out: the photon goes on in a straight line until it crosses the box's walls, grown by EDGE.
      let sOut = Infinity;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-12) continue;
        const wall = d[a] > 0 ? H[a] + EDGE : -(H[a] + EDGE);
        sOut = Math.min(sOut, (wall - p[a]) / d[a]);
      }
      sOut = Math.max(sOut, 1e-3);
      const end = [0, 1, 2].map(a => p[a] + d[a] * sOut);
      t += sOut / speed;
      pts.push(end); ts.push(t);
      return { pts, ts, tEnd: t, hits };
    }

    // The beam's look: a round shaft along x (an open tube). It glows most where the eye looks through the middle of the tube
    // (the facing ratio), so it reads as a soft volume of light from any side; along its length it fades in slowly over its left
    // half and out over its right 65 per cent (overlapping), so no lighter column with a sharp left edge shows (a quick fade-in
    // over the first fifth, as before, showed one in the wide scene 5).
    const BEAM_VERT = 'uniform float uLen; varying float vAlong; varying vec3 vN; varying vec3 vV;\n' +
      'void main() { vAlong = position.x / uLen + 0.5; vec4 mv = modelViewMatrix * vec4(position, 1.0);\n' +
      'vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
    const BEAM_FRAG = 'uniform vec3 uColor; uniform float uStrength; varying float vAlong; varying vec3 vN; varying vec3 vV;\n' +
      'void main() { float face = abs(dot(normalize(vN), normalize(vV))); float across = face * face * face;\n' +
      'float along = smoothstep(0.0, 0.5, vAlong) * (1.0 - smoothstep(0.35, 1.0, vAlong));\n' +
      'gl_FragColor = vec4(uColor, across * along * uStrength);\n#include <colorspace_fragment>\n}';

    // The photons: every group's photons. They start evenly spaced through the group's window (a steady stream), each at a seeded
    // entry point (spread 1: anywhere on the box's face; spread 0: all on the middle line). Each group also gets a beam.
    const photons = [], hits = [], beams = [];
    P.photons.forEach((g, gi) => {
      const c = new THREE.Color();
      if (g.wavelength !== null) colors.wlColor(g.wavelength, c); else c.setHex(g.colour);
      const rgb = [c.r * g.brightness, c.g * g.brightness, c.b * g.brightness];
      for (let i = 0; i < g.count; i++) {
        const s = SEED_PHOTON + (gi * 200 + i) * 100;
        const t0 = g.from + (i + .5) / g.count * (g.to - g.from);
        const start = [-(H[0] + EDGE), (hash(s + 1) * 2 - 1) * H[1] * .9 * g.spread, (hash(s + 2) * 2 - 1) * H[2] * .9 * g.spread];
        const sim = simulate(start, t0, g.speed, g.scatter, g.bounces, s);
        photons.push({ t0, tEnd: sim.tEnd, ts: sim.ts, pts: sim.pts, rgb });
        for (const h of sim.hits) hits.push({ m: h.m, t: h.t, rgb });
      }
      // The beam: a soft round shaft of the group's colour from the left edge across the box, as wide as the group's entry spread.
      const radius = BEAM_MIN + H[1] * .9 * g.spread;
      const len = 2 * (H[0] + EDGE);
      const bm = mat(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: c.clone().multiplyScalar(g.brightness) }, uStrength: { value: 0 }, uLen: { value: len } },
        vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, side: THREE.DoubleSide,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      const bg = geo(new THREE.CylinderGeometry(radius, radius, len, 40, 1, true));
      bg.rotateZ(-Math.PI / 2);                        // the tube's length along x (its old y becomes x)
      const beam = new THREE.Mesh(bg, bm);
      beam.name = 'beam';
      root.add(beam);
      beams.push({ mat: bm, from: g.from, to: g.to });
    });
    const NP = photons.length;

    // The flood: a glowing volume over the cloud (an ellipsoid seen from inside or out, drawn by its inner side, glowing most
    // through its middle and fading smoothly to nothing at its edge, so no rim or shelf shows), in the flood colour, that grows over its window (only if the storyboard asks for it). It is brighter
    // in its upper half (a dome of air above), so a beam through the middle keeps its own colour. It also tints the backdrop and
    // the molecules (below), so the whole volume of air takes on its colour.
    let floodMat = null, floodMesh = null;
    const floodRgb = new THREE.Color(0, 0, 0);       // the flood colour times its strength now (zero without a flood)
    const floodBase = P.flood === null ? null : new THREE.Color(P.flood.colour);
    if (P.flood !== null) {
      floodMat = mat(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: floodBase.clone() }, uStrength: { value: 0 } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main() { vY = position.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);\n' +
          'vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying vec3 vN; varying vec3 vV; varying float vY;\n' +
          'void main() { float face = abs(dot(normalize(vN), normalize(vV)));\n' +
          `float a = smoothstep(0.0, 1.0, face * face) * uStrength * (${FLOOD_LOW.toFixed(2)} + ${(1 - FLOOD_LOW).toFixed(2)} * smoothstep(-0.5, 0.9, vY));\n` +
          'gl_FragColor = vec4(uColor, a);\n#include <colorspace_fragment>\n}',
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      floodMesh = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 40, 24)), floodMat);
      floodMesh.name = 'flood';
      floodMesh.scale.set(H[0] * FLOOD_SCALE, H[1] * FLOOD_SCALE, H[2] * FLOOD_SCALE);
      root.add(floodMesh);
    }

    // The backdrop: the inside of a big sphere round the cloud, with a soft glow in the backdrop colour towards the back (and a
    // little up), fainter elsewhere; the flood colour fills its upper half as the flood grows. Added light only (the stars
    // still show through it), and no fog (it is meant to be far away).
    const backMat = mat(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(P.backdrop.colour).multiplyScalar(P.backdrop.strength) }, uFlood: { value: floodRgb } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform vec3 uFlood; varying vec3 vDir;\n' +
        `void main() { vec3 d = normalize(vDir); float glow = pow(max(0.0, dot(d, normalize(vec3(0.0, ${BACK_UP.toFixed(3)}, -1.0)))), ${BACK_POWER.toFixed(1)});\n` +
        `float low = ${BACK_BASE[0].toFixed(3)} + ${BACK_BASE[1].toFixed(3)} * (1.0 - abs(d.y));\n` +
        'float up = 0.2 + 0.8 * smoothstep(-0.3, 0.8, d.y);\n' +
        `gl_FragColor = vec4(uColor * (low + glow) + uFlood * ${BACK_FLOOD.toFixed(3)} * up * (0.35 + 0.65 * glow), 1.0);\n#include <colorspace_fragment>\n}`,
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    const backdrop = new THREE.Mesh(geo(new THREE.SphereGeometry(BACK_RADIUS, 48, 24)), backMat);
    backdrop.name = 'backdrop';
    backdrop.frustumCulled = false;
    backdrop.renderOrder = -1;
    root.add(backdrop);

    // The look. Molecules: lit spheres (the storyboard's lights shade them), with a cool rim at their edges, dimmer towards the
    // back of the cloud, and tinted by the flood. The extra shading is added to the standard material's own shader.
    const molU = { uRim: { value: new THREE.Vector3(...RIM_COLOUR).multiplyScalar(RIM_STRENGTH) }, uFlood: { value: floodRgb } };
    function molShader(shader) {
      Object.assign(shader.uniforms, molU, shared);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform vec3 uFlood; uniform vec3 uCentre;\n' + DEPTH_GLSL)
        .replace('#include <opaque_fragment>',
          `float kitFace = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n` +
          `outgoingLight += uRim * pow(1.0 - kitFace, ${RIM_POWER.toFixed(2)}) + uFlood * ${FLOOD_TINT.toFixed(2)} * (0.35 + 0.65 * kitFace);\n` +
          `outgoingLight *= kitDepth(length(vViewPosition), ${CENTRE_GLSL});\n#include <opaque_fragment>`);
    }
    const molGeo = geo(new THREE.SphereGeometry(R, MOL_SEGMENTS[0], MOL_SEGMENTS[1]));
    const molMat = mat(new THREE.MeshStandardMaterial({ color: P.molecules.colour, roughness: MOL_ROUGH, metalness: 0,
      emissive: P.molecules.colour, emissiveIntensity: MOL_GLOW }));
    molMat.onBeforeCompile = molShader;
    const molecules = new THREE.InstancedMesh(molGeo, molMat, NM);
    molecules.name = 'molecules';
    made.push(molecules);                              // its dispose() frees the instance buffer (three.js listens for it)
    root.add(molecules);

    // The far molecules: seeded spots behind the cloud (always further from the camera's side than the cloud), each a sphere of
    // a seeded size. Same material, so they are lit and shaded the same, but the depth rule makes them dim, and the fog takes
    // the furthest. They do not move (the camera's motion shows them sliding behind the cloud: parallax).
    const NF = P.molecules.far;
    let farMesh = null;
    if (NF > 0) {
      farMesh = new THREE.InstancedMesh(molGeo, molMat, NF);
      farMesh.name = 'far';
      made.push(farMesh);
      const d = new THREE.Object3D();
      for (let i = 0; i < NF; i++) {
        const s = SEED_FAR + 4 * i;
        d.position.set((hash(s) * 2 - 1) * (H[0] + FAR_WIDE), (hash(s + 1) * 2 - 1) * (H[1] + FAR_TALL),
          -(H[2] + FAR_GAP + hash(s + 2) * FAR_DEPTH));
        d.scale.setScalar(FAR_SIZE[0] + (FAR_SIZE[1] - FAR_SIZE[0]) * hash(s + 3));
        d.updateMatrix();
        farMesh.setMatrixAt(i, d.matrix);
      }
      farMesh.instanceMatrix.needsUpdate = true;
      farMesh.frustumCulled = false;
      root.add(farMesh);
    }

    // A soft round glow texture for the points, made here (no canvas), so the scene also runs in Node.
    const GLOW_N = 64, glowData = new Uint8Array(GLOW_N * GLOW_N * 4);
    for (let y = 0; y < GLOW_N; y++) {
      for (let x = 0; x < GLOW_N; x++) {
        const r = Math.min(1, Math.hypot((x + .5) / GLOW_N * 2 - 1, (y + .5) / GLOW_N * 2 - 1));
        const o = 4 * (y * GLOW_N + x);
        glowData[o] = glowData[o + 1] = glowData[o + 2] = 255;
        glowData[o + 3] = Math.round((1 - r) * (1 - r) * 255);
      }
    }
    const glow = tex(new THREE.DataTexture(glowData, GLOW_N, GLOW_N, THREE.RGBAFormat));
    glow.minFilter = THREE.LinearFilter; glow.magFilter = THREE.LinearFilter; glow.needsUpdate = true;
    // The points' extra shading, added to the points material's own shader: each point's own size (aSize: the head is bigger and
    // the tail tapers), a cap on the size close to the camera (a share of the picture's height), and the depth rule on its colour
    // (smaller and dimmer further away; the size already falls with distance, as in any perspective view).
    function pointShader(shader) {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aSize; uniform vec3 uCentre;\n' + DEPTH_GLSL)
        .replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;')
        .replace('#include <fog_vertex>', `#include <fog_vertex>\ngl_PointSize = min(gl_PointSize, scale * ${(2 * POINT_MAX).toFixed(3)});\n` +
          `#ifdef USE_COLOR\nvColor.rgb *= kitDepth(length(mvPosition.xyz), ${CENTRE_GLSL});\n#endif`);
    }
    function pointsMaterial(size) {
      const m = mat(new THREE.PointsMaterial({ size, map: glow, vertexColors: true,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.onBeforeCompile = pointShader;
      return m;
    }
    // The photons: one Points object, PHOTON_SAMPLES points per photon (the head, then the trail behind it). Slot k * NP + i is
    // photon i's point k. Each frame sets their positions and colours (the colour is zero when a point is not shown).
    const phPos = new Float32Array(3 * PHOTON_SAMPLES * NP), phCol = new Float32Array(3 * PHOTON_SAMPLES * NP);
    const phSize = new Float32Array(PHOTON_SAMPLES * NP);
    for (let k = 0; k < PHOTON_SAMPLES; k++) {
      const share = k / (PHOTON_SAMPLES - 1);
      phSize.fill(k === 0 ? HEAD_SIZE : 1 - (1 - TAIL_SIZE) * share, k * NP, (k + 1) * NP);
    }
    const phGeo = geo(new THREE.BufferGeometry());
    phGeo.setAttribute('position', new THREE.BufferAttribute(phPos, 3));
    phGeo.setAttribute('color', new THREE.BufferAttribute(phCol, 3));
    phGeo.setAttribute('aSize', new THREE.BufferAttribute(phSize, 1));
    const phPoints = new THREE.Points(phGeo, pointsMaterial(PHOTON_SIZE));
    phPoints.name = 'photons';
    phPoints.frustumCulled = false;
    root.add(phPoints);
    // The flashes: one Points object over the molecules, each drawn in the colour of the photon that last hit it.
    const flPos = new Float32Array(3 * NM), flCol = new Float32Array(3 * NM);
    const flGeo = geo(new THREE.BufferGeometry());
    flGeo.setAttribute('position', new THREE.BufferAttribute(flPos, 3));
    flGeo.setAttribute('color', new THREE.BufferAttribute(flCol, 3));
    flGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(NM).fill(1), 1));
    const flPoints = new THREE.Points(flGeo, pointsMaterial(FLASH_SIZE * Math.sqrt(R / BASE_RADIUS)));
    flPoints.name = 'flashes';
    flPoints.frustumCulled = false;
    root.add(flPoints);
    // The halos: a shell round each molecule, glowing at its edge in the flash colour (a rim of light on the sphere when it is
    // hit). Same flash curve and colour as the flash points; zero (nothing drawn) while the molecule is not lit.
    const haloCol = new Float32Array(3 * NM);
    const haloGeo = geo(new THREE.SphereGeometry(R * HALO_SCALE, 20, 12));
    const haloAttr = new THREE.InstancedBufferAttribute(haloCol, 3);
    haloGeo.setAttribute('aFlash', haloAttr);
    const haloMat = mat(new THREE.ShaderMaterial({
      vertexShader: 'attribute vec3 aFlash; varying vec3 vF; varying vec3 vN; varying vec3 vV;\n' +
        'void main() { vF = aFlash; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);\n' +
        'vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vF; varying vec3 vN; varying vec3 vV;\n' +
        `void main() { float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${HALO_POWER.toFixed(2)});\n` +
        'gl_FragColor = vec4(vF * edge, 1.0);\n#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    const halos = new THREE.InstancedMesh(haloGeo, haloMat, NM);
    halos.name = 'halos';
    made.push(halos);
    root.add(halos);

    // Where a photon is at time t: on its corner path, between the two corners that bracket t. Writes it into phPos at i3.
    function placeAt(ph, t, i3) {
      const ts = ph.ts, pts = ph.pts;
      let k = 0;
      while (k < ts.length - 2 && t > ts[k + 1]) k++;
      const dt = ts[k + 1] - ts[k];
      const u = dt > 0 ? M.clamp((t - ts[k]) / dt) : 0;
      for (let a = 0; a < 3; a++) phPos[i3 + a] = pts[k][a] + (pts[k + 1][a] - pts[k][a]) * u;
    }
    // How visible a photon is at time t: 0 outside its life, rising over FADE_IN after it appears and falling over FADE_OUT at its end.
    function fadeAt(ph, t) {
      if (t < ph.t0 || t > ph.tEnd) return 0;
      return M.lin(t, ph.t0, ph.t0 + FADE_IN) * (1 - M.lin(t, ph.tEnd - FADE_OUT, ph.tEnd));
    }
    // A molecule's flash at dt seconds after a hit: rises in FLASH_RISE, then fades over FLASH_DECAY. Zero before the hit.
    function flashCurve(dt) {
      if (dt < 0) return 0;
      if (dt < FLASH_RISE) return dt / FLASH_RISE;
      return Math.max(0, 1 - (dt - FLASH_RISE) / FLASH_DECAY);
    }
    const bestF = new Float64Array(NM), bestC = new Float32Array(3 * NM);
    const dummy = new THREE.Object3D();

    // Each frame: a function of t only. Photons (with their trails), molecules (the vibration, the flashes and halos), beams, the
    // flood and its tint are all set from t. The cloud's middle is read from where the group is placed (by the timeline).
    function update(t) {
      root.updateWorldMatrix(true, false);
      shared.uCentre.value.setFromMatrixPosition(root.matrixWorld);
      for (let i = 0; i < NP; i++) {
        const ph = photons[i];
        for (let k = 0; k < PHOTON_SAMPLES; k++) {     // k = 0 is the head; larger k is further back along the trail
          const tk = t - k * TRAIL_STEP, slot = k * NP + i;
          placeAt(ph, tk, 3 * slot);                   // every frame, even when hidden (the path is held at its ends), so no value is left over
          const w = fadeAt(ph, tk) * ((PHOTON_SAMPLES - k) / PHOTON_SAMPLES) ** 2 * (k === 0 ? HEAD_BRIGHT : 1);
          for (let c = 0; c < 3; c++) phCol[3 * slot + c] = ph.rgb[c] * w * PHOTON_BRIGHT;
        }
      }
      bestF.fill(0);
      for (const h of hits) {
        const f = flashCurve(t - h.t);
        if (f > bestF[h.m]) { bestF[h.m] = f; bestC.set(h.rgb, 3 * h.m); }
      }
      for (let m = 0; m < NM; m++) {
        const x = mols[m][0] + P.molecules.vibrate * Math.sin(t * vibFreq[3 * m] + vibPhase[3 * m]);
        const y = mols[m][1] + P.molecules.vibrate * Math.sin(t * vibFreq[3 * m + 1] + vibPhase[3 * m + 1]);
        const z = mols[m][2] + P.molecules.vibrate * Math.sin(t * vibFreq[3 * m + 2] + vibPhase[3 * m + 2]);
        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        molecules.setMatrixAt(m, dummy.matrix);
        halos.setMatrixAt(m, dummy.matrix);
        flPos[3 * m] = x; flPos[3 * m + 1] = y; flPos[3 * m + 2] = z;
        for (let c = 0; c < 3; c++) {
          flCol[3 * m + c] = bestC[3 * m + c] * bestF[m] * FLASH_BRIGHT;
          haloCol[3 * m + c] = bestC[3 * m + c] * bestF[m] * HALO_BRIGHT;
        }
      }
      for (const b of beams) b.mat.uniforms.uStrength.value = BEAM_BRIGHT * M.lin(t, b.from, b.from + FADE_IN) * (1 - M.lin(t, b.to - FADE_OUT, b.to));
      molecules.instanceMatrix.needsUpdate = true;
      halos.instanceMatrix.needsUpdate = true;
      haloAttr.needsUpdate = true;
      phGeo.attributes.position.needsUpdate = true; phGeo.attributes.color.needsUpdate = true;
      flGeo.attributes.position.needsUpdate = true; flGeo.attributes.color.needsUpdate = true;
      if (floodMat !== null) {
        const s = P.flood.strength * M.seg(t, P.flood.from, P.flood.to);
        floodMat.uniforms.uStrength.value = s;
        floodRgb.copy(floodBase).multiplyScalar(s);
      }
    }

    return {
      group: root,
      update(t) { update(t); },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, ParticleError, PHOTON_SAMPLES };
});
