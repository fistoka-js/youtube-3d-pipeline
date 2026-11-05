// Scene: the chameleon video as it was before the stage 2 split (the five sets, the lights and the camera).
// What remains here is the original chameleon page, after sets A and T (the antenna, props and icons) were moved into
// scene modules that the storyboard drives. The rest (sets S, L and P, the lights, the camera and the wavelength track)
// is still this file's own code: the wavelength track is defined here (WAVE_KEYS) and read through the tracks module,
// the wavelength colour comes from the colours module, and the renderer is made by engine/core.js.
// Later groups turn each part into a scene module that the storyboard drives. Until then this file holds the values
// of this one video (see kit/README.md, "Scene catalogue"). Stage 2, group A: the paint can, dye flask, X marks and atom
// (set T) are now scenes/prop_bust.js, driven by the storyboard's "scenes" list. Stage 2, group B: the antenna and its
// glow (the rest of set T) are now scenes/meter_gadget.js. Stage 2, group C: the x and question icons of set A are now
// scenes/interaction.js. Stage 2, group D: the chameleon on its branch (set A, its backdrop, leaves and finale) is now
// scenes/character_stage.js, and the chameleon model is assets/chameleon.js. The set positions (OFF) come from the storyboard's "sets".
// Format: a plain script. It sets window.KIT.scenes.chameleon(THREE, env), called once by engine/core.js.
(function () {
  'use strict';
  const KIT = window.KIT;
  const { clamp, sstep, lerp, seg, lin, kf, hash, popE } = KIT.math;

  KIT.scenes = KIT.scenes || {};
  KIT.scenes.chameleon = function (THREE, env) {
    const { scene, cam, W, H } = env;
    const wlColor = (s, c = new THREE.Color()) => KIT.colors.wlColor(s, c);   // by_wavelength colour rule (engine/colors.js)

const PI = Math.PI;
const ambient = new THREE.AmbientLight(0xffffff, 0.5 * PI);
const keyL = new THREE.PointLight(0xffffff, 2 * PI, 0, 0);
const rimL = new THREE.PointLight(0x66aaff, 1.5 * PI, 0, 0);
scene.add(ambient, keyL, rimL);
/* world offsets of the five "sets": the storyboard's "sets" (one copy, read here; the scenes name their set) */
const OFF = env.sets;

// Texture and sprite helpers (canvasTex, iconTex, makeSprite, setSprite): assets/sprites.js, shared with the prop module.
const { canvasTex, iconTex, makeSprite, setSprite } = env.sprites;
function makeLabel(text, w = 2.3) {
  const tex = canvasTex(640, 110, (x, cw, ch) => {
    x.fillStyle = 'rgba(8,10,14,.72)'; const r = 40;
    x.beginPath(); x.moveTo(r, 4); x.arcTo(cw - 4, 4, cw - 4, ch - 4, r); x.arcTo(cw - 4, ch - 4, 4, ch - 4, r);
    x.arcTo(4, ch - 4, 4, 4, r); x.arcTo(4, 4, cw - 4, 4, r); x.fill();
    x.fillStyle = '#fff'; x.font = '800 50px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, cw / 2, ch / 2 + 3);
  });
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: 0 });
  const s = new THREE.Sprite(m); s.scale.set(w, w * 110 / 640, 1); s.renderOrder = 21; s.visible = false; return s;
}

/* ---------- chameleon built from simple primitives ---------- */
const sphG = new THREE.SphereGeometry(1, 28, 20);
const sphLo = new THREE.SphereGeometry(1, 12, 9);
// The chameleon character is made by assets/chameleon.js (stage 2, group D). This alias keeps the old name.
const makeChameleon2 = KIT.assets.chameleon.makeChameleon2;
/* =====================================================================
   SETS  (each narration beat has its own 3D set, placed far apart on X
   so the camera can fly between them)
   ===================================================================== */
const tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
const GREY = new THREE.Color(0x8c9298);
// popE (the pop-in curve) is KIT.math.popE, see engine/math.js.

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

/* ---------------- SET S : cross-section of the skin ---------------- */
const gS = new THREE.Group(); gS.position.x = OFF.S; scene.add(gS);
const slabGeo = new THREE.BoxGeometry(3.4, .46, 3.4), edgeGeo = new THREE.EdgesGeometry(slabGeo);
const LAY = [
  { y: 1.5, col: 0x57b85a, op: .3, name: 'EPIDERMIS', from: 1 },
  { y: .85, col: 0xe0a030, op: .62, name: 'PIGMENT CELLS', from: -1 },
  { y: .2, col: 0x3fb5d6, op: .55, name: 'NANOCRYSTAL LAYER', from: 1 },
  { y: -.45, col: 0x3a2a22, op: 1, name: 'DARK PIGMENT', from: -1 }];
LAY.forEach(L => {
  L.mat = new THREE.MeshStandardMaterial({ color: L.col, transparent: L.op < 1, opacity: L.op, roughness: .4, depthWrite: L.op >= 1 });
  L.mesh = new THREE.Mesh(slabGeo, L.mat); L.mesh.position.y = L.y; gS.add(L.mesh);
  L.edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4 })); L.mesh.add(L.edge);
  L.label = makeLabel(L.name, 1.35); L.label.position.set(0, L.y, 1.95); gS.add(L.label);
});
const granMats = [new THREE.MeshStandardMaterial({ color: 0x1c0f06, roughness: .5 }), new THREE.MeshStandardMaterial({ color: 0xf0cc40, roughness: .4 })];
const discMat = new THREE.MeshStandardMaterial({ color: 0xb8741c, roughness: .6 });
const gran = [];
for (let ci = 0; ci < 9; ci++) {
  const cx = ((ci % 3) - 1) * 1.05, cz = (Math.floor(ci / 3) - 1) * 1.05;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, .03, 28), discMat); disc.position.set(cx, .245, cz); LAY[1].mesh.add(disc);
  for (let gi = 0; gi < 22; gi++) {
    const seed = ci * 31 + gi, rr = hash(seed + .5);
    const m = new THREE.Mesh(sphLo, granMats[hash(seed + 3) > .75 ? 1 : 0]); LAY[1].mesh.add(m);
    gran.push({ m, ang: hash(seed) * 6.28, cr: .04 + .07 * rr, sr: .1 + .3 * Math.sqrt(rr), cx, cz, ph: hash(seed + 9) });
  }
}
const crystalHints = [], hintMat = new THREE.MeshStandardMaterial({ color: 0x8be8ff, emissive: 0x2fd0ff, emissiveIntensity: .9, roughness: .2 });
for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.09, .09, .09), hintMat); m.position.set((i - 2.5) * .54, 0, (j - 2.5) * .54);
  LAY[2].mesh.add(m); crystalHints.push(m);
}
const swatch = new THREE.Mesh(new THREE.SphereGeometry(.4, 28, 20), new THREE.MeshStandardMaterial({ color: 0x57b85a, roughness: .4 }));
swatch.position.set(2.1, 2.9, 0); gS.add(swatch);
const grnKeys = [[9.7, 0], [11.5, 0], [12.2, 1], [12.45, 1], [13.15, 0], [13.3, 0], [14.4, 1], [14.6, 1], [15.2, 0], [16, 0]];
const lightSkin = new THREE.Color(0x8ee59a), darkSkin = new THREE.Color(0x174a24);
function updS(t) {
  const show = t > 5.6 && t < 19.2; gS.visible = show; if (!show) return;
  gS.rotation.y = .3 * Math.sin(t * .35);
  const g = kf(grnKeys, t);
  LAY.forEach((L, i) => {
    const u = seg(t, 7.3 + .5 * i, 8.2 + .5 * i);
    L.mesh.visible = u > 0; L.mesh.position.x = (1 - u) * 7 * L.from;
    L.mat.opacity = L.op * u; L.edge.material.opacity = .4 * u;
    const lo = seg(t, 8.0 + .5 * i, 8.8 + .5 * i) * (1 - seg(t, 14.7, 15.2));
    L.label.position.x = L.mesh.position.x; const lv = lo * (L.mat.opacity > .01 ? 1 : 0);
    L.label.visible = lv > .01; L.label.material.opacity = lv;
  });
  tmpC.copy(lightSkin).lerp(darkSkin, g); LAY[0].mat.color.copy(tmpC); swatch.material.color.copy(tmpC);
  const sw = seg(t, 12.8, 13.3) * (1 - seg(t, 15.4, 15.9)); swatch.visible = sw > .01; swatch.scale.setScalar(sw * (1 + .1 * Math.sin(t * 4)));
  swatch.position.y = 2.9 + .06 * Math.sin(t * 2);
  const hi = seg(t, 9.8, 10.2) * (1 - seg(t, 15.2, 15.6));
  LAY[1].mat.emissive.setHex(0xe0a030).multiplyScalar(.28 * hi * (.7 + .3 * Math.sin(t * 5)));
  for (const d of gran) {
    const pop = seg(t, 10.1 + d.ph * .9, 10.6 + d.ph * .9), rad = lerp(d.cr, d.sr, g) + .012 * Math.sin(t * 3 + d.ph * 9);
    d.m.visible = pop > 0; d.m.position.set(d.cx + Math.cos(d.ang) * rad, .27, d.cz + Math.sin(d.ang) * rad); d.m.scale.setScalar(.05 * pop);
  }
  crystalHints.forEach((m, i) => { const p = seg(t, 15.3 + i * .012, 16 + i * .012); m.visible = p > 0; m.scale.setScalar(p * (1 + .25 * Math.sin(t * 4 + i))); });
  const irid = seg(t, 15.2, 15.8) * (1 - seg(t, 17, 17.8));
  LAY[2].mat.emissive.setHex(0x3fb5d6).multiplyScalar(.3 * irid);
}

