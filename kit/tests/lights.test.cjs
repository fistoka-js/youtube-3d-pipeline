// Lights (kit/template/engine/lights.js): its schema, its plan() checks, its anchors, its look list, and its numbers, checked
// against a copy of the old chameleon lights code (chameleon_legacy.js at commit 3c84fc8, the commit before the lights group: SC, applyLights, the physics tint,
// the rivals' flash and the finale rim) with the real three.js (kit/vendor/three.module.js), frame by frame, with Object.is.
// Run with: node --test tests/lights.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const lights = require('../template/engine/lights.js');
const tracks = require('../template/engine/tracks.js');
const colors = require('../template/engine/colors.js');
const math = require('../template/engine/math.js');
const { resolve } = require('../template/engine/anchors.js');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const REF = path.resolve(KIT, '..', 'render_test', 'index.html');
const LIGHTS_JS = path.join(KIT, 'template', 'engine', 'lights.js');
const LEGACY = path.join(KIT, 'template', 'scenes', 'chameleon_legacy.js');
const CORE = path.join(KIT, 'template', 'engine', 'core.js');
const SCHEMA_FILE = path.join(KIT, 'schema', 'storyboard-lights.schema.json');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const clone = o => JSON.parse(JSON.stringify(o));
// Every numeric literal in a piece of source: decimal (1, 1.5, .5, 1e-9) and hexadecimal (0xffffff).
const LITERAL_RE = /(?<![\w.])(0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\d+)(?![\w.])/g;
function literalsIn(text) { return [...text.matchAll(LITERAL_RE)].map(m => m[1]); }
// Removes // and /* */ comments (the look-scan reads code only). Strings in this module hold no "//".
function stripComments(src) { return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); }

// The reference numbers, copied from chameleon_legacy.js at commit 3c84fc8, the commit before the lights group. In that file the SC
// table is lines 81-92 (its ten rows are lines 82-91), and the physics, rivals and finale literals are in applyLights (lines 95-107).
// Do not edit: these are the reference. In this file, "HEAD" means commit 3c84fc8.
const HEAD_SC = [ // start, key colour, key I, rim colour, rim I, ambient I, background
  [0, 0xfff1d6, 2.2, 0x66aaff, 1.2, .55, 0x0b1a14],
  [3.22, 0xe6f0ff, 2.0, 0xff7a3a, 1.4, .50, 0x0a1020],
  [6.63, 0xfff4e0, 2.4, 0x4fd0ff, 1.5, .70, 0x08121a],
  [15.2, 0xbfe8ff, 1.0, 0x7a5cff, 1.3, .35, 0x050813],
  [22.27, 0x9fd8ff, 1.1, 0x35e0b0, 1.3, .35, 0x04101a],
  [28.68, 0xffd08a, 1.3, 0xff5a2a, 1.6, .35, 0x1a0a06],
  [38.7, 0xffffff, 1.6, 0x66ccff, 1.6, .35, 0x07060f],
  [45.47, 0xfff0d8, 2.0, 0xff8fb0, 1.5, .55, 0x10161c],
  [51.88, 0xb8c0c8, 1.2, 0x667788, .6, .30, 0x0a0c0f],
  [55.2, 0xfff6e8, 2.2, 0x66ddff, 2.0, .55, 0x070a12],
];

// The real three.js, copied to a .mjs file so Node loads it as a module (as the light-rays test does).
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-lights-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// A fresh scene with the same background and fog as core.js makes (its values are read by the lights, not checked here).
function makeScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1a14);
  scene.fog = new THREE.Fog(0x0b1a14, 24, 70);
  return scene;
}

