// The chameleon wavelength track (group G). The storyboard's "tracks.wavelength" is built through the engine path
// (plan + defineAll, as engine/core.js does) and compared, with Object.is, against a copy of the HEAD literal
// (commit eeb4183, template/scenes/chameleon_legacy.js: WAVE_KEYS and its tail), evaluated through the same tracks module.
// Covers: every key's anchor resolves to the HEAD time and value exactly; the number of word and time anchors; more than
// 2,000 times in [0, 61.03] plus every key time +-1e-9 and +-0.001 and the tail after the last key; the old definition is gone
// from the template; the engine defines the tracks before any scene is built.
// No browser needed. Run with: node --test tests/wavelength-track.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const T = require('../template/engine/tracks.js');
const { loadStoryboard } = require('../tools/storyboard.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;

// The HEAD literal, copied from eeb4183 (WAVE_KEYS, 18 keys, all with the default ease). Do not edit: it is the reference.
const HEAD_WAVE_KEYS = [
  { at: { time: 15.36 }, v: .1 }, { at: { time: 22.495 }, v: .1 }, { at: { time: 26.537 }, v: .12 },
  { at: { time: 27.375 }, v: .06 }, { at: { time: 28.461 }, v: .3 }, { at: { time: 30.153 }, v: .3 },
  { at: { time: 33.09 }, v: .3 }, { at: { time: 34.84 }, v: .46 }, { at: { time: 36.168 }, v: .5 },
  { at: { time: 36.965 }, v: .55 }, { at: { time: 37.215 }, v: .56 }, { at: { time: 37.83 }, v: .78 },
  { at: { time: 38.405 }, v: 1.0 }, { at: { time: 39.43 }, v: .6 }, { at: { time: 40.4 }, v: .25 },
  { at: { time: 41.21 }, v: .7 }, { at: { time: 42.2 }, v: .4 }, { at: { time: 42.505 }, v: .9 },
];
const HEAD_TAIL = { kind: 'cos', base: .5, amp: .4, rate: 1.4 };
const HEAD_LAST_KEY = 42.505;
const DURATION = 61.03;

// The HEAD track, compiled by the same module (no registry, so it cannot clash with the storyboard's track).
const headTrack = T.compile('head-wavelength', HEAD_WAVE_KEYS, { where: 'HEAD copy', tail: HEAD_TAIL });

// The storyboard track, built the way the page builds it: plan() checks the section, defineAll() defines it.
const planned = T.plan(SB.tracks, SB.words);
T.defineAll(SB.tracks, SB.words);

// Times to check: a regular grid over [0, 61.03] (2,001 points), and at every HEAD key time its neighbours at
// -1e-9, +1e-9, -0.001 and +0.001, plus points in the tail after the last key.
function sampleTimes() {
  const out = [];
  for (let i = 0; i <= 2000; i++) out.push(i * DURATION / 2000);
  for (const k of HEAD_WAVE_KEYS) {
    const t = k.at.time;
    out.push(t, t - 1e-9, t + 1e-9, t - 0.001, t + 0.001);
  }
  for (const t of [42.5, 42.506, 42.6, 44.25, 47.1, 50, 55.5, 58.75, 60.9, DURATION]) out.push(t);
  return out.filter(t => t >= 0 && t <= DURATION);
}

test('every key of the storyboard track is the HEAD key: same value, and the anchor resolves to the HEAD time (Object.is)', () => {
  const keys = planned[0].keys;
  assert.equal(planned[0].name, 'wavelength');
  assert.equal(keys.length, HEAD_WAVE_KEYS.length, 'the number of keys');
  HEAD_WAVE_KEYS.forEach((head, i) => {
    assert.ok(Object.is(keys[i].t, head.at.time), `key ${i}: time ${keys[i].t} is not the HEAD time ${head.at.time}`);
    assert.ok(Object.is(keys[i].v, head.v), `key ${i}: value ${keys[i].v} is not the HEAD value ${head.v}`);
    assert.equal(keys[i].ease, 'smooth', `key ${i}: the HEAD keys use the default ease, smooth`);
  });
  assert.deepEqual(planned[0].tail, HEAD_TAIL, 'the tail is the HEAD tail');
});

test('the storyboard anchors: 18 are word anchors (each within 0.3 s of its HEAD time), 0 are plain times; eases are all smooth', () => {
  const wl = SB.tracks.wavelength;
  const wordAnchors = wl.keys.filter(k => 'word' in k.at);
  const timeAnchors = wl.keys.filter(k => 'time' in k.at);
  assert.equal(wordAnchors.length, 18, 'word anchors');
  assert.equal(timeAnchors.length, 0, 'plain time anchors');
  assert.equal(wl.keys.filter(k => k.ease === 'smooth').length, 18, 'smooth eases');
  assert.equal(wl.keys.filter(k => k.ease === 'linear' || k.ease === 'step').length, 0, 'linear or step eases');
  HEAD_WAVE_KEYS.forEach((head, i) => {
    const gap = Math.abs(planned[0].keys[i].t - head.at.time);
    assert.ok(gap <= 0.3, `key ${i}: the anchor is ${gap} s from the HEAD time`);
  });
});

test('the value of the storyboard track equals the HEAD track at more than 2,000 times, bit for bit (Object.is)', () => {
  const times = sampleTimes();
  assert.ok(times.filter(t => t >= 0 && t <= DURATION).length > 2000 + 18 * 5, 'enough sample times');
  let checked = 0;
  for (const t of times) {
    const got = T.value('wavelength', t);
    const want = T.evaluate(headTrack, t);
    assert.ok(Object.is(got, want), `at t=${t}: storyboard ${got} vs HEAD ${want}`);
    checked++;
  }
  assert.ok(checked > 2000, `checked ${checked} times`);
});

test('the switch points 38.405 s and 42.505 s and the tail after 42.505 s keep the HEAD numbers exactly', () => {
  for (const t of [38.405, 42.505, 42.505 + 1e-9, 50, 61.03]) {
    assert.ok(Object.is(T.value('wavelength', t), T.evaluate(headTrack, t)), `at t=${t}`);
  }
  assert.ok(Object.is(T.value('wavelength', 38.405), 1), 'the value at 38.405 s is 1.0');
  assert.ok(Object.is(T.value('wavelength', 42.505), 0.9), 'the value at 42.505 s is 0.9 (the last key)');
  assert.ok(Object.is(T.value('wavelength', 50), 0.5 + 0.4 * Math.cos((50 - HEAD_LAST_KEY) * 1.4)), 'the cosine tail at 50 s');
});

// The copy scan. sources: a list of [relative path, text]. Returns one message per copy found. Every key value must be absent from
// every file, with ONE exemption: chameleon_legacy.js may hold the literal 34.84 on exactly the set L photon lines (their own timing,
// see the group G report, section 15.6). Nothing else is exempt, in any file.
const LEGACY_REL = 'template/scenes/chameleon_legacy.js';   // forward slashes, the same form the scan uses on every system
const SET_L_PHOTON_TIME = '34.84';
const PHOTON_LINE = /winEnv|seg\(t, 34\.84|Bigger gaps/;
// The literal number as written in source (dots escaped, so "15.36" does not match "15x36"); whole numbers only.
const keyPattern = value => new RegExp(`(^|[^0-9.])${String(value).replace(/\./g, '\\.')}(?![0-9])`);
function copyViolations(sources) {
  const problems = [];
  for (const [rel, src] of sources) {
    if (/WAVE_KEYS/.test(src)) problems.push(`${rel} still has WAVE_KEYS`);
    if (/define\(\s*'wavelength'/.test(src)) problems.push(`${rel} still defines the wavelength track`);
    const lines = src.split('\n');
    for (const k of HEAD_WAVE_KEYS.map(h => h.at.time)) {
      const re = keyPattern(k);
      for (const line of lines) {
        if (!re.test(line)) continue;
        const photon = k === Number(SET_L_PHOTON_TIME) && rel === LEGACY_REL && PHOTON_LINE.test(line);
        if (!photon) problems.push(`${rel} holds the key time ${k}: ${line.trim()}`);
      }
    }
  }
  return problems;
}
// The real template files (every .js and .html under kit/template).
function templateSources() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|html)$/.test(e.name)) out.push([path.relative(KIT, p).split(path.sep).join('/'), fs.readFileSync(p, 'utf8')]);
    }
  })(path.join(KIT, 'template'));
  return out;
}

