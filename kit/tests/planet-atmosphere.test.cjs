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
// The ground view's parts, found by what they are: the dome (back faces, with the sky uniforms), the sea (the shader with the
// wave list), the coast (the mesh with a per-vertex alpha), and the cloud cards (basic material with a map).
function parts(THREE, g) {
  const ms = meshes(g.group);
  return {
    dome: ms.find(m => m.material.side === THREE.BackSide),
    sea: ms.find(m => m.material.uniforms && m.material.uniforms.uW),
    coast: ms.find(m => m.geometry.attributes.aAlpha),
    clouds: ms.filter(m => m.material.type === 'MeshBasicMaterial'),
  };
}
const rgb = c => [c.r, c.g, c.b];

test('build adds no lights of its own (the storyboard lights are used), and the sky dome carries the sky colours', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  let lights = 0;
  g.group.traverse(o => { if (o.isLight) lights++; });
  assert.equal(lights, 0, 'no lights in the scene');
  const { dome } = parts(THREE, g);
  const near = (c, hex) => rgb(c).every((v, i) => Math.abs(v - rgb(new THREE.Color(hex))[i]) < 1e-5);
  g.update(2);                                       // before the alien key: blue
  assert.ok(near(dome.material.uniforms.uZen.value, colors.parseColor('#2f6fc4')), 'the zenith colour is the blue one at 2 s');
  assert.ok(near(dome.material.uniforms.uHor.value, colors.parseColor('#bfe0f5')), 'the horizon colour is the pale one at 2 s');
  g.update(9);                                       // after the alien key
  assert.ok(near(dome.material.uniforms.uZen.value, colors.parseColor('#7fb83a')), 'the alien zenith at 9 s');
  assert.ok(near(dome.material.uniforms.uHor.value, colors.parseColor('#e6ef8a')), 'the alien horizon at 9 s');
  g.dispose();
});

test('the sky colour is held before its first key and after its last one, and eases between keys (halfway at the middle of the change)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  const { dome, sea, coast } = parts(THREE, g);
  const zen = t => { g.update(t); return rgb(dome.material.uniforms.uZen.value); };
  const blue = new THREE.Color(colors.parseColor('#2f6fc4')), green = new THREE.Color(colors.parseColor('#7fb83a'));
  assert.deepEqual(zen(0), zen(5.62), 'held blue up to the second "blue"');
  assert.deepEqual(zen(8), zen(100), 'held alien from the "alien" key on');
  const mid = (5.62 + 7.72) / 2, w = seg(mid, 5.62, 7.72);
  const want = [0, 1, 2].map(k => [blue, green].map(c => rgb(c)[k]).reduce((a, b) => a + (b - a) * w));
  const got = zen(mid);
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(got[k] - want[k]) < 1e-5, `channel ${k} at the middle`);
  // The sea and the coast share the very same colour objects as the dome, so all three agree at the horizon.
  assert.equal(sea.material.uniforms.uHor.value, dome.material.uniforms.uHor.value);
  assert.equal(coast.material.uniforms.uHor.value, dome.material.uniforms.uHor.value);
  g.dispose();
});

test('time-only state: a frame drawn cold equals the same frame drawn after other frames (sky, sea time, cloud positions and tints)', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const p = parts(THREE, g);
    return {
      zen: rgb(p.dome.material.uniforms.uZen.value), hor: rgb(p.dome.material.uniforms.uHor.value),
      time: p.sea.material.uniforms.uTime.value,
      clouds: p.clouds.map(c => [c.position.toArray(), rgb(c.material.color)]),
    };
  };
  const warm = made(THREE, GROUND.params);
  warm.update(3); warm.update(12); warm.update(40);
  warm.update(9.25);
  const cold = made(THREE, GROUND.params);
  cold.update(9.25);
  assert.deepEqual(snap(warm), snap(cold), 'the sea, clouds and sky match frame for frame');
  warm.dispose(); cold.dispose();
});

test('the sea ripples and the clouds drift from the very first moment: the sea time follows t, and every cloud has moved after one second', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  const { sea, clouds } = parts(THREE, g);
  g.update(0);
  const x0 = clouds.map(c => c.position.x), t0 = sea.material.uniforms.uTime.value;
  g.update(1);
  assert.equal(t0, 0);
  assert.equal(sea.material.uniforms.uTime.value, 1, 'the sea shader is driven by the time');
  clouds.forEach((c, i) => assert.ok(Math.abs(c.position.x - x0[i]) > 0.1, `cloud ${i} moved`));
  g.dispose();
});

test('the clouds are in three depth layers that drift at different speeds (nearer drifts faster), and stay in a loop wider than the view', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  const { clouds } = parts(THREE, g);
  const zs = [...new Set(clouds.map(c => Math.round(c.position.z / 50)))];
  assert.ok(zs.length >= 3, `clouds sit at 3 or more depth bands (${zs})`);
  g.update(0);
  const x0 = clouds.map(c => c.position.x);
  g.update(2);
  const moved = clouds.map((c, i) => ({ z: c.position.z, dx: c.position.x - x0[i] }));
  const speed = lo => { const m = moved.filter(q => q.z > lo[0] && q.z < lo[1]); return Math.abs(m[0].dx) / 2; };
  assert.ok(speed([-70, -40]) > speed([-130, -90]) && speed([-130, -90]) > speed([-200, -150]), 'near > middle > far speed');
  for (const t of [0, 100, 1000, 12345.6]) {
    g.update(t);
    for (const c of clouds) assert.ok(Math.abs(c.position.x) <= 200, `cloud x ${c.position.x} stays in the loop at ${t} s`);
  }
  g.dispose();
});

