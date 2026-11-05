// Regression harness end to end (starts Chrome, so these take a few minutes). Run with: node --test tests/
// The harness runs two runs by default: "main" (tag line hidden in both pages) and "tag-code" (tag line visible in both).
// Each run writes into its own folder inside --out (out/main, out/tag-code). Tests that check one run use --only.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const { buildHtml } = require('../tools/build.cjs');
const common = require('../tools/common.cjs');
const { tmpDir, tmpTemplateCopy } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const TEMPLATE = path.join(KIT, 'template', 'index.html');
const BUILD = path.join(KIT, 'tools', 'build.cjs');
const REGRESS = path.join(KIT, 'tools', 'regress.cjs');
const REFERENCE = common.REFERENCE;
const clone = o => JSON.parse(JSON.stringify(o));

function runRegress(args) {
  const r = spawnSync(process.execPath, [REGRESS, ...args], { encoding: 'utf8', timeout: 600000 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
function readReport(dir) { return JSON.parse(fs.readFileSync(path.join(dir, 'regress-report.json'), 'utf8')); }

// A copy of the storyboard in a new folder, with the "are" caption word moved 0.3 s later.
function shiftedAreStoryboard(prefix) {
  const dir = tmpDir(prefix);
  const sb = clone(loadStoryboard(SB_FILE).data);
  const idx = sb.words.findIndex(w => w.text === 'are' && w.start === 7.9);
  assert.ok(idx >= 0, 'the test word must exist');
  sb.words[idx].start = Math.round((sb.words[idx].start + 0.3) * 1000) / 1000;
  sb.words[idx].end = Math.round((sb.words[idx].end + 0.3) * 1000) / 1000;
  fs.copyFileSync(path.join(KIT, 'storyboards', 'chameleon', 'voice.mp3'), path.join(dir, 'voice.mp3'));
  fs.writeFileSync(path.join(dir, 'storyboard.json'), JSON.stringify(sb, null, 1));
  return path.join(dir, 'storyboard.json');
}

// Every 14th caption word start plus 0.03 s: 12 timestamps spread over the video, each just after a word starts.
function sampleAfterWordStarts() {
  const starts = loadStoryboard(SB_FILE).data.words.map(w => w.start);
  const picked = [];
  for (let i = 0; i < starts.length; i += 14) picked.push(Math.round((starts[i] + 0.03) * 1000) / 1000);
  return picked;
}

test('regress passes in both runs when the candidate is the template with the real storyboard (zero differing pixels)', () => {
  const out = tmpDir('kit-regress-pass-');
  const r = runRegress(['--storyboard', SB_FILE, '--times', '0.1,8,22,45,60.9', '--out', out]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /RUN main RESULT: PASS: 5 of 5 frames passed/);
  assert.match(r.out, /RUN tag-code RESULT: PASS: 5 of 5 frames passed/);
  assert.match(r.out, /REGRESS PASS: 2 of 2 runs passed/);
  const main = readReport(path.join(out, 'main'));
  const code = readReport(path.join(out, 'tag-code'));
  for (const f of main.frames) {
    assert.equal(f.diffPixels, 0, `main frame ${f.t}`);
    assert.equal(f.captionsOk, true, `main frame ${f.t}`);
    assert.equal(f.referenceTag, 'hidden', `main run: the reference tag line is hidden at ${f.t}`);
    assert.equal(f.candidateTag, 'hidden', `main run: the kit tag line is hidden at ${f.t}`);
  }
  for (const f of code.frames) {
    assert.equal(f.diffPixels, 0, `tag-code frame ${f.t}`);
    assert.equal(f.captionsOk, true, `tag-code frame ${f.t}`);
    assert.notEqual(f.referenceTag, 'hidden', `tag-code run: the reference tag line is shown at ${f.t}`);
    assert.equal(f.candidateTag, f.referenceTag, `tag-code run: same tag line at ${f.t}`);
  }
  assert.equal(main.settings.referenceTagLine, 'hidden (harness style)');
  assert.equal(code.settings.referenceTagLine, 'visible (untouched)');
  assert.equal(code.settings.candidateChapterTags, true);
  assert.equal(main.settings.candidateChapterTags, false);
});

test('regress passes on the built page (main run: storyboard inlined, voice file beside it)', () => {
  const build = tmpDir('kit-regress-build-');
  const b = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--out-dir', build, '--name', 'built'], { encoding: 'utf8' });
  assert.equal(b.status, 0, b.stdout + b.stderr);
  const r = runRegress(['--cand', path.join(build, 'built.html'), '--only', 'main', '--times', '2,30', '--out', tmpDir('kit-regress-bout-')]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /REGRESS PASS: 1 of 1 runs passed/);
});

test('a built page cannot take the tag-code run when --storyboard asks for a different setting (exit 2, clear message)', () => {
  const build = tmpDir('kit-regress-built-tc-');
  const b = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--out-dir', build, '--name', 'built'], { encoding: 'utf8' });
  assert.equal(b.status, 0, b.stdout + b.stderr);
  const r = runRegress(['--cand', path.join(build, 'built.html'), '--storyboard', SB_FILE, '--only', 'tag-code', '--times', '2',
    '--out', tmpDir('kit-regress-built-tc-out-')]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /SETUP ERROR: the candidate page has its own storyboard data .*Use --only main for built pages/);
});

test('the reference page matches itself at dense timestamps (tag-code run, 12 caption word starts + 0.03 s, two browsers)', () => {
  // Before the motion override this exact kind of check failed at random: a capture just after a word start landed in
  // the 0.08 s transition. With the override on by default it must give zero differing pixels.
  const times = sampleAfterWordStarts();
  const out = tmpDir('kit-regress-dense-ref-');
  const r = runRegress(['--storyboard', SB_FILE, '--cand', REFERENCE, '--only', 'tag-code', '--times', times.join(','), '--out', out]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /RUN tag-code RESULT: PASS: 12 of 12 frames passed/);
  const report = readReport(path.join(out, 'tag-code'));
  for (const f of report.frames) assert.equal(f.diffPixels, 0, `frame ${f.t}`);
  assert.equal(report.settings.cssMotion, 'off (harness override, default)');
});

test('the kit template matches the reference at the same dense timestamps, in both runs (zero differing pixels)', () => {
  const times = sampleAfterWordStarts();
  const out = tmpDir('kit-regress-dense-tpl-');
  const r = runRegress(['--storyboard', SB_FILE, '--times', times.join(','), '--out', out]);
  assert.equal(r.code, 0, r.out);
  for (const run of ['main', 'tag-code']) {
    const report = readReport(path.join(out, run));
    for (const f of report.frames) assert.equal(f.diffPixels, 0, `${run} frame ${f.t}`);
  }
});

test('the motion override works: CSS transitions are off in both pages by default, on with --keep-motion, and each run says so', async () => {
  // Page level: a test element with the same transition as the caption words.
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    // The caption-word rule sets two transitions (transform and opacity, .08 s each) when motion is on.
    for (const [noMotion, expected] of [[true, '0s'], [false, '0.08s, 0.08s']]) {
      const { page } = await common.openPage(browser, REFERENCE, { width: 540, height: 960, noMotion, errors: [] });
      const dur = await page.evaluate(() => {
        const el = document.createElement('div');
        el.className = 'w';
        document.body.appendChild(el);
        return getComputedStyle(el).transitionDuration;
      });
      assert.equal(dur, expected, `noMotion=${noMotion}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  // Run level: the default run prints the override; --keep-motion turns it off and prints a NOTE; the report records it.
  const out1 = tmpDir('kit-regress-motion-on-');
  const r1 = runRegress(['--storyboard', SB_FILE, '--times', '8', '--out', out1]);
  assert.equal(r1.code, 0, r1.out);
  assert.match(r1.out, /CSS motion: OFF in both pages \(harness override, on by default\)/);
  assert.equal(readReport(path.join(out1, 'main')).settings.cssMotion, 'off (harness override, default)');
  const out2 = tmpDir('kit-regress-motion-keep-');
  const r2 = runRegress(['--storyboard', SB_FILE, '--times', '8', '--keep-motion', '--out', out2]);
  assert.match(r2.out, /NOTE: CSS motion is ON \(--keep-motion\)/);
  assert.doesNotMatch(r2.out, /CSS motion: OFF/);
  assert.equal(readReport(path.join(out2, 'main')).settings.cssMotion, 'on (--keep-motion)');
});

test('regress FAILS when one caption word is shifted by 0.3 s, and writes diff and side-by-side images', () => {
  // The word "are" (starts at 7.9 s) is moved 0.3 s later. At t = 8 s the reference shows "are" as the active word,
  // the shifted page shows "skin".
  const sbFile = shiftedAreStoryboard('kit-regress-shift-');
  const out = tmpDir('kit-regress-fail-');
  const r = runRegress(['--storyboard', sbFile, '--only', 'main', '--times', '8', '--out', out]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /REGRESS FAIL/);
  assert.match(r.out, /FAIL \(.*captions\)/);
  const report = readReport(path.join(out, 'main'));
  assert.equal(report.frames[0].captionsOk, false);
  assert.match(report.frames[0].captionProblem, /active word: "are" vs "skin"/);
  assert.ok(fs.existsSync(path.join(out, 'main', 'diff_8_000.png')), 'diff image written');
  assert.ok(fs.existsSync(path.join(out, 'main', 'side_8_000.png')), 'side-by-side image written');
});

test('captions-only mode is fast and checks captions only: passes on the template, fails on the shifted word with no pictures', () => {
  const out1 = tmpDir('kit-regress-capsonly-ok-');
  const r1 = runRegress(['--storyboard', SB_FILE, '--captions-only', '--only', 'main', '--every', '1', '--out', out1]);
  assert.equal(r1.code, 0, r1.out);
  assert.match(r1.out, /captions only \(no pixels compared\)/);
  assert.match(r1.out, /RUN main RESULT: PASS: 62 of 62 frames passed \(captions only\)/);
  const rep1 = readReport(path.join(out1, 'main'));
  assert.equal(rep1.settings.mode, 'captions only');
  assert.equal(rep1.frames[0].diffPixels, null, 'no pixel numbers in captions-only mode');
  assert.ok(rep1.frames.every(f => f.captionsOk), 'every timestamp has the same caption state');

  const out2 = tmpDir('kit-regress-capsonly-fail-');
  const r2 = runRegress(['--storyboard', shiftedAreStoryboard('kit-regress-capsonly-sb-'), '--captions-only', '--only', 'main',
    '--times', '8', '--out', out2]);
  assert.equal(r2.code, 1, r2.out);
  assert.match(r2.out, /FAIL \(captions\)/);
  assert.deepEqual(fs.readdirSync(path.join(out2, 'main')).filter(f => /\.png$/.test(f)), [], 'no images in captions-only mode');
});

test('captions-only with no --only runs both runs (main and tag-code), and both pass on the template', () => {
  const out = tmpDir('kit-regress-capsonly-both-');
  const r = runRegress(['--storyboard', SB_FILE, '--captions-only', '--times', '0.1,8,22,45,60.9', '--out', out]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /RUN main RESULT: PASS: 5 of 5 frames passed \(captions only\)/);
  assert.match(r.out, /RUN tag-code RESULT: PASS: 5 of 5 frames passed \(captions only\)/);
  assert.match(r.out, /REGRESS PASS: 2 of 2 runs passed/);
});

test('captions-only refuses the pixel options (exit 2, USAGE line)', () => {
  const r = runRegress(['--captions-only', '--full', '--times', '1', '--out', tmpDir('kit-regress-capsonly-usage-')]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /USAGE: --full does not apply with --captions-only/);
  const r2 = runRegress(['--captions-only', '--max-pct', '0.1', '--times', '1', '--out', tmpDir('kit-regress-capsonly-usage2-')]);
  assert.equal(r2.code, 2, r2.out);
  assert.match(r2.out, /USAGE: --tolerance and --max-pct do not apply with --captions-only/);
});

test('when the two screenshots differ in size, the frame still gets a side-by-side image and its sizes are reported', () => {
  // The candidate's stage box is forced to 500 x 900, so its screenshot is a different size from the reference's 540 x 960.
  const tpl = fs.readFileSync(TEMPLATE, 'utf8');
  const dir = tmpTemplateCopy('kit-regress-size-');   // a copy of the whole template folder, so the page's scripts load
  const cand = path.join(dir, 'small.html');
  fs.writeFileSync(cand, tpl.replace('</head>', '<style>#stage{width:500px !important;height:900px !important}</style></head>'));
  const out = tmpDir('kit-regress-size-out-');
  const r = runRegress(['--storyboard', SB_FILE, '--cand', cand, '--only', 'main', '--times', '8', '--out', out]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /FAIL \(size 540x960 vs 500x900\)/);
  assert.ok(fs.existsSync(path.join(out, 'main', 'side_8_000.png')), 'side-by-side written for a size mismatch');
  assert.equal(fs.existsSync(path.join(out, 'main', 'diff_8_000.png')), false, 'no diff image when the sizes differ');
  const rep = readReport(path.join(out, 'main'));
  assert.equal(rep.frames[0].sizeOk, false);
  assert.deepEqual(rep.frames[0].candSize, [500, 900]);
});

test('regress stops with exit code 2 and the page message when the template gets no storyboard', () => {
  const r = runRegress(['--cand', TEMPLATE, '--times', '1', '--out', tmpDir('kit-regress-nostb-')]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /SETUP ERROR: .*No storyboard data loaded/);
});

test('regress stops, and touches nothing, when a run folder holds diff/side images it did not write', () => {
  const out = tmpDir('kit-regress-foreign-');
  fs.mkdirSync(path.join(out, 'main'));
  const mine = path.join(out, 'main', 'diff_mine.png');
  fs.writeFileSync(mine, 'a file the user made');
  const r = runRegress(['--only', 'main', '--times', '1', '--out', out]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /USAGE: .*already holds image files this tool did not write \(diff_mine\.png\)/);
  assert.equal(fs.readFileSync(mine, 'utf8'), 'a file the user made', 'the file must be left alone');
});

test('regress deletes only the images it wrote in an earlier run, and records each image it writes', () => {
  // Run 1: the shifted "are" word makes frame 8 fail, so diff and side images are written and listed.
  const sbFile = shiftedAreStoryboard('kit-regress-own-');
  const out = tmpDir('kit-regress-own-out-');
  const r1 = runRegress(['--storyboard', sbFile, '--only', 'main', '--times', '8', '--out', out]);
  assert.equal(r1.code, 1, r1.out);
  const manifest = path.join(out, 'main', 'regress-written.json');
  assert.deepEqual(JSON.parse(fs.readFileSync(manifest, 'utf8')).sort(), ['diff_8_000.png', 'side_8_000.png']);

  // Run 2: a passing frame in the same folder. The earlier images are ours, so they are removed at the start.
  const r2 = runRegress(['--storyboard', sbFile, '--only', 'main', '--times', '2', '--out', out]);
  assert.equal(r2.code, 0, r2.out);
  assert.equal(fs.existsSync(path.join(out, 'main', 'diff_8_000.png')), false, 'earlier diff image removed');
  assert.equal(fs.existsSync(path.join(out, 'main', 'side_8_000.png')), false, 'earlier side image removed');
  assert.equal(fs.existsSync(manifest), false, 'manifest removed when nothing failed');
});

test('regress rejects bad options with exit code 2', () => {
  const r = runRegress(['--tolerance', '9']);
  assert.equal(r.code, 2);
  assert.match(r.out, /USAGE: --tolerance must be a whole number from 0 to 8/);
  const r2 = runRegress(['--only', 'both']);
  assert.equal(r2.code, 2);
  assert.match(r2.out, /USAGE: --only must be "main" or "tag-code" \(you gave "both"\)/);
});

test('every regress option that takes a value refuses a missing one (last on the line, or another option right after it): USAGE, exit 2', () => {
  // parseArgs runs before any browser starts, so each of these stops at once.
  const valueOptions = ['--ref', '--ref-storyboard', '--cand', '--storyboard', '--every', '--times', '--after-words', '--out',
    '--tolerance', '--max-pct', '--seed', '--chrome', '--only'];
  for (const flag of valueOptions) {
    for (const args of [[flag], [flag, '--full']]) {
      const r = runRegress(args);
      assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
      assert.match(r.out, new RegExp(`USAGE: ${flag} needs a value`), args.join(' '));
      assert.doesNotMatch(r.out, /\n\s+at /, 'no stack trace');
    }
  }
});

test('regress gives its own message for negative numbers (not "needs a value"): --times, --every, --tolerance, --max-pct, --after-words', () => {
  const cases = [
    [['--times', '-1'], /USAGE: --times must be a list of numbers of 0 or more/],
    [['--every', '-1'], /USAGE: --every must be a number above 0/],
    [['--tolerance', '-1'], /USAGE: --tolerance must be a whole number from 0 to 8/],
    [['--max-pct', '-1'], /USAGE: --max-pct must be a number from 0 to 100/],
    [['--after-words', '-0.5'], /USAGE: --after-words must be a number from 0 to 1/],
  ];
  for (const [args, expected] of cases) {
    const r = runRegress(args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, expected, args.join(' '));
    assert.doesNotMatch(r.out, /needs a value/, 'a negative number is a value, not a missing one');
  }
});

test('--after-words needs a storyboard and cannot be combined with --times or --every', () => {
  const r1 = runRegress(['--after-words', '0.03', '--out', tmpDir('kit-regress-aw-a-')]);
  assert.equal(r1.code, 2, r1.out);
  assert.match(r1.out, /USAGE: --after-words needs --storyboard/);
  const r2 = runRegress(['--storyboard', SB_FILE, '--after-words', '0.03', '--every', '1', '--out', tmpDir('kit-regress-aw-b-')]);
  assert.equal(r2.code, 2, r2.out);
  assert.match(r2.out, /USAGE: use only one of --every, --times and --after-words/);
});

test('regress refuses an empty --times entry instead of turning it into 0 s', () => {
  for (const list of ['8,', '8,,9', ',8', '']) {
    const out = tmpDir('kit-regress-emptytimes-');
    const r = runRegress(['--times', list, '--out', out]);
    assert.equal(r.code, 2, `"${list}": ${r.out}`);
    assert.match(r.out, /USAGE: --times has an empty entry/, `"${list}"`);
    assert.equal(fs.existsSync(path.join(out, 'main', 'regress-report.json')), false, 'no report for a refused run');
  }
});

test('the page shows its own message, and regress stops with it, when the storyboard is partial (meta.canvas missing)', () => {
  const dir = tmpDir('kit-regress-partial-');
  const sb = clone(loadStoryboard(SB_FILE).data);
  delete sb.meta.canvas;
  const file = path.join(dir, 'partial.html');
  fs.writeFileSync(file, buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb));
  const r = runRegress(['--cand', file, '--only', 'main', '--times', '1', '--out', tmpDir('kit-regress-partial-out-')]);
  assert.equal(r.code, 2, r.out);
  // A storyboard is present but a field is missing: the heading says it is invalid, not that no data was loaded.
  assert.match(r.out, /SETUP ERROR: .*showed an error instead of starting: Storyboard data is invalid\.[\s\S]*"meta\.canvas\.width" is missing/);
  assert.doesNotMatch(r.out, /No storyboard data loaded/);
  assert.doesNotMatch(r.out, /TypeError/, 'no raw TypeError');
});

test('the default pass rule is strict: a 3 x 3 pixel mark fails; only the opt-in 0.1 % rule lets it through', () => {
  // A small red square is added inside the stage (a few pixels). The default must fail it; the opt-in 0.1 % rule passes it.
  const dir = tmpTemplateCopy('kit-regress-strict-');   // a copy of the whole template folder, so the page's scripts load
  const tpl = fs.readFileSync(TEMPLATE, 'utf8');
  const needle = '<audio id="voice" preload="auto"></audio>';
  assert.equal(tpl.split(needle).length - 1, 1, 'the audio tag must be in the template exactly once');
  const cand = path.join(dir, 'mark.html');
  fs.writeFileSync(cand, tpl.replace(needle,
    '<div style="position:absolute;left:10px;top:10px;width:3px;height:3px;background:#f00"></div>\n  ' + needle));

  const out1 = tmpDir('kit-regress-strict-out-');
  const r1 = runRegress(['--storyboard', SB_FILE, '--cand', cand, '--only', 'main', '--times', '8', '--out', out1]);
  assert.equal(r1.code, 1, r1.out);
  assert.match(r1.out, /tolerance 0, max 0% pixels \(strict: identical render\)/, 'the values used are printed');
  assert.match(r1.out, /RUN main RESULT: FAIL: 0 of 1 frames passed \(tolerance 0, max 0% pixels\)/);
  assert.doesNotMatch(r1.out, /NOTE: noise tolerance/);
  const rep = readReport(path.join(out1, 'main'));
  assert.ok(rep.frames[0].diffPixels > 0 && rep.frames[0].diffPixels <= 518, `differing pixels: ${rep.frames[0].diffPixels}`);
  assert.equal(rep.settings.passRule, 'strict: zero differing pixels');

  // Opt-in: the old 0.1 % allowance (518 pixels at 540 x 960) lets the same mark through, and the run says so.
  const out2 = tmpDir('kit-regress-noise-out-');
  const r2 = runRegress(['--storyboard', SB_FILE, '--cand', cand, '--only', 'main', '--times', '8', '--max-pct', '0.1', '--out', out2]);
  assert.equal(r2.code, 0, r2.out);
  assert.match(r2.out, /NOTE: noise tolerance is ON/);
  assert.match(r2.out, /RUN main RESULT: PASS: 1 of 1 frames passed \(tolerance 0, max 0.1% pixels\)/);
});
