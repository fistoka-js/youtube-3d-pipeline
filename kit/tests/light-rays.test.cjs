// Scene type light_rays (kit/template/scenes/light_rays.js): its schema, its anchors, its errors, its look list, and its numbers
// (checked against the old chameleon expressions for the photons of set L, bit for bit, using the real three.js).
// Run with: node --test tests/light-rays.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve } = require('../template/engine/anchors.js');
const { seg, lerp } = require('../template/engine/math.js');
const tracks = require('../template/engine/tracks.js');
const colors = require('../template/engine/colors.js');
const mod = require('../template/scenes/light_rays.js');
const lattice = require('../template/scenes/lattice.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'light_rays');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "light_rays" (scenes[${SCENE_INDEX}])`;
const LAT_SCENE = SB.scenes.find(s => s.type === 'lattice');
const clone = o => JSON.parse(JSON.stringify(o));
// Every numeric literal in a piece of source: decimal (1, 1.5, .5, 1e-9) and hexadecimal (0xffffff). Comments are removed by the caller.
const LITERAL_RE = /(?<![\w.])(0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+)(?![\w.])/g;
function literalsIn(text) { return [...text.matchAll(LITERAL_RE)].map(m => Number(m[1])); }
tracks.defineAll(SB.tracks, SB.words);

// The legacy numbers for each anchor of the photon scene (HEAD, chameleon_legacy.js, set L). Times in seconds.
const LEGACY = {
  'window': [16.4, 40.2],
  'params.second_phase_at': [31],
  'params.incoming.windows[0]': [25.777, 28.68], 'params.incoming.windows[1]': [34.84, 38.4],
  'params.outgoing.windows[0]': [26.18, 28.68], 'params.outgoing.windows[1]': [34.84, 38.4],
  'params.incoming.grow_early': [25.777, 26.177], 'params.incoming.grow_late': [34.84, 35.29],
  'params.outgoing.grow_early': [26.18, 26.677], 'params.outgoing.grow_late': [34.84, 35.29],
};
// Every window and anchor of the scene, with its path.
function anchorsIn(scene) {
  const p = scene.params;
  const out = [['window', scene.window], ['params.second_phase_at', { anchor: p.second_phase_at }]];
  ['incoming', 'outgoing'].forEach(side => {
    p[side].windows.forEach((w, i) => out.push([`params.${side}.windows[${i}]`, w]));
    out.push([`params.${side}.grow_early`, p[side].grow_early], [`params.${side}.grow_late`, p[side].grow_late]);
  });
  return out;
}
function resolvePair(entry, words) {
  if (entry.anchor) return [resolve(entry.anchor, words)];
  return [resolve(entry.from, words), resolve(entry.to, words)];
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-rays-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}
function installCanvasStand() {
  if (globalThis.document) return;
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1,
    fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {},
    createRadialGradient() { return { addColorStop() {} }; },
  };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
}

test('the module registers as light_rays, with a schema, a build function and its LOOK table', () => {
  assert.equal(mod.type, 'light_rays');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
  assert.equal(typeof mod.LOOK, 'object');
});

test('kit/schema/scenes/light_rays.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'light_rays.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard light_rays scene is set L, follows the lattice, and its params pass the schema', () => {
  assert.equal(SCENE.set, 'L');
  assert.equal(SB.scenes[SCENE_INDEX - 1].type, 'lattice', 'the lattice is listed just before it');
  assert.deepEqual(check(mod.schema, SCENE.params), []);
});

test('every window and anchor of the photons resolves to exactly the legacy number (Object.is)', () => {
  for (const [p, entry] of anchorsIn(SCENE)) {
    const want = LEGACY[p];
    assert.ok(want, `a legacy value is listed for ${p}`);
    const got = resolvePair(entry, SB.words);
    assert.equal(got.length, want.length, p);
    got.forEach((v, i) => assert.ok(Object.is(v, want[i]), `${p}[${i}] is ${want[i]} (got ${v})`));
  }
});

