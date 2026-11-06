// Scene type layer_stack (kit/template/scenes/layer_stack.js): its schema, its anchors, its errors, and its numbers (checked
// against the old chameleon expressions, using the real three.js from kit/vendor). No browser needed.
// Run with: node --test tests/layer-stack.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const { seg, lin, lerp, hash, kf } = require('../template/engine/math.js');
const timelineMod = require('../template/engine/timeline.js');
const mod = require('../template/scenes/layer_stack.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'layer_stack');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "layer_stack" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));
// Escapes text so it can sit inside a regular expression as plain text (the label has brackets, parentheses and quotes).
const esc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// The legacy chameleon values (the literal numbers the old set S code used, copied from chameleon_legacy.js before group E).
const LEGACY_LAYERS = [
  { name: 'EPIDERMIS', y: 1.5, col: 0x8ee59a, op: .3, from: 1 },          // colour: the skin's light end (the old start colour was overwritten every frame)
  { name: 'PIGMENT CELLS', y: .85, col: 0xe0a030, op: .62, from: -1 },
  { name: 'NANOCRYSTAL LAYER', y: .2, col: 0x3fb5d6, op: .55, from: 1 },
  { name: 'DARK PIGMENT', y: -.45, col: 0x3a2a22, op: 1, from: -1 },
];
const LEGACY_GRN = [[9.7, 0], [11.5, 0], [12.2, 1], [12.45, 1], [13.15, 0], [13.3, 0], [14.4, 1], [14.6, 1], [15.2, 0], [16, 0]];
const LIGHT_SKIN = 0x8ee59a, DARK_SKIN = 0x174a24;

// Every anchor in the scene, with the path it sits at (the window and each param window and key).
function anchorsIn(scene) {
  const p = scene.params;
  const found = [['window.from', scene.window.from], ['window.to', scene.window.to]];
  p.layers.forEach((L, i) => {
    found.push([`layers[${i}].slide.from`, L.slide.from], [`layers[${i}].slide.to`, L.slide.to]);
    found.push([`layers[${i}].label_in.from`, L.label_in.from], [`layers[${i}].label_in.to`, L.label_in.to]);
  });
  found.push(['label_out.from', p.label_out.from], ['label_out.to', p.label_out.to]);
  p.darken.keys.forEach((k, i) => found.push([`darken.keys[${i}].at`, k.at]));
  found.push(['swatch.in.from', p.swatch.in.from], ['swatch.in.to', p.swatch.in.to], ['swatch.out.from', p.swatch.out.from], ['swatch.out.to', p.swatch.out.to]);
  found.push(['granules.pop.window.from', p.granules.pop.window.from], ['granules.pop.window.to', p.granules.pop.window.to]);
  found.push(['pigment_glow.in.from', p.pigment_glow.in.from], ['pigment_glow.in.to', p.pigment_glow.in.to]);
  found.push(['pigment_glow.out.from', p.pigment_glow.out.from], ['pigment_glow.out.to', p.pigment_glow.out.to]);
  found.push(['nano_glow.in.from', p.nano_glow.in.from], ['nano_glow.in.to', p.nano_glow.in.to]);
  found.push(['nano_glow.out.from', p.nano_glow.out.from], ['nano_glow.out.to', p.nano_glow.out.to]);
  found.push(['hints.window.from', p.hints.window.from], ['hints.window.to', p.hints.window.to]);
  return found;
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-layer-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// Fake sprite helpers: the real THREE.Texture (the label drawing is a canvas; the test does not draw it).
function fakeSprites(THREE) {
  return {
    canvasTex: () => new THREE.Texture(),
    makeSprite: () => { throw new Error('layer_stack does not make sprites from the helpers'); },
    setSprite: () => {},
  };
}

test('the module registers as layer_stack, with a schema and a build function', () => {
  assert.equal(mod.type, 'layer_stack');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
});

test('kit/schema/scenes/layer_stack.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'layer_stack.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard layer_stack params pass the schema, and the scene is in set S (character_pair is listed after it, from stage 2 group F)', () => {
  assert.equal(SCENE_INDEX, 6, 'layer_stack is scenes[6] (lattice and light_rays are listed first, from group H)');
  assert.equal(SB.scenes[7].type, 'character_pair', 'character_pair follows it in the list');
  assert.deepEqual(check(mod.schema, SCENE.params), []);
  assert.equal(SCENE.set, 'S');
  assert.equal(SB.sets.S, 40);
});

test('the schema refuses broken params (missing field, unknown field, too many layers, bad slide, bad colour, bad anchor)', () => {
  const cases = {
    'a missing field (skin_dark)': p => { delete p.skin_dark; },
    'an unknown field': p => { p.speed = 3; },
    'no layers': p => { p.layers = []; },
    'nine layers': p => { p.layers = Array.from({ length: 9 }, () => clone(p.layers[0])); },
    'a slide direction of 2': p => { p.layers[0].slide_from = 2; },
    'an opacity above 1': p => { p.layers[0].opacity = 1.5; },
    'a colour with no name or hex form': p => { p.skin_dark = '#12'; },
    'a word anchor with occ 0': p => { p.layers[0].slide.from.occ = 0; },
    'a window missing "to"': p => { delete p.label_out.to; },
    'a swatch position of two numbers': p => { p.swatch.position = [2.1, 2.9]; },
    'an empty darken key list': p => { p.darken.keys = []; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('a numeric colour is refused in each of the 7 colour fields (the schema says text): by the schema and by plan, naming the field', () => {
  const fields = {
    'layers[0].colour': p => { p.layers[0].colour = 0x8ee59a; },
    'skin_dark': p => { p.skin_dark = 0x174a24; },
    'granules.dark': p => { p.granules.dark = 0; },
    'granules.light': p => { p.granules.light = 0xf0cc40; },
    'granules.disc': p => { p.granules.disc = 0xb8741c; },
    'hints.colour': p => { p.hints.colour = 0x8be8ff; },
    'hints.emissive': p => { p.hints.emissive = 0; },
  };
  for (const [field, set] of Object.entries(fields)) {
    const p = clone(SCENE.params);
    set(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse a numeric ${field}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.LayerError, `${field}: a LayerError`);
      assert.ok(err.message.startsWith(`${LABEL} ${field}: `), `${field}: names the scene and the field (${err.message})`);
      assert.match(err.message, /a number is not accepted/);
      return true;
    });
  }
  // The chameleon's own colours (text) still plan.
  assert.doesNotThrow(() => mod.plan(clone(SCENE.params), SB.words, LABEL));
});

test('plan enforces every limit the schema states: each case is refused by the schema and by plan (with a message naming the param)', () => {
  const cases = {
    'slide_distance above 50': [p => { p.slide_distance = 100; }, 'slide_distance: must be from 0 to 50'],
    'slide_distance below 0': [p => { p.slide_distance = -5; }, 'slide_distance: must be from 0 to 50'],
    'granules.pop.stagger below 0': [p => { p.granules.pop.stagger = -1; }, 'granules.pop.stagger: must be 0 or more'],
    'hints.stagger below 0': [p => { p.hints.stagger = -1; }, 'hints.stagger: must be 0 or more'],
    'a darken key above 1': [p => { p.darken.keys[0].v = 5; }, 'darken.keys[0].v: must be a number from 0 (light) to 1 (dark)'],
    'a darken key below 0': [p => { p.darken.keys[0].v = -0.5; }, 'darken.keys[0].v: must be a number from 0 (light) to 1 (dark)'],
    'a darken key with an ease': [p => { p.darken.keys[0].ease = 'step'; }, 'darken.keys[0]: unknown field "ease"'],
    'a layer name of spaces only': [p => { p.layers[1].name = '   '; }, 'layers[1].name: must be text'],
  };
  for (const [name, [break_, text]] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.LayerError, `${name}: a LayerError`);
      assert.ok(err.message.startsWith(LABEL + ' '), `${name}: names the scene (${err.message})`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    });
  }
  // The edges that the schema allows are accepted by both.
  const edges = {
    'slide_distance 0': p => { p.slide_distance = 0; },
    'slide_distance 50': p => { p.slide_distance = 50; },
    'stagger 0': p => { p.granules.pop.stagger = 0; p.hints.stagger = 0; },
    'darken keys 0 and 1': p => { p.darken.keys[0].v = 0; p.darken.keys[1].v = 1; },
  };
  for (const [name, break_] of Object.entries(edges)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.deepEqual(check(mod.schema, p), [], `schema accepts ${name}`);
    assert.doesNotThrow(() => mod.plan(p, SB.words, LABEL), `plan accepts ${name}`);
  }
});

test('every time in the layer_stack scene is a word anchor (46 of 46), and none is a plain time', () => {
  const list = anchorsIn(SCENE);
  assert.equal(list.length, 46, 'the scene has 46 time anchors');
  assert.equal(list.filter(([, a]) => 'word' in a).length, 46, 'word anchors');
  assert.equal(list.filter(([, a]) => 'time' in a).length, 0, 'plain time anchors');
  for (const [p, a] of list) assert.ok(resolve(a, SB.words, LABEL) >= 0, p);
});

// The legacy times, each with the legacy expression that made it (so 7.3 + .5 * i is computed the same way).
function legacyTimes() {
  const out = [['window.from', 5.6], ['window.to', 19.2]];
  for (let i = 0; i < 4; i++) {
    out.push([`layers[${i}].slide.from`, 7.3 + .5 * i], [`layers[${i}].slide.to`, 8.2 + .5 * i]);
    out.push([`layers[${i}].label_in.from`, 8.0 + .5 * i], [`layers[${i}].label_in.to`, 8.8 + .5 * i]);
  }
  out.push(['label_out.from', 14.7], ['label_out.to', 15.2]);
  LEGACY_GRN.forEach(([t], k) => out.push([`darken.keys[${k}].at`, t]));
  out.push(['swatch.in.from', 12.8], ['swatch.in.to', 13.3], ['swatch.out.from', 15.4], ['swatch.out.to', 15.9]);
  out.push(['granules.pop.window.from', 10.1], ['granules.pop.window.to', 10.6]);
  out.push(['pigment_glow.in.from', 9.8], ['pigment_glow.in.to', 10.2], ['pigment_glow.out.from', 15.2], ['pigment_glow.out.to', 15.6]);
  out.push(['nano_glow.in.from', 15.2], ['nano_glow.in.to', 15.8], ['nano_glow.out.from', 17], ['nano_glow.out.to', 17.8]);
  out.push(['hints.window.from', 15.3], ['hints.window.to', 16]);
  return out;
}

test('the anchors resolve to exactly the legacy times (Object.is, one by one, all 46 + 10 darken keys included)', () => {
  const byPath = new Map(anchorsIn(SCENE));
  const want = legacyTimes();
  assert.equal(want.length, 46);
  for (const [p, t] of want) {
    const got = resolve(byPath.get(p), SB.words, LABEL);
    assert.ok(Object.is(got, t), `${p}: ${got} must be the same double as ${t}`);
  }
});

test('the other values are the chameleon values (layers, colours, opacities, roles, granules, swatch, hints)', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.slideDistance, 7);
  assert.equal(P.skinLayer, 0);
  assert.equal(P.pigmentLayer, 1);
  assert.equal(P.crystalLayer, 2);
  assert.equal(P.layers.length, 4, 'four layers for the chameleon');
  P.layers.forEach((L, i) => {
    assert.equal(L.name, LEGACY_LAYERS[i].name);
    assert.equal(L.y, LEGACY_LAYERS[i].y);
    assert.equal(L.colour, LEGACY_LAYERS[i].col);
    assert.equal(L.opacity, LEGACY_LAYERS[i].op);
    assert.equal(L.slideFrom, LEGACY_LAYERS[i].from);
  });
  assert.equal(P.skinDark, DARK_SKIN);
  assert.deepEqual(P.swatch.position, [2.1, 2.9, 0]);
  assert.equal(P.granules.dark, 0x1c0f06);
  assert.equal(P.granules.light, 0xf0cc40);
  assert.equal(P.granules.disc, 0xb8741c);
  assert.equal(P.granules.popStagger, .9);
  assert.equal(P.hints.colour, 0x8be8ff);
  assert.equal(P.hints.emissive, 0x2fd0ff);
  assert.equal(P.hints.stagger, .012);
  assert.equal(P.darken.keys.length, 10);
  LEGACY_GRN.forEach(([t, v], i) => {
    assert.ok(Object.is(P.darken.keys[i].t, t), `darken key ${i} time`);
    assert.equal(P.darken.keys[i].v, v);
  });
});

