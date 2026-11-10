// Scene type planet_atmosphere (kit/template/scenes/planet_atmosphere.js): its schema, its refusals, its anchors, and its look
// (sky colours, the air shell, time-only state, dispose). The three.js is the real one (kit/vendor). No browser needed.
// Run with: node --test tests/planet-atmosphere.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { resolve, AnchorError } = require('../template/engine/anchors.js');
const { seg } = require('../template/engine/math.js');
const colors = require('../template/engine/colors.js');
const timelineMod = require('../template/engine/timeline.js');
const mod = require('../template/scenes/planet_atmosphere.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const STILLS = path.join(KIT, 'storyboards', 'sky-blue', 'stills', 'planet_atmosphere.json');
const SB = loadStoryboard(STILLS).data;
const GROUND = SB.scenes[0], PLANET = SB.scenes[1];
const LABEL = 'scene "planet_atmosphere" (scenes[0])';
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// The real three.js (kit/vendor/three.module.js), copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-planet-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// The sky keys of the stills storyboard, and a planet with the glow keys, as the storyboard writes them.
const GROUND_OK = clone(GROUND.params);
const PLANET_OK = clone(PLANET.params);

test('the module registers as planet_atmosphere, with a schema and a build function', () => {
  assert.equal(mod.type, 'planet_atmosphere');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
});

test('kit/schema/scenes/planet_atmosphere.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'planet_atmosphere.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the stills storyboard scenes pass the schema and plan: ground in set A (sky keys), planet in set S (glow keys)', () => {
  assert.equal(GROUND.type, 'planet_atmosphere');
  assert.equal(PLANET.type, 'planet_atmosphere');
  assert.equal(GROUND.set, 'A');
  assert.equal(PLANET.set, 'S');
  assert.deepEqual(check(mod.schema, GROUND.params), []);
  assert.deepEqual(check(mod.schema, PLANET.params), []);
  assert.doesNotThrow(() => mod.plan(GROUND.params, SB.words, LABEL));
  assert.doesNotThrow(() => mod.plan(PLANET.params, SB.words, LABEL));
});

