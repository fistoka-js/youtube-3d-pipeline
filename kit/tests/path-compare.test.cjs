// Scene type path_compare (kit/template/scenes/path_compare.js): the schema, the refusals, the anchors, the layout (and that
// every allowed size fits the frame), and the look (the Earth, the suns, the horizon line, the beams and their colours, the
// sparks, the dot, soft edges, brightness at or below 1, time-only state, dispose). The three.js is the real one
// (kit/vendor). No browser needed.
// Run with: node --test tests/path-compare.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { AnchorError } = require('../template/engine/anchors.js');
const colors = require('../template/engine/colors.js');
const timelineMod = require('../template/engine/timeline.js');
const mod = require('../template/scenes/path_compare.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'sky-blue', 'stills', 'path_compare.json')).data;
const SCENE = SB.scenes[0];
const LABEL = 'scene "path_compare" (scenes[0])';
const clone = o => JSON.parse(JSON.stringify(o));
const W = (from, to) => ({ from: { time: from }, to: { time: to } });
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const L = mod.LOOK;
// The width a camera 12 units away sees in the 1080 by 1920 frame (field of view 54 degrees, engine/core.js).
const FRAME_WIDTH = 2 * 12 * Math.tan(27 * Math.PI / 180) * 1080 / 1920;
// Sizes from corner to corner of the allowed range (the defaults are radius 5, thickness .8).
const SIZES = [[5, 0.8], [3, 0.3], [3, 0.9], [6, 0.3], [6, 0.9], [4.5, 0.6]];

let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-path-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}
const made = (THREE, params) => mod.build(params, { THREE, words: SB.words, label: LABEL });
const byName = (group, name) => { let f = null; group.traverse(o => { if (o.name === name) f = o; }); return f; };
// Small params with plain times: noon sun at 1, glow 1.5-2, low sun at 2.5, long beam 3-4, noon dims 4-5, sparks 6-7, arrive 8-9.
const SMALL = { noon_in: { time: 1 }, glow: W(1.5, 2), sun_low: { time: 2.5 }, long_beam: W(3, 4), noon_dim: W(4, 5),
  scatter: W(6, 7), arrive: W(8, 9) };
const sized = (R, h, extra = {}) => ({ ...SMALL, earth: { radius: R }, air: { thickness: h, ...extra } });
// A colour's hue in degrees on screen (after the sRGB step).
function hueOf(c) {
  const [r, g, b] = c.clone().convertLinearToSRGB().toArray(), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const h = mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn);
  return (h * 60 + 360) % 360;
}

test('the module registers as path_compare, with a schema and a build function', () => {
  assert.equal(mod.type, 'path_compare');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.plan, 'function');
});

test('kit/schema/scenes/path_compare.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'path_compare.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the stills storyboard scene passes the schema and plan, in set S', () => {
  assert.equal(SCENE.type, 'path_compare');
  assert.equal(SCENE.set, 'S');
  assert.deepEqual(check(mod.schema, SCENE.params), []);
  assert.doesNotThrow(() => mod.plan(SCENE.params, SB.words, LABEL));
});

test('the schema refuses broken params, and plan refuses every value the schema refuses (a battery)', () => {
  const full = { ...clone(SCENE.params), earth: { radius: 6, colour: '#123' }, air: { thickness: 0.9, colour: 'cyan' }, sparks: 10 };
  for (const base of [clone(SCENE.params), full]) {
    const { cases } = schemaBattery(mod.schema, base, { knownWord: 'blue' });
    assert.ok(cases.length > 100, `the battery has ${cases.length} cases`);
    assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "path_compare"'), []);
  }
});