test('a bad layer index, an empty layer list, a bad slide direction, a bad colour and a bad key order are refused, naming the scene', () => {
  const idx = clone(SCENE.params); idx.pigment_layer = 4;
  assert.throws(() => mod.plan(idx, SB.words, LABEL), new RegExp(`${esc(LABEL)} pigment_layer: must be the index of a layer, a whole number from 0 to 3$`));
  const none = clone(SCENE.params); none.layers = [];
  assert.throws(() => mod.plan(none, SB.words, LABEL), new RegExp(`${esc(LABEL)} layers: must be a list of 1 to 8 layers$`));
  const slide = clone(SCENE.params); slide.layers[2].slide_from = 0;
  assert.throws(() => mod.plan(slide, SB.words, LABEL), /scene "layer_stack" \(scenes\[\d+\]\) layers\[2\]\.slide_from: /);
  const col = clone(SCENE.params); col.layers[0].colour = 'mauve';
  assert.throws(() => mod.plan(col, SB.words, LABEL), /scene "layer_stack" \(scenes\[\d+\]\) layers\[0\]\.colour: /);
  const name = clone(SCENE.params); name.layers[1].name = '  ';
  assert.throws(() => mod.plan(name, SB.words, LABEL), /scene "layer_stack" \(scenes\[\d+\]\) layers\[1\]\.name: must be text/);
  const order = clone(SCENE.params); order.darken.keys = [{ at: { time: 12 }, v: 0 }, { at: { time: 11 }, v: 1 }];
  assert.throws(() => mod.plan(order, SB.words, LABEL), new RegExp(`${esc(LABEL)} darken, key 1: time 11 is not after the key before it`));
  const win = clone(SCENE.params); win.label_out = { from: { time: 15.2 }, to: { time: 14.7 } };
  assert.throws(() => mod.plan(win, SB.words, LABEL), new RegExp(`${esc(LABEL)} label_out: "from" \\(15\\.2 s\\) must be before "to" \\(14\\.7 s\\)$`));
  const bad = clone(SCENE.params); bad.layers[0].slide.from = { word: 'zebra' };
  assert.throws(() => mod.plan(bad, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "layer_stack" \(scenes\[\d+\]\) layers\[0\]\.slide\.from: /);
    return true;
  });
});

