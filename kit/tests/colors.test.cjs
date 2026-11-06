// Colours (kit/template/engine/colors.js). The wavelength colour numbers are compared with the reference page's own
// wlColor() function (render_test/index.html), built from its text. The colour object here only records what it is given;
// the real THREE.Color conversion runs in the browser (the regression runs check the picture).
// No browser needed. Run with: node --test tests/   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const C = require('../template/engine/colors.js');

const KIT = path.resolve(__dirname, '..');
const REF = path.resolve(KIT, '..', 'render_test', 'index.html');
const refSrc = fs.readFileSync(REF, 'utf8');
function refBlock(re) {
  const m = refSrc.match(re);
  assert.ok(m, `reference block not found: ${re}`);
  return m[0];
}
// Stands in for THREE.Color: setHSL records its three numbers and returns the object, as THREE.Color does.
class Recorder {
  setHSL(h, s, l) { this.h = h; this.s = s; this.l = l; return this; }
}

// The reference's WL table, clamp, lerp and wlColor, exactly as the reference page writes them.
const refWlColor = new Function('THREE', [
  refBlock(/^const clamp = .*$/m), refBlock(/^const lerp = .*$/m), refBlock(/^const WL = .*$/m),
  refBlock(/function wlColor\(s, c = new THREE\.Color\(\)\) \{[\s\S]*?\n\}/),
  'return wlColor;',
].join('\n'))({ Color: function () { return new Recorder(); } });

test('wlHue equals the reference hue at many wavelength numbers, including the ends and outside 0..1', () => {
  const samples = [-0.5, -0.0001, 0, 0.0001, 0.1, 0.2, 0.3, 0.3001, 0.45, 0.55, 0.6, 0.7, 0.78, 0.9, 0.99, 1, 1.0001, 1.5];
  for (let s = 0; s <= 1; s += 0.0037) samples.push(s);
  for (const s of samples) {
    const ref = new Recorder();
    refWlColor(s, ref);
    assert.equal(C.wlHue(s), ref.h, `hue at s=${s}`);
  }
});

test('wlColor sets hue from the table, saturation .95 and lightness .47, and returns the colour it was given', () => {
  for (const s of [0, 0.25, 0.5, 0.75, 1]) {
    const mine = new Recorder(), ref = new Recorder();
    assert.equal(C.wlColor(s, mine), mine, 'returns the same object');
    refWlColor(s, ref);
    assert.deepEqual([mine.h, mine.s, mine.l], [ref.h, ref.s, ref.l], `s=${s}`);
  }
});

test('a few hand-checked hues from the table (the numbers are written out here on purpose)', () => {
  assert.equal(C.wlHue(0), 0.62, 'blue end');
  assert.equal(C.wlHue(1), 0, 'red end');
  assert.equal(C.wlHue(0.3), 0.38);
  assert.equal(C.wlHue(0.55), 0.15);
  assert.equal(C.wlHue(0.78), 0.07);
  assert.ok(Math.abs(C.wlHue(0.5) - 0.196) < 1e-12, `midway between 0.3 and 0.55: ${C.wlHue(0.5)}`);
});

test('the wavelength colour rule is the same table the reference uses', () => {
  assert.deepEqual(C.WL, [[0, 0.62], [0.3, 0.38], [0.55, 0.15], [0.78, 0.07], [1, 0]]);
  assert.match(refSrc, /const WL = \[\[0, \.62\], \[\.3, \.38\], \[\.55, \.15\], \[\.78, \.07\], \[1, 0\]\];/);
});

test('parseColor reads "#rrggbb" text, "#rgb" text, and whole numbers such as 0x4faa4a', () => {
  assert.equal(C.parseColor('#4faa4a'), 0x4faa4a);
  assert.equal(C.parseColor('#4FAA4A'), 0x4faa4a, 'capitals are fine');
  assert.equal(C.parseColor('#fff'), 0xffffff);
  assert.equal(C.parseColor('#abc'), 0xaabbcc);
  assert.equal(C.parseColor('#000000'), 0);
  assert.equal(C.parseColor(0x4faa4a), 0x4faa4a);
  assert.equal(C.parseColor(0), 0);
  assert.equal(C.parseColor(0xffffff), 0xffffff);
});

test('parseColor turns -0 into plain +0 (checked with Object.is, because -0 and 0 are different in JavaScript)', () => {
  assert.ok(Object.is(C.parseColor(-0), 0), 'the result is +0');
  assert.ok(Object.is(C.parseColor(0), 0), 'plain 0 is still +0');
  assert.equal(C.hexString(C.parseColor(-0)), '#000000');
});

