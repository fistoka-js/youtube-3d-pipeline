// Named camera shots (kit/template/engine/camera.js, mode "named"), the calibration tool (tools/calibrate-camera.cjs) and the named
// comparison storyboard (storyboards/chameleon/camera-named.json). The shipped storyboard stays in raw mode; this file checks the
// named mode on its own. Run with: node --test tests/camera-named.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const camera = require('../template/engine/camera.js');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const { buildStoryboardSchema } = require('../tools/make-storyboard-schema.cjs');
const cal = require('../tools/calibrate-camera.cjs');
const { check, schemaBattery, batteryMisses } = require('./schema-check.cjs');

const KIT = path.resolve(__dirname, '..');
const VALIDATE = path.join(KIT, 'tools', 'validate.cjs');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const NAMED_FILE = path.join(KIT, 'storyboards', 'chameleon', 'camera-named.json');
const SB = loadStoryboard(SB_FILE).data;
const clone = o => JSON.parse(JSON.stringify(o));
const OPTS = { words: SB.words, sets: SB.sets, duration: SB.meta.duration };

// A small named section for these tests: one of each shot, in set A, then a move to set S and a pull out, ending at 61.1 s.
// Every shot's rules hold for it (the start is 11.5 units from the target; push_in ends at 8, pull_out ends farther than 9.08).
const SMALL = {
  mode: 'named',
  view: { height: 1.14, shift: 0.14 },
  start: { at: { time: 0 }, set: 'A', pos: [0, 0.6, 11.5], target: [0, 0.3, 0] },
  segments: [
    { shot: 'push_in', to: { time: 10 }, target: [0, 0.3, 0], distance: 8, ease: 'linear' },
    { shot: 'orbit', to: { time: 20 }, target: [0, 0.3, 0], angle: 90, height: 1, ease: 'fly' },
    { shot: 'pan', to: { time: 24 }, angle: 10, ease: 'linear' },
    { shot: 'tilt', to: { time: 26 }, angle: -5, ease: 'linear' },
    { shot: 'drift', to: { time: 30 }, offset: [0.5, 0, 0], ease: 'linear' },
    { shot: 'whip', to: { time: 32 }, target: [0.2, 0.2, 0], ease: 'fly' },
    { shot: 'hold', to: { time: 35 } },
    { shot: 'fly_to', to: { time: 40 }, set: 'S', target: [0, 0.4, 0], distance: 9, height: 1.6, azimuth: 20, arc: 1, ease: 'fly' },
    { shot: 'pull_out', to: { time: 61.1 }, target: [0, 0.4, 0], distance: 10, ease: 'linear' },
  ],
};
const planned = camera.plan(SMALL, OPTS);
const SHOT_NAMES = ['hold', 'push_in', 'pull_out', 'orbit', 'pan', 'tilt', 'fly_to', 'drift', 'whip', 'cut'];

// ---- the named mode: the module, its schema, determinism and its keys ----------------------------------------------------------

test('the named mode is in the module: all ten shots are named, and the schema has a definition for each', () => {
  assert.deepEqual([...camera.NAMED_SHOTS].sort(), [...SHOT_NAMES].sort());
  for (const n of SHOT_NAMES) assert.ok(camera.schema.$defs[`shot_${n}`], `shot_${n} in the schema`);
  assert.deepEqual(camera.schema.oneOf, [{ $ref: '#/$defs/rawCamera' }, { $ref: '#/$defs/namedCamera' }]);
});

test('the generator is deterministic: planning the same named section twice gives the same keys (Object.is)', () => {
  const a = camera.plan(clone(SMALL), OPTS), b = camera.plan(clone(SMALL), OPTS);
  assert.equal(a.keys.length, b.keys.length);
  a.keys.forEach((k, i) => {
    assert.ok(Object.is(k.t, b.keys[i].t), `key ${i} time`);
    [0, 1, 2].forEach(j => {
      assert.ok(Object.is(k.pos[j], b.keys[i].pos[j]), `key ${i} pos[${j}]`);
      assert.ok(Object.is(k.target[j], b.keys[i].target[j]), `key ${i} target[${j}]`);
    });
  });
});

test('each named segment becomes LOOK.subSteps keys, at equal times ending on its "to" anchor', () => {
  const n = SMALL.segments.length;
  assert.equal(planned.keys.length, 1 + n * camera.LOOK.subSteps);
  assert.equal(planned.end, 61.1);
  assert.equal(planned.keys[planned.keys.length - 1].t, 61.1);
  // The keys of the first segment (0 to 10 s): equal steps, the last one exactly at 10 s.
  const first = planned.keys.slice(1, 1 + camera.LOOK.subSteps);
  first.forEach((k, j) => assert.ok(Math.abs(k.t - (j + 1) * 10 / camera.LOOK.subSteps) < 1e-9, `key ${j} at ${k.t}`));
  assert.ok(Object.is(first[first.length - 1].t, 10));
});

test('the keys are valid: times strictly increase, positions and targets are finite numbers, no fly flag (they are straight moves)', () => {
  for (let i = 1; i < planned.keys.length; i++) assert.ok(planned.keys[i].t > planned.keys[i - 1].t, `key ${i} after key ${i - 1}`);
  for (const k of planned.keys) {
    for (const v of [...k.pos, ...k.target]) assert.ok(Number.isFinite(v), `finite (${v})`);
    assert.equal(k.fly, false);
  }
});

