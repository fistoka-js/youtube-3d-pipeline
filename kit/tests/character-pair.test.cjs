// Scene type character_pair (kit/template/scenes/character_pair.js): its schema, its anchors, its errors, and its numbers
// (checked against the old chameleon expressions for set P, bit for bit, using the real three.js and the real chameleon model).
// No browser is needed: the chameleon's scale texture is made on a small canvas stand-in.
// Run with: node --test tests/character-pair.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const { seg, lin, lerp, hash, kf, popE } = require('../template/engine/math.js');
const colorsMod = require('../template/engine/colors.js');
const timelineMod = require('../template/engine/timeline.js');
const chameleon = require('../template/assets/chameleon.js');
const mod = require('../template/scenes/character_pair.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'character_pair');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "character_pair" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));
// Escapes text so it can sit inside a regular expression as plain text (the label has brackets, parentheses and quotes).
const esc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// The legacy set P values, copied from chameleon_legacy.js (HEAD, before group F). Times in seconds.
const LEGACY_S1 = [[45.5, .18], [46.2, .6], [46.9, .3], [47.6, .75], [48.2, .5], [48.4, .55], [49.3, .55], [49.6, 1], [50.4, 1], [51.2, .4], [51.9, .4]];
const LEGACY_S2 = [[45.5, .3], [46.5, .15], [47.5, .4], [48.2, .4], [49.0, .65], [49.3, .7], [49.7, 1], [50.4, .95], [51.2, .35], [51.9, .3]];
const LEGACY_COLOURS = { darkOlive: 0x2c3a22, grey: 0x8c9298, hearts: 0xff5f8f, bolts: 0xffe040, sunCore: 0xffc640, sunRays: 0xffa020, ghosts: 0x9aa0a6 };

// Every time anchor in the scene, with the path it sits at (the window, the skin keys, the dim, grey, hearts, bolts, sun, icons).
function anchorsIn(scene) {
  const p = scene.params;
  const found = [['window.from', scene.window.from], ['window.to', scene.window.to]];
  p.first.skin.keys.forEach((k, i) => found.push([`first.skin.keys[${i}].at`, k.at]));
  p.second.skin.keys.forEach((k, i) => found.push([`second.skin.keys[${i}].at`, k.at]));
  found.push(['first.dim.in.from', p.first.dim.in.from], ['first.dim.in.to', p.first.dim.in.to]);
  found.push(['first.dim.out.from', p.first.dim.out.from], ['first.dim.out.to', p.first.dim.out.to]);
  found.push(['grey.window.from', p.grey.window.from], ['grey.window.to', p.grey.window.to]);
  found.push(['hearts.in.from', p.hearts.in.from], ['hearts.in.to', p.hearts.in.to]);
  found.push(['hearts.out.from', p.hearts.out.from], ['hearts.out.to', p.hearts.out.to]);
  found.push(['bolts.in.from', p.bolts.in.from], ['bolts.in.to', p.bolts.in.to]);
  found.push(['bolts.out.from', p.bolts.out.from], ['bolts.out.to', p.bolts.out.to]);
  found.push(['bolts.pop.from', p.bolts.pop.from], ['bolts.pop.to', p.bolts.pop.to]);
  found.push(['sun.in.from', p.sun.in.from], ['sun.in.to', p.sun.in.to]);
  found.push(['sun.out.from', p.sun.out.from], ['sun.out.to', p.sun.out.to]);
  found.push(['icons.fade_in.from', p.icons.fade_in.from], ['icons.fade_in.to', p.icons.fade_in.to]);
  found.push(['icons.fade_out.from', p.icons.fade_out.from], ['icons.fade_out.to', p.icons.fade_out.to]);
  return found;
}

// The legacy time for each anchor path, computed the way the old code wrote it (icons: 53.4 + i * .3 is the first icon's time).
function legacyTimes() {
  const out = [['window.from', 44.6], ['window.to', 56.6]];
  LEGACY_S1.forEach(([t], i) => out.push([`first.skin.keys[${i}].at`, t]));
  LEGACY_S2.forEach(([t], i) => out.push([`second.skin.keys[${i}].at`, t]));
  out.push(['first.dim.in.from', 50.5], ['first.dim.in.to', 51.2], ['first.dim.out.from', 51.9], ['first.dim.out.to', 52.4]);
  out.push(['grey.window.from', 51.9], ['grey.window.to', 52.9]);
  out.push(['hearts.in.from', 48.2], ['hearts.in.to', 48.5], ['hearts.out.from', 49.3], ['hearts.out.to', 49.8]);
  out.push(['bolts.in.from', 49.3], ['bolts.in.to', 49.55], ['bolts.out.from', 50.3], ['bolts.out.to', 50.55]);
  out.push(['bolts.pop.from', 49.3], ['bolts.pop.to', 49.6]);
  out.push(['sun.in.from', 50.5], ['sun.in.to', 51.0], ['sun.out.from', 51.9], ['sun.out.to', 52.4]);
  out.push(['icons.fade_in.from', 51.9], ['icons.fade_in.to', 52.4], ['icons.fade_out.from', 53.4], ['icons.fade_out.to', 54.8]);
  return out;
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-pair-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// The chameleon's scale texture is drawn on a canvas. Node has no canvas, so a stand-in with the drawing calls the
// texture code makes (every call does nothing; the texture itself is only needed to exist). Installed once for this file.
function installCanvasStand() {
  if (globalThis.document) return;
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1,
    fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {},
    createRadialGradient() { return { addColorStop() {} }; },
  };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
}

// Fake sprite helpers. makeSprite and setSprite have the same formulas as assets/sprites.js (the real ones run in the browser,
// where the regression checks the pictures); the icon textures are not needed to check the numbers.
function fakeSprites(THREE) {
  return {
    canvasTex: () => new THREE.Texture(),
    iconTex: () => new THREE.Texture(),
    makeSprite: (kind, color, size) => {
      const m = new THREE.SpriteMaterial({ color, transparent: true, depthTest: false, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(m); s.scale.setScalar(size); s.renderOrder = 20; s.userData.size = size; s.visible = false; return s;
    },
    setSprite: (s, opacity, pop = 1) => { s.visible = opacity > 0.01; s.material.opacity = opacity; s.scale.setScalar(s.userData.size * pop); },
  };
}

// Builds the scene, and records every chameleon the scene makes: each setColor and look call is written into `spy`.
async function buildWithSpy(params, label = LABEL) {
  const THREE = await loadThree();
  installCanvasStand();
  const spy = { chameleons: [] };
  const orig = chameleon.makeChameleon2;
  chameleon.makeChameleon2 = (T) => {
    const h = orig(T); const rec = { colour: null, emis: null, lookPhase: null, look: null };
    const setColor = h.setColor, look = h.look;
    h.setColor = (c, emis) => { rec.colour = [c.r, c.g, c.b]; rec.emis = emis; setColor(c, emis); };
    h.look = (t, ph) => { rec.lookPhase = ph; look(t, ph); };
    spy.chameleons.push({ h, rec });
    return h;
  };
  let built;
  try {
    built = mod.build(params, { THREE, words: SB.words, label, sprites: fakeSprites(THREE) });
  } finally {
    chameleon.makeChameleon2 = orig;
  }
  return { THREE, built, spy };
}

// The legacy per-frame numbers, written with the legacy expressions and literals (the old updP, chameleon_legacy.js at HEAD).
// Returns what the old code wrote into the objects at time t (only called while the set is shown).
function legacyFrame(THREE, t) {
  const grey = new THREE.Color(LEGACY_COLOURS.grey), dark = new THREE.Color(LEGACY_COLOURS.darkOlive);
  const dk = seg(t, 50.5, 51.2) * (1 - seg(t, 51.9, 52.4)), ds = seg(t, 51.9, 52.9);
  const c1 = colorsMod.wlColor(kf(LEGACY_S1, t), new THREE.Color()).lerp(dark, dk).lerp(grey, ds);
  const c2 = colorsMod.wlColor(kf(LEGACY_S2, t), new THREE.Color()).lerp(grey, ds);
  const hv = seg(t, 48.2, 48.5) * (1 - seg(t, 49.3, 49.8));
  const hearts = [];
  for (let i = 0; i < 6; i++) {
    const ph = ((t - 48.2) * 1.1 + i / 6) % 1, x = lerp(1.0, -1.0, ph) + Math.sin(ph * 9 + i) * .35, y = lerp(3.2, -1.8, ph);
    const op = hv * Math.sin(ph * Math.PI);
    hearts.push({ x, y, opacity: op, visible: op > .01, scale: 1.0 * ((.6 + .5 * Math.sin(ph * Math.PI)) * (1 + .12 * Math.sin(t * 12 + i))) });
  }
  const bv = seg(t, 49.3, 49.55) * (1 - seg(t, 50.3, 50.55));
  const bolts = [0, 1].map(i => {
    const op = bv * (.75 + .25 * Math.sin(t * 30 + i * 2));
    return { opacity: op, visible: op > .01, scale: 2.3 * (popE(lin(t, 49.3, 49.6)) * (1 + .08 * Math.sin(t * 25 + i))) };
  });
  const sv = seg(t, 50.5, 51.0) * (1 - seg(t, 51.9, 52.4));
  const sun = { visible: sv > .01, scale: sv * .7, rotZ: t * .6 };
  const icons = [0, 1, 2].map(i => {
    const op = .75 * seg(t, 51.9, 52.4) * (1 - seg(t, 53.4 + i * .3, 54.8 + i * .3));
    return { opacity: op, visible: op > .01, scale: 1.5 * (1 + .06 * Math.sin(t * 3 + i)) };
  });
  return {
    c1: [c1.r, c1.g, c1.b], c2: [c2.r, c2.g, c2.b], glow1: .1 * (1 - ds), glow2: .1 * (1 - ds),
    rot1: Math.sin(t * 1.3) * .03, rot2: Math.sin(t * 1.1 + 1) * .03,
    hearts, bolts, sun, icons,
  };
}

test('the module registers as character_pair, with a schema and a build function', () => {
  assert.equal(mod.type, 'character_pair');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
});

test('kit/schema/scenes/character_pair.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'character_pair.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard character_pair params pass the schema, and the scene is listed last, in set P', () => {
  assert.equal(SCENE_INDEX, SB.scenes.length - 1);
  assert.deepEqual(check(mod.schema, SCENE.params), []);
  assert.equal(SCENE.set, 'P');
  assert.equal(SB.sets.P, 160);
});

test('the schema refuses broken params (missing field, unknown field, bad counts, bad kind, bad colour, bad key value, null dim)', () => {
  const cases = {
    'a missing field (sun)': p => { delete p.sun; },
    'an unknown field': p => { p.speed = 3; },
    'no hearts': p => { p.hearts.count = 0; },
    'thirteen hearts': p => { p.hearts.count = 13; },
    'a fractional count': p => { p.hearts.count = 2.5; },
    'a picture kind of "x"': p => { p.icons.list[0].kind = 'x'; },
    'five bolt positions': p => { p.bolts.positions = Array.from({ length: 5 }, () => [0, 0, 0]); },
    'no icons': p => { p.icons.list = []; },
    'a numeric colour': p => { p.grey.colour = 0x8c9298; },
    'a colour with no name or hex form': p => { p.sun.colour = '#12'; },
    'a skin key above 1': p => { p.first.skin.keys[0].v = 1.5; },
    'a negative size': p => { p.hearts.size = -1; },
    'a null dim': p => { p.first.dim = null; },
    'a word anchor with occ 0': p => { p.first.skin.keys[0].at.occ = 0; },
    'a window missing "to"': p => { delete p.bolts.pop.to; },
    'a position of two numbers': p => { p.sun.position = [2.1, 2.9]; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('a numeric colour is refused in each colour field: by the schema and by plan, naming the scene and the field', () => {
  const fields = {
    'first.dim.colour': p => { p.first.dim.colour = 0x2c3a22; },
    'grey.colour': p => { p.grey.colour = 0x8c9298; },
    'hearts.colour': p => { p.hearts.colour = 0xff5f8f; },
    'bolts.colour': p => { p.bolts.colour = 0xffe040; },
    'sun.colour': p => { p.sun.colour = 0xffc640; },
    'sun.ray_colour': p => { p.sun.ray_colour = 0xffa020; },
    'icons.colour': p => { p.icons.colour = 0x9aa0a6; },
  };
  for (const [field, set] of Object.entries(fields)) {
    const p = clone(SCENE.params);
    set(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse a numeric ${field}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.PairError, `${field}: a PairError`);
      assert.ok(err.message.startsWith(`${LABEL} ${field}: `), `${field}: names the scene and the field (${err.message})`);
      assert.match(err.message, /a number is not accepted/);
      return true;
    });
  }
  assert.doesNotThrow(() => mod.plan(clone(SCENE.params), SB.words, LABEL), 'the chameleon colours (text) plan');
});

test('plan enforces every limit the schema states: each case is refused by the schema and by plan (with a message naming the param)', () => {
  const cases = {
    'hearts.count 0': [p => { p.hearts.count = 0; }, 'hearts.count: must be a whole number from 1 to 12'],
    'hearts.count 13': [p => { p.hearts.count = 13; }, 'hearts.count: must be a whole number from 1 to 12'],
    'a skin key above 1': [p => { p.first.skin.keys[0].v = 1.5; }, 'first.skin.keys[0].v: must be a number from 0 to 1'],
    'a skin key below 0': [p => { p.second.skin.keys[1].v = -0.1; }, 'second.skin.keys[1].v: must be a number from 0 to 1'],
    'a key with an ease': [p => { p.first.skin.keys[0].ease = 'step'; }, 'first.skin.keys[0]: unknown field "ease"'],
    'a negative scale': [p => { p.first.scale = -1; }, 'first.scale: must be a number 0 or more'],
    'a negative bolt size': [p => { p.bolts.size = -2; }, 'bolts.size: must be a number 0 or more'],
    'a negative sun size': [p => { p.sun.size = -0.5; }, 'sun.size: must be a number 0 or more'],
    'a negative fade-out stagger': [p => { p.icons.fade_out.stagger = -0.3; }, 'icons.fade_out.stagger: must be a number 0 or more'],
    'no bolt positions': [p => { p.bolts.positions = []; }, 'bolts.positions: must be a list of 1 to 4 positions'],
    'five bolt positions': [p => { p.bolts.positions = Array.from({ length: 5 }, () => [0, 0, 0]); }, 'bolts.positions: must be a list of 1 to 4 positions'],
    'nine icons': [p => { p.icons.list = Array.from({ length: 9 }, () => clone(p0().icons.list[0])); }, 'icons.list: must be a list of 1 to 8 pictures'],
    'an icon kind of "x"': [p => { p.icons.list[1].kind = 'x'; }, 'icons.list[1].kind: must be "heart", "bolt" or "sun"'],
    'a dim with no colour': [p => { delete p.first.dim.colour; }, 'first.dim: missing "colour"'],
    'a window backwards': [p => { p.grey.window = { from: { time: 52.9 }, to: { time: 51.9 } }; }, 'grey.window: "from" (52.9 s) must be before "to" (51.9 s)'],
  };
  function p0() { return clone(SCENE.params); }
  for (const [name, [break_, text]] of Object.entries(cases)) {
    const p = p0();
    break_(p);
    // A window whose "from" is after its "to" is not a schema matter (JSON Schema cannot compare two times), so only plan refuses it.
    if (!text.includes('must be before')) assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.PairError || err instanceof AnchorError, `${name}: a scene error`);
      assert.ok(err.message.startsWith(LABEL) || err.message.includes(LABEL), `${name}: names the scene (${err.message})`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    });
  }
  // The edges the schema allows are accepted by both.
  const edges = {
    'count 1 and 12': p => { p.hearts.count = 1; p.bolts.positions = [[0, 0, 0]]; },
    'skin values 0 and 1': p => { p.first.skin.keys[0].v = 0; p.first.skin.keys[1].v = 1; },
    'stagger and sizes 0': p => { p.icons.fade_out.stagger = 0; p.hearts.size = 0; p.sun.size = 0; },
    'scale 0': p => { p.first.scale = 0; },
    'a second character with no dim': p => { delete p.second.dim; },
  };
  for (const [name, break_] of Object.entries(edges)) {
    const p = p0();
    break_(p);
    assert.deepEqual(check(mod.schema, p), [], `schema accepts ${name}`);
    assert.doesNotThrow(() => mod.plan(p, SB.words, LABEL), `plan accepts ${name}`);
  }
});

test('every time in the character_pair scene is a word anchor (47 of 47), and none is a plain time', () => {
  const list = anchorsIn(SCENE);
  assert.equal(list.length, 47, 'the scene has 47 time anchors');
  assert.equal(list.filter(([, a]) => 'word' in a).length, 47, 'word anchors');
  assert.equal(list.filter(([, a]) => 'time' in a).length, 0, 'plain time anchors');
  for (const [p, a] of list) assert.ok(resolve(a, SB.words, LABEL) >= 0, p);
});

test('the anchors resolve to exactly the legacy times (Object.is, one by one, all 47)', () => {
  const byPath = new Map(anchorsIn(SCENE));
  const want = legacyTimes();
  assert.equal(want.length, 47);
  for (const [p, t] of want) {
    const got = resolve(byPath.get(p), SB.words, LABEL);
    assert.ok(Object.is(got, t), `${p}: ${got} must be the same double as ${t}`);
  }
});

test('the other values are the chameleon values (positions, turns, sizes, colours, counts, the picture list)', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.deepEqual(P.first.position, [-0.4, 2.9, 0]);
  assert.equal(P.first.yaw, -0.3);
  assert.equal(P.first.scale, 0.72);
  assert.deepEqual(P.second.position, [0.4, -2.3, 0]);
  assert.ok(Object.is(P.second.yaw, Math.PI + .3), 'second yaw is PI + .3, the same double as the old code');
  assert.equal(P.second.scale, 0.72);
  assert.equal(P.first.dim.colour, LEGACY_COLOURS.darkOlive);
  assert.equal(P.second.dim, null, 'the second character is not dimmed (the old code dimmed only chameleon 1)');
  assert.equal(P.grey.colour, LEGACY_COLOURS.grey);
  assert.equal(P.hearts.count, 6);
  assert.equal(P.hearts.colour, LEGACY_COLOURS.hearts);
  assert.equal(P.hearts.size, 1.0);
  assert.deepEqual(P.hearts.from, [1.0, 3.2]);
  assert.deepEqual(P.hearts.to, [-1.0, -1.8]);
  assert.equal(P.hearts.z, 1.0);
  assert.equal(P.bolts.colour, 0xffe040);
  assert.equal(P.bolts.size, 2.3);
  assert.deepEqual(P.bolts.positions, [[-0.5, 0.2, 1.2], [0.5, 0.2, 1.2]]);
  assert.deepEqual(P.sun.position, [-1.8, 4.1, 0.4]);
  assert.equal(P.sun.colour, LEGACY_COLOURS.sunCore);
  assert.equal(P.sun.rayColour, LEGACY_COLOURS.sunRays);
  assert.equal(P.sun.size, 0.7);
  assert.equal(P.icons.colour, LEGACY_COLOURS.ghosts);
  assert.equal(P.icons.size, 1.5);
  assert.equal(P.icons.z, 1.4);
  assert.equal(P.icons.fadeOutStagger, 0.3);
  assert.deepEqual(P.icons.list.map(i => [i.kind, i.x, i.y]), [['heart', -1.0, .7], ['bolt', 0, -.2], ['sun', 1.0, .9]]);
  assert.equal(P.first.skin.keys.length, 11);
  assert.equal(P.second.skin.keys.length, 10);
  LEGACY_S1.forEach(([t, v], i) => { assert.ok(Object.is(P.first.skin.keys[i].t, t), `first key ${i} time`); assert.equal(P.first.skin.keys[i].v, v); });
  LEGACY_S2.forEach(([t, v], i) => { assert.ok(Object.is(P.second.skin.keys[i].t, t), `second key ${i} time`); assert.equal(P.second.skin.keys[i].v, v); });
});

test('timeline: the scene sits at set P (x = 160) and is shown only inside its window (44.6 s to 56.6 s)', async () => {
  // In Node the timeline knows no scene types until they register (the browser does this in the page's script order).
  if (!Object.prototype.hasOwnProperty.call(timelineMod.types, 'character_pair')) timelineMod.register(mod);
  const THREE = await loadThree();
  installCanvasStand();
  const scene = new THREE.Scene();
  const tl = timelineMod.build([{ type: 'character_pair', window: SCENE.window, set: 'P', params: SCENE.params }],
    { THREE, scene, words: SB.words, sprites: fakeSprites(THREE), materials: {}, sets: SB.sets });
  const group = scene.children[0];
  assert.equal(group.position.x, 160, 'set P is at x = 160');
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[44.6, 56.6]]);
  for (const [t, on] of [[44.6, false], [44.61, true], [56.59, true], [56.6, false]]) {
    tl.update(t);
    assert.equal(group.visible, on, `visible at ${t}`);
  }
  tl.dispose();
});