test('parseColor refuses anything else with a clear message', () => {
  const bad = ['#12345', '#1234567', '4faa4a', '#gggggg', '', ' #4faa4a', ' red', 'red ', 'reds', 'dark red', '#red', 0x1000000, -1, 1.5, NaN, null, undefined, [0x4faa4a], { hex: 1 }];
  for (const x of bad) {
    assert.throws(() => C.parseColor(x), err => {
      assert.ok(err instanceof C.ColorError, `not a ColorError for ${String(x)}`);
      assert.match(err.message, /a colour (must be|number must be)/);
      return true;
    }, String(x));
  }
});

// The names and their numbers, written out here on purpose (so a change to the table shows up in this test).
const NAME_VALUES = {
  black: 0x000000, white: 0xffffff, red: 0xff0000, green: 0x008000, blue: 0x0000ff,
  yellow: 0xffff00, orange: 0xffa500, purple: 0x800080, cyan: 0x00ffff, magenta: 0xff00ff,
  pink: 0xffc0cb, brown: 0xa52a2a, grey: 0x808080, gray: 0x808080,
};

test('parseColor reads each named colour (the table has exactly these names and numbers)', () => {
  assert.deepEqual(C.NAMED, NAME_VALUES);
  assert.ok(Object.isFrozen(C.NAMED), 'the table cannot be changed by a caller');
  for (const [name, n] of Object.entries(NAME_VALUES)) assert.equal(C.parseColor(name), n, name);
});

test('colour names match in any capitals', () => {
  for (const [name, n] of Object.entries(NAME_VALUES)) {
    assert.equal(C.parseColor(name.toUpperCase()), n, name.toUpperCase());
    assert.equal(C.parseColor(name[0].toUpperCase() + name.slice(1)), n, name);
    assert.equal(C.parseColor(name.split('').map((ch, i) => (i % 2 ? ch.toUpperCase() : ch)).join('')), n, 'mixed');
  }
});

test('an unknown colour name throws a clear error that lists the accepted forms', () => {
  assert.throws(() => C.parseColor('teal'), err => {
    assert.ok(err instanceof C.ColorError, 'a ColorError');
    assert.match(err.message, /^a colour must be "#rrggbb" or "#rgb" text, a whole number such as 0x4faa4a, or one of these names: /);
    for (const name of Object.keys(NAME_VALUES)) assert.ok(err.message.includes(name), `lists ${name}`);
    assert.match(err.message, /\(you gave "teal"\)$/);
    return true;
  });
});

test('words that are only object properties (not colour names) are refused', () => {
  for (const x of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    assert.throws(() => C.parseColor(x), C.ColorError, x);
  }
});

test('parseTextColor reads text, and says for each other kind of value what it was given', () => {
  assert.equal(C.parseTextColor('#4faa4a'), 0x4faa4a, 'text is read as before');
  assert.equal(C.parseTextColor('red'), 0xff0000);
  const want = 'a colour must be written as text such as "#4faa4a" or "red"';
  const cases = [
    [16777215, /^(.*), not as a number \(you gave the number 16777215\)$/],
    [0x4faa4a, new RegExp(`, not as a number \\(you gave the number ${0x4faa4a}\\)$`)],
    [NaN, /, not as a number \(you gave the number NaN\)$/],
    [null, /\(you gave null\)$/],
    [undefined, /\(you gave undefined\)$/],
    [true, /\(you gave the boolean true\)$/],
    [[], /\(you gave a list \[\]\)$/],
    [{}, /\(you gave an object \{\}\)$/],
  ];
  for (const [x, re] of cases) {
    assert.throws(() => C.parseTextColor(x), err => {
      assert.ok(err instanceof C.ColorError, `ColorError for ${String(x)}`);
      assert.ok(err.message.startsWith(want), err.message);
      if (typeof x !== 'number') assert.doesNotMatch(err.message, /not as a number/, `no "not as a number" for ${String(x)}`);
      assert.match(err.message, re, String(x));
      return true;
    }, String(x));
  }
});

test('parseTextColor refuses a number with the number named, and no other kind as a number', () => {
  assert.throws(() => C.parseTextColor(0x4faa4a), err => {
    assert.equal(err.message, `a colour must be written as text such as "#4faa4a" or "red", not as a number (you gave the number ${0x4faa4a})`);
    return true;
  });
  assert.throws(() => C.parseTextColor(null), err => {
    assert.equal(err.message, 'a colour must be written as text such as "#4faa4a" or "red" (you gave null)');
    return true;
  });
});

test('the wavelength colours are unchanged (pinned numbers: hue, saturation, lightness)', () => {
  const pinned = [[0, 0.62], [0.3, 0.38], [1, 0]];
  for (const [s, h] of pinned) {
    const c = C.wlColor(s, new Recorder());
    assert.equal(c.h, h, `hue at s=${s}`);
    assert.equal(c.s, 0.95, `saturation at s=${s}`);
    assert.equal(c.l, 0.47, `lightness at s=${s}`);
  }
  const mid = C.wlColor(0.5, new Recorder());
  assert.ok(Math.abs(mid.h - 0.196) < 1e-12, `hue at s=0.5: ${mid.h}`);
  assert.deepEqual([mid.s, mid.l], [0.95, 0.47]);
});

