// Scene: what is left of the chameleon video's own scene code. It holds the stars, the lights and the camera. The wavelength
// track is no longer here: it is the storyboard's "tracks" section (group G), defined by engine/core.js before any scene is
// built, and read through the tracks module. Sets A, L, P, S and T and the icons were moved into scene modules that the
// storyboard drives (see the list below). The wavelength colour comes from the colours module, and the renderer is made by
// engine/core.js.
// The parts still in this file (the stars, the lights and the camera) are not yet scene modules. Later groups move them, one at
// a time; until then this file holds their values for this one video (see kit/README.md, "Scene catalogue").
// Stage 2, group A: the paint can, dye flask, X marks and atom
// (set T) are now scenes/prop_bust.js, driven by the storyboard's "scenes" list. Stage 2, group B: the antenna and its
// glow (the rest of set T) are now scenes/meter_gadget.js. Stage 2, group C: the x and question icons of set A are now
// scenes/interaction.js. Stage 2, group D: the chameleon on its branch (set A, its backdrop, leaves and finale) is now
// scenes/character_stage.js, and the chameleon model is assets/chameleon.js. Stage 2, group E: the skin slabs (set S)
// are now scenes/layer_stack.js. Stage 2, group F: the two small chameleons, hearts, bolts, sun and grey pictures (set P)
// are now scenes/character_pair.js. Stage 2, group H: the lattice (set L) and the light going in and out are now scenes/lattice.js
// and scenes/light_rays.js. The set positions (OFF) come from the storyboard's "sets".
// Format: a plain script. It sets window.KIT.scenes.chameleon(THREE, env), called once by engine/core.js.
(function () {
  'use strict';
  const KIT = window.KIT;
  const { clamp, sstep, lerp, seg, lin, hash } = KIT.math;

  KIT.scenes = KIT.scenes || {};
  KIT.scenes.chameleon = function (THREE, env) {
    // Build-time check (group G): the physics tint in the lights reads the "wavelength" track every frame, so it must be
    // defined before this scene is built. Checked here, before anything else, so the page stops with a message.
    if (!KIT.tracks.has('wavelength')) {
      throw new Error('legacy scene (chameleon_legacy.js): no number track named "wavelength" is defined; the physics tint in the lights ' +
        'reads it. Add "wavelength" to the storyboard\'s "tracks" section.');
    }
    const { scene, cam, W, H } = env;
    const wlColor = (s, c = new THREE.Color()) => KIT.colors.wlColor(s, c);   // by_wavelength colour rule (engine/colors.js)

const PI = Math.PI;
const ambient = new THREE.AmbientLight(0xffffff, 0.5 * PI);
const keyL = new THREE.PointLight(0xffffff, 2 * PI, 0, 0);
const rimL = new THREE.PointLight(0x66aaff, 1.5 * PI, 0, 0);
scene.add(ambient, keyL, rimL);
/* world offsets of the five "sets": the storyboard's "sets" (one copy, read here; the scenes name their set) */
const OFF = env.sets;

// Texture helper (iconTex, used by the stars): assets/sprites.js, shared with the scene modules.
const { iconTex } = env.sprites;

/* =====================================================================
   SETS  (each narration beat has its own 3D set, placed far apart on X
   so the camera can fly between them)
   ===================================================================== */
const tmpC = new THREE.Color();   // a working colour shared by the lights (applyLights writes it before it reads it)

/* drifting dust / stars across the whole flight path */
{
  const N = 1200, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    p[i * 3] = -15 + hash(i) * (OFF.P + 45); p[i * 3 + 1] = (hash(i + 500) - .5) * 18; p[i * 3 + 2] = -18 + hash(i + 900) * 22;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xa9bcd0, size: .14, map: iconTex('glow'), alphaTest: .02, depthWrite: false, transparent: true, opacity: .7, sizeAttenuation: true })));
}

/* ---------------- SET A (the chameleon on its branch, its backdrop and the finale) is scenes/character_stage.js ----------------
   Stage 2, group D. Its hero, backdrop, leaves and sparkles, and its timing, are built and drawn by that module. */

/* ---------------- SET L : the lattice, the light going in and out, and the small chameleon ----------------
   Set L is no longer in this file. The crystals, the links, the glow light and the small chameleon are scenes/lattice.js, and
   the photons (the white light in and the coloured light out) are scenes/light_rays.js. Both sit at OFF.L (the storyboard's
   "sets"), with the times, colours and sizes from the storyboard's "scenes" list. */

// The wavelength number at time t (the storyboard's "wavelength" track). The lights' physics tint below reads it.
function sWL(t) { return KIT.tracks.value('wavelength', t); }   // spacing / wavelength parameter for the whole physics story