test('the schema refuses broken ground params, and plan refuses every value the schema refuses (a battery)', () => {
  const { cases } = schemaBattery(mod.schema, GROUND_OK, { knownWord: 'blue' });
  assert.ok(cases.length > 100, `the ground battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "planet_atmosphere"'), []);
});

test('the schema refuses broken planet params, and plan refuses every value the schema refuses (a battery)', () => {
  const { cases } = schemaBattery(mod.schema, PLANET_OK, { knownWord: 'ocean' });
  assert.ok(cases.length > 100, `the planet battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "planet_atmosphere"'), []);
});

test('the schema refuses the named mistakes (view, extra fields, empty key lists, numeric colours, glow out of range)', () => {
  const cases = {
    'a view that is neither ground nor planet': p => { p.view = 'moon'; },
    'an unknown field': p => { p.speed = 3; },
    'an empty sky key list': p => { p.sky = { keys: [] }; },
    'a numeric sea colour': p => { p.sea = 0x1d5a84; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(GROUND_OK);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
  const g = clone(PLANET_OK); g.glow.keys[0].v = 1.5;
  assert.ok(check(mod.schema, g).length > 0, 'schema refuses a glow above 1');
});

test('plan refuses each mistake with a message that names the scene and the param path', () => {
  // Each case: a copy of the base params (ground or planet), a change, and the text the message must contain.
  const cases = {
    'a view that is neither ground nor planet': [GROUND_OK, p => { p.view = 'moon'; }, 'view: must be "ground"'],
    'a glow block on the ground view': [GROUND_OK, p => { p.glow = { keys: [{ at: { time: 1 }, v: 1 }] }; }, 'glow: only for view "planet"'],
    'a land colour on the ground view': [GROUND_OK, p => { p.land = '#7fa04e'; }, 'land: only for view "planet"'],
    'a sky block on the planet view': [PLANET_OK, p => { p.sky = { keys: [{ at: { time: 0 }, zenith: '#000000', horizon: '#000000' }] }; }, 'sky: only for view "ground"'],
    'a numeric sea colour': [GROUND_OK, p => { p.sea = 0x1d5a84; }, 'sea: must be text'],
    'a colour name that is not known': [GROUND_OK, p => { p.sky.keys[0].zenith = 'mauve'; }, 'sky.keys[0].zenith: a colour must be'],
    'a sky key with no horizon': [GROUND_OK, p => { delete p.sky.keys[0].horizon; }, 'sky.keys[0]: missing "horizon"'],
    'sky keys out of time order': [GROUND_OK, p => { p.sky.keys[2].at = { time: 3 }; }, 'sky.keys[2].at: time 3 is not after the key before it (5.62)'],
    'an empty sky key list': [GROUND_OK, p => { p.sky.keys = []; }, 'sky.keys: must be a list with at least one key'],
    'an unknown field in the sky block': [GROUND_OK, p => { p.sky.speed = 2; }, 'sky: unknown field "speed"'],
    'a glow above 1': [PLANET_OK, p => { p.glow.keys[0].v = 1.5; }, 'glow.keys[0].v: must be a number from 0 (off) to 1 (full)'],
  };
  for (const [name, [base, break_, text]] of Object.entries(cases)) {
    const p = clone(base);
    break_(p);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.PlanetError || err instanceof AnchorError, `${name}: a PlanetError`);
      assert.ok(err.message.startsWith(LABEL + ' '), `${name}: names the scene (${err.message})`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    }, name);
  }
  const bad = clone(GROUND_OK); bad.sky.keys[0].at = { word: 'zebra' };
  assert.throws(() => mod.plan(bad, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "planet_atmosphere" \(scenes\[0\]\) sky\.keys\[0\]\.at: /);
    return true;
  });
});

test('the defaults: ground with no params is a blue sky (one key at 0 s); planet with no glow is a full air shell from 0 s', () => {
  const g = mod.plan({ view: 'ground' }, SB.words, LABEL);
  assert.equal(g.sky.length, 1);
  assert.equal(g.sky[0].t, 0);
  assert.equal(g.sky[0].zenith, colors.parseColor('#2f6fc4'));
  assert.equal(g.sky[0].horizon, colors.parseColor('#bfe0f5'));
  assert.equal(g.sea, colors.parseColor('#1d5a84'));
  assert.equal(g.glow, null);
  const p = mod.plan({ view: 'planet' }, SB.words, LABEL);
  assert.equal(p.sky, null);
  assert.deepEqual(p.glow.keys, [{ t: 0, v: 1 }]);
  assert.equal(p.glow.colour, colors.parseColor('#7fd3ff'));
  assert.equal(p.land, colors.parseColor('#7fa04e'));
});

test('the sky keys resolve to the times of the plan: blue at 5.62 s (the second "blue") and the alien tint at 7.72 s (the word "alien")', () => {
  const P = mod.plan(GROUND.params, SB.words, LABEL);
  assert.equal(P.sky.length, 3);
  assert.ok(Object.is(P.sky[0].t, 0));
  assert.ok(Object.is(P.sky[1].t, 5.62), `blue at ${P.sky[1].t}`);
  assert.ok(Object.is(P.sky[2].t, 7.72), `alien at ${P.sky[2].t}`);
  assert.equal(P.sky[2].zenith, colors.parseColor('#7fb83a'));
});

test('the glow keys resolve to 47.06 s (the end of the second "ocean") and 50 s', () => {
  const P = mod.plan(PLANET.params, SB.words, LABEL);
  assert.ok(Object.is(P.glow.keys[1].t, 47.06), `ocean end at ${P.glow.keys[1].t}`);
  assert.ok(Object.is(P.glow.keys[2].t, 50), `50 s at ${P.glow.keys[2].t}`);
  assert.equal(resolve(PLANET.params.glow.keys[1].at, SB.words, LABEL), 47.06);
});

