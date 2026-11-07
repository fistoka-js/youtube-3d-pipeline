// The storyboard validator (tools/validate.cjs), its generated schema (tools/make-storyboard-schema.cjs), and the broken
// storyboards in tests/fixtures/broken-storyboards/. Run with: node --test tests/validate.test.cjs   (from the kit folder)
// Each fixture is a patch on the chameleon storyboard (or, for bad JSON, a raw text file). expected.json says, for each one,
// the exit code, the path and a fragment of the message the CLI must print.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const timeline = require('../template/engine/timeline.js');
const tracks = require('../template/engine/tracks.js');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const { checkStoryboard, checkStoryboardFull, main, WHOLE } = require('../tools/validate.cjs');
const { buildStoryboardSchema, serialise, OUT } = require('../tools/make-storyboard-schema.cjs');
const { sceneModules, typeMap } = require('../tools/scene-modules.cjs');
const { check } = require('./schema-check.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const VALIDATE = path.join(KIT, 'tools', 'validate.cjs');
const CHAMELEON = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const FIXTURES = path.join(__dirname, 'fixtures', 'broken-storyboards');
const EXPECTED = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'expected.json'), 'utf8'));
const clone = o => JSON.parse(JSON.stringify(o));
const SB = JSON.parse(fs.readFileSync(CHAMELEON, 'utf8'));

// The path rule: a field name, dots between fields, [n] for list items (counted from 0). The file as a whole is "(whole file)".
const PATH_RULE = /^(\(whole file\)|[^\s:,.[\]()]+(\[\d+\])*(\.[^\s:,.[\]()]+(\[\d+\])*)*)$/;