test('timeline: the scene sits at set S (x = 40) and is shown only inside its window (5.6 s to 19.2 s)', async () => {
  // In Node the timeline knows no scene types until they register (the browser does this in the page's script order).
  if (!Object.prototype.hasOwnProperty.call(timelineMod.types, 'layer_stack')) timelineMod.register(mod);
  const THREE = await loadThree();
  const scene = new THREE.Scene();
  const sprites = fakeSprites(THREE);
  const tl = timelineMod.build([{ type: 'layer_stack', window: SCENE.window, set: 'S', params: SCENE.params }],
    { THREE, scene, words: SB.words, sprites, materials: {}, sets: SB.sets });
  const group = scene.children[0];
  assert.equal(group.position.x, 40, 'set S is at x = 40');
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[5.6, 19.2]]);
  for (const [t, on] of [[5.6, false], [5.61, true], [19.19, true], [19.2, false]]) {
    tl.update(t);
    assert.equal(group.visible, on, `visible at ${t}`);
  }
  tl.dispose();
});

test('build makes the parts in the legacy order: 4 slabs with outlines and labels, 9 discs with 22 granules each, 36 hints, a swatch', async () => {
  const THREE = await loadThree();
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE) });
  const root = made.group;
  assert.equal(root.children.length, 4 * 2 + 1, 'four slabs and four labels, then the swatch');
  const slabs = [0, 1, 2, 3].map(i => root.children[2 * i]);
  slabs.forEach((m, i) => {
    assert.equal(m.position.y, LEGACY_LAYERS[i].y, `slab ${i} height`);
    assert.equal(m.material.color.getHex(), LEGACY_LAYERS[i].col, `slab ${i} colour`);
    assert.equal(m.material.transparent, LEGACY_LAYERS[i].op < 1, `slab ${i} transparent`);
    assert.equal(m.material.depthWrite, LEGACY_LAYERS[i].op >= 1, `slab ${i} depth writing`);
    assert.equal(m.children.filter(c => c.type === 'LineSegments').length, 1, 'one outline');
  });
  const pig = slabs[1];
  const discs = pig.children.filter(c => c.geometry && c.geometry.type === 'CylinderGeometry');
  const granules = pig.children.filter(c => c.geometry && c.geometry.type === 'SphereGeometry');
  assert.equal(discs.length, 9, 'nine discs');
  assert.equal(granules.length, 9 * 22, 'twenty-two granules on each disc');
  const hints = slabs[2].children.filter(c => c.geometry && c.geometry.type === 'BoxGeometry');
  assert.equal(hints.length, 36, 'thirty-six crystal hints');
  const swatch = root.children[8];
  assert.equal(swatch.geometry.type, 'SphereGeometry');
  assert.deepEqual(swatch.position.toArray(), [2.1, 2.9, 0]);
  made.dispose();
});

