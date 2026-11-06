// Scene type character_stage (kit/template/scenes/character_stage.js): its schema, its anchors, its errors, and its numbers
// (checked against the old chameleon expressions for set A, bit for bit, using the real three.js and the real chameleon model).
// No browser is needed: the chameleon's scale texture is made on a small canvas stand-in.
// Run with: node --test tests/character-stage.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const { seg, sstep, hash } = require('../template/engine/math.js');
const colorsMod = require('../template/engine/colors.js');
const timelineMod = require('../template/engine/timeline.js');
const chameleon = require('../template/assets/chameleon.js');
const mod = require('../template/scenes/character_stage.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'character_stage');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "character_stage" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));
// Escapes text so it can sit inside a regular expression as plain text (the label has brackets, parentheses and quotes).
const esc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// The chameleon values the legacy scene used for set A (HEAD: scenes/chameleon_legacy.js, set A). Times in seconds.
const LEGACY = {
  bk: [[0, 0x2f7d3a], [1.2, 0x2f7d3a], [1.9, 0xd9722a], [2.5, 0xd9722a], [3.1, 0x6a3fb0], [3.6, 0x6a3fb0], [4.1, 0xd9722a],
    [4.9, 0xd9722a], [5.5, 0x2f7d3a], [8, 0x2f7d3a]],
  heroPos: [-0.25, 0.1, 0], tilt: 1, yaw: -0.6, skin: 0x4faa4a,
  leaves: { count: 20, spreadX: 11, spreadY: 14, depthNear: -1.5, depth: 4.5 },
  myth: { fadeIn: [1.3, 1.9], fadeOut: [3.22, 3.5], lag: .12, lift: .12 },
  pulse: { from: 5.3, to: 6.2, amount: .14 },
  shownUntil: 7.8, finaleShowFrom: 54.8, finaleFrom: 55.2,
  finale: { colourSpeed: .85, colourPhase: -1.2, emissive: .2, yawAmp: .15, sparkFrom: 55.3, sparkTo: 56.2 },
};

// Every anchor in the scene with the path it sits at. Used for the "which times are word anchors" check.
function anchorsIn(scene) {
  const p = scene.params;
  const found = [['window.from', scene.window.from], ['window.to', scene.window.to]];
  p.backdrop.keys.forEach((k, i) => found.push([`params.backdrop.keys[${i}].at`, k.at]));
  found.push(['params.myth.fade_in.from', p.myth.fade_in.from], ['params.myth.fade_in.to', p.myth.fade_in.to]);
  found.push(['params.myth.fade_out.from', p.myth.fade_out.from], ['params.myth.fade_out.to', p.myth.fade_out.to]);
  found.push(['params.pulse.window.from', p.pulse.window.from], ['params.pulse.window.to', p.pulse.window.to]);
  found.push(['params.shown.myth_until', p.shown.myth_until], ['params.shown.finale_from', p.shown.finale_from]);
  found.push(['params.finale.from', p.finale.from]);
  found.push(['params.finale.sparkles.from', p.finale.sparkles.from], ['params.finale.sparkles.to', p.finale.sparkles.to]);
  return found;
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-character-three-');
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

// Fake sprite helpers: the sprite textures are not needed to check the numbers.
function fakeSprites(THREE) {
  return {
    canvasTex: () => new THREE.Texture(),
    iconTex: () => new THREE.Texture(),
    makeSprite: () => new THREE.Sprite(),
    setSprite: () => {},
  };
}

// Captures every chameleon the scene makes (the first one is the hero), by wrapping the model's maker for the test.
async function buildWithCapture(params, label = LABEL) {
  const THREE = await loadThree();
  installCanvasStand();
  const made = [];
  const orig = chameleon.makeChameleon2;
  chameleon.makeChameleon2 = (T) => { const h = orig(T); made.push(h); return h; };
  let built;
  try {
    built = mod.build(params, { THREE, words: SB.words, label, sprites: fakeSprites(THREE), materials: {} });
  } finally {
    chameleon.makeChameleon2 = orig;
  }
  return { THREE, built, hero: made[0] };
}

// The legacy colour rule for the backdrop (HEAD, bkColor), written out with the same steps.
function legacyBkColor(THREE, t, out) {
  const BK = LEGACY.bk.map(([tt, h]) => [tt, new THREE.Color(h)]);
  if (t <= BK[0][0]) return out.copy(BK[0][1]);
  for (let i = 1; i < BK.length; i++) if (t <= BK[i][0]) {
    const [t0, a] = BK[i - 1], [t1, b] = BK[i]; return out.copy(a).lerp(b, sstep((t - t0) / (t1 - t0)));
  }
  return out.copy(BK[BK.length - 1][1]);
}

// Object.is on every component: the same double, not just close.
function sameColour(got, want, name) {
  for (const c of ['r', 'g', 'b']) assert.ok(Object.is(got[c], want[c]), `${name}.${c}: ${got[c]} must be the same double as ${want[c]}`);
}

test('the module registers as character_stage, with a schema and a build function', () => {
  assert.equal(mod.type, 'character_stage');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
});

test('kit/schema/scenes/character_stage.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'character_stage.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard character_stage params pass the schema', () => {
  assert.deepEqual(check(mod.schema, SCENE.params), []);
});

test('the schema refuses broken params (missing block, unknown field, bad colour, bad anchor, leaves count not whole, bad hero position)', () => {
  const cases = {
    'a missing backdrop': p => { delete p.backdrop; },
    'an unknown field at the top': p => { p.sky = { color: '#000000' }; },
    'a backdrop key with no colour': p => { delete p.backdrop.keys[1].color; },
    'a colour with no name or hex form': p => { p.backdrop.keys[0].color = '#12'; },
    'a word anchor with occ 0': p => { p.shown.myth_until.occ = 0; },
    'a leaves count that is not whole': p => { p.leaves.count = 2.5; },
    'a hero position with two numbers': p => { p.hero.position = [1, 2]; },
    'skin_lift above 1': p => { p.myth.skin_lift = 1.5; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan gives the legacy chameleon numbers exactly (bit for bit): backdrop keys, windows, finale values', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.backdrop.length, LEGACY.bk.length, 'ten backdrop keys');
  P.backdrop.forEach(([t, c], i) => {
    assert.ok(Object.is(t, LEGACY.bk[i][0]), `backdrop key ${i} time ${t} must be ${LEGACY.bk[i][0]}`);
    assert.equal(c, LEGACY.bk[i][1], `backdrop key ${i} colour`);
  });
  assert.ok(Object.is(P.myth.fadeIn[0], 1.3) && Object.is(P.myth.fadeIn[1], 1.9), 'myth fade in');
  assert.ok(Object.is(P.myth.fadeOut[0], 3.22) && Object.is(P.myth.fadeOut[1], 3.5), 'myth fade out');
  assert.ok(Object.is(P.pulse.window[0], 5.3) && Object.is(P.pulse.window[1], 6.2) && Object.is(P.pulse.amount, .14), 'pulse');
  assert.ok(Object.is(P.shown.mythUntil, 7.8) && Object.is(P.shown.finaleFrom, 54.8), 'shown');
  assert.ok(Object.is(P.finale.from, 55.2), 'finale from');
  assert.ok(Object.is(P.finale.sparkles[0], 55.3) && Object.is(P.finale.sparkles[1], 56.2), 'sparkles');
  assert.equal(P.finale.colourSpeed, LEGACY.finale.colourSpeed);
  assert.equal(P.finale.colourPhase, LEGACY.finale.colourPhase);
  assert.equal(P.finale.emissive, LEGACY.finale.emissive);
  assert.equal(P.finale.yawAmp, LEGACY.finale.yawAmp);
  assert.deepEqual(P.hero.position, LEGACY.heroPos);
  assert.equal(P.hero.tilt, LEGACY.tilt);
  assert.equal(P.hero.yaw, LEGACY.yaw);
  assert.equal(P.hero.skin, LEGACY.skin);
  assert.equal(P.leaves.count, LEGACY.leaves.count);
  assert.equal(P.leaves.spreadX, LEGACY.leaves.spreadX);
  assert.equal(P.leaves.spreadY, LEGACY.leaves.spreadY);
  assert.equal(P.leaves.depthNear, LEGACY.leaves.depthNear);
  assert.equal(P.leaves.depth, LEGACY.leaves.depth);
});

test('the storyboard lists every value (no value is left to the module): the myth skin lag and lift, pulse amount, sway', () => {
  // The skin lag and lift, the pulse amount and the finale values are params, so a later video can change them.
  assert.equal(SCENE.params.myth.skin_lag, LEGACY.myth.lag);
  assert.equal(SCENE.params.myth.skin_lift, LEGACY.myth.lift);
  assert.equal(SCENE.params.pulse.amount, LEGACY.pulse.amount);
  assert.equal(SCENE.params.finale.emissive, LEGACY.finale.emissive);
  assert.equal(SCENE.params.finale.yaw_amp, LEGACY.finale.yawAmp);
  assert.equal(SCENE.set, 'A');
  assert.equal(SB.sets.A, 0, 'set A sits at x = 0, where the legacy group gA was');
});

test('every time in the scene is a word anchor, except the window ends and the backdrop key at 0 s (plain times)', () => {
  const list = anchorsIn(SCENE);
  const timeAnchors = list.filter(([, a]) => 'time' in a).map(([p]) => p);
  assert.deepEqual(timeAnchors, ['window.from', 'window.to', 'params.backdrop.keys[0].at'],
    'the only plain times: the window (0 and 62 s) and the first backdrop key (0 s); no caption edge is within 0.3 s of them');
  assert.equal(list.filter(([, a]) => 'word' in a).length, 20, 'word anchors (9 backdrop keys, 4 myth, 2 pulse, 2 shown, 3 finale)');
  for (const [p, a] of list) assert.ok(resolve(a, SB.words, LABEL) >= 0, p);
});

test('the word anchors resolve to exactly the legacy times (Object.is), one by one', () => {
  const pairs = [
    ['params.backdrop.keys[1].at', 1.2], ['params.backdrop.keys[2].at', 1.9], ['params.backdrop.keys[3].at', 2.5],
    ['params.backdrop.keys[4].at', 3.1], ['params.backdrop.keys[5].at', 3.6], ['params.backdrop.keys[6].at', 4.1],
    ['params.backdrop.keys[7].at', 4.9], ['params.backdrop.keys[8].at', 5.5], ['params.backdrop.keys[9].at', 8],
    ['params.myth.fade_in.from', 1.3], ['params.myth.fade_in.to', 1.9], ['params.myth.fade_out.from', 3.22],
    ['params.myth.fade_out.to', 3.5], ['params.pulse.window.from', 5.3], ['params.pulse.window.to', 6.2],
    ['params.shown.myth_until', 7.8], ['params.shown.finale_from', 54.8], ['params.finale.from', 55.2],
    ['params.finale.sparkles.from', 55.3], ['params.finale.sparkles.to', 56.2],
  ];
  const byPath = new Map(anchorsIn(SCENE));
  for (const [p, want] of pairs) {
    const got = resolve(byPath.get(p), SB.words, LABEL);
    assert.ok(Object.is(got, want), `${p}: ${got} must be the same double as ${want}`);
  }
});

test('the module holds no chameleon colour and no chameleon time (those are storyboard values)', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'scenes', 'character_stage.js'), 'utf8');
  for (const hex of ['2f7d3a', 'd9722a', '6a3fb0', '4faa4a']) {
    assert.ok(!new RegExp(`0x${hex}|#${hex}`, 'i').test(src), `no backdrop or skin colour ${hex} in the module`);
  }
  // The decimal chameleon times. (A bare whole number such as 8 is not checked: it is also a sparkle spread in the look.)
  assert.ok(!/\b(1\.3|1\.9|3\.22|3\.5|5\.3|6\.2|7\.8|54\.8|55\.2|55\.3|56\.2)\b/.test(src.replace(/\/\/.*$/gm, '')),
    'no chameleon time is written in the module code (comments aside)');
});

