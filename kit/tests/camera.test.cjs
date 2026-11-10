// Camera (kit/template/engine/camera.js): its schema, its plan() checks, its anchors, its look list, and its numbers, checked
// against a copy of the old chameleon camera code (chameleon_legacy.js at commit 1f05d7e, the commit before the camera group: ck, CAM,
// camAt, placeCamera) with the real three.js (kit/vendor/three.module.js), frame by frame, with Object.is.
// Run with: node --test tests/camera.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const camera = require('../template/engine/camera.js');
const math = require('../template/engine/math.js');
const { resolve } = require('../template/engine/anchors.js');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const CAMERA_JS = path.join(KIT, 'template', 'engine', 'camera.js');
const LEGACY = path.join(KIT, 'template', 'scenes', 'chameleon_legacy.js');
const CORE = path.join(KIT, 'template', 'engine', 'core.js');
const INDEX = path.join(KIT, 'template', 'index.html');
const SCHEMA_FILE = path.join(KIT, 'schema', 'storyboard-camera.schema.json');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const clone = o => JSON.parse(JSON.stringify(o));
// Every numeric literal in a piece of source: decimal (1, 1.5, .5, 1e-9) and hexadecimal (0xffffff).
const LITERAL_RE = /(?<![\w.])(0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+)(?![\w.])/g;
function literalsIn(text) { return [...text.matchAll(LITERAL_RE)].map(m => m[1]); }
// Removes // and /* */ comments (the look-scan reads code only).
function stripComments(src) { return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); }

// ---- the HEAD numbers: the old camera, copied from chameleon_legacy.js at commit 1f05d7e. Do not edit: this is the reference. ----
const HEAD_OFF = { A: 0, S: 40, L: 80, T: 120, P: 160 };
// The 32 ck(...) lines of the old CAM list (lines 70 to 101 of that file), exactly as written there.
const HEAD_CK_LINES = `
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
`;

// The old camera code, as it was at commit 1f05d7e (chameleon_legacy.js: ck, CAM, camAt, placeCamera, and the shake). It uses the
// same three.js and the same math module as the new code. The only addition is `last.sh`, which records the shake value so the
// shake can be compared too; nothing else is changed.
function legacyCamera(THREE, cam, W, H) {
  const { clamp, seg, lin, lerp } = math;
  const OFF = HEAD_OFF;
  const ck = (t, o, px, py, pz, tx, ty, tz, e = 0) => [t, o + px, py, pz, o + tx, ty, tz, e];
  const CAM = new Function('ck', 'OFF', `return [${HEAD_CK_LINES}];`)(ck, OFF);
  const camP = new THREE.Vector3(), camT = new THREE.Vector3();
  const fly = u => u * u * u * (u * (u * 6 - 15) + 10);
  const last = { sh: null };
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
    cam.fov = 54 + 18 * clamp(speed / 70);
    const sh = seg(t, 49.3, 49.5) * (1 - seg(t, 50.3, 50.5)) * .1 + seg(t, 30.4, 31) * (1 - seg(t, 33.3, 34)) * .035;
    last.sh = sh;
    camP.x += sh * Math.sin(t * 55); camP.y += sh * Math.cos(t * 47);
    cam.position.copy(camP); cam.lookAt(camT);
    cam.setViewOffset(W, H * 1.14, 0, H * .14, W, H);
  }
  return { placeCamera, camT, last, CAM };
}

// The real three.js, copied to a .mjs file so Node loads it as a module (as the lights test does).
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-camera-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// A camera as core.js makes it (the same field of view to start with, the same view), for one picture size.
function makeCam(THREE, W, H) {
  return new THREE.PerspectiveCamera(54, W / H, 0.1, 300);
}

// The state of the camera as numbers, for an exact comparison (position, look-at point, field of view, view offset).
function camState(cam, target) {
  const v = cam.view || {};
  return {
    pos: [cam.position.x, cam.position.y, cam.position.z],
    target: [target.x, target.y, target.z],
    fov: cam.fov,
    view: [v.enabled ? 1 : 0, v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height],
  };
}
function sameState(a, b, where) {
  for (const k of Object.keys(a)) {
    const xs = Array.isArray(a[k]) ? a[k] : [a[k]];
    const ys = Array.isArray(b[k]) ? b[k] : [b[k]];
    assert.equal(xs.length, ys.length, `${where}: ${k} has a different length`);
    xs.forEach((v, i) => assert.ok(Object.is(v, ys[i]), `${where}: ${k}${Array.isArray(a[k]) ? `[${i}]` : ''} is ${ys[i]}, expected ${v} (Object.is)`));
  }
}

// The planned section and the chameleon storyboard's section, used by most tests.
const OPTS = { words: SB.words, sets: SB.sets, duration: SB.meta.duration };
const planned = camera.plan(SB.camera, OPTS);
const GOOD = SB.camera;

// ---------------------------------------------------------------------------------------------------------------------------

