// Review round 4: a value that is not JSON (a BigInt, a symbol, a function, an object JSON cannot write) must never make an engine
// module throw a raw TypeError. Each module names the bad value in its own error class, with its path or its label.
// The shared describer is engine/math.js describeValue; the modules that format a received value use it.
// Run with: node --test tests/describe-value.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const M = require('../template/engine/math.js');
const camera = require('../template/engine/camera.js');
const anchors = require('../template/engine/anchors.js');
const colors = require('../template/engine/colors.js');
const tracks = require('../template/engine/tracks.js');
const lights = require('../template/engine/lights.js');
const timeline = require('../template/engine/timeline.js');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const cal = require('../tools/calibrate-camera.cjs');

const KIT = path.resolve(__dirname, '..');
const SB = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
// The sky-blue stills storyboards: the samples for planet_atmosphere, particle_field, spectrum_split and path_compare, which
// the chameleon does not use (their words are the sky-blue words).
const STILLS = ['planet_atmosphere.json', 'particle_field.json', 'spectrum_split.json', 'path_compare.json']
  .map(f => loadStoryboard(path.join(KIT, 'storyboards', 'sky-blue', 'stills', f)).data);
// The sample params and words for one scene type: the chameleon's scene of that type, else a stills storyboard's.
function sampleFor(type) {
  const c = SB.scenes.find(s => s.type === type);
  if (c) return { params: c.params, words: SB.words };
  for (const st of STILLS) {
    const s = st.scenes.find(x => x.type === type);
    if (s) return { params: s.params, words: st.words };
  }
  assert.fail(`${type} has a sample in the chameleon or in a sky-blue stills storyboard`);
}
const clone = o => JSON.parse(JSON.stringify(o));
const BAD = [1n, Symbol('odd'), () => 1, {}];   // values JSON cannot hold: a BigInt, a symbol, a function, an object

// ---- the shared describer --------------------------------------------------------------------------------------------------------

test('describeValue names every kind of value and never throws', () => {
  assert.equal(M.describeValue(1n), 'the big integer 1n');
  assert.equal(M.describeValue(Symbol('s')), 'a symbol');
  assert.equal(M.describeValue(() => 1), 'a function');
  assert.equal(M.describeValue({}), '{}');
  assert.equal(M.describeValue([1n]), 'a value that cannot be written as JSON');
  assert.equal(M.describeValue(null), 'null');
  assert.equal(M.describeValue(undefined), 'undefined');
  assert.equal(M.describeValue('teal'), '"teal"');
  assert.equal(M.describeValue(1e308), '1e+308');
  assert.equal(M.describeValue(Infinity), 'Infinity');
  assert.equal(M.describeValue(NaN), 'NaN');
  assert.equal(M.describeValue(true), 'true');
  const circular = {}; circular.self = circular;
  assert.equal(M.describeValue(circular), 'a value that cannot be written as JSON', 'a circular object');
  const throwing = { toJSON() { throw new Error('no'); } };
  assert.equal(M.describeValue(throwing), 'a value that cannot be written as JSON', 'an object whose toJSON throws');
  assert.ok(M.describeValue('x'.repeat(500)).length <= 124, 'a long value is cut');
  for (const v of [1n, Symbol('s'), () => 1, {}, [1n], circular, throwing, null, undefined, 1.5, 'x']) {
    assert.doesNotThrow(() => M.describeValue(v));
  }
});

// ---- the camera: update(t) and plan() ---------------------------------------------------------------------------------------------

test('update(t) refuses a BigInt, a symbol, a function and an object by name, with the camera error (never a raw TypeError)', async () => {
  const THREE = await cal.loadThree();
  const cam = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
  const built = camera.build(THREE, cam, SB.camera, { words: SB.words, sets: SB.sets, W: 540, H: 960 });
  const want = [['the big integer 1n', 1n], ['a symbol', Symbol('s')], ['a function', () => 1], ['{}', {}]];
  for (const [text, v] of want) {
    assert.throws(() => built.update(v), err => {
      assert.ok(err instanceof camera.CameraError, `a camera error for ${text}`);
      assert.match(err.message, new RegExp(`^camera\\.update: the time must be a number \\(you gave ${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`));
      return true;
    });
  }
});

