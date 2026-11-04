#!/usr/bin/env node
// Regression harness. Renders the same timestamps in a reference page and a candidate page, the same way the
// renderer does (cdp-jpeg, quality 92, 2 animation frames after __renderAt, fonts waited for before each capture),
// then compares them.
//
// TWO RUNS, BOTH BY DEFAULT (see "The two runs" below):
//   main      the chapter tag line (#tag) is hidden in BOTH pages. The reference is hidden by a harness style added in
//             memory; the kit page hides it because its storyboard says chapter_tags is false (or leaves it out).
//   tag-code  the chapter tag line is visible in BOTH pages. The reference is untouched. With --storyboard, the kit
//             page gets chapter_tags forced to true in memory (the file is not changed). This run also checks the
//             timestamps where a tag is on screen (see "Tag probes").
// Both runs use the same pass rule. The overall exit code fails if either run fails.
//
// Usage (run from the kit folder):
//   node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json
//                                                  both runs, default timestamps, 540x960
//                                                  (--storyboard is required: the kit page stops without it)
//   node tools/regress.cjs --storyboard ... --only main       one run only (main, or tag-code)
//   node tools/regress.cjs --storyboard ... --full          1080x1920 (same size as the real video)
//   node tools/regress.cjs --storyboard ... --every 1       every 1 second from 0 to the end
//   node tools/regress.cjs --storyboard ... --times 8,8.5   specific timestamps
//   node tools/regress.cjs --storyboard ... --after-words 0.03
//                                                  dense check: every caption word start + 0.03 s (165 frames for the chameleon)
//   node tools/regress.cjs --storyboard ... --captions-only
//                                                  quick check: caption text, chapter tag line and word states only (no screenshots)
// Other options: --ref <html>  --ref-storyboard <file>  --cand <html>  --out <dir>  --tolerance <0..8>
//                --max-pct <0..100>  --seed <integer | none>  --keep-motion  --chrome <path>
//   --ref-storyboard gives the reference page its own storyboard data (default: none). The frozen reference does not
//   read data, so leave it out for the default check.
//   --keep-motion turns OFF the harness override described below (CSS transitions run as in the real renderer).
//   --only main | tag-code  runs one of the two runs (default: both).
//
// The two runs. Each run writes into its own folder inside --out: <out>/main and <out>/tag-code.
//   Tag line in the reference: hidden in the main run only (style "#tag{display:none !important}" added in memory by
//   tools/common.cjs, the reference file is never changed). Visible in the tag-code run.
//   Kit page: main run uses the storyboard as it is. tag-code run uses the storyboard with chapter_tags set to true
//   (in memory, for the test only). Without --storyboard the candidate is used as it is.
//   A candidate that has its own storyboard data (a built page, kit/build/*.html) cannot be changed by the harness. For
//   that case the tag-code run is refused when the data differs, so use --only main for built pages.
//
// Tag probes (tag-code run only, when --times and --after-words are not given). For each chapter of the storyboard
// (or of the chameleon storyboard when no --storyboard is given): the middle of the chapter, 0.15 s after its start
// (the fade-in edge: the tag opacity is 0.5 there) and 0.12 s before its end (the fade-out edge: opacity 0.48 there).
// Duplicates are removed. The last chapter's end is 61.2 s, so its fade-out probe is 61.08 s, past the end of the
// 61.03 s audio; the page draws it, but no video frame reaches it.
//
// CSS motion (on by default). The caption words have a 0.08 s CSS transition. A capture taken a few frames after a word
// starts can land in the middle of it, so two renders of the same timestamp could differ. To remove that source from
// the comparison, the harness switches CSS transitions and animations off in BOTH pages before they load (see
// common.cjs NO_MOTION_CSS). The reference file is not changed. Every run prints this override, and --keep-motion
// turns it off. The real renderer (render.cjs) does not use this override, so the rendered video keeps its transition.
// This also means a change to the caption transition CSS itself would NOT be caught by a default run.
//
// Pass rule for each frame (both must hold). The defaults are strict: tolerance 0 and max-pct 0, so every
// default run is an identical-render check.
//   1. The number of pixels whose largest channel difference is above --tolerance is at most --max-pct percent of
//      all pixels. Defaults: tolerance 0 and max-pct 0 (zero differing pixels).
//      Noise tolerance is opt-in only: pass --tolerance and/or --max-pct yourself. A run with either one is printed
//      with a NOTE line, and its result is not an identical-render result.
//   2. The caption check passes: caption text, the chapter tag line (its text, opacity and position while it is shown,
//      or "hidden") and the state of every caption word (including which word is active) are the same in both pages.
// --captions-only applies only rule 2 (no pixels are compared) and runs both runs too. It does not take --full,
// --tolerance or --max-pct.
// Every run prints the values it used (tolerance, max-pct and the CSS motion setting), at the start and in the result.
// Exit codes: 0 = every frame of every run passed; 1 = at least one frame failed or a page logged an error;
//             2 = setup problem (bad arguments, missing file, page did not start, a built page given a changed storyboard).
// For each failing frame it writes diff_<t>.png (differences in red, when the sizes match) and side_<t>.png
// (reference | candidate; when the sizes differ this is the only image, and the frame line gives both sizes).
// <t> is the time with 3 decimals and the dot as "_", for example 8.500 -> 8_500.
// The names it wrote are listed in regress-written.json in each run's folder. At the start of a run, only the images
// listed there are deleted. If a run folder holds any other diff_*.png or side_*.png, the run stops with a usage error
// (exit 2) and touches nothing, so files that are not ours are never deleted or overwritten.