test('the schema refuses the named mistakes (a missing time, sizes out of range, a numeric colour, a fraction of a spark, extra fields)', () => {
  const cases = {
    'no scatter': p => { delete p.scatter; },
    'a radius of 2': p => { p.earth = { radius: 2 }; },
    'a radius of 7': p => { p.earth = { radius: 7 }; },
    'a thickness of 0.2': p => { p.air = { thickness: 0.2 }; },
    'a thickness of 1': p => { p.air = { thickness: 1 }; },
    'a numeric air colour': p => { p.air = { colour: 0x4a90ff }; },
    'sparks 1.5': p => { p.sparks = 1.5; },
    'sparks 121': p => { p.sparks = 121; },
    'an unknown field': p => { p.speed = 3; },
    'an unknown earth field': p => { p.earth = { size: 3 }; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan refuses each mistake with a true message that names the scene and the param path', () => {
  const cases = {
    'a missing time': [p => { delete p.arrive; }, 'params: missing "arrive"'],
    'an unknown field': [p => { p.glow2 = 1; }, 'params: unknown field "glow2"'],
    'earth as a list': [p => { p.earth = [5]; }, 'earth: must be an object (got [5])'],
    'an unknown air field': [p => { p.air = { thick: 1 }; }, 'air: unknown field "thick"'],
    'a radius as text': [p => { p.earth = { radius: '5' }; }, 'earth.radius: must be a number from 3 to 6 (got "5")'],
    'a radius too small': [p => { p.earth = { radius: 2.5 }; }, 'earth.radius: must be a number from 3 to 6 (got 2.5)'],
    'a radius too large to fit': [p => { p.earth = { radius: 6.5 }; }, 'earth.radius: must be a number from 3 to 6 (got 6.5)'],
    'a thickness too large to fit': [p => { p.air = { thickness: 1 }; }, 'air.thickness: must be a number from 0.3 to 0.9 (got 1)'],
    'a thickness that is not finite': [p => { p.air = { thickness: Infinity }; }, 'air.thickness: must be a number from 0.3 to 0.9'],
    'a fraction of a spark': [p => { p.sparks = 2.5; }, 'sparks: must be a whole number from 0 to 120 (got 2.5)'],
    'too many sparks': [p => { p.sparks = 500; }, 'sparks: must be a whole number from 0 to 120 (got 500)'],
    'a window that ends before it starts': [p => { p.glow = W(5, 2); }, 'glow: "from" (5 s) must be before "to" (2 s)'],
    'a window with no "to"': [p => { delete p.scatter.to; }, 'scatter: missing "to"'],
    'the long beam before the low sun': [p => { p.long_beam = W(30, 38); }, 'long_beam: "from" (30 s) must not be before sun_low (36.12 s)'],
    'sparks before the long beam is whole': [p => { p.scatter = W(38, 41); },
      'scatter: "from" (38 s) must not be before the end of long_beam (38.48 s)'],
    'the dot warming before any sun or beam': [p => { p.arrive = W(0.5, 0.9); },
      'arrive: "from" (0.5 s) must not be before the start of scatter (40.4 s)'],
    'the dot warming before the sparks': [p => { p.arrive = W(40, 43); },
      'arrive: "from" (40 s) must not be before the start of scatter (40.4 s)'],
    'a colour name the kit does not know': [p => { p.air = { colour: 'mauve' }; }, 'air.colour: not a colour name the kit knows'],
  };
  for (const [name, [break_, text]] of Object.entries(cases)) {
    const p = clone(SCENE.params);
    break_(p);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.PathError, `${name}: a PathError (${err.constructor.name})`);
      assert.ok(err.message.startsWith(LABEL + ' '), `${name}: names the scene (${err.message})`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    }, name);
  }
  // The colour message fits the value: a number, text that is not a colour, and anything else.
  for (const [v, says, not] of [[0xff, 'a number is not accepted; got 255', null], ['#12', 'not a hex colour or a name; got "#12"', 'a number'],
    ['', 'not a hex colour or a name; got', 'a number'], [null, '(got null)', 'a number']]) {
    const p = clone(SCENE.params); p.earth = { colour: v };
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err.message.includes('earth.colour: must be text') && err.message.includes(says), `${JSON.stringify(v)}: ${err.message}`);
      assert.ok(!not || !err.message.includes(not), `${JSON.stringify(v)}: no word of a number (${err.message})`);
      return true;
    });
  }
  const bad = clone(SCENE.params); bad.sun_low = { word: 'zebra' };
  assert.throws(() => mod.plan(bad, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "path_compare" \(scenes\[0\]\) sun_low: /);
    return true;
  });
});

test('the defaults: radius 5, ground #2f6a46, thickness 0.8, air #4a90ff, 40 sparks, no glow and no noon dimming', () => {
  const { glow, noon_dim, ...rest } = SMALL;
  const P = mod.plan(rest, SB.words, LABEL);
  assert.deepEqual([P.radius, P.earth, P.thickness, P.air, P.sparks, P.glow, P.noonDim], [5, 0x2f6a46, 0.8, 0x4a90ff, 40, null, null]);
  const own = mod.plan({ ...rest, earth: { radius: 4, colour: 'brown' }, air: { thickness: 0.5, colour: '#abc' }, sparks: 0 }, SB.words, LABEL);
  assert.deepEqual([own.radius, own.earth, own.thickness, own.air, own.sparks], [4, 0xa52a2a, 0.5, 0xaabbcc, 0]);
});

test('the anchors resolve to the sky-blue times: noon at the second "That\'s" (33.6), glow 34.3 to 34.7, low sun 36.12, long beam 37.59 to 38.48, dimming 38.18 to 39.68, sparks 40.4 to 41.84, arrive 42.34 to 43.6', () => {
  const P = mod.plan(SCENE.params, SB.words, LABEL);
  assert.deepEqual([P.noonIn, P.glow, P.sunLow, P.longBeam, P.noonDim, P.scatter, P.arrive],
    [33.6, { from: 34.3, to: 34.7 }, 36.12, { from: 37.59, to: 38.48 }, { from: 38.18, to: 39.68 }, { from: 40.4, to: 41.84 },
      { from: 42.34, to: 43.6 }]);
});

test('layout: the dot sits just above the ground, the noon sun straight above it and above the air, the low sun on its horizon line outside the air; the low path in the air is over 3.5 times the noon one by default (over 2 times at the size limits)', () => {
  for (const [R, h] of SIZES) {
    const G = mod.layout(R, h);
    const dist = p => Math.hypot(p[0] - G.centre[0], p[1] - G.centre[1]);
    assert.ok(near(dist(G.dot), R + L.DOT_LIFT), `the dot is ${L.DOT_LIFT} above the ground (R ${R})`);
    assert.ok(G.noon[0] === G.dot[0] && dist(G.noon) - L.SUN_REACH > R + L.AIR_SOFT[1] * h,
      'the noon sun is straight above the dot, its halo above the air');
    assert.ok(G.low[1] === G.dot[1] && G.low[0] < G.dot[0] && dist(G.low) > R + h,
      'the low sun is on the dot\'s horizon line, to the left, outside the air');
    // Where the horizon line leaves the air (the circle R + h): L units left of the dot.
    assert.ok(near(dist([G.dot[0] - G.L, G.dot[1]]), R + h, 1e-9), 'L is the path inside the air');
    assert.ok(G.L / (h - L.DOT_LIFT) > (R === 5 ? 3.5 : 2), `the low path in the air (${G.L}) against the noon one (${h - L.DOT_LIFT})`);
    assert.ok(G.line[0] < G.low[0] && G.line[1] > G.dot[0], 'the horizon line runs from beyond the low sun to beyond the dot');
  }
});

