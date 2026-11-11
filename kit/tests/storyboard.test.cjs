// Storyboard loading and checking. Run with: node --test tests/   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadStoryboard, validateStoryboard, StoryboardError } = require('../tools/storyboard.cjs');
const { findViolations, loadAllStoryboards, templateFiles, findTemplateViolations } = require('./caption-rule.cjs');
const { tmpDir } = require('./temp-dirs.cjs');

const KIT = path.resolve(__dirname, '..');
const SB_FILE = path.join(KIT, 'storyboards', 'chameleon', 'storyboard.json');
const REF = path.resolve(KIT, '..', 'render_test', 'index.html');
const clone = o => JSON.parse(JSON.stringify(o));

test('the chameleon storyboard loads and has the expected counts', () => {
  const r = loadStoryboard(SB_FILE);
  assert.equal(r.data.words.length, 165);
  assert.equal(r.data.chapters.length, 17);
  assert.equal(r.data.meta.duration, 61.03);
  assert.equal(r.data.meta.fps, 30);
  assert.deepEqual(r.data.meta.canvas, { width: 1080, height: 1920 });
  assert.equal(path.basename(r.audioFile), 'voice.mp3');
  assert.ok(fs.existsSync(r.audioFile), 'voice file next to the storyboard must exist');
});

test('words and chapters are exactly the numbers in the frozen reference page', () => {
  const src = fs.readFileSync(REF, 'utf8');
  const WORDS = new Function('return ' + src.match(/^const WORDS=(\[.*\]);$/m)[1])();
  const TAGS = new Function('return ' + src.match(/const TAGS = (\[[\s\S]*?\]);\s*\nconst tagEl/)[1])();
  const sb = loadStoryboard(SB_FILE).data;
  assert.equal(sb.words.length, WORDS.length);
  WORDS.forEach((w, i) => assert.deepEqual([sb.words[i].text, sb.words[i].start, sb.words[i].end], w, `word ${i}`));
  assert.equal(sb.chapters.length, TAGS.length);
  TAGS.forEach(([start, end, text], i) => {
    assert.deepEqual([sb.chapters[i].start, sb.chapters[i].end, sb.chapters[i].text], [start, end, text], `chapter ${i}`);
  });
  assert.equal(sb.meta.duration, 61.03, 'duration is the reference DURATION');
});

test('Caption-text rule: every file under kit/template has no chapter text, no run of 3 caption words and no duration literal, for every storyboard', () => {
  // The rule is in tests/caption-rule.cjs. Case and punctuation are ignored. Every storyboard in kit/storyboards is checked,
  // and every file under kit/template/ (index.html, engine/, scenes/, assets/ and any later folder), one by one and joined.
  const sbs = loadAllStoryboards(KIT);
  assert.ok(sbs.length >= 1, 'at least one storyboard must be in kit/storyboards');
  const files = templateFiles(path.join(KIT, 'template')).map(f => f.rel);
  for (const must of ['index.html', 'engine/data.js', 'engine/core.js', 'engine/anchors.js', 'engine/tracks.js',
    'engine/colors.js', 'engine/lights.js', 'engine/camera.js', 'engine/captions.js', 'engine/chapters.js', 'engine/math.js', 'engine/timeline.js',
    'assets/sprites.js', 'assets/chameleon.js', 'scenes/lattice.js', 'scenes/light_rays.js', 'scenes/character_stage.js', 'scenes/meter_gadget.js', 'scenes/prop_bust.js',
    'scenes/interaction.js', 'scenes/layer_stack.js', 'scenes/character_pair.js', 'scenes/chameleon_legacy.js']) {
    assert.ok(files.includes(must), `the rule scan must cover ${must}`);
  }
  const problems = findTemplateViolations(path.join(KIT, 'template'), sbs);
  assert.deepEqual(problems, [], 'Caption-text rule broken in kit/template');
  // The chameleon storyboard has the real duration 61.03, so the check really looks for that number.
  assert.equal(sbs.find(s => s.name === 'chameleon').data.meta.duration, 61.03);
});

