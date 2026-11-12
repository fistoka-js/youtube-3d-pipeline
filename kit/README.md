# 3D video kit

This folder turns a storyboard (a JSON data file) into a 3D explainer video, or into a page you can watch in a browser.
Everything here is run from the `kit` folder.

**Status: stage 2 complete, awaiting Jacob's acceptance.** Stage 1 is committed (`195f8c1`). Stage 2 is committed as 16 commits, from `6f239be` to `12749e1`. Nothing is pushed. The summary for acceptance (what is done and not done, the commit list, the list of chameleon-specific items, the open decisions and how to re-run everything) is at the top of `reports/stage2-report.md`. Jacob's camera verdict: 'keep raw for the chameleon; named shots are shipped for stage 4 use'. The chameleon video keeps the raw camera.

The chameleon video's scenes, camera, lights and wavelength number track all come from the storyboard now. The stars are still in the legacy scene file (see "Scene catalogue").
The caption words, chapter tags, duration and caption style are read from the storyboard, three.js is inside the kit
(no internet needed), and the regression check finds no
differing pixels between the kit page and the approved page in `render_test/` at every sampled moment (the numbers are
in the stage 1 report). The check switches CSS transitions off in both pages (see "CSS motion switch" below); the video
itself keeps the transition.

Stage 1 also adds one switch: the small chapter tag line at the top of the picture (for example "SKIN LAYERS") can be
shown or hidden from the storyboard. It is hidden in the chameleon video on purpose (see "Chapter tag line" below).

## Folder layout

| Folder or file | What it is |
|---|---|
| `template/index.html` | The page's shell: markup, styles, and the list of script files in the order they load. |
| `template/engine/` | The engine: plain scripts for the data check, maths, word anchors, number tracks, colours, lights, captions, chapter tags and the core (start-up, frame drawing, audio clock, play controls). See "How the page is put together". |
| `template/engine/lights.js` | The lights: the storyboard's `lights` section (the lighting moods, the physics tint, the rivals' flash and the finale rim). `build` makes the three lights and `update` sets them every frame. Stage 2, lights group. See "Lights". |
| `template/scenes/chameleon_legacy.js` | The chameleon video's scene code: now the stars only. The camera is `engine/camera.js`; sets A, L, P, S and T and the icons are scene modules, the wavelength track is the storyboard's `tracks` section, and the lights are `engine/lights.js`. A later group moves the stars into a scene module. |
| `template/engine/camera.js` | The camera (stage 2, camera group; named shots, step 6): the storyboard's `camera` section, in raw mode (the keys) or named mode (the named shots, which become keys). `plan` checks the section, and `build` returns the camera's per-frame placement. See "Camera" and "Named shots". |
| `tools/calibrate-camera.cjs` | Calibrates the named shots to the chameleon's raw camera (step 6). Node only, seeded, no browser. Writes `storyboards/chameleon/camera-named.json` and the calibration tables into `render/stage2-named-compare/`. See "Named shots". |
| `template/scenes/lattice.js` | The scene type `lattice` (the crystals, their lines, the glow light and the small chameleon of set L). Stage 2, group H. A scene module, like `prop_bust.js`. |
| `template/scenes/light_rays.js` | The scene type `light_rays` (the white light going in and the coloured light coming out, set L). Stage 2, group H. A scene module. |
| `template/scenes/prop_bust.js` | The scene type `prop_bust` (paint can, dye flask, X marks, atom). A scene module: it registers itself, and the storyboard's `scenes` list drives it. See "Scene catalogue". |
| `template/scenes/meter_gadget.js` | The scene type `meter_gadget` (the antenna, colour strip, broadcast rings and glowing tip). Stage 2, group B. A scene module, like `prop_bust.js`. |
| `template/scenes/interaction.js` | The scene type `interaction` (the red X and the yellow question icon of set A: pop-in, fades, bob and pulse). Stage 2, group C. A scene module, like `prop_bust.js`. |
| `template/scenes/character_stage.js` | The scene type `character_stage` (the chameleon on its branch, set A: its backdrop colours, leaves, skin pulse and sway, and the finale colour cycle and sparkles). Stage 2, group D. A scene module, like `prop_bust.js`. |
| `template/scenes/layer_stack.js` | The scene type `layer_stack` (set S: the see-through labelled skin slabs that slide in, the granules that spread and contract, the swatch and the glows). Stage 2, group E. A scene module, like `prop_bust.js`. |
| `template/scenes/character_pair.js` | The scene type `character_pair` (set P: two chameleons, hearts, bolts, the sun and the grey pictures). Stage 2, group F. A scene module, like `prop_bust.js`. |
| `template/scenes/planet_atmosphere.js` | The scene type `planet_atmosphere` (stage 3, sky-blue video): the sea and sky seen from the ground (a sky whose colour follows keys), or a planet (the Earth asset) with a see-through air shell whose glow follows keys. A scene module, like `prop_bust.js`. See "Scene catalogue". |
| `template/scenes/particle_field.js` | The scene type `particle_field` (stage 3, sky-blue video): a cloud of lit, shaded air molecules with photons (light particles, drawn as tapered glowing streaks) that stream in, scatter off the molecules and fly on, a glowing round beam per photon group, an optional flood glow that fills the volume, dim far molecules and a soft backdrop glow for depth. A scene module, like `prop_bust.js`. See "Scene catalogue". |
| `template/scenes/spectrum_split.js` | The scene type `spectrum_split` (stage 3, sky-blue video): light split into its colours. Mode `prism`: a sun, a white beam into a glass prism and a fan of colour beams. Mode `waves`: a short blue wave and a long red wave, the blue one throwing off sparks. A scene module, like `prop_bust.js`. See "Scene catalogue". |
| `template/scenes/path_compare.js` | The scene type `path_compare` (stage 3, sky-blue video): a side view of the Earth as a big solid body with a see-through air shell and a glowing dot for the viewer on top of the curve; a beam from a high (noon) sun and a long beam from a low sun on the dot's horizon (a faint dashed line), the long one losing blue sparks and turning warm along its length. A scene module, like `prop_bust.js`. See "Scene catalogue". |
| `template/assets/sun.js` | A glowing stylised sun (`KIT.assets.sun.makeSun`): a warm-white core, a soft halo and slowly turning soft rays. Used by `spectrum_split` and `path_compare` (two suns there). `character_pair` keeps its own sun, so the chameleon video is unchanged. |
| `template/assets/earth.js` | A lit, shaded Earth (`KIT.assets.earth.makeEarth`, giving `{ group, update(t, air), dispose, field }`) whose land is part of its surface texture (made in code, seeded, no canvas), with an edge-brightening air glow. Also `makeLandField(seed)`, the land shapes and colours that the ground view's distant coast reads, so that coast is a piece of this planet. Used by `planet_atmosphere`; later groups reuse it in `path_compare`. See "The Earth (`assets/earth.js`)". |
| `template/assets/chameleon.js` | The chameleon character (`makeChameleon2`) and its shared scale texture. Moved unchanged from the chameleon scene in group D; every chameleon on the page is made by it. |
| `template/engine/timeline.js` | Reads the storyboard's `scenes` list, builds each scene with its module, places it at its set, and shows or hides it by its time window. |
| `template/assets/sprites.js` | Shared icon and sprite helpers (the X, glow and other icon textures; the sprite on/off helper). |
| `schema/scenes/prop_bust.schema.json` | JSON Schema of the `prop_bust` params (the same object as in `prop_bust.js`; a test checks they match). |
| `schema/scenes/meter_gadget.schema.json` | JSON Schema of the `meter_gadget` params (the same object as in `meter_gadget.js`; a test checks they match). |
| `schema/scenes/interaction.schema.json` | JSON Schema of the `interaction` params (the same object as in `interaction.js`; a test checks they match). |
| `schema/scenes/character_stage.schema.json` | JSON Schema of the `character_stage` params (the same object as in `character_stage.js`; a test checks they match). |
| `schema/scenes/layer_stack.schema.json` | JSON Schema of the `layer_stack` params (the same object as in `layer_stack.js`; a test checks they match). |
| `schema/scenes/character_pair.schema.json` | JSON Schema of the `character_pair` params (the same object as in `character_pair.js`; a test checks they match). |
| `schema/scenes/planet_atmosphere.schema.json` | JSON Schema of the `planet_atmosphere` params (the same object as in `planet_atmosphere.js`; a test checks they match). |
| `schema/scenes/particle_field.schema.json` | JSON Schema of the `particle_field` params (the same object as in `particle_field.js`; a test checks they match). |
| `schema/scenes/spectrum_split.schema.json` | JSON Schema of the `spectrum_split` params (the same object as in `spectrum_split.js`; a test checks they match). |
| `schema/scenes/path_compare.schema.json` | JSON Schema of the `path_compare` params (the same object as in `path_compare.js`; a test checks they match). |
| `schema/storyboard-lights.schema.json` | JSON Schema of the storyboard's `lights` section (the same object as `schema` in `engine/lights.js`; a test checks they match). See "Lights". |
| `schema/storyboard-camera.schema.json` | JSON Schema of the storyboard's `camera` section (the same object as `schema` in `engine/camera.js`; a test checks they match). See "Camera". |
| `schema/storyboard-tracks.schema.json` | JSON Schema of the storyboard's `tracks` section (the same object as `schema` in `engine/tracks.js`; a test checks they match). See "Number tracks". |
| `storyboards/chameleon/camera-named.json` | The chameleon storyboard with its `camera` section in named mode (step 6). For comparison only; it is not the video. Made by `tools/calibrate-camera.cjs`. See "Named shots". |
| `storyboards/chameleon/storyboard.json` | Data for the chameleon video: meta (title, audio file, duration, fps, canvas), caption style, the chapter tag switch (`chapter_tags`, set to false), 165 caption words, 17 chapters, the five set positions (`sets`), the `tracks` section (one number track, `wavelength`: 18 word-anchored keys, all `smooth`, and a cosine tail after the last key; see "Number tracks"), the `lights` section (see "Lights"), the `camera` section (see "Camera"), and the `scenes` list (a `lattice` scene, then a `light_rays` scene, then a `character_stage` scene, then a `meter_gadget` scene, then a `prop_bust` scene, then an `interaction` scene, then a `layer_stack` scene, then a `character_pair` scene). |
| `storyboards/chameleon/voice.mp3` | The narration the storyboard points to (copy of `render_test/voice.mp3`). |
| `storyboards/sky-blue/storyboard.json` | Data for the sky-blue video ("Why Is the Sky Blue? (3D)", 54.74 s, stage 3): the 166 caption words, 7 chapters (one per scene; `chapter_tags` false, as the chameleon), `stars` true (the sky scenes' stars: the daytime sky dome hides them), the five sets at x = 0, 8, 16, 24 and 32 (close together: scenes in different sets are never shown at the same time), 7 lighting moods (one at each scene start) with a light `fog` (`{near: 26, far: 120}`: the subjects are within about 15 units, so only far things haze), a named camera (19 shots, no raw keys), and 9 scene entries: the 7 scenes of `storyboards/sky-blue/plan.md` plus two `interaction` entries (the X and "?" of scene 1, the X of scene 7), each with `"overlap": true`. Passes `tools/validate.cjs` and `--strict`. Each scene change is a `cut` (see "Named shots") at the scene boundary, and the moods change at the same anchors with a `blend` of 0.005 s (shorter than the 0.0067 s from a boundary to the nearest frame on either side), so the background changes with the cut. |
| `storyboards/sky-blue/voice.mp3`, `storyboards/sky-blue/words.json` | The sky-blue narration and its caption words (the storyboard's `words` are a copy of `words.json`). |
| `storyboards/sky-blue/stills/planet_atmosphere.json` | The stills storyboard for the `planet_atmosphere` scene: the sky-blue words, sets and captions, two scenes (ground in set A, planet in set S), and a named camera. Used by `tools/still.cjs`. |
| `storyboards/sky-blue/stills/particle_field.json` | The stills storyboard for the `particle_field` scene: the sky-blue words, sets and captions, scene 3 (white, blue and red photons, set L) and scene 5 (blue photons with a flood, and red photons, set P), and a named camera whose picture is moved up by `view.shift` 0.03 so the action sits above the captions. The stills camera is 12 units from the cloud (`start.pos` [0, 1, 12]; the `fly_to` distance 12), and the cloud's centre lands about 745 of the 1920 pixels down. Used by `tools/still.cjs`. |
| `storyboards/sky-blue/stills/spectrum_split.json` | The stills storyboard for the `spectrum_split` scene: the sky-blue words, sets and captions, scene 2 (mode `prism`, set S, 8.54 to 12.56 s) and scene 4 (mode `waves`, set T, 20.22 to 24.52 s), and a named camera (close on the prism at 6.5 units, hold until the second `Sunlight`, `pull_out` to 12 units by the end of `contains`, hold, `fly_to` T, hold). Used by `tools/still.cjs`. |
| `storyboards/sky-blue/stills/path_compare.json` | The stills storyboard for the `path_compare` scene: the sky-blue words, sets and captions, scene 6 (set S, 33.60 to 44.74 s), a dark dusk mood (background `#0d0b1f`, warm-white key, orange rim), and a named camera (12 units away, level, aimed at `[0.21, 0.1, 0]`; hold until the second `When`, `pan` -2 degrees until `By` (it moves the picture right by about 0.4 units, so the start is aimed 0.21 right of the middle), `push_in` to 8.5 units toward `[0, -0.1, 0]` (the middle of the long path, just below it) until the second `has`, hold). The push is gentle on purpose: at 8.5 units the whole long path, from the low sun's core to the dot, stays in frame. The push goes toward the middle of the long path, not toward the dot, and the real storyboard's scene 6 does the same (a change from the approved plan, recorded in `storyboards/sky-blue/plan.md`): a push toward the dot cannot keep the low sun or the beam's start in frame, because at 8.5 units only about 2.4 units either side of the aim point are seen. Used by `tools/still.cjs`. |
| `storyboards/sky-blue/stills/voice.mp3` | A copy of `storyboards/sky-blue/voice.mp3`. The loader needs the audio file in the same folder as the storyboard. |
| `vendor/three.module.js` | three.js 0.160.0, the exact module file the reference page loads from jsdelivr (1,272,972 bytes, SHA-256 `76dea815...61a495`). |
| `vendor/THREE-LICENSE.txt` | The three.js license (MIT), copied from the same release. |
| `tools/render.cjs` | Renders a storyboard to an MP4 (frames from Chrome, joined with ffmpeg, voice muxed). |
| `tools/build.cjs` | Makes a page you can double-click: `build/chameleon.html` plus `build/voice.mp3`. three.js is inside the page. Every `<script src>` in `template/index.html` is inlined, so a new scene file needs only its script tag there (group B added `scenes/meter_gadget.js` this way). |
| `tools/regress.cjs` | Regression check: renders the same timestamps in two pages and compares them. Runs two checks by default (main and tag-code). |
| `tools/still.cjs` | Draws single frames of a storyboard as PNG pictures (one browser, one page). See "Stills". |
| `tools/storyboard.cjs` | Loads and checks a storyboard. Reports each problem with its field path. |
| `tools/common.cjs` | Shared helpers: finds Chrome and ffmpeg, opens the page the same way for every tool, and holds the CSS motion switch and the tag-line hide used by the regression tool. |
| `tests/` | Automatic tests (`npm test`). `caption-rule.cjs` holds the Caption-text rule check and `temp-dirs.cjs` the temporary test folders, including a copy of the whole template folder (neither is a test file itself). `anchors.test.cjs`, `tracks.test.cjs` and `colors.test.cjs` test the engine modules without a browser (`tracks.test.cjs` also checks the storyboard `tracks` section against its schema); `wavelength-track.test.cjs` compares the chameleon's storyboard track with the old list, bit for bit; `timeline.test.cjs`, `prop-bust.test.cjs`, `meter-gadget.test.cjs`, `interaction.test.cjs`, `character-stage.test.cjs`, `layer-stack.test.cjs` and `character-pair.test.cjs` do the same for the timeline and the `prop_bust`, `meter_gadget`, `interaction`, `character_stage`, `layer_stack` and `character_pair` scenes. `lattice.test.cjs` and `light-rays.test.cjs` do the same for the `lattice` and `light_rays` scenes (group H), and `light-rays.test.cjs` also runs both through the real `engine/timeline.js`. `lights.test.cjs` tests the lights (`engine/lights.js`): its schema, its checks, its anchors, its look list, and a frame-by-frame comparison with the old lights code (real three.js). `camera.test.cjs` does the same for the camera (`engine/camera.js`): its schema, its checks, its anchors, its look list, and a frame-by-frame comparison with the old camera code (position, look-at point, field of view, view offset and shake) at every 1/30 s from 0 to 61.1 s and around every edge (real three.js). `schema-check.cjs` is the small JSON Schema checker the scene tests share (a helper, not a test file). It also builds the schema battery (`schemaBattery`, `batteryMisses`): bad values made from each module's schema (wrong types, numbers outside their range, bad enums or patterns, numeric colours, missing or extra fields, lists too short or too long, every place inside the value, and the other form of a oneOf), one change at a time. Every module's test file runs the battery through its `plan()` and checks that every value is refused and that the error names the scene (or section) and the field. |
| `package.json`, `package-lock.json` | The Node packages the tools need and the npm scripts (`test`, `render`, `build`, `regress`). Installed by `npm install`. |
| `handoffs/` | The stage instructions (overview and stages 1 to 5). |
| `reports/` | Stage reports. `reports/stage1-report.md` is the stage 1 report. |
| `build/` | Output of `build.cjs` (ignored by git). |
| `render/` | Output of `render.cjs` and `regress.cjs` (ignored by git). |
| `node_modules/` | Installed packages (ignored by git). |

## One-time setup

1. Install Node.js 18 or newer (puppeteer-core 23 needs 18 or newer). The checks were run on Node 24.
   Node 18 and Node 20 are not installed on the PC used for the checks, so they were not run.
   The test script lists its files by name, so it does not depend on the shell's glob rules.
2. Open a PowerShell window in `E:\Youtube Project\youtube-3d-pipeline\kit`.
3. Run `npm install`. This installs `puppeteer-core` (the same version the reference renderer uses), `pngjs` and `jpeg-js`
   (image reading and writing for the comparisons).
4. Chrome must be installed. The tools look for it at `C:\Program Files\Google\Chrome\Application\chrome.exe`.
   To use another Chrome, set the environment variable `CHROME_PATH` or pass `--chrome <path>`.
5. ffmpeg is found at the path the reference renderer uses. Otherwise set `FFMPEG` or pass `--ffmpeg <path>`.

## Watch the chameleon video in a browser

1. Run `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json`.
2. Open `build\chameleon.html` by double-clicking it. Click Play.
3. No internet connection is needed. three.js is written inside `chameleon.html`. Keep `chameleon.html` and `voice.mp3`
   in the same folder.
4. If three.js cannot start, the page shows a box that says so (with the reason) instead of a blank screen. The page also
   stops its script with the error `three.js failed to load: ...`, as the page did before stage 2 (the browser lists it as a
   page error).
5. If the storyboard is missing from the page, the box says `No storyboard data loaded`. If a storyboard is present but a
   field is missing or has the wrong kind of value (for example `words` is not a list, or a duration is text), the box
   says `Storyboard data is invalid` and names each bad field, such as `"meta.duration" has the wrong type (expected a number)`.
   The page checks types of the main fields and of each word and chapter's text, start and end. It also checks that
   `chapter_tags`, if it is there, is true or false. It does not check every value; the storyboard checker in
   `tools/storyboard.cjs` checks all of them and is what the tools use.

## Chapter tag line (the `chapter_tags` switch)

The chapter tag line is the small label at the top of the picture, for example "SKIN LAYERS". The text comes from the
chapters list, and the line is shown or hidden by one setting in the storyboard.

- **Where the setting is:** the top level of the storyboard file, as `"chapter_tags": true` or `"chapter_tags": false`.
  It sits next to `chapters`, because it controls how the chapter list is shown. (Decision by stage 1; the field name and
  place are documented here and in the stage 1 report.)
- **Default: hidden.** If the field is left out, the line is hidden (the same as `false`).
- **Only true or false.** Any other value is refused. The checker (`tools/storyboard.cjs`) says, for example,
  `chapter_tags: wrong value "yes" (expected true or false ...)`. The page shows its error box with
  `"chapter_tags" has the wrong type (expected true or false)`. `null`, `1` and text are all refused.
- **The chameleon sets it to `false` on purpose.** Jacob decided that the chameleon video should not have the tag line.
  So its video differs from the approved look only by the missing tag line. Nothing else changed. The chapter texts and
  times are still in the storyboard.
- **To show the line** in another video, set `"chapter_tags": true` in its storyboard. Then the page draws the line with
  the same look and timing as the approved reference (the regression tag-code run checks this).
- **The tag code stays in the kit.** The switch is read from `chapter_tags` in `engine/data.js` (as `SHOW_TAGS`) and passed
  to the chapter code by `engine/core.js`. `engine/chapters.js` does the hiding and drawing: when the switch is false, the
  line is given the `hide` style (`display: none`), so no text is written to it and it takes no space.
- **The caption pop is not changed.** The 0.08 s caption transition stays in the kit page and in the video.

## Stars (the `stars` switch)

The background stars are the 1,200 small dots that drift across the whole flight path behind the sets. A top-level
setting in the storyboard turns them on or off.

- **Where the setting is:** the top level of the storyboard file, as `"stars": true` or `"stars": false`.
- **Default: drawn.** If the field is left out, the stars are drawn exactly as before (the chameleon storyboard leaves it out,
  so its picture is unchanged).
- **Only true or false.** Any other value is refused. The checker (`tools/storyboard.cjs`) says, for example,
  `stars: wrong value "yes" (expected true or false ...)`. The page shows its error box with
  `"stars" has the wrong type (expected true or false)`.
- **To hide them** in another video, set `"stars": false`. Nothing else changes: the stars are the only thing the switch
  removes.
- **How it works.** `engine/data.js` reads the switch (as `STARS`, true unless it is false). `engine/core.js` passes it to the
  legacy scene (`scenes/chameleon_legacy.js`), which skips the stars when it is false.
- **Tests.** `tests/stars.test.cjs` checks the switch with the real scene code: no stars with false, one set of 1,200 stars
  when left out or true, the same star positions either way, and the refusals above.

## Make the video (MP4)

1. Run:
   `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 4 --out render/chameleon-1080.mp4`
2. Width, height, frames per second and length come from the storyboard (1080 x 1920, 30 fps, 61.03 s).
   Add `--width 540 --height 960` for a quick small test, or `--duration 2` for a short clip.
3. `--chunks 4` renders four parts at the same time. On a machine with few CPU cores, use 1 or 2. The final group 0
   render used `--chunks 2`, because a 4-chunk run did not finish (reason not recorded in a log; stage 2 report, section 2.3).
   `--work <folder>` (optional) holds the part files; a relative folder works, because it is made absolute first.
   `--method` (optional, default `cdp-jpeg`) must be one of `png`, `jpeg`, `cdp-jpeg` or `raw`.
   Every option that takes a value must be followed by one. Mistakes on the command line (a flag with no value, an
   unknown option, a missing `--storyboard` or `--out`, a storyboard file that does not load, a bad `--method`) stop the
   run with a `USAGE:` line and exit code 2, with no stack trace.
   Numeric options are checked before anything is rendered. A bad value stops the run with a `USAGE:` line and exit
   code 2, and no folder or video is made. The rules: `--chunks` a whole number of 1 or more; `--duration` above 0;
   `--fps` a whole number above 0; `--width` and `--height` whole, even numbers above 0 (the video format needs even
   sizes); `--quality` 1 to 100; `--crf` 0 to 51; `--raf` and `--start-sec` (0 or more, `--raf` whole); `--dpr` above 0.
   The duration and frames per second must give at least 1 frame, and `--chunks` cannot be more than the frame count.
4. The last line printed is `RENDER_DONE ...`. A full render of the chameleon video is 1831 frames.
   The chameleon video has no chapter tag line (the setting is `false`). Its frames are otherwise
   meant to match the approved video, but the MP4 files cannot be compared frame by frame, for two reasons:
   - Two runs of the unchanged reference renderer did not match either: 1140 of 1831 decoded frames differed (measured in
     the stage 1 report, section 2.4). The most likely cause is the caption word transition (0.08 s). A frame captured just
     after a word starts can catch that word mid-transition. The video encoder then probably carries a small difference
     into the frames after it; that last step was not measured on its own.
   - The chameleon video now differs from the reference by the missing tag line on purpose.
   So to check the video, compare its frame count and its length (1831 frames, about 61.03 s), and look at a few frames.
   To check pictures, use the regression tool.
   The renderer does not switch the transition off, so the video keeps the 0.08 s caption pop (see the decision in the
   stage 1 report, section 5).
5. Before any frame is drawn, the tool checks that the voice file named in `meta.audio` is beside the storyboard. If it is
   missing, the tool stops at once with `RENDER ERROR: voice file named in the storyboard not found: <path>` and exit code 1.
   Nothing is rendered and no output folder is created. `--no-audio` skips this check, because that mode does not use the
   voice file.

## Stills (`tools/still.cjs`)

The stills tool draws single frames of a storyboard as PNG pictures. It uses the same page as the video, so the captions and
the tag line are in the picture, as they are in the video. Run it from the `kit` folder:

```
node tools/still.cjs --storyboard storyboards/sky-blue/stills/planet_atmosphere.json --time 2 --time 7.9 --time 49 --out render/stage3-stills
```

- `--storyboard <file>`: the storyboard. It is checked first, as the renderer checks it.
- `--time <seconds>`: a frame. Give it once for each frame. It must be from 0 to the storyboard's duration, and no time may be given twice.
- `--out <folder or .png file>`: a folder gives one file per time, named `<storyboard name>-<time>.png` (for example `planet_atmosphere-7.9.png`). A single `.png` file is allowed only with one `--time`.
- `--width` and `--height` (optional): whole, even numbers. Left out, the size is the storyboard's canvas (1080 by 1920 for the sky-blue stills).
- `--chrome <path>` (optional): the Chrome to use (otherwise the same lookup as the other tools).
- Exit codes: 0 = done; 2 = a mistake on the command line (a `USAGE:` line, nothing rendered); 1 = the storyboard or the page failed. A page error stops the tool with exit 1; other browser messages are printed as `WARNING` lines.
- One browser is started for all the times. Each picture is taken the way the video frames are: after the time is set, two animation frames pass and the fonts are waited for.
- Tests: `tests/still.test.cjs` (the command-line checks and file names, and one real render of a small storyboard).

## Run the regression check

The regression check compares the frozen reference page (`render_test/index.html`, never edited) with the kit page.
Run it from the `kit` folder. By default it does TWO runs, one after the other, and the command passes only if both pass.

**The two runs**

- **Main run (`main`):** the chapter tag line is hidden in BOTH pages. The reference is hidden by a style the harness adds
  in memory (`#tag{display:none !important}`, in `tools/common.cjs`, `TAG_HIDE_CSS`); the reference file is not changed.
  The kit page hides the line because its storyboard says `chapter_tags` is false. This run checks the picture and
  captions everywhere else.
- **Tag-code run (`tag-code`):** the tag line is VISIBLE in BOTH pages. The reference is not touched at all. With
  `--storyboard`, the harness sets the kit page's `chapter_tags` to true in memory, only for this run (the storyboard file
  is not changed). This run checks the tag line's text, opacity and position against the reference.
  Why two runs: the main run cannot see a wrong tag text, because the line is hidden on both sides. The tag-code run is
  the one that catches it. A test proves this (a copy with one chapter text changed fails the tag-code run and passes the
  main run).

Each run writes into its own folder inside `--out`: `render/regress/main/` and `render/regress/tag-code/`. Each folder
has its own `regress-report.json`. The summary at the end says how many runs passed.

**Tag probes (tag-code run only).** The main run uses the standard timestamps. The tag-code run adds the tag probes: for
each chapter, three moments, which are the middle, a point 0.15 s after its start (the fade-in, where the tag opacity is
0.5) and a point 0.12 s before its end (the fade-out, where the opacity is 0.48). The probe offsets (0.15 s and 0.12 s) were
chosen so that the fades are really sampled. 17 chapters give 51 probes. The last chapter ends at
61.2 s, so its fade-out probe is at 61.08 s, a little past the 61.03 s end of the audio; no video frame reaches it, but the
page draws it. The probes are not added when you give `--times` or `--after-words` (those lists are used exactly as given).
When no `--storyboard` is given (the frozen reference case), the probes come from the chameleon storyboard, which has the
same chapter times as the reference.

**Commands**

1. Default check (both runs; 22 standard timestamps, plus 51 tag probes for the tag-code run; small size, 540 x 960):
   `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json`
2. One run only: `--only main` or `--only tag-code`. Use `--only main` for a built page (see below).
3. Every second through the video: add `--every 1`. Every 2 seconds: `--every 2`. Every 0.1 second: `--every 0.1` (611
   frames). With `--every`, the tag-code run also adds the tag probes.
4. Full size (1080 x 1920): add `--full`.
5. Specific timestamps: `--times 8,8.5,45`. Used exactly as given in both runs (no tag probes are added). An empty entry
   (for example `8,` or `8,,9`) is refused with exit code 2.
6. Dense check, just after each caption word starts: `--after-words 0.03` takes every caption word's start time plus
   0.03 s (165 frames for the chameleon). It needs `--storyboard`, and cannot be combined with `--times` or `--every`.
   Like `--times`, it adds no tag probes.
7. Quick check, captions only: `--captions-only` skips the pictures. It compares the caption text, the chapter tag line
   and the state of every caption word at each timestamp. Both runs still happen (unless you pass `--only`). It cannot be
   combined with `--full`, `--tolerance` or `--max-pct`.
8. Optional: `--ref-storyboard <file>` gives the reference page its own storyboard data. The default is none, because the
   frozen reference page does not read data. `--ref <html>` and `--cand <html>` choose other pages.
9. Read the output. Each run prints a header with its settings (where the tag line is hidden or shown, and what
   `chapter_tags` the kit page used). Each row shows the number of differing pixels, the largest difference, whether the
   caption check matched, whether the tag line is shown or hidden, and the word that is highlighted in the reference. A
   row that fails prints the caption check's own reason under it. Then `RUN <name> RESULT: PASS` or `FAIL` for each run,
   and the final `REGRESS PASS` or `REGRESS FAIL` line.
10. For each failing frame, pictures are written to the run's folder: `diff_<time>.png` (differing pixels in red, only when
   the two pictures are the same size) and `side_<time>.png` (reference on the left, kit on the right). The time is
   written with 3 decimals and a `_`, for example `8_000` for 8 s. If the two pictures are different sizes, only the
   side-by-side picture is written, and the row shows both sizes. The full report is `regress-report.json` in the same
   folder.