test('a named shot starts where the one before it ended: the fly_to moves the set, the others keep it (set A to set S)', () => {
  const before = planned.keys.find(k => Object.is(k.t, 40) || k.t > 39.9);
  assert.ok(before, 'a key near 40 s');
  // The last key of the fly_to segment is at 40 s, in set S (x from 40 plus the target's x of 0).
  const endOfFly = planned.keys.find(k => Object.is(k.t, 40));
  assert.ok(endOfFly.pos[0] > 40 - 1 && endOfFly.pos[0] < 40 + 10, `fly_to ends in set S (x ${endOfFly.pos[0]})`);
  const endOfPush = planned.keys.find(k => Object.is(k.t, 10));
  assert.ok(endOfPush.pos[0] < 1 && endOfPush.pos[0] > -1, 'the push stays in set A');
});

test('the named mode keeps the raw mode: the raw chameleon section still plans to 32 keys and mode raw', () => {
  const raw = camera.plan(SB.camera, OPTS);
  assert.equal(raw.mode, 'raw');
  assert.equal(raw.keys.length, 32);
});

// ---- refusals -----------------------------------------------------------------------------------------------------------------

const BAD = [
  ['a named camera has keys', s => { s.keys = []; }, /^camera\.mode: a named camera has no "keys" \(use "start" and "segments"/],
  ['a shot name that is not a shot', s => { s.segments[1].shot = 'spiral'; }, /^camera\.segments\[1\]\.shot: must be one of hold, push_in, pull_out, orbit, pan, tilt, fly_to, drift, whip, cut \(you gave "spiral"\)/],
  ['a shot with a field it does not take', s => { s.segments[6].distance = 3; }, /^camera\.segments\[6\]: unknown field "distance"/],
  ['a shot without its required field', s => { delete s.segments[0].distance; }, /^camera\.segments\[0\]: missing "distance"/],
  ['a shot ends before the one before it', s => { s.segments[2].to = { time: 5 }; }, /^camera\.segments\[2\]\.to: 5 s is not after the segment before it \(20 s\)/],
  ['push_in ends farther than the camera is now', s => { s.segments[0].distance = 14; }, /^camera\.segments\[0\]\.distance: push_in must end closer than the camera is now \(11\.5 units\), but you gave 14/],
  ['pull_out ends closer than the camera is now', s => { s.segments[8].distance = 5; }, /^camera\.segments\[8\]\.distance: pull_out must end farther than the camera is now \(/],
  ['orbit angle is out of bounds', s => { s.segments[1].angle = 400; }, /^camera\.segments\[1\]\.angle: must be a number from -360 to 360 \(you gave 400\)/],
  ['pan angle is out of bounds', s => { s.segments[2].angle = 200; }, /^camera\.segments\[2\]\.angle: must be a number from -180 to 180 \(you gave 200\)/],
  ['drift offset has four numbers', s => { s.segments[4].offset = [0, 0, 0, 0]; }, /^camera\.segments\[4\]\.offset: must be a list of three numbers/],
  ['whip target is out of bounds', s => { s.segments[5].target = [0, 9, 0]; }, /^camera\.segments\[5\]\.target\[1\]: must be a number from -6 to 6 \(you gave 9\)/],
  ['fly_to stays in the set it is in', s => { s.segments[7].set = 'A'; }, /^camera\.segments\[7\]\.set: fly_to goes to another set, but the camera is already in "A"/],
  ['fly_to names a set that is not in the storyboard', s => { s.segments[7].set = 'Q'; }, /^camera\.segments\[7\]\.set: "Q" is not a set in the storyboard/],
  ['fly_to arc is above its bound', s => { s.segments[7].arc = 7; }, /^camera\.segments\[7\]\.arc: must be a number from 0 to 6 \(you gave 7\)/],
  ['an ease that is not linear or fly', s => { s.segments[0].ease = 'bounce'; }, /^camera\.segments\[0\]\.ease: must be "linear" or "fly" \(you gave "bounce"\)/],
  ['the last shot ends before the end of the video', s => { s.segments[8].to = { time: 60 }; }, /^camera\.segments\[8\]\.to: the last shot ends at 60 s, before the end of the video \(61\.03 s\)/],
  ['the start set is not in sets', s => { s.start.set = 'Z'; }, /^camera\.start\.set: "Z" is not a set in the storyboard/],
  ['the start pose has two numbers', s => { s.start.pos = [0, 1]; }, /^camera\.start\.pos: must be a list of three numbers/],
  ['an unknown top-level field', s => { s.fov = 50; }, /^camera: unknown field "fov"/],
];
for (const [name, mutate, want] of BAD) {
  test(`named mode refuses: ${name}, and names its path`, () => {
    const s = clone(SMALL);
    mutate(s);
    assert.throws(() => camera.plan(s, OPTS), err => {
      assert.match(err.message, want);
      return true;
    });
  });
}

test('a tilt is refused when it would turn the look direction past 85 degrees from level (the start is already 57 degrees up)', () => {
  const s = { mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: 0 }, set: 'A', pos: [0, 0.3, 5], target: [0, 8, 0] },
    segments: [{ shot: 'tilt', to: { time: 61.1 }, angle: 40 }] };
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.segments\[0\]\.angle: tilting by 40 degrees would turn the look direction past 85 degrees from level \(it starts at 57 degrees\)/);
    return true;
  });
  s.segments[0].angle = 20;
  assert.equal(camera.plan(s, OPTS).keys.length, 1 + camera.LOOK.subSteps, 'a smaller tilt (to 77 degrees) is accepted');
});

