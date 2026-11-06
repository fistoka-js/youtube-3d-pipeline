// Engine: timeline. Reads the storyboard's "scenes" list, builds each scene with its scene module, and shows or hides it at
// each frame. Pure: what is on screen at time t depends only on t (no state carried from one frame to the next).
//
// A scene entry in the storyboard (see kit/README.md, "Scene catalogue"):
//   {"type": "prop_bust",
//    "window": {"from": <anchor>, "to": <anchor>},     shown only when from < t < to (both are anchors, see anchors.js).
//                                                      Stage 2, group D: a window whose from anchor resolves to 0 is also shown at t = 0
//                                                      (the first frame), because no time is before 0 to start from.
//    "set": "T",                                       optional: the storyboard's set name; the group sits at sets.T along x
//    "params": { ... }                                 the scene module's own parameters (checked by the module)}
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
  const types = {};                                  // type name -> scene module (filled by register)
  const ENTRY_FIELDS = ['type', 'window', 'set', 'params'];

  // Adds a scene module. A type can be registered once.
  function register(mod) {
    if (mod === null || typeof mod !== 'object' || typeof mod.type !== 'string' || mod.type === '') {
      throw new TimelineError('a scene module needs a "type" (text)');
    }
    if (typeof mod.build !== 'function') throw new TimelineError(`scene module "${mod.type}" needs a build(params, ctx) function`);
    if (Object.prototype.hasOwnProperty.call(types, mod.type)) throw new TimelineError(`scene type "${mod.type}" is already registered`);
    types[mod.type] = mod;
    return mod;
  }

  // Turns the storyboard's scene list into built scenes. ctx: { THREE, scene (the three.js scene the groups are added to),
  // words, sprites, materials (an object the scenes share: a scene may publish a material for a later one, in list order),
  // shared (an object the scenes share in the same way, for values rather than materials), sets (the storyboard's set
  // positions, {A, S, L, T, P}: x in the world) }. Returns { update(t), dispose(), scenes: [{type, from, to}] }
  // where scenes lists the windows in list order.
  function build(list, ctx) {
    const sets = ctx.sets || {};
    const shared = ctx.shared || {};                   // one object for the whole list (see the header)
    if (!Array.isArray(list)) throw new TimelineError('"scenes" must be a list of scenes (leave it out for none)');
    const built = [];
    list.forEach((entry, i) => {
      const label = `scene "${entry && typeof entry.type === 'string' ? entry.type : '?'}" (scenes[${i}])`;
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) throw new TimelineError(`scenes[${i}]: a scene must be an object`);
      for (const k of Object.keys(entry)) {
        if (!ENTRY_FIELDS.includes(k)) throw new TimelineError(`${label}: unknown field "${k}" (allowed: ${ENTRY_FIELDS.join(', ')})`);
      }
      if (!Object.prototype.hasOwnProperty.call(types, entry.type)) {
        throw new TimelineError(`${label}: unknown scene type ${JSON.stringify(entry.type)} (known: ${Object.keys(types).join(', ') || 'none'})`);
      }
      const win = entry.window;
      if (win === null || typeof win !== 'object' || Array.isArray(win) || !('from' in win) || !('to' in win)) {
        throw new TimelineError(`${label}: "window" needs "from" and "to" anchors`);
      }
      const from = anchors.resolve(win.from, ctx.words, `${label} window.from`);
      const to = anchors.resolve(win.to, ctx.words, `${label} window.to`);
      if (!(from < to)) throw new TimelineError(`${label}: window.from (${from} s) must be before window.to (${to} s)`);
      const params = entry.params === undefined ? {} : entry.params;
      if (params === null || typeof params !== 'object' || Array.isArray(params)) throw new TimelineError(`${label}: "params" must be an object`);
      // The set's x position: a set name from the storyboard's "sets". Left out = the origin.
      let setX = null;
      if (entry.set !== undefined) {
        if (typeof entry.set !== 'string' || !Object.prototype.hasOwnProperty.call(sets, entry.set)) {
          throw new TimelineError(`${label}: "set" must name a set from the storyboard's "sets" (${Object.keys(sets).join(', ') || 'none defined'}), you gave ${JSON.stringify(entry.set)}`);
        }
        setX = sets[entry.set];
      }
      const made = types[entry.type].build(params, { THREE: ctx.THREE, words: ctx.words, label, sprites: ctx.sprites, materials: ctx.materials, shared });
      if (!made || typeof made.update !== 'function' || !made.group) throw new TimelineError(`${label}: build must return { group, update, dispose }`);
      if (setX !== null) made.group.position.set(setX, 0, 0);
      made.group.visible = false;
      ctx.scene.add(made.group);
      built.push({ type: entry.type, from, to, group: made.group, update: made.update, dispose: made.dispose });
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

  return { register, build, types, TimelineError };
});