// The old lights code, as it was at commit 3c84fc8 (chameleon_legacy.js), made for one scene. It uses the same three.js and the same
// colour and track modules as the new code, so any difference found is a difference in the lights themselves.
function legacyLights(THREE, scene) {
  const PI = Math.PI;
  const ambient = new THREE.AmbientLight(0xffffff, 0.5 * PI);
  const keyL = new THREE.PointLight(0xffffff, 2 * PI, 0, 0);
  const rimL = new THREE.PointLight(0x66aaff, 1.5 * PI, 0, 0);
  scene.add(ambient, keyL, rimL);
  const SC = HEAD_SC.map(r => ({ t: r[0], key: new THREE.Color(r[1]), ki: r[2], rim: new THREE.Color(r[3]), ri: r[4], amb: r[5], bg: new THREE.Color(r[6]) }));
  const LK = { key: new THREE.Color(), rim: new THREE.Color(), bg: new THREE.Color() };
  const RED = new THREE.Color(0xff2a2a);
  const tmpC = new THREE.Color();
  const { seg, lerp } = math;
  const wlColor = (s, c) => colors.wlColor(s, c);
  const sWL = t => tracks.value('wavelength', t);
  function applyLights(t, target) {
    let i = SC.length - 1; while (i > 0 && SC[i].t > t) i--;
    const c = SC[i], p = SC[Math.max(0, i - 1)], w = i === 0 ? 1 : seg(t, c.t, c.t + .9);
    LK.key.copy(p.key).lerp(c.key, w); LK.rim.copy(p.rim).lerp(c.rim, w); LK.bg.copy(p.bg).lerp(c.bg, w);
    let ki = lerp(p.ki, c.ki, w), ri = lerp(p.ri, c.ri, w), am = lerp(p.amb, c.amb, w);
    if (t > 15.2 && t < 45.5) {
      const k = seg(t, 15.2, 16) * (1 - seg(t, 44.8, 45.6));
      wlColor(sWL(t), tmpC); LK.rim.lerp(tmpC, .6 * k); LK.key.lerp(tmpC, .22 * k); LK.bg.lerp(tmpC.multiplyScalar(.09), k);
    }
    if (t > 49.3 && t < 50.8) {
      const k = seg(t, 49.3, 49.6) * (1 - seg(t, 50.3, 50.8)); LK.rim.lerp(RED, .8 * k); LK.bg.lerp(RED.clone().multiplyScalar(.12), k);
    }
    if (t > 55.2) { wlColor(.5 + .5 * Math.sin((t - 55.2) * .85 + 1), tmpC); LK.rim.lerp(tmpC, .5); }
    keyL.color.copy(LK.key); keyL.intensity = ki * PI;
    rimL.color.copy(LK.rim); rimL.intensity = ri * PI; ambient.intensity = am * PI;
    scene.background.copy(LK.bg); scene.fog.color.copy(LK.bg);
    keyL.position.set(target.x + 3, target.y + 4, target.z + 6);
    rimL.position.set(target.x - 4, target.y + 2.5, target.z - 4);
  }
  return { applyLights, ambient, keyL, rimL };
}

// The state of the lights as numbers, for an exact comparison.
function lightState(scene, L) {
  const c = o => [o.r, o.g, o.b];
  return {
    key: c(L.keyL.color), keyI: L.keyL.intensity, keyPos: [L.keyL.position.x, L.keyL.position.y, L.keyL.position.z],
    rim: c(L.rimL.color), rimI: L.rimL.intensity, rimPos: [L.rimL.position.x, L.rimL.position.y, L.rimL.position.z],
    ambI: L.ambient.intensity, bg: c(scene.background), fog: c(scene.fog.color),
  };
}
function sameState(a, b, where) {
  for (const k of Object.keys(a)) {
    const x = a[k], y = b[k];
    const xs = Array.isArray(x) ? x : [x], ys = Array.isArray(y) ? y : [y];
    xs.forEach((v, i) => assert.ok(Object.is(v, ys[i]), `${where}: ${k}${Array.isArray(x) ? `[${i}]` : ''} is ${ys[i]}, expected ${v} (Object.is)`));
  }
}

// The planned section and the chameleon storyboard's section, used by most tests.
const GOOD = SB.lights;
const planned = lights.plan(GOOD, SB.words);
tracks.defineAll(SB.tracks, SB.words);

// ---------------------------------------------------------------------------------------------------------------------------

test('the module is in place: a plain script with a plan, a build, a schema and a LOOK table', () => {
  assert.equal(typeof lights.plan, 'function');
  assert.equal(typeof lights.build, 'function');
  assert.equal(typeof lights.schema, 'object');
  assert.deepEqual(Object.keys(lights.LOOK).sort(), ['finaleMid', 'finaleSwing', 'fogDefault', 'intensityScale', 'keyOffset', 'pointDecay', 'pointDistance', 'rimOffset', 'start'].sort());
});

test('kit/schema/storyboard-lights.schema.json is the same object as the module schema', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8')), lights.schema);
});

test('the chameleon lights section passes the schema, plan() and the storyboard checker', () => {
  assert.deepEqual(check(lights.schema, GOOD), [], 'the schema accepts the chameleon section');
  assert.deepEqual(validateStoryboard(SB), [], 'the storyboard checker accepts the chameleon storyboard');
  assert.equal(planned.moods.length, 10, 'ten moods');
  assert.equal(planned.blend, 0.9);
  assert.ok(planned.physics && planned.rivals && planned.finale, 'all three effects are planned');
});

test('the storyboard checker requires a lights section, and names the problem', () => {
  const sb = clone(SB); delete sb.lights;
  assert.ok(validateStoryboard(sb).includes('lights: missing (the scene needs a "lights" section with "blend" and "moods"; see kit/README.md, "Lights")'));
  const bad = clone(SB); bad.lights.moods[2].background = '#zz0000';
  assert.ok(validateStoryboard(bad).some(p => /^lights\.moods\[2\]\.background: "#zz0000" is not a colour/.test(p)), validateStoryboard(bad).join(' | '));
  const noWords = clone(SB); noWords.words = 'nope';
  assert.ok(validateStoryboard(noWords).some(p => /^lights: not checked, because "words" is not a list/.test(p)));
});

