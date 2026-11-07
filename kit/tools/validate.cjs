// The storyboard validator. Run from the kit folder:
//   node tools/validate.cjs <storyboard.json> [--strict]
// Exit codes: 0 = valid (one OK line); 1 = not valid (every problem is listed, and the checks that could not be trusted are
// listed under "Not checked"); 2 = usage error (no file, more than one file, an empty path, a folder, a file that does not
// exist or cannot be read, an unknown option).
// --strict also runs the stage 2 handoff rules in tools/validate-strict.cjs (overlap, scene lengths, coverage of every second).
// The flags of those rules ("overlap": true and "length_ok": true on a scene) are accepted by the page and by normal mode (they
// must be true or false), and only --strict reads them for the rules. The page ignores them for drawing.
//
// Each problem is one line: PATH: what is wrong, and what is allowed. The path rule is the same everywhere in the kit:
//   dots for fields, [n] for list items counted from 0, for example scenes[3].params.can.color, camera.keys[5].at,
//   tracks.wavelength.keys[3].at, meta.duration. A problem about the file as a whole (bad JSON, or a top-level value that is not
//   an object) has the path (whole file). The JSON syntax error also gives the line and the column.
//
// What is checked (kit/README.md, "Checking a storyboard"):
//   - JSON syntax (line and column), and unknown fields in the top level, meta, captions, words, chapters and sets
//   - the storyboard checker (tools/storyboard.cjs), which runs the page's own plan() for tracks, lights and camera
//   - every scene: its type (must be a scene type the page knows), its window, its set name, and its params through the
//     module's own plan() (the same code the page runs when it builds the scene)
//   - word anchors, in every section, resolved against the caption words
//   - track names: a scene's "track" and lights.physics.track must name a track in the "tracks" section
//   - scene order: one lattice at most; light_rays after the lattice; meter_gadget before prop_bust (the page's build refuses the first
//     two; the third is what kit/README.md asks for and the page does not refuse)
//   - an empty "scenes" list is refused (the page accepts it; leave the section out instead)
//
// Bad caption words. A word entry that fails its own checks is reported once, at its own path. The other checks still run, on the
// words with each bad entry replaced by a placeholder that no word anchor can match. A WORD anchor that is well formed but does not
// resolve against those words (the word is missing, or its occurrence is out of range) is replaced by a plain time, and its path is
// recorded. A message is listed under "Not checked" (not reported as a problem) only when it depends on a replaced time: it names a
// replaced path, or it is an order or window message whose involved anchors include a replaced path. Everything else is a problem.
'use strict';

const fs = require('fs');
const path = require('path');
const storyboard = require('./storyboard.cjs');
const anchors = require('../template/engine/anchors.js');
const camera = require('../template/engine/camera.js');
const timeline = require('../template/engine/timeline.js');
const { buildStoryboardSchema } = require('./make-storyboard-schema.cjs');
const { typeMap, moduleFor } = require('./scene-modules.cjs');
const strictRules = require('./validate-strict.cjs');