test('build makes the parts in the legacy order: hero group, backdrop, leaves (20), sparkles', async () => {
  const { built, hero } = await buildWithCapture(SCENE.params);
  const root = built.group;
  assert.equal(root.children.length, 4, 'heroTilt, backdrop, leaves, sparkles');
  const [heroTilt, backdrop, leaves, sparkles] = root.children;
  assert.equal(heroTilt.rotation.z, LEGACY.tilt, 'the hero tilt');
  assert.equal(heroTilt.children[0].rotation.y, LEGACY.yaw, 'the hero yaw');
  const heroGroup = heroTilt.children[0].children[0];
  assert.deepEqual([heroGroup.position.x, heroGroup.position.y, heroGroup.position.z], LEGACY.heroPos, 'the hero position');
  assert.ok(hero && hero.group === heroGroup, 'the hero group is the model the scene made');
  assert.equal(backdrop.position.z, -7, 'the backdrop sits behind the leaves');
  assert.equal(backdrop.geometry.parameters.width, 48);
  assert.equal(leaves.children.length, LEGACY.leaves.count, 'twenty leaves');
  assert.ok(sparkles.isPoints, 'the sparkles are points');
  built.update(5);                                  // inside the myth part: the set's own rule sets the sparkles on every frame it is shown
  assert.equal(sparkles.visible, false, 'the sparkles are hidden in the myth part (set on each frame)');
  built.update(56);
  assert.equal(sparkles.visible, true, 'the sparkles are shown in the finale part');
  built.dispose();
});

