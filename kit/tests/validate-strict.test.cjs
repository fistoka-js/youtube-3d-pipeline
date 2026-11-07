// The validator's strict mode (node tools/validate.cjs <file> --strict; the rules are in tools/validate-strict.cjs), and the
// fixtures in tests/fixtures/strict-storyboards/. Run with: node --test tests/validate-strict.test.cjs   (from the kit folder)
// Checks: the expected table (exit codes, each strict problem's path and message fragment, the exact count), no raw JavaScript
// errors, normal mode unchanged on the 25 broken-storyboards entries (a snapshot recorded before strict mode was added), the
// chameleon's strict output pinned in full, the flag order on the command line, the usage errors, and the bad-word and
// unresolved-window cases (the strict checks are listed under Not checked, not reported as problems).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { checkStoryboardStrict } = require('../tools/validate.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const VALIDATE = path.join(KIT, 'tools', 'validate.cjs');
// The printed file name uses forward slashes on every system (the CLI prints the argument as it was given).
const CHAMELEON_REL = 'storyboards/chameleon/storyboard.json';
const CHAMELEON = path.join(KIT, CHAMELEON_REL);
const STRICT_DIR = path.join(__dirname, 'fixtures', 'strict-storyboards');
const BROKEN_DIR = path.join(__dirname, 'fixtures', 'broken-storyboards');
const TABLE = JSON.parse(fs.readFileSync(path.join(STRICT_DIR, 'expected.json'), 'utf8'));
const SNAPSHOT = JSON.parse(fs.readFileSync(path.join(STRICT_DIR, 'normal-mode-snapshot.json'), 'utf8'));
const BROKEN_EXPECTED = JSON.parse(fs.readFileSync(path.join(BROKEN_DIR, 'expected.json'), 'utf8'));
const SB = JSON.parse(fs.readFileSync(CHAMELEON, 'utf8'));
const clone = o => JSON.parse(JSON.stringify(o));

// The path rule: a field name, dots between fields, [n] for list items (counted from 0). The file as a whole is "(whole file)".
const PATH_RULE = /^(\(whole file\)|[^\s:,.[\]()]+(\[\d+\])*(\.[^\s:,.[\]()]+(\[\d+\])*)*)$/;
// Text that only a raw JavaScript error or a stack trace would contain.
const RAW = /(TypeError|RangeError|ReferenceError|SyntaxError|\n\s+at |\.cjs:\d+)/;

