// The timeline (kit/template/engine/timeline.js): registering scene types, building the storyboard's scene list, and the
// time windows. Uses a fake scene module and fake three.js objects, so no browser is needed.
// Run with: node --test tests/timeline.test.cjs   (from the kit folder)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const timeline = require('../template/engine/timeline.js');

// A small caption list, so the windows can be checked by hand: "one" starts at 1 s and "two" ends at 4 s.
const WORDS = [{ text: 'one', start: 1, end: 2 }, { text: 'two', start: 3, end: 4 }];
// A fake group: the parts the timeline touches (visible, position.set).
function fakeGroup() {
  return { visible: false, position: { at: null, set(x, y, z) { this.at = [x, y, z]; } } };
}
// A fake scene: records what is added to it.
function fakeScene() {
  return { children: [], add(g) { this.children.push(g); } };
}
// Makes a scene module with a unique type name. Records every update call and every dispose call.
let seq = 0;
function fakeModule(log) {
  const type = `timeline_test_${++seq}`;
  const mod = {
    type,
    schema: {},
    build(params, ctx) {
      log.built.push({ params, label: ctx.label, words: ctx.words });
      const group = fakeGroup();
      return {
        group,
        update(t, local) { log.updates.push({ t, local }); },
        dispose() { log.disposed++; },
      };
    },
  };
  timeline.register(mod);
  return mod;
}
const newLog = () => ({ built: [], updates: [], disposed: 0 });

test('register refuses a module without a type, or without a build function', () => {
  assert.throws(() => timeline.register({ build() {} }), /needs a "type"/);
  assert.throws(() => timeline.register({ type: 'timeline_test_nobuild' }), /needs a build\(params, ctx\) function/);
});

test('register refuses a second module with the same type', () => {
  const mod = fakeModule(newLog());
  assert.throws(() => timeline.register({ type: mod.type, build() {} }), /already registered/);
});

test('build refuses an unknown scene type, and names the scene and the known types', () => {
  fakeModule(newLog());   // makes sure at least one type is known
  const list = [{ type: 'no_such_scene', window: { from: { time: 0 }, to: { time: 5 } } }];
  assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS }),
    /scene "no_such_scene" \(scenes\[0\]\): unknown scene type "no_such_scene" \(known: /);
});

test('build says a scene with no type is missing its type (and lists the known types), not "unknown scene type undefined"', () => {
  const mod = fakeModule(newLog());
  const list = [{ window: { from: { time: 0 }, to: { time: 5 } } }];
  assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS }),
    err => {
      assert.match(err.message, /^scene "\?" \(scenes\[0\]\): missing "type" \(every scene needs a "type" text; the scene types the page knows are: /);
      assert.ok(err.message.includes(mod.type), 'the known types are listed');
      assert.ok(!/undefined/.test(err.message));
      return true;
    });
});

test('build refuses an unknown field in a scene entry', () => {
  const mod = fakeModule(newLog());
  const list = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, colour: 'red' }];
  assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS }),
    /scenes\[0\]|scene "timeline_test_\d+" \(scenes\[0\]\): unknown field "colour"/);
});

test('build refuses a window whose from is not before to, and names the scene', () => {
  const mod = fakeModule(newLog());
  const list = [{ type: mod.type, window: { from: { word: 'two' }, to: { word: 'one' } } }];
  assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS }),
    new RegExp(`scene "${mod.type}" \\(scenes\\[0\\]\\): window\\.from \\(3 s\\) must be before window\\.to \\(1 s\\)`));
});

test('build names the scene and the window field when an anchor is bad', () => {
  const mod = fakeModule(newLog());
  const list = [{ type: mod.type, window: { from: { word: 'zebra' }, to: { time: 5 } } }];
  assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS }),
    new RegExp(`scene "${mod.type}" \\(scenes\\[0\\]\\) window\\.from: .*no caption word matches "zebra"`));
});

