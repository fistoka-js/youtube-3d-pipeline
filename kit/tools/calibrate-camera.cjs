#!/usr/bin/env node
// Named-shot calibration (stage 2, step 6). Node only, no browser, deterministic (a fixed seed).
//
// For each segment of the chameleon's RAW camera path (the stretch between two consecutive raw keys) it tries named shots
// (the vocabulary in engine/camera.js, "named" mode) and keeps the one that best reproduces the raw path:
//   1. random candidates: for each shot, PER_SHOT parameter sets drawn from the schema's bounds (seeded; "hold" once);
//   2. a refinement: the best candidate is moved one parameter at a time, REFINE_ROUNDS rounds, each round with smaller steps.
// Every candidate is planned and built by the real engine (camera.plan / camera.build with the real three.js). A candidate
// starts from the raw key's own pose (so each segment is judged on its own), and is compared with the raw path at each 0.25 s
// sample of the segment, both ends included. Shake and orbit are left out of this per-segment comparison (the path only). The
// "chained" numbers at the end use the named camera as it will be built (each segment starts where the one before ended), with
// the shake and the orbit, against the raw camera with the same, for every 0.25 s of the video.
// Errors per sample: camera position (world units), look-at point (world units), field of view (degrees), and the picture-space
// difference (pixels at 540x960): each camera's look-at point is projected through both cameras, and the two landings are
// compared (the larger of the raw and the named one). The picture-space difference is reported, not scored.
// score = mean position error + mean look-at error + mean field-of-view error / 10. The lowest score among the candidates the
// camera accepts is chosen.
// Outputs (written by the command, not by calibrate()):
//   storyboards/chameleon/camera-named.json              the chameleon storyboard with its camera section replaced by the named
//                                                        one (for comparison only; the shipped storyboard keeps the raw camera)
//   render/stage2-named-compare/calibration.json         every candidate tried, per segment, with its errors
//   render/stage2-named-compare/calibration-summary.csv  one row per segment: chosen shot, candidates, remaining and chained error
//   render/stage2-named-compare/camera-samples.csv       one row per 0.25 s: the difference between the two full cameras
//
// Usage (from the kit folder):  node tools/calibrate-camera.cjs
//   options: --storyboard <file> (default storyboards/chameleon/storyboard.json)  --out <folder>  --named-out <file>
//            --per-shot <n> (default 24)  --seed <integer> (default 20260)
// calibrate() is exported for the tests: it takes the storyboard data (and optionally the three.js module) and writes nothing.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const camera = require('../template/engine/camera.js');
const { loadStoryboard } = require('./storyboard.cjs');

const KIT = path.resolve(__dirname, '..');
const DEFAULT_STORYBOARD = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const DEFAULT_NAMED = path.join(KIT, 'storyboards', 'chameleon', 'camera-named.json');
const DEFAULT_OUT = path.join(KIT, 'render', 'stage2-named-compare');
const VENDOR_THREE = path.join(KIT, 'vendor', 'three.module.js');
const W = 540, H = 960;               // the picture size for the projected look-at point
const STEP = 0.25;                    // seconds between the samples
const SHOTS = ['hold', 'push_in', 'pull_out', 'orbit', 'pan', 'tilt', 'fly_to', 'drift', 'whip'];
const DEFAULT_SEED = 20260;
const DEFAULT_PER_SHOT = 24;
const REFINE_ROUNDS = 3;

const r3 = x => Math.round(x * 1000) / 1000;

// A seeded generator (mulberry32): the same seed gives the same numbers on every run.
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The real three.js (the vendor file is copied to a temporary folder as .mjs, so Node loads it as a module).
async function loadThree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-calibrate-three-'));
  const copy = path.join(dir, 'three.mjs');
  fs.copyFileSync(VENDOR_THREE, copy);
  return import(pathToFileURL(copy).href);
}

