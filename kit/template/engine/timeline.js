// Engine: timeline. Reads the storyboard's "scenes" list, builds each scene with its scene module, and shows or hides it at
// each frame. Pure: what is on screen at time t depends only on t (no state carried from one frame to the next).
//
// A scene entry in the storyboard (see kit/README.md, "Scene catalogue"):
//   {"type": "prop_bust",
//    "window": {"from": <anchor>, "to": <anchor>},     shown only when from < t < to (both are anchors, see anchors.js).
//                                                      Stage 2, group D: a window whose from anchor resolves to 0 is also shown at t = 0
//                                                      (the first frame), because no time is before 0 to start from.
//    "set": "T",                                       optional: the storyboard's set name; the group sits at sets.T along x
//    "params": { ... }                                 the scene module's own parameters (checked by the module)
//    "overlap": true, "length_ok": true                optional booleans for tools/validate.cjs --strict (the stage 2 overlap and
//                                                      length rules). The page accepts them (false too) and ignores them for drawing;
//                                                      any other value is refused with a path-named message.}
// The storyboard's "sets" (one object: A, S, L, T, P, each an x position) is given in ctx.sets.
// A scene module registers itself with register(module). A module has:
//   type    its name, the same as the storyboard "type"
//   schema  its JSON Schema for the params (kept beside the module for the docs and the tests)
//   build(params, ctx) -> { group, update(t, local), dispose() }
//      ctx: { THREE, words (the storyboard words), label (the scene's name for error messages), sprites (asset helpers),
//             materials (materials shared with the legacy scene, such as the antenna's metal), shared (values a scene publishes
//             for a later one, such as the lattice's spacing for light_rays) }
//      update(t, local): t is the time in seconds, local is the scene's progress from 0 (at window.from) to 1 (at window.to)
// Errors (an unknown type, a bad window, a bad anchor, an unknown set) throw a TimelineError or the anchor's own error. The
// message names the scene, for example: scene "prop_bust" (scenes[1]) window.from: ...
// Format: a plain script in the browser (window.KIT.timeline) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE ? factory(require('./math.js'), require('./anchors.js')) : factory(root.KIT.math, root.KIT.anchors);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.timeline = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors) {
  'use strict';

  class TimelineError extends Error {}
  // type name -> scene module (filled by register). A null-prototype object: a type named "__proto__" (or "toString") is an ordinary entry,
  // not a change to the object's prototype or a lookup of an inherited property.
  const types = Object.create(null);
  const ENTRY_FIELDS = ['type', 'window', 'set', 'params'];
  // Optional flags for the strict checks (tools/validate.cjs --strict). Accepted here and ignored for drawing. Kept apart from
  // ENTRY_FIELDS so the unknown-field message (which lists ENTRY_FIELDS) is the same text as before.
  const FLAG_FIELDS = ['overlap', 'length_ok'];
  // The number of single-character edits between two texts (used only to suggest a flag name for a near miss, such as "overlp").
  function editDistance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // Adds a scene module. A type can be registered once.
  function register(mod) {
    if (mod === null || typeof mod !== 'object' || typeof mod.type !== 'string' || mod.type === '') {
      throw new TimelineError('a scene module needs a "type" (text)');
    }
    if (typeof mod.build !== 'function') throw new TimelineError(`scene module "${mod.type}" needs a build(params, ctx) function`);
    if (M.ownName(types, mod.type)) throw new TimelineError(`scene type "${mod.type}" is already registered`);
    types[mod.type] = mod;
    return mod;
  }

  // Checks every entry of the scenes list without building anything. Every entry is checked, so one call finds every problem
  // (the page's build stops at the first). ctx: { words, sets }. Returns { entries, errors }:
  //   ctx.types   optional: the scene types to accept, as { type name: module } (default: the types registered on this page).
  //               tools/validate.cjs passes its own list, so checking a file does not register anything on the timeline.
  //   entries[i]  what build needs for entry i: { label, type, from, to, setX, params } (only the entries with no error are complete)
  //   errors      every problem in list order: { index, label, field, message, error }. field is the path inside the entry: "" for
  //               the entry itself, otherwise the field's name ("type", "window.from", "set", "params", or an unknown field's name).
  //               label is the entry's name for messages (for example 'scene "lattice" (scenes[0])'). message is the text build()
  //               throws, and error is the object build() throws (an AnchorError for an anchor).
  // Used by build() below and by tools/validate.cjs, so the two cannot disagree.
  function planList(list, ctx) {
    const sets = ctx.sets || {};
    const registry = ctx.types || types;
    const entries = [], errors = [];
    if (!Array.isArray(list)) {
      const message = '"scenes" must be a list of scenes (leave it out for none)';
      errors.push({ index: undefined, field: '', message, error: new TimelineError(message) });
      return { entries, errors };
    }
    list.forEach((entry, i) => {
      const label = `scene "${entry && typeof entry.type === 'string' ? entry.type : '?'}" (scenes[${i}])`;
      const fail = (field, message, error) => errors.push({ index: i, field, message, label, error: error || new TimelineError(message) });
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
        fail('', `scenes[${i}]: a scene must be an object`);
        return;
      }
      for (const k of Object.keys(entry)) {
        if (FLAG_FIELDS.includes(k)) {
          if (typeof entry[k] !== 'boolean') fail(k, `${label}: "${k}" must be true or false (you gave ${M.describeValue(entry[k])})`);
        } else if (!ENTRY_FIELDS.includes(k)) {
          // A near miss of a flag name gets a hint. Any other unknown field gets the same message as before (the broken fixtures check it).
          const near = FLAG_FIELDS.find(f => editDistance(k, f) <= 2);
          const hint = near ? `. Did you mean "${near}"? (it is a flag: true or false)` : '';
          fail(k, `${label}: unknown field "${k}" (allowed: ${ENTRY_FIELDS.join(', ')})${hint}`);
        }
      }
      const known = Object.keys(registry).join(', ') || 'none';
      if (entry.type === undefined) {
        fail('type', `${label}: missing "type" (every scene needs a "type" text; the scene types the page knows are: ${known})`);
      } else if (!M.ownName(registry, entry.type)) {
        fail('type', `${label}: unknown scene type ${M.describeValue(entry.type)} (known: ${known})`);
      }
      // An anchor that does not resolve: the anchor's own error (its text names the label and the field).
      const resolveAt = (anchor, field) => {
        try { return anchors.resolve(anchor, ctx.words, `${label} ${field}`); } catch (e) { fail(field, String(e.message), e); return null; }
      };
      let from = null, to = null;
      const win = entry.window;
      if (win === null || typeof win !== 'object' || Array.isArray(win) || !('from' in win) || !('to' in win)) {
        fail('window', `${label}: "window" needs "from" and "to" anchors`);
      } else {
        from = resolveAt(win.from, 'window.from');
        to = resolveAt(win.to, 'window.to');
        if (from !== null && to !== null && !(from < to)) {
          fail('window.from', `${label}: window.from (${from} s) must be before window.to (${to} s)`);
        }
      }
      const params = entry.params === undefined ? {} : entry.params;
      const paramsOk = !(params === null || typeof params !== 'object' || Array.isArray(params));
      if (!paramsOk) fail('params', `${label}: "params" must be an object`);
      // The set's x position: a set name from the storyboard's "sets". Left out = the origin.
      let setX = null;
      if (entry.set !== undefined) {
        if (typeof entry.set !== 'string' || !M.ownName(sets, entry.set)) {
          fail('set', `${label}: "set" must name a set from the storyboard's "sets" (${Object.keys(sets).join(', ') || 'none defined'}), you gave ${M.describeValue(entry.set)}`);
        } else {
          setX = sets[entry.set];
        }
      }
      entries[i] = { label, type: entry.type, from, to, setX, params: paramsOk ? params : null };
    });
    return { entries, errors };
  }

  // Turns the storyboard's scene list into built scenes. ctx: { THREE, scene (the three.js scene the groups are added to),
  // words, sprites, materials (an object the scenes share: a scene may publish a material for a later one, in list order),
  // shared (an object the scenes share in the same way, for values rather than materials), sets (the storyboard's set
  // positions, {A, S, L, T, P}: x in the world) }. Returns { update(t), dispose(), scenes: [{type, from, to}] }
  // where scenes lists the windows in list order. The checks are planList() above; the first problem is thrown.
  function build(list, ctx) {
    const shared = ctx.shared || {};                   // one object for the whole list (see the header)
    const checked = planList(list, ctx);
    if (checked.errors.length) throw checked.errors[0].error;
    const built = [];
    checked.entries.forEach(e => {
      const made = types[e.type].build(e.params, { THREE: ctx.THREE, words: ctx.words, label: e.label, sprites: ctx.sprites, materials: ctx.materials, shared });
      if (!made || typeof made.update !== 'function' || !made.group) throw new TimelineError(`${e.label}: build must return { group, update, dispose }`);
      if (e.setX !== null) made.group.position.set(e.setX, 0, 0);
      made.group.visible = false;
      ctx.scene.add(made.group);
      built.push({ type: e.type, from: e.from, to: e.to, group: made.group, update: made.update, dispose: made.dispose });
    });

    return {
      // Shows or hides each scene for time t, and updates the visible ones. local is 0 at window.from and 1 at window.to.
      update(t) {
        for (const b of built) {
          // A window whose from anchor resolves to 0 is shown from the first frame (t = 0 itself); any other window starts strictly after from.
          const on = (t > b.from || (b.from === 0 && t >= 0)) && t < b.to;
          b.group.visible = on;
          if (on) b.update(t, M.lin(t, b.from, b.to));
        }
      },
      dispose() { for (const b of built) if (typeof b.dispose === 'function') b.dispose(); },
      scenes: built.map(b => ({ type: b.type, from: b.from, to: b.to })),
    };
  }

  return { register, build, planList, types, TimelineError };
});
