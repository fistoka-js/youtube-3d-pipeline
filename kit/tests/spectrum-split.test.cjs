// Scene type spectrum_split (kit/template/scenes/spectrum_split.js) and the sun asset (kit/template/assets/sun.js): the schema,
// the refusals, the anchors, and the look (the sun, the prism, the white beam and the fan; the waves and the sparks; time-only
// state; dispose). The three.js is the real one (kit/vendor). No browser needed.
// Run with: node --test tests/spectrum-split.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { AnchorError } = require('../template/engine/anchors.js');
const { seg } = require('../template/engine/math.js');
const colors = require('../template/engine/colors.js');
const timelineMod = require('../template/engine/timeline.js');
const mod = require('../template/scenes/spectrum_split.js');
const sunAsset = require('../template/assets/sun.js');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'sky-blue', 'stills', 'spectrum_split.json')).data;
const PRISM = SB.scenes[0], WAVES = SB.scenes[1];
const LABEL = 'scene "spectrum_split" (scenes[0])';
const clone = o => JSON.parse(JSON.stringify(o));
const W = (from, to) => ({ from: { time: from }, to: { time: to } });
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = (async () => {
      const dir = tmpDir('kit-spectrum-three-');
      const copy = path.join(dir, 'three.mjs');
      fs.copyFileSync(path.join(KIT, 'vendor', 'three.module.js'), copy);
      return import(pathToFileURL(copy).href);
    })();
  }
  return threePromise;
}
const made = (THREE, params) => mod.build(params, { THREE, words: SB.words, label: LABEL });
const byName = (group, name) => { let f = null; group.traverse(o => { if (o.name === name) f = o; }); return f; };
const fanBeams = group => { const out = []; group.traverse(o => { if (/^beam-fan-/.test(o.name)) out.push(o); }); return out; };

// Small param sets with plain times (fast to read in the look tests).
const P_SMALL = { mode: 'prism', sun_in: { time: 1 }, beam: W(1.2, 1.6), fan: W(2, 3) };
const WV_SMALL = { mode: 'waves', waves_in: W(1, 2), scatter: W(3, 4) };

test('the module registers as spectrum_split, with a schema and a build function; the sun asset gives makeSun', () => {
  assert.equal(mod.type, 'spectrum_split');
  assert.equal(typeof mod.build, 'function');
  assert.equal(typeof mod.schema, 'object');
  assert.equal(typeof sunAsset.makeSun, 'function');
});

test('kit/schema/scenes/spectrum_split.schema.json is the same object as the module schema', () => {
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'schema', 'scenes', 'spectrum_split.schema.json'), 'utf8'));
  assert.deepEqual(file, mod.schema);
});

test('the stills storyboard scenes pass the schema and plan: the prism in set S, the waves in set T', () => {
  assert.equal(PRISM.type, 'spectrum_split');
  assert.equal(WAVES.type, 'spectrum_split');
  assert.equal(PRISM.set, 'S');
  assert.equal(WAVES.set, 'T');
  assert.deepEqual(check(mod.schema, PRISM.params), []);
  assert.deepEqual(check(mod.schema, WAVES.params), []);
  assert.doesNotThrow(() => mod.plan(PRISM.params, SB.words, LABEL));
  assert.doesNotThrow(() => mod.plan(WAVES.params, SB.words, LABEL));
});

test('the schema refuses broken prism params, and plan refuses every value the schema refuses (a battery)', () => {
  const withColours = { ...clone(PRISM.params), colours: ['#ff0000', 'orange', '#00ff00'] };
  for (const base of [clone(PRISM.params), withColours]) {
    const { cases } = schemaBattery(mod.schema, base, { knownWord: 'blue' });
    assert.ok(cases.length > 100, `the prism battery has ${cases.length} cases`);
    assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "spectrum_split"'), []);
  }
});

test('the schema refuses broken waves params, and plan refuses every value the schema refuses (a battery)', () => {
  const withOrange = { ...clone(WAVES.params), orange: true };
  for (const base of [clone(WAVES.params), withOrange]) {
    const { cases } = schemaBattery(mod.schema, base, { knownWord: 'blue' });
    assert.ok(cases.length > 100, `the waves battery has ${cases.length} cases`);
    assert.deepEqual(batteryMisses(p => mod.plan(p, SB.words, LABEL), cases, 'scene "spectrum_split"'), []);
  }
});

test('the schema refuses the named mistakes (no mode, a wrong mode, too few or too many colours, a numeric colour, extra fields)', () => {
  const cases = {
    'no mode': p => { delete p.mode; },
    'a mode that is neither prism nor waves': p => { p.mode = 'lens'; },
    'two colours': p => { p.colours = ['red', 'blue']; },
    'ten colours': p => { p.colours = Array(10).fill('red'); },
    'a numeric colour': p => { p.colours = [0xff0000, 'red', 'blue']; },
    'orange that is not true or false': p => { p.orange = 'yes'; },
    'an unknown field': p => { p.speed = 3; },
  };
  for (const [name, break_] of Object.entries(cases)) {
    const p = clone(PRISM.params);
    break_(p);
    assert.ok(check(mod.schema, p).length > 0, `schema should refuse: ${name}`);
  }
});