test('the module is in place: a plain script with a plan, a build, a schema and a LOOK table', () => {
  assert.equal(typeof camera.plan, 'function');
  assert.equal(typeof camera.build, 'function');
  assert.equal(typeof camera.schema, 'object');
  assert.deepEqual(Object.keys(camera.LOOK).sort(),
    ['degree', 'fly', 'fovBase', 'fovRange', 'fovSpeed', 'floatUlps', 'maxCoord', 'maxElevation', 'minRadius', 'minSpan', 'printDigits', 'subSteps', 'timeTol', 'whooshSpan', 'whooshStep'].sort());
});

test('kit/schema/storyboard-camera.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8'));
  assert.deepEqual(file, clone(camera.schema));
});

test('the chameleon camera section passes the schema, plan() and the storyboard checker', () => {
  assert.deepEqual(check(camera.schema, GOOD), []);
  assert.equal(planned.keys.length, 32);
  assert.deepEqual(validateStoryboard(SB), [], 'the chameleon storyboard passes the storyboard checker');
});

test('the storyboard checker requires a camera section, and names the problem', () => {
  const noCam = clone(SB); delete noCam.camera;
  assert.ok(validateStoryboard(noCam).some(e => /^camera: missing \(the scene needs a "camera" section/.test(e)));
  const badKey = clone(SB); badKey.camera.keys[4].set = 'Q';
  assert.ok(validateStoryboard(badKey).some(e => /^camera\.keys\[4\]\.set: "Q" is not a set in the storyboard/.test(e)), validateStoryboard(badKey).join(' | '));
  const short = clone(SB); short.camera.keys = short.camera.keys.slice(0, 1);
  assert.ok(validateStoryboard(short).some(e => /^camera\.keys: must be a list with at least two keys/.test(e)));
  const noWords = clone(SB); noWords.words = 'x';
  assert.ok(validateStoryboard(noWords).some(e => /^camera: not checked, because "words"/.test(e)));
});

test('every key of the chameleon section resolves to the HEAD time (Object.is), and its position and target equal the HEAD numbers', () => {
  const head = new Function('ck', 'OFF', `return [${HEAD_CK_LINES}];`)(
    (t, o, px, py, pz, tx, ty, tz, e = 0) => [t, o + px, py, pz, o + tx, ty, tz, e], HEAD_OFF);
  assert.equal(head.length, planned.keys.length);
  head.forEach((h, i) => {
    const k = planned.keys[i];
    assert.ok(Object.is(k.t, h[0]), `key ${i} time ${k.t} vs ${h[0]}`);
    [k.pos[0], k.pos[1], k.pos[2]].forEach((v, j) => assert.ok(Object.is(v, h[1 + j]), `key ${i} pos[${j}]`));
    [k.target[0], k.target[1], k.target[2]].forEach((v, j) => assert.ok(Object.is(v, h[4 + j]), `key ${i} target[${j}]`));
    assert.equal(k.fly, h[7] === 1, `key ${i} ease`);
  });
});

test('the chameleon section keeps the sets: the storyboard sets are the HEAD set offsets (A 0, S 40, L 80, T 120, P 160)', () => {
  assert.deepEqual(SB.sets, HEAD_OFF);
});

test('the anchor counts are as the report says: keys 32 (29 word, 3 time), shake 8 word, orbit 3 (2 word, 1 time)', () => {
  const keyAnchors = GOOD.keys.map(k => k.at);
  assert.equal(keyAnchors.filter(a => 'word' in a).length, 29);
  assert.equal(keyAnchors.filter(a => 'time' in a).length, 3);
  const shakeAnchors = GOOD.shake.windows.flatMap(w => [w.fade_in.from, w.fade_in.to, w.fade_out.from, w.fade_out.to]);
  assert.equal(shakeAnchors.length, 8);
  assert.equal(shakeAnchors.filter(a => 'word' in a).length, 8);
  const orbitAnchors = [GOOD.orbit.from, GOOD.orbit.radius.from, GOOD.orbit.radius.to];
  assert.equal(orbitAnchors.filter(a => 'word' in a).length, 2);
  assert.equal(orbitAnchors.filter(a => 'time' in a).length, 1);
});

test('the shake windows resolve to the HEAD times (Object.is): 30.4, 31, 33.3, 34, 49.3, 49.5, 50.3, 50.5, with amounts .1 and .035', () => {
  const [w1, w2] = planned.shake.windows;
  assert.ok(Object.is(w1.fadeIn.from, 49.3) && Object.is(w1.fadeIn.to, 49.5), 'first window fade in');
  assert.ok(Object.is(w1.fadeOut.from, 50.3) && Object.is(w1.fadeOut.to, 50.5), 'first window fade out');
  assert.ok(Object.is(w2.fadeIn.from, 30.4) && Object.is(w2.fadeIn.to, 31), 'second window fade in');
  assert.ok(Object.is(w2.fadeOut.from, 33.3) && Object.is(w2.fadeOut.to, 34), 'second window fade out');
  assert.ok(Object.is(w1.amount, .1) && Object.is(w2.amount, .035), 'amounts');
  assert.ok(Object.is(planned.shake.fx, 55) && Object.is(planned.shake.fy, 47), 'frequencies 55 and 47');
});

test('the shake copies match: the second window is the lattice scene\'s shake ramps, and the first window\'s fade starts are the lights\' rivals fade starts', () => {
  const lattice = SB.scenes.find(s => s.type === 'lattice').params.shake;
  const rivals = SB.lights.rivals;
  const [w1, w2] = GOOD.shake.windows;
  assert.deepEqual(w2.fade_in, lattice.ramp_in, 'the lattice ramp in is the camera\'s second window in');
  assert.deepEqual(w2.fade_out, lattice.ramp_out, 'the lattice ramp out is the camera\'s second window out');
  assert.deepEqual(w1.fade_in.from, rivals.fade_in.from, 'the rivals\' fade in starts at the same word');
  assert.deepEqual(w1.fade_out.from, rivals.fade_out.from, 'the rivals\' fade out starts at the same word');
});

test('the orbit (the finale) is as the HEAD numbers: from 56 s, angle -.5 at rate .6, radius 10.5 plus 3 from 58 to 61, height 1.2 plus .5 at .8, target (A, .3, 0)', () => {
  const o = planned.orbit;
  assert.ok(Object.is(o.from, 56), 'orbit from 56');
  assert.ok(Object.is(o.angle.amount, -.5) && Object.is(o.angle.rate, .6), 'angle');
  assert.ok(Object.is(o.radius.base, 10.5) && Object.is(o.radius.grow, 3) && Object.is(o.radius.from, 58) && Object.is(o.radius.to, 61), 'radius');
  assert.ok(Object.is(o.height.base, 1.2) && Object.is(o.height.amount, .5) && Object.is(o.height.angleScale, .8), 'height');
  assert.ok(Object.is(o.centre[0], HEAD_OFF.A + 0) && Object.is(o.centre[1], .3) && Object.is(o.centre[2], 0), 'target');
});

test('the path ends at 61.1 s: the camera end (the last key) is the HEAD 61.1, and it is not before the end of the video', () => {
  assert.ok(Object.is(planned.end, 61.1));
  assert.ok(planned.end >= SB.meta.duration, 'the path runs to the end of the video');
  assert.ok(Object.is(resolve(GOOD.keys[GOOD.keys.length - 1].at, SB.words, 'x'), 61.1));
});

test('the view is the HEAD framing: H * 1.14 tall, moved down by H * .14', () => {
  assert.ok(Object.is(planned.view.height, 1.14) && Object.is(planned.view.shift, .14));
});

// ---- refusals: every message names its path --------------------------------------------------------------------------------

const BROKEN = [
  ['mode is not raw or named', s => { s.mode = 'shot'; }, /^camera\.mode: must be "raw" or "named" \(you gave "shot"\)/],
  ['view is missing', s => { delete s.view; }, /^camera: missing "view"/],
  ['an unknown top field', s => { s.fov = 50; }, /^camera: unknown field "fov"/],
  ['view height is 0', s => { s.view.height = 0; }, /^camera\.view\.height: must be a number from 0\.01 to 100 \(you gave 0\)/],
  ['view shift is text', s => { s.view.shift = '.14'; }, /^camera\.view\.shift: must be a number \(you gave ".14"\)/],
  ['keys is not a list', s => { s.keys = {}; }, /^camera\.keys: must be a list with at least two keys/],
  ['one key only', s => { s.keys = [s.keys[0]]; }, /^camera\.keys: must be a list with at least two keys/],
  ['a key has an unknown field', s => { s.keys[0].fov = 40; }, /^camera\.keys\[0\]: unknown field "fov"/],
  ['a key has no set', s => { delete s.keys[1].set; }, /^camera\.keys\[1\]: missing "set"/],
  ['a key names a set that is not in sets', s => { s.keys[2].set = 'Z'; }, /^camera\.keys\[2\]\.set: "Z" is not a set in the storyboard \(the sets are A, S, L, T, P\)/],
  ['a key position has two numbers', s => { s.keys[3].pos = [1, 2]; }, /^camera\.keys\[3\]\.pos: must be a list of three numbers \[x, y, z\]/],
  ['a key target has text', s => { s.keys[3].target = [0, 'a', 0]; }, /^camera\.keys\[3\]\.target\[1\]: must be a number \(you gave "a"\)/],
  ['a key ease is unknown', s => { s.keys[4].ease = 'smooth'; }, /^camera\.keys\[4\]\.ease: must be "linear" or "fly" \(you gave "smooth"\)/],
  ['keys go backwards in time', s => { s.keys[5].at = { time: 1 }; }, /^camera\.keys\[5\]\.at: time 1 is not after the key before it/],
  ['the last key is before the end of the video', s => { s.keys[s.keys.length - 1].at = { time: 60 }; }, /^camera\.keys\[31\]\.at: the last key is at 60 s, before the end of the video \(61\.03 s\)/],
  ['an anchor word is not in the caption words', s => { s.keys[0].at = { word: 'zebra' }; }, /^camera\.keys\[0\]\.at: anchor \{"word":"zebra"\}: no caption word matches "zebra"/],
  ['an anchor time is below 0', s => { s.keys[0].at = { time: 0, offset: -1 }; }, /^camera\.keys\[0\]\.at: anchor .*resolves to -1 seconds/],
  ['a shake window is not a list', s => { s.shake.windows = 'none'; }, /^camera\.shake\.windows: must be a list/],
  ['a shake amount is negative', s => { s.shake.windows[0].amount = -0.1; }, /^camera\.shake\.windows\[0\]\.amount: must be a number from 0 to 1000 \(you gave -0\.1\)/],
  ['a shake fade-in runs backwards', s => { s.shake.windows[0].fade_in = { from: { time: 49.5 }, to: { time: 49.3 } }; }, /^camera\.shake\.windows\[0\]\.fade_in: "from" \(49\.5 s\) must be before "to" \(49\.3 s\)/],
  ['the shake has no frequency', s => { delete s.shake.freq; }, /^camera\.shake: missing "freq"/],
  ['the shake frequency is Infinity', s => { s.shake.freq.x = Infinity; }, /^camera\.shake\.freq\.x: must be a number \(you gave Infinity\)/],
  ['the orbit has no angle rate', s => { delete s.orbit.angle.rate; }, /^camera\.orbit\.angle: missing "rate"/],
  ['the orbit radius runs backwards', s => { s.orbit.radius.from = { time: 61 }; s.orbit.radius.to = { time: 58 }; }, /^camera\.orbit\.radius: "from" \(61 s\) must be before "to" \(58 s\)/],
  ['the orbit height has text', s => { s.orbit.height.amount = 'high'; }, /^camera\.orbit\.height\.amount: must be a number \(you gave "high"\)/],
  ['the orbit names a set that is not in sets', s => { s.orbit.set = 'X'; }, /^camera\.orbit\.set: "X" is not a set in the storyboard/],
];
for (const [name, mutate, want] of BROKEN) {
  test(`plan refuses a bad camera section: ${name}, and names its path`, () => {
    const s = clone(GOOD); mutate(s);
    assert.throws(() => camera.plan(s, OPTS), err => {
      assert.ok(err instanceof camera.CameraError || err instanceof Error);
      assert.match(err.message, want);
      return true;
    });
  });
}

test('plan refuses everything the schema refuses: a planted set of broken values, each one checked by both', () => {
  const planted = [
    s => { s.mode = 'shot'; }, s => { s.keys[0].ease = 'bounce'; }, s => { s.keys[0].pos = [0, 0]; },
    s => { s.keys[0].at = { time: -1 }; }, s => { s.view.height = -1; }, s => { s.shake.windows[0].amount = -1; },
    s => { s.keys[0].pos = [0, 0, 'x']; }, s => { s.keys = []; }, s => { s.orbit.radius.grow = '3'; },
  ];
  for (const mutate of planted) {
    const s = clone(GOOD); mutate(s);
    assert.ok(check(camera.schema, s).length > 0, `the schema refuses it: ${JSON.stringify(s).slice(0, 80)}`);
    assert.throws(() => camera.plan(s, OPTS), Error, 'plan refuses it too (the camera or the anchor error)');
  }
});

test('a non-finite number is named in the error as itself (Infinity, -Infinity, NaN), not as null', () => {
  for (const [v, word] of [[Infinity, 'Infinity'], [-Infinity, '-Infinity'], [NaN, 'NaN']]) {
    const s = clone(GOOD); s.keys[0].pos = [v, 0, 0];
    assert.throws(() => camera.plan(s, OPTS), err => err.message.includes(`(you gave ${word})`) && !err.message.includes('null'));
  }
});

test('a time anchor that is Infinity or NaN is named as itself in the error, not as null (anchors.js would print null)', () => {
  for (const [v, word] of [[Infinity, 'Infinity'], [NaN, 'NaN']]) {
    const s = clone(GOOD); s.keys[0].at = { time: v };
    assert.throws(() => camera.plan(s, OPTS), err => {
      assert.equal(err.message, `camera.keys[0].at: "time" is ${word}, which is not a finite number of seconds`);
      return true;
    });
    const o = clone(GOOD); o.keys[0].at = { time: 0, offset: v };
    assert.throws(() => camera.plan(o, OPTS), err => {
      assert.equal(err.message, `camera.keys[0].at: "offset" is ${word}, which is not a finite number of seconds`);
      return true;
    });
  }
});

test('plan accepts the optional parts left out: no shake and no orbit (a plain path)', () => {
  const s = clone(GOOD); delete s.shake; delete s.orbit;
  const p = camera.plan(s, OPTS);
  assert.equal(p.shake, null);
  assert.equal(p.orbit, null);
  assert.deepEqual(check(camera.schema, s), []);
});

test('plan without a duration still plans (the duration check is optional)', () => {
  const p = camera.plan(GOOD, { words: SB.words, sets: SB.sets });
  assert.equal(p.keys.length, 32);
});

// ---- the frame-by-frame comparison with the old camera (real three.js) -----------------------------------------------------

// The times to compare: every 1/30 s from 0 to 61.1 (both ends included), and around every edge: each key time, each shake
// window edge, the orbit's start and radius window, and the end, each at -0.01, -1e-9, 0, +1e-9 and +0.01 s.
function frameTimes() {
  const times = [];
  for (let i = 0; i / 30 <= 61.1 + 1e-9; i++) times.push(i / 30);
  times.push(61.1);
  const edges = [0, 61.1, planned.orbit.from, planned.orbit.radius.from, planned.orbit.radius.to, planned.end];
  planned.keys.forEach(k => edges.push(k.t));
  for (const w of planned.shake.windows) edges.push(w.fadeIn.from, w.fadeIn.to, w.fadeOut.from, w.fadeOut.to);
  for (const e of edges) for (const d of [-0.01, -1e-9, 0, 1e-9, 0.01]) if (e + d >= 0) times.push(e + d);
  return times;
}

test('the camera equals the HEAD camera at every frame (position, look-at point, field of view, view offset, shake): Object.is', async () => {
  const THREE = await loadThree();
  for (const [W, H] of [[1080, 1920], [540, 960]]) {
    const camNew = makeCam(THREE, W, H), camOld = makeCam(THREE, W, H);
    const built = camera.build(THREE, camNew, GOOD, { words: SB.words, sets: SB.sets, duration: SB.meta.duration, W, H });
    const old = legacyCamera(THREE, camOld, W, H);
    const times = frameTimes();
    for (const t of times) {
      old.placeCamera(t);
      const target = built.update(t);
      const where = `${W}x${H} at t=${t}`;
      sameState(camState(camNew, target), camState(camOld, old.camT), where);
      assert.ok(Object.is(built.shakeAt(t), old.last.sh), `${where}: shake is ${built.shakeAt(t)}, expected ${old.last.sh} (Object.is)`);
    }
    assert.ok(times.length > 1800, `compared ${times.length} times`);
  }
});

test('the frame at a time is the same whatever was drawn before it (the camera is a pure function of t)', async () => {
  const THREE = await loadThree();
  const W = 540, H = 960;
  const a = camera.build(THREE, makeCam(THREE, W, H), GOOD, { words: SB.words, sets: SB.sets, duration: SB.meta.duration, W, H });
  const b = camera.build(THREE, makeCam(THREE, W, H), GOOD, { words: SB.words, sets: SB.sets, duration: SB.meta.duration, W, H });
  const camA = a, camB = b;
  const order = [45, 50.2, 3, 61.1, 0, 30.9, 56.5, 12.3];
  for (const t of order) camA.update(t);
  for (const t of order.slice().reverse()) camB.update(t);
  const tA = camA.update(49.9), tB = camB.update(49.9);
  assert.ok(Object.is(tA.x, tB.x) && Object.is(tA.y, tB.y) && Object.is(tA.z, tB.z), 'same look-at point');
});

test('build() refuses a bad section before it changes the camera', async () => {
  const THREE = await loadThree();
  const cam = makeCam(THREE, 540, 960);
  const before = cam.fov;
  const bad = clone(GOOD); bad.keys[1].set = 'Q';
  assert.throws(() => camera.build(THREE, cam, bad, { words: SB.words, sets: SB.sets, duration: SB.meta.duration, W: 540, H: 960 }), camera.CameraError);
  assert.equal(cam.fov, before, 'the camera is not touched');
});

// ---- internal look and the per-video numbers ----------------------------------------------------------------------------------

test('internal look: every number in camera.js code is in LOOK, or is 0, 1, 2 or 3 (a count, an index or a 1 minus a value); the schema is left out', () => {
  const src = fs.readFileSync(CAMERA_JS, 'utf8');
  const lookStart = src.indexOf('const LOOK = {'), lookEnd = src.indexOf('};', lookStart) + 2;
  const schemaStart = src.indexOf('const schema = ('), schemaEnd = src.indexOf('const ROOT_FIELDS');
  assert.ok(lookStart > 0 && lookEnd > lookStart && schemaStart > 0 && schemaEnd > schemaStart, 'the LOOK and schema blocks are found');
  const rest = stripComments(src.slice(0, lookStart) + src.slice(lookEnd, schemaStart) + src.slice(schemaEnd));
  const lookValues = new Set(['54', '18', '70', '.03', '.06', '6', '15', '10']);
  const allowed = new Set(['0', '1', '2', '3']);
  const bad = literalsIn(rest).filter(n => !lookValues.has(n) && !allowed.has(n));
  assert.deepEqual([...new Set(bad)], [], 'numbers in the code that are not in LOOK');
  // The LOOK values are exactly the ones listed (a test that the table holds the numbers the code uses).
  const look = camera.LOOK;
  assert.deepEqual([look.fovBase, look.fovRange, look.fovSpeed, look.whooshStep, look.whooshSpan, ...look.fly, look.subSteps,
    look.minRadius, look.maxElevation, look.degree, look.minSpan, look.maxCoord, look.timeTol, look.floatUlps, look.printDigits].map(String).sort(),
    ['0.03', '0.06', '10', '15', '18', '54', '6', '70', '8', '0.05', '85', String(Math.PI / 180), '0.05', '1000000', '1e-9', '4', '12'].sort());
});

test('the storyboard holds every per-video number: the camera module has no key time, position, shake value or orbit value of the chameleon', () => {
  const src = stripComments(fs.readFileSync(CAMERA_JS, 'utf8'));
  for (const bad of ['61.1', '61.03', '30.4', '49.3', '50.3', '49.5', '50.5', '33.3', '34', '31', '56', '58', '1.14', '.14', '.035', '.1', '.5', '.8', '1.2', '-.5', '10.5']) {
    assert.ok(!literalsIn(src).includes(bad), `camera.js must not contain ${bad}`);
  }
});

test('the legacy scene has no camera code left: no ck, CAM, camAt, placeCamera, OFF table or lights call; the stars are kept', () => {
  const src = stripComments(fs.readFileSync(LEGACY, 'utf8'));
  for (const gone of ['ck(', 'CAM', 'camAt', 'placeCamera', 'OFF', 'lights', 'fly(', '61.1', 'camT', 'sh *']) {
    assert.ok(!src.includes(gone), `chameleon_legacy.js must not contain "${gone}"`);
  }
  assert.ok(src.includes('Points') && src.includes('hash(i)'), 'the stars are still in the legacy scene');
});

test('core.js builds the camera from the storyboard before the legacy scene, in its own try, and draws the camera first', () => {
  const core = fs.readFileSync(CORE, 'utf8');
  const build = core.indexOf('camera = K.camera.build(THREE, cam, D.sb.camera');
  const legacy = core.indexOf('K.scenes.chameleon(THREE, { scene, sprites, sets, stars: D.STARS });');
  assert.ok(build > 0 && legacy > build, 'the camera is built first, then the legacy scene');
  assert.ok(core.includes("showMsg('<b>Storyboard camera is invalid.</b><br>' + reason);"), 'a bad camera section shows its own message');
  assert.ok(core.includes('t = clamp(t, 0, camera.end);'), 'the page draws no later time than the camera path ends');
  const drawAt = core.indexOf('function draw(t)');
  const drawBody = core.slice(drawAt, core.indexOf('}', core.indexOf('$(\'fill\')', drawAt)));
  assert.ok(drawBody.indexOf('camera.update(t)') > 0 && drawBody.indexOf('camera.update(t)') < drawBody.indexOf('timeline.update(t)'),
    'the camera (and the lights that follow it) are placed before the scenes are drawn');
  assert.ok(!/61\.1/.test(core), 'core.js has no 61.1 literal');
});

test('index.html loads engine/camera.js after the lights and before core.js and the legacy scene', () => {
  const html = fs.readFileSync(INDEX, 'utf8');
  const at = f => html.indexOf(`src="${f}"`);
  assert.ok(at('engine/camera.js') > at('engine/lights.js'), 'after lights');
  assert.ok(at('engine/camera.js') < at('engine/core.js'), 'before core');
  assert.ok(at('engine/camera.js') < at('scenes/chameleon_legacy.js'), 'before the legacy scene');
});

test('the camera is documented in the README: its section, its schema file, its test file and its folder row', () => {
  const readme = fs.readFileSync(path.join(KIT, 'README.md'), 'utf8');
  assert.ok(readme.includes('## Camera (`engine/camera.js`)'), 'a Camera section');
  assert.ok(readme.includes('schema/storyboard-camera.schema.json'), 'the schema file is listed');
  assert.ok(readme.includes('`camera.test.cjs`'), 'the test file is described');
  assert.ok(readme.includes('| `template/engine/camera.js` |'), 'the folder layout row');
});

test('the camera module and its test are listed where the kit lists them (the test script and the caption-rule list)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
  assert.ok(pkg.scripts.test.includes('tests/camera.test.cjs'), 'the test line in package.json');
  const storyboardTest = fs.readFileSync(path.join(KIT, 'tests', 'storyboard.test.cjs'), 'utf8');
  assert.ok(storyboardTest.includes("'engine/camera.js'"), 'the Caption-text rule list names engine/camera.js');
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  // The raw form only (the named form has its own battery in camera-named.test.cjs). The other form is not tried as a base.
  const rawOnly = { ...camera.schema, oneOf: [{ $ref: '#/$defs/rawCamera' }] };
  const { cases } = schemaBattery(rawOnly, SB.camera, { knownWord: SB.words[0].text, knownSet: 'A', rootName: 'camera', noOtherForms: true });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => camera.plan(p, OPTS), cases, 'camera'), []);
});

