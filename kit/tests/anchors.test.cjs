// Word anchors (kit/template/engine/anchors.js). No browser needed. Run with: node --test tests/   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const A = require('../template/engine/anchors.js');
const { loadStoryboard } = require('../tools/storyboard.cjs');

const KIT = path.resolve(__dirname, '..');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');

// A small caption list with the cases the rules talk about: capitals, punctuation, apostrophes, repeats, a phrase,
// a hyphenated word, and a word with no letters (a dash). Times are made up and easy to read.
// Indices 15 to 18 are the whole-word cases (x-ray, 3.5, mind-blowing, café); they come after the older cases on purpose,
// so the counts of "no" and "end" above do not change.
const WORDS = [
  { text: 'Skin', start: 1.0, end: 1.4 },          // 0
  { text: 'layers', start: 1.4, end: 2.0 },        // 1
  { text: 'are', start: 2.0, end: 2.3 },           // 2
  { text: 'special,', start: 2.3, end: 2.9 },      // 3
  { text: 'no', start: 3.0, end: 3.2 },            // 4
  { text: 'paint,', start: 3.2, end: 3.6 },        // 5
  { text: 'no', start: 3.6, end: 3.8 },            // 6
  { text: 'dye.', start: 3.8, end: 4.2 },          // 7
  { text: "Chameleon's", start: 4.5, end: 5.0 },   // 8
  { text: 'no', start: 5.0, end: 5.1 },            // 9
  { text: 'no', start: 5.1, end: 5.2 },            // 10
  { text: 'no', start: 5.2, end: 5.3 },            // 11
  { text: 'well-known', start: 6.0, end: 6.5 },    // 12
  { text: '—', start: 7.0, end: 7.1 },        // 13: a dash, no letters
  { text: 'end', start: 8.0, end: 8.5 },          // 14
  { text: 'x-ray', start: 9.0, end: 9.5 },        // 15
  { text: '3.5', start: 9.5, end: 10.0 },         // 16
  { text: 'mind-blowing', start: 10.0, end: 10.5 }, // 17
  { text: 'café', start: 10.5, end: 11.0 },       // 18
];

test('a word anchor gives the start of the word by default (first occurrence, edge start, offset 0)', () => {
  assert.equal(A.resolve({ word: 'layers' }, WORDS, 'test'), 1.4);
  assert.equal(A.resolve({ word: 'Skin' }, WORDS, 'test'), 1.0);
});

test('edge "end" gives the end of the word', () => {
  assert.equal(A.resolve({ word: 'layers', edge: 'end' }, WORDS, 'test'), 2.0);
  assert.equal(A.resolve({ word: 'layers', edge: 'start' }, WORDS, 'test'), 1.4, 'start written out is the default');
});

test('matching ignores capitals', () => {
  assert.equal(A.resolve({ word: 'SKIN' }, WORDS, 'test'), 1.0);
  assert.equal(A.resolve({ word: 'skin' }, WORDS, 'test'), 1.0);
  assert.equal(A.resolve({ word: 'sKiN' }, WORDS, 'test'), 1.0);
});

test('matching ignores punctuation in the caption word and in the anchor', () => {
  assert.equal(A.resolve({ word: 'special' }, WORDS, 'test'), 2.3, 'caption "special," matches "special"');
  assert.equal(A.resolve({ word: 'special,' }, WORDS, 'test'), 2.3, 'an anchor may keep its punctuation');
  assert.equal(A.resolve({ word: 'dye' }, WORDS, 'test'), 3.8, 'caption "dye." matches "dye"');
  assert.equal(A.resolve({ word: 'dye!' }, WORDS, 'test'), 3.8);
});

test('apostrophes are removed, so "Chameleon\'s" matches "chameleons" and the other way round', () => {
  assert.equal(A.resolve({ word: "Chameleon's" }, WORDS, 'test'), 4.5);
  assert.equal(A.resolve({ word: 'chameleons' }, WORDS, 'test'), 4.5);
  assert.throws(() => A.resolve({ word: 'chameleon' }, WORDS, 'test'), /no caption word matches "chameleon"/,
    'the singular is a different word, so it is not matched');
});