// Error numbers for a list of rows. Each row: dp (position), dl (look-at), df (field of view, degrees), dpx (pixels).
// A row whose dpx is null has a point behind a camera: the picture-space figures leave it out, and pxBehind counts it (the key is
// written only when some row is behind a camera, so the output is unchanged when none is).
function metrics(rows) {
  const n = rows.length || 1;
  const agg = (k, rs, m) => ({ max: Math.max(0, ...rs.map(r => r[k])), mean: rs.reduce((a, r) => a + r[k], 0) / m });
  const p = agg('dp', rows, n), l = agg('dl', rows, n), f = agg('df', rows, n);
  const seen = rows.filter(r => r.dpx !== null);
  const x = agg('dpx', seen, seen.length || 1);
  const out = {
    maxPos: p.max, meanPos: p.mean, maxLook: l.max, meanLook: l.mean, maxFov: f.max, meanFov: f.mean,
    maxPx: x.max, meanPx: x.mean, score: p.mean + l.mean + f.mean / 10,
  };
  if (rows.length !== seen.length) out.pxBehind = rows.length - seen.length;
  return out;
}

// The sample times of [a, b]: every STEP from a, and b itself at the end.
function sampleTimes(a, b) {
  const out = [];
  for (let i = 0; a + i * STEP < b - 1e-9; i++) out.push(a + i * STEP);
  out.push(b);
  return out;
}

// One sample of a built camera: position, look-at point, field of view, and its view and projection matrices.
function sampleCamera(THREE, cam, built, t) {
  const T = built.update(t);
  cam.updateMatrixWorld();
  // The camera's two matrices are kept, so any world point can be projected through this camera later (see projectPx).
  return { P: [cam.position.x, cam.position.y, cam.position.z], T: [T.x, T.y, T.z], fov: cam.fov,
    view: cam.matrixWorldInverse.elements.slice(), proj: cam.projectionMatrix.elements.slice() };
}
// Where a world point lands on the picture (pixels at 540x960) through a sample's camera. A point behind the camera (clip-space w
// not above 0) has no place on the picture: null is returned, and diffRow() counts it (it is not a pixel distance).
function projectPx(THREE, s, point) {
  const view = new THREE.Matrix4().fromArray(s.view), proj = new THREE.Matrix4().fromArray(s.proj);
  const clip = new THREE.Vector4(point[0], point[1], point[2], 1).applyMatrix4(view).applyMatrix4(proj);
  if (!(clip.w > 0)) return null;
  const v = new THREE.Vector3(point[0], point[1], point[2]);
  v.applyMatrix4(view).applyMatrix4(proj);
  return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
}
// The differences of two samples (the row that metrics() reads). dpx is the picture-space difference: each camera's look-at point
// is projected through both cameras, and the two landings are compared in pixels. A camera's own look-at point always lands on the
// same place in its own picture, so the picture-space difference is the distance between the two landings of the same world point.
// The larger of the two (the raw look-at point and the named one) is kept.
function diffRow(THREE, a, b) {
  const d = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  const pxd = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const landings = [projectPx(THREE, a, b.T), projectPx(THREE, b, b.T), projectPx(THREE, b, a.T), projectPx(THREE, a, a.T)];
  // Any point behind a camera: no picture-space difference for this row (dpx null; metrics() counts it).
  if (landings.some(p => p === null)) return { dp: d(a.P, b.P), dl: d(a.T, b.T), df: Math.abs(a.fov - b.fov), dpx: null };
  const rawPoint = pxd(landings[0], landings[1]);
  const namedPoint = pxd(landings[2], landings[3]);
  return { dp: d(a.P, b.P), dl: d(a.T, b.T), df: Math.abs(a.fov - b.fov), dpx: Math.max(rawPoint, namedPoint) };
}

// The parameters of a shot, from the schema: one spec per number (an array gives one spec per component) or per choice.
function paramSpecs(schema, shot) {
  const def = schema.$defs[`shot_${shot}`];
  const specs = [];
  for (const [name, prop] of Object.entries(def.properties)) {
    if (name === 'shot' || name === 'to') continue;
    if (prop.enum) specs.push({ name, kind: 'enum', choices: prop.enum });
    else if (prop.type === 'array') {
      for (let i = 0; i < prop.minItems; i++) specs.push({ name, index: i, kind: 'number', min: prop.items.minimum, max: prop.items.maximum });
    } else specs.push({ name, kind: 'number', min: prop.minimum, max: prop.maximum });
  }
  return specs;
}
// Sets one value of a parameter set (an array component goes into a copy of its list).
function setParam(p, spec, v) {
  if (spec.index === undefined) { p[spec.name] = v; return; }
  const list = p[spec.name] ? p[spec.name].slice() : [];
  list[spec.index] = v;
  p[spec.name] = list;
}
const getParam = (p, spec) => (spec.index === undefined ? p[spec.name] : p[spec.name][spec.index]);