test('hexString writes a number back as "#rrggbb" (and parseColor reads it again)', () => {
  assert.equal(C.hexString(0x4faa4a), '#4faa4a');
  assert.equal(C.hexString(0), '#000000');
  assert.equal(C.hexString(0x0b1a14), '#0b1a14');
  for (const n of [0, 1, 0x123456, 0xabcdef, 0xffffff]) assert.equal(C.parseColor(C.hexString(n)), n);
});

// Palettes. The two example palettes below are test data only: the engine holds no palette content, and storyboards
// do not carry palettes until a later group.
const SUNSET = ['#ff4500', 'yellow', 0x8b0000];
const OCEAN = ['#0b1a14', 'cyan', '#1e90ff', 0x4faa4a];

test('makePalette keeps the name, the size and the colour numbers in order', () => {
  const p = C.makePalette('sunset', SUNSET);
  assert.equal(p.name, 'sunset');
  assert.equal(p.size, 3);
  assert.deepEqual(p.colors, [0xff4500, 0xffff00, 0x8b0000]);
  assert.equal(p.at(0), 0xff4500);
  assert.equal(p.at(1), 0xffff00);
  assert.equal(p.at(2), 0x8b0000);
});

test('makePalette gives a frozen palette and a frozen colour list, and keeps its own copy of the input', () => {
  const input = ['#ff4500', 'yellow', 0x8b0000];
  const p = C.makePalette('sunset', input);
  assert.ok(Object.isFrozen(p));
  assert.ok(Object.isFrozen(p.colors));
  assert.throws(() => p.colors.push(1), TypeError);
  input.push('red');
  assert.equal(p.size, 3, 'a change to the input list later does not change the made palette');
  assert.equal(C.makePalette('again', input).size, 4);
});

test('at() wraps around: indexes past the end start again at 0', () => {
  const p = C.makePalette('ocean', OCEAN);
  assert.equal(p.size, 4);
  assert.equal(p.at(4), p.at(0));
  assert.equal(p.at(5), p.at(1));
  assert.equal(p.at(8), p.at(0));
  assert.equal(p.at(13), p.at(1));
  assert.equal(p.at(1000001), p.at(1), '1000001 = 4 x 250000 + 1');
});

test('at() wraps around for negative indexes too: -1 is the last colour, -4 the first', () => {
  const p = C.makePalette('ocean', OCEAN);
  assert.equal(p.at(-1), p.at(3));
  assert.equal(p.at(-2), p.at(2));
  assert.equal(p.at(-4), p.at(0));
  assert.equal(p.at(-5), p.at(3));
  assert.equal(p.at(-9), p.at(3));
  assert.equal(p.at(-1000001), p.at(3), '-1000001 is 1 below -1000000 = -4 x 250000');
});

test('a one-colour palette gives that colour for every index, including negative ones', () => {
  const p = C.makePalette('solo', ['grey']);
  assert.equal(p.size, 1);
  for (const i of [0, 1, 2, 7, -1, -3, 100]) assert.equal(p.at(i), 0x808080, `index ${i}`);
});

test('a palette keeps each colour as the number it was made from (names and short forms are converted once)', () => {
  const p = C.makePalette('mixed', ['#fff', 'Red', 0x4faa4a]);
  assert.deepEqual(p.colors, [0xffffff, 0xff0000, 0x4faa4a]);
});

test('a palette entry of -0 is stored and returned as plain +0 (at() too, with wrap-around)', () => {
  const p = C.makePalette('neg', [-0, '#000000']);
  assert.ok(Object.is(p.colors[0], 0), 'the stored entry is +0');
  assert.ok(Object.is(p.at(0), 0), 'at(0) is +0');
  assert.ok(Object.is(p.at(-2), 0), 'at(-2) wraps to entry 0, which is +0');
  assert.ok(Object.is(p.at(2), 0), 'at(2) wraps to entry 0, which is +0');
});

test('a bad entry is refused when the palette is made, and the message names the palette and the entry', () => {
  assert.throws(() => C.makePalette('sunset', ['#ff4500', 'yellow', 'teal']), err => {
    assert.ok(err instanceof C.ColorError, 'a ColorError');
    assert.match(err.message, /^palette "sunset", entry 3: a colour must be /);
    assert.match(err.message, /\(you gave "teal"\)$/);
    return true;
  });
});