'use strict';

const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');
const common = require('./common.cjs');
const { loadStoryboard } = require('./storyboard.cjs');

const DEFAULT_TIMES = [0.1, 2, 5, 8, 12, 15.5, 19.5, 22, 25, 27, 29, 32, 35, 37, 40, 42, 45, 48, 52, 55, 58, 60.9];
// A tool default, not page code: the caption-text rule covers the template and later page modules, not the tools (README).
// Used only by --every when no --storyboard is given, which is the frozen reference case (it has no data file).
const FALLBACK_DURATION = 61.03;
const CHAMELEON_STORYBOARD = path.join(common.KIT_DIR, 'storyboards', 'chameleon', 'storyboard.json');
const RAF_WAITS = 2;              // same as render_fast.cjs --raf default
const QUALITY = 92;               // same as render_fast.cjs --quality default
const DEFAULT_SEED = 12345;       // chosen for stage 1; any integer works
const DEFAULT_TOLERANCE = 0;     // strict: any channel difference counts (the reference is deterministic)
const DEFAULT_MAX_PCT = 0;       // strict: zero differing pixels allowed (decided in stage 1; 0.1 % is opt-in only)
const MANIFEST = 'regress-written.json';  // names of the diff/side images this tool wrote in the current run
const IMAGE_RE = /^(diff|side)_.*\.png$/;  // the only file names this tool ever writes or deletes in --out
const SIDE_GAP = 8;               // grey gap between the reference and candidate in side_<t>.png
// Tag probes (chosen in stage 1 round 4): where in each chapter the tag is checked. Offsets in seconds.
const PROBE_FADE_IN = 0.15;       // opacity 0.5 here (the fade-in lasts 0.3 s)
const PROBE_FADE_OUT = 0.12;      // opacity 0.48 here (the fade-out lasts 0.25 s)

// The two runs. "hideRefTag" hides the tag in the reference; "overrideTag" forces the kit setting (null = no change).
const RUN_DEFS = {
  'main': { name: 'main', hideRefTag: true, overrideTag: null,
    title: 'MAIN run: chapter tag line hidden in BOTH pages' },
  'tag-code': { name: 'tag-code', hideRefTag: false, overrideTag: true,
    title: 'TAG-CODE run: chapter tag line visible in BOTH pages (kit setting forced to true, reference untouched)' },
};

const { UsageError } = common;  // shared class (common.cjs): printed as a USAGE line with exit code 2