/* ---------------- SET L : nanocrystal lattice ---------------- */
const gL = new THREE.Group(); gL.position.x = OFF.L; scene.add(gL);
const NN = 4;
const cryMat = new THREE.MeshStandardMaterial({ color: 0x4aa8ff, emissive: 0x4aa8ff, emissiveIntensity: .28, roughness: .4, metalness: .2, flatShading: true });
const cryGeo = new THREE.IcosahedronGeometry(.17, 1);
const cry = [];
for (let i = 0; i < NN; i++) for (let j = 0; j < NN; j++) for (let k = 0; k < NN; k++) {
  const m = new THREE.Mesh(cryGeo, cryMat); gL.add(m); cry.push({ m, i, j, k, idx: cry.length });
}
const cryId = (i, j, k) => (i * NN + j) * NN + k;
const pairs = [];
for (let i = 0; i < NN; i++) for (let j = 0; j < NN; j++) for (let k = 0; k < NN; k++) {
  if (i < NN - 1) pairs.push([cryId(i, j, k), cryId(i + 1, j, k)]);
  if (j < NN - 1) pairs.push([cryId(i, j, k), cryId(i, j + 1, k)]);
  if (k < NN - 1) pairs.push([cryId(i, j, k), cryId(i, j, k + 1)]);
}
const linkArr = new Float32Array(pairs.length * 6), linkGeo = new THREE.BufferGeometry();
linkGeo.setAttribute('position', new THREE.BufferAttribute(linkArr, 3));
const linkMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4 });
const links = new THREE.LineSegments(linkGeo, linkMat); links.frustumCulled = false; gL.add(links);
const waveOutMat = new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true }), waveInMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 });
const WN = 64, waveOut = [], waveIn = [];
for (let i = 0; i < WN; i++) {
  const a = new THREE.Mesh(sphLo, waveOutMat); a.scale.setScalar(.04); gL.add(a); waveOut.push(a);
  const b = new THREE.Mesh(sphLo, waveInMat); b.scale.setScalar(.035); gL.add(b); waveIn.push(b);
}
const latGlow = new THREE.PointLight(0x4aa8ff, 1.2 * PI, 9, 2); gL.add(latGlow);
const bgCh = makeChameleon2(THREE); bgCh.group.scale.setScalar(.72); bgCh.group.position.set(-.9, 3.5, -7.5); bgCh.group.rotation.y = -.4; gL.add(bgCh.group);
  // The chameleon's wavelength track: the number the physics scenes share (0 short/blue ... 1 long/red).
  // It was two lists before: the keys up to 38.405 s, then the keys from 38.405 s to 42.505 s. The two lists meet at
  // 38.405 s with the same value (1.0) there, so one list gives the same numbers, and the switch is no longer needed.
  // After the last key (42.505 s) the track follows its tail: .5 + .4 * cos((t - 42.505) * 1.4), as before.
  const WAVE_KEYS = [
    { at: { time: 15.36 }, v: .1 }, { at: { time: 22.495 }, v: .1 }, { at: { time: 26.537 }, v: .12 },
    { at: { time: 27.375 }, v: .06 }, { at: { time: 28.461 }, v: .3 }, { at: { time: 30.153 }, v: .3 },
    { at: { time: 33.09 }, v: .3 }, { at: { time: 34.84 }, v: .46 }, { at: { time: 36.168 }, v: .5 },
    { at: { time: 36.965 }, v: .55 }, { at: { time: 37.215 }, v: .56 }, { at: { time: 37.83 }, v: .78 },
    { at: { time: 38.405 }, v: 1.0 }, { at: { time: 39.43 }, v: .6 }, { at: { time: 40.4 }, v: .25 },
    { at: { time: 41.21 }, v: .7 }, { at: { time: 42.2 }, v: .4 }, { at: { time: 42.505 }, v: .9 },
  ];
  KIT.tracks.define('wavelength', WAVE_KEYS, { where: 'chameleon wavelength track', tail: { kind: 'cos', base: .5, amp: .4, rate: 1.4 } });
  function sWL(t) { return KIT.tracks.value('wavelength', t); }   // spacing / wavelength parameter for the whole physics story
