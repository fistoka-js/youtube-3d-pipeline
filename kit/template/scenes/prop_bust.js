// Scene type "prop_bust": a paint can and a dye flask (each with a red X mark), then an atom. Stage 2, group A.
// Format: a plain script in the browser (it registers itself with window.KIT.timeline) and module.exports in Node (the tests).
// The storyboard gives: the window the scene is shown in, the set it sits in ("set"), the position and colour of each
// prop, and every time as an anchor (see kit/README.md, "Scene catalogue", and kit/schema/scenes/prop_bust.schema.json).
// This file keeps only the look of this prop type: the shapes, the material roughness and metalness of the parts, the
// wobble speed and size, the atom's orbit size and tilts, the electron speeds, and the pop-in curve (popE in engine/math.js).
(function (root, factory) {
  const NODE = typeof module !== 'undefined' && !!module.exports;
  const api = NODE
    ? factory(require('../engine/math.js'), require('../engine/anchors.js'), require('../engine/colors.js'))
    : factory(root.KIT.math, root.KIT.anchors, root.KIT.colors);
  if (NODE) module.exports = api;
  else root.KIT.timeline.register(api);
})(typeof window !== 'undefined' ? window : globalThis, function (M, anchors, colors) {
  'use strict';

  const TYPE = 'prop_bust';
  class PropError extends Error {}

  // The JSON Schema of the params. The same object is in kit/schema/scenes/prop_bust.schema.json (a test checks they match).
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Scene type prop_bust: params',
    type: 'object',
    additionalProperties: false,
    required: ['fade_out', 'can', 'flask', 'atom'],
    properties: {
      fade_out: { $ref: '#/$defs/window' },
      can: { $ref: '#/$defs/prop' },
      flask: { $ref: '#/$defs/prop' },
      atom: { $ref: '#/$defs/atom' },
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
      mark: { type: 'object', required: ['position', 'color', 'fade_in', 'pop_in'], additionalProperties: false,
        properties: { position: { $ref: '#/$defs/position' }, color: { $ref: '#/$defs/colour' },
          fade_in: { $ref: '#/$defs/window' }, pop_in: { $ref: '#/$defs/window' } } },
      prop: { type: 'object', required: ['position', 'color', 'pop_in', 'shake', 'x'], additionalProperties: false,
        properties: { position: { $ref: '#/$defs/position' }, color: { $ref: '#/$defs/colour' },
          pop_in: { $ref: '#/$defs/window' }, shake: { $ref: '#/$defs/window' }, x: { $ref: '#/$defs/mark' } } },
      atom: { type: 'object', required: ['position', 'color', 'appear'], additionalProperties: false,
        properties: { position: { $ref: '#/$defs/position' }, color: { $ref: '#/$defs/colour' },
          appear: { $ref: '#/$defs/window' } } },
    },
  };

  // Checks that obj is an object with only the allowed fields and with every required field. where = the path, for messages.
  function fields(obj, allowed, required, where, label) {
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new PropError(`${label} ${where}: must be an object`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) throw new PropError(`${label} ${where}: unknown field "${k}" (allowed: ${allowed.join(', ')})`);
    }
    for (const k of required) if (obj[k] === undefined) throw new PropError(`${label} ${where}: missing "${k}"`);
  }
  function vec3(v, where, label) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every(n => typeof n === 'number' && Number.isFinite(n))) {
      throw new PropError(`${label} ${where}: must be [x, y, z] (three numbers)`);
    }
    return v.slice();
  }
  function colour(v, where, label) {
    try { return colors.parseTextColor(v); } catch (e) { throw new PropError(`${label} ${where}: ${e.message}`); }
  }
  // A window {from, to}: two anchors, resolved to seconds. from must be before to (the eased ramps divide by to - from).
  function window2(w, where, label, words) {
    fields(w, ['from', 'to'], ['from', 'to'], where, label);
    const from = anchors.resolve(w.from, words, `${label} ${where}.from`);
    const to = anchors.resolve(w.to, words, `${label} ${where}.to`);
    if (!(from < to)) throw new PropError(`${label} ${where}: "from" (${from} s) must be before "to" (${to} s)`);
    return [from, to];
  }
  const PROP_FIELDS = ['position', 'color', 'pop_in', 'shake', 'x'];
  const MARK_FIELDS = ['position', 'color', 'fade_in', 'pop_in'];
  function prop(p, where, label, words) {
    fields(p, PROP_FIELDS, PROP_FIELDS, where, label);
    fields(p.x, MARK_FIELDS, MARK_FIELDS, `${where}.x`, label);
    return {
      position: vec3(p.position, `${where}.position`, label),
      color: colour(p.color, `${where}.color`, label),
      popIn: window2(p.pop_in, `${where}.pop_in`, label, words),
      shake: window2(p.shake, `${where}.shake`, label, words),
      x: {
        position: vec3(p.x.position, `${where}.x.position`, label),
        color: colour(p.x.color, `${where}.x.color`, label),
        fadeIn: window2(p.x.fade_in, `${where}.x.fade_in`, label, words),
        popIn: window2(p.x.pop_in, `${where}.x.pop_in`, label, words),
      },
    };
  }

  // Reads and checks the params. Returns plain numbers only (times in seconds, colours as numbers). No three.js needed.
  // Throws PropError (or the anchor's own error) with the scene's label in the message.
  function plan(params, words, label = `scene "${TYPE}"`) {
    fields(params, ['fade_out', 'can', 'flask', 'atom'], ['fade_out', 'can', 'flask', 'atom'], 'params', label);
    fields(params.atom, ['position', 'color', 'appear'], ['position', 'color', 'appear'], 'atom', label);
    return {
      fadeOut: window2(params.fade_out, 'fade_out', label, words),
      can: prop(params.can, 'can', label, words),
      flask: prop(params.flask, 'flask', label, words),
      atom: {
        position: vec3(params.atom.position, 'atom.position', label),
        color: colour(params.atom.color, 'atom.color', label),
        appear: window2(params.atom.appear, 'atom.appear', label, words),
      },
    };
  }

  // Builds the scene's objects (three.js). ctx: { THREE, words, label, sprites, materials }. Returns { group, update(t, local), dispose() }.
  // The group is placed and shown by the timeline (engine/timeline.js); update(t) is called only while it is shown.
  function build(params, ctx) {
    const P = plan(params, ctx.words, ctx.label);
    const THREE = ctx.THREE, sp = ctx.sprites;
    const { seg, lin, popE } = M;
    const made = [];                                   // every geometry and material made here, freed by dispose()
    const geo = g => { made.push(g); return g; };
    const mat = m => { made.push(m); return m; };

    // INTERNAL look (not per video): how fast and how far the can and the flask wobble while they pop in.
    const WOBBLE_SPEED = 9, WOBBLE_SIZE = .06;
    // INTERNAL look: the atom's three orbit rings (radius, and the tilts of each ring) and how fast each electron goes.
    const ORBIT_R = .62, TILTS = [[0, 0], [1.05, .5], [-1.05, -.5]];

    const root = new THREE.Group();

    // Paint can: a red cylinder with a metal lid. Position and colour from the storyboard.
    const canG = new THREE.Group(); canG.position.set(...P.can.position); root.add(canG);
    canG.add(new THREE.Mesh(geo(new THREE.CylinderGeometry(.3, .3, .52, 24)),
      mat(new THREE.MeshStandardMaterial({ color: P.can.color, roughness: .45 }))));
    // The lid uses the antenna's metal material (ctx.materials.metal, published by scenes/meter_gadget.js, which must be
    // listed before this scene; not freed here). What is proven: with that same object the frame at 44.285 s differs by
    // 0 pixels, against 33 pixels with a separate material (kit/reports/stage2-report.md). Why that is so is NOT proven;
    // the suspected cause is three.js draw order of opaque objects. If ctx has no materials.metal (no meter_gadget before
    // this scene), the fallback below makes a separate material, which may render differently. The browser build always
    // has it, because the chameleon storyboard lists meter_gadget first.
    const metal = ctx.materials && ctx.materials.metal ? ctx.materials.metal
      : mat(new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: .8, roughness: .3 }));
    const rim = new THREE.Mesh(geo(new THREE.CylinderGeometry(.32, .32, .06, 24)), metal);
    rim.position.y = .27; canG.add(rim);

    // Dye flask: a purple round bulb on a neck. Position and colour from the storyboard.
    const fG = new THREE.Group(); fG.position.set(...P.flask.position); root.add(fG);
    const flaskM = mat(new THREE.MeshStandardMaterial({ color: P.flask.color, roughness: .2, metalness: .1 }));
    const fb = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 28, 20)), flaskM); fb.scale.setScalar(.3); fb.position.y = -.05; fG.add(fb);
    const fn = new THREE.Mesh(geo(new THREE.CylinderGeometry(.09, .09, .3, 14)), flaskM); fn.position.y = .28; fG.add(fn);

    // The red X marks, one above each prop. Position and colour from the storyboard; the size is INTERNAL (1.2).
    const xCan = sp.makeSprite('x', P.can.x.color, 1.2), xFlask = sp.makeSprite('x', P.flask.x.color, 1.2);
    xCan.position.set(...P.can.x.position); xFlask.position.set(...P.flask.x.position);
    mat(xCan.material); mat(xFlask.material);
    root.add(xCan, xFlask);

    // Atom: three white rings with an electron on each. Position and colour from the storyboard.
    const atoms = new THREE.Group(); atoms.position.set(...P.atom.position); root.add(atoms);
    const atomMat = mat(new THREE.MeshBasicMaterial({ color: P.atom.color })), electrons = [];
    TILTS.forEach(([rx, rz], i) => {
      const o = new THREE.Mesh(geo(new THREE.TorusGeometry(ORBIT_R, .012, 6, 64)),
        mat(new THREE.MeshBasicMaterial({ color: P.atom.color, transparent: true, opacity: .7 })));
      o.rotation.set(rx, 0, rz); atoms.add(o);
      const e = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 12, 9)), atomMat); e.scale.setScalar(.055); atoms.add(e);
      electrons.push({ e, rx, rz, i });
    });

    return {
      group: root,
      update(t) {
        // All the times come from the storyboard. Every value below is a function of t only.
        const gone = 1 - seg(t, P.fadeOut[0], P.fadeOut[1]);      // the props fade away together
        const cs = popE(lin(t, P.can.popIn[0], P.can.popIn[1])) * gone;
        canG.visible = cs > .01; canG.scale.setScalar(Math.max(cs, .001));
        canG.rotation.z = Math.sin(t * WOBBLE_SPEED) * WOBBLE_SIZE * seg(t, P.can.shake[0], P.can.shake[1]);
        const fs = popE(lin(t, P.flask.popIn[0], P.flask.popIn[1])) * gone;
        fG.visible = fs > .01; fG.scale.setScalar(Math.max(fs, .001));
        fG.rotation.z = Math.sin(t * WOBBLE_SPEED) * WOBBLE_SIZE * seg(t, P.flask.shake[0], P.flask.shake[1]);
        sp.setSprite(xCan, seg(t, P.can.x.fadeIn[0], P.can.x.fadeIn[1]) * gone, popE(lin(t, P.can.x.popIn[0], P.can.x.popIn[1])));
        sp.setSprite(xFlask, seg(t, P.flask.x.fadeIn[0], P.flask.x.fadeIn[1]) * gone, popE(lin(t, P.flask.x.popIn[0], P.flask.x.popIn[1])));
        const at = seg(t, P.atom.appear[0], P.atom.appear[1]); atoms.visible = at > 0; atoms.scale.setScalar(at);
        electrons.forEach(o => {
          const a = t * (3 + o.i) + o.i * 2;               // INTERNAL: electron speeds and start positions
          o.e.position.set(Math.cos(a) * ORBIT_R, Math.sin(a) * ORBIT_R, 0);
          o.e.position.applyEuler(new THREE.Euler(o.rx, 0, o.rz));
        });
      },
      dispose() { for (const x of made) x.dispose(); },
    };
  }

  return { type: TYPE, schema, plan, build, PropError };
});
