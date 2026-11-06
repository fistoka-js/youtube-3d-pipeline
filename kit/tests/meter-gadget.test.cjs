// Scene type meter_gadget (kit/template/scenes/meter_gadget.js): its schema, its anchors, its errors, and its numbers (checked
// against the old chameleon expressions, using the real three.js from kit/vendor). No browser needed.
// Run with: node --test tests/meter-gadget.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const { seg, lin } = require('../template/engine/math.js');
const tracks = require('../template/engine/tracks.js');
const mod = require('../template/scenes/meter_gadget.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
const SCENE_INDEX = SB.scenes.findIndex(s => s.type === 'meter_gadget');
const SCENE = SB.scenes[SCENE_INDEX];
const LABEL = `scene "meter_gadget" (scenes[${SCENE_INDEX}])`;
const clone = o => JSON.parse(JSON.stringify(o));
// Escapes text so it can sit inside a regular expression as plain text (the label has brackets, parentheses and quotes).
const esc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// The times the stage 1 chameleon scene used for set T's antenna (the literal numbers the scene module replaces).
const LEGACY = {
  'params.rings_in': [38.9, 39.5],
  'params.glow_flash': [44.4, 44.5],
  'params.glow_fade': [44.45, 45.2],
  'params.glow_shrink': [44.45, 45.4],
  'window': [38.2, 47],
};

// Every anchor in the scene (the window and each params window), with the path it sits at.
function anchorsIn(scene) {
  const found = [['window.from', scene.window.from], ['window.to', scene.window.to]];
  for (const k of ['rings_in', 'glow_flash', 'glow_fade', 'glow_shrink']) {
    found.push([`params.${k}.from`, scene.params[k].from], [`params.${k}.to`, scene.params[k].to]);
  }
  return found;
}

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-meter-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

test('the module registers as meter_gadget, with a schema and a build function', () => {
  assert.equal(mod.type, 'meter_gadget');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
});

test('kit/schema/scenes/meter_gadget.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'meter_gadget.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the chameleon storyboard meter_gadget params pass the schema', () => {
  assert.deepEqual(check(mod.schema, SCENE.params), []);
});

test('the schema refuses broken params (missing field, unknown field, bad rings, bad colour, bad anchor, bad track)', () => {
  const cases = {
    'a missing field (radio)': p => { delete p.radio; },
    'an unknown field': p => { p.speed = 3; },
    'zero rings': p => { p.rings = 0; },
    'thirteen rings': p => { p.rings = 13; },
    'a ring count that is not whole': p => { p.rings = 2.5; },
    'a colour with no name or hex form': p => { p.radio = '#12'; },
    'a word anchor with occ 0': p => { p.glow_flash.from.occ = 0; },
    'a window missing "to"': p => { delete p.rings_in.to; },
    'an empty track name': p => { p.track = ''; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan gives the legacy chameleon times exactly (bit for bit), for every window end', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  const got = { 'params.rings_in': P.ringsIn, 'params.glow_flash': P.glowFlash, 'params.glow_fade': P.glowFade, 'params.glow_shrink': P.glowShrink };
  for (const [p, want] of Object.entries(LEGACY)) {
    if (p === 'window') continue;
    assert.deepEqual(got[p], want, `${p} must equal the legacy time exactly`);
    assert.ok(Object.is(got[p][0], want[0]) && Object.is(got[p][1], want[1]), `${p}: same double`);
  }
  // The window (38.2 s to 47 s) from the scene's own window.
  assert.equal(resolve(SCENE.window.from, SB.words, LABEL), LEGACY.window[0]);
  assert.equal(resolve(SCENE.window.to, SB.words, LABEL), LEGACY.window[1]);
});

test('every time in the meter_gadget scene is a word anchor, and none is a plain time', () => {
  const list = anchorsIn(SCENE);
  assert.equal(list.length, 10, 'two window ends and four windows of two ends each');
  assert.equal(list.filter(([, a]) => 'word' in a).length, 10, 'word anchors');
  assert.equal(list.filter(([, a]) => 'time' in a).length, 0, 'plain time anchors');
  for (const [p, a] of list) assert.ok(resolve(a, SB.words, LABEL) >= 0, p);
});

test('the other values are the chameleon values: track wavelength, 7 rings, radio colour #20242c, set T', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.equal(P.track, 'wavelength');
  assert.equal(P.rings, 7);
  assert.equal(P.radio, 0x20242c);
  assert.equal(SCENE.set, 'T');
  assert.equal(SB.sets.T, 120);
});

test('a bad anchor is refused, and the message names the scene and the field', () => {
  const p = clone(SCENE.params);
  p.glow_fade.from = { word: 'zebra' };
  assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "meter_gadget" \(scenes\[\d+\]\) glow_fade\.from: /);
    assert.match(err.message, /no caption word matches "zebra"/);
    return true;
  });
});