test('build makes the parts in the legacy order: two characters, six hearts, two bolts, the sun (core, then eight rays), three pictures', async () => {
  const { built, spy } = await buildWithSpy(SCENE.params);
  const root = built.group;
  assert.equal(spy.chameleons.length, 2, 'two characters');
  assert.equal(root.children.length, 2 + 6 + 2 + 1 + 3, 'two characters, six hearts, two bolts, the sun, three pictures');
  assert.equal(root.children[0], spy.chameleons[0].h.group, 'the first character comes first');
  assert.equal(root.children[1], spy.chameleons[1].h.group, 'the second character comes second');
  for (let i = 2; i < 8; i++) assert.equal(root.children[i].type, 'Sprite', `child ${i} is a heart sprite`);
  for (let i = 8; i < 10; i++) assert.equal(root.children[i].type, 'Sprite', `child ${i} is a bolt sprite`);
  const sun = root.children[10];
  assert.equal(sun.type, 'Group', 'the sun is a group');
  assert.equal(sun.children.length, 9, 'the core and eight rays');
  for (let i = 11; i < 14; i++) assert.equal(root.children[i].type, 'Sprite', `child ${i} is a grey picture`);
  built.dispose();
});

// The legacy set P numbers, at the times that matter: the window, every ramp and key edge, and a regular step through the scene.
function testTimes() {
  const ts = [];
  for (let t = 44.65; t < 56.6; t += .25) ts.push(t);
  for (const [, t] of legacyTimes()) ts.push(t - .01, t + .01);
  for (const t of [48.2, 49.6, 50.4, 51.9, 52.9, 53.7, 54.1, 55.0]) ts.push(t);
  return ts.filter(t => t > 44.6 && t < 56.6);
}

