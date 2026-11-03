// COPY FOR THE render-test WORKFLOW (.github/workflows/render_test.yml).
// Copied from render_test\fast\render_fast.cjs (the Windows experiment). The frame, timing and join logic is unchanged.
// Changes for this copy only: Chrome and ffmpeg are found per platform (CHROME_PATH / FFMPEG env or --chrome / --ffmpeg,
// Windows paths only as a fallback on Windows), files are read from this script's own folder, output goes to --out,
// the Windows-only taskkill is used on Windows only (Linux uses SIGKILL), Chrome gets --no-sandbox etc. on Linux only,
// the summary line RENDER_DONE is printed at the end, and nothing is written into the repo.
// ONE BEHAVIOUR CHANGE (deliberate): a worker whose ffmpeg fails now exits with code 1 (the Windows experiment exited 0),
// so the driver stops at once and prints the worker's stderr. Frame logic is unaffected.
//
// Fast renderer. One file, two roles:
//
//  DRIVER (default): splits frames [start .. start+duration*fps) into N chunks, renders each chunk in its own
//    headless Chrome (worker process, in parallel), joins the chunk files with the ffmpeg concat demuxer (-c copy),
//    then muxes voice.mp3 (trimmed to the video length). Prints a JSON summary and a RENDER_DONE line.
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
// Usage example (what the workflow runs):
//   node render_fast.cjs --method cdp-jpeg --raf 2 --quality 92 --chunks 4 --duration 61.03 --out out/final.mp4

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawn, execSync } = require('child_process');
const { once } = require('events');
const puppeteer = require('puppeteer-core');

const IS_WIN = process.platform === 'win32';
const IS_LINUX = process.platform === 'linux';
const SRC_DIR = __dirname;                              // index.html and voice.mp3 sit next to this script
const SRC = path.join(SRC_DIR, 'index.html');
const AUDIO = path.join(SRC_DIR, 'voice.mp3');
const WIN_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WIN_FFMPEG = 'E:/Youtube Project/ffmpeg-9.0.1-essentials_build/ffmpeg-9.0.1-essentials_build/bin/ffmpeg.exe';
const SW_ARGS = ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'];
// Needed on GitHub-style Linux runners (Chrome cannot run its sandbox there; /dev/shm is small).
const LINUX_ARGS = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'];

const DEFAULTS = {
  worker: false, method: 'png', quality: 92, raf: 2, chunks: 1, startSec: 0, duration: 10, fps: 30,
  width: 1080, height: 1920, dpr: 1, crf: 20, preset: 'medium', out: null, first: 0, count: 0,
  tag: 'run', noAudio: false, noSampler: false,
  chrome: null, ffmpeg: null, work: null, results: null,
};

// Chrome: --chrome arg, else CHROME_PATH env, else the Windows path only on Windows (if it exists). Otherwise stop.
function resolveChrome(given) {
  if (given) return given;
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (IS_WIN && fs.existsSync(WIN_CHROME)) return WIN_CHROME;
  throw new Error('Chrome not found: set CHROME_PATH (or pass --chrome <path>).');
}
// ffmpeg: --ffmpeg arg, else FFMPEG env, else the Windows path on Windows (if it exists), else "ffmpeg" from PATH.
function resolveFfmpeg(given) {
  if (given) return given;
  if (process.env.FFMPEG) return process.env.FFMPEG;
  if (IS_WIN && fs.existsSync(WIN_FFMPEG)) return WIN_FFMPEG;
  return 'ffmpeg';
}

function parseArgs(argv) {
  const a = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i].replace(/^--/, '');
    const k = raw.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (!(k in a)) throw new Error('unknown option --' + raw);
    if (typeof DEFAULTS[k] === 'boolean') { a[k] = true; continue; }
    const v = argv[++i];
    a[k] = typeof DEFAULTS[k] === 'number' ? Number(v) : v;
  }
  return a;
}