test('a hyphen is removed, not turned into a space: "well-known" is the one word "wellknown", so its parts do not match', () => {
  assert.equal(A.resolve({ word: 'well-known' }, WORDS, 'test'), 6.0);
  assert.equal(A.resolve({ word: 'wellknown' }, WORDS, 'test'), 6.0, 'the joined form matches too');
  assert.throws(() => A.resolve({ word: 'well' }, WORDS, 'test'), /no caption word matches "well"/);
  assert.throws(() => A.resolve({ word: 'known' }, WORDS, 'test'), /no caption word matches "known"/);
});

test('a whole caption word must match: "ray" does not match "x-ray", and "xray" does', () => {
  assert.equal(A.resolve({ word: 'xray' }, WORDS, 'test'), 9.0);
  assert.equal(A.resolve({ word: 'x-ray' }, WORDS, 'test'), 9.0, 'the anchor may keep its hyphen');
  assert.throws(() => A.resolve({ word: 'ray' }, WORDS, 'test'), /no caption word matches "ray"/);
  assert.throws(() => A.resolve({ word: 'x' }, WORDS, 'test'), /no caption word matches "x"/);
});

test('a whole number must match: "5" does not match "3.5"; "35" and "3.5" both match it', () => {
  assert.equal(A.resolve({ word: '35' }, WORDS, 'test'), 9.5);
  assert.equal(A.resolve({ word: '3.5' }, WORDS, 'test'), 9.5);
  assert.throws(() => A.resolve({ word: '5' }, WORDS, 'test'), /no caption word matches "5"/);
  assert.throws(() => A.resolve({ word: '3' }, WORDS, 'test'), /no caption word matches "3"/);
});

test('"mind-blowing" and "mindblowing" both match "mind-blowing"; two separate words do not', () => {
  assert.equal(A.resolve({ word: 'mind-blowing' }, WORDS, 'test'), 10.0);
  assert.equal(A.resolve({ word: 'mindblowing' }, WORDS, 'test'), 10.0);
  assert.throws(() => A.resolve({ word: 'mind blowing' }, WORDS, 'test'), /no caption word matches "mind blowing"/,
    'written with a space it is two words, and the caption has one');
});

test('the chameleon caption words match as they are written (apostrophes, question marks, commas, hyphens)', () => {
  const words = loadStoryboard(SB_FILE).data.words;
  const at = (anchor, expected) => assert.equal(A.resolve(anchor, words, 'test'), expected, JSON.stringify(anchor));
  at({ word: 'surroundings' }, 2.4);                    // caption "surroundings?"
  at({ word: 'surroundings?' }, 2.4);
  at({ word: "That's" }, 3.38);                          // caption "That's"
  at({ word: 'thats' }, 3.38);
  at({ word: "chameleon's", occ: 2 }, 7.22);             // caption "chameleon's"; the 1st "chameleons" is at 0.62
  at({ word: 'chameleons', occ: 2 }, 7.22);
  at({ word: 'chameleon' }, 22.62);                      // caption "chameleon" (singular, its own word)
  at({ word: 'mind-blowing' }, 15.84);                   // caption "mind-blowing"
  at({ word: 'mindblowing' }, 15.84);
  at({ word: 'nanocrystals,' }, 18.44);                  // caption "nanocrystals,"
  at({ word: 'nanocrystals' }, 18.44);
});

test('accented letters are removed, not folded: "café" compares as "caf", so "cafe" does not match it', () => {
  assert.equal(A.resolve({ word: 'café' }, WORDS, 'test'), 10.5);
  assert.equal(A.resolve({ word: 'caf' }, WORDS, 'test'), 10.5);
  assert.throws(() => A.resolve({ word: 'cafe' }, WORDS, 'test'), /no caption word matches "cafe"/);
  assert.throws(() => A.resolve({ word: 'é' }, WORDS, 'test'), /"word" must be text with at least one letter or digit/);
});

test('a caption word that is only punctuation is skipped, so a phrase can run across it', () => {
  assert.equal(A.resolve({ word: 'wellknown end' }, WORDS, 'test'), 6.0, 'the dash at 7.0 s is not a word');
  assert.equal(A.resolve({ word: 'wellknown end', edge: 'end' }, WORDS, 'test'), 8.5);
});