11. Images from earlier runs: the tool deletes only the `diff_*.png` and `side_*.png` files it wrote in an earlier run.
   Those names are listed in `regress-written.json` in the same folder. Any other `diff_*.png` or `side_*.png` file in the
   folder is never deleted or overwritten: the run stops with exit code 2 and names the file it found, before any run
   starts. Move that file out of the folder, or pass a different folder with `--out`. The default folder `render/regress/`
   is only used by this tool.

**Built pages.** A page made by `build.cjs` carries its own copy of the storyboard, so the harness cannot change its
setting. Use `--only main` for `kit/build/chameleon.html`. If you give `--storyboard` with a built page to the tag-code
run, the run stops with exit code 2 and says why. Without `--storyboard`, the tag-code run compares the built page as it
is; its tag line is hidden, so that run fails. That is correct: it shows the line is not drawn.

**Baseline without the kit.** `--only tag-code --cand <copy of the reference>` compares the reference with an unchanged
copy of it. Both pages show the tag line, and nothing is changed. The stage 1 report has this baseline's result.

### Pass rule (strict by default)

The default pass rule is strict, and it is the same in both runs. A frame passes only if both of these hold:

- **Zero differing pixels.** The defaults are `--tolerance 0` (any difference in any colour channel counts) and
  `--max-pct 0` (no differing pixel is allowed). Every default run is therefore an identical-render check.
- **The caption check matches:** the caption text, the chapter tag line (its text, opacity and position while it is
  shown, or "hidden"), and the state of every caption word (including which word is highlighted) are the same in both pages.

With the CSS motion switch on (the default, see below), the reference page compared with itself passed every time in the
runs made for the stage 1 report. With the switch off (`--keep-motion`), the same comparison failed at random (31 of 165
dense frames in one run). Numbers are in the stage 1 report, section 2.3.

Noise tolerance is opt-in only. It is for a future case where the reference itself stops being deterministic. To use it,
pass `--tolerance` and/or `--max-pct` yourself (for example `--max-pct 0.1`). Any run with those options prints a
`NOTE: noise tolerance is ON` line, and its result is not an identical-render result.

Exit codes: `0` = every run passed, `1` = a frame failed or a page logged an error (in any run), `2` = setup problem (bad
option, an option with no value (`USAGE: <option> needs a value`), missing file, the page showed its error box because it
had no storyboard or an invalid one, the `--out` folder holds image files the tool did not write, or a built page cannot
take the storyboard setting).

### CSS motion switch

The caption words change size and colour with a CSS transition of 0.08 s (`transform` and `opacity` in the page's
`.w` rule). A capture taken a few frames after a word starts can land in the middle of that transition. Two renders of the
same moment can then differ, and the difference depends on timing.

"The switch" is the regression tool's setting that turns CSS motion off in both pages. It is ON by default. `--keep-motion`
switches it OFF, so CSS motion runs.

- **Regression tool, default: the switch is ON for both pages, in both runs.** Before each comparison, the tool switches CSS
  transitions and animations off in both pages (a style added before the page loads, in `tools/common.cjs`,
  `NO_MOTION_CSS`). Each run prints this with the reason. The reference file is not changed.
- **What this means for a change to the caption transition itself:** a default run would NOT catch it, because the
  transition is switched off before the pictures are taken. If you change the `.w` transition (its length or what it
  animates), run with `--keep-motion` to see the change. Such a run prints a `NOTE: CSS motion is ON` line, and its result
  is not an identical-render result (the switch-off results are the identical-render ones).
- **`--keep-motion`** turns the switch off, so the transition runs as it does in the real renderer. A run with it prints a
  `NOTE: CSS motion is ON` line, and its result is not an identical-render result.
- **The renderer (`tools/render.cjs`) does not use the switch.** Its frames are captured as the reference renderer captures
  them, with the transition running. That keeps the video the same as the approved one.

Decision for Jacob (not made): whether the renderer should also switch the transition off. That would make every frame
of the video repeatable, but it would remove the 0.08 s caption pop, so the video would look different. Until he decides,
the video keeps the transition.

Other sources of run-to-run change were checked and not found in the pages: CSS animations, web fonts, images, the
`requestAnimationFrame` loop (it does not draw while frames are captured), the player's clock (`performance.now`, used only
by the live player), `Date`, `crypto`, and `Math.random` (not called by the page; the tool still seeds it). Details: the
stage 1 report, section 2.5.

### Fonts and page load

- The kit tools (`regress.cjs` and the render worker in `render.cjs`) wait for `document.fonts.ready` once when the page
  opens, and again before each picture is captured (the `raw` capture method of `render.cjs` reads the canvas directly
  and has no such wait).
- The frozen reference renderer (`render_test/render_fast.cjs`) does not wait for fonts at all. This is a difference
  between the reference renderer and the kit tools. The page uses the system font, so no font is loaded from the web, and
  the baseline run (reference against an unchanged copy) passes with the kit's wait in place.
- Page loads wait up to 120 seconds (not the 30 second default), because several Chrome windows at once (as in `npm test`)
  can make a load slow, and the reference page loads three.js from the internet.

## Caption-text rule

This rule applies to the template and to every later module (engine and scene code) in the kit. The code must not contain:

- **(a)** any chapter text from any storyboard;
- **(b)** any run of 3 or more consecutive caption words from any storyboard (case and punctuation are ignored, so
  "No paint, no dye" matches "no paint no dye");
- **(c)** the video's duration literal (for the chameleon video, the number `61.03`, or `61.030`).

Single ordinary words in code comments, variable names and asset names are allowed (for example "physics", "antenna").

Enforced by: `tests/storyboard.test.cjs`, test "Caption-text rule: every file under kit/template has no chapter text, no run
of 3 caption words and no duration literal, for every storyboard". The rule itself is in `tests/caption-rule.cjs`. The test
checks every word source in `storyboards/` (each `storyboard.json`, each `words.json` word list, and each `stills/*.json`, so the real words of a video are enforced before its final storyboard exists) against EVERY file under `template/` (index.html, engine/, scenes/ and any folder
added later), one file at a time and also all files joined together (so a phrase split across two files is found). Two more
tests check the scan itself: one plants a chapter text in a sub-folder, one plants a phrase split across two files, one plants a run of 3 sky-blue words in a scene file, and
"the Caption-text rule check catches planted violations" runs the checker on small planted examples of each kind of
violation (and on allowed cases).

What the check does NOT catch (these are limits of a text check, not bugs to fix in stage 1):

- **Joined words.** Text run together into one word, such as `whatifchameleons`, is not seen as "what if chameleons".
- **Split statements.** A run of words split across two code statements or variables, such as `let a = "what if";`
  followed by `let b = "chameleons";`, is not seen as one run.
- **Other forms of the duration.** `61.03` and `61.030` are caught, and so is the exponent form `6.103e1`. Other ways
  of writing the same number (for example `60 + 1.03`, or a number built from a string) are not.

So a pass is a guard that catches the common ways of copying text or the duration into code. It is not a proof that the
rule is met. Later stages should keep these limits in mind when they review code by hand.

The rule applies to the template and to every later page module (engine and scene code). It does not apply to the tools in
`tools/` (for example the frozen duration in `tools/regress.cjs`, a default used only when no storyboard is given).

The template scan covers every file under `template/` automatically (index.html, engine/, scenes/ and any folder added
later), so a new template file needs no change to the test. The test also checks each storyboard against every file.

Known (camera group): the literal `61.1` is no longer in the template. The frame clamp in `engine/core.js` and the camera's last key now read one storyboard value (the last key of the camera section, see "Camera"). That value is not the duration (61.03), so this rule would not flag it either way.

## Checking a storyboard (`tools/validate.cjs`)

Run it from the `kit` folder, with the storyboard's path:

```
node tools/validate.cjs storyboards/chameleon/storyboard.json
```

- **Exit code 0:** the file is valid. The last line is a short OK line, for example
  `OK: storyboards/chameleon/storyboard.json is valid (8 scenes, 165 words, 61.03 s, 32 camera keys).`
- **Exit code 1:** the file is not valid. Every problem the validator can find is printed in one run, one per line,
  on the error output (stderr), in this form:
  `  - PATH: what is wrong and what is allowed.`
  A problem that would otherwise repeat itself is said once (a bad duration is not compared with every word, for example).
  The checks that do not need caption words still run. The checks that do need word times are listed under "Not checked"
  (see "Bad word entries" below), so there is no list of follow-on messages.
- **Exit code 2:** a usage problem, with a plain message and no stack trace: no file given, more than one file given, a file
  that does not exist, an empty path (`""`), a folder given instead of a file, or a file the system will not read.
- **Bad JSON** (a missing comma, brace or colon): the path is `(whole file)`, and the line and the column of the mistake
  are given, for example `(whole file): line 3, column 10: not valid JSON (Expected ':' after property name)`.

**How to read a path.** Dots separate fields. `[n]` is a list item, counted from 0, so `scenes[0]` is the first scene.
Examples:

- `scenes[3].params.can.color`: the paint can's colour in the fourth scene.
- `camera.keys[5].at`: the time of the sixth camera key.
- `tracks.wavelength.keys[3].at`: the anchor of the fourth key of the `wavelength` track.
- `meta.duration`: the duration in `meta`.
- `(whole file)`: the file as a whole.

**What is checked.** The same checks the page and the tools run, plus a few more:

- the JSON syntax, and unknown fields in the top level, `meta`, `captions`, `words`, `chapters` and `sets` (the page would
  ignore them silently; the validator reports them, so a typo such as `meta.fsp` is caught);
- every section's own check, the page's own code: `tracks`, `lights` and `camera` (`plan()` in each engine file);
- every scene: its `type` (it must be one of the scene types the page knows; the message lists them), its `window`, its
  `set` (one of A, S, L, T, P), and its `params`, through the scene module's own `plan()`. The same code runs when the page
  builds the scene;
- every word anchor, in every section, resolved against the caption words (a word that is not in the captions, or an
  `occ` that is too big, is reported with the anchor);
- track names: a scene's `track` and `lights.physics.track` must name a track in the `tracks` section;
- scene order: at most one `lattice`; `light_rays` after the `lattice`; `meter_gadget` before `prop_bust` (the README's
  "Order matters" rule);
- the camera's last key is at or after the duration;
- an empty `scenes` list is refused (leave the section out for no scenes).

**The page's own rules are the same code.** `timeline.planList` (in `engine/timeline.js`) checks each scene entry, and
`build()` on the page throws the first of its problems, so the validator and the page cannot disagree about those.
Three of the rules are checked by the validator only: the empty `scenes` list, the order of `meter_gadget` and `prop_bust`
(the page draws the lid with a different material instead of refusing), and the unknown fields in the top-level sections.
The page does not refuse these, so a file the validator refuses may still load in the page.

**Bad word entries.** A word that is wrong (not an object, text that is not text, a missing or negative time, a start after
the end of the video, or a start out of order) is reported once, at its own path. Every other check still runs, so an
unrelated error (a bad `lights.blend`, a bad camera `mode`, a bad track value) is reported too. The words are then used with
each bad entry replaced by a placeholder that no word anchor can match. A well-formed word anchor that does not resolve
against those words is replaced by a plain time (the last time that did resolve in its section, plus 0.001 s), so the
checks after it still run. A well-formed word anchor that resolves, but may have lost an occurrence to a bad entry with the
same word, is replaced in the same way. Each replaced anchor is listed under **Not checked** with its path and the time.
A message is listed under **Not checked** (not reported as a problem) only when it depends on a replaced time: it names a
replaced path, or it is an order or window message whose involved anchors include a replaced path. Everything else is a
problem: a plain time that is negative, a malformed anchor (a bad `occ`, `edge` or `offset`), or an order error between
two anchors that were not replaced. One bad value gives one problem line at its path, so `N problem(s)` counts each mistake
once.