test('plan refuses each mistake with a message that names the scene and the param path', () => {
  const cases = {
    'a wrong mode': [PRISM, p => { p.mode = 'lens'; }, 'mode: must be "prism"'],
    'a waves field in prism mode': [PRISM, p => { p.scatter = W(1, 2); }, 'scatter: only for mode "waves"'],
    'orange in prism mode': [PRISM, p => { p.orange = true; }, 'orange: only for mode "waves"'],
    'a prism field in waves mode': [WAVES, p => { p.fan = W(1, 2); }, 'fan: only for mode "prism"'],
    'colours in waves mode': [WAVES, p => { p.colours = ['red', 'blue', 'green']; }, 'colours: only for mode "prism"'],
    'prism mode without sun_in': [PRISM, p => { delete p.sun_in; }, 'params: missing "sun_in" (needed in mode "prism")'],
    'prism mode without fan': [PRISM, p => { delete p.fan; }, 'params: missing "fan"'],
    'waves mode without scatter': [WAVES, p => { delete p.scatter; }, 'params: missing "scatter" (needed in mode "waves")'],
    'a window that ends before it starts': [PRISM, p => { p.beam = W(5, 2); }, 'beam: "from" (5 s) must be before "to" (2 s)'],
    'a window with no "to"': [WAVES, p => { delete p.waves_in.to; }, 'waves_in: missing "to"'],
    'two colours': [PRISM, p => { p.colours = ['red', 'blue']; }, 'colours: must be a list of 3 to 9 colours'],
    'a numeric colour': [PRISM, p => { p.colours = ['red', 0xff, 'blue']; }, 'colours[1]: must be text'],
    'a colour name that is not known': [PRISM, p => { p.colours = ['red', 'mauve', 'blue']; }, 'colours[1]: not a colour name the kit knows'],
    'a list with a hole': [PRISM, p => { p.colours = [, 'red', 'blue']; }, 'colours[0]: must be text'],
    'orange as text': [WAVES, p => { p.orange = 'yes'; }, 'orange: must be true or false'],
    'an unknown field': [WAVES, p => { p.glow = 1; }, 'params: unknown field "glow"'],
  };
  for (const [name, [base, break_, text]] of Object.entries(cases)) {
    const p = clone(base.params);
    break_(p);
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err instanceof mod.SpectrumError || err instanceof AnchorError, `${name}: a SpectrumError`);
      assert.ok(err.message.startsWith(LABEL + ' '), `${name}: names the scene (${err.message})`);
      assert.ok(err.message.includes(text), `${name}: says what is wrong (${err.message})`);
      return true;
    }, name);
  }
  // An unknown name: the message offers text only (hex or a name), never a number.
  const mauve = clone(PRISM.params); mauve.colours = ['red', 'mauve', 'blue'];
  assert.throws(() => mod.plan(mauve, SB.words, LABEL), err => {
    assert.ok(err.message.includes('"#1a2b3c"') && err.message.includes('grey') && err.message.includes('got "mauve"'), err.message);
    assert.ok(!/number|0x/.test(err.message), `no word of a number (${err.message})`);
    return true;
  });
  // The colour message fits the value: a number, text that is not a colour, and anything else.
  for (const [v, says, not] of [[0xff, 'a number is not accepted; got 255', null], ['#12', 'not a hex colour or a name; got "#12"', 'a number'],
    ['', 'not a hex colour or a name; got', 'a number'], [null, '(got null)', 'a number']]) {
    const p = clone(PRISM.params); p.colours = ['red', v, 'blue'];
    assert.throws(() => mod.plan(p, SB.words, LABEL), err => {
      assert.ok(err.message.includes('colours[1]: must be text') && err.message.includes(says), `${JSON.stringify(v)}: ${err.message}`);
      assert.ok(!not || !err.message.includes(not), `${JSON.stringify(v)}: no word of a number (${err.message})`);
      return true;
    });
  }
  const bad = clone(PRISM.params); bad.sun_in = { word: 'zebra' };
  assert.throws(() => mod.plan(bad, SB.words, LABEL), err => {
    assert.ok(err instanceof AnchorError, 'an anchor error');
    assert.match(err.message, /^scene "spectrum_split" \(scenes\[0\]\) sun_in: /);
    return true;
  });
});

test('the defaults: seven fan beams, five from the colour rule (wavelengths 1, .78, .55, .3, 0) and two written colours for indigo and violet; no orange wave', () => {
  const P = mod.plan(P_SMALL, SB.words, LABEL);
  assert.deepEqual(P.colours.slice(0, 5).map(c => c.wavelength), [1, 0.78, 0.55, 0.3, 0]);
  assert.deepEqual(P.colours.slice(5).map(c => c.colour), [colors.parseColor('#5a3cff'), colors.parseColor('#a050ff')]);
  assert.equal(mod.plan(WV_SMALL, SB.words, LABEL).orange, false);
  const own = mod.plan({ ...P_SMALL, colours: ['white', '#123', '#abcdef'] }, SB.words, LABEL);
  assert.deepEqual(own.colours, [0xffffff, 0x112233, 0xabcdef].map(colour => ({ wavelength: null, colour })));
});