test('update gives the legacy numbers at many times (every part, bit for bit)', async () => {
  const { THREE, built, hero } = await buildWithCapture(SCENE.params);
  const root = built.group;
  const [heroTilt, backdrop, leaves, sparkles] = root.children;
  const heroYaw = heroTilt.children[0];
  const leafList = leaves.children;
  const times = [0, 0.1, 1.2, 1.3, 1.5, 1.9, 2.5, 3.1, 3.22, 3.4, 3.5, 4, 5.3, 5.8, 6.2, 7, 7.79, 7.8, 8, 30, 54.8, 54.9, 55.1,
    55.2, 55.3, 55.8, 56.2, 57, 61.1];
  for (const t of times) {
    built.update(t);
    const early = t < LEGACY.shownUntil;
    const show = early || t > LEGACY.finaleShowFrom;
    const fin = t >= LEGACY.finaleFrom;
    assert.equal(root.visible, show, `shown at ${t}`);
    if (!show) continue;
    assert.equal(backdrop.visible, early, `backdrop shown at ${t}`);
    assert.equal(leaves.visible, early, `leaves shown at ${t}`);
    if (early) {
      const bk = legacyBkColor(THREE, t, new THREE.Color());
      sameColour(backdrop.material.color, bk, `backdrop colour at ${t}`);
      const a = new THREE.Color().copy(bk).multiplyScalar(1.4), b = new THREE.Color().copy(bk).multiplyScalar(.55);
      sameColour(leafList[1].material.color, a, `light leaf colour at ${t}`);
      sameColour(leafList[0].material.color, b, `dark leaf colour at ${t}`);
      leafList.forEach((m, i) => {
        const d = m.userData;
        assert.ok(Object.is(m.position.x, d.x) && Object.is(m.position.z, d.z), `leaf ${i} x and z at ${t}`);
        assert.ok(Object.is(m.position.y, d.y + Math.sin(t * .8 + d.ph) * .25), `leaf ${i} y at ${t}`);
        assert.ok(Object.is(m.rotation.x, d.r) && Object.is(m.rotation.y, Math.sin(t * .5 + d.ph) * .4) && Object.is(m.rotation.z, d.r * .5), `leaf ${i} turn at ${t}`);
      });
    }
    if (!fin) {
      const f = seg(t, 1.3, 1.9) * (1 - seg(t, 3.22, 3.5));
      const tmp2 = legacyBkColor(THREE, Math.max(0, t - .12), new THREE.Color()).lerp(new THREE.Color(1, 1, 1), .12);
      const c = new THREE.Color().copy(new THREE.Color(0x4faa4a)).lerp(tmp2, f);
      sameColour(hero.skin.color, c, `skin colour at ${t}`);
      const emis = seg(t, 5.3, 6.2) * (.5 + .5 * Math.sin(t * 9)) * .14;
      const e = new THREE.Color().copy(c).multiplyScalar(emis);
      sameColour(hero.skin.emissive, e, `skin glow at ${t}`);
      assert.ok(Object.is(heroYaw.rotation.y, -.6 + .1 * Math.sin(t * .5)), `yaw at ${t}`);
    } else {
      const c = colorsMod.wlColor(.5 + .5 * Math.sin((t - 55.2) * .85 - 1.2), new THREE.Color());
      sameColour(hero.skin.color, c, `finale colour at ${t}`);
      sameColour(hero.skin.emissive, new THREE.Color().copy(c).multiplyScalar(.2), `finale glow at ${t}`);
      assert.ok(Object.is(heroYaw.rotation.y, -.6 + .15 * Math.sin(t * .5)), `finale yaw at ${t}`);
    }
    assert.ok(Object.is(heroTilt.children[0].children[0].scale.y, 1 + .012 * Math.sin(t * 2.2)), `breathing at ${t}`);
    assert.equal(sparkles.visible, fin, `sparkles shown at ${t}`);
    if (fin) {
      const k = seg(t, 55.3, 56.2);
      assert.ok(Object.is(sparkles.material.opacity, .9 * k), `sparkle opacity at ${t}`);
      for (let i = 0; i < 70; i++) {
        const a = hash(i) * 6.28 + t * (.25 + hash(i + 2) * .35), r = 2 + hash(i + 4) * 3.2;
        // The positions are stored in a Float32Array, so the expected value is rounded to single precision the same way.
        const p = sparkles.geometry.attributes.position.array;
        assert.ok(Object.is(p[i * 3], Math.fround(Math.cos(a) * r * k)), `sparkle ${i} x at ${t}`);
        assert.ok(Object.is(p[i * 3 + 1], Math.fround((hash(i + 6) - .5) * 8 + Math.sin(t + i) * .3)), `sparkle ${i} y at ${t}`);
        assert.ok(Object.is(p[i * 3 + 2], Math.fround(Math.sin(a) * r * k)), `sparkle ${i} z at ${t}`);
      }
    }
  }
  built.dispose();
});