test('update gives the legacy numbers, bit for bit, at many times in the window (colours, looks, turns, hearts, bolts, sun, pictures)', async () => {
  const { THREE, built, spy } = await buildWithSpy(SCENE.params);
  const root = built.group;
  const [first, second] = spy.chameleons;
  const hearts = root.children.slice(2, 8), bolts = root.children.slice(8, 10), sun = root.children[10], icons = root.children.slice(11, 14);
  for (const t of testTimes()) {
    built.update(t);
    const L = legacyFrame(THREE, t);
    assert.ok(first.rec.colour && second.rec.colour, `colours written at ${t}`);
    assert.ok(Object.is(first.rec.colour[0], L.c1[0]) && Object.is(first.rec.colour[1], L.c1[1]) && Object.is(first.rec.colour[2], L.c1[2]), `first colour at ${t}`);
    assert.ok(Object.is(second.rec.colour[0], L.c2[0]) && Object.is(second.rec.colour[1], L.c2[1]) && Object.is(second.rec.colour[2], L.c2[2]), `second colour at ${t}`);
    assert.ok(Object.is(first.rec.emis, L.glow1), `first glow at ${t}`);
    assert.ok(Object.is(second.rec.emis, L.glow2), `second glow at ${t}`);
    assert.equal(first.rec.lookPhase, 0, 'first eyes phase');
    assert.equal(second.rec.lookPhase, 2, 'second eyes phase');
    assert.ok(Object.is(first.h.group.rotation.z, L.rot1), `first turn at ${t}`);
    assert.ok(Object.is(second.h.group.rotation.z, L.rot2), `second turn at ${t}`);
    L.hearts.forEach((w, i) => {
      const h = hearts[i];
      assert.ok(Object.is(h.position.x, w.x) && Object.is(h.position.y, w.y) && Object.is(h.position.z, 1.0), `heart ${i} place at ${t}`);
      assert.equal(h.visible, w.visible, `heart ${i} visible at ${t}`);
      assert.ok(Object.is(h.material.opacity, w.opacity), `heart ${i} opacity at ${t}`);
      assert.ok(Object.is(h.scale.x, w.scale), `heart ${i} size at ${t}`);
    });
    L.bolts.forEach((w, i) => {
      const b = bolts[i];
      assert.equal(b.visible, w.visible, `bolt ${i} visible at ${t}`);
      assert.ok(Object.is(b.material.opacity, w.opacity), `bolt ${i} opacity at ${t}`);
      assert.ok(Object.is(b.scale.x, w.scale), `bolt ${i} size at ${t}`);
    });
    assert.equal(sun.visible, L.sun.visible, `sun visible at ${t}`);
    assert.ok(Object.is(sun.scale.x, L.sun.scale), `sun size at ${t}`);
    assert.ok(Object.is(sun.rotation.z, L.sun.rotZ), `sun turn at ${t}`);
    L.icons.forEach((w, i) => {
      const s = icons[i];
      assert.equal(s.visible, w.visible, `picture ${i} visible at ${t}`);
      assert.ok(Object.is(s.material.opacity, w.opacity), `picture ${i} opacity at ${t}`);
      assert.ok(Object.is(s.scale.x, w.scale), `picture ${i} size at ${t}`);
    });
  }
  built.dispose();
});