test('the anchors resolve to the sky-blue times: the sun at the second "Sunlight" (10.08), the beam from 10.28 to 10.7, the fan 10.7 to 11.91; the waves 20.22 to 20.95, the sparks 22.36 to 23.24', () => {
  const P = mod.plan(PRISM.params, SB.words, LABEL);
  assert.ok(near(P.sunIn, 10.08), `sun at ${P.sunIn}`);
  assert.ok(near(P.beam.from, 10.28) && near(P.beam.to, 10.7), `beam ${P.beam.from} to ${P.beam.to}`);
  assert.ok(near(P.fan.from, 10.7) && near(P.fan.to, 11.91), `fan ${P.fan.from} to ${P.fan.to}`);
  const Q = mod.plan(WAVES.params, SB.words, LABEL);
  assert.ok(near(Q.wavesIn.from, 20.22) && near(Q.wavesIn.to, 20.95), `waves ${Q.wavesIn.from} to ${Q.wavesIn.to}`);
  assert.ok(near(Q.scatter.from, 22.36) && near(Q.scatter.to, 23.24), `sparks ${Q.scatter.from} to ${Q.scatter.to}`);
});

test('timeline: the prism scene sits at set S (x = 40) and the waves scene at set T (x = 120); each shows only inside its window', async () => {
  if (!Object.prototype.hasOwnProperty.call(timelineMod.types, 'spectrum_split')) timelineMod.register(mod);
  const THREE = await loadThree();
  const scene = new THREE.Scene();
  const tl = timelineMod.build(SB.scenes, { THREE, scene, words: SB.words, sprites: {}, materials: {}, sets: SB.sets });
  const [a, b] = scene.children;
  assert.equal(a.position.x, 40, 'set S');
  assert.equal(b.position.x, 120, 'set T');
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[8.54, 12.56], [20.22, 24.52]]);
  for (const [t, va, vb] of [[8.5, false, false], [9, true, false], [12.6, false, false], [21, false, true], [24.6, false, false]]) {
    tl.update(t);
    assert.equal(a.visible, va, `prism scene visible at ${t}`);
    assert.equal(b.visible, vb, `waves scene visible at ${t}`);
  }
  tl.dispose();
});

test('build adds no lights of its own in either mode (the storyboard lights are used)', async () => {
  const THREE = await loadThree();
  for (const params of [P_SMALL, WV_SMALL]) {
    const g = made(THREE, params);
    let lights = 0;
    g.group.traverse(o => { if (o.isLight) lights++; });
    assert.equal(lights, 0, `no lights in mode ${params.mode}`);
    g.dispose();
  }
});

test('prism: the sun is hidden before sun_in and full size half a second later; the prism is a see-through three-sided bar with edges', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P_SMALL);
  const sun = byName(g.group, 'sun'), prism = byName(g.group, 'prism');
  g.update(0.9);
  assert.equal(sun.visible, false, 'no sun before sun_in');
  g.update(1.25);
  assert.ok(sun.visible && near(sun.scale.x, seg(1.25, 1, 1.5)), `growing at 1.25 s (${sun.scale.x})`);
  g.update(2);
  assert.ok(near(sun.scale.x, 1), 'full size from 1.5 s');
  assert.equal(prism.geometry.parameters.radialSegments, 3, 'three sides');
  assert.ok(prism.material.transparent && prism.material.opacity < 0.5, 'see-through glass');
  const shade = prism.geometry.attributes.color, py = prism.geometry.attributes.position;
  let topI = 0, lowI = 0;
  for (let i = 0; i < py.count; i++) { if (py.getY(i) > py.getY(topI)) topI = i; if (py.getY(i) < py.getY(lowI)) lowI = i; }
  assert.ok(prism.material.vertexColors && shade.getX(topI) + shade.getY(topI) + shade.getZ(topI) > 3 * (shade.getX(lowI) + shade.getY(lowI) + shade.getZ(lowI)),
    'the glass shades from light at the apex to dark at the base');
  assert.ok(byName(g.group, 'prism-edges').isLineSegments, 'light edges');
  for (const name of ['prism-rim-left', 'prism-rim-right', 'prism-sheen']) {
    const r = byName(g.group, name);
    assert.ok(r && r.parent.rotation.y === prism.rotation.y && r.material.uniforms.uStrength.value > 0, `${name}: on the prism's face, lit`);
  }
  g.dispose();
});

test('prism: the glass tint is applied: the glass changes the Standard shader so its glow is multiplied by the vertex colour', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P_SMALL);
  const glass = byName(g.group, 'prism').material, std = THREE.ShaderLib.standard;
  const sh = { vertexShader: std.vertexShader, fragmentShader: std.fragmentShader, uniforms: THREE.UniformsUtils.clone(std.uniforms) };
  glass.onBeforeCompile(sh);
  assert.notEqual(sh.fragmentShader, std.fragmentShader, 'the shader text changed (the include it looks for is there)');
  assert.ok(sh.fragmentShader.includes('#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'), 'the tint line follows the include');
  g.dispose();
});

test('prism: the white beam is dark before its window and fully grown after it; it runs from the sun to the prism', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P_SMALL);
  const white = byName(g.group, 'beam-white'), u = white.material.uniforms;
  g.update(1.1);
  assert.equal(u.uStrength.value, 0, 'dark before the window');
  g.update(1.4);
  assert.ok(u.uStrength.value > 0 && u.uGrow.value > 0 && u.uGrow.value < 1, 'growing in its window');
  g.update(1.7);
  assert.ok(near(u.uGrow.value, 1 + u.uHead.value), 'fully grown after its window (its soft head past its end)');
  const sun = byName(g.group, 'sun').position, prism = byName(g.group, 'prism').position;
  const dir = new THREE.Vector3(Math.cos(white.rotation.z), Math.sin(white.rotation.z), 0);
  const toPrism = new THREE.Vector3(prism.x - sun.x, prism.y - sun.y, 0).normalize();
  assert.ok(dir.dot(toPrism) > 0.9999, 'the beam points from the sun to the prism');
  g.dispose();
});

