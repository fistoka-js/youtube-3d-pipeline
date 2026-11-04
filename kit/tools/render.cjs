// Kit renderer. Starts as a copy of render_test/render_fast.cjs; the frame, timing and join logic is unchanged.
// Changes for the kit (stage 1):
//  - renders kit/template/index.html with a storyboard: --storyboard <file> (required). The storyboard is checked
//    first (tools/storyboard.cjs) and put into window.STORYBOARD before any page script runs.
//  - width, height, fps and duration default to the storyboard's meta values; the flags still override them.
//  - the voice file is read from the storyboard's folder (meta.audio), not from the page folder.
//  - the page is opened with tools/common.cjs (same Chrome flags, controls hidden, fonts waited for).
//  - default capture method is cdp-jpeg (the method the render_test workflow uses).
//
// Fast renderer. One file, two roles:
//
//  DRIVER (default): splits frames [start .. start+duration*fps) into N chunks, renders each chunk in its own
//    headless Chrome (worker process, in parallel), joins the chunk files with the ffmpeg concat demuxer (-c copy),
//    then muxes the voice file (trimmed to the video length). Prints a JSON summary and a RENDER_DONE line.
//  WORKER (--worker): renders frames [first .. first+count) with one Chrome and writes a video-only MPEG-TS chunk.
//
// Capture methods (all software WebGL, SwiftShader flags):
//   png        page.screenshot PNG
//   jpeg       page.screenshot JPEG at --quality
//   cdp-jpeg   CDP Page.captureScreenshot JPEG, fromSurface + optimizeForSpeed
//   raw        canvas-only: gl.readPixels right after __renderAt (NO HTML caption/tag overlays)
// --raf N = number of requestAnimationFrame ticks to wait after __renderAt before capture (png/jpeg/cdp-jpeg only).
//
// Every frame f is drawn with window.__renderAt(f/fps) right before it is captured.
//
// Usage example (full video, 4 chunks, 1080x1920):
//   node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 4 --out render/chameleon.mp4

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execSync } = require('child_process');
const { once } = require('events');
const common = require('./common.cjs');
const { loadStoryboard } = require('./storyboard.cjs');

const IS_WIN = process.platform === 'win32';

// A mistake in the command line (missing value, unknown option, bad number, missing --storyboard, ...). It is printed
// as a USAGE line with exit code 2, the same as the regression tool, and never as a stack trace. (Shared class, common.cjs.)
const { UsageError } = common;
// Capture methods the renderer accepts (the same list as the header comment above).
const METHODS = ['png', 'jpeg', 'cdp-jpeg', 'raw'];

const DEFAULTS = {
  worker: false, method: 'cdp-jpeg', quality: 92, raf: 2, chunks: 1, startSec: 0,
  duration: null, fps: null, width: null, height: null, dpr: 1, crf: 20, preset: 'medium', out: null, first: 0, count: 0,
  tag: 'run', noAudio: false, noSampler: false, storyboard: null,
  chrome: null, ffmpeg: null, work: null, results: null,
};
const NUMERIC = new Set(['quality', 'raf', 'chunks', 'startSec', 'duration', 'fps', 'width', 'height', 'dpr', 'crf', 'first', 'count']);

// Rules for the numeric options a user can type. Checked before any work starts (see checkOptions).
// Only options the user actually typed are checked here; values from the storyboard were checked by tools/storyboard.cjs.
const RULES = {
  chunks: { desc: 'a whole number of 1 or more', ok: v => Number.isInteger(v) && v >= 1 },
  duration: { desc: 'a number above 0 (seconds)', ok: v => Number.isFinite(v) && v > 0 },
  fps: { desc: 'a whole number above 0', ok: v => Number.isInteger(v) && v > 0 },
  // yuv420p video (the output format) needs even width and height: the encoder refuses odd sizes.
  width: { desc: 'a whole number above 0 that is even', ok: v => Number.isInteger(v) && v > 0 && v % 2 === 0 },
  height: { desc: 'a whole number above 0 that is even', ok: v => Number.isInteger(v) && v > 0 && v % 2 === 0 },
  quality: { desc: 'a whole number from 1 to 100', ok: v => Number.isInteger(v) && v >= 1 && v <= 100 },
  raf: { desc: 'a whole number of 0 or more', ok: v => Number.isInteger(v) && v >= 0 },
  startSec: { desc: 'a number of 0 or more (seconds)', ok: v => Number.isFinite(v) && v >= 0 },
  dpr: { desc: 'a number above 0', ok: v => Number.isFinite(v) && v > 0 },
  crf: { desc: 'a whole number from 0 to 51', ok: v => Number.isInteger(v) && v >= 0 && v <= 51 },
};

