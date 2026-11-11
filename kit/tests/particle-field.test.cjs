// Scene type particle_field (kit/template/scenes/particle_field.js): its schema, its refusals, its anchors, and its look (the
// molecules, the photons and their trails and scatter, the beams, the flashes, the flood, time-only state, dispose). The three.js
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
  assert.equal(mod.PHOTON_SAMPLES, 46, 'each photon is drawn as 46 glow points (its head and its trail)');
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

test('the defaults: count 30, speed 6, scatter .5, bounces 3, spread 1, brightness 1 for a photon group; 120 molecules in a 5.2 x 3.2 x 3.2 box, colour #2f3c4d; no flood', () => {
  const P = mod.plan({ photons: [{ colour: '#ffffff', window: W(0, 1) }] }, SB.words, LABEL);
  assert.deepEqual(P.photons[0], {
    colour: colors.parseColor('#ffffff'), wavelength: null, from: 0, to: 1, count: 30, speed: 6, scatter: 0.5, bounces: 3,
    spread: 1, brightness: 1,
  });
  assert.equal(P.molecules.count, 120);
  assert.deepEqual(P.molecules.box, [5.2, 3.2, 3.2]);
  assert.equal(P.molecules.colour, colors.parseColor('#2f3c4d'));
  assert.equal(P.molecules.vibrate, 0.03);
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
// The parts of a built scene: its instanced molecules, its Points objects (photons first, then flashes), its beams (one per
// photon group, named "beam") and its flood (named "flood").
function parts(group) {
  const out = { molecules: null, points: [], flood: null, beams: [] };
  group.traverse(o => {
    if (o.isInstancedMesh) out.molecules = o;
    else if (o.isPoints) out.points.push(o);
    else if (o.isMesh && o.name === 'flood') out.flood = o;
    else if (o.isMesh && o.name === 'beam') out.beams.push(o);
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

test('photons: the count is the storyboard count (12 points each: head and trail), and none is shown before the first start time', async () => {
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
  // from 0.2625 s; at 0.6 s its trail reaches back to 0.15 s, so only its last twelve trail points (0.26 to 0.15 s) are still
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

test('time-only state: a frame drawn cold equals the same frame drawn after other frames (photons, trails, molecules, flashes, beams, flood)', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const p = parts(g.group);
    const m = new THREE.Matrix4();
    const mols = [];
    for (let i = 0; i < p.molecules.count; i++) { p.molecules.getMatrixAt(i, m); mols.push(m.toArray().join(',')); }
    return {
      mols,
      photonPos: Array.from(p.points[0].geometry.attributes.position.array),
      photonCol: Array.from(p.points[0].geometry.attributes.color.array),
      flashCol: Array.from(p.points[1].geometry.attributes.color.array),
      beams: p.beams.map(b => b.material.uniforms.uStrength.value),
      flood: p.flood ? p.flood.material.uniforms.uStrength.value : null,
    };
  };
  const warm = made(THREE, P5_OK);
  warm.update(3); warm.update(25); warm.update(28); warm.update(30.5);
  warm.update(27.7);
  const cold = made(THREE, P5_OK);
  cold.update(27.7);
  assert.ok(snap(cold).flashCol.some(v => v > 0), 'the snapshot covers flashes (some molecules are lit at 27.7 s)');
  assert.ok(snap(cold).beams.some(v => v > 0), 'the snapshot covers a lit beam at 27.7 s');
  assert.deepEqual(snap(warm), snap(cold));
  warm.dispose(); cold.dispose();
});

test('dispose frees everything the scene made: every geometry, material and texture, and the instanced molecules (each gets its dispose event)', async () => {
  const THREE = await loadThree();
  // The classes the scene makes are subclassed so that each instance is recorded (the scene takes them from ctx.THREE).
  const created = [];
  const T = Object.assign({}, THREE);
  for (const name of ['BufferGeometry', 'SphereGeometry', 'PlaneGeometry', 'MeshStandardMaterial', 'PointsMaterial', 'ShaderMaterial', 'DataTexture', 'InstancedMesh']) {
    const Base = THREE[name];
    T[name] = class extends Base { constructor(...a) { super(...a); created.push(this); } };
  }
  for (const params of [P3_OK, P5_OK]) {
    created.length = 0;
    const b = mod.build(params, { THREE: T, words: SB.words, label: LABEL });
    const eventCount = new Map(created.map(o => [o, 0]));
    for (const o of created) o.addEventListener('dispose', () => eventCount.set(o, eventCount.get(o) + 1));
    assert.ok(created.some(o => o.isInstancedMesh), 'the molecules are an InstancedMesh (made)');
    assert.ok(created.some(o => o.isTexture), 'the glow texture is made');
    assert.ok(created.some(o => o.isBufferGeometry), 'geometries are made');
    assert.ok(created.some(o => o.isMaterial), 'materials are made');
    b.dispose();
    const kind = o => (o.isInstancedMesh ? 'the instanced molecules' : o.isTexture ? 'a texture' : o.isBufferGeometry ? 'a geometry' : `a material (${o.type})`);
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