test('prism: the fan has one beam per colour in the rule colours, grows over its window and opens from one angle to 6 to 44 degrees down', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P_SMALL);
  const beams = fanBeams(g.group);
  assert.equal(beams.length, 7);
  const want = colors.wlColor(0.78, new THREE.Color());
  assert.ok(beams[1].material.uniforms.uColor.value.equals(want), 'the second beam is the rule colour at .78');
  assert.equal(beams[6].material.uniforms.uColor.value.getHex(), new THREE.Color(colors.parseColor('#a050ff')).getHex(), 'the last beam is violet');
  g.update(1.9);
  assert.ok(beams.every(b => b.material.uniforms.uStrength.value === 0), 'dark before the fan window');
  g.update(2.1);
  const angles = beams.map(b => b.rotation.z);
  assert.ok(Math.max(...angles) - Math.min(...angles) < 1e-9, 'all beams on one angle early in the window');
  g.update(3.5);
  const deg = beams.map(b => -b.rotation.z * 180 / Math.PI);
  assert.ok(near(deg[0], 6, 1e-6) && near(deg[6], 44, 1e-6), `top ${deg[0]}, bottom ${deg[6]}`);
  for (let i = 1; i < 7; i++) assert.ok(deg[i] > deg[i - 1], 'each beam lies below the one before (red at the top, violet at the bottom)');
  assert.ok(beams.every(b => near(b.material.uniforms.uGrow.value, 1 + b.material.uniforms.uHead.value)), 'fully grown');
  g.dispose();
  const three = made(THREE, { ...P_SMALL, colours: ['white', 'red', 'blue'] });
  assert.equal(fanBeams(three.group).length, 3, 'a colours list of 3 gives 3 beams');
  three.dispose();
});

test('every beam fades to zero at both ends and at its growing head (no hard edge), in the shader', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P_SMALL);
  g.update(2.5);
  for (const b of [byName(g.group, 'beam-white'), byName(g.group, 'beam-inner'), ...fanBeams(g.group)]) {
    const s = b.material.fragmentShader, u = b.material.uniforms;
    assert.match(s, /smoothstep\(0\.0, uIn, vUv\.x\)/, `${b.name}: fades in from zero at the start`);
    assert.match(s, /1\.0 - smoothstep\(uOut, 1\.0, vUv\.x\)/, `${b.name}: fades out to zero at the end`);
    assert.match(s, /1\.0 - smoothstep\(uGrow - uHead, uGrow, vUv\.x\)/, `${b.name}: a soft head`);
    assert.match(s, /\(1\.0 - r\)/, `${b.name}: zero at the sides`);
    assert.ok(u.uIn.value > 0.05 && u.uOut.value < 0.95 && u.uHead.value > 0.1, `${b.name}: soft start, end and head (${u.uIn.value}, ${u.uOut.value}, ${u.uHead.value})`);
  }
  g.dispose();
});

// A beam's soft start and soft end as stretches of scene space: { from, to } points [x, y].
function softEnds(b) {
  const L = b.scale.x, d = [Math.cos(b.rotation.z), Math.sin(b.rotation.z)], u = b.material.uniforms;
  const at = s => [b.position.x + d[0] * (s - 0.5) * L, b.position.y + d[1] * (s - 0.5) * L];
  return { start: { from: at(0), to: at(u.uIn.value) }, end: { from: at(u.uOut.value), to: at(1) } };
}
const middle = z => [(z.from[0] + z.to[0]) / 2, (z.from[1] + z.to[1]) / 2];
const span = z => Math.hypot(z.to[0] - z.from[0], z.to[1] - z.from[1]);

test('prism: the light runs through the glass unbroken: the white beam fades out where the light inside fades in, and that fades out where each fan beam fades in', async () => {
  const THREE = await loadThree();
  const g = made(THREE, P_SMALL);
  for (const t of [2.1, 2.5, 3.5]) {                     // the fan closed, opening and open
    g.update(t);
    const white = softEnds(byName(g.group, 'beam-white')), inner = softEnds(byName(g.group, 'beam-inner'));
    const close = (a, b, what) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, `${what} at ${t} s: ${a} and ${b}`);
    close(middle(white.end), middle(inner.start), 'the entry');
    assert.ok(near(span(white.end), span(inner.start)) && span(inner.start) > 0.2, 'the same fade length at the entry');
    for (const b of fanBeams(g.group)) {
      const f = softEnds(b);
      close(middle(inner.end), middle(f.start), `the exit (${b.name})`);
      assert.ok(near(span(inner.end), span(f.start)), `the same fade length at the exit (${b.name})`);
    }
  }
  const prism = byName(g.group, 'prism').position, entry = middle(softEnds(byName(g.group, 'beam-white')).end);
  const exit = middle(softEnds(byName(g.group, 'beam-inner')).end);
  assert.ok(entry[0] < prism.x && exit[0] > prism.x && Math.hypot(entry[0] - prism.x, entry[1] - prism.y) < 0.95 &&
    Math.hypot(exit[0] - prism.x, exit[1] - prism.y) < 0.95, `the entry (${entry}) and exit (${exit}) are on the prism's left and right`);
  g.dispose();
});

