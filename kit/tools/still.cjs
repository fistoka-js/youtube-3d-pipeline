// Kit stills. Renders single frames of a storyboard as PNG pictures, the way the page draws them (captions and tag line
// included, as the video shows them). It opens the page with tools/common.cjs (the same Chrome flags, controls hidden, fonts
// waited for) and calls window.__renderAt(t) for each time, then takes a PNG of the picture.
//
// Usage (from the kit folder):
//   node tools/still.cjs --storyboard <file> --time <s> [--time <s> ...] --out <png-or-folder> [--width 540 --height 960] [--chrome <path>]
//   --storyboard  the storyboard file (checked by tools/storyboard.cjs first)
//   --time        a time in seconds, from 0 to the storyboard's duration. Give it as many times as you need.
//   --out         one .png file (for one --time), or a folder. In a folder each still is <storyboard name>-<time>.png,
//                 for example planet_atmosphere-7.9.png. The folder is made if it does not exist.
//   --width, --height   the picture's size in pixels (whole, even numbers). Default: the storyboard's canvas size.
// Exit codes: 0 = done; 2 = a usage mistake (printed as a USAGE line, nothing is rendered); 1 = the storyboard or the page failed.
'use strict';

const fs = require('fs');
const path = require('path');
const common = require('./common.cjs');
const { loadStoryboard, StoryboardError } = require('./storyboard.cjs');

const { UsageError, optionValue } = common;
const VALUE_OPTIONS = ['--storyboard', '--time', '--out', '--width', '--height', '--chrome'];

// Reads the command line. Every value is checked here (a bad number is a usage error, before any browser starts).
function parseArgs(argv) {
  const a = { storyboard: null, times: [], out: null, width: null, height: null, chrome: null };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!VALUE_OPTIONS.includes(flag)) throw new UsageError(`unknown option ${flag} (allowed: ${VALUE_OPTIONS.join(', ')})`);
    const v = optionValue(argv, i);
    i++;
    if (flag === '--storyboard') a.storyboard = v;
    else if (flag === '--time') a.times.push(v);
    else if (flag === '--out') a.out = v;
    else if (flag === '--chrome') a.chrome = v;
    else if (flag === '--width') a.width = v;
    else a.height = v;
  }
  return a;
}

// A whole number above 0 that is even (the video encoder needs even sizes; the picture uses the same rule).
function sizeValue(text, flag) {
  const n = Number(text);
  if (!Number.isInteger(n) || n <= 0 || n % 2 !== 0) throw new UsageError(`${flag} must be a whole number above 0 that is even (you gave "${text}")`);
  return n;
}

// Checks the options against each other and against the storyboard, and works out the output files.
// Returns { times: [numbers], files: [paths], width, height, storyboardFile }.
function plan(a, sb) {
  if (!a.storyboard) throw new UsageError('--storyboard <file> is required, for example --storyboard storyboards/sky-blue/stills/planet_atmosphere.json');
  if (a.times.length === 0) throw new UsageError('at least one --time <seconds> is required, for example --time 2');
  if (!a.out) throw new UsageError('--out <png-or-folder> is required');
  const duration = sb.data.meta.duration;
  const times = a.times.map(text => {
    const t = Number(text);
    if (text.trim() === '' || !Number.isFinite(t) || t < 0) throw new UsageError(`--time must be a number of 0 or more (seconds) (you gave "${text}")`);
    if (t > duration) throw new UsageError(`--time ${text} is after the end of the storyboard (${duration} s)`);
    return t;
  });
  const seen = new Set();
  for (const t of times) {
    if (seen.has(t)) throw new UsageError(`--time ${t} is given twice`);
    seen.add(t);
  }
  const width = a.width === null ? sb.data.meta.canvas.width : sizeValue(a.width, '--width');
  const height = a.height === null ? sb.data.meta.canvas.height : sizeValue(a.height, '--height');
  const base = path.basename(sb.file, '.json');
  let files;
  if (/\.png$/i.test(a.out)) {
    if (times.length !== 1) throw new UsageError('--out is one .png file, so give exactly one --time (or use a folder for several)');
    files = [path.resolve(a.out)];
  } else {
    files = times.map(t => path.resolve(a.out, `${base}-${Number(t)}.png`));
  }
  return { times, files, width, height, storyboardFile: sb.file };
}

// Makes the PNG of each time, in one browser. Returns the list of { file, time, bytes }.
async function renderStills(p, sb, chromePath) {
  const errors = [];
  const browser = await common.launchBrowser(common.resolveChrome(chromePath));
  const written = [];
  try {
    const { page } = await common.openPage(browser, common.TEMPLATE, {
      width: p.width, height: p.height, storyboard: { data: sb.data, dir: sb.dir }, vendorThree: true, errors,
    });
    for (let i = 0; i < p.times.length; i++) {
      const t = p.times[i];
      await page.evaluate(tt => window.__renderAt(tt), t);
      // Two animation frames, as the video renderer does, then the fonts; the message box (an audio problem) is hidden so it
      // cannot cover the picture.
      await page.evaluate(() => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res(true)))));
      await page.evaluate(() => document.fonts.ready.then(() => { document.getElementById('msg').style.display = 'none'; return true; }));
      const box = await (await page.$('#stage')).boundingBox();
      const buf = Buffer.from(await page.screenshot({ clip: box, type: 'png', captureBeyondViewport: false }));
      fs.mkdirSync(path.dirname(p.files[i]), { recursive: true });
      fs.writeFileSync(p.files[i], buf);
      written.push({ file: p.files[i], time: t, bytes: buf.length });
    }
  } finally {
    await browser.close();
  }
  const fatal = errors.filter(e => e.startsWith('PAGEERROR'));
  if (fatal.length) throw new Error('the page raised an error while drawing: ' + fatal.join(' | '));
  return { written, warnings: errors.filter(e => !e.startsWith('PAGEERROR')) };
}

async function main(argv) {
  const a = parseArgs(argv);
  // Only the options are checked before the storyboard is read; the storyboard and the times are checked next, before any browser starts.
  if (!a.storyboard) throw new UsageError('--storyboard <file> is required, for example --storyboard storyboards/sky-blue/stills/planet_atmosphere.json');
  let sb;
  try { sb = loadStoryboard(a.storyboard); } catch (e) {
    if (e instanceof StoryboardError || /not found|not valid JSON/.test(e.message)) { console.error('STILL ERROR: ' + e.message); process.exitCode = 1; return; }
    throw e;
  }
  const p = plan(a, sb);
  const { written, warnings } = await renderStills(p, sb, a.chrome);
  for (const w of written) console.log(`STILL ${w.file} time=${w.time} bytes=${w.bytes} size=${p.width}x${p.height}`);
  for (const w of warnings) console.log('WARNING ' + w);
}

// Started from the command line: run it. Required by the tests: only the option and file-name functions are exported.
if (require.main === module) {
  main(process.argv.slice(2)).catch(e => {
    if (e instanceof UsageError) { console.error('USAGE: ' + e.message); process.exitCode = 2; return; }
    console.error('STILL ERROR: ' + (e && e.message ? e.message : e));
    process.exitCode = 1;
  });
}

module.exports = { parseArgs, plan };