test('update is a pure function of t: the same t gives the same numbers after other times', async () => {
  const { built, spy } = await buildWithSpy(SCENE.params);
  const first = spy.chameleons[0];
  built.update(50.2); const a = [first.rec.colour.slice(), first.rec.emis, first.h.group.rotation.z];
  built.update(45); built.update(53.9); built.update(47.1);
  built.update(50.2);
  assert.deepEqual([first.rec.colour, first.rec.emis, first.h.group.rotation.z], a);
  built.dispose();
});

test('the module holds no chameleon colour and no chameleon time (those are storyboard values)', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'scenes', 'character_pair.js'), 'utf8');
  const code = src.replace(/\/\/.*$/gm, '');
  for (const hex of ['2c3a22', '8c9298', 'ff5f8f', 'ffe040', 'ffc640', 'ffa020', '9aa0a6']) {
    assert.ok(!new RegExp(`0x${hex}|#${hex}`, 'i').test(code), `no colour ${hex} in the module`);
  }
  // The decimal times of set P (a bare whole number such as 16 is not checked: it is also a count or a look value).
  const times = ['44.6', '56.6', '45.5', '46.2', '46.9', '47.6', '48.4', '49.55', '49.6', '50.3', '50.55', '51.9', '52.4', '52.9',
    '53.4', '54.8', '48.5', '49.8', '50.5', '51.2', '51.0', '49.7', '49.0', '47.5', '46.5', '48.2'];
  for (const tm of times) {
    assert.ok(!new RegExp(`(^|[^0-9.])${tm.replace('.', '\\.')}(?![0-9])`).test(code), `no time ${tm} written in the module code`);
  }
});