test('every allowed size fits the width a camera 12 units away sees: the drawing (horizon glow, line and halos included) is narrower than the frame, and the bounds are the schema\'s', () => {
  assert.deepEqual([L.SIZE.radius, L.SIZE.thickness], [[3, 6], [0.3, 0.9]]);
  assert.deepEqual([mod.schema.properties.earth.properties.radius.minimum, mod.schema.properties.earth.properties.radius.maximum,
    mod.schema.properties.air.properties.thickness.minimum, mod.schema.properties.air.properties.thickness.maximum], [3, 6, 0.3, 0.9]);
  let widest = 0;
  for (let R = 3; R <= 6 + 1e-9; R += 0.25) {
    for (let h = 0.3; h <= 0.9 + 1e-9; h += 0.05) {
      const G = mod.layout(R, h);
      assert.ok(near(G.left, -G.right), 'the drawing is centred on x = 0');
      assert.ok(G.left <= G.low[0] - Math.max(L.GLOW_W, L.SUN_REACH) && G.left <= G.line[0], 'left covers the glow, halo and line');
      assert.ok(G.right >= G.dot[0] + L.SUN_REACH && G.right >= G.line[1], 'right covers the noon halo and the line');
      widest = Math.max(widest, G.width);
    }
  }
  assert.ok(widest < FRAME_WIDTH - 0.2, `the widest drawing (${widest.toFixed(3)}) fits ${FRAME_WIDTH.toFixed(3)} with room`);
  assert.ok(near(mod.layout(6, 0.9).width, widest), 'the widest is at the largest radius and thickness');
});

test('LOOK is a deeply frozen copy: changing it is refused and a new build is unchanged', async () => {
  const THREE = await loadThree();
  for (const v of [L, L.AIR_SOFT, L.SPARK_ALONG, L.SIZE, L.SIZE.radius, L.SIZE.thickness]) assert.ok(Object.isFrozen(v));
  assert.throws(() => { L.AIR_SOFT[1] = 3; }, TypeError);
  assert.throws(() => { L.AIR_A = 1; }, TypeError);
  const g = made(THREE, SMALL);
  assert.ok(near(byName(g.group, 'air').geometry.parameters.outerRadius, 5 + 1.4 * 0.8), 'the air reaches 1.4 times the thickness');
  g.dispose();
});

test('timeline: the scene sits at set S (x = 40) and shows only inside its window (33.6 to 44.74 s)', async () => {
  if (!Object.prototype.hasOwnProperty.call(timelineMod.types, 'path_compare')) timelineMod.register(mod);
  const THREE = await loadThree();
  const scene = new THREE.Scene();
  const tl = timelineMod.build(SB.scenes, { THREE, scene, words: SB.words, sprites: {}, materials: {}, sets: SB.sets });
  const [g] = scene.children;
  assert.equal(g.position.x, 40, 'set S');
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[33.6, 44.74]]);
  for (const [t, v] of [[33.5, false], [34, true], [44, true], [44.8, false]]) { tl.update(t); assert.equal(g.visible, v, `visible at ${t}`); }
  tl.dispose();
});

test('build adds no lights of its own (the storyboard lights are used)', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL);
  let lights = 0;
  g.group.traverse(o => { if (o.isLight) lights++; });
  assert.equal(lights, 0);
  g.dispose();
});

test('the Earth is a solid lit disc round its middle (no ends, no see-through parts), darker below and lighter at its surface; the air is a whole ring round it', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL), G = mod.layout(5, 0.8);
  const ground = byName(g.group, 'ground'), air = byName(g.group, 'air');
  for (const o of [ground, air]) {
    assert.ok(near(o.geometry.parameters.thetaLength, 2 * Math.PI) && near(o.position.y, G.centre[1]), `${o.name}: a whole ring round the middle`);
  }
  assert.equal(ground.geometry.parameters.innerRadius, 0, 'solid to its middle');
  assert.equal(ground.material.type, 'MeshStandardMaterial');
  assert.equal(ground.geometry.attributes.color.itemSize, 3, 'no alpha in the vertex colours: solid everywhere');
  assert.equal(ground.material.opacity, 1);
  const gp = ground.geometry.attributes.position, gc = ground.geometry.attributes.color;
  // The green part of the vertex colour at the vertex nearest to (x, y), measured from the Earth's middle.
  const at = (x, y) => {
    let k = 0, b = Infinity;
    for (let i = 0; i < gp.count; i++) { const d = Math.hypot(gp.getX(i) - x, gp.getY(i) - y); if (d < b) { b = d; k = i; } }
    return gc.getY(k);
  };
  assert.ok(at(0, 5) > at(0, 4.6) && at(0, 4.6) > at(0, 1), 'lighter at the surface, darker further down');
  assert.ok(ground.renderOrder > byName(g.group, 'beam-long').renderOrder, 'drawn after the beams, so it covers what lies below its surface');
  g.dispose();
});