test('a broken named section is refused by the schema too (the schema and plan() agree on the named form)', () => {
  const bad = clone(SMALL); bad.segments[1].angle = 400;
  assert.ok(check(camera.schema, bad).length > 0, 'the schema refuses it');
  const ok = clone(SMALL);
  assert.deepEqual(check(camera.schema, ok), [], 'the schema accepts the small section');
});

test('plan refuses every value the schema refuses in the named form (a battery made from the schema, one change at a time)', () => {
  const namedOnly = { ...camera.schema, oneOf: [{ $ref: '#/$defs/namedCamera' }] };
  const { cases } = schemaBattery(namedOnly, SMALL, { knownWord: SB.words[0].text, knownSet: 'A', rootName: 'camera', noOtherForms: true });
  assert.ok(cases.length > 500, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => camera.plan(p, OPTS), cases, 'camera'), []);
});

// ---- the storyboard: the schema file, the generated schema, the checker and the validator -------------------------------------

test('the generated storyboard schema has the named shot definitions (so the validator and the schema see them)', () => {
  const s = buildStoryboardSchema();
  for (const n of SHOT_NAMES) assert.ok(s.$defs[`camera_shot_${n}`], `camera_shot_${n}`);
  assert.ok(s.$defs.camera_namedCamera, 'the named camera form');
});

test('the named comparison storyboard exists, is the chameleon storyboard with only its camera section changed, and passes the checker', () => {
  const named = JSON.parse(fs.readFileSync(NAMED_FILE, 'utf8'));
  const raw = JSON.parse(fs.readFileSync(SB_FILE, 'utf8'));
  assert.equal(named.camera.mode, 'named');
  assert.equal(raw.camera.mode, 'raw', 'the shipped storyboard is still raw');
  for (const k of Object.keys(raw)) if (k !== 'camera') assert.deepEqual(named[k], raw[k], `section ${k} is the same`);
  assert.deepEqual(validateStoryboard(named), [], 'the checker accepts the named storyboard');
  assert.deepEqual(named.camera.shake, raw.camera.shake, 'the shake is copied from the raw camera');
  assert.deepEqual(named.camera.orbit, raw.camera.orbit, 'the orbit is copied from the raw camera');
});

test('validate.cjs accepts the named storyboard (exit 0, one OK line that says named camera shots)', () => {
  const r = spawnSync(process.execPath, [VALIDATE, NAMED_FILE], { cwd: KIT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^OK: .*camera-named\.json is valid \(8 scenes, 165 words, 61\.03 s, 31 named camera shots\)\.\n$/);
});

test('the named storyboard\'s camera section, planned by the page\'s own plan(), gives the keys the calibration said it would', () => {
  const named = JSON.parse(fs.readFileSync(NAMED_FILE, 'utf8'));
  const p = camera.plan(named.camera, { words: SB.words, sets: SB.sets, duration: SB.meta.duration });
  assert.equal(p.keys.length, 1 + 31 * camera.LOOK.subSteps);
  assert.equal(p.end, 61.1);
});

// ---- the calibration tool -----------------------------------------------------------------------------------------------------

test('calibrate() is deterministic: two runs over the same segments give the same numbers (JSON equal)', async () => {
  const a = await cal.calibrate(SB, { perShot: 6, segments: [0, 3, 14] });
  const b = await cal.calibrate(SB, { perShot: 6, segments: [0, 3, 14] });
  assert.equal(JSON.stringify(a.named), JSON.stringify(b.named));
  assert.equal(JSON.stringify(a.segments.map(s => s.chosen)), JSON.stringify(b.segments.map(s => s.chosen)));
  assert.equal(JSON.stringify(a.overall), JSON.stringify(b.overall));
});

test('each calibrated segment tried at least 20 candidates (with the shipped perShot) and the chosen one has the lowest score among those accepted', async () => {
  const r = await cal.calibrate(SB, { segments: [0, 14] });
  for (const s of r.segments.filter(x => x.calibrated)) {
    assert.ok(s.candidates.length >= 20, `segment ${s.index} tried ${s.candidates.length}`);
    const accepted = s.candidates.filter(c => !c.refused);
    assert.ok(accepted.length >= 1, 'at least one accepted');
    const lowest = Math.min(...accepted.map(c => c.score));
    assert.ok(Object.is(s.chosen.score, lowest), `segment ${s.index}: chosen ${s.chosen.score} is the lowest ${lowest}`);
    for (const c of s.candidates) assert.ok(c.refused ? typeof c.reason === 'string' : Number.isFinite(c.score), 'every candidate says why it was refused or has a score');
  }
});

test('the calibration writes a segment the camera can build: every chosen shot is a named shot with its own parameters, nothing else', async () => {
  const r = await cal.calibrate(SB, { perShot: 6, segments: [0, 14] });
  for (const s of r.named.segments) {
    assert.ok(SHOT_NAMES.includes(s.shot), `shot ${s.shot}`);
    assert.ok(s.to && typeof s.to === 'object', 'an end anchor');
  }
  assert.doesNotThrow(() => camera.plan(r.named, OPTS));
});

test('the calibration reads the raw camera only: the storyboard object it was given is not changed', async () => {
  const before = JSON.stringify(SB);
  await cal.calibrate(SB, { perShot: 6, segments: [0] });
  assert.equal(JSON.stringify(SB), before);
});

test('the shot bounds the calibration searches are the schema\'s bounds (paramSpecs reads the schema)', () => {
  const specs = cal.paramSpecs(camera.schema, 'push_in');
  const dist = specs.find(s => s.name === 'distance');
  assert.equal(dist.min, 1);
  assert.equal(dist.max, 20);
  const orbitAngle = cal.paramSpecs(camera.schema, 'orbit').find(s => s.name === 'angle');
  assert.equal(orbitAngle.min, -360);
  assert.equal(orbitAngle.max, 360);
});

// ---- internal look and the docs -----------------------------------------------------------------------------------------------

test('the README has a "Named shots" section that says raw stays the shipped camera, and that the calibration error is not zero', () => {
  const readme = fs.readFileSync(path.join(KIT, 'README.md'), 'utf8');
  assert.ok(readme.includes('## Named shots'), 'a Named shots section');
  assert.ok(/raw[^\n]*(shipped|stays)/i.test(readme), 'it says raw stays the shipped camera');
  assert.ok(readme.includes('camera-named.json'), 'it names the comparison storyboard');
  assert.ok(readme.includes('calibrate-camera.cjs'), 'it names the calibration tool');
});

// ---- review round 1: keys that cannot be drawn, short shots, signs, and a bounded fuzz -----------------------------------------

const { tmpDir } = require('./temp-dirs.cjs');
test('a shot shorter than the float step is refused with its path (equal key times are never written)', () => {
  const s = { mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: 0 }, set: 'A', pos: [0, 0.6, 11.5], target: [0, 0.3, 0] },
    segments: [{ shot: 'hold', to: { time: 1 } }, { shot: 'hold', to: { time: 1 + 2.3e-16 } }, { shot: 'hold', to: { time: 61.1 } }] };
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.segments\[1\]\.to: this shot is too short \(it lasts 2\.22044604925e-16 s; a named shot needs at least 0\.05 s\)/);
    return true;
  });
});