// The legacy per-frame numbers, copied from the old updS (chameleon_legacy.js before group E), with its literals. Returns
// the values the old code wrote into the scene objects at time t (only called while the scene is shown).
function legacyFrame(THREE, t) {
  const g = kf(LEGACY_GRN, t);
  const lightSkin = new THREE.Color(LIGHT_SKIN), darkSkin = new THREE.Color(DARK_SKIN);
  const skin = lightSkin.clone().lerp(darkSkin, g);
  const layers = LEGACY_LAYERS.map((L, i) => {
    const u = seg(t, 7.3 + .5 * i, 8.2 + .5 * i);
    const x = (1 - u) * 7 * L.from;
    const lo = seg(t, 8.0 + .5 * i, 8.8 + .5 * i) * (1 - seg(t, 14.7, 15.2));
    const opacity = L.op * u;
    const lv = lo * (opacity > .01 ? 1 : 0);
    return { visible: u > 0, x, opacity, edgeOpacity: .4 * u, labelX: x, labelVisible: lv > .01, labelOpacity: lv };
  });
  const sw = seg(t, 12.8, 13.3) * (1 - seg(t, 15.4, 15.9));
  const hi = seg(t, 9.8, 10.2) * (1 - seg(t, 15.2, 15.6));
  const pigEmissive = new THREE.Color().setHex(0xe0a030).multiplyScalar(.28 * hi * (.7 + .3 * Math.sin(t * 5)));
  const irid = seg(t, 15.2, 15.8) * (1 - seg(t, 17, 17.8));
  const nanoEmissive = new THREE.Color().setHex(0x3fb5d6).multiplyScalar(.3 * irid);
  const granules = [];
  for (let ci = 0; ci < 9; ci++) {
    const cx = ((ci % 3) - 1) * 1.05, cz = (Math.floor(ci / 3) - 1) * 1.05;
    for (let gi = 0; gi < 22; gi++) {
      const seed = ci * 31 + gi, rr = hash(seed + .5);
      const ang = hash(seed) * 6.28, cr = .04 + .07 * rr, sr = .1 + .3 * Math.sqrt(rr), ph = hash(seed + 9);
      const pop = seg(t, 10.1 + ph * .9, 10.6 + ph * .9), rad = lerp(cr, sr, g) + .012 * Math.sin(t * 3 + ph * 9);
      granules.push({ visible: pop > 0, x: cx + Math.cos(ang) * rad, y: .27, z: cz + Math.sin(ang) * rad, s: .05 * pop });
    }
  }
  const hints = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const idx = i * 6 + j;
    const p = seg(t, 15.3 + idx * .012, 16 + idx * .012);
    hints.push({ visible: p > 0, s: p * (1 + .25 * Math.sin(t * 4 + idx)) });
  }
  return {
    rotY: .3 * Math.sin(t * .35), skin, layers,
    swatch: { visible: sw > .01, s: sw * (1 + .1 * Math.sin(t * 4)), y: 2.9 + .06 * Math.sin(t * 2) },
    swatchColour: skin,
    pigEmissive, nanoEmissive, granules, hints,
  };
}

