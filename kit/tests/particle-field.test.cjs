// Scene type particle_field (kit/template/scenes/particle_field.js): its schema, its refusals, its anchors, and its look (the
// molecules, the far molecules, the photons and their trails and scatter, the beams, the flashes and halos, the flood, the
// backdrop, the shader additions, time-only state, dispose), and the story in the real sky-blue storyboard. The three.js
// is the real one (kit/vendor). No browser needed. Run with: node --test tests/particle-field.test.cjs   (from the kit folder)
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
const mod = require('../template/scenes/particle_field.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const STILLS = path.join(KIT, 'storyboards', 'sky-blue', 'stills', 'particle_field.json');
const SB = loadStoryboard(STILLS).data;
const SCENE3 = SB.scenes[0], SCENE5 = SB.scenes[1];
const LABEL = 'scene "particle_field" (scenes[0])';
const clone = o => JSON.parse(JSON.stringify(o));
const W = (from, to) => ({ from: { time: from }, to: { time: to } });

// The real three.js, copied to a .mjs file so Node loads it as a module without a warning.
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-particle-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}

// Two valid param sets: scene 3 (white, blue and red photons) and scene 5 (blue photons and red photons, with a flood).
const P3_OK = clone(SCENE3.params), P5_OK = clone(SCENE5.params);

// A small valid scene with no anchors but times, for the look tests (fast to build).
const SMALL = {
  molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 },
  photons: [{ wavelength: 0, count: 40, scatter: 1, bounces: 3, window: W(0, 1) }],
};

test('the module registers as particle_field, with a schema and a build function', () => {
  assert.equal(mod.type, 'particle_field');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
  assert.equal(mod.PHOTON_SAMPLES, 91, 'each photon is drawn as 91 glow points (its head and its trail, .005 s apart)');
});

test('kit/schema/scenes/particle_field.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'particle_field.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the stills storyboard scenes pass the schema and plan: scene 3 in set L, scene 5 in set P', () => {
  assert.equal(SCENE3.type, 'particle_field');
  assert.equal(SCENE5.type, 'particle_field');
  assert.equal(SCENE3.set, 'L');
  assert.equal(SCENE5.set, 'P');
  assert.deepEqual(check(mod.schema, P3_OK), []);
  assert.deepEqual(check(mod.schema, P5_OK), []);
  assert.doesNotThrow(() => mod.plan(P3_OK, SB.words, LABEL));
  assert.doesNotThrow(() => mod.plan(P5_OK, SB.words, LABEL));
});

test('the schema refuses broken scene 3 params, and plan refuses every value the schema refuses (a battery)', () => {
  const { cases } = schemaBattery(mod.schema, P3_OK, { knownWord: 'blue' });
  assert.ok(cases.length > 100, `the scene 3 battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "particle_field"'), []);
});

test('the schema refuses broken scene 5 params, and plan refuses every value the schema refuses (a battery)', () => {
  const { cases } = schemaBattery(mod.schema, P5_OK, { knownWord: 'blue' });
  assert.ok(cases.length > 100, `the scene 5 battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "particle_field"'), []);
});

test('the schema refuses the named mistakes (photons missing, both or neither colour form, out-of-range values, extra fields)', () => {
  const cases = {
    'no photon groups': p => { delete p.photons; },
    'an empty photon list': p => { p.photons = []; },
    'five photon groups': p => { p.photons = [p.photons[0], p.photons[0], p.photons[0], p.photons[0], p.photons[0]]; },
    'a group with both colour and wavelength': p => { p.photons[0].wavelength = 0.5; },
    'a group with neither colour nor wavelength': p => { delete p.photons[0].colour; },
    'a wavelength above 1': p => { p.photons[0].wavelength = 1.5; },
    'a numeric colour': p => { p.photons[0].colour = 0xffffff; },
    'a scatter above 1': p => { p.photons[0].scatter = 1.2; },
    'bounces of 7': p => { p.photons[0].bounces = 7; },
    'a count of 0': p => { p.photons[0].count = 0; },
    'a spread above 1': p => { p.photons[0].spread = 1.5; },
    'a brightness above 3': p => { p.photons[0].brightness = 4; },
    'a molecule count of 301': p => { p.molecules = { count: 301 }; },
    'a box of two numbers': p => { p.molecules = { box: [5, 3] }; },
    'an unknown field': p => { p.speed = 3; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(P3_OK);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan refuses each mistake with a message that names the scene and the param path', () => {
  const base = clone(P3_OK);
  const cases = {
    'both colour and wavelength': [p => { p.photons[0].wavelength = 0.5; }, 'not both'],
    'neither colour nor wavelength': [p => { delete p.photons[0].colour; }, 'not neither'],
    'a wavelength above 1': [p => { p.photons[1].wavelength = 1.5; }, 'photons[1].wavelength: must be a number from 0 to 1'],
    'a numeric colour': [p => { p.photons[0].colour = 0xffffff; }, 'photons[0].colour: must be text'],
    'a colour name that is not known': [p => { p.photons[0].colour = 'mauve'; }, 'photons[0].colour: a colour must be'],
    'a count of 0': [p => { p.photons[0].count = 0; }, 'photons[0].count: must be a whole number from 1 to 120'],
    'a speed of 0.1': [p => { p.photons[0].speed = 0.1; }, 'photons[0].speed: must be a number from 0.5 to 20'],
    'a scatter of 1.2': [p => { p.photons[1].scatter = 1.2; }, 'photons[1].scatter: must be a number from 0 to 1'],
    'bounces of 0': [p => { p.photons[1].bounces = 0; }, 'photons[1].bounces: must be a whole number from 1 to 6'],
    'bounces of 2.5': [p => { p.photons[1].bounces = 2.5; }, 'photons[1].bounces'],
    'a spread of 2': [p => { p.photons[2].spread = 2; }, 'photons[2].spread: must be a number from 0 to 1'],
    'a brightness of 4': [p => { p.photons[2].brightness = 4; }, 'photons[2].brightness: must be a number from 0 to 3'],
    'a window that ends before it starts': [p => { p.photons[0].window = W(5, 2); }, 'photons[0].window: "from" (5 s) must be before "to" (2 s)'],
    'no photon groups': [p => { p.photons = []; }, 'photons: must be a list of 1 to 4 photon groups'],
    'five photon groups': [p => { p.photons = [p.photons[0], p.photons[0], p.photons[0], p.photons[0], p.photons[0]]; }, 'photons: must be a list of 1 to 4'],
    'too many photons in all': [p => { p.photons.forEach(g => { g.count = 120; }); p.photons.push(clone(p.photons[0])); }, 'at most 400'],
    'a molecule count of 0': [p => { p.molecules = { count: 0 }; }, 'molecules.count: must be a whole number from 1 to 300'],
    'a box with a zero side': [p => { p.molecules = { box: [5, 0, 3] }; }, 'molecules.box[1]: must be a number from 1 to 20'],
    'a molecule colour as a number': [p => { p.molecules = { colour: 0xe8eef5 }; }, 'molecules.colour: must be text'],
    'vibrate above 0.3': [p => { p.molecules = { vibrate: 0.5 }; }, 'molecules.vibrate: must be a number from 0 to 0.3'],
    'a flood with no window': [p => { p.flood = { colour: '#3a8cff' }; }, 'flood: missing "window"'],
    'a flood strength above 1': [p => { p.flood = { colour: '#3a8cff', window: W(1, 2), strength: 2 }; }, 'flood.strength: must be a number from 0 to 1'],
    'an unknown field in a photon group': [p => { p.photons[0].speedy = 2; }, 'photons[0]: unknown field "speedy"'],
    'an unknown top-level field': [p => { p.glow = 1; }, 'params: unknown field "glow"'],
  };
  for (const [name, [break_, text]] of Object.entries(cases)) {
    const p = clone(base);
    break_(p);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.ParticleError || err instanceof AnchorError, `${name}: a ParticleError`);
      assert.ok(err.message.startsWith(LABEL + ' '), `${name}: names the scene (${err.message})`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    }, name);
  }
  const bad = clone(P3_OK); bad.photons[0].window.from = { word: 'zebra' };
  assert.throws(() => mod.plan(bad, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "particle_field" \(scenes\[0\]\) photons\[0\]\.window\.from: /);
    return true;
  });
});