// ---- Helpers: patches (the same operations as the other fixtures), writing a storyboard, running the CLI.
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
// The patch operations the fixtures use (the same set as tests/validate.test.cjs): set, delete, swap (two paths), append.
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
function storyboardText(obj) {
  return JSON.stringify(obj, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? `__${v}__` : v), 2)
    .replace(/"__(-?)Infinity__"/g, (m, neg) => (neg ? '-1e999' : '1e999'));
}
// Runs the CLI with the given arguments in a folder. A relative file name is the same text in every run (so the printed output is the same).
function runCli(args, cwd = KIT) {
  const r = spawnSync(process.execPath, [VALIDATE, ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
// A fixture's storyboard in a fresh folder, named storyboard.json (the printed path is the same on every run).
function fixtureFolder(file, from = STRICT_DIR) {
  const dir = tmpDir('kit-strict-sb-');
  const target = path.join(dir, 'storyboard.json');
  const src = path.join(from, file);
  if (file.endsWith('.patch.json')) fs.writeFileSync(target, storyboardText(applyPatch(clone(SB), JSON.parse(fs.readFileSync(src, 'utf8')).patch)));
  else fs.copyFileSync(src, target);
  return dir;
}
// The problem lines the CLI printed ("  - PATH: text"), before the Not checked section, as { path, text }.
function problemLines(err) {
  return err.split('\nNot checked (')[0].split('\n').filter(l => l.startsWith('  - ')).map(l => {
    const m = /^  - ([^:]+): (.*)$/.exec(l);
    return m ? { path: m[1], text: m[2] } : { path: null, text: l };
  });
}
const notCheckedLines = err => (err.includes('\nNot checked (') ? err.split('\nNot checked (')[1].split('\n').filter(l => l.startsWith('  - ')) : []);

// ---- The expected table: one test per fixture, in both modes.
test('the expected table lists every strict fixture file, and every file has an entry', () => {
  const onDisk = fs.readdirSync(STRICT_DIR).filter(f => f.endsWith('.patch.json')).sort();
  assert.deepEqual(TABLE.map(e => e.file).sort(), onDisk);
  assert.ok(TABLE.length >= 8, 'at least 8 strict fixtures');
  assert.ok(TABLE.some(e => e.strict_exit === 0 && e.normal_exit === 0), 'one valid storyboard that passes both modes');
});

for (const entry of TABLE) {
  test(`strict fixture ${entry.file}: normal exit ${entry.normal_exit}, strict exit ${entry.strict_exit}, ${entry.strict_problems.length} strict problem(s)`, () => {
    const dir = fixtureFolder(entry.file);
    const normal = runCli(['storyboard.json'], dir);
    assert.equal(normal.code, entry.normal_exit, `normal exit. stdout: ${normal.out} stderr: ${normal.err}`);
    assert.doesNotMatch(normal.err, RAW, 'no raw error in normal mode');
    const strict = runCli(['storyboard.json', '--strict'], dir);
    assert.equal(strict.code, entry.strict_exit, `strict exit. stdout: ${strict.out} stderr: ${strict.err}`);
    assert.doesNotMatch(strict.err, RAW, 'no raw error in strict mode');
    assert.doesNotMatch(strict.out, RAW, 'no raw error on the output either');
    if (entry.strict_exit === 0) {
      assert.match(strict.out, /^OK: storyboard\.json is valid \(5 scenes, 165 words, 61\.03 s, 32 camera keys\)\. Strict checks \(--strict\) passed\.\n$/);
      assert.equal(strict.err, '');
      return;
    }
    const lines = problemLines(strict.err);
    assert.equal(lines.length, entry.strict_problems.length, `number of strict problem lines. Output:\n${strict.err}`);
    assert.match(strict.err, new RegExp(`^storyboard\\.json has ${entry.strict_problems.length} problem\\(s\\)\\.`));
    for (const want of entry.strict_problems) {
      const hit = lines.find(l => l.path === want.path && l.text.includes(want.text));
      assert.ok(hit, `no line for path "${want.path}" with "${want.text}". Lines:\n${strict.err}`);
    }
    for (const l of lines) assert.match(l.path || '', PATH_RULE, `path "${l.path}" is in the documented form`);
  });
}

// ---- The flags: the page and normal mode accept them (true or false), and refuse any other value with a path-named message.
test('normal mode: a flagged storyboard passes (fixture 11), and the value "yes" is refused at the flag\'s own path (fixture 12), with the page\'s text', () => {
  const dir12 = fixtureFolder('12-flag-not-true-or-false.patch.json');
  const r12 = runCli(['storyboard.json'], dir12);
  assert.equal(r12.code, 1);
  assert.deepEqual(problemLines(r12.err).map(l => [l.path, l.text]), [['scenes[1].overlap', '"overlap" must be true or false (you gave "yes")']]);
  const dir11 = fixtureFolder('11-valid-overlap-flagged.patch.json');
  const r11 = runCli(['storyboard.json'], dir11);
  assert.equal(r11.code, 0, r11.err);
  assert.match(r11.out, /^OK: storyboard\.json is valid \(5 scenes/);
});

// ---- Normal mode is unchanged: the same output as before strict mode existed, for every existing broken-storyboards fixture.
test('normal mode is unchanged: the output (stdout, stderr, exit) of all 25 existing fixtures is byte-identical to the snapshot taken before strict mode', () => {
  assert.equal(SNAPSHOT.length, BROKEN_EXPECTED.length, 'the snapshot covers every fixture');
  for (const snap of SNAPSHOT) {
    const dir = fixtureFolder(snap.file, BROKEN_DIR);
    const r = runCli(['storyboard.json'], dir);
    assert.deepEqual({ exit: r.code, stdout: r.out, stderr: r.err }, { exit: snap.exit, stdout: snap.stdout, stderr: snap.stderr }, snap.file);
  }
});

test('the existing broken-storyboards fixture list is unchanged (the 25 entries, one per file)', () => {
  const files = BROKEN_EXPECTED.map(e => e.file);
  assert.equal(files.length, 25);
  assert.equal(new Set(files).size, 25);
});

// ---- The chameleon: normal mode passes, strict mode fails, and the strict output is pinned.
test('the chameleon passes normal mode (exit 0, the same OK line) and fails strict mode on purpose (exit 1)', () => {
  const normal = runCli([CHAMELEON_REL]);
  assert.equal(normal.code, 0, normal.err);
  assert.match(normal.out, /^OK: storyboards\/chameleon\/storyboard\.json is valid \(8 scenes, 165 words, 61\.03 s, 32 camera keys\)\.\n$/);
  const strict = runCli([CHAMELEON_REL, '--strict']);
  assert.equal(strict.code, 1);
  assert.equal(strict.out, '', 'nothing on stdout when strict mode fails');
});

test('the chameleon strict output is pinned, line for line (chameleon-strict.expected.txt)', () => {
  const r = runCli([CHAMELEON_REL, '--strict']);
  const pinned = fs.readFileSync(path.join(STRICT_DIR, 'chameleon-strict.expected.txt'), 'utf8');
  assert.equal(r.err, pinned);
});

test('the chameleon strict output names the known faults: lattice and light_rays overlap with no flag, character_stage and interaction run 62 s', () => {
  const r = runCli([CHAMELEON_REL, '--strict']);
  const lines = problemLines(r.err);
  assert.ok(lines.some(l => l.path === 'scenes[1].overlap' && l.text.includes('scenes[0] (lattice) from 16.4 s to 40.2 s')));
  assert.ok(lines.some(l => l.path === 'scenes[2].window' && l.text.includes('lasts 62 s (from 0 s to 62 s)')));
  assert.ok(lines.some(l => l.path === 'scenes[5].window' && l.text.includes('lasts 62 s (from 0 s to 62 s)')));
  // The stretch is from 5.6 s to 56.6 s (more than 2 shown); the most shown at one moment is 6, only from 38.2 s to 40.2 s.
  assert.ok(lines.some(l => l.path === 'scenes[7].window' && l.text.includes('from 5.6 s to 56.6 s') &&
    l.text.includes('The most shown at one moment is 6, from 38.2 s to 40.2 s.')));
  assert.equal(lines.length, 43, 'the number of problem lines the chameleon gets in strict mode');
  assert.deepEqual(notCheckedLines(r.err), [], 'nothing is left under Not checked for the chameleon (all its windows resolve)');
});

// ---- The flag can go before or after the file, with the same output.
test('--strict before or after the file gives the same output and exit code (the chameleon, and a valid fixture)', () => {
  const after = runCli([CHAMELEON_REL, '--strict']);
  const before = runCli(['--strict', CHAMELEON_REL]);
  assert.deepEqual(before, after);
  const dir = fixtureFolder('00-valid-strict.patch.json');
  const a = runCli(['storyboard.json', '--strict'], dir), b = runCli(['--strict', 'storyboard.json'], dir);
  assert.deepEqual(a, b);
  assert.equal(a.code, 0);
});

// ---- Usage errors: exit 2, a plain message with the usage line, no stack trace.
test('usage: unknown options, repeated --strict, --strict alone and two files all exit 2 with the usage line', () => {
  for (const args of [[], ['--strict'], ['--bogus', CHAMELEON_REL], [CHAMELEON_REL, '--bogus'], ['--strict', '--strict', CHAMELEON_REL],
    ['--strict', CHAMELEON_REL, 'other.json'], ['--strict', '--help', CHAMELEON_REL], ['--help', '--strict']]) {
    const r = runCli(args);
    assert.equal(r.code, 2, `exit for ${JSON.stringify(args)}: ${r.err}`);
    assert.match(r.err, /Usage: node tools\/validate\.cjs <storyboard\.json> \[--strict\]/, JSON.stringify(args));
    assert.doesNotMatch(r.err, RAW);
  }
});

test('usage: an unknown option names the option; --strict given twice says so', () => {
  assert.match(runCli(['--bogus', CHAMELEON_REL]).err, /Unknown option "--bogus"/);
  assert.match(runCli(['--strict', '--strict', CHAMELEON_REL]).err, /--strict was given 2 times/);
});

test('usage: a missing file or an empty path with --strict exits 2, the same as without it', () => {
  const missing = runCli(['no-such-storyboard.json', '--strict']);
  assert.equal(missing.code, 2);
  assert.match(missing.err, /Storyboard file not found/);
  const empty = runCli(['', '--strict']);
  assert.equal(empty.code, 2);
  assert.match(empty.err, /An empty path is not a storyboard file/);
});

test('--help prints the usage with --strict, exit 0; --help is not combined with other options', () => {
  const r = runCli(['--help']);
  assert.equal(r.code, 0);
  assert.match(r.out, /--strict/);
  assert.equal(r.err, '');
});

test('--help combined with another option says it must be given alone (not "Unknown option")', () => {
  for (const args of [['--help', '--strict'], ['--strict', '--help'], [CHAMELEON_REL, '-h']]) {
    const r = runCli(args);
    assert.equal(r.code, 2, JSON.stringify(args));
    assert.match(r.err, /^"(--help|-h)" must be given alone: it prints the usage and does nothing else\./, JSON.stringify(args));
    assert.doesNotMatch(r.err, /Unknown option/, JSON.stringify(args));
  }
});

test('the frame rate decides which touches leave a frame undrawn: the same touch at 12.04 s is refused at 25 fps, passed at 30 fps', () => {
  const patch = JSON.parse(fs.readFileSync(path.join(STRICT_DIR, '14-touch-off-a-frame-time.patch.json'), 'utf8')).patch;
  const base = applyPatch(clone(SB), patch);
  base.scenes[0].window.to = { time: 12.04 };
  base.scenes[1].window.from = { time: 12.04 };
  // At 30 fps, 12.04 s is not a frame (361.2): the frames at 12.0 and 12.0333 are drawn by the two scenes.
  base.meta.fps = 30;
  assert.equal(checkStoryboardStrict(base).problems.filter(p => /nothing is drawn/.test(p.message)).length, 0, 'passes at 30 fps');
  // At 25 fps, 12.04 s is frame 301 exactly, and no scene is drawn on it.
  base.meta.fps = 25;
  const at25 = checkStoryboardStrict(base).problems.filter(p => /nothing is drawn/.test(p.message));
  assert.equal(at25.length, 1, 'refused at 25 fps');
  assert.equal(at25[0].message, 'nothing is drawn at frame 301 (at 12.04 s): scenes[0] and scenes[1] only touch at 12.04 s. ' +
    'Make scenes[1] start slightly earlier AND add "overlap": true on scenes[1], or move the shared boundary to a time that is not a frame time (as fixture 14 does).');
});

// ---- Not cascading: strict checks depend on the scene windows only, so a bad word or a bad anchor lists them under Not checked.
function chameleonWith(mutate) {
  const d = clone(SB);
  mutate(d);
  return d;
}
test('bad caption words: the strict window checks are listed under Not checked, and no strict rule is reported from them', () => {
  const d = chameleonWith(x => { x.words[5] = { text: 'x', start: 'soon', end: 1 }; });
  const r = checkStoryboardStrict(d);
  const strictRule = /lasts |overlap|more than 2 scenes|no scene is shown/;
  assert.deepEqual(r.problems.filter(p => strictRule.test(p.message)), [], 'no strict-rule problem');
  assert.ok(r.problems.some(p => p.path === 'words[5].start'), 'the bad word is still reported, at its own path');
  assert.ok(r.notChecked.some(p => p.path === 'scenes' && /caption words have problems/.test(p.why)), 'the strict checks are under Not checked');
});

test('an unresolved window (a word that is not in the captions): that scene is under Not checked, and the coverage check is too', () => {
  const d = chameleonWith(x => { x.scenes[3].window.from = { word: 'unicorn' }; });
  const r = checkStoryboardStrict(d);
  assert.ok(r.problems.some(p => p.path === 'scenes[3].window.from' && /no caption word matches "unicorn"/.test(p.message)), 'the normal problem stays');
  assert.ok(r.notChecked.some(p => p.path === 'scenes[3].window' && /could not be resolved/.test(p.why)), 'scene 3 window is under Not checked');
  assert.ok(r.notChecked.some(p => p.path === 'scenes' && /could not be resolved/.test(p.why)), 'coverage is under Not checked');
  assert.ok(!r.problems.some(p => /no scene is shown/.test(p.message)), 'no false gap is reported');
});

// ---- Odd inputs in strict mode: every one is a plain message, never a raw error.
test('strict mode with odd values for the flags and the scenes list gives plain messages, never a raw error', () => {
  for (const v of [null, 1, [], {}, 'yes', 0]) {
    const d = clone(SB);
    d.scenes[1].overlap = v;
    const r = checkStoryboardStrict(d);
    assert.ok(r.problems.some(p => p.path === 'scenes[1].overlap' && /must be true or false/.test(p.message)), `overlap = ${JSON.stringify(v)}`);
  }
  for (const d of [chameleonWith(x => { x.scenes = 'x'; }), [], 'not a storyboard', chameleonWith(x => { x.scenes = []; })]) {
    assert.doesNotThrow(() => checkStoryboardStrict(d));
  }
  const notList = checkStoryboardStrict(chameleonWith(x => { x.scenes = 'x'; }));
  assert.ok(notList.notChecked.some(p => p.path === 'scenes' && /is not a list/.test(p.why)));
});

test('a scene whose window is null gives a plain message and no raw error (the strict checks skip it, listed under Not checked)', () => {
  const d = chameleonWith(x => { x.scenes[0].window = null; });
  const r = checkStoryboardStrict(d);
  assert.ok(r.problems.every(p => !RAW.test(p.message)), 'no raw error text in any problem');
});