// Every anchor in the section, with its legacy number (the HEAD literal). Each must resolve to exactly that number (Object.is).
const LEGACY_TIMES = {
  'moods[0].at': 0, 'moods[1].at': 3.22, 'moods[2].at': 6.63, 'moods[3].at': 15.2, 'moods[4].at': 22.27, 'moods[5].at': 28.68,
  'moods[6].at': 38.7, 'moods[7].at': 45.47, 'moods[8].at': 51.88, 'moods[9].at': 55.2,
  'physics.window.from': 15.2, 'physics.window.to': 45.5, 'physics.fade_in.from': 15.2, 'physics.fade_in.to': 16,
  'physics.fade_out.from': 44.8, 'physics.fade_out.to': 45.6,
  'rivals.window.from': 49.3, 'rivals.window.to': 50.8, 'rivals.fade_in.from': 49.3, 'rivals.fade_in.to': 49.6,
  'rivals.fade_out.from': 50.3, 'rivals.fade_out.to': 50.8, 'finale.from': 55.2,
};
function anchorList(sec) {
  const out = [];
  sec.moods.forEach((m, i) => out.push([`moods[${i}].at`, m.at]));
  for (const [name, win] of [['physics', sec.physics], ['rivals', sec.rivals]]) {
    if (!win) continue;
    out.push([`${name}.window.from`, win.window.from], [`${name}.window.to`, win.window.to]);
    out.push([`${name}.fade_in.from`, win.fade_in.from], [`${name}.fade_in.to`, win.fade_in.to]);
    out.push([`${name}.fade_out.from`, win.fade_out.from], [`${name}.fade_out.to`, win.fade_out.to]);
  }
  if (sec.finale) out.push(['finale.from', sec.finale.from]);
  return out;
}

test('every anchor of the chameleon section resolves to the HEAD time (Object.is), and the word/time counts are as the report says', () => {
  const list = anchorList(GOOD);
  assert.equal(list.length, 23, 'anchors in the section');
  let words = 0, times = 0;
  for (const [where, a] of list) {
    assert.ok(Object.is(resolve(a, SB.words), LEGACY_TIMES[where]), `${where}: ${resolve(a, SB.words)} is not ${LEGACY_TIMES[where]}`);
    if ('word' in a) words++; else times++;
  }
  assert.equal(words, 22, 'word anchors');
  assert.equal(times, 1, 'plain time anchors (the mood at 0 s: no caption word starts or ends within 0.3 s of it)');
  assert.deepEqual(GOOD.moods[0].at, { time: 0 });
});

test('the numbers of the section are the HEAD numbers: the mood table, the three effects and the blend', () => {
  assert.equal(GOOD.blend, 0.9);
  HEAD_SC.forEach((r, i) => {
    const m = GOOD.moods[i];
    assert.equal(m.key.colour, '#' + r[1].toString(16).padStart(6, '0'));
    assert.equal(m.key.intensity, r[2]);
    assert.equal(m.rim.colour, '#' + r[3].toString(16).padStart(6, '0'));
    assert.equal(m.rim.intensity, r[4]);
    assert.equal(m.ambient, r[5]);
    assert.equal(m.background, '#' + r[6].toString(16).padStart(6, '0'));
  });
  assert.deepEqual([GOOD.physics.track, GOOD.physics.rim_mix, GOOD.physics.key_mix, GOOD.physics.background_dim], ['wavelength', 0.6, 0.22, 0.09]);
  assert.deepEqual([GOOD.rivals.colour, GOOD.rivals.rim_mix, GOOD.rivals.background_dim], ['#ff2a2a', 0.8, 0.12]);
  assert.deepEqual([GOOD.finale.rim_mix, GOOD.finale.colour_speed, GOOD.finale.colour_phase], [0.5, 0.85, 1]);
});

// ---- plan() is at least as strict as the schema: every value the schema refuses, plan refuses too ------------------------