test('the template has no copy of the wavelength track any more: no WAVE_KEYS, no define of "wavelength", no key time', () => {
  const sources = templateSources();
  assert.ok(sources.length >= 10, 'the template files were found');
  assert.deepEqual(copyViolations(sources), []);
  // The one exemption is exactly the five set L photon lines in chameleon_legacy.js, and nothing else holds 34.84.
  const legacy = sources.find(([rel]) => rel === LEGACY_REL)[1];
  const photonLines = legacy.split('\n').filter(line => keyPattern(SET_L_PHOTON_TIME).test(line));
  assert.equal(photonLines.length, 5, 'the only 34.84 in the legacy file is set L\'s photon windows (five lines)');
  for (const line of photonLines) assert.match(line, PHOTON_LINE, 'each is a photon window (or its comment), not the track');
  assert.equal(sources.filter(([, src]) => keyPattern(SET_L_PHOTON_TIME).test(src)).length, 1, '34.84 appears in one file only');
});

test('the copy scan catches a planted copy of any key value in any other file (the test would fail)', () => {
  const clean = [['template/engine/core.js', 'const a = 1;'], ['template/scenes/meter_gadget.js', 'const b = 2;']];
  assert.deepEqual(copyViolations(clean), []);
  for (const k of HEAD_WAVE_KEYS.map(h => h.at.time)) {
    const planted = [...clean, ['template/scenes/character_stage.js', `const x = ${k};`]];
    assert.equal(copyViolations(planted).length, 1, `a copy of ${k} in another file is caught`);
  }
  // 34.84 is exempt only in chameleon_legacy.js, and only on a photon line.
  assert.equal(copyViolations([['template/scenes/chameleon_legacy.js', 'const x = [34.84];']]).length, 1, 'a 34.84 that is not a photon line is caught');
  assert.equal(copyViolations([['template/scenes/meter_gadget.js', 'winEnv(t, 34.84, 38.4, .3, .325)']]).length, 1, 'a photon-looking 34.84 in another file is caught');
  assert.equal(copyViolations([['template/scenes/chameleon_legacy.js', 'const wiGrow = seg(t, 34.84, 35.29);']]).length, 0, 'the photon line in the legacy file is allowed');
  assert.equal(copyViolations([['template/engine/x.js', 'const a = 1; // WAVE_KEYS']]).length, 1, 'WAVE_KEYS is caught in any file');
  assert.equal(copyViolations([['template/engine/x.js', "K.tracks.define('wavelength', [], {});"]]).length, 1, 'a define of the track is caught in any file');
});