test('the Caption-text rule scan reaches files in sub-folders', () => {
  // Plant a chapter text in a copy of the template, inside scenes/, and check that the scan reports the file it is in.
  const sbs = loadAllStoryboards(KIT);
  const copy = tmpDir('kit-caption-plant-');
  fs.cpSync(path.join(KIT, 'template'), copy, { recursive: true });
  fs.writeFileSync(path.join(copy, 'scenes', 'planted.js'), 'const label = "The myth";\n');
  const problems = findTemplateViolations(copy, sbs);
  assert.ok(problems.some(p => p.startsWith('(a) chapter text "The myth"') && p.includes('scenes/planted.js')), problems.join(' | '));
});

test('the Caption-text rule enforces the sky-blue words before its final storyboard exists (a planted run in a scene file is caught)', () => {
  // The stills storyboards and the word list carry the real sky-blue words, so a run of 3 of them in a scene file must be reported.
  const sbs = loadAllStoryboards(KIT);
  const names = sbs.map(s => s.name);
  assert.ok(names.includes('sky-blue/words.json'), names.join(' | '));
  assert.ok(names.includes('sky-blue/stills/planet_atmosphere.json'), names.join(' | '));
  const copy = tmpDir('kit-caption-stills-');
  fs.cpSync(path.join(KIT, 'template'), copy, { recursive: true });
  fs.writeFileSync(path.join(copy, 'scenes', 'planted-run.js'), '// what if sunlight\n');
  const problems = findTemplateViolations(copy, sbs);
  assert.ok(problems.includes('(b) caption run "what if sunlight" (sky-blue/stills/planet_atmosphere.json, scenes/planted-run.js)'), problems.join(' | '));
  assert.ok(problems.includes('(b) caption run "what if sunlight" (sky-blue/words.json, scenes/planted-run.js)'), problems.join(' | '));
  // The same run in the real template is not there, so the planted file is the only hit.
  assert.deepEqual(findTemplateViolations(path.join(KIT, 'template'), sbs), [], 'the real template has no run of 3 sky-blue words');
});

test('the Caption-text rule scan finds a phrase split across two files (the files are also checked joined)', () => {
  // "Skin" in one file and "layers" in the next. Neither file alone has the chapter text; the joined text does.
  const sbs = loadAllStoryboards(KIT);
  const copy = tmpDir('kit-caption-split-');
  fs.cpSync(path.join(KIT, 'template'), copy, { recursive: true });
  fs.writeFileSync(path.join(copy, 'engine', 'split-a.js'), '// skin\n');
  fs.writeFileSync(path.join(copy, 'engine', 'split-b.js'), '// layers\n');
  const problems = findTemplateViolations(copy, sbs);
  assert.ok(problems.some(p => p.startsWith('(a) chapter text "Skin layers"') && p.includes('all template files joined')), problems.join(' | '));
  assert.equal(problems.some(p => p.includes('split-a.js')), false, 'no single file has the phrase');
});

test('the Caption-text rule check catches planted violations (so a passing result means something)', () => {
  const sb = loadStoryboard(SB_FILE).data;
  const hits = code => findViolations(code, sb, 'planted');
  assert.ok(hits('let t = "Skin layers";').some(p => p.startsWith('(a) chapter text "Skin layers"')), 'chapter text');
  assert.ok(hits('label: No paint, NO dye. just PHYSICS').some(p => p.startsWith('(a) chapter text')), 'chapter text, other case and punctuation');
  assert.ok(hits('// what, IF. chameleons').some(p => p.startsWith('(b) caption run "what if chameleons"')), 'run of 3 caption words');
  assert.ok(hits('const D = 61.03;').some(p => p.startsWith('(c) duration literal "61.03"')), 'duration literal');
  assert.ok(hits('const D = 61.030;').some(p => p.startsWith('(c) duration literal')), 'duration literal with a trailing zero');
  assert.ok(hits('const D = 6.103e1;').some(p => p.startsWith('(c) duration literal "6.103e1"')), 'duration literal in exponent form');
  assert.ok(hits('const D = 61.03E0;').some(p => p.startsWith('(c) duration literal')), 'duration literal in exponent form, capital E');
  // Known limits (stated in kit/README.md): text joined into one word, and split declarations, are not caught.
  assert.deepEqual(hits('let w = "whatifchameleons";'), [], 'known limit: joined words are not caught');
  assert.deepEqual(hits('let a = "what if"; let b = "chameleons";'), [], 'known limit: a run split across statements is not caught');
  // Allowed: single ordinary words, and numbers that are part of a longer name.
  assert.deepEqual(hits('// physics, antenna, chameleon, social, temperature'), [], 'single caption words are allowed');
  assert.deepEqual(hits('const x161 = 1.5; const y61_03 = 2; const z = 161.03;'), [], 'longer numbers and names are not the literal');
});