const winEnv = (t, a, b, fi, fo) => seg(t, a, a + fi) * (1 - seg(t, b - fo, b));   // on/off window with eased fades (0..1)
function updL(t) {
  const show = t > 16.4 && t < 40.2; gL.visible = show; if (!show) return;
  const s = sWL(t), sp = lerp(.52, 1.18, s);
  wlColor(s, tmpC); cryMat.color.copy(tmpC); cryMat.emissive.copy(tmpC); waveOutMat.color.copy(tmpC);
  latGlow.color.copy(tmpC); linkMat.color.copy(tmpC).lerp(WHITE, .55);
  const shake = seg(t, 30.4, 31) * (1 - seg(t, 33.3, 34));
  const pos = [];
  for (const c of cry) {
    const rv = seg(t, 17.6 + c.idx * .01, 18.5 + c.idx * .01);
    const x = (c.i - 1.5) * sp + .03 * Math.sin(t * 2 + c.i * 1.3 + c.j) + shake * .05 * (hash(c.idx + t * 20) - .5);
    const y = (c.j - 1.5) * sp + .03 * Math.sin(t * 2.2 + c.j * 1.1 + c.k) + shake * .05 * (hash(c.idx + 70 + t * 20) - .5);
    const z = (c.k - 1.5) * sp + .03 * Math.sin(t * 1.9 + c.k * 1.7 + c.i);
    c.m.position.set(x, y, z); c.m.visible = rv > 0; c.m.scale.setScalar(rv * (1 + .1 * Math.sin(t * 3 + c.idx)));
    pos.push(x, y, z);
  }
  pairs.forEach(([a, b], n) => { for (let q = 0; q < 3; q++) { linkArr[n * 6 + q] = pos[a * 3 + q]; linkArr[n * 6 + 3 + q] = pos[b * 3 + q]; } });
  linkGeo.attributes.position.needsUpdate = true; linkMat.opacity = .45 * seg(t, 18.0, 19.0);
  // photons: white light in, coloured light out (wavelength grows with spacing)
  // photons only while light is discussed: incoming from just before "reflect" (26.18 s) to "greens." (28.68 s),
  // and again from "Bigger gaps" (34.84 s) to "red." (38.40 s); outgoing from "reflect" to "greens.", and again from "Bigger gaps" to "red."
  const lam = lerp(.3, .95, s);
  const wiOp = Math.max(winEnv(t, 25.777, 28.68, .4, .325), winEnv(t, 34.84, 38.4, .3, .325));
  const wiGrow = t < 31 ? seg(t, 25.777, 26.177) : seg(t, 34.84, 35.29);
  const woOp = Math.max(winEnv(t, 26.18, 28.68, .3, .325), winEnv(t, 34.84, 38.4, .3, .325));
  const woGrow = t < 31 ? seg(t, 26.18, 26.677) : seg(t, 34.84, 35.29);
  waveInMat.opacity = .85 * wiOp; waveOutMat.opacity = woOp;
  const top = sp * 1.5 + .35;
  for (let i = 0; i < WN; i++) {
    const u = i / (WN - 1);
    const a1 = new THREE.Vector3(-2.5, top + (t >= 31 ? 1.2 : 2.2), .6), b1 = new THREE.Vector3(-.2, top, .2);
    const d1 = b1.clone().sub(a1), L1 = d1.length(), pr1 = new THREE.Vector3(d1.y, -d1.x, 0).normalize();
    waveIn[i].position.copy(a1).addScaledVector(d1, u).addScaledVector(pr1, .14 * Math.sin(PI * 2 * (u * L1 / .9 - t * 1.1)));
    waveIn[i].visible = wiOp > .01 && u < wiGrow;
    const a2 = new THREE.Vector3(.2, top, .2), b2 = new THREE.Vector3(1.2, top + 1.5, .4);
    const d2 = b2.clone().sub(a2), L2 = d2.length(), pr2 = new THREE.Vector3(d2.y, -d2.x, 0).normalize();
    waveOut[i].position.copy(a2).addScaledVector(d2, u).addScaledVector(pr2, .15 * Math.sin(PI * 2 * (u * L2 / lam - t * 1.3)));
    waveOut[i].visible = woOp > .01 && u < woGrow;
  }
  const chK = seg(t, 22, 22.8); bgCh.group.visible = chK > 0; bgCh.group.scale.setScalar(.72 * chK);
  bgCh.setColor(tmpC, .05); bgCh.look(t, 1);
  bgCh.group.position.set(-.9 + shake * .04 * Math.sin(t * 50), 3.5 + shake * .04 * Math.cos(t * 43), -7.5);
}