const BROKEN = [
  ['blend zero', s => { s.blend = 0; }, /^lights\.blend: must be a number above 0/],
  ['blend text', s => { s.blend = '0.9'; }, /^lights\.blend: must be a number \(you gave "0\.9"\)/],
  ['blend missing', s => { delete s.blend; }, /^lights: missing "blend"/],
  ['moods empty', s => { s.moods = []; }, /^lights\.moods: must be a list with at least one mood/],
  ['mood field unknown', s => { s.moods[1].extra = 1; }, /^lights\.moods\[1\]: unknown field "extra"/],
  ['mood background missing', s => { delete s.moods[2].background; }, /^lights\.moods\[2\]: missing "background"/],
  ['key colour as a number', s => { s.moods[0].key.colour = 0xfff1d6; }, /^lights\.moods\[0\]\.key\.colour: must be a colour written as text/],
  ['rim colour as a number', s => { s.moods[0].rim.colour = 0x66aaff; }, /^lights\.moods\[0\]\.rim\.colour: must be a colour written as text/],
  ['background as a number', s => { s.moods[4].background = 0x04101a; }, /^lights\.moods\[4\]\.background: must be a colour written as text/],
  ['colour not a colour', s => { s.moods[1].key.colour = '#zzz'; }, /^lights\.moods\[1\]\.key\.colour: "#zzz" is not a colour/],
  ['colour name not in the table', s => { s.moods[1].key.colour = 'chartreuse'; }, /^lights\.moods\[1\]\.key\.colour: /],
  ['intensity negative', s => { s.moods[3].key.intensity = -1; }, /^lights\.moods\[3\]\.key\.intensity: must be a number of 0 or more/],
  ['ambient text', s => { s.moods[3].ambient = 'loud'; }, /^lights\.moods\[3\]\.ambient: must be a number \(you gave "loud"\)/],
  ['mood time negative', s => { s.moods[0].at = { time: -1 }; }, /^lights\.moods\[0\]\.at: anchor/],
  ['mood anchor word unknown', s => { s.moods[1].at = { word: 'zebra' }; }, /^lights\.moods\[1\]\.at: anchor .*no caption word matches "zebra"/],
  ['mood anchor before the start', s => { s.moods[0].at = { word: 'What', offset: -0.5 }; }, /^lights\.moods\[0\]\.at: anchor .*before the start of the video/],
  ['moods out of order', s => { [s.moods[2], s.moods[3]] = [s.moods[3], s.moods[2]]; }, /^lights\.moods\[3\]\.at: time 6\.63 is not after the mood before it \(15\.2\)/],
  ['physics track empty', s => { s.physics.track = ' '; }, /^lights\.physics\.track: must be the name of a number track/],
  ['physics track missing', s => { delete s.physics.track; }, /^lights\.physics: missing "track"/],
  ['physics rim_mix above 1', s => { s.physics.rim_mix = 1.5; }, /^lights\.physics\.rim_mix: must be a number from 0 to 1/],
  ['physics key_mix negative', s => { s.physics.key_mix = -0.2; }, /^lights\.physics\.key_mix: must be a number from 0 to 1/],
  ['physics window reversed', s => { s.physics.window = { from: s.physics.window.to, to: s.physics.window.from }; }, /^lights\.physics\.window: "from" \(45\.5 s\) must be before "to" \(15\.2 s\)/],
  ['physics fade_in missing', s => { delete s.physics.fade_in; }, /^lights\.physics: missing "fade_in"/],
  ['physics unknown field', s => { s.physics.speed = 2; }, /^lights\.physics: unknown field "speed"/],
  ['rivals colour as a number', s => { s.rivals.colour = 0xff2a2a; }, /^lights\.rivals\.colour: must be a colour written as text/],
  ['rivals background_dim below 0', s => { s.rivals.background_dim = -0.1; }, /^lights\.rivals\.background_dim: must be a number from 0 to 1/],
  ['rivals fade_out reversed', s => { s.rivals.fade_out = { from: { time: 50.8 }, to: { time: 50.3 } }; }, /^lights\.rivals\.fade_out: "from" \(50\.8 s\) must be before "to" \(50\.3 s\)/],
  ['finale colour_speed as text', s => { s.finale.colour_speed = 'fast'; }, /^lights\.finale\.colour_speed: must be a number/],
  ['finale from not an anchor', s => { s.finale.from = 55.2; }, /^lights\.finale\.from: an anchor must be an object/],
  ['root field unknown', s => { s.extra = {}; }, /^lights: unknown field "extra"/],
  ['fog as text', s => { s.fog = 'off'; }, /^lights\.fog: must be false \(no fog\) or an object with "near" and "far" \(you gave "off"\)/],
  ['fog true', s => { s.fog = true; }, /^lights\.fog: must be false \(no fog\) or an object with "near" and "far" \(you gave true\)/],
  ['fog unknown field', s => { s.fog = { near: 1, far: 5, colour: 'red' }; }, /^lights\.fog: unknown field "colour"/],
  ['fog far missing', s => { s.fog = { near: 24 }; }, /^lights\.fog: missing "far"/],
  ['fog near as text', s => { s.fog = { near: '24', far: 70 }; }, /^lights\.fog\.near: must be a number \(you gave "24"\)/],
  ['fog near negative', s => { s.fog = { near: -1, far: 70 }; }, /^lights\.fog\.near: must be a number of 0 or more/],
  ['fog far zero', s => { s.fog = { near: 0, far: 0 }; }, /^lights\.fog\.far: must be a number above 0/],
  ['fog near not below far', s => { s.fog = { near: 70, far: 24 }; }, /^lights\.fog: "near" \(70\) must be less than "far" \(24\)/],
];
// Values that plan() refuses but the JSON schema cannot say (a letters-only colour name that is not in the table, a word that is
// not in the captions, an anchor before the start, moods out of order, a text of spaces, a reversed window). The schema accepts these.
const PLAN_ONLY = new Set(['colour name not in the table', 'mood anchor word unknown', 'mood anchor before the start', 'moods out of order',
  'physics track empty', 'physics window reversed', 'rivals fade_out reversed', 'fog near not below far']);
for (const [name, edit, msg] of BROKEN) {
  test(`plan refuses a bad lights section: ${name}, and names its path`, () => {
    const s = clone(GOOD); edit(s);
    assert.throws(() => lights.plan(s, SB.words), err => {
      assert.match(err.message, msg);
      return true;
    });
    if (!PLAN_ONLY.has(name)) assert.ok(check(lights.schema, s).length > 0, `the schema refuses it too (${name})`);
  });
}