// ---- Helpers: patches, writing storyboards, running the CLI.
function tokens(p) {
  const out = [];
  for (const part of p.split('.')) {
    const m = /^([^[]*)((?:\[\d+\])*)$/.exec(part);
    if (m[1]) out.push(m[1]);
    for (const idx of m[2].match(/\[\d+\]/g) || []) out.push(Number(idx.slice(1, -1)));
  }
  return out;
}
const getAt = (obj, toks) => toks.reduce((o, k) => o[k], obj);
function parentOf(obj, p) {
  const toks = tokens(p);
  const key = toks.pop();
  return { parent: getAt(obj, toks), key };
}
// The patch operations used by the fixtures: set, delete, swap (two paths), append (a copy of a path, added to the end of its list).
function applyPatch(data, ops) {
  for (const op of ops) {
    if ('set' in op) { const { parent, key } = parentOf(data, op.set); parent[key] = op.value; }
    else if ('delete' in op) { const { parent, key } = parentOf(data, op.delete); delete parent[key]; }
    else if ('swap' in op) {
      const a = parentOf(data, op.swap[0]), b = parentOf(data, op.swap[1]);
      const t = a.parent[a.key]; a.parent[a.key] = b.parent[b.key]; b.parent[b.key] = t;
    } else if ('append' in op) {
      const toks = tokens(op.append);
      getAt(data, toks.slice(0, -1)).push(clone(getAt(data, toks)));
    } else throw new Error(`unknown patch operation ${JSON.stringify(op)}`);
  }
  return data;
}
// JSON text for a storyboard. JSON.stringify would write Infinity as null, so Infinity is written as 1e999 (which reads back as Infinity).
function storyboardText(obj) {
  return JSON.stringify(obj, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? `__${v}__` : v), 2)
    .replace(/"__(-?)Infinity__"/g, (m, neg) => (neg ? '-1e999' : '1e999'));
}
function fixturePatch(file) {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES, file), 'utf8')).patch;
}
// Writes the storyboard for a fixture (a patch on the chameleon, or the raw file) to a temp folder, and returns its path.
function fixtureFile(file) {
  if (!file.endsWith('.patch.json')) return path.join(FIXTURES, file);
  const dir = tmpDir('kit-broken-sb-');
  const out = path.join(dir, 'storyboard.json');
  fs.writeFileSync(out, storyboardText(applyPatch(clone(SB), fixturePatch(file))));
  return out;
}
function runCli(file) {
  const r = spawnSync(process.execPath, [VALIDATE, file], { cwd: KIT, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
// The problem lines the CLI printed ("  - PATH: text"), as { path, text }.
function problemLines(err) {
  // Only the problems: the "Not checked" section that follows them is not counted (it is read by its own tests).
  return err.split('\nNot checked (')[0].split('\n').filter(l => l.startsWith('  - ')).map(l => {
    const m = /^  - ([^:]+): (.*)$/.exec(l);
    return m ? { path: m[1], text: m[2] } : { path: null, text: l };
  });
}
// One run per fixture, shared by the tests below.
const runs = new Map();
function runFor(entry) {
  if (!runs.has(entry.file)) runs.set(entry.file, runCli(fixtureFile(entry.file)));
  return runs.get(entry.file);
}

// ---- The real chameleon storyboard, and the checks it must pass.
test('the chameleon storyboard passes the validator: exit 0 and one OK line', () => {
  const r = runCli(CHAMELEON);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^OK: .*storyboard\.json is valid \(8 scenes, 165 words, 61\.03 s, 32 camera keys\)\.\n$/);
  assert.equal(r.err, '');
});

test('the validator and the page agree on the chameleon storyboard: the storyboard checker, the scene list and the loader', () => {
  assert.deepEqual(validateStoryboard(SB), [], 'tools/storyboard.cjs (the page\'s tracks, lights and camera plans) accepts it');
  assert.deepEqual(checkStoryboard(SB), [], 'the validator accepts it');
  assert.doesNotThrow(() => loadStoryboard(CHAMELEON), 'the loader used by build, render and regress accepts it');
  // The same scene types the page registers (tools/scene-modules.cjs lists them the same way the page loads them).
  const pl = timeline.planList(SB.scenes, { words: SB.words, sets: SB.sets, types: typeMap() });
  assert.deepEqual(pl.errors.map(e => e.message), [], 'the page\'s scene list check accepts every scene');
});

// ---- The fixtures: each one, through the CLI.
test('every fixture file has an entry in expected.json, and every entry has a file', () => {
  const onDisk = fs.readdirSync(FIXTURES).filter(f => f !== 'expected.json').sort();
  assert.deepEqual(EXPECTED.map(e => e.file).sort(), onDisk);
  assert.ok(EXPECTED.filter(e => e.exit === 1).length >= 10, 'at least 10 broken storyboards');
});

for (const entry of EXPECTED) {
  test(`fixture ${entry.file}: exit ${entry.exit}${entry.path ? `, path ${entry.path}` : ''}`, () => {
    const r = runFor(entry);
    assert.equal(r.code, entry.exit, `exit code. stdout: ${r.out} stderr: ${r.err}`);
    if (entry.exit === 0) {
      assert.match(r.out, /^OK: /, 'the OK line');
      return;
    }
    const lines = problemLines(r.err);
    const hit = lines.find(l => l.path === entry.path);
    assert.ok(hit, `no problem line for path "${entry.path}". Lines:\n${r.err}`);
    assert.ok(hit.text.includes(entry.message), `message "${entry.message}" not in: ${hit.text}`);
  });
}

test('no fixture prints a stack trace, and the errors go to stderr', () => {
  for (const entry of EXPECTED) {
    const r = runFor(entry);
    assert.doesNotMatch(r.err + r.out, /\n\s+at /, `stack frame in output of ${entry.file}`);
    assert.doesNotMatch(r.err + r.out, /node:internal|TypeError|ReferenceError|SyntaxError: Unexpected/, `raw error in ${entry.file}`);
    if (entry.exit === 1) assert.equal(r.out, '', `${entry.file}: problems must go to stderr`);
  }
});

test('every error line names a path in the documented form (dots for fields, [n] for list items)', () => {
  for (const entry of EXPECTED.filter(e => e.exit === 1)) {
    const lines = problemLines(runFor(entry).err);
    assert.ok(lines.length >= 1, `${entry.file} prints at least one problem`);
    for (const l of lines) {
      assert.ok(l.path !== null, `a line with no path in ${entry.file}: ${l.text}`);
      assert.match(l.path, PATH_RULE, `path "${l.path}" in ${entry.file}`);
      assert.ok(l.text.length > 0, `empty message in ${entry.file}`);
    }
  }
});

test('every error message contains a path (checked in-process over every patched storyboard)', () => {
  for (const entry of EXPECTED.filter(e => e.file.endsWith('.patch.json'))) {
    const data = applyPatch(clone(SB), fixturePatch(entry.file));
    for (const p of checkStoryboard(data)) {
      assert.match(p.path, PATH_RULE, `${entry.file}: path "${p.path}" (message: ${p.message})`);
      assert.ok(p.message.length > 0, `${entry.file}: a problem with no message`);
    }
  }
});

test('bad JSON reports the line and the column of the syntax error', () => {
  const r = runCli(path.join(FIXTURES, '19-bad-json.txt'));
  assert.equal(r.code, 1);
  assert.match(r.err, /\(whole file\): line 3, column 10: not valid JSON \(/, r.err);
});

test('several independent problems are all reported in one run, with no extra noise from the broken sections', () => {
  // 01 (unknown type), 03 (anchor not in captions), 06 (unknown track) and 12 (duration as text): four separate problems.
  // The duration problem also stops the camera check (it needs the duration), and that must not add a line of its own.
  const ops = ['01', '03', '06', '12'].flatMap(n => fixturePatch(EXPECTED.find(e => e.file.startsWith(`${n}-`)).file));
  const dir = tmpDir('kit-broken-combined-');
  const file = path.join(dir, 'storyboard.json');
  fs.writeFileSync(file, storyboardText(applyPatch(clone(SB), ops)));
  const r = runCli(file);
  assert.equal(r.code, 1);
  const paths = problemLines(r.err).map(l => l.path);
  // In document order by section: the top level's checks (meta.duration), then the camera (its anchor), then the scenes.
  assert.deepEqual(paths, ['meta.duration', 'camera.keys[5].at', 'scenes[2].type', 'scenes[3].params.track'], r.err);
});

test('a storyboard with a broken section is refused by the loader too, with the validator message (build, render and regress use it)', () => {
  const file = fixtureFile('06-unknown-track.patch.json');
  assert.throws(() => loadStoryboard(file), err => {
    assert.match(err.message, /scenes\[3\]\.params\.track: no number track named "wavelngth" is defined/);
    return true;
  });
});

test('the usage errors exit with code 2 (no file, too many files, a file that is missing)', () => {
  const out = [], err = [];
  const sink = arr => ({ write: s => { arr.push(s); return true; } });
  assert.equal(main([], sink(out), sink(err)), 2);
  assert.match(err.join(''), /Usage: node tools\/validate\.cjs <storyboard\.json>/);
  assert.equal(main(['a.json', 'b.json'], sink(out), sink(err)), 2);
  assert.equal(main([path.join(KIT, 'no-such-storyboard.json')], sink(out), sink(err)), 2);
  assert.match(err.join(''), /Storyboard file not found/);
  assert.equal(runCli(path.join(KIT, 'no-such-storyboard.json')).code, 2, 'the same, from the command line');
});

test('a folder given instead of a file exits 2 with a plain message, and no stack trace', () => {
  const r = runCli(path.join(KIT, 'tools'));
  assert.equal(r.code, 2, r.err);
  assert.match(r.err, /Cannot read the storyboard file .*tools \(EISDIR\)/);
  assert.doesNotMatch(r.err + r.out, /\n\s+at /);
});

test('a file the system will not read exits 2 with a plain message (the read is mocked: Windows has no chmod for this)', () => {
  const realRead = fs.readFileSync;
  const target = CHAMELEON;
  const out = [], err = [];
  const sink = arr => ({ write: s => { arr.push(s); return true; } });
  fs.readFileSync = (file, ...rest) => {
    if (path.resolve(String(file)) === path.resolve(target)) {
      const e = new Error('EACCES: permission denied'); e.code = 'EACCES'; throw e;
    }
    return realRead(file, ...rest);
  };
  let code;
  try {
    code = main([target], sink(out), sink(err));
  } finally {
    fs.readFileSync = realRead;
  }
  assert.equal(code, 2);
  assert.match(err.join(''), /Cannot read the storyboard file .* \(EACCES\)/);
  assert.doesNotMatch(err.join(''), /\n\s+at /);
});

test('a scene entry with no type is reported as a missing type (not as "unknown scene type undefined")', () => {
  const data = applyPatch(clone(SB), [{ set: 'scenes[2]', value: {} }]);
  const problems = checkStoryboard(data);
  const typeProblem = problems.find(p => p.path === 'scenes[2].type');
  assert.ok(typeProblem, JSON.stringify(problems));
  assert.match(typeProblem.message, /^missing "type" \(every scene needs a "type" text; the scene types the page knows are: character_pair, /);
  assert.ok(!problems.some(p => /undefined/.test(p.message)), 'no "undefined" in any message');
});

test('a non-positive duration is reported once, and nothing else follows from it', () => {
  const data = applyPatch(clone(SB), [{ set: 'meta.duration', value: -5 }]);
  const problems = checkStoryboard(data);
  assert.deepEqual(problems.map(p => p.path), ['meta.duration'], JSON.stringify(problems));
});

test('an empty word list gives only the words problem (no anchor lines in tracks, lights or camera)', () => {
  const data = applyPatch(clone(SB), [{ set: 'words', value: [] }]);
  const problems = checkStoryboard(data);
  assert.deepEqual(problems.map(p => p.path), ['words'], JSON.stringify(problems));
  assert.match(problems[0].message, /expected a non-empty list of words/);
});

// The raw JavaScript error texts a bad word could produce if a check ran on it. None may reach a user.
const RAW_JS = /Cannot read|TypeError|is not a function|is not iterable|\(reading |Invalid array length/;

// Exact problem counts for the bad-word cases from the review (each must give ONE problem, and no anchor problem).
const WORD_CASES = [
  ['words[47].text = -1', d => { d.words[47].text = -1; }, 'words[47].text', 'wrong value -1 (expected a non-empty string)'],
  ['words[9].start = -1', d => { d.words[9].start = -1; }, 'words[9].start', 'wrong value -1 (expected a number of 0 or more (seconds))'],
  ['words[21].end = -1', d => { d.words[21].end = -1; }, 'words[21].end', 'wrong value -1 (expected a number of 0 or more (seconds))'],
  ['words[31].start = 9999', d => { d.words[31].start = 9999; }, 'words[31].start', '9999 is after the end of the video (61.03 s)'],
  ['words[3] = null', d => { d.words[3] = null; }, 'words[3]', 'wrong value null (expected an object with text, start and end)'],
  ['words[3] without start', d => { delete d.words[3].start; }, 'words[3].start', 'missing (expected a number of 0 or more (seconds))'],
];
for (const [name, mutate, path, message] of WORD_CASES) {
  test(`a bad word (${name}) gives exactly one problem, and no anchor problem follows from it`, () => {
    const data = clone(SB);
    mutate(data);
    const problems = checkStoryboard(data);
    assert.equal(problems.length, 1, JSON.stringify(problems, null, 1));
    assert.equal(problems[0].path, path);
    assert.ok(problems[0].message.includes(message), problems[0].message);
    assert.ok(!RAW_JS.test(problems[0].message), problems[0].message);
  });
}

// Writes a storyboard object to a temp file and runs the CLI on it.
function runOn(data, prefix = 'kit-cli-') {
  const dir = tmpDir(prefix);
  const file = path.join(dir, 'storyboard.json');
  fs.writeFileSync(file, storyboardText(data));
  return runCli(file);
}

test('the same bad word through the CLI prints one problem line, then a Not checked section that is not counted', () => {
  const data = clone(SB);
  data.words[9].start = -1;
  const r = runOn(data, 'kit-word-cli-');
  assert.equal(r.code, 1);
  assert.match(r.err, /has 1 problem\(s\)\./, r.err);
  assert.equal(problemLines(r.err).length, 1, r.err);
  const tail = r.err.split('\nNot checked (')[1];
  assert.ok(tail !== undefined, 'the Not checked section is printed after the problems');
  assert.match(tail, /  - words: the word anchors were resolved/);
});

test('a bad caption word does not hide unrelated errors: words[2] = null with lights.blend, camera.mode and a track key value gives exactly 4 problems', () => {
  const data = clone(SB);
  data.words[2] = null;
  data.lights.blend = -5;
  data.camera.mode = 'zzz';
  data.tracks.wavelength.keys[0].v = 'q';
  const r = runOn(data, 'kit-four-');
  assert.equal(r.code, 1);
  assert.match(r.err, /has 4 problem\(s\)\./, r.err);
  assert.deepEqual(problemLines(r.err).map(l => l.path).sort(),
    ['camera.mode', 'lights.blend', 'tracks.wavelength.keys[0].v', 'words[2]'], r.err);
  assert.match(r.err, /\nNot checked \(/, 'the Not checked section follows the problems');
  assert.doesNotMatch(r.err, /Cannot read|TypeError/, 'no raw JavaScript error');
});

// Round 4: a bad word makes an anchor unresolvable. The checks after that anchor in the same section must still run.
const INDEPENDENT_CASES = [
  ['camera.keys[5].pos = "q"', d => { d.camera.keys[5].pos = 'q'; }, 'camera.keys[5].pos', 'must be a list of three numbers'],
  ['camera.keys[5].ease = "q"', d => { d.camera.keys[5].ease = 'q'; }, 'camera.keys[5].ease', 'must be "linear" or "fly" (you gave "q")'],
  ['camera.shake = 5', d => { d.camera.shake = 5; }, 'camera.shake', 'must be an object'],
  ['camera.orbit.radius = 5', d => { d.camera.orbit.radius = 5; }, 'camera.orbit.radius', 'must be an object'],
  ['lights.moods[3].key.colour = 12', d => { d.lights.moods[3].key.colour = 12; }, 'lights.moods[3].key.colour', 'must be a colour written as text'],
];
for (const [name, mutate, path, message] of INDEPENDENT_CASES) {
  test(`with words[9].start = "x" (an anchor fails), ${name} is still reported, and the failed anchors are listed under Not checked`, () => {
    const data = clone(SB);
    data.words[9].start = 'x';
    mutate(data);
    const r = checkStoryboardFull(data);
    assert.deepEqual(r.problems.map(p => p.path).sort(), [path, 'words[9].start'].sort(), JSON.stringify(r.problems));
    assert.ok(r.problems.find(p => p.path === path).message.includes(message), JSON.stringify(r.problems));
    assert.ok(r.notChecked.some(p => p.path === 'camera.keys[1].at' || p.path === 'lights.moods[1].at'), 'the failed anchors are named');
    assert.ok(!r.problems.some(p => /did not resolve|depends on word times/.test(p.message)), 'the anchor replacements are not problems');
  });
}

test('with words[10].start = "x", a scene track name that is not defined is still reported (the scene\'s params are checked)', () => {
  const data = clone(SB);
  data.words[10].start = 'x';
  data.scenes[0].params.track = 'nope';
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path).sort(), ['scenes[0].params.track', 'words[10].start'].sort(), JSON.stringify(r.problems));
  assert.match(r.problems.find(p => p.path === 'scenes[0].params.track').message, /^no number track named "nope" is defined/);
});

test('one bad value gives one problem line at its path: sets.A = "q" is reported once, with the storyboard checker\'s message', () => {
  const data = clone(SB);
  data.sets.A = 'q';
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems, [{ path: 'sets.A', message: 'wrong value "q" (expected a number (the set\'s x position))' }]);
});

test('a sweep of single bad values (text, -1 and null, at about 150 leaves of the main sections) never gives two problem lines at one path', () => {
  const leaves = [];
  const collect = (node, where) => {
    if (Array.isArray(node)) node.forEach((v, i) => collect(v, `${where}[${i}]`));
    else if (node !== null && typeof node === 'object') for (const k of Object.keys(node)) collect(node[k], where ? `${where}.${k}` : k);
    else if (where) leaves.push(where);
  };
  for (const s of ['meta', 'captions', 'sets', 'chapters', 'lights', 'camera', 'tracks']) collect(SB[s], s);
  const sampled = leaves.filter((_, i) => i % 3 === 0);
  let cases = 0;
  for (const p of sampled) {
    for (const v of ['q', -1, null]) {
      const d = clone(SB);
      applyPatch(d, [{ set: p, value: v }]);
      cases++;
      const problems = checkStoryboard(d);
      const paths = problems.map(x => x.path);
      assert.equal(new Set(paths).size, paths.length, `${p} = ${JSON.stringify(v)}: ${JSON.stringify(problems)}`);
      for (const x of problems) {
        assert.match(x.path, PATH_RULE, `${p} = ${JSON.stringify(v)}`);
        assert.ok(!RAW_JS.test(x.message), `${p} = ${JSON.stringify(v)}: ${x.message}`);
      }
    }
  }
  assert.ok(cases >= 300, `only ${cases} cases`);
});

// Round 5. A message that depends on a replaced time goes to Not checked; a plain-time, malformed or untouched-anchor problem stays a problem.
const BAD_WORD_10 = d => { d.words[10].end = -1; };
test('a window whose from was replaced (its word is missing) gives no false "must be before" problem (the words problem only)', () => {
  const data = clone(SB);
  BAD_WORD_10(data);
  data.scenes[3].window.from = { word: 'zzz', occ: 1, edge: 'start' };
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path), ['words[10].end'], JSON.stringify(r.problems));
  assert.ok(r.notChecked.some(p => p.path === 'scenes[3].window.from'), 'the replaced window is listed under Not checked');
});

test('a malformed window end stays a problem, and the replaced window start gives no false order problem', () => {
  const data = clone(SB);
  BAD_WORD_10(data);
  data.scenes[1].window.from = { word: 'zzz' };
  data.scenes[1].window.to = 'what';
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path).sort(), ['scenes[1].window.to', 'words[10].end'].sort(), JSON.stringify(r.problems));
});