test('repeated words: occ counts from 1, and each occurrence is its own time', () => {
  assert.equal(A.resolve({ word: 'no', occ: 1 }, WORDS, 'test'), 3.0);
  assert.equal(A.resolve({ word: 'no', occ: 2 }, WORDS, 'test'), 3.6);
  assert.equal(A.resolve({ word: 'no', occ: 3 }, WORDS, 'test'), 5.0);
  assert.equal(A.resolve({ word: 'no', occ: 5 }, WORDS, 'test'), 5.2, 'the fifth and last "no"');
  assert.equal(A.resolve({ word: 'no', occ: 2, edge: 'end' }, WORDS, 'test'), 3.8, 'end of the second "no"');
  assert.equal(A.countOccurrences('no', WORDS), 5);
});

test('a phrase matches the same words in the same order; edge start is its first word, end is its last word', () => {
  assert.equal(A.resolve({ word: 'no paint' }, WORDS, 'test'), 3.0);
  assert.equal(A.resolve({ word: 'no paint', edge: 'end' }, WORDS, 'test'), 3.6);
  assert.equal(A.resolve({ word: 'No Dye' }, WORDS, 'test'), 3.6, 'the second "no" then "dye."');
  assert.equal(A.resolve({ word: 'no dye', edge: 'end' }, WORDS, 'test'), 4.2, 'the end of "dye." (4.2 s), the last word of the phrase');
  assert.equal(A.countOccurrences('no paint', WORDS), 1);
  assert.equal(A.countOccurrences('no dye', WORDS), 1);
});

test('overlapping occurrences all count: "no no" occurs twice in the run of three "no" words', () => {
  assert.equal(A.countOccurrences('no no', WORDS), 2);
  assert.equal(A.resolve({ word: 'no no', occ: 1 }, WORDS, 'test'), 5.0);
  assert.equal(A.resolve({ word: 'no no', occ: 2 }, WORDS, 'test'), 5.1);
  assert.throws(() => A.resolve({ word: 'no no', occ: 3 }, WORDS, 'test'), /occurrence 3 is out of range, "no no" occurs 2 time\(s\)/);
});

test('offsets are added in seconds, and can be negative', () => {
  assert.equal(A.resolve({ word: 'layers', offset: -0.2 }, WORDS, 'test'), 1.2);
  assert.equal(A.resolve({ word: 'end', edge: 'end', offset: 0.5 }, WORDS, 'test'), 9.0);
  assert.equal(A.resolve({ word: 'skin', offset: 0 }, WORDS, 'test'), 1.0, 'offset 0 is the same as no offset');
  assert.equal(A.resolve({ word: 'no', occ: 2, offset: 0.1 }, WORDS, 'test'), 3.7);
});

test('a time anchor is the time itself, with an optional offset, and needs no caption words', () => {
  assert.equal(A.resolve({ time: 12.3 }, undefined, 'test'), 12.3);
  assert.equal(A.resolve({ time: 12.3, offset: 0.5 }, [], 'test'), 12.8);
  assert.equal(A.resolve({ time: 0 }, undefined, 'test'), 0);
  assert.equal(A.resolve({ time: 38.405 }, WORDS, 'test'), 38.405);
});

test('the chameleon storyboard: "reflect" is found at 26.18 s (the time the reference page comments give)', () => {
  const words = loadStoryboard(SB_FILE).data.words;
  assert.equal(A.resolve({ word: 'reflect' }, words, 'scene "test"'), 26.18);
  const first = words.findIndex(w => A.tokens(w.text).join(' ') === 'reflect');
  assert.ok(first >= 0, 'the caption list has the word');
  assert.equal(A.resolve({ word: 'reflect', edge: 'end' }, words, 'scene "test"'), words[first].end);
});

test('an unknown word throws, and the message names the anchor and the scene label', () => {
  assert.throws(() => A.resolve({ word: 'zebra' }, WORDS, 'scene "lattice"'), err => {
    assert.ok(err instanceof A.AnchorError);
    assert.match(err.message, /^scene "lattice": /);
    assert.match(err.message, /no caption word matches "zebra"/);
    assert.match(err.message, /\{"word":"zebra"\}/);
    return true;
  });
});