test('plan refuses everything the schema refuses: a planted set of broken values, each one checked', () => {
  // The schema refuses these; plan must refuse them too. (The reverse is allowed: plan also checks what a schema cannot.)
  const schemaRefused = [
    s => { s.blend = -1; }, s => { s.moods[0].rim.intensity = -2; }, s => { s.moods[0].ambient = -1; },
    s => { s.physics.rim_mix = 2; }, s => { s.rivals.rim_mix = -1; }, s => { s.finale.colour_phase = 'x'; },
    s => { s.moods[5].at = { time: -4 }; }, s => { s.moods[5].at = { time: 4, edge: 'start' }; }, s => { s.moods[5].at = { word: 'x', occ: 0 }; },
  ];
  for (const edit of schemaRefused) {
    const s = clone(GOOD); edit(s);
    assert.ok(check(lights.schema, s).length > 0, 'the schema refuses it: ' + JSON.stringify(s).slice(0, 60));
    assert.throws(() => lights.plan(s, SB.words));
  }
});

test('a non-finite number is named in the error as itself (Infinity, -Infinity, NaN), not as null', () => {
  // JSON.stringify turns Infinity and NaN into null, so the message must write them out. (clone() is not used here: it would lose them.)
  const cases = [
    [s => { s.blend = Infinity; }, 'lights.blend: must be a number (you gave Infinity)'],
    [s => { s.blend = -Infinity; }, 'lights.blend: must be a number (you gave -Infinity)'],
    [s => { s.moods[0].key.intensity = NaN; }, 'lights.moods[0].key.intensity: must be a number (you gave NaN)'],
    [s => { s.moods[0].key.colour = Infinity; }, 'lights.moods[0].key.colour: must be a colour written as text (for example "#fff1d6"), not Infinity'],
  ];
  for (const [edit, want] of cases) {
    const s = clone(GOOD); edit(s);
    assert.throws(() => lights.plan(s, SB.words), err => {
      assert.equal(err.message, want);
      assert.ok(!/null/.test(err.message), 'the message does not say null');
      return true;
    });
  }
});

test('plan accepts the optional effects being left out (a plain set of moods)', () => {
  const s = { blend: 0.5, moods: [{ at: { time: 0 }, key: { colour: 'white', intensity: 1 }, rim: { colour: '#abc', intensity: 0 }, ambient: 0, background: 'black' }] };
  const p = lights.plan(s, SB.words);
  assert.equal(p.physics, null); assert.equal(p.rivals, null); assert.equal(p.finale, null);
  assert.equal(p.moods[0].key.colour, 0xffffff);
  assert.equal(p.moods[0].rim.colour, 0xaabbcc);
  assert.deepEqual(check(lights.schema, s), []);
});

// ---- build(): the lights, their order in the scene, and the errors --------------------------------------------------------