test('the defaults: count 30, speed 6, scatter .5, bounces 3, spread 1, brightness 1 for a photon group; 120 molecules in a 5.2 x 3.2 x 3.2 box, colour #2f3c4d, radius .08, 120 far molecules; backdrop #2a3a52 at .5; no flood', () => {
  const P = mod.plan({ photons: [{ colour: '#ffffff', window: W(0, 1) }] }, SB.words, LABEL);
  assert.deepEqual(P.photons[0], {
    colour: colors.parseColor('#ffffff'), wavelength: null, from: 0, to: 1, count: 30, speed: 6, scatter: 0.5, bounces: 3,
    spread: 1, brightness: 1,
  });
  assert.equal(P.molecules.count, 120);
  assert.deepEqual(P.molecules.box, [5.2, 3.2, 3.2]);
  assert.equal(P.molecules.colour, colors.parseColor('#2f3c4d'));
  assert.equal(P.molecules.vibrate, 0.03);
  assert.equal(P.molecules.radius, 0.08);
  assert.equal(P.molecules.far, 120);
  assert.deepEqual(P.backdrop, { colour: colors.parseColor('#2a3a52'), strength: 0.5 });
  assert.equal(P.flood, null);
});

test('the anchors resolve to the sky-blue times: scene 3 white from 12.56 (When) to 18.9 (end of "directions"), blue from the scatter (16.78) and red from "directions" (18.06) to "not" (19.10); scene 5 blue from 24.52 (Think) to the end of "through" (33.6), red from the second "Red" (29.94) to "passes" (32.38)', () => {
  const P3 = mod.plan(P3_OK, SB.words, LABEL);
  assert.ok(Object.is(P3.photons[0].from, 12.56), `white from ${P3.photons[0].from}`);
  assert.ok(Object.is(P3.photons[0].to, 18.9), `white to ${P3.photons[0].to}`);
  assert.ok(Object.is(P3.photons[1].from, 16.78), `blue from ${P3.photons[1].from}`);
  assert.ok(Object.is(P3.photons[1].to, 18.9), `blue to ${P3.photons[1].to}`);
  assert.ok(Object.is(P3.photons[2].from, 18.06), `red from ${P3.photons[2].from}`);
  assert.ok(Object.is(P3.photons[2].to, 19.1), `red to ${P3.photons[2].to}`);
  const P5 = mod.plan(P5_OK, SB.words, LABEL);
  assert.ok(Object.is(P5.photons[0].from, 24.52), `scene 5 blue from ${P5.photons[0].from}`);
  assert.ok(Object.is(P5.photons[0].to, 33.6), `scene 5 blue to ${P5.photons[0].to}`);
  assert.ok(Object.is(P5.photons[1].from, 29.94), `scene 5 red from ${P5.photons[1].from}`);
  assert.ok(Object.is(P5.photons[1].to, 32.38), `scene 5 red to ${P5.photons[1].to}`);
  assert.ok(Object.is(P5.flood.from, 27.03), `flood from ${P5.flood.from}`);
  assert.ok(Object.is(P5.flood.to, 29.94), `flood to ${P5.flood.to}`);
  assert.equal(resolve(P5_OK.photons[0].window.to, SB.words, LABEL), 33.6);
});

