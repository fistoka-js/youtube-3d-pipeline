// Scene type lattice (kit/template/scenes/lattice.js): its schema, its anchors, its errors, its look list, and its numbers
// (checked against the old chameleon expressions for set L, bit for bit, using the real three.js and the real chameleon model).
// Run with: node --test tests/lattice.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve } = require('../template/engine/anchors.js');
const { seg, lerp, hash } = require('../template/engine/math.js');
const tracks = require('../template/engine/tracks.js');
const colors = require('../template/engine/colors.js');
const mod = require('../template/scenes/lattice.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'lattice');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "lattice" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));
// Every numeric literal in a piece of source: decimal (1, 1.5, .5, 1e-9) and hexadecimal (0xffffff). Comments are removed by the caller.
const LITERAL_RE = /(?<![\w.])(0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+)(?![\w.])/g;
function literalsIn(text) { return [...text.matchAll(LITERAL_RE)].map(m => Number(m[1])); }
tracks.defineAll(SB.tracks, SB.words);                // the wavelength track, defined the way engine/core.js does it

// The legacy numbers for each anchor of the lattice scene (the HEAD code of chameleon_legacy.js, set L). Times in seconds.
const LEGACY = {
  'window': [16.4, 40.2],
  'params.grow': [17.6, 18.5],
  'params.links': [18, 19],
  'params.shake.ramp_in': [30.4, 31],
  'params.shake.ramp_out': [33.3, 34],
  'params.chameleon.appear': [22, 22.8],
};

// Every window in the scene with its path, so each anchor can be checked.
function windowsIn(scene) {
  const p = scene.params;
  return [
    ['window', scene.window], ['params.grow', p.grow], ['params.links', p.links], ['params.shake.ramp_in', p.shake.ramp_in],
    ['params.shake.ramp_out', p.shake.ramp_out], ['params.chameleon.appear', p.chameleon.appear],
  ];
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-lattice-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// The chameleon's scale texture is drawn on a canvas. Node has no canvas, so a stand-in with the drawing calls the texture code
// makes (every call does nothing; the texture itself is only needed to exist). Installed once for this file.
function installCanvasStand() {
  if (globalThis.document) return;
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1,
    fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {},
    createRadialGradient() { return { addColorStop() {} }; },
  };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
}

// Fake sprite helpers (the lattice does not use sprites; the build takes the helper object for the list of helpers).
function fakeSprites() { return {}; }

test('the module registers as lattice, with a schema, a build function and its LOOK table', () => {
  assert.equal(mod.type, 'lattice');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
  assert.equal(typeof mod.LOOK, 'object');
});

test('kit/schema/scenes/lattice.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'lattice.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard lattice scene is set L, is listed first, and its params pass the schema', () => {
  assert.equal(SCENE_INDEX, 0, 'lattice is listed first (light_rays needs it before it)');
  assert.equal(SCENE.set, 'L');
  assert.deepEqual(check(mod.schema, SCENE.params), []);
});

test('the lattice is listed before meter_gadget, so its glow light is added to the scene before the antenna tip light', () => {
  const meter = SB.scenes.findIndex(s => s.type === 'meter_gadget');
  assert.ok(meter > SCENE_INDEX, 'lattice (index ' + SCENE_INDEX + ') comes before meter_gadget (index ' + meter + ')');
});

test('every window anchor of the lattice resolves to exactly the legacy number (Object.is)', () => {
  for (const [path2, win] of windowsIn(SCENE)) {
    const want = LEGACY[path2];
    assert.ok(want, `a legacy value is listed for ${path2}`);
    assert.ok(Object.is(resolve(win.from, SB.words), want[0]), `${path2}.from is ${want[0]}`);
    assert.ok(Object.is(resolve(win.to, SB.words), want[1]), `${path2}.to is ${want[1]}`);
  }
});

