// Builds kit/schema/storyboard.schema.json: the JSON Schema of a whole storyboard file. Run it with:
//   node tools/make-storyboard-schema.cjs            (writes the file)
// Nothing in the schema is typed by hand except the top-level sections that have no module of their own (meta, captions,
// words, chapters, sets, schema_version, chapter_tags). Everything else is copied from the source of truth:
//   tracks, lights, camera        the "schema" of engine/tracks.js, engine/lights.js and engine/camera.js
//   scenes                        the "schema" of each scene module in template/scenes (one entry per type, under "$defs")
// A test (tests/validate.test.cjs) checks that the file equals what this script produces, so the file cannot drift.
// A copied schema keeps its own names under a prefix: its "$defs" entry "window" becomes "scene_prop_bust_window", for example.
'use strict';

const fs = require('fs');
const path = require('path');
const { sceneModules } = require('./scene-modules.cjs');
const cameraSchema = require('../template/engine/camera.js').schema;
const lightsSchema = require('../template/engine/lights.js').schema;
const tracksSchema = require('../template/engine/tracks.js').schema;

const OUT = path.resolve(__dirname, '..', 'schema', 'storyboard.schema.json');
const SET_NAMES = ['A', 'S', 'L', 'T', 'P'];
const COLOUR_TEXT = '^#[0-9a-fA-F]{6}$';

// Copies a schema's "$defs" under a prefix, and its root under the name prefix (in the root "$defs"). Every "$ref" inside
// the copy is renamed the same way, so nothing points at a name that is not there.
function embed(prefix, schema) {
  const rename = name => `${prefix}_${name}`;
  const rewrite = node => {
    if (Array.isArray(node)) return node.map(rewrite);
    if (node === null || typeof node !== 'object') return node;
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '$ref' && typeof v === 'string' && v.startsWith('#/$defs/')) out[k] = `#/$defs/${rename(v.slice('#/$defs/'.length))}`;
      else out[k] = rewrite(v);
    }
    return out;
  };
  const { $schema, $defs, ...root } = schema;
  const defs = {};
  for (const [name, d] of Object.entries($defs || {})) defs[rename(name)] = rewrite(d);
  defs[prefix] = rewrite(root);
  return defs;
}

// The shared anchor and window forms (the same as the module schemas use).
const SHARED_DEFS = {
  anchor: { oneOf: [{ $ref: '#/$defs/wordAnchor' }, { $ref: '#/$defs/timeAnchor' }] },
  wordAnchor: {
    type: 'object', required: ['word'], additionalProperties: false,
    properties: {
      word: { type: 'string', minLength: 1, description: 'a word or phrase of the narration (capitals and punctuation are ignored)' },
      occ: { type: 'integer', minimum: 1, description: 'which occurrence, counting from 1 (default 1)' },
      edge: { type: 'string', enum: ['start', 'end'], description: 'the start or the end of the word (default start)' },
      offset: { type: 'number', description: 'seconds added to the time (default 0)' },
    },
  },
  timeAnchor: {
    type: 'object', required: ['time'], additionalProperties: false,
    properties: { time: { type: 'number', minimum: 0, description: 'seconds' }, offset: { type: 'number', description: 'seconds added to the time (default 0)' } },
  },
  window: {
    type: 'object', required: ['from', 'to'], additionalProperties: false,
    properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } },
  },
};

// One entry of the "scenes" list: its type decides which params schema applies (a oneOf over the types).
function sceneBranch(mod) {
  return {
    type: 'object', required: ['type', 'window'], additionalProperties: false,
    description: `scene type ${mod.type}`,
    properties: {
      type: { type: 'string', enum: [mod.type] },
      window: { $ref: '#/$defs/window' },
      set: { type: 'string', enum: SET_NAMES, description: 'a name from "sets"' },
      params: { $ref: `#/$defs/scene_${mod.type}` },
      // Optional flags for tools/validate.cjs --strict. The page accepts them and ignores them for drawing.
      overlap: { type: 'boolean', description: 'optional: this scene may be shown at the same time as a scene listed before it (at most 4 s, at most 2 scenes at once); --strict only' },
      length_ok: { type: 'boolean', description: 'optional: this scene may be shorter than 1 s or longer than 20 s; --strict only' },
    },
  };
}