// Draws one candidate's parameters from the bounds (rounded to 3 decimals, so the written storyboard has the same numbers).
// fly_to is the only shot with a set; it always goes to the segment's end set.
function randomParams(schema, shot, rng, endSet) {
  const p = {};
  for (const spec of paramSpecs(schema, shot)) {
    if (spec.kind === 'enum') { p[spec.name] = spec.choices[Math.floor(rng() * spec.choices.length)]; continue; }
    setParam(p, spec, r3(spec.min + (spec.max - spec.min) * rng()));
  }
  if (shot === 'fly_to') p.set = endSet;
  return p;
}
// The segment object the camera module reads: the shot, its end anchor, its parameters.
function segmentOf(shot, toAnchor, p) {
  return { shot, to: toAnchor, ...p };
}

// Builds one candidate (one shot with its parameters) for one raw segment and compares it with the raw samples of that segment.
// ctx: { THREE, words, sets, view, start (the raw key's pose, local), toAnchor, times, ref (the raw samples), endSet }.
function evaluate(ctx, shot, p) {
  const rec = { shot, params: p };
  try {
    const section = { mode: 'named', view: ctx.view, start: ctx.start, segments: [segmentOf(shot, ctx.toAnchor, p)] };
    const cam = new ctx.THREE.PerspectiveCamera(54, W / H, 0.1, 300);
    const built = camera.build(ctx.THREE, cam, section, { words: ctx.words, sets: ctx.sets, W, H });
    const rows = ctx.times.map((t, i) => diffRow(ctx.THREE, sampleCamera(ctx.THREE, cam, built, t), ctx.ref[i]));
    Object.assign(rec, metrics(rows), { refused: false });
  } catch (e) {
    rec.refused = true;
    rec.reason = String(e && e.message);
  }
  return rec;
}

// The endpoint fits: for each shot, the parameters that would land it on the raw key at the end of the segment (the same
// target, height, distance, azimuth or angle change). They are only starting points for the search; each one is built and
// measured like any other candidate. Inputs are local to the end set: startPos, startTarget (where the chain is now) and
// endPos, endTarget (the raw key). Returns a list of { shot, params }.
function seedParams(shot, c) {
  const DEG = 180 / Math.PI;
  const within = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = a => { let x = a; while (x > 180) x -= 360; while (x < -180) x += 360; return x; };
  const pt = v => v.map(x => r3(within(x, -6, 6)));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const yaw = (p, t) => Math.atan2(t[0] - p[0], t[2] - p[2]) * DEG;
  const elev = (p, t) => Math.asin((t[1] - p[1]) / dist(p, t)) * DEG;
  const lt = c.endTarget, lp = c.endPos;
  const r = Math.hypot(lp[0] - lt[0], lp[2] - lt[2]);
  const az = yaw(lt, lp);                                        // the end camera's direction around the target, degrees
  const out = [];
  const both = (p) => [{ ...p, ease: 'linear' }, { ...p, ease: 'fly' }];
  if (shot === 'fly_to') {
    for (const arc of [0, 1]) for (const ease of ['linear', 'fly']) {
      out.push({ set: c.endSet, target: pt(lt), distance: r3(within(r, 1, 20)), height: r3(within(lp[1], -1, 6)), azimuth: r3(within(az, -360, 360)), arc, ease });
    }
  } else if (shot === 'push_in' || shot === 'pull_out') {
    for (const p of both({ target: pt(lt), distance: r3(within(dist(lp, lt), 1, 20)) })) out.push(p);
  } else if (shot === 'orbit') {
    const a0 = yaw(lt, c.startPos);
    for (const turn of [0, 360, -360]) {
      for (const p of both({ target: pt(lt), angle: r3(within(wrap(az - a0) + turn, -360, 360)), height: r3(within(lp[1], -1, 6)) })) out.push(p);
    }
  } else if (shot === 'pan') {
    // camera.js turns the look direction's yaw by minus "angle" (see its pan shot), so the seed is start yaw minus end yaw.
    for (const p of both({ angle: r3(within(wrap(yaw(c.startPos, c.startTarget) - yaw(lp, lt)), -180, 180)) })) out.push(p);
  } else if (shot === 'tilt') {
    for (const p of both({ angle: r3(within(elev(lp, lt) - elev(c.startPos, c.startTarget), -80, 80)) })) out.push(p);
  } else if (shot === 'drift') {
    const off = [0, 1, 2].map(i => ((lp[i] - c.startPos[i]) + (lt[i] - c.startTarget[i])) / 2);
    for (const p of both({ offset: off.map(x => r3(within(x, -5, 5))) })) out.push(p);
  } else if (shot === 'whip') {
    for (const p of both({ target: pt(lt) })) out.push(p);
  }
  return out;
}

