// The Earth asset (kit/template/assets/earth.js): the lit globe with its land in the surface texture, the seeded land field,
// time-only state, dispose, and the Caption-text rule for the file. The three.js is the real one (kit/vendor). No browser needed.
// Run with: node --test tests/earth.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const earthAsset = require('../template/assets/earth.js');
const { findViolations, loadAllStoryboards } = require('./caption-rule.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const FILE = path.join(KIT, 'template', 'assets', 'earth.js');

let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-earth-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}
function meshes(group) {
  const out = [];
  group.traverse(o => { if (o.isMesh) out.push(o); });
  return out;
}
const SMALL = { texWidth: 128 };      // a small texture keeps the tests quick

test('the asset exports makeEarth and makeLandField, and registers on KIT.assets in the browser form', () => {
  assert.equal(typeof earthAsset.makeEarth, 'function');
  assert.equal(typeof earthAsset.makeLandField, 'function');
  const vm = require('vm');
  const sandbox = { window: { KIT: { math: require('../template/engine/math.js') } } };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(FILE, 'utf8'), sandbox, { filename: FILE });
  assert.equal(typeof sandbox.window.KIT.assets.earth.makeEarth, 'function');
});

test('the land field is seeded: the same seed gives the same shapes, another seed gives other shapes; about a third is land', () => {
  const a = earthAsset.makeLandField(1), b = earthAsset.makeLandField(1), c = earthAsset.makeLandField(2);
  let same = 0, diff = 0, land = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    const th = i * 2.399963, y = 1 - 2 * ((i + .5) / 400), r = Math.sqrt(1 - y * y);
    const x = r * Math.cos(th), z = r * Math.sin(th);
    if (a.height(x, y, z) === b.height(x, y, z)) same++;
    if ((a.height(x, y, z) > 0) !== (c.height(x, y, z) > 0)) diff++;
    if (a.height(x, y, z) > 0) land++;
    n++;
  }
  assert.equal(same, n, 'the same seed, the same field');
  assert.ok(diff > n * .1, `another seed differs at ${diff} of ${n} points`);
  assert.ok(land > n * .2 && land < n * .45, `about a third of the sphere is land (${land} of ${n})`);
});

test('the surface colour: sea is bluish, land is greenish or brown, the poles are white; the same point gives the same colour', () => {
  const f = earthAsset.makeLandField(1), out = [0, 0, 0], out2 = [0, 0, 0];
  f.colourAt(-.3, 1, 0, 0, 0x1a6ea8, 0x7fa04e, out);
  assert.ok(out[2] > out[0] + 40, `deep sea is bluish (${out})`);
  f.colourAt(.08, 1, 0, 0, 0x1a6ea8, 0x7fa04e, out);
  assert.ok(out[1] > out[2], `lowland is green-ish (${out})`);
  f.colourAt(.3, 0, 1, 0, 0x1a6ea8, 0x7fa04e, out);
  assert.ok(out.every(v => v > 200), `the pole is white (${out})`);
  f.colourAt(.08, 1, 0, 0, 0x1a6ea8, 0x7fa04e, out2);
  f.colourAt(.08, 1, 0, 0, 0x1a6ea8, 0x7fa04e, out);
  assert.deepEqual(out, out2);
});