test('plan() with a BigInt, a symbol, a function or an object in a field never throws a raw TypeError (path-named camera errors)', () => {
  const places = [
    ['the view height', s => { s.view.height = X; }],
    ['the view shift', s => { s.view.shift = X; }],
    ['a key set', s => { s.keys[0].set = X; }],
    ['a key time', s => { s.keys[0].at = { time: X }; }],
    ['a key position', s => { s.keys[0].pos = [X, 0, 0]; }],
    ['a shake amount', s => { s.shake.windows[0].amount = X; }],
    ['a shake frequency', s => { s.shake.freq.x = X; }],
    ['an orbit angle', s => { s.orbit.angle.amount = X; }],
    ['an orbit target', s => { s.orbit.target = [X, 0, 0]; }],
    ['an anchor offset', s => { s.keys[0].at = { word: SB.words[0].text, offset: X }; }],
  ];
  for (const x of BAD) {
    for (const [name, mutate] of places) {
      const s = clone(SB.camera);
      mutate(s);
      // mutate() wrote the placeholder X; put the real BAD value in, which JSON could not carry (so the section is built in JS).
      const real = JSON.parse(JSON.stringify(s), (k, v) => (v === 'X' ? x : v));
      let threw = null;
      try { camera.plan(real, { words: SB.words, sets: SB.sets }); } catch (e) { threw = e; }
      assert.ok(threw, `${name} with ${String(x)} is refused`);
      assert.notEqual(threw.constructor.name, 'TypeError', `${name}: not a raw TypeError (${threw.message})`);
      assert.match(threw.message, /^camera/, `${name}: the message names the camera`);
    }
  }
});

// The placeholder X (a string) is replaced by a BAD value above. mutate() runs with X in place of the value.
const X = 'X';

test('a named shot with a BigInt or a symbol in a parameter is refused with its path (not a raw TypeError)', () => {
  for (const x of BAD) {
    const s = { mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: 0 }, set: 'A', pos: [0, 0.6, 11.5], target: [0, 0.3, 0] },
      segments: [{ shot: 'push_in', to: { time: 10 }, target: [0, 0.3, 0], distance: x, ease: 'linear' }] };
    assert.throws(() => camera.plan(s, { words: SB.words, sets: SB.sets }), err => {
      assert.notEqual(err.constructor.name, 'TypeError', err.message);
      assert.match(err.message, /^camera\.segments\[0\]\.distance: must be a number/);
      return true;
    });
  }
});

// ---- the other modules ------------------------------------------------------------------------------------------------------------

test('anchors.resolve names a BigInt or a symbol anchor (AnchorError, not a raw TypeError)', () => {
  for (const x of [1n, Symbol('a')]) {
    assert.throws(() => anchors.resolve(x, SB.words, 'label'), err => {
      assert.ok(err instanceof anchors.AnchorError, 'an anchor error');
      assert.match(err.message, /^label: an anchor must be an object/);
      return true;
    });
  }
});

test('colors: parseColor and parseTextColor name a BigInt, a symbol, a function and an object (ColorError, not a raw TypeError)', () => {
  for (const x of BAD) {
    assert.throws(() => colors.parseColor(x), err => { assert.ok(err instanceof colors.ColorError); assert.match(err.message, /you gave/); return true; });
    assert.throws(() => colors.parseTextColor(x), err => { assert.ok(err instanceof colors.ColorError); assert.match(err.message, /you gave/); return true; });
  }
  assert.throws(() => colors.parseColor(1n), /you gave the big integer 1n/);
  assert.equal(colors.describeKind(1n), 'the big integer 1n');
  assert.equal(colors.describeKind(Symbol('q')), 'a symbol');
});

test('tracks: a BigInt ease is named in the track error (TrackError, not a raw TypeError)', () => {
  const s = clone(SB.tracks);
  s.wavelength.keys[0].ease = 1n;
  assert.throws(() => tracks.plan(s, SB.words), err => {
    assert.ok(err instanceof tracks.TrackError, 'a track error');
    assert.match(err.message, /tracks\.wavelength, key 0: "ease" must be one of smooth, linear, step \(you gave the big integer 1n\)/);
    return true;
  });
});