test('timing: the noon sun and its beam come in at noon_in, the low sun and the horizon line at sun_low (the line with the glow), the long beam over its window, and the noon path dims but stays', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL);
  const noon = byName(g.group, 'sun-noon'), low = byName(g.group, 'sun-low'), line = byName(g.group, 'horizon-line').material.uniforms;
  const nb = byName(g.group, 'beam-noon').material.uniforms, lb = byName(g.group, 'beam-long').material.uniforms;
  g.update(0.9);
  assert.ok(!noon.visible && !low.visible && nb.uStrength.value === 0 && lb.uStrength.value === 0 && line.uStrength.value === 0,
    'nothing before noon_in');
  g.update(1.75);
  assert.ok(line.uStrength.value > 0 && line.uStrength.value < 1, 'the horizon line rises with the glow');
  g.update(2.4);
  assert.ok(noon.visible && near(noon.scale.x, 1) && near(nb.uGrow.value, 1 + nb.uHead.value), 'noon sun full and its beam whole');
  assert.ok(!low.visible && lb.uStrength.value === 0 && line.uStrength.value === 1, 'no low sun before sun_low; the line is in');
  g.update(3.5);
  assert.ok(low.visible && lb.uGrow.value > 0 && lb.uGrow.value < 1, 'the long beam grows in its window');
  g.update(4.5);
  assert.ok(near(lb.uGrow.value, 1 + lb.uHead.value) && near(lb.uStrength.value, L.BEAM_A), 'the long beam is whole');
  g.update(5.5);
  assert.ok(near(nb.uStrength.value, L.BEAM_A * L.NOON_BEAM_DIM) && noon.visible, 'the noon path is dimmed but visible');
  g.dispose();
  const noGlow = made(THREE, { ...SMALL, glow: undefined });
  const nl = byName(noGlow.group, 'horizon-line').material.uniforms;
  noGlow.update(2.4); assert.equal(nl.uStrength.value, 0, 'with no glow, no line before sun_low');
  noGlow.update(3); assert.equal(nl.uStrength.value, 1, 'the line is in with the low sun');
  noGlow.dispose();
});

test('both beams reach full strength along their length at every allowed size (the soft start ends before the soft end begins)', async () => {
  const THREE = await loadThree();
  for (const [R, h] of SIZES) {
    const g = made(THREE, sized(R, h));
    for (const name of ['beam-noon', 'beam-long']) {
      const u = byName(g.group, name).material.uniforms;
      assert.ok(u.uIn.value < u.uOut.value - 0.05,
        `${name} at radius ${R}, thickness ${h}: in ${u.uIn.value.toFixed(3)}, out ${u.uOut.value.toFixed(3)}`);
    }
    g.dispose();
  }
});

test('colour: the beams are drawn over the air (not added to it); the long beam is white until "scatter" and warms through the rule\'s colours to its red end after it; the dot turns from pale to the beam\'s red end over "arrive" and grows', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL);
  const lb = byName(g.group, 'beam-long').material.uniforms, glow = byName(g.group, 'horizon-glow').material.uniforms;
  for (const name of ['beam-noon', 'beam-long']) assert.equal(byName(g.group, name).material.blending, THREE.NormalBlending, `${name}: drawn over`);
  const [hy, ho, hr] = [lb.uYellow.value, lb.uOrange.value, lb.uRed.value].map(hueOf);
  assert.ok(hy > 45 && hy < 65 && ho > 25 && ho < 40 && hr >= 0 && hr < 20, `hues on screen: yellow ${hy}, orange ${ho}, red ${hr}`);
  g.update(5.9);
  assert.equal(lb.uRedden.value, 0, 'white before the sparks');
  g.update(7.1);
  assert.equal(lb.uRedden.value, 1, 'warm after them');
  assert.equal(byName(g.group, 'beam-noon').material.uniforms.uRedden.value, 0, 'the noon beam stays white');
  g.update(1.4); const g0 = glow.uStrength.value;
  g.update(2.2); const g1 = glow.uStrength.value;
  g.update(3.5); const g2 = glow.uStrength.value;
  assert.ok(g0 === 0 && near(g1, L.GLOW_PEAK) && g2 > 0 && g2 < g1, `glow ${g0}, ${g1}, ${g2}`);
  const dot = byName(g.group, 'dot'), dotGlow = byName(g.group, 'dot-glow');
  g.update(7.9);
  const pale = dot.material.uniforms.uColor.value.clone();
  g.update(9.1);
  const warm = lb.uRed.value.clone().multiplyScalar(L.DOT_PEAK);
  assert.ok(dot.material.uniforms.uColor.value.toArray().every((v, k) => near(v, warm.toArray()[k])),
    'warm: the beam\'s red end, its brightest channel DOT_PEAK');
  assert.ok(near(Math.max(...warm.toArray()), L.DOT_PEAK) && hueOf(warm) < 20, `red-orange (hue ${hueOf(warm)})`);
  assert.ok(pale.b > 2 * warm.b && Math.max(pale.r, pale.g, pale.b) <= L.DOT_PEAK + 1e-9, 'pale before');
  assert.ok(dot.scale.x > 1.3 && dotGlow.scale.x === dot.scale.x, 'the dot grows');
  assert.equal(dot.material.blending, THREE.NormalBlending, 'the core is drawn over what lies behind (never brighter than its colour)');
  g.dispose();
});