function parseArgs(argv) {
  const a = { ...DEFAULTS };
  const given = new Set();
  const rawValue = {};  // the text the user typed, for the error messages
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i].replace(/^--/, '');
    const k = raw.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    // Only the options in DEFAULTS count. "in" would also accept inherited names such as --constructor or --toString.
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, k)) throw new UsageError('unknown option --' + raw);
    given.add(k);
    if (typeof DEFAULTS[k] === 'boolean') { a[k] = true; continue; }
    // A value is required: common.optionValue stops when the flag is last or the next item is another flag.
    const v = common.optionValue(argv, i);
    i++;
    rawValue[k] = v;
    a[k] = NUMERIC.has(k) ? Number(v) : v;
  }
  a.given = given;
  a.rawValue = rawValue;
  return a;
}

// Returns a list of problems with the numeric options the user typed (empty list = all good).
function checkOptions(o) {
  const problems = [];
  for (const k of Object.keys(RULES)) {
    if (!o.given.has(k) || RULES[k].ok(o[k])) continue;
    const flag = '--' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
    problems.push(`${flag} must be ${RULES[k].desc} (you gave "${o.rawValue[k]}")`);
  }
  if (o.given.has('method') && !METHODS.includes(o.method)) {
    problems.push(`--method must be one of ${METHODS.join(', ')} (you gave "${o.method}")`);
  }
  return problems;
}

// Prints the problems and sets exit code 2 (a bad option, same code as the regression tool). Nothing else runs.
function usageError(problems) {
  console.error('USAGE: ' + problems.join('\nUSAGE: '));
  process.exitCode = 2;
}

// Print one line and exit only after stdout has been flushed (matters for pipes on Linux).
function printAndExit(text, code) {
  process.stdout.write(text + '\n', () => process.exit(code));
}