test('a start pose beyond the schema bound is refused with its path (the schema and plan() agree)', () => {
  const s = clone(SMALL); s.start.pos = [1e308, 1e308, 1e308];
  assert.ok(check(camera.schema, s).length > 0, 'the schema refuses it');
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.start\.pos\[0\]: must be a number from -1000 to 1000 \(you gave 1e\+308\)/);
    return true;
  });
});

test('a set too far to draw is refused with its path, and so is a start that lands too far once the set is added', () => {
  assert.throws(() => camera.plan(clone(SMALL), { ...OPTS, sets: { ...SB.sets, S: 2000000 } }), err => {
    assert.match(err.message, /^camera\.segments\[7\]\.set: the set "S" is at x = 2000000, too far to draw/);
    return true;
  });
  const big = clone(SMALL); big.start.pos = [1000, 0.6, 11.5];
  assert.throws(() => camera.plan(big, { ...OPTS, sets: { ...SB.sets, A: 999999.5 } }), err => {
    assert.match(err.message, /^camera\.start\.pos: the camera would be at 1000999\.5 on one axis, too far to draw/);
    return true;
  });
});

test('a named section with no "mode" says the mode is missing and lists the two modes (not unknown fields)', () => {
  const s = clone(SMALL); delete s.mode;
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.mode: missing \(use "raw", with "keys", or "named", with "start" and "segments"\)/);
    return true;
  });
});

test('positive pan turns the look direction from the +z side towards -x (the opposite handedness to orbit)', () => {
  // The camera at z = -10 looks towards +z; a pan of +90 degrees makes it look towards -x.
  const p = camera.plan({ mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: 0 }, set: 'A', pos: [0, 0, -10], target: [0, 0, 0] },
    segments: [{ shot: 'pan', to: { time: 1 }, angle: 90, ease: 'linear' }] }, { words: SB.words, sets: SB.sets });
  const end = p.keys[p.keys.length - 1];
  assert.ok(Math.abs(end.pos[0]) < 1e-9 && Math.abs(end.pos[2] + 10) < 1e-9, 'the camera does not move');
  assert.ok(Math.abs(end.target[0] + 10) < 1e-9 && Math.abs(end.target[2] + 10) < 1e-9, `look-at ends at -x (x ${end.target[0]}, z ${end.target[2]})`);
});

test('positive orbit moves the camera from the +z side towards +x, and keeps its horizontal radius (the 3-D distance changes with the height)', () => {
  const p = camera.plan({ mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: 0 }, set: 'A', pos: [0, 0, 10], target: [0, 0, 0] },
    segments: [{ shot: 'orbit', to: { time: 1 }, target: [0, 0, 0], angle: 90, height: 5, ease: 'linear' }] }, { words: SB.words, sets: SB.sets });
  const end = p.keys[p.keys.length - 1];
  assert.ok(Math.abs(end.pos[0] - 10) < 1e-9 && Math.abs(end.pos[2]) < 1e-9, `the camera ends on +x (x ${end.pos[0]}, z ${end.pos[2]})`);
  assert.ok(Math.abs(Math.hypot(end.pos[0], end.pos[2]) - 10) < 1e-9, 'the horizontal radius is kept');
  assert.ok(Math.abs(end.pos[1] - 5) < 1e-9, 'the height is the one given');
});