// The beam shader, line by line, as the test reads it. The test first checks the shader holds exactly these lines and its
// colour space step, then works out the same glow in JavaScript (glowAt), with the colour turned to sRGB as that step does
// (the renderer's output is sRGB), so the numbers below are what the beams add to the screen.
const SHADER_LINES = [
  'float across = (exp(-r * r * 9.0) * (1.0 - r) + 0.35 * (1.0 - r) * (1.0 - r)) / 1.35;',
  'float along = smoothstep(0.0, uIn, vUv.x) * (1.0 - smoothstep(uOut, 1.0, vUv.x));',
  'float head = 1.0 - smoothstep(uGrow - uHead, uGrow, vUv.x);',
  /float apart = mix\(uTogether, 1\.0, uSpread \* smoothstep\(0\.0, ([0-9.]+), vUv\.x\)\);/,
  'gl_FragColor = vec4(uColor, across * along * head * apart * uStrength);',
  '#include <colorspace_fragment>',
];
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// The colour (r, g, b) a beam adds to the screen at the point [x, y] of the scene's group (0 outside the beam): its colour after
// the sRGB step times its alpha, before the screen clamps it. together: the uTogether to use (the beam's own when left out).
function glowAt(b, p, sep, together) {
  const u = b.material.uniforms, c = Math.cos(b.rotation.z), s = Math.sin(b.rotation.z);
  const dx = p[0] - b.position.x, dy = p[1] - b.position.y;
  const vx = (dx * c + dy * s) / b.scale.x + 0.5, vy = (-dx * s + dy * c) / b.scale.y + 0.5;
  if (vx < 0 || vx > 1 || vy < 0 || vy > 1) return [0, 0, 0];
  const r = Math.abs(vy - 0.5) * 2;
  const across = (Math.exp(-r * r * 9) * (1 - r) + 0.35 * (1 - r) * (1 - r)) / 1.35;
  const along = smooth(0, u.uIn.value, vx) * (1 - smooth(u.uOut.value, 1, vx));
  const head = 1 - smooth(u.uGrow.value - u.uHead.value, u.uGrow.value, vx);
  const t = together === undefined ? u.uTogether.value : together;
  const apart = t + (1 - t) * u.uSpread.value * smooth(0, sep, vx);
  const alpha = across * along * head * apart * u.uStrength.value;
  return u.uColor.value.clone().convertLinearToSRGB().toArray().map(v => v * alpha);
}
// The brightest colour channel anywhere over a grid of points .01 apart, with every given beam added up (as the additive
// blending does on screen).
function brightest(beams, sep, together) {
  let most = 0;
  for (let x = -2.5; x <= 3.5; x += 0.01) {
    for (let y = -1.6; y <= 3.4; y += 0.01) {
      const sum = [0, 0, 0];
      for (const b of beams) { const g = glowAt(b, [x, y], sep, together); sum[0] += g[0]; sum[1] += g[1]; sum[2] += g[2]; }
      most = Math.max(most, ...sum);
    }
  }
  return most;
}

test('prism: no beam is clipped to flat white: the glow worked out from the shader stays at or below 1 everywhere, beams that overlap added up', async () => {
  const THREE = await loadThree();
  const shader = made(THREE, P_SMALL);
  const frag = byName(shader.group, 'beam-white').material.fragmentShader;
  for (const line of SHADER_LINES) assert.ok(typeof line === 'string' ? frag.includes(line) : line.test(frag), `the shader holds ${line}`);
  const sep = Number(SHADER_LINES[3].exec(frag)[1]);
  shader.dispose();
  // The shader's glow across a beam peaks at 1, on its middle line (r = 0), and falls to 0 at its side (r = 1).
  const across = r => (Math.exp(-r * r * 9) * (1 - r) + 0.35 * (1 - r) * (1 - r)) / 1.35;
  assert.ok(near(across(0), 1) && across(1) === 0, `across peaks at ${across(0)}`);
  for (const params of [P_SMALL, { ...P_SMALL, colours: ['white', 'white', 'white', 'red'] }, { ...P_SMALL, colours: ['#111', '#222', '#111'] }]) {
    const g = made(THREE, params);
    const fan = fanBeams(g.group), path = [byName(g.group, 'beam-white'), byName(g.group, 'beam-inner'), ...fan];
    // Every beam on its own (the light's path, the prism's rims and sheen): at most 1 along its middle line at full strength.
    g.update(3.5);
    const all = [];
    g.group.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.uTogether) all.push(o); });
    assert.equal(all.length, path.length + 3, 'the path beams, two rims and the sheen');
    for (const b of all) {
      const u = b.material.uniforms;
      assert.ok(u.uStrength.value > 0 && u.uStrength.value <= 1 && u.uTogether.value <= 1,
        `${b.name}: brightest point ${u.uStrength.value}, dimmed by ${u.uTogether.value} (${JSON.stringify(params.colours)})`);
    }
    // The beams of the light's path added up: the fan closed (2.2 s, at full strength, just before it opens), opening (2.5 s)
    // and open (3.5 s).
    for (const t of [2.2, 2.5, 3.5]) {
      g.update(t);
      const most = brightest(path, sep);
      assert.ok(most <= 1 + 1e-9 && most > 0.5, `at ${t} s the brightest channel is ${most} (${JSON.stringify(params.colours)})`);
    }
    // Closed, the fan is dimmed by uTogether: without it (uTogether read as 1) the default fan would be clipped.
    g.update(2.2);
    assert.ok(fan.every(b => b.material.uniforms.uSpread.value < 0.01), 'the fan is still closed');
    if (params === P_SMALL) {
      const undimmed = brightest(fan, sep, 1);
      assert.ok(undimmed > 1.5, `without the dimming the closed fan reaches ${undimmed}`);
      // The closed default fan at full alpha: its colours as written add up to .45 in their brightest channel (the light inside
      // the glass); after the sRGB step, on screen, about (.58, .53, .56).
      const add = conv => [0, 1, 2].map(k => fan.reduce((s, b) => s + conv(b.material.uniforms.uColor.value.clone()).toArray()[k] *
        b.material.uniforms.uTogether.value, 0));
      const written = add(c => c), screen = add(c => c.convertLinearToSRGB());
      assert.ok(near(Math.max(...written), 0.45), `as written: ${written}`);
      [0.580, 0.527, 0.555].forEach((v, k) => assert.ok(Math.abs(screen[k] - v) < 0.005, `on screen: ${screen}`));
    }
    g.dispose();
  }
});