test('build() refuses a physics track that is not defined, and names it (before it makes anything)', () => {
  const s = clone(GOOD); s.physics.track = 'no-such-track-for-lights-test';
  assert.throws(() => lights.build({}, {}, s, SB.words), err => {
    assert.match(err.message, /^lights\.physics\.track: no number track named "no-such-track-for-lights-test" is defined/);
    assert.match(err.message, /Add it to the storyboard's "tracks" section/);
    return true;
  });
});

test('build() adds the ambient, key and rim lights to the scene first, in that order (as the page did)', async () => {
  const THREE = await loadThree();
  const scene = makeScene(THREE);
  lights.build(THREE, scene, GOOD, SB.words);
  assert.equal(scene.children.length, 3);
  assert.ok(scene.children[0].isAmbientLight, 'first: the ambient light');
  assert.ok(scene.children[1].isPointLight && scene.children[2].isPointLight, 'then the key and the rim point lights');
  assert.equal(scene.children[1].color.getHex(), 0xffffff, 'the key light starts white, as the page did');
  assert.equal(scene.children[2].color.getHex(), 0x66aaff, 'the rim light starts blue, as the page did');
});

test('the lights, background and fog equal the HEAD lights at every frame: 0 to 61.1 s every 0.01 s, and around every edge (Object.is)', async () => {
  const THREE = await loadThree();
  const sNew = makeScene(THREE), newL = lights.build(THREE, sNew, GOOD, SB.words);
  const sOld = makeScene(THREE), oldL = legacyLights(THREE, sOld);
  // Times: a grid every 0.01 s from 0 to 61.1, every mood time, every ramp and window edge (and 1e-9 either side of each).
  const edges = [];
  for (const [, a] of anchorList(GOOD)) edges.push(resolve(a, SB.words));
  edges.push(GOOD.moods[0].at.time, 45.6 + 0.9, 55.2 + 0.9, 15.2 + 0.9, 49.6, 50.8, 16, 61.1);
  const times = [];
  for (let i = 0; i <= 6110; i++) times.push(i / 100);
  for (const e of edges) times.push(e, e - 1e-9, e + 1e-9, e - 0.001, e + 0.001);
  for (const e of [0, 3.22, 6.63, 15.2, 22.27, 28.68, 38.7, 45.47, 51.88, 55.2]) times.push(e + 0.9, e + 0.9 - 1e-9, e + 0.9 + 1e-9);
  let frames = 0;
  for (const t of times) {
    if (t < 0 || t > 61.1) continue;
    const target = new THREE.Vector3(Math.sin(t * 0.7) * 2, 1.2 + Math.cos(t) * 0.5, -3 + t * 0.05);
    newL.update(t, target);
    oldL.applyLights(t, target);
    sameState(lightState(sNew, { keyL: newL.lights.key, rimL: newL.lights.rim, ambient: newL.lights.ambient }),
      lightState(sOld, oldL), `t=${t}`);
    frames++;
  }
  assert.ok(frames > 6000, `frames compared: ${frames}`);
  console.log(`lights: ${frames} frames compared with the HEAD lights, all equal (Object.is)`);
});

test('a frame is the same whatever was drawn before it (the lights are a pure function of t and the target)', async () => {
  const THREE = await loadThree();
  const sc = makeScene(THREE), L = lights.build(THREE, sc, GOOD, SB.words);
  const target = new THREE.Vector3(0.3, 0.4, 0.5);
  const probe = lightState(sc, { keyL: L.lights.key, rimL: L.lights.rim, ambient: L.lights.ambient });
  L.update(20.1, target); L.update(3, target); L.update(47.5, target); L.update(56, target);
  L.update(20.1, target);
  const again = lightState(sc, { keyL: L.lights.key, rimL: L.lights.rim, ambient: L.lights.ambient });
  L.update(12, target);
  L.update(20.1, target);
  sameState(lightState(sc, { keyL: L.lights.key, rimL: L.lights.rim, ambient: L.lights.ambient }), again, 'after other frames');
  assert.notDeepEqual(probe.key, again.key, 'the probe frame differs from an earlier one, so the test is not trivial');
});

test('a section with only moods builds and updates (no effects)', async () => {
  const THREE = await loadThree();
  const sc = makeScene(THREE);
  const s = { blend: 0.5, moods: [{ at: { time: 0 }, key: { colour: '#ffffff', intensity: 1 }, rim: { colour: '#000000', intensity: 0 }, ambient: 0.25, background: '#101010' }] };
  const L = lights.build(THREE, sc, s, SB.words);
  L.update(30, new THREE.Vector3());
  assert.equal(L.lights.ambient.intensity, 0.25 * Math.PI);
  assert.equal(L.lights.key.intensity, 1 * Math.PI);
});

// ---- the internal look -------------------------------------------------------------------------------------------------

test('internal look: every number in lights.js code is in LOOK, or is 0 or 1 (the schema and the colour pattern are left out)', () => {
  let code = stripComments(fs.readFileSync(LIGHTS_JS, 'utf8'));
  code = code.replace(/const LOOK = \{[\s\S]*?\n  \};/, '')
    .replace(/const schema = \{[\s\S]*?\n  \};/, '')
    .replace(/const COLOUR_RE = .*;/, '');
  const lits = literalsIn(code);
  assert.deepEqual([...new Set(lits)].filter(x => x !== '0' && x !== '1'), [], 'literals other than 0 and 1 in code');
  // The LOOK numbers: each key is used, so none is left over.
  for (const k of Object.keys(lights.LOOK)) {
    if (k === 'start') {
      for (const s of Object.keys(lights.LOOK.start)) assert.match(code, new RegExp(`LOOK\\.start\\.${s}\\b`), `LOOK.start.${s} is used`);
    } else {
      assert.match(code, new RegExp(`LOOK\\.${k}\\b`), `LOOK.${k} is used`);
    }
  }
});

test('the storyboard holds every per-video number: the template lights code has no mood colour, no HEAD literal and no time', () => {
  const code = stripComments(fs.readFileSync(LIGHTS_JS, 'utf8'));
  // (0x66aaff is not in this list: it is the rim light's starting colour in LOOK.start, the reference's own constructor value,
  // overwritten on the first frame. The mood colours and times are what must not be copied.)
  for (const bad of ['0xfff1d6', '0xff2a2a', '0x0b1a14', '15.2', '45.5', '49.3', '50.8', '55.2', '0.9', '61.03', '61.1']) {
    assert.ok(!code.includes(bad), `lights.js must not contain ${bad}`);
  }
});

// ---- the page wiring: core.js and the legacy scene ---------------------------------------------------------------------

test('the legacy scene has no lights code left (stage 2, camera group: it keeps the stars only, and core.js sets the lights)', () => {
  const src = fs.readFileSync(LEGACY, 'utf8');
  for (const gone of ['function applyLights', 'const SC = [', 'const RED', 'const tmpC', 'function sWL', 'PI = Math.PI',
    'new THREE.AmbientLight', 'new THREE.PointLight', 'scene.add(ambient', "'wavelength'", 'wlColor']) {
    assert.ok(!src.includes(gone), `chameleon_legacy.js must not contain "${gone}"`);
  }
  assert.doesNotMatch(src, /env\.lights|lights\.update/, 'the legacy scene does not set the lights; core.js does');
  assert.match(src, /p\[i \* 3\] = -15 \+ hash\(i\) \* \(env\.sets\.P \+ 45\);/, 'the stars still read the set P offset');
});

test('core.js builds the lights from the storyboard before the legacy scene, inside its own try, and sets them each frame from the camera target', () => {
  const core = fs.readFileSync(CORE, 'utf8');
  const build = core.indexOf('K.lights.build(THREE, scene, D.sb.lights, D.sb.words)');
  const legacy = core.indexOf('K.scenes.chameleon(THREE, { scene, sprites, sets, stars: D.STARS });');
  assert.ok(build > 0 && legacy > build, 'the lights are built before the legacy scene');
  assert.match(core, /lights\.update\(t, camera\.update\(t\)\);/, 'core.js sets the lights each frame, from the camera\'s target');
  assert.ok(core.slice(0, build).lastIndexOf('try {') > core.slice(0, build).lastIndexOf('}'), 'the lights build sits in a try block');
  assert.match(core.slice(build, build + 400), /showMsg\('<b>Storyboard lights are invalid\.<\/b><br>' \+ reason\);/);
  assert.ok(core.indexOf('K.tracks.defineAll(') < build, 'the tracks are defined before the lights (the physics track is checked)');
});

test('index.html loads engine/lights.js before the scenes, after the colours module it uses', () => {
  const html = fs.readFileSync(path.join(KIT, 'template', 'index.html'), 'utf8');
  const at = s => html.indexOf(`<script src="${s}"></script>`);
  assert.ok(at('engine/lights.js') > at('engine/colors.js'), 'after colors.js');
  assert.ok(at('engine/lights.js') < at('scenes/chameleon_legacy.js'), 'before the legacy scene');
});

test('the renderer settings in core.js are the reference page\'s (tone mapping, exposure, fog, pixel ratio, background), and no shadow or colour-space setting is made', () => {
  const core = fs.readFileSync(CORE, 'utf8');
  const ref = fs.readFileSync(REF, 'utf8');
  const lines = [
    'renderer.toneMapping = THREE.ACESFilmicToneMapping;',
    'renderer.toneMappingExposure = .78;',
    'renderer.setPixelRatio(1);',
    'scene.background = new THREE.Color(0x0b1a14);',
    'const cam = new THREE.PerspectiveCamera(54, W / H, 0.1, 300);',
  ];
  for (const l of lines) {
    assert.ok(core.includes(l), `core.js has: ${l}`);
    assert.ok(ref.includes(l), `the reference page has: ${l}`);
  }
  // The fog is no longer made by core.js: the lights make it, with the storyboard's "fog" (default 24 to 70, see the fog tests below).
  assert.ok(ref.includes('scene.fog = new THREE.Fog(0x0b1a14, 24, 70);'), 'the reference page has the fog 24 to 70');
  assert.ok(!core.includes('new THREE.Fog'), 'core.js does not make the fog (engine/lights.js does)');
  for (const word of ['shadowMap', 'outputColorSpace', 'physicallyCorrectLights', 'useLegacyLights']) {
    assert.ok(!core.includes(word) && !ref.includes(word) && !fs.readFileSync(LIGHTS_JS, 'utf8').includes(word), `${word} is not set anywhere (three.js default)`);
  }
});

test('the schema for the lights section is listed in the README catalogue, and the lights module is in the test list', () => {
  const readme = fs.readFileSync(path.join(KIT, 'README.md'), 'utf8');
  assert.match(readme, /storyboard-lights\.schema\.json/);
  const pkg = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.test, /tests\/lights\.test\.cjs/);
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(lights.schema, GOOD, { knownWord: SB.words[0].text, rootName: 'lights' });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => lights.plan(p, SB.words), cases, 'lights'), []);
});

