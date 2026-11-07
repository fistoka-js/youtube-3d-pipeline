// The scene modules (kit/template/scenes/*.js): the list of scene types the page knows, and the modules themselves.
// Used by tools/validate.cjs and tools/make-storyboard-schema.cjs, so both see the same types as the page.
// The page loads every file in template/scenes/ except chameleon_legacy.js, which is the chameleon video's own leftover code
// (its stars). It needs a browser ("window") when it is loaded, so Node cannot load it, and it is not a scene module.
'use strict';

const fs = require('fs');
const path = require('path');
const timeline = require('../template/engine/timeline.js');

const SCENE_DIR = path.resolve(__dirname, '..', 'template', 'scenes');
const NOT_SCENE_MODULES = ['chameleon_legacy.js'];

let cache = null;

// Every scene module, sorted by file name. A module has a type (text), a plan() and a JSON Schema ("schema").
function sceneModules() {
  if (cache === null) {
    cache = fs.readdirSync(SCENE_DIR)
      .filter(f => f.endsWith('.js') && !NOT_SCENE_MODULES.includes(f))
      .sort()
      .map(f => require(path.join(SCENE_DIR, f)))
      .filter(m => m && typeof m.type === 'string' && typeof m.plan === 'function' && m.schema && typeof m.schema === 'object');
  }
  return cache;
}

// The scene types as { type name: module }, in file order. Passed to timeline.planList as its "types", so the validator checks
// a file against the same list the page registers, without registering anything on the timeline (which the page does in the browser).
function typeMap() {
  const out = Object.create(null);   // a null-prototype registry, as timeline.types is (a type named "__proto__" stays an ordinary entry)
  for (const m of sceneModules()) out[m.type] = m;
  return out;
}

// The module for a type name, or null.
function moduleFor(type) {
  return sceneModules().find(m => m.type === type) || null;
}

module.exports = { sceneModules, typeMap, moduleFor, SCENE_DIR };
