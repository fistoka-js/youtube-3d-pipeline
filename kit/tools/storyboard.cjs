// Loads and checks a storyboard file (JSON). Used by render.cjs, build.cjs, regress.cjs and the tests.
// Every problem found is reported with its exact field path, for example: words[3].start: missing (expected a number).
'use strict';

const fs = require('fs');
const path = require('path');
// The same track check the page runs (engine/tracks.js plan), so a bad "tracks" section fails here too.
const tracks = require('../template/engine/tracks.js');
// The same lights check the page runs (engine/lights.js plan), so a bad "lights" section fails here too.
const lights = require('../template/engine/lights.js');
// The same camera check the page runs (engine/camera.js plan), so a bad "camera" section fails here too.
const camera = require('../template/engine/camera.js');

const SCHEMA_VERSION = 1;

class StoryboardError extends Error {
  constructor(file, problems) {
    super(`Storyboard ${file} has ${problems.length} problem(s):\n  - ${problems.join('\n  - ')}`);
    this.name = 'StoryboardError';
    this.problems = problems;
  }
}

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isInt = v => Number.isInteger(v);
const isStr = v => typeof v === 'string' && v.trim().length > 0;
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isColor = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

// Returns a list of problem strings (empty list = valid).
function validateStoryboard(sb) {
  const errs = [];
  // Message for a field that is missing or has the wrong type.
  // The shared, total describer of engine/math.js: it never throws (a BigInt, a symbol or a function is named), and Infinity and NaN
  // are written out as words (JSON would turn them into null).
  const shown = require('../template/engine/math.js').describeValue;
  const bad = (p, v, expected) => errs.push(
    v === undefined ? `${p}: missing (expected ${expected})` : `${p}: wrong value ${shown(v)} (expected ${expected})`);
  if (!isObj(sb)) return ['top level: must be a JSON object'];
  if (sb.schema_version !== SCHEMA_VERSION) bad('schema_version', sb.schema_version, `${SCHEMA_VERSION}`);
  // Optional switch for the small chapter tag line at the top of the picture. Left out = false (hidden).
  // Only true or false is accepted: "yes", 1 and null are refused, with this field's name in the message.
  if (sb.chapter_tags !== undefined && typeof sb.chapter_tags !== 'boolean') {
    bad('chapter_tags', sb.chapter_tags, 'true or false (leave it out to hide the chapter tag line)');
  }
  // Optional switch for the 1,200 background stars. Left out = true (drawn). Only true or false is accepted.
  if (sb.stars !== undefined && typeof sb.stars !== 'boolean') {
    bad('stars', sb.stars, 'true or false (leave it out to draw the stars)');
  }

  const meta = sb.meta;
  if (!isObj(meta)) bad('meta', meta, 'an object');
  else {
    if (!isStr(meta.title)) bad('meta.title', meta.title, 'a non-empty string');
    if (!isStr(meta.audio) || /[\\/]/.test(meta.audio) || meta.audio.includes('..')) {
      bad('meta.audio', meta.audio, 'a plain file name in the storyboard folder, such as "voice.mp3"');
    }
    if (!isNum(meta.duration) || meta.duration <= 0) bad('meta.duration', meta.duration, 'a number above 0 (seconds)');
    if (!isInt(meta.fps) || meta.fps <= 0) bad('meta.fps', meta.fps, 'a whole number above 0');
    if (!isObj(meta.canvas)) bad('meta.canvas', meta.canvas, 'an object with width and height');
    else {
      if (!isInt(meta.canvas.width) || meta.canvas.width <= 0) bad('meta.canvas.width', meta.canvas.width, 'a whole number above 0');
      if (!isInt(meta.canvas.height) || meta.canvas.height <= 0) bad('meta.canvas.height', meta.canvas.height, 'a whole number above 0');
    }
  }

  const cap = sb.captions;
  if (!isObj(cap)) bad('captions', cap, 'an object');
  else {
    if (!isInt(cap.max_words) || cap.max_words < 1) bad('captions.max_words', cap.max_words, 'a whole number of 1 or more');
    if (!isInt(cap.max_chars) || cap.max_chars < 1) bad('captions.max_chars', cap.max_chars, 'a whole number of 1 or more');
    if (!isInt(cap.comma_break_min_chars) || cap.comma_break_min_chars < 0) bad('captions.comma_break_min_chars', cap.comma_break_min_chars, 'a whole number of 0 or more');
    if (!isNum(cap.active_scale) || cap.active_scale <= 0) bad('captions.active_scale', cap.active_scale, 'a number above 0');
    if (!isNum(cap.gap_em) || cap.gap_em < 0) bad('captions.gap_em', cap.gap_em, 'a number of 0 or more (em)');
    if (!isNum(cap.bottom_percent) || cap.bottom_percent < 0 || cap.bottom_percent > 100) bad('captions.bottom_percent', cap.bottom_percent, 'a number from 0 to 100');
    if (!isNum(cap.tag_top_percent) || cap.tag_top_percent < 0 || cap.tag_top_percent > 100) bad('captions.tag_top_percent', cap.tag_top_percent, 'a number from 0 to 100');
    if (!isColor(cap.base_color)) bad('captions.base_color', cap.base_color, 'a colour like "#ffffff"');
    if (!isColor(cap.active_color)) bad('captions.active_color', cap.active_color, 'a colour like "#ffe14d"');
  }

  // A duration that is not a number above 0 is reported once (in meta.duration above) and then ignored here, so the checks that
  // compare against it (the word times, the camera's last key) do not repeat that one problem for every word.
  const duration = isObj(meta) && isNum(meta.duration) && meta.duration > 0 ? meta.duration : Infinity;
  // The checks that resolve word anchors (tracks, lights, camera) need a non-empty word list; with none, each anchor would fail
  // for the same reason, and the words problem below already says what is wrong.
  const wordsUsable = Array.isArray(sb.words) && sb.words.length > 0;
  let wordsOkForAnchors = false;   // set by the words loop below: true only when every word entry passes its checks
  // Each word is checked once, field by field. A field that is already reported (wrong value, missing) is not compared again
  // with the others: a start that is negative gives only its own line, not an "earlier than the previous word" line too. A word
  // whose start is after the end of the video, or earlier than the word before it, is not used as the "previous" word, so
  // one bad time does not make every later word look out of order.
  if (!Array.isArray(sb.words) || sb.words.length === 0) bad('words', sb.words, 'a non-empty list of words');
  else {
    const wordErrorsBefore = errs.length;
    let prev = -Infinity;
    sb.words.forEach((w, i) => {
      const p = `words[${i}]`;
      if (!isObj(w)) return bad(p, w, 'an object with text, start and end');
      if (!isStr(w.text)) bad(`${p}.text`, w.text, 'a non-empty string');
      const startOk = isNum(w.start) && w.start >= 0;
      const endOk = isNum(w.end) && w.end >= 0;
      if (!startOk) bad(`${p}.start`, w.start, 'a number of 0 or more (seconds)');
      if (!endOk) bad(`${p}.end`, w.end, 'a number of 0 or more (seconds)');
      if (!startOk) return;
      if (w.start > duration) return errs.push(`${p}.start: ${w.start} is after the end of the video (${duration} s)`);
      if (endOk && w.end < w.start) errs.push(`${p}: end (${w.end}) is before start (${w.start})`);
      if (w.start < prev) return errs.push(`${p}.start: ${w.start} is earlier than the previous word (${prev})`);
      prev = w.start;
    });
    // True when every word is fine. The anchor checks below (tracks, lights, camera) resolve word times, so they need this.
    wordsOkForAnchors = errs.length === wordErrorsBefore;
  }

  if (!Array.isArray(sb.chapters) || sb.chapters.length === 0) bad('chapters', sb.chapters, 'a non-empty list of chapters');
  else {
    sb.chapters.forEach((c, i) => {
      const p = `chapters[${i}]`;
      if (!isObj(c)) return bad(p, c, 'an object with text, start and end');
      if (!isStr(c.text)) bad(`${p}.text`, c.text, 'a non-empty string');
      if (!isNum(c.start) || c.start < 0) bad(`${p}.start`, c.start, 'a number of 0 or more (seconds)');
      if (!isNum(c.end)) bad(`${p}.end`, c.end, 'a number (seconds)');
      if (isNum(c.start) && isNum(c.end) && c.end <= c.start) errs.push(`${p}: end (${c.end}) must be after start (${c.start})`);
      if (c.anchor_hint !== undefined && typeof c.anchor_hint !== 'string') bad(`${p}.anchor_hint`, c.anchor_hint, 'a string (optional)');
    });
  }
  // The five sets: the x position in the world of each set (A, S, L, T, P). The chameleon scene and the timeline read them.
  // Every scene that names a set ("set": "T") must name one of these.
  const SET_NAMES = ['A', 'S', 'L', 'T', 'P'];
  if (!isObj(sb.sets)) bad('sets', sb.sets, `an object with the sets ${SET_NAMES.join(', ')} (each an x position, a number)`);
  else {
    for (const k of Object.keys(sb.sets)) {
      if (!SET_NAMES.includes(k)) errs.push(`sets.${k}: unknown set (allowed: ${SET_NAMES.join(', ')})`);
    }
    for (const k of SET_NAMES) if (!isNum(sb.sets[k])) bad(`sets.${k}`, sb.sets[k], 'a number (the set\'s x position)');
  }
  // Optional list of scenes (stage 2). Only the shape of each entry is checked here; the page's timeline (engine/timeline.js)
  // and each scene module check the anchors and the params when the page is built.
  if (sb.scenes !== undefined) {
    if (!Array.isArray(sb.scenes)) bad('scenes', sb.scenes, 'a list of scenes (leave it out for none)');
    else {
      sb.scenes.forEach((s, i) => {
        if (!isObj(s) || !isStr(s.type)) bad(`scenes[${i}]`, s, 'an object with a "type" text (for example "prop_bust")');
        else if (s.set !== undefined && !(isStr(s.set) && SET_NAMES.includes(s.set))) {
          bad(`scenes[${i}].set`, s.set, `one of the set names ${SET_NAMES.join(', ')}`);
        }
      });
    }
  }
  // Optional "tracks" section (group G): the page's own check (engine/tracks.js plan) decides, and its message names the track.
  // It needs the caption words for the word anchors, so it runs only when the words are a list.
  // The anchor checks (tracks, lights, camera) resolve word times. They are skipped when the words list is empty or not a list
  // (the words problem says so), and when some word entry has a problem (one note below says so instead of one per section).
  const anchorsSkipped = wordsUsable && !wordsOkForAnchors;
  if (sb.tracks !== undefined && wordsOkForAnchors) {
    try {
      tracks.plan(sb.tracks, sb.words);
    } catch (e) {
      errs.push(e.message);
    }
  } else if (sb.tracks !== undefined && !wordsUsable) {
    errs.push('tracks: not checked, because "words" is not a list (see the words problem above)');
  }
  // The "lights" section is required (the page cannot light the scene without it). The page's own check (engine/lights.js plan)
  // decides, and its message names the path of the bad value, for example lights.moods[2].background.
  if (sb.lights === undefined) {
    errs.push('lights: missing (the scene needs a "lights" section with "blend" and "moods"; see kit/README.md, "Lights")');
  } else if (wordsOkForAnchors) {
    try {
      lights.plan(sb.lights, sb.words);
    } catch (e) {
      errs.push(e.message);
    }
  } else if (!wordsUsable) {
    errs.push('lights: not checked, because "words" is not a list (see the words problem above)');
  }
  // The "camera" section is required (the page cannot place the camera without it). The page's own check (engine/camera.js plan)
  // decides, and its message names the path of the bad value, for example camera.keys[2].pos[1]. It needs the words, the sets
  // and the duration, so it runs only when those are in the right form.
  if (sb.camera === undefined) {
    errs.push('camera: missing (the scene needs a "camera" section with "view" and a "mode": "raw" (with "keys") or "named" (with "start" and "segments"); see kit/README.md, "Camera")');
  } else if (wordsOkForAnchors && isObj(sb.sets) && duration !== Infinity) {
    try {
      camera.plan(sb.camera, { words: sb.words, sets: sb.sets, duration });
    } catch (e) {
      errs.push(e.message);
    }
  } else if (!anchorsSkipped) {
    errs.push('camera: not checked, because "words", "sets" or "meta.duration" is not in the right form (see the problems above)');
  }
  if (anchorsSkipped) {
    errs.push('anchor-based checks: not checked, because some entries in "words" have problems (see the words problems above); ' +
      'the word anchors in tracks, lights and camera cannot be resolved until those entries are fixed');
  }
  return errs;
}

// Reads, parses and checks a storyboard file. Throws with a readable message on any problem.
function loadStoryboard(file) {
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) throw new Error(`Storyboard file not found: ${abs}`);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(abs, 'utf8'));
  } catch (e) {
    throw new Error(`Storyboard ${abs} is not valid JSON: ${e.message}`);
  }
  // The full check (tools/validate.cjs): the checks above, plus the ones only the validator makes (unknown fields, every scene's
  // params, scene order, track names). build, render and regress all load storyboards through here, so they all get the same checks.
  // Required here, not at the top, because validate.cjs needs this file.
  const problems = require('./validate.cjs').problemList(data);
  if (problems.length) throw new StoryboardError(abs, problems);
  return { data, file: abs, dir: path.dirname(abs), audioFile: path.join(path.dirname(abs), data.meta.audio) };
}

module.exports = { SCHEMA_VERSION, StoryboardError, validateStoryboard, loadStoryboard };