**Known limits.**
- *One error per plan.* A section's check (a scene module's `plan()`, the camera, tracks or lights) stops at its first error,
  so a second independent error in the same plan is not reported while the first is present. This is the same without bad
  words, and it is the only reason a problem of a mistake in one place can be missing when another mistake in the same plan
  is present.
- *Bad dependencies.* A bad `sets` value, a bad `meta.duration`, a bad tracks section and a bad word text no longer hide other
  sections' problems. Each is replaced in a copy for the checks that use it, and the dependent check is listed under Not
  checked when it cannot run (for example, the last-key-versus-duration check when the duration is not a number above 0). The
  camera's end check runs on the keys alone, so a shake or orbit problem cannot hide it.
- *A routed stop.* With bad words, a replaced anchor can produce an order or window message that is listed under Not checked.
  That message still stops its plan (see the first point), so an independent error later in the same plan can be missing
  from the output. The bounded cross-section fuzz (validate.test.cjs, 300 pairs, fixed seed) finds none, but a larger
  run (3,000 pairs) finds a few such cases; the numbers are in report section 20.14.
- *One line per word entry.* A word entry with two bad values reports the first in document order, so the second is not
  listed (for example, an end before its start and a start after the end of the video).

**Not checked.** After the problems, the CLI prints a `Not checked` section: one line per check that was skipped or not
trusted, with its path. These lines are not counted in the `N problem(s)` total, and they do not change the exit code (1
when there are problems). The first line of the section is `words`, which says the word anchors were resolved with the bad
entries replaced. Fix the problems, then run the validator again to check the listed items.

**What it does NOT check.** The picture (whether a shot or colour looks right); whether the voice file exists (the render
checks that); whether a scene's window lies inside the video (the page shows nothing outside it); and what a check does
after its first problem: a scene's params and the camera's keys stop at the first bad value in that one section, so a
second bad value in the same scene or camera shows up only after the first is fixed.

**The tools use the same checks.** `tools/build.cjs`, `tools/render.cjs` and `tools/regress.cjs` load a storyboard
through `tools/storyboard.cjs`, which runs the validator too. A file that fails here is refused by those tools as well,
with the same messages.

**The schema.** `schema/storyboard.schema.json` is the JSON Schema of a whole storyboard. It is generated by
`node tools/make-storyboard-schema.cjs` from the scene modules' `schema` objects and the engine's `schema` objects, so
the two cannot drift; `tests/validate.test.cjs` checks that the file equals what the generator makes. Do not edit it by
hand: change the module, then run the generator.

**Broken examples.** `tests/fixtures/broken-storyboards/` holds 21 files: `00-control-valid.patch.json` (the valid control),
`01-â€¦` to `18-â€¦` (18 patch files, each a small patch on the chameleon storyboard, whose `about` line says what is broken),
`19-bad-json.txt` (a raw file with a syntax error), and `expected.json`. So there are 19 broken storyboards (the 18 patches
and the bad-JSON file) and one control. `expected.json` says, for each file, the exit code, the path and the message fragment
the CLI must print.

### Strict mode (`--strict`)

**Stage 4 must call the validator with --strict.** Normal mode (no flag) checks what it always checked. Strict mode runs the
same checks, then the stage 2 handoff rules for overlap, scene lengths and coverage. The flag may come before or after the path:

```
node tools/validate.cjs storyboards/chameleon/storyboard.json --strict
node tools/validate.cjs --strict storyboards/chameleon/storyboard.json
```

The rules (the code is `tools/validate-strict.cjs`):

| Rule | What is refused | Where the number comes from |
|---|---|---|
| Overlap flag | Two scenes shown at the same time, unless the **later-listed** scene of the pair has `"overlap": true` | The flag name `overlap` is in the handoff (`kit/handoffs/02-stage2-scene-library.md`). |
| Overlap length | A flagged overlap longer than **4 s** | The handoff's 4 s is its own default, and the handoff asks for it to be flagged. |
| Scenes at once | More than **2 scenes** shown at one moment | The handoff: an overlap of more than two scenes at once is refused. |
| Scene length | A scene shorter than **1 s** or longer than **20 s**, unless it has `"length_ok": true` | The handoff's two numbers are its defaults, and it asks for them to be flagged. The flag name `length_ok` is mine: the handoff does not name one. |
| Coverage | Any part of 0 to `meta.duration` that no scene is shown in (a gap), and any frame that no scene is drawn on (see "Frame coverage" below) | The handoff: every second of the video is covered by some scene. The frame check is mine. |

How the rules read:
- **"Shown"** is the page's own rule: a scene is shown at time t when `from < t < to` (and at t = 0 for a scene that starts at 0).
  The `from` and `to` are the window times the page works out from the anchors (the same `planList` the page uses).
- **Overlaps and crowding are counted inside the video** (0 to `meta.duration`). Nothing after the end is counted.
- **Which scene needs the flag.** The handoff says a scene may overlap "the previous scene" only if it has the flag. This check
  asks for the flag on the later-listed scene of every pair that overlaps, not only the scene right before it. That is stricter
  than the handoff's wording; say if you want the narrower rule.
- **`length_ok` exempts both limits** (short and long), because the handoff says "unless flagged" for both.
- **Float noise.** A length or an overlap within 0.000001 s of a limit is not a problem. A gap shorter than 0.000001 s is not a
  gap.
- **Frame coverage.** Coverage is also checked at every frame. The renderer draws frame k at k / fps, for k from 0 to
  round(duration Ã— fps) âˆ’ 1, and a scene is drawn at time t only when `from < t < to` (or at t = 0 for a scene that starts at 0).
  So two scenes that only touch (one ends at 12 s and the next starts at 12 s) leave that frame with nothing drawn, and the check
  reports it, with the time, the two scenes and the advice (make the later one start slightly earlier AND add
  `"overlap": true`, or move the shared boundary to a time that is not a frame time). Touching at a time that is not a frame time (for example 12.01 s at 30 fps) is fine. `fps` is `meta.fps`;
  if it is not a whole number above 0, the frame check is listed under "Not checked".
- **Problem lines** have the same form as normal mode: `PATH: what is wrong and what is allowed`. The problem count includes the
  strict problems. Exit codes are the same: 0 valid, 1 not valid, 2 usage.
- **Usage.** `--strict` may be given once. Any other option that starts with `-` exits 2 with the usage line. `--help` prints usage (exit 0).
- **Not checked.** The strict checks use the scene windows, and the windows use the caption words. If a caption word has a
  problem, every strict window check is listed under "Not checked" (not reported). If one scene's window cannot be resolved,
  that scene's length and overlap are listed under "Not checked", and so is the coverage check (a gap there could be a false alarm).

**The flags in the page and in normal mode.** `"overlap"` and `"length_ok"` are optional scene fields that the page
(`engine/timeline.js`, `planList`) accepts, and normal mode accepts them too. They must be `true` or `false`; `false` is allowed.
Any other value is refused at the flag's own path, for example `scenes[1].overlap: "overlap" must be true or false (you gave "yes")`.
The page ignores them for drawing: a storyboard with flags builds and renders exactly as the same storyboard without them. Only
`--strict` reads them for the rules above. So a stage 4 storyboard with the flags builds, renders and passes `--strict`.
Any other unknown scene field is still refused, with the same message as before (its list of allowed fields does not
include the two flags). A near miss of a flag name (for example `overlp`) gets a hint: `Did you mean "overlap"?`.

**The chameleon fails strict mode on purpose.** It was written before these rules, and it breaks them. Its `character_stage`
and `interaction` scenes each run 0 to 62 s, which is longer than 20 s and has no flag (the video itself is 61.03 s). Its
`lattice` and `light_rays` scenes both run 16.4 to 40.2 s, a 23.8 s overlap with no flag. Several other scenes overlap those,
and more than two scenes are shown at one moment from 5.6 s to 56.6 s. The most shown at one moment is six, and only from 38.2 s to
40.2 s. The chameleon storyboard is not changed. Its strict output has 43 problem
lines. The first lines (real output):

```
storyboards/chameleon/storyboard.json has 43 problem(s). Each line is PATH: what is wrong and what is allowed.
  - scenes[0].window: lasts 23.8 s (from 16.4 s to 40.2 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[1].window: lasts 23.8 s (from 16.4 s to 40.2 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[2].window: lasts 62 s (from 0 s to 62 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[5].window: lasts 62 s (from 0 s to 62 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[1].overlap: is shown at the same time as scenes[0] (lattice) from 16.4 s to 40.2 s, but this scene has no "overlap": true flag. ...
```

The full output is pinned in `tests/fixtures/strict-storyboards/chameleon-strict.expected.txt`. The cases (valid, each rule
broken, and several errors at once) are in `tests/fixtures/strict-storyboards/` with their expected results in `expected.json`.
The test file is `tests/validate-strict.test.cjs`.

## Run the tests

From the `kit` folder, run `npm test`. There are 842 tests in thirty-one files: `tests/camera-named.test.cjs` (64), `tests/describe-value.test.cjs` (26), `tests/anchors.test.cjs` (33),
`tests/tracks.test.cjs` (28), `tests/wavelength-track.test.cjs` (12), `tests/colors.test.cjs` (33), `tests/timeline.test.cjs` (19), `tests/prop-bust.test.cjs` (18),
`tests/meter-gadget.test.cjs` (17), `tests/interaction.test.cjs` (17), `tests/build.test.cjs` (20), `tests/chapter-tags.test.cjs` (10),
`tests/regress.test.cjs` (21), `tests/render.test.cjs` (10), `tests/storyboard.test.cjs` (23), `tests/character-stage.test.cjs` (19), `tests/layer-stack.test.cjs` (18),
`tests/character-pair.test.cjs` (20), `tests/lattice.test.cjs` (16), `tests/light-rays.test.cjs` (20), `tests/lights.test.cjs` (68), `tests/camera.test.cjs` (72) and `tests/validate.test.cjs` (92) and `tests/validate-strict.test.cjs` (34, strict mode), `tests/stars.test.cjs` (10), `tests/planet-atmosphere.test.cjs` (22), `tests/earth.test.cjs` (9), `tests/particle-field.test.cjs` (36), `tests/spectrum-split.test.cjs` (28), `tests/path-compare.test.cjs` (23) and `tests/still.test.cjs` (4: 3 without a browser, 1 with one). That is 780 tests without a
browser (anchors, tracks, wavelength-track, colors, timeline, prop-bust, meter-gadget, interaction, character-stage, layer-stack, character-pair, storyboard, lattice, light-rays, lights, camera, camera-named, describe-value, validate, validate-strict, stars, planet-atmosphere, earth, particle-field, spectrum-split, path-compare, and the 3 non-browser tests in still) and 62 with a browser (build 20,
chapter-tags 10, regress 21, render 10, and the one browser test in still). 780 + 62 = 842. The four files that start Chrome are build, chapter-tags, regress and render; still.test.cjs also starts one. The test script lists
these files by name: when you add a new test file, add it to the `test` line in `package.json` as well. The build, regress,
chapter-tag and render tests start Chrome or run the tools, so the browser files take several minutes. Run one file at a
time. The times below are from the latest logs: the build test took 7.9 s (`browser-build-fix7.txt`, 7.86 s, the last
re-run), the chapter tags 327.9 s (`browser-chaptertags-fix5.txt`), regress 145.0 s (`browser-regress-fix5.txt`) and render
25.0 s (`browser-render-fix5.txt`); the last three are from the earlier fix-5 round. Each time is a single run, not an average.
The chapter-tag file is the slowest.

Test folders: tests that need a temporary folder make it with `tests/temp-dirs.cjs`. Each folder is removed when its test
file finishes, whether the tests passed or failed.

The chapter-tag tests cover: the validator (true, false, left out, and the refused values), the page's error box for a
wrong value, the hidden default, the tag line being hidden in every one of the 1831 frames (f = 0 to 1830, t = f / 30),
the caption words, their text, state and boxes being the same with the tag line hidden and shown at every one of those
frames, the tag text, opacity and transform matching the reference at chapter times, the tag-code run covering all 17
chapters, and the broken-tag copy failing the tag-code run while passing the main run.

Command-line checks: every option that takes a value is tested with the value missing (last on the line, or another
option right after it). Negative numbers such as `-1` get their own message.

## Add a new video (stage 1 level)

1. Make a folder `storyboards/<name>/`.
2. Put the narration in it as a `.mp3` file and name it in `meta.audio`.
3. Copy `storyboards/chameleon/storyboard.json` and change the title, duration, words, chapters and caption style.
   Each word needs `text`, `start` and `end` in seconds. Each chapter needs `text`, `start` and `end`.
   Decide whether the chapter tag line should show: set `"chapter_tags": true` or `"chapter_tags": false` (left out means false).
   Decide whether the background stars should show: `"stars": false` hides them (left out means drawn; see "Stars").
4. Check it with `node tools/build.cjs --storyboard storyboards/<name>/storyboard.json --out-dir build/<name>`.
   Any problem is printed with its field, for example `words[3].start: missing`. A bad `--name` (one with a folder part,
   `..` or `:`) is refused with exit code 2.

Note: stage 1 only changes data. The scenes (camera moves, lights, the chameleon) are still written into
`template/index.html`, so a new video would show the chameleon scenes with new captions. Scene types come in stage 2.

## Build options

`tools/build.cjs --storyboard <file> [--name <name>] [--out-dir <folder>]`

- `--name` is a plain file name. It may not contain `/` or `\` (folder parts), `..` or `:`. Any of these is refused with
  `USAGE:` and exit code 2, and nothing is written. This stops a name from writing outside `--out-dir`.
- Every option takes a value. If the value is missing (the option is last, or another `--option` comes right after it),
  the tool stops with `USAGE: <option> needs a value` and exit code 2, and writes nothing. The same rule holds for the
  renderer and the regression tool (one shared helper, `optionValue` in `tools/common.cjs`). A value such as `-1` is
  not a missing value: it reaches the option's own check.
- Exit codes: `2` for a usage problem (a flag with no value, an unknown option, a missing `--storyboard`, a bad `--name`,
  or a storyboard that does not load), `1` for a build problem (for example the voice file named in the storyboard is
  missing), `0` when it works.

## How the page is put together (stage 2, group 0)

`template/index.html` lists its script files in the order they run. Each file is a plain script (not an ES module):

| File (in `template/`) | What it does |
|---|---|
| `engine/data.js` | Reads the storyboard (`window.STORYBOARD`), checks the fields the page needs, and shows the error box if one is wrong. |
| `engine/math.js` | `clamp`, `sstep`, `lerp`, `seg`, `lin`, `kf` (eased keyframes), `hash`. Moved unchanged. `popE` (the pop-in curve) was added in group A, moved from the chameleon scene. |
| `engine/anchors.js` | Word anchors: turns an anchor into a time in seconds (see "Word anchors"). |
| `engine/tracks.js` | Named number tracks: keys, easing, holds, a step mode, the cosine tail, `value(name, t)`, and the storyboard `tracks` section (`plan`, `defineAll`, the schema) (see "Number tracks"). |
| `engine/colors.js` | The wavelength colour rule (`wlHue`, `wlColor`), reading colours written as text, numbers or common colour names (`parseColor`), the name table (`NAMED`), and palettes (`makePalette`, `buildPalettes`). |
| `engine/lights.js` | The lights (stage 2, lights group): `plan` checks the storyboard's `lights` section, `build` makes the key, rim and ambient lights and adds them to the scene, and `update(t, target)` sets them for a frame (the moods, the physics tint, the rivals' flash and the finale rim). See "Lights". |
| `engine/camera.js` | The camera (stage 2, camera group): `plan` checks the storyboard's `camera` section (the path, the view, the shake and the finale orbit), and `build` makes the per-frame placement (`update(t)` sets the camera and returns its look-at point, which the lights follow). See "Camera". |
| `engine/captions.js` | Groups the words into caption lines and highlights the spoken word. Moved unchanged. |
| `engine/chapters.js` | The chapter tag line. It shows only when `chapter_tags` is true. Moved unchanged. |
| `engine/timeline.js` | Scene types (`register`), and `build` / `update`: builds each storyboard scene and shows it only inside its window (see "Scene catalogue"). It passes each scene the `materials` and `shared` objects (a scene may publish a value for a later scene, in list order). |
| `engine/core.js` | Start-up, the renderer, the scene and camera objects, `window.__renderAt`, the frame function, the audio clock and the play controls. |
| `assets/sprites.js` | Icon textures and sprite helpers, made once per page (`KIT.assets.sprites(THREE)`). Moved unchanged from the chameleon scene. |
| `assets/chameleon.js` | The chameleon character (`makeChameleon2`) and its shared scale texture, `KIT.assets.chameleon`. Moved unchanged from the chameleon scene (stage 2, group D). |
| `assets/sun.js` | The glowing sun (`KIT.assets.sun.makeSun(THREE, opts)`, giving `{ group, update(t, strength), dispose }`), stage 3. It must load after `assets/sprites.js`, because `sprites.js` replaces the whole `KIT.assets` object (`window.KIT.assets = { sprites }`) and would remove the sun; and before the scenes that use it. In `index.html` it comes after `assets/chameleon.js`. |
| `scenes/meter_gadget.js` | The `meter_gadget` scene module (stage 2, group B). |
| `scenes/prop_bust.js` | The `prop_bust` scene module (stage 2, group A). |
| `scenes/interaction.js` | The `interaction` scene module (stage 2, group C): the red X and the yellow question icon. |
| `scenes/character_stage.js` | The `character_stage` scene module (stage 2, group D): the chameleon on its branch (set A), its backdrop, leaves and finale. |
| `scenes/layer_stack.js` | The `layer_stack` scene module (stage 2, group E): the skin slabs of set S, their labels, granules, swatch and glows. |
| `scenes/character_pair.js` | The `character_pair` scene module (stage 2, group F): the two chameleons of set P, their skin colours, the hearts, bolts, sun and grey pictures. |
| `scenes/planet_atmosphere.js` | The `planet_atmosphere` scene module (stage 3, sky-blue video): the ground view's sea, distant coast (a piece of the Earth asset's land), drifting clouds and sky dome, and the planet view's Earth asset and its air shell. No lights of its own. |
| `scenes/particle_field.js` | The `particle_field` scene module (stage 3, sky-blue video): the molecules, the far molecules, the photons and their scatter, the flashes and halos, the beams, the flood and the backdrop. No lights of its own. |
| `scenes/spectrum_split.js` | The `spectrum_split` scene module (stage 3, sky-blue video): the prism mode (sun, white beam, prism, colour fan) and the waves mode (two waves and the blue sparks). No lights of its own. |
| `scenes/path_compare.js` | The `path_compare` scene module (stage 3, sky-blue video): the Earth (a solid disc), the air shell, the two suns (the `assets/sun.js` object), the dot's horizon line, the noon and low-sun beams, the horizon glow, the blue sparks and the dot. No lights of its own. |
| `scenes/lattice.js` | The `lattice` scene module (stage 2, group H): the crystals, their lines, the glow light and the small chameleon of set L. It publishes its spacing for `light_rays`. |
| `scenes/light_rays.js` | The `light_rays` scene module (stage 2, group H): the white light going in and the coloured light coming out of set L. |
| `scenes/chameleon_legacy.js` | The chameleon video's scene code: now the stars only (the camera is `engine/camera.js`, the lights are `engine/lights.js`), with the parts that moved into scene modules gone (set A is `character_stage`, set L is `lattice` and `light_rays`, set P is `character_pair`, set S is `layer_stack`, set T is `meter_gadget` and `prop_bust`, and the icons are `interaction`). |

The last script tag runs `KIT.core.boot()`. Start-up order: data check, then three.js, then renderer, scene and camera, then
the storyboard's number tracks (group G: `KIT.tracks.defineAll`, before any scene is built), then the scenes (the legacy scene,
then the timeline's scene list), then the captions and tags, then the first frame.

**Why plain scripts.** Chrome does not import an ES module (a file with `import` and `export`) that is opened from disk: the
browser blocks it under `file://` (tested in stage 1). Plain scripts do load from disk, and the renderer and the regression
tools open `template/index.html` from disk. Every script shares one object, `window.KIT`, and each part sets its own name on
it (for example `KIT.math`, `KIT.tracks`). Scripts run in list order, so a file can use anything the files before it set.

**Each pure engine file also works in Node.** The UMD wrapper at the top of `math.js` (and the others) checks whether `module`
exists. In Node it exports the same object; in the page it sets `window.KIT.<name>`. The tests load the files this way.
`data.js`, `core.js` and the scene file need the page (the DOM and three.js), so they are only checked in the browser tests.

**The build keeps one file.** `tools/build.cjs` puts the storyboard and the three.js text at the marker line
`<!-- kit:inject -->` in `index.html`, and replaces every `<script src="...">` tag with the text of that file. So
`build/chameleon.html` is still one file that works offline. The build refuses a script file that is outside the template
folder, or whose text contains `</script` or `<!--`. The renderer and the regression tools do not build: they open
`template/index.html` from disk, and its scripts load from the same folder.

### How to add an engine file

