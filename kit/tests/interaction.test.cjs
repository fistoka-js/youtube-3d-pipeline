// Scene type interaction (kit/template/scenes/interaction.js): its schema, its anchors, its errors, and its numbers (checked
// against the old chameleon expressions from the reference code, bit for bit, using the real engine maths). No browser needed.
// Run with: node --test tests/interaction.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const { seg, lin, popE } = require('../template/engine/math.js');
const mod = require('../template/scenes/interaction.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'interaction');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "interaction" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));
// Escapes text so it can sit inside a regular expression as plain text (the label has brackets, parentheses and quotes).
const esc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// The times and values the stage 1 chameleon scene used for the two icons (HEAD: scenes/chameleon_legacy.js, set A).
const LEGACY = {
  x: { on: 3.22, popTo: 3.55, outFrom: 5.1, outTo: 5.5, position: [-1.0, 2.3, 2.6], color: 0xff3b3b, size: 1.6 },
  q: { inFrom: 5.35, inTo: 5.7, outFrom: 6.4, outTo: 6.75, finFrom: 58, finTo: 58.4, position: [1.1, 3.5, 2.4], color: 0xffe14d, size: 1.5 },
};

// Every anchor in the scene, with the path it sits at (the window and each time used by an icon).
function anchorsIn(scene) {
  const found = [['window.from', scene.window.from], ['window.to', scene.window.to],
    ['params.x.on', scene.params.x.on], ['params.x.pop_to', scene.params.x.pop_to],
    ['params.x.opacity[0][0].out.from', scene.params.x.opacity[0][0].out.from], ['params.x.opacity[0][0].out.to', scene.params.x.opacity[0][0].out.to]];
  const q = scene.params.q.opacity;
  found.push(['params.q.opacity[0][0].in.from', q[0][0].in.from], ['params.q.opacity[0][0].in.to', q[0][0].in.to]);
  found.push(['params.q.opacity[0][1].out.from', q[0][1].out.from], ['params.q.opacity[0][1].out.to', q[0][1].out.to]);
  found.push(['params.q.opacity[1][0].in.from', q[1][0].in.from], ['params.q.opacity[1][0].in.to', q[1][0].in.to]);
  return found;
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-interaction-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// Fake sprite helpers for the build: a real THREE.Sprite, and a setSprite that records what the scene sets.
function fakeSprites(THREE) {
  const calls = [];
  return {
    calls,
    canvasTex: () => new THREE.Texture(),
    makeSprite: (kind, color, size) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity: 0 }));
      s.userData.size = size; s.visible = false; s.kind = kind; return s;
    },
    setSprite: (s, opacity, pop = 1) => { calls.push({ sprite: s, opacity, pop }); s.visible = opacity > 0.01; s.material.opacity = opacity; },
  };
}

test('the module registers as interaction, with a schema and a build function', () => {
  assert.equal(mod.type, 'interaction');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
  assert.deepEqual(mod.KINDS, ['q', 'x', 'heart', 'sun', 'bolt']);
});

test('kit/schema/scenes/interaction.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'interaction.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard interaction params pass the schema', () => {
  assert.deepEqual(check(mod.schema, SCENE.params), []);
});