test('bad entries of other kinds are refused with the entry number (null, a too-big number, a bad short form, a hole, an object)', () => {
  const cases = [
    [['red', null], 2, 'you gave null'],
    [['red', 0x1000000], 2, 'you gave 16777216'],
    [['#12', 'red'], 1, 'you gave "#12"'],
    [[, 'red'], 1, 'you gave undefined'],
    [[{ hex: 1 }], 1, 'you gave {"hex":1}'],
  ];
  for (const [list, entry, detail] of cases) {
    assert.throws(() => C.makePalette('bad', list), err => {
      assert.ok(err instanceof C.ColorError, `ColorError for ${detail}`);
      assert.ok(err.message.startsWith(`palette "bad", entry ${entry}: `), err.message);
      assert.ok(err.message.includes(detail), err.message);
      return true;
    }, detail);
  }
});

test('an empty list of colours is refused, with the palette name', () => {
  assert.throws(() => C.makePalette('nothing', []), err => {
    assert.ok(err instanceof C.ColorError);
    assert.match(err.message, /^palette "nothing": the list of colours is empty/);
    return true;
  });
});

test('a list that is not a list (text, number, object, missing) is refused with the palette name', () => {
  for (const x of ['#ff0000', 0xff0000, { 0: 'red', length: 1 }, undefined, null]) {
    assert.throws(() => C.makePalette('shape', x), err => {
      assert.ok(err instanceof C.ColorError, `ColorError for ${String(x)}`);
      assert.match(err.message, /^palette "shape": the colours must be a list/);
      return true;
    }, String(x));
  }
});

test('a name that is empty or not text is refused', () => {
  for (const name of ['', 5, null, undefined, ['sunset']]) {
    assert.throws(() => C.makePalette(name, ['red']), err => {
      assert.ok(err instanceof C.ColorError, `ColorError for ${String(name)}`);
      assert.match(err.message, /^a palette needs a name \(text, not empty\); you gave /);
      return true;
    }, String(name));
  }
});

test('at() refuses an index that is not a whole number, with a clear message', () => {
  const p = C.makePalette('ocean', OCEAN);
  for (const i of [1.5, -0.5, NaN, Infinity, -Infinity, '1', null, undefined, true, [1]]) {
    assert.throws(() => p.at(i), err => {
      assert.ok(err instanceof C.ColorError, `ColorError for ${String(i)}`);
      assert.match(err.message, /^palette "ocean": the index must be a whole number such as 0, 2 or -1 \(you gave /);
      return true;
    }, String(i));
  }
});

test('buildPalettes makes one palette per key, in a frozen object, and each one works like makePalette', () => {
  const reg = C.buildPalettes({ sunset: SUNSET, ocean: OCEAN });
  assert.deepEqual(Object.keys(reg), ['sunset', 'ocean']);
  assert.ok(Object.isFrozen(reg));
  assert.equal(reg.sunset.name, 'sunset');
  assert.equal(reg.sunset.at(-1), 0x8b0000);
  assert.equal(reg.ocean.size, 4);
  assert.equal(reg.ocean.at(5), 0x00ffff, 'index 5 wraps to index 1 (cyan)');
  assert.throws(() => { reg.extra = C.makePalette('extra', ['red']); }, TypeError, 'a frozen registry cannot be added to');
});

test('buildPalettes with an empty object gives an empty registry', () => {
  assert.deepEqual(Object.keys(C.buildPalettes({})), []);
});

test('buildPalettes names the palette when any palette in it is bad (the whole build stops)', () => {
  assert.throws(() => C.buildPalettes({ fine: ['red'], broken: ['red', 'teal'] }), err => {
    assert.ok(err instanceof C.ColorError);
    assert.match(err.message, /^palette "broken", entry 2: /);
    return true;
  });
  assert.throws(() => C.buildPalettes({ empty: [] }), err => {
    assert.ok(err instanceof C.ColorError);
    assert.match(err.message, /^palette "empty": the list of colours is empty/);
    return true;
  });
});

test('buildPalettes refuses anything that is not a plain object (an array, null, text, a number, nothing)', () => {
  for (const spec of [['red'], null, 'red', 5, undefined]) {
    assert.throws(() => C.buildPalettes(spec), err => {
      assert.ok(err instanceof C.ColorError, `ColorError for ${String(spec)}`);
      assert.match(err.message, /^palettes must be a plain object such as /);
      return true;
    }, String(spec));
  }
});

test('the wrap-around rule is the same for sizes 1 to 5, at indexes -12 to 12', () => {
  for (let n = 1; n <= 5; n++) {
    const list = Array.from({ length: n }, (_, k) => k * 0x111111);
    const p = C.makePalette('size' + n, list);
    for (let i = -12; i <= 12; i++) {
      assert.equal(p.at(i), list[((i % n) + n) % n], `size ${n}, index ${i}`);
    }
  }
});
