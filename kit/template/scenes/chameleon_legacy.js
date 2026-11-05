// Scene: the chameleon video as it was before the stage 2 split (the five sets, the lights and the camera).
// The code below is the page's own code, copied line for line from the stage 1 template. Only three things changed:
// the wavelength number now comes from the tracks module (WAVE_KEYS below), the wavelength colour comes from the
// colours module, and the renderer and the scene's first objects are made by engine/core.js.
// Later groups turn each part into a scene module that the storyboard drives. Until then this file holds the values
// of this one video (see kit/README.md, "Scene catalogue").
// Format: a plain script. It sets window.KIT.scenes.chameleon(THREE, env), called once by engine/core.js.
(function () {
  'use strict';
  const KIT = window.KIT;
  const { clamp, sstep, lerp, seg, lin, kf, hash } = KIT.math;

  KIT.scenes = KIT.scenes || {};
  KIT.scenes.chameleon = function (THREE, env) {
    const { scene, cam, W, H } = env;
    const wlColor = (s, c = new THREE.Color()) => KIT.colors.wlColor(s, c);   // by_wavelength colour rule (engine/colors.js)

const PI = Math.PI;
const ambient = new THREE.AmbientLight(0xffffff, 0.5 * PI);
const keyL = new THREE.PointLight(0xffffff, 2 * PI, 0, 0);
const rimL = new THREE.PointLight(0x66aaff, 1.5 * PI, 0, 0);
scene.add(ambient, keyL, rimL);
/* world offsets of the five "sets" */
const OFF = { A: 0, S: 40, L: 80, T: 120, P: 160 };

/* ---------- little texture helpers ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function iconTex(kind) {
  return canvasTex(256, 256, (x) => {
    x.translate(128, 128); x.lineCap = 'round'; x.lineJoin = 'round';
    x.fillStyle = '#fff'; x.strokeStyle = '#fff';
    if (kind === 'q') {
      x.font = '900 210px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 12);
    } else if (kind === 'x') {
      x.lineWidth = 22; x.beginPath(); x.arc(0, 0, 100, 0, PI * 2); x.stroke();
      x.beginPath(); x.moveTo(-70, -70); x.lineTo(70, 70); x.stroke();
    } else if (kind === 'heart') {
      x.beginPath(); x.moveTo(0, 90);
      x.bezierCurveTo(-130, 0, -90, -100, 0, -40);
      x.bezierCurveTo(90, -100, 130, 0, 0, 90); x.fill();
    } else if (kind === 'sun') {
      x.beginPath(); x.arc(0, 0, 52, 0, PI * 2); x.fill(); x.lineWidth = 16;
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; x.beginPath();
        x.moveTo(Math.cos(a) * 78, Math.sin(a) * 78); x.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); x.stroke(); }
    } else if (kind === 'bolt') {
      x.beginPath(); x.moveTo(20, -120); x.lineTo(-60, 10); x.lineTo(-5, 10); x.lineTo(-25, 120);
      x.lineTo(65, -22); x.lineTo(8, -22); x.closePath(); x.fill();
    } else if (kind === 'glow') {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 125);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
    }
  });
}
const iconCache = {};
function makeSprite(kind, color, size, additive = false) {
  iconCache[kind] = iconCache[kind] || iconTex(kind);
  const m = new THREE.SpriteMaterial({ map: iconCache[kind], color, transparent: true, depthTest: false, depthWrite: false, opacity: 0,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); s.renderOrder = 20; s.userData.size = size; s.visible = false; return s;
}
function setSprite(s, opacity, pop = 1) {      // opacity + scale multiplier
  s.visible = opacity > 0.01; s.material.opacity = opacity; s.scale.setScalar(s.userData.size * pop);
}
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
/* ---------- chameleon scale texture: built ONCE and shared by every chameleon ---------- */
let _sharedScaleTex = null;
function sharedScaleTextures(THREE) {
  if (_sharedScaleTex) return _sharedScaleTex;
  const PI = Math.PI;
  const make = () => {
    const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d'); c.fillStyle = '#b8b8b8'; c.fillRect(0, 0, S, S);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const N = 16, cell = S / N;
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) {
      const cx = (i + .5 + (j % 2 ? .5 : 0)) * cell + (rnd() - .5) * cell * .22, cy = (j + .5) * cell * .9 + (rnd() - .5) * cell * .2;
      const v = 170 + rnd() * 70, rr = cell * .62;
      const gr = c.createRadialGradient(cx - rr * .2, cy - rr * .25, rr * .1, cx, cy, rr);
      gr.addColorStop(0, `rgb(${v + 22},${v + 22},${v + 22})`); gr.addColorStop(.75, `rgb(${v},${v},${v})`); gr.addColorStop(1, `rgb(${v - 70},${v - 70},${v - 70})`);
      c.fillStyle = gr; c.strokeStyle = 'rgba(40,40,40,.85)'; c.lineWidth = 2.2;
      c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 6; const px = cx + Math.cos(a) * rr * .98, py = cy + Math.sin(a) * rr * .88; k ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.closePath(); c.fill(); c.stroke();
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const scaleTex = make();
  const bumpTex = scaleTex.clone(); bumpTex.colorSpace = THREE.NoColorSpace; bumpTex.needsUpdate = true;
  _sharedScaleTex = { scaleTex, bumpTex };
  return _sharedScaleTex;
}

// Refined procedural chameleon: one lofted body surface, scale texture, gripping feet, eye turrets.
// Same interface as the old chameleon: { group, eyes, skin, accent, setColor(c, emis), look(t, ph) }
function makeChameleon2(THREE, opts = {}) {
  const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
  const g = new THREE.Group();

  const { scaleTex, bumpTex } = sharedScaleTextures(THREE);

  const skin = new THREE.MeshPhysicalMaterial({ color: 0x4faa4a, roughness: .5, metalness: .05, map: scaleTex, bumpMap: bumpTex, bumpScale: 1.1, vertexColors: true, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color(0xc8ffc0), clearcoat: .25, clearcoatRoughness: .45 });
  const accent = new THREE.MeshPhysicalMaterial({ color: 0x9be07a, roughness: .55, metalness: .04, map: scaleTex, bumpMap: bumpTex, bumpScale: .9 });
  const skin2 = skin.clone(); skin2.vertexColors = false; skin2.side = THREE.DoubleSide; skin2.color.set(0x4faa4a);
  const black = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .15, metalness: .2 });
  const iris = new THREE.MeshStandardMaterial({ color: 0xe9c95a, roughness: .3, emissive: 0x3a2a00, emissiveIntensity: .35 });
  const claw = new THREE.MeshStandardMaterial({ color: 0xcdb98a, roughness: .55 });
  const bark = new THREE.MeshStandardMaterial({ color: 0x5b3e28, roughness: .95 });

  /* ---------- lofted body: snout -> head -> neck -> body -> curled tail ---------- */
  const P = [[3.0, .25], [2.55, .28], [1.95, .2], [1.3, .15], [.3, .16], [-.8, .08], [-1.55, -.08], [-2.35, -.4], [-2.95, -.9], [-3.2, -1.65], [-2.85, -2.2], [-2.3, -2.05], [-2.2, -1.68], [-2.5, -1.48], [-2.68, -1.72]];
  const spine = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', .5);
  // [t, vertical half-height, lateral half-width]
  const prof = [[0, .05, .05], [.008, .14, .12], [.03, .24, .2], [.07, .33, .28], [.11, .44, .34], [.15, .5, .38], [.19, .5, .34], [.23, .56, .33], [.28, .8, .4], [.38, .92, .45], [.48, .86, .43], [.55, .68, .36], [.61, .44, .27], [.7, .3, .2], [.85, .17, .12], [1, .04, .04]];
  const sm = x => x * x * (3 - 2 * x);
  const radii = t => { let i = 0; while (i < prof.length - 2 && t > prof[i + 1][0]) i++; const a = prof[i], b = prof[i + 1], u = sm(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  const NR = 200, NA = 40;
  const pos = [], uvs = [], cols = [], idx = [];
  const tmp = new THREE.Vector3(), Tn = new THREE.Vector3();
  const ridgeTop = [];           // top-of-back points for spikes
  for (let i = 0; i <= NR; i++) {
    const t = i / NR, p = spine.getPoint(t); spine.getTangent(t, Tn); Tn.normalize();
    const Nn = new THREE.Vector3(Tn.y, -Tn.x, 0).normalize();   // "up" (the spine runs snout->tail, i.e. toward -x)
    let [rv, rl] = radii(t);
    const casque = .34 * Math.exp(-(((t - .17) / .045) ** 2));       // helmet on the head
    const brow = .06 * Math.exp(-(((t - .095) / .03) ** 2));         // brow ridge
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA) * PI * 2, s = Math.sin(a), c = Math.cos(a);
      const top = Math.max(0, s), bot = Math.max(0, -s);
      const v = rv * (s > 0 ? 1 + .1 * Math.pow(top, 8) : (t < .2 ? .7 : .86)) * s + (s > 0 ? casque * Math.pow(top, 3) : 0) + brow * Math.abs(c) * top;
      const l = rl * c * (1 - .12 * Math.pow(Math.abs(s), 3));
      tmp.copy(p).addScaledVector(Nn, v).addScaledVector(new THREE.Vector3(0, 0, 1), l);
      pos.push(tmp.x, tmp.y, tmp.z); uvs.push(t * 9, (j / NA) * 3);
      // vertex colours: darker back, pale belly, diagonal bands across the flank
      const belly = Math.max(0, -s), dors = Math.max(0, s);
      let k = 1 - .22 * dors * dors + .28 * belly;
      const band = Math.sin(t * 38 + c * 2.4); if (t > .22 && t < .62 && Math.abs(s) < .75) k *= 1 + .12 * Math.max(0, band);
      k *= .96 + .06 * Math.sin(t * 90 + a * 3);
      if (t < .13 && s < -.05 && s > -.35 && c > 0) k *= .5;   // mouth line
      if (t < .13 && c > 0 && s < -.05 && s > -.35) k *= 1;
      cols.push(k, k, k);
      if (j === Math.round(NA / 4) && t > .2 && t < .6) ridgeTop.push({ p: tmp.clone(), Nn: Nn.clone(), Tn: Tn.clone(), t });
    }
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  { const n = geo.attributes.normal; for (let i = 0; i <= NR; i++) { const a = i * (NA + 1), b = a + NA; tmp.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, tmp.x, tmp.y, tmp.z); n.setXYZ(b, tmp.x, tmp.y, tmp.z); } }
  const body = new THREE.Mesh(geo, skin); g.add(body);

  /* ---------- dorsal spines + head crest ---------- */
  const sp = new THREE.ConeGeometry(.045, .2, 8);
  for (let i = 0; i < 26; i++) {
    const r = ridgeTop[Math.floor(i / 26 * (ridgeTop.length - 1))]; if (!r) continue;
    const m = new THREE.Mesh(sp, accent); m.position.copy(r.p).addScaledVector(r.Nn, .08);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), r.Nn); m.scale.setScalar(.8 + .5 * Math.sin((i / 26) * PI)); g.add(m);
  }

  /* ---------- eyes: scaly turret, eyelid ring, iris + slit pupil (rotate independently) ---------- */
  const sphG = new THREE.SphereGeometry(1, 28, 20), eyes = [];
  for (const sz of [1, -1]) {
    const cx = 2.28, cy = .55, cz = .27 * sz;
    const turret = new THREE.Mesh(sphG, skin2); turret.position.set(cx, cy, cz); turret.scale.set(.235, .235, .235); g.add(turret);
    const eg = new THREE.Group(); eg.position.set(cx, cy, cz); g.add(eg);
    const dir = new THREE.Vector3(.2, .08, .98 * sz).normalize();
    const place = (m, d) => { m.position.copy(dir).multiplyScalar(d); m.lookAt(dir.clone().multiplyScalar(5)); eg.add(m); return m; };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.1, .026, 10, 28), accent); place(ring, .205);
    const ir = new THREE.Mesh(sphG, iris); ir.scale.set(.088, .088, .045); place(ir, .21);
    const pu = new THREE.Mesh(sphG, black); pu.scale.set(.024, .066, .028); place(pu, .23);
    const hl = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.scale.setScalar(.012); hl.position.copy(dir).multiplyScalar(.225).add(new THREE.Vector3(.03, .035, 0)); eg.add(hl);
    eyes.push({ g: eg, sz });
  }
  // nostril bumps + mouth line
  for (const sz of [1, -1]) { const nb = new THREE.Mesh(sphG, accent); nb.scale.set(.045, .04, .04); nb.position.set(2.92, .32, .1 * sz); g.add(nb); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.5, .012, 6, 40, PI * .55), black); mouth.rotation.set(PI / 2, 0, PI * .0); mouth.position.set(2.5, .02, 0); mouth.scale.set(1, .3, 1);
  // (mouth omitted: lofted surface already reads as a closed jaw line)

  /* ---------- legs: tapered two-segment limbs, gripping zygodactyl feet ---------- */
  const BR = new THREE.Vector3(.45, -1.2, 0), BRAD = .17;
  function limb(a, b, r0, r1) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 14, 1, true), skin2);
    m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(m);
    const j = new THREE.Mesh(sphG, skin2); j.position.copy(B); j.scale.setScalar(r1 * 1.15); g.add(j);
  }
  function foot(x, sz) {
    // toes are arcs wrapping over the top of the branch (ring axis = x); 2 toes forward, 3 back like a real zygodactyl foot
    const arc = PI * 1.05, phi0 = PI / 2 - arc / 2;
    for (const [dx, n] of [[-.1, 2], [.12, 3]]) for (let k = 0; k < n; k++) {
      const xx = x + dx + (k - (n - 1) / 2) * .085, rad = BRAD + .03;
      const outer = new THREE.Group(); outer.position.set(xx, BR.y, 0); outer.rotation.y = PI / 2;
      const tor = new THREE.Mesh(new THREE.TorusGeometry(rad, .038, 8, 20, arc), skin2); tor.rotation.z = phi0; outer.add(tor);
      for (const ph of [phi0, phi0 + arc]) {
        const cw = new THREE.Mesh(new THREE.ConeGeometry(.032, .11, 6), claw);
        cw.position.set(Math.cos(ph) * (rad - .02), Math.sin(ph) * (rad - .02), 0);
        cw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.cos(ph), -Math.sin(ph), 0).normalize()); outer.add(cw);
      }
      g.add(outer);
    }
    const pad = new THREE.Mesh(sphG, skin2); pad.position.set(x, BR.y + BRAD + .06, .12 * sz); pad.scale.set(.2, .08, .13); g.add(pad);
  }
  for (const sz of [1, -1]) {
    const f = sz > 0 ? .18 : -.18;                       // alternate gait: near-side legs forward, far-side legs back
    for (const [sx, front] of [[1.25, true], [-.95, false]]) {
      const ox = front ? f : -f, dir = front ? 1 : -1;
      // shoulder / hip mass sunk into the flank so there is no visible seam
      const blob = new THREE.Mesh(sphG, skin2); blob.position.set(sx + ox * .3, -.3, .36 * sz); blob.scale.set(.2, .26, .13); g.add(blob);
      limb([sx + ox * .3, -.3, .36 * sz], [sx + dir * .3 + ox, -.68, .5 * sz], front ? .15 : .17, .1);
      limb([sx + dir * .3 + ox, -.68, .5 * sz], [sx + dir * .13 + ox, -1.02, .22 * sz], .1, .075);
      foot(sx + dir * .13 + ox, sz);
    }
  }

  /* ---------- branch ---------- */
  const br = new THREE.Mesh(new THREE.CylinderGeometry(BRAD, BRAD * 1.25, 6.4, 18), bark); br.rotation.z = PI / 2; br.position.copy(BR); br.position.x = .45; g.add(br);
  const twig = new THREE.Mesh(new THREE.CylinderGeometry(.04, .08, 1.1, 8), bark); twig.position.set(2.4, -.8, -.1); twig.rotation.z = -.9; g.add(twig);

  const white = new THREE.Color(0xffffff);
  return {
    group: g, eyes, skin, accent,
    setColor(c, emis = 0) {
      skin.color.copy(c); skin.emissive.copy(c).multiplyScalar(emis); skin2.color.copy(c); skin2.emissive.copy(c).multiplyScalar(emis);
      accent.color.copy(c).lerp(white, .2); accent.emissive.copy(accent.color).multiplyScalar(emis * .7);
      skin.sheenColor.copy(c).lerp(white, .5);
    },
    look(t, ph = 0) {
      for (const e of eyes) {
        const k = ph + (e.sz > 0 ? 0 : 1.7);
        e.g.rotation.y = Math.sin(t * .9 + k) * .55 + Math.sin(t * 2.3 + k * 2) * .12;
        e.g.rotation.z = Math.sin(t * .6 + k * 1.3) * .25;
      }
    }
  };
}
/* =====================================================================
   SETS  (each narration beat has its own 3D set, placed far apart on X
   so the camera can fly between them)
   ===================================================================== */
const tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
const BASEG = new THREE.Color(0x4faa4a), GREY = new THREE.Color(0x8c9298);
const popE = u => { u = sstep(u); return u * (1 + .28 * Math.sin(u * PI)); };

/* drifting dust / stars across the whole flight path */
{
  const N = 1200, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    p[i * 3] = -15 + hash(i) * (OFF.P + 45); p[i * 3 + 1] = (hash(i + 500) - .5) * 18; p[i * 3 + 2] = -18 + hash(i + 900) * 22;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xa9bcd0, size: .14, map: iconTex('glow'), alphaTest: .02, depthWrite: false, transparent: true, opacity: .7, sizeAttenuation: true })));
}

/* ---------------- SET A : the chameleon on its branch (myth, finale) ---------------- */
const gA = new THREE.Group(); scene.add(gA);
const heroTilt = new THREE.Group(); heroTilt.rotation.z = 1.0; gA.add(heroTilt);
const heroYaw = new THREE.Group(); heroYaw.rotation.y = -.6; heroTilt.add(heroYaw);
const hero = makeChameleon2(THREE); heroYaw.add(hero.group); hero.group.position.set(-.25, .1, 0);

const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshBasicMaterial({ color: 0x2f7d3a, fog: false }));
backdrop.position.set(0, 0, -7); gA.add(backdrop);
const leafMatA = new THREE.MeshStandardMaterial({ color: 0x3f9d4a, roughness: .7 });
const leafMatB = new THREE.MeshStandardMaterial({ color: 0x1d5a28, roughness: .7 });
const leaves = new THREE.Group(); gA.add(leaves);
for (let i = 0; i < 20; i++) {
  const m = new THREE.Mesh(sphLo, i % 2 ? leafMatA : leafMatB);
  m.scale.set(.9 + hash(i) * .9, .12, .45 + hash(i + 3) * .3);
  m.userData = { x: (hash(i + 7) - .5) * 11, y: (hash(i + 11) - .5) * 14, z: -1.5 - hash(i + 17) * 4.5, r: hash(i + 23) * PI, ph: hash(i + 29) * 6 };
  leaves.add(m);
}
const BK = [[0, 0x2f7d3a], [1.2, 0x2f7d3a], [1.9, 0xd9722a], [2.5, 0xd9722a], [3.1, 0x6a3fb0], [3.6, 0x6a3fb0], [4.1, 0xd9722a],
  [4.9, 0xd9722a], [5.5, 0x2f7d3a], [8, 0x2f7d3a]].map(([t, h]) => [t, new THREE.Color(h)]);