test('sparks: none before "scatter", some during it, none once the last has faded; at every allowed size each starts on the long beam inside the air and flies upwards, in a saturated blue', async () => {
  const THREE = await loadThree();
  for (const [R, h] of SIZES) {
    const g = made(THREE, sized(R, h));
    const sp = byName(g.group, 'sparks'), G = mod.layout(R, h), n = 40;
    g.update(5.99);
    const pos = sp.geometry.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i], d = Math.hypot(x - G.centre[0], pos[3 * i + 1] - G.centre[1]);
      assert.ok(near(pos[3 * i + 1], 0) && x > G.dot[0] - G.L && x < G.dot[0] && d < R + h && d > R,
        `spark ${i} starts on the beam inside the air (radius ${R}, thickness ${h}: x ${x.toFixed(3)}, from the middle ${d.toFixed(3)})`);
    }
    g.dispose();
  }
  const g = made(THREE, SMALL);
  const sp = byName(g.group, 'sparks'), n = 40;
  const alpha = () => { const c = sp.geometry.attributes.color.array; let k = 0; for (let i = 3; i < c.length; i += 4) if (c[i] > 0) k++; return k; };
  assert.equal(sp.geometry.attributes.position.count, n * L.SPARK_TRAIL);
  assert.equal(sp.material.blending, THREE.NormalBlending, 'sparks never add up past their colour');
  assert.equal(sp.material.toneMapped, false, 'not tone-mapped, as every glow here: the screen shows the vertex colour after the sRGB step');
  g.update(5.99);
  const c = sp.geometry.attributes.color.array, blue = new THREE.Color(c[0], c[1], c[2]);
  const [r, gg, b] = blue.clone().convertLinearToSRGB().toArray();
  assert.ok(b > 0.99 && r < 0.25 && gg < 0.65 && Math.abs(hueOf(blue) - 215) < 15,
    `a saturated blue on screen (${[r, gg, b].map(v => v.toFixed(2))})`);
  assert.equal(alpha(), 0, 'none before');
  const pos = sp.geometry.attributes.position.array, start = Array.from(pos.slice(0, 3 * n));
  g.update(6.5);
  assert.ok(alpha() > 10, `sparks during the window (${alpha()})`);
  for (let i = 0; i < n; i++) assert.ok(pos[3 * i + 1] >= start[3 * i + 1], `spark ${i} goes up`);
  g.update(8.2);
  assert.equal(alpha(), 0, 'all faded');
  g.dispose();
  const none = made(THREE, { ...SMALL, sparks: 0 });
  none.update(6.5);
  assert.equal(byName(none.group, 'sparks').geometry.attributes.position.count, 0, 'sparks 0 gives no points');
  none.dispose();
});

test('soft edges: the beams and the horizon line fade at their ends and sides; the air, the horizon glow and the dot glow fade to zero at their edges', async () => {
  const THREE = await loadThree();
  const g = made(THREE, SMALL);
  for (const name of ['beam-noon', 'beam-long']) {
    const s = byName(g.group, name).material.fragmentShader;
    assert.match(s, /smoothstep\(0\.0, uIn, vUv\.x\) \* \(1\.0 - smoothstep\(uOut, 1\.0, vUv\.x\)\)/, `${name}: soft ends`);
    assert.match(s, /\(1\.0 - r\)/, `${name}: zero at its sides`);
  }
  const line = byName(g.group, 'horizon-line').material.fragmentShader;
  assert.match(line, /smoothstep\(0\.0, [0-9.]+, x\) \*\n\(1\.0 - smoothstep\(uLength - [0-9.]+, uLength, x\)\)/, 'the line: soft ends');
  assert.match(line, /\(1\.0 - r\) \* \(1\.0 - r\)/, 'the line: zero at its sides');
  // Each dash fades in at its start and out at its end: the dash pattern is 0 where it repeats (f = 0 and f near 1), so no
  // dash starts or ends with a hard edge, and both fades are wider than nothing.
  const dashText = /float f = fract\(x \/ [0-9.]+\);\nfloat dash = smoothstep\(0\.0, ([0-9.]+), f\) \*\n\(1\.0 - smoothstep\(([0-9.]+), ([0-9.]+), f\)\);/.exec(line);
  assert.ok(dashText, 'the line: each dash fades in at its start and out at its end');
  const [inEnd, outStart, outEnd] = dashText.slice(1).map(Number);
  const dashAt = f => smooth(0, inEnd, f) * (1 - smooth(outStart, outEnd, f));
  assert.ok(inEnd > 0 && outEnd > outStart && inEnd <= outStart && outEnd < 1, `the dash fades: in to ${inEnd}, out from ${outStart} to ${outEnd}`);
  assert.equal(dashAt(0), 0, 'a dash starts at 0 (soft start)');
  assert.equal(dashAt(0.999), 0, 'a dash ends at 0 before the pattern repeats (soft end)');
  assert.ok(dashAt(inEnd / 2) > 0 && dashAt(inEnd / 2) < 1 && dashAt((outStart + outEnd) / 2) > 0 && dashAt((outStart + outEnd) / 2) < 1,
    'both ends of a dash are part way between 0 and 1 in the middle of their fades');
  assert.match(byName(g.group, 'air').material.fragmentShader, /1\.0 - smoothstep\([0-9.]+ \* uH, [0-9.]+ \* uH, d\)/, 'the air fades at its top');
  for (const name of ['horizon-glow', 'dot-glow', 'dot']) {
    assert.match(byName(g.group, name).material.fragmentShader, /1\.0 - q/, `${name}: zero at its edge`);
  }
  for (const o of ['air', 'beam-long', 'horizon-line', 'horizon-glow', 'dot-glow', 'dot', 'ground']) {
    assert.equal(byName(g.group, o).material.depthWrite, false, `${o}: writes no depth`);
  }
  g.dispose();
});