test('makeEarth: a lit globe with land in its texture, and the options (radius, seed) are used', async () => {
  const THREE = await loadThree();
  const e = earthAsset.makeEarth(THREE, { ...SMALL, radius: 2, seed: 5 });
  const surface = meshes(e.group).find(m => m.name === 'earth-surface');
  assert.equal(surface.material.type, 'MeshStandardMaterial', 'lit by the scene lights');
  assert.equal(surface.geometry.parameters.radius, 2);
  assert.ok(surface.material.map.isDataTexture);
  assert.equal(surface.material.map.image.width, 128);
  assert.equal(surface.material.map.colorSpace, THREE.SRGBColorSpace);
  // The filtering: mipmaps (linear-mipmap-linear) and anisotropy 4.
  assert.equal(surface.material.map.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(surface.material.map.generateMipmaps, true);
  assert.equal(surface.material.map.anisotropy, 4);
  // The shore smoothing: a texel far from the sea level (|height| >= .04) is exactly the colour at its centre; at least one
  // texel near a shore is not (it is the average of 4 points spread over it).
  {
    const f = earthAsset.makeLandField(5), d = surface.material.map.image.data, w = 128, hh = 64, col = [0, 0, 0];
    let far = 0, farSame = 0, nearDiff = 0;
    for (let j = 0; j < hh; j++) {
      for (let i = 0; i < w; i++) {
        const th = (1 - (j + .5) / hh) * Math.PI, st = Math.sin(th), lon = (i + .5) / w * 2 * Math.PI;
        const x = -Math.cos(lon) * st, y = Math.cos(th), z = Math.sin(lon) * st, h = f.height(x, y, z);
        f.colourAt(h, x, y, z, 0x1a6ea8, 0x7fa04e, col);
        const p = 4 * (j * w + i), same = [0, 1, 2].every(k => d[p + k] === Math.round(col[k]));
        if (Math.abs(h) >= .04) { far++; if (same) farSame++; } else if (!same) nearDiff++;
      }
    }
    assert.ok(far > 0 && farSame === far, `texels away from a shore are their centre colour (${farSame} of ${far})`);
    assert.ok(nearDiff > 0, `some texels near a shore are averaged (${nearDiff})`);
  }
  const other = earthAsset.makeEarth(THREE, { ...SMALL, radius: 2, seed: 6 });
  const a = surface.material.map.image.data, b = meshes(other.group).find(m => m.name === 'earth-surface').material.map.image.data;
  let diff = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  assert.ok(diff > a.length * .1, 'another seed gives another surface');
  // The same options twice give the same bytes, and each texture is its own object (disposing one leaves the other alone).
  const again = earthAsset.makeEarth(THREE, { ...SMALL, radius: 2, seed: 5 });
  const c = meshes(again.group).find(m => m.name === 'earth-surface').material.map;
  assert.deepEqual(Array.from(c.image.data), Array.from(a));
  assert.notEqual(c, surface.material.map);
  e.dispose(); other.dispose(); again.dispose();
});

test('the sea and land colour options end up in the picture (a red sea gives a red-leaning surface)', async () => {
  const THREE = await loadThree();
  const e = earthAsset.makeEarth(THREE, { ...SMALL, sea: 0xcc2222, land: 0xcccc22 });
  const d = meshes(e.group).find(m => m.name === 'earth-surface').material.map.image.data;
  let r = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; b += d[i + 2]; }
  assert.ok(r > b * 1.5, `red ${r} against blue ${b}`);
  e.dispose();
});

test('update(t, air): the air shells follow the strength (hidden at 0, glowing at 1) and the globe turns with t', async () => {
  const THREE = await loadThree();
  const e = earthAsset.makeEarth(THREE, SMALL);
  const shell = meshes(e.group).find(m => m.name === 'earth-air-shell'), skin = meshes(e.group).find(m => m.name === 'earth-air-skin');
  e.update(1, 0);
  assert.equal(shell.visible, false);
  assert.equal(skin.visible, false);
  e.update(1, .5);
  assert.equal(shell.visible, true);
  assert.ok(Math.abs(shell.material.uniforms.uStrength.value - .8) < 1e-9, 'half the air, half of 1.6');
  e.update(1, 7);
  assert.ok(Math.abs(shell.material.uniforms.uStrength.value - 1.6) < 1e-9, 'air above 1 is held at 1');
  const globe = meshes(e.group).find(m => m.name === 'earth-surface').parent;
  e.update(0, 1); const r0 = globe.rotation.y;
  e.update(10, 1);
  assert.ok(globe.rotation.y > r0, 'it turns');
  assert.equal(shell.material.side, THREE.BackSide);
  e.dispose();
});

test('time-only state: a frame drawn cold equals the same frame drawn after other frames', async () => {
  const THREE = await loadThree();
  const snap = e => {
    const ms = meshes(e.group);
    return ms.map(m => [m.name, m.visible, m.parent.rotation.y, m.material.uniforms ? m.material.uniforms.uStrength.value : null]);
  };
  const warm = earthAsset.makeEarth(THREE, SMALL), cold = earthAsset.makeEarth(THREE, SMALL);
  warm.update(3, 1); warm.update(40, .2); warm.update(7, 0);
  warm.update(12.5, .6); cold.update(12.5, .6);
  assert.deepEqual(snap(warm), snap(cold));
  warm.dispose(); cold.dispose();
});

test('dispose frees every geometry, material and texture it made', async () => {
  const THREE = await loadThree();
  const e = earthAsset.makeEarth(THREE, SMALL);
  const objs = new Set();
  e.group.traverse(o => {
    if (o.geometry) objs.add(o.geometry);
    if (o.material) { objs.add(o.material); if (o.material.map) objs.add(o.material.map); }
  });
  let freed = 0;
  for (const x of objs) x.addEventListener('dispose', () => { freed++; });
  e.dispose();
  assert.equal(freed, objs.size, `${freed} of ${objs.size} freed`);
  assert.ok(objs.size >= 7, 'the globe, two shells, their geometries and materials, and the texture');
});

test('Caption-text rule: earth.js (and the scene that uses it) hold no chapter text, no run of 3 caption words and no duration literal, for every storyboard', () => {
  const sbs = loadAllStoryboards(KIT);
  assert.ok(sbs.length >= 1);
  const problems = [];
  for (const rel of ['assets/earth.js', 'scenes/planet_atmosphere.js']) {
    const text = fs.readFileSync(path.join(KIT, 'template', rel), 'utf8');
    for (const sb of sbs) problems.push(...findViolations(text, sb.data, `${sb.name}, ${rel}`));
  }
  assert.deepEqual(problems, []);
});