test('a colour text and a wavelength value both give a photon group; the wavelength 0 is blue and 1 is red (the colour rule)', () => {
  const P = mod.plan({ photons: [{ wavelength: 0, window: W(0, 1) }, { wavelength: 1, window: W(0, 1) }] }, SB.words, LABEL);
  assert.equal(P.photons[0].wavelength, 0);
  assert.equal(P.photons[1].wavelength, 1);
  assert.equal(P.photons[0].colour, null);
});

test('timeline: scene 3 sits at set L (x = 80) and scene 5 at set P (x = 160); each shows only inside its window', async () => {
  if (!Object.prototype.hasOwnProperty.call(timelineMod.types, 'particle_field')) timelineMod.register(mod);
  const THREE = await loadThree();
  const scene = new THREE.Scene();
  const tl = timelineMod.build(SB.scenes, { THREE, scene, words: SB.words, sprites: {}, materials: {}, sets: SB.sets });
  const [s3, s5] = scene.children;
  assert.equal(s3.position.x, 80, 'set L');
  assert.equal(s5.position.x, 160, 'set P');
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[12.56, 20.22], [24.52, 33.6]]);
  for (const [t, a, b] of [[12.5, false, false], [12.6, true, false], [20.3, false, false], [24.6, false, true], [33.7, false, false]]) {
    tl.update(t);
    assert.equal(s3.visible, a, `scene 3 visible at ${t}`);
    assert.equal(s5.visible, b, `scene 5 visible at ${t}`);
  }
  tl.dispose();
});

// Builds a scene with the real three.js. The scene adds no lights of its own (checked below).
function made(THREE, params) {
  return mod.build(params, { THREE, words: SB.words, label: LABEL });
}
// The parts of a built scene, each found by its name: the instanced molecules ("molecules"), the far molecules ("far"), the
// halos ("halos"), the Points objects (points[0] is "photons", points[1] is "flashes"), its beams (one per photon group,
// named "beam"), its flood ("flood") and its backdrop ("backdrop").
function parts(group) {
  const out = { molecules: null, far: null, halos: null, points: [null, null], flood: null, beams: [], backdrop: null };
  group.traverse(o => {
    if (o.isInstancedMesh && o.name === 'molecules') out.molecules = o;
    else if (o.isInstancedMesh && o.name === 'far') out.far = o;
    else if (o.isInstancedMesh && o.name === 'halos') out.halos = o;
    else if (o.isPoints && o.name === 'photons') out.points[0] = o;
    else if (o.isPoints && o.name === 'flashes') out.points[1] = o;
    else if (o.isMesh && o.name === 'flood') out.flood = o;
    else if (o.isMesh && o.name === 'beam') out.beams.push(o);
    else if (o.isMesh && o.name === 'backdrop') out.backdrop = o;
  });
  return out;
}
// The photon points of a built scene: the head and the trail of each photon, so N photons give PHOTON_SAMPLES * N points.
function photonCount(p) { return p.points[0].geometry.attributes.position.count / mod.PHOTON_SAMPLES; }

test('build adds no lights of its own (the storyboard lights are used)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P3_OK);
  let lights = 0;
  g.group.traverse(o => { if (o.isLight) lights++; });
  assert.equal(lights, 0, 'no lights in the scene');
  g.dispose();
});

test('the molecules: the storyboard count, a matt sphere material, and no two molecules closer than 0.45 (vibrate 0, so the positions are exact)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL);
  const p = parts(g.group);
  assert.equal(p.molecules.count, 40, 'the instance count is the storyboard count');
  g.update(0.5);
  const pos = [];
  const m = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) { p.molecules.getMatrixAt(i, m); pos.push(new THREE.Vector3().setFromMatrixPosition(m)); }
  for (let i = 0; i < pos.length; i++) {
    for (let j = i + 1; j < pos.length; j++) {
      assert.ok(pos[i].distanceTo(pos[j]) >= 0.45 - 1e-9, `molecules ${i} and ${j} are ${pos[i].distanceTo(pos[j])} apart`);
    }
  }
  for (const v of pos) {
    assert.ok(Math.abs(v.x) <= 2.6 + 1e-9 && Math.abs(v.y) <= 1.6 + 1e-9 && Math.abs(v.z) <= 1.6 + 1e-9, 'every molecule is inside the box');
  }
  g.dispose();
});

test('the molecules must fit: a count the box cannot hold is refused at build, with the scene and the param named', async () => {
  const THREE = await loadThree();
  const tight = { molecules: { count: 300, box: [1, 1, 1] }, photons: [{ colour: '#ffffff', window: W(0, 1) }] };
  assert.throws(() => made(THREE, tight), err => {
    assert.ok(err instanceof mod.ParticleError);
    assert.ok(err.message.startsWith(LABEL + ' molecules.count: only '), err.message);
    return true;
  });
});

test('photons: the count is the storyboard count (91 points each: head and trail), and none is shown before the first start time', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P3_OK);
  const p = parts(g.group);
  assert.equal(photonCount(p), 60 + 24 + 12, 'one photon per storyboard count (scene 3: 60 white, 24 blue, 12 red)');
  // A photon is shown only from its start time on, so a little after the scene starts some photons are shown.
  g.update(13);
  const col = p.points[0].geometry.attributes.color.array;
  let seen = 0;
  for (let i = 0; i < photonCount(p); i++) if (col[3 * i] + col[3 * i + 1] + col[3 * i + 2] > 0) seen++;
  assert.ok(seen > 0, 'some photons are shown at 13 s, after the first ones have started');
  g.update(12.5);
  assert.ok(p.points[0].geometry.attributes.color.array.every(v => v === 0), 'no photon is shown before the first start time');
  g.dispose();
});

