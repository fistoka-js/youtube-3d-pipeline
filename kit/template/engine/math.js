// Engine: math helpers (clamp, easing, eased keyframes). Moved unchanged from the page's "math helpers" block.
// Format: a plain script. In the browser it sets window.KIT.math. In Node (the tests) it is module.exports.
// See kit/README.md, "How the page is put together".
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.math = api; }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sstep = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => sstep((t - a) / (b - a));      // eased 0..1 between a and b
  const lin = (t, a, b) => clamp((t - a) / (b - a));      // straight 0..1 between a and b

  // One eased piece between the keys (t0, v0) and (t1, v1). The page's kf() and the tracks module both use this,
  // so their numbers are the same bit for bit.
  const smoothPiece = (t, t0, v0, t1, v1) => lerp(v0, v1, sstep((t - t0) / (t1 - t0)));

  // Eased keyframes [[t, v], ...]: held before the first key, held after the last, eased in between.
  function kf(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
        return smoothPiece(t, t0, v0, t1, v1);
      }
    }
    return keys[keys.length - 1][1];
  }

  // Deterministic pseudo-random value in 0..1 for a number n (no state, same n gives same value).
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // The "pop" curve for icons and props: eases 0..1 with a small overshoot (28%) in the middle of the rise. Moved unchanged
  // from the chameleon scene (stage 2, group A), so the scene and the prop_bust module share one copy.
  const popE = u => { u = sstep(u); return u * (1 + .28 * Math.sin(u * Math.PI)); };

  // A short text of ANY value, for an error message. It never throws, whatever it is given (a BigInt, a symbol, a function, an
  // object that JSON cannot write, a circular object, an object whose toJSON throws): JSON.stringify throws on a BigInt and gives
  // undefined for a symbol or a function, so those are named here instead. Numbers as themselves (Infinity and NaN by name), null
  // and undefined by name, text, lists and objects as JSON (cut to SHOWN_MAX characters), a BigInt as "the big integer 1n", a
  // symbol as "a symbol", a function as "a function", anything JSON cannot write as "a value that cannot be written as JSON".
  const SHOWN_MAX = 120;
  function describeValue(v) {
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    switch (typeof v) {
      case 'number': case 'boolean': return String(v);
      case 'bigint': return `the big integer ${v}n`;
      case 'symbol': return 'a symbol';
      case 'function': return 'a function';
      case 'string': case 'object': {
        let s;
        try { s = JSON.stringify(v); } catch (e) { return 'a value that cannot be written as JSON'; }
        if (s === undefined) return 'a value that cannot be written as JSON';
        if (s.length <= SHOWN_MAX) return s;
        // Cut on a code-point boundary: if the last kept unit is a high surrogate, its low surrogate would be lost, so it goes too.
        let cut = SHOWN_MAX;
        const last = s.charCodeAt(cut - 1);
        if (last >= 0xD800 && last <= 0xDBFF) cut -= 1;
        return `${s.slice(0, cut)}...`;
      }
      default: return String(v);
    }
  }

  // Whether obj has its own property called `key`, for a name that came from outside (a storyboard, a caller). Only text is looked up:
  // a name that is not text (a BigInt, a symbol, an object, a null-prototype object, a list) is simply not there, and it never throws
  // (Object.prototype.hasOwnProperty.call turns a null-prototype object into a key, which throws a TypeError).
  function ownName(obj, key) {
    return typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key);
  }

  return { clamp, sstep, lerp, seg, lin, smoothPiece, kf, hash, popE, describeValue, ownName };
});