const round3 = x => Math.round(x * 1000) / 1000;

// Names listed in the manifest (only well-formed image names are accepted). A missing or broken manifest gives [].
function readManifest(file) {
  if (!fs.existsSync(file)) return [];
  try {
    const v = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(v)) return v.filter(n => typeof n === 'string' && /^(diff|side)_[^\\/]*\.png$/.test(n));
  } catch (e) { /* treated as empty: any image in the folder is then reported as not ours */ }
  return [];
}

function parseArgs(argv) {
  const o = {
    ref: common.REFERENCE, refStoryboard: null, cand: common.TEMPLATE, storyboard: null, full: false, every: null, times: null,
    afterWords: null, captionsOnly: false, keepMotion: false, only: null,
    out: path.join(common.KIT_DIR, 'render', 'regress'), tolerance: DEFAULT_TOLERANCE, maxPct: DEFAULT_MAX_PCT,
    seed: DEFAULT_SEED, chrome: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    // Every option that takes a value goes through common.optionValue: it refuses a missing value (last item, or another
    // option next), and a negative number such as "-1" is passed on to the option's own check.
    const value = () => { const v = common.optionValue(argv, i); i++; return v; };
    switch (a) {
      case '--ref': o.ref = path.resolve(value()); break;
      case '--ref-storyboard': o.refStoryboard = path.resolve(value()); break;
      case '--cand': o.cand = path.resolve(value()); break;
      case '--storyboard': o.storyboard = path.resolve(value()); break;
      case '--full': o.full = true; break;
      case '--keep-motion': o.keepMotion = true; break;
      case '--captions-only': o.captionsOnly = true; break;
      case '--only': {
        const v = value();
        if (!Object.keys(RUN_DEFS).includes(v)) throw new UsageError(`--only must be "main" or "tag-code" (you gave "${v}")`);
        o.only = v;
        break;
      }
      case '--every': o.every = Number(value()); break;
      case '--after-words': o.afterWords = Number(value()); break;
      case '--times': {
        // Number('') is 0, so an empty entry (for example "8," or "8,,9") must be refused, not turned into a timestamp.
        const parts = value().split(',');
        if (parts.some(s => s.trim() === '')) throw new UsageError('--times has an empty entry (a comma with nothing between it and the next number)');
        o.times = parts.map(s => Number(s.trim()));
        break;
      }
      case '--out': o.out = path.resolve(value()); break;
      case '--tolerance': o.tolerance = Number(value()); break;
      case '--max-pct': o.maxPct = Number(value()); break;
      case '--seed': { const v = value(); o.seed = v === 'none' ? null : Number(v); break; }
      case '--chrome': o.chrome = value(); break;
      default: throw new UsageError(`unknown option ${a}`);
    }
  }
  if (!Number.isInteger(o.tolerance) || o.tolerance < 0 || o.tolerance > 8) throw new UsageError('--tolerance must be a whole number from 0 to 8');
  if (!(o.maxPct >= 0 && o.maxPct <= 100)) throw new UsageError('--max-pct must be a number from 0 to 100');
  if (o.seed !== null && !Number.isInteger(o.seed)) throw new UsageError('--seed must be a whole number or "none"');
  if (o.every !== null && !(o.every > 0)) throw new UsageError('--every must be a number above 0');
  if (o.afterWords !== null && !(o.afterWords >= 0 && o.afterWords <= 1)) throw new UsageError('--after-words must be a number from 0 to 1 (seconds after each word start)');
  const timeModes = [o.every !== null, o.times !== null, o.afterWords !== null].filter(Boolean).length;
  if (timeModes > 1) throw new UsageError('use only one of --every, --times and --after-words');
  if (o.afterWords !== null && o.storyboard === null) throw new UsageError('--after-words needs --storyboard (the word start times come from it)');
  if (o.times !== null && o.times.some(t => !Number.isFinite(t) || t < 0)) throw new UsageError('--times must be a list of numbers of 0 or more');
  if (o.captionsOnly) {
    if (o.full) throw new UsageError('--full does not apply with --captions-only (no pictures are compared)');
    if (o.tolerance !== DEFAULT_TOLERANCE || o.maxPct !== DEFAULT_MAX_PCT) {
      throw new UsageError('--tolerance and --max-pct do not apply with --captions-only (no pixels are compared)');
    }
  }
  for (const f of [o.ref, o.cand]) if (!fs.existsSync(f)) throw new UsageError(`file not found: ${f}`);
  if (o.refStoryboard !== null && !fs.existsSync(o.refStoryboard)) throw new UsageError(`file not found: ${o.refStoryboard}`);
  return o;
}