// ---- review round 2: the view, shake and orbit numbers are bounded (schema and plan() read the same bounds) -----------------

const BOUNDS_BROKEN = [
  ['the view height is 1e-320 (below the least)', s => { s.view.height = 1e-320; }, /^camera\.view\.height: must be a number from 0\.01 to 100 \(you gave 1e-320\)/],
  ['the view height is 1e308', s => { s.view.height = 1e308; }, /^camera\.view\.height: must be a number from 0\.01 to 100 \(you gave 1e\+308\)/],
  ['the view shift is 1e308', s => { s.view.shift = 1e308; }, /^camera\.view\.shift: must be a number from -100 to 100 \(you gave 1e\+308\)/],
  ['a shake amount is 1e308', s => { s.shake.windows[0].amount = 1e308; }, /^camera\.shake\.windows\[0\]\.amount: must be a number from 0 to 1000 \(you gave 1e\+308\)/],
  ['a shake frequency is 1e308', s => { s.shake.freq.x = 1e308; }, /^camera\.shake\.freq\.x: must be a number from -1000 to 1000 \(you gave 1e\+308\)/],
  ['an orbit angle is 1e308', s => { s.orbit.angle.amount = 1e308; }, /^camera\.orbit\.angle\.amount: must be a number from -1000 to 1000 \(you gave 1e\+308\)/],
  ['an orbit rate is 1e308', s => { s.orbit.angle.rate = 1e308; }, /^camera\.orbit\.angle\.rate: must be a number from -1000 to 1000 \(you gave 1e\+308\)/],
  ['an orbit radius base is 1e308', s => { s.orbit.radius.base = 1e308; }, /^camera\.orbit\.radius\.base: must be a number from -1000000 to 1000000 \(you gave 1e\+308\)/],
  ['an orbit height amount is 1e308', s => { s.orbit.height.amount = 1e308; }, /^camera\.orbit\.height\.amount: must be a number from -1000 to 1000 \(you gave 1e\+308\)/],
  ['an orbit target is 1e308', s => { s.orbit.target = [1e308, 0.3, 0]; }, /^camera\.orbit\.target\[0\]: must be a number from -1000000 to 1000000 \(you gave 1e\+308\)/],
];
for (const [name, mutate, want] of BOUNDS_BROKEN) {
  test(`plan refuses a number beyond its bound: ${name}, and names its path; the schema refuses it too`, () => {
    const s = clone(GOOD); mutate(s);
    assert.ok(check(camera.schema, s).length > 0, 'the schema refuses it');
    assert.throws(() => camera.plan(s, OPTS), err => { assert.match(err.message, want); return true; });
  });
}