test('the photons start evenly spaced through their window: with spread 0 they all lie on the middle line, one spacing apart', async () => {
  const THREE = await loadThree();
  // 10 photons in 0 to 1 s at speed 6, no scatter: heads at time 0.9 are at x = -4.2 + 6 * (0.9 - start), starts 0.05, 0.15, ...
  const g = made(THREE, { molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 },
    photons: [{ wavelength: 1, count: 10, scatter: 0, spread: 0, window: W(0, 1) }] });
  const p = parts(g.group);
  g.update(0.9);
  const pos = p.points[0].geometry.attributes.position.array, col = p.points[0].geometry.attributes.color.array;
  const xs = [];
  for (let i = 0; i < 10; i++) {
    if (col[3 * i] + col[3 * i + 1] + col[3 * i + 2] === 0) continue;
    assert.ok(Math.abs(pos[3 * i + 1]) < 1e-6 && Math.abs(pos[3 * i + 2]) < 1e-6, `photon ${i} is on the middle line`);
    xs.push(pos[3 * i]);
  }
  xs.sort((a, b) => a - b);
  assert.ok(xs.length >= 8, `${xs.length} photons are shown at 0.9 s`);
  for (let i = 1; i < xs.length; i++) {
    assert.ok(Math.abs((xs[i] - xs[i - 1]) - 0.6) < 1e-4, `the gap ${i} is ${xs[i] - xs[i - 1]}, not 0.6`);
  }
  g.dispose();
});

test('brightness scales a photon group: brightness 2 gives twice the colour of brightness 1', async () => {
  const THREE = await loadThree();
  const headColour = brightness => {
    const g = made(THREE, { molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 },
      photons: [{ colour: '#ff8000', count: 1, scatter: 0, spread: 0, brightness, window: W(0, 0.01) }] });
    const p = parts(g.group);
    g.update(1.0);
    const c = p.points[0].geometry.attributes.color.array;
    g.dispose();
    return [c[0], c[1], c[2]];
  };
  const one = headColour(1), two = headColour(2);
  assert.ok(one[0] > 0, 'the photon is shown');
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(two[k] - 2 * one[k]) < 1e-6, `channel ${k}: ${two[k]} is twice ${one[k]}`);
});

test('the trail: the head is the brightest point of a photon, and each point further back is dimmer (a streak shows the direction)', async () => {
  const THREE = await loadThree();
  // 40 photons, no scatter, so each photon is a straight line (6 units, 1 s). Photon 0 starts at 0.0125 s and is fully faded in
  // from 0.2625 s; at 0.6 s its trail reaches back to 0.15 s, so only its trail points from 0.26 back to 0.15 s are still
  // fading in. Each point further back is dimmer mainly because the trail's brightness falls as the square of the share of the
  // trail left.
  const g = made(THREE, { molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 },
    photons: [{ wavelength: 0, count: 40, scatter: 0, window: W(0, 1) }] });
  const p = parts(g.group);
  g.update(0.6);
  const col = p.points[0].geometry.attributes.color.array;
  const N = photonCount(p), K = mod.PHOTON_SAMPLES;
  const brightness = k => col[3 * (k * N)] + col[3 * (k * N) + 1] + col[3 * (k * N) + 2];
  for (let k = 0; k + 1 < K; k++) {
    assert.ok(brightness(k) > brightness(k + 1), `point ${k} (${brightness(k)}) is brighter than point ${k + 1} (${brightness(k + 1)})`);
  }
  assert.ok(brightness(K - 1) > 0, 'the last trail point is still a little visible');
  g.dispose();
});

test('the photon look: every visible photon point stays inside the box grown by 0.4 units', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P3_OK);
  const p = parts(g.group);
  // The limits come from the box this scene uses (its half sizes plus the 0.4 units the photons travel beyond it).
  const limits = P3_OK.molecules.box.map(v => v / 2 + 0.4);
  for (const t of [13, 15, 17, 19, 19.9]) {
    g.update(t);
    const pos = p.points[0].geometry.attributes.position.array, col = p.points[0].geometry.attributes.color.array;
    for (let i = 0; i < mod.PHOTON_SAMPLES * photonCount(p); i++) {
      if (col[3 * i] + col[3 * i + 1] + col[3 * i + 2] === 0) continue;
      for (let a = 0; a < 3; a++) assert.ok(Math.abs(pos[3 * i + a]) <= limits[a] + 1e-6, `photon point ${i} axis ${a} at ${t} s is ${pos[3 * i + a]}`);
    }
  }
  g.dispose();
});

test('beams: each photon group gets one beam, lit only inside its window (zero before it, zero after it)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P3_OK);
  const p = parts(g.group);
  assert.equal(p.beams.length, 3, 'scene 3 has three photon groups, so three beams');
  const strength = (i, t) => { g.update(t); return p.beams[i].material.uniforms.uStrength.value; };
  assert.equal(strength(0, 12.5), 0, 'the white beam is dark before its window');
  assert.ok(strength(0, 15) > 0.25, 'the white beam is lit in its window');
  assert.equal(strength(0, 19.5), 0, 'the white beam is dark after its window');
  assert.ok(strength(2, 18.5) > 0, 'the red beam is lit in its window');
  g.dispose();
  const g5 = made(THREE, P5_OK);
  assert.equal(parts(g5.group).beams.length, 2, 'scene 5 has two beams');
  g5.dispose();
});