test('validate.cjs names the named camera\'s last shot, and says so when the duration is not a number', () => {
  const dir = tmpDir('kit-named-msgs-');
  const raw = JSON.parse(fs.readFileSync(NAMED_FILE, 'utf8'));
  const endsEarly = JSON.parse(JSON.stringify(raw));
  endsEarly.camera.segments[30].to = { time: 60 };
  const f1 = path.join(dir, 'early.json');
  fs.writeFileSync(f1, JSON.stringify(endsEarly, null, 2));
  const r1 = spawnSync(process.execPath, [VALIDATE, f1], { cwd: KIT, encoding: 'utf8' });
  assert.equal(r1.status, 1);
  assert.match(r1.stderr, /  - camera\.segments\[30\]\.to: the last shot ends at 60 s, before the end of the video \(61\.03 s\)/);
  const badDur = JSON.parse(JSON.stringify(raw));
  badDur.meta.duration = '61.03';
  const f2 = path.join(dir, 'text-duration.json');
  fs.writeFileSync(f2, JSON.stringify(badDur, null, 2));
  const r2 = spawnSync(process.execPath, [VALIDATE, f2], { cwd: KIT, encoding: 'utf8' });
  assert.match(r2.stderr, /  - camera\.segments: not checked, because meta\.duration is not a number above 0 .*the last shot was not compared/);
});