test('prism: a fan of all-black colours keeps uTogether at 1 (no division by zero), and a fan of dim colours is not brightened above 1', async () => {
  const THREE = await loadThree();
  for (const [colours, want] of [[['black', 'black', 'black'], 1], [['#010101', '#010101', '#010101'], 1]]) {
    const g = made(THREE, { ...P_SMALL, colours });
    g.update(2.1);
    for (const b of fanBeams(g.group)) assert.equal(b.material.uniforms.uTogether.value, want, `${colours}: ${b.material.uniforms.uTogether.value}`);
    g.dispose();
  }
});

// The wave points of a built waves scene: for wave k, its [x, y] positions and its brightness (the sum of the colour channels).
function wavePoints(g, k) {
  const o = byName(g.group, 'waves'), pos = o.geometry.attributes.position.array, col = o.geometry.attributes.color.array;
  const out = [];
  for (let i = k * mod.WAVE_POINTS; i < (k + 1) * mod.WAVE_POINTS; i++) out.push({ x: pos[3 * i], y: pos[3 * i + 1], c: [col[3 * i], col[3 * i + 1], col[3 * i + 2]] });
  return out;
}

test('waves: a blue and a red wave on one height scale, the blue with more wiggles (about 3.5 times), each in the rule colour; orange adds a third', async () => {
  const THREE = await loadThree();
  const g = made(THREE, WV_SMALL);
  g.update(2.5);
  assert.equal(byName(g.group, 'waves').geometry.attributes.position.count, 2 * mod.WAVE_POINTS, 'two waves');
  const [b, r] = [wavePoints(g, 0), wavePoints(g, 1)];
  const height = w => { const ys = w.map(p => p.y); return Math.max(...ys) - Math.min(...ys); };
  assert.ok(Math.abs(height(b) - height(r)) < 0.01, `the same height: ${height(b)} and ${height(r)}`);
  assert.ok(Math.min(...b.map(p => p.y)) > Math.max(...r.map(p => p.y)), 'the blue wave lies above the red one');
  const crossings = w => { const mid = (Math.max(...w.map(p => p.y)) + Math.min(...w.map(p => p.y))) / 2; let n = 0;
    for (let i = 1; i < w.length; i++) if ((w[i].y - mid) * (w[i - 1].y - mid) < 0) n++; return n; };
  const ratio = crossings(b) / crossings(r);
  assert.ok(ratio > 2.8 && ratio < 4.2, `the blue wave crosses its middle ${crossings(b)} times, the red one ${crossings(r)}`);
  for (const [w, s] of [[b, 0], [r, 1]]) {
    const want = colors.wlColor(s, new THREE.Color()), wn = Math.hypot(want.r, want.g, want.b);
    const p = w[mod.WAVE_POINTS >> 1], n = Math.hypot(...p.c);
    [want.r, want.g, want.b].forEach((v, k) => assert.ok(Math.abs(p.c[k] / n - v / wn) < 1e-5, `wavelength ${s}: channel ${k} is the rule colour`));
  }
  g.dispose();
  const three = made(THREE, { ...WV_SMALL, orange: true });
  three.update(2.5);
  assert.equal(byName(three.group, 'waves').geometry.attributes.position.count, 3 * mod.WAVE_POINTS, 'three waves with orange');
  three.dispose();
});