test('dim is allowed on the first character only: a dim on the second is refused by the schema and by plan (named), and build never reads it', () => {
  const p = clone(SCENE.params);
  p.second.dim = { colour: '#2c3a22', in: { from: { time: 50.5 }, to: { time: 51.2 } }, out: { from: { time: 51.9 }, to: { time: 52.4 } } };
  assert.ok(check(mod.schema, p).length > 0, 'schema refuses dim on the second character');
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
    assert.ok(err instanceof mod.PairError, 'a PairError');
    assert.equal(err.message, `${LABEL} second.dim: only the first character can be dimmed (remove "dim" from "second")`);
    return true;
  });
  assert.doesNotThrow(() => mod.plan(clone(SCENE.params), SB.words, LABEL), 'the chameleon params (dim on first only) plan');
});

test('an unknown colour name is refused with the names this module accepts (text only; the message does not offer numbers)', () => {
  const p = clone(SCENE.params);
  p.sun.colour = 'mauve';
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
    assert.ok(err instanceof mod.PairError, 'a PairError');
    assert.ok(err.message.startsWith(`${LABEL} sun.colour: "mauve" is not a colour this module knows`), err.message);
    assert.ok(err.message.includes('"#rgb" or "#rrggbb" text'), err.message);
    assert.ok(!/whole number/.test(err.message), 'no mention of whole numbers');
    return true;
  });
});