function everyList(step, duration) {
  const out = [];
  for (let k = 0; k * step < duration; k++) out.push(Math.round(k * step * 1000) / 1000);
  return out;
}

// Each caption word's start time plus the offset (rounded to whole milliseconds, so the list has clean numbers).
function afterWordsList(words, offset) {
  return words.map(w => round3(w.start + offset));
}

// Tag probes: for each chapter, the middle, the fade-in edge and the fade-out edge (see the header). Sorted, no duplicates.
function tagProbeList(chapters) {
  const out = [];
  for (const c of chapters) {
    out.push(round3((c.start + c.end) / 2), round3(c.start + PROBE_FADE_IN), round3(c.end - PROBE_FADE_OUT));
  }
  return [...new Set(out)].filter(t => t >= 0).sort((x, y) => x - y);
}

// Renders timestamp t in one page and reads its caption state. With pixels = true it also takes the screenshot of the
// #stage box (cdp-jpeg, as render_fast.cjs does) and decodes it to RGBA. With pixels = false only the page's own draw
// runs (that is what updates the caption text), so the check is much faster.
async function grab(side, t, pixels) {
  await side.page.evaluate(tt => window.__renderAt(tt), t);
  let img = null;
  if (pixels) {
    await side.page.evaluate(n => new Promise(res => {
      let k = n;
      const step = () => { if (k-- <= 0) res(true); else requestAnimationFrame(step); };
      step();
    }), RAF_WAITS);
    // Fonts are waited for again before each capture (the page also waits once when it opens). The frozen reference
    // renderer has no font wait at all; see the kit README.
    await side.page.evaluate(() => document.fonts.ready.then(() => true));
    const box = await (await side.page.$('#stage')).boundingBox();
    const r = await side.cdp.send('Page.captureScreenshot', {
      format: 'jpeg', quality: QUALITY,
      clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 },
      fromSurface: true, optimizeForSpeed: true,
    });
    img = jpeg.decode(Buffer.from(r.data, 'base64'), { useTArray: true });
  }
  const caps = await side.page.evaluate(() => {
    const on = document.querySelector('#cap .w.on');
    const tg = document.getElementById('tag');
    const cs = getComputedStyle(tg);
    const shown = cs.display !== 'none';
    return {
      caption: document.getElementById('cap').textContent,
      // "hidden" when the tag line is not displayed; otherwise its text, opacity and transform (what is on screen).
      tag: shown ? `${tg.textContent}|${cs.opacity}|${cs.transform}` : 'hidden',
      active: on ? on.textContent : null,
      words: [...document.querySelectorAll('#cap .w')].map(w => `${w.textContent}|${w.className}`),
    };
  });
  return { img, caps };
}

// Counts pixels whose largest channel difference is above tol. Returns the diff array too (for the images).
// When the sizes differ, no pixel comparison is made: sizeOk is false and both sizes are returned.
function compare(A, B, tol) {
  const refSize = [A.width, A.height], candSize = [B.width, B.height];
  if (A.width !== B.width || A.height !== B.height) {
    return { sizeOk: false, count: 0, max: 0, pct: 100, refSize, candSize };
  }
  const n = A.width * A.height;
  let count = 0, max = 0;
  const d = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const v = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    d[p] = v;
    if (v > max) max = v;
    if (v > tol) count++;
  }
  return { sizeOk: true, count, max, pct: (count / n) * 100, refSize, candSize, d };
}