/* ---------------- SET T : antenna / paint and dye crossed out ----------------
   Set T is no longer in this file. Its antenna (and the metal, the strip, the rings and the glow) is scenes/meter_gadget.js,
   and the paint can, flask and atom are scenes/prop_bust.js. Both sit at OFF.T, the position from the storyboard's "sets". */

/* ---------------- SET P : social signals (the two small chameleons, hearts, bolts, sun, grey pictures) ----------------
   Set P is no longer in this file. It is scenes/character_pair.js, driven by the storyboard's "scenes" list, at OFF.P. */

/* =====================================================================
   LIGHTING per beat (blended over 0.9 s at each scene change)
   ===================================================================== */
const SC = [ // start, key colour, key I, rim colour, rim I, ambient I, background
  [0,     0xfff1d6, 2.2, 0x66aaff, 1.2, .55, 0x0b1a14],
  [3.22,  0xe6f0ff, 2.0, 0xff7a3a, 1.4, .50, 0x0a1020],
  [6.63,  0xfff4e0, 2.4, 0x4fd0ff, 1.5, .70, 0x08121a],
  [15.2,  0xbfe8ff, 1.0, 0x7a5cff, 1.3, .35, 0x050813],
  [22.27, 0x9fd8ff, 1.1, 0x35e0b0, 1.3, .35, 0x04101a],
  [28.68,  0xffd08a, 1.3, 0xff5a2a, 1.6, .35, 0x1a0a06],
  [38.7,  0xffffff, 1.6, 0x66ccff, 1.6, .35, 0x07060f],
  [45.47, 0xfff0d8, 2.0, 0xff8fb0, 1.5, .55, 0x10161c],
  [51.88, 0xb8c0c8, 1.2, 0x667788, .6, .30, 0x0a0c0f],
  [55.2,  0xfff6e8, 2.2, 0x66ddff, 2.0, .55, 0x070a12],
].map(r => ({ t: r[0], key: new THREE.Color(r[1]), ki: r[2], rim: new THREE.Color(r[3]), ri: r[4], amb: r[5], bg: new THREE.Color(r[6]) }));
const LK = { key: new THREE.Color(), rim: new THREE.Color(), bg: new THREE.Color() };
const RED = new THREE.Color(0xff2a2a);
function applyLights(t, target) {
  let i = SC.length - 1; while (i > 0 && SC[i].t > t) i--;
  const c = SC[i], p = SC[Math.max(0, i - 1)], w = i === 0 ? 1 : seg(t, c.t, c.t + .9);
  LK.key.copy(p.key).lerp(c.key, w); LK.rim.copy(p.rim).lerp(c.rim, w); LK.bg.copy(p.bg).lerp(c.bg, w);
  let ki = lerp(p.ki, c.ki, w), ri = lerp(p.ri, c.ri, w), am = lerp(p.amb, c.amb, w);
  if (t > 15.2 && t < 45.5) {                       // physics scenes: light takes on the reflected wavelength
    const k = seg(t, 15.2, 16) * (1 - seg(t, 44.8, 45.6));
    wlColor(sWL(t), tmpC); LK.rim.lerp(tmpC, .6 * k); LK.key.lerp(tmpC, .22 * k); LK.bg.lerp(tmpC.multiplyScalar(.09), k);
  }
  if (t > 49.3 && t < 50.8) {                       // rivals: red flash
    const k = seg(t, 49.3, 49.6) * (1 - seg(t, 50.3, 50.8)); LK.rim.lerp(RED, .8 * k); LK.bg.lerp(RED.clone().multiplyScalar(.12), k);
  }
  if (t > 55.2) { wlColor(.5 + .5 * Math.sin((t - 55.2) * .85 + 1), tmpC); LK.rim.lerp(tmpC, .5); }
  keyL.color.copy(LK.key); keyL.intensity = ki * PI;
  rimL.color.copy(LK.rim); rimL.intensity = ri * PI; ambient.intensity = am * PI;
  scene.background.copy(LK.bg); scene.fog.color.copy(LK.bg);
  keyL.position.set(target.x + 3, target.y + 4, target.z + 6);
  rimL.position.set(target.x - 4, target.y + 2.5, target.z - 4);
}

/* =====================================================================
   CAMERA PATH  (key = [time, pos xyz, target xyz, ease])
   ===================================================================== */