const PLAIN_OR_MALFORMED_CASES = [
  ['tracks.wavelength.keys[3].at = {"time":-3}', d => { d.tracks.wavelength.keys[3].at = { time: -3 }; }, 'tracks.wavelength.keys[3].at'],
  ['lights.moods[2].at = {"time":-3}', d => { d.lights.moods[2].at = { time: -3 }; }, 'lights.moods[2].at'],
  ['camera.keys[5].at = {"time":-3}', d => { d.camera.keys[5].at = { time: -3 }; }, 'camera.keys[5].at'],
  ['camera.keys[7].at.edge = "middle"', d => { d.camera.keys[7].at.edge = 'middle'; }, 'camera.keys[7].at'],
  ['scenes[2].window.to = {"time":-3}', d => { d.scenes[2].window.to = { time: -3 }; }, 'scenes[2].window.to'],
  ['scenes[0].window.to.occ = 0', d => { d.scenes[0].window.to.occ = 0; }, 'scenes[0].window.to'],
];
for (const [name, mutate, path] of PLAIN_OR_MALFORMED_CASES) {
  test(`with words[10] broken, ${name} is still a problem, next to the words problem`, () => {
    const data = clone(SB);
    BAD_WORD_10(data);
    mutate(data);
    const r = checkStoryboardFull(data);
    assert.deepEqual(r.problems.map(p => p.path).sort(), [path, 'words[10].end'].sort(), JSON.stringify(r.problems));
  });
}