function toPng(file, w, h, rgba) {
  const png = new PNG({ width: w, height: h });
  png.data = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  fs.writeFileSync(file, PNG.sync.write(png));
}

// reference | candidate, side by side, with a grey gap. The two pictures may differ in size (then the height is the taller one).
function sideBySide(A, B) {
  const W = A.width + SIDE_GAP + B.width, H = Math.max(A.height, B.height);
  const out = new Uint8Array(W * H * 4);
  out.fill(90);
  for (let k = 3; k < out.length; k += 4) out[k] = 255;
  const paste = (src, x0) => {
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const s = (y * src.width + x) * 4, o = (y * W + x0 + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = src.data[s + c];
    }
  };
  paste(A, 0);
  paste(B, A.width + SIDE_GAP);
  return { w: W, h: H, rgba: out };
}

// Writes the images for a failing frame. Same-size frames get a diff image and a side-by-side; frames whose sizes
// differ get only the side-by-side (the sizes are in the frame line). Returns the file names written.
function writeFailureImages(outDir, tag, A, B, cmp, tol) {
  const names = [];
  if (cmp.sizeOk) {
    const w = A.width, h = A.height;
    const diff = new Uint8Array(w * h * 4);
    for (let p = 0; p < w * h; p++) {
      const i = p * 4;
      if (cmp.d[p] > tol) { diff[i] = 255; diff[i + 1] = 0; diff[i + 2] = 0; }
      else {
        const g = Math.round(0.3 * (0.299 * A.data[i] + 0.587 * A.data[i + 1] + 0.114 * A.data[i + 2]));
        diff[i] = g; diff[i + 1] = g; diff[i + 2] = g;
      }
      diff[i + 3] = 255;
    }
    toPng(path.join(outDir, `diff_${tag}.png`), w, h, diff);
    names.push(`diff_${tag}.png`);
  }
  const side = sideBySide(A, B);
  toPng(path.join(outDir, `side_${tag}.png`), side.w, side.h, side.rgba);
  names.push(`side_${tag}.png`);
  return names;
}

// Label for a failing row: which checks failed.
function failLabel(cmp, pixOk, captionProblem) {
  const why = [];
  if (cmp !== null && !cmp.sizeOk) why.push(`size ${cmp.refSize.join('x')} vs ${cmp.candSize.join('x')}`);
  else if (cmp !== null && !pixOk) why.push('pixels');
  if (captionProblem !== null) why.push('captions');
  return `FAIL (${why.join(' + ')})`;
}

function capsDiff(a, b) {
  if (a.caption !== b.caption) return `caption text: "${a.caption}" vs "${b.caption}"`;
  if (a.tag !== b.tag) return `chapter tag line: "${a.tag}" vs "${b.tag}"`;
  if (a.active !== b.active) return `active word: "${a.active}" vs "${b.active}"`;
  if (JSON.stringify(a.words) !== JSON.stringify(b.words)) return 'word states differ';
  return null;
}

// Makes the run folder ready: creates it, refuses to touch images this tool did not write, and removes its own old images.
// Called for every run before any browser starts, so a refused run never renders anything.
function prepareRunDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const manifestPath = path.join(dir, MANIFEST);
  const ours = readManifest(manifestPath);
  const foreign = fs.readdirSync(dir).filter(f => IMAGE_RE.test(f) && !ours.includes(f));
  if (foreign.length) {
    throw new UsageError(`${dir} already holds image files this tool did not write (${foreign.slice(0, 3).join(', ')}` +
      `${foreign.length > 3 ? ', ...' : ''}). Move them out of the folder, or choose another folder with --out.`);
  }
  for (const f of ours) fs.rmSync(path.join(dir, f), { force: true });
  fs.rmSync(manifestPath, { force: true });
}