test('waves: evenly bright (steep and flat parts alike) and drawn with the MAX blend, so overlapping points do not add up', async () => {
  const THREE = await loadThree();
  const g = made(THREE, WV_SMALL);
  g.update(2.5);                                       // fully grown, before "scatter" (no dimming)
  const o = byName(g.group, 'waves');
  assert.equal(o.material.blending, THREE.CustomBlending);
  assert.equal(o.material.blendEquation, THREE.MaxEquation);
  assert.equal(o.material.premultipliedAlpha, true, 'the colour is multiplied by the glow, so the MAX blend keeps the soft edge');
  for (const k of [0, 1]) {
    const w = wavePoints(g, k), mid = w.filter((p, i) => i / (w.length - 1) > .1 && i / (w.length - 1) < .75);
    const sums = mid.map(p => p.c[0] + p.c[1] + p.c[2]);
    assert.ok(Math.max(...sums) - Math.min(...sums) < 1e-6, `wave ${k}: every point away from the ends is equally bright (${Math.min(...sums)} to ${Math.max(...sums)})`);
  }
  const sparks = byName(g.group, 'sparks');
  assert.equal(sparks.material.blending, THREE.AdditiveBlending, 'the sparks are still added');
  g.dispose();
});

test('waves: dark before their window, grown from the left during it, zero at both ends after it, and moving to the right', async () => {
  const THREE = await loadThree();
  const g = made(THREE, WV_SMALL);
  const lit = p => p.c[0] + p.c[1] + p.c[2] > 1e-6;
  g.update(0.9);
  assert.ok(wavePoints(g, 0).every(p => !lit(p)), 'dark before the window');
  g.update(1.5);
  const half = wavePoints(g, 1);
  assert.ok(lit(half[Math.round(0.3 * half.length)]) && !lit(half[Math.round(0.9 * half.length)]), 'the left part is drawn, the right part not yet');
  g.update(2.5);
  const full = wavePoints(g, 1);
  assert.ok(!lit(full[0]) && !lit(full[full.length - 1]), 'zero at both ends');
  assert.ok(lit(full[full.length >> 1]), 'lit in the middle');
  const y1 = full[350].y;
  g.update(2.6);
  assert.notEqual(wavePoints(g, 1)[350].y, y1, 'the wave moves');
  g.dispose();
});

test('sparks: none before "scatter", some during it, none once the last one has faded; each leaves from a point on the blue wave\'s line at its start time', async () => {
  const THREE = await loadThree();
  const g = made(THREE, WV_SMALL);
  const sp = byName(g.group, 'sparks');
  const count = () => { const c = sp.geometry.attributes.color.array; let n = 0; for (let i = 0; i < c.length; i += 3) if (c[i] + c[i + 1] + c[i + 2] > 0) n++; return n; };
  assert.equal(sp.geometry.attributes.position.count, mod.SPARKS * mod.SPARK_TRAIL);
  g.update(2.99);
  assert.equal(count(), 0, 'no sparks before the window');
  // Before its start a spark's points are held at its start point, which lies on the blue wave (inside its band, between its ends).
  const blue = wavePoints(g, 0), ys = blue.map(p => p.y), pos = sp.geometry.attributes.position.array;
  const start = Array.from(pos.slice(0, 3 * mod.SPARKS));      // the heads' start points (the arrays are rewritten each frame)
  for (let i = 0; i < mod.SPARKS; i++) {
    assert.ok(pos[3 * i + 1] >= Math.min(...ys) - 1e-6 && pos[3 * i + 1] <= Math.max(...ys) + 1e-6, `spark ${i} starts in the blue wave's band`);
    assert.ok(pos[3 * i] > blue[0].x && pos[3 * i] < blue[blue.length - 1].x, `spark ${i} starts between the wave's ends`);
  }
  g.update(3.5);
  assert.ok(count() > 10, `sparks during the window (${count()})`);
  g.update(5);
  assert.equal(count(), 0, 'all faded 1 s after the window');
  // Each spark's start, traced back: its head moves in a straight line at a steady speed from its start point, so two head
  // positions after the window give its start time t0; at t0 the start point lies on the blue wave's line (within 1e-3).
  g.update(5);
  const h1 = Float32Array.from(sp.geometry.attributes.position.array);
  g.update(5.1);
  const h2 = Float32Array.from(sp.geometry.attributes.position.array);
  for (let i = 0; i < mod.SPARKS; i++) {
    const p = start.slice(3 * i, 3 * i + 3), a = h1.slice(3 * i, 3 * i + 3), b = h2.slice(3 * i, 3 * i + 3);
    const speed = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.1;
    assert.ok(speed > 0.9, `spark ${i} flies (${speed} units a second)`);
    const t0 = 5 - Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) / speed;
    assert.ok(t0 >= 3 - 1e-3 && t0 <= 4 + 1e-3, `spark ${i} starts inside the window (${t0} s)`);
    g.update(t0);
    const w = wavePoints(g, 0), k = w.findIndex(q => q.x >= p[0]);
    const y = w[k - 1].y + (w[k].y - w[k - 1].y) * (p[0] - w[k - 1].x) / (w[k].x - w[k - 1].x);
    assert.ok(Math.abs(p[1] - y) < 1e-3, `spark ${i} starts on the blue wave's line at ${t0} s (${p[1]} against ${y})`);
  }
  g.dispose();
});

test('the red wave stays whole: its points are the same whatever the "scatter" window, while the blue wave dims over it', async () => {
  const THREE = await loadThree();
  const a = made(THREE, WV_SMALL), b = made(THREE, { ...WV_SMALL, scatter: W(10, 11) });
  a.update(4.5); b.update(4.5);
  assert.deepEqual(wavePoints(a, 1), wavePoints(b, 1), 'red is the same');
  const sum = w => w.reduce((s, p) => s + p.c[2], 0);
  const ratio = sum(wavePoints(a, 0)) / sum(wavePoints(b, 0));
  assert.ok(Math.abs(ratio - 0.6) < 1e-6, `blue dims to 60% after its sparks (${ratio})`);
  a.dispose(); b.dispose();
});