test('update gives the legacy numbers, bit for bit, at many times in the window', async () => {
  const THREE = await loadThree();
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE) });
  const root = made.group;
  const slabs = [0, 1, 2, 3].map(i => root.children[2 * i]);
  const labels = [0, 1, 2, 3].map(i => root.children[2 * i + 1]);
  const swatch = root.children[8];
  const pig = slabs[1], crys = slabs[2];
  const granuleObjs = pig.children.filter(c => c.geometry && c.geometry.type === 'SphereGeometry');
  const hintObjs = crys.children.filter(c => c.geometry && c.geometry.type === 'BoxGeometry');
  const times = [];
  for (let t = 5.65; t < 19.2; t += .25) times.push(t);
  // Edges of every ramp (both sides), so the ramp ends are checked too.
  for (const e of [7.3, 7.8, 8.2, 8.3, 8.8, 9.2, 9.7, 8.0, 8.5, 9.0, 9.3, 9.8, 10.1, 10.2, 10.6, 11.0, 11.5, 12.8, 13.3, 14.7, 15.2, 15.3, 15.4, 15.6, 15.8, 15.9, 16, 17, 17.8]) {
    times.push(e - .01, e + .01);
  }
  for (const t of times) {
    if (!(t > 5.6 && t < 19.2)) continue;
    made.update(t);
    const L = legacyFrame(THREE, t);
    assert.ok(Object.is(root.rotation.y, L.rotY), `rotation at ${t}`);
    L.layers.forEach((want, i) => {
      const m = slabs[i], lab = labels[i];
      assert.equal(m.visible, want.visible, `slab ${i} visible at ${t}`);
      assert.ok(Object.is(m.position.x, want.x), `slab ${i} x at ${t}`);
      assert.ok(Object.is(m.material.opacity, want.opacity), `slab ${i} opacity at ${t}`);
      assert.ok(Object.is(m.children[0].material.opacity, want.edgeOpacity), `slab ${i} outline opacity at ${t}`);
      assert.ok(Object.is(lab.position.x, want.labelX), `label ${i} x at ${t}`);
      assert.equal(lab.visible, want.labelVisible, `label ${i} visible at ${t}`);
      assert.ok(Object.is(lab.material.opacity, want.labelOpacity), `label ${i} opacity at ${t}`);
    });
    const skinNow = slabs[0].material.color, want = L.skin;
    assert.ok(Object.is(skinNow.r, want.r) && Object.is(skinNow.g, want.g) && Object.is(skinNow.b, want.b), `skin colour at ${t}`);
    assert.ok(Object.is(swatch.material.color.r, want.r) && Object.is(swatch.material.color.g, want.g) && Object.is(swatch.material.color.b, want.b), `swatch colour at ${t}`);
    assert.equal(swatch.visible, L.swatch.visible, `swatch visible at ${t}`);
    assert.ok(Object.is(swatch.scale.x, L.swatch.s), `swatch size at ${t}`);
    assert.ok(Object.is(swatch.position.y, L.swatch.y), `swatch height at ${t}`);
    const pe = pig.material.emissive;
    assert.ok(Object.is(pe.r, L.pigEmissive.r) && Object.is(pe.g, L.pigEmissive.g) && Object.is(pe.b, L.pigEmissive.b), `pigment glow at ${t}`);
    const ce = crys.material.emissive;
    assert.ok(Object.is(ce.r, L.nanoEmissive.r) && Object.is(ce.g, L.nanoEmissive.g) && Object.is(ce.b, L.nanoEmissive.b), `crystal glow at ${t}`);
    granuleObjs.forEach((m, i) => {
      const w = L.granules[i];
      assert.equal(m.visible, w.visible, `granule ${i} visible at ${t}`);
      assert.ok(Object.is(m.position.x, w.x) && Object.is(m.position.y, w.y) && Object.is(m.position.z, w.z), `granule ${i} place at ${t}`);
      assert.ok(Object.is(m.scale.x, w.s), `granule ${i} size at ${t}`);
    });
    hintObjs.forEach((m, i) => {
      const w = L.hints[i];
      assert.equal(m.visible, w.visible, `hint ${i} visible at ${t}`);
      assert.ok(Object.is(m.scale.x, w.s), `hint ${i} size at ${t}`);
    });
  }
  made.dispose();
});

