// Shared helpers for the kit tools: finding Chrome and ffmpeg, and opening the template page the same way the
// renderer does (SwiftShader WebGL flags, controls hidden, fonts waited for).
// Chrome/ffmpeg lookup and the Chrome flags are copied from render_test/render_fast.cjs.
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const puppeteer = require('puppeteer-core');

// A mistake in the command line or in the inputs the user chose. The tools print it as a USAGE line with exit code 2.
class UsageError extends Error {}

// Returns the value that follows the option at argv[i]. The value is missing when the option is the last item, or when
// the next item starts with "--" (another option). Negative numbers such as "-1" are values, not options, so they reach
// the tool's own number check. Throws UsageError "<option> needs a value" when the value is missing. Callers move past
// the value themselves (i++), so a value is never read as an option, and an option is never read as a value.
function optionValue(argv, i) {
  const flag = argv[i];
  const next = argv[i + 1];
  if (next === undefined || next.startsWith('--')) throw new UsageError(`${flag} needs a value`);
  return next;
}

const IS_WIN = process.platform === 'win32';
const IS_LINUX = process.platform === 'linux';
const KIT_DIR = path.resolve(__dirname, '..');
const REPO_DIR = path.resolve(KIT_DIR, '..');
const TEMPLATE = path.join(KIT_DIR, 'template', 'index.html');
const REFERENCE = path.join(REPO_DIR, 'render_test', 'index.html');
const VENDOR_THREE = path.join(KIT_DIR, 'vendor', 'three.module.js');  // three.js 0.160.0, the module the reference loads
const WIN_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WIN_FFMPEG = 'E:/Youtube Project/ffmpeg-9.0.1-essentials_build/ffmpeg-9.0.1-essentials_build/bin/ffmpeg.exe';
const SW_ARGS = ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'];
// Needed on GitHub-style Linux runners (Chrome cannot run its sandbox there; /dev/shm is small).
const LINUX_ARGS = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'];

// Chrome: given path, else CHROME_PATH env, else the Windows path on Windows (if it exists). Otherwise stop.
function resolveChrome(given) {
  if (given) return given;
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (IS_WIN && fs.existsSync(WIN_CHROME)) return WIN_CHROME;
  throw new Error('Chrome not found: set CHROME_PATH (or pass --chrome <path>).');
}
// ffmpeg: given path, else FFMPEG env, else the Windows path on Windows (if it exists), else "ffmpeg" from PATH.
function resolveFfmpeg(given) {
  if (given) return given;
  if (process.env.FFMPEG) return process.env.FFMPEG;
  if (IS_WIN && fs.existsSync(WIN_FFMPEG)) return WIN_FFMPEG;
  return 'ffmpeg';
}

async function launchBrowser(chromePath) {
  return puppeteer.launch({ executablePath: chromePath, headless: true,
    args: [...SW_ARGS, ...(IS_LINUX ? LINUX_ARGS : [])] });
}