test('the chameleon values sit well inside the bounds (so the bounds never change the shipped camera)', () => {
  const v = GOOD.view;
  assert.ok(v.height >= 0.01 * 10 && v.height <= 100 / 10 && Math.abs(v.shift) <= 100 / 10, 'view');
  assert.ok(GOOD.shake.windows.every(w => w.amount <= 1000 / 100) && Math.abs(GOOD.shake.freq.x) <= 1000 / 10, 'shake');
  const o = GOOD.orbit;
  assert.ok(Math.abs(o.angle.amount) <= 1000 / 100 && Math.abs(o.angle.rate) <= 1000 / 100, 'orbit angle');
  assert.ok(Math.abs(o.radius.base) <= 1e6 / 1000 && Math.abs(o.radius.grow) <= 1e6 / 1000, 'orbit radius');
});

// A bounded, seeded fuzz over the raw form, with the view, shake and orbit at their extremes (and beyond them). Whatever plan()
// accepts must draw a finite camera, projection and look-at point at dense times, including times past the end of the video.
test('bounded seeded fuzz (raw form): with the view, shake and orbit at their extremes, any plan() that returns OK draws a finite camera', async () => {
  const cal = require('../tools/calibrate-camera.cjs');
  const THREE = await cal.loadThree();
  const rng = cal.makeRng(777);
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const EXTREME = [0.02, 99, 0.3, 999, -999, 5e5, -5e5, 1.2, 0.14, 1e-320, 1e308, -1e308, Infinity, NaN, 1000.5, -0.01, 150, -150];
  let accepted = 0, refused = 0;
  for (let n = 0; n < 120; n++) {
    const s = clone(GOOD);
    if (rng() < 0.3) s.view = { height: pick(EXTREME), shift: pick(EXTREME) };
    if (rng() < 0.3) s.shake.windows.forEach(w => { w.amount = pick(EXTREME); });
    if (rng() < 0.3) s.shake.freq = { x: pick(EXTREME), y: pick(EXTREME) };
    if (rng() < 0.3) { s.orbit.angle = { amount: pick(EXTREME), rate: pick(EXTREME) }; }
    if (rng() < 0.3) { s.orbit.radius.base = pick(EXTREME); s.orbit.radius.grow = pick(EXTREME); }
    if (rng() < 0.3) { s.orbit.height = { base: pick(EXTREME), amount: pick(EXTREME), angle_scale: pick(EXTREME) }; }
    let p;
    try {
      p = camera.plan(s, OPTS);
    } catch (e) {
      assert.ok(e instanceof camera.CameraError, `a refusal is a CameraError (${e.message})`);
      assert.match(e.message, /^camera[.:(\[]/, `a refusal names the camera's path: ${e.message}`);
      refused++;
      continue;
    }
    accepted++;
    const cam = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
    const built = camera.build(THREE, cam, s, { words: SB.words, sets: SB.sets, W: 540, H: 960 });
    for (let k = 0; k <= 60; k++) {
      const T = built.update(p.end * 1.5 * k / 60);
      for (const v of [cam.position.x, cam.position.y, cam.position.z, T.x, T.y, T.z, cam.fov, ...cam.projectionMatrix.elements]) {
        assert.ok(Number.isFinite(v), `case ${n}: finite camera, look-at, field of view and projection (${v})`);
      }
    }
  }
  assert.ok(accepted >= 5 && refused >= 5, `the fuzz covers both outcomes (accepted ${accepted}, refused ${refused})`);
});

// ---- review round 3: every time is bounded (schema and plan() read the same bound); update(t) stays finite for any time ----

const TIME_MAX = 1000000;   // the schema's bound on a time (timeAnchor.time.maximum); the first test checks the schema holds it
test('the time bound is the schema\'s, and it is the same for the time anchor and the offset', () => {
  assert.equal(camera.schema.$defs.timeAnchor.properties.time.maximum, TIME_MAX);
  assert.equal(camera.schema.$defs.timeAnchor.properties.offset.maximum, TIME_MAX);
  assert.equal(camera.schema.$defs.wordAnchor.properties.offset.maximum, TIME_MAX);
});

test('the round-3 repro is refused with its path: keys at 0 and 1e306 s (the camera would overflow)', () => {
  const s = clone(GOOD); s.keys[1].at = { time: 1e306 }; s.keys = s.keys.slice(0, 2);
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.keys\[1\]\.at: the time resolves to 1e\+306 s, beyond the longest time the camera can use \(1000000 s\)/);
    return true;
  });
  assert.ok(check(camera.schema, s).length > 0, 'the schema refuses it too');
});