test('a colour written as a number is refused, naming the field (the key, rim and background colours, and the rivals colour)', () => {
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const withAt = (path, value) => {
    const p = clone(GOOD);
    let h = p;
    for (const k of path.slice(0, -1)) h = h[k];
    h[path[path.length - 1]] = value;
    return p;
  };
  for (const path of [['moods', 0, 'key', 'colour'], ['moods', 0, 'rim', 'colour'], ['moods', 0, 'background'], ['rivals', 'colour']]) {
    const where = 'lights.' + path.map(k => (typeof k === 'number' ? `[${k}]` : `.${k}`)).join('').slice(1);
    const p = withAt(path, 0x20242c);
    assert.ok(check(lights.schema, p).length > 0, `the schema refuses a numeric ${where}`);
    assert.throws(() => lights.plan(p, SB.words), new RegExp(`${escRe(where)}: must be a colour written as text`), where);
  }
});

// ---- the fog (the optional "fog" field: false, or { near, far }; left out = 24 to 70, the reference page's values) ------------

// A scene with the background only (no fog), so the tests see what build() makes.
function bareScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1a14);
  return scene;
}

test('fog left out: build() makes the reference fog, 24 to 70, in the first mood\'s colour (before any frame)', async () => {
  const THREE = await loadThree();
  const sc = bareScene(THREE);
  lights.build(THREE, sc, GOOD, SB.words);
  assert.ok(sc.fog && sc.fog.isFog, 'a linear fog is set');
  assert.equal(sc.fog.near, 24);
  assert.equal(sc.fog.far, 70);
  assert.equal(sc.fog.color.getHex(), 0x0b1a14, 'the first mood\'s background colour');
  assert.deepEqual(planned.fog, { near: 24, far: 70 }, 'plan() gives the default distances');
});

