// Build output (kit/build/<name>.html). Run with: node --test tests/   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { buildHtml, MARKER } = require('../tools/build.cjs');
const { loadStoryboard } = require('../tools/storyboard.cjs');
const common = require('../tools/common.cjs');
const { tmpDir, tmpTemplateCopy } = require('./temp-dirs.cjs');
const { templateFiles } = require('./caption-rule.cjs');

const KIT = path.resolve(__dirname, '..');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const TEMPLATE = path.join(KIT, 'template', 'index.html');
const TEMPLATE_DIR = path.join(KIT, 'template');
const BUILD = path.join(KIT, 'tools', 'build.cjs');
const clone = o => JSON.parse(JSON.stringify(o));

// Writes a built page (template + storyboard + three.js) to a new folder; returns the file path.
function writeBuiltPage(threeSource) {
  const dir = tmpDir('kit-built-');
  const sb = loadStoryboard(SB_FILE).data;
  const file = path.join(dir, 'built.html');
  fs.writeFileSync(file, buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb, threeSource));
  fs.copyFileSync(loadStoryboard(SB_FILE).audioFile, path.join(dir, 'voice.mp3'));
  return file;
}

test('buildHtml inlines the storyboard exactly once, before the page script, and it reads back unchanged', () => {
  const sb = loadStoryboard(SB_FILE).data;
  const out = buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb);
  assert.equal(out.split('window.STORYBOARD = ').length - 1, 1);
  assert.equal(out.split(MARKER).length - 1, 1);
  assert.ok(out.indexOf('window.STORYBOARD = ') < out.indexOf(MARKER), 'data must come before the page script');
  const start = out.indexOf('window.STORYBOARD = ') + 'window.STORYBOARD = '.length;
  const end = out.indexOf(';</script>', start);
  assert.ok(end > start, 'inline script must end with ;</script>');
  assert.deepEqual(JSON.parse(out.slice(start, end)), sb);
});

test('buildHtml contains the caption words and chapter texts', () => {
  const sb = loadStoryboard(SB_FILE).data;
  const out = buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb);
  assert.ok(out.includes('"text": "What"'));
  assert.ok(out.includes('"text": "Comment below"'));
  assert.ok(out.includes('"start": 60.34'));
  assert.ok(out.includes('How Chameleons Really Change Colour (3D)'));
});

test('buildHtml escapes "<" so the data cannot close the script element early', () => {
  const sb = loadStoryboard(SB_FILE).data;
  sb.chapters[0].text = 'bad </script> text';
  const out = buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb);
  assert.equal(out.includes('</script> text'), false);
  const start = out.indexOf('window.STORYBOARD = ') + 'window.STORYBOARD = '.length;
  const parsed = JSON.parse(out.slice(start, out.indexOf(';</script>', start)));
  assert.equal(parsed.chapters[0].text, 'bad </script> text');
});

test('buildHtml refuses a template without exactly one page-script marker', () => {
  const sb = loadStoryboard(SB_FILE).data;
  assert.throws(() => buildHtml('<html></html>', sb), /exactly once \(found 0\)/);
  assert.throws(() => buildHtml(`${MARKER}${MARKER}`, sb), /exactly once \(found 2\)/);
});

test('the build command writes the page and copies the voice file next to it', () => {
  const tmp = tmpDir('kit-build-');
  const r = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--out-dir', tmp, '--name', 'test-build'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const html = path.join(tmp, 'test-build.html');
  assert.ok(fs.existsSync(html));
  assert.ok(fs.readFileSync(html, 'utf8').includes('window.STORYBOARD = {'));
  const audio = path.join(tmp, 'voice.mp3');
  assert.equal(fs.statSync(audio).size, fs.statSync(loadStoryboard(SB_FILE).audioFile).size);
});