test('a time exactly at the bound passes, and one above it is refused (last key at 1e6 s, then 1000001 s)', () => {
  const ok = clone(GOOD); ok.keys[ok.keys.length - 1].at = { time: TIME_MAX };
  assert.doesNotThrow(() => camera.plan(ok, { words: SB.words, sets: SB.sets }));
  const bad = clone(GOOD); bad.keys[bad.keys.length - 1].at = { time: TIME_MAX + 1 };
  assert.throws(() => camera.plan(bad, { words: SB.words, sets: SB.sets }), err => {
    assert.match(err.message, /^camera\.keys\[31\]\.at: the time resolves to 1000001 s, beyond the longest time/);
    return true;
  });
});

test('an offset beyond its bound is refused with its path (a word anchor with offset 1e9)', () => {
  const s = clone(GOOD); s.keys[3].at = { word: SB.words[0].text, offset: 1e9 };
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.keys\[3\]\.at\.offset: must be a number from -1000000 to 1000000 \(you gave 1000000000\)/);
    return true;
  });
});

test('update(t) is finite for any time: 3.75e305, Infinity, -Infinity, 1e9, and past the end (the sines do not overflow)', async () => {
  const THREE = await loadThree();
  const s = clone(GOOD);
  s.shake.freq = { x: 1000, y: 1000 }; s.shake.windows.forEach(w => { w.amount = 1000; });
  const cam = makeCam(THREE, 540, 960);
  const built = camera.build(THREE, cam, s, { words: SB.words, sets: SB.sets, duration: SB.meta.duration, W: 540, H: 960 });
  for (const t of [3.75e305, Infinity, -Infinity, 1e9, -5, 0, 61.1, 1e6, 1e6 * 1.5]) {
    built.update(t);
    for (const v of [cam.position.x, cam.position.y, cam.position.z, cam.fov, ...cam.projectionMatrix.elements]) {
      assert.ok(Number.isFinite(v), `t=${t}: finite (${v})`);
    }
  }
  assert.throws(() => built.update(NaN), camera.CameraError, 'NaN is refused by name');
});