// ---- brightness: everything drawn in the sky, worked out from its shader in draw order, stays at or below 1 on screen ------
// The grid covers the drawing's whole width and every height from just below the bottom of the low sun's halo (its lowest
// part; at some sizes no ground lies under it) to 1.4 above the noon sun's middle (past the top of its halo), outside the
// Earth. The model starts from the stills' background, adds the additive glows (the air, the horizon glow, both suns' halos and
// rays: drawn first), then blends the parts drawn over (the horizon line, the beams, the sun cores), then adds the dot glow
// (drawn after them). The sun cores are modelled as flat discs (the camera sees a sphere almost so), and each ray spoke at
// its brightest (so the rays are over-counted between spokes). Inside the Earth the lit ground covers everything and is not
// modelled (the stills measure it); the sparks and the dot core are drawn over with colours at or below 1, so they cannot
// raise the brightest channel (a test checks both). The over-blends are worked out in one order; each is a mix of two
// values at or below 1, so their order cannot take a value above 1. The value judged is the final one on screen: under a
// sun core's solid middle the added halo, rays and glow can sum past 1, but the core covers them there. The model does not
// clip the sum at 1 as the screen does, so it can only find a value higher than the screen's, never lower.
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const srgb = c => c.clone().convertLinearToSRGB().toArray();
// Each layer returns [r, g, b, a] at the point p of the group (colour after the sRGB step, and its alpha).
function layerAt(THREE, o, p, sun) {
  const u = o.material.uniforms;
  const ox = sun ? sun.position.x : o.position.x, oy = sun ? sun.position.y : o.position.y, s = sun ? sun.scale.x : 1;
  const dx = p[0] - ox, dy = p[1] - oy, dist = Math.hypot(dx, dy);
  if (o.name === 'air') {
    const d = dist - u.uR.value, h = u.uH.value;
    const body = smooth(-L.AIR_BELOW, 0.02, d) * (1 - smooth(L.AIR_SOFT[0] * h, L.AIR_SOFT[1] * h, d));
    const line = Math.exp(-d * d / (L.RIM_W * L.RIM_W)) * smooth(-L.AIR_BELOW, -L.AIR_BELOW / 2, d);
    return [...srgb(u.uColor.value), d > L.AIR_SOFT[1] * h ? 0 : L.AIR_A * body + L.RIM_A * line];
  }
  if (o.name === 'sun-halo') {
    const r = Math.min(1, dist / (o.geometry.parameters.width / 2 * s));
    return [...srgb(u.uColor.value), Math.pow(1 - r, 2.6) * u.uStrength.value];
  }
  if (o.name === 'sun-rays') {
    const [, a, b] = /smoothstep\(([\d.]+), ([\d.]+), r\) \* pow\(1\.0 - r, 1\.6\)/.exec(o.material.fragmentShader).map(Number);
    const r = Math.min(1, dist / (o.geometry.parameters.width / 2 * s));
    return [...srgb(u.uColor.value), smooth(a, b, r) * Math.pow(1 - r, 1.6) * u.uStrength.value];   // every spoke at its brightest
  }
  if (o.name === 'sun-core') {
    const d = dist / (o.geometry.parameters.radius * s);
    if (d >= 1) return [0, 0, 0, 0];
    const c = new THREE.Color().lerpColors(u.uCore.value, u.uGlow.value, smooth(0.7, 1, d));
    return [...srgb(c), 1 - smooth(0.8, 1, d)];
  }
  if (o.name === 'horizon-line') {
    const len = u.uLength.value, x = dx + len / 2, r = Math.abs(dy) / o.geometry.parameters.height * 2;
    if (x < 0 || x > len || r > 1) return [0, 0, 0, 0];
    const f = (x / L.LINE_DASH) % 1, dash = smooth(0, L.LINE_FADE, f) * (1 - smooth(L.LINE_ON - L.LINE_FADE, L.LINE_ON, f));
    const ends = smooth(0, L.LINE_SOFT, x) * (1 - smooth(len - L.LINE_SOFT, len, x));
    return [...srgb(u.uColor.value), L.LINE_A * (1 - r) * (1 - r) * dash * ends * u.uStrength.value];
  }
  if (/^beam-/.test(o.name)) {
    const c = Math.cos(o.rotation.z), sn = Math.sin(o.rotation.z);
    const vx = (dx * c + dy * sn) / o.scale.x + 0.5, vy = (-dx * sn + dy * c) / o.scale.y + 0.5;
    if (vx < 0 || vx > 1 || vy < 0 || vy > 1) return [0, 0, 0, 0];
    const r = Math.abs(vy - 0.5) * 2, across = (Math.exp(-r * r * 9) * (1 - r) + 0.35 * (1 - r) * (1 - r)) / 1.35;
    const along = smooth(0, u.uIn.value, vx) * (1 - smooth(u.uOut.value, 1, vx)), head = 1 - smooth(u.uGrow.value - u.uHead.value, u.uGrow.value, vx);
    const w = 3 * u.uRedden.value * clamp01((vx - u.uAir.value) / (L.WARM_AT * (1 - u.uAir.value)));
    const a = new THREE.Color().lerpColors(u.uWhite.value, u.uYellow.value, clamp01(w));
    const b = new THREE.Color().lerpColors(u.uOrange.value, u.uRed.value, clamp01(w - 2));
    return [...srgb(a.lerp(b, clamp01(w - 1))), across * along * head * u.uStrength.value];
  }
  // horizon-glow and dot-glow: a soft disc (an ellipse for the glow) on a square, zero at its edge.
  const hw = o.geometry.parameters.width / 2 * o.scale.x, hh = o.geometry.parameters.height / 2 * o.scale.y;
  const q = Math.min(1, Math.hypot(dx / hw, dy / hh));
  return [...srgb(u.uColor.value), (1 - q) * (1 - q) * u.uStrength.value];
}
const SHADER_TEXT = {
  air: [`float body = smoothstep(-${L.AIR_BELOW.toFixed(3)}, 0.02, d) * `,
    `(1.0 - smoothstep(${L.AIR_SOFT[0].toFixed(3)} * uH, ${L.AIR_SOFT[1].toFixed(3)} * uH, d));`,
    `gl_FragColor = vec4(uColor, ${L.AIR_A.toFixed(3)} * body + ${L.RIM_A.toFixed(3)} * line);`],
  'beam-long': ['float across = (exp(-r * r * 9.0) * (1.0 - r) + 0.35 * (1.0 - r) * (1.0 - r)) / 1.35;',
    `float w = 3.0 * uRedden * clamp((vUv.x - uAir) / (${L.WARM_AT.toFixed(3)} * (1.0 - uAir)), 0.0, 1.0);`,
    'vec3 c = mix(mix(uWhite, uYellow, clamp(w, 0.0, 1.0)),\nmix(uOrange, uRed, clamp(w - 2.0, 0.0, 1.0)), clamp(w - 1.0, 0.0, 1.0));',
    'gl_FragColor = vec4(c, across * along * head * uStrength);'],
  'horizon-line': [`float f = fract(x / ${L.LINE_DASH.toFixed(3)});\nfloat dash = smoothstep(0.0, ${L.LINE_FADE.toFixed(3)}, f) *\n` +
    `(1.0 - smoothstep(${(L.LINE_ON - L.LINE_FADE).toFixed(3)}, ${L.LINE_ON.toFixed(3)}, f));`,
    `gl_FragColor = vec4(uColor, ${L.LINE_A.toFixed(3)} * (1.0 - r) * (1.0 - r) * dash * ends * uStrength);`],
  'dot-glow': ['gl_FragColor = vec4(uColor, (1.0 - q) * (1.0 - q) * uStrength);'],
  'sun-halo': ['float a = pow(1.0 - r, 2.6);', 'gl_FragColor = vec4(uColor, a * uStrength);'],
  'sun-rays': ['gl_FragColor = vec4(uColor, spoke * along * uStrength);'],
  'sun-core': ['smoothstep(0.70, 1.0, d)', '1.0 - smoothstep(0.80, 1.0, d)'],
};
// The brightest channel the model finds at any step, over a grid .025 apart, at the given times. bump scales one layer's
// strength (to show the check can fail).
function brightest(THREE, g, params, times, bump) {
  const R = params.earth ? params.earth.radius : 5, h = params.air ? params.air.thickness : 0.8, G = mod.layout(R, h);
  const bg = srgb(new THREE.Color(colors.parseColor(SB.lights.moods[0].background)));
  const suns = ['sun-noon', 'sun-low'].map(n => byName(g.group, n));
  const part = (sun, n) => { let f = null; sun.traverse(o => { if (o.name === n) f = o; }); return f; };
  const adds = [byName(g.group, 'air'), byName(g.group, 'horizon-glow')];
  const overs = [[byName(g.group, 'horizon-line')], [byName(g.group, 'beam-noon')], [byName(g.group, 'beam-long')]];
  for (const sun of suns) { adds.push([part(sun, 'sun-halo'), sun], [part(sun, 'sun-rays'), sun]); overs.push([part(sun, 'sun-core'), sun]); }
  const dotGlow = byName(g.group, 'dot-glow');
  let worst = 0, where = null, sky = 0;
  // The lowest row: whole steps down from y = -1 until below the low sun's halo (SUN_REACH under its middle).
  let y0 = -1;
  while (y0 > G.low[1] - L.SUN_REACH) y0 -= 0.025;
  for (const t of times) {
    g.update(t);
    if (bump) bump();
    const live = list => list.map(x => (Array.isArray(x) ? x : [x])).filter(([o, sun]) => (sun ? sun.visible : true) && o);
    const A = live(adds), O = live(overs);
    for (let x = G.left; x <= G.right; x += 0.025) {
      for (let y = y0; y <= G.noon[1] + 1.4; y += 0.025) {
        if (Math.hypot(x - G.centre[0], y - G.centre[1]) < R) continue;    // inside the Earth: the ground covers it
        const c = bg.slice();
        for (const [o, sun] of A) { const v = layerAt(THREE, o, [x, y], sun); for (let k = 0; k < 3; k++) c[k] += v[k] * v[3]; }
        for (const [o, sun] of O) {
          const v = layerAt(THREE, o, [x, y], sun);
          for (let k = 0; k < 3; k++) c[k] = v[k] * v[3] + c[k] * (1 - v[3]);
        }
        const v = layerAt(THREE, dotGlow, [x, y]);
        for (let k = 0; k < 3; k++) c[k] += v[k] * v[3];
        const most = Math.max(...c);
        const inCore = O.some(([o, sun]) => sun && Math.hypot(x - sun.position.x, y - sun.position.y) < o.geometry.parameters.radius * sun.scale.x);
        if (!inCore) sky = Math.max(sky, most);
        if (most > worst) { worst = most; where = `${t} s, (${x.toFixed(2)}, ${y.toFixed(2)})`; }
      }
    }
  }
  return { worst, where, sky };
}

