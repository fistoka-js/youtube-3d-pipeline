// The Caption-text rule (handoffs/00-kit-overview.md, section 0), as code. Used by tests/storyboard.test.cjs.
//   (a) no chapter text from any storyboard;
//   (b) no run of 3 or more consecutive caption words from any storyboard (case and punctuation ignored);
//   (c) no duration literal (the meta.duration value of any storyboard, for example 61.03).
// Single ordinary words in comments, variable names and asset names are allowed, so only (a) to (c) are checked.
// The template check (findTemplateViolations) already scans every file under kit/template/ (index.html, engine/, scenes/
// and any folder added later), so a new file needs no change here.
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

// Everything the rule is checked against, as { name, data } (data has the words, and chapters and meta when the file has them):
//   - kit/storyboards/<name>/storyboard.json, checked by the storyboard loader (the final video);
//   - kit/storyboards/<name>/words.json, the word list of a video that has no final storyboard yet (a plain list of words);
//   - kit/storyboards/<name>/stills/<file>.json, the small storyboards used for stills, checked by the storyboard loader.
// So the real words of a video are enforced before its final storyboard exists.
function loadAllStoryboards(kitDir) {
  const root = path.join(kitDir, 'storyboards');
  const out = [];
  const folders = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const d of folders) {
    const folder = path.join(root, d.name);
    const sbFile = path.join(folder, 'storyboard.json');
    if (fs.existsSync(sbFile)) out.push({ name: d.name, data: loadStoryboard(sbFile).data });
    const wordsFile = path.join(folder, 'words.json');
    if (fs.existsSync(wordsFile)) {
      const words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
      if (!Array.isArray(words)) throw new Error(`${wordsFile}: expected a list of words`);
      out.push({ name: `${d.name}/words.json`, data: { words } });
    }
    const stillsDir = path.join(folder, 'stills');
    if (fs.existsSync(stillsDir)) {
      for (const f of fs.readdirSync(stillsDir).filter(n => n.endsWith('.json')).sort()) {
        out.push({ name: `${d.name}/stills/${f}`, data: loadStoryboard(path.join(stillsDir, f)).data });
      }
    }
  }
  return out;
}

// Every file under the template folder (index.html, engine/, scenes/, assets/ and any folder added later), as
// { rel, text } with rel like "engine/core.js". Sorted, so the list is the same on every run.
function templateFiles(templateDir) {
  const out = [];
  const walk = dir => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const d of entries) {
      const p = path.join(dir, d.name);
      if (d.isDirectory()) walk(p);
      else if (d.isFile()) out.push({ rel: path.relative(templateDir, p).split(path.sep).join('/'), text: fs.readFileSync(p, 'utf8') });
    }
  };
  walk(templateDir);
  return out;
}

// Violations of the rule in every template file, for every storyboard. The files are also checked joined together, so a
// phrase split across two files (for example the words "a b" at the end of one file and "c" at the start of the next) is still found.
function findTemplateViolations(templateDir, storyboards) {
  const files = templateFiles(templateDir);
  const problems = [];
  for (const s of storyboards) {
    for (const f of files) problems.push(...findViolations(f.text, s.data, `${s.name}, ${f.rel}`));
    problems.push(...findViolations(files.map(f => f.text).join('\n'), s.data, `${s.name}, all template files joined`));
  }
  return problems;
}

module.exports = { normalize, findViolations, loadAllStoryboards, templateFiles, findTemplateViolations };