/* ---------------- SET T : antenna / paint and dye crossed out ----------------
   Set T is no longer in this file. Its antenna (and the metal, the strip, the rings and the glow) is scenes/meter_gadget.js,
   and the paint can, flask and atom are scenes/prop_bust.js. Both sit at OFF.T, the position from the storyboard's "sets". */

/* ---------------- SET P : social signals ---------------- */
const gP = new THREE.Group(); gP.position.x = OFF.P; scene.add(gP);
const B1 = makeChameleon2(THREE), B2 = makeChameleon2(THREE);
B1.group.scale.setScalar(.72); B1.group.position.set(-.4, 2.9, 0); B1.group.rotation.y = -.3; gP.add(B1.group);
B2.group.scale.setScalar(.72); B2.group.position.set(.4, -2.3, 0); B2.group.rotation.y = PI + .3; gP.add(B2.group);
const hearts = [], bolts = [], ghosts = [];
for (let i = 0; i < 6; i++) { const h = makeSprite('heart', 0xff5f8f, 1.0); gP.add(h); hearts.push(h); }
for (let i = 0; i < 2; i++) { const b = makeSprite('bolt', 0xffe040, 2.3); b.position.set(i ? .5 : -.5, .2, 1.2); gP.add(b); bolts.push(b); }
const sunG = new THREE.Group(); sunG.position.set(-1.8, 4.1, .4); gP.add(sunG);
const sunCore = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0xffc640, fog: false })); sunCore.scale.setScalar(.5); sunG.add(sunCore);
for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.ConeGeometry(.1, .45, 8), new THREE.MeshBasicMaterial({ color: 0xffa020, fog: false }));
  const a = i * PI / 4; r.position.set(Math.cos(a) * .85, Math.sin(a) * .85, 0); r.rotation.z = a - PI / 2; sunG.add(r); }
