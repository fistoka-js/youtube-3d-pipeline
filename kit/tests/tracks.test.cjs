// Named number tracks (kit/template/engine/tracks.js). The reference numbers come straight from the frozen reference page
// (render_test/index.html) and from the template's chameleon scene file, so a copy error would show here.
// No browser needed. Run with: node --test tests/   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const T = require('../template/engine/tracks.js');

test('has() says whether a track is defined, without throwing', () => {
  assert.equal(T.has('no-such-track-for-has-test'), false);
  T.define('has-test-track', [{ at: { time: 1 }, v: 0.5 }]);
  assert.equal(T.has('has-test-track'), true);
  assert.equal(T.has('constructor'), false, 'object keys such as constructor are not tracks');
});

const KIT = path.resolve(__dirname, '..');
const REF = path.resolve(KIT, '..', 'render_test', 'index.html');
const LEGACY = path.join(KIT, 'template', 'scenes', 'chameleon_legacy.js');
const refSrc = fs.readFileSync(REF, 'utf8');
const legacySrc = fs.readFileSync(LEGACY, 'utf8');

// The reference's own list literal, for example sKeys: [[15.36, .1], ...]. Evaluated as written.
function refList(name) {
  const m = refSrc.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\]\\]);`));
  assert.ok(m, `reference list ${name} not found`);
  return new Function(`return ${m[1]}`)();
}
// A reference function or constant line, as written in the reference page.
function refBlock(re) {
  const m = refSrc.match(re);
  assert.ok(m, `reference block not found: ${re}`);
  return m[0];
}

// The reference's kf() and the helpers it uses, built from the reference text (not retyped).
const refKf = new Function([
  refBlock(/^const clamp = .*$/m), refBlock(/^const sstep = .*$/m), refBlock(/^const lerp = .*$/m),
  refBlock(/function kf\(keys, t\) \{[\s\S]*?\n\}/),
  'return kf;',
].join('\n'))();

// The reference's sWL() with its two key lists, built from the reference text.
const refSWL = new Function([
  refBlock(/^const clamp = .*$/m), refBlock(/^const sstep = .*$/m), refBlock(/^const lerp = .*$/m),
  refBlock(/function kf\(keys, t\) \{[\s\S]*?\n\}/),
  refBlock(/const sKeys = \[[\s\S]*?\]\];/),
  refBlock(/const aKeys = .*$/m),
  refBlock(/function sWL\(t\) \{[\s\S]*?\n\}/),
  'return sWL;',
].join('\n'))();

// The chameleon wavelength track as the template's scene file defines it (its WAVE_KEYS literal and tail).
function legacyWaveTrack() {
  const keysM = legacySrc.match(/const WAVE_KEYS = (\[[\s\S]*?\n  \]);/);
  assert.ok(keysM, 'WAVE_KEYS not found in the chameleon scene file');
  const tailM = legacySrc.match(/KIT\.tracks\.define\('wavelength', WAVE_KEYS, \{ where: '[^']*', tail: (\{[^}]*\}) \}\);/);
  assert.ok(tailM, 'the wavelength define call not found in the chameleon scene file');
  const keys = new Function(`return ${keysM[1]}`)();
  const tail = new Function(`return ${tailM[1]}`)();
  return T.compile('wavelength-check', keys, { tail });
}

// The next and the previous representable numbers after x (x > 0), so the switch points get tested exactly.
const dv = new DataView(new ArrayBuffer(8));
function nudge(x, dir) {
  dv.setFloat64(0, x);
  const bits = dv.getBigUint64(0);
  dv.setBigUint64(0, dir > 0 ? bits + 1n : bits - 1n);
  return dv.getFloat64(0);
}

// Times to check: a regular grid, and at every key time the exact time and its two neighbours.
function sampleTimes(keyTimes, from, to, step) {
  const out = [];
  for (let t = from; t <= to; t += step) out.push(t);
  for (const k of keyTimes) out.push(k, nudge(k, 1), nudge(k, -1), k - 1e-9, k + 1e-9);
  return out;
}

// Turns a reference list [[t, v], ...] into track keys {at: {time: t}, v}.
const asKeys = list => list.map(([t, v]) => ({ at: { time: t }, v }));

test('a smooth track equals the reference kf() exactly, for every reference key list', () => {
  for (const name of ['grnKeys', 'sKeys', 'aKeys', 's1Keys', 's2Keys']) {
    const list = refList(name);
    const track = T.compile(name, asKeys(list));
    for (const t of sampleTimes(list.map(k => k[0]), -2, 64, 0.0011)) {
      assert.equal(T.evaluate(track, t), refKf(list, t), `${name} at t=${t}`);
    }
  }
});

test('the chameleon wavelength track equals the reference sWL() exactly, on a dense grid and at the switch points', () => {
  const track = legacyWaveTrack();
  const sKeys = refList('sKeys'), aKeys = refList('aKeys');
  const switchTimes = [38.405, 42.505, 15.36, 22.495, 36.965, 37.83, 39.43, 42.2];
  for (const t of sampleTimes([...sKeys.map(k => k[0]), ...aKeys.map(k => k[0])], -3, 70, 0.0007)) {
    assert.equal(T.evaluate(track, t), refSWL(t), `wavelength at t=${t}`);
  }
  for (const t of switchTimes) {
    for (const u of [t, nudge(t, 1), nudge(t, -1)]) assert.equal(T.evaluate(track, u), refSWL(u), `switch point ${u}`);
  }
});

test('the wavelength tail after 42.505 s is the reference cosine, not a straight hold', () => {
  const track = legacyWaveTrack();
  assert.equal(T.evaluate(track, 42.505), 0.9);
  assert.equal(T.evaluate(track, 50), 0.5 + 0.4 * Math.cos((50 - 42.505) * 1.4));
  assert.notEqual(T.evaluate(track, 50), 0.9);
  assert.match(legacySrc, /tail: \{ kind: 'cos', base: \.5, amp: \.4, rate: 1\.4 \}/, 'the tail constants in the scene file');
});

test('linear ease is a straight line between keys, and holds before the first and after the last key', () => {
  const tr = T.compile('lin', [{ at: { time: 1 }, v: 0 }, { at: { time: 3 }, v: 10, ease: 'linear' }]);
  assert.equal(T.evaluate(tr, 2), 5);
  assert.equal(T.evaluate(tr, 2.5), 7.5);
  assert.equal(T.evaluate(tr, 0), 0, 'held before the first key');
  assert.equal(T.evaluate(tr, 9), 10, 'held after the last key');
});

test('default ease is smooth: at the middle of a segment the value is the middle of the two values', () => {
  const tr = T.compile('sm', [{ at: { time: 1 }, v: 0 }, { at: { time: 3 }, v: 10 }]);
  assert.equal(T.evaluate(tr, 2), 5);
  assert.notEqual(T.evaluate(tr, 1.25), 2.5, 'smooth is not a straight line near the start');
});

test('step mode holds the previous value, then jumps at the key time', () => {
  const tr = T.compile('st', [{ at: { time: 1 }, v: 0 }, { at: { time: 3 }, v: 10, ease: 'step' }, { at: { time: 5 }, v: 4, ease: 'step' }]);
  assert.equal(T.evaluate(tr, 2.999), 0);
  assert.equal(T.evaluate(tr, 3), 10);
  assert.equal(T.evaluate(tr, 4.9), 10);
  assert.equal(T.evaluate(tr, 5), 4);
  assert.equal(T.evaluate(tr, 6), 4);
});

test('the first key\'s ease is accepted and has no effect (there is no earlier key)', () => {
  const a = T.compile('a', [{ at: { time: 1 }, v: 3, ease: 'step' }, { at: { time: 2 }, v: 7 }]);
  const b = T.compile('b', [{ at: { time: 1 }, v: 3 }, { at: { time: 2 }, v: 7 }]);
  for (const t of [0, 1, 1.5, 2, 3]) assert.equal(T.evaluate(a, t), T.evaluate(b, t));
});

test('a tail applies only after the last key; before it the keys decide', () => {
  const tr = T.compile('tl', [{ at: { time: 2 }, v: 1 }], { tail: { kind: 'cos', base: 0.5, amp: 0.4, rate: 1.4 } });
  assert.equal(T.evaluate(tr, 1), 1, 'held before the only key');
  assert.equal(T.evaluate(tr, 2), 1, 'at the key');
  assert.equal(T.evaluate(tr, 3), 0.5 + 0.4 * Math.cos(1 * 1.4));
});

test('word anchors in keys resolve against the caption words', () => {
  const words = [
    { text: 'Skin', start: 1.0, end: 1.4 }, { text: 'layers,', start: 1.4, end: 2.0 }, { text: 'are', start: 2.0, end: 2.3 },
  ];
  const tr = T.compile('w', [{ at: { word: 'skin' }, v: 0 }, { at: { word: 'are', edge: 'end' }, v: 1, ease: 'linear' }], { words });
  assert.equal(T.evaluate(tr, 1.0), 0);
  assert.equal(T.evaluate(tr, 2.3), 1);
  assert.ok(Math.abs(T.evaluate(tr, 1.65) - (1.65 - 1.0) / (2.3 - 1.0)) < 1e-12);
});

test('define stores a track by name; value(name, t) reads it and depends only on the name and t', () => {
  T.define('test-define-once', [{ at: { time: 0 }, v: 2 }, { at: { time: 4 }, v: 6, ease: 'linear' }]);
  assert.equal(T.value('test-define-once', 2), 4);
  assert.equal(T.value('test-define-once', 2), T.value('test-define-once', 2), 'same answer every time');
  assert.equal(T.value('test-define-once', 9), 6);
  assert.throws(() => T.define('test-define-once', [{ at: { time: 0 }, v: 1 }]), /already defined/);
  assert.throws(() => T.value('test-no-such-track', 1), /no track named "test-no-such-track"/);
  assert.throws(() => T.define('', [{ at: { time: 0 }, v: 1 }]), /needs a name/);
});

test('keys must go strictly forward in time; the message names the track and the key', () => {
  assert.throws(() => T.compile('bad', [{ at: { time: 2 }, v: 1 }, { at: { time: 1 }, v: 2 }]),
    /track "bad", key 1: time 1 is not after the key before it \(2\)/);
  assert.throws(() => T.compile('bad', [{ at: { time: 2 }, v: 1 }, { at: { time: 2 }, v: 2 }]),
    /track "bad", key 1: time 2 is not after/);
});

test('bad keys throw with a clear message', () => {
  const bad = [
    [[], /needs a non-empty list of keys/],
    ['x', /needs a non-empty list of keys/],
    [[5], /a key must be an object/],
    [[{ at: { time: 1 }, v: 'high' }], /"v" must be a number/],
    [[{ at: { time: 1 }, v: NaN }], /"v" must be a number/],
    [[{ at: { time: 1 }, v: 1, ease: 'wobble' }], /"ease" must be one of smooth, linear, step \(you gave "wobble"\)/],
    [[{ at: { time: 1 }, value: 1 }], /unknown field "value"/],
    [[{ v: 1 }], /an anchor must be an object/],
    [[{ at: { time: -1 }, v: 1 }], /"time" must be a number of 0 or more/],
    [[{ at: { word: 'zebra' }, v: 1 }], /no caption word matches "zebra"/],
  ];
  for (const [keys, expected] of bad) {
    assert.throws(() => T.compile('bad', keys, { words: [] }), expected, JSON.stringify(keys));
  }
});

test('a malformed tail throws', () => {
  const keys = [{ at: { time: 1 }, v: 1 }];
  for (const tail of [{ kind: 'sin', base: 0, amp: 1, rate: 1 }, { kind: 'cos', base: 0, amp: 1 }, 'cos', { kind: 'cos', base: 0, amp: NaN, rate: 1 }]) {
    assert.throws(() => T.compile('tl', keys, { tail }), /"tail" must be \{"kind": "cos"/, JSON.stringify(tail));
  }
});

test('step, linear and smooth are the only eases', () => {
  assert.deepEqual(T.EASES, ['smooth', 'linear', 'step']);
});

test('a track with one key holds that value at every time', () => {
  const tr = T.compile('one', [{ at: { time: 5 }, v: 0.7 }]);
  for (const t of [-1, 0, 5, 100]) assert.equal(T.evaluate(tr, t), 0.7);
});