const WHOLE = '(whole file)';
// Sections the page checks with its own plan(), so the unknown-field walk leaves them to those plans.
const SECTIONS_WITH_OWN_CHECK = ['tracks', 'lights', 'camera', 'scenes'];
// The sections whose word anchors are replaced when the caption words have problems.
const ANCHOR_SECTIONS = ['tracks', 'lights', 'camera', 'scenes'];
// The sections that resolve word times, except the scenes (which are checked by their own code).
const ANCHORED_SECTIONS = ['tracks', 'lights', 'camera'];
// The top-level section a path belongs to ("camera.keys[3].at" is "camera").
const sectionOf = p => p.path.split(/[.[]/)[0];
// Used for the set names when the "sets" section itself is broken (the names are fixed: A, S, L, T, P).
const SET_NAMES_ONLY = { A: 0, S: 0, L: 0, T: 0, P: 0 };
// Stands in for a bad word entry. An em dash has no letters or digits, so no word anchor can match it.
const PLACEHOLDER_TEXT = '—';
// The phrases of an order or window check ("must be before", "must go forward", "is not after the key before it"). Only these can
// depend on the time of another anchor.
const ORDER_MESSAGE = /must be before|is not after the key before it|must go forward/;
// A word anchor's occurrence is probed only up to this many (larger ones are left as they are, and reported as real problems).
const MAX_PROBE_OCCURRENCE = 10000;
const ANCHOR_KEYS = ['word', 'occ', 'edge', 'offset', 'time'];
const WHY_WORD_TIME = 'depends on a word time, and some caption words have problems, so this result is not trusted. ' +
  'Fix the caption words (see the problems above) and run again. Checks after this one in the same section were not run.';
const WHY_WORDS_ALL = 'the word anchors were resolved with the bad caption entries replaced by placeholders, so a check that depends on ' +
  'a replaced word time is listed here instead of as a problem, until the caption words are fixed and the file is run again.';
const WHY_SHIFTED = 'the word anchor resolves after a bad caption entry with the same word, which may have been one of its occurrences, ' +
  'so its time may be wrong; checks that depend on this time are not trusted';
const WHY_REPLACED = time => `the word anchor did not resolve (some caption words have problems), so it was replaced by the plain time ${time} s ` +
  'for these checks; checks that depend on this time are not trusted';
const USAGE = 'Usage: node tools/validate.cjs <storyboard.json> [--strict]\n' +
  '  --strict: also check the stage 2 handoff rules: overlap (flag "overlap": true, at most 4 s, at most 2 scenes at once),\n' +
  '  scene lengths (1 s to 20 s unless "length_ok": true) and coverage of every second of the video. Stage 4 must use --strict.\n' +
  '  Exit 0: valid. Exit 1: not valid (every problem is listed, one per line, as PATH: what is wrong). Exit 2: usage error.\n';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isNote = text => /: not checked, because /.test(text);
const isWordsPath = p => p.path === 'words' || p.path.startsWith('words[') || p.path.startsWith('words.');

// Turns a storyboard checker message ("path: text", or a message that has no path) into { path, message }.
function fromStoryboardText(text) {
  if (text.startsWith('top level: ')) return { path: WHOLE, message: text.slice('top level: '.length) };
  // engine/tracks.js words a key as "tracks.NAME, key N" (N counts from 0); the path rule writes it as tracks.NAME.keys[N].
  const t = text.replace(/^(tracks\.[^\s,:]+), key (\d+)/, '$1.keys[$2]');
  const m = /^([^\s:,[\].()]+(?:\[\d+\])*(?:\.[^\s:,[\].()]+(?:\[\d+\])*)*): /.exec(t);
  if (m) {
    let p = m[1];
    const message = t.slice(m[0].length);
    // A key-level message that names its field ('"v" must be a number') points at that field: keys[N].v.
    const field = /^"([A-Za-z_]+)" /.exec(message);
    if (field && /\.keys\[\d+\]$/.test(p)) p += `.${field[1]}`;
    return { path: p, message };
  }
  // The tracks checker words a few messages without a path, for example "tracks" must be an object: they are about the tracks section.
  if (/track/.test(text)) return { path: 'tracks', message: text };
  return { path: WHOLE, message: text };
}

// Walks the sections that have no checker of their own and reports every field the schema does not allow.
function unknownFields(data, schema) {
  const out = [];
  const deref = s => { let n = s, guard = 0; while (n && n.$ref && guard++ < 50) n = schema.$defs[n.$ref.replace('#/$defs/', '')]; return n; };
  const walk = (node0, value, where) => {
    const node = deref(node0);
    if (!node) return;
    if (node.type === 'object' && isObj(value) && node.properties) {
      for (const k of Object.keys(value)) {
        const here = `${where}.${k}`;
        if (hasOwn(node.properties, k)) walk(node.properties[k], value[k], here);
        else if (node.additionalProperties === false) {
          out.push({ path: here, message: `unknown field "${k}" (allowed: ${Object.keys(node.properties).join(', ')})` });
        }
      }
    } else if (node.type === 'array' && Array.isArray(value) && node.items) {
      value.forEach((v, i) => walk(node.items, v, `${where}[${i}]`));
    }
  };
  if (!isObj(data)) return out;
  for (const k of Object.keys(data)) {
    if (SECTIONS_WITH_OWN_CHECK.includes(k)) continue;
    if (hasOwn(schema.properties, k)) walk(schema.properties[k], data[k], k);
    else out.push({ path: k, message: `unknown field "${k}" (allowed: ${Object.keys(schema.properties).join(', ')})` });
  }
  return out;
}

// Removes the label the scene code puts in front of a message ('scene "x" (scenes[3]): ' or 'scene "x" (scenes[3]) window.from: ').
function stripLabel(message, label) {
  if (label && message.startsWith(`${label}: `)) return message.slice(label.length + 2);
  if (label && message.startsWith(`${label} `)) {
    const m = /^([^:]+): /.exec(message.slice(label.length + 1));
    if (m) return message.slice(label.length + 1 + m[0].length);
  }
  return message.replace(/^scenes\[\d+\]: /, '');
}

// A problem from a scene module's plan(): its message is 'LABEL FIELD: text', where FIELD is the path inside params.
function fromModule(error, label, index) {
  const msg = String(error && error.message);
  let rel = null, text = msg;
  if (msg.startsWith(`${label}: `)) text = msg.slice(label.length + 2);
  else if (msg.startsWith(`${label} `)) {
    const m = /^([^:]+): /.exec(msg.slice(label.length + 1));
    if (m) { rel = m[1]; text = msg.slice(label.length + 1 + m[0].length); }
  }
  const base = `scenes[${index}].params`;
  // A track's key list is named "NAME, key N" by engine/tracks.js; the path rule writes it as NAME.keys[N].
  const p = rel === null || rel === 'params' ? base : `${base}.${rel.replace(/, key (\d+)/g, '.keys[$1]')}`;
  return { path: p, message: text };
}

// The storyboard's duration when it is a number above 0, else Infinity (the same rule the storyboard checker uses).
function durationOf(data) {
  const d = isObj(data) && isObj(data.meta) ? data.meta.duration : undefined;
  return typeof d === 'number' && Number.isFinite(d) && d > 0 ? d : Infinity;
}

// Each word entry that fails its own checks is replaced by a placeholder that no word anchor can match. The placeholder takes
// the start time of the word before it, so the order of the times is kept. Entries that pass are kept as they are.
// Returns { words, bad }: bad lists each replaced entry as { time, tokens } (tokens: the words of its text, or null when the text
// is not text). A replaced entry may have been an occurrence of its words, so later anchors for those words can shift (see neutraliseAnchors).
function sanitisedWords(words, duration) {
  const out = [], bad = [];
  let prevStart = null;
  for (const w of words) {
    const passes = isObj(w) && typeof w.text === 'string' && w.text.trim() !== '' &&
      typeof w.start === 'number' && Number.isFinite(w.start) && w.start >= 0 &&
      typeof w.end === 'number' && Number.isFinite(w.end) && w.end >= 0 && w.end >= w.start &&
      w.start <= duration && (prevStart === null || w.start >= prevStart);
    if (passes) {
      out.push(w);
      prevStart = w.start;
    } else {
      const t = prevStart === null ? 0 : prevStart;
      out.push({ text: PLACEHOLDER_TEXT, start: t, end: t });
      // The words of its text, or null (unknown) when the text has none: an empty, blank or non-text entry may have been any word.
      const words = isObj(w) && typeof w.text === 'string' ? anchors.tokens(w.text) : [];
      bad.push({ time: t, tokens: words.length > 0 ? words : null });
    }
  }
  return { words: out, bad };
}

// True when a word anchor is written correctly (a word, a whole occurrence of 1 or more, a valid edge and offset): it could resolve
// if the caption words had it. Checked by resolving it against a probe list of that word. A malformed anchor is never replaced.
function wellFormedWordAnchor(a) {
  const occ = a.occ === undefined ? 1 : a.occ;
  if (typeof a.word !== 'string' || !Number.isInteger(occ) || occ < 1 || occ > MAX_PROBE_OCCURRENCE) return false;
  const probe = Array.from({ length: occ }, () => ({ text: a.word, start: 1000, end: 1000 }));
  try {
    anchors.resolve(a, probe, 'probe');
    return true;
  } catch (e) {
    return false;
  }
}

// Replaces, in place, every well-formed WORD anchor under root that does not resolve against words, by a plain time. The time is
// the last time that did resolve earlier in the same section, plus 0.001 s (0 when there is none before it), so the keys keep their
// order where they can. Bad plain times and malformed anchors are left alone: they are real problems. Returns [{ path, time }].
// Also replaces each well-formed word anchor that resolves at or after a replaced entry and shares a word with it (or whose entry
// has no readable text): such an anchor may have lost an occurrence, so its time may be wrong. Those have shifted: true.
function neutraliseAnchors(root, words, section, bad) {
  const out = [];
  const isAnchor = o => isObj(o) && ('word' in o || 'time' in o) && Object.keys(o).every(k => ANCHOR_KEYS.includes(k));
  const mayShift = (node, t) => bad.some(b => t >= b.time &&
    (b.tokens === null || anchors.tokens(node.word).some(tok => b.tokens.includes(tok))));
  // Pass 1, in document order: every anchor is either trusted (it resolved, with its time) or untrusted (to be replaced).
  const entries = [];
  const walk = (node, where) => {
    if (Array.isArray(node)) { node.forEach((v, i) => walk(v, `${where}[${i}]`)); return; }
    if (!isObj(node)) return;
    if (isAnchor(node)) {
      let t;
      try {
        t = anchors.resolve(node, words, where);
      } catch (e) {
        if ('word' in node && wellFormedWordAnchor(node)) entries.push({ node, where, trusted: false, shifted: false });
        return;
      }
      // A word anchor that resolves but may have lost an occurrence is untrusted too.
      if ('word' in node && bad.length && wellFormedWordAnchor(node) && mayShift(node, t)) entries.push({ node, where, trusted: false, shifted: true });
      else entries.push({ node, where, trusted: true, time: t });
      return;
    }
    for (const k of Object.keys(node)) walk(node[k], `${where}.${k}`);
  };
  walk(root, section);
  // Pass 2: an untrusted anchor takes a time between the trusted anchors before and after it, so a replaced time cannot make an order
  // error against a valid anchor. With no trusted anchor before it: 0, or the first trusted time minus a little.
  // Runs of untrusted anchors between two trusted ones are spread evenly, so each replaced time is strictly after the one before it.
  entries.forEach((e, i) => {
    if (e.trusted) return;
    let L = -1, R = entries.length;
    for (let j = i - 1; j >= 0 && L < 0; j--) if (entries[j].trusted) L = j;
    for (let j = i + 1; j < entries.length && R === entries.length; j++) if (entries[j].trusted) R = j;
    const before = L >= 0 ? entries[L].time : null, after = R < entries.length ? entries[R].time : null;
    let time;
    if (before !== null && after !== null) time = after > before ? before + (after - before) * (i - L) / (R - L) : before + 0.001 * (i - L);
    else if (before !== null) time = before + 0.001 * (i - L);
    else if (after !== null) time = Math.max(0, after - 0.001 * (R - i));
    else time = 0.001 * i;
    for (const k of Object.keys(e.node)) delete e.node[k];
    e.node.time = time;
    out.push({ path: e.where, time, shifted: e.shifted });
  });
  return out;
}

// The paths a check at p depends on: itself, the key before it (for a key's "at"), and both ends of its window.
function involvedPaths(p) {
  const s = new Set([p, `${p}.from`, `${p}.to`]);
  // A key's time, written as keys[N].at or as keys[N] (a module's own key list): the key before it is keys[N-1].at or keys[N-1].
  const key = /^(.*)\[(\d+)\](\.at)?$/.exec(p);
  if (key && Number(key[2]) > 0) {
    const before = `${key[1]}[${Number(key[2]) - 1}]`;
    s.add(`${before}.at`);
    s.add(before);
  }
  const end = /^(.*)\.(from|to)$/.exec(p);
  if (end) { s.add(`${end[1]}.from`); s.add(`${end[1]}.to`); }
  return [...s];
}

// The replaced paths that a problem message depends on, or [] when it depends on none.
function replacedDependencies(p, replaced) {
  if (replaced.size === 0) return [];
  if (replaced.has(p.path)) return [p.path];           // the anchor at this path was itself replaced
  if (!ORDER_MESSAGE.test(p.message)) return [];       // only an order or window result depends on another anchor's time
  const hits = new Set();
  for (const s of involvedPaths(p.path)) {
    for (const r of replaced) if (r === s || r.startsWith(`${s}.`)) hits.add(r);
  }
  return [...hits];
}

// Puts a problem in its place: under Not checked when it depends on a replaced time, else among the problems.
function routeProblem(p, replaced, problems, notChecked) {
  const deps = replacedDependencies(p, replaced);
  if (deps.length) notChecked.push({ path: p.path, why: whyFor(deps) });
  else problems.push(p);
}

const whyFor = deps => (deps.length === 0 ? WHY_WORD_TIME
  : `${WHY_WORD_TIME} Replaced anchor(s) it depends on: ${deps.join(', ')}.`);

// One line per path: when one bad value fails two checks, the first message (the storyboard checker's own) is kept.
function oneLinePerPath(problems) {
  const seen = new Set();
  return problems.filter(p => {
    if (seen.has(p.path)) return false;
    seen.add(p.path);
    return true;
  });
}

// The storyboard checker's messages for a whole storyboard (it never throws for a bad value; the catch is a safety net only).
function sectionTexts(data) {
  try {
    return storyboard.validateStoryboard(data);
  } catch (e) {
    return [`top level: the storyboard checks could not finish (a bug in tools/storyboard.cjs: ${String(e.message).split('\n')[0]})`];
  }
}

// The scenes list: the page's own timeline check (planList, the same code the page runs), then each scene's params through its module.
// flags: { wordsList, replaced, setsOk, tracksOk, lightsOk }. Returns { problems, notChecked }.
function checkScenes(data, flags) {
  const problems = [], notChecked = [];
  const list = data.scenes;
  // Routes one problem: to Not checked when it depends on a replaced time, else it is a problem. Returns true when routed.
  const route = p => {
    const deps = replacedDependencies(p, flags.replaced);
    if (deps.length) notChecked.push({ path: p.path, why: whyFor(deps) });
    else problems.push(p);
    return deps.length > 0;
  };
  const checked = timeline.planList(list, { words: flags.wordsList ? data.words : null, sets: flags.setsOk ? data.sets : SET_NAMES_ONLY, types: typeMap() });
  for (const e of checked.errors) {
    if (e.index === undefined) { problems.push({ path: 'scenes', message: e.message }); continue; }
    // Without a usable word list, every word anchor fails for the same reason: the words problem (or the not-a-list note) says what to fix.
    if (e.error instanceof anchors.AnchorError && !flags.wordsList) continue;
    route({ path: `scenes[${e.index}]${e.field ? `.${e.field}` : ''}`, message: stripLabel(e.message, e.label) });
  }
  if (!Array.isArray(list)) return { problems, notChecked };
  if (list.length === 0) problems.push({ path: 'scenes', message: 'the list is empty; leave the "scenes" section out for no scenes' });

  // Each scene's params through its own module's plan(), the same check the page runs when it builds the scene.
  const paramsFailed = new Set();
  if (flags.wordsList) {
    list.forEach((entry, i) => {
      if (!isObj(entry) || typeof entry.type !== 'string') return;
      const mod = moduleFor(entry.type);
      const params = entry.params === undefined ? {} : entry.params;
      if (!mod || !isObj(params)) return;
      const label = `scene "${entry.type}" (scenes[${i}])`;
      try {
        mod.plan(params, data.words, label);
      } catch (e) {
        // A failure that only depends on a replaced time does not stop the track-name check for this scene.
        if (!route(fromModule(e, label, i))) paramsFailed.add(i);
      }
    });
  }

  // Track names: the page's build checks that a scene's track is defined (tracks.has). The names are the keys of the tracks section,
  // which do not depend on the tracks' own values. Without that section the names cannot be read: each such check is listed, not dropped.
  const trackNames = flags.trackNames;
  const trackProblem = name => `no number track named "${name}" is defined. ${trackNames.length
    ? `The defined tracks are: ${trackNames.join(', ')}.`
    : 'The storyboard has no "tracks" section.'} Add the track to the "tracks" section, or use one of the defined names.`;
  const NO_TRACKS = 'not checked, because the "tracks" section is not an object (see the tracks problem above)';
  list.forEach((entry, i) => {
    if (!isObj(entry) || !isObj(entry.params) || typeof entry.params.track !== 'string') return;
    const t = entry.params.track;
    if (trackNames === null) notChecked.push({ path: `scenes[${i}].params.track`, why: NO_TRACKS });
    else if (!trackNames.includes(t)) problems.push({ path: `scenes[${i}].params.track`, message: trackProblem(t) });
  });
  if (isObj(data.lights) && isObj(data.lights.physics) && typeof data.lights.physics.track === 'string') {
    const t = data.lights.physics.track;
    if (trackNames === null) notChecked.push({ path: 'lights.physics.track', why: NO_TRACKS });
    else if (!trackNames.includes(t)) problems.push({ path: 'lights.physics.track', message: trackProblem(t) });
  }

  // Scene order. light_rays and lattice: the page refuses these in its build. meter_gadget: kit/README.md says it must come first.
  let firstLattice = -1, firstProp = -1, firstMeter = -1;
  list.forEach((entry, i) => {
    if (!isObj(entry) || typeof entry.type !== 'string') return;
    const at = `scenes[${i}].type`;
    if (entry.type === 'lattice') {
      if (firstLattice >= 0) {
        problems.push({ path: at, message: `a second "lattice" scene (the first is scenes[${firstLattice}]). Only one lattice is allowed per storyboard, because light_rays reads the lattice's spacing from one shared value. Remove this one.` });
      } else firstLattice = i;
    } else if (entry.type === 'light_rays' && firstLattice < 0) {
      problems.push({ path: at, message: 'needs a "lattice" scene listed before it (the beams start at the top of the lattice). Put the lattice scene earlier in the "scenes" list.' });
    } else if (entry.type === 'prop_bust' && firstProp < 0) {
      firstProp = i;
    } else if (entry.type === 'meter_gadget' && firstMeter < 0) {
      firstMeter = i;
      if (firstProp >= 0) {
        problems.push({ path: `scenes[${firstProp}].type`, message: `"prop_bust" is listed before "meter_gadget" (scenes[${i}]). The prop_bust lid uses the antenna's metal, which meter_gadget publishes, so "meter_gadget" must come first in the "scenes" list.` });
      }
    }
  });
  return { problems, notChecked };
}

// Every problem in a parsed storyboard, and every check that was not trusted or not run (see the header).
// Returns { problems: [{ path, message }], notChecked: [{ path, why }] }. Both empty = valid.
function checkStoryboardFull(data) {
  const problems = [], notChecked = [];
  if (!isObj(data)) {
    for (const t of sectionTexts(data)) if (!isNote(t)) problems.push(fromStoryboardText(t));
    return { problems, notChecked };
  }
  problems.push(...unknownFields(data, buildStoryboardSchema()));
  // Each section comes from the check that owns it, so a bad dependency cannot hide another section's problem:
  //   - the structural sections (meta, captions, words, chapters, sets, schema) and their own messages: from the storyboard as it is;
  //   - the sections that resolve word times (tracks, lights, camera) and the scenes: from a copy, in which the bad words and bad sets
  //     are replaced (their own problems are reported once, from the run above), and the duration is off for the storyboard checker,
  //     whose camera end check would stop the camera plan early. The camera's end check is done below with the real duration.
  const original = sectionTexts(data).filter(t => !isNote(t)).map(fromStoryboardText);
  const wordsProblems = original.filter(isWordsPath);
  const structural = original.filter(p => !isWordsPath(p) && !ANCHORED_SECTIONS.includes(sectionOf(p)) && sectionOf(p) !== 'scenes');
  problems.push(...wordsProblems, ...structural);
  const wordsList = Array.isArray(data.words) && data.words.length > 0;
  const wordsBroken = wordsProblems.length > 0;
  const setsOk = !original.some(p => p.path === 'sets' || p.path.startsWith('sets.') || p.path.startsWith('sets['));
  const duration = durationOf(data);
  const san = wordsList ? sanitisedWords(data.words, duration) : { words: null, bad: [] };
  const work = wordsList ? {
    ...structuredClone(data),
    words: san.words,
    sets: setsOk ? data.sets : SET_NAMES_ONLY,
    meta: isObj(data.meta) ? { ...data.meta, duration: 0 } : data.meta,
  } : data;
  // With bad words, a well-formed word anchor that does not resolve is replaced by a plain time, so the checks after it still run.
  // Each replacement is listed under Not checked, with its path and the time it was given. An anchor that may have shifted (see
  // neutraliseAnchors) is replaced too, and listed the same way.
  const replaced = new Set();
  if (wordsBroken && wordsList) {
    for (const s of ANCHOR_SECTIONS) {
      if (work[s] === undefined) continue;
      for (const r of neutraliseAnchors(work[s], work.words, s, san.bad)) {
        replaced.add(r.path);
        notChecked.push({ path: r.path, why: r.shifted ? WHY_SHIFTED : WHY_REPLACED(r.time) });
      }
    }
  }
  // The storyboard checker on the copy: only its tracks, lights and camera messages (the other sections are above).
  for (const p of (wordsList ? sectionTexts(work) : sectionTexts(data)).filter(t => !isNote(t)).map(fromStoryboardText)) {
    if (!ANCHORED_SECTIONS.includes(sectionOf(p))) continue;
    routeProblem(p, replaced, problems, notChecked);
  }
  const flags = {
    wordsList, replaced, setsOk,
    trackNames: isObj(data.tracks) ? Object.keys(data.tracks) : null,
  };
  // The camera: its plan runs without the duration (so no end check stops it early), then the end check runs with the real duration.
  // Without a usable duration, the end check is listed under Not checked.
  if (wordsList && data.camera !== undefined) {
    try {
      camera.plan(work.camera, { words: work.words, sets: work.sets });
    } catch (e) {
      routeProblem(fromStoryboardText(String(e.message)), replaced, problems, notChecked);
    }
    // The end check depends on the keys only. It runs on the camera without its shake and orbit, so a problem in those (which
    // stops the full plan) cannot hide it.
    if (duration !== Infinity) {
      const keysOnly = { ...work.camera };
      delete keysOnly.shake;
      delete keysOnly.orbit;
      try {
        const plan = camera.plan(keysOnly, { words: work.words, sets: work.sets });
        if (!(plan.end >= duration)) {
          routeProblem({
            path: data.camera.mode === 'named' ? `camera.segments[${data.camera.segments.length - 1}].to`
              : `camera.keys[${plan.keys.length - 1}].at`,
            message: `the last ${data.camera.mode === 'named' ? 'shot ends' : 'key is'} at ${plan.end} s, before the end of the video (${duration} s); the camera path must run to the end of the video`,
          }, replaced, problems, notChecked);
        }
      } catch (e) {
        // The keys have a problem of their own (reported above): there is no last key time to compare.
      }
    } else {
      const endPath = data.camera.mode === 'named' ? 'camera.segments' : 'camera.keys';
      const endWhat = data.camera.mode === 'named' ? 'the last shot was not compared' : 'the last key was not compared';
      notChecked.push({ path: endPath, why: `not checked, because meta.duration is not a number above 0 (see the meta.duration problem above), so ${endWhat} with the end of the video` });
    }
  }
  if (data.scenes !== undefined) {
    const r = checkScenes(work, flags);
    problems.push(...r.problems);
    notChecked.push(...r.notChecked);
  }
  if (!wordsList) {
    // Without a non-empty word list no anchor can be resolved. The words problem says what to fix; these sections were not checked.
    for (const s of ['tracks', 'lights', 'camera', 'scenes']) {
      if (data[s] !== undefined) notChecked.push({ path: s, why: 'not checked, because "words" is not a non-empty list (see the words problem above)' });
    }
  }
  if (wordsBroken) notChecked.unshift({ path: 'words', why: WHY_WORDS_ALL });
  return { problems: oneLinePerPath(problems), notChecked };
}

// Every problem in a parsed storyboard, as { path, message }. An empty list means no problems (the not-checked list is separate).
function checkStoryboard(data) {
  return checkStoryboardFull(data).problems;
}

// Strict mode (--strict): the normal checks, then the strict rules from tools/validate-strict.cjs. Same result shape as checkStoryboardFull.
function checkStoryboardStrict(data) {
  const normal = checkStoryboardFull(data);
  const wordsProblem = normal.problems.some(isWordsPath);
  let strict;
  try {
    strict = strictRules.checkStrict(data, { wordsProblem });
  } catch (e) {
    strict = { problems: [{ path: WHOLE, message: `the strict checks could not finish (a bug in tools/validate-strict.cjs: ${String(e.message).split('\n')[0]})` }], notChecked: [] };
  }
  return { problems: [...normal.problems, ...strict.problems], notChecked: [...normal.notChecked, ...strict.notChecked] };
}

// The same problems as checkStoryboard, as the text tools/storyboard.cjs puts in its errors ("path: what is wrong").
function problemList(data) {
  return checkStoryboard(data).map(p => `${p.path}: ${p.message}`);
}

// The JSON syntax error as a problem: the line and the column, and Node's reason without its position text.
function syntaxProblem(text, error) {
  const reason = String(error.message).replace(/ in JSON at position \d+.*$/, '');
  let m = /\(line (\d+) column (\d+)\)/.exec(error.message);
  if (!m) {
    const pos = /at position (\d+)/.exec(error.message);
    if (pos) {
      const before = text.slice(0, Number(pos[1]));
      const line = before.split('\n').length;
      m = [null, String(line), String(Number(pos[1]) - before.lastIndexOf('\n'))];
    }
  }
  const where = m ? `line ${m[1]}, column ${m[2]}: ` : '';
  return { path: WHOLE, message: `${where}not valid JSON (${reason})` };
}

const formatProblem = p => `${p.path}: ${p.message}`;

function main(argv, out = process.stdout, err = process.stderr) {
  if (argv.length === 1 && (argv[0] === '--help' || argv[0] === '-h')) { out.write(USAGE); return 0; }
  // Options may come before or after the file. --strict may be given once; any other option that starts with "-" is refused.
  const strictCount = argv.filter(a => a === '--strict').length;
  if (strictCount > 1) { err.write(`--strict was given ${strictCount} times. Give it once.\n${USAGE}`); return 2; }
  const strict = strictCount === 1;
  const rest = argv.filter(a => a !== '--strict');
  const unknown = rest.find(a => a.startsWith('-') && a.length > 1);
  if (rest.some(a => a === '--help' || a === '-h')) { err.write(`"--help" must be given alone: it prints the usage and does nothing else.\n${USAGE}`); return 2; }
  if (unknown !== undefined) { err.write(`Unknown option "${unknown}". The options are --strict and --help (--help must be given alone).\n${USAGE}`); return 2; }
  if (rest.length !== 1) { err.write(USAGE); return 2; }
  const file = rest[0];
  // An empty path is not a file. Without this check, the empty path would name the current folder in the message below.
  if (file.trim() === '') { err.write(`An empty path is not a storyboard file. Give the path of a storyboard file.\n${USAGE}`); return 2; }
  if (!fs.existsSync(file)) { err.write(`Storyboard file not found: ${path.resolve(file)}\n${USAGE}`); return 2; }
  // A folder, or a file the system will not read, is a usage problem: a plain message and exit 2, never a stack trace.
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (e) {
    err.write(`Cannot read the storyboard file ${path.resolve(file)} (${e.code || e.message}). ` +
      `Give the path of a file (not a folder) that you are allowed to read.\n${USAGE}`);
    return 2;
  }
  const text = raw.replace(/^﻿/, '');
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    err.write(`${file} has 1 problem:\n  - ${formatProblem(syntaxProblem(text, e))}\n`);
    return 1;
  }
  const { problems, notChecked } = strict ? checkStoryboardStrict(data) : checkStoryboardFull(data);
  if (problems.length || notChecked.length) {
    let msg = problems.length
      ? `${file} has ${problems.length} problem(s). Each line is PATH: what is wrong and what is allowed.\n` +
        problems.map(p => `  - ${formatProblem(p)}\n`).join('')
      : `${file}: no problems were found, but some checks were not run (see below).\n`;
    if (notChecked.length) {
      msg += '\nNot checked (these were skipped or not trusted because of the problems above. They are not counted as problems. ' +
        'Fix the problems and run again to check them):\n' +
        notChecked.map(p => `  - ${p.path}: ${p.why}\n`).join('');
    }
    err.write(msg);
    return 1;
  }
  const scenes = Array.isArray(data.scenes) ? data.scenes.length : 0;
  const camTxt = data.camera.mode === 'named' ? `${data.camera.segments.length} named camera shots` : `${data.camera.keys.length} camera keys`;
  out.write(`OK: ${file} is valid (${scenes} scenes, ${data.words.length} words, ${data.meta.duration} s, ${camTxt}).` +
    `${strict ? ' Strict checks (--strict) passed.' : ''}\n`);
  return 0;
}

module.exports = { checkStoryboard, checkStoryboardFull, checkStoryboardStrict, problemList, formatProblem, syntaxProblem, main, WHOLE };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