1. Create `template/engine/<name>.js`. Start it with a short comment saying what it does and its format. A pure helper copies
   the wrapper at the top of `engine/math.js`, so it sets `window.KIT.<name>` in the page and exports the same object in Node.
2. Add `<script src="engine/<name>.js"></script>` to `template/index.html`, above any file that uses it.
3. The Caption-text rule already scans every file under `template/`, so the new file is checked with no change. Do not put
   chapter text, three captions in a row, or the duration number in it.
4. If the file is pure (no page needed), add a test file in `tests/` and list it in the `test` line of `package.json`.
5. Run `npm test`, then the default regression (see "Run the regression check").

## Word anchors (`engine/anchors.js`)

An anchor says when something happens, as a caption word or as a plain time:

```
{"word": "reflect", "occ": 1, "edge": "start", "offset": -0.2}   the 1st "reflect", its start, 0.2 s earlier
{"time": 12.3}                                                    12.3 seconds
{"time": 12.3, "offset": 0.5}                                     12.8 seconds
```

| Field | Meaning | Default |
|---|---|---|
| `word` | the caption word (or phrase) to find | required for a word anchor |
| `occ` | which occurrence, counted from 1 | 1 |
| `edge` | `"start"` or `"end"` of the word (for a phrase, the first word's start or the last word's end) | `"start"` |
| `offset` | seconds added to the result | 0 |
| `time` | a plain time in seconds (0 or more). Used instead of `word`. | |

**How words are matched (the rule):** a word is compared whole. Before comparing, the following is removed from BOTH the
anchor and the caption word, and capitals are made lower case:
- apostrophes, hyphens and every other character that is not a to z or 0 to 9 (question marks, commas, full stops, quotes).
  Nothing is turned into a space, so the removal joins the word together.

Examples (all checked by `tests/anchors.test.cjs`):
- "No paint," matches "no paint". "That's" and "thats" both match the caption "That's".
- "chameleon's" matches the caption "chameleons" (and the other way round).
- "mind-blowing" and "mindblowing" both match the caption "mind-blowing". "mind blowing" (with a space) does not match it,
  because it is two words.
- "x-ray" and "xray" match the caption "x-ray". **"ray" does not match it** (it is only part of the word).
- "35" and "3.5" both match the caption "3.5". **"5" does not match it.**
- "surroundings" and "surroundings?" both match the caption "surroundings?".

Limits:
- **Accented letters are removed, not folded.** "cafÃ©" compares as "caf", so "cafÃ©" matches the caption "cafÃ©", but "cafe"
  does not match it. Only letters a to z and digits 0 to 9 are kept, so a word written only in other letters (for example
  Greek) has nothing to compare and is refused as an anchor.
- A caption word with no letters or digits (for example a dash) is not a word. It is skipped when a phrase is matched.

**Phrases.** A word anchor may hold a phrase ("no paint"). It is split at its spaces, each piece is compared the same way,
and the pieces must match consecutive caption words in the same order.

**Counting (`occ`).** `occ` counts from 1. Every occurrence counts, and occurrences may overlap: "no no" occurs twice in
"no no no" (once starting at the first "no", once starting at the second). `occ` 2 of "no no" is the one starting at the
second "no".

**Times.** An anchor's time is the word's start (edge `"start"`) or end (edge `"end"`). For a phrase, the start is the first
word's start and the end is the last word's end. `offset` is added in seconds.

**Anchors cannot point before the start of the video.** A resolved time below 0 is an error for every kind of anchor:
`{"time": 5, "offset": -9}` (which is -4 s) and `{"word": "What", "offset": -0.5}` (which is -0.066 s in the chameleon
storyboard, where "What" starts at 0.434 s) both stop with an error. (The test file uses a small word list of its own, where
"layers" starts at 1.4 s, so `{"word": "layers", "offset": -1.5}` gives -0.1 s there. In the chameleon storyboard "layers"
starts at 8.24 s, so that same anchor is fine there, at 6.74 s.) A result of exactly 0 is allowed. The message names the anchor and where it is used, for example
`scene "lattice": anchor {"time":5,"offset":-9}: it resolves to -4 seconds, which is before the start of the video (0 seconds).`

- Nothing is guessed. A word that is not in the caption list, an `occ` that is too big, an unknown field (for example a
  misspelt `edg`), a bad value, or a time below 0 throws an error. The message names the anchor and where it is used, for
  example `scene "lattice": anchor {"word":"zebra"}: no caption word matches "zebra"`.
- **Long anchors in messages are cut.** An error message shows an anchor as JSON, cut at 120 characters (with `...` after
  it). The cut is in `describeValue` in `engine/math.js`, which `anchors.js` uses for its messages. Only the text of the message
  is shortened; the anchor is still checked in full.

## Number tracks (`engine/tracks.js`)

A track is a named list of keys. `value(name, t)` gives the number at time `t` (seconds).

```
{"at": {"word": "skin", "edge": "end"}, "v": 0.2}
{"at": {"time": 38.405}, "v": 1.0, "ease": "linear"}
{"at": {"time": 42.5}, "v": 0.4, "ease": "step"}
```

- `at`: an anchor (see above). `v`: the number at that time.
- `ease` says how the value moves from the previous key to this one:
  - `"smooth"` (the default): the same eased curve as the page's old `kf()`, bit for bit (tested against the reference page).
  - `"linear"`: a straight line.
  - `"step"`: holds the previous value, then jumps at this key's time. This is the step mode.
- Before the first key the value is held at the first key's value. After the last key it is held at the last value, unless the
  track has a tail.
- **Tail** (optional): `{"kind": "cos", "base": b, "amp": a, "rate": r}` makes the value after the last key
  `b + a * cos((t - last key time) * r)`. Only `kind`, `base`, `amp` and `rate` are allowed; `kind` must be `"cos"`. The
  chameleon's wavelength track uses it after its last key (42.505 s).
- Keys must go strictly forward in time. A repeated time, a bad ease name, a missing `v` or `at`, or a bad number throws an
  error that names the track and the key number, for example `tracks.wavelength, key 3: "v" is missing (a key needs "at" and "v")`.

### The storyboard's `tracks` section (group G)

The storyboard has an optional top-level `tracks` section. Each field is a track name, and its value is an object with
`keys` (the list above, at least one key) and an optional `tail`:

```
"tracks": {
  "wavelength": {
    "keys": [ {"at": {"word": "but", "occ": 1, "edge": "start"}, "v": 0.1, "ease": "smooth"}, ... ],
    "tail": {"kind": "cos", "base": 0.5, "amp": 0.4, "rate": 1.4}
  }
}
```

- Left out = no tracks. Each track is defined by the engine (`K.tracks.defineAll`, in `engine/core.js`) **before any scene is
  built**, so a scene that reads a track (for example `meter_gadget`, which names `"wavelength"`) finds it whatever the order
  of the scenes. A scene that names a track that is not defined stops with a message that names it.
- A name can be defined once per page. The engine checks the whole section first; if one track is wrong, none is defined.
- If the storyboard has no `wavelength` track, the page stops with a message box (under the heading "The scene could not be built.") before the first frame: the lights check at build time (`engine/lights.js`, named error "lights.physics.track: no number track named "wavelength" is defined"), and `lattice`, `light_rays` and `meter_gadget` each check their own track name when they are built. The lights' check is tested in `tests/wavelength-track.test.cjs` (in a sandbox) and `tests/lights.test.cjs`; the three scenes' checks are tested in `tests/lattice.test.cjs`, `tests/light-rays.test.cjs` and `tests/meter-gadget.test.cjs`. The message box itself is a browser behaviour, checked by reading `engine/core.js`.
- The checks are `plan(section, words)` in `engine/tracks.js`, the same code the page runs, and `tools/storyboard.cjs` runs it
  too, so `kit/tools/render.cjs` and the regression tools refuse a bad section with the same message.
- The JSON Schema is `schema/storyboard-tracks.schema.json` (the same object as `T.schema` in `engine/tracks.js`; a test
  checks they match). Validation is at least as strict as the schema: every section the schema refuses is refused by `plan()`
  too (a test checks this with a list of broken sections). `plan()` also refuses what a schema cannot say: keys out of time
  order, a word that is not in the caption words, and a word with no letters or digits.

The chameleon storyboard's `wavelength` track has 18 keys, all word anchors (none is a plain `{"time": ...}`), and all use
the `smooth` ease. The old list (`WAVE_KEYS` in `scenes/chameleon_legacy.js`) is gone from the template: the template defines
no chameleon track. A test (`tests/wavelength-track.test.cjs`) compares the storyboard track with a copy of the old list,
through the same module, at more than 2,000 times, with `Object.is`.

The chameleon's number lists are all tracks now. `kf()` in `engine/math.js` is no longer used by any scene; the tracks module uses the same curve (`"smooth"`).
`s1Keys` and `s2Keys` (set P) are gone: group F moved them to the storyboard as `scenes[7].params.first.skin.keys` and
`second.skin.keys`, read by `engine/tracks.js`. `grnKeys` (set S) is gone too: group E moved it to the
storyboard as `scenes[6].params.darken.keys` (see the stage 2 report, section 13).

## Lights (`engine/lights.js`)

The page's lighting comes from the storyboard's top-level `lights` section (stage 2, lights group). Before this group the
lighting table and its functions were in the legacy scene file; the numbers are the same, and they now live in the
storyboard. The section is required: a storyboard without it is refused by `tools/storyboard.cjs`, and the page stops with
the message box "Storyboard lights are invalid." (the page checks it with the same `plan()`).

```
"lights": {
  "blend": 0.9,
  "moods": [
    {"at": <anchor>, "key": {"colour": "#fff1d6", "intensity": 2.2}, "rim": {"colour": "#66aaff", "intensity": 1.2},
     "ambient": 0.55, "background": "#0b1a14"}
  ],
  "physics": {"track": "wavelength", "window": {"from": <anchor>, "to": <anchor>},
              "fade_in": {"from": <anchor>, "to": <anchor>}, "fade_out": {"from": <anchor>, "to": <anchor>},
              "rim_mix": 0.6, "key_mix": 0.22, "background_dim": 0.09},
  "rivals": {"colour": "#ff2a2a", "window": {...}, "fade_in": {...}, "fade_out": {...},
             "rim_mix": 0.8, "background_dim": 0.12},
  "finale": {"from": <anchor>, "rim_mix": 0.5, "colour_speed": 0.85, "colour_phase": 1},
  "fog": {"near": 24, "far": 70}
}
```

| Field | Meaning |
|---|---|
| `blend` | seconds (above 0) that a change of mood takes. The lights ease from the mood before to the mood at each key's time over this length. |
| `moods` | at least one, in time order (each time strictly after the one before). Each mood is the lighting from its `at` time on, until the next mood: `key` and `rim` (each a `colour` and an `intensity` of 0 or more), `ambient` (0 or more) and `background` (the scene's background and fog colour). |
| `physics` (optional) | inside its window (strictly after `from`, strictly before `to`), the lights take on the wavelength colour of `track` (a number track). The strength is the fade in times (1 minus the fade out). `rim_mix` and `key_mix` say how much of the colour goes into the rim and key light; `background_dim` is the colour's brightness in the background. |
| `rivals` (optional) | inside its window, a flash of `colour` on the rim light (`rim_mix`) and the background (`background_dim`), with the same fades. |
| `finale` (optional) | from `from` on, the rim light takes a colour that cycles with `colour_speed` and `colour_phase`: the wavelength colour of .5 + .5 sin((t - from) Ã— speed + phase), mixed in by `rim_mix`. |
| `fog` (optional) | the scene's fog: `{"near": 24, "far": 70}` (the fog starts at `near` and is full at `far`, in the scene's distance units; `near` 0 or more, `far` above `near`). `false` = no fog. Left out = 24 and 70, the reference page's values. |

- **Fog.** `build()` makes the fog (the page no longer makes it in `engine/core.js`). Its colour is the mood's background colour,
  set every frame, as before. The chameleon storyboard leaves `fog` out, so it gets 24 to 70. A bad `fog` is refused with its
  path, for example `lights.fog: "near" (70) must be less than "far" (24)` or `lights.fog: must be false (no fog) or an object
  with "near" and "far" (you gave true)`. The fog's default distances are in `LOOK.fogDefault` (in `engine/lights.js`).
  Tests: `tests/lights.test.cjs` (the default, `false`, a custom range, and the schema battery), and the regression run.

- **Order.** Each frame: the moods, then the physics, then the rivals, then the finale. (The order matters: each step mixes into what the step before left.)
- **Windows and fades** are written as anchors (see "Word anchors"). A window's `from` must be before its `to`.
- **Colours** are text: `"#rrggbb"`, `"#rgb"` or a colour name from the table in "Colours". A number is refused, with its path in the message.
- **Numbers that are not numbers.** A lights value that must be a number and is not one is refused with its path and what was
  given, in the form `lights.X: must be a number (you gave ...)`. For example `lights.blend: must be a number (you gave "x")`,
  and for a list `lights.moods[0].ambient: must be a number (you gave [1])`. These are the wording from `engine/lights.js`
  (checked by `tests/lights.test.cjs`).
- **Checks.** `plan()` (the same code in the page and in `tools/storyboard.cjs`) is at least as strict as the schema in `schema/storyboard-lights.schema.json`. It also checks what a schema cannot: that each anchor is found in the captions and is not before 0 s, that the moods go forward in time, that each window is in order, and that a colour name is in the table. Each message names the path, for example `lights.moods[2].background: must be a colour written as text`. `build()` also checks that the `physics` track is defined (`lights.physics.track: no number track named "wavelength" is defined`).
- **The chameleon values** are in `storyboards/chameleon/storyboard.json`, under `lights`: ten moods, the physics effect on `wavelength`, the rivals' flash and the finale rim. All 23 anchors are written in the storyboard: 22 are word anchors and 1 is a plain `{"time": 0}` (the first mood: no caption word starts or ends within 0.3 s of 0 s).
- **Renderer settings** (ACES tone mapping, exposure .78, one device pixel per pixel, and the start background) are not lighting data. They stay in `engine/core.js`, with the reference page's values. The fog's distances are lighting data now (the `fog` field above). No shadow map or colour space is set, as in the reference.
- **Internal look** (in the `LOOK` table of `engine/lights.js`, not in the storyboard): the intensity scale (every intensity is multiplied by PI), the offsets of the key and rim lights from the camera's target, the point lights' reach and falloff (0 and 0), the values the lights are made with before the first frame, and the .5 and .5 that map the finale's sine to 0 to 1. Each is listed with its reason in `reports/stage2-report.md`, section 17.
- **Creation and draw order.** `core.js` makes the lights before the legacy scene, so the three lights are the first objects in the scene (as before). `core.js` places the camera first, then calls the lights' `update` with the camera's look-at point, and only then draws the scenes (see "Camera").

## Camera (`engine/camera.js`)

The page's camera comes from the storyboard's top-level `camera` section (stage 2, camera group). Before this group the camera keys, the shake and the finale orbit were in the legacy scene file; the numbers are the same, and they now live in the storyboard. The section is required: a storyboard without it is refused by `tools/storyboard.cjs`, and the page stops with the message box "Storyboard camera is invalid." (the page checks it with the same `plan()`). The section has two modes: `"raw"` (the camera keys, as written; the chameleon storyboard uses this, and it is the shipped camera) and `"named"` (a start pose and a list of named shots, each a few parameters; optional, for comparison only, see "Named shots" below).

```
"camera": {
  "mode": "raw",
  "view": {"height": 1.14, "shift": 0.14},
  "keys": [
    {"at": <anchor>, "set": "A", "pos": [0, 0.6, 11.5], "target": [0, 0.3, 0], "ease": "linear"}, ...
  ],
  "shake": {"windows": [{"amount": 0.1, "fade_in": {"from": <anchor>, "to": <anchor>}, "fade_out": {...}}, ...],
            "freq": {"x": 55, "y": 47}},
  "orbit": {"from": <anchor>, "set": "A", "target": [0, 0.3, 0], "angle": {"amount": -0.5, "rate": 0.6},
            "radius": {"base": 10.5, "grow": 3, "from": <anchor>, "to": <anchor>},
            "height": {"base": 1.2, "amount": 0.5, "angle_scale": 0.8}}
}
```

| Field | Meaning |
|---|---|
| `mode` | `"raw"` (the table below) or `"named"` (see "Named shots"). |
| `view` | `height` (above 0) and `shift`. The picture is drawn `height` times as tall and moved down by `shift` of its height, so the subject sits above the caption zone. |
| `keys` | at least two, in time order (each time strictly after the one before). Each key: `at` (an anchor: the time the camera is at this key), `set` (a name from `sets`: its x is added to the x of `pos` and `target`; y and z are as written), `pos` and `target` (each `[x, y, z]`), and `ease` (optional: `"linear"`, the default, or `"fly"`, the quintic curve the page used between sets, applied to the move into this key). The camera is held before the first key and after the last. |
| `shake` (optional) | `windows`: each has `amount` (0 or more) and `fade_in` and `fade_out` (each a window of two anchors, `from` before `to`). The shake is the sum of the windows, each one eased in and out. Its jitter is sin(t Ã— `freq.x`) across and cos(t Ã— `freq.y`) up and down. An empty list of windows means no shake. |
| `orbit` (optional) | from `from` on, the camera circles `target` (of `set`): the angle is `angle.amount` Ã— sin((t âˆ’ from) Ã— `angle.rate`); the radius is `radius.base` + `radius.grow` Ã— a ramp from `radius.from` to `radius.to`; the height is `height.base` + `height.amount` Ã— sin(angle Ã— `height.angle_scale`). |

- **Bounds on the numbers.** The schema and `plan()` read the same bounds, so a value outside them is refused with its path, and both forms (raw and named) share them. The picture: `view.height` from 0.01 to 100, `view.shift` from -100 to 100. The shake: each window's `amount` from 0 to 1000; `freq.x` and `freq.y` from -1000 to 1000. The orbit: `angle.amount` and `angle.rate` from -1000 to 1000; `radius.base` and `radius.grow` from -1000000 to 1000000; `height.base`, `height.amount` and `height.angle_scale` from -1000 to 1000; `target` each part from -1000000 to 1000000. A number that is not finite (Infinity, NaN) is refused as "must be a number". Times: every time the camera uses (a key's, a shot's end, a shake window's, an orbit's start and radius times, and the word and time anchors) is from 0 to 1000000 seconds, and an anchor's offset is from -1000000 to 1000000; a time past the bound is refused with its path. `update(t)` clamps any finite time to 0 to 1000000 seconds, so no sine in the camera can overflow, and a time that is not a number is refused. The chameleon's values (view 1.14 and 0.14, shake amounts 0.1 and 0.035, frequencies 55 and 47, the orbit's 0.5, 0.6, 10.5, 3, 1.2, 0.5 and 0.8) are well inside these bounds, so the shipped camera is unchanged.
- **The end of the path.** The last key's time is the camera's end. The page never draws a later time (it clamps to the end), so `plan()` refuses a path whose last key is before `meta.duration`. In the chameleon storyboard the last key is at 61.1 s (the `61.1` that used to be written in `core.js` and the camera module).
- **Checks.** `plan()` (the same code in the page and in `tools/storyboard.cjs`) is at least as strict as the schema in `schema/storyboard-camera.schema.json`. It also checks what a schema cannot: that each anchor is found in the captions and is not before 0 s, that the keys go forward in time, that each window is in order, that each set name is in `sets`, and that the path runs to the end of the video. Each message names the path, for example `camera.keys[2].set: "Z" is not a set in the storyboard`.
- **The chameleon values** are in `storyboards/chameleon/storyboard.json`, under `camera`: 32 keys, 2 shake windows and the finale orbit. There are 43 anchors: 39 word anchors and 4 plain `{"time"}` anchors (the first key at 0 s, the key at 29 s, the last key at 61.1 s, and the orbit's radius end at 61 s). Some shake anchors are copies of the lattice scene's shake ramps and of the lights' rivals fade starts (see "Shake anchors written twice" below), and the orbit starts at the same word anchor as the key at 56 s, so the times agree.
- **Shake anchors written twice (camera group).** The storyboard has no way yet to point one anchor at another, so some shake anchors are written twice. The camera's second shake window's `fade_in` and `fade_out` are verbatim copies of the lattice's `shake.ramp_in` and `shake.ramp_out` (30.4 to 31 s and 33.3 to 34 s). The first window's `fade_in.from` and `fade_out.from` are verbatim copies of the lights' rivals `fade_in.from` and `fade_out.from` in the lights section. The other first-window anchors are not copies: its fade in ends at `fight` start +.06 (49.5 s), where the rivals' fade in ends at `fight` end +.04 (49.6 s), and its fade out ends at `and` occurrence 3 end +.06 (50.5 s), where the rivals' fade out ends at `regulate` end +.04 (50.8 s). So the camera's first window runs 49.3 to 50.5 s, and the rivals' window runs 49.3 to 50.8 s. The lattice's ramps are fully equal. A test, "the shake copies match: the second window is the lattice scene's shake ramps, and the first window's fade starts are the lights' rivals fade starts" in `tests/camera.test.cjs`, checks the copies (the lattice's ramps and the two rivals' starts), so changing one copy alone fails it. The shake amounts (.1 and .035) and the frequencies are only in the camera section; the lattice's own amounts are separate. The full list is in `reports/stage2-report.md`, section 18.2, point 7.
- **Field of view.** Each frame the field of view is worked out from how fast the camera moves (the "whoosh"): 54 degrees, plus up to 18 degrees at a speed of 70. The speed is the distance between the camera's places .03 s before and after the frame, divided by .06 s. A named `cut` is a jump, not a move: the two places are always taken on the same side of every cut (no earlier than the last cut at or before the frame, and just before the next cut after it), and in a camera with at least one cut the distance is divided by the real time between the two places (.06 s, or less next to a cut or at the start or end of the path); with no cut (the raw mode, so the chameleon) it is divided by .06 s as before, so nothing changes. These numbers are the camera's look, in the `LOOK` table of `engine/camera.js`, not in the storyboard. The full list of internal look numbers is in `reports/stage2-report.md`, section 18.4.
- **Creation and draw order.** `core.js` builds the camera after the tracks and before the scenes (its own message box). Each frame: the time is clamped to the camera's end, the camera is placed (`update(t)`), the lights are set from the camera's look-at point, and then the scenes are drawn. The camera does not depend on the frame before it (a test checks this).

## Named shots (`"mode": "named"`, step 6: shipped for stage 4 use; not used by the chameleon)

**Jacob's verdict: 'keep raw for the chameleon; named shots are shipped for stage 4 use'.** The chameleon storyboard (`storyboards/chameleon/storyboard.json`) keeps `"mode": "raw"`, so the chameleon video keeps the raw camera. The named-shot code (the named mode, the schema, the tests and `tools/calibrate-camera.cjs`) is part of the kit and is shipped for stage 4 storyboards. `storyboards/chameleon/camera-named.json` is a comparison file only: the same storyboard with only its `camera` section changed. Nothing else uses it, and it is not the video.

**The sky-blue storyboard** (`storyboards/sky-blue/storyboard.json`, stage 3) uses the named mode only, with no raw keys: 19 shots
(`hold`, `push_in`, `pull_out`, `orbit`, `tilt`, `drift`, `pan`, and six `cut`s, one at each scene change). Each `cut` ends on the
scene boundary's word anchor, so the last frame of the old scene is exactly the old framing, at 54 degrees, and the first frame
of the new scene is the new set's framing, with no whoosh from the cut. Where the next shot moves from the cut on (on the 54.74 s
voice: the orbit at 13.72 s, the tilt at 21.42 s, the orbit at 26.54 s, the pan at 35.51 s), that first frame is already up to
one frame into it. Measured (G2, with the two `particle_field` scenes' new orbits, both with ease `fly` so they start slowly): the
camera is at most 0.0044 units from the cut's framing (0.00095 after 13.72 s, 0.0044 after 26.54 s; the look-at point at most
0.0017 units, after the tilt and the pan), and its field of view is the next shot's own (54.018 degrees after 13.72 s, 54.042
after 26.54 s; 54 for the others). Inside the two scenes the orbits' own whoosh reaches at most 54.26 degrees (scene 3) and
54.59 degrees (scene 5), sampled every 0.1 s. A test in `tests/camera-named.test.cjs` checks the two frames next to each of the six cuts. The sets stay 8 units apart (with a cut the distance between sets does not show, so they were not moved back).

