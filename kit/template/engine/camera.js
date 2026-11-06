// Engine: camera. The page's camera, from the storyboard's "camera" section (see kit/README.md, "Camera").
//   mode     "raw": the keys below are the path (the only mode for now; named shots come in a later step).
//   view     the picture is drawn "height" times as tall and moved down by "shift" of its height, so the subject sits above the
//            caption zone (the page always did this).
//   keys     the path: at each key time (an anchor) the camera is at "pos" and looks at "target". "set" names the set (its x
//            position from the storyboard's "sets"), which is added to the x of pos and target; y and z are as written.
//            "ease" says how the camera moves into the key: "linear" (a straight line) or "fly" (the quintic curve the page used
//            between sets). Held before the first key and after the last.
//   shake    (optional) the camera jitters while each window is open: a window is "fade_in" (ramps up) and "fade_out" (ramps
//            down), times "amount". Its jitter uses the frequencies "x" and "y".
//   orbit    (optional) from its time on, the camera circles its set's target at a radius and a height that change in time.
// Each frame the field of view is worked out from how fast the camera moves (the "whoosh", as the page always did).
// build() sets the camera for a time t and returns the target, which the lights use. The end of the path (the last key's time)
// is the last time the page draws (engine/core.js clamps to it), so it must not be before the end of the video.
// Every number the module uses is in the storyboard, in LOOK below, or is 0 or 1. Format: a plain script in the browser (it sets
// window.KIT.camera) and module.exports in Node (the tests).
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
  // reason, in kit/reports/stage2-report.md (section 18.4). A test checks that every number in the code is in here or is 0 or 1.
  const LOOK = {
    fovBase: 54,          // the field of view with no whoosh (degrees); the page's camera starts at the same value
    fovRange: 18,         // the whoosh adds up to this many degrees
    fovSpeed: 70,         // the camera speed (units per second) at which the whoosh is full
    whooshStep: .03,      // the speed is measured between the camera's places this many seconds before and after t
    whooshSpan: .06,      // the time between those two places (seconds): the distance is divided by this
    fly: [6, 15, 10],     // the fly curve, u^3 * (u * (u * 6 - 15) + 10): a quintic ease from 0 to 1
  };

  // The JSON Schema of the storyboard's "camera" section. The same object is in kit/schema/storyboard-camera.schema.json (a test
  // checks they match). plan() is at least as strict as this schema (a test checks it), and also checks what a schema cannot.
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Storyboard camera',
    description: 'The storyboard\'s top-level "camera" section: the camera mode (raw), the picture\'s framing, the keys (the camera\'s path), and the optional shake and orbit.',
    type: 'object',
    additionalProperties: false,
    required: ['mode', 'view', 'keys'],
    properties: {
      mode: { type: 'string', enum: ['raw'] },
      view: { $ref: '#/$defs/view' },
      keys: { type: 'array', minItems: 2, items: { $ref: '#/$defs/key' } },
      shake: { $ref: '#/$defs/shake' },
      orbit: { $ref: '#/$defs/orbit' },
    },
    $defs: {
      anchor: { oneOf: [{ $ref: '#/$defs/wordAnchor' }, { $ref: '#/$defs/timeAnchor' }] },
      wordAnchor: {
        type: 'object', required: ['word'],
        properties: { word: { type: 'string', minLength: 1 }, occ: { type: 'integer', minimum: 1 },
          edge: { type: 'string', enum: ['start', 'end'] }, offset: { type: 'number' } },
        additionalProperties: false,
      },
      timeAnchor: {
        type: 'object', required: ['time'],
        properties: { time: { type: 'number', minimum: 0 }, offset: { type: 'number' } },
        additionalProperties: false,
      },
      window: {
        type: 'object', required: ['from', 'to'],
        properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } },
        additionalProperties: false,
      },
      view: {
        type: 'object', required: ['height', 'shift'],
        properties: { height: { type: 'number', exclusiveMinimum: 0 }, shift: { type: 'number' } },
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
      shake: {
        type: 'object', required: ['windows', 'freq'],
        properties: {
          windows: { type: 'array', items: { $ref: '#/$defs/shakeWindow' } },
          freq: {
            type: 'object', required: ['x', 'y'],
            properties: { x: { type: 'number' }, y: { type: 'number' } },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
      shakeWindow: {
        type: 'object', required: ['amount', 'fade_in', 'fade_out'],
        properties: { amount: { type: 'number', minimum: 0 }, fade_in: { $ref: '#/$defs/window' }, fade_out: { $ref: '#/$defs/window' } },
        additionalProperties: false,
      },
      orbit: {
        type: 'object', required: ['from', 'set', 'target', 'angle', 'radius', 'height'],
        properties: {
          from: { $ref: '#/$defs/anchor' },
          set: { type: 'string', minLength: 1 },
          target: { $ref: '#/$defs/vec3' },
          angle: {
            type: 'object', required: ['amount', 'rate'],
            properties: { amount: { type: 'number' }, rate: { type: 'number' } },
            additionalProperties: false,
          },
          radius: {
            type: 'object', required: ['base', 'grow', 'from', 'to'],
            properties: { base: { type: 'number' }, grow: { type: 'number' }, from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } },
            additionalProperties: false,
          },
          height: {
            type: 'object', required: ['base', 'amount', 'angle_scale'],
            properties: { base: { type: 'number' }, amount: { type: 'number' }, angle_scale: { type: 'number' } },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
    },
  };

  const ROOT_FIELDS = ['mode', 'view', 'keys', 'shake', 'orbit'];
  const VIEW_FIELDS = ['height', 'shift'];
  const KEY_FIELDS = ['at', 'set', 'pos', 'target', 'ease'];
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
  // A bad value as it is shown in a message. JSON cannot hold Infinity or NaN (JSON.stringify turns both into null), so they are written out.
  const shown = v => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : JSON.stringify(v));
  // A finite number, within the bounds given (min and max are inclusive; exclusiveMin makes the bottom bound open).
  function num(v, where, { min = -Infinity, max = Infinity, exclusiveMin = false } = {}) {
    const bottomOk = exclusiveMin ? v > min : v >= min;
    if (typeof v !== 'number' || !Number.isFinite(v) || !bottomOk || v > max) {
      let want = 'a number';
      if (min > -Infinity && max < Infinity) want = `a number from ${min} to ${max}`;
      else if (min > -Infinity) want = exclusiveMin ? `a number above ${min}` : `a number of ${min} or more`;
      throw new CameraError(`${where}: must be ${want} (you gave ${shown(v)})`);
    }
    return v;
  }
  // A list of three numbers [x, y, z].
  function vec3(v, where) {
    if (!Array.isArray(v) || v.length !== 3) throw new CameraError(`${where}: must be a list of three numbers [x, y, z] (you gave ${shown(v)})`);
    return v.map((n, i) => num(n, `${where}[${i}]`));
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
    return anchors.resolve(a, words, where);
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
    if (!Object.prototype.hasOwnProperty.call(sets, name)) {
      throw new CameraError(`${where}: "${name}" is not a set in the storyboard (the sets are ${Object.keys(sets).join(', ')})`);
    }
    return num(sets[name], `sets.${name}`);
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
    return { t, pos: [set + pos[0], pos[1], pos[2]], target: [set + target[0], target[1], target[2]], fly: ease === 'fly' };
  }
  function shake(s, where, words) {
    fields(s, SHAKE_FIELDS, SHAKE_FIELDS, where);
    if (!Array.isArray(s.windows)) throw new CameraError(`${where}.windows: must be a list (leave the list empty for no shake)`);
    const windows = s.windows.map((w, i) => {
      const at = `${where}.windows[${i}]`;
      fields(w, WINDOW_FIELDS, WINDOW_FIELDS, at);
      return {
        amount: num(w.amount, `${at}.amount`, { min: 0 }),
        fadeIn: window2(w.fade_in, `${at}.fade_in`, words),
        fadeOut: window2(w.fade_out, `${at}.fade_out`, words),
      };
    });
    fields(s.freq, FREQ_FIELDS, FREQ_FIELDS, `${where}.freq`);
    return { windows, fx: num(s.freq.x, `${where}.freq.x`), fy: num(s.freq.y, `${where}.freq.y`) };
  }
  function orbit(o, where, words, sets) {
    fields(o, ORBIT_FIELDS, ORBIT_FIELDS, where);
    const from = anchor(o.from, `${where}.from`, words);
    const setX = setName(o.set, `${where}.set`, sets);
    const target = vec3(o.target, `${where}.target`);
    fields(o.angle, ANGLE_FIELDS, ANGLE_FIELDS, `${where}.angle`);
    fields(o.radius, RADIUS_FIELDS, RADIUS_FIELDS, `${where}.radius`);
    fields(o.height, HEIGHT_FIELDS, HEIGHT_FIELDS, `${where}.height`);
    const rFrom = anchor(o.radius.from, `${where}.radius.from`, words);
    const rTo = anchor(o.radius.to, `${where}.radius.to`, words);
    if (!(rFrom < rTo)) throw new CameraError(`${where}.radius: "from" (${rFrom} s) must be before "to" (${rTo} s)`);
    return {
      from,
      centre: [setX + target[0], target[1], target[2]],
      angle: { amount: num(o.angle.amount, `${where}.angle.amount`), rate: num(o.angle.rate, `${where}.angle.rate`) },
      radius: { base: num(o.radius.base, `${where}.radius.base`), grow: num(o.radius.grow, `${where}.radius.grow`), from: rFrom, to: rTo },
      height: { base: num(o.height.base, `${where}.height.base`), amount: num(o.height.amount, `${where}.height.amount`),
        angleScale: num(o.height.angle_scale, `${where}.height.angle_scale`) },
    };
  }

  // Reads and checks the section. Returns plain values only: times in seconds, positions and targets as numbers (the set's x
  // already added). Throws CameraError (or the anchor's own error) with the path of the bad value, for example
  // "camera.keys[2].pos[1]: must be a number (you gave null)".
  // opts: { words (the storyboard's caption words), sets (the storyboard's "sets"), duration (optional: the video's length in
  // seconds; the last key must be at or after it) }.
  function plan(section, opts) {
    const C = 'camera';
    const { words, sets, duration } = opts;
    fields(section, ROOT_FIELDS, ['mode', 'view', 'keys'], C);
    if (section.mode !== 'raw') {
      throw new CameraError(`${C}.mode: only "raw" is supported (you gave ${shown(section.mode)}); named camera shots come in a later step`);
    }
    fields(section.view, VIEW_FIELDS, VIEW_FIELDS, `${C}.view`);
    const view = { height: num(section.view.height, `${C}.view.height`, { min: 0, exclusiveMin: true }),
      shift: num(section.view.shift, `${C}.view.shift`) };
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
    const fly = u => u * u * u * (u * (u * LOOK.fly[0] - LOOK.fly[1]) + LOOK.fly[2]);

    // The camera's position and look-at point at time t (before the shake and the view are applied).
    function camAt(t, P, T) {
      let i = 0; while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
      const a = keys[i], b = keys[i + 1];
      let u = M.clamp((t - a.t) / (b.t - a.t)); if (b.fly) u = fly(u);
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
      camAt(Math.max(0, t - LOOK.whooshStep), pA, tA); camAt(Math.min(end, t + LOOK.whooshStep), pB, tA);
      const speed = pA.distanceTo(pB) / LOOK.whooshSpan;
      cam.fov = LOOK.fovBase + LOOK.fovRange * M.clamp(speed / LOOK.fovSpeed);   // whoosh while flying between sets
      if (p.shake !== null) {
        const sh = shakeAt(t);
        camP.x += sh * Math.sin(t * p.shake.fx); camP.y += sh * Math.cos(t * p.shake.fy);
      }
      cam.position.copy(camP); cam.lookAt(camT);
      cam.setViewOffset(W, H * p.view.height, 0, H * p.view.shift, W, H);   // lifts the subject above the caption zone
    }

    return {
      update(t) { placeCamera(t); return camT; },
      shakeAt,
      end,
      plan: p,
    };
  }

  return { LOOK, schema, plan, build, CameraError };
});