test('the build command stops with a clear error for a broken storyboard', () => {
  const tmp = tmpDir('kit-build-');
  const sb = JSON.parse(fs.readFileSync(SB_FILE, 'utf8'));
  delete sb.meta.duration;
  const file = path.join(tmp, 'storyboard.json');
  fs.writeFileSync(file, JSON.stringify(sb));
  const r = spawnSync(process.execPath, [BUILD, '--storyboard', file, '--out-dir', path.join(tmp, 'out')], { encoding: 'utf8' });
  // A storyboard that does not load is a usage problem: exit 2 with a USAGE line (the same as tools/render.cjs).
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /USAGE: [\s\S]*meta\.duration: missing/);
  assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
});

test('the build command refuses --name values that could write outside --out-dir (exit 2, nothing written)', () => {
  const tmp = tmpDir('kit-build-name-');
  const outDir = path.join(tmp, 'out');
  const cases = [
    ['../escape', /--name must be a plain file name, without "\/" or "\\"/],
    ['..\\escape', /--name must be a plain file name/],
    ['sub/name', /--name must be a plain file name/],
    ['..', /--name must (be a plain file name|not contain "\.\.")/],
    ['a..b', /--name must not contain "\.\."/],
    ['c:evil', /--name must not contain ":"/],
    ['', /--name must not be empty/],
  ];
  for (const [name, expected] of cases) {
    const r = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--out-dir', outDir, '--name', name], { encoding: 'utf8' });
    assert.equal(r.status, 2, `"${name}": ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /USAGE: /, `"${name}"`);
    assert.match(r.stderr, expected, `"${name}"`);
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
  }
  // Nothing was written anywhere: not the out folder, and not a file next to it.
  assert.equal(fs.existsSync(outDir), false, 'the out folder must not be created for a refused name');
  assert.deepEqual(fs.readdirSync(tmp), [], 'nothing outside the out folder may be written');
});

test('the build command still accepts a plain name (checked by the same rule)', () => {
  const { checkName } = require('../tools/build.cjs');
  assert.equal(checkName('chameleon'), 'chameleon');
  assert.equal(checkName('my-video_2'), 'my-video_2');
  assert.throws(() => checkName('x/../y'), /--name must/);
});

test('the build command reports a missing value and an unknown option as USAGE (exit 2)', () => {
  const r1 = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--name'], { encoding: 'utf8' });
  assert.equal(r1.status, 2, r1.stdout + r1.stderr);
  assert.match(r1.stderr, /USAGE: --name needs a value/);
  const r2 = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--frobnicate', '1'], { encoding: 'utf8' });
  assert.equal(r2.status, 2, r2.stdout + r2.stderr);
  assert.match(r2.stderr, /USAGE: unknown option --frobnicate/);
});

test('every build option refuses a missing value (last on the line, or another option right after it): USAGE, exit 2, nothing written', () => {
  // The reported bug: "--name --out-dir <dir>" used to take "--out-dir" as the name and wrote kit/build/--out-dir.html.
  const tmp = tmpDir('kit-build-flags-');
  const outDir = path.join(tmp, 'out');
  const sb = ['--storyboard', SB_FILE];
  const cases = [
    [['--storyboard'], /USAGE: --storyboard needs a value/],
    [['--storyboard', '--name', 'x'], /USAGE: --storyboard needs a value/],
    [[...sb, '--name'], /USAGE: --name needs a value/],
    [[...sb, '--name', '--out-dir', outDir], /USAGE: --name needs a value/],
    [[...sb, '--out-dir'], /USAGE: --out-dir needs a value/],
    [[...sb, '--out-dir', '--name', 'x'], /USAGE: --out-dir needs a value/],
  ];
  for (const [args, expected] of cases) {
    const r = spawnSync(process.execPath, [BUILD, ...args], { encoding: 'utf8', cwd: tmp });
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, expected, args.join(' '));
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
  }
  assert.equal(fs.existsSync(outDir), false, 'no output folder for a refused run');
  assert.equal(fs.existsSync(path.join(KIT, 'build', '--out-dir.html')), false, 'the stray file from the bug must not be written');
  assert.deepEqual(fs.readdirSync(tmp), [], 'nothing written in the test folder');
});

test('a single-dash value is a value, not an option: --name -1 is accepted as the file name -1.html', () => {
  const tmp = tmpDir('kit-build-dash-');
  const r = spawnSync(process.execPath, [BUILD, '--storyboard', SB_FILE, '--out-dir', tmp, '--name', '-1'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(path.join(tmp, '-1.html')), 'the page is written as -1.html');
});

test('buildHtml inlines the three.js module text once, before the page script, and it reads back unchanged', () => {
  const sb = loadStoryboard(SB_FILE).data;
  const three = fs.readFileSync(common.VENDOR_THREE, 'utf8');
  const out = buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb);
  const key = 'window.KIT_THREE_SOURCE = ';
  assert.equal(out.split(key).length - 1, 1);
  assert.ok(out.indexOf(key) < out.indexOf(MARKER), 'three.js text must come before the page script');
  const start = out.indexOf(key) + key.length;
  const end = out.indexOf(';</script>', start);
  assert.ok(end > start, 'inline block must end with ;</script>');
  assert.deepEqual(JSON.parse(out.slice(start, end)), three);
});

test('the template loads three.js from inside the page, not from a CDN (checked in every template file)', () => {
  const all = templateFiles(TEMPLATE_DIR).map(f => f.text).join('\n');
  assert.match(all, /window\.KIT_THREE_SOURCE/);
  assert.doesNotMatch(all, /import\(\s*['"]https?:/, 'no module import from a web address');
  assert.doesNotMatch(all, /cdn\.jsdelivr\.net|unpkg\.com/, 'no CDN address');
});

test('every script of the template is a file in the template folder, and the built page holds all of them inline', () => {
  const tpl = fs.readFileSync(TEMPLATE, 'utf8');
  const srcs = [...tpl.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.ok(srcs.length >= 9, `expected the engine and scene scripts, found ${srcs.length}`);
  for (const s of srcs) assert.ok(fs.existsSync(path.join(TEMPLATE_DIR, s)), `missing script file ${s}`);
  const out = buildHtml(tpl, loadStoryboard(SB_FILE).data);
  assert.doesNotMatch(out, /<script src=/, 'no script tag may be left pointing at a file');
  for (const s of srcs) {
    const text = fs.readFileSync(path.join(TEMPLATE_DIR, s), 'utf8');
    assert.ok(out.includes(text), `the built page must contain the text of ${s}`);
  }
});

test('buildHtml refuses a script file that would end its script element, and a file outside the template folder', () => {
  const sb = loadStoryboard(SB_FILE).data;
  const dir = tmpDir('kit-build-bad-script-');
  fs.writeFileSync(path.join(dir, 'index.html'), `<html>${MARKER}<script src="bad.js"></script><script src="../x.js"></script></html>`);
  fs.writeFileSync(path.join(dir, 'bad.js'), 'var s = "</script>";\n');
  const tpl = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.throws(() => buildHtml(tpl.replace('<script src="../x.js"></script>', ''), sb, 'x', dir), /bad\.js contains "<\/script" or "<!--"/);
  fs.writeFileSync(path.join(dir, 'bad.js'), 'var s = 1;\n');
  assert.throws(() => buildHtml(tpl, sb, 'x', dir), /x\.js must be a file inside the template folder|\.\.\/x\.js/);
});

test('the vendored three.js is the 0.160.0 module (size under 2 MB, same SHA-256 as the jsdelivr file)', () => {
  const buf = fs.readFileSync(common.VENDOR_THREE);
  assert.ok(buf.length < 2 * 1024 * 1024, `size ${buf.length} bytes`);
  const sha = require('crypto').createHash('sha256').update(buf).digest('hex');
  assert.equal(sha, '76dea8151bc9352aef3528b4262e249b2604f62543828328db978d060d61a495');
  assert.match(buf.toString('utf8'), /^export \{/m, 'it is an ES module with an export list');
});

test('the built page starts with no internet: nothing is requested from the web', async () => {
  const file = writeBuiltPage();
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 540, height: 960 });
    const web = [], errors = [];
    await page.setRequestInterception(true);
    page.on('request', r => {
      const u = r.url();
      if (u.startsWith('file:') || u.startsWith('blob:') || u.startsWith('data:')) r.continue();
      else { web.push(u); r.abort(); }
    });
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
    await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.__renderAt === 'function' ||
      getComputedStyle(document.getElementById('msg')).display !== 'none', { timeout: 120000 });
    const started = await page.evaluate(() => typeof window.__renderAt === 'function');
    assert.equal(started, true, `the page did not start: ${errors.join(' | ')}`);
    assert.deepEqual(web, [], 'no request may go to the web');
  } finally {
    await browser.close();
  }
});

test('the built page shows its on-screen error when its three.js copy cannot start', async () => {
  const file = writeBuiltPage('this is not JavaScript (((');
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    const errors = [];
    await assert.rejects(common.openPage(browser, file, { width: 540, height: 960, errors }),
      /showed an error instead of starting: three\.js could not be loaded/);
    // The page also stops with the error text it had before stage 2 (core.js throws after the box is shown).
    // The page error can arrive a moment after the box, so wait for it (up to 10 s).
    const wanted = e => e.startsWith('PAGEERROR: three.js failed to load: ');
    for (let i = 0; i < 100 && !errors.some(wanted); i++) await new Promise(r => setTimeout(r, 100));
    assert.ok(errors.some(wanted), `page errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
});

test('the page shows its on-screen message (not a raw TypeError) when a field has the wrong type or is empty', async () => {
  const cases = [
    [sb => { sb.words = 'abc'; }, /"words" has the wrong type \(expected a non-empty list\)/],
    [sb => { sb.words = []; }, /"words" has the wrong type \(expected a non-empty list\)/],
    [sb => { sb.chapters = []; }, /"chapters" has the wrong type \(expected a non-empty list\)/],
    [sb => { sb.meta.duration = '61.03'; }, /"meta\.duration" has the wrong type \(expected a number\)/],
    [sb => { sb.captions.gap_em = null; }, /"captions\.gap_em" is missing/],
    [sb => { sb.meta.title = ''; }, /"meta\.title" has the wrong type \(expected text\)/],
    [sb => { sb.words[4].start = 'soon'; }, /"words\[4\]" has a missing or wrong-type field/],
    [sb => { sb.chapters[1].text = 42; }, /"chapters\[1\]" has a missing or wrong-type field/],
  ];
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    for (const [mutate, expected] of cases) {
      const sb = clone(loadStoryboard(SB_FILE).data);
      mutate(sb);
      const dir = tmpDir('kit-built-types-');
      const file = path.join(dir, 'built.html');
      fs.writeFileSync(file, buildHtml(fs.readFileSync(TEMPLATE, 'utf8'), sb));
      const errors = [];
      await assert.rejects(common.openPage(browser, file, { width: 540, height: 960, errors }), err => {
        // A storyboard IS present here, so the heading must not claim that no data was loaded.
        assert.match(err.message, /showed an error instead of starting: Storyboard data is invalid\./);
        assert.doesNotMatch(err.message, /No storyboard data loaded/, 'wrong heading for a present storyboard');
        assert.match(err.message, expected);
        assert.doesNotMatch(err.message, /TypeError/, 'no raw TypeError');
        return true;
      });
      // The page also stops its script with the error text it had before stage 2 (data.js throws after the box is shown).
      assert.ok(errors.some(e => e.startsWith('PAGEERROR: storyboard data missing: ')), `page errors: ${errors.join(' | ')}`);
    }
  } finally {
    await browser.close();
  }
});

test('the on-screen heading says "No storyboard data loaded" only when there is no storyboard at all', async () => {
  const dir = tmpTemplateCopy('kit-built-nostb-');   // a copy of the template folder (its scripts are needed), no data injected
  const file = path.join(dir, 'index.html');
  const browser = await common.launchBrowser(common.resolveChrome());
  try {
    await assert.rejects(common.openPage(browser, file, { width: 540, height: 960 }), err => {
      assert.match(err.message, /showed an error instead of starting: No storyboard data loaded\./);
      assert.match(err.message, /window\.STORYBOARD is missing/);
      return true;
    });
  } finally {
    await browser.close();
  }
});
