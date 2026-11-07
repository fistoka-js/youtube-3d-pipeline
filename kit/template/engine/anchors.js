// Engine: word anchors. An anchor says WHEN something happens, in words of the narration or as a plain time.
//   {"word": "reflect", "occ": 1, "edge": "start", "offset": -0.2}   the 1st occurrence of "reflect", its start, minus 0.2 s
//   {"time": 12.3}                                                    12.3 seconds, as it is
//   {"time": 12.3, "offset": 0.5}                                     12.8 seconds
// Rules (see kit/README.md, "Word anchors"):
//  - Words are compared whole. Before comparing, capitals and every character that is not a to z or 0 to 9 are removed
//    from BOTH the anchor and the caption word: "No paint," matches "no paint"; "chameleon's" matches "chameleons";
//    "mind-blowing" matches "mindblowing"; "x-ray" matches "xray" but not "ray"; "3.5" matches "35" but not "5".
//    Accented letters are removed too, not folded: "café" compares as "caf".
//  - A word anchor may hold a phrase ("no paint"): each space-separated piece is compared the same way, and the pieces must
//    match consecutive caption words in the same order. A caption word with no letters or digits (a dash) is skipped.
//  - occ counts from 1 and counts every occurrence, overlapping ones included ("no no" in "no no no" occurs twice).
//  - edge is "start" (default) or "end". The start of a phrase is the start of its first word; the end is the end of its last.
//  - offset is in seconds and defaults to 0. A resolved time below 0 is an error for every kind of anchor: anchors cannot
//    point before the start of the video.
//  - Nothing is guessed: a word that is not found, an occ that is too big, or a time below 0 throws an AnchorError that
//    names the anchor and the label the caller passes (for example 'scene "lattice"').
// Format: a plain script in the browser (window.KIT.anchors) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE ? factory(require('./math.js')) : factory(root.KIT.math);   // math.js loads first in the page (it has describeValue)
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.anchors = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';

  class AnchorError extends Error {}

  // The matching rule (see the header). Lower case; each whitespace-separated piece is one word, and inside it every
  // character that is not a to z or 0 to 9 is removed (apostrophes and hyphens are removed, not turned into spaces).
  // A piece with nothing left (a dash on its own) is no word. Returns the list of words.
  function tokens(text) {
    return String(text).toLowerCase().split(/\s+/).map(p => p.replace(/[^a-z0-9]/g, '')).filter(p => p !== '');
  }

  // Every token of every caption word, each with the index of the word it came from.
  function flatten(words) {
    const out = [];
    words.forEach((w, wi) => {
      // The text is tested before it is read: a word whose text is not text (an object without a string form, a symbol, a number)
      // is refused with a message that names it, not with a raw TypeError from String() or toLowerCase().
      if (w === null || typeof w !== 'object' || typeof w.text !== 'string') {
        throw new AnchorError(`caption word ${wi}: its "text" must be text (words[${wi}].text)`);
      }
      tokens(w.text).forEach(tok => out.push({ tok, wi }));
    });
    return out;
  }

  // The anchor as text in a message: the shared, total describeValue (a BigInt or a symbol inside an anchor is named, not thrown).
  // In brackets when it is a value JSON cannot write, so the message reads "anchor (a value that cannot be written as JSON): ...".
  const show = anchor => {
    const text = M.describeValue(anchor);
    return text === 'a value that cannot be written as JSON' ? `(${text})` : text;
  };
  const ALLOWED = ['word', 'occ', 'edge', 'offset'];

  // Start positions (in the flattened token list) where the phrase occurs.
  function occurrences(flat, toks) {
    const found = [];
    for (let i = 0; i + toks.length <= flat.length; i++) {
      let same = true;
      for (let k = 0; k < toks.length && same; k++) same = flat[i + k].tok === toks[k];
      if (same) found.push(i);
    }
    return found;
  }

  // Number of times a word or phrase occurs in the caption words (0 when it does not occur or has no letters or digits).
  function countOccurrences(word, words) {
    const toks = tokens(word);
    return toks.length === 0 ? 0 : occurrences(flatten(words), toks).length;
  }

  // Turns one anchor into seconds. words: the caption words, as {text, start, end} objects (the storyboard's words list).
  // label: where the anchor is used, for the error text (for example 'scene "lattice"'). Returns a finite number.
  function resolve(anchor, words, label = '') {
    const fail = msg => { throw new AnchorError(label ? `${label}: ${msg}` : msg); };
    // The last check for every kind of anchor: the result may not be before the start of the video, and it must be a
    // finite number (two finite numbers can add up to Infinity, for example 1e308 + 1e308). -0 comes back as plain 0.
    const result = seconds => {
      if (seconds < 0) {
        fail(`anchor ${show(anchor)}: it resolves to ${seconds} seconds, which is before the start of the video ` +
          `(0 seconds). Anchors cannot point before 0; check the "offset" and the time or word.`);
      }
      if (!Number.isFinite(seconds)) {
        fail(`anchor ${show(anchor)}: it resolves to ${seconds} seconds, which is not a finite number of seconds ` +
          `(the time and the offset add up to more than JavaScript can hold). Check the "offset" and the time.`);
      }
      return seconds === 0 ? 0 : seconds;
    };
    if (anchor === null || typeof anchor !== 'object' || Array.isArray(anchor)) {
      fail(`an anchor must be an object such as {"word": "reflect"} or {"time": 12.3} (you gave ${show(anchor)})`);
    }
    const offset = anchor.offset === undefined ? 0 : anchor.offset;
    if (typeof offset !== 'number' || !Number.isFinite(offset)) fail(`anchor ${show(anchor)}: "offset" must be a number of seconds`);

    if ('time' in anchor) {
      for (const k of Object.keys(anchor)) {
        if (k !== 'time' && k !== 'offset') fail(`anchor ${show(anchor)}: a time anchor may only have "time" and "offset" (found "${k}")`);
      }
      const t = anchor.time;
      if (typeof t !== 'number' || !Number.isFinite(t) || t < 0) fail(`anchor ${show(anchor)}: "time" must be a number of 0 or more (seconds)`);
      return result(t + offset);
    }

    for (const k of Object.keys(anchor)) {
      if (!ALLOWED.includes(k)) fail(`anchor ${show(anchor)}: unknown field "${k}" (allowed: word, occ, edge, offset, or time)`);
    }
    const word = anchor.word;
    if (typeof word !== 'string' || tokens(word).length === 0) {
      fail(`anchor ${show(anchor)}: "word" must be text with at least one letter or digit`);
    }
    const occ = anchor.occ === undefined ? 1 : anchor.occ;
    if (!Number.isInteger(occ) || occ < 1) fail(`anchor ${show(anchor)}: "occ" must be a whole number of 1 or more (it counts from 1)`);
    const edge = anchor.edge === undefined ? 'start' : anchor.edge;
    if (edge !== 'start' && edge !== 'end') fail(`anchor ${show(anchor)}: "edge" must be "start" or "end" (you gave ${show(edge)})`);
    if (!Array.isArray(words)) fail(`no caption words were given, so anchor ${show(anchor)} cannot be resolved`);

    const toks = tokens(word);
    const flat = flatten(words);
    const found = occurrences(flat, toks);
    if (found.length === 0) {
      fail(`anchor ${show(anchor)}: no caption word matches "${word}" (capitals and punctuation are ignored, and the whole word must match)`);
    }
    if (occ > found.length) {
      fail(`anchor ${show(anchor)}: occurrence ${occ} is out of range, "${word}" occurs ${found.length} time(s) in the caption words`);
    }
    const i = found[occ - 1];
    const first = flat[i].wi, last = flat[i + toks.length - 1].wi;
    const t = edge === 'end' ? words[last].end : words[first].start;
    if (typeof t !== 'number' || !Number.isFinite(t)) fail(`caption word for anchor ${show(anchor)} has no usable time`);
    return result(t + offset);
  }

  return { resolve, tokens, countOccurrences, AnchorError };
});
