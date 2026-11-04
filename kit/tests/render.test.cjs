// Render command checks. Run with: node --test tests/   (from the kit folder)
// These tests do not render frames, except the --no-audio test, which renders a few tiny frames.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const RENDER = path.join(KIT, 'tools', 'render.cjs');

test('render stops before rendering when the voice file named in meta.audio is missing', () => {
  const dir = tmpDir('kit-render-novoice-');
  // Copy only the storyboard: meta.audio names voice.mp3, which is not beside it.
  fs.copyFileSync(SB_FILE, path.join(dir, 'storyboard.json'));
  const work = path.join(dir, 'work');
  const out = path.join(dir, 'out', 'video.mp4');
  const r = spawnSync(process.execPath, [RENDER, '--storyboard', path.join(dir, 'storyboard.json'), '--chunks', '2',
    '--out', out, '--work', work], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /RENDER ERROR: voice file named in the storyboard not found: .*voice\.mp3/);
  assert.doesNotMatch(r.stderr, /FAILED|\n\s+at /, 'the message must be clean, without a stack trace');
  assert.equal(r.stdout, '', 'nothing may be rendered or printed as a summary');
  assert.equal(fs.existsSync(work), false, 'no render work folder may be created');
  assert.equal(fs.existsSync(out), false, 'no video may be written');
});

test('render with --no-audio does not need the voice file', () => {
  const dir = tmpDir('kit-render-noaudio-');
  fs.copyFileSync(SB_FILE, path.join(dir, 'storyboard.json'));  // no voice.mp3 beside it, and it is not needed
  const out = path.join(dir, 'short.mp4');
  const r = spawnSync(process.execPath, [RENDER, '--storyboard', path.join(dir, 'storyboard.json'), '--no-audio',
    '--duration', '0.2', '--width', '108', '--height', '192', '--out', out, '--work', path.join(dir, 'work')],
  { encoding: 'utf8', timeout: 300000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /RENDER_DONE frames=6 /);
  assert.ok(fs.statSync(out).size > 0, 'video file written');
});

test('render with a relative --work and --out (run from another folder) joins two chunks and writes the video', () => {
  // The chunk list must point at real files; a relative --work used to break the join step.
  const dir = tmpDir('kit-render-relwork-');
  fs.copyFileSync(SB_FILE, path.join(dir, 'storyboard.json'));
  const r = spawnSync(process.execPath, [RENDER, '--storyboard', path.join(dir, 'storyboard.json'), '--no-audio',
    '--duration', '1', '--width', '270', '--height', '480', '--chunks', '2', '--work', 'wk', '--out', 'o1/x.mp4'],
  { encoding: 'utf8', timeout: 300000, cwd: dir });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /RENDER_DONE frames=30 /);
  assert.doesNotMatch(r.stderr, /Error opening input/);
  assert.ok(fs.statSync(path.join(dir, 'o1', 'x.mp4')).size > 0, 'video written next to the working folder');
  assert.ok(fs.existsSync(path.join(dir, 'wk', 'run', 'chunks.txt')), 'work folder created under the given relative path');
});

test('render stops with a USAGE line (exit 2, no stack trace) when a flag has no value after it', () => {
  const r = spawnSync(process.execPath, [RENDER, '--storyboard', SB_FILE, '--out'], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /USAGE: --out needs a value/);
  assert.doesNotMatch(r.stderr, /FAILED|\n\s+at /, 'a clean message, no stack trace');
  const r2 = spawnSync(process.execPath, [RENDER, '--storyboard', SB_FILE, '--out', '--chunks', '2'], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r2.status, 2, r2.stdout + r2.stderr);
  assert.match(r2.stderr, /USAGE: --out needs a value/);
  assert.equal(r.stdout, '', 'nothing rendered');
});