test('the schema refuses broken params (missing icon, unknown field, bad sprite, bad colour, bad band, bad anchor, bob not true or false)', () => {
  const cases = {
    'a missing icon (q)': p => { delete p.q; },
    'an unknown field on an icon': p => { p.x.speed = 3; },
    'a sprite that is not in the list': p => { p.x.sprite = 'star'; },
    'a colour with no name or hex form': p => { p.q.color = '#12'; },
    'a position with two numbers': p => { p.x.position = [1, 2]; },
    'a size that is negative': p => { p.q.size = -1; },
    'bob as text': p => { p.q.bob = 'yes'; },
    'an empty band list': p => { p.q.opacity = []; },
    'a ramp with both in and out': p => { p.q.opacity[1][0] = { in: p.q.opacity[1][0].in, out: p.q.opacity[1][0].in }; },
    'a word anchor with occ 0': p => { p.x.on.occ = 0; },
    'a window missing "to"': p => { delete p.q.opacity[1][0].in.to; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan gives the legacy chameleon times exactly (bit for bit), for every window end and ramp end', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  const same = (got, want, name) => {
    assert.ok(Object.is(got, want), `${name}: ${got} must be the same double as ${want}`);
  };
  same(P.x.on, LEGACY.x.on, 'x.on');
  same(P.x.popTo, LEGACY.x.popTo, 'x.pop_to');
  same(P.x.bands[0][0][1], LEGACY.x.outFrom, 'x out from');
  same(P.x.bands[0][0][2], LEGACY.x.outTo, 'x out to');
  same(P.q.bands[0][0][1], LEGACY.q.inFrom, 'q in from');
  same(P.q.bands[0][0][2], LEGACY.q.inTo, 'q in to');
  same(P.q.bands[0][1][1], LEGACY.q.outFrom, 'q out from');
  same(P.q.bands[0][1][2], LEGACY.q.outTo, 'q out to');
  same(P.q.bands[1][0][1], LEGACY.q.finFrom, 'q finale from');
  same(P.q.bands[1][0][2], LEGACY.q.finTo, 'q finale to');
  assert.equal(P.q.on, null, 'the question icon has no switch-on time (the legacy code had none)');
});

test('every time in the interaction scene is a word anchor, except the two window ends (plain times, see kit/README.md)', () => {
  const list = anchorsIn(SCENE);
  assert.equal(list.length, 12, 'two window ends, two icon anchors for x, and six ramp ends for x and q');
  const timeAnchors = list.filter(([, a]) => 'time' in a).map(([p]) => p);
  assert.deepEqual(timeAnchors, ['window.from', 'window.to'], 'only the window ends are plain times (no caption edge is within 0.3 s)');
  assert.equal(list.filter(([, a]) => 'word' in a).length, 10, 'word anchors');
  for (const [p, a] of list) assert.ok(resolve(a, SB.words, LABEL) >= 0, p);
});

test('the other values are the chameleon values: colours, positions, sizes, bob and pulse, and set A', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.x.color, LEGACY.x.color);
  assert.equal(P.q.color, LEGACY.q.color);
  assert.deepEqual(P.x.position, LEGACY.x.position);
  assert.deepEqual(P.q.position, LEGACY.q.position);
  assert.equal(P.x.size, LEGACY.x.size);
  assert.equal(P.q.size, LEGACY.q.size);
  assert.equal(P.x.bob, false);
  assert.equal(P.x.pulse, false);
  assert.equal(P.q.bob, true);
  assert.equal(P.q.pulse, true);
  assert.equal(SCENE.set, 'A');
  assert.equal(SB.sets.A, 0, 'set A sits at x = 0, where the legacy group gA was');
});

test('update gives the legacy numbers at many times: x opacity and pop, q opacity, pulse and bob (bit for bit)', async () => {
  const THREE = await loadThree();
  const sp = fakeSprites(THREE);
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: sp, materials: {} });
  const xSprite = made.group.children[0], qSprite = made.group.children[1];
  // Edges and middles of every ramp, the switch-on, and the finale.
  const times = [0, 1, 3.21, 3.22, 3.23, 3.3, 3.55, 4, 5.09, 5.1, 5.3, 5.35, 5.5, 5.7, 6.4, 6.6, 6.75, 7, 7.8, 30, 54.8, 55.1,
    55.2, 56, 57.99, 58, 58.2, 58.4, 58.6, 61.1];
  for (const t of times) {
    sp.calls.length = 0;
    made.update(t);
    assert.equal(sp.calls.length, 2, `two icons at ${t}`);
    const [cx, cq] = sp.calls;
    assert.equal(cx.sprite, xSprite, 'the first call is the x icon');
    assert.equal(cq.sprite, qSprite, 'the second call is the question icon');
    // The red x: opacity 1 - seg(5.1, 5.5) after 3.22 (else 0), and the pop curve from 3.22 to 3.55.
    assert.ok(Object.is(cx.opacity, t > 3.22 ? (1 - seg(t, 5.1, 5.5)) : 0), `x opacity at ${t}`);
    assert.ok(Object.is(cx.pop, popE(lin(t, 3.22, 3.55))), `x pop at ${t}`);
    // The question icon: the finale switch (t >= 55.2) or the first blink with its fade-out.
    const fin = t >= 55.2;
    const qOp = fin ? seg(t, 58, 58.4) : seg(t, 5.35, 5.7) * (1 - seg(t, 6.4, 6.75));
    assert.ok(Object.is(cq.opacity, qOp), `question opacity at ${t}`);
    assert.ok(Object.is(cq.pop, 1 + .06 * Math.sin(t * 5)), `question pulse at ${t}`);
    assert.ok(Object.is(qSprite.position.y, 3.5 + Math.sin(t * 3) * .12), `question bob at ${t}`);
    assert.equal(qSprite.position.x, 1.1, 'the question icon stays on its x');
    assert.equal(xSprite.position.y, 2.3, 'the x icon does not bob');
  }
  made.dispose();
});

test('update is a pure function of t: the same t gives the same numbers after other times', async () => {
  const THREE = await loadThree();
  const sp = fakeSprites(THREE);
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: sp, materials: {} });
  made.update(5.3); const first = sp.calls.slice(-2).map(c => c.opacity);
  made.update(2); made.update(58.2); made.update(5.3);
  assert.deepEqual(sp.calls.slice(-2).map(c => c.opacity), first);
  made.dispose();
});