test('lights: a BigInt in a field is named in the lights error (LightsError, not a raw TypeError)', () => {
  const s = clone(SB.lights);
  s.blend = 1n;
  assert.throws(() => lights.plan(s, SB.words), err => {
    assert.ok(err instanceof lights.LightsError, 'a lights error');
    assert.match(err.message, /lights\.blend: must be a number \(you gave the big integer 1n\)/);
    return true;
  });
});

test('timeline: a BigInt or a symbol scene type is named (no raw TypeError)', () => {
  for (const x of [1n, Symbol('t')]) {
    const scenes = [{ type: x, window: { from: { time: 0 }, to: { time: 1 } } }];
    let out;
    assert.doesNotThrow(() => { out = timeline.planList(scenes, { words: SB.words, sets: SB.sets, types: {} }); });
    const msgs = (out.errors || []).map(e => e.message).join(' | ');
    assert.match(msgs, /unknown scene type (the big integer 1n|a symbol)/, msgs);
  }
});

test('the storyboard checker names a bad value in its messages (the shared describer; no raw TypeError)', () => {
  const s = clone(SB);
  s.camera.view.height = 1n;
  let problems;
  assert.doesNotThrow(() => { problems = validateStoryboard(s); });
  assert.ok(problems.some(p => /camera\.view\.height: must be a number \(you gave the big integer 1n\)/.test(p)), problems.join(' | '));
});

// ---- review round 5: the cut keeps code points; the anchor wording reads well; every scene module; a source scan -------------

test('a cut never splits a surrogate pair: a long text ending in an emoji at the cut is well formed', () => {
  const s = 'x'.repeat(118) + '\u{1F600}';   // the emoji's high surrogate lands on the cut
  const text = M.describeValue(s);
  assert.equal(text.isWellFormed(), true, `well formed: ${JSON.stringify(text)}`);
  assert.ok(text.length <= 124, `cut: ${text.length} characters`);
  assert.ok(text.endsWith('...'), 'the cut is marked');
  const plain = M.describeValue('y'.repeat(300));
  assert.equal(plain.length, 123, '120 characters and the three dots (the quotes are inside the 120)');
});

test('an anchor that JSON cannot write reads well: "anchor (a value that cannot be written as JSON)"', () => {
  assert.throws(() => anchors.resolve({ time: 1n }, SB.words, 'scene "x"'), err => {
    assert.match(err.message, /anchor \(a value that cannot be written as JSON\)/, err.message);
    assert.doesNotMatch(err.message, /anchor a value that cannot/, 'the brackets are there');
    return true;
  });
  assert.throws(() => anchors.resolve({ word: 'no', offset: 1n }, SB.words, 'L'), err => {
    assert.match(err.message, /anchor \(a value that cannot be written as JSON\)/, err.message);
    return true;
  });
});

// Every scene module, with a BigInt, a symbol and a function put in each leaf of its chameleon parameters. Each one must give that
// module's own error (a class whose name ends in Error), never a raw TypeError. The words are the chameleon's and an empty list.
test('every scene module refuses a BigInt, a symbol or a function in any parameter with its own error, never a raw TypeError', () => {
  const { sceneModules } = require('../tools/scene-modules.cjs');
  const leaves = (o, p = '') => {
    if (o === null || typeof o !== 'object') return [p];
    return Object.keys(o).flatMap(k => leaves(o[k], p + (Array.isArray(o) ? `[${k}]` : `.${k}`)));
  };
  const setAt = (o, at, v) => {
    const parts = at.split(/\.|\[|\]/).filter(Boolean);
    let c = o;
    for (let i = 0; i < parts.length - 1; i++) c = c[parts[i]];
    c[parts[parts.length - 1]] = v;
  };
  const BAD = [1n, Symbol('s'), () => 1];
  let probes = 0;
  for (const m of sceneModules()) {
    const sample = sampleFor(m.type);
    for (const lf of leaves(sample.params)) {
      for (const v of BAD) {
        for (const words of [sample.words, []]) {
          const p = clone(sample.params);
          setAt(p, lf.replace(/^\./, ''), v);
          probes++;
          try {
            m.plan(p, words);
          } catch (e) {
            assert.notEqual(e instanceof TypeError, true, `${m.type}${lf} with ${String(v)}: a raw TypeError (${e.message})`);
            assert.match(e.constructor.name, /Error$/, `${m.type}${lf}: its own error class`);
          }
        }
      }
    }
  }
  assert.ok(probes > 2000, `the probes cover every leaf (${probes})`);
});

