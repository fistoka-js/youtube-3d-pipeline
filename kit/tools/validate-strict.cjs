// Strict checks for tools/validate.cjs (run as: node tools/validate.cjs <storyboard.json> --strict). Run from the kit folder.
// These are the handoff rules that the normal validator does not enforce (kit/handoffs/02-stage2-scene-library.md, "Known risks
// and tips", and kit/README.md, "Strict mode"):
//   (a) overlap. Two scenes may be shown at the same time only when the LATER-listed scene of the pair has "overlap": true.
//       An overlap with the flag may last at most 4 s. At most 2 scenes may be shown at the same moment.
//   (b) length. A scene lasts at least 1 s and at most 20 s, unless it has "length_ok": true (the flag exempts both limits).
//   (c) coverage. Every second from 0 to meta.duration is covered by at least one scene (a gap is reported with its start and end).
//       And every FRAME is covered: frame k is drawn at k / meta.fps for k from 0 to round(duration * fps) - 1 (as tools/render.cjs
//       draws it), so a scene pair that only touches exactly on a frame time leaves that frame with nothing drawn, and is reported.
// "Shown" uses the page's rule (engine/timeline.js, build().update): a scene is shown at t when
//   (t > from || (from === 0 && t >= 0)) && t < to, with from and to resolved by the page's own planList().
// The checks depend on the scene windows only. When a window cannot be resolved (a bad anchor, or a bad caption word, which
// makes the word times untrusted), the check that needs it is listed under "Not checked" by the caller, not reported.
// Numbers: a length or overlap within 1e-6 s of a limit is not a problem (float noise); a gap shorter than 1e-6 s is not a gap.
'use strict';

const timeline = require('../template/engine/timeline.js');
const { typeMap } = require('./scene-modules.cjs');

const WHOLE = '(whole file)';
const EPS = 1e-6;
const MIN_LENGTH = 1;        // seconds: a scene shorter than this is refused unless flagged
const MAX_LENGTH = 20;       // seconds: a scene longer than this is refused unless flagged
const MAX_OVERLAP = 4;       // seconds: an overlap (with the flag) longer than this is refused
const MAX_AT_ONCE = 2;       // scenes: more than this many shown at one moment is refused
const FRAME_LIMIT = 2000000; // frames: the frame-time coverage check runs up to this many frames (about 18 hours at 30 fps)
const OVERLAP_FLAG = 'overlap';
const LENGTH_FLAG = 'length_ok';
const FLAGS = [OVERLAP_FLAG, LENGTH_FLAG];
const WHY_WORDS = 'not checked, because some caption words have problems, so the scene windows (which use word anchors) cannot be ' +
  'trusted, and the length, overlap and coverage checks all depend on them. Fix the caption words and run again.';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// Times in messages: at most 3 decimals ("16.4", "61.03").
const fmt = x => String(Math.round(x * 1000) / 1000);
// The page's rule for a scene being shown at t (the same expression as engine/timeline.js build().update).
const shownAt = (w, t) => (t > w.from || (w.from === 0 && t >= 0)) && t < w.to;
// The storyboard's duration when it is a number above 0, else Infinity (the same rule the validator uses).
function durationOf(data) {
  const d = isObj(data) && isObj(data.meta) ? data.meta.duration : undefined;
  return typeof d === 'number' && Number.isFinite(d) && d > 0 ? d : Infinity;
}

// The flags of each scene. A flag that is not true is read as not set. A value that is not true or false is refused by the page's
// scene check (timeline.planList, which the normal checks run), so it is reported there, once.
function readFlags(scenes) {
  return scenes.map(s => {
    const out = { overlap: false, lengthOk: false };
    if (!isObj(s)) return out;
    if (s[OVERLAP_FLAG] === true) out.overlap = true;
    if (s[LENGTH_FLAG] === true) out.lengthOk = true;
    return out;
  });
}