test('scatter: with scatter 0 every photon only moves forward (+x); with scatter 1 some photons move back (-x)', async () => {
  const THREE = await loadThree();
  const run = async scatter => {
    const params = { molecules: { count: 60, box: [5.2, 3.2, 3.2], vibrate: 0 },
      photons: [{ wavelength: 0, count: 60, scatter, bounces: 3, window: W(0, 1) }] };
    const g = made(THREE, params);
    const p = parts(g.group);
    let backwards = 0;
    // Compare the head's x at times 0.05 s apart, for every time step where the photon is shown in both.
    for (let t = 0.5; t < 6; t += 0.05) {
      g.update(t); const a = Float32Array.from(p.points[0].geometry.attributes.position.array), ca = p.points[0].geometry.attributes.color.array.slice();
      g.update(t + 0.05); const b = p.points[0].geometry.attributes.position.array, cb = p.points[0].geometry.attributes.color.array;
      for (let i = 0; i < photonCount(p); i++) {
        if (ca[3 * i] + ca[3 * i + 1] + ca[3 * i + 2] === 0 || cb[3 * i] + cb[3 * i + 1] + cb[3 * i + 2] === 0) continue;
        if (b[3 * i] < a[3 * i] - 1e-4) backwards++;
      }
    }
    g.dispose();
    return backwards;
  };
  assert.equal(await run(0), 0, 'no photon goes back with scatter 0');
  assert.ok(await run(1) > 0, 'some photons go back with scatter 1');
});

test('flashes: a molecule glows only after a scatter; with scatter 0 the flash points stay dark, with scatter 1 they light up', async () => {
  const THREE = await loadThree();
  const flashLit = async scatter => {
    const params = { molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 },
      photons: [{ wavelength: 0, count: 40, scatter, bounces: 3, window: W(0, 1) }] };
    const g = made(THREE, params);
    const p = parts(g.group);
    let lit = 0;
    for (let t = 0.2; t < 6; t += 0.1) {
      g.update(t);
      const c = p.points[1].geometry.attributes.color.array;
      for (let i = 0; i < c.length; i++) if (c[i] > 0) lit++;
    }
    g.dispose();
    return lit;
  };
  assert.equal(await flashLit(0), 0, 'no flash without a scatter');
  assert.ok(await flashLit(1) > 0, 'a flash after a scatter');
});

test('a wavelength group is drawn in the colour rule (wlColor): its photons point the same way as the rule colour', async () => {
  const THREE = await loadThree();
  const g = made(THREE, { molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 },
    photons: [{ wavelength: 1, count: 20, scatter: 0, bounces: 1, window: W(0, 1) }] });
  const p = parts(g.group);
  g.update(0.6);                                   // at 0.6 s the photons are in their visible part (each goes 6 units in 1 s)
  const want = colors.wlColor(1, new THREE.Color());
  const wn = Math.hypot(want.r, want.g, want.b);
  const col = p.points[0].geometry.attributes.color.array;
  let checked = 0;
  for (let i = 0; i < photonCount(p); i++) {
    const c = [col[3 * i], col[3 * i + 1], col[3 * i + 2]];
    const n = Math.hypot(...c);
    if (n === 0) continue;
    checked++;
    // The shown colour is the rule colour times a brightness, so its direction is the rule colour's direction.
    [want.r, want.g, want.b].forEach((w, k) => {
      assert.ok(Math.abs(c[k] / n - w / wn) < 1e-5, `channel ${k} of a red photon points along the rule colour`);
    });
  }
  assert.ok(checked > 0, 'some red photons are shown');
  g.dispose();
});

test('the flood: a glow in its colour that grows over its window (zero before, full after the window end)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P5_OK);
  const p = parts(g.group);
  assert.ok(p.flood, 'the flood is made when the storyboard asks for it');
  const strength = () => p.flood.material.uniforms.uStrength.value;
  g.update(26);
  assert.equal(strength(), 0, 'no flood before its window');
  g.update(28.48);
  assert.ok(Math.abs(strength() - 0.5 * seg(28.48, 27.03, 29.94)) < 1e-9, 'it grows over its window');
  g.update(31);
  assert.ok(Math.abs(strength() - 0.5) < 1e-9, 'full after its window');
  g.dispose();
  const none = made(THREE, P3_OK);
  assert.equal(parts(none.group).flood, null, 'scene 3 has no flood');
  none.dispose();
});

// The real sky-blue storyboard's two particle_field scenes (scenes[3] and scenes[5]): they use the optional look fields
// (molecules.radius and far, backdrop), so the time-only, dispose and story checks below run with those fields on.
const REAL = loadStoryboard(path.join(KIT, 'storyboards', 'sky-blue', 'storyboard.json')).data;
const REAL3 = REAL.scenes[3], REAL5 = REAL.scenes[5];
const realBuild = (THREE, params) => mod.build(params, { THREE, words: REAL.words, label: LABEL });