test('a missing word field is reported with its exact position', () => {
  const d = clone(loadStoryboard(SB_FILE).data);
  delete d.words[3].start;
  const errs = validateStoryboard(d);
  assert.ok(errs.some(e => e.startsWith('words[3].start: missing')), errs.join(' | '));
});

test('other broken fields give clear messages', () => {
  const cases = [
    [d => delete d.meta.duration, 'meta.duration: missing'],
    [d => { d.meta.duration = '61'; }, 'meta.duration: wrong value "61"'],
    [d => delete d.captions.max_chars, 'captions.max_chars: missing'],
    [d => { d.words[5].end = 0.1; }, 'words[5]: end (0.1) is before start'],
    [d => { d.words[7].start = 1; }, 'words[7].start: 1 is earlier than the previous word'],
    [d => { d.chapters = []; }, 'chapters: wrong value [] (expected a non-empty list of chapters)'],
    [d => { d.schema_version = 2; }, 'schema_version: wrong value 2'],
    [d => { d.meta.audio = '../voice.mp3'; }, 'meta.audio: wrong value "../voice.mp3"'],
    [d => { d.captions.base_color = 'white'; }, 'captions.base_color: wrong value "white"'],
    [d => { d.chapters[2].text = ''; }, 'chapters[2].text: wrong value ""'],
  ];
  for (const [mutate, expected] of cases) {
    const d = clone(loadStoryboard(SB_FILE).data);
    mutate(d);
    const errs = validateStoryboard(d);
    assert.ok(errs.some(e => e.startsWith(expected)), `expected "${expected}" in: ${errs.join(' | ')}`);
  }
});

test('loading a broken file throws one readable error listing every problem', () => {
  const tmp = tmpDir('kit-sb-');
  const d = clone(loadStoryboard(SB_FILE).data);
  delete d.words[3].start;
  delete d.meta.fps;
  const file = path.join(tmp, 'broken.json');
  fs.writeFileSync(file, JSON.stringify(d));
  assert.throws(() => loadStoryboard(file), err => {
    assert.ok(err instanceof StoryboardError);
    assert.match(err.message, /2 problem\(s\)/);
    assert.match(err.message, /words\[3\]\.start: missing/);
    assert.match(err.message, /meta\.fps: missing/);
    return true;
  });
});

test('a missing file and a file that is not JSON give clear errors', () => {
  assert.throws(() => loadStoryboard(path.join(KIT, 'no-such-storyboard.json')), /Storyboard file not found/);
  const tmp = tmpDir('kit-sb-');
  const file = path.join(tmp, 'bad.json');
  fs.writeFileSync(file, '{ "words": [ ');
  assert.throws(() => loadStoryboard(file), /is not valid JSON/);
});

test('the five sets are required: A, S, L, T and P, each a number (one copy of the set positions)', () => {
  const sb = clone(loadStoryboard(SB_FILE).data);
  assert.deepEqual(sb.sets, { A: 0, S: 40, L: 80, T: 120, P: 160 }, 'the chameleon sets');
  delete sb.sets.T;
  assert.ok(validateStoryboard(sb).some(p => p === 'sets.T: missing (expected a number (the set\'s x position))'), 'a missing set is named');
  sb.sets = { A: 0, S: 40, L: 80, T: 120, P: 160, Z: 5 };
  assert.ok(validateStoryboard(sb).some(p => /^sets\.Z: unknown set/.test(p)), 'an unknown set name is refused');
  delete sb.sets;
  assert.ok(validateStoryboard(sb).some(p => /^sets: missing/.test(p)), 'no sets at all is refused');
});