test('the lattice repro from the review: a BigInt colour gives the lattice error, not a raw TypeError', () => {
  const lattice = require('../template/scenes/lattice.js');
  assert.throws(() => lattice.plan({ track: 'w', colour: 10n, per_side: 2, spacing: 1, grow: 1, links: 1, shake: 1, chameleon: 1 }, []), err => {
    assert.equal(err.constructor.name, 'LatticeError');
    assert.match(err.message, /colour: must be "by_wavelength"[^;]*; you gave the big integer 10n/);
    return true;
  });
});

// A source scan. No file under template/ (except engine/math.js, which defines the describer) may format a value with JSON.stringify,
// outside comments. The tools may use JSON.stringify to write files and to compare them; they may not use it on a line that makes a
// message (an error, a problem, "you gave"). Whitelisted uses are listed with the reason, and each one must still be in the file.
const fs = require('fs');
function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? jsFiles(p) : (e.name.endsWith('.js') || e.name.endsWith('.cjs') ? [p] : []);
  });
}
// The lines of code, without the whole-line comments (a comment that mentions JSON.stringify is not a use).
const codeLines = file => fs.readFileSync(file, 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l));
// What the scan catches. A use of JSON.stringify, in its dotted form or its bracket form JSON['stringify'], outside whole-line comments.
// What it does NOT catch, stated here as a limit: String(x) applied to a received value (String cannot be told from String() of a
// developer's own text without a type analysis). The engine checks each received value's type before it is put in a message (see
// engine/math.js describeValue and the round-6 record, 22.16); the scan does not prove that by itself.
// More limits of the scan (also in report 22.16 and 22.17). It does NOT catch:
//   - an aliased use: `const J = JSON; J.stringify(v)` (the name J is not JSON, so the pattern does not match it);
//   - a tool message split across lines, where the JSON.stringify call is on one line and the message words are on another;
//   - a message whose words are not in MESSAGE below (the pattern lists the words the tools use; a new word would be missed);
//   - a use reached through a helper that is named differently (a function that wraps JSON.stringify is found only where it is called
//     with the JSON.stringify text on the same line).
// It is a guard against the common mistake, not a proof. The probe (further down) is the test that checks behaviour.
const JSON_STRINGIFY = /JSON\s*(?:\.\s*stringify\b|\[\s*['"`]stringify['"`]\s*\])/;
// Words that mark a line as one that makes a message (an error text, a problem, "you gave").
const MESSAGE = /you gave|must |must be|Error\(|throw |fail\(|problem|message/;
const TEMPLATE_WHITELIST = [];   // empty: no use is allowed under template/ (the page's code formats every received value with engine/math.js)
// Tool uses that are allowed to be on a message line. Each entry names the exact line (it must occur once in the file) and the reason.
// Every other JSON.stringify in tools/ is a write or a comparison, and carries no message word, so the scan does not flag it.
const TOOL_WHITELIST = [
  { file: 'tools/render.cjs', line: "throw new Error('worker failed: ' + JSON.stringify(failed));",
    reason: 'the render worker failed; "failed" is the worker\'s own list of internal errors, not a received storyboard value' },
];
test('the scan\'s pattern catches the dotted and the bracket form of JSON.stringify, and nothing else', () => {
  assert.ok(JSON_STRINGIFY.test('x = JSON.stringify(v)'));
  assert.ok(JSON_STRINGIFY.test("x = JSON['stringify'](v)"));
  assert.ok(JSON_STRINGIFY.test('x = JSON[`stringify`](v)'));
  assert.ok(JSON_STRINGIFY.test('x = JSON . stringify (v)'));
  assert.ok(!JSON_STRINGIFY.test('x = JSON.parse(v)'));
  assert.ok(!JSON_STRINGIFY.test('x = MyJSON.stringifyish(v)'));
});
test('no page file under template/ formats a value with JSON.stringify (only engine/math.js describeValue does)', () => {
  const root = path.join(KIT, 'template');
  const offenders = [];
  for (const file of jsFiles(root)) {
    const rel = path.relative(KIT, file).split(path.sep).join('/');
    if (rel === 'template/engine/math.js') continue;
    for (const line of codeLines(file)) if (JSON_STRINGIFY.test(line)) offenders.push(`${rel}: ${line.trim().slice(0, 100)}`);
  }
  assert.deepEqual(offenders, [], 'no JSON.stringify under template/ outside math.js');
  assert.equal(TEMPLATE_WHITELIST.length, 0);
});
test('no tool builds a message with JSON.stringify (the only allowed line is listed by its exact text, with its reason)', () => {
  const offenders = [];
  for (const file of jsFiles(path.join(KIT, 'tools'))) {
    const rel = path.relative(KIT, file).split(path.sep).join('/');
    for (const line of codeLines(file)) {
      if (!JSON_STRINGIFY.test(line) || !MESSAGE.test(line)) continue;
      const allowed = TOOL_WHITELIST.some(w => w.file === rel && line.includes(w.line));
      if (!allowed) offenders.push(`${rel}: ${line.trim().slice(0, 100)}`);
    }
  }
  assert.deepEqual(offenders, []);
  for (const w of TOOL_WHITELIST) {
    const text = fs.readFileSync(path.join(KIT, w.file), 'utf8');
    assert.equal(text.split(w.line).length - 1, 1, `${w.file}: the allowed line occurs exactly once: ${w.line}`);
    assert.ok(w.reason.length > 10, `${w.file}: a reason is written`);
  }
});
test('tracks.js has no local describer any more (it uses the shared engine/math.js describeValue)', () => {
  const src = fs.readFileSync(path.join(KIT, 'template', 'engine', 'tracks.js'), 'utf8');
  assert.ok(!/function describeValue\(/.test(src), 'no local describeValue');
  assert.ok(src.includes('M.describeValue('), 'the shared one is used');
});

// ---- review round 6: every public function that takes a name refuses a value that is not text, with its own error type ---------

// The names and ids a caller could pass that are not text. A null-prototype object and {} and [] make hasOwnProperty throw a TypeError
// if they reach it; a symbol or a function or a BigInt makes a template literal throw. None of them may.
const NAMES = [Symbol('n'), 1n, () => 1, Object.create(null), {}, []];
test('tracks: define, defineAll, value, has and compile refuse or report a name that is not text, never a raw TypeError', () => {
  const tracks = require('../template/engine/tracks.js');
  const reg = tracks;
  const words = SB.words;
  for (const n of NAMES) {
    assert.throws(() => reg.define(n, [{ at: { time: 0 }, v: 1 }]), err => {
      assert.ok(err instanceof reg.TrackError, `define(${typeof n}): a track error`);
      return true;
    });
    assert.equal(reg.has(n), false, `has(${typeof n}) is false, not a throw`);
    assert.throws(() => reg.value(n, 1), err => {
      assert.ok(err instanceof reg.TrackError, `value(${typeof n}): a track error`);
      assert.match(err.message, /^no track named /, err.message);
      return true;
    });
    assert.throws(() => reg.compile(n, [{ at: { time: 0 }, v: 1 }], { words }), err => {
      assert.ok(err instanceof reg.TrackError, `compile(${typeof n}): a track error`);
      return true;
    });
  }
  assert.throws(() => reg.value(Object.create(null), 1), err => {
    assert.match(err.message, /^no track named \{\}/, err.message);
    return true;
  });
});
test('timeline: register and planList refuse a scene type that is not text, with the timeline error, never a raw TypeError', () => {
  const timeline = require('../template/engine/timeline.js');
  for (const n of NAMES) {
    assert.throws(() => timeline.register({ type: n, build() {} }), err => {
      assert.ok(err instanceof timeline.TimelineError, `register(${typeof n}): a timeline error`);
      return true;
    });
    let out;
    assert.doesNotThrow(() => { out = timeline.planList([{ type: n, window: { from: { time: 0 }, to: { time: 1 } } }], { words: SB.words, sets: SB.sets, types: {} }); }, `planList(${typeof n})`);
    assert.ok(out.errors.length >= 1, `planList(${typeof n}) reports the type`);
    assert.doesNotMatch(out.errors.map(e => e.message).join(' '), /TypeError|Cannot convert|Do not know/, 'no raw error text');
  }
});
test('colors: makePalette refuses a name that is not text, with the colour error, never a raw TypeError', () => {
  const colors = require('../template/engine/colors.js');
  for (const n of NAMES) {
    assert.throws(() => colors.makePalette(n, ['#ff0000']), err => {
      assert.ok(err instanceof colors.ColorError, `makePalette(${typeof n}): a colour error`);
      return true;
    });
    assert.throws(() => colors.parseColor(n), err => {
      assert.ok(err instanceof colors.ColorError, `parseColor(${typeof n}): a colour error`);
      return true;
    });
  }
});
test('camera: a set name that is not text is refused with the camera error (the start set and a key set)', () => {
  for (const n of NAMES) {
    const s = { mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: 0 }, set: n, pos: [0, 0, 1], target: [0, 0, 0] },
      segments: [{ shot: 'hold', to: { time: 1 } }] };
    assert.throws(() => camera.plan(s, { words: SB.words, sets: SB.sets }), err => {
      assert.ok(err instanceof camera.CameraError, `start.set ${typeof n}: a camera error`);
      return true;
    });
    const raw = clone(SB.camera); raw.keys[0].set = n;
    assert.throws(() => camera.plan(raw, { words: SB.words, sets: SB.sets }), err => {
      assert.ok(err instanceof camera.CameraError, `keys[0].set ${typeof n}: a camera error`);
      return true;
    });
  }
});
test('the hasOwn helper of engine/math.js: text only; every other value is simply not a name', () => {
  for (const n of NAMES) assert.equal(M.ownName({ a: 1 }, n), false, `ownName(${typeof n})`);
  assert.equal(M.ownName({ a: 1 }, 'a'), true);
  assert.equal(M.ownName(Object.create(null), 'a'), false);
});

// ---- review round 7: one probe over every public entry point that takes a received value -------------------------------------
// Each leaf of each chameleon section (lights, camera, tracks, sets, words, every scene's params, the scenes list, the whole storyboard
// for the checker) is set to each odd value, and the entry point is called. Every outcome must be "no throw", or a thrown error whose
// class name ends in Error and is not a raw TypeError. Not probed, on purpose (stated with the reason):
//   captions.js and chapters.js: page code that runs only after data.js has accepted the storyboard (data.js shows the message box
//     and stops before them), so they never see an unchecked value. Their functions also need a browser style object.
//   data.js: runs at page load on window.STORYBOARD; its check is tools/storyboard.cjs, which the probe covers (validateStoryboard).
//   chameleon.js: makes geometry from fixed numbers; it takes no received storyboard value.
const ODD = [Symbol('odd'), Object.create(null), 10n, () => 1, {}, [], null, undefined];
test('every public entry point that takes a received value gives its own error for an odd value, never a raw TypeError (the probe)', () => {
  const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
  const { sceneModules, typeMap } = require('../tools/scene-modules.cjs');
  const lights = require('../template/engine/lights.js');
  const camera = require('../template/engine/camera.js');
  const tracks = require('../template/engine/tracks.js');
  const timeline = require('../template/engine/timeline.js');
  const anchors = require('../template/engine/anchors.js');
  const colors = require('../template/engine/colors.js');
  const SBP = loadStoryboard(path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json')).data;
  const leavesOf = (o, p = '') => (o === null || typeof o !== 'object' ? [p] :
    Object.keys(o).flatMap(k => leavesOf(o[k], p + (Array.isArray(o) ? `[${k}]` : `.${k}`))));
  const setAt = (o, at, v) => {
    const parts = at.split(/\.|\[|\]/).filter(Boolean);
    let c = o;
    for (let i = 0; i < parts.length - 1; i++) c = c[parts[i]];
    c[parts[parts.length - 1]] = v;
  };
  const found = [];
  let calls = 0;
  const probe = (label, base, run) => {
    for (const lf of leavesOf(base)) {
      for (const v of ODD) {
        const b = clone(base);
        setAt(b, lf.replace(/^\./, ''), v);
        calls++;
        try { run(b); } catch (e) {
          const isRaw = e instanceof TypeError;
          if (isRaw || !/Error$/.test(e.constructor.name)) found.push(`${label}${lf}: ${e.constructor.name}: ${e.message.slice(0, 90)}`);
        }
      }
    }
  };
  probe('lights.plan', SBP.lights, b => lights.plan(b, SBP.words));
  probe('camera.plan', SBP.camera, b => camera.plan(b, { words: SBP.words, sets: SBP.sets, duration: SBP.meta.duration }));
  probe('tracks.plan', SBP.tracks, b => tracks.plan(b, SBP.words));
  probe('sets', SBP.sets, b => camera.plan(SBP.camera, { words: SBP.words, sets: b, duration: SBP.meta.duration }));
  probe('words', SBP.words, b => camera.plan(SBP.camera, { words: b, sets: SBP.sets, duration: SBP.meta.duration }));
  probe('timeline.planList', SBP.scenes, b => timeline.planList(b, { words: SBP.words, sets: SBP.sets, types: typeMap() }));
  for (const m of sceneModules()) {
    const sample = sampleFor(m.type);
    probe(`${m.type}.plan`, sample.params, b => m.plan(b, sample.words));
  }
  probe('storyboard.validate', SBP, b => validateStoryboard(b));
  for (const v of ODD) {
    for (const [name, fn] of [
      ['anchors.resolve', () => anchors.resolve(v, SBP.words, 'L')],
      ['colors.parseColor', () => colors.parseColor(v)],
      ['colors.parseTextColor', () => colors.parseTextColor(v)],
      ['colors.makePalette(name)', () => colors.makePalette(v, ['#ff0000'])],
      ['colors.makePalette(list)', () => colors.makePalette('p', v)],
      ['tracks.value', () => tracks.value(v, 1)],
      ['tracks.has', () => tracks.has(v)],
      ['tracks.compile', () => tracks.compile(v, [{ at: { time: 0 }, v: 1 }], { words: SBP.words })],
      ['tracks.define', () => tracks.define(v, [{ at: { time: 0 }, v: 1 }], { words: SBP.words })],
      ['timeline.register', () => timeline.register(v)],
    ]) {
      calls++;
      try { fn(); } catch (e) {
        if (e instanceof TypeError || !/Error$/.test(e.constructor.name)) found.push(`${name} with ${String(typeof v)}: ${e.constructor.name}: ${e.message.slice(0, 90)}`);
      }
    }
  }
  assert.ok(calls > 40000, `the probe made ${calls} calls`);
  assert.deepEqual(found, [], `no raw error and no non-module error (${found.length} found)`);
});
test('timeline keeps scene types in a null-prototype registry: a type named "__proto__" is an ordinary entry, not a prototype change', () => {
  const timeline = require('../template/engine/timeline.js');
  const before = Object.getPrototypeOf(timeline.types);
  assert.equal(before, null, 'the registry has no prototype');
  timeline.register({ type: '__proto__', build() {} });
  assert.ok(Object.prototype.hasOwnProperty.call(timeline.types, '__proto__'), 'the type is an own entry');
  assert.equal(Object.getPrototypeOf(timeline.types), null, 'the prototype is unchanged');
  assert.throws(() => timeline.register({ type: '__proto__', build() {} }), err => err instanceof timeline.TimelineError);
});

test('package.json runs this file in its test script', () => {
  const pkg = require(path.join(KIT, 'package.json'));
  assert.ok(pkg.scripts.test.includes('tests/describe-value.test.cjs'));
});