test('a bad anchor is refused, and the message names the scene and the field', () => {
  const p = clone(SCENE.params);
  p.q.opacity[1][0].in.to = { word: 'zebra' };
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "interaction" \(scenes\[\d+\]\) q\.opacity\[1\]\[0\]\.in\.to: /);
    assert.match(err.message, /no caption word matches "zebra"/);
    return true;
  });
});

test('pop_to without on, on after pop_to, and a window whose from is not before to are refused, naming the scene', () => {
  const noOn = clone(SCENE.params); delete noOn.x.on;
  assert.throws(() => mod.plan(noOn, SB.words, LABEL), new RegExp(`${esc(LABEL)} x\\.pop_to: needs "on"`));
  const swapped = clone(SCENE.params); swapped.x.pop_to = { time: 3.0 };
  assert.throws(() => mod.plan(swapped, SB.words, LABEL), new RegExp(`${esc(LABEL)} x: "on" \\(3\\.22 s\\) must be before "pop_to" \\(3 s\\)`));
  const backwards = clone(SCENE.params); backwards.q.opacity[1][0] = { in: { from: { time: 58.4 }, to: { time: 58 } } };
  assert.throws(() => mod.plan(backwards, SB.words, LABEL), new RegExp(`${esc(LABEL)} q\\.opacity\\[1\\]\\[0\\]\\.in: "from" \\(58\\.4 s\\) must be before "to" \\(58 s\\)$`));
});

test('bands and ramps that are empty, or that hold both in and out, are refused with the exact path', () => {
  const emptyBand = clone(SCENE.params); emptyBand.q.opacity.push([]);
  assert.throws(() => mod.plan(emptyBand, SB.words, LABEL), new RegExp(`${esc(LABEL)} q\\.opacity\\[2\\]: must be a list of at least one ramp`));
  const both = clone(SCENE.params); both.x.opacity[0][0] = { in: both.x.opacity[0][0].out, out: both.x.opacity[0][0].out };
  assert.throws(() => mod.plan(both, SB.words, LABEL), new RegExp(`${esc(LABEL)} x\\.opacity\\[0\\]\\[0\\]: must have exactly one of "in" or "out" \\(you gave in, out\\)`));
  const badSprite = clone(SCENE.params); badSprite.q.sprite = 'star';
  assert.throws(() => mod.plan(badSprite, SB.words, LABEL), new RegExp(`${esc(LABEL)} q\\.sprite: must be one of q, x, heart, sun, bolt, you gave "star"`));
});

test('an unknown field, a missing icon, and a bad colour are refused, naming the scene', () => {
  const extra = clone(SCENE.params); extra.z = { sprite: 'x' };
  assert.throws(() => mod.plan(extra, SB.words, LABEL), new RegExp(`${esc(LABEL)} params: unknown field "z"`));
  const missing = clone(SCENE.params); delete missing.q;
  assert.throws(() => mod.plan(missing, SB.words, LABEL), new RegExp(`${esc(LABEL)} params: missing "q"`));
  const colour = clone(SCENE.params); colour.x.color = 'mauve';
  assert.throws(() => mod.plan(colour, SB.words, LABEL), new RegExp(`${esc(LABEL)} x\\.color: `));
});

test('build makes the two icons at the storyboard positions, colours and sizes', async () => {
  const THREE = await loadThree();
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE), materials: {} });
  assert.equal(made.group.children.length, 2, 'two sprites: the x and the question icon');
  const [xs, qs] = made.group.children;
  assert.deepEqual([xs.position.x, xs.position.y, xs.position.z], LEGACY.x.position);
  assert.deepEqual([qs.position.x, qs.position.y, qs.position.z], [1.1, 3.5, 2.4], 'the question icon starts at the bob centre (3.5)');
  assert.equal(xs.material.color.getHex(), LEGACY.x.color);
  assert.equal(qs.material.color.getHex(), LEGACY.q.color);
  assert.equal(xs.userData.size, 1.6);
  assert.equal(qs.userData.size, 1.5);
  made.dispose();
});

test('the module holds no icon colour and no chameleon time (those are storyboard values)', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'scenes', 'interaction.js'), 'utf8');
  // The module may name the constants below (the look), but no colour number and no chameleon time.
  assert.ok(!/0xff3b3b|0xffe14d|#ff3b3b|#ffe14d/i.test(src), 'no icon colour is written in the module');
  assert.ok(!/\b3\.22\b|\b5\.35\b|\b58\.4\b/.test(src), 'no chameleon time is written in the module');
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "interaction"'), []);
});

test('a colour written as a number is refused, naming the scene and the field (both icons, text only)', () => {
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const icon of ['x', 'q']) {
    const p = clone(SCENE.params);
    p[icon].color = 0xff3b3b;
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses a numeric ${icon}.color`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${escRe(LABEL)} ${icon}\\.color: a colour must be written as text`));
  }
});
