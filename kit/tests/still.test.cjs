// The stills tool (kit/tools/still.cjs): its command-line checks and file names (no browser), and one real render of a small
// storyboard in one browser (two frames: a PNG of the default size, one per time, and the two frames differ).
// Run with: node --test tests/still.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { PNG } = require('pngjs');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { parseArgs, plan } = require('../tools/still.cjs');
const { UsageError } = require('../tools/common.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const STILL = path.join(KIT, 'tools', 'still.cjs');
const STILLS_SB = path.join(KIT, 'storyboards', 'sky-blue', 'stills', 'planet_atmosphere.json');

// A small storyboard: 2 s, 540 by 960, one ground view of the sea whose sky turns from blue to green-yellow.
const SMALL = {
  schema_version: 1,
  meta: { title: 'Still test', audio: 'voice.mp3', duration: 2, fps: 30, canvas: { width: 540, height: 960 } },
  stars: false,
  chapter_tags: false,
  captions: { max_words: 4, max_chars: 22, comma_break_min_chars: 11, active_scale: 1.06, gap_em: 0.5, base_color: '#ffffff',
    active_color: '#ffe14d', bottom_percent: 9, tag_top_percent: 6 },
  words: [{ text: 'Blue', start: 0, end: 0.5 }, { text: 'sky', start: 0.5, end: 1 }, { text: 'alien', start: 1, end: 1.8 }],
  chapters: [{ text: 'Still test', start: 0, end: 2 }],
  sets: { A: 0, S: 40, L: 80, T: 120, P: 160 },
  lights: { blend: 0.5, moods: [{ at: { time: 0 }, key: { colour: '#ffffff', intensity: 2 }, rim: { colour: '#66aaff', intensity: 1 },
    ambient: 0.6, background: '#0b2d4f' }], fog: false },
  camera: { mode: 'raw', view: { height: 1, shift: 0 }, keys: [
    { at: { time: 0 }, set: 'A', pos: [0, 1.5, 7], target: [0, 1.6, -30], ease: 'linear' },
    { at: { time: 2 }, set: 'A', pos: [0, 1.5, 7], target: [0, 1.6, -30], ease: 'linear' },
  ] },
  scenes: [{ type: 'planet_atmosphere', window: { from: { time: 0 }, to: { time: 2 } }, set: 'A', params: { view: 'ground',
    sky: { keys: [{ at: { time: 0 }, zenith: '#2f6fc4', horizon: '#bfe0f5' }, { at: { word: 'alien' }, zenith: '#7fb83a', horizon: '#e6ef8a' }] } } }],
};

// The PNG's width and height (read from its header) and its decoded pixels.
function readPng(file) {
  const buf = fs.readFileSync(file);
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${file} starts with the PNG signature`);
  return PNG.sync.read(buf);
}

test('the option reader takes the values and refuses an unknown option, and a flag with no value (USAGE, exit 2)', () => {
  const a = parseArgs(['--storyboard', 'x.json', '--time', '2', '--time', '7.9', '--out', 'o', '--width', '540', '--height', '960']);
  assert.equal(a.storyboard, 'x.json');
  assert.deepEqual(a.times, ['2', '7.9']);
  assert.equal(a.out, 'o');
  assert.throws(() => parseArgs(['--nope', '1']), err => err instanceof UsageError && /unknown option --nope/.test(err.message));
  assert.throws(() => parseArgs(['--time']), err => err instanceof UsageError && /--time needs a value/.test(err.message));
  assert.throws(() => parseArgs(['--time', '--out', 'o']), err => err instanceof UsageError && /--time needs a value/.test(err.message));
});

test('the command line is checked before anything renders: times, sizes, the .png rule and the duplicates', () => {
  const sb = loadStoryboard(STILLS_SB);
  const base = ['--storyboard', STILLS_SB, '--out', 'folder'];
  const bad = {
    'no --time at all': [['--storyboard', STILLS_SB, '--out', 'folder'], /at least one --time/],
    'no --out': [['--storyboard', STILLS_SB, '--time', '2'], /--out <png-or-folder> is required/],
    'a negative time': [[...base, '--time', '-1'], /--time must be a number of 0 or more/],
    'a time that is not a number': [[...base, '--time', 'soon'], /--time must be a number of 0 or more/],
    'a time after the end': [[...base, '--time', '60'], /--time 60 is after the end of the storyboard \(51\.36 s\)/],
    'the same time twice': [[...base, '--time', '2', '--time', '2'], /--time 2 is given twice/],
    'an odd width': [[...base, '--time', '2', '--width', '541'], /--width must be a whole number above 0 that is even/],
    'a .png file with two times': [['--storyboard', STILLS_SB, '--time', '2', '--time', '3', '--out', 'one.png'], /give exactly one --time/],
  };
  for (const [name, [argv, re]] of Object.entries(bad)) {
    assert.throws(() => plan(parseArgs(argv), sb), err => err instanceof UsageError && re.test(err.message), name);
  }
  // The file names: one .png file for one time, and <storyboard name>-<time>.png in a folder (the time as a number: 7.9, 49).
  const one = plan(parseArgs(['--storyboard', STILLS_SB, '--time', '7.9', '--out', path.join('a', 'b.png')]), sb);
  assert.deepEqual(one.files, [path.resolve('a', 'b.png')]);
  assert.equal(one.width, 1080, 'default width is the canvas width');
  assert.equal(one.height, 1920, 'default height is the canvas height');
  const many = plan(parseArgs(['--storyboard', STILLS_SB, '--time', '2', '--time', '7.9', '--time', '49', '--out', 'stills', '--width', '540', '--height', '960']), sb);
  assert.deepEqual(many.files.map(f => path.basename(f)), ['planet_atmosphere-2.png', 'planet_atmosphere-7.9.png', 'planet_atmosphere-49.png']);
  assert.equal(many.width, 540);
  assert.equal(many.height, 960);
});

test('the command line exits with 2 (USAGE) for a mistake, and 1 for a storyboard that is missing', () => {
  const r = spawnSync(process.execPath, [STILL, '--storyboard', STILLS_SB, '--time', '2', '--out', 'x', '--width', '541'],
    { encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /^USAGE: --width must be/m);
  assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
  const m = spawnSync(process.execPath, [STILL, '--storyboard', path.join(KIT, 'nope.json'), '--time', '2', '--out', 'x'],
    { encoding: 'utf8', timeout: 60000 });
  assert.equal(m.status, 1, m.stdout + m.stderr);
  assert.match(m.stderr, /STILL ERROR: Storyboard file not found/);
});

test('one browser job: a small storyboard gives one PNG per time at the canvas size, and the two frames differ', () => {
  const dir = tmpDir('kit-still-');
  const sbFile = path.join(dir, 'small.json');
  fs.writeFileSync(sbFile, JSON.stringify(SMALL));
  const out = path.join(dir, 'stills');
  const r = spawnSync(process.execPath, [STILL, '--storyboard', sbFile, '--time', '0.5', '--time', '1.5', '--out', out],
    { encoding: 'utf8', timeout: 300000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const lines = r.stdout.split('\n').filter(l => l.startsWith('STILL '));
  assert.equal(lines.length, 2, r.stdout);
  assert.match(lines[0], /size=540x960/);
  const a = path.join(out, 'small-0.5.png'), b = path.join(out, 'small-1.5.png');
  const pa = readPng(a), pb = readPng(b);
  assert.equal(pa.width, 540);
  assert.equal(pa.height, 960);
  assert.equal(pb.width, 540);
  assert.equal(pb.height, 960);
  assert.equal(Buffer.compare(pa.data, pb.data) === 0, false, 'the sky colour differs at 0.5 s and 1.5 s');
  assert.ok(fs.statSync(a).size > 1000, 'a real picture, not an empty file');
  assert.equal(r.stderr.trim(), '', 'nothing on stderr');
});