// A bounded seeded fuzz over the raw form with time edges (anchor times at the bound and past it). Whatever plan() accepts must draw
// a finite camera at dense times up to 1.5 times the end of the path.
test('bounded seeded fuzz (raw form): with times at the bound and past it, any plan() that returns OK draws a finite camera', async () => {
  const cal = require('../tools/calibrate-camera.cjs');
  const THREE = await cal.loadThree();
  const rng = cal.makeRng(991);
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const EDGE = [0, 30, 61.1, TIME_MAX - 0.001, TIME_MAX, TIME_MAX + 1, 1e306, Infinity, 1e-300];
  let accepted = 0, refused = 0;
  for (let n = 0; n < 100; n++) {
    const s = clone(GOOD);
    if (rng() < 0.4) s.keys[s.keys.length - 1].at = { time: pick(EDGE) };
    if (rng() < 0.4) s.keys[1].at = { time: pick(EDGE) };
    if (rng() < 0.4) s.shake.windows[0].fade_out.to = { time: pick(EDGE) };
    if (rng() < 0.4) s.orbit.from = { time: pick(EDGE) };
    if (rng() < 0.4) s.orbit.radius.to = { time: pick(EDGE) };
    if (rng() < 0.4) { s.shake.freq = { x: 1000, y: 1000 }; s.shake.windows.forEach(w => { w.amount = 1000; }); }
    let p;
    try {
      p = camera.plan(s, OPTS);
    } catch (e) {
      assert.ok(e instanceof camera.CameraError, `a refusal is a CameraError (${e.message})`);
      assert.match(e.message, /^camera[.:(\[]/, `a refusal names the camera's path: ${e.message}`);
      refused++;
      continue;
    }
    accepted++;
    const cam = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
    const built = camera.build(THREE, cam, s, { words: SB.words, sets: SB.sets, W: 540, H: 960 });
    for (let k = 0; k <= 60; k++) {
      const T = built.update(p.end * 1.5 * k / 60);
      for (const v of [cam.position.x, cam.position.y, cam.position.z, T.x, T.y, T.z, cam.fov, ...cam.projectionMatrix.elements]) {
        assert.ok(Number.isFinite(v), `case ${n}: finite camera, look-at, field of view and projection (${v})`);
      }
    }
  }
  assert.ok(accepted >= 3 && refused >= 3, `the fuzz covers both outcomes (accepted ${accepted}, refused ${refused})`);
});