test('brightness: the background, the air, the horizon glow, both suns (halos, rays and cores), the horizon line, the beams and the dot glow, worked out in draw order as the screen does (after the sRGB step), stay at or below 1 everywhere outside the Earth, from below the low sun\'s halo to above the noon sun\'s', async t => {
  const THREE = await loadThree();
  const shaders = made(THREE, SMALL);
  const sunPart = n => { let f = null; byName(shaders.group, 'sun-noon').traverse(o => { if (o.name === n) f = o; }); return f; };
  for (const [name, lines] of Object.entries(SHADER_TEXT)) {
    const o = byName(shaders.group, name) || sunPart(name);
    for (const line of lines) assert.ok(o.material.fragmentShader.includes(line), `${name} holds: ${line}`);
    assert.ok(o.material.fragmentShader.includes('#include <colorspace_fragment>'), `${name}: the sRGB step`);
  }
  assert.ok(near(sunPart('sun-halo').geometry.parameters.width / 2, L.SUN_REACH), 'SUN_REACH is the halo\'s reach');
  assert.equal(byName(shaders.group, 'horizon-glow').material.fragmentShader, byName(shaders.group, 'dot-glow').material.fragmentShader);
  // The draw order the model follows: added glows first, then the parts drawn over, then the dot glow; sparks and dot last.
  const order = n => byName(shaders.group, n).renderOrder;
  assert.ok(order('air') < order('horizon-line') && order('horizon-line') < order('beam-long') && order('beam-long') < sunPart('sun-core').renderOrder &&
    sunPart('sun-core').renderOrder < order('ground') && order('ground') < order('dot-glow') && order('dot-glow') < order('sparks'), 'draw order');
  for (const n of ['air', 'horizon-glow', 'dot-glow']) {
    assert.equal(byName(shaders.group, n).material.blending, THREE.AdditiveBlending, `${n}: added`);
  }
  for (const n of ['sun-halo', 'sun-rays']) assert.equal(sunPart(n).material.blending, THREE.AdditiveBlending, `${n}: added`);
  for (const n of ['horizon-line', 'beam-noon', 'beam-long', 'sparks', 'dot']) {
    assert.equal(byName(shaders.group, n).material.blending, THREE.NormalBlending, `${n}: drawn over`);
  }
  shaders.dispose();
  let worst = 0;
  const sets = [SMALL, sized(3, 0.9, { colour: 'white' }), sized(6, 0.3), sized(6, 0.9, { colour: 'white' })];
  for (const params of sets) {
    const g = made(THREE, params);
    // glow alone, low sun growing, sun and beam starting, both beams white, warming, warm, dot warm
    const r = brightest(THREE, g, params, [2.2, 2.6, 3.05, 4.5, 6.5, 7.5, 9.5]);
    assert.ok(r.worst <= 1 + 1e-9, `brightest channel ${r.worst.toFixed(4)} at ${r.where} (${JSON.stringify(params.air || {})})`);
    t.diagnostic(`${JSON.stringify(params.earth || {})} ${JSON.stringify(params.air || {})}: ${r.worst.toFixed(4)} at ${r.where}; ` +
      `outside the sun cores ${r.sky.toFixed(4)}`);
    worst = Math.max(worst, r.worst);
    g.dispose();
  }
  t.diagnostic(`the brightest channel found: ${worst.toFixed(4)}`);
  assert.ok(worst > 0.9, `the glows are bright enough to read (the brightest channel reaches ${worst.toFixed(3)})`);
  // The check can fail: with the horizon glow twice as strong, the model finds a value above 1.
  const g = made(THREE, SMALL), glow = byName(g.group, 'horizon-glow').material.uniforms.uStrength;
  assert.ok(brightest(THREE, g, SMALL, [2.2], () => { glow.value *= 2; }).worst > 1, 'a doubled glow is caught');
  g.dispose();
});