// Calibrates one raw segment: the endpoint fits (seeds), random candidates for each shot allowed here, then the refinement of
// the best one. Returns { chosen, candidates } (candidates in the order they were tried; refused ones are kept, marked).
function calibrateSegment(ctx, schema, shotsHere, rng) {
  const candidates = [];
  let best = null;
  const consider = (rec, stage) => {
    rec.stage = stage;
    rec.n = candidates.length + 1;
    candidates.push(rec);
    if (!rec.refused && (best === null || rec.score < best.score)) best = rec;
  };
  for (const s of ctx.seeds) consider(evaluate(ctx, s.shot, s.params), 'seed');
  for (const shot of shotsHere) {
    const n = shot === 'hold' ? 1 : ctx.perShot;
    for (let i = 0; i < n; i++) consider(evaluate(ctx, shot, shot === 'hold' ? {} : randomParams(schema, shot, rng, ctx.endSet)), 'random');
  }
  if (best !== null && best.shot !== 'hold') {
    const specs = paramSpecs(schema, best.shot).filter(s => s.kind === 'number');
    for (let round = 0; round < REFINE_ROUNDS; round++) {
      for (const spec of specs) {
        for (const dir of [1, -1]) {
          const cur = best;
          const step = (spec.max - spec.min) * 0.02 / (2 ** round);
          const v = Math.min(spec.max, Math.max(spec.min, r3(getParam(cur.params, spec) + dir * step)));
          const p = { ...cur.params };
          setParam(p, spec, v);
          consider(evaluate(ctx, cur.shot, p), 'refine');
        }
      }
    }
  }
  if (best === null) throw new Error(`no candidate was accepted by the camera (${candidates.length} tried)`);
  return { chosen: best, candidates };
}

// The raw camera's samples at the given times (without shake and orbit when the section has none).
function samplesOf(THREE, section, words, sets, times) {
  const cam = new THREE.PerspectiveCamera(54, W / H, 0.1, 300);
  const built = camera.build(THREE, cam, section, { words, sets, W, H });
  return times.map(t => sampleCamera(THREE, cam, built, t));
}

