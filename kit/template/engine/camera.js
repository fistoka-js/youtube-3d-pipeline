// Engine: camera. The page's camera, from the storyboard's "camera" section (see kit/README.md, "Camera").
//   mode     "raw": the keys below are the path, as written (the chameleon storyboard uses this).
//            "named": a start pose and a list of named shots (push_in, orbit, fly_to, ...). Each shot is a few parameters; plan()
//            turns the list into a key list of the same kind as raw mode (see LOOK.subSteps), so build() is the same for both.
//   view     the picture is drawn "height" times as tall and moved down by "shift" of its height, so the subject sits above the
//            caption zone (the page always did this).
//   keys     (raw) the path: at each key time (an anchor) the camera is at "pos" and looks at "target". "set" names the set (its x
//            position from the storyboard's "sets"), which is added to the x of pos and target; y and z are as written.
//            "ease" says how the camera moves into the key: "linear" (a straight line) or "fly" (the quintic curve the page used
//            between sets). Held before the first key and after the last.
//   start, segments  (named) the first pose (like a raw key, without "ease"), then the named shots in time order. Each shot starts
//            where the one before it ended and ends at its "to" anchor. The shot's parameters are listed in the schema below.
//   shake    (optional) the camera jitters while each window is open: a window is "fade_in" (ramps up) and "fade_out" (ramps
//            down), times "amount". Its jitter uses the frequencies "x" and "y".
//   orbit    (optional) from its time on, the camera circles its set's target at a radius and a height that change in time.
// Each frame the field of view is worked out from how fast the camera moves (the "whoosh", as the page always did). A named "cut"
// is an instant jump: it is not a move, so the speed is never measured across it.
// build() sets the camera for a time t and returns the target, which the lights use. The end of the path (the last key's time)
// is the last time the page draws (engine/core.js clamps to it), so it must not be before the end of the video.
// Every number the module uses is in the storyboard, in LOOK below, or is 0, 1, 2 or 3. Format: a plain script in the browser (it
// sets window.KIT.camera) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('./math.js'), require('./anchors.js'))
    : factory(root.KIT.math, root.KIT.anchors);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.camera = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors) {
  'use strict';

  class CameraError extends Error {}

  // INTERNAL look: how the page's camera moves. Not per video (every video would use the same look). Each one is listed, with its
  // reason, in kit/reports/stage2-report.md (section 18.4). A test checks that every number in the code is in here or is 0, 1, 2 or 3.
  const LOOK = {
    fovBase: 54,          // the field of view with no whoosh (degrees); the page's camera starts at the same value
    fovRange: 18,         // the whoosh adds up to this many degrees
    fovSpeed: 70,         // the camera speed (units per second) at which the whoosh is full
    whooshStep: .03,      // the speed is measured between the camera's places this many seconds before and after t
    whooshSpan: .06,      // the time between those two places (seconds): the distance is divided by this
    fly: [6, 15, 10],     // the fly curve, u^3 * (u * (u * 6 - 15) + 10): a quintic ease from 0 to 1
    subSteps: 8,          // (named shots) each named segment is written as this many keys, at equal times, sampled along its curve
    minRadius: .05,       // (named shots) a shot that pushes, circles or tilts needs the camera at least this far from its target
    maxElevation: 85,     // (named shots) a tilt may not turn the look direction past this many degrees above or below level
    degree: Math.PI / 180, // (named shots) one degree, in radians
    minSpan: .05,         // (named shots) a shot must last at least this many seconds, so its keys have distinct times (plan checks it)
    maxCoord: 1000000,    // (named and raw keys) a position or look-at coordinate beyond this is refused: too far to draw (plan checks it)
    timeTol: 1e-9,        // (named shots) the least tolerance, in seconds, when a shot's length is compared with minSpan
    floatUlps: 4,         // (named shots) the tolerance is this many float steps of the times, when that is larger than timeTol
    printDigits: 12,      // (named shots) significant digits of a shot's length in its refusal message (so it never reads as minSpan)
  };

  // The JSON Schema of the storyboard's "camera" section. The same object is in kit/schema/storyboard-camera.schema.json (a test
  // checks they match). plan() is at least as strict as this schema (a test checks it), and also checks what a schema cannot.
  // The bounds of the named shots' parameters are written here, and plan() reads them from here (so they are in one place).
  const schema = (() => {
    const bounded = (min, max, description) => ({ type: 'number', minimum: min, maximum: max, description });
    // The named start pose: a camera position or look-at point in the storyboard's own units, bounded so that the shots that
    // follow it stay within the range the camera can draw.
    const startCoords = (description) => ({ type: 'array', minItems: 3, maxItems: 3, description,
      items: { type: 'number', minimum: -1000, maximum: 1000 } });
    const localPoint = (description) => ({ type: 'array', minItems: 3, maxItems: 3, description,
      items: { type: 'number', minimum: -6, maximum: 6 } });
    const ease = (dflt) => ({ type: 'string', enum: ['linear', 'fly'], default: dflt,
      description: 'how the move is paced: "linear" (even) or "fly" (the page\'s quintic ease)' });
    const shot = (name, props, required, description) => ({
      type: 'object', additionalProperties: false, description,
      required: ['shot', 'to', ...required],
      properties: { shot: { type: 'string', enum: [name] }, to: { $ref: '#/$defs/anchor' }, ...props },
    });
    const NAMED = ['hold', 'push_in', 'pull_out', 'orbit', 'pan', 'tilt', 'fly_to', 'drift', 'whip', 'cut'];
    // The framing a fly_to ends on and a cut jumps to: a set, a look-at point in it, and the camera's distance, height and direction.
    const framing = (what) => ({
      set: { type: 'string', minLength: 1, description: `the ${what} set (a name from "sets")` },
      target: localPoint(`the point the camera looks at, relative to the ${what} set (x, y, z)`),
      distance: bounded(1, 20, 'the distance from the camera to the target at the end (units)'),
      height: bounded(-1, 6, 'the camera\'s height at the end (y, units)'),
      azimuth: bounded(-360, 360, 'the direction of the camera around the target at the end, in degrees (0 = on the z side)'),
    });
    return {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      title: 'Storyboard camera',
      description: 'The storyboard\'s top-level "camera" section. Two forms. "raw": the camera keys (the path, as written). "named": a start pose and a list of named shots, each a few parameters (see kit/README.md, "Named shots"). Both forms may have the optional shake and orbit.',
      oneOf: [{ $ref: '#/$defs/rawCamera' }, { $ref: '#/$defs/namedCamera' }],
      $defs: {
        rawCamera: {
          type: 'object', additionalProperties: false, required: ['mode', 'view', 'keys'],
          properties: {
            mode: { type: 'string', enum: ['raw'] },
            view: { $ref: '#/$defs/view' },
            keys: { type: 'array', minItems: 2, items: { $ref: '#/$defs/key' } },
            shake: { $ref: '#/$defs/shake' },
            orbit: { $ref: '#/$defs/orbit' },
          },
        },
        namedCamera: {
          type: 'object', additionalProperties: false, required: ['mode', 'view', 'start', 'segments'],
          properties: {
            mode: { type: 'string', enum: ['named'] },
            view: { $ref: '#/$defs/view' },
            start: { $ref: '#/$defs/startPose' },
            segments: { type: 'array', minItems: 1, items: { oneOf: NAMED.map(n => ({ $ref: `#/$defs/shot_${n}` })) } },
            shake: { $ref: '#/$defs/shake' },
            orbit: { $ref: '#/$defs/orbit' },
          },
        },
        anchor: { oneOf: [{ $ref: '#/$defs/wordAnchor' }, { $ref: '#/$defs/timeAnchor' }] },
        wordAnchor: {
          type: 'object', required: ['word'],
          properties: { word: { type: 'string', minLength: 1 }, occ: { type: 'integer', minimum: 1 },
            edge: { type: 'string', enum: ['start', 'end'] }, offset: { type: 'number', minimum: -1000000, maximum: 1000000 } },
          additionalProperties: false,
        },
        timeAnchor: {
          type: 'object', required: ['time'],
          properties: {
            time: { type: 'number', minimum: 0, maximum: 1000000, description: 'seconds from the start of the video (at most 1000000)' },
            offset: { type: 'number', minimum: -1000000, maximum: 1000000, description: 'seconds added to the time (-1000000 to 1000000)' },
          },
          additionalProperties: false,
        },
        window: {
          type: 'object', required: ['from', 'to'],
          properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } },
          additionalProperties: false,
        },
        view: {
          type: 'object', required: ['height', 'shift'],
          properties: {
          height: { type: 'number', minimum: 0.01, maximum: 100, description: 'the picture is drawn this many times as tall (0.01 to 100)' },
          shift: { type: 'number', minimum: -100, maximum: 100, description: 'the picture moves down by this share of its height (-100 to 100)' },
        },
          additionalProperties: false,
        },
        vec3: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } },
        key: {
          type: 'object', required: ['at', 'set', 'pos', 'target'],
          properties: {
            at: { $ref: '#/$defs/anchor' },
            set: { type: 'string', minLength: 1 },
            pos: { $ref: '#/$defs/vec3' },
            target: { $ref: '#/$defs/vec3' },
            ease: { type: 'string', enum: ['linear', 'fly'] },
          },
          additionalProperties: false,
        },
        startPose: {
          type: 'object', required: ['at', 'set', 'pos', 'target'],
          properties: {
            at: { $ref: '#/$defs/anchor' },
            set: { type: 'string', minLength: 1 },
            pos: startCoords('the camera position at the start: [x, y, z] from the set (x is added to the set\'s position)'),
            target: startCoords('the point the camera looks at at the start: [x, y, z] from the set'),
          },
          additionalProperties: false,
        },
        // The named shots. "to" is the time the shot ends (an anchor). A shot starts where the one before it ended.
        shot_hold: shot('hold', {}, [], 'Keeps the camera where it is (no move) until "to".'),
        shot_push_in: shot('push_in', {
          target: localPoint('the point the camera looks at, relative to the current set (x, y, z)'),
          distance: bounded(1, 20, 'the distance from the camera to the target at the end (units); must be closer than the start'),
          ease: ease('linear'),
        }, ['target', 'distance'], 'Moves the camera straight towards the target until it is "distance" away.'),
        shot_pull_out: shot('pull_out', {
          target: localPoint('the point the camera looks at, relative to the current set (x, y, z)'),
          distance: bounded(1, 20, 'the distance from the camera to the target at the end (units); must be farther than the start'),
          ease: ease('linear'),
        }, ['target', 'distance'], 'Moves the camera straight away from the target until it is "distance" away.'),
        shot_orbit: shot('orbit', {
          target: localPoint('the point the camera circles, relative to the current set (x, y, z)'),
          angle: bounded(-360, 360, 'degrees the camera turns around the target; positive moves the camera from the +z side towards +x; keeps its horizontal radius (the distance in the flat x-z plane)'),
          height: bounded(-1, 6, 'the camera\'s height at the end (y, units)'),
          ease: ease('linear'),
        }, ['target', 'angle', 'height'], 'Circles the camera around the target: "angle" degrees, at the same horizontal radius, rising or falling to "height" (so the 3-D distance changes when the height does).'),
        shot_pan: shot('pan', {
          angle: bounded(-180, 180, 'degrees the look direction turns; positive turns it from the +z side towards -x (the opposite handedness to orbit); the camera stays put'),
          ease: ease('linear'),
        }, ['angle'], 'The camera stays put and turns its look direction sideways by "angle" degrees.'),
        shot_tilt: shot('tilt', {
          angle: bounded(-80, 80, 'degrees the look direction turns up (positive) or down (negative), from level'),
          ease: ease('linear'),
        }, ['angle'], 'The camera stays put and tilts its look direction up or down by "angle" degrees.'),
        shot_fly_to: shot('fly_to', {
          ...framing('destination'),
          arc: { type: 'number', minimum: 0, maximum: 6, default: 0, description: 'how high the camera rises in the middle of the move (units; 0 = straight)' },
          ease: ease('fly'),
        }, ['set', 'target', 'distance', 'height', 'azimuth'], 'Flies the camera to another set: it ends "distance" from "target" in that set.'),
        shot_drift: shot('drift', {
          offset: { type: 'array', minItems: 3, maxItems: 3, description: 'how far the camera and its target both move (x, y, z; units)',
            items: { type: 'number', minimum: -5, maximum: 5 } },
          ease: ease('linear'),
        }, ['offset'], 'Moves the camera and its target together by "offset" (keeps the view).'),
        shot_whip: shot('whip', {
          target: localPoint('the new point the camera looks at, relative to the current set (x, y, z)'),
          ease: ease('fly'),
        }, ['target'], 'The camera stays put and its look direction swings quickly to "target".'),
        shot_cut: shot('cut', framing('new'), ['set', 'target', 'distance', 'height', 'azimuth'],
          'Keeps the camera where it is until "to", then jumps at "to" to the new framing (this set or another): an instant cut, with no move and no whoosh.'),
        shake: {
          type: 'object', required: ['windows', 'freq'],
          properties: {
            windows: { type: 'array', items: { $ref: '#/$defs/shakeWindow' } },
            freq: {
              type: 'object', required: ['x', 'y'],
              properties: { x: { type: 'number', minimum: -1000, maximum: 1000 }, y: { type: 'number', minimum: -1000, maximum: 1000 } },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
        shakeWindow: {
          type: 'object', required: ['amount', 'fade_in', 'fade_out'],
          properties: { amount: { type: 'number', minimum: 0, maximum: 1000 }, fade_in: { $ref: '#/$defs/window' }, fade_out: { $ref: '#/$defs/window' } },
          additionalProperties: false,
        },
        orbit: {
          type: 'object', required: ['from', 'set', 'target', 'angle', 'radius', 'height'],
          properties: {
            from: { $ref: '#/$defs/anchor' },
            set: { type: 'string', minLength: 1 },
            target: { type: 'array', minItems: 3, maxItems: 3, description: 'the point the camera circles: [x, y, z] from the set',
              items: { type: 'number', minimum: -1000000, maximum: 1000000 } },
            angle: {
              type: 'object', required: ['amount', 'rate'],
              properties: { amount: { type: 'number', minimum: -1000, maximum: 1000 }, rate: { type: 'number', minimum: -1000, maximum: 1000 } },
              additionalProperties: false,
            },
            radius: {
              type: 'object', required: ['base', 'grow', 'from', 'to'],
              properties: { base: { type: 'number', minimum: -1000000, maximum: 1000000 }, grow: { type: 'number', minimum: -1000000, maximum: 1000000 }, from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } },
              additionalProperties: false,
            },
            height: {
              type: 'object', required: ['base', 'amount', 'angle_scale'],
              properties: { base: { type: 'number', minimum: -1000, maximum: 1000 }, amount: { type: 'number', minimum: -1000, maximum: 1000 }, angle_scale: { type: 'number', minimum: -1000, maximum: 1000 } },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
    };
  })();

  const ROOT_FIELDS = ['mode', 'view', 'keys', 'shake', 'orbit'];
  const NAMED_ROOT_FIELDS = ['mode', 'view', 'start', 'segments', 'shake', 'orbit'];
  const VIEW_FIELDS = ['height', 'shift'];
  const KEY_FIELDS = ['at', 'set', 'pos', 'target', 'ease'];
  const START_FIELDS = ['at', 'set', 'pos', 'target'];
  const NAMED_SHOTS = Object.keys(schema.$defs).filter(n => n.startsWith('shot_')).map(n => n.slice('shot_'.length));
  const SHAKE_FIELDS = ['windows', 'freq'];
  const WINDOW_FIELDS = ['amount', 'fade_in', 'fade_out'];
  const FREQ_FIELDS = ['x', 'y'];
  const ORBIT_FIELDS = ['from', 'set', 'target', 'angle', 'radius', 'height'];
  const ANGLE_FIELDS = ['amount', 'rate'];
  const RADIUS_FIELDS = ['base', 'grow', 'from', 'to'];
  const HEIGHT_FIELDS = ['base', 'amount', 'angle_scale'];

  // Checks that obj is an object with only the allowed fields, and that every required field is there. where = the path.
  function fields(obj, allowed, required, where) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new CameraError(`${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new CameraError(`${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new CameraError(`${where}: missing "${k}"`);
  }
  // A bad value as it is shown in a message: the shared, total describeValue of engine/math.js (it never throws, so a BigInt, a symbol
  // or a function given to the camera is named, not a raw TypeError; Infinity and NaN are written out, not turned into null).
  const shown = M.describeValue;
  // A camera position or look-at point must be finite and within LOOK.maxCoord on every axis, or the camera cannot be drawn (the
  // schema cannot say this: it is a sum of a set's position and a value, so plan() checks it). where = the path.
  function coordsOk(v, where) {
    for (let i = 0; i < 3; i++) {
      if (!Number.isFinite(v[i]) || Math.abs(v[i]) > LOOK.maxCoord) {
        throw new CameraError(`${where}: the camera would be at ${shown(v[i])} on one axis, too far to draw (the limit is ${LOOK.maxCoord} units either way)`);
      }
    }
    return v;
  }
  // A finite number, within the bounds given (min and max are inclusive; exclusiveMin makes the bottom bound open).
  function num(v, where, { min = -Infinity, max = Infinity, exclusiveMin = false } = {}) {
    // Not a finite number: "must be a number". A number outside its bounds: the bounds are named.
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new CameraError(`${where}: must be a number (you gave ${shown(v)})`);
    const bottomOk = exclusiveMin ? v > min : v >= min;
    if (!bottomOk || v > max) {
      let want = 'a number';
      if (min > -Infinity && max < Infinity) want = `a number from ${min} to ${max}`;
      else if (min > -Infinity) want = exclusiveMin ? `a number above ${min}` : `a number of ${min} or more`;
      throw new CameraError(`${where}: must be ${want} (you gave ${shown(v)})`);
    }
    return v;
  }
  // The bounds of a schema node (its "minimum" and "maximum"), for num(). The bounds are written once, in the schema, and read here.
  const lim = node => ({ min: node.minimum, max: node.maximum });
  // The picture's framing (the "view" section, raw and named alike), checked against the schema's bounds.
  function viewOf(v, C) {
    fields(v, VIEW_FIELDS, VIEW_FIELDS, `${C}.view`);
    return { height: num(v.height, `${C}.view.height`, lim(schema.$defs.view.properties.height)),
      shift: num(v.shift, `${C}.view.shift`, lim(schema.$defs.view.properties.shift)) };
  }
  // A list of three numbers [x, y, z]. bounds: optional { min, max } for each number (the named shots' target and offset).
  function vec3(v, where, bounds = {}) {
    if (!Array.isArray(v) || v.length !== 3) throw new CameraError(`${where}: must be a list of three numbers [x, y, z] (you gave ${shown(v)})`);
    return v.map((n, i) => num(n, `${where}[${i}]`, bounds));
  }
  // An anchor, resolved to seconds with the word-anchor rules (anchors.js). A bad anchor names the path in its message.
  // A time or offset that is Infinity or NaN (for example a number such as 1e400) is named here as itself: anchors.js prints the anchor
  // with JSON.stringify, which writes such a number as null.
  const anchor = (a, where, words) => {
    for (const f of ['time', 'offset']) {
      if (a !== null && typeof a === 'object' && typeof a[f] === 'number' && !Number.isFinite(a[f])) {
        throw new CameraError(`${where}: "${f}" is ${String(a[f])}, which is not a finite number of seconds`);
      }
    }
    // The bounds come from the schema (timeAnchor): an offset within its bounds, and the resolved time within the time's bounds.
    // Every time the camera uses goes through here, so no time can be so large that the camera's sines overflow.
    const tl = schema.$defs.timeAnchor.properties.time, ol = schema.$defs.timeAnchor.properties.offset;
    if (a !== null && typeof a === 'object' && typeof a.offset === 'number') num(a.offset, `${where}.offset`, lim(ol));
    const t = anchors.resolve(a, words, where);
    if (!(t <= tl.maximum)) {
      throw new CameraError(`${where}: the time resolves to ${shown(t)} s, beyond the longest time the camera can use (${tl.maximum} s)`);
    }
    return t;
  };
  // A window {from, to}: two anchors, from before to (the eased ramps divide by to - from).
  function window2(w, where, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where);
    const from = anchor(w.from, `${where}.from`, words);
    const to = anchor(w.to, `${where}.to`, words);
    if (!(from < to)) throw new CameraError(`${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return { from, to };
  }
  // A set name: text, and a name from the storyboard's "sets" (their x positions).
  function setName(name, where, sets) {
    if (typeof name !== 'string' || name === '') throw new CameraError(`${where}: must be the name of a set, as text (you gave ${shown(name)})`);
    if (!M.ownName(sets, name)) {
      throw new CameraError(`${where}: "${name}" is not a set in the storyboard (the sets are ${Object.keys(sets).join(', ')})`);
    }
    const x = num(sets[name], `sets.${name}`);
    if (Math.abs(x) > LOOK.maxCoord) {
      throw new CameraError(`${where}: the set "${name}" is at x = ${shown(x)}, too far to draw (the limit is ${LOOK.maxCoord} units either way)`);
    }
    return x;
  }

  function key(k, where, words, sets) {
    fields(k, KEY_FIELDS, ['at', 'set', 'pos', 'target'], where);
    const t = anchor(k.at, `${where}.at`, words);
    const set = setName(k.set, `${where}.set`, sets);
    const pos = vec3(k.pos, `${where}.pos`);
    const target = vec3(k.target, `${where}.target`);
    let ease = 'linear';
    if (k.ease !== undefined) {
      if (k.ease !== 'linear' && k.ease !== 'fly') throw new CameraError(`${where}.ease: must be "linear" or "fly" (you gave ${shown(k.ease)})`);
      ease = k.ease;
    }
    // The set's x is added to the x of the position and the target, as the page always did; y and z are as written.
    return { t, pos: coordsOk([set + pos[0], pos[1], pos[2]], `${where}.pos`), target: coordsOk([set + target[0], target[1], target[2]], `${where}.target`), fly: ease === 'fly' };
  }
  function shake(s, where, words) {
    fields(s, SHAKE_FIELDS, SHAKE_FIELDS, where);
    if (!Array.isArray(s.windows)) throw new CameraError(`${where}.windows: must be a list (leave the list empty for no shake)`);
    const windows = s.windows.map((w, i) => {
      const at = `${where}.windows[${i}]`;
      fields(w, WINDOW_FIELDS, WINDOW_FIELDS, at);
      return {
        amount: num(w.amount, `${at}.amount`, lim(schema.$defs.shakeWindow.properties.amount)),
        fadeIn: window2(w.fade_in, `${at}.fade_in`, words),
        fadeOut: window2(w.fade_out, `${at}.fade_out`, words),
      };
    });
    fields(s.freq, FREQ_FIELDS, FREQ_FIELDS, `${where}.freq`);
    const fq = schema.$defs.shake.properties.freq.properties;
    return { windows, fx: num(s.freq.x, `${where}.freq.x`, lim(fq.x)), fy: num(s.freq.y, `${where}.freq.y`, lim(fq.y)) };
  }
  function orbit(o, where, words, sets) {
    fields(o, ORBIT_FIELDS, ORBIT_FIELDS, where);
    const from = anchor(o.from, `${where}.from`, words);
    const setX = setName(o.set, `${where}.set`, sets);
    const op = schema.$defs.orbit.properties;
    const target = vec3(o.target, `${where}.target`, lim(op.target.items));
    fields(o.angle, ANGLE_FIELDS, ANGLE_FIELDS, `${where}.angle`);
    fields(o.radius, RADIUS_FIELDS, RADIUS_FIELDS, `${where}.radius`);
    fields(o.height, HEIGHT_FIELDS, HEIGHT_FIELDS, `${where}.height`);
    const rFrom = anchor(o.radius.from, `${where}.radius.from`, words);
    const rTo = anchor(o.radius.to, `${where}.radius.to`, words);
    if (!(rFrom < rTo)) throw new CameraError(`${where}.radius: "from" (${rFrom} s) must be before "to" (${rTo} s)`);
    return {
      from,
      centre: coordsOk([setX + target[0], target[1], target[2]], where),
      angle: { amount: num(o.angle.amount, `${where}.angle.amount`, lim(op.angle.properties.amount)),
        rate: num(o.angle.rate, `${where}.angle.rate`, lim(op.angle.properties.rate)) },
      radius: { base: num(o.radius.base, `${where}.radius.base`, lim(op.radius.properties.base)),
        grow: num(o.radius.grow, `${where}.radius.grow`, lim(op.radius.properties.grow)), from: rFrom, to: rTo },
      height: { base: num(o.height.base, `${where}.height.base`, lim(op.height.properties.base)),
        amount: num(o.height.amount, `${where}.height.amount`, lim(op.height.properties.amount)),
        angleScale: num(o.height.angle_scale, `${where}.height.angle_scale`, lim(op.height.properties.angle_scale)) },
    };
  }

  // ---- Named shots -------------------------------------------------------------------------------------------------------------
  // A named shot is checked against its schema entry (schema.$defs.shot_<name>): every field is allowed and typed as the schema
  // says, numbers within their bounds, and the defaults are filled in from the schema. Then the shot's own rules are checked, and
  // its curve is sampled as LOOK.subSteps keys. All positions are absolute (the set's x is added), as the raw keys are.
  const r3 = x => Number(x.toPrecision(3));                 // a number short enough to read in a message
  const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const lerp3 = (a, b, u) => [M.lerp(a[0], b[0], u), M.lerp(a[1], b[1], u), M.lerp(a[2], b[2], u)];
  const len3 = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  const fly = u => u * u * u * (u * (u * LOOK.fly[0] - LOOK.fly[1]) + LOOK.fly[2]);

  // Reads one parameter of a named shot, from its schema entry. Numbers are checked against their bounds, a list of three
  // against the bounds of its items, a set name against "sets", an ease against its two words.
  function shotParam(name, prop, v, where, sets) {
    if (name === 'ease') {
      if (v !== 'linear' && v !== 'fly') throw new CameraError(`${where}: must be "linear" or "fly" (you gave ${shown(v)})`);
      return v;
    }
    if (name === 'set') return { name: v, x: setName(v, where, sets) };
    if (prop.type === 'array') {
      const b = prop.items;
      return vec3(v, where, { min: b.minimum, max: b.maximum });
    }
    return num(v, where, { min: prop.minimum, max: prop.maximum });
  }

  // The start pose and the shots' poses. cur: { set (name), setX, pos, target } where the camera is now (absolute). Returns the new
  // "cur" and the keys the segment adds (LOOK.subSteps keys, the last one at "to").
  function segment(s, where, words, sets, cur, prevT) {
    if (s === null || typeof s !== 'object' || Array.isArray(s)) throw new CameraError(`${where}: must be a named shot (an object with "shot" and "to")`);
    if (!NAMED_SHOTS.includes(s.shot)) throw new CameraError(`${where}.shot: must be one of ${NAMED_SHOTS.join(', ')} (you gave ${shown(s.shot)})`);
    const def = schema.$defs[`shot_${s.shot}`];
    fields(s, Object.keys(def.properties), def.required, where);
    const to = anchor(s.to, `${where}.to`, words);
    if (!(to > prevT)) throw new CameraError(`${where}.to: ${to} s is not after the segment before it (${prevT} s); segments must go forward in time`);
    // The length is a difference of two float times, so a shot of exactly minSpan can come out a few units of the last place short
    // (0.35 - 0.3 is 0.04999999999999999). The tolerance is a few units of the last place of the times (at least 1e-9 s), so a
    // shot that is minSpan long passes at any time offset, and a shot that is really shorter is still refused.
    const tol = Math.max(LOOK.timeTol, LOOK.floatUlps * Number.EPSILON * Math.max(Math.abs(to), Math.abs(prevT)));
    if (!(to - prevT >= LOOK.minSpan - tol)) {
      throw new CameraError(`${where}.to: this shot is too short (it lasts ${Number((to - prevT).toPrecision(LOOK.printDigits))} s; a named shot needs at least ${LOOK.minSpan} s)`);
    }
    const p = {};
    for (const [name, prop] of Object.entries(def.properties)) {
      if (name === 'shot' || name === 'to') continue;
      const v = s[name] === undefined ? prop.default : s[name];
      if (v !== undefined) p[name] = shotParam(name, prop, v, `${where}.${name}`, sets);
    }
    const P0 = cur.pos, T0 = cur.target;
    const C = add3([cur.setX, 0, 0], p.target || [0, 0, 0]);   // the point the shot looks at (absolute), where it has one
    // The framing a fly_to ends on and a cut jumps to (absolute): the look-at point C1 in the new set, and the camera P1.
    const framed = () => {
      const C1 = [p.set.x + p.target[0], p.target[1], p.target[2]], az = p.azimuth * LOOK.degree;
      return { C1, P1: [C1[0] + p.distance * Math.sin(az), p.height, C1[2] + p.distance * Math.cos(az)] };
    };
    if (s.shot === 'cut') {
      // One key at "to", marked as a cut: the camera keeps its pose until then and is on the new framing from then on (camAt).
      const { C1, P1 } = framed();
      coordsOk(P1, where);
      coordsOk(C1, where);
      return { cur: { set: p.set.name, setX: p.set.x, pos: P1, target: C1 }, keys: [{ t: to, pos: P1, target: C1, fly: false, cut: true }] };
    }
    let poseAt, next = { ...cur };
    if (s.shot === 'hold') {
      poseAt = () => ({ pos: P0, target: T0 });
    } else if (s.shot === 'push_in' || s.shot === 'pull_out') {
      const v = sub3(P0, C), d0 = len3(v);
      if (!(d0 >= LOOK.minRadius)) throw new CameraError(`${where}: the camera is already at the target (${r3(d0)} units away), so it cannot ${s.shot}`);
      if (s.shot === 'push_in' && !(p.distance < d0)) {
        throw new CameraError(`${where}.distance: push_in must end closer than the camera is now (${r3(d0)} units), but you gave ${shown(p.distance)}`);
      }
      if (s.shot === 'pull_out' && !(p.distance > d0)) {
        throw new CameraError(`${where}.distance: pull_out must end farther than the camera is now (${r3(d0)} units), but you gave ${shown(p.distance)}`);
      }
      const dir = scale3(v, 1 / d0);
      poseAt = u => ({ pos: add3(C, scale3(dir, M.lerp(d0, p.distance, u))), target: lerp3(T0, C, u) });
    } else if (s.shot === 'orbit') {
      const v = sub3(P0, C), rh = Math.sqrt(v[0] * v[0] + v[2] * v[2]);
      if (!(rh >= LOOK.minRadius)) throw new CameraError(`${where}: the camera is straight above or below the target, so it cannot orbit it`);
      const a0 = Math.atan2(v[0], v[2]);
      poseAt = u => {
        const a = a0 + p.angle * LOOK.degree * u;
        return { pos: [C[0] + Math.sin(a) * rh, M.lerp(P0[1], p.height, u), C[2] + Math.cos(a) * rh], target: lerp3(T0, C, u) };
      };
    } else if (s.shot === 'pan') {
      const d = sub3(T0, P0);
      poseAt = u => {
        const a = p.angle * LOOK.degree * u, c = Math.cos(a), sn = Math.sin(a);
        return { pos: P0, target: add3(P0, [d[0] * c - d[2] * sn, d[1], d[0] * sn + d[2] * c]) };
      };
    } else if (s.shot === 'tilt') {
      const d = sub3(T0, P0), L = len3(d);
      if (!(L >= LOOK.minRadius)) throw new CameraError(`${where}: the camera has no look direction to tilt (its target is at the camera)`);
      const yaw = Math.atan2(d[0], d[2]), e0 = Math.asin(d[1] / L), e1 = e0 + p.angle * LOOK.degree;
      if (Math.abs(e1) > LOOK.maxElevation * LOOK.degree) {
        throw new CameraError(`${where}.angle: tilting by ${shown(p.angle)} degrees would turn the look direction past ${LOOK.maxElevation} degrees from level (it starts at ${r3(e0 / LOOK.degree)} degrees)`);
      }
      poseAt = u => {
        const e = M.lerp(e0, e1, u);
        return { pos: P0, target: add3(P0, [L * Math.cos(e) * Math.sin(yaw), L * Math.sin(e), L * Math.cos(e) * Math.cos(yaw)]) };
      };
    } else if (s.shot === 'fly_to') {
      // fly_to is the move between sets (the handoff's shot). Inside one set the other shots are used.
      if (p.set.name === cur.set) {
        throw new CameraError(`${where}.set: fly_to goes to another set, but the camera is already in "${cur.set}" (use push_in, pull_out, orbit, pan, tilt, drift or whip inside a set)`);
      }
      const { C1, P1 } = framed();
      poseAt = u => ({ pos: add3(lerp3(P0, P1, u), [0, p.arc * Math.sin(Math.PI * u), 0]), target: lerp3(T0, C1, u) });
      next = { ...next, set: p.set.name, setX: p.set.x };
    } else if (s.shot === 'drift') {
      poseAt = u => ({ pos: add3(P0, scale3(p.offset, u)), target: add3(T0, scale3(p.offset, u)) });
    } else if (s.shot === 'whip') {
      poseAt = u => ({ pos: P0, target: lerp3(T0, C, u) });
    }
    const easeOf = p.ease === 'fly' ? fly : (u => u);
    const keys = [];
    let lastT = prevT;
    for (let j = 1; j <= LOOK.subSteps; j++) {
      const f = j / LOOK.subSteps;
      const pose = poseAt(easeOf(f));
      const t = j === LOOK.subSteps ? to : M.lerp(prevT, to, f);
      // Both checks are needed: the sub-keys must have distinct, increasing times (a shot shorter than the float step of its
      // times would give equal times, and camAt would divide by zero), and every coordinate must be drawable.
      if (!(t > lastT)) throw new CameraError(`${where}.to: this shot is too short to write as ${LOOK.subSteps} keys with distinct times`);
      lastT = t;
      coordsOk(pose.pos, where);
      coordsOk(pose.target, where);
      keys.push({ t, pos: pose.pos, target: pose.target, fly: false });
    }
    next = { ...next, pos: keys[keys.length - 1].pos, target: keys[keys.length - 1].target };
    return { cur: next, keys };
  }

  function planNamed(section, opts) {
    const C = 'camera';
    const { words, sets, duration } = opts;
    fields(section, NAMED_ROOT_FIELDS, ['mode', 'view', 'start', 'segments'], C);
    const view = viewOf(section.view, C);
    fields(section.start, START_FIELDS, START_FIELDS, `${C}.start`);
    const t0 = anchor(section.start.at, `${C}.start.at`, words);
    const setX = setName(section.start.set, `${C}.start.set`, sets);
    // The bounds of the start pose come from the schema (startPose), so the schema and this check agree.
    const sb = schema.$defs.startPose.properties.pos.items;
    const pos = vec3(section.start.pos, `${C}.start.pos`, { min: sb.minimum, max: sb.maximum });
    const target = vec3(section.start.target, `${C}.start.target`, { min: sb.minimum, max: sb.maximum });
    let cur = { set: section.start.set, setX, pos: coordsOk([setX + pos[0], pos[1], pos[2]], `${C}.start.pos`),
      target: coordsOk([setX + target[0], target[1], target[2]], `${C}.start.target`) };
    const keys = [{ t: t0, pos: cur.pos.slice(), target: cur.target.slice(), fly: false }];
    if (!Array.isArray(section.segments) || section.segments.length < 1) {
      throw new CameraError(`${C}.segments: must be a list with at least one named shot`);
    }
    section.segments.forEach((s, i) => {
      const r = segment(s, `${C}.segments[${i}]`, words, sets, cur, keys[keys.length - 1].t);
      cur = r.cur;
      keys.push(...r.keys);
    });
    const last = keys[keys.length - 1];
    if (duration !== undefined && !(last.t >= duration)) {
      throw new CameraError(`${C}.segments[${section.segments.length - 1}].to: the last shot ends at ${last.t} s, before the end of the video (${duration} s); ` +
        'the camera path must run to the end of the video');
    }
    const out = { mode: 'named', view, keys, end: last.t, shake: null, orbit: null };
    if (section.shake !== undefined) out.shake = shake(section.shake, `${C}.shake`, words);
    if (section.orbit !== undefined) out.orbit = orbit(section.orbit, `${C}.orbit`, words, sets);
    return out;
  }

  // Reads and checks the section. Returns plain values only: times in seconds, positions and targets as numbers (the set's x
  // already added). Throws CameraError (or the anchor's own error) with the path of the bad value, for example
  // "camera.keys[2].pos[1]: must be a number (you gave null)".
  // opts: { words (the storyboard's caption words), sets (the storyboard's "sets"), duration (optional: the video's length in
  // seconds; the last key must be at or after it) }.
  // A "named" section is planned by planNamed(): the same return value (keys, end, view, shake, orbit), with keys generated.
  function plan(section, opts) {
    const C = 'camera';
    const { words, sets, duration } = opts;
    if (section === null || typeof section !== 'object' || Array.isArray(section)) throw new CameraError(`${C}: must be an object`);
    if (section.mode === undefined) {
      throw new CameraError(`${C}.mode: missing (use "raw", with "keys", or "named", with "start" and "segments")`);
    }
    if (section.mode === 'named') {
      if (section.keys !== undefined) throw new CameraError(`${C}.mode: a named camera has no "keys" (use "start" and "segments"; you gave mode "named")`);
      return planNamed(section, opts);
    }
    if (section.mode !== undefined && section.mode !== 'raw') {
      throw new CameraError(`${C}.mode: must be "raw" or "named" (you gave ${shown(section.mode)})`);
    }
    if (section.mode === 'raw' && (section.start !== undefined || section.segments !== undefined)) {
      throw new CameraError(`${C}.mode: a raw camera has no "start" or "segments" (use "keys"; you gave mode "raw")`);
    }
    fields(section, ROOT_FIELDS, ['mode', 'view', 'keys'], C);
    const view = viewOf(section.view, C);
    if (!Array.isArray(section.keys) || section.keys.length < 2) {
      throw new CameraError(`${C}.keys: must be a list with at least two keys (the camera needs a start and an end)`);
    }
    const keys = section.keys.map((k, i) => key(k, `${C}.keys[${i}]`, words, sets));
    for (let i = 1; i < keys.length; i++) {
      if (!(keys[i].t > keys[i - 1].t)) {
        throw new CameraError(`${C}.keys[${i}].at: time ${keys[i].t} is not after the key before it (${keys[i - 1].t}); keys must go forward in time`);
      }
    }
    const last = keys[keys.length - 1];
    if (duration !== undefined && !(last.t >= duration)) {
      throw new CameraError(`${C}.keys[${keys.length - 1}].at: the last key is at ${last.t} s, before the end of the video (${duration} s); ` +
        'the camera path must run to the end of the video');
    }
    const out = { mode: 'raw', view, keys, end: last.t, shake: null, orbit: null };
    if (section.shake !== undefined) out.shake = shake(section.shake, `${C}.shake`, words);
    if (section.orbit !== undefined) out.orbit = orbit(section.orbit, `${C}.orbit`, words, sets);
    return out;
  }

  // Makes the camera's per-frame placement. cam: the three.js camera (its position, look-at, field of view and view offset are set
  // each frame). section: the storyboard's "camera" section. opts: as plan(), plus W and H (the picture size in pixels).
  // Returns { update(t), shakeAt(t), end, plan }. update(t) places the camera for time t and returns the look-at point (a Vector3
  // that is changed in place each frame; the lights use it). Throws CameraError before anything is changed when the section is bad.
  function build(THREE, cam, section, opts) {
    const p = plan(section, opts);
    const W = opts.W, H = opts.H;
    if (typeof W !== 'number' || typeof H !== 'number') throw new CameraError('camera.build: the picture size (W and H) must be given as numbers');
    const keys = p.keys, end = p.end;
    const camP = new THREE.Vector3(), camT = new THREE.Vector3();
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), tA = new THREE.Vector3();

    // The times of the cuts (named "cut" shots): the camera jumps there, so the whoosh never measures across one.
    const cuts = keys.filter(k => k.cut).map(k => k.t);
    // The camera's position and look-at point at time t (before the shake and the view are applied). A cut key holds the pose
    // before it until its time and gives its own pose from then on; before = true asks for the pose just before a cut at t.
    function camAt(t, P, T, before = false) {
      let i = 0; while (i < keys.length - 2 && (keys[i + 1].t < t || (keys[i + 1].t === t && !(before && keys[i + 1].cut)))) i++;
      const a = keys[i], b = keys[i + 1];
      let u = M.clamp((t - a.t) / (b.t - a.t)); if (b.fly) u = fly(u);
      if (b.cut) u = t < b.t || before ? 0 : 1;
      P.set(M.lerp(a.pos[0], b.pos[0], u), M.lerp(a.pos[1], b.pos[1], u), M.lerp(a.pos[2], b.pos[2], u));
      T.set(M.lerp(a.target[0], b.target[0], u), M.lerp(a.target[1], b.target[1], u), M.lerp(a.target[2], b.target[2], u));
      if (p.orbit !== null && t >= p.orbit.from) {          // the orbit: the camera circles the set's target
        const o = p.orbit;
        const ang = o.angle.amount * Math.sin((t - o.from) * o.angle.rate);
        const R = o.radius.base + o.radius.grow * M.lin(t, o.radius.from, o.radius.to);
        P.set(o.centre[0] + Math.sin(ang) * R, o.height.base + o.height.amount * Math.sin(ang * o.height.angleScale), Math.cos(ang) * R);
        T.set(o.centre[0], o.centre[1], o.centre[2]);
      }
    }
    // The shake at time t: the sum of its windows (each one is 0 outside its ramps). 0 when there is no shake.
    function shakeAt(t) {
      let sh = 0;
      if (p.shake === null) return sh;
      p.shake.windows.forEach((w, i) => {
        const term = M.seg(t, w.fadeIn.from, w.fadeIn.to) * (1 - M.seg(t, w.fadeOut.from, w.fadeOut.to)) * w.amount;
        sh = i === 0 ? term : sh + term;
      });
      return sh;
    }
    function placeCamera(t) {
      camAt(t, camP, camT);
      // The speed is measured between two places on the same side of every cut (a cut is a jump, not a move): the earlier place
      // is no earlier than the last cut at or before t, the later one no later than just before the next cut after t. When there
      // is a cut, the distance is divided by the real time between the two places (next to a cut it is shorter than whooshSpan);
      // with no cut (the raw mode, the chameleon) it is divided by whooshSpan, as the page always did.
      let lo = 0, hi = end, behind = false, ahead = false;
      for (const c of cuts) { if (c <= t) { lo = c; behind = true; } else if (!ahead) { hi = c; ahead = true; } }
      const t0 = Math.max(lo, t - LOOK.whooshStep), t1 = Math.min(hi, t + LOOK.whooshStep);
      camAt(t0, pA, tA); camAt(t1, pB, tA, ahead);
      const span = behind || ahead ? t1 - t0 : LOOK.whooshSpan;
      const speed = span > 0 ? pA.distanceTo(pB) / span : 0;
      cam.fov = LOOK.fovBase + LOOK.fovRange * M.clamp(speed / LOOK.fovSpeed);   // whoosh while flying between sets
      if (p.shake !== null) {
        const sh = shakeAt(t);
        camP.x += sh * Math.sin(t * p.shake.fx); camP.y += sh * Math.cos(t * p.shake.fy);
      }
      cam.position.copy(camP); cam.lookAt(camT);
      cam.setViewOffset(W, H * p.view.height, 0, H * p.view.shift, W, H);   // lifts the subject above the caption zone
    }

    return {
      // Any time is clamped to the range the camera can use (0 to the schema's time maximum), so every sine in the camera stays finite
      // for any finite t. The page never asks for a time past the end of the path, so this changes nothing it draws.
      update(t) {
        if (typeof t !== 'number' || Number.isNaN(t)) throw new CameraError(`camera.update: the time must be a number (you gave ${shown(t)})`);
        placeCamera(M.clamp(t, 0, schema.$defs.timeAnchor.properties.time.maximum));
        return camT;
      },
      shakeAt,
      end,
      plan: p,
    };
  }

  return { LOOK, schema, plan, build, CameraError, NAMED_SHOTS };
});