test('time-only state: a frame drawn cold equals the same frame drawn after other frames (photons, trails, molecules, halos, flashes, beams, flood and its tint), for the stills scene 5 and the real scenes 3 and 5', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const p = parts(g.group);
    const m = new THREE.Matrix4();
    const mols = [], halos = [];
    for (let i = 0; i < p.molecules.count; i++) {
      p.molecules.getMatrixAt(i, m); mols.push(m.toArray().join(','));
      p.halos.getMatrixAt(i, m); halos.push(m.toArray().join(','));
    }
    return {
      mols, halos,
      haloCol: Array.from(p.halos.geometry.attributes.aFlash.array),
      photonPos: Array.from(p.points[0].geometry.attributes.position.array),
      photonCol: Array.from(p.points[0].geometry.attributes.color.array),
      flashCol: Array.from(p.points[1].geometry.attributes.color.array),
      beams: p.beams.map(b => b.material.uniforms.uStrength.value),
      flood: p.flood ? p.flood.material.uniforms.uStrength.value : null,
      tint: p.backdrop.material.uniforms.uFlood.value.toArray(),
    };
  };
  const cases = [
    [b => made(THREE, P5_OK), [3, 25, 28, 30.5], 27.7],
    [b => realBuild(THREE, REAL3.params), [3, 15, 20, 14.5], 18.2],
    [b => realBuild(THREE, REAL5.params), [3, 27, 33, 29], 30.2],
  ];
  for (const [mk, before, at] of cases) {
    const warm = mk();
    for (const t of before) warm.update(t);
    warm.update(at);
    const cold = mk();
    cold.update(at);
    assert.ok(snap(cold).flashCol.some(v => v > 0), `the snapshot covers flashes (some molecules are lit at ${at} s)`);
    assert.ok(snap(cold).haloCol.some(v => v > 0), `the snapshot covers halos (some rims are lit at ${at} s)`);
    assert.ok(snap(cold).beams.some(v => v > 0), `the snapshot covers a lit beam at ${at} s`);
    assert.deepEqual(snap(warm), snap(cold));
    warm.dispose(); cold.dispose();
  }
});

test('dispose frees everything the scene made: every geometry, material and texture, and every instanced mesh (molecules, far molecules, halos), for the stills scenes and the real scenes 3 and 5', async () => {
  const THREE = await loadThree();
  // The classes the scene makes are subclassed so that each instance is recorded (the scene takes them from ctx.THREE).
  const created = [];
  const T = Object.assign({}, THREE);
  for (const name of ['BufferGeometry', 'SphereGeometry', 'PlaneGeometry', 'CylinderGeometry', 'MeshStandardMaterial', 'PointsMaterial',
    'ShaderMaterial', 'DataTexture', 'InstancedMesh']) {
    const Base = THREE[name];
    T[name] = class extends Base { constructor(...a) { super(...a); created.push(this); } };
  }
  for (const [params, words] of [[P3_OK, SB.words], [P5_OK, SB.words], [REAL3.params, REAL.words], [REAL5.params, REAL.words]]) {
    created.length = 0;
    const b = mod.build(params, { THREE: T, words, label: LABEL });
    const eventCount = new Map(created.map(o => [o, 0]));
    for (const o of created) o.addEventListener('dispose', () => eventCount.set(o, eventCount.get(o) + 1));
    const meshes = created.filter(o => o.isInstancedMesh).map(o => o.name).sort();
    assert.deepEqual(meshes, ['far', 'halos', 'molecules'], 'the molecules, far molecules and halos are InstancedMeshes (made)');
    assert.ok(created.some(o => o.isTexture), 'the glow texture is made');
    assert.ok(created.some(o => o.isBufferGeometry && o.type === 'CylinderGeometry'), 'the beam tubes are made');
    assert.ok(created.some(o => o.isMaterial), 'materials are made');
    // Every geometry and material that is drawn is one of the recorded ones (so none escapes the check).
    b.group.traverse(o => {
      if (!o.isMesh && !o.isPoints) return;
      assert.ok(created.includes(o.geometry), `the geometry of "${o.name}" is recorded`);
      assert.ok(created.includes(o.material), `the material of "${o.name}" is recorded`);
    });
    b.dispose();
    const kind = o => (o.isInstancedMesh ? `the instanced mesh "${o.name}"` : o.isTexture ? 'a texture' : o.isBufferGeometry ? `a geometry (${o.type})` : `a material (${o.type})`);
    for (const o of created) {
      assert.equal(eventCount.get(o), 1, `dispose: ${kind(o)} must fire its dispose event once (it fired ${eventCount.get(o)} times)`);
    }
  }
});

test('the flood: its glow is a ShaderMaterial and its geometry is freed too (scene 5 only)', async () => {
  const THREE = await loadThree();
  const b = made(THREE, P5_OK);
  const p = parts(b.group);
  const geoEvents = [];
  p.flood.geometry.addEventListener('dispose', () => geoEvents.push('geometry'));
  p.flood.material.addEventListener('dispose', () => geoEvents.push('material'));
  b.dispose();
  assert.deepEqual(geoEvents.sort(), ['geometry', 'material']);
});

test('the new optional look fields: the schema and plan refuse bad values, naming the param (radius, far, backdrop)', () => {
  const cases = {
    'a radius of 0.01': [p => { p.molecules = { radius: 0.01 }; }, 'molecules.radius: must be a number from 0.03 to 0.4'],
    'a radius of 0.5': [p => { p.molecules = { radius: 0.5 }; }, 'molecules.radius: must be a number from 0.03 to 0.4'],
    'far of 401': [p => { p.molecules = { far: 401 }; }, 'molecules.far: must be a whole number from 0 to 400'],
    'far of 2.5': [p => { p.molecules = { far: 2.5 }; }, 'molecules.far: must be a whole number from 0 to 400'],
    'a numeric backdrop colour': [p => { p.backdrop = { colour: 0x223344 }; }, 'backdrop.colour: must be text'],
    'a backdrop strength of 2': [p => { p.backdrop = { strength: 2 }; }, 'backdrop.strength: must be a number from 0 to 1'],
    'an unknown backdrop field': [p => { p.backdrop = { glow: 1 }; }, 'backdrop: unknown field "glow"'],
    'a backdrop that is not an object': [p => { p.backdrop = 3; }, 'backdrop: must be an object'],
  };
  for (const [name, [break_, text]] of Object.entries(cases)) {
    const p = clone(P3_OK);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.ParticleError, `${name}: a ParticleError`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    }, name);
  }
  const ok = mod.plan({ ...clone(P3_OK), molecules: { radius: 0.2, far: 0 }, backdrop: { colour: 'white', strength: 0 } }, SB.words, LABEL);
  assert.equal(ok.molecules.radius, 0.2);
  assert.equal(ok.molecules.far, 0);
  assert.deepEqual(ok.backdrop, { colour: colors.parseColor('white'), strength: 0 });
});

