// Named number tracks (kit/template/engine/tracks.js). The reference numbers come straight from the frozen reference page
// (render_test/index.html) and the chameleon track comes from the storyboard's "tracks" section, so a copy error would show here.
// The schema and the plan() checks (group G) are at the end of this file. No browser needed.
// Run with: node --test tests/   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const T = require('../template/engine/tracks.js');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');

test('has() says whether a track is defined, without throwing', () => {
  assert.equal(T.has('no-such-track-for-has-test'), false);
  T.define('has-test-track', [{ at: { time: 1 }, v: 0.5 }]);
  assert.equal(T.has('has-test-track'), true);
  assert.equal(T.has('constructor'), false, 'object keys such as constructor are not tracks');
});

const KIT = path.resolve(__dirname, '..');
const REF = path.resolve(KIT, '..', 'render_test', 'index.html');
const STORYBOARD = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const refSrc = fs.readFileSync(REF, 'utf8');
const SB = loadStoryboard(STORYBOARD).data;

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

// The chameleon wavelength track as the storyboard defines it (its keys and its tail), checked by the same plan() the page uses.
function storyboardWaveTrack() {
  return T.plan({ wavelength: SB.tracks.wavelength }, SB.words)[0];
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
  const track = storyboardWaveTrack();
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
  const track = storyboardWaveTrack();
  assert.equal(T.evaluate(track, 42.505), 0.9);
  assert.equal(T.evaluate(track, 50), 0.5 + 0.4 * Math.cos((50 - 42.505) * 1.4));
  assert.notEqual(T.evaluate(track, 50), 0.9);
  assert.deepEqual(SB.tracks.wavelength.tail, { kind: 'cos', base: 0.5, amp: 0.4, rate: 1.4 }, 'the tail constants in the storyboard');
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
    [[{ at: { time: 1 }, v: NaN }], /"v" must be a number \(you gave NaN\)/],
    [[{ at: { time: 1 }, v: Infinity }], /"v" must be a number \(you gave Infinity\)/],
    [[{ at: { time: 1 }, v: -Infinity }], /"v" must be a number \(you gave -Infinity\)/],
    [[{ at: { time: 1 }, v: 1, ease: 'wobble' }], /"ease" must be one of smooth, linear, step \(you gave "wobble"\)/],
    [[{ at: { time: 1 }, value: 1 }], /unknown field "value"/],
    [[{ v: 1 }], /key 0: "at" is missing \(a key needs "at" and "v"\)/],
    [[{ at: { time: 1 } }], /key 0: "v" is missing \(a key needs "at" and "v"\)/],
    [[{ at: 'skin', v: 1 }], /an anchor must be an object/],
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

// ---- The storyboard "tracks" section (group G): plan(), defineAll(), and the schema ----

const SCHEMA_FILE = path.join(KIT, 'schema', 'storyboard-tracks.schema.json');
const SAMPLE_WORDS = [
  { text: 'Skin', start: 1.0, end: 1.4 }, { text: 'layers,', start: 1.4, end: 2.0 }, { text: 'are', start: 2.0, end: 2.3 },
];
const goodSection = () => ({
  skin: {
    keys: [{ at: { word: 'skin' }, v: 0 }, { at: { word: 'are', edge: 'end' }, v: 1, ease: 'linear' }],
    tail: { kind: 'cos', base: 0.5, amp: 0.4, rate: 1.4 },
  },
});

test('kit/schema/storyboard-tracks.schema.json is the same object as the module schema', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8')), T.schema);
});

test('the chameleon storyboard tracks section passes the schema and plan()', () => {
  assert.deepEqual(check(T.schema, SB.tracks), []);
  assert.doesNotThrow(() => T.plan(SB.tracks, SB.words));
});

test('plan() returns the tracks in the section order, each with its keys and its tail', () => {
  const planned = T.plan(goodSection(), SAMPLE_WORDS);
  assert.deepEqual(planned.map(tr => tr.name), ['skin']);
  assert.equal(T.evaluate(planned[0], 2.3), 1, 'the word anchor "are" (end) resolves to 2.3 s');
  assert.deepEqual(planned[0].tail, { kind: 'cos', base: 0.5, amp: 0.4, rate: 1.4 });
});