test('the eight sun rays sit at the legacy angles, bit for bit (the step is one turn over RAY_COUNT, which equals PI / 4 for 8 rays)', async () => {
  const { built } = await buildWithSpy(SCENE.params);
  const sun = built.group.children[10];
  for (let i = 0; i < 8; i++) {
    const ray = sun.children[1 + i];
    const a = i * Math.PI / 4;                       // the legacy expression
    assert.ok(Object.is(ray.rotation.z, a - Math.PI / 2), `ray ${i} rotation`);
    assert.ok(Object.is(ray.position.x, Math.cos(a) * .85) && Object.is(ray.position.y, Math.sin(a) * .85), `ray ${i} position`);
  }
  built.dispose();
});

test('a character_pair with the chameleon params builds and disposes with no error, and a second build is separate', async () => {
  const a = await buildWithSpy(SCENE.params);
  const b = await buildWithSpy(SCENE.params);
  assert.notEqual(a.spy.chameleons[0].h.skin, b.spy.chameleons[0].h.skin, 'each build has its own character materials');
  a.built.update(50); b.built.update(50);
  a.built.dispose(); b.built.dispose();
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "character_pair"'), []);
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
  const places = [['first', 'dim', 'colour'], ['grey', 'colour'], ['hearts', 'colour'], ['bolts', 'colour'], ['sun', 'colour'],
    ['sun', 'ray_colour'], ['icons', 'colour']];
  for (const path of places) {
    const where = path.join('.');
    const p = withAt(path, 0x2c3a22);
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses a numeric ${where}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${escRe(LABEL)} ${escRe(where)}: must be text, a hex colour`), where);
  }
});