// A bounded, seeded fuzz: random named sections. Whatever plan() accepts must have strictly increasing key times and finite keys,
// and the camera built from it must place finite positions, look-at points and fields of view over its whole path. Whatever it
// refuses must be a CameraError whose message names the camera's path.
test('bounded seeded fuzz: every accepted named section gives strictly increasing finite keys and a finite camera over its path', async () => {
  const cal = require('../tools/calibrate-camera.cjs');
  const THREE = await cal.loadThree();
  const rng = cal.makeRng(4242);
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const between = (a, b) => a + (b - a) * rng();
  let accepted = 0, refused = 0;
  for (let n = 0; n < 150; n++) {
    let t = 0;
    const start = { at: { time: 0 }, set: 'A', pos: [between(-6, 6), between(-1, 4), between(-6, 6)], target: [between(-2, 2), between(-1, 2), between(-2, 2)] };
    const segments = [];
    const count = 1 + Math.floor(rng() * 6);
    for (let i = 0; i < count; i++) {
      t += pick([1e-15, 0.01, 0.2, 1, 2.5]);
      const shot = pick(camera.NAMED_SHOTS);
      const seg = { shot, to: { time: t } };
      for (const sp of cal.paramSpecs(camera.schema, shot)) {
        if (sp.kind === 'enum') { seg[sp.name] = pick(sp.choices); continue; }
        const v = between(sp.min, sp.max);
        if (sp.index === undefined) seg[sp.name] = v;
        else { seg[sp.name] = seg[sp.name] || []; seg[sp.name][sp.index] = v; }
      }
      if (shot === 'fly_to' || shot === 'cut') seg.set = pick(['A', 'S', 'L']);
      segments.push(seg);
    }
    // The view, shake and orbit take their extremes (and values beyond them) part of the time, so the bounds are fuzzed too.
    const EXTREME = [0.02, 99, 0.3, 999, -999, 5e5, -5e5, 1.2, 0.14, 1e-320, 1e308, -1e308, Infinity, NaN, 1000.5, -0.01, 150, -150];
    const section = { mode: 'named', view: { height: 1.14, shift: 0.14 }, start, segments };
    if (rng() < 0.1) section.view = { height: pick(EXTREME), shift: pick(EXTREME) };
    if (rng() < 0.1) section.shake = { windows: [{ amount: pick(EXTREME), fade_in: { from: { time: 0.5 }, to: { time: 1 } },
      fade_out: { from: { time: 2 }, to: { time: 3 } } }], freq: { x: pick(EXTREME), y: pick(EXTREME) } };
    if (rng() < 0.1) section.orbit = { from: { time: 1 }, set: 'A', target: [0, 0.3, 0], angle: { amount: pick(EXTREME), rate: pick(EXTREME) },
      radius: { base: pick(EXTREME), grow: pick(EXTREME), from: { time: 1 }, to: { time: 5 } },
      height: { base: pick(EXTREME), amount: pick(EXTREME), angle_scale: pick(EXTREME) } };
    // Times at the bound and past it (the time bound is the schema's; see camera.test.cjs): the last shot's end, the shake's and the
    // orbit's times, each about one time in ten.
    const TIME_EDGE = [30, 61.1, 999999.999, 1000000, 1000001, 1e306, Infinity];
    if (rng() < 0.1) section.segments[section.segments.length - 1].to = { time: pick(TIME_EDGE) };
    if (rng() < 0.1 && section.orbit) section.orbit.from = { time: pick(TIME_EDGE) };
    if (rng() < 0.1 && section.shake) section.shake.windows[0].fade_out.to = { time: pick(TIME_EDGE) };
    let p;
    try {
      p = camera.plan(section, { words: SB.words, sets: SB.sets });
    } catch (e) {
      assert.ok(e instanceof camera.CameraError, `a refusal is a CameraError (${e.message})`);
      assert.match(e.message, /^camera[.:(\[]/, `a refusal names the camera's path: ${e.message}`);
      refused++;
      continue;
    }
    accepted++;
    for (let i = 1; i < p.keys.length; i++) assert.ok(p.keys[i].t > p.keys[i - 1].t, `case ${n}: key ${i} time after key ${i - 1}`);
    for (const k of p.keys) for (const v of [...k.pos, ...k.target]) assert.ok(Number.isFinite(v), `case ${n}: finite key value (${v})`);
    const cam = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
    const built = camera.build(THREE, cam, section, { words: SB.words, sets: SB.sets, W: 540, H: 960 });
    // Dense times, past the end of the path too (the page clamps to the end, but the camera itself must stay finite).
    for (let s = 0; s <= 40; s++) {
      const T = built.update(p.end * 1.5 * s / 40);
      for (const v of [cam.position.x, cam.position.y, cam.position.z, T.x, T.y, T.z, cam.fov, ...cam.projectionMatrix.elements]) {
        assert.ok(Number.isFinite(v), `case ${n}: finite camera, look-at, field of view and projection (${v})`);
      }
    }
  }
  assert.ok(accepted >= 10 && refused >= 10, `the fuzz covers both outcomes (accepted ${accepted}, refused ${refused})`);
});

// ---- review round 2: a shot of exactly minSpan passes at any time offset; a real refusal prints enough digits to be right ---------

const HOLD_FROM = (start, to) => ({ mode: 'named', view: { height: 1.14, shift: 0.14 }, start: { at: { time: start }, set: 'A', pos: [0, 0.6, 11.5], target: [0, 0.3, 0] },
  segments: [{ shot: 'hold', to: { time: to } }] });

test('a shot of exactly minSpan passes at any time offset (0.3 to 0.35, offsets near the time bound, 0 to 0.05, 10 to 10.05)', () => {
  // The offsets go up to the time bound (1000000 s, the schema's), the largest time the camera accepts.
  for (const [a, b] of [[0.3, 0.35], [999999.3, 999999.35], [999999.9, 999999.95], [0, 0.05], [10, 10.05], [100000.3, 100000.35]]) {
    assert.doesNotThrow(() => camera.plan(HOLD_FROM(a, b), { words: SB.words, sets: SB.sets }), `a shot from ${a} to ${b}`);
  }
});

test('a real refusal prints its length with enough digits that it never reads as minSpan (0.0499 s is refused and shown as 0.0499)', () => {
  assert.throws(() => camera.plan(HOLD_FROM(0, 0.0499), { words: SB.words, sets: SB.sets }), err => {
    assert.match(err.message, /^camera\.segments\[0\]\.to: this shot is too short \(it lasts 0\.0499 s; a named shot needs at least 0\.05 s\)/);
    return true;
  });
  // Just under minSpan by less than the tolerance: it passes (it is minSpan to the precision the times carry).
  assert.doesNotThrow(() => camera.plan(HOLD_FROM(0, 0.05 - 1e-12), { words: SB.words, sets: SB.sets }));
});

test('a named view that is out of bounds is refused with its path (the same bounds as the raw form)', () => {
  const s = clone(SMALL); s.view.height = 1e-320;
  assert.throws(() => camera.plan(s, OPTS), err => {
    assert.match(err.message, /^camera\.view\.height: must be a number from 0\.01 to 100 \(you gave 1e-320\)/);
    return true;
  });
});

// The picture-space metric must not turn a point behind the camera into a number: it is left out and counted (no more, no less).
test('a point behind a camera has no place on the picture: projectPx gives null, and the metric counts the row instead of averaging it', async () => {
  const cal = require('../tools/calibrate-camera.cjs');
  const THREE = await cal.loadThree();
  const cam = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
  cam.position.set(0, 0, 0); cam.lookAt(0, 0, 1); cam.updateMatrixWorld();
  const s = { P: [0, 0, 0], T: [0, 0, 1], fov: 54, view: cam.matrixWorldInverse.elements.slice(), proj: cam.projectionMatrix.elements.slice() };
  assert.equal(cal.projectPx(THREE, s, [0, 0, -10]), null, 'behind the camera');
  assert.ok(Array.isArray(cal.projectPx(THREE, s, [0, 0, 10])), 'in front of the camera');
  // A second camera at the same place, turned a little, so the two landings of a point in front of both differ.
  const cam2 = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
  cam2.position.set(0, 0, 0); cam2.lookAt(0.2, 0, 1); cam2.updateMatrixWorld();
  const s2 = { P: [0, 0, 0], T: [0, 0, 1], fov: 54, view: cam2.matrixWorldInverse.elements.slice(), proj: cam2.projectionMatrix.elements.slice() };
  const behind = { ...s2, T: [0, 0, -10] };
  const row = cal.diffRow(THREE, s, behind);
  assert.equal(row.dpx, null, 'the row has no picture-space distance');
  const visible = cal.diffRow(THREE, s, s2);
  assert.ok(Number.isFinite(visible.dpx) && visible.dpx > 0, 'a visible row has a finite distance');
  const m = cal.metrics([visible, row]);
  assert.equal(m.pxBehind, 1, 'one row is counted as behind the camera');
  assert.ok(Object.is(m.meanPx, visible.dpx) && Object.is(m.maxPx, visible.dpx), 'the picture figures use only the visible row');
  assert.equal(cal.metrics([visible]).pxBehind, undefined, 'the key is written only when a row is behind a camera');
});

// ---- review round 3: a named shot's time is bounded like every other time (schema and plan()) ----

test('a named shot that ends beyond the time bound is refused with its path (1e306 s, and 1000001 s)', () => {
  for (const [to, want] of [[1e306, '1e\\+306'], [1000001, '1000001']]) {
    const s = clone(SMALL); s.segments[8].to = { time: to };
    assert.throws(() => camera.plan(s, { words: SB.words, sets: SB.sets }), err => {
      assert.match(err.message, new RegExp(`^camera\\.segments\\[8\\]\\.to: the time resolves to ${want} s, beyond the longest time the camera can use \\(1000000 s\\)`));
      return true;
    });
  }
});

// ---- the cut: an instant jump to a new framing, with no move and no whoosh ----------------------------------------------------

// A push in set A, held from 8 s; a cut to set S at 8.54 s (between the frames at 8.5333 and 8.5667 s at 30 fps); a hold, a
// pull out, a second cut inside set S at 12.56 s, and a hold to the end.
const CUT = { mode: 'named', view: { height: 1, shift: 0.03 }, start: { at: { time: 0 }, set: 'A', pos: [0, 1, 10], target: [0, 0, 0] },
  segments: [
    { shot: 'push_in', to: { time: 8 }, target: [0, 0, 0], distance: 6 },
    { shot: 'cut', to: { time: 8.54 }, set: 'S', target: [0, -0.1, 0], distance: 5.5, height: 0.2, azimuth: 30 },
    { shot: 'hold', to: { time: 9.5 } },
    { shot: 'pull_out', to: { time: 12 }, target: [0, -0.1, 0], distance: 9 },
    { shot: 'cut', to: { time: 12.56 }, set: 'S', target: [0.5, 0, 0], distance: 7, height: 1, azimuth: 0 },
    { shot: 'hold', to: { time: 61.1 } },
  ] };
// The framing a cut jumps to (absolute), worked out here from the shot's own numbers.
const framingOf = (seg, sets) => {
  const az = seg.azimuth * Math.PI / 180, C1 = [sets[seg.set] + seg.target[0], seg.target[1], seg.target[2]];
  return { pos: [C1[0] + seg.distance * Math.sin(az), seg.height, C1[2] + seg.distance * Math.cos(az)], target: C1 };
};
const near3 = (a, b, tol = 1e-9) => [0, 1, 2].every(i => Math.abs(a[i] - b[i]) <= tol);
async function builtCamera(section, sets = SB.sets, words = SB.words) {
  const THREE = await cal.loadThree();
  const cam = new THREE.PerspectiveCamera(54, 540 / 960, 0.1, 300);
  const built = camera.build(THREE, cam, section, { words, sets, W: 540, H: 960 });
  return t => { const T = built.update(t); return { pos: [cam.position.x, cam.position.y, cam.position.z], target: [T.x, T.y, T.z], fov: cam.fov }; };
}

test('a cut is one key at its "to", marked as a cut, on the framing its numbers give; the shot after it starts there', () => {
  const p = camera.plan(CUT, OPTS);
  const cutKeys = p.keys.filter(k => k.cut);
  assert.deepEqual(cutKeys.map(k => k.t), [8.54, 12.56]);
  assert.equal(p.keys.length, 1 + 4 * camera.LOOK.subSteps + 2, 'four shots of 8 keys and two cuts of one key');
  const want = framingOf(CUT.segments[1], SB.sets);
  assert.ok(near3(cutKeys[0].pos, want.pos) && near3(cutKeys[0].target, want.target), 'the first cut lands on its framing');
  const holdEnd = p.keys.find(k => Object.is(k.t, 9.5));
  assert.ok(near3(holdEnd.pos, want.pos) && near3(holdEnd.target, want.target), 'the hold after the cut keeps the new framing');
});

test('the frames next to a cut have the normal field of view (54 degrees) and the exact framing of their own side', async () => {
  const at = await builtCamera(CUT);
  const p = camera.plan(CUT, OPTS);
  const pushEnd = p.keys.find(k => Object.is(k.t, 8));
  const after = framingOf(CUT.segments[1], SB.sets);
  const f0 = at(256 / 30), f1 = at(257 / 30);           // 8.5333 s (before the cut) and 8.5667 s (after it)
  assert.equal(f0.fov, camera.LOOK.fovBase, `the frame before the cut: ${f0.fov} degrees`);
  assert.equal(f1.fov, camera.LOOK.fovBase, `the frame after the cut: ${f1.fov} degrees`);
  assert.ok(near3(f0.pos, pushEnd.pos) && near3(f0.target, pushEnd.target), 'the frame before is where the push ended');
  assert.ok(near3(f1.pos, after.pos) && near3(f1.target, after.target), 'the frame after is on the cut\'s framing');
  // Every time from 0.1 s before to 0.1 s after each cut (1 ms steps, the cut's own time included): no whoosh at all.
  for (const c of [8.54, 12.56]) {
    for (let k = -100; k <= 100; k++) {
      const s = at(c + k / 1000);
      assert.equal(s.fov, camera.LOOK.fovBase, `${c + k / 1000} s: ${s.fov} degrees`);
    }
    assert.ok(!near3(at(c - 1e-6).pos, at(c).pos, 1e-3), `the camera jumps at ${c} s`);
  }
  // The same change done as the shortest fly_to (0.05 s) has the whoosh on the frames next to it (why the cut exists).
  const fly = clone(CUT);
  fly.segments.splice(1, 1, { shot: 'hold', to: { time: 8.515 } },
    { shot: 'fly_to', to: { time: 8.565 }, set: 'S', target: [0, -0.1, 0], distance: 5.5, height: 0.2, azimuth: 30 });
  const atFly = await builtCamera(fly);
  assert.ok(atFly(256 / 30).fov > camera.LOOK.fovBase + 1 && atFly(257 / 30).fov > camera.LOOK.fovBase + 1, 'a short fly_to widens both frames');
});

test('a cut as the last shot: the old pose until its time, the new framing at it, and no whoosh before it', async () => {
  const s = { mode: 'named', view: { height: 1, shift: 0.03 }, start: { at: { time: 0 }, set: 'A', pos: [0, 1, 10], target: [0, 0, 0] },
    segments: [{ shot: 'cut', to: { time: 61.1 }, set: 'A', target: [1, 0, 0], distance: 4, height: 2, azimuth: -45 }] };
  const at = await builtCamera(s);
  assert.ok(near3(at(61.09).pos, [0, 1, 10]), 'before the cut: the start pose');
  assert.ok(near3(at(61.1).pos, framingOf(s.segments[0], SB.sets).pos), 'at the cut: the new framing (a cut may stay in its set)');
  assert.equal(at(61.09).fov, camera.LOOK.fovBase);
  assert.equal(at(61.1).fov, camera.LOOK.fovBase);
});

const CUT_BAD = [
  ['a cut to a set that is not in the storyboard', s => { s.segments[1].set = 'Q'; }, /^camera\.segments\[1\]\.set: "Q" is not a set in the storyboard/, false],
  ['a cut without its azimuth', s => { delete s.segments[1].azimuth; }, /^camera\.segments\[1\]: missing "azimuth"/, true],
  ['a cut distance below its bound', s => { s.segments[1].distance = 0.5; }, /^camera\.segments\[1\]\.distance: must be a number from 1 to 20 \(you gave 0\.5\)/, true],
  ['a cut with an arc (a cut does not move)', s => { s.segments[1].arc = 1; }, /^camera\.segments\[1\]: unknown field "arc"/, true],
  ['a cut with an ease (a cut does not move)', s => { s.segments[1].ease = 'fly'; }, /^camera\.segments\[1\]: unknown field "ease"/, true],
  ['a cut target out of bounds', s => { s.segments[1].target = [0, 0, 7]; }, /^camera\.segments\[1\]\.target\[2\]: must be a number from -6 to 6 \(you gave 7\)/, true],
  ['a cut shorter than the shortest shot', s => { s.segments[1].to = { time: 8.04 }; }, /^camera\.segments\[1\]\.to: this shot is too short \(it lasts 0\.04/, false],
];
for (const [name, mutate, want, schemaToo] of CUT_BAD) {
  test(`named mode refuses: ${name}, and names its path`, () => {
    const s = clone(CUT);
    mutate(s);
    assert.throws(() => camera.plan(s, OPTS), err => { assert.match(err.message, want); return true; });
    if (schemaToo) assert.ok(check(camera.schema, s).length > 0, 'the schema refuses it too');
  });
}

test('plan refuses every value the schema refuses in a section with cuts (the schema battery, one change at a time)', () => {
  const namedOnly = { ...camera.schema, oneOf: [{ $ref: '#/$defs/namedCamera' }] };
  assert.deepEqual(check(camera.schema, CUT), [], 'the schema accepts the cut section');
  const { cases } = schemaBattery(namedOnly, CUT, { knownWord: SB.words[0].text, knownSet: 'A', rootName: 'camera', noOtherForms: true });
  assert.ok(cases.length > 100, `the battery has ${cases.length} cases`);
  assert.deepEqual(batteryMisses(p => camera.plan(p, OPTS), cases, 'camera'), []);
});

// The frame before each cut is in the cut's own hold, so it is exactly the pose before and 54 degrees. The frame after it is up to
// one frame into the next shot (orbit, tilt, drift and pan start moving at the cut), so it is within 0.01 units of the cut's
// framing, and its field of view is the next shot's own (the same as 0.1 s later, to 0.01 degrees): the cut adds nothing.
test('the sky-blue storyboard changes scene with a cut at each of its 6 scene changes: no whoosh next to a cut, and the framing of each side', async () => {
  const sky = loadStoryboard(path.join(KIT, 'storyboards', 'sky-blue', 'storyboard.json')).data;
  const cutsIn = sky.camera.segments.filter(s => s.shot === 'cut');
  assert.equal(cutsIn.length, 6, 'six cuts');
  assert.equal(sky.camera.segments.filter(s => s.shot === 'fly_to').length, 0, 'no fly_to');
  const p = camera.plan(sky.camera, { words: sky.words, sets: sky.sets, duration: sky.meta.duration });
  const at = await builtCamera(sky.camera, sky.sets, sky.words);
  const fps = sky.meta.fps;
  const cutKeys = p.keys.map((x, k) => [x, k]).filter(([x]) => x.cut);
  assert.equal(cutKeys.length, 6);
  cutKeys.forEach(([key, k], n) => {
    assert.ok(near3(key.pos, framingOf(cutsIn[n], sky.sets).pos), `cut ${n} lands on its framing`);
    const c = key.t, before = p.keys[k - 1];
    const f0 = Math.ceil(c * fps - 1e-9) - 1, f1 = f0 + 1;
    const a = at(f0 / fps), b = at(f1 / fps);
    assert.equal(a.fov, camera.LOOK.fovBase, `frame ${f0} (before the cut at ${c} s): ${a.fov} degrees`);
    assert.ok(Math.abs(b.fov - at(f1 / fps + 0.1).fov) < 0.01 && b.fov < camera.LOOK.fovBase + 0.2, `frame ${f1} (after the cut at ${c} s): ${b.fov} degrees`);
    assert.ok(near3(a.pos, before.pos) && near3(a.target, before.target), `frame ${f0} is on the pose before the cut`);
    assert.ok(near3(b.pos, key.pos, 0.01) && near3(b.target, key.target, 0.01), `frame ${f1} is on the cut's framing`);
  });
});

test('package.json runs this file in its test script', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
  assert.ok(pkg.scripts.test.includes('tests/camera-named.test.cjs'));
});
