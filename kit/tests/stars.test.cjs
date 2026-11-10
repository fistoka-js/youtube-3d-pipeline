// The "stars" switch (top-level storyboard field, stage 3 group 1, change A). Left out or true = the 1,200 background stars are
// drawn, as before. false = no stars are drawn. Run with: node --test tests/stars.test.cjs   (from the kit folder)
// The scene code is run for real, in a sandbox (the page's own script, engine/math.js for the math helpers). three.js is a
// small stand-in that records what it is given: the stars are points, so only the points made and their positions matter here.
// The browser page is not started by this file.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const { problemList } = require('../tools/validate.cjs');
const { buildStoryboardSchema } = require('../tools/make-storyboard-schema.cjs');
const { check } = require('./schema-check.cjs');

const KIT = path.resolve(__dirname, '..');
const LEGACY = path.join(KIT, 'template', 'scenes', 'chameleon_legacy.js');
const CORE = path.join(KIT, 'template', 'engine', 'core.js');
const DATA = path.join(KIT, 'template', 'engine', 'data.js');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const SB = loadStoryboard(SB_FILE).data;
const clone = o => JSON.parse(JSON.stringify(o));

// A stand-in for the three.js parts the stars use. It records the points made and their positions.
const THREE = {
  BufferGeometry: class { constructor() { this.attributes = {}; } setAttribute(name, attr) { this.attributes[name] = attr; } },
  BufferAttribute: class { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; } },
  Points: class { constructor(geometry, material) { this.geometry = geometry; this.material = material; this.isPoints = true; } },
  PointsMaterial: class { constructor(options) { Object.assign(this, options); } },
};

// Runs the legacy scene (chameleon_legacy.js) in a sandbox with the given env flags, and returns the objects it added to the scene.
// env.stars is passed only when given (the test for "left out" must not pass it at all).
function runLegacy(extraEnv) {
  const sandbox = { window: { KIT: { math: require('../template/engine/math.js') } } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(LEGACY, 'utf8'), sandbox, { filename: LEGACY });
  const added = [];
  const scene = { add: o => added.push(o) };
  const env = { scene, sprites: { iconTex: () => ({ fake: true }) }, sets: { P: 160 }, ...extraEnv };
  sandbox.window.KIT.scenes.chameleon(THREE, env);
  return added;
}

// Runs the page's data check (engine/data.js) on a storyboard. Returns the data it sets, or the error it throws.
function runData(storyboard) {
  const el = () => ({ innerHTML: '', style: {}, classList: { add() {} } });
  const sandbox = { window: { STORYBOARD: storyboard }, document: { getElementById: el } };
  vm.createContext(sandbox);
  try {
    vm.runInContext(fs.readFileSync(DATA, 'utf8'), sandbox, { filename: DATA });
  } catch (err) {
    return { error: err, data: sandbox.window.KIT.data };
  }
  return { error: null, data: sandbox.window.KIT.data };
}

test('stars left out: the scene draws one set of 1,200 stars, as before', () => {
  const added = runLegacy({});
  assert.equal(added.length, 1, 'one object added');
  assert.equal(added[0].isPoints, true);
  assert.equal(added[0].geometry.attributes.position.array.length, 1200 * 3, '1,200 points, three numbers each');
});

test('stars true: the same as left out', () => {
  const absent = runLegacy({});
  const yes = runLegacy({ stars: true });
  assert.equal(yes.length, 1);
  assert.equal(yes[0].geometry.attributes.position.array.length, absent[0].geometry.attributes.position.array.length);
  const a = absent[0].geometry.attributes.position.array, b = yes[0].geometry.attributes.position.array;
  for (let i = 0; i < a.length; i++) assert.ok(Object.is(a[i], b[i]), `position ${i} is the same (Object.is)`);
});

test('stars false: the scene draws no stars at all (nothing is added to the scene)', () => {
  const added = runLegacy({ stars: false });
  assert.equal(added.length, 0, 'no points object is added');
});

test('the page passes the switch to the legacy scene, and the switch is read from the storyboard', () => {
  const core = fs.readFileSync(CORE, 'utf8');
  assert.match(core, /K\.scenes\.chameleon\(THREE, \{ scene, sprites, sets, stars: D\.STARS \}\);/);
  const legacy = fs.readFileSync(LEGACY, 'utf8');
  assert.match(legacy, /if \(env\.stars !== false\) \{/, 'the stars are drawn unless the switch is exactly false');
});

test('the page data check: stars true, false and left out are accepted and set STARS (left out = true)', () => {
  const base = clone(SB);
  for (const [value, want] of [[undefined, true], [true, true], [false, false]]) {
    const d = clone(base);
    if (value === undefined) delete d.stars; else d.stars = value;
    const r = runData(d);
    assert.equal(r.error, null, `stars ${value}: no error (${r.error && r.error.message})`);
    assert.equal(r.data.ok, true);
    assert.equal(r.data.STARS, want, `stars ${value}: STARS is ${want}`);
  }
});

test('the page refuses a non-boolean stars with its own message naming the field (yes, 1, null, text, list)', () => {
  for (const value of ['yes', 1, null, [], 'false']) {
    const d = clone(SB);
    d.stars = value;
    const r = runData(d);
    assert.ok(r.error, `stars ${JSON.stringify(value)} is refused`);
    assert.equal(r.data.ok, false);
    assert.ok(r.data.problems.includes('"stars" has the wrong type (expected true or false)'), JSON.stringify(r.data.problems));
  }
});

test('the storyboard checker accepts stars true, false and left out', () => {
  for (const value of [undefined, true, false]) {
    const d = clone(SB);
    if (value === undefined) delete d.stars; else d.stars = value;
    assert.deepEqual(validateStoryboard(d), [], `stars ${value}`);
    assert.deepEqual(problemList(d), [], `full validator, stars ${value}`);
  }
});

test('the storyboard checker and the full validator refuse a non-boolean stars, and name the path', () => {
  for (const value of ['yes', 1, null]) {
    const d = clone(SB);
    d.stars = value;
    const quick = validateStoryboard(d);
    assert.ok(quick.some(p => new RegExp(`^stars: wrong value .* \\(expected true or false`).test(p)), JSON.stringify(quick));
    const full = problemList(d);
    assert.ok(full.some(p => /^stars: /.test(p)), `full validator names stars: ${JSON.stringify(full)}`);
  }
});

test('the whole-storyboard schema has stars as an optional boolean, and refuses a text value', () => {
  const schema = buildStoryboardSchema();
  assert.equal(schema.properties.stars.type, 'boolean');
  assert.ok(!schema.required.includes('stars'), 'stars is optional');
  assert.deepEqual(check(schema.properties.stars, true), []);
  assert.deepEqual(check(schema.properties.stars, false), []);
  assert.ok(check(schema.properties.stars, 'yes').length > 0, 'text is refused');
});

test('the chameleon storyboard leaves stars out (so the chameleon draws them, as it always did)', () => {
  assert.equal('stars' in SB, false);
  const text = fs.readFileSync(SB_FILE, 'utf8');
  assert.doesNotMatch(text, /"stars"\s*:/, 'the file does not mention stars');
});
