// Assets: a lit, shaded Earth-like globe whose land is part of its surface (stage 3, sky-blue video, group 1).
// Used by the planet_atmosphere scene (the final planet) and, in later groups, by path_compare (the Earth in the sunset scene),
// so every use shows the same Earth. The ground view of planet_atmosphere also reads the SAME land shapes (see makeLandField),
// so the distant coast seen from the sea is a piece of this planet.
// Format: a plain script. It sets window.KIT.assets.earth = { makeEarth, makeLandField, ... }, and module.exports in Node (the tests).
// It needs KIT.math (the seeded hash). It uses no canvas and no browser: the surface colours are made in code as a three.js
// DataTexture (a list of bytes), so it also works in the Node tests.
//
// makeEarth(THREE, opts) returns { group, update(t, air), dispose(), field }:
//   opts.radius      the globe's radius in scene units (default 3)
//   opts.sea         the sea colour as a number (default 0x1a6ea8)
//   opts.land        the land colour as a number (default 0x7fa04e)
//   opts.seed        any number: which continents (default 1). The same seed always gives the same Earth.
//   opts.airColour   the air shell's glow colour as a number (default 0x7fd3ff)
//   opts.spin        how fast the globe turns, in radians per second (default 0.08)
//   opts.texWidth    the surface texture's width in pixels (default 768; its height is half)
//   update(t, air): t in seconds (the globe turns with t), air from 0 (no air shell glow) to 1 (full glow).
//   The state is a function of t and air only. dispose() frees every geometry, material and texture it made.
// The look: a MeshStandardMaterial with the colour texture, so the storyboard's lights shade it for real (a bright side and a
// dark side). The land is drawn into the same texture as the sea: shallow, lighter water along the shores, a pale beach line,
// lowland in the land colour, darker highland, small colour variation, and white caps at the poles. Texels near a shore are
// the average of 4 points spread over the texel (so coastlines are smooth, not stair-stepped), and the texture has mipmaps and
// anisotropic filtering (for the globe's edge, where the texture is squeezed). Around it, two see-through
// shells with an edge-brightening (fresnel-like) look: a thin one on the globe's edge, and a larger one drawn from the inside
// whose glow shows only as a ring outside the globe's edge. Both are added on top (additive) and scale with "air".
//
// makeLandField(seed) returns { height(x, y, z), colourAt(h, x, y, z, sea, land, out) }:
//   height: for a point on the unit sphere, a number: above 0 is land, below 0 is sea (about 0.3 of the sphere is land).
//   colourAt: writes the surface colour [r, g, b] (0..255) into out. Used by the texture and by the ground view's coast.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = factory(NODE ? require('../engine/math.js') : root.KIT.math);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.assets = root.KIT.assets || {}; root.KIT.assets.earth = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';

  // INTERNAL look: how much of the sphere is land (the sea level is the value that many of a seeded sample lie above), the
  // continents' size (noise frequency), the shore's shallow-water width (in height units) and strength, the beach width,
  // the height where lowland turns to highland, and the pole caps (the |y| where they start and are full).
  const LAND_SHARE = .32, CONTINENT_FREQ = 1.35, SHALLOW_WIDTH = .055, SHALLOW_MIX = .75, BEACH = .018, HIGHLAND = .16;
  const CAP_FROM = .84, CAP_FULL = .93;
  // INTERNAL look: the shore smoothing of the surface texture. A texel whose height is within SHORE_BAND of the sea level
  // (about 5 texels' worth of height at 768 wide, from a measured typical change of about .008 a texel near shores) takes the average colour of 4 points spread over it, in texel units.
  const SHORE_BAND = .04, SHORE_SAMPLES = [[-.375, -.125], [.125, -.375], [.375, .125], [-.125, .375]];
  // INTERNAL look: the surface texture's filtering: smaller copies (mipmaps) for where the globe's edge squeezes the texture,
  // and anisotropic filtering (three.js limits it to what the graphics card allows).
  const TEX_ANISOTROPY = 4;
  // INTERNAL look: the air shells (sizes against the globe's radius), the strengths at air = 1, the power of the falloff,
  // and the segments of the sphere.
  const AIR_SCALE = 1.14, GLOW_STRENGTH = 1.6, GLOW_POWER = 2.5, SKIN_SCALE = 1.012, SKIN_STRENGTH = .5, SKIN_POWER = 3;
  const WIDE = 64, TALL = 48, SHOW_ABOVE = .01;
  // The rim's value at the globe's edge for the outer shell, for a camera a long way off: sqrt(1 - 1/AIR_SCALE^2).
  const LIMB = Math.sqrt(1 - 1 / (AIR_SCALE * AIR_SCALE));
  const hash = M.hash;

  // Smooth 3-D value noise (0..1): seeded random values on a grid, blended smoothly. Seam-free on a sphere.
  function noise3(seed, x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const g = (a, b, c) => hash(seed * 977 + (ix + a) + (iy + b) * 57 + (iz + c) * 131);
    const x00 = g(0, 0, 0) + (g(1, 0, 0) - g(0, 0, 0)) * u, x10 = g(0, 1, 0) + (g(1, 1, 0) - g(0, 1, 0)) * u;
    const x01 = g(0, 0, 1) + (g(1, 0, 1) - g(0, 0, 1)) * u, x11 = g(0, 1, 1) + (g(1, 1, 1) - g(0, 1, 1)) * u;
    const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    return y0 + (y1 - y0) * w;
  }
  // Fractal noise: `octaves` layers of noise3, each twice as fine and half as strong. About 0..1.
  // The land uses 5 layers; the cloud texture in planet_atmosphere.js uses 4.
  function fbm(seed, x, y, z, octaves) {
    let sum = 0, amp = .5, norm = 0, f = 1;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise3(seed + i * 13, x * f, y * f, z * f); norm += amp; amp *= .5; f *= 2.03;
    }
    return sum / norm;
  }

  function makeLandField(seed) {
    // The sea level: found from a seeded sample of points on the sphere, so about LAND_SHARE of the sphere is land for any seed.
    const raw = (x, y, z) => {
      const f = CONTINENT_FREQ;
      // A gentle warp (the points are moved a little by a second, slow noise) so the shores are not a plain noise contour.
      const wx = (noise3(seed + 71, x * 1.1, y * 1.1, z * 1.1) - .5) * .5;
      const wy = (noise3(seed + 72, x * 1.1, y * 1.1, z * 1.1) - .5) * .5;
      const wz = (noise3(seed + 73, x * 1.1, y * 1.1, z * 1.1) - .5) * .5;
      return fbm(seed, (x + wx) * f + 5, (y + wy) * f + 5, (z + wz) * f + 5, 5);
    };
    const sample = [];
    for (let i = 0; i < 1500; i++) {
      const th = hash(seed * 31 + i * 2 + .5) * 2 * Math.PI, cp = 2 * hash(seed * 31 + i * 2 + 1.5) - 1, sp = Math.sqrt(1 - cp * cp);
      sample.push(raw(sp * Math.cos(th), cp, sp * Math.sin(th)));
    }
    sample.sort((a, b) => a - b);
    const level = sample[Math.floor(sample.length * (1 - LAND_SHARE))];
    const spread = Math.max(1e-3, sample[sample.length - 1] - sample[0]);
    const height = (x, y, z) => (raw(x, y, z) - level) / spread * 2.2;

    // The surface colour at a point: h is height(x, y, z). sea and land are 0xrrggbb numbers. Writes [r, g, b] (0..255) into out.
    const SHALLOW = [64, 182, 176], BEACH_COL = [221, 205, 150], HIGH = [102, 88, 58], ICE = [236, 244, 250];
    const colourAt = (h, x, y, z, sea, land, out) => {
      const sr = (sea >> 16) & 255, sg = (sea >> 8) & 255, sb = sea & 255;
      const lr = (land >> 16) & 255, lg = (land >> 8) & 255, lb = land & 255;
      const mix = (a, b, k) => a + (b - a) * k;
      let r, g, b;
      if (h <= 0) {
        // Sea: the colour of the sea, a little darker far from any shore, lighter and greener in the shallows along it.
        const deep = M.clamp(-h / .35);
        const shallow = Math.exp(-(-h) / SHALLOW_WIDTH) * SHALLOW_MIX;
        const dark = 1 - .3 * deep;
        r = mix(sr * dark, SHALLOW[0], shallow); g = mix(sg * dark, SHALLOW[1], shallow); b = mix(sb * dark, SHALLOW[2], shallow);
      } else {
        // Land: a beach at the shore, then lowland in the land colour, and darker, browner highland higher up. A fine
        // noise varies the colour a little so the land is not flat.
        const grain = noise3(seed + 91, x * 9, y * 9, z * 9) - .5, patch = noise3(seed + 92, x * 5, y * 5, z * 5) - .5;
        const vary = 1 + grain * .22 + patch * .3;
        const hi = M.clamp((h - HIGHLAND * .5) / HIGHLAND);
        r = mix(lr, HIGH[0], hi * .75) * vary; g = mix(lg, HIGH[1], hi * .75) * vary; b = mix(lb, HIGH[2], hi * .75) * vary;
        const beach = 1 - M.clamp(h / BEACH);
        r = mix(r, BEACH_COL[0], beach); g = mix(g, BEACH_COL[1], beach); b = mix(b, BEACH_COL[2], beach);
      }
      // The pole caps (the edge is moved a little by noise): white, over sea and land.
      const edge = Math.abs(y) + (noise3(seed + 93, x * 6, y * 6, z * 6) - .5) * .09;
      const cap = M.clamp((edge - CAP_FROM) / (CAP_FULL - CAP_FROM));
      out[0] = Math.min(255, mix(r, ICE[0], cap)); out[1] = Math.min(255, mix(g, ICE[1], cap)); out[2] = Math.min(255, mix(b, ICE[2], cap));
      return out;
    };
    return { seed, height, colourAt };
  }

  // The surface texture: an equirectangular map (the whole sphere unrolled: x across is longitude, y up is latitude), as a
  // three.js DataTexture. Each texel's colour is the field's colour for the point on the sphere it covers, so there is no seam.
  function makeSurfaceTexture(THREE, field, sea, land, width) {
    const w = width, h = Math.max(2, Math.round(width / 2));
    // The bytes are a pure function of (seed, sea, land, width), so they are made once and reused (each texture is still its own object).
    const cacheKey = [field.seed, sea, land, w].join(':');
    let data = BYTES.get(cacheKey);
    if (!data) { data = paint(field, sea, land, w, h); BYTES.set(cacheKey, data); }
    const tex = new THREE.DataTexture(data.slice(), w, h, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
    tex.anisotropy = TEX_ANISOTROPY;
    tex.needsUpdate = true;
    return tex;
  }
  const BYTES = new Map();
  // The colour for texture coordinates (u, v), both 0..1, written into col. Row 0 (v near 0) is the south pole side.
  // The same mapping as three.js's SphereGeometry: x = -cos(lon) sin(theta), y = cos(theta), z = sin(lon) sin(theta).
  function colourAtUV(field, sea, land, u, v, col) {
    const theta = (1 - v) * Math.PI, st = Math.sin(theta), lon = u * 2 * Math.PI;
    const x = -Math.cos(lon) * st, y = Math.cos(theta), z = Math.sin(lon) * st;
    const h = field.height(x, y, z);
    field.colourAt(h, x, y, z, sea, land, col);
    return h;
  }
  function paint(field, sea, land, w, h) {
    const data = new Uint8Array(w * h * 4), col = [0, 0, 0], sub = [0, 0, 0];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const hc = colourAtUV(field, sea, land, (i + .5) / w, (j + .5) / h, col);
        // Near a shore, the texel is the average of SHORE_SAMPLES points spread over it (a rotated grid), so a coastline
        // crosses a texel as a blend of sea and land instead of a hard step (no stair-steps and no dotted beach line).
        if (Math.abs(hc) < SHORE_BAND) {
          let r = 0, g = 0, b = 0;
          for (const [di, dj] of SHORE_SAMPLES) {
            colourAtUV(field, sea, land, (i + .5 + di) / w, (j + .5 + dj) / h, sub);
            r += sub[0]; g += sub[1]; b += sub[2];
          }
          col[0] = r / SHORE_SAMPLES.length; col[1] = g / SHORE_SAMPLES.length; col[2] = b / SHORE_SAMPLES.length;
        }
        const p = 4 * (j * w + i);
        data[p] = Math.round(col[0]); data[p + 1] = Math.round(col[1]); data[p + 2] = Math.round(col[2]); data[p + 3] = 255;
      }
    }
    return data;
  }

  function makeEarth(THREE, opts = {}) {
    const radius = opts.radius === undefined ? 3 : opts.radius;
    const sea = opts.sea === undefined ? 0x1a6ea8 : opts.sea;
    const land = opts.land === undefined ? 0x7fa04e : opts.land;
    const seed = opts.seed === undefined ? 1 : opts.seed;
    const airColour = opts.airColour === undefined ? 0x7fd3ff : opts.airColour;
    const spin = opts.spin === undefined ? .08 : opts.spin;
    const texWidth = opts.texWidth === undefined ? 768 : opts.texWidth;
    const made = [];
    const keep = x => { made.push(x); return x; };
    const group = new THREE.Group();
    group.name = 'earth';

    const field = makeLandField(seed);
    const tex = keep(makeSurfaceTexture(THREE, field, sea, land, texWidth));
    const globe = new THREE.Group();     // turns slowly; the shells do not need to turn
    group.add(globe);
    const body = new THREE.Mesh(keep(new THREE.SphereGeometry(radius, WIDE, TALL)),
      keep(new THREE.MeshStandardMaterial({ map: tex, roughness: .62, metalness: 0 })));
    body.name = 'earth-surface';
    globe.add(body);

    // The thin edge skin (front faces): brightest where the surface turns away from the camera (fresnel-like), clear in the middle.
    const skinMat = keep(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(airColour) }, uStrength: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV;\n' +
        'void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying vec3 vN; varying vec3 vV;\n' +
        'void main() { float f = 1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);\n' +
        `gl_FragColor = vec4(uColor, clamp(pow(f, ${SKIN_POWER.toFixed(1)}) * uStrength, 0.0, 1.0));\n#include <colorspace_fragment>\n}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    const skin = new THREE.Mesh(keep(new THREE.SphereGeometry(radius * SKIN_SCALE, WIDE, TALL)), skinMat);
    skin.name = 'earth-air-skin';
    group.add(skin);

    // The outer shell, drawn from the inside (back faces): the globe hides its far side, so only a ring outside the globe's
    // edge shows. It is brightest at the edge and falls off outwards.
    const shellMat = keep(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(airColour) }, uStrength: { value: 0 }, uLimb: { value: LIMB } },
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vN; varying vec3 vV;\n' +
        'void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; uniform float uLimb; varying vec3 vN; varying vec3 vV;\n' +
        'void main() { float f = clamp(abs(dot(normalize(vN), normalize(vV))) / uLimb, 0.0, 1.0);\n' +
        `gl_FragColor = vec4(uColor, clamp(pow(f, ${GLOW_POWER.toFixed(1)}) * uStrength, 0.0, 1.0));\n#include <colorspace_fragment>\n}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    const shell = new THREE.Mesh(keep(new THREE.SphereGeometry(radius * AIR_SCALE, WIDE, TALL)), shellMat);
    shell.name = 'earth-air-shell';
    group.add(shell);

    function update(t, air = 0) {
      const a = Math.min(1, Math.max(0, air));
      globe.rotation.y = spin * t;
      skin.visible = shell.visible = a > SHOW_ABOVE;
      skinMat.uniforms.uStrength.value = SKIN_STRENGTH * a;
      shellMat.uniforms.uStrength.value = GLOW_STRENGTH * a;
    }
    update(0, 0);

    return { group, update, dispose() { for (const x of made) x.dispose(); }, field };
  }

  return { makeEarth, makeLandField, noise3, fbm, LAND_SHARE };
});