test('the schema refuses broken params (missing field, unknown field, bad counts, bad colour rule, bad spacing, bad position)', () => {
  const cases = {
    'a missing field (spacing)': p => { delete p.spacing; },
    'an unknown field': p => { p.speed = 3; },
    'zero crystals per side': p => { p.per_side = 0; },
    'nine crystals per side': p => { p.per_side = 9; },
    'a colour as a plain colour name': p => { p.colour = 'blue'; },
    'a numeric colour': p => { p.colour = 0x4aa8ff; },
    'a negative spacing': p => { p.spacing.from = -0.1; },
    'a negative anchor time': p => { p.grow.from = { time: -1 }; },
    'a position with two numbers': p => { p.chameleon.position = [1, 2]; },
    'a negative shake amount': p => { p.shake.crystal_amount = -1; },
  };
  for (const [name, edit] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    edit(p);
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses ${name}`);
  }
});

test('plan() refuses a numeric colour and a colour rule it does not know, and names the scene and the field', () => {
  const p = clone(SCENE.params);
  p.colour = 0x4aa8ff;
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => err instanceof mod.LatticeError && err.message.startsWith(`${LABEL} colour:`));
  p.colour = '#4aa8ff';
  assert.throws(() => mod.plan(p, SB.words, LABEL), /colour: must be "by_wavelength"/);
  const q = clone(SCENE.params);
  q.per_side = 2.5;
  assert.throws(() => mod.plan(q, SB.words, LABEL), /per_side: must be a whole number from 1 to 8/);
  const r = clone(SCENE.params);
  r.chameleon.scale = '0.72';
  assert.throws(() => mod.plan(r, SB.words, LABEL), /chameleon\.scale: must be a number of 0 or more/);
  const s = clone(SCENE.params);
  s.grow.to = s.grow.from;
  assert.throws(() => mod.plan(s, SB.words, LABEL), /grow: "from" .* must be before "to"/);
});

test('plan() gives the chameleon values (the storyboard numbers, as plain values)', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.track, 'wavelength');
  assert.equal(P.perSide, 4);
  assert.deepEqual(P.spacing, { from: 0.52, to: 1.18 });
  assert.deepEqual(P.chameleon.position, [-0.9, 3.5, -7.5]);
  assert.equal(P.chameleon.scale, 0.72);
  assert.equal(P.chameleon.yaw, -0.4);
  assert.equal(P.chameleon.colourAmount, 0.05);
  assert.equal(P.shake.crystal, 0.05);
  assert.equal(P.shake.chameleon, 0.04);
});

test('every numeric literal in build() is 0, 1, 2 or .5 (the rest is in LOOK, a param, or a structural name); every LOOK key is used', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'scenes', 'lattice.js'), 'utf8');
  const start = src.indexOf('  function build(params, ctx) {');
  const end = src.indexOf('  return { type: TYPE');
  assert.ok(start > 0 && end > start, 'the build() function is found in the source');
  const body = src.slice(start, end).replace(/\/\/.*$/gm, '');
  const literals = literalsIn(body);
  const allowed = new Set([0, 1, 2, 0.5]);
  const stray = literals.filter(v => !allowed.has(v));
  assert.deepEqual(stray, [], 'no look number is written inside build(); each one is in LOOK');
  const used = [...body.matchAll(/LOOK\.([A-Za-z]+)/g)].map(m => m[1]);
  for (const k of used) assert.ok(k in mod.LOOK, `LOOK.${k} is defined`);
  for (const k of Object.keys(mod.LOOK)) assert.ok(used.includes(k), `LOOK.${k} is used by build()`);
});

test('the literal scanner catches hexadecimal and exponent literals (a planted line in each form)', () => {
  assert.deepEqual(literalsIn('new X(0xffffff, 1e-9, .5, 2, 1.25);'), [0xffffff, 1e-9, 0.5, 2, 1.25]);
  assert.deepEqual(literalsIn('const a = x.y0 + 7;'), [7], 'a number inside a name is not a literal');
});

test('the scene refuses to build without a "wavelength" track (or any track the storyboard names), with the name in the message', async () => {
  const THREE = await loadThree();
  const p = clone(SCENE.params);
  p.track = 'nosuchtrack';
  assert.throws(() => mod.build(p, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(), materials: {}, shared: {} }),
    /no number track named "nosuchtrack" is defined/);
});

test('build() publishes the lattice spacing for light_rays: spacingAt(t) is the legacy sp (lerp .52 to 1.18 on the track)', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const shared = {};
  const built = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(), materials: {}, shared });
  assert.equal(shared.lattice.perSide, 4);
  for (const t of [0, 16.5, 20, 25, 29.9, 30.4, 31.5, 34.2, 38.4, 39.9]) {
    const s = tracks.value('wavelength', t);
    assert.ok(Object.is(shared.lattice.spacingAt(t), lerp(0.52, 1.18, s)), `spacing at ${t} s`);
  }
  built.dispose();
});

// The legacy numbers, computed the way the HEAD code wrote them (chameleon_legacy.js, updL, set L). Returns what the old
// code set on the crystals, the lines and the small chameleon at time t (the caller only uses t inside the lattice window).
function legacyLattice(t) {
  const s = tracks.value('wavelength', t), sp = lerp(0.52, 1.18, s);
  const shake = seg(t, 30.4, 31) * (1 - seg(t, 33.3, 34));
  const crys = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) {
    const idx = (i * 4 + j) * 4 + k;
    const rv = seg(t, 17.6 + idx * 0.01, 18.5 + idx * 0.01);
    const x = (i - 1.5) * sp + 0.03 * Math.sin(t * 2 + i * 1.3 + j) + shake * 0.05 * (hash(idx + t * 20) - 0.5);
    const y = (j - 1.5) * sp + 0.03 * Math.sin(t * 2.2 + j * 1.1 + k) + shake * 0.05 * (hash(idx + 70 + t * 20) - 0.5);
    const z = (k - 1.5) * sp + 0.03 * Math.sin(t * 1.9 + k * 1.7 + i);
    crys.push({ x, y, z, visible: rv > 0, scale: rv * (1 + 0.1 * Math.sin(t * 3 + idx)) });
  }
  const chK = seg(t, 22, 22.8);
  return {
    crys, linkOpacity: 0.45 * seg(t, 18.0, 19.0),
    chVisible: chK > 0, chScale: 0.72 * chK,
    chPos: [-0.9 + shake * 0.04 * Math.sin(t * 50), 3.5 + shake * 0.04 * Math.cos(t * 43), -7.5],
    s,
  };
}

test('the lattice reproduces the legacy crystals, lines, glow and small chameleon bit for bit (real three.js)', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const built = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(), materials: {}, shared: {} });
  const g = built.group;
  const times = [16.5, 17.6, 17.9, 18.2, 18.7, 19.5, 21.5, 22.2, 22.9, 25, 29.9, 30.4, 30.7, 31, 31.3, 33.3, 33.8, 34.5, 36, 39.9];
  for (const t of times) {
    built.update(t);
    const L = legacyLattice(t);
    for (let n = 0; n < 64; n++) {
      const m = g.children[n], c = L.crys[n];
      assert.ok(Object.is(m.position.x, c.x) && Object.is(m.position.y, c.y) && Object.is(m.position.z, c.z), `crystal ${n} position at ${t} s`);
      assert.equal(m.visible, c.visible, `crystal ${n} visible at ${t} s`);
      assert.ok(Object.is(m.scale.x, c.scale), `crystal ${n} size at ${t} s`);
    }
    // The lines: the endpoints of each joined pair, from the crystal positions above (the same array the legacy code filled).
    const links = g.children[64];
    assert.ok(Object.is(links.material.opacity, L.linkOpacity), `link opacity at ${t} s`);
    const latGlow = g.children[65];
    assert.ok(latGlow.isPointLight && Object.is(latGlow.intensity, 1.2 * Math.PI) && latGlow.distance === 9 && latGlow.decay === 2, 'the glow light is the legacy light');
    const expectedCol = colors.wlColor(L.s, new THREE.Color());
    assert.ok(Object.is(latGlow.color.r, expectedCol.r) && Object.is(latGlow.color.g, expectedCol.g) && Object.is(latGlow.color.b, expectedCol.b), `glow colour at ${t} s`);
    const ch = g.children[66];
    assert.equal(ch.visible, L.chVisible, `chameleon visible at ${t} s`);
    assert.ok(Object.is(ch.scale.x, L.chScale), `chameleon size at ${t} s`);
    assert.ok(Object.is(ch.position.x, L.chPos[0]) && Object.is(ch.position.y, L.chPos[1]) && Object.is(ch.position.z, L.chPos[2]), `chameleon position at ${t} s`);
    assert.ok(Object.is(ch.rotation.y, -0.4), 'chameleon yaw is -0.4');
  }
  built.dispose();
});

test('the lattice group sits at set L and the crystals are the legacy 4 by 4 by 4 (64 of them) with 144 joining lines', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const built = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(), materials: {}, shared: {} });
  assert.equal(built.group.children.length, 67, '64 crystals, the lines, the glow light and the small chameleon');
  built.update(20);
  const arr = built.group.children[64].geometry.attributes.position.array;
  assert.equal(arr.length, 144 * 6, '3 * 4 * 4 * 3 = 144 joining lines, two points each');
  built.dispose();
});

test('a second lattice in the same storyboard is refused before anything is made (it would silently replace the shared spacing)', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const shared = {};
  const first = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(), materials: {}, shared });
  const before = shared.lattice;
  assert.throws(() => mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL + ' (second)', sprites: fakeSprites(), materials: {}, shared }),
    /is already listed before this one. Only one lattice is allowed per storyboard/);
  assert.equal(shared.lattice, before, 'the first lattice\'s shared value is kept, not replaced');
  first.dispose();
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "lattice"'), []);
});