**What it is.** In named mode the `camera` section has a start pose and a list of named shots instead of the list of keys. Each shot starts where the one before it ended, has a few parameters, and ends at its `to` anchor. `engine/camera.js` turns the list into keys of the same kind the raw mode uses (each shot is written as 8 keys at equal times, sampled along its curve; a `cut` is one key, marked as a cut), so the placement of the camera (`build`) is the same code for both modes.

```
"camera": {
  "mode": "named",
  "view": {"height": 1.14, "shift": 0.14},
  "start": {"at": <anchor>, "set": "A", "pos": [0, 0.6, 11.5], "target": [0, 0.3, 0]},
  "segments": [
    {"shot": "push_in", "to": <anchor>, "target": [0, 0.3, 0], "distance": 8, "ease": "linear"},
    {"shot": "orbit", "to": <anchor>, "target": [0, 0.3, 0], "angle": 90, "height": 1, "ease": "fly"},
    ...
  ],
  "shake": {...}, "orbit": {...}
}
```
`shake` and `orbit` are optional and mean the same as in raw mode. A named camera has no `keys`, and a raw camera has no `start` or `segments`; each is refused with a message that says so.

**The shots.** Every number is in the storyboard. The limits are the schema's (the same numbers are enforced by `plan()`, which names the path of any bad value, for example `camera.segments[3].distance`). Positions are relative to the current set: `target` is `[x, y, z]` from the set's position. `height` is an absolute y.

| Shot | What the camera does | Parameters (minimum to maximum; default) |
|---|---|---|
| `hold` | nothing, until `to` | none |
| `push_in` | moves straight towards `target` until it is `distance` away | `target` (each part -6 to 6), `distance` (1 to 20; must be closer than the camera is at the start), `ease` (linear) |
| `pull_out` | moves straight away from `target` until it is `distance` away | `target`, `distance` (1 to 20; must be farther than at the start), `ease` (linear) |
| `orbit` | circles `target` at the same horizontal radius (the distance in the flat x-z plane; the 3-D distance changes if the height does), turning `angle` degrees (positive moves the camera from the +z side towards +x), and rising or falling to `height` | `target`, `angle` (-360 to 360), `height` (-1 to 6), `ease` (linear) |
| `pan` | stays put; its look direction turns sideways by `angle` (positive turns it from the +z side towards -x: the opposite handedness to `orbit`) | `angle` (-180 to 180), `ease` (linear) |
| `tilt` | stays put; its look direction tilts up (positive) or down by `angle` | `angle` (-80 to 80; refused if it would pass 85 degrees from level), `ease` (linear) |
| `fly_to` | flies to another set: it ends `distance` from `target` (in that set), at `height`, at `azimuth` degrees around the target | `set` (a name from `sets`, must differ from the current set), `target`, `distance` (1 to 20), `height` (-1 to 6), `azimuth` (-360 to 360; 0 is the +z side), `arc` (0 to 6; how high it rises in the middle; 0), `ease` (fly) |
| `drift` | the camera and its target move together by `offset` (keeps the view) | `offset` (each part -5 to 5), `ease` (linear) |
| `whip` | stays put; its look direction swings quickly to `target` | `target`, `ease` (fly) |
| `cut` | stays put until `to`, then jumps at `to` to the framing its numbers give (in this set or another): an instant cut, with no move between, so no frame shows the space between two sets and no field-of-view whoosh | `set` (a name from `sets`; the same set is allowed), `target`, `distance` (1 to 20), `height` (-1 to 6), `azimuth` (-360 to 360; 0 is the +z side); no `arc` and no `ease` |

`ease` is `"linear"` (even pace) or `"fly"` (the quintic curve the page used between sets). Only `fly_to` and `cut` change the set; every other shot keeps the set it starts in. A `cut` may also stay in its set. Segments must go forward in time, and the last `to` must be at or after the end of the video (61.03 s for the chameleon).

Checks that the schema cannot express, which `plan()` makes (each refusal names its path): a shot must last at least 0.05 s (shorter shots would give keys with equal times); every camera position and look-at point must be within Â±1,000,000 units (a set's position counts too), or it is too far to draw; the start pose is bounded to Â±1,000 on each axis in the schema itself (`startPose`). A named camera with no `mode` is refused with a message that lists the two modes.

**How the named version was calibrated (`tools/calibrate-camera.cjs`).** Run it from the `kit` folder with `node tools/calibrate-camera.cjs`. It is deterministic (seed 20260) and uses no browser. For each stretch between two raw keys (a segment, 31 of them) it tries 76 to 217 candidates: a few fits that land the shot on the raw key at the segment's end (for example the distance, height and azimuth of a `fly_to`), 24 random parameter sets per shot (drawn from the schema's limits), and three rounds of one-parameter refinement of the best one. Each candidate is built with the real camera code and compared with the raw camera every 0.25 s of the segment: camera position, look-at point, field of view, and the picture-space difference (pixels at 540x960: each camera's look-at point is projected through both cameras, and the two landings are compared; the larger of the raw and the named one). The picture-space difference is reported, not scored. The score is the mean position error plus the mean look-at error plus the mean field-of-view error divided by 10, and the lowest score wins. The segments are done in order, so each one starts from the pose the previous named shot really ends on. Shake and the finale orbit are not part of the per-segment score; the whole-video check includes them. It does not try `cut` (its own list holds the other nine shots; the raw chameleon camera never jumps, so there is nothing for a cut to fit).

**The result, honestly.** 30 of the 31 segments were calibrated. The last one (56 s to the end) is seen only through the finale orbit, which replaces the camera from 56 s on, so it is written as `hold`. The chosen shots were `orbit` (13 segments), `push_in` (9), `fly_to` (5, the set changes) and `pull_out` (3). Over the whole video, with the shake and the orbit, the named camera is on average 0.78 units from the raw camera in position (the camera is about 10 units from its subject), with a worst case of 4.0177 units at 29.00 s (segment 15; at 28.00 s the error is 3.66 units). Segments 13 to 15 are the worst: the raw camera slides sideways there, and no short shot follows it closely. The look-at point is 0.019 units off on average, and the field of view 0.15 degrees. Per segment, the remaining errors, the candidates tried and the chosen shot are in `render/stage2-named-compare/calibration-summary.csv`, and in report section 22 of `reports/stage2-report.md`. These are measured numbers: they are not zero, and the frames differ, as the comparison images show.

**Limits.** (1) A named shot is a short, smooth move. A raw path made of hand-placed keys can wander in ways no single shot follows, so the named version is close, not the same. (2) The calibration picks each segment's best shot greedily, in time order; a different order could give different shots. (3) The calibration only sees the camera path; it does not judge the picture by eye (that is the comparison images' job). (4) Each named shot is a few numbers, so an LLM writing the storyboard would have far fewer choices than the 32 raw keys; that is the point, but the named version is not evidence that it looks as good.

**The comparison images** are in `render/stage2-named-compare/` (git-ignored, so they are not committed): `index.html` lists 18 frames (12 with the largest pixel difference, at most two per segment, and the first six default timestamps of `tools/regress.cjs`: 0.1, 2, 5, 8, 12, 15.5 s), each with its time, segment, the camera difference and the pixel difference. Each picture has the raw camera on the left and the named camera on the right, with the labels in its header. The calibration tables are `calibration-summary.csv` (one row per segment), `calibration.json` (every candidate) and `camera-samples.csv` (the camera difference every 0.25 s). The shot list above is the whole vocabulary: there is no other named shot.

## Colours (`engine/colors.js`)