function bkColor(t, out) {
  if (t <= BK[0][0]) return out.copy(BK[0][1]);
  for (let i = 1; i < BK.length; i++) if (t <= BK[i][0]) {
    const [t0, a] = BK[i - 1], [t1, b] = BK[i]; return out.copy(a).lerp(b, sstep((t - t0) / (t1 - t0)));
  }
  return out.copy(BK[BK.length - 1][1]);
}
const spX = makeSprite('x', 0xff3b3b, 2.6), spQ = makeSprite('q', 0xffe14d, 2.3);
spX.position.set(-1.0, 2.3, 2.6); spQ.position.set(1.1, 3.0, 2.4); spX.userData.size = 1.6; spQ.userData.size = 1.5; gA.add(spX, spQ);
const sparkN = 70, sparkPos = new Float32Array(sparkN * 3);
const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkles = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffffff, size: .3, map: iconTex('glow'), transparent: true, opacity: .9,
  blending: THREE.AdditiveBlending, depthWrite: false })); sparkles.frustumCulled = false; gA.add(sparkles);

function updA(t) {
  const fin = t >= 55.2, show = t < 7.8 || t > 54.8;
  gA.visible = show; if (!show) return;
  const early = t < 7.8;
  backdrop.visible = early; leaves.visible = early;
  if (early) {
    bkColor(t, tmpC); backdrop.material.color.copy(tmpC);
    leafMatA.color.copy(tmpC).multiplyScalar(1.4); leafMatB.color.copy(tmpC).multiplyScalar(.55);
    leaves.children.forEach(m => { const d = m.userData; m.position.set(d.x, d.y + Math.sin(t * .8 + d.ph) * .25, d.z);
      m.rotation.set(d.r, Math.sin(t * .5 + d.ph) * .4, d.r * .5); });
  }
  if (!fin) {
    const f = seg(t, 1.3, 1.9) * (1 - seg(t, 3.22, 3.5));                 // myth: skin follows the backdrop... until it doesn't
    bkColor(Math.max(0, t - .12), tmpC2).lerp(WHITE, .12);
    tmpC.copy(BASEG).lerp(tmpC2, f);
    hero.setColor(tmpC, seg(t, 5.3, 6.2) * (.5 + .5 * Math.sin(t * 9)) * .14);
    heroYaw.rotation.y = -.6 + .1 * Math.sin(t * .5);
  } else {
    wlColor(.5 + .5 * Math.sin((t - 55.2) * .85 - 1.2), tmpC); hero.setColor(tmpC, .2);
    heroYaw.rotation.y = -.6 + .15 * Math.sin(t * .5);
  }
  hero.look(t);
  hero.group.scale.y = 1 + .012 * Math.sin(t * 2.2);
  setSprite(spX, t > 3.22 ? (1 - seg(t, 5.1, 5.5)) : 0, popE(lin(t, 3.22, 3.55)));
  const bob = Math.sin(t * 3) * .12;
  const qOp = fin ? seg(t, 58, 58.4) : seg(t, 5.35, 5.7) * (1 - seg(t, 6.4, 6.75));
  spQ.position.y = 3.5 + bob; setSprite(spQ, qOp, 1 + .06 * Math.sin(t * 5));
  sparkles.visible = fin;
  if (fin) {
    const k = seg(t, 55.3, 56.2);
    for (let i = 0; i < sparkN; i++) {
      const a = hash(i) * 6.28 + t * (.25 + hash(i + 2) * .35), r = 2 + hash(i + 4) * 3.2;
      sparkPos[i * 3] = Math.cos(a) * r * k; sparkPos[i * 3 + 1] = (hash(i + 6) - .5) * 8 + Math.sin(t + i) * .3;
      sparkPos[i * 3 + 2] = Math.sin(a) * r * k;
    }
    sparkGeo.attributes.position.needsUpdate = true; sparkles.material.opacity = .9 * k;
  }
}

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