test('an occurrence beyond the count throws, and says how many there are', () => {
  assert.throws(() => A.resolve({ word: 'layers', occ: 2 }, WORDS, 'scene "x"'),
    /scene "x": anchor \{"word":"layers","occ":2\}: occurrence 2 is out of range, "layers" occurs 1 time\(s\)/);
  assert.throws(() => A.resolve({ word: 'no', occ: 6 }, WORDS, 'scene "x"'), /occurs 5 time\(s\)/);
});

test('bad occ, edge and offset values throw with a message that names the field', () => {
  const bad = [
    [{ word: 'layers', occ: 0 }, /"occ" must be a whole number of 1 or more/],
    [{ word: 'layers', occ: -1 }, /"occ" must be a whole number of 1 or more/],
    [{ word: 'layers', occ: 1.5 }, /"occ" must be a whole number of 1 or more/],
    [{ word: 'layers', occ: '2' }, /"occ" must be a whole number of 1 or more/],
    [{ word: 'layers', edge: 'middle' }, /"edge" must be "start" or "end" \(you gave "middle"\)/],
    [{ word: 'layers', edge: 'End' }, /"edge" must be "start" or "end"/],
    [{ word: 'layers', offset: NaN }, /"offset" must be a number of seconds/],
    [{ word: 'layers', offset: '0.2' }, /"offset" must be a number of seconds/],
  ];
  for (const [anchor, expected] of bad) {
    assert.throws(() => A.resolve(anchor, WORDS, 'scene "x"'), expected, JSON.stringify(anchor));
  }
});

test('a misspelt field name throws instead of being ignored', () => {
  assert.throws(() => A.resolve({ word: 'skin', edg: 'end' }, WORDS, 'scene "x"'), /unknown field "edg"/);
  assert.throws(() => A.resolve({ word: 'skin', offest: 1 }, WORDS, 'scene "x"'), /unknown field "offest"/);
});

test('a word with no letters or digits, an empty word, or a number as the word throw', () => {
  assert.throws(() => A.resolve({ word: '—' }, WORDS, 'scene "x"'), /"word" must be text with at least one letter or digit/);
  assert.throws(() => A.resolve({ word: '' }, WORDS, 'scene "x"'), /"word" must be text/);
  assert.throws(() => A.resolve({ word: 5 }, WORDS, 'scene "x"'), /"word" must be text/);
  assert.throws(() => A.resolve({ occ: 1 }, WORDS, 'scene "x"'), /unknown field|must be text|needs/);
});

test('a time anchor with bad values, or mixed with word fields, throws', () => {
  assert.throws(() => A.resolve({ time: -1 }, WORDS, 'scene "x"'), /"time" must be a number of 0 or more/);
  assert.throws(() => A.resolve({ time: '12' }, WORDS, 'scene "x"'), /"time" must be a number of 0 or more/);
  assert.throws(() => A.resolve({ time: NaN }, WORDS, 'scene "x"'), /"time" must be a number of 0 or more/);
  assert.throws(() => A.resolve({ time: 1, word: 'skin' }, WORDS, 'scene "x"'), /a time anchor may only have "time" and "offset" \(found "word"\)/);
  assert.throws(() => A.resolve({ time: 1, occ: 2 }, WORDS, 'scene "x"'), /found "occ"/);
});

test('an anchor that is not an object throws', () => {
  for (const bad of [null, 'skin', 12, [1, 2], undefined]) {
    assert.throws(() => A.resolve(bad, WORDS, 'scene "x"'), /an anchor must be an object/);
  }
});

test('a word anchor with no caption words given throws instead of guessing', () => {
  assert.throws(() => A.resolve({ word: 'skin' }, undefined, 'scene "x"'), /no caption words were given/);
});

test('the label is optional; without one the error still names the anchor', () => {
  assert.throws(() => A.resolve({ word: 'zebra' }, WORDS), err => {
    assert.equal(err.message, 'anchor {"word":"zebra"}: no caption word matches "zebra" (capitals and punctuation are ignored, and the whole word must match)');
    return true;
  });
});

