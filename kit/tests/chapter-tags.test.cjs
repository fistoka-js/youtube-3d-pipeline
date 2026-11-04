// The chapter tag line switch (storyboard field chapter_tags). Run with: node --test tests/   (from the kit folder)
// Starts Chrome for the page checks and runs the regression tool for the broken-tag check.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadStoryboard, validateStoryboard } = require('../tools/storyboard.cjs');
const common = require('../tools/common.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB_DIR = path.join(KIT, 'storyboards', 'chameleon');
const SB_FILE = path.join(SB_DIR, 'storyboard.json');
const TEMPLATE = path.join(KIT, 'template', 'index.html');
const REGRESS = path.join(KIT, 'tools', 'regress.cjs');
const clone = o => JSON.parse(JSON.stringify(o));
const sbBase = () => clone(loadStoryboard(SB_FILE).data);

// Chapter times for probes: the middle, 0.15 s after the start (fade-in) and 0.12 s before the end (fade-out).
function probesFor(chapter) {
  return [(chapter.start + chapter.end) / 2, chapter.start + 0.15, chapter.end - 0.12];
}

// Reads what is on screen for the tag line and the caption words at time t (after the page draws time t).
async function readScreen(page, t) {
  await page.evaluate(tt => window.__renderAt(tt), t);
  return page.evaluate(() => {
    const tg = document.getElementById('tag');
    const cs = getComputedStyle(tg);
    return {
      tagDisplay: cs.display,
      tagText: tg.textContent,
      tagOpacity: cs.opacity,
      tagTransform: cs.transform,
      caption: document.getElementById('cap').textContent,
      words: [...document.querySelectorAll('#cap .w')].map(w => {
        const r = w.getBoundingClientRect();
        return { text: w.textContent, cls: w.className, x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    };
  });
}

async function openWith(browser, file, data, extra = {}) {
  return common.openPage(browser, file, { width: 540, height: 960, storyboard: data === null ? null : { data, dir: SB_DIR },
    vendorThree: file === TEMPLATE, noMotion: true, errors: [], ...extra });
}

test('the chameleon storyboard states chapter_tags false on purpose (top level, the file says it in plain text)', () => {
  const sb = loadStoryboard(SB_FILE).data;
  assert.equal(sb.chapter_tags, false);
  assert.match(fs.readFileSync(SB_FILE, 'utf8'), /"chapter_tags": false,/);
  assert.equal(sb.chapters.length, 17, 'the chapters list is unchanged');
});

test('the validator accepts chapter_tags true, false, and a storyboard that leaves it out', () => {
  for (const value of [true, false, undefined]) {
    const d = sbBase();
    if (value === undefined) delete d.chapter_tags; else d.chapter_tags = value;
    assert.deepEqual(validateStoryboard(d), [], `chapter_tags ${value}`);
  }
});

test('the validator refuses a non-boolean chapter_tags and names the field (yes, 1, null, text, list)', () => {
  for (const value of ['yes', 'false', 1, 0, null, [], {}]) {
    const d = sbBase();
    d.chapter_tags = value;
    const errs = validateStoryboard(d);
    assert.ok(errs.some(e => /^chapter_tags: wrong value .* \(expected true or false/.test(e)),
      `value ${JSON.stringify(value)} gave: ${errs.join(' | ')}`);
  }
});

test('the page refuses a non-boolean chapter_tags with its on-screen error box (no raw error)', async () => {
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    for (const value of ['yes', 1, null]) {
      const d = sbBase();
      d.chapter_tags = value;
      await assert.rejects(openWith(browser, TEMPLATE, d), err => {
        assert.match(err.message, /showed an error instead of starting: Storyboard data is invalid\./);
        assert.match(err.message, /"chapter_tags" has the wrong type \(expected true or false\)/);
        assert.doesNotMatch(err.message, /TypeError/);
        return true;
      }, `value ${JSON.stringify(value)}`);
    }
  } finally {
    await browser.close();
  }
});

test('when chapter_tags is left out, the tag line is hidden at every probe time (default false)', async () => {
  const d = sbBase();
  delete d.chapter_tags;
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    const { page } = await openWith(browser, TEMPLATE, d);
    for (const t of [0.5, 5, 12, 30, 44, 58]) {
      const s = await readScreen(page, t);
      assert.equal(s.tagDisplay, 'none', `t=${t}`);
      assert.equal(s.tagText, '', `t=${t}: the tag text is not even written`);
    }
    await page.close();
  } finally {
    await browser.close();
  }
});

// Every frame the renderer draws for the video: frame f is drawn at time f / fps, for f = 0 .. frames - 1, where
// frames = round(duration * fps) (the same count tools/render.cjs uses). For the chameleon: 1831 frames, 0 to 61.0 s.
function frameTimes(meta) {
  const frames = Math.round(meta.duration * meta.fps);
  return Array.from({ length: frames }, (_, f) => f / meta.fps);
}

// Draws time t and reads only the tag line's state (no picture is taken). Visible means: displayed, not hidden by
// visibility, and an opacity above 0. display is read on its own too, because a hidden line keeps its opacity value.
async function readTagLine(page, t) {
  await page.evaluate(tt => window.__renderAt(tt), t);
  return page.evaluate(() => {
    const tg = document.getElementById('tag');
    const cs = getComputedStyle(tg);
    return { display: cs.display, visibility: cs.visibility, opacity: cs.opacity, text: tg.textContent };
  });
}

test('with chapter_tags false, the tag line is not visible in ANY frame: all 1831 frames of the video (f = 0 to 1830, t = f / 30)', async (t) => {
  const sb = sbBase();
  assert.equal(sb.chapter_tags, false);
  const times = frameTimes(sb.meta);
  assert.equal(times.length, 1831, 'the chameleon video has 1831 frames');
  const browser = await common.launchBrowser(common.resolveChrome());
  const started = Date.now();
  try {
    const { page } = await openWith(browser, TEMPLATE, sb);
    const shown = [];
    for (let f = 0; f < times.length; f++) {
      const s = await readTagLine(page, times[f]);
      const visible = s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0;
      if (visible || s.text !== '') shown.push(f);
    }
    t.diagnostic(`checked ${times.length} frames in ${((Date.now() - started) / 1000).toFixed(1)} s (one browser session)`);
    assert.deepEqual(shown, [], `frames where the tag line is visible or has text: ${shown.slice(0, 10).join(', ')}`);
    await page.close();
  } finally {
    await browser.close();
  }
});

test('with chapter_tags false, the caption words, their text, state and boxes equal the same page with chapter_tags true, at EVERY frame (1831 frames)', async (t) => {
  const sbFalse = sbBase();
  const sbTrue = { ...sbBase(), chapter_tags: true };
  assert.equal(sbFalse.chapter_tags, false);
  const times = frameTimes(sbFalse.meta);
  assert.equal(times.length, 1831, 'the chameleon video has 1831 frames');
  const browser = await common.launchBrowser(common.resolveChrome());
  const started = Date.now();
  try {
    const off = (await openWith(browser, TEMPLATE, sbFalse)).page;
    const on = (await openWith(browser, TEMPLATE, sbTrue)).page;
    let tagOnFrames = 0;
    for (let f = 0; f < times.length; f++) {
      const a = await readScreen(off, times[f]);
      const b = await readScreen(on, times[f]);
      assert.equal(a.tagDisplay, 'none', `false: tag element not visible at frame ${f}`);
      if (b.tagDisplay !== 'none' && b.tagText !== '') tagOnFrames++;
      assert.equal(a.caption, b.caption, `caption text at frame ${f} (t=${times[f].toFixed(3)})`);
      assert.deepEqual(a.words, b.words, `caption words and boxes at frame ${f} (t=${times[f].toFixed(3)})`);
    }
    t.diagnostic(`checked ${times.length} frames on two pages in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    t.diagnostic(`the chapter_tags true page showed a tag line in ${tagOnFrames} of ${times.length} frames`);
    assert.ok(tagOnFrames > 0, 'the true page must show a tag in some frame (otherwise the check proves nothing)');
    await off.close(); await on.close();
  } finally {
    await browser.close();
  }
});

test('with chapter_tags true, the tag text, opacity and transform match the reference at chapter mid and edge times', async () => {
  const chapters = sbBase().chapters;
  const sbTrue = { ...sbBase(), chapter_tags: true };
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    const ref = (await openWith(browser, common.REFERENCE, null)).page;
    const kit = (await openWith(browser, TEMPLATE, sbTrue)).page;
    const checked = [];
    for (const i of [0, 2, 4, 8, 11, 16]) {
      const c = chapters[i];
      for (const t of probesFor(c)) {
        const a = await readScreen(ref, t);
        const b = await readScreen(kit, t);
        assert.notEqual(a.tagDisplay, 'none', `reference shows a tag at t=${t}`);
        assert.equal(b.tagText, a.tagText, `tag text at t=${t}`);
        assert.equal(b.tagOpacity, a.tagOpacity, `tag opacity at t=${t}`);
        assert.equal(b.tagTransform, a.tagTransform, `tag transform at t=${t}`);
        assert.equal(a.tagText, c.text, `the reference shows chapter ${i} at t=${t}`);
        checked.push(`${t.toFixed(2)} ${a.tagOpacity}`);
      }
    }
    assert.equal(checked.length, 18, 'six chapters, three probes each');
    await ref.close(); await kit.close();
  } finally {
    await browser.close();
  }
});

test('the tag-code run covers all 17 chapters at mid, fade-in and fade-out times (captions-only, so it is quick)', () => {
  const out = tmpDir('kit-tags-cover-');
  const r = spawnSync(process.execPath, [REGRESS, '--storyboard', SB_FILE, '--captions-only', '--only', 'tag-code', '--out', out],
    { encoding: 'utf8', timeout: 600000 });
  assert.equal(r.status, 0, (r.stdout || '') + (r.stderr || ''));
  const rep = JSON.parse(fs.readFileSync(path.join(out, 'tag-code', 'regress-report.json'), 'utf8'));
  const times = rep.frames.map(f => f.t);
  let covered = 0;
  for (const c of loadStoryboard(SB_FILE).data.chapters) {
    const inside = probesFor(c).filter(p => times.some(t => Math.abs(t - p) < 0.0005));
    assert.equal(inside.length, 3, `chapter "${c.text}": probes ${probesFor(c).join(', ')}`);
    covered++;
  }
  assert.equal(covered, 17);
  assert.ok(rep.frames.every(f => f.captionsOk), 'caption state matches in every tag-code frame');
});

test('a broken tag (one chapter text changed in a copy) makes the tag-code run FAIL; the main run cannot see it (tag line hidden)', () => {
  const dir = tmpDir('kit-tags-broken-');
  const sb = sbBase();
  sb.chapters[2].text = 'Skin layer';   // the real text is "Skin layers"
  fs.copyFileSync(path.join(SB_DIR, 'voice.mp3'), path.join(dir, 'voice.mp3'));
  fs.writeFileSync(path.join(dir, 'storyboard.json'), JSON.stringify(sb, null, 1));
  const file = path.join(dir, 'storyboard.json');

  const out = path.join(dir, 'out');
  const fail = spawnSync(process.execPath, [REGRESS, '--storyboard', file, '--only', 'tag-code', '--times', '8', '--out', out],
    { encoding: 'utf8', timeout: 600000 });
  assert.equal(fail.status, 1, fail.stdout + fail.stderr);
  assert.match(fail.stdout, /RUN tag-code RESULT: FAIL: 0 of 1 frames passed/);
  assert.match(fail.stdout, /chapter tag line: "Skin layers\|/);
  const rep = JSON.parse(fs.readFileSync(path.join(out, 'tag-code', 'regress-report.json'), 'utf8'));
  assert.equal(rep.frames[0].captionsOk, false);
  assert.match(rep.frames[0].captionProblem, /chapter tag line/);

  // The main run hides the tag line on both sides, so the wrong text is not on screen and it passes. That is why the
  // tag-code run exists.
  const pass = spawnSync(process.execPath, [REGRESS, '--storyboard', file, '--only', 'main', '--times', '8', '--out', path.join(dir, 'out2')],
    { encoding: 'utf8', timeout: 600000 });
  assert.equal(pass.status, 0, pass.stdout + pass.stderr);
});