test('timeline: the ground scene sits at set A (x = 0) and the planet scene at set S (x = 40); each shows only inside its window', async () => {
  if (!Object.prototype.hasOwnProperty.call(timelineMod.types, 'planet_atmosphere')) timelineMod.register(mod);
  const THREE = await loadThree();
  const scene = new THREE.Scene();
  const tl = timelineMod.build(SB.scenes, { THREE, scene, words: SB.words, sprites: {}, materials: {}, sets: SB.sets });
  const [ground, planet] = scene.children;
  assert.equal(ground.position.x, 0, 'set A');
  assert.equal(planet.position.x, 40, 'set S');
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[0, 28.5], [28.5, 51.36]]);
  for (const [t, g, p] of [[0, true, false], [2, true, false], [28.5, false, false], [28.6, false, true], [49, false, true], [51.36, false, false]]) {
    tl.update(t);
    assert.equal(ground.visible, g, `ground visible at ${t}`);
    assert.equal(planet.visible, p, `planet visible at ${t}`);
  }
  tl.dispose();
});

// Builds a scene with the real three.js and no lights of its own.
function made(THREE, params) {
  return mod.build(params, { THREE, words: SB.words, label: LABEL, sprites: {} });
}
function meshes(group) {
  const out = [];
  group.traverse(o => { if (o.isMesh || o.isLine || o.isPoints) out.push(o); });
  return out;
}

test('build adds no lights of its own (the storyboard lights are used), and the sky dome carries the sky colours', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  let lights = 0;
  g.group.traverse(o => { if (o.isLight) lights++; });
  assert.equal(lights, 0, 'no lights in the scene');
  // The dome is the mesh with BackSide faces. Its top vertex is at the zenith colour, its bottom vertex at the horizon colour.
  const dome = meshes(g.group).find(m => m.material.side === THREE.BackSide);
  const pos = dome.geometry.attributes.position, col = dome.geometry.attributes.color;
  let top = 0, bottom = 0;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > pos.getY(top)) top = i;
    if (pos.getY(i) < pos.getY(bottom)) bottom = i;
  }
  const near = (i, hex) => {
    const c = new THREE.Color(hex);
    return [col.getX(i) - c.r, col.getY(i) - c.g, col.getZ(i) - c.b].every(d => Math.abs(d) < 1e-5);
  };
  g.update(2);                                       // before the alien key: blue
  assert.ok(near(top, colors.parseColor('#2f6fc4')), 'the top of the dome is the zenith colour at 2 s');
  assert.ok(near(bottom, colors.parseColor('#bfe0f5')), 'the bottom of the dome is the horizon colour at 2 s');
  g.update(9);                                       // after the alien key: green-yellow
  assert.ok(near(top, colors.parseColor('#7fb83a')), 'the top of the dome is the alien zenith at 9 s');
  assert.ok(near(bottom, colors.parseColor('#e6ef8a')), 'the bottom of the dome is the alien horizon at 9 s');
  g.dispose();
});

test('the sky colour is held before its first key and after its last one, and eases between keys (halfway at the middle of the change)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  const dome = meshes(g.group).find(m => m.material.side === THREE.BackSide);
  const col = dome.geometry.attributes.color, dpos = dome.geometry.attributes.position;
  let top = 0;
  for (let i = 0; i < dpos.count; i++) if (dpos.getY(i) > dpos.getY(top)) top = i;
  const zen = t => { g.update(t); return [col.getX(top), col.getY(top), col.getZ(top)]; };
  const blue = new THREE.Color(colors.parseColor('#2f6fc4')), green = new THREE.Color(colors.parseColor('#7fb83a'));
  assert.deepEqual(zen(0), zen(5.62), 'held blue up to the second "blue"');
  assert.deepEqual(zen(8), zen(100), 'held alien from the "alien" key on');
  const mid = (5.62 + 7.72) / 2, w = seg(mid, 5.62, 7.72);
  const want = [0, 1, 2].map(k => [blue, green].map(c => [c.r, c.g, c.b][k]).reduce((a, b) => a + (b - a) * w));
  const got = zen(mid);
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(got[k] - want[k]) < 1e-5, `channel ${k} at the middle`);
  g.dispose();
});