test('render refuses names that are not options, even ones JavaScript objects have (--constructor, --toString): USAGE, exit 2', () => {
  for (const flag of ['--constructor', '--toString', '--__proto__']) {
    const r = spawnSync(process.execPath, [RENDER, '--storyboard', SB_FILE, flag, '1'], { encoding: 'utf8', timeout: 120000 });
    assert.equal(r.status, 2, `${flag}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, new RegExp(`USAGE: unknown option ${flag}`), flag);
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
  }
});

test('every render option that takes a value refuses a missing one (last on the line, or another option right after it)', () => {
  // The option list is the value options in parseArgs (DEFAULTS, minus the on/off switches). Each one is tested in two
  // places: as the last item, and followed by "--no-audio". Nothing is rendered: the check happens before any work.
  const valueOptions = ['method', 'quality', 'raf', 'chunks', 'startSec', 'duration', 'fps', 'width', 'height', 'dpr', 'crf',
    'preset', 'out', 'first', 'count', 'tag', 'storyboard', 'chrome', 'ffmpeg', 'work', 'results'].map(k => '--' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()));
  const base = ['--storyboard', SB_FILE];
  for (const flag of valueOptions) {
    const cases = [[...base, flag], [...base, flag, '--no-audio']];
    for (const args of cases) {
      const r = spawnSync(process.execPath, [RENDER, ...args], { encoding: 'utf8', timeout: 120000 });
      assert.equal(r.status, 2, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, new RegExp(`USAGE: ${flag} needs a value`), args.join(' '));
      assert.doesNotMatch(r.stderr, /FAILED|\n\s+at /, 'a clean message, no stack trace');
      assert.equal(r.stdout, '', 'nothing rendered');
    }
  }
});

test('render gives its own message for negative numbers (not "needs a value"): --duration -1, --chunks -1', () => {
  const dir = tmpDir('kit-render-negative-');
  const out = path.join(dir, 'out.mp4');
  const cases = [
    [['--duration', '-1'], /USAGE: --duration must be a number above 0 \(seconds\) \(you gave "-1"\)/],
    [['--chunks', '-1'], /USAGE: --chunks must be a whole number of 1 or more \(you gave "-1"\)/],
  ];
  for (const [extra, expected] of cases) {
    const r = spawnSync(process.execPath, [RENDER, '--storyboard', SB_FILE, '--out', out, ...extra], { encoding: 'utf8', timeout: 120000 });
    assert.equal(r.status, 2, `${extra.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, expected, extra.join(' '));
    assert.doesNotMatch(r.stderr, /needs a value/, 'a negative number is a value, not a missing one');
    assert.equal(fs.existsSync(out), false, 'no video for a refused run');
  }
});

test('render gives a USAGE line (exit 2, no stack trace) for a missing --storyboard, a missing storyboard file and an unknown option', () => {
  const dir = tmpDir('kit-render-usage-');
  const out = path.join(dir, 'out.mp4');
  const cases = [
    [['--out', out], /USAGE: --storyboard <file> is required/],
    [['--storyboard', path.join(dir, 'nope.json'), '--out', out], /USAGE: .*nope\.json: Storyboard file not found/],
    [['--storyboard', SB_FILE, '--out', out, '--frobnicate', '1'], /USAGE: unknown option --frobnicate/],
  ];
  for (const [args, expected] of cases) {
    const r = spawnSync(process.execPath, [RENDER, ...args], { encoding: 'utf8', timeout: 120000 });
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, expected, args.join(' '));
    assert.doesNotMatch(r.stderr, /FAILED|\n\s+at /, 'a clean message, no stack trace');
    assert.equal(fs.existsSync(out), false, 'no video for a refused run');
  }
});

test('render refuses a capture method it does not know (exit 2, USAGE line, nothing rendered)', () => {
  const dir = tmpDir('kit-render-method-');
  const out = path.join(dir, 'out.mp4');
  const r = spawnSync(process.execPath, [RENDER, '--storyboard', SB_FILE, '--method', 'foo', '--out', out, '--work', path.join(dir, 'work')],
    { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /USAGE: --method must be one of png, jpeg, cdp-jpeg, raw \(you gave "foo"\)/);
  assert.doesNotMatch(r.stderr, /FAILED|\n\s+at /, 'a clean message, no stack trace');
  assert.equal(r.stdout, '', 'nothing rendered');
  assert.equal(fs.existsSync(path.join(dir, 'work')), false, 'no work folder for a refused run');
});

test('render refuses bad numeric options with exit code 2, a USAGE line, and no work before it', () => {
  const cases = [
    [['--chunks', '0', '--duration', '1'], /USAGE: --chunks must be a whole number of 1 or more \(you gave "0"\)/],
    [['--duration', 'abc'], /USAGE: --duration must be a number above 0 \(seconds\) \(you gave "abc"\)/],
    [['--duration', '1e400'], /USAGE: --duration must be a number above 0/],
    [['--fps', '29.97'], /USAGE: --fps must be a whole number above 0 \(you gave "29.97"\)/],
    [['--width', '109'], /USAGE: --width must be a whole number above 0 that is even \(you gave "109"\)/],
    [['--height', '0'], /USAGE: --height must be a whole number above 0 that is even \(you gave "0"\)/],
    [['--quality', '101'], /USAGE: --quality must be a whole number from 1 to 100/],
    [['--crf', '-1'], /USAGE: --crf must be a whole number from 0 to 51/],
    [['--start-sec', '-2'], /USAGE: --start-sec must be a number of 0 or more/],
    [['--dpr', '0'], /USAGE: --dpr must be a number above 0/],
    [['--raf', '1.5'], /USAGE: --raf must be a whole number of 0 or more/],
    [['--duration', '0.01'], /USAGE: the duration \(0\.01 s\) at 30 frames per second gives no frames/],
    [['--chunks', '7', '--duration', '0.2'], /USAGE: --chunks 7 is more than the 6 frames in the video/],
  ];
  for (const [extra, expected] of cases) {
    const dir = tmpDir('kit-render-badnum-');
    fs.copyFileSync(SB_FILE, path.join(dir, 'storyboard.json'));
    const work = path.join(dir, 'work');
    const out = path.join(dir, 'out.mp4');
    const r = spawnSync(process.execPath, [RENDER, '--storyboard', path.join(dir, 'storyboard.json'), '--no-audio',
      '--out', out, '--work', work, ...extra], { encoding: 'utf8', timeout: 120000 });
    assert.equal(r.status, 2, `${extra.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, expected, extra.join(' '));
    assert.doesNotMatch(r.stderr, /FAILED|\n\s+at /, 'a clean message, no stack trace');
    assert.equal(r.stdout, '', 'nothing rendered');
    assert.equal(fs.existsSync(work), false, 'no work folder for a refused run');
    assert.equal(fs.existsSync(out), false, 'no video for a refused run');
  }
});