test('time-only state: a frame drawn cold equals the same frame drawn after other frames (every uniform, every placement, the spark points)', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const out = [];
    g.group.traverse(o => {
      out.push([o.name, o.visible, ...o.position.toArray(), o.rotation.z, ...o.scale.toArray()]);
      const u = o.material && o.material.uniforms;
      if (u) out.push(Object.keys(u).sort().map(k => (u[k].value && u[k].value.isColor ? u[k].value.toArray() : u[k].value)));
      if (o.isPoints) out.push(Array.from(o.geometry.attributes.position.array), Array.from(o.geometry.attributes.color.array));
    });
    return out;
  };
  for (const [times, t] of [[[44, 34, 41.5], 41], [[33.7, 43.9], 38.5], [[35, 40.9], 43.8]]) {
    const warm = made(THREE, SCENE.params);
    for (const x of times) warm.update(x);
    warm.update(t);
    const cold = made(THREE, SCENE.params);
    cold.update(t);
    assert.deepEqual(snap(warm), snap(cold), `at ${t} s`);
    warm.dispose(); cold.dispose();
  }
});

test('dispose frees everything the scene and its two suns made: every geometry, material and texture fires its dispose event once', async () => {
  const THREE = await loadThree();
  const created = [];
  const T = Object.assign({}, THREE);
  for (const name of ['BufferGeometry', 'RingGeometry', 'SphereGeometry', 'PlaneGeometry', 'MeshStandardMaterial', 'PointsMaterial',
    'ShaderMaterial', 'DataTexture']) {
    const Base = THREE[name];
    T[name] = class extends Base { constructor(...a) { super(...a); created.push(this); } };
  }
  for (const params of [SCENE.params, { ...SMALL, sparks: 0 }]) {
    created.length = 0;
    const b = mod.build(params, { THREE: T, words: SB.words, label: LABEL });
    b.group.traverse(o => {
      for (const x of [o.geometry, o.material, o.material && o.material.map]) {
        if (x) assert.ok(created.includes(x), `${o.name || o.type}: its ${x.type} is recorded`);
      }
    });
    const events = new Map(created.map(o => [o, 0]));
    for (const o of created) o.addEventListener('dispose', () => events.set(o, events.get(o) + 1));
    assert.ok(created.some(o => o.isTexture) && created.filter(o => o.isMaterial).length >= 10, 'textures and materials are made');
    b.dispose();
    for (const o of created) assert.equal(events.get(o), 1, `${o.type} fired its dispose event ${events.get(o)} times`);
  }
});

test('package.json runs this file in its test script', () => {
  const pkg = require(path.join(KIT, 'package.json'));
  assert.ok(pkg.scripts.test.includes('tests/path-compare.test.cjs'));
});