test('with words[10] broken, an order error between two untouched valid anchors stays a problem', () => {
  const data = clone(SB);
  BAD_WORD_10(data);
  data.camera.keys[5].at = { time: 1 };
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path).sort(), ['camera.keys[5].at', 'words[10].end'].sort(), JSON.stringify(r.problems));
  assert.match(r.problems.find(p => p.path === 'camera.keys[5].at').message, /is not after the key before it/);
});

test('regression (fuzz): two mistakes in different sections keep each other\'s problems', () => {
  const pairs = [
    [d => { d.sets.A = 'q'; }, d => { d.lights.blend = -5; }, ['sets.A', 'lights.blend']],
    [d => { d.tracks.wavelength.keys[0].v = 'q'; }, d => { d.lights.blend = -5; }, ['tracks.wavelength.keys[0].v', 'lights.blend']],
  ];
  for (const [a, b, paths] of pairs) {
    const data = clone(SB);
    a(data);
    b(data);
    const got = checkStoryboard(data).map(p => p.path);
    for (const p of paths) assert.ok(got.includes(p), `${p} is missing from ${JSON.stringify(got)}`);
  }
});

// Round 6. A bad dependency (sets, meta.duration, the tracks list, a bad word text) must not hide another section's problem.
for (const val of ['q', [], {}, null, { time: -3 }, true]) {
  test(`sets.A = ${JSON.stringify(val)} does not hide camera problems (camera.shake and the sets problem are both reported)`, () => {
    const data = clone(SB);
    data.sets.A = val;
    data.camera.shake = 5;
    const r = checkStoryboardFull(data);
    assert.deepEqual(r.problems.map(p => p.path).sort(), ['camera.shake', 'sets.A'], JSON.stringify(r.problems));
  });
}

