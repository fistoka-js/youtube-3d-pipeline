# Stage 2: Scene library, camera shots, lights and tracks driven by the storyboard

Read `00-kit-overview.md` first, and `kit/reports/stage1-report.md`. Stage 1 must be accepted by Jacob before starting.

## Goal

At the end of this stage, `kit/template/index.html` (plus its modules) contains NO topic-specific times, texts, colours or positions. Everything the chameleon video does comes from `storyboard.json`, and the regression harness still passes against the frozen reference `render_test/index.html`.

This is the largest stage. Work in small steps: one scene type at a time, regression after each, commit after each.

## Out of scope
- New scene types beyond those the chameleon video needs (stage 3 adds them).
- The LLM storyboard writer (stage 4). The Python pipeline. The Pexels repo.
- Visual changes. Any difference from the reference is a bug, unless explicitly approved by Jacob (see "Allowed exceptions").

## Architecture to build

### Modules
Split the template into ES modules (or plain scripts if module loading from file:// is a problem; decide and document). Suggested:

```
kit/template/
  index.html            shell: canvas, caption/tag DOM, loads modules
  engine/
    core.js             renderer setup, clock, __renderAt, resize, view offset
    math.js             seg, lerp, clamp, easing, seeded random
    anchors.js          resolves word anchors to seconds
    tracks.js           named number tracks with keyframes and interpolation
    colors.js           colour rules (wlColor/by_wavelength, palettes, named colours)
    camera.js           camera key interpolation + named shot generators
    lights.js           lighting moods and transitions
    captions.js         caption chunking/highlight (moved from stage 1)
    chapters.js         chapter tags
    timeline.js         reads storyboard, builds scenes, decides which are active
  scenes/
    character_stage.js
    layer_stack.js
    lattice.js
    light_rays.js
    meter_gadget.js
    prop_bust.js
    interaction.js
    finale.js
  assets/
    chameleon.js        makeChameleon2, unchanged geometry
    props.js            paint can, flask, atom, icons (x, ?, heart, bolt, sun, sparkle)
```

Each scene module exports the same interface, for example:
```
export const type = 'lattice';
export const schema = {...};          // JSON Schema of its params
export function build(params, ctx) { ... returns { group, update(t, local), dispose() } }
```
`ctx` gives access to tracks, colours, anchors, the shared scene graph, and the set offset (where in world space this scene lives). `update(t, local)` receives global time and the scene's local 0..1 progress plus resolved anchor times.

### Word anchors (`anchors.js`)
- Anchor: `{"word": "reflect", "occ": 1, "edge": "start"|"end", "offset": -0.2}` or `{"time": 12.3}`.
- Matching: case-insensitive, punctuation stripped for matching (keep original text for display). `occ` counts from 1; default 1. `edge` default `start`. `offset` default 0.
- Unknown word or occ out of range: throw a clear error naming the anchor and the scene. Never silently fall back.
- Unit tests: exact matches, punctuation, repeated words, offsets, errors.

### Tracks (`tracks.js`)
- `tracks: { name: [ {at: anchor, v: number, ease?: "linear"|"smooth"} ] }`, step or eased interpolation between keys, held before the first and after the last.
- The chameleon `wavelength` track must reproduce exactly the current `sKeys`/`aKeys` behaviour (including the switch points the earlier fix introduced at 38.405 s and 42.505 s). Check the reference code for every place a number like this drives visuals.

### Camera (`camera.js`)
The LLM cannot choose raw coordinates (stage 4), so the storyboard must speak in named shots. But this stage must reproduce the current camera exactly. Do both:
1. Raw mode: `camera: {keys: [{at, set, pos:[x,y,z], target:[x,y,z], fov?, ease?}]}` reproduces the current `ck(...)` list exactly. Use raw mode for the chameleon storyboard first, regression must pass.
2. Named shots: implement generators that produce key lists from a few parameters, relative to the scene's set and subject: `establish` (wide, slow push), `push_in`, `pull_back`, `orbit` (angle range, radius), `fly_to` (between sets, with arc), `dive_into` (to a point on a subject), `hold`, `shake` (amplitude, window). Each generator takes the subject bounding box so framing works for any subject size.
3. Calibrate the named shots against the chameleon: for each existing camera segment, find the named shot + params that best match. Render the chameleon storyboard in "named" mode and compare against the reference with the regression harness. This will NOT be pixel-identical; report per-frame difference and make side-by-side frames for Jacob. The goal is "Jacob cannot tell or prefers it", not identical. Keep raw mode as the shipped chameleon storyboard unless Jacob approves the named version.
4. Document every named shot in `kit/README.md` (what it looks like, params, sensible ranges).

### Lights (`lights.js`)
- Lighting moods as named presets (`forest`, `lab`, `deep_blue`, `warm`, `finale`, ...) taken from the current `SC` table, plus transitions between them anchored to words. The hard-coded special cases (physics tint 15.2-45 s, finale rim from 55.2 s) become storyboard entries (`lights: [{mood, from, to}]` or per-scene `mood`).
- Keep `toneMappingExposure` and the renderer settings exactly as in the reference for now (brightness changes are a parked item; do not fix them in this stage).

### Scenes
Convert in this order unless you find a better reason (state it): `prop_bust` (simplest), `meter_gadget`, `interaction`, `character_stage`, `finale`, `layer_stack`, `light_rays`, `lattice` (most intertwined). For each:
1. Read the reference code for that time range. List every literal (time, colour, position, text) it uses.
2. Write the scene module with those literals as params. Defaults may equal the chameleon values, but the chameleon storyboard must still state them explicitly (so a future storyboard can change them).
3. Replace the code in the template with the module, driven by the storyboard.
4. Run the regression (default timestamps plus `--every 0.5` inside that scene's time range). Must pass.
5. Commit: `Kit stage 2: <scene type> driven by storyboard`.
6. Update the scene catalogue in `kit/README.md` and the JSON Schema.

Every literal time in a scene's params should be a word anchor where one exists within about 0.3 s; otherwise a `{time}` anchor. Report how many became word anchors.

### Schema and validator
- `kit/schema/storyboard.schema.json`: full JSON Schema (meta, words, chapters, captions, tracks, lights, camera, scenes; each scene type's params via `oneOf` on `type`).
- `kit/tools/validate.cjs <storyboard>`: schema check plus semantic checks: anchors resolve, scenes sorted and non-overlapping where they must not overlap, every second of the video is covered by some scene, camera keys monotonic, no scene shorter than 1.0 s or longer than 20 s unless flagged (these two numbers are your defaults; flag them). Clear, human-readable errors with the JSON path. Stage 4 depends on these messages being good enough to feed back to an LLM.

### Allowed exceptions
If one specific frame cannot be made pixel-identical (for example float rounding in an ease after refactoring), you may accept a difference ONLY if: the per-channel max difference is at most 8/255 on fewer than 0.5% of pixels for that frame, you explain the cause, and the side-by-side is in the report. Anything larger needs Jacob to look at the side-by-side and approve.

## Acceptance criteria
1. Regression passes at all default timestamps and at every 0.5 s across the whole video (122 frames), apart from documented allowed exceptions.
2. The template and engine contain no chameleon-video literals: grep for every number list and text from the reference scenes (report the grep). Asset geometry (the chameleon model itself, prop shapes) is allowed.
3. `validate.cjs` passes on the chameleon storyboard and fails with clear messages on at least 10 deliberately broken storyboards (wrong anchor, unknown scene type, missing param, overlapping scenes, gap in coverage, bad colour, etc.). Keep these as test fixtures.
4. Named-shot calibration done, side-by-side frames prepared, Jacob's verdict recorded (ship raw or named).
5. Full render at 1080x1920 works through `tools/render.cjs`, same frame count and duration as stage 1.
6. Review loop clean for each commit (you may run the loop per scene or per group of 2-3 scenes; state which).

## Report (kit/reports/stage2-report.md)
Besides the standard sections:
- The scene catalogue table: type, what it shows, params, which params are word-anchored.
- Regression results per scene.
- Named-shot calibration results and Jacob's decision.
- A frank list of what still feels chameleon-specific inside the scene types (e.g. "layer_stack assumes exactly 4 layers", "light_rays assumes the source is top-left"). This list is the input to stage 3.
- Render time locally before vs after the refactor (should be about the same; report if it got slower).

## Known risks and tips
- The lattice/light/antenna code shares the wavelength number in several places; convert the track first, verify, then the scenes.
- Sets live far apart in world space; keep set offsets (`OFF.A`, `OFF.S`, ...) as storyboard data (scene `set` or `position`), since the camera fly-throughs depend on them.
- Overlapping scenes exist (sets overlap in time during flights). The timeline must allow overlap with an explicit `overlap` or `persist` field, not by accident.
- Keep `__renderAt(t)` deterministic: no state that depends on the previous frame (rendering chunks in parallel starts mid-video). If any scene keeps state between frames, make it a pure function of t. Test by rendering a timestamp cold and after rendering earlier frames; they must match.