// Print one line and exit only after stdout has been flushed (matters for pipes on Linux).
function printAndExit(text, code) {
  process.stdout.write(text + '\n', () => process.exit(code));
}

// ---------------------------------------------------------------- WORKER
async function worker(o) {
  const w0 = Date.now();
  const marks = {};
  const browser = await puppeteer.launch({ executablePath: o.chrome, headless: true, args: [...SW_ARGS, ...(IS_LINUX ? LINUX_ARGS : [])] });
  marks.launchS = (Date.now() - w0) / 1000;
  const page = await browser.newPage();
  await page.setViewport({ width: o.width, height: o.height, deviceScaleFactor: o.dpr });
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await page.goto(pathToFileURL(SRC).href, { waitUntil: 'load' });
  marks.gotoLoadS = (Date.now() - w0) / 1000;
  await page.waitForFunction(() => typeof window.__renderAt === 'function', { timeout: 120000 });
  marks.readyS = (Date.now() - w0) / 1000;
  // Same control hiding as render.cjs (in-memory only; index.html on disk is not changed)
  await page.evaluate(() => {
    ['center', 'restart', 'bar', 'msg'].forEach(id => { document.getElementById(id).style.display = 'none'; });
  });
  const info = await page.evaluate(() => {
    const c = document.getElementById('gl');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null, canvas: [c.width, c.height] };
  });
  const box = await (await page.$('#stage')).boundingBox();
  const cdp = o.method === 'cdp-jpeg' ? await page.createCDPSession() : null;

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
  // when ffmpeg failed, so the driver stops with the real error. (The Windows experiment exited 0 here.)
  if (code !== 0) console.error('ffmpeg error: ' + ffErr.slice(-800));
  printAndExit(JSON.stringify({
    worker: true, method: o.method, first: o.first, count: o.count, out: o.out,
    browserCloseS: +closeS.toFixed(2), browserForceKilled: forced,
    startup: { launchS: +marks.launchS.toFixed(2), gotoLoadS: +marks.gotoLoadS.toFixed(2), readyS: +marks.readyS.toFixed(2) },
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
      '--chrome', o.chrome, '--ffmpeg', o.ffmpeg];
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
  fs.writeFileSync(list, res.map(r => `file '${r.chunkFile}'`).join('\n') + '\n');
  const joined = path.join(dir, 'joined.ts');
  const t1 = Date.now();
  const j1 = await runProc(o.ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined]);
  const joinS = (Date.now() - t1) / 1000;
  if (j1.code !== 0) throw new Error('concat failed: ' + j1.err);

  // mux voice (trimmed to the video length) with video stream copy
  const t2 = Date.now();
  const muxArgs = o.noAudio
    ? ['-y', '-hide_banner', '-loglevel', 'error', '-i', joined, '-c:v', 'copy', '-an', '-t', String(o.duration), '-movflags', '+faststart', outFile]
    : ['-y', '-hide_banner', '-loglevel', 'error', '-i', joined, '-ss', String(o.startSec), '-i', AUDIO,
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
  // One human-readable line at the end (used by the workflow's step summary).
  console.log(`RENDER_DONE frames=${T} seconds=${jobWallS.toFixed(1)} fps=${(T / jobWallS).toFixed(2)} ` +
    `chunks=${o.chunks} method=${o.method} quality=${o.quality} waits=${o.raf} out=${outFile} ` +
    `bytes=${outBytes} renderer="${renderers.join(' | ')}"`);
}

(async () => {
  const o = parseArgs(process.argv.slice(2));
  if (o.worker) return worker(o);
  if (!o.out) throw new Error('--out <file.mp4> is required');
  o.chrome = resolveChrome(o.chrome);
  o.ffmpeg = resolveFfmpeg(o.ffmpeg);
  o.work = o.work || path.join(os.tmpdir(), 'render_fast');
  return driver(o);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
