// Engine: colours. Holds the wavelength colour rule (by_wavelength) and reads colours written as text or numbers.
//  - wlHue(s): the hue for a wavelength number s (0 = short, blue; 1 = long, red). Same table and numbers as before.
//  - wlColor(s, c): sets the THREE.Color c to that hue (saturation .95, lightness .47, the page's values).
//  - parseColor(x): a colour written as "#4faa4a", "#4fa", a common colour name such as "red" (any capitals), or a whole
//    number such as 0x4faa4a. Returns the number.
//  - hexString(n): the number back as "#rrggbb".
//  - NAMED: the table of colour names and their numbers (the values are my choice; see kit/README.md).
//  - makePalette(name, colorList): a named, ordered, frozen list of colours. Every entry goes through parseColor when the
//    palette is made, so a bad entry is refused at once, with the palette name and the entry number in the message.
//    palette.at(i) gives the colour at index i; the index wraps (5 with 3 colours gives entry 2, -1 gives the last).
//  - buildPalettes(obj): turns a plain object {name: [colours]} (the shape a storyboard will use later) into a frozen
//    object of palettes, keyed by name. No palette content is written in this file: examples live in the tests.
// Format: a plain script in the browser (window.KIT.colors) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = factory(NODE ? require('./math.js') : root.KIT.math);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.colors = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';

  class ColorError extends Error {}

  // [wavelength s, hue]: s=0 short (blue) ... s=1 long (red). Moved unchanged from the page's WL table.
  const WL = [[0, .62], [.3, .38], [.55, .15], [.78, .07], [1, 0]];

  function wlHue(s) {
    s = M.clamp(s);
    let h = 0;
    for (let i = 1; i < WL.length; i++) {
      if (s <= WL[i][0]) { const [a, ha] = WL[i - 1], [b, hb] = WL[i]; h = M.lerp(ha, hb, (s - a) / (b - a)); break; }
    }
    return h;
  }

  // c is any object with setHSL(h, s, l), such as a THREE.Color. Returns c.
  function wlColor(s, c) {
    return c.setHSL(wlHue(s), .95, .47);
  }

  // Named colours. The numbers are the common web (CSS) values for these names, chosen by me (not from the reference page).
  // Keys are lower case; parseColor matches a name in any capitals.
  const NAMED = Object.freeze({
    black: 0x000000, white: 0xffffff, red: 0xff0000, green: 0x008000, blue: 0x0000ff,
    yellow: 0xffff00, orange: 0xffa500, purple: 0x800080, cyan: 0x00ffff, magenta: 0xff00ff,
    pink: 0xffc0cb, brown: 0xa52a2a, grey: 0x808080, gray: 0x808080,
  });

  function parseColor(x) {
    if (typeof x === 'number') {
      // -0 is a whole number too; it is returned as plain 0 (the two differ in JavaScript, Object.is tells them apart).
      if (Number.isInteger(x) && x >= 0 && x <= 0xffffff) return x === 0 ? 0 : x;
      throw new ColorError(`a colour number must be a whole number from 0 to 0xffffff (you gave ${x})`);
    }
    if (typeof x === 'string') {
      const six = /^#([0-9a-fA-F]{6})$/.exec(x);
      if (six) return parseInt(six[1], 16);
      const three = /^#([0-9a-fA-F]{3})$/.exec(x);
      if (three) return parseInt(three[1].split('').map(c => c + c).join(''), 16);
      const name = x.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(NAMED, name)) return NAMED[name];
    }
    throw new ColorError(`a colour must be "#rrggbb" or "#rgb" text, a whole number such as 0x4faa4a, or one of these names: ` +
      `${Object.keys(NAMED).join(', ')} (you gave ${JSON.stringify(x)})`);
  }

  // A colour that the storyboard schemas say must be text: a number (such as 0x4faa4a) is refused with a plain message, then the
  // text is read by parseColor. Scene modules use this for their colour fields. parseColor itself still takes numbers (palettes).
  function parseTextColor(x) {
    const want = 'a colour must be written as text such as "#4faa4a" or "red"';
    if (typeof x === 'number') throw new ColorError(`${want}, not as a number (you gave ${describeKind(x)})`);
    if (typeof x !== 'string') throw new ColorError(`${want} (you gave ${describeKind(x)})`);
    return parseColor(x);
  }

  function hexString(n) {
    return '#' + n.toString(16).padStart(6, '0');
  }

  // Short text of any value for an error message, for example "teal" in quotes or 1.5 or [1, 2].
  function show(x) {
    if (typeof x === 'number' || typeof x === 'bigint' || typeof x === 'symbol' || typeof x === 'undefined') return String(x);
    try {
      const s = JSON.stringify(x);
      return s === undefined ? String(x) : s;
    } catch (err) {
      return String(x);
    }
  }

  // Says what a value was, for an error message: a number as "the number 5", null and undefined by name, other kinds by type
  // name and value (for example "a list [1, 2]" or "an object {"hex":1}").
  function describeKind(x) {
    if (typeof x === 'number') return `the number ${x}`;
    if (typeof x === 'boolean') return `the boolean ${x}`;
    if (x === null) return 'null';
    if (typeof x === 'undefined') return 'undefined';
    if (Array.isArray(x)) return `a list ${show(x)}`;
    if (typeof x === 'object') return `an object ${show(x)}`;
    if (typeof x === 'function') return 'a function';
    return `a ${typeof x} ${show(x)}`;
  }

  // A palette: a name and an ordered, non-empty list of colour numbers. at(i) wraps around, so any whole number works.
  function makePalette(name, colorList) {
    if (typeof name !== 'string' || name === '') {
      throw new ColorError(`a palette needs a name (text, not empty); you gave ${show(name)}`);
    }
    if (!Array.isArray(colorList)) {
      throw new ColorError(`palette "${name}": the colours must be a list such as ["#ff0000", "blue"] (you gave ${show(colorList)})`);
    }
    if (colorList.length === 0) {
      throw new ColorError(`palette "${name}": the list of colours is empty; a palette needs at least one colour`);
    }
    const colors = Array.from(colorList, (x, i) => {
      try {
        return parseColor(x);
      } catch (err) {
        throw new ColorError(`palette "${name}", entry ${i + 1}: ${err.message}`);
      }
    });
    const n = colors.length;
    const at = i => {
      if (!Number.isInteger(i)) {
        throw new ColorError(`palette "${name}": the index must be a whole number such as 0, 2 or -1 (you gave ${show(i)})`);
      }
      return colors[((i % n) + n) % n];
    };
    return Object.freeze({ name, size: n, colors: Object.freeze(colors.slice()), at });
  }

  // A plain object {name: [colours]} becomes a frozen object of palettes. Any bad palette stops the whole build.
  function buildPalettes(spec) {
    if (spec === null || typeof spec !== 'object' || Array.isArray(spec)) {
      throw new ColorError(`palettes must be a plain object such as {"warm": ["#ff0000", "orange"]} (you gave ${show(spec)})`);
    }
    const out = Object.create(null);
    for (const name of Object.keys(spec)) out[name] = makePalette(name, spec[name]);
    return Object.freeze(out);
  }

  return { WL, wlHue, wlColor, parseColor, parseTextColor, describeKind, hexString, NAMED, ColorError, makePalette, buildPalettes };
});