test('the sun asset: hidden at strength 0, full at 1, its rays turn with time, and its halo and rays are soft additive squares, and its core fades out at its outline', async () => {
  const THREE = await loadThree();
  const s = sunAsset.makeSun(THREE, { radius: 2, core: 0x112233, glow: 0x445566 });
  assert.equal(s.group.visible, false, 'hidden when made');
  const core = byName(s.group, 'sun-core'), halo = byName(s.group, 'sun-halo'), rays = byName(s.group, 'sun-rays');
  assert.equal(core.geometry.parameters.radius, 2);
  assert.equal(core.material.uniforms.uCore.value.getHex(), 0x112233);
  assert.equal(core.material.uniforms.uGlow.value.getHex(), 0x445566);
  // A soft limb: the core is see-through (blended over the halo) and fades to zero at its outline (d = 1).
  assert.ok(core.material.transparent && core.renderOrder > halo.renderOrder && core.renderOrder > rays.renderOrder, 'drawn over the glow');
  assert.equal(core.material.depthWrite, false, 'the core writes no depth, so later glows behind it are not cut off');
  assert.match(core.material.fragmentShader, /1\.0 - smoothstep\(0\.\d+, 1\.0, d\)/, 'the core fades out to its outline');
  assert.equal(halo.material.uniforms.uColor.value.getHex(), 0x445566);
  s.update(3, 1);
  assert.ok(s.group.visible && near(s.group.scale.x, 1));
  assert.ok(near(rays.rotation.z, 3 * sunAsset.RAY_SPIN), 'the rays turn with t');
  const full = halo.material.uniforms.uStrength.value;
  s.update(3, 0.5);
  assert.ok(near(halo.material.uniforms.uStrength.value, full / 2), 'the glow follows the strength');
  for (const m of [halo.material, rays.material]) {
    assert.equal(m.blending, THREE.AdditiveBlending);
    assert.match(m.fragmentShader, /1\.0 - r/, 'zero at the square\'s edge');
  }
  s.dispose();
});

test('time-only state: a frame drawn cold equals the same frame drawn after other frames (both modes)', async () => {
  const THREE = await loadThree();
  const snap = g => {
    const out = [];
    g.group.traverse(o => {
      out.push([o.name, o.visible, ...o.position.toArray(), o.rotation.z, ...o.scale.toArray()]);
      const u = o.material && o.material.uniforms;
      if (u) out.push(['uStrength', 'uGrow', 'uIn', 'uOut', 'uHead', 'uTogether', 'uSpread', 'uColor']
        .map(k => (!u[k] ? null : u[k].value.isColor ? u[k].value.toArray() : u[k].value)));
      if (o.isPoints) out.push(Array.from(o.geometry.attributes.position.array), Array.from(o.geometry.attributes.color.array));
    });
    return out;
  };
  for (const [params, times, t] of [[PRISM.params, [9, 12, 10.4], 11.3], [WAVES.params, [21, 24, 22], 22.8]]) {
    const warm = made(THREE, params);
    for (const x of times) warm.update(x);
    warm.update(t);
    const cold = made(THREE, params);
    cold.update(t);
    assert.deepEqual(snap(warm), snap(cold), `mode ${params.mode} at ${t} s`);
    warm.dispose(); cold.dispose();
  }
});

test('dispose frees everything the scene and its sun made: every geometry, material and texture fires its dispose event once', async () => {
  const THREE = await loadThree();
  const created = [];
  const T = Object.assign({}, THREE);
  for (const name of ['BufferGeometry', 'SphereGeometry', 'PlaneGeometry', 'CylinderGeometry', 'EdgesGeometry', 'MeshStandardMaterial',
    'MeshBasicMaterial', 'LineBasicMaterial', 'PointsMaterial', 'ShaderMaterial', 'DataTexture']) {
    const Base = THREE[name];
    T[name] = class extends Base { constructor(...a) { super(...a); created.push(this); } };
  }
  for (const params of [PRISM.params, WAVES.params, { ...WV_SMALL, orange: true }]) {
    created.length = 0;
    const b = mod.build(params, { THREE: T, words: SB.words, label: LABEL });
    // Everything the group uses must be a recorded object (so nothing escapes the record).
    b.group.traverse(o => {
      for (const x of [o.geometry, o.material, o.material && o.material.map]) if (x) assert.ok(created.includes(x), `${o.name || o.type}: its ${x.type} is recorded`);
    });
    const events = new Map(created.map(o => [o, 0]));
    for (const o of created) o.addEventListener('dispose', () => events.set(o, events.get(o) + 1));
    assert.ok(created.some(o => o.isMaterial) && created.some(o => o.isBufferGeometry), 'geometries and materials are made');
    if (params.mode === 'waves') assert.ok(created.some(o => o.isTexture), 'the glow texture is made');
    b.dispose();
    for (const o of created) assert.equal(events.get(o), 1, `mode ${params.mode}: ${o.type} fired its dispose event ${events.get(o)} times`);
  }
});

test('package.json runs this file in its test script', () => {
  const pkg = require(path.join(KIT, 'package.json'));
  assert.ok(pkg.scripts.test.includes('tests/spectrum-split.test.cjs'));
});