test('time-only state: a frame drawn cold equals the same frame drawn after other frames (sea vertices and sky)', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const m = meshes(g.group);
    return m.map(x => [...x.geometry.attributes.position.array, ...x.geometry.attributes.color.array]);
  };
  const warm = made(THREE, GROUND.params);
  warm.update(3); warm.update(12); warm.update(40);
  warm.update(9.25);
  const cold = made(THREE, GROUND.params);
  cold.update(9.25);
  assert.deepEqual(snap(warm), snap(cold), 'the sea and the dome match frame for frame');
  warm.dispose(); cold.dispose();
});

test('the sea waves are flat far away and move near the camera: the vertex heights change between two times', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  const sea = meshes(g.group).find(m => m.material.vertexColors && m.material.side === THREE.FrontSide);
  const pos = sea.geometry.attributes.position;
  let far = null, near = null;
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getZ(i));
    if (far === null && d > 100) far = i;
    if (near === null && d < 2) near = i;
  }
  g.update(1); const y1n = pos.getY(near), y1f = pos.getY(far);
  g.update(1.7); const y2n = pos.getY(near), y2f = pos.getY(far);
  assert.ok(Math.abs(y1n - y2n) > 1e-3, 'a near vertex moves');
  assert.ok(Math.abs(y1f) < 1e-12, 'a far vertex is flat (no wave beyond the flat distance)');
  assert.ok(Math.abs(y2f) < 1e-12, 'a far vertex stays flat');
  g.dispose();
});

test('the planet: the air shell is hidden before its glow and grows with the glow keys (47.06 to 50 s)', async () => {
  const THREE = await loadThree();
  const p = made(THREE, PLANET.params);
  const shell = meshes(p.group).find(m => m.material.type === 'ShaderMaterial');
  const strength = () => shell.material.uniforms.uStrength.value;
  p.update(30);
  assert.equal(shell.visible, false, 'hidden at 30 s (glow 0)');
  p.update(47.06);
  assert.equal(shell.visible, false, 'still hidden at 47.06 s');
  p.update(49);
  const v49 = seg(49, 47.06, 50);
  assert.ok(Math.abs(strength() - v49 * 1.6) < 1e-9, `strength at 49 s is ${strength()} (want ${v49 * 1.6})`);
  assert.equal(shell.visible, true, 'visible at 49 s');
  p.update(60);
  assert.ok(Math.abs(strength() - 1.6) < 1e-9, 'full after 50 s');
  p.dispose();
});

test('the planet: the sphere is in the sea colour and has 8 land patches, each lying along the surface (flat side out)', async () => {
  const THREE = await loadThree();
  const p = made(THREE, PLANET.params);
  const ms = meshes(p.group);
  const sphere = ms.find(m => m.geometry.type === 'SphereGeometry' && m.material.type === 'MeshStandardMaterial' && m.geometry.parameters.radius === 3);
  assert.equal(sphere.material.color.getHex(), colors.parseColor(PLANET.params.sea), 'the sphere is the storyboard sea colour');
  const patches = ms.filter(m => m.material.type === 'MeshLambertMaterial' && m.material.color.getHex() === colors.parseColor('#7fa04e'));
  assert.equal(patches.length, 8, 'eight land patches');
  for (const q of patches) {
    const r = q.position.length();
    assert.ok(Math.abs(r - 3 - (-0.07)) < 1e-9, 'each patch sits on the surface');
    // Its +z axis (the flat side) points along the surface normal, which is the direction it sits in.
    const z = new THREE.Vector3(0, 0, 1).applyQuaternion(q.quaternion).normalize();
    assert.ok(z.dot(q.position.clone().normalize()) > 0.999, 'the flat side faces out');
  }
  p.dispose();
});