// ---------------------------------------------------------------- WORKER
async function worker(o) {
  const sb = loadStoryboard(o.storyboard);
  const w0 = Date.now();
  const browser = await common.launchBrowser(o.chrome);
  const launchS = (Date.now() - w0) / 1000;
  const errs = [];
  // openPage waits for document.fonts.ready, hides the controls, and throws if the page shows its own error.
  const { page, cdp } = await common.openPage(browser, common.TEMPLATE, {
    width: o.width, height: o.height, dpr: o.dpr, storyboard: { data: sb.data, dir: sb.dir }, vendorThree: true, errors: errs,
  });
  const readyS = (Date.now() - w0) / 1000;
  const info = await page.evaluate(() => {
    const c = document.getElementById('gl');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null, canvas: [c.width, c.height] };
  });
  const box = await (await page.$('#stage')).boundingBox();

  const inputArgs = o.method === 'raw'
    ? ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${o.width}x${o.height}`, '-framerate', String(o.fps), '-i', 'pipe:0', '-vf', 'vflip']
    : ['-f', 'image2pipe', '-framerate', String(o.fps), '-c:v', o.method === 'png' ? 'png' : 'mjpeg', '-i', 'pipe:0'];
  // JPEG frames from Chrome are full-range (yuvj). Convert to limited range (tv) so the file matches the
  // standard 16-235 video levels of the earlier outputs. PNG and raw inputs are left as before.
  const rangeArgs = o.method === 'cdp-jpeg' || o.method === 'jpeg' ? ['-vf', 'scale=out_range=tv'] : [];
  const ff = spawn(o.ffmpeg, [
    '-y', '-hide_banner', ...inputArgs, ...rangeArgs,
    '-c:v', 'libx264', '-preset', o.preset, '-crf', String(o.crf), '-pix_fmt', 'yuv420p',
    '-r', String(o.fps), '-g', '30', '-keyint_min', '30', '-sc_threshold', '0', '-force_key_frames', '0',
    '-an', '-f', 'mpegts', o.out,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', d => { ffErr += d.toString(); if (ffErr.length > 200000) ffErr = ffErr.slice(-100000); });
  const ffDone = new Promise(res => ff.on('close', code => res(code)));

  let tEval = 0, tCap = 0, tWrite = 0, bytes = 0;
  const loopStart = Date.now();
  for (let i = 0; i < o.count; i++) {
    const f = o.first + i;
    const t = f / o.fps;
    let buf, s = Date.now();
    if (o.method === 'raw') {
      // draw and read back in the same task so the drawing buffer still holds this frame
      const b64 = await page.evaluate(tt => {
        window.__renderAt(tt);
        const c = document.getElementById('gl');
        const gl = c.getContext('webgl2');
        const px = new Uint8Array(c.width * c.height * 4);
        gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let s2 = '';
        for (let j = 0; j < px.length; j += 32768) s2 += String.fromCharCode.apply(null, px.subarray(j, j + 32768));
        return btoa(s2);
      }, t);
      tEval += Date.now() - s; s = Date.now();
      buf = Buffer.from(b64, 'base64');
      tCap += Date.now() - s;
    } else {
      await page.evaluate(tt => window.__renderAt(tt), t);
      await page.evaluate(n => new Promise(res => {
        let k = n;
        const step = () => { if (k-- <= 0) res(true); else requestAnimationFrame(step); };
        step();
      }), o.raf);
      // Fonts are waited for again before each capture (the page also waits once when it opens). The frozen
      // reference renderer (render_test/render_fast.cjs) has no font wait; see the kit README.
      await page.evaluate(() => document.fonts.ready.then(() => true));
      tEval += Date.now() - s; s = Date.now();
      if (o.method === 'png') buf = Buffer.from(await page.screenshot({ clip: box, type: 'png', captureBeyondViewport: false }));
      else if (o.method === 'jpeg') buf = Buffer.from(await page.screenshot({ clip: box, type: 'jpeg', quality: o.quality, captureBeyondViewport: false }));
      else {
        const r = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg', quality: o.quality,
          clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 },
          fromSurface: true, optimizeForSpeed: true,
        });
        buf = Buffer.from(r.data, 'base64');
      }
      tCap += Date.now() - s;
    }
    bytes += buf.length;
    s = Date.now();
    if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
    tWrite += Date.now() - s;
  }
  ff.stdin.end();
  const code = await ffDone;
  const loopMs = Date.now() - loopStart;
  const sp = [...ffErr.matchAll(/speed=\s*([\d.]+)x/g)];
  // A normal browser.close() sometimes hangs for minutes on this PC (one worker took 117 s while the other took 0.2 s).
  // Wait at most 5 s; if Chrome has not exited, force-kill it: taskkill (whole tree) on Windows, SIGKILL on Linux.
  const closeStart = Date.now();
  const chromeProc = browser.process();
  const chromePid = chromeProc ? chromeProc.pid : null;
  let forced = false;
  const closed = await Promise.race([browser.close().then(() => true), new Promise(r => setTimeout(() => r(false), 5000))]);
  if (!closed) {
    forced = true;
    if (IS_WIN) {
      try { execSync(`taskkill /PID ${chromePid} /T /F`, { stdio: 'ignore' }); } catch (e) { /* already gone */ }
    } else if (chromeProc) {
      try { chromeProc.kill('SIGKILL'); } catch (e) { /* already gone */ }
    }
  }
  const closeS = (Date.now() - closeStart) / 1000;
  // Log the ffmpeg error BEFORE exiting (the exit happens in the write callback below), and exit non-zero
  // when ffmpeg failed, so the driver stops with the real error.
  if (code !== 0) console.error('ffmpeg error: ' + ffErr.slice(-800));
  printAndExit(JSON.stringify({
    worker: true, method: o.method, first: o.first, count: o.count, out: o.out,
    browserCloseS: +closeS.toFixed(2), browserForceKilled: forced,
    startup: { launchS: +launchS.toFixed(2), readyS: +readyS.toFixed(2) },
    loopSeconds: +(loopMs / 1000).toFixed(2),
    msEvalPerFrame: +(tEval / o.count).toFixed(1),
    msCapturePerFrame: +(tCap / o.count).toFixed(1),
    msWritePerFrame: +(tWrite / o.count).toFixed(1),
    avgCaptureBytes: Math.round(bytes / o.count),
    ffmpegExit: code, ffmpegSpeed: sp.length ? sp[sp.length - 1][1] + 'x' : 'n/a',
    renderer: info.renderer, canvas: info.canvas, pageErrors: errs.length ? errs : 'none',
  }), code === 0 ? 0 : 1);
}

// ---------------------------------------------------------------- DRIVER
function runProc(exe, args) {
  return new Promise((resolve) => {
    const p = spawn(exe, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d.toString(); });
    p.stderr.on('data', d => { err += d.toString(); });
    p.on('error', e => resolve({ code: -1, out, err: String(e) }));
    p.on('close', code => resolve({ code, out, err }));
  });
}

async function driver(o) {
  const T = Math.round(o.duration * o.fps);
  const base = Math.round(o.startSec * o.fps);
  const dir = path.join(o.work, o.tag);
  fs.mkdirSync(dir, { recursive: true });
  const outFile = o.out;
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });

  // CPU sampler: Windows only (total CPU % per second). Not available here on Linux, so it is reported as null.
  const cpu = [];
  const sampler = (IS_WIN && !o.noSampler) ? spawn('powershell.exe', ['-NoProfile', '-Command',
    "Get-Counter -Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 1 -Continuous | ForEach-Object { [math]::Round($_.CounterSamples[0].CookedValue,1) }"],
    { stdio: ['ignore', 'pipe', 'ignore'] }) : null;
  if (sampler) sampler.stdout.on('data', d => d.toString().split('\n').forEach(l => { const v = parseFloat(l); if (!isNaN(v)) cpu.push(v); }));
  if (sampler) await new Promise(r => setTimeout(r, 1500));
  const cpuBefore = cpu.slice();

  const t0 = Date.now();
  const jobs = [];
  for (let k = 0; k < o.chunks; k++) {
    const a = Math.round(k * T / o.chunks), b = Math.round((k + 1) * T / o.chunks);
    const chunkFile = path.join(dir, `chunk${k}.ts`);
    const args = [__filename, '--worker', '--method', o.method, '--quality', String(o.quality), '--raf', String(o.raf),
      '--fps', String(o.fps), '--width', String(o.width), '--height', String(o.height), '--dpr', String(o.dpr),
      '--crf', String(o.crf), '--preset', o.preset, '--first', String(base + a), '--count', String(b - a), '--out', chunkFile,
      '--chrome', o.chrome, '--ffmpeg', o.ffmpeg, '--storyboard', o.storyboardFile];
    const s = Date.now();
    jobs.push(runProc(process.execPath, args).then(r => ({ k, a, b, chunkFile, wallS: (Date.now() - s) / 1000, ...r })));
  }
  const res = await Promise.all(jobs);
  const renderS = (Date.now() - t0) / 1000;
  const workers = res.map(r => {
    const line = r.out.trim().split('\n').filter(Boolean).pop() || '';
    let j = {}; try { j = JSON.parse(line); } catch (e) { j = { parseError: line, err: r.err.slice(-500) }; }
    return { chunk: r.k, frames: r.b - r.a, wallS: +r.wallS.toFixed(2), exit: r.code,
      ...(r.code !== 0 ? { stderr: r.err.slice(-800) } : {}), ...j };
  });
  if (res.some(r => r.code !== 0)) {
    const failed = workers.filter(w => w.exit !== 0).map(w => ({ chunk: w.chunk, exit: w.exit, stderr: w.stderr || w.err || w.parseError || 'no output' }));
    throw new Error('worker failed: ' + JSON.stringify(failed));
  }

  // join chunks with the concat demuxer, stream copy (no re-encode)
  const list = path.join(dir, 'chunks.txt');
  // The concat list quotes each path with single quotes. A single quote inside a path is written as '\'' (ffmpeg's rule).
  const quoteForConcat = p => `'${p.replace(/'/g, "'\\''")}'`;
  fs.writeFileSync(list, res.map(r => `file ${quoteForConcat(r.chunkFile)}`).join('\n') + '\n');
  const joined = path.join(dir, 'joined.ts');
  const t1 = Date.now();
  const j1 = await runProc(o.ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined]);
  const joinS = (Date.now() - t1) / 1000;
  if (j1.code !== 0) throw new Error('concat failed: ' + j1.err);

  // mux voice (trimmed to the video length) with video stream copy
  const t2 = Date.now();
  const muxArgs = o.noAudio
    ? ['-y', '-hide_banner', '-loglevel', 'error', '-i', joined, '-c:v', 'copy', '-an', '-t', String(o.duration), '-movflags', '+faststart', outFile]
    : ['-y', '-hide_banner', '-loglevel', 'error', '-i', joined, '-ss', String(o.startSec), '-i', o.audioFile,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', String(o.duration), '-movflags', '+faststart', outFile];
  const j2 = await runProc(o.ffmpeg, muxArgs);
  const muxS = (Date.now() - t2) / 1000;
  if (j2.code !== 0) throw new Error('mux failed: ' + j2.err);
  const jobWallS = (Date.now() - t0) / 1000;

  if (sampler) sampler.kill();
  const cpuAll = cpu.slice(cpuBefore.length > 0 ? cpuBefore.length : 0);
  const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null;

  const outBytes = fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
  const renderers = [...new Set(workers.map(w => w.renderer).filter(Boolean))];
  const summary = {
    tag: o.tag, method: o.method, quality: o.quality, raf: o.raf, chunks: o.chunks,
    storyboard: o.storyboardFile, audio: o.noAudio ? null : o.audioFile,
    startSec: o.startSec, frames: T, outFile, outBytes,
    jobWallS: +jobWallS.toFixed(2), jobFps: +(T / jobWallS).toFixed(2),
    renderPhaseS: +renderS.toFixed(2), joinS: +joinS.toFixed(2), muxS: +muxS.toFixed(2),
    workers,
    cpuPctAvgDuringJob: avg(cpuAll), cpuPctBeforeJob: avg(cpuBefore),
    cpuSamplesDuringJob: cpuAll.length,
    when: new Date().toISOString(),
  };
  if (o.results) fs.appendFileSync(o.results, JSON.stringify(summary) + '\n');
  console.log(JSON.stringify(summary, null, 1));
  // One human-readable line at the end.
  console.log(`RENDER_DONE frames=${T} seconds=${jobWallS.toFixed(1)} fps=${(T / jobWallS).toFixed(2)} ` +
    `chunks=${o.chunks} method=${o.method} quality=${o.quality} waits=${o.raf} out=${outFile} ` +
    `bytes=${outBytes} renderer="${renderers.join(' | ')}"`);
}