// Runs before any page script (inside the page). Replaces Math.random with a seeded generator so any random
// value in the page or in three.js is the same on every run. The page itself calls no Math.random (see stage1 report).
function seededMathRandom(seed) {
  let s = seed >>> 0;
  Math.random = function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// CSS that switches off every CSS transition and animation. The caption words use a 0.08 s transition on
// transform and opacity, so a capture taken a few frames after a word starts can land mid-transition (stage 1 report).
const NO_MOTION_CSS = '*,*::before,*::after{transition:none !important;animation:none !important}';

// CSS that hides the chapter tag line (#tag). Used ONLY by the harness on the frozen reference page in the main regression
// run, because the kit page hides its own tag line when its storyboard says chapter_tags is false. The reference file is
// not changed; the style is added in memory before the page loads.
const TAG_HIDE_CSS = '#tag{display:none !important}';

// Runs before any page script (inside the page). Adds the style as soon as the page has a place to hold it.
// id: the id of the <style> element (so two harness styles can be told apart).
function addStyleAtStart(css, id) {
  const add = () => {
    const s = document.createElement('style');
    s.id = id;
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.documentElement) add();
  else new MutationObserver((_, obs) => { if (document.documentElement) { obs.disconnect(); add(); } })
    .observe(document, { childList: true, subtree: true });
}

// Opens a template or reference page from disk and waits until it is ready to draw.
//  storyboard: { data, dir } where data is the checked storyboard object and dir the folder that holds it and
//              its audio file (null = inject nothing)
//  seed: integer for the seeded Math.random (null = leave Math.random alone)
//  vendorThree: true puts the text of kit/vendor/three.module.js into window.KIT_THREE_SOURCE before any page script
//               (the kit template needs it; the frozen reference loads three.js from its CDN and needs nothing)
//  noMotion: true switches off CSS transitions and animations in this page. The regression harness sets it for both
//            pages by default. The default here (false) leaves the page as the renderer sees it.
//  hideTag: true hides the chapter tag line (#tag) in this page with TAG_HIDE_CSS. Only the regression harness's main run
//           uses it, and only on the frozen reference page. The default (false) leaves the tag line as the page draws it.
// Returns { page, cdp, errors }. Throws a clear error if the page shows its own error box instead of starting.
async function openPage(browser, htmlFile, { width, height, dpr = 1, storyboard = null, seed = null, vendorThree = false,
  noMotion = false, hideTag = false, errors = [] }) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: dpr });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  if (seed !== null) await page.evaluateOnNewDocument(seededMathRandom, seed);
  if (noMotion) await page.evaluateOnNewDocument(addStyleAtStart, NO_MOTION_CSS, 'kit-harness-no-motion');
  if (hideTag) await page.evaluateOnNewDocument(addStyleAtStart, TAG_HIDE_CSS, 'kit-harness-hide-tag');
  if (vendorThree) {
    const src = fs.readFileSync(VENDOR_THREE, 'utf8');
    await page.evaluateOnNewDocument(text => { window.KIT_THREE_SOURCE = text; }, src);
  }
  if (storyboard !== null) {
    const baseUrl = pathToFileURL(storyboard.dir + path.sep).href;
    await page.evaluateOnNewDocument((sb, base) => { window.STORYBOARD = sb; window.STORYBOARD_BASE_URL = base; },
      storyboard.data, baseUrl);
  }
  // 120 s, not the 30 s default: under load (several Chrome windows at once, as in npm test) the first load of a page
  // took longer than 30 s and failed with "Navigation timeout". The reference page also loads three.js from the internet.
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => {
    if (typeof window.__renderAt === 'function') return true;
    const m = document.getElementById('msg');
    return !!m && getComputedStyle(m).display !== 'none';
  }, { timeout: 120000 });
  const shownError = await page.evaluate(() =>
    typeof window.__renderAt === 'function' ? null : document.getElementById('msg').innerText.trim());
  if (shownError) throw new Error(`${path.basename(htmlFile)} showed an error instead of starting: ${shownError}`);
  // Fonts: waited for once here, when the page opens. The kit tools also wait again before each capture (regress.cjs
  // grab() and the render.cjs worker). The frozen reference renderer (render_test/render_fast.cjs) has no font wait at all.
  await page.evaluate(() => document.fonts.ready.then(() => true));
  // Same control hiding as render_fast.cjs (in memory only; the file on disk is not changed).
  await page.evaluate(() => {
    ['center', 'restart', 'bar', 'msg'].forEach(id => { document.getElementById(id).style.display = 'none'; });
  });
  const cdp = await page.createCDPSession();
  return { page, cdp, errors };
}

module.exports = {
  IS_WIN, IS_LINUX, KIT_DIR, REPO_DIR, TEMPLATE, REFERENCE, VENDOR_THREE,
  resolveChrome, resolveFfmpeg, launchBrowser, openPage, seededMathRandom, NO_MOTION_CSS, TAG_HIDE_CSS,
  UsageError, optionValue,
};