- `wlHue(s)`: the hue for a wavelength number `s` from 0 (short, blue) to 1 (long, red). Same table as before.
- `wlColor(s, c)`: sets the colour object `c` to that hue (saturation 0.95, lightness 0.47, the page's values).
- `parseColor("#4faa4a")` or `parseColor(0x4faa4a)`: gives the number 0x4faa4a. `"#fff"` (short form) is accepted.
- `parseColor("red")`: a colour name from the table below. Names match in any capitals ("Red", "RED"). Any other text throws
  an error that lists the accepted forms. `hexString(n)` writes a number back as `"#rrggbb"`.
- `parseTextColor(x)`: the same, but a number is refused. The scene modules use it for their colour fields, because the
  storyboard schemas say a colour must be text (for example `"#4faa4a"` or `"red"`, never `0x4faa4a`). `parseColor` still
  takes numbers, for palettes.
- Named colours (`NAMED` in the file). The values are my choice: the common web (CSS) values for these names, not taken from
  the reference page. Please check them before any scene relies on a name.

  | Name | Hex |
  |---|---|
  | black | `#000000` |
  | white | `#ffffff` |
  | red | `#ff0000` |
  | green | `#008000` |
  | blue | `#0000ff` |
  | yellow | `#ffff00` |
  | orange | `#ffa500` |
  | purple | `#800080` |
  | cyan | `#00ffff` |
  | magenta | `#ff00ff` |
  | pink | `#ffc0cb` |
  | brown | `#a52a2a` |
  | grey | `#808080` |
  | gray | `#808080` |

- The wavelength colours (`wlHue`, `wlColor`) did not change. A test pins their numbers.

### Palettes (added in group 0, no storyboard field yet)

A palette is a named, ordered list of colours. Each entry can be written in any form `parseColor` accepts (hex text,
a whole number, or a colour name from the table above).

- `makePalette(name, colorList)`: makes one palette. Every entry is checked when the palette is made. A bad entry stops
  it with an error that names the palette and the entry number, for example `palette "sunset", entry 3: ...`. An empty
  list is refused. The result is frozen (it cannot be changed afterwards).
- `palette.at(i)`: the colour number at index `i`. The index wraps around: with 4 colours, index 4 gives the first colour,
  index 5 the second, and index -1 the last. Indexes that are not whole numbers (for example 1.5, NaN, or the text "1")
  are refused with an error.
- `palette.size`: how many colours the palette has. `palette.name`: its name. `palette.colors`: the list of numbers.
- `buildPalettes(obj)`: builds many palettes from a plain object such as `{"warm": ["#ff0000", "orange"]}`, the shape a
  storyboard will use later. It returns a frozen object keyed by palette name. A bad palette stops the whole build.
- The engine holds no palette content. The examples are in `tests/colors.test.cjs` only.
- **Storyboards do not carry palettes yet.** The storyboard schema is unchanged in group 0. A later group adds the
  storyboard field and wires palettes into scenes.
- Index rule chosen by me: the index wraps around (modulo the number of colours) rather than failing, so a scene can
  count up forever without checking the list length. Flagged in `kit/reports/stage2-report.md`, section 3.

## Scene catalogue

### How scenes are listed in the storyboard

The storyboard's `scenes` list (optional; left out means no scenes) holds one entry per scene:

```
{"type": "prop_bust",
 "window": {"from": <anchor>, "to": <anchor>},   the scene is shown only when from < t < to (both ends are not shown)
 "set": "T",                                     optional: the set it sits in (a name from the storyboard's "sets")
 "params": { ... }}                              the scene module's own parameters
 "overlap": true, "length_ok": true              optional booleans (true or false) for `--strict` (see "Strict mode"); the page ignores them for drawing
```

- `type` must be a scene type the page knows. An unknown type is refused with its name and the known types.
- `set` is one of the five set names in the storyboard's top-level `sets` (`{"A": 0, "S": 40, "L": 80, "T": 120, "P": 160}`):
  the x position of each set in the world. The scene's group sits at that x (y and z are 0). Left out = the origin.
  The camera reads `sets` (for each key's `set`), the stars in the legacy scene read `sets.P`, and the timeline reads them for each scene's `set`, so each set position is written once. The old `position` field is
  refused (the set name is the only way to place a scene).
- `window.from` must be before `window.to`. A bad anchor names the scene and the field (for example
  `scene "prop_bust" (scenes[4]) window.from: ...`).
- Stage 2, group D: a window whose `from` anchor resolves to 0 (for example `{"time": 0}`) is shown from the first frame (t = 0). Any other window is shown only
  strictly after its `from`, as before.
- While a scene is not shown, its group is hidden and its update does not run. Its state is a function of time only (no
  state from the frame before), so a frame drawn cold and a frame drawn after others are the same.
- `engine/timeline.js` does the window and placement. Each scene module (`scenes/<type>.js`) checks its own params when it is
  built and reads its times through the word anchors (see "Word anchors").
- **Order matters for the lattice.** `lattice` must come before `light_rays` (the beams start at the top of the lattice, read through `ctx.shared`; `light_rays` refuses to build without it, and a second `lattice` in the same list is refused). The chameleon storyboard lists `lattice` first and `light_rays` second, so the lattice's glow light is added to the scene before the antenna's tip light (the light order the group H regression depends on). See the stage 2 report, Group H.
- **Order matters for one link.** The scenes are built in the order of the `scenes` list. `meter_gadget` makes the antenna's
  metal material and publishes it for later scenes (through a shared `materials` object). `prop_bust`'s lid uses that metal,
  so `meter_gadget` must come before `prop_bust` in the list. A test checks this for the chameleon storyboard.
- The storyboard checker (`tools/storyboard.cjs`) checks the shape of each entry (a `type` text, and `set` as one of the five
  names) and the `sets` (all five, numbers). The full check of each scene's params is done by the module when the page is
  built, and by `tools/validate.cjs` (see "Checking a storyboard").

### The scene types

| Type | What it shows | Params | Word-anchored params |
|---|---|---|---|
| `lattice` | The nanocrystal lattice (set L): a cube of 4 by 4 by 4 crystals whose spacing follows a number track, lines joining neighbours, a glow in the wavelength colour, and a small background chameleon that shakes with the lattice. | `track`, `colour`, `per_side`, `spacing`, `grow`, `links`, `shake`, `chameleon` (see below) | all 12 time values are word anchors (the window and the params; none is a plain time) |
| `light_rays` | The light in and out of the lattice (set L): a row of white spheres comes in from the side, and a row of spheres in the wavelength colour goes out of the top of the lattice. Each row fades in and out in beams and grows along its path. | `track`, `colour`, `in_colour`, `out_wavelength`, `second_phase_at`, `incoming`, `outgoing` (see below) | all 19 time values are word anchors (the window and the params; none is a plain time) |
| `meter_gadget` | An antenna on a dark radio box. A colour strip (the wavelength colours) and a white cursor and knob on the box follow a number track. Seven broadcast rings travel up the antenna and fade in, and the tip glows and flashes. | `track`, `rings`, `radio`, `rings_in`, `glow_flash`, `glow_fade`, `glow_shrink` (see below) | all 10 time values (9 different times) |
| `prop_bust` | A paint can (red) and a dye flask (purple), each with a red X mark above it. They pop in one after the other, wobble, then fade away together. Then a white atom (three orbit rings and an electron on each) pops in. | `fade_out`, `can`, `flask`, `atom` (see below) | all 22 time values (16 different times) |
| `interaction` | Two icons of set A. A red X pops in above the chameleon's head, then fades out. A yellow question mark fades in, bobs up and down with its size pulsing, fades out, and comes back later (the finale use is a band of its own). | `x`, `q`: each has `sprite`, `color`, `position`, `size`, `bob`, `pulse`, `on`, `pop_to`, `opacity` (see below) | 12 anchors: 10 word anchors (the icon times), and the 2 window ends are plain `{time}` (no caption edge within 0.3 s) |
| `character_stage` | The chameleon on its branch (set A). In the opening part (up to 7.8 s) a leafy backdrop changes colour through its keys, the skin follows it for a moment and then pulses with a glow, and the leaves move. The set is hidden from 7.8 s to 54.8 s. In the finale part the skin's colour cycles and sparkles grow around it. | `hero`, `backdrop`, `leaves`, `myth`, `pulse`, `shown`, `finale` (see below) | 20 word anchors; 3 plain times (the window's 0 s and 62 s, and the first backdrop key at 0 s) |
| `layer_stack` | The skin in cross-section (set S): four see-through slabs, each with its label, slide in one after another, and the labels fade out at 14.7 s to 15.2 s. Granules on the pigment slab spread and contract as the skin darkens (a number track), a swatch beside the stack gets lighter or darker, and the pigment and crystal slabs glow. | `slide_distance`, `skin_layer`, `pigment_layer`, `crystal_layer`, `layers`, `label_out`, `darken`, `skin_dark`, `swatch`, `granules`, `pigment_glow`, `nano_glow`, `hints` (see below) | all 46 time values are word anchors (none is a plain time) |
| `character_pair` | Two chameleons side by side (set P). Hearts drift from the first to the second, two bolts flicker between them, a sun shines over the first, and three grey pictures fade out one after another. The first character is dimmed in its window, and both turn grey together. | `first`, `second`, `grey`, `hearts`, `bolts`, `sun`, `icons` (see below) | all 47 time values are word anchors (none is a plain time) |
| `planet_atmosphere` | Seen from the ground (view `ground`): a lit, rippling sea in perspective (6 travelling waves worked out per pixel, the sky reflected at grazing angles, the low sun's glints on the wave faces, far water fading into the horizon), a distant coast that is a piece of the Earth asset's own land, soft clouds in three depth layers that drift (so a moving camera sees parallax), and a sky dome with a horizon haze, a low sun glow, and zenith and horizon colours that follow `sky.keys`. Everything moves from the first frame. Seen from further out (view `planet`): the Earth asset (a lit globe with sea and land in one surface texture) and an air shell whose rim glow follows `glow.keys`. | `view`, `sea`, `land`, `sky`, `glow` (see below) | the sky and glow keys are word anchors (the stills use `blue`, `alien` and `ocean`), and the window times are plain times |
| `particle_field` | A cloud of air molecules (lit, shaded spheres with a soft cool rim, dimmer towards the back of the cloud; each glows with a halo and a rim of the photon's colour when a photon is scattered by it) with photons (small light particles) that stream in from the left. A photon flies in a straight line; when it meets a molecule it is scattered with a chance (`scatter`) and leaves in a new seeded direction, up to `bounces` times, otherwise it goes on. Each photon is a glowing streak that tapers from a bright head and gets smaller and dimmer with distance, and each photon group has a soft round beam (a glowing shaft) of its colour from the left. Behind the cloud: dim far molecules and a soft backdrop glow (depth). An optional flood fills the volume with a glow of its colour and tints the backdrop and the molecules. The cloud is meant to be seen from an angle, with a moving camera. | `molecules`, `photons`, `flood`, `backdrop` (see below) | every time is an anchor (a word anchor or `{"time"}`); the stills use `When`, `scatter`, `directions`, `not`, `Think`, `Red`, `through`, `passes`, `bounces` and `sky` |
| `spectrum_split` | Light split into its colours, in one of two modes. `prism`: a glowing sun (the `assets/sun.js` object) at the upper left grows in, a white beam grows from it to a see-through glass prism, and a fan of colour beams (red at the top to violet at the bottom) grows out of the prism and opens. `waves`: a blue wave with a short wavelength (many tight wiggles) above a red wave with a long wavelength (a few wide wiggles), on the same height scale, both travelling to the right; over `scatter` the blue wave throws off small blue sparks that fly every way and dims a little, while the red wave stays whole. Every beam and wave fades to zero at its sides and ends. No text on screen. | `mode`, then `sun_in`, `beam`, `fan`, `colours` (prism) or `waves_in`, `scatter`, `orange` (waves) (see below) | every time is an anchor (a word anchor or `{"time"}`); the stills use `Here's`, `Sunlight`, `contains`, `every`, `rainbow`, `When`, `Blue`, `shorter`, `scattered`, `more` and `Think` |
| `path_compare` | A side view, for "why the low sun looks red": the Earth as a big solid green body whose curved surface crosses the frame, inside a see-through blue air shell that follows the curve (its top edge soft), and a small glowing dot on top of the curve for the viewer. A noon sun high above the dot sends a white beam straight down through the thin air; a low sun sits on the dot's horizon (a faint dashed level line through the dot, which sits just above the ground), far to the left, and sends a long beam along that line, about four times as far inside the air (with the defaults). A warm glow can rise at the horizon first. Over `scatter` blue sparks fly up out of the long beam while the beam turns from white to yellow, orange and red along its length; over `arrive` the dot turns from pale to the beam's red-orange end and grows. The noon path can dim but stays visible, so both paths can be compared. The glows fade to zero at their edges. No text on screen. | `noon_in`, `glow`, `sun_low`, `long_beam`, `noon_dim`, `scatter`, `arrive`, `sparks`, `earth`, `air` (see below) | every time is an anchor (a word anchor or `{"time"}`); the stills use `That's`, `sunsets`, `are`, `low`, `travels`, `more`, `much`, `atmosphere`, `most`, `away`, `mostly`, `reach` and `So` |

**`planet_atmosphere` params** (the stills values are in `storyboards/sky-blue/stills/planet_atmosphere.json`: `scenes[0]` is the ground view in set A, `scenes[1]` the planet in set S; the video's values are in `storyboards/sky-blue/storyboard.json`, `scenes[0]` (ground) and `scenes[7]` (planet, set A)). Only `view` is required.

| Param | Meaning |
|---|---|
| `view` | `"ground"` (the sea and sky, seen from the ground) or `"planet"` (a planet with its air shell). |
| `sea` | the colour of the sea (ground) or of the planet's sea in its surface texture (planet). Left out: `#1d5a84`. |
| `land` | planet only: the colour of the lowland in the planet's surface texture (the land is part of the globe's texture, not separate pieces). Left out: `#7fa04e`. The ground view's distant coast always uses `#7fa04e`. |
| `sky.keys` | ground only: a list of `{"at": <anchor>, "zenith": <colour>, "horizon": <colour>}`. The colours at the top of the sky and at the horizon. Eased between keys and held before the first and after the last; the keys go forward in time. Left out: one key at 0 s, blue (`#2f6fc4` and `#bfe0f5`). |
| `glow` | planet only: `colour` (the air shell's glow colour, left out `#7fd3ff`) and `keys`, a list of `{"at": <anchor>, "v": <number>}` with v from 0 (no glow) to 1 (full glow), eased between keys. Left out: full glow from 0 s. |

A param that does not belong to the view is refused with its name: `sky` on the planet view, and `glow` or `land` on the ground view. Colours are text (a number is refused).

**Internal look of `planet_atmosphere`** (in `scenes/planet_atmosphere.js`, not in the storyboard). Ground view: the sky is one function of a direction (zenith colour reached at half the dome's height, a power of .6, a horizon haze that fades upward at 14 and mixes in 55 percent of a paler horizon colour, and a low sun at 14 degrees left of straight ahead and 3.5 degrees up: a small disc, a halo and a wide glow), used by the dome (radius 200, drawn first and over the stars, so a daytime sky hides them), by the sea's reflection and its far haze, and by the coast's haze, so all agree at the horizon. The sea is a 1,200-unit plane lit per pixel: 6 sine waves (wavelengths 14, 7.5, 4.2, 2.4, 1.3 and .7 units; heights .2, .12, .09, .055, .035 and .02) with seeded directions and phases, travelling at .7 of deep-water speed, each fading out between 6 and 30 of its wavelengths away (so the far sea does not shimmer with noise); the body colour is the storyboard sea colour, darker (half) in the troughs and lighter on the crests, shaded by the slope towards the sun; the sky is reflected by a fresnel term; the sun's glint is added where the wave faces catch it; from 80 to 260 units the sea turns into the horizon colour. The coast is a 520 by 170 unit patch of the planet's land (80 to 250 units away), read from the same land field as the Earth with a seeded search for a spot where 22 to 50 percent of the patch is land; hills up to about 7.6 units (a hill is 5 × min(h / .5, 1.6)^.9, where h is the land height), shaded once by the sun's direction, hazed in the shader from 40 to 260 units (up to 90 percent). The clouds are soft cards from 4 seeded cloud pictures (128 by 64): 4 near (48 to 62 units away, 16 to 26 wide, drifting 1.5 units a second), 7 middle (100 to 120 away, 30 to 46 wide, .9) and 9 far (160 to 190 away, 50 to 80 wide, .5); each moves along a loop wider than the view, as a function of the time only, and is tinted from the horizon colour. The sea, dome, coast and clouds are drawn in a fixed order (dome 1, sea 2, coast 3, clouds 4 to 6, far to near) and use their own shaders, not the storyboard's lights (a sky takes no light like a surface). Planet view: none of these; it shows the Earth asset, lit by the storyboard's lights, with radius 3, seed 1 (the same seed as the coast); its glow strength is the glow key's value. The fog and the stars are storyboard settings, not this scene's.

**Word anchors in `planet_atmosphere`:** the stills storyboard's sky keys are the second "blue" (5.62 s) and "alien" (7.72 s); the glow keys are the second "ocean" at its end (47.06 s) and a plain `{"time": 50}`. The window times (0, 28.5 and 51.36 s) are plain times. The randomness is seeded (`KIT.math.hash`); the state is a function of time only (a test checks that a cold frame equals a warm one).

**`particle_field` params** (the stills values are in `storyboards/sky-blue/stills/particle_field.json`: `scenes[0]` is scene 3 in set L, `scenes[1]` is scene 5 in set P; the video's values are in `storyboards/sky-blue/storyboard.json`, `scenes[3]` and `scenes[5]`). Only `photons` is required.

| Param | Meaning |
|---|---|
| `molecules` | Optional. `count`: a whole number from 1 to 300 (left out: 120). `box`: `[x, y, z]`, the sides of the box the molecules sit in, each from 1 to 20 units (left out: `[5.2, 3.2, 3.2]`, centred on the set; the stills use `[3.4, 6, 3.2]`, taller and narrower, so the cloud fills about 61% of the width and 53% of the height of the 9:16 frame, measured by eye from the stills). `colour` (left out: `#2f3c4d`, a dark grey-blue; the stills use `#4f6786`, a little lighter so the molecules read against the dark). `vibrate`: how far each molecule shakes, from 0 to 0.3 (left out: .03). `radius`: each molecule's radius, from 0.03 to 0.4 units (left out: .08). A bigger radius also makes the molecules easier for a photon to meet (a meeting is within the radius plus .12 of the centre) and keeps them further apart. `far`: how many dim far molecules sit behind the cloud, a whole number from 0 to 400 (left out: 120). The molecules are placed by seeds and kept at least .45 apart (.45 times radius / .08 when the radius is above .08); if the count does not fit in the box, the build stops and says so. |
| `photons` | A list of 1 to 4 photon groups, at most 400 photons in all. Each group has exactly one colour form: `colour` (text, such as `"#ffffff"`) or `wavelength` (a number from 0 for blue to 1 for red, drawn with the colour rule `wlColor`). It also has `window` (`from` and `to` anchors: the photons of the group start during it), `count` (1 to 120, left out: 30), `speed` (0.5 to 20 units a second, left out: 6), `scatter` (0 to 1: the chance that a photon is thrown off when it meets a molecule, left out: .5), `bounces` (1 to 6: how many times a photon can be thrown off, left out: 3), `spread` (0 to 1: how wide the entry is across the box's face; 1 = anywhere on the face, 0 = all on the middle line; left out: 1) and `brightness` (0 to 3: scales the group's colour, its streaks and its beam; left out: 1). The photons of a group start evenly spaced through its window (a steady stream). |
| `flood` | Optional. `colour` (text), `window` (anchors: the glow grows over it, then stays) and `strength` (0 to 1, left out: .5). The flood is a glowing volume round the cloud (brighter in its upper half, like a dome of air), and it also tints the backdrop and the molecules. |
| `backdrop` | Optional. `colour` (text, left out: `#2a3a52`, a dark grey-blue) and `strength` (0 to 1, left out: .5). A soft glow far behind the cloud, in this colour times the strength; strength 0 removes that glow of its own, but when the scene has a `flood` the flood-coloured part of the backdrop (its upper half, which does not depend on the strength) still draws. It only adds light, so the stars still show. |

A param that does not fit is refused with its name (for example `photons[1].wavelength`). Colours are text (a number is refused). A colour name must be one the colours module knows (the names in its table, such as `white` or `red`, in any capitals, or a hex colour): the schema accepts any letters, and `plan()` refuses a name the colours module does not know.

**Internal look of `particle_field`** (in `scenes/particle_field.js`, not in the storyboard; stage 3 group G2 made it 3D). **Molecules:** smooth spheres (28 by 18 segments) of the storyboard `radius` in a standard material (roughness .42, no metal, a faint glow of .05) lit by the storyboard's lights, plus three additions to its shader: a cool rim at the sphere's edge (colour .55, .7, 1 at strength .35, falling off as a power of 2.6 of how much the surface faces away from the eye), the flood tint (.35 of the flood colour now, more on the side facing the eye), and a depth rule: the front of the cloud keeps all its light, the back keeps 40%, and things far behind fade further, to 22% over 30 units past the cloud (the cloud's half depth is its largest half side; the depth is measured from the cloud's middle, so it works at any camera distance). A photon meets a molecule when its centre line comes within the radius plus .12 of the molecule's centre. **Far molecules:** `far` spheres in the same material, placed by seeds 3 to 35 units behind the cloud's back face, up to 16 units wider and 12 taller than the cloud on each side, each .6 to 1.6 times the radius; they do not move, so a moving camera shows them sliding behind the cloud (parallax); the depth rule and the storyboard fog (it starts at 26 units) dim them. **Backdrop:** the inside of a sphere with a radius of 70 units (140 across), with additive light only (no fog): a glow in the backdrop colour towards the back and a little up (y .25 for each unit back; a power of 3), plus a faint .08 to .15 of the colour elsewhere (a little more at eye level); .35 of the flood colour fills its upper half as the flood grows. **Photons:** each photon is a streak of 91 soft glow points: its head, then 90 points .005 s apart behind it (so the trail is .45 s long), each dimmer than the one before (brightness falls as the square of the share of the trail left). Points are .55 world units wide at brightness .32; the head is 1.3 times as wide and 1.5 times as bright, and the trail tapers to 80% wide at its end (G2 tuning: with 46 points .01 s apart and a taper to 35%, the tails of the close scene 3 looked like rows of beads; the points must overlap). The point size shrinks with distance (perspective) and is capped at 9% of the picture's height up close; the depth rule dims far points. The glow is a 64-pixel texture made in code, with additive blending. (Earlier stage 3 tuning, kept in spirit: thin dense points instead of 12 fat ones .04 s apart, so a zig-zag can be followed.) **Beams:** each photon group has a round glowing shaft (an open tube along x) in the group's colour, from the left edge across the box, with a radius of a quarter unit plus .9 of the box's half height times `spread`; it glows most where the eye looks through its middle (the cube of the facing ratio), so it reads as a volume from any side. Its strength is at most .3 times `brightness`, rising over .25 s at the start of the group's window and falling over .35 s at its end; along its length it fades to zero at both ends with smooth S-curves (`smoothstep`) that overlap: in over its left half and out over its right 65 per cent, so it is brightest a little left of its middle and shows no edge (G2 fix: a fade-in over only the first fifth showed as a lighter column with a sharp left edge in the wide scene 5; switching the beams off removed the column, which showed the beam was the cause). **Flashes and halos:** a molecule's flash is a glow point (size .9 times the square root of radius / .08, brightness 1.2) and a halo, a shell 1.25 times the sphere that glows at its edge (a power of 1.6) at half the flash's brightness, both in the colour of the photon that last hit it: they rise in .06 s and fade over .45 s. **Flood:** a glowing ellipsoid 1.8 times the box's width, height and depth, drawn by its inner side (so it also shows with the camera inside it), glowing as a smooth S-curve (`smoothstep`) of the square of the facing ratio, so it fades to nothing at its edge with no visible rim or shelf, and in its lower part only 30% as bright as at its top (a dome of air above; a beam through the middle keeps its own colour). The molecules vibrate by a seeded sine wave, at speeds from .5 to 1.5 radians a second. The molecules, far molecules and halos are instanced meshes (one draw call each; `dispose` frees their instance buffers), the photons and the flashes are one points object each, each photon group has one beam tube, and the flood and backdrop are one sphere each. The randomness is seeded (`KIT.math.hash`). Each photon's path (its straight runs and its scatter points) is worked out once at build; each frame only reads the position at that time, so a cold frame equals a warm one (a test checks this). With the default `radius` (.08) the paths are exactly the ones before G2 (a test compares photon and molecule positions with fixed numbers worked out with the code from before G2).

**The real storyboard's two `particle_field` scenes (G2: made visually distinct).** Scene 3 (`scenes[3]`, set L, "what happens"): a close, low look inside the cloud: 32 big molecules (`radius` .2, colour `#8a9ab0`) in a `[3.8, 3.6, 3.6]` box, 140 far molecules, a neutral grey-blue backdrop (`#3b4656`, strength .25), a thick white beam (white photons with `spread` .45 and `brightness` .55), then blue and red; the camera cuts in 6 units from `[0, -0.6, 0]`, at height -0.3 and 30 degrees to the left, then orbits 40 degrees the other way, rising to height .2 (ease `fly`). Its lights mood (at `When`) has the background `#0a0d12`. Scene 5 (`scenes[5]`, set P, "the pinball"): a wider view, from a little above, of a big, tall and deep cloud that fills the frame: 300 small molecules (`radius` .1, colour `#5b78a3`) in a `[7.2, 8.6, 5]` box (G2 fix: 5 deep instead of 7, so the molecules are closer together and blue meets more of them), 260 far molecules, a deep blue backdrop (`#173a7a`, strength .4), 120 blue photons (`scatter` .95, 6 bounces, speed 5, their window starting 1.5 s before `Think` so streaks are already in the picture at the cut), 16 red photons on the middle line (`brightness` 2.5), and a flood of `#3a8cff` at strength .6; the camera cuts in 12 units from `[0, 0.3, 0]`, at height 2.4 and 25 degrees to the right, then orbits 30 degrees to the left coming down to height 1.6 (ease `fly`, to the second `Red`) and 16 degrees more, down to 1.2 (to 0.1 s before the cut at the second `That's`), so it stays above the look-at point (height .3) and looks slightly down into the cloud the whole time; the molecules at the front are closer to the camera than those at the back, so they look bigger. Its lights mood (at `Think`) has the background `#020a1c`. Measured in Node from the module's own paths (the number of scatter corners in each photon's path): blue photons are scattered 0.80 times each on average in scene 3 and 1.00 in scene 5, and 35% (scene 3) and 33% (scene 5) of them are never scattered; red photons are scattered .08 and .06 times each, and 92% of the red photons in scene 3 and 94% in scene 5 are never scattered (before G2: blue .68 and .83 with 40% and 38% never scattered, red .17 and .25 with 83% and 75%). A test checks the story (blue changes direction at least once per photon on average and at least twice as often as red, and at least 60% of red photons go straight); it counts turns, a change in a photon's direction from one 0.01 s step to the next, not scatter events: one scatter often shows as two turns (the step that straddles the corner also points a new way), so its numbers are higher than the real ones (measured on the scenes before this fix: 1.7 to 2.1 times as high, except red in scene 5, where both were .06). Its "goes straight" share (no turn at all) is exact.

**Word anchors in `particle_field`, in the stills storyboard** (`storyboards/sky-blue/stills/particle_field.json`, on the older 51.36 s voice, with its own counts; the real storyboard's counts and look are in the paragraph above): the stills scene 3's window is `When` (12.56 s) to the third `Blue` (20.22 s). Its white photons (60) run from `When` to the end of `directions` (18.9 s); its blue photons (24, speed 7) run from `scatter` (16.78 s) to the end of `directions` (18.9 s); its red photons (12, speed 8, all on the middle line) run from the start of `directions` (18.06 s) to the start of `not` (19.10 s), so they cross the box and leave on the right before the cut at 20.22 s. The stills scene 5's window is `Think` (24.52 s) to the second `That's` (33.60 s). Its blue photons (90) run from `Think` to the end of `through` (33.6 s), its red photons (16, speed 7, all on the middle line, brightness 2) from the second `Red` (29.94 s) to the start of `passes` (32.38 s), and its flood from `bounces` (27.03 s) to the end of the third `sky` (29.94 s). The named camera shots use the same words. None of these windows uses a plain `{"time"}` (the stills storyboard has one only for the start of its lights and camera at 0 s and the camera's last hold to 51.36 s). In the real storyboard (the 54.74 s voice) the same kinds of word anchors give: scene 3 from 13.72 s to 21.42 s (white photons to the end of the second `in`, 19.04 s; blue from `scatter`, 17.88 s, to 0.4 s before the end of `equally`, 21.02 s; red from `directions`, 19.26 s, to `equally`, 20.48 s), and scene 5 from 26.54 s to 35.51 s (blue from 1.5 s before `Think`, 25.04 s, so photons are already crossing the cloud when the scene starts, to the end of `through`, 35.52 s; red from the second `Red`, 31.52 s, to `passes`, 34.07 s; the flood from `bounces`, 28.54 s, to the end of the third `sky`, 31.52 s).

**`spectrum_split` params** (the stills values are in `storyboards/sky-blue/stills/spectrum_split.json`: `scenes[0]` is scene 2 in mode `prism`, set S; `scenes[1]` is scene 4 in mode `waves`, set T; the video's values are in `storyboards/sky-blue/storyboard.json`, `scenes[2]` and `scenes[4]`). Only `mode` is required by the schema; each mode then needs its own times (`plan()` says which one is missing).

| Param | Meaning |
|---|---|
| `mode` | `"prism"` (a sun, a white beam, a prism and a fan of colours) or `"waves"` (a short blue wave and a long red wave). |
| `sun_in` | prism, needed: an anchor. The sun grows in over .5 s from this time. |
| `beam` | prism, needed: a window (`from` and `to` anchors). The white beam grows from the sun to the prism over it, and the light inside the glass grows over its last 30%. |
| `fan` | prism, needed: a window. The colour beams grow out of the prism over its first 60% and open from one angle to their own over its last 80%, so the fan is complete at `to`. |
| `colours` | prism, optional: a list of 3 to 9 colours (text), top beam first. Left out: seven beams. The colour rule `wlColor` runs from blue (0) to red (1) and has no violet, so the first five are rule colours (wavelengths 1, .78, .55, .3 and 0: red, orange, yellow, green, blue) and the last two are written in the module: indigo `#5a3cff` and violet `#a050ff`. |
| `waves_in` | waves, needed: a window. The waves fade in over .2 s from `from` and their drawn part grows from the left over the window. |
| `scatter` | waves, needed: a window. The 40 blue sparks leave the blue wave at times spread through it, and the blue wave dims to 60% of its brightness over it. |
| `orange` | waves, optional: true adds an orange wave (rule wavelength .78) between the blue and the red one. Left out: false (two waves). |

A param of the other mode is refused with its name (for example `scatter` in mode `prism`), and so is a missing time of the chosen mode. Colours are text (a number is refused); a colour name must be one the colours module knows.

**Internal look of `spectrum_split`** (in `scenes/spectrum_split.js`, not in the storyboard), in scene units: prism mode: the sun sits at (-1.75, 2.75) with a core radius of .5; the prism (three sides, apex up, radius .95, depth 1.1, turned .35 radians about the vertical axis) sits at (0, .25), a see-through Standard material (opacity .45, roughness .05, metalness 0) whose glass shades from light blue `#4cc4ff` at the apex to deep blue `#082a52` at the base (vertex colours) and also glows in those colours (emissive strength .65, multiplied by the vertex colour), with thin bright edges (`#eaf7ff`, opacity 1). On its front face lie two soft rims (glow ribbons along the two slanted edges, half width .05, brightness .3) and a soft sheen (half width .16, brightness .14, .22 inside the left edge, over 70% of its length). In the 9.5 s still the glass reads as blue glass: about (68, 98, 111) on the upper face at pixel (600, 800), (75, 113, 129) at (540, 900), and a darker (30, 75, 98) near the base at (700, 1000). The light's path is unbroken: the white beam (half width .17, brightness .95) runs from the sun's middle to the entry point on the prism's left face (-.37, .52 from the prism's middle); a softer white beam inside the glass (half width .26, brightness .45, low because the lit blue glass behind it adds to it) bends there and runs to the exit point on the prism's right face (.6, .1 from the middle); the fan beams (half width .12, length 2.3, brightness 1) leave from the exit and end between 6 and 44 degrees below the horizontal. At the entry and at the exit one beam fades out over .3 units while the next fades in over the same stretch, so together they make one line of light. While the fan beams lie on top of each other (all of them while the fan is closed, and near the exit once it opens) each is dimmed so that their colours as written add up to the light inside the glass (.45) in their brightest channel (never above a beam's own brightness; a fan of all-black colours is not dimmed). On screen they come out brighter than that: the shader's colour space step (to sRGB, before the beams are added together) lifts colours below 1, so the closed default fan adds up to about (.58, .53, .56), about 29% more than the .45 inside the glass, and still below 1; once the fan opens they reach their own brightness over the first 60% of their length. Each beam is a flat square stretched along its path with a shader glow: brightest on its middle line (1 there, so a beam's brightest point is its brightness) and zero at its sides. Every brightness is at most 1, and a test works out the glow from the shader over a grid of points with the beams of the light's path added up (fan closed, opening and open): it stays at or below 1, so the beams themselves are not clipped to flat white. Measured in the 12.3 s still: across the white beam at x = 420 the pixels rise smoothly to (247, 249, 254) and fall again (no flat top); between the sun and the fan's end (x = 350 to 960) the longest run of pure-white rows in one column is 4, and pure white is left only where the sun's halo adds to the beam (up to 8 rows at x = 310, just below the core) and where a thin edge line crosses a beam (1 pixel). Where a beam lies over the lit blue glass, the glass adds to it: at the entry (x = 480) the green and blue channels are both 255 over 8 rows in a row (rows 853 to 860; some channel is 255 over 13 rows, 850 to 862) while red stays below 255 except where the 1-pixel edge line crosses (row 850), so it reads as pale cyan, not flat white; the white beam fades in over the first 6% of its length (at the sun) and the fan beams fade out from 80% to their end; while a beam grows, its head fades over .45 units. Added on top (additive). Waves mode: the waves have one height scale (.8 up and down), run from x = -2.55 to 2.55 and travel right at 1.2 units a second; the wavelengths drawn are .7 (blue), 1.5 (orange) and 2.45 (red), and the rows are y = 3.4 and -1.5 (3.7, 1 and -1.7 with orange). In the stills (camera 12 units away) the two waves fill about 55% of the frame's height, centred about 740 pixels from the top, and about 74% of its width (measured from the 21 s still). Each wave is a chain of 2,800 soft glow points (size .42, brightness .9, a glow of exp(-8 r^2) (1 - r^2) from the middle (r = 0) to the edge (r = 1)), all equally bright and drawn with the MAX blend (the colour multiplied by the glow, and each pixel keeps the brightest point over it), so where the points crowd together (on the steep slopes, and from both sides at a tight crest or dip) the line is not brighter (stage 3 tuning: the earlier 700 added-up points, with the brightness scaled by the length of line each stood for, looked beaded on the steep slopes and were clipped to 255 at the crests). Measured in the real storyboard's 21 s still: on a steep slope of the blue wave the brightest blue per row stays between 200 and 207 over 91 rows (before: 199 to 232, going up and down about every 8 rows), and no pixel of the blue wave reaches 255 (before: 4,112 pixels, up to 16 rows in a column); it fades in over the first 6% of its length and out from 80%, with a soft head (8%) while it grows. (A strip mesh was tried first: it folded over itself at the tight crests of the short wave and showed bright spikes, so points are used.) The sparks: 40, each a soft point (size .38, brightness .35) with a trail of 6 points .03 s apart (the points are added, so the head and its trail add up; at brightness 2 the heads clipped to near white: in the real storyboard's 23 s still 4,665 pixels had blue at 255 and 1,163 green at 255, red up to 253; at .35 they stay blue: 902 pixels have blue at 255, green is at most 193 and red at most 35); each starts on the blue wave at a seeded place, flies in a seeded direction at 1 to 1.8 units a second and fades out over .8 s; their colour is the rule blue lifted by .1. The glow texture is 64 pixels, made in code. The randomness is seeded (`KIT.math.hash`).

**The sun (`assets/sun.js`)**: `makeSun(THREE, { radius, core, glow })` (defaults 1, `0xfff6e0` warm white, `0xffc65a` warm yellow) returns `{ group, update(t, strength), dispose }`. The core is an unlit sphere (32 by 24 segments) with a soft limb: it is drawn after the halo and rays and blended over them, and it writes no depth (so glows drawn later behind the sun are not cut off at its outline); from .7 of its radius (as the camera sees it) it turns toward the glow colour, and from .8 it fades out, both smoothly to zero at its outline, so it melts into the halo with no hard edge. In the 12.3 s still, on row 545, the left edge rises from (116, 93, 51) at x = 183 to (255, 246, 224) at x = 206, and the right edge falls over a similar distance, from x = 319 to 342; across both edges a colour channel changes by at most 17 levels a pixel (red by at most 15). The halo is a square 8.4 radii across (4.2 radii from its middle to its edge) whose glow falls as (1 - r) to the power 2.6 (strength .9), reaching zero at its edge. The rays are a second square 6.8 radii across (3.4 from its middle to its edge) with 12 soft spokes (sharpness 6, strength .55) that fade in just outside the core and fade out toward their tips; they turn .12 radians a second. `strength` (0 to 1) sets the size and the glow; below .01 the sun is hidden. The sun is not lit by the storyboard's lights (the halo and rays are additive).

**The Earth (`assets/earth.js`)**: `makeEarth(THREE, opts)` returns `{ group, update(t, air), dispose, field }`. Options: `radius` (3), `sea` (`0x1a6ea8`), `land` (`0x7fa04e`), `seed` (1; the same seed gives the same continents), `airColour` (`0x7fd3ff`), `spin` (.08 radians a second), `texWidth` (768; the height is half). `update(t, air)`: `t` in seconds (the globe turns with it) and `air` from 0 (no glow) to 1 (full glow); the state is a function of `t` and `air` only. The globe is a `MeshStandardMaterial` (roughness .62) with an equirectangular colour texture made in code (a `THREE.DataTexture` from bytes, sRGB, seeded with `KIT.math.hash`, no canvas, so it works in the Node tests): smooth 3-D noise on the sphere (5 layers, gently warped, so no seam and no pole pinching) with the sea level set so about a third is land; deeper sea is a little darker, shallow water along the shores is lighter and greener, then a pale beach line, lowland in the land colour, darker browner highland, a fine colour variation, and white polar caps. A texel whose height is within .04 of the sea level is the average of 4 points spread over it (a rotated grid), so coastlines are smooth instead of stair-stepped; the texture has mipmaps (linear-mipmap-linear filtering) and anisotropy 4 (three.js limits it to what the graphics card allows). The storyboard's lights shade it (a bright side, a dark side). Around it are two see-through additive shells with an edge-brightening look: a thin skin on the globe's edge (1.012 times the radius, strength .5 at `air` 1, power 3) and a larger shell (1.14 times, drawn from the inside so only a ring outside the edge shows, strength 1.6, power 2.5). The texture bytes are made once per (seed, sea, land, width) and reused (about 2.3 s the first time in Node at 768 wide; each texture is its own object). `makeLandField(seed)` gives `{ seed, height(x, y, z), colourAt(h, x, y, z, sea, land, out) }` for points on the unit sphere (`height` above 0 is land): the ground view's coast uses it, so the coast and the planet share their land. `dispose()` frees every geometry, material and texture it made. `tests/earth.test.cjs` (9 tests) checks all of this and the caption-text rule for the file.

**Word anchors in `spectrum_split`:** scene 2's window is `Here's` (8.54 s) to `When` (12.56 s): the sun from the second `Sunlight` (10.08 s), the white beam from 0.2 s after it (10.28 s) to the end of `contains` (10.7 s), and the fan from `every` (10.7 s) to `rainbow` (11.91 s). Scene 4's window is the third `Blue` (20.22 s) to `Think` (24.52 s): the waves from `Blue` to `shorter` (20.95 s), and the sparks from `scattered` (22.36 s) to the end of `more` (23.24 s). There is no plain `{"time"}` in the stills storyboard except the camera's start and end. The state is a function of time only (a test checks that a cold frame equals a warm one in both modes).

**`path_compare` params** (the stills values are in `storyboards/sky-blue/stills/path_compare.json`: `scenes[0]` is scene 6 in set S; the video's values are in `storyboards/sky-blue/storyboard.json`, `scenes[6]`). Five times are required by the schema: `noon_in`, `sun_low`, `long_beam`, `scatter` and `arrive`.

| Param | Meaning |
|---|---|
| `noon_in` | needed: an anchor. The noon sun grows in over .5 s from this time, and its beam grows down to the dot from .3 s later, over .6 s. |
| `glow` | optional: a window. A soft warm glow (orange `#ff8a3d`) rises round the place of the low sun over it, before that sun appears; once the low sun is in, the glow drops to 40% of its strength (the sun's own halo takes over). Left out: no glow. |
| `sun_low` | needed: an anchor. The low sun grows in over .5 s from this time. |
| `long_beam` | needed: a window. The long beam grows from the low sun to the dot over it. Its `from` must not be before `sun_low` (`plan()` says so). |
| `noon_dim` | optional: a window. Over it the noon beam dims to 35% and the noon sun to 60% of its strength (the sun asset draws a weaker sun smaller, so it also shrinks to 60% of its size). Left out: no dimming. |
| `scatter` | needed: a window, whose `from` must not be before the end of `long_beam` (the sparks leave the whole beam). The sparks leave the long beam at times spread through it, and over it the beam's warm colours grow along its length. |
| `arrive` | needed: a window, whose `from` must not be before the start of `scatter` (the dot takes the colour the beam turns; `plan()` says so). Over it the dot turns from pale (`#fff1d6`) to the long beam's red end (the rule colour at wavelength .97, a red-orange) and grows to 1.35 times its size. |
| `sparks` | optional: a whole number from 0 to 120. Left out: 40. 0 gives no sparks. |
| `earth` | optional: `radius` (3 to 6 units, left out 5) and `colour` (the ground, left out `#2f6a46`). |
| `air` | optional: `thickness` (.3 to .9 units, left out .8) and `colour` (left out `#4a90ff`). |

The drawing grows with `earth.radius` and `air.thickness`: the low sun's path inside the air is L = sqrt((R + h)^2 - (R + .1)^2) units long (R the radius, h the thickness, .1 the dot's height above the ground), and the drawing (from the left edge of the horizon glow or the low sun's halo to the right edge of the noon sun's halo, centred on the group's x = 0) is L + .75 + 2.69 units wide. With the defaults L is 2.76 (the noon path inside the air is .7, so the low path is 3.95 times as long) and the drawing is 6.20 units wide. The bounds of `radius` and `thickness` are chosen so that every allowed size fits a camera 12 units away (6.88 units wide there in the 1080 by 1920 frame): the widest, at radius 6 and thickness .9, is 6.66 units (a test checks a grid of sizes over the whole range). At every allowed size the low path in the air is at least 2.95 times the noon one (the least is 2.958, at radius 3 and thickness .9). The Earth and its air shell are larger than the frame on purpose: they cross it. Colours are text (a number is refused); a colour name must be one the colours module knows.

**Internal look of `path_compare`** (in `scenes/path_compare.js`, not in the storyboard), in scene units. The layout: the dot sits .1 above the top of the Earth's curve, and its horizon is the level straight line through it (y = 0 in the group), which touches the circle .1 above the ground at the dot, not the ground itself; the low sun sits on that line, .75 beyond the point where it leaves the air; the noon sun sits straight above the dot, 2.3 above the air's top (3 above the dot with the defaults); both suns have a core radius of .32 (the low one warmer: core `#ffe2b8`, glow `#ff9a4a`), and a sun's halo reaches 1.34 from its middle. The Earth is a whole disc of the earth radius (256 segments, 32 rings), a lit Standard material (roughness .85, metalness 0) in the ground colour with its own faint glow (.35 of that colour, so it is never a flat grey); it is solid everywhere (no see-through parts), darker by up to 55% toward 3.5 units below the dot, and 30% lighter at its surface (fading over its outermost ring), so its curved edge reads as a surface. It is drawn after the air and the beams, so it covers what lies below its surface. The air is a whole ring round the Earth, added on top: alpha .26 near the ground, fading out from .5 to 1.4 times the thickness above it (about half strength at the thickness), plus a brighter line along the ground (alpha .08, .035 wide); it starts .12 below the surface. The dot's horizon line runs from .6 beyond the low sun to 1.2 right of the dot: soft dashes (.2 apart, on for 55% of each; every dash fades in over its first .03 units and out over its last .03, so neither end is a hard edge), .022 half wide, at most .45 strong in a pale `#dfe6ff`, soft over .5 units at both ends, drawn over what lies behind it; it comes in with the horizon glow (or with the low sun if there is no glow). Each beam is a soft band (half width .18) strongest on its middle line, zero at its sides, fading in over 1.1 units from its sun's middle and out over its last .35 units into the dot, with a soft head (.45) while it grows. The beams are drawn over what lies behind them (normal blending, at most .85 strong), not added to it, so the blue air does not tint them: a white beam is white (.9). The long beam is white until it enters the air, then turns toward the rule colours yellow (.55), orange (.85) and red (.97), reaching the red 70% of the way through the air once `scatter` is over (as far as `scatter` has gone before that). The horizon glow is a soft ellipse 2.4 by 1.4 units round the low sun, at most .7 strong. The dot is a soft core (radius .16) drawn over what lies behind it (normal blending, so its middle is exactly its colour, whose brightest channel is .94, never 255), with a soft added glow round it (radius .55, strength .2); its warm colour is the long beam's red end. The sparks are soft points (size .32, solid in their middle 35% of the radius) with a trail of 5 points .05 s apart, drawn with normal blending in the rule blue (wavelength 0, not lightened, so a saturated blue; where they overlap they never get brighter than that blue) and, like every glow in this scene and the sun asset, not tone-mapped, so the screen shows that blue as it is; each leaves the long beam at a seeded place inside the air (from 8% to 92% of the part of the beam inside the air, so at every allowed size every spark starts inside the air; a test checks the corners of the range) and flies upwards at a seeded angle of 36 to 144 degrees from the beam, at .8 to 1.4 units a second, fading out over .9 s. A test works out, from the shaders and in draw order, what the screen shows outside the Earth, from just below the bottom of the low sun's halo (1.34 under the horizon line; at some sizes no ground lies under it) to 1.4 above the noon sun's middle: the stills' background `#0d0b1f`, then the added glows (the air, the horizon glow, and both suns' halos and rays; each ray spoke is taken at its brightest, so the rays are over-counted), then the parts drawn over (the horizon line, both beams, the two sun cores, modelled as flat discs), then the added dot glow, after the sRGB step, over a grid of points .025 apart at seven moments and for four param sets (the defaults; white air .9 thick on radius 3; air .3 thick on radius 6; white air .9 thick on radius 6). The brightest channel found is 1.000, inside the noon sun's core (its own colour has red at 255); outside the two sun cores it is .990 (white air on radius 6; .9535 with the defaults). The model does not clip at 1 as the screen does, so it can only overestimate. It leaves out the lit ground (the Earth covers the sky glows below its surface; measured in the stills instead) and the sparks and the dot core (drawn over, with colours at or below 1); a check that a doubled horizon glow is caught shows the test can fail. Measured in the stills (1080 by 1920): in the wide shots (34.6, 36.9 and 38.5 s) the drawing starts at rows 294, 297 and 300 (the noon sun's rays) and the Earth is solid from the dot down past the bottom of the action area (row 1440) and on below the captions, so the scene fills rows 294 to 1440 (about 59.5% of the height) above the captions; the dot's middle is at (783, 918) at 34.6 s and (831, 918) at 38.5 s, the noon sun's core at (830, 445) and the low sun's at (279, 918) at 38.5 s. Only the Earth (from about row 975 on the right) and the air shell reach the side edges; the suns, the horizon glow, the line, the beams and the dot are clear of them. In the close shots (41 and 43.8 s) the low sun's core is at (151, 880), wholly in frame, the dot at (932, 880) and the noon sun's core at (933, 208); the low sun's outer rays and halo touch the left edge (rows from about 784, about 200 rows). At 38.5 s the white long beam's middle line over the air (row 918, x = 450 to 750) is (208 to 209, 210 to 211, 217 to 219) between the horizon line's dashes and (219 to 220, 221 to 222, 227 to 229) over them: the line is drawn under the beam (at most .85 strong), so its dashes show through. The dashes fade at both ends: at 34.6 s (row 918, right of the dot) a dash rises from (33, 49, 98) at x = 859 to (90, 103, 145) at x = 864 and falls back to (33, 49, 98) by x = 876, at most 17 per channel between neighbouring pixels; at 43.8 s (row 880) one rises from (52, 54, 100) at x = 995 to (127, 127, 165) at x = 1002 and falls to (46, 54, 100) by x = 1019, at most 18. At 41 s there are 7,205 clearly blue spark pixels (blue at least 170 and at least 120 above red), their mean (43, 119, 204), hue 212 degrees, saturation .79; the bluest of them has blue 247 (none at 255). At 43.8 s the long beam's middle line (row 880) runs from white (213, 212, 205) at x = 340 through yellow (220, 212, 52) at x = 460 (hue 57 degrees), orange (220, 150, 53) at x = 580 (hue 35) and (232, 111, 63) at x = 700 (hue 17) to red (220, 76, 53) at x = 760 (hue 8), and the dot's middle is (248, 78, 43) (hue 10, a red-orange matching the beam's end). In all five stills the only pixels above the captions with a channel at 255 are in the two sun cores (their own colours, `#fff6e0` and `#ffe2b8`, have red at 255) and their soft rims; everywhere else the brightest channel is 248 (the dot's middle). The state is a function of time only (a test checks that a cold frame equals a warm one), and the spark paths are seeded (`KIT.math.hash`).

**Word anchors in `path_compare`:** scene 6's window is the second `That's` (33.6 s) to the third `So` (44.74 s). In the stills storyboard: the noon sun from the second `That's` (33.6 s); the horizon glow and the horizon line from `sunsets` (34.3 s) to `are` (34.7 s); the low sun from `low` (36.12 s); the long beam from `travels` (37.59 s) to the second `more` (38.48 s); the noon path dims from the second `much` (38.18 s) to the end of the second `atmosphere` (39.68 s); the sparks from the second `most` (40.4 s) to the end of `away` (41.84 s); and the dot turns warm from `mostly` (42.34 s) to `reach` (43.6 s). The camera holds until the second `When` (35.52 s), pans 2 degrees until `By` (39.68 s) and pushes in to 8.5 units until the second `has` (41.0 s). There is no plain `{"time"}` except the camera's start and end.

**`character_stage` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[2]`). The scene's window is
`{"time": 0}` to `{"time": 62}`, so the scene is built at the start and runs through the video. The set is `"A"`. The set itself is
shown only in its two parts (see `shown`).

| Param | Meaning |
|---|---|
| `hero` | `position` [x, y, z] of the chameleon in the scene's group; `tilt` (radians, the whole chameleon tilts about its z axis); `yaw` (radians, the way it faces; it sways a little around this); `skin` (its base skin colour, which the opening part starts from). |
| `backdrop.keys` | A list of `{"at": <anchor>, "color": <colour>}`. The backdrop takes each colour at its time and eases between keys. Before the first key and after the last it holds that colour. The keys must go forward in time. |
| `leaves` | `count` (how many leaves, a whole number of 0 or more); `spread_x` and `spread_y` (how wide and how tall the leaf field is); `depth_near` and `depth` (the leaves lie from `depth_near` back to `depth_near` minus `depth`, behind the chameleon). |
| `myth` | `fade_in` window (the skin starts to follow the backdrop colour), `fade_out` window (the skin stops following it), `skin_lag` (seconds the skin colour trails the backdrop), `skin_lift` (0 to 1: how far the trailing colour is lifted toward white). |
| `pulse` | `window` (the skin glow rises and falls over it) and `amount` (how strong the glow is). |
| `shown` | `myth_until` (the set, with its backdrop and leaves, is shown before this time); `finale_from` (the set is shown again from this time to the end, without the backdrop and leaves). |
| `finale` | `from` (the finale look replaces the opening look from this time); `colour_speed` and `colour_phase` (the skin colour cycles through the colour rule, `wlColor`, with the value .5 + .5 sin((t - from) x speed + phase)); `emissive` (the glow in the finale colour); `yaw_amp` (how far the head sways in the finale); `sparkles` window (the sparkles grow in over it). The finale block is kept here for the finale group (group E) to review. |

**Internal look of `character_stage`** (in `scenes/character_stage.js`, not in the storyboard): the head sway (speed .5, size .1), the breathing (speed 2.2, size .012), the glow pulse speed (9), the two leaf shades (1.4 and .55 times the backdrop colour), the backdrop square (48 wide, at z -7), the leaves' bob (speed .8, size .25) and turn (speed .5, size .4), the leaf shape and the seeded leaf positions, and the sparkles (70 points, size .3, opacity .9, white, and how they move). The chameleon model itself is `assets/chameleon.js`. The full list with reasons is in `reports/stage2-report.md`, Group D.

**Word anchors in `character_stage`:** 20 of the 23 times are word anchors. The 3 plain times are the window (0 s and 62 s) and the first backdrop key (0 s), where no caption edge is within 0.3 s.

**`layer_stack` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[6]`). The scene's window is `{"from": So end +0.04 s, "to": nanocrystals, end -0.02 s}`, so it is shown from 5.6 s to 19.2 s, and its set is `"S"`.