(async () => {
  const o = parseArgs(process.argv.slice(2));
  if (o.worker) return worker(o);
  // Bad numbers and methods in the options are refused here, before the storyboard is read or anything is rendered.
  const badOptions = checkOptions(o);
  if (badOptions.length) return usageError(badOptions);
  if (!o.storyboard) throw new UsageError('--storyboard <file> is required, for example --storyboard storyboards/chameleon/storyboard.json');
  if (!o.out) throw new UsageError('--out <file.mp4> is required');
  let sb;
  try { sb = loadStoryboard(o.storyboard); }
  catch (e) { throw new UsageError(`${o.storyboard}: ${e.message}`); }
  const m = sb.data.meta;
  // Values not given on the command line come from the storyboard.
  if (!o.given.has('duration')) o.duration = m.duration;
  if (!o.given.has('fps')) o.fps = m.fps;
  if (!o.given.has('width')) o.width = m.canvas.width;
  if (!o.given.has('height')) o.height = m.canvas.height;
  // The frame count depends on the duration and fps (from the storyboard or the options), so it is checked here.
  const frames = Math.round(o.duration * o.fps);
  const frameProblems = [];
  if (frames < 1) frameProblems.push(`the duration (${o.duration} s) at ${o.fps} frames per second gives no frames; need at least 1`);
  else if (o.chunks > frames) frameProblems.push(`--chunks ${o.chunks} is more than the ${frames} frames in the video`);
  if (frameProblems.length) return usageError(frameProblems);
  // Check the voice file before anything is rendered (a full render takes minutes). --no-audio never uses it.
  if (!o.noAudio && !fs.existsSync(sb.audioFile)) {
    console.error(`RENDER ERROR: voice file named in the storyboard not found: ${sb.audioFile}`);
    process.exitCode = 1;
    return;
  }
  o.storyboardFile = sb.file;
  o.audioFile = sb.audioFile;
  o.chrome = common.resolveChrome(o.chrome);
  o.ffmpeg = common.resolveFfmpeg(o.ffmpeg);
  // Made absolute here: the chunk paths in the concat list are read by ffmpeg relative to the list file, so a relative
  // --work would send ffmpeg to the wrong folder.
  o.work = path.resolve(o.work || path.join(os.tmpdir(), 'kit_render'));
  return driver(o);
})().catch(e => {
  if (e instanceof UsageError) { usageError([e.message]); return; }
  console.error('FAILED', e); process.exit(1);
});