/* ---------------- SET T : antenna / paint and dye crossed out ---------------- */
const gT = new THREE.Group(); gT.position.x = OFF.T; scene.add(gT);
const metal = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: .8, roughness: .3 });
const mast = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, 2.7, 12), metal); mast.position.y = .65; gT.add(mast);
[[.62, 1.5], [.98, 1.05], [1.3, .7]].forEach(([y, l]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, l, 8), metal); b.rotation.z = PI / 2; b.position.y = y; gT.add(b); });
const tipMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.3 });
const tip = new THREE.Mesh(sphG, tipMat); tip.scale.setScalar(.14); tip.position.y = 2.05; gT.add(tip);
const radio = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, .7), new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: .5 })); radio.position.y = -1.35; gT.add(radio);
const stripTex = canvasTex(512, 32, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, '#' + wlColor(i / 24).getHexString()); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .2), new THREE.MeshBasicMaterial({ map: stripTex })); strip.position.set(0, -1.1, .36); gT.add(strip);
const cursor = new THREE.Mesh(new THREE.BoxGeometry(.05, .38, .02), new THREE.MeshBasicMaterial({ color: 0xffffff })); cursor.position.set(0, -1.1, .38); gT.add(cursor);
const knob = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .14, 28), metal); knob.rotation.x = PI / 2; knob.position.set(-.6, -1.62, .42); gT.add(knob);
const knobPtr = new THREE.Mesh(new THREE.BoxGeometry(.04, .2, .02), new THREE.MeshBasicMaterial({ color: 0x111111 })); knobPtr.position.set(0, .12, .08); knobPtr.rotation.x = PI / 2; knob.add(knobPtr);
const rings = [];
for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, .03, 8, 80), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); r.position.y = 2.05; gT.add(r); rings.push(r); }
const canG = new THREE.Group(); canG.position.set(-.8, 1.0, .5); gT.add(canG);
canG.add(new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .52, 24), new THREE.MeshStandardMaterial({ color: 0xd33a3a, roughness: .45 })));
const rim = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .06, 24), metal); rim.position.y = .27; canG.add(rim);
const fG = new THREE.Group(); fG.position.set(.8, 1.0, .5); gT.add(fG);
const flaskM = new THREE.MeshStandardMaterial({ color: 0x7a4fd0, roughness: .2, metalness: .1 });
const fb = new THREE.Mesh(sphG, flaskM); fb.scale.setScalar(.3); fb.position.y = -.05; fG.add(fb);
const fn = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .3, 14), flaskM); fn.position.y = .28; fG.add(fn);
const xCan = makeSprite("x", 0xff3b3b, 1.2), xFlask = makeSprite("x", 0xff3b3b, 1.2);
xCan.position.set(-.8, 1.0, 1.2); xFlask.position.set(.8, 1.0, 1.2); gT.add(xCan, xFlask);
const atoms = new THREE.Group(); atoms.position.y = 2.05; gT.add(atoms);
const atomMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), electrons = [];
[[0, 0], [1.05, .5], [-1.05, -.5]].forEach(([rx, rz], i) => {
  const o = new THREE.Mesh(new THREE.TorusGeometry(.62, .012, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 }));
  o.rotation.set(rx, 0, rz); atoms.add(o); const e = new THREE.Mesh(sphLo, atomMat); e.scale.setScalar(.055); atoms.add(e); electrons.push({ e, rx, rz, i });
});
const tipGlow = makeSprite('glow', 0xffffff, 3.2, true); tipGlow.position.y = 2.05; gT.add(tipGlow);
const tipLight = new THREE.PointLight(0xffffff, 5 * PI, 8, 2); tipLight.position.y = 2.05; gT.add(tipLight);
function updT(t) {
  const show = t > 38.2 && t < 47; gT.visible = show; if (!show) return;
  const s = sWL(t); wlColor(s, tmpC);
  tipMat.color.copy(tmpC); tipMat.emissive.copy(tmpC); tipLight.color.copy(tmpC);
  cursor.position.x = (s - .5) * 2.2; knob.rotation.y = (s - .5) * 4;
  for (let i = 0; i < rings.length; i++) {
    const ph = ((t * .9 + i / rings.length) % 1), r = rings[i];
    r.scale.setScalar(.15 + ph * 2.9); r.material.color.copy(tmpC); r.material.opacity = (1 - ph) * .9 * seg(t, 38.9, 39.5);
  }
  const gone = 1 - seg(t, 44.35, 44.7);
  const cs = popE(lin(t, 43.05, 43.4)) * gone, fs = popE(lin(t, 43.6, 43.95)) * gone;
  canG.visible = cs > .01; canG.scale.setScalar(Math.max(cs, .001)); canG.rotation.z = Math.sin(t * 9) * .06 * seg(t, 43.4, 43.6);
  fG.visible = fs > .01; fG.scale.setScalar(Math.max(fs, .001)); fG.rotation.z = Math.sin(t * 9) * .06 * seg(t, 43.95, 44.1);
  setSprite(xCan, seg(t, 43.3, 43.5) * gone, popE(lin(t, 43.3, 43.6))); setSprite(xFlask, seg(t, 43.85, 44.05) * gone, popE(lin(t, 43.85, 44.15)));
  const at = seg(t, 44.45, 45.0); atoms.visible = at > 0; atoms.scale.setScalar(at);
  electrons.forEach(o => { const a = t * (3 + o.i) + o.i * 2; o.e.position.set(Math.cos(a) * .62, Math.sin(a) * .62, 0);
    o.e.position.applyEuler(new THREE.Euler(o.rx, 0, o.rz)); });
  tipGlow.material.color.copy(tmpC);
  setSprite(tipGlow, .55 + .35 * Math.sin(t * 6) + .8 * (1 - lin(t, 44.45, 45.2)) * seg(t, 44.4, 44.5), 1 + .5 * (1 - lin(t, 44.45, 45.4)));
}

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
    // The per-frame part, in the order the page always used: camera, lights, then the five sets.
    return {
      update(t) {
        placeCamera(t);
        applyLights(t, camT);
        updA(t); updS(t); updL(t); updT(t); updP(t);
      },
    };
  };
})();