// One run (main or tag-code): opens the two pages, compares every timestamp, writes the run's report.
// Returns { name, failed, total, pageErrors, ok, resultText }. Setup problems throw (the caller reports them).
async function runOne(run, ctx) {
  const { o, width, height, pixels, noise, motionOn, sb, times, dir, chrome, storyboardDir } = ctx;
  const runOverride = run.overrideTag === null || sb === null ? null : run.overrideTag;
  const candData = sb === null ? null : (runOverride === null ? sb.data : { ...sb.data, chapter_tags: runOverride });
  const written = new Set();
  const manifestPath = path.join(dir, MANIFEST);
  const tagOf = t => t.toFixed(3).replace('.', '_');

  console.log(`\n=== ${run.title} ===`);
  console.log(`Regression: ${pixels ? `${width}x${height}, ` : ''}${times.length} timestamps, ` +
    (pixels ? `tolerance ${o.tolerance}, max ${o.maxPct}% pixels` : 'captions only (no pixels compared)') +
    (pixels && !noise ? ' (strict: identical render)' : ''));
  if (motionOn) {
    console.log('NOTE: CSS motion is ON (--keep-motion). The caption words animate for 0.08 s when they change, so a frame ' +
      'captured just after a word starts can differ between runs. This is not an identical-render result.');
  } else {
    console.log('CSS motion: OFF in both pages (harness override, on by default). The caption words animate for 0.08 s when they ' +
      'change; with the animation off, each frame is the page\'s settled state. The reference file is not changed. ' +
      'Pass --keep-motion to turn this off.');
  }
  if (pixels && noise) {
    console.log('NOTE: noise tolerance is ON (you passed --tolerance or --max-pct). A pass here is not an identical-render pass.');
  }
  console.log(run.hideRefTag
    ? '  chapter tag line: HIDDEN in the reference (harness style "#tag{display:none}", added in memory; the file is not changed)'
    : '  chapter tag line: VISIBLE in the reference (not changed)');
  console.log(`  reference: ${o.ref}${o.refStoryboard ? `\n  reference storyboard: ${o.refStoryboard}` : ''}\n  candidate: ${o.cand}`);
  if (sb !== null) {
    console.log(`  storyboard: ${o.storyboard}`);
    console.log(runOverride === null
      ? `  candidate chapter_tags: ${sb.data.chapter_tags === true ? 'true' : 'false'} (from the storyboard${sb.data.chapter_tags === undefined ? ', left out so false' : ''})`
      : `  candidate chapter_tags: forced to ${runOverride} for this run (in memory; the storyboard file is not changed)`);
  }
  if (o.afterWords !== null) console.log(`  times: each caption word start + ${o.afterWords} s (${times.length} words)`);
  console.log('');

  const chrome_ = common.resolveChrome(chrome);
  const refBrowser = await common.launchBrowser(chrome_);
  const candBrowser = await common.launchBrowser(chrome_);
  const rows = [], pageErrors = [];
  let failed = 0;
  try {
    const refErrs = [], candErrs = [];
    const refSb = o.refStoryboard ? loadStoryboard(o.refStoryboard) : null;
    const refStoryboard = refSb ? { data: refSb.data, dir: path.dirname(o.refStoryboard) } : null;
    const ref = await common.openPage(refBrowser, o.ref, { width, height, seed: o.seed, storyboard: refStoryboard,
      noMotion: !motionOn, hideTag: run.hideRefTag, errors: refErrs });
    const storyboard = candData ? { data: candData, dir: storyboardDir } : null;
    const cand = await common.openPage(candBrowser, o.cand, { width, height, seed: o.seed, storyboard, vendorThree: true,
      noMotion: !motionOn, errors: candErrs });
    if (candData !== null) {
      // A page that carries its own data (a built page) ignores the injected data only if its own script runs later; check.
      const seen = await cand.page.evaluate(() => JSON.stringify(window.STORYBOARD));
      if (seen !== JSON.stringify(candData)) {
        throw new Error(`the candidate page has its own storyboard data (for example a built page), so the chapter tag ` +
          `setting cannot be changed for this run. Use --only main for built pages.`);
      }
    }
    console.log(['t(s)'.padEnd(8), 'diff px'.padEnd(9), '% px'.padEnd(10), 'max diff'.padEnd(10), 'captions'.padEnd(11),
      'tag line'.padEnd(10), 'active word (reference)'.padEnd(26), 'result'].join(' '));
    for (const t of times) {
      const a = await grab(ref, t, pixels);
      const b = await grab(cand, t, pixels);
      const cmp = pixels ? compare(a.img, b.img, o.tolerance) : null;
      const cd = capsDiff(a.caps, b.caps);
      const pixOk = !pixels || (cmp.sizeOk && cmp.pct <= o.maxPct);
      const pass = pixOk && cd === null;
      if (!pass) {
        failed++;
        if (pixels) {
          for (const name of writeFailureImages(dir, tagOf(t), a.img, b.img, cmp, o.tolerance)) written.add(name);
          fs.writeFileSync(manifestPath, JSON.stringify([...written], null, 1));
        }
      }
      rows.push({
        t, captionsOk: cd === null, captionProblem: cd, pass,
        diffPixels: pixels ? cmp.count : null, pct: pixels ? +cmp.pct.toFixed(4) : null,
        maxDiff: pixels ? cmp.max : null, sizeOk: pixels ? cmp.sizeOk : null,
        refSize: pixels ? cmp.refSize : null, candSize: pixels ? cmp.candSize : null,
        referenceCaption: a.caps.caption, referenceActiveWord: a.caps.active, referenceTag: a.caps.tag,
        candidateTag: b.caps.tag,
      });
      const cols = pixels
        ? [String(cmp.count).padEnd(9), cmp.pct.toFixed(4).padEnd(10), String(cmp.max).padEnd(10)]
        : ['-'.padEnd(9), '-'.padEnd(10), '-'.padEnd(10)];
      const tagCell = a.caps.tag === 'hidden' ? 'hidden' : 'shown';
      console.log([t.toFixed(3).padEnd(8), ...cols, (cd === null ? 'same' : 'DIFFERENT').padEnd(11),
        tagCell.padEnd(10), (a.caps.active || '-').slice(0, 25).padEnd(26),
        pass ? 'PASS' : failLabel(cmp, pixOk, cd)].join(' '));
      // The caption check's own reason, so a caption or tag-line difference is visible without opening the report.
      if (cd !== null) console.log(`         caption check at ${t.toFixed(3)} s: ${cd}`);
    }
    pageErrors.push(...refErrs.map(e => `reference: ${e}`), ...candErrs.map(e => `candidate: ${e}`));
    await ref.page.close(); await cand.page.close();
  } finally {
    await refBrowser.close().catch(() => {});
    await candBrowser.close().catch(() => {});
  }
  if (pageErrors.length) {
    console.log('\nPage errors logged during this run:');
    pageErrors.forEach(e => console.log('  ' + e));
  }
  const motionText = motionOn ? 'on (--keep-motion)' : 'off (harness override, default)';
  const passRule = !pixels ? 'caption check only' : noise ? 'noise tolerance (opt-in)' : 'strict: zero differing pixels';
  const report = { settings: { run: run.name, ref: o.ref, refStoryboard: o.refStoryboard, cand: o.cand, storyboard: o.storyboard,
    referenceTagLine: run.hideRefTag ? 'hidden (harness style)' : 'visible (untouched)',
    candidateChapterTags: candData === null ? null : candData.chapter_tags,
    mode: pixels ? 'pixels and captions' : 'captions only', width: pixels ? width : null, height: pixels ? height : null,
    tolerance: pixels ? o.tolerance : null, maxPct: pixels ? o.maxPct : null,
    passRule, cssMotion: motionText, afterWords: o.afterWords, seed: o.seed, times },
  frames: rows, pageErrors, failedFrames: failed, when: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, 'regress-report.json'), JSON.stringify(report, null, 1));
  const ok = failed === 0 && pageErrors.length === 0;
  const resultValues = pixels ? ` (tolerance ${o.tolerance}, max ${o.maxPct}% pixels)` : ' (captions only)';
  const passed = times.length - failed;
  console.log(`\nRUN ${run.name} RESULT: ${ok ? 'PASS' : 'FAIL'}: ${passed} of ${times.length} frames passed${resultValues}` +
    (pageErrors.length ? `; ${pageErrors.length} page error(s) logged` : '') +
    (failed ? `; failing frames have images in ${dir}` : '') + `. Report: ${path.join(dir, 'regress-report.json')}`);
  return { name: run.name, ok, failed, total: times.length, pageErrors: pageErrors.length };
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const noise = o.tolerance !== DEFAULT_TOLERANCE || o.maxPct !== DEFAULT_MAX_PCT;  // true only when the opt-in options are used
  const pixels = !o.captionsOnly;
  let sb = null, words = null, duration = FALLBACK_DURATION;
  if (o.storyboard) { const loaded = loadStoryboard(o.storyboard); sb = loaded; words = loaded.data.words; duration = loaded.data.meta.duration; }
  const base = o.times || (o.afterWords !== null ? afterWordsList(words, o.afterWords)
    : o.every ? everyList(o.every, duration) : DEFAULT_TIMES);
  // The tag-code run adds the tag probes to the timestamps (unless the user gave an exact list with --times or --after-words).
  const chapters = (sb ? sb.data : loadStoryboard(CHAMELEON_STORYBOARD).data).chapters;
  const probes = tagProbeList(chapters);
  const tagTimes = (o.times || o.afterWords !== null) ? base : [...new Set([...base, ...probes])].sort((x, y) => x - y);
  const width = o.full ? 1080 : 540, height = o.full ? 1920 : 960;
  const motionOn = o.keepMotion;  // false = the harness override is on (default)
  const selected = o.only ? [RUN_DEFS[o.only]] : [RUN_DEFS.main, RUN_DEFS['tag-code']];
  const plan = selected.map(run => ({ run, times: run.name === 'main' ? base : tagTimes, dir: path.join(o.out, run.name) }));
  // Every run folder is checked before anything is rendered (a refused folder stops the whole command).
  for (const p of plan) prepareRunDir(p.dir);

  const chrome = o.chrome;
  console.log(`Regression: ${selected.length} run(s): ${selected.map(r => r.name).join(', ')}` +
    (pixels ? ` (pixels and captions, strict pass rule unless noted below)` : ' (captions only)'));
  if (selected.includes(RUN_DEFS['tag-code']) && !(o.times || o.afterWords !== null)) {
    const added = tagTimes.length - base.length;
    console.log(`  tag-code run: ${tagTimes.length} timestamps = ${base.length} standard + ${added} tag probes ` +
      `(${probes.length} probes from ${chapters.length} chapters, ${probes.length - added} already in the standard list)`);
  }
  const results = [];
  for (const p of plan) {
    const dir = p.dir;
    const storyboardDir = o.storyboard ? path.dirname(o.storyboard) : null;
    results.push(await runOne(p.run, { o, width, height, pixels, noise, motionOn, sb, times: p.times, dir, chrome, storyboardDir }));
  }
  const allOk = results.every(r => r.ok);
  const failedRuns = results.filter(r => !r.ok).map(r => r.name);
  console.log(`\n${allOk ? 'REGRESS PASS' : 'REGRESS FAIL'}: ${results.filter(r => r.ok).length} of ${results.length} runs passed` +
    (allOk ? '' : ` (failed: ${failedRuns.join(', ')})`) + '.');
  for (const r of results) console.log(`  ${r.name}: ${r.ok ? 'PASS' : 'FAIL'} (${r.total - r.failed} of ${r.total} frames passed)`);
  process.exitCode = allOk ? 0 : 1;
}

main().catch(e => {
  if (e instanceof UsageError) { console.error(`USAGE: ${e.message}`); process.exitCode = 2; return; }
  console.error(`SETUP ERROR: ${e.message}`);
  process.exitCode = 2;
});