// Merges the times of the scene windows into the stretches where more than MAX_AT_ONCE scenes are shown.
// win: [{ i, type, from, to, ... }] in list order. D: the end of the video (Infinity when unknown).
function crowdedStretches(win, D) {
  const cuts = new Set([0]);
  if (Number.isFinite(D)) cuts.add(D);
  for (const w of win) for (const t of [w.from, w.to]) if (t > 0 && t < D) cuts.add(t);
  const pts = [...cuts].sort((a, b) => a - b);
  const stretches = [];
  let cur = null;
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1];
    if (b - a <= EPS) continue;
    const mid = (a + b) / 2;
    const active = win.filter(w => shownAt(w, mid));
    if (active.length > MAX_AT_ONCE) {
      if (cur && Math.abs(cur.end - a) <= EPS) cur.end = b;
      else { cur = { start: a, end: b, peak: 0, peakFrom: a, peakTo: a, members: new Map() }; stretches.push(cur); }
      // The most scenes shown at one moment, and the first time range where that happens (extended while the peak goes on).
      if (active.length > cur.peak) { cur.peak = active.length; cur.peakFrom = a; cur.peakTo = b; }
      else if (active.length === cur.peak && Math.abs(cur.peakTo - a) <= EPS) cur.peakTo = b;
      for (const w of active) cur.members.set(w.i, w);
    } else cur = null;
  }
  return stretches;
}