test('the key pattern matches the literal number only: the dot is a dot, not any character', () => {
  assert.ok(keyPattern(15.36).test('const a = 15.36;'), 'the literal matches');
  assert.ok(!keyPattern(15.36).test('const a = 15x36;'), 'a different character in place of the dot does not match');
  assert.ok(!keyPattern(15.36).test('const a = 115.36;'), 'a longer number does not match');
  assert.ok(!keyPattern(38.405).test('const a = 38.4051;'), 'a longer decimal does not match');
  assert.ok(keyPattern(38.405).test('x(38.405, 1)'), 'the number inside a call matches');
});

test('the engine defines the storyboard tracks before any scene is built (core.js order)', () => {
  const core = fs.readFileSync(path.join(KIT, 'template', 'engine', 'core.js'), 'utf8');
  const define = core.indexOf('K.tracks.defineAll(');
  assert.ok(define > 0, 'core.js calls K.tracks.defineAll');
  for (const build of ['K.scenes.chameleon(', 'K.timeline.build(']) {
    const at = core.indexOf(build);
    assert.ok(at > 0, `core.js calls ${build}`);
    assert.ok(define < at, `defineAll must come before ${build}`);
  }
});

test('a storyboard without a tracks section defines no tracks, and reading a missing track names it', () => {
  const noTracks = JSON.parse(JSON.stringify(SB));
  delete noTracks.tracks;
  assert.deepEqual(T.plan(noTracks.tracks, noTracks.words), []);
  assert.throws(() => T.value('no-such-track', 1), /no track named "no-such-track"/);
});

// The legacy scene reads the "wavelength" track every frame, so it checks at build time that the track exists (group G, review fix).
// The legacy file is a browser script, so it runs here in a sandbox with window.KIT set; no three.js is needed for the check.
test('the legacy scene refuses to build without a "wavelength" track, with a named error, before it touches three.js', () => {
  const vm = require('vm');
  const math = require('../template/engine/math.js');
  const loadLegacy = tracksStub => {
    const KITobj = { math, tracks: tracksStub, colors: {} };
    const sandbox = { window: { KIT: KITobj } };
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(KIT, 'template', 'scenes', 'chameleon_legacy.js'), 'utf8'), sandbox);
    return KITobj;
  };
  const noTrack = loadLegacy({ has: () => false });
  // THREE is an empty object: if the check did not come first, the build would fail with a TypeError instead.
  assert.throws(() => noTrack.scenes.chameleon({}, {}), err => {
    assert.match(err.message, /legacy scene \(chameleon_legacy\.js\): no number track named "wavelength" is defined/);
    assert.match(err.message, /Add "wavelength" to the storyboard's "tracks" section/);
    return true;
  });
  const withTrack = loadLegacy({ has: name => name === 'wavelength' });
  assert.throws(() => withTrack.scenes.chameleon({}, {}), err => !/no number track named/.test(err.message),
    'with the track defined, the check passes and the build goes on');
});

test('core.js builds the legacy scene inside a try that shows the message box, as it does for the timeline', () => {
  const core = fs.readFileSync(path.join(KIT, 'template', 'engine', 'core.js'), 'utf8');
  const at = core.indexOf('set = K.scenes.chameleon(');
  assert.ok(at > 0, 'the legacy build call is in core.js');
  const before = core.slice(0, at);
  assert.ok(before.lastIndexOf('try {') > before.lastIndexOf('}'), 'the call sits in a try block');
  const block = core.slice(at, at + 500);
  assert.match(block, /showMsg\('<b>The scene could not be built\.<\/b><br>' \+ reason\);/, 'the catch shows the accurate heading and the original message');
  assert.doesNotMatch(block.slice(0, block.indexOf('throw err;')), /Scene data is invalid/, 'the legacy catch does not call every failure bad data');
  assert.match(block, /throw err;/, 'the error is rethrown after the message box');
});