test('the real storyboard scenes 3 and 5 pass the schema and plan, and the schema battery agrees with plan for them (the new fields included)', () => {
  for (const sc of [REAL3, REAL5]) {
    assert.equal(sc.type, 'particle_field');
    assert.deepEqual(check(mod.schema, sc.params), []);
    assert.doesNotThrow(() => mod.plan(sc.params, REAL.words, LABEL));
    const { cases } = schemaBattery(mod.schema, sc.params, { knownWord: 'blue' });
    assert.ok(cases.length > 100, `the battery has ${cases.length} cases`);
    assert.deepEqual(batteryMisses(p => mod.plan(p, REAL.words, LABEL), cases, 'scene "particle_field"'), []);
  }
});

test('radius: the default .08 keeps the old seeded paths exactly (checked against fixed numbers from the code before G2); a bigger radius keeps the molecules further apart (.45 times radius / .08)', async () => {
  const THREE = await loadThree();
  const base = { molecules: { count: 40, box: [5.2, 3.2, 3.2], vibrate: 0 }, photons: [{ wavelength: 0, count: 30, scatter: 1, window: W(0, 1) }] };
  const a = made(THREE, base), b = made(THREE, { ...base, molecules: { ...base.molecules, radius: 0.08 } });
  a.update(0.8); b.update(0.8);
  assert.deepEqual(Array.from(parts(a.group).points[0].geometry.attributes.position.array),
    Array.from(parts(b.group).points[0].geometry.attributes.position.array), 'radius .08 written out is the same as left out');
  // Fixed numbers worked out with the code from before G2 (the last commit's particle_field.js, same params): photon heads
  // (photon 19 has been scattered by 1.6 s) and molecule positions. The new code must give the same ones.
  const OLD_HEADS = [[0.8, 0, [1.7, -1.067723, 1.264827]], [0.8, 7, [0.3, 0.505983, -1.410443]],
    [1.6, 19, [0.086805, -1.191674, 2]], [1.6, 29, [0.7, 0.206847, 0.3917]]];
  const OLD_MOLS = [[0, [-2.055651, 0.960343, 0.415047]], [13, [-1.926269, 0.203397, -0.668378]], [39, [-2.532316, 0.164688, 0.907086]]];
  const near = (got, want, what) => want.forEach((w, k) => assert.ok(Math.abs(got[k] - w) < 1e-5, `${what}: ${got[k]} is not the old ${w}`));
  for (const [t, i, want] of OLD_HEADS) {
    a.update(t);
    const pos = parts(a.group).points[0].geometry.attributes.position.array;
    near([pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], want, `photon ${i} at ${t} s`);
  }
  const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3();
  for (const [i, want] of OLD_MOLS) {
    parts(a.group).molecules.getMatrixAt(i, m4); v3.setFromMatrixPosition(m4);
    near([v3.x, v3.y, v3.z], want, `molecule ${i}`);
  }
  a.dispose(); b.dispose();
  const big = made(THREE, { ...base, molecules: { count: 20, box: [6, 6, 6], vibrate: 0, radius: 0.2 } });
  const p = parts(big.group);
  big.update(0.5);
  const m = new THREE.Matrix4(), pos = [];
  for (let i = 0; i < 20; i++) { p.molecules.getMatrixAt(i, m); pos.push(new THREE.Vector3().setFromMatrixPosition(m)); }
  for (let i = 0; i < pos.length; i++) {
    for (let j = i + 1; j < pos.length; j++) {
      assert.ok(pos[i].distanceTo(pos[j]) >= 0.45 * 0.2 / 0.08 - 1e-9, `molecules ${i} and ${j} are ${pos[i].distanceTo(pos[j])} apart`);
    }
  }
  assert.ok(Math.abs(p.molecules.geometry.parameters.radius - 0.2) < 1e-12, 'the sphere has the storyboard radius');
  big.dispose();
});

test('the far molecules: "far" spheres, all behind the cloud (z below minus the half depth minus 3), none in front; far 0 makes none', async () => {
  const THREE = await loadThree();
  const g = made(THREE, { ...clone(SMALL), molecules: { ...SMALL.molecules, far: 50 } });
  const p = parts(g.group);
  assert.equal(p.far.count, 50);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 50; i++) {
    p.far.getMatrixAt(i, m);
    const v = new THREE.Vector3().setFromMatrixPosition(m);
    assert.ok(v.z <= -(1.6 + 3) + 1e-9 && v.z >= -(1.6 + 3 + 32) - 1e-9, `far molecule ${i} is at z ${v.z}`);
  }
  g.dispose();
  const none = made(THREE, { ...clone(SMALL), molecules: { ...SMALL.molecules, far: 0 } });
  assert.equal(parts(none.group).far, null);
  none.dispose();
});