test('the coast is a piece of the Earth asset\'s own land: its colours come from the same land field, and it has land and open sea', async () => {
  const THREE = await loadThree();
  const g = made(THREE, GROUND.params);
  const { coast } = parts(THREE, g);
  const alpha = coast.geometry.attributes.aAlpha.array;
  const landCount = alpha.filter(a => a > .5).length, seaCount = alpha.filter(a => a < .01).length;
  assert.ok(landCount > alpha.length * .1, `some land (${landCount} of ${alpha.length})`);
  assert.ok(seaCount > alpha.length * .1, `some open sea, so there is a shoreline (${seaCount} of ${alpha.length})`);
  g.dispose();
});

test('the planet: the globe is the Earth asset (a lit material with a surface picture holding sea and land), with no separate land patches', async () => {
  const THREE = await loadThree();
  const p = made(THREE, PLANET.params);
  const ms = meshes(p.group);
  const surface = ms.find(m => m.name === 'earth-surface');
  assert.equal(surface.material.type, 'MeshStandardMaterial', 'a lit material, shaded by the storyboard lights');
  assert.ok(surface.material.map && surface.material.map.isDataTexture, 'the colour comes from a texture made in code');
  assert.equal(ms.filter(m => m.material.type === 'MeshLambertMaterial').length, 0, 'no separate flat land patches');
  assert.equal(surface.geometry.parameters.radius, 3);
  // The texture holds both: count bluish and greenish texels.
  const d = surface.material.map.image.data;
  let bluish = 0, landish = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 2] > d[i] + 40 && d[i + 2] > d[i + 1]) bluish++; if (d[i + 1] > d[i + 2] + 20 && d[i] > d[i + 2]) landish++; }
  const texels = d.length / 4;
  assert.ok(bluish > texels * .3 && landish > texels * .05, `sea (${bluish}) and land (${landish}) are both in the texture (${texels} texels)`);
  p.dispose();
});

test('the planet: the air shell is hidden before its glow and grows with the glow keys (47.06 to 50 s)', async () => {
  const THREE = await loadThree();
  const p = made(THREE, PLANET.params);
  const shell = meshes(p.group).find(m => m.name === 'earth-air-shell');
  const skin = meshes(p.group).find(m => m.name === 'earth-air-skin');
  const strength = () => shell.material.uniforms.uStrength.value;
  p.update(30);
  assert.equal(shell.visible, false, 'hidden at 30 s (glow 0)');
  p.update(47.06);
  assert.equal(shell.visible, false, 'still hidden at 47.06 s');
  p.update(49);
  const v49 = seg(49, 47.06, 50);
  assert.ok(Math.abs(strength() - v49 * 1.6) < 1e-9, `strength at 49 s is ${strength()} (want ${v49 * 1.6})`);
  assert.equal(shell.visible, true, 'visible at 49 s');
  assert.equal(skin.visible, true, 'the edge skin is visible too');
  p.update(60);
  assert.ok(Math.abs(strength() - 1.6) < 1e-9, 'full after 50 s');
  p.dispose();
});

test('the planet: the air shell is drawn from the inside (BackSide), so the planet face is not tinted by it', async () => {
  const THREE = await loadThree();
  const p = made(THREE, PLANET.params);
  const shell = meshes(p.group).find(m => m.name === 'earth-air-shell');
  assert.equal(shell.material.side, THREE.BackSide);
  assert.equal(shell.material.depthWrite, false, 'the shell does not write depth (the planet stays in front)');
  p.dispose();
});

test('time-only state, planet: a frame drawn cold equals the same frame drawn after other frames', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const ms = meshes(g.group);
    const shell = ms.find(m => m.name === 'earth-air-shell');
    const globe = ms.find(m => m.name === 'earth-surface').parent;
    return { spin: globe.rotation.y, shellVisible: shell.visible, shellStrength: shell.material.uniforms.uStrength.value };
  };
  const warm = made(THREE, PLANET.params);
  warm.update(2); warm.update(48); warm.update(49.5); warm.update(20);
  const cold = made(THREE, PLANET.params);
  warm.update(49.5); cold.update(49.5);
  assert.notEqual(snap(cold).spin, 0, 'the planet has turned by 49.5 s (the snapshot really covers the spin)');
  assert.deepEqual(snap(warm), snap(cold));
  warm.dispose(); cold.dispose();
});

test('dispose frees every geometry, material and texture the scene made (each one gets its dispose event)', async () => {
  const THREE = await loadThree();
  for (const params of [GROUND.params, PLANET.params]) {
    const b = made(THREE, params);
    const objs = new Set();
    b.group.traverse(o => {
      if (o.geometry) objs.add(o.geometry);
      if (o.material) { objs.add(o.material); if (o.material.map) objs.add(o.material.map); }
    });
    let freed = 0;
    for (const x of objs) x.addEventListener('dispose', () => { freed++; });
    b.dispose();
    assert.equal(freed, objs.size, `every geometry, material and texture is freed (${freed} of ${objs.size})`);
  }
});