test('a scene that names a set must name one of the five sets', () => {
  const sb = clone(loadStoryboard(SB_FILE).data);
  sb.scenes[0].set = 'Q';
  assert.ok(validateStoryboard(sb).some(p => /^scenes\[0\]\.set: wrong value "Q"/.test(p)), 'an unknown set is refused');
  delete sb.scenes[0].set;
  assert.deepEqual(validateStoryboard(sb), [], 'a scene with no set is valid');
});

test('the scenes list is optional, but when it is there each entry needs a type text', () => {
  const sb = clone(loadStoryboard(SB_FILE).data);
  assert.deepEqual(validateStoryboard(sb), [], 'the chameleon storyboard with its scenes list is valid');
  delete sb.scenes;
  assert.deepEqual(validateStoryboard(sb), [], 'no scenes list is valid too');
  sb.scenes = { type: 'prop_bust' };
  assert.ok(validateStoryboard(sb).some(p => /^scenes: wrong value/.test(p)), 'a scenes value that is not a list is refused');
  sb.scenes = [{ type: 'prop_bust' }, { window: {} }];
  assert.ok(validateStoryboard(sb).some(p => /^scenes\[1\]: missing|^scenes\[1\]: wrong value/.test(p)), 'an entry without a type is refused');
});

// "not checked" lines are notes that a section was skipped because of another problem; they are not problems of their own.
const problemsOnly = list => list.filter(p => !/: not checked, because /.test(p));

test('a non-positive duration is one problem: the word times are not compared with it, word by word', () => {
  const sb = clone(loadStoryboard(SB_FILE).data);
  sb.meta.duration = -5;
  const errs = problemsOnly(validateStoryboard(sb));
  assert.deepEqual(errs, ['meta.duration: wrong value -5 (expected a number above 0 (seconds))']);
});

test('an empty word list gives the words problem and no anchor problems in tracks, lights or camera', () => {
  const sb = clone(loadStoryboard(SB_FILE).data);
  sb.words = [];
  const errs = problemsOnly(validateStoryboard(sb));
  assert.deepEqual(errs, ['words: wrong value [] (expected a non-empty list of words)']);
});

// Each bad word gives exactly its own problem. The anchor checks (tracks, lights, camera) are skipped, and one note says so.
const WORD_STORY_CASES = [
  ['words[47].text = -1', d => { d.words[47].text = -1; }, 'words[47].text: wrong value -1 (expected a non-empty string)'],
  ['words[9].start = -1', d => { d.words[9].start = -1; }, 'words[9].start: wrong value -1 (expected a number of 0 or more (seconds))'],
  ['words[21].end = -1', d => { d.words[21].end = -1; }, 'words[21].end: wrong value -1 (expected a number of 0 or more (seconds))'],
  ['words[31].start = 9999', d => { d.words[31].start = 9999; }, 'words[31].start: 9999 is after the end of the video (61.03 s)'],
  ['words[3] = null', d => { d.words[3] = null; }, 'words[3]: wrong value null (expected an object with text, start and end)'],
  ['words[3] without start', d => { delete d.words[3].start; }, 'words[3].start: missing (expected a number of 0 or more (seconds))'],
];
for (const [name, mutate, expected] of WORD_STORY_CASES) {
  test(`a bad word (${name}) gives exactly one problem here, and one note that the anchor checks were skipped`, () => {
    const sb = clone(loadStoryboard(SB_FILE).data);
    mutate(sb);
    const all = validateStoryboard(sb);
    assert.deepEqual(problemsOnly(all), [expected], all.join(' | '));
    const notes = all.filter(p => /anchor-based checks: not checked/.test(p));
    assert.equal(notes.length, 1, 'one note for the anchor checks');
    assert.ok(all.every(p => !/Cannot read|TypeError/.test(p)), 'no raw JavaScript error');
  });
}

test('the sky-blue storyboard\'s caption words are exactly storyboards/sky-blue/words.json (entry for entry; no added space)', () => {
  const dir = path.join(KIT, 'storyboards', 'sky-blue');
  const sky = loadStoryboard(path.join(dir, 'storyboard.json')).data;
  assert.deepEqual(sky.words, JSON.parse(fs.readFileSync(path.join(dir, 'words.json'), 'utf8')));
});