test('the backdrop: a big sphere seen from inside, in the backdrop colour times its strength; the flood colour fills it as the flood grows (zero before)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P5_OK);
  const p = parts(g.group);
  assert.ok(p.backdrop, 'the backdrop is made');
  assert.equal(p.backdrop.material.side, THREE.BackSide);
  const want = new THREE.Color('#2a3a52').multiplyScalar(0.5);
  assert.ok(p.backdrop.material.uniforms.uColor.value.equals(want), 'the default backdrop colour times .5');
  g.update(26);
  assert.deepEqual(p.backdrop.material.uniforms.uFlood.value.toArray(), [0, 0, 0], 'no flood tint before the flood window');
  g.update(31);
  const full = new THREE.Color('#3a8cff').multiplyScalar(0.5).toArray();
  p.backdrop.material.uniforms.uFlood.value.toArray().forEach((v, k) => assert.ok(Math.abs(v - full[k]) < 1e-9, `channel ${k}`));
  g.dispose();
});

test('the shader additions really reach the three.js shaders (molecules: rim, flood tint and depth; points: size per point, size cap and depth)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P5_OK);
  const p = parts(g.group);
  const lib = name => ({ uniforms: {}, vertexShader: THREE.ShaderLib[name].vertexShader, fragmentShader: THREE.ShaderLib[name].fragmentShader });
  const std = lib('standard');
  p.molecules.material.onBeforeCompile(std);
  assert.match(std.fragmentShader, /uniform vec3 uRim/);
  assert.match(std.fragmentShader, /outgoingLight \+= uRim/);
  assert.match(std.fragmentShader, /outgoingLight \*= kitDepth/);
  assert.ok(std.uniforms.uRim && std.uniforms.uFlood && std.uniforms.uCentre && std.uniforms.uCloudR, 'its uniforms are given');
  for (const pts of p.points) {
    const sh = lib('points');
    pts.material.onBeforeCompile(sh);
    assert.match(sh.vertexShader, /attribute float aSize/);
    assert.match(sh.vertexShader, /gl_PointSize = size \* aSize;/);
    assert.match(sh.vertexShader, /gl_PointSize = min\(gl_PointSize, scale \*/);
    assert.match(sh.vertexShader, /vColor\.rgb \*= kitDepth/);
  }
  g.dispose();
});

test('the photon look: the head point is bigger than the trail, and the trail tapers (each point no wider than the one before)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL);
  const size = parts(g.group).points[0].geometry.attributes.aSize.array;
  const N = 40, K = mod.PHOTON_SAMPLES;
  assert.ok(size[0] > size[N], 'the head is bigger than the first trail point');
  for (let k = 1; k + 1 < K; k++) assert.ok(size[k * N] >= size[(k + 1) * N], `trail point ${k} is no smaller than ${k + 1}`);
  assert.ok(size[(K - 1) * N] > 0, 'the last trail point is still drawn');
  g.dispose();
});

// How many times each photon's head changes direction, sampled every 0.01 s. This is a turn count, not a scatter count: one
// scatter often shows as two turns (the 0.01 s step that straddles the corner also points a new way), so it is higher
// than the real number of scatter events. A photon that is never scattered has 0 turns, so the "straight" share is exact.
function turnsPerPhoton(b, from, to) {
  const pts = parts(b.group).points[0];
  const N = pts.geometry.attributes.position.count / mod.PHOTON_SAMPLES;
  const lastPos = new Array(N).fill(null), lastDir = new Array(N).fill(null), turns = new Array(N).fill(0);
  for (let t = from; t < to; t += 0.01) {
    b.update(t);
    const p = pts.geometry.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const q = [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
      if (lastPos[i]) {
        const d = q.map((v, a) => v - lastPos[i][a]), n = Math.hypot(...d);
        if (n > 1e-6) {
          const u = d.map(v => v / n);
          if (lastDir[i] && u[0] * lastDir[i][0] + u[1] * lastDir[i][1] + u[2] * lastDir[i][2] < 0.995) turns[i]++;
          lastDir[i] = u;
        }
      }
      lastPos[i] = q;
    }
  }
  return turns;
}

test('the story in the real storyboard: in scenes 3 and 5 blue photons turn (are scattered) far more often than red, and most red photons go straight', async () => {
  const THREE = await loadThree();
  for (const sc of [REAL3, REAL5]) {
    const P = mod.plan(sc.params, REAL.words, LABEL);
    const b = realBuild(THREE, sc.params);
    const turns = turnsPerPhoton(b, P.photons[0].from, P.photons[0].from + 14);
    b.dispose();
    let o = 0;
    const stats = P.photons.map(g => {
      const s = turns.slice(o, o + g.count); o += g.count;
      return { wl: g.wavelength, mean: s.reduce((a, c) => a + c, 0) / g.count, straight: s.filter(v => v === 0).length / g.count };
    });
    const blue = stats.find(s => s.wl === 0), red = stats.find(s => s.wl === 1);
    assert.ok(blue.mean >= 1, `blue photons change direction ${blue.mean} times on average`);
    assert.ok(blue.mean >= 2 * red.mean, `blue photons (${blue.mean} turns each) change direction at least twice as often as red (${red.mean})`);
    assert.ok(red.straight >= 0.6, `${red.straight} of the red photons go straight`);
  }
});

test('the real scenes 3 and 5 look different by their params: scene 3 has few big molecules, scene 5 many small ones in a bigger box, different backdrops, and only scene 5 a flood', () => {
  const a = REAL3.params, b = REAL5.params;
  assert.ok(a.molecules.radius >= 2 * b.molecules.radius, 'scene 3 molecules are at least twice as big');
  assert.ok(b.molecules.count >= 5 * a.molecules.count, 'scene 5 has at least five times as many molecules');
  assert.ok(b.molecules.box.reduce((x, y) => x * y) > 2 * a.molecules.box.reduce((x, y) => x * y), 'scene 5 box is more than twice the volume');
  assert.notEqual(a.backdrop.colour, b.backdrop.colour);
  assert.equal(a.flood, undefined);
  assert.ok(b.flood);
});
