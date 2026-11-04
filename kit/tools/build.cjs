#!/usr/bin/env node
// Builds a page you can double-click and watch in a normal browser.
//   node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json
//   -> kit/build/chameleon.html   (template, storyboard and three.js all inside the one file; no internet needed)
//   -> kit/build/voice.mp3        (copied next to the page; the page refers to it by relative path)
// Options: --name <file name without .html> (default: the storyboard folder name), --out-dir <folder> (default kit/build)
// --name is a plain file name: no folder parts (no "/" or "\"), no "..", no ":" (a drive or a stream name). Otherwise the
// page could be written outside --out-dir. Exit codes: 2 = a usage problem (bad option, bad --name, a storyboard that
// does not load), 1 = a build problem (for example the voice file is missing).
'use strict';

const fs = require('fs');
const path = require('path');
const common = require('./common.cjs');
const { loadStoryboard } = require('./storyboard.cjs');

// A mistake in the command line or in the inputs the user chose (shared class, see common.cjs). Printed as a USAGE line
// with exit code 2.
const { UsageError } = common;

// The template's page script starts with this line; the data is inlined just before it, so it is set first.
const MARKER = '<script type="module">';

// Returns the name if it is a plain file name, otherwise throws a UsageError that says why.
function checkName(name) {
  if (name.trim() === '') throw new UsageError('--name must not be empty');
  if (/[\\/]/.test(name)) throw new UsageError(`--name must be a plain file name, without "/" or "\\" (you gave "${name}")`);
  if (name.includes('..')) throw new UsageError(`--name must not contain ".." (you gave "${name}")`);
  if (name.includes(':')) throw new UsageError(`--name must not contain ":" (you gave "${name}")`);
  return name;
}

// Escapes JSON text so it can sit inside a <script> element: "<" becomes < (so "</script" cannot appear),
// and the two line-separator characters become escapes. The result is still valid JavaScript with the same value.
function escapeForScript(jsonText) {
  return jsonText
    .replace(/</g, '\\u003c')
    .split(' ').join('\\u2028')
    .split(' ').join('\\u2029');
}

// Returns the template HTML with window.STORYBOARD and window.KIT_THREE_SOURCE (the three.js module text) inlined.
// Each one is its own <script> element, placed just before the page script. Throws if the marker is not found
// exactly once. threeSource defaults to kit/vendor/three.module.js.
function buildHtml(templateHtml, storyboardData, threeSource = fs.readFileSync(common.VENDOR_THREE, 'utf8')) {
  const count = templateHtml.split(MARKER).length - 1;
  if (count !== 1) throw new Error(`template must contain "${MARKER}" exactly once (found ${count})`);
  const storyboardBlock = `<script>window.STORYBOARD = ${escapeForScript(JSON.stringify(storyboardData, null, 1))};</script>\n`;
  const threeBlock = `<script>window.KIT_THREE_SOURCE = ${escapeForScript(JSON.stringify(threeSource))};</script>\n`;
  return templateHtml.replace(MARKER, () => storyboardBlock + threeBlock + MARKER);
}

function parseArgs(argv) {
  const o = { storyboard: null, name: null, outDir: path.join(common.KIT_DIR, 'build') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    // Every option here takes a value. common.optionValue refuses a missing one (last item, or another option next).
    const value = () => { const v = common.optionValue(argv, i); i++; return v; };
    if (a === '--storyboard') o.storyboard = value();
    else if (a === '--name') o.name = value();
    else if (a === '--out-dir') o.outDir = path.resolve(value());
    else throw new UsageError(`unknown option ${a}`);
  }
  if (!o.storyboard) throw new UsageError('--storyboard <file> is required, for example --storyboard storyboards/chameleon/storyboard.json');
  if (o.name !== null) checkName(o.name);
  return o;
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  let sb;
  try { sb = loadStoryboard(o.storyboard); }
  catch (e) { throw new UsageError(`${o.storyboard}: ${e.message}`); }
  const name = checkName(o.name || path.basename(sb.dir));
  if (!fs.existsSync(sb.audioFile)) throw new Error(`voice file named in the storyboard not found: ${sb.audioFile}`);
  if (!fs.existsSync(common.VENDOR_THREE)) throw new Error(`three.js copy not found: ${common.VENDOR_THREE}`);
  const html = buildHtml(fs.readFileSync(common.TEMPLATE, 'utf8'), sb.data);
  fs.mkdirSync(o.outDir, { recursive: true });
  const htmlFile = path.join(o.outDir, `${name}.html`);
  fs.writeFileSync(htmlFile, html, 'utf8');
  const audioOut = path.join(o.outDir, sb.data.meta.audio);
  fs.copyFileSync(sb.audioFile, audioOut);
  console.log(`built ${htmlFile} (${html.length} characters)`);
  console.log(`copied audio to ${audioOut}`);
  console.log('Open the .html file by double-clicking it. No internet connection is needed: three.js is inside the file.');
  return { htmlFile, audioOut };
}

module.exports = { buildHtml, MARKER, checkName };

if (require.main === module) {
  try { main(); }
  catch (e) {
    if (e instanceof UsageError) { console.error(`USAGE: ${e.message}`); process.exitCode = 2; }
    else { console.error(`BUILD ERROR: ${e.message}`); process.exitCode = 1; }
  }
}