test('the planet: the land patches never overlap (every pair of patch directions is at least 0.9 apart), and the layout is the same every time', async () => {
  const THREE = await loadThree();
  const dirsOf = () => meshes(made(THREE, PLANET.params).group)
    .filter(m => m.material.type === 'MeshLambertMaterial' && m.material.color.getHex() === colors.parseColor('#7fa04e'))
    .map(q => q.position.clone().normalize());
  const dirs = dirsOf();
  assert.equal(dirs.length, 8, 'eight patches (the seeded layout fits 8 with the spacing)');
  for (let i = 0; i < dirs.length; i++) {
    for (let j = i + 1; j < dirs.length; j++) {
      assert.ok(dirs[i].distanceTo(dirs[j]) >= 0.9 - 1e-9, `patches ${i} and ${j} are ${dirs[i].distanceTo(dirs[j])} apart`);
    }
  }
  const again = dirsOf();
  assert.deepEqual(again.map(v => v.toArray()), dirs.map(v => v.toArray()), 'the same seeded layout on every build');
});

test('the planet: the air shell is drawn from the inside (BackSide), so the planet face is not tinted by it', async () => {
  const THREE = await loadThree();
  const p = made(THREE, PLANET.params);
  const shell = meshes(p.group).find(m => m.material.type === 'ShaderMaterial');
  assert.equal(shell.material.side, THREE.BackSide);
  assert.equal(shell.material.depthWrite, false, 'the shell does not write depth (the planet stays in front)');
  p.dispose();
});

test('time-only state, planet: a frame drawn cold equals the same frame drawn after other frames', async () => {
  const THREE = await loadThree();
  // The spinning object is the inner planet group (the child of the scene's root group, which does not turn). The planet's
  // turn, the position of each land patch on it, and the air shell's visibility and strength are what a frame shows, so the
  // snapshot compares them. A leak between frames (for example a turn that adds up across calls) would make warm and cold differ.
  const planetGroup = g => g.group.children.find(c => c.isGroup);
  const shell = g => meshes(g.group).find(m => m.material.uniforms && m.material.uniforms.uStrength);
  const snap = g => ({
    spin: planetGroup(g).rotation.y,
    patches: planetGroup(g).children.map(c => c.position.toArray().join(',')),
    shellVisible: shell(g).visible,
    shellStrength: shell(g).material.uniforms.uStrength.value,
  });
  const warm = made(THREE, PLANET.params);
  warm.update(2); warm.update(48); warm.update(49.5); warm.update(20);
  const cold = made(THREE, PLANET.params);
  warm.update(49.5); cold.update(49.5);
  assert.ok(planetGroup(cold), 'the planet group exists');
  assert.notEqual(snap(cold).spin, 0, 'the planet has turned by 49.5 s (the snapshot really covers the spin)');
  assert.deepEqual(snap(warm), snap(cold));
  warm.dispose(); cold.dispose();
});

test('dispose frees every geometry and material the scene made (each one gets its dispose event)', async () => {
  const THREE = await loadThree();
  for (const params of [GROUND.params, PLANET.params]) {
    const b = made(THREE, params);
    const objs = new Set();
    b.group.traverse(o => { if (o.geometry) objs.add(o.geometry); if (o.material) objs.add(o.material); });
    let freed = 0;
    for (const x of objs) x.addEventListener('dispose', () => { freed++; });
    b.dispose();
    assert.equal(freed, objs.size, `every geometry and material is freed (${freed} of ${objs.size})`);
  }
});