test('the schema refuses broken params (missing field, unknown field, bad colour, too many or no beams, negative fade)', () => {
  const cases = {
    'a missing field (incoming)': p => { delete p.incoming; },
    'an unknown field': p => { p.speed = 3; },
    'a numeric colour for the white light': p => { p.in_colour = 0xffffff; },
    'a colour that is not a colour': p => { p.in_colour = 'not a colour!'; },
    'no beam windows': p => { p.incoming.windows = []; },
    'five beam windows': p => { const w = p.outgoing.windows[0]; p.outgoing.windows = [w, w, w, w, w]; },
    'a negative fade': p => { p.incoming.windows[0].fade_in = -0.1; },
    'a colour rule it does not know': p => { p.colour = 'rainbow'; },
  };
  for (const [name, edit] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    edit(p);
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses ${name}`);
  }
});

test('plan() refuses a numeric colour for the white light, and names the scene and the field', () => {
  const p = clone(SCENE.params);
  p.in_colour = 0xffffff;
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => err instanceof mod.LightRaysError && err.message.startsWith(`${LABEL} in_colour:`));
  assert.throws(() => mod.plan(p, SB.words, LABEL), /must be a colour written as text/);
  const q = clone(SCENE.params);
  q.incoming.windows[0].fade_out = '0.3';
  assert.throws(() => mod.plan(q, SB.words, LABEL), /incoming\.windows\[0\]\.fade_out: must be a number of 0 or more/);
  const r = clone(SCENE.params);
  r.out_wavelength.from = -1;
  assert.throws(() => mod.plan(r, SB.words, LABEL), /out_wavelength\.from: must be a number of 0 or more/);
});

test('plan() gives the chameleon values (the storyboard numbers, as plain values)', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.track, 'wavelength');
  assert.equal(P.secondPhaseAt, 31);
  assert.deepEqual(P.outWave, { from: 0.3, to: 0.95 });
  assert.equal(P.incoming.windows.length, 2);
  assert.equal(P.incoming.windows[0].fadeIn, 0.4);
  assert.equal(P.incoming.windows[0].fadeOut, 0.325);
  assert.equal(P.outgoing.windows[1].fadeIn, 0.3);
});

test('every numeric literal in build() is 0, 1, 2 or .5 (the rest is in LOOK, a param, or a structural name); every LOOK key is used', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'scenes', 'light_rays.js'), 'utf8');
  const start = src.indexOf('  function build(params, ctx) {');
  const end = src.indexOf('  return { type: TYPE');
  assert.ok(start > 0 && end > start, 'the build() function is found in the source');
  const body = src.slice(start, end).replace(/\/\/.*$/gm, '');
  const literals = literalsIn(body);
  const allowed = new Set([0, 1, 2, 0.5]);
  assert.deepEqual(literals.filter(v => !allowed.has(v)), [], 'no look number is written inside build(); each one is in LOOK');
  const used = [...body.matchAll(/LOOK\.([A-Za-z]+)/g)].map(m => m[1]);
  for (const k of used) assert.ok(k in mod.LOOK, `LOOK.${k} is defined`);
  for (const k of Object.keys(mod.LOOK)) assert.ok(used.includes(k), `LOOK.${k} is used by build()`);
});

test('the scene refuses to build without a lattice before it, and names what is missing', async () => {
  const THREE = await loadThree();
  assert.throws(() => mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: {}, materials: {}, shared: {} }),
    /needs a "lattice" scene listed before it/);
});

test('the scene refuses a track that is not defined, with the name in the message', async () => {
  const THREE = await loadThree();
  const p = clone(SCENE.params);
  p.track = 'nosuchtrack';
  assert.throws(() => mod.build(p, { THREE, words: SB.words, label: LABEL, sprites: {}, materials: {}, shared: { lattice: { perSide: 4, spacingAt: () => 1 } } }),
    /no number track named "nosuchtrack" is defined/);
});

// The legacy photons at time t, computed the way the HEAD code wrote them (chameleon_legacy.js, updL, set L). Returns the
// positions and visibility of each sphere, and the two materials' opacities and the wave colour.
function legacyPhotons(THREE, t) {
  const s = tracks.value('wavelength', t), sp = lerp(0.52, 1.18, s);
  const lam = lerp(0.3, 0.95, s);
  const winEnv = (tt, a, b, fi, fo) => seg(tt, a, a + fi) * (1 - seg(tt, b - fo, b));
  const wiOp = Math.max(winEnv(t, 25.777, 28.68, 0.4, 0.325), winEnv(t, 34.84, 38.4, 0.3, 0.325));
  const wiGrow = t < 31 ? seg(t, 25.777, 26.177) : seg(t, 34.84, 35.29);
  const woOp = Math.max(winEnv(t, 26.18, 28.68, 0.3, 0.325), winEnv(t, 34.84, 38.4, 0.3, 0.325));
  const woGrow = t < 31 ? seg(t, 26.18, 26.677) : seg(t, 34.84, 35.29);
  const top = sp * 1.5 + 0.35;
  const rows = [];
  for (let i = 0; i < 64; i++) {
    const u = i / (64 - 1);
    const a1 = new THREE.Vector3(-2.5, top + (t >= 31 ? 1.2 : 2.2), 0.6), b1 = new THREE.Vector3(-0.2, top, 0.2);
    const d1 = b1.clone().sub(a1), L1 = d1.length(), pr1 = new THREE.Vector3(d1.y, -d1.x, 0).normalize();
    const pIn = a1.clone().addScaledVector(d1, u).addScaledVector(pr1, 0.14 * Math.sin(Math.PI * 2 * (u * L1 / 0.9 - t * 1.1)));
    const a2 = new THREE.Vector3(0.2, top, 0.2), b2 = new THREE.Vector3(1.2, top + 1.5, 0.4);
    const d2 = b2.clone().sub(a2), L2 = d2.length(), pr2 = new THREE.Vector3(d2.y, -d2.x, 0).normalize();
    const pOut = a2.clone().addScaledVector(d2, u).addScaledVector(pr2, 0.15 * Math.sin(Math.PI * 2 * (u * L2 / lam - t * 1.3)));
    rows.push({ pIn, visIn: wiOp > 0.01 && u < wiGrow, pOut, visOut: woOp > 0.01 && u < woGrow });
  }
  return { rows, inOpacity: 0.85 * wiOp, outOpacity: woOp, s };
}

test('the photons reproduce the legacy positions, visibility, opacities and colour bit for bit (real three.js, lattice built first)', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const shared = {};
  const latBuilt = lattice.build(LAT_SCENE.params, { THREE, words: SB.words, label: 'lattice', sprites: {}, materials: {}, shared });
  const built = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: {}, materials: {}, shared });
  const g = built.group;
  const times = [16.5, 22.4, 25.8, 26.1, 26.3, 26.7, 27.5, 28.3, 28.7, 29.9, 30.5, 30.99, 31, 31.4, 33.5, 34.9, 35.2, 36, 38.3, 39.5];
  for (const t of times) {
    built.update(t);
    const L = legacyPhotons(THREE, t);
    for (let i = 0; i < 64; i++) {
      const out = g.children[2 * i], inn = g.children[2 * i + 1], r = L.rows[i];
      assert.ok(Object.is(inn.position.x, r.pIn.x) && Object.is(inn.position.y, r.pIn.y) && Object.is(inn.position.z, r.pIn.z), `white light ${i} position at ${t} s`);
      assert.ok(Object.is(out.position.x, r.pOut.x) && Object.is(out.position.y, r.pOut.y) && Object.is(out.position.z, r.pOut.z), `coloured light ${i} position at ${t} s`);
      assert.equal(inn.visible, r.visIn, `white light ${i} visible at ${t} s`);
      assert.equal(out.visible, r.visOut, `coloured light ${i} visible at ${t} s`);
    }
    assert.ok(Object.is(g.children[1].material.opacity, L.inOpacity), `white light opacity at ${t} s`);
    assert.ok(Object.is(g.children[0].material.opacity, L.outOpacity), `coloured light opacity at ${t} s`);
    const c = colors.wlColor(L.s, new THREE.Color());
    const m = g.children[0].material.color;
    assert.ok(Object.is(m.r, c.r) && Object.is(m.g, c.g) && Object.is(m.b, c.b), `coloured light colour at ${t} s`);
  }
  built.dispose();
  latBuilt.dispose();
});

test('the scene has 128 spheres (64 white light, 64 coloured light) and its white light is #ffffff', async () => {
  const THREE = await loadThree();
  const built = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: {}, materials: {}, shared: { lattice: { perSide: 4, spacingAt: () => 1 } } });
  assert.equal(built.group.children.length, 128);
  assert.equal(built.group.children[1].material.color.getHex(), 0xffffff);
  built.dispose();
});

test('the literal scanner catches hexadecimal and exponent literals (a planted line in each form)', () => {
  assert.deepEqual(literalsIn('new X(0xffffff, 1e-9, .5, 2, 1.25);'), [0xffffff, 1e-9, 0.5, 2, 1.25]);
  assert.deepEqual(literalsIn('const a = x.y0 + 7;'), [7], 'a number inside a name is not a literal');
});

// The real engine: engine/timeline.js builds the list, with the shared object created the way engine/core.js creates it.
const timeline = require('../template/engine/timeline.js');

test('core.js creates the shared object once and passes it to the timeline (checked in the source text)', () => {
  const core = fs.readFileSync(path.join(KIT, 'template', 'engine', 'core.js'), 'utf8');
  assert.equal(core.split('const shared = {};').length - 1, 1, 'core.js creates shared once');
  assert.match(core, /K\.timeline\.build\(D\.sb\.scenes \|\| \[\], \{[^}]*\bshared\b[^}]*\}\)/, 'the timeline build call passes shared');
});

test('through the real timeline (lattice then light_rays, shared created as core.js does): both build, both show and update', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  timeline.register(lattice);
  timeline.register(mod);
  const shared = {};                                  // core.js: const shared = {};
  const scene = new THREE.Scene();
  const tl = timeline.build([LAT_SCENE, SCENE], { THREE, scene, words: SB.words, sprites: {}, materials: {}, shared, sets: SB.sets });
  assert.equal(tl.scenes.length, 2);
  assert.equal(shared.lattice.perSide, 4, 'the lattice published its spacing into the shared object');
  tl.update(20);
  assert.equal(scene.children.filter(c => c.visible).length, 2, 'both groups are shown at 20 s');
  tl.update(5);
  assert.equal(scene.children.filter(c => c.visible).length, 0, 'neither is shown at 5 s');
  tl.dispose();
});

test('light_rays alone through the real timeline fails with the named message (no lattice before it)', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const scene = new THREE.Scene();
  assert.throws(() => timeline.build([SCENE], { THREE, scene, words: SB.words, sprites: {}, materials: {}, shared: {}, sets: SB.sets }),
    /needs a "lattice" scene listed before it/);
});

test('two lattice scenes through the real timeline are refused, and the message names the second one', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const scene = new THREE.Scene();
  assert.throws(() => timeline.build([LAT_SCENE, LAT_SCENE], { THREE, scene, words: SB.words, sprites: {}, materials: {}, shared: {}, sets: SB.sets }),
    /scene "lattice" \(scenes\[1\]\): a lattice scene is already listed before this one/);
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "light_rays"'), []);
});

test('a colour written as a number is refused, naming the scene and the field (the in-colour, text only)', () => {
  const p = clone(SCENE.params);
  p.in_colour = 0xffffff;
  assert.ok(check(mod.schema, p).length > 0, 'the schema refuses a numeric in_colour');
  assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${LABEL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} in_colour: must be a colour written as text`));
});

test('a non-text in_colour says what it was given (a number as the number; null, booleans, lists, objects, undefined by kind)', () => {
  const head = `${LABEL} in_colour: must be a colour written as text (for example "#ffffff")`;
  const cases = [
    [0xffffff, `${head}, not as a number (you gave the number ${0xffffff})`],
    [null, `${head} (you gave null)`],
    [true, `${head} (you gave the boolean true)`],
    [[], `${head} (you gave a list [])`],
    [{}, `${head} (you gave an object {})`],
  ];
  for (const [v, want] of cases) {
    const p = clone(SCENE.params);
    p.in_colour = v;
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.LightRaysError, `LightRaysError for ${String(v)}`);
      assert.equal(err.message, want);
      return true;
    }, String(v));
  }
  // undefined is the same as leaving the field out, so the message says it is missing.
  const none = clone(SCENE.params);
  none.in_colour = undefined;
  assert.throws(() => mod.plan(none, SB.words, LABEL), err => {
    assert.match(err.message, /params: missing "in_colour"$/);
    return true;
  });
});