test('build refuses a set name that is not in the storyboard sets, and a non-list scenes value', () => {
  const mod = fakeModule(newLog());
  const sets = { A: 0, S: 40, L: 80, T: 120, P: 160 };
  const unknown = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, set: 'Q' }];
  assert.throws(() => timeline.build(unknown, { THREE: {}, scene: fakeScene(), words: WORDS, sets }),
    new RegExp(`scene "${mod.type}" \\(scenes\\[0\\]\\): "set" must name a set from the storyboard's "sets" \\(A, S, L, T, P\\), you gave "Q"`));
  const notText = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, set: 120 }];
  assert.throws(() => timeline.build(notText, { THREE: {}, scene: fakeScene(), words: WORDS, sets }), /you gave 120/);
  assert.throws(() => timeline.build({ type: mod.type }, { THREE: {}, scene: fakeScene(), words: WORDS }), /must be a list of scenes/);
});

test('an old "position" field is refused: the set name is the only way to place a scene', () => {
  const mod = fakeModule(newLog());
  const list = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, position: [120, 0, 0] }];
  assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS, sets: {} }), /unknown field "position"/);
});

test('a scene is shown only strictly between its window ends, and gets its progress from 0 to 1', () => {
  const log = newLog();
  const mod = fakeModule(log);
  const scene = fakeScene();
  const list = [{ type: mod.type, window: { from: { word: 'one' }, to: { word: 'two', edge: 'end' } }, set: 'T' }];
  const tl = timeline.build(list, { THREE: {}, scene, words: WORDS, sets: { A: 0, S: 40, L: 80, T: 120, P: 160 } });
  assert.equal(scene.children.length, 1, 'the group is added to the scene');
  assert.deepEqual(scene.children[0].position.at, [120, 0, 0], 'the set T x position (120) is set on the group');
  assert.equal(scene.children[0].visible, false, 'hidden before the first update');
  assert.deepEqual(log.built[0].words, WORDS, 'the module gets the caption words');
  assert.match(log.built[0].label, /^scene "timeline_test_\d+" \(scenes\[0\]\)$/);

  const group = scene.children[0];
  tl.update(0.5);                                    // before "one" starts
  assert.equal(group.visible, false);
  tl.update(1);                                      // exactly at the start: not shown (the window is open)
  assert.equal(group.visible, false);
  tl.update(2.5);
  assert.equal(group.visible, true);
  assert.deepEqual(log.updates.at(-1), { t: 2.5, local: (2.5 - 1) / (4 - 1) });
  tl.update(4);                                      // exactly at the end: not shown
  assert.equal(group.visible, false);
  assert.equal(log.updates.length, 1, 'update runs only while the scene is shown');
});

test('a window that starts at 0 is shown at t = 0 (the first frame); a window that starts later is not shown at its own start', () => {
  const log = newLog();
  const mod = fakeModule(log);
  const list = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } } }, { type: mod.type, window: { from: { time: 1 }, to: { time: 5 } } }];
  const tl = timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS });
  tl.update(0);
  assert.equal(log.updates.length, 1, 'the window from 0 is updated at t = 0');
  assert.deepEqual(log.updates[0], { t: 0, local: 0 }, 'its progress is 0 at its start');
  assert.equal(tl.scenes[1].from, 1);
  tl.update(1);
  assert.equal(log.updates.length, 2, 'only the window from 0 is updated at t = 1 (the other is still strictly after its start)');
});

test('update is a pure function of t: the same t gives the same result, in any order', () => {
  const log = newLog();
  const mod = fakeModule(log);
  const tl = timeline.build([{ type: mod.type, window: { from: { time: 1 }, to: { time: 3 } } }], { THREE: {}, scene: fakeScene(), words: WORDS });
  tl.update(2); const first = log.updates.at(-1);
  tl.update(0); tl.update(2.9);
  tl.update(2); assert.deepEqual(log.updates.at(-1), first);
});

test('dispose calls each module’s dispose once', () => {
  const log = newLog();
  const mod = fakeModule(log);
  const tl = timeline.build([{ type: mod.type, window: { from: { time: 1 }, to: { time: 3 } } }, { type: mod.type, window: { from: { time: 0 }, to: { time: 9 } } }],
    { THREE: {}, scene: fakeScene(), words: WORDS });
  tl.dispose();
  assert.equal(log.disposed, 2);
  assert.deepEqual(tl.scenes.map(s => [s.from, s.to]), [[1, 3], [0, 9]]);
});