test('update is a pure function of t: the same t gives the same numbers after other times', async () => {
  const THREE = await loadThree();
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE) });
  const pig = made.group.children[2];
  made.update(9.9); const first = [pig.material.emissive.r, made.group.children[0].position.x, made.group.children[1].material.opacity];
  made.update(6); made.update(18.5); made.update(12.2);
  made.update(9.9);
  assert.deepEqual([pig.material.emissive.r, made.group.children[0].position.x, made.group.children[1].material.opacity], first);
  made.dispose();
});

test('the module holds no layer name, no chameleon colour and no chameleon time (those are storyboard values)', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'scenes', 'layer_stack.js'), 'utf8');
  const code = src.replace(/\/\/.*$/gm, '');
  for (const name of ['EPIDERMIS', 'PIGMENT CELLS', 'NANOCRYSTAL LAYER', 'DARK PIGMENT']) {
    assert.ok(!code.includes(name), `no layer name "${name}" in the module`);
  }
  for (const hex of ['8ee59a', 'e0a030', '3fb5d6', '3a2a22', '174a24', '1c0f06', 'f0cc40', 'b8741c', '8be8ff', '2fd0ff']) {
    assert.ok(!new RegExp(`0x${hex}|#${hex}`, 'i').test(code), `no colour ${hex} in the module`);
  }
  // The decimal times of set S (a bare whole number such as 16 or 17 is not checked: it is also a count or a look value).
  const times = ['5.6', '19.2', '7.3', '8.2', '8.8', '14.7', '15.2', '12.8', '13.3', '15.4', '15.9', '9.8', '10.2', '15.6',
    '10.1', '10.6', '9.7', '11.5', '12.2', '12.45', '13.15', '14.4', '14.6', '15.3', '15.8', '17.8'];
  for (const tm of times) {
    assert.ok(!new RegExp(`(^|[^0-9.])${tm.replace('.', '\\.')}(?![0-9])`).test(code), `no time ${tm} written in the module code`);
  }
});

test('a layer_stack with the chameleon params builds and disposes with no error, and a second build is separate', async () => {
  const THREE = await loadThree();
  const a = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE) });
  const b = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE) });
  assert.notEqual(a.group.children[0].material, b.group.children[0].material, 'each build has its own slab materials');
  a.update(10); b.update(10);
  a.dispose(); b.dispose();
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "layer_stack"'), []);
});

test('a colour written as a number is refused, naming the scene and the field (all seven colour fields, text only)', () => {
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const withAt = (path, value) => {
    const p = clone(SCENE.params);
    let h = p;
    for (const k of path.slice(0, -1)) h = h[k];
    h[path[path.length - 1]] = value;
    return p;
  };
  const places = [['layers', 0, 'colour'], ['skin_dark'], ['granules', 'dark'], ['granules', 'light'], ['granules', 'disc'],
    ['hints', 'colour'], ['hints', 'emissive']];
  for (const path of places) {
    const where = path.map(k => (typeof k === 'number' ? `[${k}]` : `.${k}`)).join('').slice(1);
    const p = withAt(path, 0x57b85a);
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses a numeric ${where}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${escRe(LABEL)} ${escRe(where)}: must be text, a hex colour`), where);
  }
});
