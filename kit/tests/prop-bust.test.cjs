// Scene type prop_bust (kit/template/scenes/prop_bust.js): its schema, its anchors and its errors. No browser needed.
// Run with: node --test tests/prop-bust.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const colors = require('../template/engine/colors.js');
const mod = require('../template/scenes/prop_bust.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
// The prop_bust entry is found by its type (it is listed after meter_gadget, so its place in the list is not fixed here).
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'prop_bust');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "prop_bust" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));

// Every anchor in a params object, with the path it sits at.
function anchorsIn(params) {
  const found = [];
  const walk = (o, p) => {
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      if ('from' in o && 'to' in o) { found.push([p + '.from', o.from], [p + '.to', o.to]); return; }
      for (const k of Object.keys(o)) walk(o[k], p + '.' + k);
    }
  };
  walk(params, 'params');
  return found;
}

// The times the stage 1 chameleon scene used for set T's props (the literal numbers the scene module replaces), by path.
const LEGACY = {
  'params.fade_out': [44.35, 44.7],
  'params.can.pop_in': [43.05, 43.4],
  'params.can.shake': [43.4, 43.6],
  'params.can.x.fade_in': [43.3, 43.5],
  'params.can.x.pop_in': [43.3, 43.6],
  'params.flask.pop_in': [43.6, 43.95],
  'params.flask.shake': [43.95, 44.1],
  'params.flask.x.fade_in': [43.85, 44.05],
  'params.flask.x.pop_in': [43.85, 44.15],
  'params.atom.appear': [44.45, 45.0],
};

test('the module registers as prop_bust, with a schema and a build function', () => {
  assert.equal(mod.type, 'prop_bust');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
});

test('kit/schema/scenes/prop_bust.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'prop_bust.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard prop_bust params pass the schema', () => {
  assert.deepEqual(check(mod.schema, SCENE.params), []);
});

test('the schema refuses broken params (missing part, unknown field, bad anchor, bad colour, bad position, bad edge)', () => {
  const cases = {
    'a missing part (can)': p => { delete p.can; },
    'an unknown field': p => { p.can.speed = 3; },
    'a word anchor with a bad occ (0)': p => { p.fade_out.from.occ = 0; },
    'an anchor with both word and time': p => { p.fade_out.from.time = 44; },
    'a time anchor below 0': p => { p.fade_out.from = { time: -1 }; },
    'an edge that is not start or end': p => { p.fade_out.from.edge = 'middle'; },
    'a position with 2 numbers': p => { p.can.position = [1, 2]; },
    'a colour with no name or hex form': p => { p.can.color = '#12'; },
    'a window missing "to"': p => { delete p.atom.appear.to; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan gives the legacy chameleon times exactly (bit for bit), for every window end', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  const got = {
    'params.fade_out': P.fadeOut, 'params.can.pop_in': P.can.popIn, 'params.can.shake': P.can.shake,
    'params.can.x.fade_in': P.can.x.fadeIn, 'params.can.x.pop_in': P.can.x.popIn,
    'params.flask.pop_in': P.flask.popIn, 'params.flask.shake': P.flask.shake,
    'params.flask.x.fade_in': P.flask.x.fadeIn, 'params.flask.x.pop_in': P.flask.x.popIn,
    'params.atom.appear': P.atom.appear,
  };
  for (const [p, want] of Object.entries(LEGACY)) {
    assert.deepEqual(got[p], want, `${p} must equal the legacy time exactly`);
    assert.ok(Object.is(got[p][0], want[0]) && Object.is(got[p][1], want[1]), `${p}: same double`);
  }
});

test('the set T window (38.2 s to 47 s) resolves from the storyboard anchors', () => {
  assert.equal(resolve(SCENE.window.from, SB.words, LABEL), 38.2);
  assert.equal(resolve(SCENE.window.to, SB.words, LABEL), 47);
});

test('the scene names its set ("T") and the set position comes from the storyboard "sets" (one copy, 120)', () => {
  assert.equal(SCENE.set, 'T');
  assert.equal(SB.sets.T, 120);
  assert.equal(SCENE.position, undefined, 'no position of its own: the set gives it');
});

test('meter_gadget is listed before prop_bust, because the lid uses the metal that meter_gadget makes', () => {
  const meterIndex = SB.scenes.findIndex(s => s.type === 'meter_gadget');
  assert.ok(meterIndex >= 0, 'a meter_gadget scene is in the storyboard');
  assert.ok(meterIndex < SCENE_INDEX, `meter_gadget (index ${meterIndex}) must come before prop_bust (index ${SCENE_INDEX})`);
});

test('every time in the chameleon prop_bust scene is a word anchor, and none is a plain time', () => {
  const list = anchorsIn(SCENE.params).concat([['window.from', SCENE.window.from], ['window.to', SCENE.window.to]]);
  const words = list.filter(([, a]) => 'word' in a).length;
  const times = list.filter(([, a]) => 'time' in a).length;
  assert.equal(words, 22, 'word anchors (22 time values in this scene, each one a word anchor)');
  assert.equal(times, 0, 'plain time anchors');
  for (const [p, a] of list) assert.ok(resolve(a, SB.words, LABEL) >= 0, p);
});

test('the colours in the chameleon scene are the reference colours (the colour names and hex forms)', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.can.color, 0xd33a3a);
  assert.equal(P.can.x.color, 0xff3b3b);
  assert.equal(P.flask.color, 0x7a4fd0);
  assert.equal(P.flask.x.color, 0xff3b3b);
  assert.equal(P.atom.color, 0xffffff);
  assert.equal(colors.parseColor('white'), 0xffffff);
  assert.deepEqual(P.can.position, [-0.8, 1.0, 0.5]);
  assert.deepEqual(P.can.x.position, [-0.8, 1.0, 1.2]);
  assert.deepEqual(P.flask.position, [0.8, 1.0, 0.5]);
  assert.deepEqual(P.flask.x.position, [0.8, 1.0, 1.2]);
  assert.deepEqual(P.atom.position, [0, 2.05, 0]);
});

