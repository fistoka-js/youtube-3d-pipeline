// Engine: lights. The page's lighting, from the storyboard's "lights" section (see kit/README.md, "Lights").
//   moods      the lighting keys, in time order. Each gives a key light and a rim light (colour and intensity), the ambient
//              light and the background colour. Between two keys the values ease over "blend" seconds, as the page always did.
//   physics    (optional) inside its window, the lights take on the wavelength colour of a number track (named in "track").
//   rivals     (optional) inside its window, a flash of the rivals' colour on the rim light and the background.
//   finale     (optional) from its time on, the rim light takes a colour that cycles with a sine wave.
//   fog        (optional) false for no fog, or { near, far } for the fog's distances. Left out = the reference page's 24 and 70.
//              The fog's colour is the mood's background colour, every frame, as before.
// The effects are applied in this order each frame: moods, physics, rivals, finale (as the page did before stage 2).
// build() makes the three lights and adds them to the scene first, so they are the first objects in it (as before). It also
// sets the scene's fog (from "fog", or none), because the fog is part of the lighting.
// Every number the module uses is either in the storyboard, in LOOK below (the look of the page), or is 0 or 1.
// Format: a plain script in the browser (it sets window.KIT.lights) and module.exports in Node (the tests).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('./math.js'), require('./colors.js'), require('./tracks.js'), require('./anchors.js'))
    : factory(root.KIT.math, root.KIT.colors, root.KIT.tracks, root.KIT.anchors);
  if (NODE) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.lights = api; }
})(typeof window !== 'undefined' ? window : globalThis, function (M, colors, tracks, anchors) {
  'use strict';

  class LightsError extends Error {}
  const PI = Math.PI;

  // INTERNAL look: how the page lights its scene. Not per video (every video would use the same look). Each one is listed,
  // with its reason, in kit/reports/stage2-report.md (section 17.4). A test checks that every number in build() is in here
  // or is 0 or 1.
  const LOOK = {
    intensityScale: PI,          // every light intensity is multiplied by PI (the page's old look; the storyboard holds the value before it)
    keyOffset: [3, 4, 6],        // the key light sits this far from the camera's target: x, y, z
    rimOffset: [-4, 2.5, -4],    // the rim light sits this far from the camera's target: x, y, z
    pointDistance: 0,           // the point lights have no reach limit (0 = no limit)
    pointDecay: 0,              // and do not fall off with distance (0 = no falloff)
    start: {                     // the lights are made with these before the first frame sets them (every frame overwrites them)
      ambient: .5, key: 2, rim: 1.5, ambientColour: 0xffffff, keyColour: 0xffffff, rimColour: 0x66aaff,
    },
    finaleMid: .5,               // the finale colour is finaleMid + finaleSwing * sin(...): the sine (-1 to 1) is mapped to 0 to 1
    finaleSwing: .5,
    fogDefault: { near: 24, far: 70 },  // the fog distances when the storyboard leaves "fog" out (the reference page's values)
  };

  // The JSON Schema of the storyboard's "lights" section. The same object is in kit/schema/storyboard-lights.schema.json (a test
  // checks they match). plan() is at least as strict as this schema (a test checks it), and also checks what a schema cannot.
  const COLOUR_RE = /^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$/;
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Storyboard lights',
    description: 'The storyboard\'s top-level "lights" section: the lighting moods, the three optional effects (physics, rivals, finale), and the optional fog.',
    type: 'object',
    additionalProperties: false,
    required: ['blend', 'moods'],
    properties: {
      blend: { type: 'number', exclusiveMinimum: 0 },
      moods: { type: 'array', minItems: 1, items: { $ref: '#/$defs/mood' } },
      physics: { $ref: '#/$defs/physics' },
      rivals: { $ref: '#/$defs/rivals' },
      finale: { $ref: '#/$defs/finale' },
      fog: { $ref: '#/$defs/fog' },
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
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
      unit: { type: 'number', minimum: 0, maximum: 1 },
      light: {
        type: 'object', required: ['colour', 'intensity'],
        properties: { colour: { $ref: '#/$defs/colour' }, intensity: { type: 'number', minimum: 0 } },
        additionalProperties: false,
      },
      mood: {
        type: 'object', required: ['at', 'key', 'rim', 'ambient', 'background'],
        properties: {
          at: { $ref: '#/$defs/anchor' },
          key: { $ref: '#/$defs/light' },
          rim: { $ref: '#/$defs/light' },
          ambient: { type: 'number', minimum: 0 },
          background: { $ref: '#/$defs/colour' },
        },
        additionalProperties: false,
      },
      physics: {
        type: 'object', required: ['track', 'window', 'fade_in', 'fade_out', 'rim_mix', 'key_mix', 'background_dim'],
        properties: {
          track: { type: 'string', minLength: 1 },
          window: { $ref: '#/$defs/window' },
          fade_in: { $ref: '#/$defs/window' },
          fade_out: { $ref: '#/$defs/window' },
          rim_mix: { $ref: '#/$defs/unit' },
          key_mix: { $ref: '#/$defs/unit' },
          background_dim: { $ref: '#/$defs/unit' },
        },
        additionalProperties: false,
      },
      rivals: {
        type: 'object', required: ['colour', 'window', 'fade_in', 'fade_out', 'rim_mix', 'background_dim'],
        properties: {
          colour: { $ref: '#/$defs/colour' },
          window: { $ref: '#/$defs/window' },
          fade_in: { $ref: '#/$defs/window' },
          fade_out: { $ref: '#/$defs/window' },
          rim_mix: { $ref: '#/$defs/unit' },
          background_dim: { $ref: '#/$defs/unit' },
        },
        additionalProperties: false,
      },
      finale: {
        type: 'object', required: ['from', 'rim_mix', 'colour_speed', 'colour_phase'],
        properties: {
          from: { $ref: '#/$defs/anchor' },
          rim_mix: { $ref: '#/$defs/unit' },
          colour_speed: { type: 'number' },
          colour_phase: { type: 'number' },
        },
        additionalProperties: false,
      },
      fog: {
        oneOf: [
          { type: 'boolean', enum: [false] },
          {
            type: 'object', required: ['near', 'far'],
            properties: { near: { type: 'number', minimum: 0 }, far: { type: 'number', exclusiveMinimum: 0 } },
            additionalProperties: false,
          },
        ],
      },
    },
  };

  const ROOT_FIELDS = ['blend', 'moods', 'physics', 'rivals', 'finale', 'fog'];
  const MOOD_FIELDS = ['at', 'key', 'rim', 'ambient', 'background'];
  const LIGHT_FIELDS = ['colour', 'intensity'];
  const PHYSICS_FIELDS = ['track', 'window', 'fade_in', 'fade_out', 'rim_mix', 'key_mix', 'background_dim'];
  const RIVALS_FIELDS = ['colour', 'window', 'fade_in', 'fade_out', 'rim_mix', 'background_dim'];
  const FINALE_FIELDS = ['from', 'rim_mix', 'colour_speed', 'colour_phase'];

  // Checks that obj is an object with only the allowed fields, and that every required field is there. where = the path.
  function fields(obj, allowed, required, where) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new LightsError(`${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new LightsError(`${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new LightsError(`${where}: missing "${k}"`);
  }
  // A bad value as it is shown in a message: the shared, total describeValue of engine/math.js (never throws; see camera.js).
  const shown = M.describeValue;
  // A finite number, within the bounds given (min and max are inclusive; exclusiveMin makes the bottom bound open).
  function num(v, where, { min = -Infinity, max = Infinity, exclusiveMin = false } = {}) {
    // The type is tested first: a comparison (v > min) on a Symbol or a null-prototype object would throw a raw TypeError.
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new LightsError(`${where}: must be a number (you gave ${shown(v)})`);
    const bottomOk = exclusiveMin ? v > min : v >= min;
    if (!bottomOk || v > max) {
      let want = 'a number';
      if (min > -Infinity && max < Infinity) want = `a number from ${min} to ${max}`;
      else if (min > -Infinity) want = exclusiveMin ? `a number above ${min}` : `a number of ${min} or more`;
      throw new LightsError(`${where}: must be ${want} (you gave ${shown(v)})`);
    }
    return v;
  }
  // A colour: text only (a number is refused, as the schema says), then read by the colours module.
  function colour(v, where) {
    if (typeof v !== 'string') throw new LightsError(`${where}: must be a colour written as text (for example "#fff1d6"), not ${shown(v)}`);
    if (!COLOUR_RE.test(v)) throw new LightsError(`${where}: "${v}" is not a colour (use "#rrggbb", "#rgb" or a colour name such as "red")`);
    try { return colors.parseColor(v); } catch (e) { throw new LightsError(`${where}: ${e.message}`); }
  }
  // An anchor, resolved to seconds with the word-anchor rules (anchors.js). A bad anchor names the path in its message.
  const anchor = (a, where, words) => anchors.resolve(a, words, where);
  // A window {from, to}: two anchors, from before to (the eased ramps divide by to - from).
  function window2(w, where, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where);
    const from = anchor(w.from, `${where}.from`, words);
    const to = anchor(w.to, `${where}.to`, words);
    if (!(from < to)) throw new LightsError(`${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return { from, to };
  }
  // A mix or a dimming factor: a number from 0 to 1.
  const unit = (v, where) => num(v, where, { min: 0, max: 1 });

  function light(v, where) {
    fields(v, LIGHT_FIELDS, LIGHT_FIELDS, where);
    return { colour: colour(v.colour, `${where}.colour`), intensity: num(v.intensity, `${where}.intensity`, { min: 0 }) };
  }
  function mood(m, where, words) {
    fields(m, MOOD_FIELDS, MOOD_FIELDS, where);
    return {
      t: anchor(m.at, `${where}.at`, words),
      key: light(m.key, `${where}.key`),
      rim: light(m.rim, `${where}.rim`),
      ambient: num(m.ambient, `${where}.ambient`, { min: 0 }),
      background: colour(m.background, `${where}.background`),
    };
  }
  function physics(p, where, words) {
    fields(p, PHYSICS_FIELDS, PHYSICS_FIELDS, where);
    if (typeof p.track !== 'string' || p.track.trim() === '') {
      throw new LightsError(`${where}.track: must be the name of a number track (text), for example "wavelength"`);
    }
    return {
      track: p.track,
      window: window2(p.window, `${where}.window`, words),
      fadeIn: window2(p.fade_in, `${where}.fade_in`, words),
      fadeOut: window2(p.fade_out, `${where}.fade_out`, words),
      rimMix: unit(p.rim_mix, `${where}.rim_mix`),
      keyMix: unit(p.key_mix, `${where}.key_mix`),
      backgroundDim: unit(p.background_dim, `${where}.background_dim`),
    };
  }
  function rivals(p, where, words) {
    fields(p, RIVALS_FIELDS, RIVALS_FIELDS, where);
    return {
      colour: colour(p.colour, `${where}.colour`),
      window: window2(p.window, `${where}.window`, words),
      fadeIn: window2(p.fade_in, `${where}.fade_in`, words),
      fadeOut: window2(p.fade_out, `${where}.fade_out`, words),
      rimMix: unit(p.rim_mix, `${where}.rim_mix`),
      backgroundDim: unit(p.background_dim, `${where}.background_dim`),
    };
  }
  function finale(p, where, words) {
    fields(p, FINALE_FIELDS, FINALE_FIELDS, where);
    return {
      from: anchor(p.from, `${where}.from`, words),
      rimMix: unit(p.rim_mix, `${where}.rim_mix`),
      colourSpeed: num(p.colour_speed, `${where}.colour_speed`),
      colourPhase: num(p.colour_phase, `${where}.colour_phase`),
    };
  }
  // The fog: false (no fog, returned as null), or the distances near and far (near below far). Returns { near, far }.
  function fog(v, where) {
    if (v === false) return null;
    if (v === null || typeof v !== 'object' || Array.isArray(v)) {
      throw new LightsError(`${where}: must be false (no fog) or an object with "near" and "far" (you gave ${shown(v)})`);
    }
    fields(v, ['near', 'far'], ['near', 'far'], where);
    const near = num(v.near, `${where}.near`, { min: 0 });
    const far = num(v.far, `${where}.far`, { min: 0, exclusiveMin: true });
    if (!(near < far)) throw new LightsError(`${where}: "near" (${near}) must be less than "far" (${far})`);
    return { near, far };
  }

  // Reads and checks the section. Returns plain values only: times in seconds, colours as numbers (0xrrggbb).
  // Throws LightsError (or the anchor's own error) with the path of the bad value, for example "lights.moods[2].background: ...".
  // No three.js needed. words: the storyboard's caption words (for the word anchors).
  function plan(section, words) {
    const L = 'lights';
    fields(section, ROOT_FIELDS, ['blend', 'moods'], L);
    const blend = num(section.blend, `${L}.blend`, { min: 0, exclusiveMin: true });
    if (!Array.isArray(section.moods) || section.moods.length === 0) {
      throw new LightsError(`${L}.moods: must be a list with at least one mood`);
    }
    const moods = section.moods.map((m, i) => mood(m, `${L}.moods[${i}]`, words));
    for (let i = 1; i < moods.length; i++) {
      if (!(moods[i].t > moods[i - 1].t)) {
        throw new LightsError(`${L}.moods[${i}].at: time ${moods[i].t} is not after the mood before it (${moods[i - 1].t}); moods must go forward in time`);
      }
    }
    const out = { blend, moods, physics: null, rivals: null, finale: null, fog: null };
    if (section.physics !== undefined) out.physics = physics(section.physics, `${L}.physics`, words);
    if (section.rivals !== undefined) out.rivals = rivals(section.rivals, `${L}.rivals`, words);
    if (section.finale !== undefined) out.finale = finale(section.finale, `${L}.finale`, words);
    // The fog is on with the reference page's distances when "fog" is left out. A "fog": false makes out.fog null (no fog).
    out.fog = section.fog === undefined ? { near: LOOK.fogDefault.near, far: LOOK.fogDefault.far } : fog(section.fog, `${L}.fog`);
    return out;
  }

  // Makes the three lights, adds them to the scene (first, as the page did), and returns { update(t, target), lights }.
  // update(t, target) sets the lights and the background and fog colour for time t; target is the camera's look-at point.
  // It is called once per frame, after the camera is placed. Throws LightsError before anything is made when the section
  // is bad, or when the physics track is not defined.
  function build(THREE, scene, section, words) {
    const p = plan(section, words);
    if (p.physics !== null && !tracks.has(p.physics.track)) {
      throw new LightsError(`lights.physics.track: no number track named "${p.physics.track}" is defined (the physics tint reads it). ` +
        'Add it to the storyboard\'s "tracks" section.');
    }
    const ambient = new THREE.AmbientLight(LOOK.start.ambientColour, LOOK.start.ambient * PI);
    const keyL = new THREE.PointLight(LOOK.start.keyColour, LOOK.start.key * PI, LOOK.pointDistance, LOOK.pointDecay);
    const rimL = new THREE.PointLight(LOOK.start.rimColour, LOOK.start.rim * PI, LOOK.pointDistance, LOOK.pointDecay);
    scene.add(ambient, keyL, rimL);

    const moods = p.moods.map(m => ({
      t: m.t, key: new THREE.Color(m.key.colour), ki: m.key.intensity,
      rim: new THREE.Color(m.rim.colour), ri: m.rim.intensity, amb: m.ambient, bg: new THREE.Color(m.background),
    }));
    // The scene's fog, made here: none when the storyboard says "fog": false. Its colour is set every frame in update (the mood's
    // background colour), so the colour it starts with is not seen.
    const fogObj = p.fog === null ? null : new THREE.Fog(moods[0].bg, p.fog.near, p.fog.far);
    scene.fog = fogObj;
    const LK = { key: new THREE.Color(), rim: new THREE.Color(), bg: new THREE.Color() };
    const tmpC = new THREE.Color();     // a working colour: each effect writes it before it reads it
    const { physics: phys, rivals: riv, finale: fin } = p;
    const rivalsColour = riv === null ? null : new THREE.Color(riv.colour);

    function update(t, target) {
      // The mood: the last key at or before t, blended from the key before it over "blend" seconds.
      let i = moods.length - 1; while (i > 0 && moods[i].t > t) i--;
      const c = moods[i], pr = moods[Math.max(0, i - 1)], w = i === 0 ? 1 : M.seg(t, c.t, c.t + p.blend);
      LK.key.copy(pr.key).lerp(c.key, w); LK.rim.copy(pr.rim).lerp(c.rim, w); LK.bg.copy(pr.bg).lerp(c.bg, w);
      let ki = M.lerp(pr.ki, c.ki, w), ri = M.lerp(pr.ri, c.ri, w), am = M.lerp(pr.amb, c.amb, w);
      if (phys !== null && t > phys.window.from && t < phys.window.to) {       // the lights take on the wavelength colour
        const k = M.seg(t, phys.fadeIn.from, phys.fadeIn.to) * (1 - M.seg(t, phys.fadeOut.from, phys.fadeOut.to));
        colors.wlColor(tracks.value(phys.track, t), tmpC);
        LK.rim.lerp(tmpC, phys.rimMix * k); LK.key.lerp(tmpC, phys.keyMix * k); LK.bg.lerp(tmpC.multiplyScalar(phys.backgroundDim), k);
      }
      if (riv !== null && t > riv.window.from && t < riv.window.to) {          // the rivals' flash
        const k = M.seg(t, riv.fadeIn.from, riv.fadeIn.to) * (1 - M.seg(t, riv.fadeOut.from, riv.fadeOut.to));
        LK.rim.lerp(rivalsColour, riv.rimMix * k); LK.bg.lerp(rivalsColour.clone().multiplyScalar(riv.backgroundDim), k);
      }
      if (fin !== null && t > fin.from) {                                       // the finale: the rim light cycles in colour
        colors.wlColor(LOOK.finaleMid + LOOK.finaleSwing * Math.sin((t - fin.from) * fin.colourSpeed + fin.colourPhase), tmpC);
        LK.rim.lerp(tmpC, fin.rimMix);
      }
      keyL.color.copy(LK.key); keyL.intensity = ki * LOOK.intensityScale;
      rimL.color.copy(LK.rim); rimL.intensity = ri * LOOK.intensityScale; ambient.intensity = am * LOOK.intensityScale;
      scene.background.copy(LK.bg); if (fogObj !== null) fogObj.color.copy(LK.bg);
      const [kx, ky, kz] = LOOK.keyOffset, [rx, ry, rz] = LOOK.rimOffset;
      keyL.position.set(target.x + kx, target.y + ky, target.z + kz);
      rimL.position.set(target.x + rx, target.y + ry, target.z + rz);
    }

    return { update, lights: { ambient, key: keyL, rim: rimL } };
  }

  return { LOOK, schema, plan, build, LightsError };
});