const ck = (t, o, px, py, pz, tx, ty, tz, e = 0) => [t, o + px, py, pz, o + tx, ty, tz, e];
const CAM = [
  ck(0,    OFF.A, 0, .6, 11.5,   0, .3, 0),
  ck(3.1,  OFF.A, 1.3, .9, 11.0,  .1, .5, 0),
  ck(3.4,  OFF.A, 1.5, 1.0, 10.4, .2, .6, 0, 1),
  ck(6.4,  OFF.A, 1.4, 1.7, 8.8, .7, 1.4, .6),
  ck(7.3,  OFF.S, 2.8, 3.6, 9.0, 0, .5, 0, 1),
  ck(9.7,  OFF.S, 3.2, 3.2, 8.0, 0, .6, 0),
  ck(10.2, OFF.S, 1.6, 3.2, 5.8, 0, .9, .2, 1),
  ck(14.9, OFF.S, -1.4, 3.0, 6.4, 0, .9, .2),
  ck(15.6, OFF.S, 0, 1.4, 4.8, 0, -.1, 0, 1),
  ck(16.6, OFF.S, .2, .2, 3.4, 0, -.1, 0, 1),
  ck(18.0, OFF.L, 3.6, 2.4, 8.2, 0, 0, 0, 1),
  ck(19.2, OFF.L, 3.0, 2.0, 7.4, 0, 0, 0),
  ck(20.4, OFF.L, 1.5, 1.0, 5.2, 0, 0, 0, 1),
  ck(21.4, OFF.L, 1.0, 1.2, 5.6, 0, 0, 0),
  ck(22.6, OFF.L, -3.2, .8, 8.4, 0, .4, 0, 1),
  ck(29.0, OFF.L, 3.4, 1.6, 8.6, 0, .4, 0),
  ck(29.6, OFF.L, 2.6, 1.4, 8.4, 0, .4, 0, 1),
  ck(33.2, OFF.L, .4, 1.6, 8.6, 0, .4, 0),
  ck(34.8, OFF.L, 0, 2.0, 11.2, 0, .4, 0, 1),
  ck(38.6, OFF.L, -.4, 1.2, 10.8, 0, .4, 0),
  ck(39.6, OFF.T, 2.6, 1.4, 8.0, 0, .7, 0, 1),
  ck(42.9, OFF.T, -1.2, 1.2, 7.2, 0, .5, 0),
  ck(43.3, OFF.T, 0, .9, 7.8, 0, .7, 0, 1),
  ck(45.2, OFF.T, 0, .7, 6.4, 0, .9, 0),
  ck(46.2, OFF.P, 0, .2, 12.8, 0, 0, 0, 1),
  ck(48.1, OFF.P, 1.0, .6, 11.0, 0, .2, 0),
  ck(49.3, OFF.P, -1.0, .8, 10.4, 0, .2, 0),
  ck(50.5, OFF.P, .4, 1.2, 11.6, 0, .8, 0),
  ck(51.9, OFF.P, 0, .6, 12.8, 0, .2, 0),
  ck(55.0, OFF.P, 0, .4, 13.4, 0, .2, 0),
  ck(56.0, OFF.A, 0, 1.2, 10.5, 0, .3, 0, 1),
  ck(61.1, OFF.A, 0, 1.2, 10.5, 0, .3, 0),
];
const camP = new THREE.Vector3(), camT = new THREE.Vector3();
const fly = u => u * u * u * (u * (u * 6 - 15) + 10);
function camAt(t, P, T) {
  let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= t) i++;
  const a = CAM[i], b = CAM[i + 1];
  let u = clamp((t - a[0]) / (b[0] - a[0])); if (b[7]) u = fly(u);
  P.set(lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u));
  T.set(lerp(a[4], b[4], u), lerp(a[5], b[5], u), lerp(a[6], b[6], u));
  if (t >= 56) {                                   // finale: slow orbit around the chameleon
    const ang = -.5 * Math.sin((t - 56) * .6), R = 10.5 + 3 * lin(t, 58, 61);
    P.set(OFF.A + Math.sin(ang) * R, 1.2 + .5 * Math.sin(ang * .8), Math.cos(ang) * R); T.set(OFF.A, .3, 0);
  }
}
const pA = new THREE.Vector3(), pB = new THREE.Vector3(), tA = new THREE.Vector3();
function placeCamera(t) {
  camAt(t, camP, camT);
  camAt(Math.max(0, t - .03), pA, tA); camAt(Math.min(61.1, t + .03), pB, tA);
  const speed = pA.distanceTo(pB) / .06;
  cam.fov = 54 + 18 * clamp(speed / 70);                        // whoosh while flying between sets
  const sh = seg(t, 49.3, 49.5) * (1 - seg(t, 50.3, 50.5)) * .1 + seg(t, 30.4, 31) * (1 - seg(t, 33.3, 34)) * .035;
  camP.x += sh * Math.sin(t * 55); camP.y += sh * Math.cos(t * 47);
  cam.position.copy(camP); cam.lookAt(camT);
  cam.setViewOffset(W, H * 1.14, 0, H * .14, W, H);             // lifts the subject above the caption zone
}
    // The per-frame part, in the order the page always used: camera, then lights. The sets (A, L, P, S and T) and the icons
    // are drawn by their own scene modules after this, through the timeline.
    return {
      update(t) {
        placeCamera(t);
        applyLights(t, camT);
      },
    };
  };
})();