test('update is a pure function of t: the same t gives the same numbers after other times', async () => {
  const { built, hero } = await buildWithCapture(SCENE.params);
  const heroYaw = built.group.children[0].children[0];
  built.update(5.8); const first = [hero.skin.emissive.r, heroYaw.rotation.y];
  built.update(2); built.update(57.5); built.update(4);
  built.update(5.8);
  assert.deepEqual([hero.skin.emissive.r, heroYaw.rotation.y], first);
  built.dispose();
});

test('the timeline shows the scene from the first frame, and shows its parts only in their own times', async () => {
  const THREE = await loadThree();
  installCanvasStand();
  const scene = new THREE.Scene();
  timelineMod.register(mod);                         // in Node the module does not register itself (the browser does)
  const orig = chameleon.makeChameleon2;
  chameleon.makeChameleon2 = (T) => orig(T);
  let tl;
  try {
    tl = timelineMod.build([{ type: 'character_stage', window: { from: { time: 0 }, to: { time: 62 } }, set: 'A', params: SCENE.params }],
      { THREE, scene, words: SB.words, sprites: fakeSprites(THREE), materials: {}, sets: SB.sets });
  } finally {
    chameleon.makeChameleon2 = orig;
  }
  const group = scene.children[0];
  const expect = { 0: true, 0.1: true, 7.8: false, 8: false, 30: false, 54.8: false, 55: true, 61.1: true, 62: false };
  for (const [t, shown] of Object.entries(expect)) {
    tl.update(Number(t));
    assert.equal(group.visible, shown, `the set is shown at ${t} s`);
  }
});