test('a section left out gives no tracks, and defineAll then defines nothing', () => {
  assert.deepEqual(T.plan(undefined, []), []);
  assert.deepEqual(T.defineAll(undefined, []), []);
});

test('defineAll defines every track of the section by name, and value() reads each one', () => {
  const names = T.defineAll({
    'section-a': { keys: [{ at: { time: 0 }, v: 2 }] },
    'section-b': { keys: [{ at: { time: 1 }, v: 3 }, { at: { time: 3 }, v: 7, ease: 'linear' }] },
  }, []);
  assert.deepEqual(names, ['section-a', 'section-b']);
  assert.equal(T.value('section-a', 5), 2);
  assert.equal(T.value('section-b', 2), 5);
});

test('defineAll refuses a name that is already defined, and then defines none of the section', () => {
  T.define('atomic-taken', [{ at: { time: 0 }, v: 1 }]);
  assert.throws(() => T.defineAll({
    'atomic-first': { keys: [{ at: { time: 0 }, v: 1 }] },
    'atomic-taken': { keys: [{ at: { time: 0 }, v: 1 }] },
  }, []), /track "atomic-taken" is already defined/);
  assert.equal(T.has('atomic-first'), false, 'nothing from the refused section is defined');
});

test('plan() errors name the track (and the key where it applies)', () => {
  const cases = [
    [[{ a: 1 }], /"tracks" must be an object whose fields are track names/],
    [null, /"tracks" must be an object whose fields are track names/],
    [{ wave: 5 }, /tracks\.wave: must be an object with "keys"/],
    [{ wave: { keys: [{ at: { time: 0 }, v: 1 }], speed: 2 } }, /tracks\.wave: unknown field "speed" \(allowed: keys, tail\)/],
    [{ wave: {} }, /tracks\.wave: "keys" is missing \(the list of keys\)/],
    [{ wave: { keys: [] } }, /tracks\.wave: needs a non-empty list of keys/],
    [{ wave: { keys: [{ at: { time: 0 }, v: 1 }, { at: { time: 2 }, v: 1, ease: 'wobble' }] } }, /tracks\.wave, key 1: "ease" must be one of smooth, linear, step \(you gave "wobble"\)/],
    [{ wave: { keys: [{ at: { time: 2 }, v: 1 }, { at: { time: 1 }, v: 1 }] } }, /tracks\.wave, key 1: time 1 is not after the key before it \(2\)/],
    [{ wave: { keys: [{ at: { time: 0 }, v: 1 }, { at: { time: 2 } }] } }, /tracks\.wave, key 1: "v" is missing \(a key needs "at" and "v"\)/],
    [{ wave: { keys: [{ at: { time: 0 }, v: 1 }, { at: { word: 'zebra' }, v: 1 }] } }, /tracks\.wave, key 1\.at: anchor \{"word":"zebra"\}: no caption word matches "zebra"/],
    [{ wave: { keys: [{ at: { time: 0 }, v: 1 }], tail: { kind: 'sin', base: 0, amp: 1, rate: 1 } } }, /tracks\.wave: "tail" must be \{"kind": "cos"/],
    [{ '': { keys: [{ at: { time: 0 }, v: 1 }] } }, /"tracks" has a track with an empty name/],
  ];
  for (const [section, expected] of cases) {
    assert.throws(() => T.plan(section, SAMPLE_WORDS), expected, JSON.stringify(section));
  }
});

// Broken sections for the agreement test. The schema refuses many of them; the others are things a schema cannot express
// (order, anchors that do not resolve, a word with no letters), which plan() must refuse too.
function brokenSections() {
  const one = (edit) => { const s = goodSection(); edit(s.skin); return s; };
  return {
    'no keys field': one(tr => { delete tr.keys; }),
    'empty keys list': one(tr => { tr.keys = []; }),
    'unknown track field': one(tr => { tr.speed = 2; }),
    'track value is a number': { skin: 5 },
    'track value is null': { skin: null },
    'section is a list': [goodSection().skin],
    'section is null': null,
    'key without v': one(tr => { delete tr.keys[0].v; }),
    'key without at': one(tr => { delete tr.keys[0].at; }),
    'key with an unknown field': one(tr => { tr.keys[0].value = 1; }),
    'v as text': one(tr => { tr.keys[0].v = '1'; }),
    'ease wobble': one(tr => { tr.keys[1].ease = 'wobble'; }),
    'word anchor with a time too': one(tr => { tr.keys[0].at.time = 1; }),
    'negative time': one(tr => { tr.keys[0].at = { time: -1 }; }),
    'empty word': one(tr => { tr.keys[0].at = { word: '' }; }),
    'occ of 0': one(tr => { tr.keys[0].at.occ = 0; }),
    'edge in the middle': one(tr => { tr.keys[0].at.edge = 'middle'; }),
    'offset as text': one(tr => { tr.keys[0].at.offset = 'soon'; }),
    'tail kind sin': one(tr => { tr.tail.kind = 'sin'; }),
    'tail without rate': one(tr => { delete tr.tail.rate; }),
    'tail with an extra field': one(tr => { tr.tail.phase = 1; }),
    'tail is null': one(tr => { tr.tail = null; }),
    'keys out of time order': one(tr => { tr.keys = [{ at: { time: 5 }, v: 1 }, { at: { time: 2 }, v: 0 }]; }),
    'word not in the caption': one(tr => { tr.keys[0].at = { word: 'zebra' }; }),
    'word with no letters': one(tr => { tr.keys[0].at = { word: '---' }; }),
    'empty track name': { '': goodSection().skin },
  };
}

test('plan() refuses every broken section the schema refuses (validation is at least as strict as the schema)', () => {
  let schemaRefused = 0;
  for (const [name, section] of Object.entries(brokenSections())) {
    const schemaProblems = check(T.schema, section);
    let planRefused = false;
    try { T.plan(section, SAMPLE_WORDS); } catch (e) { planRefused = e instanceof Error; }
    assert.equal(planRefused, true, `plan() must refuse "${name}"`);
    if (schemaProblems.length > 0) schemaRefused++;
  }
  assert.ok(schemaRefused >= 20, `the schema should refuse most of the broken sections (it refused ${schemaRefused})`);
});

test('the sections the schema cannot refuse are refused by plan() with a message', () => {
  const broken = brokenSections();
  for (const name of ['keys out of time order', 'word not in the caption', 'word with no letters', 'empty track name']) {
    assert.deepEqual(check(T.schema, broken[name]), [], `the schema accepts "${name}" (it cannot express this)`);
    assert.throws(() => T.plan(broken[name], SAMPLE_WORDS), /track|tracks/, name);
  }
});

test('the good section passes both the schema and plan()', () => {
  assert.deepEqual(check(T.schema, goodSection()), []);
  assert.doesNotThrow(() => T.plan(goodSection(), SAMPLE_WORDS));
});

test('tools/storyboard.cjs refuses a bad tracks section with the same message the page gives, naming the track', () => {
  const { validateStoryboard } = require('../tools/storyboard.cjs');
  const good = JSON.parse(JSON.stringify(SB));
  assert.deepEqual(validateStoryboard(good), [], 'the chameleon storyboard is valid');
  const bad = JSON.parse(JSON.stringify(SB));
  delete bad.tracks.wavelength.keys[2].v;
  assert.deepEqual(validateStoryboard(bad), ['tracks.wavelength, key 2: "v" is missing (a key needs "at" and "v")']);
  const unknownEase = JSON.parse(JSON.stringify(SB));
  unknownEase.tracks.wavelength.keys[0].ease = 'wobble';
  assert.match(validateStoryboard(unknownEase).join('\n'), /tracks\.wavelength, key 0: "ease" must be one of smooth, linear, step \(you gave "wobble"\)/);
  const noWords = JSON.parse(JSON.stringify(SB));
  noWords.words = 'nope';
  assert.match(validateStoryboard(noWords).join('\n'), /tracks: not checked, because "words" is not a list/);
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(T.schema, SB.tracks, { knownWord: SB.words[0].text, rootName: 'tracks' });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => T.plan(p, SB.words), cases, 'tracks'), []);
});
