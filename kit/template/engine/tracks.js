// Engine: named number tracks. A track is a list of keys; value(name, t) gives the number at time t (seconds).
//
// Key:  {"at": <anchor>, "v": <number>, "ease": "smooth" | "linear" | "step"}   (ease is optional, default "smooth")
//   at    an anchor (see anchors.js): a word anchor or {"time": ...}
//   v     the number at that time
//   ease  how the value moves from the PREVIOUS key to this key:
//           "smooth"  eased in and out, the same curve as the page's kf() (the default)
//           "linear"  straight line
//           "step"    holds the previous value, then jumps to this key's value at this key's time
//         The first key's ease is not used (there is no previous key).
// Before the first key the value is held at the first key's value. After the last key it is held at the last value,
// unless the track has a "tail" (below).
// Tail (optional, JavaScript use only for now): {"kind": "cos", "base": b, "amp": a, "rate": r} gives, after the last key,
//   base + amp * cos((t - lastKeyTime) * rate). The chameleon's wavelength track uses it after 42.505 s.
// Keys must go strictly forward in time. Anything else throws a TrackError with the track name and key number.
//
// value(name, t) reads a track defined with define(name, keys, options). The result depends only on the name and t.
// Format: a plain script in the browser (window.KIT.tracks) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE ? factory(require('./math.js'), require('./anchors.js')) : factory(root.KIT.math, root.KIT.anchors);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.tracks = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors) {
  'use strict';

  class TrackError extends Error {}
  const EASES = ['smooth', 'linear', 'step'];
  const KEY_FIELDS = ['at', 'v', 'ease'];
  const registry = {};

  // Turns a list of keys into a track: resolves every anchor to seconds and checks every key.
  // options: { words: caption words (for word anchors), where: label for errors, tail: optional tail (see above) }
  function compile(name, keys, options = {}) {
    const where = options.where || `track "${name}"`;
    if (!Array.isArray(keys) || keys.length === 0) throw new TrackError(`${where}: needs a non-empty list of keys`);
    let prev = -Infinity;
    const out = keys.map((k, i) => {
      const at = `${where}, key ${i}`;
      if (k === null || typeof k !== 'object' || Array.isArray(k)) throw new TrackError(`${at}: a key must be an object such as {"at": {"time": 1}, "v": 0.5}`);
      for (const f of Object.keys(k)) {
        if (!KEY_FIELDS.includes(f)) throw new TrackError(`${at}: unknown field "${f}" (allowed: at, v, ease)`);
      }
      if (typeof k.v !== 'number' || !Number.isFinite(k.v)) throw new TrackError(`${at}: "v" must be a number`);
      const ease = k.ease === undefined ? 'smooth' : k.ease;
      if (!EASES.includes(ease)) throw new TrackError(`${at}: "ease" must be one of ${EASES.join(', ')} (you gave ${JSON.stringify(ease)})`);
      const t = anchors.resolve(k.at, options.words, at);
      if (!(t > prev)) throw new TrackError(`${at}: time ${t} is not after the key before it (${prev}); keys must go forward in time`);
      prev = t;
      return { t, v: k.v, ease };
    });
    let tail = null;
    if (options.tail !== undefined) {
      const tl = options.tail;
      const ok = tl !== null && typeof tl === 'object' && tl.kind === 'cos' &&
        ['base', 'amp', 'rate'].every(f => typeof tl[f] === 'number' && Number.isFinite(tl[f]));
      if (!ok) throw new TrackError(`${where}: "tail" must be {"kind": "cos", "base": number, "amp": number, "rate": number}`);
      tail = { kind: 'cos', base: tl.base, amp: tl.amp, rate: tl.rate };
    }
    return { name, keys: out, tail };
  }

  // The number at time t for one compiled track. Pure: no state is kept between calls.
  function evaluate(track, t) {
    const k = track.keys;
    if (t <= k[0].t) return k[0].v;
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i].t) {
        const a = k[i - 1], b = k[i];
        if (b.ease === 'linear') return M.lerp(a.v, b.v, M.lin(t, a.t, b.t));
        if (b.ease === 'step') return t < b.t ? a.v : b.v;
        return M.smoothPiece(t, a.t, a.v, b.t, b.v);
      }
    }
    const last = k[k.length - 1];
    if (track.tail) return track.tail.base + track.tail.amp * Math.cos((t - last.t) * track.tail.rate);
    return last.v;
  }

  // Compiles a track and stores it under its name. A name can be defined once.
  function define(name, keys, options = {}) {
    if (typeof name !== 'string' || name === '') throw new TrackError('a track needs a name (text)');
    if (Object.prototype.hasOwnProperty.call(registry, name)) throw new TrackError(`track "${name}" is already defined`);
    registry[name] = compile(name, keys, options);
    return registry[name];
  }

  // The number of track `name` at time t (seconds). Throws if no track has that name.
  function value(name, t) {
    if (!Object.prototype.hasOwnProperty.call(registry, name)) {
      throw new TrackError(`no track named "${name}" (defined: ${Object.keys(registry).join(', ') || 'none'})`);
    }
    return evaluate(registry[name], t);
  }

  // True if a track with that name has been defined (no error). Scene modules use it to check their track name when built.
  function has(name) {
    return Object.prototype.hasOwnProperty.call(registry, name);
  }

  return { compile, define, value, evaluate, has, TrackError, EASES };
});