test('a bad anchor is refused, and the message names the scene and the field', () => {
  const p = clone(SCENE.params);
  p.backdrop.keys[1].at = { word: 'zebra' };
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "character_stage" \(scenes\[\d+\]\) backdrop\.keys\[1\]\.at: /);
    assert.match(err.message, /no caption word matches "zebra"/);
    return true;
  });
});

test('backdrop keys must go forward in time, and a window must start before it ends, with the path in the message', () => {
  const back = clone(SCENE.params); back.backdrop.keys[2].at = { time: 1 };
  assert.throws(() => mod.plan(back, SB.words, LABEL), new RegExp(`${esc(LABEL)} backdrop\\.keys\\[2\\]\\.at: 1 s is not after the key before it \\(1\\.2 s\\)`));
  const swapped = clone(SCENE.params); swapped.myth.fade_in = { from: { time: 1.9 }, to: { time: 1.3 } };
  assert.throws(() => mod.plan(swapped, SB.words, LABEL), new RegExp(`${esc(LABEL)} myth\\.fade_in: "from" \\(1\\.9 s\\) must be before "to" \\(1\\.3 s\\)`));
});

test('an unknown field, a missing block, and a bad colour are refused, naming the scene', () => {
  const extra = clone(SCENE.params); extra.sky = { color: '#000000' };
  assert.throws(() => mod.plan(extra, SB.words, LABEL), new RegExp(`${esc(LABEL)} params: unknown field "sky"`));
  const missing = clone(SCENE.params); delete missing.finale;
  assert.throws(() => mod.plan(missing, SB.words, LABEL), new RegExp(`${esc(LABEL)} params: missing "finale"`));
  const colour = clone(SCENE.params); colour.hero.skin = 'mauve';
  assert.throws(() => mod.plan(colour, SB.words, LABEL), new RegExp(`${esc(LABEL)} hero\\.skin: `));
  const count = clone(SCENE.params); count.leaves.count = -1;
  assert.throws(() => mod.plan(count, SB.words, LABEL), new RegExp(`${esc(LABEL)} leaves\\.count: must be a whole number of 0 or more`));
});

test('CharacterStageError is exported, so the page can tell its own errors apart', () => {
  assert.equal(typeof mod.CharacterStageError, 'function');
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "character_stage"'), []);
});

test('a colour written as a number is refused, naming the scene and the field (the skin and every backdrop key, text only)', () => {
  const withAt = (path, value) => {
    const p = clone(SCENE.params);
    let h = p;
    for (const k of path.slice(0, -1)) h = h[k];
    h[path[path.length - 1]] = value;
    return p;
  };
  for (const path of [['hero', 'skin'], ['backdrop', 'keys', 0, 'color'], ['backdrop', 'keys', 1, 'color']]) {
    const where = path.map(k => (typeof k === 'number' ? `[${k}]` : `.${k}`)).join('').slice(1);
    const p = withAt(path, 0x4faa4a);
    assert.ok(check(mod.schema, p).length > 0, `the schema refuses a numeric ${where}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${esc(LABEL)} ${esc(where)}: a colour must be written as text`), where);
  }
});