function buildStoryboardSchema() {
  const defs = { ...SHARED_DEFS };
  Object.assign(defs, embed('camera', cameraSchema), embed('lights', lightsSchema), embed('tracks', tracksSchema));
  const branches = sceneModules().map(mod => {
    Object.assign(defs, embed(`scene_${mod.type}`, mod.schema));
    return sceneBranch(mod);
  });
  const named = (props, required) => ({ type: 'object', required, additionalProperties: false, properties: props });
  const root = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Storyboard (whole file)',
    description: 'The whole storyboard.json. Generated by tools/make-storyboard-schema.cjs from the scene modules and the engine ' +
      'sections; do not edit by hand. Paths in error messages use dots for fields and [n] for list items, counting from 0.',
    type: 'object',
    additionalProperties: false,
    required: ['schema_version', 'meta', 'captions', 'words', 'chapters', 'sets', 'lights', 'camera'],
    properties: {
      schema_version: { type: 'integer', enum: [1] },
      chapter_tags: { type: 'boolean', description: 'shows the chapter tag line when true (left out = hidden)' },
      stars: { type: 'boolean', description: 'draws the 1,200 background stars when true (left out = drawn)' },
      meta: named({
        title: { type: 'string', minLength: 1 },
        audio: { type: 'string', minLength: 1, description: 'a plain file name in the storyboard folder' },
        duration: { type: 'number', exclusiveMinimum: 0, description: 'seconds' },
        fps: { type: 'integer', exclusiveMinimum: 0 },
        canvas: named({ width: { type: 'integer', exclusiveMinimum: 0 }, height: { type: 'integer', exclusiveMinimum: 0 } }, ['width', 'height']),
      }, ['title', 'audio', 'duration', 'fps', 'canvas']),
      captions: named({
        max_words: { type: 'integer', minimum: 1 },
        max_chars: { type: 'integer', minimum: 1 },
        comma_break_min_chars: { type: 'integer', minimum: 0 },
        active_scale: { type: 'number', exclusiveMinimum: 0 },
        gap_em: { type: 'number', minimum: 0 },
        bottom_percent: { type: 'number', minimum: 0, maximum: 100 },
        tag_top_percent: { type: 'number', minimum: 0, maximum: 100 },
        base_color: { type: 'string', pattern: COLOUR_TEXT, description: 'a colour like "#ffffff"' },
        active_color: { type: 'string', pattern: COLOUR_TEXT, description: 'a colour like "#ffe14d"' },
      }, ['max_words', 'max_chars', 'comma_break_min_chars', 'active_scale', 'gap_em', 'bottom_percent', 'tag_top_percent', 'base_color', 'active_color']),
      words: {
        type: 'array', minItems: 1, description: 'every caption word, in time order (the word anchors resolve against these)',
        items: named({ text: { type: 'string', minLength: 1 }, start: { type: 'number', minimum: 0 }, end: { type: 'number', minimum: 0 } }, ['text', 'start', 'end']),
      },
      chapters: {
        type: 'array', minItems: 1,
        items: named({ text: { type: 'string', minLength: 1 }, start: { type: 'number', minimum: 0 }, end: { type: 'number' },
          anchor_hint: { type: 'string', description: 'a note for the writer (not used by the page)' } }, ['text', 'start', 'end']),
      },
      sets: named(Object.fromEntries(SET_NAMES.map(n => [n, { type: 'number', description: `the x position of set ${n}` }])), SET_NAMES),
      tracks: { $ref: '#/$defs/tracks', description: 'optional number tracks (left out = none)' },
      lights: { $ref: '#/$defs/lights' },
      camera: { $ref: '#/$defs/camera' },
      scenes: {
        type: 'array', minItems: 1, description: 'optional scene list, in build order (left out = no scenes)',
        items: { oneOf: branches },
      },
    },
  };
  root.$defs = {};
  for (const k of Object.keys(defs).sort()) root.$defs[k] = defs[k];
  return root;
}

function serialise(obj) {
  return JSON.stringify(obj, null, 2) + '\n';
}

module.exports = { buildStoryboardSchema, serialise, OUT };

if (require.main === module) {
  fs.writeFileSync(OUT, serialise(buildStoryboardSchema()));
  process.stdout.write(`Wrote ${path.relative(process.cwd(), OUT)}\n`);
}