test('a bad sets value does not hide a camera orbit problem either', () => {
  const data = clone(SB);
  data.sets.A = 'q';
  data.camera.orbit.radius = 5;
  assert.deepEqual(checkStoryboardFull(data).problems.map(p => p.path).sort(), ['camera.orbit.radius', 'sets.A'].sort());
});

test('a valid but wrong meta.duration (far too long) does not hide the camera orbit problem; the last key is still compared with it', () => {
  const data = clone(SB);
  data.meta.duration = 1000000;
  data.camera.orbit.radius = 5;
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path).sort(), ['camera.keys[31].at', 'camera.orbit.radius'].sort(), JSON.stringify(r.problems));
  assert.match(r.problems.find(p => p.path === 'camera.keys[31].at').message, /before the end of the video \(1000000 s\)/);
});

test('a text meta.duration does not hide camera.shake; the last-key check is listed under Not checked, not dropped', () => {
  const data = clone(SB);
  data.meta.duration = 'x';
  data.camera.shake = 5;
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path).sort(), ['camera.shake', 'meta.duration'].sort(), JSON.stringify(r.problems));
  assert.ok(r.notChecked.some(p => p.path === 'camera.keys' && /meta\.duration is not a number above 0/.test(p.why)));
});

test('a track list that is not an object: each track name that a scene or the lights use is listed under Not checked (not dropped)', () => {
  const data = clone(SB);
  data.tracks = 5;
  const r = checkStoryboardFull(data);
  assert.deepEqual(r.problems.map(p => p.path), ['tracks'], JSON.stringify(r.problems));
  for (const path of ['scenes[0].params.track', 'lights.physics.track']) {
    assert.ok(r.notChecked.some(p => p.path === path), `${path} is listed under Not checked`);
  }
});