// Calibrates the raw camera's segments. opts: { perShot, seed, segments (optional list of raw segment numbers, for tests), THREE }.
// Returns { named (the named camera section), segments (one record per raw segment), overall, samples, perShot, seed }.
async function calibrate(storyboard, opts = {}) {
  const THREE = opts.THREE || await loadThree();
  const perShot = opts.perShot || DEFAULT_PER_SHOT;
  const seed = opts.seed === undefined ? DEFAULT_SEED : opts.seed;
  const { words, sets, meta } = storyboard;
  const raw = storyboard.camera;
  const keys = raw.keys;
  const rawPlan = camera.plan(raw, { words, sets, duration: meta.duration });
  const rawNoExtras = { mode: 'raw', view: raw.view, keys: raw.keys };
  const orbitFrom = raw.orbit ? rawPlan.orbit.from : Infinity;
  const only = opts.segments ? new Set(opts.segments) : null;
  const start = { at: keys[0].at, set: keys[0].set, pos: keys[0].pos, target: keys[0].target };
  // The chain: the camera's pose where the next segment starts (local, like a raw key). It starts at the first key, and after each
  // segment it is the pose that segment ends on, so each segment is calibrated from the pose the named camera really has there.
  let chain = start;
  const segmentsOut = [];
  const namedSegments = [];
  for (let k = 0; k < keys.length - 1; k++) {
    const a = keys[k], b = keys[k + 1];
    const ta = rawPlan.keys[k].t, tb = rawPlan.keys[k + 1].t;
    const rec = { index: k, startT: ta, endT: tb, fromSet: a.set, toSet: b.set, rawStart: { pos: a.pos, target: a.target },
      rawEnd: { pos: b.pos, target: b.target }, calibrated: false };
    let seg;
    if (ta >= orbitFrom) {
      rec.reason = `the finale orbit starts at ${orbitFrom} s and replaces the camera, so this segment is never seen; written as hold`;
      seg = { shot: 'hold', to: b.at };
    } else if (only && !only.has(k)) {
      rec.reason = 'not in the list of segments asked for; written as hold';
      seg = { shot: 'hold', to: b.at };
    } else {
      const times = sampleTimes(ta, tb);
      const ref = samplesOf(THREE, { ...rawNoExtras, keys: [a, b] }, words, sets, times);
      // A segment that changes set can only be a fly_to; inside one set, every shot except fly_to (fly_to is for sets only).
      const shotsHere = chain.set === b.set ? SHOTS.filter(s => s !== 'fly_to') : ['fly_to'];
      // The chain's pose and the raw key's pose, both local to the end set (the set's x is taken off), for the endpoint fits.
      const toEnd = p => [p[0] + sets[chain.set] - sets[b.set], p[1], p[2]];
      const fit = { startPos: toEnd(chain.pos), startTarget: toEnd(chain.target), endPos: b.pos, endTarget: b.target, endSet: b.set };
      const seeds = shotsHere.flatMap(shot => seedParams(shot, fit).map(params => ({ shot, params })));
      const ctx = { THREE, words, sets, view: raw.view, start: { ...chain, at: a.at }, toAnchor: b.at, times, ref, endSet: b.set, perShot, seeds };
      const { chosen, candidates } = calibrateSegment(ctx, camera.schema, shotsHere, makeRng(seed + k * 1000));
      rec.calibrated = true;
      rec.shotsTried = shotsHere;
      rec.candidates = candidates;
      rec.chosen = chosen;
      seg = segmentOf(chosen.shot, b.at, chosen.params);
    }
    namedSegments.push(seg);
    segmentsOut.push(rec);
    // Where the chain is now: the end of this segment, as the camera module builds it (absolute), turned back into local numbers.
    const endSet = seg.set !== undefined ? seg.set : chain.set;
    const built = camera.plan({ mode: 'named', view: raw.view, start: { ...chain, at: a.at }, segments: [seg] }, { words, sets });
    const endKey = built.keys[built.keys.length - 1];
    const setX = sets[endSet];
    chain = { at: b.at, set: endSet,
      pos: [endKey.pos[0] - setX, endKey.pos[1], endKey.pos[2]], target: [endKey.target[0] - setX, endKey.target[1], endKey.target[2]] };
  }
  // The named camera section: the raw start pose, the chosen segments in order, and the raw shake and orbit (unchanged).
  const named = { mode: 'named', view: raw.view, start, segments: namedSegments };
  if (raw.shake !== undefined) named.shake = raw.shake;
  if (raw.orbit !== undefined) named.orbit = raw.orbit;
  // The chained check: the named camera as it is built (shake and orbit included), against the raw camera, every 0.25 s.
  const fullTimes = sampleTimes(0, rawPlan.end);
  const rawFull = samplesOf(THREE, raw, words, sets, fullTimes);
  const namedFull = samplesOf(THREE, named, words, sets, fullTimes);
  const rowsAt = fullTimes.map((t, i) => diffRow(THREE, namedFull[i], rawFull[i]));
  for (const rec of segmentsOut) {
    const rows = fullTimes.map((t, i) => [t, i]).filter(([t]) => t >= rec.startT - 1e-9 && t <= rec.endT + 1e-9).map(([, i]) => rowsAt[i]);
    rec.chained = metrics(rows);
  }
  const samples = fullTimes.map((t, i) => ({ t, dp: rowsAt[i].dp, dl: rowsAt[i].dl, df: rowsAt[i].df, dpx: rowsAt[i].dpx }));
  return { named, segments: segmentsOut, overall: metrics(rowsAt), samples, perShot, seed, step: STEP, picture: { W, H } };
}