[['heart', -1.0, .7], ['bolt', 0, -.2], ['sun', 1.0, .9]].forEach(([k, x, y]) => { const s = makeSprite(k, 0x9aa0a6, 1.5); s.position.set(x, y, 1.4); gP.add(s); ghosts.push(s); });
const s1Keys = [[45.5, .18], [46.2, .6], [46.9, .3], [47.6, .75], [48.2, .5], [48.4, .55], [49.3, .55], [49.6, 1], [50.4, 1], [51.2, .4], [51.9, .4]];
const s2Keys = [[45.5, .3], [46.5, .15], [47.5, .4], [48.2, .4], [49.0, .65], [49.3, .7], [49.7, 1], [50.4, .95], [51.2, .35], [51.9, .3]];
const darkOlive = new THREE.Color(0x2c3a22);
function updP(t) {
  const show = t > 44.6 && t < 56.6; gP.visible = show; if (!show) return;
  const dk = seg(t, 50.5, 51.2) * (1 - seg(t, 51.9, 52.4)), ds = seg(t, 51.9, 52.9);
  wlColor(kf(s1Keys, t), tmpC).lerp(darkOlive, dk).lerp(GREY, ds); B1.setColor(tmpC, .1 * (1 - ds));
  wlColor(kf(s2Keys, t), tmpC2).lerp(GREY, ds); B2.setColor(tmpC2, .1 * (1 - ds));
  B1.look(t, 0); B2.look(t, 2); B1.group.rotation.z = Math.sin(t * 1.3) * .03; B2.group.rotation.z = Math.sin(t * 1.1 + 1) * .03;
  // hearts drift from chameleon 1 to chameleon 2
  const hv = seg(t, 48.2, 48.5) * (1 - seg(t, 49.3, 49.8));
  hearts.forEach((h, i) => {
    const ph = ((t - 48.2) * 1.1 + i / 6) % 1, x = lerp(1.0, -1.0, ph) + Math.sin(ph * 9 + i) * .35, y = lerp(3.2, -1.8, ph);
    h.position.set(x, y, 1.0);
    setSprite(h, hv * Math.sin(ph * PI), (.6 + .5 * Math.sin(ph * PI)) * (1 + .12 * Math.sin(t * 12 + i)));
  });
  // lightning between the two characters
  const bv = seg(t, 49.3, 49.55) * (1 - seg(t, 50.3, 50.55));
  bolts.forEach((b, i) => setSprite(b, bv * (.75 + .25 * Math.sin(t * 30 + i * 2)), popE(lin(t, 49.3, 49.6)) * (1 + .08 * Math.sin(t * 25 + i))));
  // temperature: sun shines on chameleon 1
  const sv = seg(t, 50.5, 51.0) * (1 - seg(t, 51.9, 52.4));
  sunG.visible = sv > .01; sunG.scale.setScalar(sv * .7); sunG.rotation.z = t * .6;
  // the lost language: grey symbols fade out
  ghosts.forEach((s, i) => setSprite(s, .75 * seg(t, 51.9, 52.4) * (1 - seg(t, 53.4 + i * .3, 54.8 + i * .3)), 1 + .06 * Math.sin(t * 3 + i)));
}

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
    // The per-frame part, in the order the page always used: camera, lights, then the sets that are still here.
    // Set A, set T and the icons are drawn by their own scene modules after this, through the timeline.
    return {
      update(t) {
        placeCamera(t);
        applyLights(t, camT);
        updS(t); updL(t); updP(t);
      },
    };
  };
})();