// The strict checks. data: the storyboard as read from the file (with its flags). options: { wordsProblem } (true when the normal
// checks found a problem in "words", so the word times are not trusted). Returns { problems: [{path, message}], notChecked: [{path, why}] }.
function checkStrict(data, options = {}) {
  const problems = [], notChecked = [];
  if (!isObj(data)) {
    notChecked.push({ path: WHOLE, why: 'not checked, because the file is not a storyboard object (see the problem above)' });
    return { problems, notChecked };
  }
  if (data.scenes === undefined) {
    // No scenes section: nothing is shown, so the whole video is a gap (the duration check below decides whether it can be checked).
  } else if (!Array.isArray(data.scenes)) {
    notChecked.push({ path: 'scenes', why: 'not checked, because "scenes" is not a list (see the problem above)' });
    return { problems, notChecked };
  }
  const scenes = Array.isArray(data.scenes) ? data.scenes : [];
  const D = durationOf(data);
  const flags = readFlags(scenes);

  if (options.wordsProblem || !Array.isArray(data.words) || data.words.length === 0) {
    notChecked.push({ path: 'scenes', why: WHY_WORDS });
    return { problems, notChecked };
  }

  // The windows, resolved by the page's own planList (the same code build() runs). The flags are not in this copy.
  const checked = timeline.planList(scenes, { words: data.words, sets: isObj(data.sets) ? data.sets : {}, types: typeMap() });
  const win = [];
  let unresolved = false;
  scenes.forEach((s, i) => {
    if (!isObj(s)) { notChecked.push({ path: `scenes[${i}]`, why: 'not checked, because the scene is not an object (see the problem above)' }); unresolved = true; return; }
    const e = checked.entries[i];
    if (!e || e.from === null || e.to === null) {
      notChecked.push({ path: `scenes[${i}].window`, why: 'not checked, because the window could not be resolved (see the problem above)' });
      unresolved = true;
      return;
    }
    if (!(e.from < e.to)) {
      notChecked.push({ path: `scenes[${i}].window`, why: 'not checked, because the window does not run forward (see the problem above)' });
      return;
    }
    win.push({ i, type: typeof s.type === 'string' ? s.type : '?', from: e.from, to: e.to, ...flags[i] });
  });

  // (b) length of each scene, from its own window (as written, not cut at the end of the video).
  for (const w of win) {
    const len = w.to - w.from;
    const where = `(from ${fmt(w.from)} s to ${fmt(w.to)} s)`;
    if (w.lengthOk) continue;
    if (len < MIN_LENGTH - EPS) {
      problems.push({ path: `scenes[${w.i}].window`, message: `lasts ${fmt(len)} s ${where}. A scene must last at least ${MIN_LENGTH} s, ` +
        `unless it has "${LENGTH_FLAG}": true.` });
    } else if (len > MAX_LENGTH + EPS) {
      problems.push({ path: `scenes[${w.i}].window`, message: `lasts ${fmt(len)} s ${where}. A scene may last at most ${MAX_LENGTH} s, ` +
        `unless it has "${LENGTH_FLAG}": true.` });
    }
  }

  // (a) overlap, for each pair in list order: the later-listed scene must carry the flag, and the overlap may be at most 4 s.
  // The overlap is counted inside the video (0 to the duration), since nothing is shown after it.
  for (let a = 0; a < win.length; a++) {
    for (let b = a + 1; b < win.length; b++) {
      const A = win[a], B = win[b];
      const lo = Math.max(A.from, B.from, 0), hi = Math.min(A.to, B.to, D);
      const len = hi - lo;
      if (!(len > EPS)) continue;
      const span = `from ${fmt(lo)} s to ${fmt(hi)} s`;
      if (!B.overlap) {
        problems.push({ path: `scenes[${B.i}].overlap`, message: `is shown at the same time as scenes[${A.i}] (${A.type}) ${span}, ` +
          `but this scene has no "${OVERLAP_FLAG}": true flag. A scene may overlap a scene listed before it only with that flag.` });
      }
      if (len > MAX_OVERLAP + EPS) {
        problems.push({ path: `scenes[${B.i}].window`, message: `overlaps scenes[${A.i}] (${A.type}) for ${fmt(len)} s (${span}). ` +
          `An overlap may be at most ${MAX_OVERLAP} s.` });
      }
    }
  }

  // (a) more than 2 scenes shown at one moment. One line per stretch. The path is the scene that started last in the stretch.
  for (const st of crowdedStretches(win, D)) {
    const members = [...st.members.values()].sort((x, y) => x.i - y.i);
    const last = members.reduce((best, m) => (m.from > best.from || (m.from === best.from && m.i > best.i) ? m : best));
    const list = members.map(m => `scenes[${m.i}] (${m.type})`).join(', ');
    problems.push({ path: `scenes[${last.i}].window`, message: `more than ${MAX_AT_ONCE} scenes are shown at one moment in the stretch ` +
      `from ${fmt(st.start)} s to ${fmt(st.end)} s (scenes shown anywhere in this stretch: ${list}). ` +
      `The most shown at one moment is ${st.peak}, from ${fmt(st.peakFrom)} s to ${fmt(st.peakTo)} s. ` +
      `At most ${MAX_AT_ONCE} may be shown at one moment.` });
  }

  // (c) coverage from 0 to the duration. Gaps are listed with their start and end, and the scenes on either side.
  if (!Number.isFinite(D)) {
    notChecked.push({ path: 'meta.duration', why: 'not checked, because meta.duration is not a number above 0 (see the problem above), ' +
      'so the gaps in coverage cannot be checked' });
  } else if (unresolved) {
    notChecked.push({ path: 'scenes', why: 'not checked, because some scene windows could not be resolved (see the problems above), ' +
      'so a gap could be a false alarm' });
  } else {
    const iv = win.map(w => ({ i: w.i, a: Math.max(w.from, 0), b: Math.min(w.to, D) })).filter(v => v.b - v.a > EPS)
      .sort((x, y) => x.a - y.a || x.i - y.i);
    const gaps = [];
    let reach = 0, reachScene = null;
    for (const v of iv) {
      if (v.a > reach + EPS) gaps.push({ from: reach, to: v.a, before: reachScene, after: v.i });
      if (v.b > reach) { reach = v.b; reachScene = v.i; }
    }
    if (reach < D - EPS) gaps.push({ from: reach, to: D, before: reachScene, after: null });
    for (const g of gaps) {
      const span = `from ${fmt(g.from)} s to ${fmt(g.to)} s`;
      const before = g.before === null ? null : `scenes[${g.before}]`;
      const after = g.after === null ? null : `scenes[${g.after}]`;
      let detail;
      if (before === null && after === null) detail = 'no scene is listed at all';
      else if (before === null) detail = `the first scene starts at ${fmt(g.to)} s: ${after}`;
      else if (after === null) detail = `the last scene ends at ${fmt(g.from)} s: ${before}`;
      else detail = `${before} ends at ${fmt(g.from)} s and ${after} starts at ${fmt(g.to)} s`;
      problems.push({ path: 'scenes', message: `no scene is shown ${span} (${detail}). Every second of the video must be covered ` +
        'by at least one scene.' });
    }
    // Frame coverage: the renderer draws frame k at k / fps, for k from 0 to round(duration * fps) - 1 (tools/render.cjs). A scene
    // that only touches the next one at a frame time leaves that frame with nothing drawn (both use strict inequalities), so a
    // continuous check alone misses it. Frames inside a gap already reported above are not reported again.
    const fps = isObj(data.meta) ? data.meta.fps : undefined;
    if (!(Number.isInteger(fps) && fps > 0)) {
      notChecked.push({ path: 'meta.fps', why: 'not checked, because meta.fps is not a whole number above 0 (see the problem above), ' +
        'so the frame times cannot be checked' });
    } else if (Math.round(D * fps) > FRAME_LIMIT) {
      notChecked.push({ path: 'meta.duration', why: `not checked, because the video has more than ${FRAME_LIMIT} frames, which is more than ` +
        'the frame check covers' });
    } else {
      const T = Math.round(D * fps);
      const shows = t => win.some(w => shownAt(w, t));
      const inReportedGap = t => gaps.some(g => t >= g.from - EPS && t <= g.to + EPS);
      const uncovered = [];
      for (let k = 0; k < T; k++) {
        const t = k / fps;
        if (!shows(t) && !inReportedGap(t)) uncovered.push(k);
      }
      // Runs of consecutive frames with nothing drawn.
      const runs = [];
      for (const k of uncovered) {
        const last = runs[runs.length - 1];
        if (last && last.k2 === k - 1) last.k2 = k; else runs.push({ k1: k, k2: k });
      }
      for (const r of runs) {
        const t1 = r.k1 / fps, t2 = r.k2 / fps;
        // The scene that ends last before the run, and the scene that starts first after it (either may be missing).
        let before = null, after = null;
        for (const w of win) {
          if (w.to <= t1 + EPS && (before === null || w.to > before.to)) before = w;
          if (w.from >= t2 - EPS && (after === null || w.from < after.from)) after = w;
        }
        const b = before ? `scenes[${before.i}]` : null, a = after ? `scenes[${after.i}]` : null;
        const frames = r.k1 === r.k2 ? `frame ${r.k1} (at ${fmt(t1)} s)` : `frames ${r.k1} to ${r.k2} (at ${fmt(t1)} s to ${fmt(t2)} s)`;
        let message;
        if (before && after && Math.abs(before.to - after.from) <= EPS && Math.abs(before.to - t1) <= EPS) {
          message = `nothing is drawn at ${frames}: ${b} and ${a} only touch at ${fmt(before.to)} s. ` + 
            `Make ${a} start slightly earlier AND add "overlap": true on ${a}, or move the shared boundary to a time that is not a frame time (as fixture 14 does).`;
        } else {
          message = `nothing is drawn at ${frames}` + (b && a ? `, between ${b} (ends at ${fmt(before.to)} s) and ${a} (starts at ${fmt(after.from)} s)` : '') +
            '. Every frame of the video must have a scene drawn on it: make the scenes touch or overlap at a time that is not a frame time, ' +
            'or overlap them with "overlap": true.';
        }
        problems.push({ path: 'scenes', message });
      }
    }
  }
  return { problems, notChecked };
}

module.exports = { checkStrict, EPS, MIN_LENGTH, MAX_LENGTH, MAX_OVERLAP, MAX_AT_ONCE, FLAGS, OVERLAP_FLAG, LENGTH_FLAG };
