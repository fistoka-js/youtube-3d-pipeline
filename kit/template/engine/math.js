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

  return { clamp, sstep, lerp, seg, lin, smoothPiece, kf, hash, popE };
});