// A word whose text is empty, blank, or not text may have been any word: later anchors for the same word can then shift.
for (const val of ['', '  ', 5, null]) {
  test(`a bad word with text ${JSON.stringify(val)} gives no false order problem in a later key (the words problem only)`, () => {
    const data = clone(SB);
    data.words[5].text = val;
    const r = checkStoryboardFull(data);
    assert.deepEqual(r.problems.map(p => p.path), ['words[5].text'], JSON.stringify(r.problems));
  });
}

// Regression, bounded: pairs of mistakes in DIFFERENT sections (sets, meta.duration, words, tracks, scenes, camera, lights), with
// and without a bad word. Each mistake applied alone gives problems; with both applied, every such problem path must still be
// present, or listed under Not checked. Fixed seed, a few hundred pairs.
test('regression (fuzz, bounded): a mistake in one section never hides a problem of a mistake in another section (fixed seed, 300 pairs)', () => {
  let seed = 20261106;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const leavesOf = section => {
    const out = [];
    const walk = (node, where) => {
      if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${where}[${i}]`));
      else if (node !== null && typeof node === 'object') for (const k of Object.keys(node)) walk(node[k], `${where}.${k}`);
      else out.push(where);
    };
    walk(SB[section], section);
    return out;
  };
  const CLASSES = {
    sets: leavesOf('sets'), duration: ['meta.duration'], words: leavesOf('words'),
    tracks: leavesOf('tracks'), scenes: leavesOf('scenes'), camera: leavesOf('camera'), lights: leavesOf('lights'),
  };
  const CLASS_NAMES = Object.keys(CLASSES);
  const secOf = p => p.split(/[.[]/)[0];
  const VALUES = ['q', -1, null, true, 5, {}, []];
  const mutate = (d, p, v) => applyPatch(d, [{ set: p, value: v }]);
  let pairs = 0;
  const failures = [];
  for (let n = 0; n < 300; n++) {
    const ca = pick(CLASS_NAMES);
    let cb = pick(CLASS_NAMES);
    while (cb === ca) cb = pick(CLASS_NAMES);
    const withBadWord = n % 2 === 0;
    const a = { p: pick(CLASSES[ca]), v: pick(VALUES) };
    const b = { p: pick(CLASSES[cb]), v: pick(VALUES) };
    const base = () => { const d = clone(SB); if (withBadWord) d.words[10].end = -1; return d; };
    const alone = m => {
      const d = base();
      mutate(d, m.p, m.v);
      return checkStoryboardFull(d);
    };
    const together = () => {
      const d = base();
      mutate(d, a.p, a.v);
      mutate(d, b.p, b.v);
      return checkStoryboardFull(d);
    };
    const t = together();
    const seen = new Set([...t.problems.map(p => p.path), ...t.notChecked.map(p => p.path)]);
    for (const m of [a, b]) {
      const other = m === a ? b : a;
      for (const p of alone(m).problems.map(x => x.path)) {
        if (secOf(p) === secOf(other.p)) continue;   // the limit of one error per section plan
        if (!seen.has(p)) failures.push(`${m.p}=${JSON.stringify(m.v)} + ${other.p}=${JSON.stringify(other.v)}${withBadWord ? ' (with words[10].end=-1)' : ''}: ${p} dropped`);
      }
    }
    pairs++;
  }
  assert.equal(pairs, 300);
  assert.deepEqual(failures, [], `${failures.length} dropped problem(s), first: ${failures[0]}`);
});

test('words[2] = null with meta.duration = "x" and chapters = [] gives exactly 3 problems', () => {
  const data = clone(SB);
  data.words[2] = null;
  data.meta.duration = 'x';
  data.chapters = [];
  const r = runOn(data, 'kit-three-');
  assert.equal(r.code, 1);
  assert.match(r.err, /has 3 problem\(s\)\./, r.err);
  assert.deepEqual(problemLines(r.err).map(l => l.path).sort(), ['chapters', 'meta.duration', 'words[2]'], r.err);
});

test('a track key value that is an object is shown as JSON (not "[object Object]"), and text is shown in quotes', () => {
  const objectValue = clone(SB);
  objectValue.tracks.wavelength.keys[2].v = {};
  const problems = checkStoryboard(objectValue);
  assert.deepEqual(problems.map(p => [p.path, p.message]),
    [['tracks.wavelength.keys[2].v', '"v" must be a number (you gave {})']]);   // the shared describeValue wording (engine/math.js)
  const textValue = clone(SB);
  textValue.tracks.wavelength.keys[2].v = 'q';
  assert.deepEqual(checkStoryboard(textValue).map(p => p.message), ['"v" must be a number (you gave "q")']);
  assert.ok(!checkStoryboard(objectValue).some(p => /object Object/.test(p.message)));
});

test('an empty path gives a usage message and exit 2 (not the "not found" message for the current folder)', () => {
  const out = [], err = [];
  const sink = arr => ({ write: s => { arr.push(s); return true; } });
  assert.equal(main([''], sink(out), sink(err)), 2);
  assert.match(err.join(''), /An empty path is not a storyboard file/);
  assert.doesNotMatch(err.join(''), /not found/);
  const r = runCli('');
  assert.equal(r.code, 2, r.err);
  assert.doesNotMatch(r.err + r.out, /\n\s+at /);
});

test('fuzz: several hundred bad word entries (one field, a whole word, a missing field, an extra field) never give a raw JavaScript error, and every problem has a path', () => {
  const values = [null, true, false, 'x', '', -1, 0, 9999, Infinity, -Infinity, NaN, [], {}, [1], { text: 'a' }];
  const indices = [0, 3, 9, 21, 31, 47, 164];
  const cases = [];
  for (const i of indices) {
    for (const f of ['text', 'start', 'end']) {
      for (const v of values) cases.push([`words[${i}].${f} = ${String(v)}`, d => { d.words[i][f] = v; }]);
      cases.push([`words[${i}] missing ${f}`, d => { delete d.words[i][f]; }]);
    }
    for (const v of values) cases.push([`words[${i}] = ${String(v)}`, d => { d.words[i] = v; }]);
    cases.push([`words[${i}] has an extra field`, d => { d.words[i].extra = 1; }]);
  }
  assert.ok(cases.length >= 300, `only ${cases.length} cases`);
  for (const [name, mutate] of cases) {
    const data = clone(SB);
    mutate(data);
    let stoppedAt = null;
    try {
      for (const text of validateStoryboard(data)) {
        if (RAW_JS.test(text)) stoppedAt = `storyboard.cjs: ${text}`;
      }
    } catch (e) {
      stoppedAt = `storyboard.cjs threw: ${e.message}`;
    }
    assert.equal(stoppedAt, null, `${name}: ${stoppedAt}`);
    const problems = checkStoryboard(data);
    for (const p of problems) {
      assert.match(p.path, PATH_RULE, `${name}: path "${p.path}" (message: ${p.message})`);
      assert.ok(!RAW_JS.test(p.message), `${name}: raw text in "${p.message}"`);
    }
  }
});

// ---- The page's own rules, run through the page's code (timeline.planList and timeline.build, the real scene modules).
// The page registers its scene modules in the browser. Node does not, so this test does it for the real timeline (its own test process).
function registerRealSceneModules() {
  for (const m of sceneModules()) if (!Object.prototype.hasOwnProperty.call(timeline.types, m.type)) timeline.register(m);
}

test('checking a file registers nothing on the page\'s timeline (the validator passes its own list of types)', () => {
  checkStoryboard(clone(SB));
  assert.deepEqual(Object.keys(timeline.types), [], 'no scene type is registered by the validator');
});

test('the page refuses light_rays listed before the lattice, and a second lattice, with the same meaning as the validator', () => {
  registerRealSceneModules();
  if (!tracks.has('wavelength')) tracks.defineAll(SB.tracks, SB.words);
  const scene = { add() {} };
  const ctx = (shared) => ({ THREE: {}, scene, words: SB.words, sets: SB.sets, sprites: {}, materials: {}, shared });
  assert.throws(() => timeline.build([SB.scenes[1]], ctx({})), /needs a "lattice" scene listed before it/);
  // A lattice already built (its spacing published in shared) is what a second lattice finds.
  assert.throws(() => timeline.build([SB.scenes[0]], ctx({ lattice: { perSide: 4, spacingAt: () => 1 } })), /is already listed before this one/);
});

test('the page build throws the first problem that planList finds (the same text)', () => {
  registerRealSceneModules();
  const broken = applyPatch(clone(SB), fixturePatch('05-unknown-set.patch.json'));
  const pl = timeline.planList(broken.scenes, { words: broken.words, sets: broken.sets });
  assert.ok(pl.errors.length >= 1);
  assert.throws(() => timeline.build(broken.scenes, { THREE: {}, scene: { add() {} }, words: broken.words, sets: broken.sets, shared: {} }),
    err => err.message === pl.errors[0].message);
});

// ---- The generated schema.
test('the generated schema file equals what tools/make-storyboard-schema.cjs produces', () => {
  assert.equal(fs.readFileSync(OUT, 'utf8'), serialise(buildStoryboardSchema()),
    'run: node tools/make-storyboard-schema.cjs');
});

test('the generated schema accepts the chameleon storyboard (the kit\'s schema checker, tests/schema-check.cjs)', () => {
  assert.deepEqual(check(buildStoryboardSchema(), SB), []);
});

test('the scene types the validator knows are the scene modules the page loads (index.html)', () => {
  const html = fs.readFileSync(path.join(KIT, 'template', 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="scenes\/([a-z_]+)\.js"><\/script>/g)].map(m => m[1])
    .filter(n => n !== 'chameleon_legacy').sort();
  assert.deepEqual(sceneModules().map(m => m.type).sort(), files);
});

test('the track names the scenes use are defined in the chameleon storyboard', () => {
  for (const s of SB.scenes) {
    if (s.params && typeof s.params.track === 'string') assert.ok(Object.keys(SB.tracks).includes(s.params.track), s.type);
  }
});