| Param | Meaning |
|---|---|
| `slide_distance` | how far a slab starts from its place when it slides in (7 for the chameleon). |
| `skin_layer`, `pigment_layer`, `crystal_layer` | the index (counted from 0, in the `layers` list) of the layer that plays each role: the skin colour, the pigment granules and glow, and the crystal hints and glow. The chameleon uses 0, 1 and 2. The module checks each index is a layer. |
| `layers` | a list of 1 to 8 layers, in list order: `name` (the label text on the slab), `y` (height), `colour` (for the skin layer, its light end), `opacity` (0 to 1; below 1 the slab is see-through), `slide_from` (1 = slides in from the right, -1 = from the left), `slide` (window: the slab slides in) and `label_in` (window: its label fades in). |
| `label_out` | window: the labels fade out, all together. |
| `darken` | `keys`: a list of `{"at": <anchor>, "v": <number>}`, the skin's darkness from 0 (light) to 1 (dark). It is eased between keys and held before the first and after the last key. It drives the skin colour (from the skin layer's colour to `skin_dark`) and the granules' spread. |
| `skin_dark` | the dark end of the skin colour. |
| `swatch` | `position` [x, y, z] of the swatch sphere in the scene's group; `in` and `out` windows (it grows in, then shrinks away). |
| `granules` | `dark` and `light` (the two granule colours), `disc` (the colour of the disc under them), and `pop`: `window` and `stagger` (each granule starts its own window up to `stagger` seconds later than the first, so they spread in turn). |
| `pigment_glow` | `in` and `out` windows of the pigment glow. Its colour is the pigment layer's colour. |
| `nano_glow` | `in` and `out` windows of the crystal glow. Its colour is the crystal layer's colour. |
| `hints` | `colour` and `emissive` (the colour and glow of the small crystal cubes), `window` (they appear over it) and `stagger` (each cube starts this many seconds after the one before it). |

