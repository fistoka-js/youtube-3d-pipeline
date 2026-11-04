// The Caption-text rule (handoffs/00-kit-overview.md, section 0), as code. Used by tests/storyboard.test.cjs.
//   (a) no chapter text from any storyboard;
//   (b) no run of 3 or more consecutive caption words from any storyboard (case and punctuation ignored);
//   (c) no duration literal (the meta.duration value of any storyboard, for example 61.03).
// Single ordinary words in comments, variable names and asset names are allowed, so only (a) to (c) are checked.
// Later stages must apply the same rule to the template, engine and scene modules (add those files to the test).
// LIMITS: (a) and (b) are text matches. They do not catch text joined into one word (for example "whatifchameleons"),
// or a phrase split across statements (for example variables "a" and "b" holding "what" and "if"). (c) catches the
// duration in plain and exponent form (61.03, 61.030, 6.103e1), but not other ways of writing the same number
// (for example arithmetic such as 60 + 1.03, or a value built from a string). The checker is a guard, not a proof.
'use strict';

const fs = require('fs');
const path = require('path');
const { loadStoryboard } = require('../tools/storyboard.cjs');

// Lower case, apostrophes removed (so "chameleon's" and "chameleons" match), every other run of
// non-letters and non-digits becomes one space.
function normalize(text) {
  return String(text).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

// Every whole-word phrase in the normalized text is found by padding both sides with a space.
function containsPhrase(normalizedText, phrase) {
  return (' ' + normalizedText + ' ').includes(' ' + phrase + ' ');
}

// Returns a list of violations (empty = the rule holds) for one piece of code and one storyboard.
function findViolations(codeText, storyboard, label = 'storyboard') {
  const problems = [];
  const flat = normalize(codeText);
  // (a) chapter text
  for (const c of storyboard.chapters || []) {
    const phrase = normalize(c.text);
    if (phrase && containsPhrase(flat, phrase)) problems.push(`(a) chapter text "${c.text}" (${label})`);
  }
  // (b) three consecutive caption words. Words that are only punctuation (no letters or digits) are not words.
  const words = (storyboard.words || []).map(w => normalize(w.text)).filter(Boolean);
  for (let i = 0; i + 3 <= words.length; i++) {
    const phrase = words.slice(i, i + 3).join(' ');
    if (containsPhrase(flat, phrase)) problems.push(`(b) caption run "${phrase}" (${label})`);
  }
  // (c) the duration literal: any number in the code equal to meta.duration, in plain form (61.03, 61.030) or
  // exponent form (6.103e1). A number that is part of a longer name (for example "x61.03") is not a literal.
  const duration = storyboard.meta && storyboard.meta.duration;
  if (typeof duration === 'number') {
    for (const m of String(codeText).matchAll(/(?<![\w.])\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
      if (Number(m[0]) === duration) problems.push(`(c) duration literal "${m[0]}" (${label})`);
    }
  }
  return problems;
}

// Every storyboard in kit/storyboards/<name>/storyboard.json, checked by the storyboard loader, as { name, data }.
function loadAllStoryboards(kitDir) {
  const root = path.join(kitDir, 'storyboards');
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'storyboard.json')))
    .map(d => ({ name: d.name, data: loadStoryboard(path.join(root, d.name, 'storyboard.json')).data }));
}

module.exports = { normalize, findViolations, loadAllStoryboards };