// Writes the outputs of a calibration (the command's job, not calibrate()'s). storyboardPath: the raw storyboard (read again so the
// named file keeps every other section exactly as written).
function writeOutputs(result, storyboardPath, namedPath, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const raw = JSON.parse(fs.readFileSync(storyboardPath, 'utf8'));
  fs.writeFileSync(namedPath, JSON.stringify({ ...raw, camera: result.named }, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'calibration.json'), JSON.stringify(result, null, 1) + '\n');
  const cols = ['segment', 'start_s', 'end_s', 'set_from', 'set_to', 'calibrated', 'chosen_shot', 'chosen_params', 'candidates_tried',
    'refused', 'remaining_max_pos', 'remaining_mean_pos', 'remaining_max_look', 'remaining_mean_look', 'remaining_max_fov_deg',
    'remaining_mean_fov_deg', 'remaining_max_px', 'remaining_mean_px', 'chained_max_pos', 'chained_mean_pos', 'chained_max_look',
    'chained_mean_look', 'chained_max_fov_deg', 'chained_mean_fov_deg', 'note'];
  const f = x => (typeof x === 'number' ? x.toFixed(3) : '');
  const rows = result.segments.map(s => {
    const c = s.chosen || {}, ch = s.chained || {};
    const cand = s.candidates || [];
    return [s.index, f(s.startT), f(s.endT), s.fromSet, s.toSet, s.calibrated ? 'yes' : 'no', c.shot || '',
      c.params ? JSON.stringify(c.params) : '', cand.length, cand.filter(x => x.refused).length,
      f(c.maxPos), f(c.meanPos), f(c.maxLook), f(c.meanLook), f(c.maxFov), f(c.meanFov), f(c.maxPx), f(c.meanPx),
      f(ch.maxPos), f(ch.meanPos), f(ch.maxLook), f(ch.meanLook), f(ch.maxFov), f(ch.meanFov), s.reason || ''];
  });
  const csvCell = v => { const t = String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  fs.writeFileSync(path.join(outDir, 'calibration-summary.csv'), [cols, ...rows].map(r => r.map(csvCell).join(',')).join('\n') + '\n');
  const segOf = t => { let k = 0; for (const s of result.segments) if (t >= s.startT - 1e-9) k = s.index; return k; };
  const sampleCols = ['t_s', 'segment', 'camera_pos_diff', 'look_at_diff', 'fov_diff_deg', 'look_at_px_diff'];
  const sampleRows = result.samples.map(s => [s.t.toFixed(2), segOf(s.t), s.dp.toFixed(4), s.dl.toFixed(4), s.df.toFixed(3), s.dpx.toFixed(2)]);
  fs.writeFileSync(path.join(outDir, 'camera-samples.csv'), [sampleCols, ...sampleRows].map(r => r.join(',')).join('\n') + '\n');
}

module.exports = { calibrate, loadThree, makeRng, paramSpecs, sampleTimes, metrics, sampleCamera, projectPx, diffRow, SHOTS, DEFAULT_SEED, DEFAULT_PER_SHOT };

if (require.main === module) {
  (async () => {
    const argv = process.argv.slice(2);
    const opt = name => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
    const sbPath = path.resolve(opt('--storyboard') || DEFAULT_STORYBOARD);
    const outDir = path.resolve(opt('--out') || DEFAULT_OUT);
    const namedPath = path.resolve(opt('--named-out') || DEFAULT_NAMED);
    const perShot = opt('--per-shot') ? Number(opt('--per-shot')) : DEFAULT_PER_SHOT;
    const seed = opt('--seed') ? Number(opt('--seed')) : DEFAULT_SEED;
    const { data } = loadStoryboard(sbPath);
    const result = await calibrate(data, { perShot, seed });
    writeOutputs(result, sbPath, namedPath, outDir);
    const calibrated = result.segments.filter(s => s.calibrated).length;
    process.stdout.write(`calibrated ${calibrated} of ${result.segments.length} segments; whole video (chained) mean position error ` +
      `${result.overall.meanPos.toFixed(4)}, max ${result.overall.maxPos.toFixed(4)}\n`);
    process.stdout.write(`wrote ${path.relative(process.cwd(), namedPath)} and ${path.relative(process.cwd(), outDir)}/\n`);
  })().catch(e => { process.stderr.write(`calibration failed: ${e.message}\n`); process.exit(1); });
}