test('a bad anchor is refused, and the message names the scene and the field', () => {
  const p = clone(SCENE.params);
  p.can.pop_in.from = { word: 'zebra' };
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "prop_bust" \(scenes\[\d+\]\) can\.pop_in\.from: /);
    assert.match(err.message, /no caption word matches "zebra"/);
    return true;
  });
});

test('an anchor that resolves before 0 is refused, naming the scene', () => {
  const p = clone(SCENE.params);
  p.atom.appear.from = { word: 'What', edge: 'start', offset: -1 };
  assert.throws(() => mod.plan(p, SB.words, LABEL), /scene "prop_bust" \(scenes\[\d+\]\) atom\.appear\.from: .*before the start of the video/);
});

test('a window whose "from" is not before "to" is refused, naming the scene', () => {
  const p = clone(SCENE.params);
  p.fade_out = { from: { time: 44.7 }, to: { time: 44.35 } };
  assert.throws(() => mod.plan(p, SB.words, LABEL), /scene "prop_bust" \(scenes\[\d+\]\) fade_out: "from" \(44\.7 s\) must be before "to" \(44\.35 s\)/);
});

test('a bad colour is refused, naming the scene and the field', () => {
  const p = clone(SCENE.params);
  p.flask.color = 'mauve';
  assert.throws(() => mod.plan(p, SB.words, LABEL), /scene "prop_bust" \(scenes\[\d+\]\) flask\.color: /);
});

test('an unknown field or a missing part is refused, naming the scene', () => {
  const extra = clone(SCENE.params); extra.can.speed = 2;
  assert.throws(() => mod.plan(extra, SB.words, LABEL), /scene "prop_bust" \(scenes\[\d+\]\) can: unknown field "speed"/);
  const missing = clone(SCENE.params); delete missing.atom;
  assert.throws(() => mod.plan(missing, SB.words, LABEL), /scene "prop_bust" \(scenes\[\d+\]\) params: missing "atom"/);
});

test('plan is a pure function: the same input gives the same output', () => {
  assert.deepEqual(mod.plan(SCENE.params, SB.words, LABEL), mod.plan(SCENE.params, SB.words, LABEL));
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "prop_bust"'), []);
});

test('a colour written as a number is refused, naming the scene and the field (every colour field, text only)', () => {
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const withAt = (path, value) => {
    const p = clone(SCENE.params);
    let h = p;
    for (const k of path.slice(0, -1)) h = h[k];
    h[path[path.length - 1]] = value;
    return p;
  };
  for (const path of [['can', 'color'], ['can', 'x', 'color'], ['flask', 'color'], ['flask', 'x', 'color'], ['atom', 'color']]) {
    const where = path.map(k => (typeof k === 'number' ? `[${k}]` : `.${k}`)).join('').slice(1);
    const p = withAt(path, 0xd33a3a);
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses a numeric ${where}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${escRe(LABEL)} ${escRe(where)}: a colour must be written as text`), where);
  }
});
