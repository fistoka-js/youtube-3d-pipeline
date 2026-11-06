// Scene type "character_stage": the chameleon on its branch in front of the leafy backdrop (set A of the chameleon video).
// Stage 2, group D. Two parts use this one character: the opening part (the start of the video, with the backdrop colours, the
// skin that follows the backdrop, the pulse of the skin and the leaves), and the finale (the colour cycle, the sparkles).
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The storyboard gives every value the video chooses: the hero's place and pose, the backdrop colour keys, the leaves, the
// windows of the opening part, the pulse, the times the set is shown, and the finale's values (see kit/README.md, "Scene catalogue",
// and kit/schema/scenes/character_stage.schema.json). This file keeps only the look of the scene.
//
// Visibility (the same rule the legacy scene used): the set is shown while t is before "myth_until" or after "finale_from".
// Inside it, the opening look runs before the finale time ("finale.from") and the finale look runs from it on. The backdrop and
// the leaves are shown only in the opening part (before "myth_until").
// The arithmetic is written in the same order as the old chameleon expressions, so the numbers are identical.
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'), require('../assets/chameleon.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors, root.KIT.assets.chameleon);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors, chameleon) {
  'use strict';

  const TYPE = 'character_stage';
  class CharacterStageError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/character_stage.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type character_stage: params',
    type: 'object',
    additionalProperties: false,
    required: ['hero', 'backdrop', 'leaves', 'myth', 'pulse', 'shown', 'finale'],
    properties: {
      hero: { $ref: '#/$defs/hero' },
      backdrop: { $ref: '#/$defs/backdrop' },
      leaves: { $ref: '#/$defs/leaves' },
      myth: { $ref: '#/$defs/myth' },
      pulse: { $ref: '#/$defs/pulse' },
      shown: { $ref: '#/$defs/shown' },
      finale: { $ref: '#/$defs/finale' },
    },
    $defs: {
      anchor: {
        oneOf: [
          { type: 'object', required: ['word'], additionalProperties: false,
            properties: { word: { type: 'string', minLength: 1 }, occ: { type: 'integer', minimum: 1 },
              edge: { enum: ['start', 'end'] }, offset: { type: 'number' } } },
          { type: 'object', required: ['time'], additionalProperties: false,
            properties: { time: { type: 'number', minimum: 0 }, offset: { type: 'number' } } },
        ],
      },
      window: { type: 'object', required: ['from', 'to'], additionalProperties: false,
        properties: { from: { $ref: '#/$defs/anchor' }, to: { $ref: '#/$defs/anchor' } } },
      position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
      colour: { type: 'string', pattern: '^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|[a-zA-Z]+)$' },
      hero: { type: 'object', required: ['position', 'tilt', 'yaw', 'skin'], additionalProperties: false,
        properties: { position: { $ref: '#/$defs/position' }, tilt: { type: 'number' }, yaw: { type: 'number' }, skin: { $ref: '#/$defs/colour' } } },
      key: { type: 'object', required: ['at', 'color'], additionalProperties: false,
        properties: { at: { $ref: '#/$defs/anchor' }, color: { $ref: '#/$defs/colour' } } },
      backdrop: { type: 'object', required: ['keys'], additionalProperties: false,
        properties: { keys: { type: 'array', minItems: 1, items: { $ref: '#/$defs/key' } } } },
      leaves: { type: 'object', required: ['count', 'spread_x', 'spread_y', 'depth_near', 'depth'], additionalProperties: false,
        properties: { count: { type: 'integer', minimum: 0 }, spread_x: { type: 'number', minimum: 0 }, spread_y: { type: 'number', minimum: 0 },
          depth_near: { type: 'number' }, depth: { type: 'number', minimum: 0 } } },
      myth: { type: 'object', required: ['fade_in', 'fade_out', 'skin_lag', 'skin_lift'], additionalProperties: false,
        properties: { fade_in: { $ref: '#/$defs/window' }, fade_out: { $ref: '#/$defs/window' },
          skin_lag: { type: 'number', minimum: 0 }, skin_lift: { type: 'number', minimum: 0, maximum: 1 } } },
      pulse: { type: 'object', required: ['window', 'amount'], additionalProperties: false,
        properties: { window: { $ref: '#/$defs/window' }, amount: { type: 'number', minimum: 0 } } },
      shown: { type: 'object', required: ['myth_until', 'finale_from'], additionalProperties: false,
        properties: { myth_until: { $ref: '#/$defs/anchor' }, finale_from: { $ref: '#/$defs/anchor' } } },
      finale: { type: 'object', required: ['from', 'colour_speed', 'colour_phase', 'emissive', 'yaw_amp', 'sparkles'], additionalProperties: false,
        properties: { from: { $ref: '#/$defs/anchor' }, colour_speed: { type: 'number' }, colour_phase: { type: 'number' },
          emissive: { type: 'number', minimum: 0 }, yaw_amp: { type: 'number' }, sparkles: { $ref: '#/$defs/window' } } },
    },
  };

  const ROOT_FIELDS = ['hero', 'backdrop', 'leaves', 'myth', 'pulse', 'shown', 'finale'];

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new CharacterStageError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new CharacterStageError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new CharacterStageError(`${label} ${where}: missing "${k}"`);
  }
  function num(v, where, label, min = -Infinity, max = Infinity) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
      throw new CharacterStageError(`${label} ${where}: must be a number${min > -Infinity ? ` of ${min} or more` : ''}${max < Infinity ? ` and ${max} or less` : ''}`);
    }
    return v;
  }
  function vec3(v, where, label) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every(n => typeof n === 'number' && Number.isFinite(n))) {
      throw new CharacterStageError(`${label} ${where}: must be [x, y, z] (three numbers)`);
    }
    return v.slice();
  }
  function colour(v, where, label) {
    try { return colors.parseTextColor(v); } catch (e) { throw new CharacterStageError(`${label} ${where}: ${e.message}`); }
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new CharacterStageError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }

  // Reads and checks the params. Returns plain values only (times in seconds, colours as numbers). No three.js needed.
  // Throws CharacterStageError (or the anchor's own error) with the scene's label in the message.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, ROOT_FIELDS, ROOT_FIELDS, 'params', label);
    const hero = (() => {
      const p = params.hero;
      fields(p, ['position', 'tilt', 'yaw', 'skin'], ['position', 'tilt', 'yaw', 'skin'], 'hero', label);
      return { position: vec3(p.position, 'hero.position', label), tilt: num(p.tilt, 'hero.tilt', label), yaw: num(p.yaw, 'hero.yaw', label),
        skin: colour(p.skin, 'hero.skin', label) };
    })();
    const backdrop = (() => {
      const p = params.backdrop;
      fields(p, ['keys'], ['keys'], 'backdrop', label);
      if (!Array.isArray(p.keys) || p.keys.length === 0) throw new CharacterStageError(`${label} backdrop.keys: must be a list of at least one key`);
      const keys = p.keys.map((k, i) => {
        const where = `backdrop.keys[${i}]`;
        fields(k, ['at', 'color'], ['at', 'color'], where, label);
        return [anchors.resolve(k.at, words, `${label} ${where}.at`), colour(k.color, `${where}.color`, label)];
      });
      // The colour is held before the first key and after the last, and eased in between: the keys must go forward in time.
      keys.forEach(([t], i) => {
        if (i > 0 && !(t > keys[i - 1][0])) throw new CharacterStageError(`${label} backdrop.keys[${i}].at: ${t} s is not after the key before it (${keys[i - 1][0]} s); keys must go forward in time`);
      });
      return keys;
    })();
    const leaves = (() => {
      const p = params.leaves;
      fields(p, ['count', 'spread_x', 'spread_y', 'depth_near', 'depth'], ['count', 'spread_x', 'spread_y', 'depth_near', 'depth'], 'leaves', label);
      if (!Number.isInteger(p.count) || p.count < 0) throw new CharacterStageError(`${label} leaves.count: must be a whole number of 0 or more`);
      return { count: p.count, spreadX: num(p.spread_x, 'leaves.spread_x', label, 0), spreadY: num(p.spread_y, 'leaves.spread_y', label, 0),
        depthNear: num(p.depth_near, 'leaves.depth_near', label), depth: num(p.depth, 'leaves.depth', label, 0) };
    })();
    const myth = (() => {
      const p = params.myth;
      fields(p, ['fade_in', 'fade_out', 'skin_lag', 'skin_lift'], ['fade_in', 'fade_out', 'skin_lag', 'skin_lift'], 'myth', label);
      return { fadeIn: window2(p.fade_in, 'myth.fade_in', label, words), fadeOut: window2(p.fade_out, 'myth.fade_out', label, words),
        skinLag: num(p.skin_lag, 'myth.skin_lag', label, 0), skinLift: num(p.skin_lift, 'myth.skin_lift', label, 0, 1) };
    })();
    const pulse = (() => {
      const p = params.pulse;
      fields(p, ['window', 'amount'], ['window', 'amount'], 'pulse', label);
      return { window: window2(p.window, 'pulse.window', label, words), amount: num(p.amount, 'pulse.amount', label, 0) };
    })();
    const shown = (() => {
      const p = params.shown;
      fields(p, ['myth_until', 'finale_from'], ['myth_until', 'finale_from'], 'shown', label);
      return { mythUntil: anchors.resolve(p.myth_until, words, `${label} shown.myth_until`),
        finaleFrom: anchors.resolve(p.finale_from, words, `${label} shown.finale_from`) };
    })();
    const finale = (() => {
      const p = params.finale;
      fields(p, ['from', 'colour_speed', 'colour_phase', 'emissive', 'yaw_amp', 'sparkles'],
        ['from', 'colour_speed', 'colour_phase', 'emissive', 'yaw_amp', 'sparkles'], 'finale', label);
      return { from: anchors.resolve(p.from, words, `${label} finale.from`), colourSpeed: num(p.colour_speed, 'finale.colour_speed', label),
        colourPhase: num(p.colour_phase, 'finale.colour_phase', label), emissive: num(p.emissive, 'finale.emissive', label, 0),
        yawAmp: num(p.yaw_amp, 'finale.yaw_amp', label), sparkles: window2(p.sparkles, 'finale.sparkles', label, words) };
    })();
    return { hero, backdrop, leaves, myth, pulse, shown, finale };
  }

  // INTERNAL look (not per video). Each one is the look of this scene type, the same for every video.
  const SWAY_SPEED = .5, SWAY_SIZE = .1;             // the head sways slowly from side to side (speed, and how far)
  const BREATH_SPEED = 2.2, BREATH_SIZE = .012;     // the body breathes: it stretches a little up and down
  const PULSE_SPEED = 9;                            // how fast the skin pulses while it glows
  const SKIN_TINT = 1.4, SKIN_SHADE = .55;          // the two leaf shades, as multiples of the backdrop colour (light, dark)
  const BACKDROP_SIZE = 48;                         // the backdrop is a square this big, at z = BACKDROP_Z (far behind the leaves)
  const BACKDROP_Z = -7;
  const LEAF_BOB_SPEED = .8, LEAF_BOB = .25;        // leaves rise and fall a little (speed, and how far)
  const LEAF_TURN_SPEED = .5, LEAF_TURN = .4;       // leaves turn a little (speed, and how far)
  const SPARKLE_COUNT = 70, SPARKLE_SIZE = .3, SPARKLE_OPACITY = .9;   // the finale's sparkles: how many, how big, how bright
  const SPARKLE_WHITE = 0xffffff;                   // sparkles are white (the look of the scene; the finale colour is on the skin)

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites, materials }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js). update(t) is called only while the scene is in its window.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE, sp = ctx.sprites, { seg, sstep } = M, hash = M.hash, PI = Math.PI;
    const made = [];                                   // the materials made here, freed by dispose()
    // Objects are made in the same order as the legacy scene made them (the group, the hero, the backdrop, the leaves, the sparkles).
    const root = new THREE.Group();
    const heroTilt = new THREE.Group(); heroTilt.rotation.z = P.hero.tilt; root.add(heroTilt);
    const heroYaw = new THREE.Group(); heroYaw.rotation.y = P.hero.yaw; heroTilt.add(heroYaw);
    const hero = chameleon.makeChameleon2(THREE); heroYaw.add(hero.group); hero.group.position.set(...P.hero.position);

    const bkColors = P.backdrop.map(([t, c]) => [t, new THREE.Color(c)]);   // [time, THREE.Color] keys of the backdrop
    const backdropMat = new THREE.MeshBasicMaterial({ color: bkColors[0][1], fog: false });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(BACKDROP_SIZE, BACKDROP_SIZE), backdropMat);
    backdrop.position.set(0, 0, BACKDROP_Z); root.add(backdrop); made.push(backdropMat);
    const leafMatA = new THREE.MeshStandardMaterial({ roughness: .7 });
    const leafMatB = new THREE.MeshStandardMaterial({ roughness: .7 });
    made.push(leafMatA, leafMatB);
    const leaves = new THREE.Group(); root.add(leaves);
    const leafGeo = new THREE.SphereGeometry(1, 12, 9);
    for (let i = 0; i < P.leaves.count; i++) {
      const m = new THREE.Mesh(leafGeo, i % 2 ? leafMatA : leafMatB);
      m.scale.set(.9 + hash(i) * .9, .12, .45 + hash(i + 3) * .3);
      m.userData = { x: (hash(i + 7) - .5) * P.leaves.spreadX, y: (hash(i + 11) - .5) * P.leaves.spreadY,
        z: P.leaves.depthNear - hash(i + 17) * P.leaves.depth, r: hash(i + 23) * PI, ph: hash(i + 29) * 6 };
      leaves.add(m);
    }
    const sparkPos = new Float32Array(SPARKLE_COUNT * 3);
    const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({ color: SPARKLE_WHITE, size: SPARKLE_SIZE, map: sp.iconTex('glow'), transparent: true,
      opacity: SPARKLE_OPACITY, blending: THREE.AdditiveBlending, depthWrite: false });
    made.push(sparkMat);
    const sparkles = new THREE.Points(sparkGeo, sparkMat); sparkles.frustumCulled = false; root.add(sparkles);

    // Working colours: each frame writes them before it reads them, so they hold nothing from one frame to the next.
    const cur = new THREE.Color(), cur2 = new THREE.Color();
    const WHITE = new THREE.Color(1, 1, 1), SKIN = new THREE.Color(P.hero.skin);
    // The backdrop colour at time t (held before the first key and after the last; eased between two keys).
    function backdropAt(t, out) {
      if (t <= bkColors[0][0]) return out.copy(bkColors[0][1]);
      for (let i = 1; i < bkColors.length; i++) if (t <= bkColors[i][0]) {
        const [t0, a] = bkColors[i - 1], [t1, b] = bkColors[i]; return out.copy(a).lerp(b, sstep((t - t0) / (t1 - t0)));
      }
      return out.copy(bkColors[bkColors.length - 1][1]);
    }

    return {
      group: root,
      update(t) {
        // Every value below is a function of t only.
        const early = t < P.shown.mythUntil;                    // the opening part: backdrop and leaves are shown
        const show = early || t > P.shown.finaleFrom;           // the set is shown only in these two parts
        root.visible = show; if (!show) return;
        const fin = t >= P.finale.from;                         // the finale part (from its time on)
        backdrop.visible = early; leaves.visible = early;
        if (early) {
          backdropAt(t, cur); backdropMat.color.copy(cur);
          leafMatA.color.copy(cur).multiplyScalar(SKIN_TINT); leafMatB.color.copy(cur).multiplyScalar(SKIN_SHADE);
          leaves.children.forEach(m => { const d = m.userData; m.position.set(d.x, d.y + Math.sin(t * LEAF_BOB_SPEED + d.ph) * LEAF_BOB, d.z);
            m.rotation.set(d.r, Math.sin(t * LEAF_TURN_SPEED + d.ph) * LEAF_TURN, d.r * .5); });
        }
        if (!fin) {
          const f = seg(t, P.myth.fadeIn[0], P.myth.fadeIn[1]) * (1 - seg(t, P.myth.fadeOut[0], P.myth.fadeOut[1]));  // the skin follows the backdrop, then stops
          backdropAt(Math.max(0, t - P.myth.skinLag), cur2).lerp(WHITE, P.myth.skinLift);
          cur.copy(SKIN).lerp(cur2, f);
          hero.setColor(cur, seg(t, P.pulse.window[0], P.pulse.window[1]) * (.5 + .5 * Math.sin(t * PULSE_SPEED)) * P.pulse.amount);
          heroYaw.rotation.y = P.hero.yaw + SWAY_SIZE * Math.sin(t * SWAY_SPEED);
        } else {
          colors.wlColor(.5 + .5 * Math.sin((t - P.finale.from) * P.finale.colourSpeed + P.finale.colourPhase), cur);
          hero.setColor(cur, P.finale.emissive);
          heroYaw.rotation.y = P.hero.yaw + P.finale.yawAmp * Math.sin(t * SWAY_SPEED);
        }
        hero.look(t);
        hero.group.scale.y = 1 + BREATH_SIZE * Math.sin(t * BREATH_SPEED);
        sparkles.visible = fin;
        if (fin) {
          const k = seg(t, P.finale.sparkles[0], P.finale.sparkles[1]);
          for (let i = 0; i < SPARKLE_COUNT; i++) {
            const a = hash(i) * 6.28 + t * (.25 + hash(i + 2) * .35), r = 2 + hash(i + 4) * 3.2;
            sparkPos[i * 3] = Math.cos(a) * r * k; sparkPos[i * 3 + 1] = (hash(i + 6) - .5) * 8 + Math.sin(t + i) * .3;
            sparkPos[i * 3 + 2] = Math.sin(a) * r * k;
          }
          sparkGeo.attributes.position.needsUpdate = true; sparkMat.opacity = SPARKLE_OPACITY * k;
        }
      },
      dispose() { for (const m of made) m.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, CharacterStageError };
});