test('a result is always a finite number (never NaN, never Infinity, never silent)', () => {
  const samples = [{ word: 'layers' }, { word: 'no', occ: 4, edge: 'end', offset: -0.5 }, { time: 3 }, { time: Number.MAX_VALUE }];
  for (const s of samples) {
    const t = A.resolve(s, WORDS, 'x');
    assert.equal(typeof t, 'number');
    assert.ok(Number.isFinite(t));
  }
  // Each part is finite, but their sum is Infinity: that must be refused, not returned.
  assert.throws(() => A.resolve({ time: 1e308, offset: 1e308 }, WORDS, 'scene "x"'), err => {
    assert.ok(err instanceof A.AnchorError);
    assert.match(err.message, /^scene "x": anchor \{"time":1e\+308,"offset":1e\+308\}: it resolves to Infinity seconds, which is not a finite number/);
    return true;
  });
});

test('a time plus offset that overflows to Infinity is refused, and the message names the anchor and the scene', () => {
  assert.throws(() => A.resolve({ time: Number.MAX_VALUE, offset: Number.MAX_VALUE }, WORDS, 'scene "lattice"'), err => {
    assert.ok(err instanceof A.AnchorError);
    assert.equal(err.message, 'scene "lattice": anchor {"time":1.7976931348623157e+308,"offset":1.7976931348623157e+308}: ' +
      'it resolves to Infinity seconds, which is not a finite number of seconds (the time and the offset add up to more than ' +
      'JavaScript can hold). Check the "offset" and the time.');
    return true;
  });
  assert.throws(() => A.resolve({ time: Number.MAX_VALUE, offset: Number.MAX_VALUE }, WORDS), err => {
    assert.ok(err.message.startsWith('anchor {"time":1.7976931348623157e+308,"offset":1.7976931348623157e+308}: it resolves to Infinity'));
    return true;
  }, 'without a label the message still names the anchor');
});

test('a result of -0 comes back as plain 0 (checked with Object.is), and exactly 0 is still fine', () => {
  for (const anchor of [{ time: -0, offset: -0 }, { time: -0 }, { time: 0, offset: -0 }, { time: 5, offset: -5 }]) {
    const t = A.resolve(anchor, WORDS, 'test');
    assert.ok(Object.is(t, 0), `${JSON.stringify(anchor)} gave ${Object.is(t, -0) ? '-0' : t}`);
  }
});

test('tokens: the matching rule itself (lower case; apostrophes, hyphens and other punctuation removed; spaces split words)', () => {
  assert.deepEqual(A.tokens("What's THE, deal?"), ['whats', 'the', 'deal']);
  assert.deepEqual(A.tokens('well-known'), ['wellknown']);
  assert.deepEqual(A.tokens('x-ray 3.5'), ['xray', '35']);
  assert.deepEqual(A.tokens('café'), ['caf']);
  assert.deepEqual(A.tokens('—'), []);
  assert.deepEqual(A.tokens('  '), []);
});

test('a time anchor that resolves below 0 is an error, and the message names the anchor and the scene', () => {
  assert.throws(() => A.resolve({ time: 5, offset: -9 }, WORDS, 'scene "lattice"'),
    /scene "lattice": anchor \{"time":5,"offset":-9\}: it resolves to -4 seconds, which is before the start of the video/);
  assert.throws(() => A.resolve({ time: 0, offset: -0.1 }, WORDS, 'scene "x"'), /resolves to -0\.1 seconds/);
  assert.equal(A.resolve({ time: 5, offset: -5 }, WORDS, 'test'), 0, 'exactly 0 is allowed');
});

test('a word anchor whose word time plus offset is below 0 is an error too; exactly 0 is allowed', () => {
  assert.throws(() => A.resolve({ word: 'layers', offset: -1.5 }, WORDS, 'scene "x"'),
    /scene "x": anchor \{"word":"layers","offset":-1\.5\}: it resolves to -0\.1\d* seconds, which is before the start of the video/);
  assert.equal(A.resolve({ word: 'skin', offset: -1 }, WORDS, 'test'), 0, 'exactly 0 is allowed');
});