**Internal look of `layer_stack`** (in `scenes/layer_stack.js`, not in the storyboard): the slab size (3.4 by .46 by 3.4), the slab roughness (.4), the white outline (opacity .4), the label plate (width 1.35, standing 1.95 in front of the slab), the stack's slow sway (size .3, speed .35), the swatch sphere (radius .4) with its pulse and bob, the glow strengths (.28 for the pigment, .3 for the crystal) and the pigment flicker, the granule layout (9 discs in a 3 by 3 grid, 22 granules on each) with their sizes and jitter, and the cube grid (6 by 6, .54 apart, cubes .09) with its pulse. The full list with reasons is in `reports/stage2-report.md`, Group E.

**Word anchors in `layer_stack`:** all 46 times are word anchors (none is a plain `{time}`), and each resolves to exactly the legacy number.

**`character_pair` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[7]`). The scene's window is
`{"from": Just start +0.08 s, "to": light end -0.04 s}`, so it is shown from 44.6 s to 56.6 s, and its set is `"P"`.

| Param | Meaning |
|---|---|
| `first`, `second` | the two characters. Each has `position` [x, y, z] (in the scene's group), `yaw` (the turn about the vertical axis, in radians), `scale` (0 or more), and `skin`: `{"keys": [{"at": <anchor>, "v": <number>}]}`. `v` is the wavelength the colour rule reads (0 short and blue to 1 long and red); the skin eases between keys, holds before the first and after the last, and the keys must go forward in time. `first` may also have `dim`: `{"colour", "in", "out"}` (the character is tinted toward `colour` during `in` and back during `out`). The chameleon's second character has no `dim`. |
| `grey` | `colour` and `window`: both characters turn toward this grey over the window. |
| `hearts` | `count` (1 to 12), `colour`, `size`, `from` and `to` (each [x, y]: where the hearts travel), `z`, and the `in` and `out` windows (the hearts appear, then go away). |
| `bolts` | `colour`, `size`, `positions` (1 to 4 bolts, each [x, y, z]), the `in` and `out` windows (the flicker on and off) and `pop` (the size pops up over it). |
| `sun` | `position`, `colour` (the core), `ray_colour` (the rays), `size` (the largest size) and the `in` and `out` windows. |
| `icons` | the grey pictures: `colour`, `size`, `z`, `fade_in` (the window in which they rise), `fade_out` (`from`, `to` and `stagger`: each picture fades out `stagger` seconds after the one before), and `list` (1 to 8 pictures: `kind` "heart", "bolt" or "sun", and `x`, `y`). |

**Internal look of `character_pair`** (in `scenes/character_pair.js`, not in the storyboard): the glow a character gets as it turns grey (.1); the eye phases (0 and 2) so the two characters' eyes are out of step; the body sway (size .03, speeds 1.3 and 1.1); the heart speed (1.1 cycles per second), its sideways wobble (.35 at frequency 9), its size (.6 base, .5 swell) and flicker (.12 at speed 12); the bolt's flicker (.75 base, .25 at speed 30, phase 2 per bolt) and its pulse (.08 at speed 25); the sun's spin (.6), its core (radius .5, 28 by 20 segments), its eight rays (ring radius .85, cone radius .1, length .45, 8 sides) and the rule that a sun below .01 is hidden; the grey pictures' strength (.75) and pulse (.06 at speed 3). The chameleon model itself is `assets/chameleon.js`. The full list with reasons is in `reports/stage2-report.md`, Group F.

**Word anchors in `character_pair`:** all 47 times are word anchors (none is a plain `{time}`), and each resolves to exactly the legacy number.

**`lattice` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[0]`). The scene's window and set are on the scene itself. The scene must be listed before `light_rays` (see "Order matters" above).

| Param | Meaning |
|---|---|
| `track` | the name of a number track that drives the lattice (text). The chameleon uses `"wavelength"`. |
| `colour` | must be `"by_wavelength"`: the crystals, their lines, the glow light and the small chameleon take the wavelength colour (the colour rule in `engine/colors.js`). |
| `per_side` | how many crystals along each edge of the cube (a whole number, 1 to 8). The chameleon uses 4, so 64 crystals. |
| `spacing` | `{from, to}`: the gap between crystals goes from `from` to `to` as the track goes from 0 to 1 (0 or more). The chameleon uses .52 to 1.18. `light_rays` reads this gap, through the shared value. |
| `grow` | window `{from, to}`: the crystals grow in, each one a little after the one before. |
| `links` | window `{from, to}`: the lines that join neighbouring crystals fade in. |
| `shake` | `ramp_in` and `ramp_out` windows (the shake grows, then dies away), `crystal_amount` (how far the crystals jump, 0 or more) and `chameleon_amount` (how far the small chameleon jumps, 0 or more). |
| `chameleon` | the small background chameleon: `appear` window (it grows in), `position` [x, y, z] (in the set), `scale` (0 or more), `yaw` (radians, the way it turns) and `colour_amount` (how much of the wavelength colour it takes, 0 or more). |

**Internal look of `lattice`** (in `scenes/lattice.js`, the `LOOK` table, not in the storyboard): the crystal's size, detail, glow, roughness and metalness; the grow stagger (.01 s); the small wobble (its size and its speed and phase factors); the shake's seed speed and offset; the crystal pulse (size .1, speed 3); the lines' opacity (.45) and lightening (.55); the glow light's strength (1.2 times PI), range (9) and decay (2); the small chameleon's eye phase (1) and its shake speeds (50 and 43). Each one is listed with its reason in `reports/stage2-report.md`, Group H.

**`light_rays` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[1]`). The scene's window and set are on the scene itself. Its window is the same as the lattice's, so it is shown exactly when the lattice is.

| Param | Meaning |
|---|---|
| `track` | the name of the number track that drives the light (text). The chameleon uses `"wavelength"`. |
| `colour` | must be `"by_wavelength"`: the coloured light takes the wavelength colour. |
| `in_colour` | the colour of the white light, written as text (`"#ffffff"` or a colour name). A number is refused. |
| `out_wavelength` | `{from, to}`: the wavelength of the coloured light (on the 0 to 1 scale of the track) goes from `from` to `to` as the track goes from 0 to 1. The chameleon uses .3 to .95. |
| `second_phase_at` | an anchor: from this time on, each row uses its later growth ramp and the lower beam height. The chameleon uses the word "territorial" (31 s). |
| `incoming`, `outgoing` | each has `windows` (1 to 4 beams, each `{from, to, fade_in, fade_out}`: the beam rises over `fade_in` seconds from its start and falls over `fade_out` seconds before its end; the row uses the largest of its beams), `grow_early` and `grow_late` (windows: how far the row has grown along its path before and after `second_phase_at`). |

The beams start at the top of the lattice. The height is read from the `lattice` scene through `ctx.shared.lattice` (the scene publishes its spacing there), so `light_rays` fails with a clear message if no lattice comes before it.

**Internal look of `light_rays`** (in `scenes/light_rays.js`, the `LOOK` table): 64 spheres per row; the spheres' detail (12 by 9) and sizes (.035 for the white light, .04 for the coloured light); the white light's opacity (.85); the cut-off below which a row is hidden (.01); the wiggle of each row (size, length and speed); the beam's lift above the lattice (.35) and its two heights (2.2 and 1.2); the two ends and the source of each beam; and how far the coloured beam rises (1.5). Each one is listed with its reason in `reports/stage2-report.md`, Group H.

**`meter_gadget` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[3]`). The scene's
window and set are on the scene itself (`window`, `set`):

| Param | Meaning |
|---|---|
| `track` | the name of a number track that drives the gadget (text). The chameleon uses `"wavelength"`, the track in the storyboard's `tracks` section (group G). The scene refuses a name that is not defined when it is built. |
| `rings` | how many broadcast rings travel up the antenna (a whole number, 1 to 12). The chameleon uses 7. |
| `radio` | the colour of the radio box (hex such as `"#20242c"`, or a colour name). |
| `rings_in` | window `{from, to}`: the rings fade in (their opacity rises from 0 to full). |
| `glow_flash` | window `{from, to}`: the tip's extra flash turns on (it eases up). |
| `glow_fade` | window `{from, to}`: the extra flash fades out. |
| `glow_shrink` | window `{from, to}`: the tip's size eases back down after the flash. |

The colour of the tip, the strip's cursor and the rings is the track's wavelength colour (the colour rule in
`engine/colors.js`), so it is not a param. The cursor and knob turn with the track number.

**Internal look of `meter_gadget`** (in `scenes/meter_gadget.js`, not in the storyboard): the antenna's shape and the
radio box's size, the strip's 24 gradient steps, the metal (colour `#b8c0cc`, metalness .8, roughness .3), the tip's white
glow and light, the ring speed (.9), ring opacity (.9), ring size (starts at .15, grows by 2.9), the tip glow's steady
pulse (base .55, size .35, speed 6), the flash's size (.8) and shrink (.5), the cursor range (2.2) and knob turn (4), and
the small cursor and knob parts. The full list with reasons is in `reports/stage2-report.md`, Group B.

**`prop_bust` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[4]`):

| Param | Meaning |
|---|---|
| `fade_out` | window `{from, to}`: the props shrink away and fade (1 minus an eased ramp from `from` to `to`). |
| `can` / `flask` | `position` [x, y, z] (in the scene's group), `color` (hex such as `"#d33a3a"`, or a colour name), `pop_in` window (the prop grows in, with a small overshoot), `shake` window (the wobble grows from `from` to `to`), and `x` (the X mark). |
| `can.x` / `flask.x` | the X mark: `position`, `color`, `fade_in` window (its opacity rises), `pop_in` window (its size pops in). |
| `atom` | `position`, `color` (the three rings and the electrons), `appear` window (the atom grows from nothing). |

Colours are checked for shape only by the schema (`schema/scenes/prop_bust.schema.json`): any letters-only name passes it, and unknown names are rejected by the colour module (`parseColor` in `engine/colors.js`) when the scene is built.

A window is `{"from": <anchor>, "to": <anchor>}`. `from` must be before `to`. Every time is an anchor: a word anchor
(`{"word": "No", "occ": 1, "edge": "start", "offset": 0.05}`) or a plain `{"time": 12.3}`.

**Internal look of `prop_bust`** (in `scenes/prop_bust.js`, not in the storyboard): the cylinder and sphere sizes and
segment counts, the roughness of the can, the roughness and metalness of the flask (the lid's metal settings are in the legacy scene, not here: `prop_bust.js` has only a fallback for them, see the last paragraph of this section), the X mark's size (1.2), the wobble speed (9) and size
(0.06), the pop-in curve (`popE` in `engine/math.js`), the atom's ring size (radius 0.62, tube 0.012) and tilts, the
rings' opacity (0.7), the electron size (0.055), and the electron speeds and start positions. The full list with reasons
is in `reports/stage2-report.md`, Group A.

**The lid's metal** is the same material object as the antenna's metal in the `meter_gadget` scene. `meter_gadget` makes it and
publishes it in `ctx.materials.metal`; `prop_bust` uses it for the lid. What is proven: with that same object, the frame at
44.285 s differs by 0 pixels, against 33 pixels with a separate material. What is not proven: why. The suspected cause is
three.js draw order of opaque objects. If `ctx.materials.metal` is missing (no `meter_gadget` before `prop_bust`),
`prop_bust.js` makes a separate material, which may render differently. The chameleon storyboard lists `meter_gadget` first.
See the stage 2 reports, Group A and Group B (the "Creation-order dependencies" list).

**`interaction` params** (the chameleon values are in `storyboards/chameleon/storyboard.json`, `scenes[5]`; the sky-blue video uses it unchanged in `storyboards/sky-blue/storyboard.json`, `scenes[1]` and `scenes[8]`, where scene 7 keeps its `q` icon at zero opacity). The scene's window
and set are on the scene itself. Each icon (`x` and `q`) has:

| Param | Meaning |
|---|---|
| `sprite` | the picture: `"q"`, `"x"`, `"heart"`, `"sun"` or `"bolt"`. |
| `color` | the picture's colour (hex such as `"#ff3b3b"`, or a colour name). |
| `position` | `[x, y, z]` in the scene's group (the set's x is added by the timeline). |
| `size` | the picture's size (a number of 0 or more). The pop-in grows it from nothing to this size. |
| `bob` | true or false: the icon bobs up and down around its `position` height. |
| `pulse` | true or false: the icon's size pulses around its normal size. |
| `on` | optional anchor: the icon switches on at this time. Before it (and at it) the opacity is 0. Left out = on from the start. |
| `pop_to` | optional anchor: the pop-in ends here (the icon grows from `on` to `pop_to`). Needs `on`, and must be after it. |
| `opacity` | a list of bands. The icon's opacity is the sum of the bands. A band is a list of ramps, multiplied together. A ramp is `{"in": window}` (rises from 0 to 1 over the window) or `{"out": window}` (falls from 1 to 0). |

The `x` icon in the chameleon storyboard: `on` at 3.22 s, `pop_to` at 3.55 s, one band that fades out from 5.1 s to 5.5 s.
The `q` icon: two bands. The first fades in from 5.35 s to 5.7 s and then out from 6.4 s to 6.75 s. The second fades in from
58 s to 58.4 s (the finale use). The `q` icon has no `on`, so its opacity is its bands at every time (they are 0 before 5.35 s).
Its `bob` centre is `position[1]` (3.5); the chameleon's old code set the height to 3.5 plus the bob on the first frame, so the
icon's first height (3.0 in the old code) was never drawn.

**Internal look of `interaction`** (in `scenes/interaction.js`, not in the storyboard): the bob speed (3) and size (0.12), the
pulse speed (5) and size (0.06), the pop-in curve (`popE` in `engine/math.js`, the same one `prop_bust` uses), and the list of
picture names. The icon textures, the hiding threshold (0.01) and the sprite helpers are in `assets/sprites.js`. The full list
with reasons is in `reports/stage2-report.md`, Group C.

**Word anchors in scenes.** A time is written as a word anchor when a caption word starts or ends within 0.3 s of it. The
anchor's offset is the time minus the word's time, chosen so the resolved time is exactly the same number (the check is
made with the same resolver the page uses). Otherwise the time is `{"time": ...}`.

Stage 2 turns the chameleon scene code (`template/scenes/chameleon_legacy.js`) into scene types one group at a time
(see `handoffs/02-stage2-scene-library.md`). Group A (`prop_bust`), group B (`meter_gadget`), group C (`interaction`), group D (`character_stage`), group E (`layer_stack`) and group F (`character_pair`) are done. Group G (the wavelength track moved into the storyboard's `tracks` section) is done too. Group H (set L: `lattice` and `light_rays`, with the small chameleon in `lattice`) is done too.

## How three.js gets into the page

The template needs three.js 0.160.0. Chrome will not import a module file that is opened from disk (the browser blocks it
as a cross-origin request under `file://`; this was tested). So the module text is passed in as a string instead:

- `build.cjs` writes the text into the built page as `window.KIT_THREE_SOURCE`.
- `render.cjs` and `regress.cjs` put the same text into the page before any page script runs (the `vendorThree` option in
  `tools/common.cjs`).
- `engine/core.js` turns the text into a Blob address (`URL.createObjectURL`) and imports it from there. Chrome accepts that.

The frozen reference page (`render_test/index.html`) keeps its own jsdelivr load. It is not changed.

## Where the storyboard fields are used

| Field | Used by |
|---|---|
| `schema_version` | checked by `tools/storyboard.cjs` only (must be 1). The page does not read it. |
| `meta.title` | page title (browser tab) |
| `meta.audio` | voice file name (page and render) |
| `meta.duration` | page: end of the video, progress bar, caption end. Render: length of the video. Regression: the last time used by `--every`. Camera: the last key of the camera path must be at or after this time. |
| `meta.canvas` | page: picture size (canvas width and height). Render: default width and height (the `--width` and `--height` options override them). |
| `meta.fps` | render only: frames per second (the page does not read it; `--fps` overrides it). |
| `captions.max_words`, `max_chars`, `comma_break_min_chars` | page: how words are grouped into caption lines |
| `captions.active_scale`, `gap_em`, `base_color`, `active_color` | page: caption look (set as CSS variables at start-up) |
| `captions.bottom_percent`, `tag_top_percent` | page: caption position and chapter tag line position |
| `words` | page: caption text and the highlighted word. Regression: `--after-words` times. |
| `chapter_tags` | page: shows the chapter tag line when true; hidden when false or left out. Regression: the tag-code run sets it to true in memory. The checker accepts only true, false or no value. |
| `stars` | page: draws the 1,200 background stars when true or left out; not drawn when false. Read by `engine/data.js` (as `STARS`) and passed to the legacy scene by `engine/core.js`. The checker accepts only true, false or no value. See "Stars". |
| `chapters` | page: chapter tag text and when it shows. Regression: the tag probe times (tag-code run). |
| `chapters[].anchor_hint` | a note for stage 2 (not used by the page or the tools) |
| `sets` | page: the five set positions (x in the world), read by the legacy scene (the stars), by `engine/camera.js` (the camera keys and the orbit) and by `engine/timeline.js` (a scene's `set` name sets its position). Checker: all five must be numbers. |
| `lights` | page: the lighting (see "Lights"): the moods, the physics tint, the rivals' flash, the finale rim and the fog. Read by `engine/lights.js` before the legacy scene is built. Required. Checker: `tools/storyboard.cjs` runs the same `plan()` as the page. |
| `camera` | page: the camera (see "Camera"): the path, the view, the shake and the finale orbit. Read by `engine/camera.js` before the scenes are built. Required. Checker: `tools/storyboard.cjs` runs the same `plan()` as the page, with the words, the sets and the duration. |
| `tracks` | page: the named number tracks (see "Number tracks"). Defined by `engine/core.js` before any scene is built. Left out = none. Checker: `tools/storyboard.cjs` runs the same `plan()` as the page. |
| `scenes` | page: the scene list (see "Scene catalogue"). Each entry's `type`, `window` and `set` are read by `engine/timeline.js`; each scene's `params` by its module. Checker: `tools/validate.cjs` (the whole entry, each scene's params, the order rules); `tools/storyboard.cjs` checks the shape of each entry and that `set` is one of the five set names. |