test('a window whose "from" is not before "to" is refused, naming the scene', () => {
  const p = clone(SCENE.params);
  p.rings_in = { from: { time: 39.5 }, to: { time: 38.9 } };
  assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${esc(LABEL)} rings_in: "from" \\(39\\.5 s\\) must be before "to" \\(38\\.9 s\\)$`));
});

test('rings out of range, a bad colour, a missing or empty track, and an unknown field are refused, naming the scene', () => {
  const rings = clone(SCENE.params); rings.rings = 13;
  assert.throws(() => mod.plan(rings, SB.words, LABEL), new RegExp(`${esc(LABEL)} rings: must be a whole number from 1 to 12$`));
  const colour = clone(SCENE.params); colour.radio = 'mauve';
  assert.throws(() => mod.plan(colour, SB.words, LABEL), /scene "meter_gadget" \(scenes\[\d+\]\) radio: /);
  const track = clone(SCENE.params); track.track = '  ';
  assert.throws(() => mod.plan(track, SB.words, LABEL), /scene "meter_gadget" \(scenes\[\d+\]\) track: must be the name of a number track/);
  const extra = clone(SCENE.params); extra.glow = 1;
  assert.throws(() => mod.plan(extra, SB.words, LABEL), /scene "meter_gadget" \(scenes\[\d+\]\) params: unknown field "glow"/);
  const missing = clone(SCENE.params); delete missing.glow_shrink;
  assert.throws(() => mod.plan(missing, SB.words, LABEL), /scene "meter_gadget" \(scenes\[\d+\]\) params: missing "glow_shrink"/);
});

test('build refuses a track that is not defined, and names the scene', async () => {
  const THREE = await loadThree();
  const p = clone(SCENE.params); p.track = 'no-such-track-for-meter-test';
  assert.throws(() => mod.build(p, { THREE, words: SB.words, label: LABEL, sprites: {}, materials: {} }),
    new RegExp(`${esc(LABEL)} track: no number track named "no-such-track-for-meter-test" is defined$`));
});

// The wavelength track for the browser-free build tests: a stand-in with the chameleon's name (the page defines the real one).
function defineWavelength() {
  if (!tracks.has('wavelength')) tracks.define('wavelength', [{ at: { time: 0 }, v: .3 }, { at: { time: 60 }, v: .9 }]);
}

// Fake sprite helpers for the build: the real THREE.Sprite, and a setSprite that records what the scene sets.
function fakeSprites(THREE) {
  const calls = [];
  return {
    calls,
    canvasTex: () => new THREE.Texture(),
    makeSprite: (kind, color, size, additive) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity: 0 }));
      s.userData.size = size; s.visible = false; return s;
    },
    setSprite: (s, opacity, pop = 1) => { calls.push({ sprite: s, opacity, pop }); s.material.opacity = opacity; },
  };
}

test('build makes the rings, the tip and the antenna, and publishes the metal for the prop lid', async () => {
  const THREE = await loadThree();
  defineWavelength();
  const materials = {};
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE), materials });
  const torus = made.group.children.filter(c => c.geometry && c.geometry.type === 'TorusGeometry');
  assert.equal(torus.length, 7, 'seven broadcast rings for the chameleon');
  assert.ok(materials.metal && materials.metal.isMeshStandardMaterial, 'the metal material is published');
  assert.equal(made.group.children[0].material, materials.metal, 'the mast uses the published metal');
  // A second meter_gadget does not replace the metal that is already published.
  const published = materials.metal;
  const again = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE), materials });
  assert.equal(materials.metal, published, 'the first published metal is kept');
  assert.notEqual(again.group.children[0].material, published, 'the second meter has its own mast metal');
  made.dispose(); again.dispose();
});

test('the ring count follows the params (3 rings give 3 rings)', async () => {
  const THREE = await loadThree();
  defineWavelength();
  const p = clone(SCENE.params); p.rings = 3;
  const made = mod.build(p, { THREE, words: SB.words, label: LABEL, sprites: fakeSprites(THREE), materials: {} });
  assert.equal(made.group.children.filter(c => c.geometry && c.geometry.type === 'TorusGeometry').length, 3);
  made.dispose();
});

test('update gives the legacy numbers: ring opacity, tip glow opacity and scale, and the cursor (checked at several times)', async () => {
  const THREE = await loadThree();
  defineWavelength();
  const sp = fakeSprites(THREE);
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: sp, materials: {} });
  const rings = made.group.children.filter(c => c.geometry && c.geometry.type === 'TorusGeometry');
  const cursor = made.group.children.find(c => c.geometry && c.geometry.type === 'BoxGeometry' && c.material.color.getHex() === 0xffffff && Math.abs(c.position.y + 1.1) < 1e-9 && Math.abs(c.position.z - .38) < 1e-9);
  for (const t of [30, 38.5, 38.95, 39.2, 40.1, 44.3, 44.45, 44.6, 45.0, 45.3, 45.5]) {
    made.update(t);
    // The rings: the same expression as the old scene, with the same numbers.
    rings.forEach((r, i) => {
      const ph = ((t * .9 + i / rings.length) % 1);
      assert.equal(r.material.opacity, (1 - ph) * .9 * seg(t, 38.9, 39.5), `ring ${i} opacity at ${t}`);
      assert.equal(r.scale.x, .15 + ph * 2.9, `ring ${i} scale at ${t}`);
    });
    // The tip glow: the old expression, opacity and scale.
    const lastCall = sp.calls[sp.calls.length - 1];
    assert.equal(lastCall.opacity, .55 + .35 * Math.sin(t * 6) + .8 * (1 - lin(t, 44.45, 45.2)) * seg(t, 44.4, 44.5), `glow opacity at ${t}`);
    assert.equal(lastCall.pop, 1 + .5 * (1 - lin(t, 44.45, 45.4)), `glow scale at ${t}`);
    // The cursor follows the wavelength number.
    const s = tracks.value('wavelength', t);
    assert.equal(cursor.position.x, (s - .5) * 2.2, `cursor at ${t}`);
  }
  made.dispose();
});

test('update is a pure function of t: the same t gives the same numbers after other times', async () => {
  const THREE = await loadThree();
  defineWavelength();
  const sp = fakeSprites(THREE);
  const made = mod.build(SCENE.params, { THREE, words: SB.words, label: LABEL, sprites: sp, materials: {} });
  made.update(44.6); const first = sp.calls.at(-1).opacity;
  made.update(40); made.update(45.4); made.update(44.6);
  assert.equal(sp.calls.at(-1).opacity, first);
  made.dispose();
});

test('plan refuses every value the schema refuses (a battery made from the schema, one change at a time)', () => {
  const { cases } = schemaBattery(mod.schema, SCENE.params, { knownWord: SB.words[0].text });
  assert.ok(cases.length > 1000, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "meter_gadget"'), []);
});

test('a colour written as a number is refused, naming the scene and the field (the radio box colour, text only)', () => {
  const p = clone(SCENE.params);
  p.radio = 0x20242c;
  assert.ok(check(mod.schema, p).length > 0, 'the schema refuses a numeric radio colour');
  assert.throws(() => mod.plan(p, SB.words, LABEL), new RegExp(`${esc(LABEL)} radio: a colour must be written as text`));
});