test('fog false: no fog is set, and every frame still updates the lights and the background', async () => {
  const THREE = await loadThree();
  const s = clone(GOOD); s.fog = false;
  const sc = bareScene(THREE);
  const L = lights.build(THREE, sc, s, SB.words);
  assert.equal(sc.fog, null, 'the scene has no fog');
  assert.equal(lights.plan(s, SB.words).fog, null);
  const target = new THREE.Vector3(0.3, 0.4, 0.5);
  for (const t of [0, 3.3, 20.1, 46, 56, 61]) L.update(t, target);
  const ref = makeScene(THREE), oldL = legacyLights(THREE, ref);
  oldL.applyLights(61, target);
  assert.equal(sc.background.getHex(), ref.background.getHex(), 'the background at 61 s is the reference\'s');
});

test('fog range from the storyboard: the fog takes near and far, and its colour is the background colour at every frame', async () => {
  const THREE = await loadThree();
  const s = clone(GOOD); s.fog = { near: 10, far: 40.5 };
  const sc = bareScene(THREE);
  const L = lights.build(THREE, sc, s, SB.words);
  assert.equal(sc.fog.near, 10);
  assert.equal(sc.fog.far, 40.5);
  const target = new THREE.Vector3(0.1, 0.2, 0.3);
  for (const t of [0, 1.7, 15.3, 30, 44.9, 52, 60]) {
    L.update(t, target);
    assert.ok(Object.is(sc.fog.color.r, sc.background.r) && Object.is(sc.fog.color.g, sc.background.g) &&
      Object.is(sc.fog.color.b, sc.background.b), `t=${t}: fog colour equals the background (Object.is)`);
  }
  assert.equal(sc.fog.near, 10, 'the range does not change with time');
});

test('a storyboard fog of 24 to 70 gives the same fog and colours as the default (the chameleon\'s values)', async () => {
  const THREE = await loadThree();
  const s = clone(GOOD); s.fog = { near: 24, far: 70 };
  const explicit = bareScene(THREE), dflt = bareScene(THREE);
  const LA = lights.build(THREE, explicit, s, SB.words), LD = lights.build(THREE, dflt, GOOD, SB.words);
  const target = new THREE.Vector3(0.2, 0.3, 0.4);
  for (const t of [0, 9.5, 33, 58]) {
    LA.update(t, target); LD.update(t, target);
    assert.equal(explicit.fog.near, dflt.fog.near); assert.equal(explicit.fog.far, dflt.fog.far);
    assert.ok(Object.is(explicit.fog.color.getHex(), dflt.fog.color.getHex()), `t=${t}`);
  }
});

test('the schema accepts fog false and a { near, far } object, and the chameleon section still has no fog key', () => {
  const s = clone(GOOD);
  s.fog = false; assert.deepEqual(check(lights.schema, s), []);
  s.fog = { near: 5, far: 9 }; assert.deepEqual(check(lights.schema, s), []);
  assert.equal('fog' in GOOD, false, 'the chameleon storyboard leaves fog out (so the default applies)');
});

test('plan refuses every fog value the schema refuses (a battery made from the schema, with fog set)', () => {
  const withFog = clone(GOOD); withFog.fog = { near: 24, far: 70 };
  const { cases } = schemaBattery(lights.schema, withFog, { knownWord: SB.words[0].text, rootName: 'lights' });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => lights.plan(p, SB.words), cases, 'lights'), []);
});

test('first frame: the page sets the lights (and so the background and fog) before it draws, and the start colour is the chameleon\'s', () => {
  const core = fs.readFileSync(CORE, 'utf8');
  const update = core.indexOf('lights.update(t, camera.update(t));');
  const render = core.indexOf('renderer.render(scene, cam);');
  assert.ok(update > 0 && render > update, 'in draw(), the lights are set before the frame is rendered');
  assert.ok(core.indexOf('draw(0);') > core.indexOf('function draw(t)'), 'the first frame is drawn through draw()');
  assert.match(core, /scene\.background = new THREE\.Color\(0x0b1a14\);/, 'the start background is the chameleon\'s colour');
  assert.equal(GOOD.moods[0].background, '#0b1a14', 'the chameleon\'s first mood sets the same colour, so the start colour is never shown');
});