test('a scene with no set is not moved (its group stays at the origin)', () => {
  const mod = fakeModule(newLog());
  const scene = fakeScene();
  timeline.build([{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } } }], { THREE: {}, scene, words: WORDS, sets: { T: 120 } });
  assert.equal(scene.children[0].position.at, null, 'set() is never called');
});

test('an empty scene list builds a timeline that shows nothing', () => {
  const tl = timeline.build([], { THREE: {}, scene: fakeScene(), words: WORDS });
  tl.update(5);
  assert.deepEqual(tl.scenes, []);
});

test('the strict flags "overlap" and "length_ok" are accepted (true and false) and ignored for drawing: same windows, same params, same visibility', () => {
  const mod = fakeModule(newLog());
  const plain = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, params: { k: 1 } },
    { type: mod.type, window: { from: { word: 'one' }, to: { word: 'two' } }, params: { k: 2 } }];
  const flagged = plain.map((e, i) => ({ ...e, overlap: i === 0, length_ok: false }));
  const ctx = () => ({ THREE: {}, words: WORDS, sets: {} });
  assert.deepEqual(timeline.planList(flagged, { words: WORDS, sets: {} }).errors, [], 'no problem with the flags');
  const a = timeline.planList(plain, { words: WORDS, sets: {} }).entries;
  const b = timeline.planList(flagged, { words: WORDS, sets: {} }).entries;
  assert.deepEqual(b.map(e => [e.from, e.to, e.params]), a.map(e => [e.from, e.to, e.params]));
  const la = newLog(), lb = newLog();
  const ma = fakeModule(la), mb = fakeModule(lb);
  const sa = fakeScene(), sb = fakeScene();
  const ta = timeline.build(plain.map(e => ({ ...e, type: ma.type })), { ...ctx(), scene: sa });
  const tb = timeline.build(flagged.map(e => ({ ...e, type: mb.type })), { ...ctx(), scene: sb });
  for (const t of [0, 0.5, 1.5, 2.5, 4, 6]) {
    ta.update(t); tb.update(t);
    assert.deepEqual(sb.children.map(g => g.visible), sa.children.map(g => g.visible), `visibility at t=${t}`);
  }
  assert.deepEqual(lb.built.map(x => x.params), la.built.map(x => x.params), 'the scene modules get the same params');
});

test('a strict flag that is not true or false is refused with a path-named message (both flags, and the page build throws it)', () => {
  const mod = fakeModule(newLog());
  for (const f of ['overlap', 'length_ok']) {
    const list = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, [f]: 'yes' }];
    const pl = timeline.planList(list, { words: WORDS, sets: {} });
    assert.equal(pl.errors.length, 1);
    assert.equal(pl.errors[0].field, f);
    assert.equal(pl.errors[0].message, `scene "${mod.type}" (scenes[0]): "${f}" must be true or false (you gave "yes")`);
    assert.throws(() => timeline.build(list, { THREE: {}, scene: fakeScene(), words: WORDS }), new RegExp(`"${f}" must be true or false`));
  }
});

test('a near miss of a flag name gets a hint; any other unknown field gets the same message as before (no hint)', () => {
  const mod = fakeModule(newLog());
  const one = f => timeline.planList([{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, [f]: true }], { words: WORDS, sets: {} }).errors[0].message;
  assert.equal(one('overlp'), `scene "${mod.type}" (scenes[0]): unknown field "overlp" (allowed: type, window, set, params). Did you mean "overlap"? (it is a flag: true or false)`);
  assert.equal(one('lenght_ok'), `scene "${mod.type}" (scenes[0]): unknown field "lenght_ok" (allowed: type, window, set, params). Did you mean "length_ok"? (it is a flag: true or false)`);
  assert.equal(one('colour'), `scene "${mod.type}" (scenes[0]): unknown field "colour" (allowed: type, window, set, params)`);
});

test('the unknown-field message is unchanged: it still lists only the four fields (the flags are not in that list)', () => {
  const mod = fakeModule(newLog());
  const list = [{ type: mod.type, window: { from: { time: 0 }, to: { time: 5 } }, colour: 'red' }];
  const pl = timeline.planList(list, { words: WORDS, sets: {} });
  assert.equal(pl.errors[0].message, `scene "${mod.type}" (scenes[0]): unknown field "colour" (allowed: type, window, set, params)`);
});
