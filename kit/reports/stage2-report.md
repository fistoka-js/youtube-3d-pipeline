# Stage 2 report: scene library, camera, lights and tracks driven by the storyboard

Status: stage 2 complete, awaiting Jacob's acceptance. The work is committed in 16 commits (`6f239be` to `12749e1`, listed in part 2 below). Nothing is pushed. Jacob's camera verdict: 'keep raw for the chameleon; named shots are shipped for stage 4 use'. The chameleon video keeps the raw camera.

## Stage 2 summary for acceptance

How to read this part: it is the summary, in plain English. The numbered sections after it (1 to 23) are the detailed record, written group by group as the work went. Where those sections say "nothing is committed", that was true when they were written; part 2 below is the current state. Every number here was checked against the logs, the storyboard file, the code or git. The earlier checks were made on 6 November 2026; the re-run on the final committed code was made on 9 November 2026 (section 21.8). Log files are in `kit/render/stage2-logs/` unless a path says otherwise.

Words used here: a **word anchor** is a time given by a caption word (for example "the start of the word 'red'"). **Tolerance 0** means a pixel passes only if it is exactly the same colour as in the reference. The **frozen reference** is `render_test/index.html`, the approved page, which is never edited. A **tag probe** is an extra moment at which the chapter tag line is checked.

### 1. What stage 2 was for, and where it stands

**The purpose.** Stage 1 moved the caption words and chapters into a data file (the storyboard). Stage 2 did the same for everything else specific to the chameleon video: the scenes, the camera moves, the lights and the number tracks. After stage 2 the page code holds reusable parts, and `kit/storyboards/chameleon/storyboard.json` says what this video does. The picture must not change, so every check compares against the frozen reference.

**Done and checked**
- Each of the eight scene types has its own module and reads its values from the storyboard: `lattice`, `light_rays`, `character_stage`, `meter_gadget`, `prop_bust`, `interaction`, `layer_stack`, `character_pair`.
- The camera, the lights and the wavelength number track are read from the storyboard (`engine/camera.js`, `engine/lights.js`, `engine/tracks.js`).
- The picture check against the frozen reference finds zero different pixels (table below).
- The full 1080 x 1920 render has the same frame count (1831) and length (61.03 s) as stage 1 (part 5). This is true of the final-code render too (9 November, section 21.8).
- The validator (`tools/validate.cjs`) passes the chameleon storyboard, and refuses 19 deliberately broken storyboards with a message for each (fixtures in `kit/tests/fixtures/broken-storyboards/`).
- Named camera shots were built and calibrated. They are shipped for stage 4 use; the chameleon does not use them (part 6).

**Not done, or not checked**
- **The every-0.5 s sweep and the 1080 render now cover the final page code.** They were re-run on 9 November on the final committed code (HEAD `12749e1`), and both passed (section 21.8). The earlier run of 6 November (17:06 to 17:13) is kept as history in section 21. The 4-chunk render was not repeated on the final code.
- **The MP4 files are not identical to stage 1's**, and the reason is not found. Measured frame by frame, the earlier 2-chunk file has 285 of 1831 frames identical to stage 1's, and the final-code 2-chunk file has 280 of 1831 (sections 21.4 and 21.8). The earlier file's differences were small (lowest PSNR 39.12 dB). The final file's PSNR was not measured.
- The named camera was not rendered at 1080 x 1920, and no full render with it exists.
- Nobody has looked at the page on screen. The regression proves pixels at the sampled moments, not how the page feels.
- Node 18 and Node 20 were not run. Only Node 24 is installed on this PC.
- `npm test` was not run as one command. One earlier run gave 16 failures; the cause is not proven (part 8).
- The review loop (fixer and skeptics) is run by the main conversation. The report records review rounds for many groups, but no single record shows two clean runs in a row for the whole stage. I did not verify that.
- Stage 3 and stage 4 items: part 8.

**Regression results** (every row: tolerance 0, maximum 0 % different pixels)

| Check | Frames | Different pixels | Result | Log (in `kit/render/stage2-logs/`) |
|---|---|---|---|---|
| Default, main run (tag line hidden in both pages) | 22 | 0 in every frame | PASS 22 of 22 | `group-strict-mode-fix2-regress-default.txt` (run 22:33) |
| Default, tag-code run (tag line shown; 51 tag probes added) | 73 | 0 in every frame | PASS 73 of 73 | same log |
| Every 0.5 s, main run (0 to 61 s), final committed code | 123 | 0 in every frame | PASS 123 of 123 | `final2-regress-every0.5.txt` (run 9 November, HEAD `12749e1`). The earlier run of 6 November (17:06) also passed: `final-regress-every0.5.txt` |
| Every 0.5 s, tag-code run (123 plus 51 tag probes), final committed code | 174 | 0 in every frame | PASS 174 of 174 | `final2-regress-every0.5.txt` (same log as the row above). The earlier run also passed: `final-regress-every0.5.txt` |
| Rebuilt single-file page (`kit/build/chameleon.html`), main run | 22 | 0 in every frame | PASS 22 of 22 | `group-strict-mode-fix2-regress-rebuilt.txt` (run 22:33) |

The log of the default check ends with `REGRESS PASS: 2 of 2 runs passed.`; the every-0.5 log ends the same way with 123 and 174.

### 2. The commits, in order (oldest first)

Stage 1 ended at `195f8c1`. The commit `10436eb` (handoff text only) sits between stage 1 and stage 2 and is not stage 2 code. Stage 2 is these 16 commits (from `git log 10436eb..12749e1`):

| # | Commit | What it does |
|---|---|---|
| 1 | `6f239be` | Foundation: the page split into engine files and one legacy scene file, with the picture unchanged |
| 2 | `7978678` | `prop_bust` (paint can, dye flask, X marks, atom) driven by the storyboard |
| 3 | `f5aef7a` | `meter_gadget` (antenna, colour strip, rings, glowing tip); set positions move into the storyboard |
| 4 | `e035183` | `interaction` (the red X and the question icon of set A) |
| 5 | `c2f7652` | `character_stage` (the chameleon on its branch, set A, with its finale half) |
| 6 | `ea9304c` | `layer_stack` (the skin slabs, set S) |
| 7 | `eeb4183` | `character_pair` (two chameleons, hearts, bolts, sun, grey pictures; set P) |
| 8 | `05dd2b1` | The wavelength number track moves into the storyboard's `tracks` section |
| 9 | `3c84fc8` | `lattice` and `light_rays` (set L) |
| 10 | `1f05d7e` | The lights move into the storyboard (`engine/lights.js`) |
| 11 | `3a8c4ed` | The camera moves into the storyboard, raw mode (`engine/camera.js`) |
| 12 | `5882f32` | Every module refuses what its schema refuses (numeric colours; schema batteries) |
| 13 | `01a09ac` | Storyboard schema and `validate.cjs`, with 19 broken-storyboard fixtures |
| 14 | `523e45c` | Final whole-video checks and the render comparison (section 21) |
| 15 | `a582abf` | Named camera shots, the calibration tool and a shared value describer; the raw camera is still shipped |
| 16 | `12749e1` | `validate.cjs --strict` (overlap, scene length, coverage); the page accepts the `overlap` and `length_ok` flags |

**Not pushed.** `git log origin/main..HEAD` counts the commits ahead of origin: 20 at the time of writing (the 16 above and `10436eb`, `195f8c1`, `7f011be` and `303e25f`). Once the documentation edits of 9 November are committed as one commit, the count will be 21. Until that commit is made, `kit/README.md` and `kit/reports/stage2-report.md` are modified, so the tree is clean only after it. Nothing has been pushed.

### 3. The scene catalogue: what each part takes from the storyboard

| Part | What it takes from the storyboard |
|---|---|
| `prop_bust` | A fade-out window. The paint can and the dye flask: position, colour, pop-in window, wobble window, and a red X mark each. The atom: position, colour, appear window. |
| `meter_gadget` | The name of a number track; how many broadcast rings (1 to 12); the radio box colour; four windows for the rings and the glowing tip. |
| `interaction` | Two icons, the X and the question mark: picture, colour, position, size, bob and pulse switches, switch-on time, pop-in end, and opacity bands. |
| `character_stage` | The chameleon on its branch: position, tilt, turn and base skin colour; backdrop colour keys; leaf count and spread; when the set shows; the skin glow; the finale colour cycle and sparkles. |
| `layer_stack` | The skin cross-section: slide distance; which layer plays skin, pigment and crystal; 1 to 8 layers with names, heights, colours, opacity and windows; darkness keys; swatch; granules; glows; cube hints. |
| `character_pair` | Two characters (position, turn, size, skin keys), optional dimming on the first; the grey end colour and its window; hearts, bolts, sun and grey pictures with their windows. |
| `lattice` | The name of a number track; the crystal colour rule; crystals per side (1 to 8); the spacing range; grow and link windows; shake windows and amounts; the small chameleon's position, size, turn and window. |
| `light_rays` | The name of a number track; the white light's colour; the coloured light's wavelength range; the second-phase word; 1 to 4 beams per row, with windows and fades. |
| Camera (`engine/camera.js`) | The 32 raw keys (position, target, set, ease); the view framing; two shake windows with frequencies; the finale orbit. Named mode (shipped for stage 4 use; not used by the chameleon) takes a start pose and nine shot types. |
| Lights (`engine/lights.js`) | Ten lighting moods in time order; the blend time; the physics tint (on a track); the rivals' red flash; the finale rim colour. |
| Tracks (`engine/tracks.js`) | Named number tracks: keys with anchors, values and an ease, and an optional cosine tail. The chameleon has one, `wavelength`, with 18 keys. |
| Timeline (`engine/timeline.js`) | The scene list: each scene's type, window, set and params. It shows each scene only inside its window and builds them in list order. The five set positions are in `sets`. |
| Validator (`tools/validate.cjs`) | Builds nothing. It checks the whole file and prints each problem with its path. `--strict` adds the overlap, length and coverage rules. |
| Legacy stars (`scenes/chameleon_legacy.js`) | Nothing. The 1,200 stars are still hard-coded (part 4). |

### 4. The list of what still feels chameleon-specific

How to read it. "Hard to generalise": **S** = a small code edit; **M** = a real change to one module or to the storyboard format; **L** = a new module or a new asset. "Stage 3 needs it?" is my judgement for a second topic. Each item was found by reading the code in `kit/template/` and the sections of this report. Where I could not judge, the entry says "not checked".

**4.1 Engine and shared parts**

| Item (where) | Hard to generalise | Stage 3 needs it? |
|---|---|---|
| The 1,200 stars are still in the legacy scene file, which holds nothing else (42 lines). They spread over set P's position plus 45 and use the `glow` sprite. `engine/core.js` always calls the legacy scene by name (`K.scenes.chameleon`). | S to M (move the stars into a scene module, and stop the named call) | Yes: decide whether a second topic gets the same star field. |
| The wavelength colour rule (`wlColor`, in `engine/colors.js`) maps a number from 0 to 1 to a fixed hue. It is the only colour rule: `lattice` and `light_rays` accept only `"by_wavelength"`. | M (a second colour rule, with its schema) | Yes, if a topic colours by a different number. |
| Light effects are named after this video: `physics` (a tint from the wavelength track), `rivals` (a red flash), `finale` (a rim colour cycle). The light layout is fixed in code: the key light sits at [3, 4, 6] and the rim light at [-4, 2.5, -4] from the camera's target (`engine/lights.js`, `LOOK`). | S to rename; M for a general effect list | Yes: the names and the list of effects. |
| The camera's look is fixed in code: field of view 54 degrees, plus up to 18 at speed 70 (the "whoosh"), and the fly curve. There is no per-key field of view (`engine/camera.js`, `LOOK`). | S (the numbers may stay as look) | No, unless a topic needs a different feel. |
| The camera's shake windows copy anchors from the lattice's shake and the lights' rivals (written twice in the storyboard; a test checks the copies). | M (the storyboard needs a way to refer to another anchor) | Yes, if a second video reuses this shake timing. Decision for Jacob (part 8). |
| Creation order: lights and camera are built before the scenes; tracks before the scenes; `lattice` before `light_rays` (refused at build); `meter_gadget` before `prop_bust` (the validator refuses the wrong order, and the page would make a separate lid metal, see 4.2). | M (a general "named shared object" rule) | Yes, when a new scene shares an object with another. |
| Set positions (A, S, L, T, P) are data in `sets`. Any name listed in `sets` works (`engine/camera.js`, `setName`). | S | No. |
| Scene types: a fixed list of eight, registered in code. A new type needs a module and a registration. | M | Yes: adding types is stage 3's job. |
| The validator's order rule (`meter_gadget` before `prop_bust`) is stricter than the page. | S | Yes: a decision (part 8). |

**4.2 Scene modules**

| Module (item) | Hard to generalise | Stage 3 needs it? |
|---|---|---|
| `prop_bust`: the can, flask, atom and X mark are fixed shapes (geometry). | L for a new prop | Only if a new prop is wanted. |
| `prop_bust`: the fallback lid metal is a second copy of the metal values (colour `0xb8c0cc`, metalness .8, roughness .3). It is used only if `meter_gadget` is missing, and it has never been checked against the picture. | S (remove the copy) | Yes: decide the rule. |
| `prop_bust` and `meter_gadget`: the lid uses the antenna's metal object (`ctx.materials.metal`). Without the shared object, the frame at 44.285 s differed by 33 pixels; with it, 0 pixels. The cause is NOT proven (section 9.5; the guess is three.js draw order). | M (a shared-material registry) | Yes: any scene that shares a material should be checked at the frames where the two overlap. |
| `meter_gadget`: the antenna, radio box, rings, tip glow, cursor and knob are fixed shapes. The cursor and knob follow the track by fixed scales (2.2 and 4). The knob pointer is `#111111` and the cursor is white. | M (or L if a topic has no meter) | Only if a topic needs a meter. |
| `interaction`: five picture kinds are fixed in code: `q`, `x`, `heart`, `sun`, `bolt` (`assets/sprites.js`). The question mark is the text "?" drawn in Arial. | S per kind (a code edit each time) | Yes, if the icons differ. |
| `interaction`: the question icon's second use, at the finale (58 to 58.4 s), is this video's band. | S (already a storyboard value) | No. |
| `character_stage`: the chameleon model (`assets/chameleon.js`) is one fixed character with its own shape and skin texture. | L (a second character type) | Yes, if a second topic has a character. |
| `character_stage`: the finale part (colour cycle, sway, 70 sparkles) and the names `myth`, `shown` and `finale` come from this video's story. | M (rename and generalise) | Yes: names and the finale part. |
| `character_stage`: the backdrop square (at z -7), the leaf shapes and the seeded leaf layout, and the white sparkles are look. | S | No. |
| `layer_stack`: the layer roles are index numbers (0 skin, 1 pigment, 2 crystal). The 9 discs (3 by 3), the 22 granules per disc and the 6 by 6 hint grid are fixed. | L (the module is a skin diagram) | Only if a topic is a layered diagram. |
| `layer_stack`: the darkness track is private to the module and drives the skin colour and the granule spread. A general "tint" track is a question for stage 3. | M | Yes: decide. |
| `layer_stack`: the label text is Arial 800 at 50 px on a dark plate. The words themselves are in the storyboard. | S | No. |
| `character_pair`: the two characters are named `first` and `second`, and only `first` can be dimmed. | M (a list of characters) | Yes, if a topic has a different number of characters. |
| `character_pair`: "both turn grey" is this video's end state. Icon kinds are limited to heart, bolt and sun. The eight sun rays are fixed in code (`RAY_COUNT = 8`). | S to M | Yes, if the end state differs. |
| `lattice`: the crystal shape (icosahedron), the lines and the glow light (colour by wavelength) are fixed. The 4 by 4 by 4 size is a parameter (`per_side`, 1 to 8). | M | Only if a topic uses a lattice. |
| `lattice`: the small background chameleon is built inside this scene, with its own shake speeds (50 and 43) and eye phase (1). | M (move it out as its own type; stage 3 decides) | Yes, if a second character-like figure is used. |
| `lattice`: it publishes `ctx.shared.lattice` (crystals per side, and the spacing at any time) for `light_rays`. | M | Yes (the shared-object rule). |
| `light_rays`: the beam layout is fixed in code, not in the storyboard. The white light starts at x -2.5 (to the left of the lattice), bends at (-0.2, 0.2); the coloured light leaves at (0.2, 0.2), ends at (1.2, 0.4) and rises 1.5. | L (layout as data) | Yes, if a topic's light path differs. |
| `light_rays`: the heights above the lattice top (2.2 before the second phase, 1.2 after) and the 64 spheres per row are fixed in code. | S to M | Yes, if the layout moves. |
| `light_rays`: the second phase is the word "territorial" (31 s) in the storyboard. The meaning, a story beat, is this video's. | S (already a word anchor) | No. |

**4.3 Story-keyed names and text.** The names `myth`, `shown` and `finale` (character_stage), `physics`, `rivals` and `finale` (lights), and the word "territorial" (light_rays, in the storyboard) are keyed to this video's story. Text drawn by code: the "?" glyph and the layer labels (the label words are in the storyboard). No emoji was found in the code.

### 5. Render time, before and after

| Render | Chunks (Chrome windows at once) | Time (s) | Frames | File size (bytes) | Log |
|---|---|---|---|---|---|
| Stage 1 (reference) | 4 | 109.7 | 1831 | 49,964,532 | `kit/render/chameleon-1080.log` |
| Stage 2, 2 chunks, earlier run (6 November) | 2 | 143.9 | 1831 | 49,946,974 | `kit/render/stage2-logs/final-render-2chunks.txt` |
| Stage 2, 2 chunks, final committed code (9 November) | 2 | 152.5 | 1831 | 49,944,031 | `kit/render/stage2-logs/final2-render-2chunks.txt` |
| Stage 2, 4 chunks, earlier run (6 November; not repeated on the final code) | 4 | 112.1 | 1831 | 49,973,791 | `kit/render/stage2-logs/final-render-4chunks.txt` |

**The 2-chunk time is not comparable with the older 4-chunk time (109.7 s).** Two chunks means two Chrome windows at once instead of four. The like-for-like pair is the two 4-chunk runs: stage 1 at 109.7 s and stage 2 at 112.1 s (earlier run; stage 2 about 2.4 s, or 2 %, slower). The 4-chunk render was not repeated on the final code, so there is no like-for-like figure for the final code. The two 2-chunk runs were 143.9 s (earlier) and 152.5 s (final code), 8.6 s apart. Each figure is one run, so the gaps may be run-to-run noise. None of them is shown to come from the code.

The stage 1 file and the final-code file were checked with ffprobe on 9 November (section 21.8): both 1080 x 1920, H.264, 30 fps, 1831 frames, video 61.033333 s, audio AAC 48 kHz mono 61.030000 s.

### 6. What the named camera shots cannot do

Jacob's verdict (section 22.9): the chameleon video keeps the raw camera. Its storyboard is `"mode": "raw"`. The named-shot code is shipped for stage 4 storyboards. The file `storyboards/chameleon/camera-named.json` is a comparison file only, and nothing else uses it.

- **Nine shot types only:** `hold`, `push_in`, `pull_out`, `orbit`, `pan`, `tilt`, `fly_to`, `drift`, `whip`. No other movement can be written.
- **Each shot is an 8-piece polyline** (`LOOK.subSteps` = 8): the camera moves straight between 8 points, so a curved shot is a rough curve.
- **Calibration is greedy, in time order.** Each segment is chosen once, from where the last one ended. A different order could give different shots.
- **Result:** 30 of 31 segments calibrated. The worst position error is **4.0177 units at 29.00 s** (segment 15). The mean over the whole video is **0.783 units** (246 samples every 0.25 s, with shake and orbit). The look-at mean is 0.019 units and the field-of-view mean is 0.150 degrees. The camera is about 10 units from its subject.
- **Segment 30 (56 s to 61.1 s) is written as `hold`.** The finale orbit starts at 56 s and replaces the camera, so the segment is never seen.
- **The sideways slide.** The raw camera slides sideways across the whole stretch from 22.6 s to 29 s (raw keys 14 and 15 move x from -3.2 to 3.4). The brief said 28 to 29 s; the storyboard and section 22.4 say 22.6 to 29 s. No single short shot follows it closely, so segments 13 to 15 are the worst (the 4.0177 peak is at the end of this slide).
- **`fly_to` must go to a different set.** A `fly_to` inside the same set is refused.
- **Tilt is limited to 85 degrees** from level; a tilt past that is refused.
- **No shake or orbit of its own.** Named mode keeps the raw shake and the raw finale orbit. Only the path changes.
- **No per-key field of view.** The "whoosh" is fixed in code.
- **Not rendered at 1080 x 1920.** Only 540 x 960 comparison frames exist (18 images, `kit/render/stage2-named-compare/images/`).
- **Calibrated for this storyboard only.** Any other storyboard needs its own calibration run.
- **The score is my choice:** position error, plus look-at error, plus field-of-view error divided by 10.

### 7. Numbers that are defaults, and who chose them

Source: **H** = given by the handoff (`kit/handoffs/02-stage2-scene-library.md`); **A** = chosen by the authors (me, in this stage); **R** = copied from the reference page's old code; **S** = a value in the storyboard.

| Number | Value | Source | Where it is |
|---|---|---|---|
| Render chunks for the stage 2 1080 render | 2 (and 4 for the like-for-like run) | A (one 4-chunk run did not finish; the tool's own default is 1) | `tools/render.cjs`; part 5 |
| Every-0.5 s sweep | 0.5 s | H | Acceptance criterion 1 |
| Calibration sampling | every 0.25 s | H (the handoff's sampling step) | `tools/calibrate-camera.cjs` (`STEP`) |
| Candidates per segment | at least 20 | H (the minimum) | The tool uses 24 random sets per shot (A) and 3 refinement rounds (A) |
| Scene length | at least 1 s and at most 20 s | H (defaults the handoff asks to be flagged) | `tools/validate-strict.cjs` |
| Overlap length (with the flag) | at most 4 s | H | `tools/validate-strict.cjs` |
| Scenes shown at once | at most 2 | H | `tools/validate-strict.cjs` |
| Overlap flag name `overlap` | - | H | The page and the validator |
| Length flag name `length_ok` | - | A (the handoff names none) | The page and the validator |
| Float tolerance for length and overlap | 0.000001 s | A | `tools/validate-strict.cjs` (`EPS`) |
| Frame check limit | 2,000,000 frames | A | `tools/validate-strict.cjs` (`FRAME_LIMIT`) |
| Word anchor nearness rule | within 0.3 s | H ("about 0.3 s") | Word anchors, every module |
| Pass rule | zero different pixels, tolerance 0 | H (identical render, from stage 1) | Every regression row |
| Allowed exception (not used) | 8 of 255 levels, under 0.5 % of pixels, at most 5 frames | H | Handoff |
| Comparison frames | 12 largest and 6 default | H | Part 6; `kit/render/stage2-named-compare/` |
| Shortest named shot | 0.05 s | A | `engine/camera.js`, `LOOK.minSpan` |
| Time bound | 1,000,000 s | A | Camera schema (time and offsets) |
| Coordinate bound | 1,000,000 units | A | `engine/camera.js`, `LOOK.maxCoord` |
| Shot-length tolerance | 1e-9 s, or 4 float steps | A | `engine/camera.js`, `LOOK.timeTol` and `floatUlps` |
| Digits in a refusal message | 12 | A | `engine/camera.js`, `LOOK.printDigits` |
| Sub-steps per named shot | 8 | A | `engine/camera.js`, `LOOK.subSteps` |
| Tilt limit | 85 degrees | A | `engine/camera.js`, `LOOK.maxElevation` |
| Calibration score weight on field of view | divided by 10 | A | `tools/calibrate-camera.cjs` |
| Calibration seed | 20260 | A | `tools/calibrate-camera.cjs` |
| Message cut for long values | 120 characters | A | `engine/math.js`, `SHOWN_MAX` |
| Picture-check moments (MP4) | 8 s, 30 s and 50 s | A | Section 2.3 |
| Free-memory floor for browser jobs | 2 GB | A (the working rule the logs use; not in the handoff) | The logs |
| Named colours | 14 names and their hex values | A (check before a scene relies on one) | `engine/colors.js`; section 3 of the group 0 notes |
| Palette index | wraps around | A | `engine/colors.js` |
| Camera look (54 degrees, plus 18 at speed 70), fly curve, view 1.14 and .14, blend 0.9 s, the lights' start values | copied from the reference page | R | `engine/camera.js`, `engine/lights.js`, storyboard |
| Last camera key (61.1 s) | a storyboard value | S (it was a literal in `core.js` before) | `storyboard.json` |

### 8. Known limits and open decisions for Jacob

**Decisions for Jacob**
1. **The named camera (decided).** Jacob's verdict: 'keep raw for the chameleon; named shots are shipped for stage 4 use'. The chameleon keeps the raw camera, so its storyboard and the frozen-reference regression are unchanged. The named-shot code, schema, tests and calibration tool are shipped for stage 4 storyboards, and `camera-named.json` stays a comparison file.
2. **The track data shape.** `tracks.wavelength` is an object: `{"keys": [...], "tail": {...}}`. The handoff sketched a plain list of keys, which cannot hold the tail. Confirm the shape.
3. **Shake anchors written twice.** The camera's shake repeats the lattice's and the lights' anchors. A test checks that the copies match. A reference syntax in the storyboard would remove the copies; I did not add one.
4. **Handoff rules are strict-only.** The overlap, length and coverage rules run only with `--strict`. The page and normal validation do not enforce them. The chameleon fails `--strict` on purpose (43 problems). Stage 4 must call `--strict`. Confirm this policy.
5. **Which scenes need the overlap flag.** The strict check asks for the flag on the later-listed scene of every overlapping pair. The handoff says "the previous scene", which is narrower. Confirm the stricter reading.
6. **Validator-only rules.** The validator refuses an empty `scenes` list, `meter_gadget` after `prop_bust`, and unknown top-level fields; the page does not. Keep or drop.
7. **Repeat the every-0.5 s check and the renders on the final code?** The every-0.5 s check and the 2-chunk render were repeated on 9 November, and both passed (section 21.8; render 152.5 s). The 4-chunk render was not repeated on the final code. Whether to run it is open. The sweep time is not recorded.
8. **`npm test` as one command.** One run gave 445 tests with 16 failing. Each browser file passes when run alone. The cause is not proven; the one run has no saved log. Run the four browser files one at a time (part 9).
9. **Old MP4 pixel differences.** Not explained (section 21.4). The picture proof is the regression, not the MP4 comparison.
10. **Leftover temp folders.** Still in the Windows temp folder, not deleted: 1,592 folders whose names start with `kit-` (by prefix: 87 `kit-build-`, 223 `kit-built-`, 770 `kit-regress-`, 416 `kit-render-`, 80 `kit-sb-`, 16 `kit-tags-`), and `kit_render\run` (96 MB). The count in section 4 (1,588) was taken earlier; the count now is 1,592.
11. **npm audit.** No audit was run, and none is recorded in the reports.

**Known limits (recorded, no decision needed now)**
- The validator stops at the first error in each section's plan, so a second error in the same section may not be listed. Several cases are listed under "Not checked" when a bad caption word is involved. A fixed-seed fuzz of 300 pairs found none missing; a larger run of 3,000 pairs found 5 cross-section cases (section 20.14).
- A caption-text rule is a text check, not a proof of the rule (limits in `kit/README.md`).
- A long value in a message is cut at 120 characters, so its tail is lost. A symbol inside an object prints as `{}`.
- The lid metal's reason is not proven (4.2).
- Browser checks were run on this PC only (Chrome with software WebGL), not on other computers.
- Node 18 and Node 20 were not run (part 1).
- The named colour hex values are my choice (part 7).

**Stage 3 questions** (stage 3 is the second topic, to measure how much new work a topic costs)
- Does a second topic keep the star field, and if so, where does it live?
- Which light effects does a topic need? Keep the names `physics`, `rivals`, `finale`, or generalise them?
- Does a topic need a second colour rule besides wavelength?
- Is the small background chameleon a character type of its own?
- Does `layer_stack` become a general layers diagram, and is a general "tint" track needed?
- Should the light-beam layout in `light_rays` become storyboard data?
- Which new scene types does the second topic need, and does it need the shared-object rule?
- Should a second video reuse the shake timing through anchor references?
- Should the second topic use named camera shots? Jacob's verdict ships them for stage 4 storyboards. Whether stage 3 uses them is still to decide.

### 9. How to re-run everything

Run every command from the `kit` folder (`E:\Youtube Project\youtube-3d-pipeline\kit`), one at a time.

**Memory warning.** Each browser job (regression, render, build test, chapter-tag test) starts Chrome and needs a lot of memory. Run one browser job at a time, and check free memory first. The logs used a floor of 2 GB free. Output folders must be new or hold only files the tool wrote earlier: a folder with other images stops the tool with exit code 2.

| Step | Command | Expected result |
|---|---|---|
| Test one file (repeat for each of the 24 files listed in `package.json`) | `node --test tests/<name>.test.cjs`, for example `node --test tests/validate.test.cjs` | That file's tests pass (for example 92 of 92). The 20 files without a browser total 620 tests; the 4 browser files total 61 (build 20, render 10, regress 21, chapter-tags 10; the chapter-tag test takes about 5 minutes). |
| Regression, default (both runs) | `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/<new-folder>` | `REGRESS PASS: 2 of 2 runs passed.` (22 and 73 frames) |
| Regression, every 0.5 s | `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --every 0.5 --out render/<new-folder>` | 123 and 174 frames, all passing |
| Build the one-file page | `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json` | Writes `build/chameleon.html` |
| Regression of the built page | `node tools/regress.cjs --cand build/chameleon.html --only main --out render/<new-folder>` | `REGRESS PASS: 1 of 1 runs passed.` (22 frames) |
| Render, 2 chunks | `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 2 --out render/<name>.mp4` | Last line `RENDER_DONE frames=1831 ...` (use `--chunks 4` for the 4-chunk run) |
| Validate | `node tools/validate.cjs storyboards/chameleon/storyboard.json` | `OK: ... is valid (8 scenes, 165 words, 61.03 s, 32 camera keys).`, exit 0 |
| Validate, strict | `node tools/validate.cjs storyboards/chameleon/storyboard.json --strict` | 43 problems, exit 1 (by design) |
| Calibrate the named camera | `node tools/calibrate-camera.cjs` | Last line `calibrated 30 of 31 segments; whole video (chained) mean position error 0.7827, max 4.0177`. **It overwrites `storyboards/chameleon/camera-named.json` and the comparison folder.** Run it only to redo the calibration. |

Note on the every-0.5 run: the tool adds 51 tag probes to the tag-code run, which is why it has 174 frames.

### What this part did not change

Nothing in the page, the tools or the storyboard was changed by writing this part. Only this report and `kit/README.md` were edited. In the README, the edits are the top status paragraph, the "Named shots" heading and the verdict paragraph under it (status and named-shot text only). The 9 November edits are described in section 21.8.

---

## Detailed record, group by group

Note added at stage 2 completion: the groups below were written as the work went. Where a group says "nothing is committed", "not committed" or "not yet committed", that was true when it was written; part 2 above gives the current state (16 commits). The status lines are kept as history and are not updated one by one.

## Group 0 (foundation): the engine split

Status: group 0 is built and checked. Nothing is committed and nothing is pushed. No scene has been converted yet.
Review: the review loop is still running. The rounds so far:
- Round 1: 4 nitpicks.
- Round 2: 1 hygiene issue and 2 nitpicks.
- Round 3: 3 documentation nitpicks.
- Round 4: 3 nitpicks.
- Round 5: 1 omission (the palettes were not in this report) and 1 stale number.
- Round 6: clear. This is one clear run; the loop needs two clear runs in a row to finish.
- Round 7: 4 nitpicks: (1) `anchors.js` could return Infinity when the time and the offset each were finite but added up
  to more than JavaScript holds; (2) `parseColor(-0)` returned -0 instead of 0; (3) a stale test count and a wrong README
  location in the render folder; (4) the deliberate-failure rows cited files in the temporary scratchpad. All four are
  fixed in this version. Because round 7 found problems, the clear-run count is back to 0.

The round 7 fixes are in this version. The commit has not been made. This report is updated again before the commit.

## 1. What was built

Plain-language summary: the big page file was cut into smaller files. The picture does not change.

- **The page is now a short shell plus several script files.** `kit/template/index.html` keeps the markup and styles, and
  lists the script files in the order they load. The code lives in `kit/template/engine/` (the engine) and
  `kit/template/scenes/chameleon_legacy.js` (the chameleon video's own scene code, moved as it was).
- **Plain scripts, not modules.** Chrome will not load an ES module from a file on disk, so every file is a plain script
  that adds its part to one shared object, `window.KIT`. Each pure file also works in Node, which lets the tests load it.
  This is written down in `kit/README.md`, section "How the page is put together".
- **The build still makes one file.** `kit/tools/build.cjs` copies every script file into `kit/build/chameleon.html`, so it
  still works by double-click and offline. The renderer and the regression tools open the template from disk, as before.
- **Word anchors** (`engine/anchors.js`): turns `{"word": ..., "occ": ..., "edge": ..., "offset": ...}` or `{"time": ...}`
  into seconds. A word matches a whole caption word: apostrophes, hyphens and punctuation are removed from both sides, so
  "x-ray" matches "xray" but "ray" does not match it. Unknown words, out-of-range counts, any time before 0, and any result
  that is not a finite number (for example `1e308 + 1e308`) stop with a clear error that names the anchor and the scene.
  The rule and its limits are in `kit/README.md`, "Word anchors".
- **Number tracks** (`engine/tracks.js`): a named list of keys, with `value(name, t)`. The default curve is the page's old
  curve, bit for bit. There is also a step mode and a linear mode.
- **Colours** (`engine/colors.js`): the wavelength colour rule (same table, same numbers), and reading colours written as
  `"#4faa4a"`, `0x4faa4a`, or a common colour name such as `"red"` (14 names, any capitals; unknown names are refused with
  a message that lists the accepted forms). The name values are my choice (section 3).
- **Palettes** (`engine/colors.js`): `makePalette(name, colorList)` makes one named, ordered list of colours, and
  `buildPalettes(obj)` makes many from a plain object such as `{"warm": ["#ff0000", "orange"]}`. Every entry is checked when
  the palette is made, and the result is frozen. `palette.at(i)` returns the colour at index `i`, and the index wraps around
  (section 3). Storyboards do not carry palettes yet: the storyboard schema is unchanged in this group, and a later group adds
  the field.
- **Moved without change:** the maths helpers (`engine/math.js`), the caption grouping and highlight (`engine/captions.js`),
  the chapter tag line (`engine/chapters.js`), the storyboard check (`engine/data.js`), and the renderer, scene and camera
  set-up, the frame function, the audio clock and the play controls (`engine/core.js`).
- **The wavelength track** is now one list of keys (in `scenes/chameleon_legacy.js`, named `WAVE_KEYS`). Before, there were
  two lists joined at 38.405 s. Both lists had the same value (1.0) at that moment, so one list gives the same numbers.
  After 42.505 s the track follows its cosine tail, as before. Tests compare every value with the reference page.
- **The Caption-text rule now covers every file under `kit/template/`** (index.html, engine/, scenes/ and any later folder),
  one file at a time and all files joined. Tests plant violations to prove the scan reaches sub-folders and split phrases.
- **Tests:** 150 tests in eight files (up from 67 in five). Three files are new: `tests/anchors.test.cjs` (33),
  `tests/tracks.test.cjs` (15) and `tests/colors.test.cjs` (31), which is 79 tests. Two more are new in
  `tests/build.test.cjs` (every script is inlined, and a bad script file is refused) and two more in
  `tests/storyboard.test.cjs` (the scan reaches sub-folders, and a phrase split across files is found). That is 83 new tests:
  79 + 2 + 2. Together with the 67 that were there before, 67 + 83 = 150. One existing test in each of those two files was
  renamed, not added. (Round 7 added 4 tests: 2 in `anchors.test.cjs` and 2 in `colors.test.cjs`.)
- **Storyboard and schema:** no change. No new fields in this group.

## 2. What was measured

### 2.1 Regression results (the table later groups extend)

Pass rule for every row: tolerance 0, zero differing pixels, and the caption check must match. Each row was run on the
final files of the round named below. The logs are in `kit/render/stage2-logs/`. Each run's `regress-report.json` is listed
in the Output column. Each run's settings (size, times, `chapter_tags` used, and the storyboard) are recorded in that report.

Which rows were run in which round:
- **Round 7 (this round, suffix `-fix7`):** the two Default rows (540x960, main and tag-code), re-run after the two engine
  edits, and the Built page row, re-run on a page rebuilt after those edits. Output folders `kit/render/stage2-fix7/` and
  `kit/render/stage2-fix7-built/`; logs `regress-default-fix7.txt` and `regress-built-fix7.txt`. They pass.
- **Round 5 (the fix-5 round, suffix `-fix5`):** every other row except the Built page row, in the output folders
  `kit/render/stage2-fix5*`. The Deliberate-failure rows are copies of the fix-5 outputs, not re-runs (see below).

Rows last run in the fix-5 round: Full size (both rows), Dense words, Every 0.5 s (both rows) and the Deliberate-failure
rows. The chapter-tag, regress and render browser tests (section 2.2) and the 2-chunk 1080x1920 render (section 2.3) are
also from the fix-5 round.

Why they are still valid for the final code: these were not re-run, so the argument is from reading the code.

- `engine/colors.js`: the round 7 change only affects a colour written as the number -0. The chameleon scene calls only
  `wlColor` (which is unchanged), never `parseColor`, the palette functions or `hexString`. So this edit cannot reach the
  picture.
- `engine/anchors.js`: the round 7 changes add a check that throws for a result that is not a finite number, and make -0
  come back as 0. Both are error paths or a change of sign on zero. The page reaches this file through the tracks
  (`tracks.js` calls `anchors.resolve`). A search of `storyboards/chameleon/storyboard.json` found no -0 values and no
  exponent-form numbers such as `1e308`, so no value the chameleon page uses can change.
- The browser tests and the 1080x1920 render run this same page and scene. The round 7 edits add no scene call and change
  no picture value, so the same argument covers them. It is still an argument from the code, not a re-run.

History: the Built page row was first run in the fix-5 round against a page built before the round 7 edits. Round 7 rebuilt
the page (`build-fix7.txt`) and re-ran the row (`regress-built-fix7.txt`), so the row now tests the final code.

| Group | Check | Command (run from `kit`) | Size | Run | Frames | Differing pixels | Result | Output |
|---|---|---|---|---|---|---|---|---|
| 0 | Default | `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/stage2-fix7` | 540x960 | main | 22 | 0 in every frame | PASS 22 of 22 | `kit/render/stage2-fix7/main/regress-report.json` (log `kit/render/stage2-logs/regress-default-fix7.txt`, round 7) |
| 0 | Default | (same) | 540x960 | tag-code | 73 (22 + 51 tag probes) | 0 in every frame | PASS 73 of 73 | `kit/render/stage2-fix7/tag-code/regress-report.json` (same log, round 7) |
| 0 | Full size | `--full --times 0.1,22,37,58,8,45 --out render/stage2-fix5-full` | 1080x1920 | main | 6 | 0 in every frame | PASS 6 of 6 | `kit/render/stage2-fix5-full/main/regress-report.json` (log `regress-full-fix5.txt`) |
| 0 | Full size | (same) | 1080x1920 | tag-code | 6 | 0 in every frame | PASS 6 of 6 | `kit/render/stage2-fix5-full/tag-code/regress-report.json` (same log) |
| 0 | Dense words | `--only main --after-words 0.03 --out render/stage2-fix5-dense` | 540x960 | main | 165 | 0 in every frame | PASS 165 of 165 | `kit/render/stage2-fix5-dense/main/regress-report.json` (log `regress-dense-fix5.txt`) |
| 0 | Every 0.5 s | `--every 0.5 --out render/stage2-fix5-every0.5` | 540x960 | main | 123 | 0 in every frame | PASS 123 of 123 | `kit/render/stage2-fix5-every0.5/main/regress-report.json` (log `regress-every-fix5.txt`) |
| 0 | Every 0.5 s | (same) | 540x960 | tag-code | 174 (123 + 51 tag probes) | 0 in every frame | PASS 174 of 174 | `kit/render/stage2-fix5-every0.5/tag-code/regress-report.json` (same log) |
| 0 | Built page | `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --cand build/chameleon.html --only main --out render/stage2-fix7-built` (page built by `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json`, log `kit/render/stage2-logs/build-fix7.txt`) | 540x960 | main | 22 | 0 in every frame | PASS 22 of 22 | `kit/render/stage2-fix7-built/main/regress-report.json` (log `kit/render/stage2-logs/regress-built-fix7.txt`, round 7) |
| 0 | Deliberate failure | copy with the word "are" moved from 7.9 s to 8.2 s, checked at 8 s (`--times 8`) | 540x960 | main | 1 | 6904 (1.3318 %) | FAIL (as expected; the log ends `REGRESS FAIL`) | `kit/render/stage2-logs/deliberate-fix5/main/regress-report.json` (copy of the fix-5 run's output; log `regress-deliberate-fix5.txt`) |
| 0 | Deliberate failure | (same copy) | 540x960 | tag-code | 1 | 6904 (1.3318 %) | FAIL (as expected) | `kit/render/stage2-logs/deliberate-fix5/tag-code/regress-report.json` (copy of the fix-5 run's output; same log) |

The deliberate-failure copy is a storyboard file with only the "are" word changed. Its copy is in
`kit/render/stage2-logs/deliberate-fix5/storyboard.json`, and its voice file (`voice.mp3`) is copied beside it. In round 7,
the two regression outputs and their diff and side images were copied (not re-run) from the session scratchpad into
`kit/render/stage2-logs/deliberate-fix5/main/` and `kit/render/stage2-logs/deliberate-fix5/tag-code/`, with the storyboard
and voice copies. The copies were checked against the originals by SHA-256 hash, and all match. Inside the copied
`regress-report.json` files, the `settings.storyboard` field still names the scratchpad path. That is a record of the
original run, not a live link; the copied storyboard is in the folder above. The deliberate-failure numbers are the same as in stage 1 (row 10 of the stage 1 table: 6904
pixels, 1.3318 %). The failure is caught by both runs, which is correct.

Free memory is not recorded in any log for the regression runs or the render (section 2.3).

### 2.2 Test results

The eight test files were run one at a time, each with its own `node --test <file>` (Node 24, v24.14.1). The `npm test`
script was not run as one command, because free memory was too low to run all the Chrome tests in one process. Its file
list is unchanged. Every log is a plain text file in `kit/render/stage2-logs/` (git-ignored). In round 7, the four unit files
and the build test were re-run (their logs end in `-fix7`). The chapter-tag, regress and render tests were not re-run in
round 7, so their logs are from the fix-5 round (`-fix5`). Their reason is the same as for the regression rows (section 2.1):
they run the page or the regression tool, and the round 7 edits do not change a picture value, which is an argument from the
code and not a re-run.

| Run | Command | Result | Output (in `kit/render/stage2-logs/`) |
|---|---|---|---|
| Unit: anchors | `node --test tests/anchors.test.cjs` | 33 of 33 passed, exit 0 (round 7) | `unit-anchors-fix7.txt` |
| Unit: tracks | `node --test tests/tracks.test.cjs` | 15 of 15 passed, exit 0 (round 7) | `unit-tracks-fix7.txt` |
| Unit: colors | `node --test tests/colors.test.cjs` | 31 of 31 passed, exit 0 (round 7) | `unit-colors-fix7.txt` |
| Unit: storyboard | `node --test tests/storyboard.test.cjs` | 10 of 10 passed, exit 0, including the Caption-text rule test (round 7) | `unit-storyboard-fix7.txt` |
| Browser: build | `node --test tests/build.test.cjs` | 20 of 20 passed, exit 0, 7.9 s (round 7) | `browser-build-fix7.txt` |
| Browser: chapter tags | `node --test tests/chapter-tags.test.cjs` | 10 of 10 passed, exit 0, 327.9 s (fix-5 round) | `browser-chaptertags-fix5.txt` |
| Browser: regress | `node --test tests/regress.test.cjs` | 21 of 21 passed, exit 0, 145.0 s (fix-5 round) | `browser-regress-fix5.txt` |
| Browser: render | `node --test tests/render.test.cjs` | 10 of 10 passed, exit 0, 25.0 s (fix-5 round) | `browser-render-fix5.txt` |
| Total | the eight files above | 150 of 150 passed: 89 unit + 61 browser | the per-file logs above |

The times are the test runner's own totals for one run each, not averages. The unit tests that need no browser (the first
four rows) total 89 tests (33 + 15 + 31 + 10). The browser tests total 61 (20 + 10 + 21 + 10).

Node 18 and Node 20 were not run. Neither is installed on this PC: the only Node found is `C:\Program Files\nodejs\node.exe`
(v24.14.1), and a search of the usual install folders and the nvm, volta and fnm tools found no other copy. Nothing was
downloaded. Earlier Node 18 and Node 20 results (116 of 116, from an older test set of 116 tests that has since grown to 150)
are not repeated here. They are kept only as history, in `kit/render/stage2-final/old-not-repeated/` (with a `README.txt` that
says the same); they are not evidence for the current code.

### 2.3 Final full render at 1080x1920 (2 chunks)

**Which render this is.** The final render of the fix-5 round was made with 2 chunks (2 Chrome windows at once). It was made
before the round 7 edits and was not re-rendered in round 7 (see section 4). An earlier attempt
with 4 chunks did not finish (its log, `render-1080-fix5.txt`, was empty, and the log was overwritten by this render, so the
reason is not recorded), so the chunk count was lowered. The earlier baseline (section 2.3a, below) used 4 chunks. **So this render's time is not directly comparable with
the 111.9 s baseline.** The numbers below show what this render produced, not how much faster or slower the code is.

- **Command:** `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 2 --out render/stage2-fix5-render/chameleon-1080.mp4`
- **Log:** `kit/render/stage2-logs/render-1080-fix5.txt`. The earlier empty file with this name was overwritten.
- **Output:** `kit/render/stage2-fix5-render/chameleon-1080.mp4` (49,949,198 bytes).
- **Free memory before and after the render:** no log records it, so no figure is given. (The 3.33 GB and 3.42 GB figures
  that were in earlier versions of this section had no log behind them and were removed.)
- **Render's own result line:** `RENDER_DONE frames=1831 seconds=144.8 fps=12.65 chunks=2 method=cdp-jpeg quality=92 ... out=render/stage2-fix5-render/chameleon-1080.mp4`. Exit code 0.
  The render's own timer reads 144.8 s. This is one run.
- **Page errors:** the log has two chunk entries, and both say `"pageErrors": "none"`.

ffprobe on the output (`-count_frames` for the frame count):

| Item | Expected | Result |
|---|---|---|
| Video codec, size | 1080x1920 | H.264, 1080x1920 |
| Frame rate | 30 fps | 30/1 (30 fps) |
| Frames (`nb_read_frames`) | 1831 | 1831 |
| Video length (ffprobe) | about 61.03 s | 61.033333 s |
| Audio length (ffprobe) | 61.03 s (storyboard) | AAC, 48000 Hz, 1 channel, 61.030000 s |
| Container length | | 61.033333 s |
| Decode errors | none | none: `ffmpeg -v error -f null -` printed nothing and exited 0 |

**Pixel check (three frames).** The frames were taken from the MP4 at 8 s, 30 s and 50 s (the moments were chosen by me). The
areas are the same as stage 1. The limits are the ones in the check script (`kit/render/stage2-logs/pixel-check-fix5.cjs`):
- **Tag band:** y 100 to 179 and x 43 to 1036. A near-white pixel is one where R > 200, G > 200 and B > 200.
- **Caption band:** y 1560 to 1759, all x. A **white** pixel is R > 200, G > 200 and B > 200. A **yellow** pixel is R > 200,
  G > 200 and B < 130. The caption text count is white plus yellow (the two cannot overlap).
- **Source frames:** extracted from `kit/render/stage2-fix5-render/chameleon-1080.mp4` with ffmpeg, one frame at each moment.
  The commands and the frame files are in `kit/render/stage2-logs/pixel-frames-fix5.txt` and `kit/render/stage2-logs/pixel-frames-fix5/`.
- **Log of the counts:** `kit/render/stage2-logs/pixel-check-fix5.txt` (the script's output, re-run for this report).

| Time | Tag band, near-white pixels | Caption band, text pixels (white, yellow) | Result |
|---|---|---|---|
| 8 s | 0 | 7,146 (4,159 white, 2,987 yellow) | tag band empty, captions present |
| 30 s | 0 | 23,644 (12,372 white, 11,272 yellow) | tag band empty, captions present |
| 50 s | 0 | 17,338 (11,656 white, 5,682 yellow) | tag band empty, captions present |

These counts come from the MP4 frames, so they are not compared with the stage 1 reference counts. An MP4 is encoded again
each time, so its frames are not the same as the regression renders. The picture proof is the regression table (section 2.1).

**What these numbers show:** the file is 1080x1920 at 30 fps, it has 1831 frames, the video and audio are both 61.03 s long,
the file decodes with no errors, the chapter tag line is empty, and the captions are present at three moments.

**What they do not show:** that the video matches the reference frame by frame (section 2.1 is the proof for pictures). The
render time of 144.8 s with 2 chunks is longer than the 111.9 s 4-chunk baseline. One run with a different chunk count and
different free memory cannot separate the effect of the code from the effect of those settings, so this is not a speed result.

### 2.3a Earlier 4-chunk renders (history, not the final files)

These numbers come from renders made before the review rounds. The code has changed since, so they are kept only as history. The
MP4 files are in `kit/render/stage2-baseline/` and `kit/render/stage2-final/`.

| Item | Before the change (stage 1 code) | After group 0 (earlier code) |
|---|---|---|
| Render's own timer | 111.9 s | 110.0 s |
| Wall clock for the whole script (render only) | 114 s | 111 s |
| Frames (`RENDER_DONE`) | 1831 | 1831 |
| Size, frame rate (ffprobe) | 1080x1920, 30 fps | 1080x1920, 30 fps |
| Video length (ffprobe, frames) | 61.033333 s | 61.033333 s |
| Audio length (ffprobe, AAC 48 kHz) | 61.030000 s | 61.030000 s |
| Page errors in the 4 workers | none | none |

Each time is one run, so this is not a benchmark.

The two earlier MP4 files were not identical. Decoded frame by frame, 1027 frames matched and 804 differed. Three PSNR
figures (PSNR, a standard measure where higher is closer), from `kit/render/stage2-final/psnr-final-vs-baseline.log` (one
line per frame, 1831 lines):
- **Overall PSNR: 56.9 dB,** from the mean squared error over all 1831 frames (the 1027 identical frames count as zero error).
- **Plain mean of the per-frame PSNR values: about 61.6 dB,** over the 804 finite values only.
- **Worst frame: 42.2 dB** (log entry `n:213`). No frame is below 40 dB.

The cause is the video encoder, not a picture change. Stage 1 showed that two renders of the unchanged reference page also
give different MP4 files. The proof that the pictures are the same is the regression table in section 2.1.

### 2.4 Checks made while building

- `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json` on the final files: built
  `kit/build/chameleon.html`, 1520974 characters (1521007 bytes on disk), and no `<script src=` is left in the page. The
  output is in `kit/render/stage2-logs/build-fix7.txt` (round 7, after the round 7 edits). History: the fix-5 build was
  1520405 characters (1520438 bytes), before those edits; it was replaced.
- `node --check` on all 24 kit JavaScript files (the 9 engine and scene files, the 5 tools and the 10 tests): all pass. Output in
  `kit/render/stage2-logs/node-check-fix7.txt` (round 7; the fix-5 log is `node-check-fix5.txt`).
- Two mistakes in my new unit tests were found by running them and fixed: a wrong end time in one expected value (4.2 s is
  correct, not 3.8 s), and an error-message format that the test expected differently. The code was right in both cases.
  Tests that write a changed page now write it into a copy of the whole template folder, so its script files load. I made
  that change before the first full run, so no full run failed on it.

## 3. What I chose myself (flagged, with the reason)

| Choice | Value | Why |
|---|---|---|
| Module format | Plain scripts sharing `window.KIT`, each also exporting for Node | Chrome blocks ES modules from disk. Plain scripts load from disk and in the build. |
| Build marker | `<!-- kit:inject -->` in `index.html` | A visible line the build can find. It is a comment, so it does nothing in the page. |
| Script file check in the build | refuses `</script`, `<!--`, and paths outside the template folder | These would break or escape the single page. |
| Wavelength keys | one list, with the duplicate key at 38.405 s removed | Same numbers, proved by a test at every checked time. |
| Tail for the wavelength track | cosine after the last key, JavaScript only, not in the storyboard | The chameleon needs it. Storyboard fields are for a later group (no new fields in this group). |
| Ease names | `smooth` (default, the old curve), `linear`, `step` | Step mode was asked for. The names are my choice. |
| Named colour values | 14 names (black, white, red, green, blue, yellow, orange, purple, cyan, magenta, pink, brown, grey, gray), each a common web (CSS) hex value | My choice, not from the reference page. Please check them before a scene relies on a name. The table is in `kit/README.md`, "Colours". |
| Palette index | wraps around (modulo the number of colours): with 4 colours, index 4 gives the first colour and index -1 the last. Indexes that are not whole numbers (1.5, NaN, the text "1") are refused. | A scene can count up without checking the list length. My choice. The rule is in `kit/README.md`, "Palettes". |
| Palettes in storyboards | not yet. The storyboard schema is unchanged, and palettes exist only in the engine and its tests | Storyboard fields come in a later group, with the scenes that use palettes. |
| Step timing | holds the old value, then jumps exactly at the key's time | The simplest rule that matches a jump. |
| Key times | must go strictly forward, or the track throws | A repeated time would divide by zero. |
| First key's ease | accepted, no effect | There is no earlier key to ease from. |
| Phrase anchors | allowed ("no paint") | Useful later. Matches the same words in order. |
| Overlapping counts | "no no" in "no no no" is 2 occurrences | Each start position counts, so `occ` is never ambiguous. |
| Unknown anchor fields | refused (for example a misspelt `edg`) | Nothing is guessed. |
| Time anchors | may also take `offset` | Harmless and useful. |
| Whole-word matching | Apostrophes, hyphens and punctuation are removed from both sides (not turned into spaces): "x-ray" is "xray", "3.5" is "35", "chameleon's" is "chameleons". So "ray" does not match "x-ray" and "5" does not match "3.5". | The handoff says punctuation is stripped for matching. The first version split at punctuation, so part of a word could match. Checked by `tests/anchors.test.cjs`. |
| Phrases and dashes | A phrase must be whole words: "mind blowing" does not match "mind-blowing". A caption word with no letters or digits (a dash) is skipped. | Follows from the whole-word rule. |
| Accents in matching | "café" becomes "caf" on both sides, so "café" matches "café" but "cafe" does not match it | Matching uses the same rule as the caption check. Limit: accented letters are removed, not folded to plain letters. |
| Anchors before 0 | Any anchor that resolves below 0 is an error, for both time and word anchors (a result of exactly 0 is allowed) | Anchors cannot point before the start of the video. The time form and the word form now behave the same. Example: `{"time": 5, "offset": -9}` is refused. |
| Caption check across files | files are also checked joined together | A phrase split across two files would otherwise be missed. |
| Non-finite anchor results | A result that is not a finite number (for example `1e308 + 1e308` overflowing to Infinity) is an error that names the anchor and the scene | The `anchors.js` header comment and its test promise a finite number, and the old code returned Infinity. With normal caption times, only a time anchor with a huge time and a huge offset can get there. My choice. |
| Negative zero | `-0` is returned as plain `0` by `parseColor` (so palette entries too) and by the anchor resolver | `-0` and `0` are different in JavaScript, and the docs promise plain integers. Harmless in practice (`hexString(-0)` already gave `#000000`). My choice. |
| Test sampling grids | steps of 0.0011 s and 0.0007 s, plus each key time and its two neighbours | My choice for the unit tests. These are test samples, not picture settings. |
| Kept as they were | `kf()` for the green, skin and social number lists | Their scenes are not converted yet. They move when they are. |
| Not created yet | `camera.js`, `lights.js`, `timeline.js`, `assets/` | The chameleon's camera, lights and sets stay in one file for now. The modules come with the scene groups. |
| Times kept as times | the wavelength keys use `{"time": ...}` anchors | Changing them to word anchors would change values. Word anchors come when the scene is converted. |
| Final render chunk count | 2 chunks (not the 4 used for the baseline) | A 4-chunk run did not finish; reason not recorded in a log. Section 2.3. |
| Pixel-check moments | 8 s, 30 s and 50 s | My choice, three moments spread through the video. |

## 4. What I did not check, or am unsure about

- **I have not looked at the page.** The regression proves the pictures match at the sampled moments. It does not prove the
  page feels the same on screen. Please open the built page (section 5).
- **The final render was not compared frame by frame** with another MP4, because MP4 frames change from run to run (section
  2.3a). Its picture check is three frames (section 2.3), and the regression table is the picture proof.
- **The final render used 2 chunks.** Its time (144.8 s) is not comparable with the 4-chunk baseline (111.9 s). See section 2.3.
- **Full-size checks are at six moments only** (the same six as before: 0.1, 8, 22, 37, 45 and 58 s). The 540x960 checks cover
  every 0.5 s and every caption word.
- **Node 18 and 20 were not run.** Neither is installed on this PC (only Node 24 is). The eight test files were run one at a
  time on Node 24, not through `npm test` (see section 2.2). The old Node 18 and 20 logs from the earlier round are in
  `kit/render/stage2-final/old-not-repeated/` and are not current evidence.
- **The error box for a broken storyboard** is tested by the build tests (text and position of the box). I did not see it
  on screen.
- **Behaviour changes, put back.** Two places in the page used to stop their script with an error after showing the message
  box. The first version of this group only showed the box in both places. I restored both stops, so the page matches the
  old one:
  1. **Broken storyboard** (`engine/data.js`): the old page stopped with `storyboard data missing: ...`. Restored.
  2. **three.js failed to load** (`engine/core.js`, `threeFailed()`): the old page stopped with `three.js failed to load: ...`
     (its page error). The first version only logged it to the console, which is not an error in the page's error list.
     Restored: the function now throws `three.js failed to load: <reason>` after it shows the same box.
  Neither stop changes the harness results. The regression tool reads the box first and stops with its own `SETUP ERROR`
  (exit code 2), as before. The build tests check that the box shows (text and position), and that the stop text is in the
  page's error list ("the built page shows its on-screen error when its three.js copy cannot start" and the storyboard test).
  No picture is affected: the failure path never draws anything.
- **Other computers.** Checks were on this Windows PC with Chrome and software WebGL (SwiftShader), as in stage 1.
- **Git warns about line endings** ("LF will be replaced by CRLF") for the files I edited. This is a warning only. I did not
  change the line-ending setting. I did not commit anything, so the warning has no effect yet.
- **Old test folders** from earlier stages are still in the Windows temp folder (stage 1 report, section 2.11). I counted
  them at the end of this round: 1,588 folders whose names start with `kit-` (by prefix: 87 `kit-build-`, 223 `kit-built-`,
  769 `kit-regress-`, 416 `kit-render-`, 80 `kit-sb-`, 13 `kit-tags-`). I counted them again in round 7: still 1,588, and none
  was created in the last two hours. So the round 7 unit and build test runs left none behind. I did not delete the old ones.
- **Render work folder outside the repo.** The renderer's default work folder is `C:\Users\jpsve\AppData\Local\Temp\kit_render\run`
  (it holds the chunk files, and the render command used the default). It is outside the kit folder. I did not delete it;
  it can be removed once you have looked at this report.
- **What round 7 re-ran, and what it did not.** Round 7 re-ran the four unit tests, the build test, the syntax check, the
  two Default regression rows, and the Built page row (on a page rebuilt after the round 7 edits). It did not re-run these,
  so they are from the fix-5 round: the full-size, dense and every-0.5 s regression rows, the chapter-tag, regress and render
  tests, and the 1080x1920 render. The deliberate-failure rows are copies of the fix-5 outputs, not re-runs. The other rows
  are argued from the code (section 2.1), not re-tested.

## 5. Things for Jacob to look at or listen to

- Open `E:\Youtube Project\youtube-3d-pipeline\kit\build\chameleon.html` by double-clicking it. This page was rebuilt in
  round 7 after the final edits (section 2.4). Keep `voice.mp3` in the same folder (it is there). Press Play. Check that
  the captions, the pictures and the sound are the same as before. The chapter tag line should still be missing, as decided
  in stage 1.
- Optional: play the final MP4, `E:\Youtube Project\youtube-3d-pipeline\kit\render\stage2-fix5-render\chameleon-1080.mp4`
  (61 s, 1080x1920, no chapter tag line).
- Optional: open the same page after changing the storyboard so that a field is wrong. The box should say so. This is only
  needed if you want to see the message.

## 6. Commits

None. Nothing is committed and nothing is pushed. The files are listed in section 8. The commit (after the review loop is
clean) is for the main conversation to make.

## 7. Next step

The first scene conversion, `prop_bust` (the simplest, as the handoff suggests). Before that, the camera and light tables
need their own modules, because each scene uses them. I recommend doing the light table and the camera's raw keys first
(still identical pictures), then `prop_bust` in its own commit with its regression rows added to the table in section 2.1.

## 8. Files

Created:
- `kit/template/engine/math.js`, `kit/template/engine/anchors.js`, `kit/template/engine/tracks.js`,
  `kit/template/engine/colors.js`, `kit/template/engine/captions.js`, `kit/template/engine/chapters.js`,
  `kit/template/engine/data.js`, `kit/template/engine/core.js`
- `kit/template/scenes/chameleon_legacy.js`
- `kit/tests/anchors.test.cjs`, `kit/tests/tracks.test.cjs`, `kit/tests/colors.test.cjs`
- `kit/reports/stage2-report.md` (this file)

Changed:
- `kit/template/index.html` (the page script moved into the files above; markup and styles unchanged)
- `kit/tools/build.cjs` (inlines the script files; new marker)
- `kit/tests/caption-rule.cjs` (scan of every template file)
- `kit/tests/storyboard.test.cjs` (the Caption-text rule test covers every template file; two planted-violation tests)
- `kit/tests/build.test.cjs` (new layout checks; no-storyboard page uses a copy of the folder)
- `kit/tests/regress.test.cjs` (two tests write their changed page into a copy of the folder)
- `kit/tests/temp-dirs.cjs` (new helper that copies the template folder)
- `kit/package.json` (the `test` line lists the three new test files; the description now reads "Tools and tests for the 3D video kit.")
- `kit/README.md` (layout, how scripts load, how to add an engine file, anchors, tracks, colours, palettes, rule scope, test counts)
- Round 7 edits: `kit/template/engine/anchors.js` (a non-finite result is refused; -0 comes back as 0),
  `kit/template/engine/colors.js` (-0 comes back as 0), `kit/tests/anchors.test.cjs` (2 new tests, the finite-number test
  now covers the overflow), `kit/tests/colors.test.cjs` (2 new tests), `kit/README.md` (test counts and the build time).

Not changed: `render_test/` (the frozen reference), `storyboards/` (storyboard and schema), `tools/render.cjs`,
`tools/regress.cjs`, `tools/common.cjs`, `tools/storyboard.cjs`.

Generated, git-ignored (`kit/build/` and `kit/render/`): `kit/build/chameleon.html`, `kit/build/voice.mp3`,
`kit/render/stage2-fix5-render/chameleon-1080.mp4` (the final render), `kit/render/stage2-baseline/`,
`kit/render/stage2-final/`, and the development logs `kit/render/stage2-dev*`. The test logs for this group are in
`kit/render/stage2-logs/`: the `-fix7` logs are the round 7 re-runs, and the `-fix5` logs are the fix-5 round.
`kit/render/stage2-logs/deliberate-fix5/` holds copies of the deliberate-failure outputs, with the storyboard and voice copies.

## 9. Group A: prop_bust (paint can, dye flask, X marks, atom)

Status: built and checked. Nothing is committed and nothing is pushed. The regression passes at the default timestamps (both runs), at 42 to 46.5 s every 0.5 s (both runs), and on the rebuilt single-file page. The whole-video `--every 0.5` check was not run in this group.

### 9.1 What was built (plain language)

- **The prop scene moved out of the chameleon scene.** The paint can, the dye flask, the two red X marks and the atom now live in `template/scenes/prop_bust.js`. The antenna and its glow stay in `chameleon_legacy.js` (they belong to the later meter scene).
- **A small scene loader.** `template/engine/timeline.js` reads the storyboard's new `scenes` list, builds each scene with its module, and shows it only inside its time window. It is a pure function of time: nothing is carried from one frame to the next.
- **The storyboard now has a `scenes` list** with one `prop_bust` entry. Every number it uses is written there (positions, colours, windows, every time), with the chameleon's values.
- **Shared helpers.** The icon and sprite helpers moved to `template/assets/sprites.js`, and `popE` moved to `engine/math.js`. The legacy scene and the prop module use the same helpers.
- **Schema.** Only `kit/schema/scenes/prop_bust.schema.json` was written. The whole `storyboard.schema.json` does not exist yet (it comes with the validator, later in stage 2). The schema file is the same object the module exports; a test checks they match.

### 9.2 Choices I made (ambiguity rule)

- **Order:** `prop_bust` first, as the handoff suggests.
- **Scene list format:** top-level `scenes` array. Each entry: `type`, `window` (`from`, `to`, both anchors), optional `position` (the scene group's place in the world), and `params`. The page shows a scene only when `from < t < to` (both ends excluded), the same strict test the legacy code used.
- **Word anchor rule:** for each literal time, I take the caption word edge (start or end) nearest to it. A word anchor is used when that edge is within 0.3 s; ties go to the earlier edge. Otherwise `{time}`. All 16 distinct times had an edge within 0.3 s.
- **Exact offsets:** the offset is `time - wordTime`. I first try a rounded value (6 decimals); if the resolver does not give the identical double, I use the exact difference, then the neighbouring doubles. Every anchor was checked with the real resolver (`engine/anchors.js`). Some offsets are long decimals such as `-0.09999999999999432`; that is the price of exactness.
- **Lid metal shared:** the lid uses the legacy scene's metal material object (passed through `ctx.materials`). See 9.5.
- **Sprite helpers shared:** the core makes one sprite helper set and passes it to both the legacy scene and the timeline.
- **Error messages** name the scene and the field, for example `scene "prop_bust" (scenes[0]) can.pop_in.from: ...`.
- **Validation:** the storyboard checker (`tools/storyboard.cjs`) checks only the shape of each `scenes` entry (a `type` text). The module checks its params when built. A bad scene shows the page's error box with the message.

### 9.3 Scene catalogue row

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `prop_bust` | Paint can (red) and dye flask (purple), each with a red X above it. They pop in one after the other, wobble, then fade away together. Then a white atom (three rings, an electron on each) pops in. | `fade_out`, `can` (position, color, pop_in, shake, x), `flask` (same), `atom` (position, color, appear) | all 22 time values (16 different times) |

The full params table is in `kit/README.md`, "Scene catalogue".

### 9.4 Word anchors: counts

- Literal time values in the prop scene: **22** (the window ends 38.2 and 47 included), with **16 different values**.
- Word anchors: **22 of 22**. Plain `{time}` anchors: **0 of 22**.
- Each one resolves through `engine/anchors.js` to exactly the original number (checked in `tests/prop-bust.test.cjs`, "plan gives the legacy chameleon times exactly (bit for bit)").

| Literal (s) | Word anchor used | Offset |
|---|---|---|
| 38.2 (window from) | "red" start, occ 1 | -0.09999999999999432 |
| 47 (window to) | "to" end, occ 4 | 0.04 |
| 44.35 (fade_out from) | "dye" end, occ 1 | 0.17 |
| 44.7 (fade_out to) | "Just" end, occ 1 | -0.01999999999999602 |
| 43.05 (can pop_in from) | "No" start, occ 1 | 0.05 |
| 43.4 (can pop_in to / shake from) | "paint" end, occ 1 | 0.05999999999999517 |
| 43.6 (can shake to / flask pop_in from) | "No" start, occ 2 | -0.19999999999999574 |
| 43.3 (can x fade_in / pop_in from) | "paint" end, occ 1 | -0.04000000000000625 |
| 43.5 (can x fade_in to) | "paint" end, occ 1 | 0.16 |
| 43.95 (flask pop_in to / shake from) | "No" end, occ 2 | 0.010000000000005116 |
| 44.1 (flask shake to) | "dye" end, occ 1 | -0.08 |
| 43.85 (flask x fade_in / pop_in from) | "No" start, occ 2 | 0.05000000000000426 |
| 44.05 (flask x fade_in to) | "No" end, occ 2 | 0.11 |
| 44.15 (flask x pop_in to) | "dye" end, occ 1 | -0.03 |
| 44.45 (atom appear from) | "Just" start, occ 1 | -0.07 |
| 45.0 (atom appear to) | "physics" end, occ 1 | -0.1 |

(Each occurrence is in `kit/storyboards/chameleon/storyboard.json`, `scenes[0]`. The table lists each distinct use once.)

### 9.5 Regression (strict: zero differing pixels, tolerance 0)

| Check | Result | Log |
|---|---|---|
| First default run, after the group A change, before the lid fix | **FAIL**: tag-code run 72 of 73; one frame, 44.285 s, 33 pixels, largest difference 2 levels | `kit/render/stage2-logs/groupA-regress-default-run1-FAIL-before-fix.txt` |
| Default timestamps, both runs (after the fix) | **PASS**: main 22 of 22; tag-code 73 of 73 | `kit/render/stage2-logs/groupA-regress-default.txt` (pictures in `kit/render/stage2-groupA-default-r2/`) |
| 42 to 46.5 s every 0.5 s (42, 42.5, ..., 46.5), both runs (after the fix) | **PASS**: main 10 of 10; tag-code 10 of 10 | `kit/render/stage2-logs/groupA-regress-42-46.5-every0.5.txt` |
| Same 42 to 46.5 run, before the fix | PASS 10 of 10 both runs (it did not include 44.285) | `kit/render/stage2-logs/groupA-regress-42-46.5-every0.5-run1-before-fix.txt` |
| Single frame 44.285 s, tag-code, after the fix | PASS, 0 pixels | `kit/render/stage2-logs/groupA-probe-44.285-after-shared-metal.txt` |
| Rebuilt single-file page (`build/chameleon.html`), main run | **PASS** 22 of 22 | `kit/render/stage2-logs/groupA-regress-built-main.txt` (build log: `groupA-build.txt`) |

The regress tool has no range option, so the 42 to 46.5 s window uses `--times 42,42.5,...,46.5` (ten frames, the same as `--every 0.5` inside that range).

**The 44.285 s problem (how it was found and fixed).** The first default run failed one tag-probe frame, 44.285 s: 33 pixels on the can's top edge, the kit about 15 levels brighter. The committed foundation (`6f239be`) passes that frame. Experiments, each in a scratch copy or with a single frame (logs in `kit/render/stage2-logs/groupA-probe-*.txt`):

- Shared sprite helpers: same 33 pixels (kept, since it matches the original one-cache design).
- Prop objects built before the legacy scene: same 33 pixels.
- Prop group parented under set T's group: same 33 pixels.
- Can X removed: much larger difference (the X is involved, but this does not isolate the patch).
- Lid hidden: much larger difference (the lid is in the picture).
- Flask wobble frozen: much larger difference (the flask wobble is correct in the kit).
- Antenna glow hidden: the kit's pixel was not the reference's; the glow contributes, but the background under it differs.
- **Lid uses the legacy scene's metal material object: 0 pixels.** This is the fix. A new material with the same settings (colour 0xb8c0cc, metalness .8, roughness .3) gave the 33-pixel difference.

I did not pin down why object identity matters. My best guess is the order in which three.js draws opaque objects (it sorts by material id before depth), but I did not prove it. The fix reproduces the original picture exactly, which is the rule.

A cold single-frame run (fresh page, 44.285 s) and the warm sequential runs both give 0 differing pixels after the fix.

### 9.6 Test results

Each file was run on its own. Logs in `kit/render/stage2-logs/`:

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupA-test-anchors.txt` |
| tracks | 15 | 15 | 0 | `groupA-test-tracks.txt` |
| colors | 31 | 31 | 0 | `groupA-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file) | 11 | 11 | 0 | `groupA-test-storyboard.txt` |
| prop-bust (new) | 14 | 14 | 0 | `groupA-test-prop-bust.txt` |
| timeline (new) | 11 | 11 | 0 | `groupA-test-timeline.txt` |
| build | 20 | 20 | 0 | `groupA-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupA-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupA-test-regress.txt` |
| render | 10 | 10 | 0 | `groupA-test-render.txt` |

Total: 176 tests (up from 150). The `npm test` line in `package.json` lists the two new files.

### 9.7 Internal look (kept in `scenes/prop_bust.js`, one line each)

These are not per-video values. Every video would use the same look for this prop type.

- `WOBBLE_SPEED = 9`: how fast the can and flask shake.
- `WOBBLE_SIZE = .06`: how far they shake.
- `ORBIT_R = .62`: radius of the atom's rings and the electrons' orbit.
- `TILTS = [[0,0],[1.05,.5],[-1.05,-.5]]`: the three ring tilts.
- Electron speed `3 + i` and start offset `2 * i`: how the electrons move.
- Ring tube `.012`, 6 radial and 64 tubular segments: ring geometry.
- Ring material opacity `.7`: how see-through the rings are.
- Electron sphere `SphereGeometry(1, 12, 9)` scaled `.055`: electron size.
- Can cylinder `(.3, .3, .52, 24)` and its roughness `.45`: can shape and finish.
- Lid cylinder `(.32, .32, .06, 24)` at height `.27`: lid shape (its metal is shared, see 9.2).
- Flask bulb `SphereGeometry(1, 28, 20)` scaled `.3` at height `-.05`, neck `(.09, .09, .3, 14)` at height `.28`: flask shape.
- Flask roughness `.2`, metalness `.1`: flask finish.
- X mark size `1.2`: how big the X marks are.
- Visibility threshold `> .01` and minimum scale `.001`: rendering cut-offs (in `assets/sprites.js` and the module).
- `popE` (pop curve with about 28% overshoot, in `engine/math.js`): the pop-in look.
- Colours: none inside the module; all colours are storyboard values.

### 9.8 Chameleon-specific leftovers (still in `chameleon_legacy.js`, for later groups)

- The antenna set (set T): mast, bars, tip, radio box, colour strip, cursor, knob, broadcast rings, tip glow and tip light. These depend on the wavelength track and on the times 38.9, 39.5, 44.4, 44.45, 44.5, 45.2 and 45.4 s. Belongs to `meter_gadget`.
- Set T's window literals `t > 38.2 && t < 47` (the antenna's own window; the prop window is now in the storyboard).
- The lid metal is still owned by the legacy scene and passed to the prop module. A shared material registry is needed when the antenna is converted.
- Set A (the chameleon on its branch) and its backdrop colour table, the myth and finale times (3.22, 5.1, 55.2, 56, 58 s), the "?" and "X" icon times, and the sparkle code.
- Set S (layers): SUPERSEDED by section 13. Group E moved set S out of the legacy file: the four layer labels, their times and the `grnKeys` list are now in `storyboards/chameleon/storyboard.json` (`scenes[4]`) and `scenes/layer_stack.js`.
- Set L (lattice): `NN = 4` lattice size, the wave-photon time windows, and the chameleon near the lattice.
- Set P (social): SUPERSEDED by section 14. Group F moved the two characters, hearts, bolts, sun and grey-picture times, and `s1Keys` and `s2Keys`, into `storyboards/chameleon/storyboard.json` (`scenes[5]`) and `scenes/character_pair.js`.
- The wavelength track `WAVE_KEYS` (its literal times and values) and its cosine tail `.5 + .4 cos(1.4 t)`.
- The camera path `CAM` (all `ck(...)` keys, the `OFF` set positions 0, 40, 80, 120, 160) and the finale orbit. (Status after the camera group: the keys and the orbit are in the storyboard's `camera` section, and the `OFF` table is gone from the legacy file; section 18.)
- The light table `SC` and its special cases (physics tint 15.2–45 s, red flash at 49.3 s, finale rim from 55.2 s).
- Set P's `makeChameleon2` character geometry and the scale texture (assets, allowed). SUPERSEDED by section 14: set P's characters are made by `assets/chameleon.js`, the same model as before.
- The literal `61.1` in `engine/core.js` (frame clamp) and in the legacy camera stays for the final camera and lights pass (group E did not change it). (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)

### 9.9 Not checked, or unsure

- The whole-video `--every 0.5` check (only 42 to 46.5 s was in scope).
- The fix's mechanism (see 9.5). The picture matches; the reason is a guess.
- Named-shot calibration and any other stage-2 group: not in this group.
- The full 1080x1920 render through `tools/render.cjs`: not in this group.
- Review loop (fixer and skeptics): not run here; the main conversation runs it. Nothing has been committed or pushed.
- Out-of-scope notes: none recorded by me.

### 9.10 Files changed in this group

Modified: `kit/README.md`, `kit/package.json`, `kit/storyboards/chameleon/storyboard.json`, `kit/template/engine/core.js`, `kit/template/engine/math.js`, `kit/template/index.html`, `kit/template/scenes/chameleon_legacy.js`, `kit/tests/storyboard.test.cjs`, `kit/tools/build.cjs` (comment only), `kit/tools/storyboard.cjs`, `kit/reports/stage2-report.md`.

New: `kit/template/scenes/prop_bust.js`, `kit/template/engine/timeline.js`, `kit/template/assets/sprites.js`, `kit/schema/scenes/prop_bust.schema.json`, `kit/tests/prop-bust.test.cjs`, `kit/tests/timeline.test.cjs`.

## 10. Group B: meter_gadget (antenna, colour strip, rings, glowing tip)

Status: built and checked. Nothing is committed and nothing is pushed. The default timestamps (both runs), the 38 to 47 s sweep (both runs), the extra frames at 44.285, 44.4 and 44.6 s (both runs) and the rebuilt single-file page (main run) all show zero differing pixels. The skeptic review loop has not been run; the main conversation runs it.

### 10.1 What was built (plain language)

- **The antenna moved out of the chameleon scene.** The mast, cross bars, radio box, colour strip, cursor, knob, seven broadcast rings, glowing tip and tip light now live in `template/scenes/meter_gadget.js`. The code is the old code line for line, except that the per-video values are parameters.
- **One copy of the set positions.** The storyboard has a top-level `sets` object: `{"A": 0, "S": 40, "L": 80, "T": 120, "P": 160}`. The legacy scene (for the camera and the other sets) and the timeline both read it. (Status after the camera group: the camera module reads `sets` now, and the legacy scene reads only `sets.P`; see section 18.) A scene names its set with `"set": "T"`. The old `position` field is refused. All five sets moved, not only T, so the set table is never half in code and half in data.
- **The T window is now only in the storyboard.** The legacy `t > 38.2 && t < 47` test is gone. `meter_gadget` and `prop_bust` each list their own window (38.2 s to 47 s) in the storyboard.
- **The wavelength track is unchanged.** It is still defined in `chameleon_legacy.js`, with the same numbers and the same tail. The gadget reads it by name (`"track": "wavelength"`).
- **The lid metal moved.** `meter_gadget` makes the antenna's metal and publishes it in a shared `materials` object. `prop_bust`'s lid takes it from there. So the storyboard lists `meter_gadget` before `prop_bust` (see 10.7).
- **Schema.** `kit/schema/scenes/meter_gadget.schema.json` is the same object as the module's schema (a test checks it).

### 10.2 Choices I made (ambiguity rule, flagged)

- **Sets as one storyboard table, all five.** The camera keys need all five at build time, and a half-moved table would be harder to follow. Flag: this goes a little beyond "move OFF.T". (Status after the camera group: the camera keys now name their set in the storyboard's `camera` section, section 18.)
- **`set` replaces `position`.** So that 120 is written once. A scene that needs a free position later would need a new field; the chameleon does not.
- **Shared materials object, list order decides.** Chosen over a built-in metal because it keeps the lid's pixels identical (Group A's fix) and changes no picture. The cost is the ordering rule in 10.7.
- **Track name checked at build time.** `tracks.has(name)` was added to `engine/tracks.js`, so a missing track is reported with the scene's name, not as a later crash during drawing.
- **Parameters I chose.** `track` (text), `rings` (whole number 1 to 12, required: it has no default; the chameleon's storyboard sets 7), `radio` (colour, `#20242c`). The radio colour is a parameter because another video could plausibly want a different box colour. The metal stays internal, because the prop lid shares it.
- **Word anchors.** Each literal time uses the caption word edge nearest to it (ties to the earlier edge), within 0.3 s, and the resolver gives the exact same double. All nine distinct times qualified. Two of them (38.2 and 47) use the same anchors as the `prop_bust` window.

### 10.3 Scene catalogue row

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `meter_gadget` | An antenna on a dark radio box. A colour strip (the wavelength colours) and a white cursor and knob on the box follow a number track. Seven broadcast rings travel up the antenna and fade in; the tip glows and flashes. | `track`, `rings`, `radio`, `rings_in`, `glow_flash`, `glow_fade`, `glow_shrink` | all 10 time values (9 different times) |

The full params table is in `kit/README.md`, "Scene catalogue". The `prop_bust` row is unchanged.

### 10.4 Word anchors: counts

- Literal time values in the meter scene: **10** (9 different values; 38.2 and 47 are the window). Word anchors: **10 of 10**. Plain `{time}` anchors: **0 of 10**.
- Each resolves through `engine/anchors.js` to exactly the original number (`tests/meter-gadget.test.cjs`, "plan gives the legacy chameleon times exactly (bit for bit)").
- Not converted, by design: the wavelength track's 18 keys (`WAVE_KEYS` in the legacy file) are still plain `{time}` values. The task said not to change the track. They are a leftover for a later group.

| Literal (s) | Word anchor used | Offset | Gap to the word edge |
|---|---|---|---|
| 38.2 (window from) | "red" start, occ 1 | -0.09999999999999432 | 0.10 s |
| 47 (window to) | "to" end, occ 4 | 0.04 | 0.04 s |
| 38.9 (rings_in from) | "It's" start, occ 1 | 0.04 | 0.04 s |
| 39.5 (rings_in to) | "a" end, occ 4 | -0.02 | 0.02 s |
| 44.4 (glow_flash from) | "Just" start, occ 1 | -0.12000000000000455 | 0.12 s |
| 44.5 (glow_flash to) | "Just" start, occ 1 | -0.02 | 0.02 s |
| 44.45 (glow_fade and glow_shrink from) | "Just" start, occ 1 | -0.07 | 0.07 s |
| 45.2 (glow_fade to) | "physics." end, occ 1 | 0.1 | 0.10 s |
| 45.4 (glow_shrink to) | "Chameleons" start, occ 3 | -0.28 | 0.28 s |

### 10.5 Regression (strict: zero differing pixels, tolerance 0)

| Check | Result | Log (in `kit/render/`) |
|---|---|---|
| (1) Default timestamps, both runs (includes the tag probe at 44.285 s, the frame that failed in Group A) | **PASS**: main 22 of 22; tag-code 73 of 73 | `stage2-logs/groupB-regress-default.txt` |
| (2) Sweep 38, 38.5, ..., 47 s every 0.5 s, plus 38.19, 38.21, 46.99, 47.01 (23 frames), both runs | **PASS**: main 23 of 23; tag-code 23 of 23 | `stage2-logs/groupB-regress-sweep-38-47.txt` |
| (3) Extra frames 44.285, 44.4, 44.6 s, both runs | **PASS**: main 3 of 3; tag-code 3 of 3 | `stage2-logs/groupB-regress-extra-44.txt` |
| (4) Rebuilt single-file page `build/chameleon.html`, main run, default timestamps | **PASS**: 22 of 22 | `stage2-logs/groupB-regress-built-main.txt` (build: `stage2-logs/groupB-build.txt`) |

Allowed exceptions used: none. No frame differed. The sweep and extra runs used `--times`, so the tag probes were not added in those runs (as the tool documents).

### 10.6 Test results

Each file was run on its own. Logs in `kit/render/stage2-logs/`:

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupB-test-anchors.txt` |
| tracks (one new test: `has`) | 16 | 16 | 0 | `groupB-test-tracks.txt` |
| colors | 31 | 31 | 0 | `groupB-test-colors.txt` |
| storyboard (includes the Caption-text rule; the new scene file is scanned) | 13 | 13 | 0 | `groupB-test-storyboard.txt` |
| prop-bust (updated for the new storyboard order and the set rule) | 16 | 16 | 0 | `groupB-test-prop-bust.txt` |
| timeline (updated: `set` instead of `position`) | 13 | 13 | 0 | `groupB-test-timeline.txt` |
| meter-gadget (new; includes real three.js builds and the legacy formulas) | 15 | 15 | 0 | `groupB-test-meter-gadget.txt` |
| build | 20 | 20 | 0 | `groupB-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupB-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupB-test-regress.txt` |
| render | 10 | 10 | 0 | `groupB-test-render.txt` |

Total: **198 tests** in 11 files (137 without a browser, 61 with one). `package.json` lists `tests/meter-gadget.test.cjs`. The Caption-text rule passes over every template file, including the new one. One caption-run problem was found and fixed during the work: a timeline error message contained "one of the" (three caption words in a row).

### 10.7 Creation-order dependencies

Every fix or behaviour here that depends on the order in which objects or materials are created or used. Each is also checked by a test or by the regression.

1. **The lid metal (the main one).** `prop_bust`'s lid must use the same material object as `meter_gadget`'s mast. `meter_gadget` publishes it in `ctx.materials.metal`, so the storyboard must list `meter_gadget` first. If it does not, the lid falls back to a separate material, which gave 33 differing pixels at 44.285 s in Group A. Checked: `prop-bust.test.cjs` ("meter_gadget is listed before prop_bust"); the 44.285 s frame gives 0 differing pixels (default tag-code run and the extra run).
2. **The wavelength track must exist before the gadget is built.** The legacy scene defines the track while it is created, and the timeline builds the scenes after it. `meter_gadget` refuses a missing track at build time. Checked: `meter-gadget.test.cjs` ("build refuses a track that is not defined").
3. **Point-light order in the scene graph.** The tip light moved from the set-T group to the gadget's group, which is added after set P. The point lights still come in the same order (key, rim, lattice glow, tip light), so the lighting sums are unchanged. Checked by the regression (zero pixels in every run).
4. **Update order.** The legacy `update` used to run the T-set code between the lattice and the P set. The gadget now runs after the whole legacy update. The two groups share no object, and the shared colour helper object is always fully written before it is read, so the order does not change any value. Checked by the regression.
5. **Object creation order (ids).** The gadget's meshes are created after set P's meshes instead of before them. Draw order of opaque objects can depend on object ids when depths tie. No pixel changed in any run.

### 10.8 Internal look (kept in `scenes/meter_gadget.js`, one line each)

These are not per-video values. Every video would use the same look for this gadget.

- Part shapes and sizes (mast, cross bars, radio box, cursor, knob, knob pointer, tip sphere, strip plane, ring torus): asset geometry, like the chameleon's shape. Changing them changes the gadget type, not a video.
- Metal material (colour `#b8c0cc`, metalness .8, roughness .3): the antenna's look. Shared with the prop lid; see 10.9.
- Tip material (white, emissive, intensity 1.3) and tip light (intensity 5 times pi, distance 8, decay 2): the glow's look.
- Knob pointer colour `#111111` and the cursor's white: plain parts of the gadget.
- `RING_SPEED = .9`: how fast the rings travel up the antenna.
- `RING_OPACITY = .9`: how see-through the rings are at most.
- `RING_SCALE_MIN = .15` and `RING_SCALE_GROW = 2.9`: how small a ring starts and how much it grows.
- `GLOW_BASE = .55`, `GLOW_PULSE = .35`, `GLOW_PULSE_SPEED = 6`: the tip glow's steady pulse.
- `GLOW_FLASH = .8` and `GLOW_SHRINK = .5`: the size of the flash and of the shrink.
- `CURSOR_RANGE = 2.2` and `KNOB_TURN = 4`: how far the cursor moves and the knob turns for a track value of 0 to 1.
- `STRIP_STEPS = 24`: the colour strip's gradient steps (a rendering resolution).
- Sprite size 3.2 and the additive blend of the glow: the glow's look.
- The colour rule itself (`wlColor`, in `engine/colors.js`): shared by the whole kit, not per scene.

### 10.9 Chameleon-specific leftovers (still in `chameleon_legacy.js`, for later groups)

- **`OFF.T` in four camera keys** (the `ck(...)` lines for 39.6, 42.9, 43.3 and 45.2 s). These are the only remaining uses of `OFF.T`: the gadget and the prop no longer read it. They move when the camera moves (stage 2, camera). (Status after the camera group: the four keys moved to the storyboard's camera section, section 18, and `OFF` is no longer in the template.)
- **The wavelength track `WAVE_KEYS`** (18 plain times, and the tail `.5 + .4 cos(1.4 t)`). It is still in the legacy file and still drives the lattice and the lights.
- **Sets A, S, L and P**: their literal times and content (the myth backdrop, the layer labels, the lattice size, the social set). Their offsets are now in the storyboard `sets`. *Historical (as of group B): set S has since moved out of the legacy file in group E (see section 13).*
- **The light table `SC` and its special cases** (physics tint 15.2 to 45 s, red flash at 49.3 s, finale rim from 55.2 s). The physics tint still reads the wavelength track.
- **The metal colour is written twice in code**: once in `meter_gadget.js` and once as the fallback in `prop_bust.js` (the fallback is used only if the gadget is missing). Both are internal look, but a later group should keep one copy.

### 10.10 Not checked, or unsure

- The skeptic review loop: not run here. It belongs to the main conversation. Nothing is committed or pushed.
- The reason for the lid-metal effect is still a guess (see Group A, 9.5). The fixed result is measured.
- The 1080x1920 render through `tools/render.cjs`: not run in this group.
- `chapters[].anchor_hint` strings are plain text that no test checks; they were not touched.

### 10.11 Files changed in this group

Modified: `kit/README.md`, `kit/package.json`, `kit/storyboards/chameleon/storyboard.json`, `kit/template/index.html`, `kit/template/engine/core.js`, `kit/template/engine/data.js`, `kit/template/engine/timeline.js`, `kit/template/engine/tracks.js`, `kit/template/scenes/chameleon_legacy.js`, `kit/template/scenes/prop_bust.js` (comments only), `kit/tools/storyboard.cjs`, `kit/tests/prop-bust.test.cjs`, `kit/tests/timeline.test.cjs`, `kit/tests/storyboard.test.cjs`, `kit/tests/tracks.test.cjs`, `kit/reports/stage2-report.md`.

New: `kit/template/scenes/meter_gadget.js`, `kit/schema/scenes/meter_gadget.schema.json`, `kit/tests/meter-gadget.test.cjs`, `kit/tests/schema-check.cjs` (a shared helper, not a test file).

`kit/tools/build.cjs` has no code change: it inlines every `<script src>` in `index.html`, so the new scene file needed only its script tag there.

## 11. Group C: interaction (the red X and the yellow question icon of set A)

Status: built and checked. Nothing is committed and nothing is pushed. Every regression run in this group shows zero differing pixels (main and tag-code), with no allowed exception used. The skeptic review loop has not been run; the main conversation runs it.

### 11.1 What was built (plain language)

- **The two icons moved out of the chameleon scene.** The red X (`spX`) and the yellow question icon (`spQ`) now live in `template/scenes/interaction.js`. The X pops in at 3.22 s and fades out between 5.1 s and 5.5 s. The question icon fades in between 5.35 s and 5.7 s, fades out between 6.4 s and 6.75 s, bobs up and down, and pulses in size. It comes back at the finale (58 s to 58.4 s). That second use is kept in this scene as one band, for group E to review.
- **Every value is in the storyboard.** The storyboard's `scenes` list has a third entry, `interaction`, with its window, its set (`"A"`, which is x = 0, the same place as the legacy group `gA`), and the full params for both icons. Each time is an anchor: 10 word anchors and 2 plain times (the window ends, see 11.4).
- **The legacy scene keeps the set.** `chameleon_legacy.js` still holds the group `gA`, its backdrop, its sparkles and its visibility test (`show = t < 7.8 || t > 54.8`). Only the two icons and their per-frame lines were removed.
- **Schema.** `kit/schema/scenes/interaction.schema.json` is the same object the module exports (a test checks they match).

### 11.2 Choices I made (ambiguity rule, flagged)

- **Opacity as bands.** An icon's opacity is the SUM of its bands. A band is a product of ramps: `{"in": w}` rises from 0 to 1 over the window `w`, and `{"out": w}` is 1 minus that rise. This lets the question icon's two uses (the first blink and the finale) sit in one list. The sum equals the old `fin ? finale : blink` switch exactly, because the two uses never overlap in time (the blink's ramps are 0 by 55.2 s, and the finale ramp is 0 before 58 s). Checked bit for bit (see 11.5).
- **`on` and `pop_to`.** `on` is the switch-on time: the icon is off at it and before, and on strictly after. `pop_to` is the end of the pop-in, which grows the icon from `on` to `pop_to` with the `popE` curve. Both are optional and checked by the module.
- **One size per icon.** The legacy code created each icon at one size (2.6 and 2.3) and then set `userData.size` to another (1.6 and 1.5). Every visible frame uses `userData.size`, because the sprite stays hidden until `setSprite` sets its scale. So the storyboard has one `size` per icon (1.6 and 1.5). Flag: the creation sizes 2.6 and 2.3 are not stored, since they are never drawn.
- **Bob centre.** The storyboard `position` for the question icon is `[1.1, 3.5, 2.4]`. The old code set the height to 3.5 plus the bob on each frame; its first height (3.0) was overwritten before any draw.
- **Window ends.** `window` is `{time: 0}` to `{time: 62}`. The icons are off outside their bands, so the window only needs to cover the video. The question icon's last ramp holds at 1 to the end, as the legacy code did. Flag: these two ends are my choice, not a legacy value.
- **Word anchor rule.** For each literal time, the caption word edge (start or end) nearest to it is used if it is within 0.3 s (ties to the earlier edge). The resolved double must equal the original exactly. All 10 icon times qualified. The window ends were checked too: 0 is 0.434 s from the nearest edge (the first word's start), and 62 is 1.36 s from the last edge (the last word's end), so both stay plain `{time}`.

### 11.3 Scene catalogue row

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `interaction` | Two icons of set A. A red X pops in above the chameleon's head, then fades out. A yellow question mark fades in, bobs up and down with its size pulsing, fades out, and comes back later (the finale use is a band of its own). | `x`, `q`: each has `sprite`, `color`, `position`, `size`, `bob`, `pulse`, `on`, `pop_to`, `opacity` | 12 anchors: 10 word anchors (the icon times); the 2 window ends are plain `{time}` |

The full params table is in `kit/README.md`, "Scene catalogue".

### 11.4 Word anchors: counts

- Literal times in the scene: **12 anchors** (2 window ends and 10 icon times, 10 distinct times).
- Word anchors: **10 of 12**. Plain `{time}` anchors: **2 of 12**, both window ends (0 and 62).
- Each word anchor resolves through `engine/anchors.js` to exactly the legacy number. Checked in `tests/interaction.test.cjs` ("plan gives the legacy chameleon times exactly (bit for bit)") and by a separate script before the tests.

| Literal (s) | Word anchor used | Offset | Gap to the word edge |
|---|---|---|---|
| 3.22 (x `on`) | "That's" start, occ 1 | -0.1599999999999997 | 0.16 s |
| 3.55 (x `pop_to`) | "That's" end, occ 1 | -0.010000000000000231 | 0.01 s |
| 5.1 (x fade-out from) | "don't." end, occ 1 | 0.019999999999999574 | 0.02 s |
| 5.5 (x fade-out to) | "So" end, occ 1 | -0.05999999999999961 | 0.06 s |
| 5.35 (q fade-in from) | "So" start, occ 1 | 0.009999999999999787 | 0.01 s |
| 5.7 (q fade-in to) | "why" end, occ 1 | -0.019999999999999574 | 0.02 s |
| 6.4 (q fade-out from) | "it" end, occ 1 | -0.040000000000000036 | 0.04 s |
| 6.75 (q fade-out to) | "Inside" start, occ 1 | -0.08999999999999986 | 0.09 s |
| 58 (q finale from) | "What" end, occ 2 | -0.060000000000002274 | 0.06 s |
| 58.4 (q finale to) | "other" end, occ 1 | 0.11999999999999744 | 0.12 s |

### 11.5 Regression (strict: zero differing pixels, tolerance 0)

Each run uses the default pass rule (tolerance 0, max 0% pixels). Logs are in `kit/render/stage2-logs/`.

| Check | Result | Log |
|---|---|---|
| (1) Default timestamps, both runs (main 22 frames; tag-code 73 frames, including the tag probes) | **PASS**: main 22 of 22; tag-code 73 of 73 | `groupC-regress-default.txt` |
| (2) Sweep: every 0.5 s from 3 to 8 s, plus 3.21, 3.23, 5.09, 5.51, 6.39, 6.76, 7.79, 7.81 (19 frames), both runs | **PASS**: main 19 of 19; tag-code 19 of 19 | `groupC-regress-sweep-3-8.txt` |
| (3) Finale icon use: every 0.5 s from 54.5 to 59 (10 frames), plus 54.79, 54.81, 57.99, 58.01, 58.39, 58.41 (16 frames in all), both runs | **PASS**: main 16 of 16; tag-code 16 of 16 | `groupC-regress-finale-icon.txt` |
| (4) Rebuilt single-file page `build/chameleon.html`, main run, default timestamps | **PASS**: 22 of 22 | `groupC-regress-built-main.txt` (build: `groupC-build.txt`) |

Allowed exceptions used: none. No frame differed, so no creation-order fix was needed.

Bit-for-bit check of the module against the HEAD formulas (in the test file): 30 times (each edge and middle of every ramp, the switch-on, the finale switch at 55.2, and 0 and 61.1), for x opacity and pop, q opacity, q pulse and q bob. All were compared with `Object.is` (the same double), and all were equal.

### 11.6 Test results

Each file was run on its own. Logs in `kit/render/stage2-logs/`:

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupC-test-anchors.txt` |
| tracks | 16 | 16 | 0 | `groupC-test-tracks.txt` |
| colors | 31 | 31 | 0 | `groupC-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file, now including `scenes/interaction.js`) | 13 | 13 | 0 | `groupC-test-storyboard.txt` |
| prop-bust | 16 | 16 | 0 | `groupC-test-prop-bust.txt` |
| timeline | 13 | 13 | 0 | `groupC-test-timeline.txt` |
| meter-gadget | 15 | 15 | 0 | `groupC-test-meter-gadget.txt` |
| interaction (new) | 15 | 15 | 0 | `groupC-test-interaction.txt` |
| build | 20 | 20 | 0 | `groupC-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupC-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupC-test-regress.txt` |
| render | 10 | 10 | 0 | `groupC-test-render.txt` |

Total: **213 tests** in 12 files (152 without a browser, 61 with one). `package.json` lists `tests/interaction.test.cjs`.

### 11.7 Creation-order notes

1. **Sprite creation order: no pixel change.** The icons are now created after the whole legacy scene (the timeline builds after `chameleon_legacy.js`). Before, they were created in the middle of it. So the sprites' object ids changed. No pixel changed in any run. I did not prove that id order can never matter; the regression is the evidence.
2. **Parent group: no pixel change.** The icons used to be children of `gA`. They are now in their own group, placed at the set A x position (0), which is where `gA` sits. The group's visibility follows the storyboard window (0 to 62 s). The legacy `gA` visibility still applies to the rest of set A. Sprites sort by render order and depth, not by parent, so the parent change does not change the picture.
3. **Update order.** The legacy code set the icons inside `updA`, after the early return for hidden `gA`. Now the icons update in the timeline, after the legacy update. Each icon's opacity and position depend only on t and on the icon's own state, so the order does not change any value.
4. **Storyboard list order.** `interaction` is last in the list. It uses no material from another scene, so no order is needed.

### 11.8 Internal look (kept in `scenes/interaction.js`, one line each)

These are not per-video values. Every video would use the same look for these icons.

- `BOB_SPEED = 3` and `BOB_SIZE = .12`: how fast and how far the question icon bobs (the chameleon's old values; a different video would want the same look).
- `PULSE_SPEED = 5` and `PULSE_SIZE = .06`: how fast and how far the question icon's size pulses.
- The pop-in curve `popE` (in `engine/math.js`, 28% overshoot): the look of every icon pop-in. The same curve `prop_bust` uses.
- The list of picture names `KINDS = ['q','x','heart','sun','bolt']`: the pictures the sprite helper can draw (asset names, not values).
- The icon textures and the sprite on/off helper (`assets/sprites.js`, including the hiding threshold 0.01): assets, shared by all sprite scenes.
- The rule that an icon with `on` is off at and before `on`, and the sum-of-bands opacity rule: the meaning of the params (documented in the schema and the README), not a number.

### 11.9 Chameleon-specific leftovers (still in `chameleon_legacy.js`, for later groups)

- **The finale use of the question icon** is now a band in this scene's storyboard entry (58 s to 58.4 s). Group E (finale) should decide whether it moves there.
- **Set A's remaining literals**: the myth backdrop colour table `BK` (its times 0 to 8 s), the myth fade (1.3 to 1.9 s and 3.22 to 3.5 s), the skin colour fade (5.3 to 6.2 s), and the finale times (55.2 s, 55.3 to 56.2 s for the sparkles, 56 s and 58 s in the camera). These are still in the legacy file. (Status after the camera group: 56 s and 58 s are now the finale orbit times in the storyboard's camera section, section 18.)
- **`gA` visibility** (`show = t < 7.8 || t > 54.8`) and the early return it causes are still in the legacy file.
- **Sets S, L and P**: the layer labels and their times, `WAVE_KEYS` and the cosine tail, the lattice size, the hearts, bolts and ghost icons with their times (49.3 s, 51.9 s, 53.4 s and so on), and the characters. *Historical (as of group C): set S has since moved out of the legacy file in group E (see section 13).*
- **The camera keys** (the `ck(...)` list) and the light table `SC` with its special cases. (Status after the camera group: the camera keys are in the storyboard's `camera` section, section 18. The light table moved in the lights group, section 17.)
- **The `61.1` clamp** in `engine/core.js` stays for the final camera and lights pass (group E did not change it). (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)
- **The icon textures** in `assets/sprites.js` are shared. They are assets, allowed.

### 11.10 Not checked, or unsure

- The skeptic review loop: not run here. It belongs to the main conversation. Nothing is committed or pushed.
- The sum-of-bands rule relies on the blink and the finale never overlapping. This holds for the chameleon values (checked bit for bit). A later storyboard that overlaps them would need its own check; the schema does not stop that.
- The window ends (0 and 62) and the 2.6 and 2.3 creation sizes are my choices (see 11.2).
- Memory: free memory was checked by hand before each long run and was above 2 GB each time, but the exact readings are not recorded in a log. No run was stopped.
- The 1080x1920 render through `tools/render.cjs` was not run in this group.

### 11.11 Files changed in this group

Modified: `kit/README.md`, `kit/package.json`, `kit/storyboards/chameleon/storyboard.json`, `kit/template/index.html`, `kit/template/scenes/chameleon_legacy.js`, `kit/tests/schema-check.cjs` (a helper: boolean type), `kit/tests/storyboard.test.cjs` (the caption-rule list now includes `scenes/interaction.js`), `kit/reports/stage2-report.md`.

New: `kit/template/scenes/interaction.js`, `kit/schema/scenes/interaction.schema.json`, `kit/tests/interaction.test.cjs`.

`kit/tools/build.cjs` has no code change (the new script tag in `index.html` is inlined like the others). `kit/build/chameleon.html` was rebuilt (ignored by git).

## 12. Group D: character_stage (the chameleon on its branch, set A)

Status: built and checked. Nothing is committed and nothing is pushed. The skeptic review loop has not been run here; the main conversation runs it.

### 12.1 What was built (plain language)

- **Set A moved out of the chameleon scene.** The chameleon on its branch, its leafy backdrop, the leaves, the skin pulse, the head sway, the breathing, the visibility rule and the finale part (the colour cycle and the sparkles) now live in `template/scenes/character_stage.js`. At group D the legacy file kept sets S, L and P, the lights and the camera. *Historical: set S has since moved out in group E (see section 13).*
- **The chameleon model moved, unchanged.** `makeChameleon2` and its shared scale texture moved verbatim to `template/assets/chameleon.js`. A check compared the moved text with the committed text line by line: identical. The legacy file keeps one alias line with the old name, for sets L and P.
- **One scene entry.** `scenes[0]` of the storyboard is `character_stage`, with its window (0 s to 62 s), its set (`"A"`) and every value written out.
- **Schema.** `kit/schema/scenes/character_stage.schema.json` is the same object the module exports (a test checks they match).

### 12.2 Choices I made (ambiguity rule, flagged)

- **Finale kept in the same module, as a second part.** The timeline gives each scene one window, and the hero, the backdrop and the leaves belong to set A's one group. Leaving the finale in the legacy file would split one hero's update across two owners. So the finale values sit in the module's `finale` block (colour cycle, emissive, yaw amplitude, sparkle window). **Group E should review this block first.**
- **One window, the set's own visibility rule inside the module.** The set is shown while t is before `shown.myth_until` (7.8 s) or after `shown.finale_from` (54.8 s), as before. The backdrop and leaves are shown only before 7.8 s.
- **Engine change (outside the module, flagged): a window whose `from` anchor resolves to 0 is shown at t = 0.** The timeline shows a scene only when `from < t`. Set A is visible on the first frame, and no time is before 0, so a window from 0 would miss frame 0. The rule is now: a window whose `from` anchor resolves to 0 is also shown at t = 0 (the condition is `(t > from || (from === 0 && t >= 0)) && t < to`); any other window is strictly after its start, as before. Only `interaction` also resolves to 0, and its icons are at zero opacity at t = 0, so its frame does not change (the regression confirms it). `engine/timeline.js` and `tests/timeline.test.cjs` changed.
- **Leaves.** The count (20), the spread (11 and 14) and the depth (near -1.5, depth 4.5) are params, because a different video could want a denser or wider canopy. The positions inside those limits come from the seeded hash, as before: the same seed gives the same leaves. The leaf shape and the motion are internal look.
- **Skin lag and lift (.12 and .12) and the pulse amount (.14)** are params. A different chameleon colour or glow could plausibly be wanted.
- **Skin base colour** (`hero.skin`, #4faa4a) is a param, because it is the colour the opening part starts from.
- **Leaf colours at creation are not written.** The old code gave the leaf materials two starting colours that were overwritten on every frame before anything was drawn. The module leaves them to the per-frame write. No pixel changed.
- **Sparkles stay white** (internal look of the scene type). The colour that changes is the skin's.
- **Scene order.** `character_stage` is first in the list, then `meter_gadget` (which must come before `prop_bust` for the lid's metal), `prop_bust`, `interaction`.
- **Test change, not module change:** `tests/prop-bust.test.cjs` named the prop's position in the list as `scenes[1]`. It moved to `scenes[2]` when `character_stage` was added at the front. The six assertions now accept any index (`scenes[\d+]`). Their check of the scene name is unchanged.

### 12.3 Scene catalogue row

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `character_stage` | The chameleon on its branch (set A). In the opening part (up to 7.8 s) a leafy backdrop changes colour through its keys, the skin follows it for a moment and then pulses with a glow, and the leaves move. The set is hidden from 7.8 s to 54.8 s. In the finale part the skin's colour cycles and sparkles grow around it. | `hero`, `backdrop`, `leaves`, `myth`, `pulse`, `shown`, `finale` (README, "Scene catalogue") | 20 word anchors; 3 plain times (window 0 s and 62 s, and the first backdrop key at 0 s) |

### 12.4 Word anchors: counts

- Literal times in the scene: **23** (window 0 s and 62 s; the 10 backdrop keys; 4 myth fade ends; 2 pulse ends; 2 visibility times; 1 finale start; 2 sparkle ends).
- Word anchors: **20 of 23**. Plain `{time}`: **3 of 23** (window 0 s, window 62 s, backdrop key at 0 s; the nearest caption edge is 0.434 s away for 0 s, and 1.36 s away for 62 s).
- Every word anchor resolves through `engine/anchors.js` to exactly the legacy number (checked in `tests/character-stage.test.cjs`, "the word anchors resolve to exactly the legacy times (Object.is), one by one").

| Literal (s) | Word anchor used | Gap to the edge |
|---|---|---|
| 1.2 (backdrop key) | "chameleons" end, occ 1 | 0.08 s |
| 1.3 (myth fade-in start) | "chameleons" end, occ 1 | 0.18 s |
| 1.9 (backdrop key and myth fade-in end) | "to" end, occ 1 | 0.08 s |
| 2.5 (backdrop key) | "their" end, occ 1 | 0.10 s |
| 3.1 (backdrop key) | "That's" start, occ 1 | 0.28 s |
| 3.22 (myth fade-out start) | "That's" start, occ 1 | 0.16 s |
| 3.5 (myth fade-out end) | "That's" end, occ 1 | 0.06 s |
| 3.6 (backdrop key) | "That's" end, occ 1 | 0.04 s |
| 4.1 (backdrop key) | "they" start, occ 1 | 0.20 s |
| 4.9 (backdrop key) | "don't." end, occ 1 | 0.18 s |
| 5.3 (pulse start) | "So" start, occ 1 | 0.04 s |
| 5.5 (backdrop key) | "So" end, occ 1 | 0.06 s |
| 6.2 (pulse end) | "do" end, occ 2 | 0.06 s |
| 7.8 (visibility: opening part ends) | "skin" end, occ 1 | 0.10 s |
| 8 (backdrop key) | "skin" end, occ 1 | 0.10 s |
| 54.8 (visibility: finale part starts) | "language." end, occ 1 | 0 s |
| 55.2 (finale start) | "It's" start, occ 2 | 0.12 s |
| 55.3 (sparkles start) | "It's" start, occ 2 | 0.02 s |
| 56.2 (sparkles end) | "most" end, occ 1 | 0.20 s |

(The offsets are in `kit/storyboards/chameleon/storyboard.json`, `scenes[0]`. Each one was chosen so the resolved double equals the legacy number.)

### 12.5 Regression (strict: zero differing pixels, tolerance 0)

| Check | Result | Log |
|---|---|---|
| (1) Default timestamps, both runs (main 22 frames; tag-code 73 frames, with tag probes) | **PASS**: main 22 of 22; tag-code 73 of 73 | `kit/render/stage2-logs/groupD-regress-default.txt` |
| (2) Sweep, both runs: 0 and 0.1, every 0.5 s from 0.5 to 8, the 13 edges 1.29 to 7.81, the visibility edges 54.79, 54.81, 55.19, 55.21, and every 0.5 s from 54.5 to 61 (49 timestamps) | **PASS**: main 49 of 49; tag-code 49 of 49 | `kit/render/stage2-logs/groupD-regress-sweep-0-8-and-54.5-61.txt` |
| (3) Rebuilt single-file page `build/chameleon.html`, main run, default timestamps | **PASS**: 22 of 22 | `kit/render/stage2-logs/groupD-regress-built-main.txt` (build log: `groupD-build.txt`) |

No frame differed in any run, so no allowed exception was used and no creation-order fix was needed.

### 12.6 Test results

Each file was run on its own. Logs in `kit/render/stage2-logs/`. The five files marked "final" were run once more at the end, after the last edits.

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupD-test-anchors.txt` |
| tracks | 16 | 16 | 0 | `groupD-test-tracks.txt` |
| colors | 31 | 31 | 0 | `groupD-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file, now including `assets/chameleon.js` and `scenes/character_stage.js`) | 13 | 13 | 0 | `groupD-test-storyboard.txt` |
| build | 20 | 20 | 0 | `groupD-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupD-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupD-test-regress.txt` |
| render | 10 | 10 | 0 | `groupD-test-render.txt` |
| prop-bust (final) | 16 | 16 | 0 | `groupD-final-prop-bust.txt` |
| timeline (final; new test for the window at 0) | 14 | 14 | 0 | `groupD-final-timeline.txt` |
| meter-gadget (final) | 15 | 15 | 0 | `groupD-final-meter-gadget.txt` |
| interaction (final) | 15 | 15 | 0 | `groupD-final-interaction.txt` |
| character-stage (final, new) | 17 | 17 | 0 | `groupD-final-character-stage.txt` |

Total: **231 tests** in 13 files (170 without a browser, 61 with one). `package.json` lists `tests/character-stage.test.cjs`.

The character-stage test rebuilds the legacy set-A formulas inside the test and compares each part with the module's objects, bit for bit (`Object.is`), at 29 times from 0 to 61.1 s. It uses the real three.js and the real chameleon model; only the canvas is a stand-in for the scale texture.

### 12.7 Internal look (kept in `scenes/character_stage.js` and `assets/chameleon.js`, one line each)

These are not per-video values. Every video would use the same look for this scene type.

- `SWAY_SPEED = .5`, `SWAY_SIZE = .1`: how the head sways from side to side (the opening part); the finale uses the same speed.
- `BREATH_SPEED = 2.2`, `BREATH_SIZE = .012`: the body stretches a little up and down.
- `PULSE_SPEED = 9`: how fast the skin glow pulses (the amount is a param).
- `SKIN_TINT = 1.4`, `SKIN_SHADE = .55`: the two leaf shades, as multiples of the backdrop colour.
- `BACKDROP_SIZE = 48`, `BACKDROP_Z = -7`: the backdrop is a square far behind the leaves.
- `LEAF_BOB_SPEED = .8`, `LEAF_BOB = .25`: how the leaves rise and fall.
- `LEAF_TURN_SPEED = .5`, `LEAF_TURN = .4`: how the leaves turn.
- Leaf shape (`scale .9 + hash*.9`, `.12`, `.45 + hash*.3`), the leaf geometry (sphere 12 by 9), and the seeded leaf offsets (hash numbers 3, 7, 11, 17, 23, 29): the leaf look, and the seeded layout the storyboard limits.
- `SPARKLE_COUNT = 70`, `SPARKLE_SIZE = .3`, `SPARKLE_OPACITY = .9`: how many sparkles, how big, how bright.
- `SPARKLE_WHITE = 0xffffff`: the sparkle colour is the look of this scene.
- The sparkle motion (speeds .25 and .35, radius 2 plus up to 3.2, a height spread of 8, and a sine of .3): how the sparkles drift.
- The chameleon model and its scale texture (`assets/chameleon.js`, geometry and materials, unchanged): asset geometry, allowed.

### 12.8 Chameleon-specific leftovers (still in `chameleon_legacy.js` or in this module, for later groups)

- **The finale block** of `character_stage` (colour cycle, emissive, yaw amplitude, sparkle window) is in this module now, for group E to review (see 12.2).
- **The `shown` and `myth` names.** The storyboard keys `myth` (for the opening part), `shown.myth_until` and `finale_from` come from this video's story. A new video could want other names; stage 3 should decide.
- **The camera** (the `ck(...)` list and the finale orbit, which uses `OFF.A`) and the **light table** (the finale rim from 55.2 s in `applyLights`) were in the legacy file at this group. (Status now: the light table moved in the lights group, section 17; the camera moved in the camera group, section 18.)
- **The literal `61.1`** in `engine/core.js` (frame clamp) and in the legacy camera: unchanged; it stays for the final camera and lights pass. (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)
- **Sets L and P** still use the legacy names `WHITE`, `tmpC2` and `GREY`, and the legacy alias `makeChameleon2`. *Historical (as of group D): group F removed set P's `tmpC2` and `GREY` (section 14.10); `WHITE` and `makeChameleon2` remain for set L.*
- **The leaf count, spread and depth** and the backdrop keys are this video's values (the storyboard states them).

### 12.9 Creation-order notes (updated)

1. **Object creation order.** The hero, backdrop, leaves and sparkles are now made by the timeline, after the legacy scene, instead of before sets S, L and P. No pixel changed in any run. Groups B and C also moved their objects this way.
2. **Leaf colours not written at creation.** Their starting colours were overwritten on every frame before the first draw. No pixel changed.
3. **Shared working colours.** Set A now uses its own working colours (the legacy shared `tmpC` is no longer written by set A). Set A's update now runs after the legacy update, not before set S. Set A shares no object with other sets, and every value is written before it is read, so no pixel changed.
4. **One scale texture per page.** The chameleon's scale texture is still shared by every chameleon on the page (the legacy and the module use the same cache).
5. **List order.** `character_stage` is first, then `meter_gadget` (the lid's metal rule, see the stage 2 report Group B, 10.7), then `prop_bust`, then `interaction`.
6. **Hero materials are not freed by `dispose()`.** The page is never torn down, so this does not matter now. A later group that tears scenes down should free them.

### 12.10 Not checked, or unsure

- The 1080x1920 full render through `tools/render.cjs` was not run in this group.
- The skeptic review loop was not run here.
- Free memory was checked by PowerShell before each long run: 4.21, 4.24, 4.05, 4.21, 3.93 and 3.89 GB (the readings are real, not estimates). No run was stopped.
- The engine change (the window at t = 0) is outside this scene's module. It is small and tested, but it is a change to the engine that Jacob should know about.
- The chapter tag line: unchanged; the chameleon storyboard keeps `chapter_tags` false.

### 12.11 Files changed in this group

Modified: `kit/README.md`, `kit/package.json`, `kit/storyboards/chameleon/storyboard.json`, `kit/template/engine/timeline.js`, `kit/template/index.html`, `kit/template/scenes/chameleon_legacy.js`, `kit/tests/prop-bust.test.cjs` (index loosened, see 12.2), `kit/tests/storyboard.test.cjs` (caption-rule list), `kit/tests/timeline.test.cjs` (new test for the window at 0), `kit/reports/stage2-report.md`.

New: `kit/template/scenes/character_stage.js`, `kit/template/assets/chameleon.js`, `kit/schema/scenes/character_stage.schema.json`, `kit/tests/character-stage.test.cjs`.

`kit/build/chameleon.html` was rebuilt (ignored by git).

## 13. Group E: layer_stack (set S, the skin slabs)

Status: this section describes the state after review round 2 fixes. The skeptic review loop is in progress (the main conversation runs it, one skeptic at a time). Nothing is committed and nothing is pushed.

### 13.1 What was built (plain language)

- **Set S moved out of the chameleon scene.** The four see-through skin slabs, their labels, the pigment granules that spread and contract, the swatch that gets lighter or darker, and the glows now live in `template/scenes/layer_stack.js`. The legacy file keeps sets L and P, the lights and the camera. (Status after the camera group: the camera is in the storyboard's camera section, section 18, and sets L and P and the lights have moved too (sections 16, 14 and 17), so the legacy file keeps only the stars.)
- **Every label and colour is data.** The four slab names ("EPIDERMIS", "PIGMENT CELLS", "NANOCRYSTAL LAYER", "DARK PIGMENT") are in the storyboard only. The module holds none of them.
- **One scene entry.** The storyboard's `scenes[4]` is `layer_stack`, window 5.6 s to 19.2 s, set `"S"`, with every value written out.
- **Schema.** `kit/schema/scenes/layer_stack.schema.json` is the same object the module exports (a test checks they match).
- **Engine change: none.** `engine/timeline.js` and `engine/tracks.js` are used as they were.

### 13.2 Choices I made (ambiguity rule, flagged)

- **Layers are a list (1 to 8), not exactly four.** Each layer has its own name, height, colour, opacity, slide direction and two windows. The chameleon gives four.
- **Layer roles are indexes.** `skin_layer`, `pigment_layer` and `crystal_layer` say which layer plays the skin colour, the granules and pigment glow, and the crystal hints and glow. The chameleon uses 0, 1 and 2. This is a chameleon-specific leftover (see 13.9).
- **The skin layer's colour is its light end.** The skin colour moves from the skin layer's own colour (at darkness 0) to `skin_dark` (at darkness 1). The legacy code wrote a different starting colour (#57b85a) to that slab, but overwrote it on every frame before anything was drawn, so the first value never reached the screen. I used the colour the screen actually shows at darkness 0 (#8ee59a). The swatch's starting colour follows the same rule. The regression and the bit-exact test confirm no pixel changed.
- **Darkness is a number track, built inside the module.** The 10 keys (9.7 s to 16 s) were `grnKeys` in the legacy file. They are now `darken.keys` in the storyboard. The module compiles them with the tracks engine's own curve (`smooth`), which is the old `kf()` curve (the test compares the module's colours with the old formula). The track is private to this scene, so it adds no global track name.
- **Each layer's windows are explicit.** The legacy code computed `7.3 + .5*i` and `8.0 + .5*i` for layer i. The storyboard writes the resulting doubles, each as an anchor (see 13.4), so no layer's timing is hidden in code.
- **Granule and hint timing are a start plus a stagger.** The granule window start is `10.1 + phase * 0.9`, and the hint start is `15.3 + i * .012`. The start, end and stagger are parameters; the per-particle phase (a seeded random value) stays internal.
- **Limits (fix 1 of the review round).** `plan()` enforces every limit the schema states: slide distance 0 to 50; both staggers 0 or more; each darken key only `at` and `v`, with `v` from 0 (light) to 1 (dark); layer names with at least one non-space character. The schema has the same limits, and a test checks each refused case in both.
- **Glow amounts (.28 and .3) and the flicker (.7, .3, speed 5) stay internal.** They are the look of the glow. The glow windows and colours are parameters.
- **The slide distance (7) is a parameter.** A different video could want slabs to come in from further or nearer.
- **Scene order.** *Historical (as of group E): `layer_stack` was last in the list; group F added `character_pair` after it.* `layer_stack` was last in the list. Its objects are made after the legacy scene and after the other scenes, so the creation order of set S is now later than sets L and P. No pixel changed in any run (see 13.10).

### 13.3 Scene catalogue row

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `layer_stack` | The skin in cross-section (set S): four see-through slabs, each with its label, slide in one after another, and the labels fade out at 14.7 s to 15.2 s. Granules on the pigment slab spread and contract as the skin darkens (a number track), a swatch beside the stack gets lighter or darker, and the pigment and crystal slabs glow. | `slide_distance`, `skin_layer`, `pigment_layer`, `crystal_layer`, `layers`, `label_out`, `darken`, `skin_dark`, `swatch`, `granules`, `pigment_glow`, `nano_glow`, `hints` (README, "Scene catalogue") | all 46 time values (46 word anchors, 0 plain times) |

### 13.4 Word anchors: counts

- Literal times in set S (computed with the legacy expressions, so each is the same double as the old code): **46**. Window 2; slides 8; label-in 8; label-out 2; darken keys 10; swatch 4; pigment glow 4; granule pop window 2; crystal glow 4; crystal hint window 2.
- Word anchors: **46 of 46**. Plain `{time}`: **0 of 46**.
- Gap from each literal to its chosen caption word edge: between 0 and 0.2 s. The largest gaps (0.2 s) are at 9.7 s (`layers[3].slide.to` and `darken` key 0) and at 14.4 s (`darken` key 6). The rule (nearest edge, ties to the earlier one) was applied by the generator script, which also checked that each anchor resolves to exactly the legacy double (`Object.is`).
- The time 15.2 s appears four times in `scenes[4]`, as four separate anchors with the same word and offset (`"But"`, start, offset -0.16): the end of the label fade-out (`label_out.to`), darken key 8, the start of the pigment glow out (`pigment_glow.out.from`) and the start of the crystal glow in (`nano_glow.in.from`). Each was a separate literal in the legacy code, so each is copied as its own anchor. This is a faithful copy, not a shared value: changing one in the storyboard does not change the others.
- Tested in `tests/layer-stack.test.cjs`: "the anchors resolve to exactly the legacy times" and "every time in the layer_stack scene is a word anchor (46 of 46)".

### 13.5 Regression (strict: zero differing pixels, tolerance 0)

| Check | Result | Log |
|---|---|---|
| (1) Default timestamps, both runs (main 22 frames; tag-code 73 frames, with tag probes) | **PASS**: main 22 of 22; tag-code 73 of 73 | `kit/render/stage2-logs/groupE-regress-default.txt` |
| (2) Sweep, both runs: 109 timestamps (every 0.5 s from 6 to 16 s, plus 0.01 s before and after every window and ramp edge of set S; see 13.6) | **PASS**: main 109 of 109; tag-code 109 of 109 | `kit/render/stage2-logs/groupE-regress-sweep.txt` |
| (3) Rebuilt single-file page `kit/build/chameleon.html`, main run, default timestamps | **PASS**: 22 of 22 | `kit/render/stage2-logs/groupE-regress-built-main.txt` (build log: `groupE-build.txt`) |

No frame differed in any run, so no allowed exception was used and no creation-order fix was needed.

Free memory checked by PowerShell before each long run: 3.30 GB (default regress), 3.62 GB (sweep), 3.38 GB (build), 3.33 GB (build test), 3.31 GB (chapter-tags test). Each reading was above the 2 GB stop line. No process was killed.

### 13.6 The sweep timestamps

The sweep list (109 times) was built by a script from the legacy numbers: every 0.5 s from 6 to 16; the scene window ends 5.6 and 19.2; and every slide, label-in, label-out, swatch, pigment glow, crystal glow, darken key and hint window end, each at -0.01 and +0.01. The granules' per-particle edges were covered by the lowest and highest phase (about 0.0045 and 0.9964, so their edges are 10.1 + 0.9 x phase and 10.6 + 0.9 x phase). The crystal hints were covered by the first and last cube. The per-particle edges in between are not tested one by one; the sweep's 0.5 s steps are their only cover.

### 13.7 Test results

Each file was run on its own. Logs in `kit/render/stage2-logs/`.

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupE-test-anchors.txt` |
| tracks | 16 | 16 | 0 | `groupE-test-tracks.txt` |
| colors | 31 | 31 | 0 | `groupE-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file) | 13 | 13 | 0 | `groupE-test-storyboard.txt` |
| build | 20 | 20 | 0 | `groupE-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupE-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupE-test-regress.txt` |
| render | 10 | 10 | 0 | `groupE-test-render.txt` |
| prop-bust | 16 | 16 | 0 | `groupE-test-prop-bust.txt` |
| timeline | 15 | 15 | 0 | `groupE-test-timeline.txt` |
| meter-gadget | 15 | 15 | 0 | `groupE-test-meter-gadget.txt` |
| interaction | 15 | 15 | 0 | `groupE-test-interaction.txt` |
| character-stage | 17 | 17 | 0 | `groupE-test-character-stage.txt` |
| layer-stack (new, after review round 2) | 16 | 16 | 0 | `groupE-fix2-test-layer-stack.txt` (earlier runs: `groupE-test-layer-stack.txt`, `groupE-fix1-test-layer-stack.txt`) |

Note on the browser logs in this table (build, chapter-tags, regress, render): those logs were made before review fixes 1 and 2. Those fixes only changed `plan()` in `layer_stack.js`, the layer-stack tests and the docs, so no picture or browser path changed. The round 3 reviewer re-ran all 14 test files on the final tree, and all of them passed (by the round 3 reviewer; the reviewer's own logs are not cited here).

Two caption-text rule problems were found and fixed during this group: a comment that contained the chapter title "skin layers" in the legacy file and in the module, and an error message that contained the caption run "one of the". The storyboard test now passes 13 of 13.

### 13.8 Internal look (kept in `scenes/layer_stack.js`, one line each)

Completeness: every numeric literal in `build()` other than 0, 1 and 2 is listed below. The literals 0, 1 and 2 are not listed because they are used as indices, identities and halving (for example `[0]`, `1 - u` and `/ 2`), not as look values. This is checked by a line-by-line audit of `build()` and by a whole-token search of this section (see 13.15).

These are not per-video values. Every video would use the same look for this scene type.

- `SLAB_WIDTH = 3.4`, `SLAB_HEIGHT = .46`: the slab size.
- `SLAB_ROUGHNESS = .4`, `EDGE_OPACITY = .4`: the slab surface and its white outline.
- `LABEL_WIDTH = 1.35`, `LABEL_Z = 1.95`, and the label plate's drawing (640 by 110 canvas, rounded corners, white text): how the label looks; the text itself is a parameter.
- `SWAY_SIZE = .3`, `SWAY_SPEED = .35`: the stack turns slowly about its vertical axis.
- `SWATCH_RADIUS = .4`, `SWATCH_ROUGHNESS = .4`, the swatch pulse (speed 4, size .1) and bob (speed 2, size .06): the swatch's look.
- `GLOW_AMOUNT = .28`, `GLOW_FLICKER_BASE = .7`, `GLOW_FLICKER = .3`, `GLOW_FLICKER_SPEED = 5`: the pigment glow's strength and flicker.
- `NANO_AMOUNT = .3`: the crystal glow's strength.
- `DISC_CELLS = 9`, `DISC_GRID = 3`, `DISC_SPACING = 1.05`: nine discs in a 3 by 3 grid. Kept as look; flagged in 13.9.
- `DISC_RADIUS = .43`, `DISC_HEIGHT = .03`, `DISC_SEGMENTS = 28`, `DISC_ROUGHNESS = .6`: the disc's geometry and surface.
- `GRANULES_PER_DISC = 22`, `GRANULE_SIZE = .05`, `GRANULE_Y = .27`: the granule count, size and height on the disc. Count kept as look (see 13.9).
- `GRANULE_ROUGHNESS_DARK = .5`, `GRANULE_ROUGHNESS_LIGHT = .4`: the granule surfaces.
- `GRANULE_JITTER = .012`, `GRANULE_JITTER_SPEED = 3`, `GRANULE_JITTER_PHASE = 9`: the small wobble of each granule.
- The granule angle (`hash * 6.28`), the start and spread radii (`.04 + .07 * rr` and `.1 + .3 * sqrt(rr)`), the disc's resting height (.245), the seed numbers (31, 3, 9, .5), and the material threshold (`hash > .75` for the light granules): the seeded layout of the granules. The same seed gives the same place, as before.
- `HINT_GRID = 6`, `HINT_SPACING = .54`, `HINT_SIZE = .09`: the crystal hint grid and cube size.
- `HINT_EMISSIVE_INTENSITY = .9`, `HINT_ROUGHNESS = .2`, `HINT_PULSE = .25`, `HINT_PULSE_SPEED = 4`: the cube glow and pulse.

- `SphereGeometry(1, 12, 9)` (the granules): the granule sphere's segments. A small bead; a different video would not change it.
- `SphereGeometry(.4, 28, 20)` (the swatch): the swatch sphere's segments (a smooth ball); the swatch radius is listed above.
- `0xffffff` (the outline colour): the slab outlines are white in every video; the outline opacity is listed above.
- `> .01` (the label and swatch visibility thresholds): below this value a fade is drawn as off, so a near-zero value is not drawn; the same for every video.
- `rgba(8,10,14,.72)` (the label plate fill): a dark, slightly see-through plate, so the white name reads on any slab colour; the look of the label.
- `800 50px Arial` (the label font, 50 pixels on the 640 by 110 canvas): the text size and weight of the labels; the text itself is a parameter.
- `r = 40` (the label plate's corner radius, in canvas pixels): the rounded corners of the plate; the look of the label.

- `renderOrder = 21` (the label sprites): the labels draw after the icon sprites (renderOrder 20), so a label is never hidden behind an icon; the order is part of the look.
- `4` (the 4 pixel margin of the label plate, in canvas pixels, at each corner of the rounded rectangle): the gap between the plate and the edge of its canvas; the look of the label.
- `+ 3` (the label text's vertical offset, in canvas pixels): moves the text down a little so it looks centred on the plate; the look of the label.
- `w * 110 / 640` (the label's aspect ratio on the slab): keeps the plate in the same proportion as its canvas, so the text is not stretched; the look of the label.
- `(HINT_GRID - 1) / 2` (the centre of the hint grid, 2.5): centres the 6 by 6 grid on the crystal slab; a layout fact of the grid, not a per-video value.
- `opacity < 1` and `>= 1` (the transparent and depth rule for the slabs): a fully solid slab is opaque and writes depth, a see-through one is transparent and does not; the draw-order rule of the see-through slabs.
- `u > 0`, `pop > 0`, `p > 0` (the visibility tests of the slabs, the granules and the hints): a part is hidden exactly when its ramp is 0, so a hidden part is not drawn; the same rule for every video.

- `- 1` (in the disc grid centring, `((ci % DISC_GRID) - 1) * DISC_SPACING` and `(Math.floor(ci / DISC_GRID) - 1) * DISC_SPACING`): centres the 3 by 3 disc grid on the pigment layer, the same role as the hint grid centre; a layout fact of the grid, not a per-video value.
Moved to the storyboard (not internal): every time, every colour, every label, the layer count (via the list), layer height, opacity, slide direction, slide distance, the three roles, the darken keys, the swatch position, the granule and hint colours, the glow colours, and the stagger values.

### 13.9 Chameleon-specific leftovers (still in `layer_stack.js` or `chameleon_legacy.js`, for stage 3)

- **Layer roles by index.** `skin_layer`, `pigment_layer` and `crystal_layer` assume the stack has a skin, a pigment and a crystal layer. The module needs all three indexes to point at real layers, but nothing checks that the layers are the right kind.
- **Granule and hint layout.** The 9 discs in a 3 by 3 grid, the 22 granules per disc and the 6 by 6 hint grid are fixed in the module. The granules sit on the pigment layer and the hints on the crystal layer, by the role indexes.
- **The skin darkening.** The word "skin" and the darkness track (0 light, 1 dark) are the chameleon's colour change. Stage 3 should decide whether a second topic needs a general "tint" track.
- **The swatch.** A sphere beside the stack showing the skin colour. Its position is a parameter, but the idea of a swatch is this video's.
- **Camera (legacy file).** The camera keys use `OFF.S` six times: `ck(7.3, OFF.S, ...)`, `ck(9.7, OFF.S, ...)`, `ck(10.2, OFF.S, ...)`, `ck(14.9, OFF.S, ...)`, `ck(15.6, OFF.S, ...)` and `ck(16.6, OFF.S, ...)`. They read the set position from the storyboard's `sets`. At this group they stayed in the legacy file for the camera work. (Status after the camera group: they moved to the storyboard's camera section, section 18.) Their times are camera literals, not set S values; 7.3 and 9.7 happen to equal slab times, which is a coincidence of the old code, not a link.
- **Lights (legacy file).** The light table `SC` and `applyLights` do not read set S. They keep their own times (15.2, 45.47 and so on). `applyLights` reads `sWL` (the wavelength track), not the set S objects.
- **The literal `61.1`** in `engine/core.js` and in the legacy camera: unchanged, as in group D. (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)

### 13.10 Creation-order notes

1. **Object creation order.** The set S objects are now made by the timeline, after the legacy scene, the other scenes and sets L and P (before, they were made before L and P). Within set S the order is the legacy order: each slab (mesh, then its outline, then its label), then the granule discs and granules disc by disc, then the 36 crystal hints, then the swatch. Only the order relative to sets L and P changed. The regression, which compares every sampled frame, found no pixel difference from it.
2. **Draw order of the see-through slabs.** Transparent parts sort by depth, and by object creation order when depths tie. Each slab's outline is created right after its slab, so it draws after it, as before. Sets S and L overlap in time between 16.4 s and 19.2 s. The sweep and the default checks cover that range; no pixel differed.
3. **Shared working colours.** Set S no longer writes the legacy shared `tmpC`; it uses its own colour objects. `tmpC` is still used by set L and the lights, which always write it before reading it.
4. **Geometry sharing.** The module shares one disc geometry, one granule geometry and one hint geometry (the legacy made one per disc or per hint). Geometry is not part of the draw order, and no pixel changed.
5. **Dispose.** The module frees its geometries, materials and textures in `dispose()`. The page is not torn down, so this does not matter yet.

### 13.11 Not checked, or unsure

- The 1080x1920 full render through `tools/render.cjs` was not run in this group (the brief asked for the regression, not a full render).
- The skeptic review loop was not run here.
- Each granule's and each hint's own window edge is tested only at the lowest and highest phase (granules) and the first and last cube (hints). Between those, the sweep's 0.5 s steps are the only test.
- The skin's light end is what the screen shows at darkness 0. The legacy starting colour (#57b85a) never reached the screen. This was checked by the regression and the bit-exact test, not by eye.

### 13.12 Files changed in this group

Modified: `kit/README.md`, `kit/package.json`, `kit/storyboards/chameleon/storyboard.json` (scene 4 appended), `kit/template/index.html` (one script tag), `kit/template/scenes/chameleon_legacy.js` (set S and its label helper removed; header and one call line changed), `kit/tests/storyboard.test.cjs` (caption-rule file list), `kit/reports/stage2-report.md`.

New: `kit/template/scenes/layer_stack.js`, `kit/schema/scenes/layer_stack.schema.json`, `kit/tests/layer-stack.test.cjs`.

`kit/build/chameleon.html` was rebuilt (ignored by git). Logs: `kit/render/stage2-logs/groupE-*.txt`.

### 13.13 Review round 1 fixes

1. **Limits enforced.** `plan()` now refuses what the schema states and nothing more: slide distance outside 0 to 50, a negative `granules.pop.stagger` or `hints.stagger`, a darken key `v` outside 0 to 1, and a darken key with any field other than `at` and `v` (for example `ease`). The schema now states the `v` range (0 to 1) and rejects whitespace-only layer names, as `plan()` already did. The chameleon params pass both; the values are unchanged. Test: "plan enforces every limit the schema states" (each case refused by both, the message names the param; the edge values accepted by both). Output: 15 of 15 in `kit/render/stage2-logs/groupE-fix1-test-layer-stack.txt`.
2. **README and report fixed.** The README's stale line about `grnKeys` now says the list is in the storyboard (`scenes[4].params.darken.keys`). Report section 9.8's set S line is marked superseded by section 13.
3. **Granule comment corrected.** The INTERNAL comment now names the radii, the angle (6.28), the disc height (.245), the seeds and the material threshold. Section 13.8 lists the same items.
4. **Blank line restored** before `/* chameleon built from simple primitives */` in `chameleon_legacy.js`.
5. **15.2 s note added** to section 13.4: four separate anchors with the same word and offset, copied one by one from four legacy literals.

Test and regression output in this round:
- `layer-stack` 15 of 15 (`groupE-fix1-test-layer-stack.txt`)
- `storyboard` 13 of 13 (`groupE-fix1-test-storyboard.txt`)
- `timeline` 14 of 14 (`groupE-fix1-test-timeline.txt`)
- Regression at 5.6, 9.7, 12.9, 15.2, 16.5, 19.2: main 6 of 6, tag-code 6 of 6, zero differing pixels (`groupE-fix1-regress-times.txt`). Free memory 3.67 GB before the run.

### 13.14 Review round 2 fixes

1. **Numeric colours refused.** `plan()` now refuses any colour that is not text matching the schema's pattern (`#rgb`, `#rrggbb` or a colour name), so the schema is the contract; the message names the scene and the field. A new test tries a numeric colour in each of the 7 colour fields (`layers[0].colour`, `skin_dark`, `granules.dark`, `granules.light`, `granules.disc`, `hints.colour`, `hints.emissive`) and checks that both the schema and `plan()` refuse it. The chameleon params still plan as before (the test checks this too). Output: `layer-stack` 16 of 16 (`kit/render/stage2-logs/groupE-fix2-test-layer-stack.txt`). A first run failed because an error message quoted the chameleon colour as an example; the example was changed to a neutral colour.
2. **Test counts corrected.** The layer-stack file has 16 tests (`grep -c` and the run agree). The whole kit has 247 tests in 14 files: 186 without a browser and 61 with one. The README ("Run the tests") and section 13.7 now say so.
3. **Section 13.8 completed.** It now lists the granule and swatch sphere segments, the outline colour, the .01 visibility thresholds, the label fill, the font and the corner radius, one line each with the reason.
4. **Section 13 status.** The status line now says the section describes the state after review round 2, and that the skeptic loop is in progress.
5. **61.1 wording.** Three places said group E would handle the `61.1` literal; they now say it stays for the final camera and lights pass (group E did not change it). (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)

**Out of scope (group-wide note, not changed here).** The other scene modules (`prop_bust`, `meter_gadget`, `interaction`, `character_stage`) also accept numeric colours through `parseColor`, although their schemas require text. This is to be aligned in a later pass, after review. No module other than `layer_stack` was changed in this round.

**Status (updated in group 19, section 19.2):** closed. `prop_bust`, `meter_gadget`, `interaction` and `character_stage` now refuse numeric colours (they read colours with `colors.parseTextColor`). The schema battery found no other module that accepts a numeric colour. Before the fix the battery accepted 19 numeric-colour cases in those four modules; after it, 0.

Output of this round:
- `layer-stack`: 16 pass, 0 fail (`groupE-fix2-test-layer-stack.txt`)
- `storyboard`: 13 pass, 0 fail (`groupE-fix2-test-storyboard.txt`)
- `timeline`: 14 pass, 0 fail (`groupE-fix2-test-timeline.txt`)
- Regression at 5.6, 9.7, 15.2, 19.2: main 4 of 4 and tag-code 4 of 4, zero differing pixels (`groupE-fix2-regress-times.txt`). Free memory 4.09 GB before the run.

### 13.15 Review round 4

1. **Disc-grid centring added.** Section 13.8 now lists the `- 1` in the disc grid centring (`((ci % DISC_GRID) - 1) * DISC_SPACING` and the row term), with the reason: it centres the 3 by 3 grid on the layer, the same role as the hint grid centre.
2. **Completeness claim reworded.** Section 13.8 now says exactly what it covers: every numeric literal in `build()` other than 0, 1 and 2 is listed; 0, 1 and 2 are not listed because they are used as indices, identities and halving (for example `[0]`, `1 - u` and `/ 2`), not as look values. The claim is checked two ways: a line-by-line audit of `build()` (every literal, with its line) and a whole-token search of section 13.8 for each literal. The token search finds every literal, but a short number such as 3 or 4 could match a different entry, so the line-by-line audit is the stronger check.
3. **Re-audit.** The audit was run again on the current `layer_stack.js` (`build()` runs from its opening line to its return): the strict whole-token search of section 13.8 reported no literal other than 0, 1 and 2 without a match.

Test, run in the foreground:
- `node --test tests/storyboard.test.cjs`: ℹ tests 13, ℹ pass 13, ℹ fail 0 (log: `kit/render/stage2-logs/groupE-fix5-test-storyboard.txt`)

## 14. Group F: character_pair (set P, the two chameleons, hearts, bolts, sun, grey pictures)

Status: the fixer's work is done. Every regression frame passed on the first full run (no frame differed). The layer-stack test failed once on its first run (an assertion about the scene order, see 14.7) and passed after that assertion was corrected. Review round 1 fixes are listed in 14.13. The skeptic review loop has NOT been run here; the main conversation runs it. Nothing is committed and nothing is pushed.

### 14.1 What was built (plain language)

- **Set P moved out of the chameleon scene.** The two small chameleons, the six hearts, the two bolts, the sun (its core and eight rays), the three grey pictures, and the colour changes of both chameleons now live in `template/scenes/character_pair.js`. The legacy file keeps set L, the lights and the camera. (Status after the camera group: the camera is in the storyboard's camera section, section 18, and set L and the lights have moved too (sections 16 and 17), so the legacy file keeps only the stars.)
- **One scene entry.** `scenes[5]` of the storyboard is `character_pair`, window 44.6 s to 56.6 s, set `"P"`, with every value written out.
- **Schema.** `kit/schema/scenes/character_pair.schema.json` is the same object the module exports (a test checks they match).
- **Engine change: none.** `engine/timeline.js` and `engine/tracks.js` are used as they were. Each character's skin colour track is a private track of this scene (like `darken` in set S), so no new global track name was added.

### 14.2 Choices I made (ambiguity rule, flagged)

- **Type name: `character_pair`.** The set is two characters plus effect pictures (hearts, bolts, a sun, grey pictures). "Pair" says what the scene is. "social" is this video's topic label, so I did not use it in the type name, and a second video with two characters should be able to use the type. Stage 3 may want to rename it if a second topic needs something else; no name in the code is tied to the chameleon.
- **Window: 44.6 s to 56.6 s, from the code.** The brief said "roughly 45.5 to 55.2 s". The legacy code shows the set on from 44.6 s and off after 56.6 s, so I used the code.
- **The dimming belongs to the first character only.** The legacy code tinted chameleon 1 toward olive (#2c3a22) and did not tint chameleon 2. So `dim` is an optional field of `first` only, and the chameleon storyboard leaves it out of `second`. The schema and plan refuse `dim` on `second` by name (review round 1, fix 1).
- **The red flash and the camera shake are not in set P.** The brief placed them in `updP(t)`. They are not: the red flash is in `applyLights` and the shake was in `placeCamera`, both in `chameleon_legacy.js` (Status after the camera group: the shake is in the storyboard's camera section, section 18.) As the brief asked for camera and light literals, they stayed where they were at this group (see 14.9).
- **Icon kinds are "heart", "bolt" and "sun" only.** These are the three pictures set P uses. `assets/sprites.js` also has "x", "q" and "glow"; they are not offered to this scene.
- **Numeric colours are refused** (text only, as the schema says). This follows the group-wide note in section 13.14. The other scene modules still accept numbers; that is not changed here (see 14.11).
- **Caption and word anchors.** The 47 times are word anchors (see 14.4). Where the same moment appears in several places (for example 51.9 s starts the dimming's out ramp, the grey window, the sun's out ramp and the grey pictures' fade in), each is its own anchor in the storyboard, copied from the legacy literal, as group E did for 15.2 s. Within the module, the hearts' phase origin uses the hearts' own in-window start (one value, not a second copy).

### 14.3 Scene catalogue row

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `character_pair` | Two chameleons side by side (set P). Hearts drift from the first to the second, two bolts flicker between them, a sun shines over the first, and three grey pictures fade out one after another. The first character is dimmed in its window, and both turn grey together. | `first`, `second`, `grey`, `hearts`, `bolts`, `sun`, `icons` (README, "Scene catalogue") | all 47 time values are word anchors (none is a plain time) |

### 14.4 Word anchors: counts

- Literal times in set P (one per place the legacy code wrote them): **47**. Window 2; skin keys 21 (11 for chameleon 1, 10 for chameleon 2); dim 4; grey 2; hearts 4; bolts 6; sun 4; grey pictures 4.
- Word anchors: **47 of 47**. Plain `{time}`: **0 of 47**.
- Nearest caption word edge within 0.3 s, ties to the earlier edge (picked by a scratch script). Gaps are between 0 and 0.2 s; the largest (0.2 s) is the first character's key at 47.6 s.
- Each anchor was checked by the anchor resolver with `Object.is` against the legacy double (`anchors.test` for this scene: "the anchors resolve to exactly the legacy times", all 47).
- The time 54.8 s is exactly a word edge (offset 0).

### 14.5 Regression (strict: zero differing pixels, tolerance 0)

**The code these logs cover: the final code, after the review round 1 fixes (section 14.13) and the round 2 comment-only edits to `chameleon_legacy.js`.** The full set below was run again on that code, one browser job at a time, in the foreground.

| Check | Result | Log |
|---|---|---|
| (1) Default timestamps, both runs | **PASS**: main 22 of 22; tag-code 73 of 73 | `kit/render/stage2-logs/groupF-final-regress-default.txt` |
| (2) Sweep, both runs: 81 timestamps (every 0.5 s from 44.5 to 56.5, plus 0.01 s before and after each of the 47 anchored times; the list in 14.6) | **PASS**: main 81 of 81; tag-code 81 of 81 | `kit/render/stage2-logs/groupF-final-regress-sweep.txt` |
| (3) Rebuilt single-file page `kit/build/chameleon.html` (build log `groupF-final-build.txt`), main run, default timestamps | **PASS**: 22 of 22 | `kit/render/stage2-logs/groupF-final-regress-built-main.txt` |

No frame differed in any final run, so no allowed exception was used and no creation-order fix was needed.

Free memory checked by PowerShell before each final long run: 3.59 GB (default), 3.48 GB (sweep), 2.76 GB (build), 2.89 GB (built main). Each reading was above the 2 GB stop line. No process was killed.

**Older logs (pre-round-1 code, kept for history, not the final result):** the first full set ran before the round 1 fixes (the `dim` restriction and the ray-step expression). Its logs are `groupF-regress-default.txt`, `groupF-regress-sweep.txt`, `groupF-regress-built-main.txt` and `groupF-build.txt`. They all passed (22 of 22, 73 of 73, 81 of 81, 81 of 81, 22 of 22). The four-timestamp run after round 1 is `groupF-fix1-regress-times.txt` (4 of 4 in both runs). Free memory before the older runs: 5.09 GB (build test), 5.01 GB (chapter-tags), 4.88 GB (regress test), 4.77 GB (render test), 4.83 GB (default regress), 4.82 GB (sweep), 4.94 GB (build), 4.93 GB (built main).

### 14.6 The sweep timestamps

The list was built by a scratch script (not in the project) from the legacy numbers: 44.5 to 56.5 in steps of 0.5, and each of the 47 anchored times minus and plus 0.01 s (rounded to 3 decimals). Result: 81 times. The two window edges (44.6 and 56.6) are in the list as their own times; the scene is hidden at 44.5 and 56.5.

### 14.7 Test results

Each file was run on its own, in its own command. Logs in `kit/render/stage2-logs/`.

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupF-test-anchors.txt` |
| tracks | 16 | 16 | 0 | `groupF-test-tracks.txt` |
| colors | 31 | 31 | 0 | `groupF-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file, now including `scenes/character_pair.js`) | 13 | 13 | 0 | `groupF-test-storyboard.txt` |
| build | 20 | 20 | 0 | `groupF-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupF-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupF-test-regress.txt` |
| render | 10 | 10 | 0 | `groupF-test-render.txt` |
| prop-bust | 16 | 16 | 0 | `groupF-test-prop-bust.txt` |
| timeline | 15 | 15 | 0 | `groupF-test-timeline.txt` |
| meter-gadget | 15 | 15 | 0 | `groupF-test-meter-gadget.txt` |
| interaction | 15 | 15 | 0 | `groupF-test-interaction.txt` |
| character-stage | 17 | 17 | 0 | `groupF-test-character-stage.txt` |
| layer-stack | 16 | 16 | 0 | `groupF-test-layer-stack.txt`. The first run (log `groupF-test-layer-stack-run1-failed.txt`) failed one test: it asserted that layer_stack is the LAST scene in the storyboard, and group F had appended character_pair after it. The assertion was changed to "layer_stack is scenes[4] and character_pair follows it"; the module and the numbers were not changed. |
| character-pair (new) | 18 | 18 | 0 | `groupF-test-character-pair.txt` (after review round 1: `groupF-fix1-test-character-pair.txt`) |

Totals: 265 tests in 15 files (204 without a browser, 61 with one). The README now says so.

### 14.8 Internal look (kept in `scenes/character_pair.js`, one line each)

Completeness: every numeric literal in the module's look section (the constants above `build`) and in `build()` is listed below, except 0, 1 and 2, which are used as indices, identities and the unit sphere's radius (for example `[0]`, `1 - ds`, `SphereGeometry(1, ...)`). The `plan()` and `schema` numbers are limits (the same ones the schema states), not look, and are not listed. The audit: a script read `build()`; the only literals left in it are 0, 1 and 2 (the 2 is in the ray step, a full turn over RAY_COUNT, and in the half turn `PI / 2`), and each module-level constant was checked against this list by hand.

These are not per-video values. Every video would use the same look for this scene type.

- `GLOW = .1`: the glow a character gets as it turns grey, scaled by how grey it is.
- `EYE_PHASE_FIRST = 0`, `EYE_PHASE_SECOND = 2`: the two characters' eyes look about out of step (the phase passed to `look`).
- `SWAY_SIZE = .03`, `SWAY_SPEED_FIRST = 1.3`, `SWAY_SPEED_SECOND = 1.1`, `SWAY_PHASE_SECOND = 1`: each body rocks a little (how far, how fast, and the second body's phase).
- `HEART_SPEED = 1.1`: how fast the hearts travel along their path (cycles per second).
- `HEART_WOBBLE = .35`, `HEART_WOBBLE_FREQ = 9`: the hearts' sideways wobble (how far, and how often along the path).
- `HEART_BASE = .6`, `HEART_GROW = .5`, `HEART_FLICKER = .12`, `HEART_FLICKER_SPEED = 12`: the heart's size (its base, its swell) and its flicker.
- `BOLT_BASE = .75`, `BOLT_FLICKER = .25`, `BOLT_FLICKER_SPEED = 30`, `BOLT_PHASE = 2`: the bolt's brightness flicker, with a phase step of 2 per bolt.
- `BOLT_PULSE = .08`, `BOLT_PULSE_SPEED = 25`: the bolt's size pulse.
- `SUN_SPIN = .6`: how fast the sun turns about its axis.
- `SUN_CORE = .5`, `SUN_SEGMENTS_W = 28`, `SUN_SEGMENTS_H = 20`: the sun's core is a smooth ball of radius .5 (the sun's overall size is a parameter).
- `RAY_COUNT = 8`, `RAY_RING = .85`, `RAY_RADIUS = .1`, `RAY_LENGTH = .45`, `RAY_SEGMENTS = 8`: eight cone rays around the core (their ring radius, cone size and sides). The step between rays is one full turn (`2 * PI`) divided by RAY_COUNT; for 8 rays it is bit-identical to the old `i * PI / 4` (test: "the eight sun rays sit at the legacy angles").
- `SHOW_ABOVE = .01`: a sun below this size is hidden, the same rule the sprites use.
- `GHOST_OPACITY = .75`, `GHOST_PULSE = .06`, `GHOST_PULSE_SPEED = 3`: the grey pictures' strength and their pulse.

Moved to the storyboard (not internal): every time, every colour, every position, turn, scale and size of the characters, the skin tracks, the counts of hearts and bolts, the list of pictures and their kinds, the hearts' path, the sun's position and both its colours, and the fade-out stagger.

### 14.9 Chameleon-specific leftovers (still in `chameleon_legacy.js` or in this module, for stage 3)

- **Two characters, named "first" and "second".** The scene assumes exactly two characters; only the first can be dimmed.
- **Icon kinds and what they mean.** The three kinds (heart, bolt, sun) and their roles (the hearts travel from one character to the other, the bolts sit between them, the sun sits over the first) are this video's picture set. The module does not know their meaning, but the layout (`hearts.from`/`to`, the bolts' positions) is written for this video.
- **Grey as the end state.** Both characters and the grey pictures go grey together; the grey colour and window are parameters, but the idea that the characters "turn grey" is this video's.
- **Camera (legacy file, not moved at this group; moved in the camera group, section 18).** The camera keys use `OFF.P` six times (`ck(46.2, OFF.P, ...)`, 48.1, 49.3, 50.5, 51.9, 55.0). Their times are camera times, not set P values; 49.3, 50.5 and 51.9 happen to equal set P times, which is a coincidence of the old code, not a link. (Status after the camera group: the keys are in the storyboard's camera section, section 18, and `OFF.P` is no longer used for them.)
- **Camera shake (legacy file, not moved at this group; moved in the camera group, section 18).** `placeCamera` shakes the camera from 49.3 s to 50.5 s (`seg(t, 49.3, 49.5) * (1 - seg(t, 50.3, 50.5)) * .1`). The same shake in the old code is not linked to the bolts. (Status after the camera group: the shake is in the storyboard's camera section, section 18; `placeCamera` is gone from the legacy file.)
- **Red flash (legacy file, not moved).** `applyLights` flashes the rim and background red from 49.3 s to 50.8 s, with the colour `0xff2a2a` and strengths .8 and .12. The same times are used by the bolts but are not linked.
- **Lights (legacy file, not moved).** The light table `SC` has rows at 45.47 s and 51.88 s that belong to the same beats as set P, and `applyLights` has the physics tint from 15.2 s to 45.5 s and the finale rim from 55.2 s. None of them read set P objects.
- **The stars (legacy file, not moved).** The drifting dust uses `OFF.P` for its spread (`OFF.P + 45`). It reads the set position, not set P's objects. (Status after the camera group: the stars read `sets.P` now, and the `OFF` table is gone from the legacy file.)
- **The literal `61.1`** in `engine/core.js` and in the legacy camera: unchanged, as in group D and E. (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)

### 14.10 Creation-order notes

1. **Object creation order.** The set P objects are now made by the timeline, after the legacy scene (which still holds set L) and after the scenes for sets A, S and T (the storyboard lists `character_pair` last). Before, they were made inside the legacy scene, before the other scenes. Within set P the order is the legacy order: the first character, the second character, the six hearts, the two bolts, the sun group (core, then rays), the three grey pictures. The regression (every sampled frame) found no pixel difference from the change.
2. **Shared working colours.** Set P no longer uses the legacy `tmpC2` or `GREY`; it uses its own colour objects. `tmpC` is still used by set L and the lights, which always write it before reading it. The removed `darkOlive` and `GREY` values are now parameters.
3. **Geometry and material sharing.** The eight sun rays share one cone geometry and one material (the legacy made eight of each). Opaque objects are sorted by depth; all eight rays have the same colour, so no pixel changed (checked by the regression).
4. **Dispose.** The module frees its own geometries, materials and sprite materials in `dispose()`. The two characters' materials are made by `assets/chameleon.js` and are not freed (the same as `character_stage`).
5. **Legacy call removed.** `chameleon_legacy.js` no longer calls `updP(t)`. The draw of the set P objects now comes from the timeline, after the legacy update, as the other sets do.

### 14.11 Not checked, or unsure

- The full 1080 by 1920 render through `tools/render.cjs` was not run in this group (the brief asked for the regression, not a full render).
- The skeptic review loop has not been run (the main conversation runs it).
- The other scene modules (`prop_bust`, `meter_gadget`, `interaction`, `character_stage`) still accept numeric colours. This is the group-wide note in section 13.14, which said it is to be aligned in a later pass. **Status (group 19, section 19.2): closed.** Those four modules now refuse numeric colours, and the schema battery finds no numeric colour accepted in any scene module.
- The two characters' materials are not freed in `dispose()` (see 14.10 item 4).
- The sun's ray geometry and material are shared (see 14.10 item 3). This is checked by the regression for the chameleon values only.
- Node 18 and Node 20 were not run for the new test file (Node 24.14.1 was used).

### 14.12 Files changed in this group

Modified: `kit/README.md` (folder layout, storyboard row, test list, page table, the number-list paragraph, the scene catalogue row, the `character_pair` params and internal look, the stage status line, the test counts), `kit/package.json` (the test list), `kit/storyboards/chameleon/storyboard.json` (`scenes[5]` appended; the rest unchanged), `kit/template/index.html` (one script tag, after `layer_stack.js`), `kit/template/scenes/chameleon_legacy.js` (complete list: the set P block removed (the two characters, hearts, bolts, sun, grey pictures, the s1Keys and s2Keys lists, darkOlive, the updP function); the helper declarations that only set P used removed (sphG, tmpC2, GREY); the shared helper names it no longer reads removed (kf and popE from the math destructuring, makeSprite and setSprite from the sprite destructuring; iconTex is kept for the stars); the updP call removed from update(); the header comments changed (round 2, comments only); the file has no imports, it reads the shared objects from window.KIT), `kit/tests/storyboard.test.cjs` (caption-rule file list), `kit/tests/layer-stack.test.cjs` (the "scene is listed last" assertion became "scene is 4 and character_pair follows it"), `kit/reports/stage2-report.md` (this section).

New: `kit/template/scenes/character_pair.js`, `kit/schema/scenes/character_pair.schema.json`, `kit/tests/character-pair.test.cjs`.

`kit/build/chameleon.html` was rebuilt (ignored by git). Logs: `kit/render/stage2-logs/groupF-*.txt`.

### 14.13 Review round 1 fixes (the coordinator's list, fixed in full)

1. **`dim` is first-character only (bug).** The schema and `plan()` allowed `dim` on both characters, but `build()` read only `first.dim`, so a `second.dim` would have passed and been ignored. Choice (ambiguity rule): restrict, not extend. The schema now has `firstCharacter` (with `dim`) for `first` and `character` (without `dim`) for `second`; `plan()` refuses `second.dim` by name ("only the first character can be dimmed"). Chameleon output is unchanged because the chameleon storyboard never set `second.dim`. Test: "dim is allowed on the first character only". Schema file regenerated from the module (deep-equal test still passes).
2. **Stale docs (bug).** README line 11 said sets L and P were in the legacy file, and the status line named groups A to E. Both now say set L (and the lights, the camera and the stars) stays in the legacy file, and group F is listed. README "number lists" paragraph no longer says the old `kf()` is in use (no scene calls it now). README `sets` row says the legacy scene reads the camera keys and the stars. Report: the historical lines for "Sets L and P still use WHITE, tmpC2 and GREY" (12.8) and "layer_stack is last in the list" (13.2) are marked historical; section 14.10 item 1 now says the legacy scene (which still holds set L) and the scenes for sets A, S and T.
3. **Colour message (nitpick).** An unknown colour name used to get parseColor's text, which mentioned whole numbers. The message now says it is not a colour this module knows, and lists "#rgb" or "#rrggbb" text and the names the module accepts. Test: "an unknown colour name is refused with the names this module accepts".
4. **Ray step from RAY_COUNT (nitpick).** The step is now `i * (2 * PI / RAY_COUNT)`. Checked with `Object.is` for i = 0 to 7 against the legacy `i * PI / 4` (all equal, script run before the change). Test: "the eight sun rays sit at the legacy angles, bit for bit". The `build()` literal audit now finds only 0, 1 and 2.
5. **Wording (nitpick).** Section 14's status line no longer says "every check passed on the first full run" without qualification; it says the layer-stack test failed once on its first run and was corrected. Section 14.10 item 1 is fixed as in item 2 above.

Test and regression output for this round:
- `character-pair`: 18 of 18 (up from 15: new tests for item 1, item 3 and item 4). Log: `groupF-fix1-test-character-pair.txt`.
- `storyboard`: 13 of 13. Log: `groupF-fix1-test-storyboard.txt`.
- `timeline`: 14 of 14. Log: `groupF-fix1-test-timeline.txt`.
- `layer-stack`: 16 of 16. Log: `groupF-fix1-test-layer-stack.txt`.
- Regression at 44.61, 49.3, 53.4 and 56.59: main 4 of 4, tag-code 4 of 4, zero differing pixels. Log: `groupF-fix1-regress-times.txt`. Free memory before the run: 4.69 GB.
- `kit/build/chameleon.html` rebuilt after this round (log `groupF-fix1-build.txt`).

Counts changed with this round: `character-pair` has 18 tests, so the whole kit has 265 tests in 15 files (204 without a browser, 61 with one). README and the 14.7 table are updated to match.

Note on earlier regression runs: the full default, sweep and rebuilt-page runs in 14.5 were made before this round's code changes (the `dim` restriction and the ray-step expression). The round's own regression is the four-timestamp run above, which is the one the coordinator asked for. The ray step is bit-identical for all eight rays (checked), and the `dim` restriction does not change the chameleon's values, but the full sweep was not re-run after this round. (Superseded: the full default, sweep and built-page runs were repeated on the final code; see 14.5 and 14.14.)

### 14.14 Review round 2 (documentation items and the full re-run)

1. **Legacy header and two comments (comments only, no code change).** The file header now says what is left (set L, the stars, the lights, the camera and the wavelength track) and lists the sets that moved out. The sprite comment names only `iconTex`, the one helper still read. The stale `popE` comment was removed. `node --check` passes on the file.
2. **Full re-run on the final code.** Default timestamps (main 22 of 22, tag-code 73 of 73), the 81-time sweep (main 81 of 81, tag-code 81 of 81) and the rebuilt single-file page (main 22 of 22). Logs `groupF-final-*.txt`; see 14.5. The page `kit/build/chameleon.html` was rebuilt on the final code and re-tested. Section 14.5 now says which code the logs cover, and marks the older logs as pre-round-1.
3. **Layer-stack explanation.** Section 14.7 now states the reason for the first failed run in its table row.
4. **Section 9.8.** The two set P bullets are marked SUPERSEDED by section 14, like the set S bullet.
5. **Section 14.12.** The file list for `chameleon_legacy.js` is complete (see that section).

Tests on the final code: `character-pair` 18 of 18 (`groupF-final-test-character-pair.txt`); `storyboard` 13 of 13 (`groupF-final-test-storyboard.txt`).

## 15. Group G: wavelength track (moved into the storyboard)

### 15.1 What moved (plain language)

- **The chameleon's wavelength number is now in the storyboard.** It was the list `WAVE_KEYS` (18 keys) and its cosine tail in `scenes/chameleon_legacy.js`. It is now the storyboard's top-level `tracks` section, the track `"wavelength"` (`storyboards/chameleon/storyboard.json`).
- **The engine builds the tracks from the storyboard.** `engine/core.js` calls `K.tracks.defineAll(D.sb.tracks, D.sb.words)` before the chameleon scene and before the timeline build the scenes. A bad section stops the page with a message that names the track.
- **The template defines no chameleon track any more.** `WAVE_KEYS` and the `define` call are gone from `chameleon_legacy.js`. A test checks that no template file holds `WAVE_KEYS`, a `define('wavelength')`, or a key time (one allowed exception, section 15.6).
- **Nothing else changed in set L.** `sWL(t)` still reads the track by name, and the same readers use it as before (15.7).

### 15.2 Data shape (my decision; the handoff said `{name: [keys]}`)

The handoff sketched `tracks: { name: [ {at, v, ease} ] }`. A list alone cannot hold the tail, so each track is an object:

```
"tracks": {
  "wavelength": {
    "keys": [ {"at": {"word": "but", "occ": 1, "edge": "start"}, "v": 0.1, "ease": "smooth"}, ... ],   (18 keys)
    "tail": {"kind": "cos", "base": 0.5, "amp": 0.4, "rate": 1.4}
  }
}
```

- `keys`: at least one key. Each key is `at` (an anchor), `v` (a number) and `ease` (`smooth`, `linear` or `step`, default `smooth`). Unknown fields are refused.
- `tail` (optional): `kind` must be `"cos"`; `base`, `amp`, `rate` are numbers; no other fields. The tail was JavaScript only before; the tracks module already took it as data, so the only change is that the storyboard and the checks now accept it.
- `tracks` left out = no tracks.
- Schema: `kit/schema/storyboard-tracks.schema.json`, the same object as `T.schema` in `engine/tracks.js` (a test checks they match). The schema-check helper gained `additionalProperties` as a schema (a small change in `tests/schema-check.cjs`).

### 15.3 Anchor counts, eases, and how the anchors were chosen

- **Word anchors: 18 of 18. Plain `{time}` anchors: 0 of 18.**
- **Eases: 18 `smooth`, 0 `linear`, 0 `step`.** The HEAD list had no ease (the default), and the storyboard writes `"ease": "smooth"` on every key so it is visible.
- **Rule used (generator script, kept in the scratchpad, not in the project):** for each HEAD key time, find the caption-word edge (any word's start or end) nearest to it; ties go to the earlier time; if that edge is within 0.3 s it becomes a word anchor `{word, occ, edge, offset}` with `offset = time - edge` (omitted when 0). The anchor is then resolved with the page's own resolver, and the result must be `Object.is` the HEAD time, or the generator stops.
- **Gaps:** from 0 s (keys 15.36 s and 34.84 s, which sit exactly on a word edge) to 0.08 s (key 40.4 s, `antenna` end). Exact doubles are kept because the offsets are the exact differences, and the resolver adds them back to the same word time.
- **The switch points:** 38.405 s is `red.` end + 0.005 s (value 1.0). 42.505 s is `color.` (occurrence 2) end - 0.035 s (value 0.9, the last key). Both resolve exactly to the HEAD times and values (tested).
- **Caption words:** all 165 caption words are single-token (no spaces, no dash-only words), so no anchor needed a phrase.

### 15.4 The wavelength track's readers (checked one by one)

| Reader | How it reads the track | Change |
|---|---|---|
| `sWL(t)` in `chameleon_legacy.js` | `KIT.tracks.value('wavelength', t)` | none (the definition moved; the reader did not) |
| `updL` (set L lattice) | `sp = lerp(.52, 1.18, s)` for the cube spacing, and the cube, link and glow colours through `wlColor(s)` | none |
| light rays (the photons in `updL`) | `lam = lerp(.3, .95, s)` for the outgoing photon wavelength | none |
| `applyLights` (physics tint 15.2 s to 45.5 s) | `wlColor(sWL(t), tmpC)` | none |
| `meter_gadget` (antenna) | `tracks.value(P.track, t)`, with `P.track = "wavelength"`; the scene refuses the build if no track has that name | none (the track is defined before the timeline builds it) |
| `character_pair`, `layer_stack` | their own tracks, compiled from their own params | none |

**Missing track (review round 1).** If the storyboard has no `wavelength` track, the page stops with a message box before the first frame. The legacy scene checks at build time (`KIT.tracks.has("wavelength")`, first line of the build function) and throws "no number track named "wavelength" is defined"; `core.js` shows that message in the box under the heading "The scene could not be built." Nothing changes for the chameleon storyboard, which has the track. Tested: the legacy check in a sandbox (node only, `wavelength-track.test.cjs`), and `core.js` calls the build inside the try block (source check). The message box itself was not seen in a browser.

### 15.5 Data-shape and creation-order notes

1. **Definition before build.** `defineAll` runs in `core.js` after the renderer, scene and camera are made, and before `K.scenes.chameleon(...)` and `K.timeline.build(...)`. A test checks the order in the source text.
2. **Object creation order is unchanged.** Defining a track creates no objects. The legacy scene still builds in the same order, and the scene modules are built by the timeline as before.
3. **Order irrelevant to consumers.** Any scene that reads `"wavelength"` only reads it in `update` (or in `build` through `has()`), and the track exists before either runs.
4. **Registry.** The tracks registry now has no prototype (`Object.create(null)`), so a track named `__proto__` cannot clash with the object's prototype.

### 15.6 What I did not move, and why

- **The set L photon windows still hold the number 34.84.** `updL` has five lines (`winEnv(t, 34.84, 38.4, ...)` and `seg(t, 34.84, 35.29)`, plus the comment) that start the photons at the "Bigger gaps" word. That is light-beam timing that happens to equal a key time, not a copy of the track's key. Set L is the next group, so these stay in `chameleon_legacy.js`. The test `wavelength-track.test.cjs` allows exactly these five lines and nothing else. (Group H removed this exemption: the five lines now hold word anchors in the storyboard; see section 16.)
- **The literal `61.1`** (`core.js` clamp and the camera) is unchanged, as in groups D to F. (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)

### 15.7 Tests

**The bit-for-bit test:** `tests/wavelength-track.test.cjs` (new, 11 tests after review round 2, 15.13). It holds a copy of the HEAD `WAVE_KEYS` and tail (commit `eeb4183`; the copy was checked against the committed text, ignoring whitespace: equal). It compiles that copy with the same tracks module, builds the storyboard track through `plan` and `defineAll` (as `core.js` does), and compares every sample with `Object.is`:
- 2,001 evenly spaced times in [0, 61.03] (step 0.030515), plus at each of the 18 key times the values -1e-9, +1e-9, -0.001 and +0.001 (5 per key x 18 keys = 90 times: the key time itself plus its four offsets), plus 10 points from 42.5 s to 61.03 s (the first, 42.5 s, is just before the last key; the rest are after it). Total: 2,101 times in the list (2,099 distinct; the test asserts more than 2,000).
- The storyboard key times and values are `Object.is` the HEAD times and values, and every key uses the `smooth` ease.

**Other tests (in `tests/tracks.test.cjs`, now 27):** `plan()` and `defineAll()` errors name the track and the key (unknown ease, keys out of order, missing `v` or `at`, an anchor that does not resolve, a bad tail, an unknown track field, an empty name); `defineAll` is all-or-nothing; the schema file equals the module schema; the chameleon section passes both the schema and `plan()`; **schema against validation:** 26 broken sections, `plan()` refuses every one, and the schema refuses 22 of them (the other 4 are the ones a schema cannot express: keys out of order, a word not in the captions, a word with no letters, an empty track name); `tools/storyboard.cjs` refuses a bad section with the same message.

**Bug the tests found and I fixed:** a tail with an extra field (for example `"phase": 1`) was accepted by `plan()` but refused by the schema. `compile` now refuses any tail field other than `kind`, `base`, `amp` and `rate`. A second test-only mistake (an anchored regex that did not match Node's `Error: ...` text) was corrected in the test.

### 15.8 Test results (each file run on its own)

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `kit/render/stage2-logs/groupG-test-anchors.txt` |
| tracks | 27 | 27 | 0 | `groupG-test-tracks.txt` |
| wavelength-track (new; 10 after review round 1, see 15.12) | 10 | 10 | 0 | `groupG-fix1-test-wavelength-track.txt` (first run, 7 tests: `groupG-test-wavelength-track.txt`) |
| colors | 31 | 31 | 0 | `groupG-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file) | 13 | 13 | 0 | `groupG-test-storyboard.txt` |
| build | 20 | 20 | 0 | `groupG-test-build.txt` |
| chapter-tags | 10 | 10 | 0 | `groupG-test-chapter-tags.txt` |
| regress | 21 | 21 | 0 | `groupG-test-regress.txt` |
| render | 10 | 10 | 0 | `groupG-test-render.txt` |
| prop-bust | 16 | 16 | 0 | `groupG-test-prop-bust.txt` |
| timeline | 15 | 15 | 0 | `groupG-test-timeline.txt` |
| meter-gadget | 15 | 15 | 0 | `groupG-test-meter-gadget.txt` |
| interaction | 15 | 15 | 0 | `groupG-test-interaction.txt` |
| character-stage | 17 | 17 | 0 | `groupG-test-character-stage.txt` |
| layer-stack | 16 | 16 | 0 | `groupG-test-layer-stack.txt` |
| character-pair | 18 | 18 | 0 | `groupG-test-character-pair.txt` |

Total: **287 tests in 16 files** (226 without a browser, 61 with one), after review round 2 (section 15.13; round 1 was 286). `package.json` lists `tests/wavelength-track.test.cjs`.

### 15.9 Regression (strict: zero differing pixels, tolerance 0)

Command: `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json` (default), and with `--times` for the sweep. Both runs (main, tag-code) each time. Free memory was checked by PowerShell before every browser job: 2.81 GB (build test), 2.65 (chapter-tags), 2.75 (regress test), 2.86 (render test), 2.85 (default regress), 2.85 (sweep part 1), 2.83 (part 2), 2.90 (part 3) and 2.89 GB (built page). All were above the 2 GB stop line. No process was killed.

| Check | Frames | Result | Log |
|---|---|---|---|
| (1) Default timestamps, main run | 22 | **PASS 22 of 22** | `kit/render/stage2-logs/groupG-regress-default.txt` |
| (1) Default timestamps, tag-code run | 73 | **PASS 73 of 73** | (same log) |
| (2a) Sweep part 1: 0 to 24 s every 0.5 s, plus 0.01 s either side of the key times 15.36 to 24 s | 53 per run | **PASS** (main 53 of 53, tag-code 53 of 53) | `groupG-regress-sweep-part1.txt` |
| (2b) Sweep part 2: 24.5 to 39.42 s | 53 per run | **PASS** (53 of 53 both) | `groupG-regress-sweep-part2.txt` |
| (2c) Sweep part 3: 39.44 to 61 s | 53 per run | **PASS** (53 of 53 both) | `groupG-regress-sweep-part3.txt` |
| (3) Rebuilt page `kit/build/chameleon.html` (build log), main run, default timestamps | 22 | **PASS 22 of 22** | `groupG-regress-built-main.txt` (build: `groupG-build.txt`) |

The sweep is 159 timestamps: the 123 values 0, 0.5, ..., 61 plus 36 values (0.01 s before and after each of the 18 key times), split into three runs. Each run's own report is in `kit/render/stage2-logs/groupG-sweep-p{1,2,3}-out/`.

No frame differed in any run, so no allowed exception was used and no fix was needed.

### 15.10 Files changed in this group

Modified: `kit/storyboards/chameleon/storyboard.json` (new top-level `tracks`), `kit/template/engine/tracks.js` (`plan`, `defineAll`, `schema`, tail fields, clearer messages, no prototype registry), `kit/template/engine/core.js` (`defineAll` before the scenes), `kit/template/scenes/chameleon_legacy.js` (`WAVE_KEYS` and its define removed; header sentence and comments), `kit/tools/storyboard.cjs` (checks `tracks` with `plan`), `kit/tests/tracks.test.cjs` (storyboard source instead of the legacy file; new checks), `kit/tests/schema-check.cjs` (`additionalProperties` as a schema), `kit/package.json` (test list), `kit/README.md`, `kit/reports/stage2-report.md` (this section).

New: `kit/schema/storyboard-tracks.schema.json`, `kit/tests/wavelength-track.test.cjs`.

`kit/build/chameleon.html` was rebuilt (ignored by git). Nothing committed, nothing pushed.

### 15.11 Not checked, or unsure

- **The data shape** is my decision (15.2), not the handoff's exact shape. Jacob should confirm it.
- **The full 1080 by 1920 render** through `tools/render.cjs` was not run (the brief asked for the regression).
- **`npm test` was not run as one command.** Each file was run on its own, as the brief asked, so the 287 total (226 without a browser, 61 with one) is the sum of the per-file counts.
- **The 34.84 photon literals** (15.6) stay in set L's code until the next group.
- **The skeptic review loop** was not run here (the main conversation runs it).
- **Named-shot and other stage 2 items** are outside this group.

### 15.12 Review round 1 fixes (the coordinator's list, fixed in full)

1. **Test hole for copies of key values (fixed).** The template-copy test skipped the value 34.84 in every file, so a copy anywhere else would pass. The scan is now one helper (`copyViolations`) over every template file. The only exemption is the five set L photon lines in `chameleon_legacy.js`; every other line that holds a key value is a violation, in any file. The test checks the real template (no violations, exactly five exempt lines, 34.84 in one file only). A second test plants a copy of each of the 18 key values in another file, plus a non-photon 34.84 in the legacy file, a photon-looking 34.84 in another file, `WAVE_KEYS`, and a `define('wavelength')`; each planted copy is caught, and the photon line in the legacy file is allowed. Paths are compared with forward slashes on every system (the first version used Windows separators in one place and failed the planted test, which is how the check was verified).
2. **Missing track gave a silent per-frame failure (fixed).** The legacy scene now checks at build time that `wavelength` exists (first line of its build function) and throws a named error (`no number track named "wavelength" is defined`, with the storyboard hint). `core.js` builds the legacy scene inside a try that shows a message box under the heading "The scene could not be built." with the original message (review round 2 changed the heading from "Scene data is invalid.", which was wrong for a non-data failure). For the chameleon storyboard nothing changes: the check passes before any object is made. Tests: "the legacy scene refuses to build without a wavelength track..." (runs the legacy file in a sandbox with a stub tracks module, node only) and "core.js builds the legacy scene inside a try..." (source check). The message box itself was not seen in a browser; that path is stated as unchecked in the test note and in README "Number tracks".
3. **README storyboard table row (fixed).** The row for `storyboards/chameleon/storyboard.json` now names the `tracks` section (one track, `wavelength`, 18 word-anchored `smooth` keys and a cosine tail).
4. **Arithmetic in 15.7 (fixed).** "90 times" is now stated as 5 per key x 18 keys: the key time itself plus its four offsets (-1e-9, +1e-9, -0.001, +0.001).

Test results after review round 1 (each file on its own; logs in `kit/render/stage2-logs/`):

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| wavelength-track | 10 | 10 | 0 | `groupG-fix1-test-wavelength-track.txt` |
| tracks | 27 | 27 | 0 | `groupG-fix1-test-tracks.txt` |
| storyboard (caption-text rule included) | 13 | 13 | 0 | `groupG-fix1-test-storyboard.txt` |
| timeline | 15 | 15 | 0 | `groupG-fix1-test-timeline.txt` |
| meter-gadget | 15 | 15 | 0 | `groupG-fix1-test-meter-gadget.txt` |

Regression after review round 1 (free memory before the browser jobs: 3.55 GB and 3.52 GB, both above 2 GB; zero differing pixels, tolerance 0):
- `--times 15.2,34.84,38.405,42.505,47`, both runs: main 5 of 5, tag-code 5 of 5. Log: `groupG-fix1-regress-times.txt`.
- The single-file page was rebuilt (`groupG-fix1-build.txt`), since `core.js` changed; its main run on default timestamps: 22 of 22. Log: `groupG-fix1-regress-built-main.txt`.

Totals after this round: three tests were added (the planted-copy test and the two legacy checks), so 286 tests in 16 files (225 without a browser, 61 with one). The README and this report now say so.

### 15.13 Review round 2 fixes (the coordinator's list, fixed in full)

1. **Wrong total in 15.11 (fixed).** The third bullet said the total was 283; it now says 287 (226 without a browser, 61 with one). The README and this report were grepped for 283: no other mention is left. The round-1 section (15.12) keeps its historical total of 286, marked as round 1.
2. **Escaping in the copy-scan pattern (fixed).** `keyPattern` wrote `replace('.', '\.')`, which in JavaScript is just `.`, so the key's dot was not escaped and matched any character (for example `15x36`). It now uses `replace(/\./g, '\\.')`. A new test, "the key pattern matches the literal number only", checks that `15.36` does not match `15x36` or `115.36`, and that `38.405` does not match `38.4051`. The planted-copy and real-template tests still pass.
3. **Wording of the tail points in 15.7 (fixed).** The list is 42.5, 42.506, 42.6, 44.25, 47.1, 50, 55.5, 58.75, 60.9, 61.03. The report now says "10 points from 42.5 s to 61.03 s (the first, 42.5 s, is just before the last key; the rest are after it)".
4. **Infinity shown as null (fixed).** `compile` used `JSON.stringify(k.v)`, which turns Infinity and NaN into `null`. It now uses `String(k.v)`. Tests in `tests/tracks.test.cjs` (bad-key table) check "you gave NaN", "you gave Infinity" and "you gave -Infinity".
5. **The legacy build error said "Scene data is invalid" (fixed).** The catch around the legacy scene build in `engine/core.js` now shows "The scene could not be built." followed by the original message. The missing-track text is unchanged and is still rethrown. The timeline's catch keeps its heading "Scene data is invalid.", since that one checks data. Test: the source check in `wavelength-track.test.cjs` now looks for the new heading and the original message, rethrows, and confirms the legacy catch no longer uses the data heading. README "Number tracks" and report 15.12 and 15.5 say the same.
6. **README description of chameleon_legacy.js (fixed).** The row now reads "set L, the stars, the lights and the camera", matching the file header and the row at line 28.

Test output after round 2 (one file at a time; logs in `kit/render/stage2-logs/`):

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| wavelength-track (11, up from 10 with the key-pattern test) | 11 | 11 | 0 | `groupG-fix2-test-wavelength-track.txt` |
| tracks | 27 | 27 | 0 | `groupG-fix2-test-tracks.txt` |
| storyboard (caption-text rule included) | 13 | 13 | 0 | `groupG-fix2-test-storyboard.txt` |

Totals after round 2: 287 tests in 16 files (226 without a browser, 61 with one).

Build and regression after round 2 (free memory before the browser jobs: 4.56 GB and 4.67 GB, both above 2 GB; tolerance 0; zero differing pixels):
- `kit/build/chameleon.html` rebuilt (`groupG-fix2-build.txt`). Its main run on `--times 12,38.5,60.9`: 3 of 3 pass. Log: `groupG-fix2-regress-built-times.txt`.
- `tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --times 0.1,15.2,34.84,38.405,42.505,60.9`, both runs: main 6 of 6, tag-code 6 of 6. Log: `groupG-fix2-regress-times.txt`.

## 16. Group H: set L (the lattice, the light going in and out, and the small chameleon)

Status: built and checked. Nothing is committed and nothing is pushed. The regression passes with zero differing pixels in every run (16.5). The review loop (fixer and skeptics) has not been run here; the main conversation runs it.

### 16.1 What was built (plain language)

- **Set L is now two scene types.** `lattice` (`template/scenes/lattice.js`) draws the crystal cube, the lines that join the crystals, the blue-green glow light, and the small background chameleon. `light_rays` (`template/scenes/light_rays.js`) draws the white light going in and the coloured light coming out.
- **Everything per-video is in the storyboard.** Both scenes are listed first in the storyboard's `scenes` list (`storyboards/chameleon/storyboard.json`, `scenes[0]` and `scenes[1]`). Every time is a word anchor. Colours, the crystal count, the spacing range, the shake windows and amounts, the chameleon's place and size, the beams' windows and fades, and the wavelength range of the coloured light are all written there.
- **The legacy scene no longer draws set L.** `template/scenes/chameleon_legacy.js` keeps the stars, the lights and the camera only. Its `update` now runs the camera and the lights, and nothing else. (Status after the camera group: the camera moved out to the storyboard's camera section, section 18, and the lights moved in section 17, so the legacy file keeps only the stars.)
- **The lattice publishes its spacing for the beams.** The beams start at the top of the lattice, so `light_rays` needs the lattice's spacing. The lattice puts a small object in `ctx.shared.lattice` (its crystal count, and a function that gives its spacing at any time). The engine now creates that `shared` object once per page and passes it to every scene (`engine/core.js`, `engine/timeline.js`). `light_rays` refuses to build, with a clear message, if no lattice comes before it.
- **The 34.84 exemption is gone.** No file under `template/` holds 34.84 now (`grep` finds zero). The five photon lines that held it are now storyboard anchors. The wavelength test (`tests/wavelength-track.test.cjs`) has no exemption any more.
- **Schemas:** `schema/scenes/lattice.schema.json` and `schema/scenes/light_rays.schema.json`. Each is the same object as its module's schema (a test checks this).

### 16.2 Choices I made (ambiguity rule, flagged)

1. **Two modules, not one.** The handoff names `lattice` and `light_rays`, and the code splits cleanly. Neither module keeps mutable state that the other changes. Each reads the wavelength track by name, which gives the same number in both, and the one shared value (the spacing) is a pure function of time. So the split does not change any value or the order of any calculation. (The one place that could differ, the shared colour object `tmpC`, is no longer used by set L; see 16.7.)
2. **The small chameleon is in `lattice`.** It sits inside set L's group, it shakes with the lattice's shake and uses the same time window, and no other scene needs it. It is chameleon-specific (listed in 16.9). The alternative, a separate "character" type, would be a new scene type that stage 3 is meant to design, so I did not make one.
3. **Light order is kept by the list order.** Three.js adds lights in the order the scene graph is walked. The legacy order was: key light, rim light, the lattice's glow light, then the antenna's tip light (`meter_gadget`). `lattice` is listed first, so its glow light is still added before the tip light. A test checks the list order.
4. **Colour rule.** `colour` must be `"by_wavelength"`. That is the only colour rule set L uses (the wavelength colour from `engine/colors.js`). The white light's colour is `in_colour`, a colour written as text (a number is refused).
5. **`second_phase_at` = the word "territorial", 31 s.** In the legacy code one literal (31) switches two things at once: the growth ramps of both rows, and the beams' height. I kept one parameter for both, as the code did. Flagged: if Jacob wants them to switch at different times, this becomes two parameters.
6. **Fade lengths (.4, .3, .325) and the beams' windows are parameters.** They are per-video timing. The beam count is limited to 1 to 4 per row, and the storyboard lists both beams of each row.
7. **Shake amounts are parameters** (`crystal_amount` .05, `chameleon_amount` .04), because they differ between the crystals and the small chameleon.
8. **Storyboard duplicates.** `light_rays` has the same window as `lattice` (16.4 to 40.2 s), written out again. The window is the same on purpose: the photons are only drawn while the lattice is drawn. Both are explicit in the storyboard, as the handoff asks.
9. **Plan and schema limits** (not look): `per_side` 1 to 8; spacing 0 or more; crystal shake and chameleon scale 0 or more; beams 1 to 4 per row; fades 0 or more; a window's `from` before its `to`. These are the same limits in the schema and in `plan()`.

### 16.3 Scene catalogue rows

| Type | What it shows | Params | Word-anchored |
|---|---|---|---|
| `lattice` | The nanocrystal lattice (set L): a 4 by 4 by 4 cube of crystals whose spacing follows the `wavelength` track (.52 to 1.18), lines that join neighbours (they fade in from 18 s to 19 s), a glow light in the wavelength colour, and a small chameleon (scale .72, at [-0.9, 3.5, -7.5]) that grows in from 22 s to 22.8 s and shakes with the lattice. | `track`, `colour`, `per_side`, `spacing`, `grow`, `links`, `shake` (`ramp_in`, `ramp_out`, `crystal_amount`, `chameleon_amount`), `chameleon` (`appear`, `position`, `scale`, `yaw`, `colour_amount`) | all 12 time values (the window and the params) |
| `light_rays` | The light in and out (set L): 64 white spheres come in from the side, and 64 spheres in the wavelength colour go out of the top of the lattice (their wavelength runs from .3 to .95 with the track). Each row has two beams (25.8 to 28.7 s and 34.8 to 38.4 s); each beam fades in and out, and each row grows along its path (an early ramp, then a late ramp from 31 s). | `track`, `colour`, `in_colour`, `out_wavelength`, `second_phase_at`, `incoming` and `outgoing` (`windows`, `grow_early`, `grow_late`) | all 19 time values (the window and the params) |

The param tables are in `kit/README.md`, "Scene catalogue".

### 16.4 Word anchors: counts

- **Time values in the two scenes:** 31 (12 in `lattice`, 19 in `light_rays`). Each one is a word anchor. **Word anchors: 31 of 31. Plain `{time}` anchors: 0 of 31.** The chosen word edge is never more than 0.26 s from the time (the largest is 40.2 s, 0.26 s from the end of "microscopic", occurrence 2).
- **Different times:** 20. Here is each one, with the anchor used. Every anchor was checked with the page's own resolver (`engine/anchors.js`) and `Object.is` gives the exact legacy number.

| Time (s) | Used for | Anchor (word, occurrence, edge, offset in s) |
|---|---|---|
| 16.4 | window start (both scenes) | "mind-blowing", 1, end, +0.02 |
| 40.2 | window end (both scenes) | "microscopic", 2, end, +0.26 |
| 17.6 | crystals start to grow | "deeper", 1, end, +0.1 |
| 18.5 | crystals fully grown | "tiny", 1, end, +0.06 |
| 18.0 | lines start to fade in | "hold", 1, end, 0 |
| 19.0 | lines fully in | "nanocrystals", 1, end, -0.22 |
| 22.0 | small chameleon starts to appear | "grid", 1, end, +0.02 |
| 22.8 | small chameleon fully in | "a", 3, end, +0.18 |
| 30.4 | shake ramps in | "gets", 1, end, +0.09999999999999787 (the exact difference; see 16.5 for the earlier rounded value) |
| 31.0 | shake fully on; second phase (`second_phase_at`) | "territorial", 1, start, -0.14 |
| 33.3 | shake ramps out | "the", 5, start, -0.02 |
| 34.0 | shake fully off | "spread", 2, end, -0.06 |
| 25.777 | white light, first beam starts; early ramp starts | "together", 2, end, -0.023 |
| 26.177 | white light, early ramp ends | "and", 1, end, -0.003 |
| 26.18 | coloured light, first beam starts | "and", 1, end, 0 |
| 26.677 | coloured light, early ramp ends | "reflect", 1, end, +0.177 |
| 28.68 | first beam ends (both rows) | "greens.", 1, end, 0 |
| 34.84 | second beam starts; late ramp starts (both rows) | "Bigger", 1, start, 0 |
| 35.29 | late ramp ends (both rows) | "gaps", 1, end, +0.03 |
| 38.4 | second beam ends (both rows) | "red.", 1, end, 0 |

### 16.5 Regression (strict: zero differing pixels, tolerance 0)

Command: `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json` (default), with `--times` for the sweep, and with `--cand` for the built page. Both runs (main, tag-code) for every check except the built-page check, which is the main run only, as the brief asks.

| Check | Frames | Result | Log (kit/render/stage2-logs/) |
|---|---|---|---|
| (1) Default timestamps, main run | 22 | **PASS 22 of 22** | `groupH-regress-default.txt` |
| (1) Default timestamps, tag-code run | 73 | **PASS 73 of 73** | `groupH-regress-default.txt` |
| (2a) Sweep part 1 (52 times), main | 52 | **PASS 52 of 52** | `groupH-regress-sweep-part1.txt` (times: `groupH-times-part1.txt`) |
| (2a) Sweep part 1, tag-code | 52 | **PASS 52 of 52** | same |
| (2b) Sweep part 2 (52 times), main | 52 | **PASS 52 of 52** | `groupH-regress-sweep-part2.txt` (times: `groupH-times-part2.txt`) |
| (2b) Sweep part 2, tag-code | 52 | **PASS 52 of 52** | same |
| (2c) Sweep part 3 (52 times), main | 52 | **PASS 52 of 52** | `groupH-regress-sweep-part3.txt` (times: `groupH-times-part3.txt`) |
| (2c) Sweep part 3, tag-code | 52 | **PASS 52 of 52** | same |
| (3) Rebuilt single-file page (`kit/build/chameleon.html`), main run, default timestamps | 22 | **PASS 22 of 22** | `groupH-regress-built-main.txt` (build log: `groupH-build.txt`) |

**What the sweep covers (156 different times, split into three runs of 52):** every 0.5 s from 14.5 s to 46 s (64 times); 0.01 s either side of each window start and end, each ramp start and end, and each second-phase time in the two scenes (20 times, so 40 values); and each of the 18 wavelength track key times in that range, the key time itself and 0.01 s either side (54 values). Some values fall on both lists, so the total is 156, not 64 + 40 + 54. The sweep runs both the main and the tag-code runs. The lists are saved in `groupH-times-part1.txt`, `part2` and `part3`.

**Free memory** (PowerShell `Get-CimInstance Win32_OperatingSystem`, checked before each browser job): 4.24 GB (default run), 4.28 GB (sweep 1), 4.26 GB (sweep 2), 4.25 GB (sweep 3), 4.26 GB (build), 4.26 GB (built page), 4.18 GB (chapter-tags test), 4.10 GB (regress test), 4.10 GB (render test). All were above the 2 GB stop line. No process was killed. One browser job ran at a time. The chapter-tags test ran in the background: the tool moved it there after 180 s, and it was the only browser job running at that time. No other job overlapped it.

**No regression frame failed in this group.** One problem did come up before any render: my own anchor generator wrote the shake start with a rounded offset (0.1). That resolved to 30.400000000000002, not 30.4. A separate check (every new anchor against its legacy number, with `Object.is`) caught it, and the offset was changed to the exact difference. The check now passes for all 31 anchors (16.4) and no render was made with the wrong value.

### 16.6 Test results (each file run on its own)

| File | Tests | Pass | Fail | Log (kit/render/stage2-logs/) |
|---|---|---|---|---|
| anchors | 33 | 33 | 0 | `groupH-test-anchors.txt` |
| tracks | 27 | 27 | 0 | `groupH-test-tracks.txt` |
| wavelength-track (the 34.84 exemption removed) | 11 | 11 | 0 | `groupH-test-wavelength-track.txt` |
| colors | 31 | 31 | 0 | `groupH-test-colors.txt` |
| storyboard (includes the Caption-text rule over every template file, including the two new modules) | 13 | 13 | 0 | `groupH-test-storyboard.txt` |
| build (browser) | 20 | 20 | 0 | `groupH-test-build.txt` |
| chapter-tags (browser) | 10 | 10 | 0 | `groupH-test-chapter-tags.txt` |
| regress (browser) | 21 | 21 | 0 | `groupH-test-regress.txt` |
| render (browser) | 10 | 10 | 0 | `groupH-test-render.txt` |
| prop-bust | 16 | 16 | 0 | `groupH-test-prop-bust.txt` |
| timeline | 15 | 15 | 0 | `groupH-test-timeline.txt` |
| meter-gadget | 15 | 15 | 0 | `groupH-test-meter-gadget.txt` |
| interaction | 15 | 15 | 0 | `groupH-test-interaction.txt` |
| character-stage | 17 | 17 | 0 | `groupH-test-character-stage.txt` |
| layer-stack | 16 | 16 | 0 | `groupH-test-layer-stack.txt` |
| character-pair | 18 | 18 | 0 | `groupH-test-character-pair.txt` |
| lattice (new; 15 after review round 1) | 15 | 15 | 0 | `groupH-fix1-test-lattice.txt` (first pass: `groupH-test-lattice.txt`, 13) |
| light-rays (new; 17 after review round 1) | 17 | 17 | 0 | `groupH-fix1-test-light-rays.txt` (first pass: `groupH-test-light-rays.txt`, 12) |

Total: **319 tests in 18 files** (258 without a browser, 61 with one: build, chapter-tags, regress, render). Before review round 1 the total was 312 (251 without a browser). `package.json` lists the two new files.

What the new tests check (`tests/lattice.test.cjs`, `tests/light-rays.test.cjs`):
- the module's schema is the same object as its schema file; the storyboard's params pass it; the schema refuses 10 (lattice) and 8 (light_rays) kinds of broken params;
- `plan()` refuses a numeric colour, a wrong colour rule, and out-of-range counts, and names the scene and the field;
- every window and anchor resolves to exactly the legacy number (`Object.is`);
- every number in `build()` is 0, 1, 2 or .5 (the look numbers are in each module's `LOOK` table; every `LOOK` key is used);
- a missing track or a missing lattice stops the build with a named message;
- against the real three.js: the crystals, lines, glow light, small chameleon, white light, coloured light, their visibility, opacities and colour equal the legacy formulas bit for bit, at 20 (lattice) and 20 (light_rays) times, using a copy of the old expressions in the test;
- the lattice is listed before `meter_gadget`.

### 16.7 Creation-order notes

1. **Object creation order.** The lattice's objects are made before the photons' (`light_rays`), and both are made after the stars and before every other scene (the list puts them first). The old code made the photons in the middle of set L (between the lines and the glow light). So the photon objects now come after the small chameleon's objects. Only the order of objects that never share a render list changed: the transparent objects (the stars, the lines, the photons) are still in the same relative order, and so are the opaque ones (the crystals before the small chameleon). The regression, which compares every sampled frame, found no pixel difference.
2. **Light order.** The lights are still added in this order: key, rim, glow light (lattice), tip light (meter_gadget). `lattice` is the first scene in the list, so its glow light is in the scene graph before `meter_gadget`'s tip light. A test checks the list order.
3. **Update order.** The legacy code ran set L's update after the camera and the lights. The timeline now runs the lattice and the photons after that same camera and light update (the timeline runs after the legacy update). Neither module writes to anything the lights or the camera read.
4. **Shared working colours.** The lattice and the photons each have their own colour object. The legacy `tmpC` is not written by set L any more. The lights still use `tmpC`, and they always write it before they read it, as before.
5. **Shared spacing (`ctx.shared.lattice`).** The lattice writes it once when it is built. The photons only read it, in their update, through a function of time. It is the same number the lattice uses for its crystals (both call the same interpolation on the same track value).
6. **Dispose.** Each module frees the geometries and materials it made. The small chameleon's materials are not freed, the same as `character_stage` and `character_pair`. The page is not torn down, so this does not matter yet.

### 16.8 Internal look (kept in the modules, one line each)

These are not per-video values. Every video would use the same look for this scene type. Each one is in the module's `LOOK` table with a comment. Both tables are checked by a test: every number inside `build()` is either in `LOOK`, or is 0, 1, 2 or .5 (structural, see below).

`scenes/lattice.js`:
- `crystalRadius` .17: crystal size (the icosahedron's radius).
- `crystalDetail` 1: facet detail of each crystal.
- `crystalGlow` .28, `crystalRoughness` .4, `crystalMetalness` .2: the crystal's own glow, roughness and metalness (its finish).
- `growStagger` .01: each crystal starts growing .01 s after the one before it, so they grow in turn.
- `drift` {amp .03, x [2, 1.3], y [2.2, 1.1], z [1.9, 1.7]}: the small wobble of each crystal (size, and the speed and phase factors).
- `shakeSeed` {speed 20, yOffset 70}: the random seed that makes the shake jitter; the offset keeps the y jitter different from the x jitter.
- `pulse` {amp .1, speed 3}: each crystal's size pulses by .1 at speed 3.
- `linkOpacity` .45: how see-through the lines are.
- `linkLighten` .55: how far the lines are lightened toward white.
- `glowStrength` 1.2 (times PI), `glowRange` 9, `glowDecay` 2: the glow light's strength, reach and falloff (the values the page always used).
- `chameleonLookPhase` 1: the eye phase passed to the small chameleon's look (the same as before).
- `chameleonJitter` {speedX 50, speedY 43}: how fast the small chameleon shakes.
- `glowStartColour` 0xffffff (hexadecimal, review round 1): the glow light's colour before the first frame sets it; every frame overwrites it, so it never shows.
- `XYZ` 3 (module top, not in `LOOK`): the number of coordinates in a point, a structural count.

`scenes/light_rays.js`:
- `photons` 64: how many spheres each row has (their density).
- `sphereSegments` [12, 9]: the sphere's detail.
- `inSize` .035 and `outSize` .04: the two rows' sphere sizes.
- `inOpacity` .85: the white light's opacity at full strength.
- `opacityCut` .01: below this strength a row is hidden.
- `inWave` {amp .14, length .9, speed 1.1} and `outWave` {amp .15, speed 1.3}: the wiggle of each row (its size, the length of one wiggle for the white light, and the speed).
- `liftAbove` .35: the beams start this far above the top of the lattice.
- `heightFirst` 2.2 and `heightSecond` 1.2: how high the white light's source sits above the top of the lattice, before and after the second phase.
- `source` [-2.5, .6], `bend` [-.2, .2], `outStart` [.2, .2], `outEnd` [1.2, .4], `outRise` 1.5: where the beams start, bend and end (the geometry of the light paths; chameleon-specific, see 16.9).

Structural numbers (not look, not listed in the tables): 0 and 1 (indices, identities and the first and last sphere), 2 (halving, and the full turn `PI * 2`), .5 (centring a random number in -.5 to .5, the `hash(...) - .5` in the crystal jitter), and `(perSide - 1) / 2` (the lattice's middle, 1.5 for four per side).

Numbers in `plan()` and in the schema are limits, not look (16.2, point 9).

### 16.9 Chameleon-specific leftovers

**In the new modules:**
- `lattice` holds the small chameleon (a character from `assets/chameleon.js`, placed and shaken by this module). Stage 3 may want it as a character type of its own.
- `light_rays` assumes the light comes in from the left side of the lattice (the `source` look numbers) and leaves toward the upper right (`outEnd`). A different layout needs these geometry numbers changed in code. Stage 3 should decide whether the layout becomes a storyboard parameter.
- `light_rays` needs a `lattice` scene before it, and reads its spacing. It does not work on its own.
- The second phase (`second_phase_at`, the word "territorial") is a story beat of this video.
- `colour` accepts only `"by_wavelength"`. A second colour rule is needed for other topics.

- **Internal look that is chameleon-specific (review round 1, flagged):** `LOOK.photons` (64 spheres per row) and the beam positions in `LOOK` (`source` [-2.5, .6], `bend` [-.2, .2], `outStart` [.2, .2], `outEnd` [1.2, .4], `outRise` 1.5). They are kept inside the module, because the handoff lets particle counts and sizes stay internal look. But the beam positions describe this video's layout (white light from the left side, bending into the lattice, coloured light leaving toward the upper right), and 64 is this video's density. A different layout needs these changed in code until stage 3 makes them parameters.

**Still in `chameleon_legacy.js` or elsewhere (what else reads set L values, checked one by one):**
- `placeCamera`: the camera shake `seg(t, 30.4, 31) * (1 - seg(t, 33.3, 34)) * .035` uses the same four numbers as the lattice's shake ramps (30.4, 31, 33.3, 34). **This was a copy I did not remove at this group:** the camera group owns that code, and the brief says to keep camera literals where they are. If someone changes the lattice's shake windows in the storyboard, the camera shake will not follow them. (Status after the camera group, section 18: the camera's shake windows are in the storyboard's camera section. Its second window's fade in and fade out are copies of the lattice's ramps, and a test fails if those copies differ, so a change to one copy alone is caught; see 18.2, point 7.)
- The camera keys `ck(18.0 ... 38.6, OFF.L, ...)` (ten keys, in the legacy file) read only the set L position, `OFF.L`, which is the storyboard's `sets.L`. (Status after the camera group: they moved to the storyboard's camera section, section 18; `OFF.L` is no longer read.)
- `applyLights`, the physics tint `t > 15.2 && t < 45.5` (with the ramps at 15.2, 16, 44.8 and 45.6), reads the `wavelength` track through `sWL(t)` and writes `tmpC`. This is the only remaining reader of `sWL`. It stays for the lights group.
- `applyLights`, the rivals' red flash (49.3 to 50.8 s) and the finale rim (from 55.2 s): they do not read set L. They stay for the lights group.
- `tmpC` and `wlColor` (legacy): used by the physics tint and the finale rim only.
- `OFF` (legacy): used by the camera keys and the stars (`OFF.P`) at this group. (Status after the camera group: the camera keys moved to the storyboard and the `OFF` table is gone from the legacy file; the stars read `sets.P`.)
- The literal `61.1` (camera, twice) and in `engine/core.js`: unchanged, as before at this group. (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5.)
- Nothing else in the legacy file reads `bgCh`, `lam`, `winEnv`, `waveOut`, `gL`, `NN`, or the lattice's `shake`. Those were all set L's own and are now gone from the file.

### 16.10 Not checked, or unsure

- **The full 1080 by 1920 render** through `tools/render.cjs` was not run (the brief asked for the regression only).
- **The camera shake copy** (16.9): the regression passes because the camera still has its own copy of the same numbers. If the storyboard's shake windows are changed, the camera will not follow until the camera group moves them. (Status after the camera group: the camera's shake windows are in the storyboard's `camera` section, section 18. The copies that remain are listed in 18.2, point 7.)
- **The message box for a missing lattice** (the page's error box) was not seen in a browser. It is tested in node (the message text), like the other scenes.
- **Process note:** in the first pass, the `lattice` and `light-rays` test files were run in one shell call, not one call each as the brief asks for test runs. Neither file uses a browser, and each file's own log is saved on its own.
- **The review loop** (fixer and skeptics) was not run here; the main conversation runs it.
- **The git warnings** about line endings (LF to CRLF) are from git's settings. Nothing was committed or pushed.
- **I did not read or touch the Pexels repo** (`E:\Youtube Project\youtube-shorts-pipeline`).
- **The usage-limit check** in the Pexels repo's CLAUDE.md applies before the review loop, which the main conversation runs. I did not check `.claude/usage-latest.json`.

### 16.11 Files changed in this group

Modified (in `kit/`): `template/scenes/chameleon_legacy.js` (set L removed; the camera and lights only), `template/engine/timeline.js` (the `shared` object), `template/engine/core.js` (creates `shared`, passes it), `template/index.html` (two script tags, before `character_stage.js`), `storyboards/chameleon/storyboard.json` (two scene entries, first in the list), `tests/wavelength-track.test.cjs` (the 34.84 exemption removed), `tests/layer-stack.test.cjs` (the scene index: 4 becomes 6, and `scenes[5]` becomes `scenes[7]`), `tests/storyboard.test.cjs` (the two new files in the caption-rule list), `package.json` (the two new test files), `README.md`, `reports/stage2-report.md` (this section, and a pointer in 15.6).

New: `template/scenes/lattice.js`, `template/scenes/light_rays.js`, `schema/scenes/lattice.schema.json`, `schema/scenes/light_rays.schema.json`, `tests/lattice.test.cjs`, `tests/light-rays.test.cjs`.

Review round 1 changed also: `template/scenes/lattice.js` (glow colour moved into `LOOK`; a second lattice refused), `template/scenes/chameleon_legacy.js` (the message text of the missing-track check; the check is the same), `tests/lattice.test.cjs` (hex-aware literal scan, duplicate test), `tests/light-rays.test.cjs` (hex-aware literal scan; core.js order; timeline integration; shared-value failure; duplicate through the timeline), and `README.md` (the items in 16.12).

Not in git (ignored or generated): `kit/build/chameleon.html` (rebuilt), `kit/build/voice.mp3` (copied), and the regression outputs in `kit/render/stage2-groupH-*`.

Anchors: the times used in the two scenes are word anchors (16.4). The anchor offsets are stored with full precision (for example `-0.14`, and `0.2600000000000051`), because each one must resolve to exactly the legacy number.

### 16.12 Review round 1 fixes (the coordinator's list, fixed in full)

Each item is one sentence, with the check that shows it. Test outputs are in `kit/render/stage2-logs/groupH-fix1-*`.

1. **README storyboard row and track check.** The row now lists the real order (lattice, light_rays, character_stage, meter_gadget, prop_bust, interaction, layer_stack, character_pair), and the track paragraph says that lattice, light_rays and meter_gadget each check their track at build time. Checked by reading README line 47 and the track paragraph; no code test reads README.
2. **README tests row.** The tests row now names `lattice.test.cjs` and `light-rays.test.cjs`, and the test counts are 319 in 18 files (258 without a browser). Checked by `grep` of the count lines.
3. **Legacy message text.** The comment and the thrown message now say that only the physics tint in the lights reads the track (the check and the named error are the same); `tests/wavelength-track.test.cjs` matches the message's named-error part and passes (11 of 11, `groupH-fix1-test-wavelength-track.txt`).
4. **Hex literal.** The glow light's colour `0xffffff` moved into `LOOK.glowStartColour` with a reason (it is overwritten every frame); the literal scan in both test files now catches hexadecimal and exponent literals, and a test plants one of each to prove it (`literalsIn` in both files). Only that one hex literal was in either module (`grep` for `0x` and exponent forms: 1 in `lattice.js`, 0 in `light_rays.js`).
5. **Shared-value failure modes.**
   (a) A second `lattice` in the same list is refused before anything is made, with a named message ("a lattice scene is already listed before this one"); a test checks it directly and through the real timeline (lattice test 15 of 15; light-rays test, through `engine/timeline.js`, names `scenes[1]`). The chameleon storyboard has one lattice, so it is unchanged.
   (b) A new test in `light-rays.test.cjs` builds `lattice` then `light_rays` through the real `engine/timeline.js`, with `shared` created as `core.js` creates it; both groups show at 20 s and are hidden at 5 s. Another checks that `light_rays` alone fails with the named message. A third reads `engine/core.js` and checks that it creates `shared` once and passes it to the timeline (17 of 17, `groupH-fix1-test-light-rays.txt`).
   (c) The beam positions and the 64 photons are flagged in 16.9 as chameleon-specific internal look, with the reasons.
   (d) The camera-shake copy is documented in `README.md`, in the Camera section's bullet "Shake anchors written twice (camera group)", and in 16.9 and 16.10. (Renamed: the paragraph was called "Known duplicate for the camera group" when this item was written, and that title no longer exists in the README. The paragraph under the current title was found missing from the Camera section in a review round, so it was added there; a duplicate copy later in the scene types section was removed.)
6. **Process note.** Stated neutrally in 16.10: the first pass ran two test files in one shell call; this round ran each file in its own call.

Regression after review round 1 (free memory before each browser job: 4.11 GB, then 4.07 GB, both above 2 GB; tolerance 0, zero differing pixels):
- `--times 15.2,20,31,34.84,40.2,46`, both runs: main 6 of 6 PASS, tag-code 6 of 6 PASS. Log: `groupH-fix1-regress-times.txt`.
- Rebuilt page (`groupH-fix1-build.txt`; the template changed in `lattice.js` and `chameleon_legacy.js`), main run at `--times 20,31.5,40`: 3 of 3 PASS. Log: `groupH-fix1-regress-built-main.txt`.

Test results after review round 1 (each file on its own; logs in `kit/render/stage2-logs/`):

| File | Tests | Pass | Fail | Log |
|---|---|---|---|---|
| lattice | 15 | 15 | 0 | `groupH-fix1-test-lattice.txt` |
| light-rays | 17 | 17 | 0 | `groupH-fix1-test-light-rays.txt` |
| timeline | 15 | 15 | 0 | `groupH-fix1-test-timeline.txt` |
| storyboard (caption-text rule included) | 13 | 13 | 0 | `groupH-fix1-test-storyboard.txt` |
| wavelength-track | 11 | 11 | 0 | `groupH-fix1-test-wavelength-track.txt` |

The other 13 files were not changed in this round, and their first-pass logs (`groupH-test-*.txt`) stand. Totals: 319 tests in 18 files (258 without a browser, 61 with one).

## 17. Lights group: the lighting moved into the storyboard (`engine/lights.js`)

Status: built and checked. The pixel regression for this group is complete, and every run shows zero differing pixels (17.6). An earlier attempt was stopped when free memory fell to 1.77 GB (the stop line is 2 GB) during the chapter-tags test; that test has since finished, 10 of 10 passing. Nothing is committed and nothing is pushed. Review round 1 found 2 wrong comment numbers and 3 wording items; all were fixed (17.8).

### 17.1 What was built (plain language)
- **The lighting is a storyboard section.** `storyboards/chameleon/storyboard.json` has a top-level `lights` section (added before `scenes`, 33 lines; nothing else in the file changed). It holds the ten lighting moods (the old `SC` table), the physics tint on the `wavelength` track, the rivals' red flash, and the finale rim.
- **A new engine file.** `template/engine/lights.js` checks the section (`plan`), makes the three lights and adds them to the scene (`build`), and sets them each frame (`update(t, target)`). It is a plain script, like the other engine files, and loads after `colors.js` in `template/index.html`.
- **The legacy scene lost its lights code.** `template/scenes/chameleon_legacy.js` no longer has `SC`, `applyLights`, `sWL`, `tmpC`, `RED`, `wlColor`, the light objects, or the track check. It keeps the stars and the camera, and calls `lights.update(t, camT)` after the camera is placed. (Status after the camera group: the camera moved out, so the legacy file keeps only the stars; section 18.)
- **`core.js` builds the lights first.** `template/engine/core.js` builds them after the tracks are defined and before the legacy scene (own `try`, heading "Storyboard lights are invalid."), and passes them in as `env.lights`.
- **The checker runs the same check.** `tools/storyboard.cjs` calls `lights.plan`, and requires the section.
- **Schema:** `schema/storyboard-lights.schema.json` (the same object as `schema` in `engine/lights.js`; a test checks they match).

### 17.2 Choices I made (flagged)
1. **Moods are not named.** The brief mentioned named presets (`forest`, `lab`, ...). The reference page does not name its rows, so I did not invent names. The section is a list of keys in time order.
2. **`blend` (0.9 s) is a storyboard value**, not a literal, because another video could want a different ease length.
3. **The effects keep the old order** (moods, physics, rivals, finale), because each one mixes into what the step before left.
4. **The three effects are optional**, and each has its own window and fades. Each fade is a window `{from, to}`, so every edge is an anchor.
5. **Colours are text** (`#rrggbb`, `#rgb`, or a name from the colour table). A number is refused, as the schema says.
6. **`lights` is required** in the checker and on the page. A storyboard without it is refused, rather than drawn with no lights.
7. **Start-up values**: the lights are made with the reference's constructor values (ambient .5, key 2, rim 1.5, all times PI; key white, rim `#66aaff`). Every frame overwrites them before anything is drawn, so they never show. They are kept as the reference had them, in `LOOK.start`.

### 17.3 Anchors (counts)
- **Anchors in the section: 23** (10 moods, 6 physics, 6 rivals, 1 finale). **Word anchors: 22. Plain `{time}`: 1** (the first mood, `{"time": 0}`: no caption word starts or ends within 0.3 s of 0 s).
- **Distinct times: 18.** Each one was checked with the page's resolver and `Object.is`: each resolves to exactly the HEAD literal (the test "every anchor of the chameleon section resolves ... (Object.is)" passes).
- Each word anchor's offset is the exact difference (for example `-0.16000000000000014`), the same rule as in groups A to H.

### 17.4 Internal look (in `LOOK` in `engine/lights.js`; one line each)
- `intensityScale` = PI: every light intensity is multiplied by PI (the page's old look; the storyboard holds the value before it).
- `keyOffset` [3, 4, 6] and `rimOffset` [-4, 2.5, -4]: where the key and rim lights sit, relative to the camera's target. This is the chameleon's layout; see 17.7.
- `pointDistance` 0 and `pointDecay` 0: point lights with no reach limit and no falloff (the reference's constructor values).
- `start.ambient` .5, `start.key` 2, `start.rim` 1.5 (times PI); `start.ambientColour` and `start.keyColour` 0xffffff; `start.rimColour` 0x66aaff: the start-up values, overwritten every frame (see 17.2, point 7).
- `finaleMid` .5 and `finaleSwing` .5: the finale colour is .5 + .5 sin(...), which maps the sine (-1 to 1) onto the colour position (0 to 1).

**Completeness claim:** a test scans `engine/lights.js` (comments removed, `LOOK` and the schema removed) and finds only the numbers 0 and 1. A second test checks that each `LOOK` key is used in the code. The other numbers in the code are structural: 0 (a start index and a zero check), and 1 (the first mood's weight of 1, and `1 - fade`).

**Renderer settings (not in the lights module; in `engine/core.js`, the same as the reference page):** ACES filmic tone mapping; exposure .78; pixel ratio 1; the scene background and fog colour 0x0b1a14; fog from 24 to 70; camera 54 degrees, near 0.1, far 300. No shadow map, output colour space, or physically-correct-lights flag is set in either file (three.js defaults). A test checks that the settings are in both `core.js` and `render_test/index.html`, and that the three flags are absent from both pages and from the lights module.

### 17.5 Creation and draw order
- The three lights are added to the scene first, in this order: ambient, key, rim (as before). A test checks it.
- Per frame: the camera is placed, then `lights.update(t, camT)` runs, then the timeline's scenes are drawn. Same order as before.
- `lights.update` depends only on `t` and the target: a test runs it out of order and checks the same frame gives the same values.

### 17.6 Checks run (real output)
- **Frame-by-frame equality with the old lights code:** `tests/lights.test.cjs` compares the new lights with a copy of the HEAD lights code (the same real three.js) at 6,290 times: every 0.01 s from 0 to 61.1 s, plus every mood, ramp and window edge at 0, plus or minus 1e-9 and 0.001 s. **All equal (Object.is).** Output: `render/stage2-logs/group-lights-test-lights.txt`.
- **Node tests (each file run on its own; logs in `render/stage2-logs/group-lights-test-*.txt`):**

| File | Tests | Pass | Fail |
|---|---|---|---|
| lights (new) | 51 | 51 | 0 |
| wavelength-track (its track check moved to the lights; 12 tests now) | 12 | 12 | 0 |
| anchors | 33 | 33 | 0 |
| tracks | 27 | 27 | 0 |
| colors | 31 | 31 | 0 |
| timeline | 15 | 15 | 0 |
| prop-bust | 16 | 16 | 0 |
| meter-gadget | 15 | 15 | 0 |
| interaction | 15 | 15 | 0 |
| character-stage | 17 | 17 | 0 |
| layer-stack | 16 | 16 | 0 |
| character-pair | 18 | 18 | 0 |
| lattice | 15 | 15 | 0 |
| light-rays | 17 | 17 | 0 |
| storyboard (includes the Caption-text rule over every template file; `engine/lights.js` added to the list) | 13 | 13 | 0 |

- **Browser tests (each file run on its own; all pass):** build 20 of 20 (`group-lights-test-build.txt`); render 10 of 10 (`group-lights-test-render.txt`); regress 21 of 21 (`group-lights-test-regress.txt`); chapter-tags 10 of 10 (`group-lights-test-chapter-tags.txt`; the earlier "not finished" note is obsolete).
- **Pixel regression (zero differing pixels in every frame of every run, tolerance 0):**
  - Default timestamps: main 22 of 22; tag-code 73 of 73 (`group-lights-regress-default.txt`).
  - The 83 edge times in `render/stage2-logs/group-lights-times-edges.txt`: main 83 of 83; tag-code 83 of 83 (`group-lights-regress-edges.txt`).
  - Sweep every 0.5 s from 14.5 to 61 s (94 timestamps): main 94 of 94; tag-code 94 of 94 (`group-lights-regress-sweep.txt`).
  - Rebuilt single-file page, main run: 22 of 22 (`group-lights-regress-built-main.txt`).
- **Build:** `tools/build.cjs` rebuilt `build/chameleon.html` (1,707,161 bytes; `render/stage2-logs/group-lights-build.txt`).

### 17.7 Leftovers (for later groups, or stage 3)
- **The camera still has its own copies of times this group's storyboard also uses.** `placeCamera` had shake windows at 49.3 to 50.3 s (the same times as the rivals' flash) and 30.4 to 34 s (the lattice's shake, already noted in 16.9). If those windows changed in the storyboard, the camera shake would not follow. (Status after the camera group, section 18: the shake windows are in the storyboard's camera section. Some of their anchors are copies of the lattice's ramps and the rivals' fade starts, and a test checks those copies; see 18.2, point 7.)
- **The literal `61.1`** was in the camera (twice) and in `engine/core.js` (the frame clamp). It is not in the lights, and a test checks that. (Status after the camera group: it is one storyboard value, the last camera key, section 18.2 point 5; it is gone from `core.js`, which clamps to the camera's end.)
- **`keyOffset` and `rimOffset`** are the light placement for this layout. Stage 3 should decide whether a video needs its own key-light direction.
- **The moods have no names.** If a later video needs a name for a mood, add it as a field.

### 17.8 Not checked, or unsure
- **The 0.9 s blend** is now a storyboard number. The ramp is `seg(t, c.t, c.t + blend)`, which gives the same double as the old `c.t + .9`; the regression (17.6, zero differing pixels) is the real check of that.
- **Review round 1 fixes:** two comment numbers that were wrong (the reference table's line range, and the internal-look pointer in `engine/lights.js` now says section 17.4); three wording items (the track-check comments in `tests/wavelength-track.test.cjs` now say the lights group moved the check; the reference is named as commit 3c84fc8, the commit before this group, in `tests/lights.test.cjs`); and a message fix: a non-finite number (Infinity, -Infinity, NaN) is now shown as itself in the error, not as `null`, with a new test (`tests/lights.test.cjs` now has 51 tests).
- **The regression logs predate the message fix.** The fix changes only the text of two error messages in `engine/lights.js`, not any frame. The pixel regression was not rerun for it at the time (history; the final-code sweep of 9 November, section 21.8, ran after this fix).

### 17.9 Files changed in this group
Modified (in `kit/`): `storyboards/chameleon/storyboard.json` (the `lights` section, 33 lines), `template/scenes/chameleon_legacy.js` (lights code removed, `lights.update` called), `template/engine/core.js` (lights built before the legacy scene), `template/index.html` (one script tag), `tools/storyboard.cjs` (the lights check), `tests/schema-check.cjs` (the `exclusiveMinimum` keyword), `tests/storyboard.test.cjs` (`engine/lights.js` in the caption-rule list), `tests/wavelength-track.test.cjs` (the track check now tests the lights module), `package.json` (the new test file), `README.md`, `reports/stage2-report.md` (this section).
New: `template/engine/lights.js`, `schema/storyboard-lights.schema.json`, `tests/lights.test.cjs`, and the logs `render/stage2-logs/group-lights-*.txt` (git-ignored).

## 18. Camera group: the camera moved into the storyboard (`engine/camera.js`, raw mode)

Status: built and checked. Every pixel check passes with zero differing pixels (18.6). Nothing is committed and nothing is pushed. Named shots are not built (step 6).

### 18.1 What was built (plain language)
- **The camera is a storyboard section.** `storyboards/chameleon/storyboard.json` has a top-level `camera` section (50 lines, added before `scenes`; nothing else in the file changed). It holds the 32 camera keys (the old `ck(...)` list, each with its set name, position, target and ease), the two shake windows with their frequencies, and the finale orbit. The `view` framing (the picture drawn 1.14 times as tall, shifted by .14) is also there.
- **A new engine file.** `template/engine/camera.js` checks the section (`plan`), and `build` makes the per-frame placement (`update(t)` sets the camera and returns its look-at point; `shakeAt(t)` returns the shake alone, for the tests).
- **The legacy scene is stars only.** `template/scenes/chameleon_legacy.js` lost `ck`, `CAM`, `camAt`, `placeCamera`, the `OFF` table and the lights call. The stars still read the set P offset (`env.sets.P`). The scene has no per-frame work now.
- **`core.js` builds the camera first** (own `try`, message "Storyboard camera is invalid."), then draws each frame: the time is clamped to `camera.end`, the camera is placed, the lights are set from the camera's look-at point, and then the scenes are drawn. The literal `61.1` is gone from `core.js`.
- **The checker runs the same check.** `tools/storyboard.cjs` calls `camera.plan` with the words, the sets and `meta.duration`, and requires the section.
- **Schema:** `schema/storyboard-camera.schema.json` (the same object as `schema` in `engine/camera.js`; a test checks they match).

### 18.2 Choices I made (flagged)
1. **Raw mode only.** `mode` must be `"raw"`; any other value is refused with a message that names named shots as a later step. The field is there so step 6 can add modes without a format change.
2. **No per-key `fov`.** The handoff lists `fov?` in the key shape. The old code never sets a per-key field of view: the field of view is worked out each frame from the camera's speed (the "whoosh"). A per-key field would be a value that does nothing, so I left it out. Flagged for Jacob and step 6.
3. **Ease names are `"linear"` (default) and `"fly"`.** `"fly"` is the quintic curve the old code called `fly`. I did not reuse `"smooth"`, because in the tracks module `"smooth"` is a different (cubic) curve.
4. **The set offset is added to x only**, as the old `ck` did. y and z are as written.
5. **The 61.1 literal is one storyboard value.** It was the last camera key and the frame clamp in `core.js`. It is now the last key's time (`{"time": 61.1}`). The page clamps to `camera.end` (that key). `plan()` refuses a path whose last key is before `meta.duration` (61.03), so the clamp can never freeze the picture before the end of the video.
6. **The view framing is two numbers.** `1 + 0.14` is not exactly `1.14` in doubles (checked), so `height: 1.14` and `shift: 0.14` are stored separately; the page then reproduces `H * 1.14` and `H * .14` exactly.
7. **Some shake anchors reuse the lattice and lights anchors (see 18.3).** The camera's second shake window's `fade_in` and `fade_out` are verbatim copies of the lattice's `ramp_in` and `ramp_out` (30.4 to 31 s and 33.3 to 34 s). The first window's `fade_in.from` and `fade_out.from` are verbatim copies of the lights' rivals `fade_in.from` and `fade_out.from`. The first window's other two anchors are not copies: its fade in ends at `fight` start +.06 (49.5 s), where the rivals' fade in ends at `fight` end +.04 (49.6 s), and its fade out ends at `and` occurrence 3 end +.06 (50.5 s), where the rivals' fade out ends at `regulate` end +.04 (50.8 s). So the camera's first window runs 49.3 to 50.5 s, and the rivals' window runs 49.3 to 50.8 s. The copies are written twice in the storyboard (once in the lattice or lights section, once in the camera section). A test checks the lattice's ramps and the two rivals' starts are equal to the camera's copies. A strict single copy would need a reference syntax in the storyboard, which I did not add; **this is a point for Jacob to decide.**
8. **Shake frequencies are storyboard values** (55 across, 47 up and down). The up-and-down jitter is `cos`, as before; there is no phase number, because the old code has none.
9. **The finale orbit is a storyboard section** (`orbit`), because its start, radius window and angle are per-video camera shot values. The orbit is generic in the module; its numbers are the chameleon's finale.
10. **`camera` is required**, like `lights`: the checker and the page both refuse a storyboard without it.

### 18.3 Anchors (counts)
- **Keys: 32 anchors, 29 word and 3 plain `{time}`** (the first key at 0 s, the key at 29 s, and the last key at 61.1 s: no caption word is within 0.3 s with an exact resolution). Each word anchor was picked by the page's own resolver: the nearest word whose resolved time is `Object.is`-equal to the old literal, with the cleanest offset that works.
- **Shake: 8 word anchors.** The lattice's `ramp_in` and `ramp_out` (copied verbatim), the rivals' `fade_in.from` and `fade_out.from` (copied verbatim from the lights section), and two new word anchors for 49.5 s (`fight` start plus .06) and 50.5 s (`and` occurrence 3, end plus .06).
- **Orbit: 3 anchors, 2 word and 1 time.** The start (56 s) is the same anchor as the key at 56 s (`most`, end, offset 0). The radius window starts at 58 s (`What` occurrence 2, end, offset -.06) and ends at 61 s (`{"time": 61}`).
- **Total: 43 anchors, 39 word and 4 time.** Every one resolves with `Object.is` to the old literal (a test checks each).

### 18.4 Internal look (the numbers that stay in code)
**In `engine/camera.js`, the `LOOK` table** (one line each):
- `fovBase` 54: the field of view with no whoosh (the page's camera starts at the same 54 in `core.js`).
- `fovRange` 18: the whoosh adds up to 18 degrees.
- `fovSpeed` 70: the camera speed (units per second) at which the whoosh is full.
- `whooshStep` .03: the speed is measured between the camera's places .03 s before and after t.
- `whooshSpan` .06: the time between those two places, which the distance is divided by.
- `fly` [6, 15, 10]: the quintic ease, `u^3 * (u * (u * 6 - 15) + 10)`.

**Other numbers in `engine/camera.js`:** only 0, 1, 2 and 3, as counts, indices, bounds and `1 minus a value`.
**Completeness claim:** a test scans `engine/camera.js` with comments, the `LOOK` block and the schema removed. It finds only the LOOK values and 0, 1, 2 and 3. A second test checks that the module has no chapter text, no key time, position or shake value of the chameleon, and no `61.1`.

**Still in other files (not moved, listed for completeness):**
- `engine/core.js`: the camera's start field of view 54, near 0.1, far 300 (the reference renderer's settings; the camera overwrites the field of view each frame, so the 54 only shows before the first frame).
- `scenes/chameleon_legacy.js` (the stars, which stay in this file for a later group): 1200 stars; spread -15 and 45 (over set P); height from -18 across 22 in depth; the y spread 18 and the .5 centring; the seed offsets 500 and 900; size .14; opacity .7; alpha test .02; colour 0xa9bcd0; the hash function's seed use. These are the star field's look, not per-video content.

### 18.5 Creation and draw order
- `core.js` builds, in order: the tracks, the lights (own `try`), the camera (own `try`), then the stars, then the timeline's scenes, then the captions and tags. The camera adds no objects to the scene; it only sets the camera.
- Per frame: `t` is clamped to `camera.end`; `camera.update(t)` places the camera (position, look-at point, field of view, view offset, shake); `lights.update(t, target)` follows; then `timeline.update(t)` draws the scenes and the renderer draws. This is the same order as before (the camera and lights ran at the start of the old legacy update, before the timeline).
- **Pure function of t.** Its frame does not depend on frames drawn before it (a test runs the camera in two different orders and checks the same frame).

### 18.6 Checks run (real output)
- **Frame-by-frame equality with the old camera (`tests/camera.test.cjs`).** The old code (commit 1f05d7e, its `ck` list, `camAt` and `placeCamera`, copied as text) runs on the same real three.js as the new module. Compared at 2,061 times per picture size, at two sizes (1080 x 1920 and 540 x 960): every 1/30 s from 0 to 61.1 s, plus 61.1 itself, plus each key time, each shake window edge, the orbit's start and radius window, and the end, each at -.01, -1e-9, 0, +1e-9 and +.01 s. Compared with `Object.is`: camera position, look-at point, field of view, view offset and the shake value. **All equal.**
- **Node tests (each file run on its own; logs in `render/stage2-logs/group-camera-test-*.txt`):**

| File | Tests | Pass | Fail |
|---|---|---|---|
| camera (new) | 53 | 53 | 0 |
| lights (wiring tests updated, 2 of them) | 51 | 51 | 0 |
| wavelength-track (one search string updated) | 12 | 12 | 0 |
| storyboard (includes the Caption-text rule over every template file; `engine/camera.js` added to the list) | 13 | 13 | 0 |
| anchors | 33 | 33 | 0 |
| tracks | 27 | 27 | 0 |
| colors | 31 | 31 | 0 |
| timeline | 15 | 15 | 0 |
| prop-bust | 16 | 16 | 0 |
| meter-gadget | 15 | 15 | 0 |
| interaction | 15 | 15 | 0 |
| character-stage | 17 | 17 | 0 |
| layer-stack | 16 | 16 | 0 |
| character-pair | 18 | 18 | 0 |
| lattice | 15 | 15 | 0 |
| light-rays | 17 | 17 | 0 |

  Total: 363 node tests, 363 pass (the camera file went from 52 to 53 tests in round 1; the other rows are from the earlier run and those files did not change).
- **Round 1 (review fixes), this round's runs (logs in `render/stage2-logs/group-camera-fix-*.txt`):** camera 53 of 53 (`group-camera-fix-test-camera.txt`); storyboard 13 of 13 (`group-camera-fix-test-storyboard.txt`); lights 51 of 51 (`group-camera-fix-test-lights.txt`).
- **Round 1 pixel regression (default check, both runs, tolerance 0):** main 22 of 22 and tag-code 73 of 73, zero differing pixels, run from the `kit` folder with `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/group-camera-fix` (log: `group-camera-regress-default-fix.txt`). The sweep and edge logs above were not rerun (see 18.9).
- **Browser test files (each run on its own; all pass):** build 20 of 20 (`group-camera-test-build.txt`); render 10 of 10 (`group-camera-test-render.txt`); regress 21 of 21 (`group-camera-test-regress.txt`); chapter-tags 10 of 10 (`group-camera-test-chapter-tags.txt`).
- **Pixel regression (tolerance 0, zero differing pixels in every frame of every run):**
  - Default timestamps: main 22 of 22; tag-code 73 of 73 (`group-camera-regress-default.txt`).
  - Every 0.5 s across 0 to 61 s: main 123 of 123; tag-code 174 of 174 (the tag-code run adds 51 tag probes) (`group-camera-regress-sweep.txt`).
  - 75 edge times, 0.01 s either side of every camera key time and shake window edge (the negative ones dropped): main 75 of 75; tag-code 75 of 75 (`group-camera-regress-edges.txt`).
  - Rebuilt single-file page (`build/chameleon.html`, `tools/build.cjs`), main run: 22 of 22 (`group-camera-regress-built-main.txt`).
- **Memory:** free memory before each browser check was between 3.93 and 4.31 GB (the stop line is 2 GB), so every check ran.

### 18.7 Creation-order notes
- The camera's keys are resolved to seconds when the section is planned (the anchors are looked up once), so `update(t)` is only arithmetic.
- The camera's `end` is the page's frame clamp, read from the section rather than written in `core.js`.

### 18.8 Leftovers (for later groups, or stage 3)
- **The stars are still in the legacy scene file.** They are not yet a scene module (a later group).
- **Anchor numbers written twice** (the shake copies, and the orbit's start): the storyboard holds them twice. A test checks the shake copies (the lattice's ramps and the two rivals' starts) are equal. The orbit's start (the same anchor as the key at 56 s) is checked only by its resolved time, not as a copy. See 18.2, point 7.
- **No per-key field of view** (18.2, point 2). A storyboard cannot set the field of view directly; only the whoosh moves it.
- **The orbit is generic but the finale is the chameleon's.** A later video would name its own orbit values in its section.
- **The whoosh and the quintic curve** are the camera's look, in `LOOK`. A future video might want a different feel; if so, it becomes a storyboard value.
- **Named shots** (`establish`, `push_in`, `orbit`, `fly_to`, ...) and their calibration are step 6, not this group.
- **Known limitation (review item 5): a non-finite anchor time in a scene still prints as `null`.** `engine/anchors.js` writes the anchor with `JSON.stringify`, so a time such as `{"time": 1e400}` (which reads as Infinity) is shown as `null`. Real output from `anchors.resolve({time: Infinity}, [], 'scene "x"')`: `scene "x": anchor {"time":null}: "time" must be a number of 0 or more (seconds)`. The camera's anchors are checked in `engine/camera.js` first and name the value (`camera.keys[0].at: "time" is Infinity, which is not a finite number of seconds`). The scene anchors are not changed, because `anchors.js` is outside this group.

### 18.9 Not checked, or unsure
- **The review loop was not run here.** The main conversation runs the fixer and skeptic loop; this report is the fixer's result for it.
- **`npm test` as one command was not run.** Each test file was run on its own (as the stage 2 notes ask); the list in `package.json` contains the camera test.
- **The Caption-text rule is a text check** (see its limits in `kit/README.md`). The camera module was checked by the rule's test and by reading it.
- **The regression logs were made after the last code change.** File timestamps confirm it: the last edits before this review round were `template/engine/camera.js` (12:50:07) and `tests/camera.test.cjs` (12:58:46). All four regression logs (`group-camera-regress-*.txt`, 13:00 to 13:03) and the camera test log (12:59:00) were written after both. The per-file test logs from 12:50 to 12:53 were written before the 12:58 test edit; they cover other test files, which that edit did not change.
- **Round-1 fix (review item 5):** `engine/camera.js` now names an Infinity or NaN time or offset in an anchor itself (the anchor's error would print it as `null`). That is a code change, so the default regression was rerun (both runs, all frames pass, see 18.6). The sweep and edge regressions (`group-camera-regress-sweep.txt`, `group-camera-regress-edges.txt`) were not rerun; the fix changes only an error path, not any frame.
- **Round-1 comment-only edits** (no frame change): `engine/core.js` (the comment on the set positions now names the three readers: the camera, the stars, the timeline) and the README and this report's text.

### 18.10 Files changed in this group
Modified (in `kit/`): `storyboards/chameleon/storyboard.json` (the `camera` section, 50 lines), `template/engine/core.js` (camera built before the stars; `draw` clamps to `camera.end`, places the camera, sets the lights; the legacy call takes no camera), `template/index.html` (one script tag), `template/scenes/chameleon_legacy.js` (stars only), `tools/storyboard.cjs` (the camera check), `tests/storyboard.test.cjs` (`engine/camera.js` in the caption-rule list), `tests/lights.test.cjs` (two wiring tests now check the new wiring), `tests/wavelength-track.test.cjs` (one search string for the legacy call), `package.json` (the new test file), `README.md`, `reports/stage2-report.md` (this section).
New: `template/engine/camera.js`, `schema/storyboard-camera.schema.json`, `tests/camera.test.cjs`, and the logs `render/stage2-logs/group-camera-*.txt` and the regression folders `render/group-camera/` (both git-ignored).
Round 1 (review fixes) changed: `template/engine/camera.js` (an anchor's Infinity or NaN time or offset is named in the error), `template/engine/core.js` (one comment), `tests/camera.test.cjs` (one new test for that error), `README.md` (the sets sentence), `reports/stage2-report.md` (this section, and the status notes on the lines that described the old camera state). The notes now cover exactly these sections: 9.8, 10.1, 10.2, 10.9, 11.9, 12.8, 13.1, 13.9, 13.14, 14.1, 14.2, 14.9, 15.6, 16.1, 16.9, 16.10, 17.1 and 17.7. Those added in this round are 10.2, 10.9, 13.9, 13.14, 14.2, 14.9, 15.6 and 17.7; in 17.7 both bullets are covered. Sections 13.1, 14.1 and 16.1 got their notes in a later pass. The `README.md` paragraph "Shake anchors written twice (camera group)" was found missing from the Camera section in a review round, although that section refers to it; it was added there. A duplicate copy in the scene types section was removed later. New logs: `render/stage2-logs/group-camera-fix-*.txt` and `render/stage2-logs/group-camera-regress-default-fix.txt`; regression folder `render/group-camera-fix/`.

## 19. Schema gaps: every module's `plan()` refuses what its schema refuses

### 19.1 What was checked (plain language)
- Eight scene modules have a JSON schema: `prop_bust`, `meter_gadget`, `interaction`, `character_stage`, `layer_stack`, `lattice`, `light_rays`, `character_pair`. Three engine sections have one: `lights`, `camera`, `tracks`. Those eleven were all checked.
- `engine/timeline.js`, `engine/data.js`, `engine/chapters.js` and `engine/captions.js` have no JSON schema and no `plan()`, so there was nothing to check against. `data.js` checks a few storyboard fields by hand (presence and type). That was not changed.
- The battery is `schemaBattery(schema, valid, opts)` in `tests/schema-check.cjs`. It starts from each module's own schema and the chameleon's valid values, and makes one bad copy per change: a value replaced by a wrong type (text, number, `true`, `null`, a list, an object, NaN, Infinity, empty text), by a value just outside `minimum`, `maximum` or `exclusiveMinimum`, or by an enum or pattern miss; a required field removed; an unknown field added; a list cut below `minItems` or extended above `maxItems`; every place inside the value, recursively; and the other form of each `oneOf`. Each copy is checked with `check()`, and copies the schema accepts are dropped (not counted as bad).
- `batteryMisses(run, cases, mention)` runs `plan()` on each copy. A miss is a copy that `plan()` accepts, or whose error does not name the scene (or the section) and the field.
- The numbers below are from the battery run against the code before this group (`git HEAD`, extracted to a scratch folder) and against the code now, using the same checker.

### 19.2 Gaps found, per module (before and after)

| Module | Cases | Accepted before | Unclear message before | Accepted after | Unclear message after |
|---|---|---|---|---|---|
| `prop_bust` | 5108 | 5 | 0 | 0 | 0 |
| `meter_gadget` | 1902 | 1 | 0 | 0 | 0 |
| `interaction` | 5714 | 2 | 0 | 0 | 0 |
| `character_stage` | 5493 | 11 | 0 | 0 | 0 |
| `layer_stack` | 11326 | 0 | 27 | 0 | 0 |
| `lattice` | 2566 | 0 | 0 | 0 | 0 |
| `light_rays` | 3933 | 0 | 0 | 0 | 0 |
| `character_pair` | 12171 | 0 | 57 | 0 | 0 |
| `lights` | 7238 | 0 | 0 | 0 | 0 |
| `camera` | 15335 | 0 | 0 | 0 | 0 |
| `tracks` | 5087 | 0 | 52 | 0 | 0 |

What each number means, module by module:
- **`prop_bust`**: a numeric colour was accepted in all five colour fields (`can.color`, `can.x.color`, `flask.color`, `flask.x.color`, `atom.color`). Fixed: the colour field reads text only (see 19.3).
- **`meter_gadget`**: a numeric `radio` colour was accepted. Fixed in the same way.
- **`interaction`**: a numeric colour was accepted in `x.color` and `q.color`. Fixed.
- **`character_stage`**: a numeric colour was accepted in `hero.skin` and in each backdrop key's `color`. Fixed.
- **`layer_stack`**: no value was accepted. Its colour fields already refused numbers (13.14). But errors from the darkening keys' anchors said "darken, key 3: an anchor must be..." and did not name the field `at`. Fixed through `engine/tracks.js` (below).
- **`character_pair`**: no value was accepted. Its skin keys' anchor errors had the same unclear wording. Fixed by the same change.
- **`tracks`**: no value was accepted. Two wordings were unclear: an anchor error inside a key (now "key 1.at:"), and a bad `tail` that did not say which extra field was wrong (now it names the field, after the old text).
- **`lattice`, `light_rays`, `lights`, `camera`**: no gap found by the battery. `lights` already refuses numeric colours.

### 19.3 What was changed
- `template/engine/colors.js`: new `parseTextColor(x)`. A number is refused with the message "a colour must be written as text such as "#4faa4a" or "red", not as a number". Text goes to the same `parseColor` as before. `parseColor` itself is unchanged, so palettes still accept numbers.
- Wording follow-up (review round): `parseTextColor` used to say "not as a number" for every refused value, including null, true, lists, objects and undefined. It now says "not as a number (you gave the number N)" only for numbers, and for other values says what it was given ("you gave null", "you gave the boolean true", "you gave a list []", "you gave an object {}", "you gave undefined"). The opening words are unchanged, so the scene-module messages that embed it still match. The pins are in `tests/colors.test.cjs` (two new tests, 31 to 33 in that file). The same wording now applies to `template/scenes/light_rays.js` (its `in_colour` refusal, which uses the new `colors.describeKind`); `tests/light-rays.test.cjs` gained one test (19 to 20 tests) that covers a number, null, true, a list and an object. An `undefined` value counts as a missing field there, so it gets the "missing" message.
- `template/scenes/prop_bust.js`, `meter_gadget.js`, `interaction.js`, `character_stage.js`: the colour helper calls `parseTextColor` (one line each). `layer_stack.js`, `light_rays.js` and `character_pair.js` already refused numbers before `parseColor`, so they were left alone.
- `template/engine/tracks.js`: an anchor error inside a key is labelled "key N.at" (was "key N"). This is used by the tracks section and by the layer-stack and character-pair skin and darkening keys. The `tail` error now names the extra field after its usual text (the start of the message is unchanged, so the existing tests on it still match).
- `tests/schema-check.cjs`: the battery (`schemaBattery`, `batteryMisses`, `minimal`). `check()` itself is unchanged.
- Tests: each of the eleven test files gained a battery test, and each module with colours gained a numeric-colour test. The numeric-colour tests cover: `prop-bust` (5 fields), `meter-gadget` (radio), `interaction` (`x`, `q`), `character-stage` (skin, two backdrop keys), `layer-stack` (7 fields), `character-pair` (7 fields), `light-rays` (`in_colour`), `lights` (4 places). `tests/tracks.test.cjs` had one pinned message changed from "tracks.wave, key 1: anchor" to "tracks.wave, key 1.at: anchor" (the same error, now naming the field).
- `README.md`: the test counts (at the time of this change: 443 in twenty files; 382 without a browser, 61 with one; the current counts are 446, 385 and 61, see 19.8), the `schema-check.cjs` description, and a note on `parseTextColor` in the Colours section.
- This report: section 19, and the status notes in 13.14 and 14.11 (the numeric-colour item is closed).

### 19.4 Checks run (real output)
**Same chameleon plan.** `plan()` output for the chameleon storyboard was compared with `assert.deepStrictEqual` between the original code (`git archive HEAD kit`) and the current code: the eight scene modules, `lights`, `camera` and `tracks`. Output: "chameleon plan() identical (old vs new) for scenes: prop_bust, meter_gadget, interaction, character_stage, layer_stack, lattice, light_rays, character_pair + lights, camera, tracks".

**Node-only test files, each run on its own** (logs `render/stage2-logs/group-strict-<name>.txt`):

| File | Tests | Pass | Fail |
|---|---|---|---|
| anchors | 33 | 33 | 0 |
| colors | 31 | 31 | 0 |
| tracks | 28 | 28 | 0 |
| wavelength-track | 12 | 12 | 0 |
| timeline | 15 | 15 | 0 |
| prop-bust | 18 | 18 | 0 |
| meter-gadget | 17 | 17 | 0 |
| interaction | 17 | 17 | 0 |
| character-stage | 19 | 19 | 0 |
| layer-stack | 18 | 18 | 0 |
| character-pair | 20 | 20 | 0 |
| lattice | 16 | 16 | 0 |
| light-rays | 19 | 19 | 0 |
| lights | 53 | 53 | 0 |
| camera | 54 | 54 | 0 |
| storyboard | 21 | 21 | 0 |

Total: 382 tests, all passing. Two files failed in the first run and were fixed and rerun: `tracks` (the pinned message, see 19.3) and `lights` (the test used `^` in a regular expression, but Node matches it against "Error: ...", so the anchor could never match). Both reruns passed.

**Browser test files, each on its own:** `build` 20 of 20 (`group-strict-build.txt`), `render` 10 of 10 (`group-strict-render.txt`), `regress` 21 of 21 (`group-strict-regress-test.txt`), `chapter-tags` 10 of 10 (`group-strict-chapter-tags.txt`). Total 61 of 61.

**Default regress, both runs** (`node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out kit/render/group-strict-default-out`, log `group-strict-regress-default.txt`): "REGRESS PASS: 2 of 2 runs passed. main: PASS (22 of 22 frames passed), tag-code: PASS (73 of 73 frames passed)". Both runs: tolerance 0, max 0% pixels.

**Rebuilt page regress.** `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json` (log `group-strict-build-page.txt`, page written at 14:01), then `node tools/regress.cjs --cand build/chameleon.html --only main --out kit/render/group-strict-rebuilt-out2` (log `group-strict-regress-rebuilt.txt`): "REGRESS PASS: 1 of 1 runs passed. main: PASS (22 of 22 frames passed)", tolerance 0, max 0% pixels. Note: the first build attempt in this group ran without `--storyboard` and failed with a usage error, so no page was written. A regress run was made against the older `build/chameleon.html` at that point; it was discarded, and the build above was made and tested instead.

Free memory was checked before the browser checks: 4.3 GB, then 3.9 GB before the regress runs (both above the 2 GB limit).

### 19.5 Schema allows, `plan()` refuses (stricter; left as it is)
A check of values the schema accepts and `plan()` refuses (run on the chameleon params with one change each):
- A colour name the schema's pattern accepts but the table does not know, such as `"mauve"`: schema accepts, `plan()` refuses ("a colour must be "#rrggbb" or "#rgb" text ... or one of these names: black, white, red, ...").
- A window whose `from` equals its `to` (`44.5` and `44.5`): schema accepts, `plan()` refuses.
- A time anchor with a negative offset that resolves below 0 (`{"time": 0.2, "offset": -1}`): schema accepts, `plan()` refuses.
- An interaction icon with `pop_to` and no `on`: schema accepts, `plan()` refuses ("needs "on"").
These are rules the storyboard needs, so they stay. The schemas do not state them.

### 19.6 Schema cannot check, and `plan()` cannot check either (leftovers)
- **Track names.** `meter_gadget`, `light_rays` and `lattice` name a number track in their params. `plan()` only checks that the name is text. A made-up name (`"nosuchtrack"`) is accepted by `plan()` (run: "meter_gadget track name not defined: schema accepts, plan accepts"). The build step then refuses it ("no number track named ... is defined"). The plan has no track list to check against. `lights` checks its physics track the same way at build time.
- **Scene order and shared objects.** A lattice must be listed before light_rays, meter_gadget before prop_bust, and only one lattice is allowed. These are checked at build time, not by `plan()`.
- **Combinations.** The battery changes one value at a time. Two bad values in one scene are refused at the first problem, and that first problem is named; the second is not tested.
- **Other valid samples.** The battery starts from the chameleon's values. Another storyboard could reach a schema case that is not in this battery, though every schema keyword is covered.

### 19.7 Not checked, or unsure
- "Default regress both runs" was read as the default regress command (which runs its two runs, `main` and `tag-code`), and the rebuilt-page regress as the second check named in the brief. No other reading was tried.
- The four data-level modules (timeline, data, chapters, captions) have no schema, so they are not in the battery (19.1).
- The battery's test logs print only pass or fail. The "dropped" count (copies the schema accepts, so they are valid values and are not bad cases) was printed by a scratch runner outside the kit, not by the tests. It ranges from 8 (meter_gadget) to 58 (interaction).
- The unclear-message count checks that the error names the scene (or section) and the field (or the list item by its number). It does not check that the wording is ideal. A few messages say "must be a number" without naming a further sub-field; they name the field in the path.

### 19.8 Current counts, a full-suite warning, and accepted wording limits
- Current counts (README, "Run the tests"): 446 tests in twenty files; 385 without a browser (sixteen files), 61 with one (build, chapter-tags, regress, render). The 443 and 382 figures in 19.3 and 19.4 are the counts at those times (19.4 records the total of its run); they are historical and were left as they were.
- Full-suite warning: `npm test` starts all four browser files at once. On this machine one such run gave 445 tests, 16 failing (429 passing). Each of the four browser files run on its own passes: build 20 of 20, render 10 of 10, chapter-tags 10 of 10, regress 21 of 21 (logs `kit\render\stage2-logs\group-strict-final-build.txt`, `group-strict-final-render.txt`, `group-strict-final-chapter-tags.txt`, `group-strict-final-regress-test.txt`). 
  - Cause of the 16 failures: NOT PROVEN. The evidence is only that each browser file passes when run alone and that one full run had 16 failing. `node --test` can run test files concurrently, up to a limit, so running all four browser files in one command may be the cause, but this has not been tested. The failing test names were not captured, and that run has no saved log.
  - The 445 total in that run differs from the current 446 because the run happened before the light-rays test was added (445 = 446 - 1 new light-rays test; light-rays went from 19 to 20 tests after that run).
  - Recommendation: run the four browser files one at a time (each in its own command, saving its log), not all in one `npm test` run.
- Accepted wording limits in the reviewer's colour and light-rays messages (known, not changed):
  - A list that holds a BigInt is shown without its brackets, because the value is shown as text (for example `a list 1,2`).
  - A Date is shown as an object with its ISO text in the message; an invalid Date is shown as `an object null`.
  - Echoed values have no length cap, so a very long text or list makes a long message.
  - A circular object, or an object whose `toJSON` throws, is shown as `[object Object]`.
  - A Proxy whose traps throw would raise a raw error. This cannot come from JSON input, so it is accepted.

## 20. Storyboard validator: `tools/validate.cjs`, its schema, and broken fixtures

### 20.1 What was built (plain language)
- `node tools/validate.cjs <storyboard.json>` checks a storyboard and prints every problem it finds in one run. Each problem is one line: `PATH: what is wrong and what is allowed`. Exit 0 = valid (one OK line), exit 1 = not valid, exit 2 = usage error.
- Paths follow one rule everywhere: dots for fields, `[n]` for list items counted from 0 (for example `scenes[3].params.can.color`, `camera.keys[5].at`, `tracks.wavelength.keys[3].at`). The file as a whole is `(whole file)`.
- The checks are the page's own code, not copies: each scene module's `plan()`, `engine/tracks.js`, `engine/lights.js`, `engine/camera.js`, and a new `timeline.planList()` (the scene-entry checks that `build()` already made, now collecting every problem instead of stopping at the first). `tools/storyboard.cjs` runs the same checks, and `loadStoryboard` (used by build, render and regress) now runs the validator too, so those tools refuse the same files. Their code was not edited.
- `kit/schema/storyboard.schema.json` is generated by `tools/make-storyboard-schema.cjs` from the module and engine `schema` objects. The test suite checks that the file equals the generator's output.

### 20.2 Choices I made (flagged)
- **Validator-only rules (stricter than the page).** The page accepts these; the validator refuses them, as kit/README.md asks or as the task asks: an empty `scenes` list; `meter_gadget` listed after `prop_bust` (the README says it must come first; the page draws the lid with a different material instead of refusing); unknown fields in the top level, `meta`, `captions`, `words`, `chapters` and `sets` (the page ignores them silently). **Jacob or the main conversation should decide whether these stay.**
- **Page change, behaviour for valid input unchanged.** `engine/timeline.js` `build()` now calls a new `planList()` that checks every scene entry and collects every problem; `build()` throws the first one, with the same message text as before (the existing timeline tests pin the text and pass). `planList()` takes an optional `types` list, so the validator checks types without registering anything on the page's timeline (a test pins this).
- **Non-finite numbers.** `tools/storyboard.cjs` printed `Infinity` as `null`; it now prints `Infinity` (message text only, for invalid input).
- **Handoff rules not implemented (conflict with the chameleon storyboard).** Stage 2 handoff section 02 proposed: scenes may overlap only with `"overlap": true`; no scene shorter than 1 s or longer than 20 s; every second covered. The chameleon storyboard has overlapping scenes with no `overlap` field, and `character_stage` and `interaction` each run 0 to 62 s. The page refuses unknown scene fields, so the flag cannot be added without a page change. These rules were not implemented. See 20.6.
- **Camera with a bad duration.** The storyboard checker runs the camera only when the duration is right. The validator also runs the camera's own plan without the end check when the duration is bad, so a camera error is not hidden by an unrelated duration error.
- **Chameleon storyboard unchanged** (`git status`: not modified). No schema gap forced a change.

### 20.3 Checks run (real output)
- `node tools/validate.cjs storyboards/chameleon/storyboard.json`: `OK: storyboards/chameleon/storyboard.json is valid (8 scenes, 165 words, 61.03 s, 32 camera keys).` exit 0.
- Node-only test files, each run on its own (logs `render/stage2-logs/group-validate-node-<name>.txt`):

| File | Tests | Pass | Fail |
|---|---|---|---|
| anchors | 33 | 33 | 0 |
| colors | 33 | 33 | 0 |
| tracks | 28 | 28 | 0 |
| wavelength-track | 12 | 12 | 0 |
| timeline | 15 | 15 | 0 |
| prop-bust | 18 | 18 | 0 |
| meter-gadget | 17 | 17 | 0 |
| interaction | 17 | 17 | 0 |
| character-stage | 19 | 19 | 0 |
| layer-stack | 18 | 18 | 0 |
| character-pair | 20 | 20 | 0 |
| storyboard | 21 | 21 | 0 |
| lattice | 16 | 16 | 0 |
| light-rays | 20 | 20 | 0 |
| lights | 53 | 53 | 0 |
| camera | 54 | 54 | 0 |
| validate (new) | 87 | 87 | 0 |

Total without a browser: 481, all passing (figures after the review round, see 20.9). Two earlier failures were mine and were fixed before this run: the validator registering scene types on the page's timeline (which broke two other test files), and a wrong expected fragment in one fixture.

- Browser test files, each on its own, foreground (free memory 4.4 GB before the first and 4.2 GB before the regress runs): build 20 of 20 (10.0 s, `group-validate-browser-build-test.txt`); render 10 of 10 (30.9 s, `group-validate-browser-render-test.txt`); regress 21 of 21 (154.0 s, `group-validate-browser-regress-test.txt`); chapter-tags 10 of 10 (327.3 s, `group-validate-browser-chapter-tags-test.txt`). Total 61 of 61.
- `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json`: `built ...kit\build\chameleon.html (1736006 characters)`, exit 0 (`group-validate-build.txt`).
- Default regress, both runs (`node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/validate-regress-default-20261106-145958`): `REGRESS PASS: 2 of 2 runs passed. main: PASS (22 of 22 frames passed), tag-code: PASS (73 of 73 frames passed)`, tolerance 0 (`group-validate-regress-default.txt`).
- Rebuilt page regress (`node tools/regress.cjs --cand build/chameleon.html --only main --out render/validate-regress-rebuilt-20261106-150043`): `REGRESS PASS: 1 of 1 runs passed. main: PASS (22 of 22 frames passed)` (`group-validate-regress-rebuilt.txt`).
- The browser files were run one at a time, not through `npm test` (see section 19.8, the concurrency warning).

### 20.4 Fixture table (`tests/fixtures/broken-storyboards/`)
Each `NN-*.patch.json` is a patch on the chameleon storyboard; `19-bad-json.txt` is a raw file. `expected.json` holds the exit code, path and message fragment. Every fixture's real output was read and checked (plain English, names the path, says what is allowed).

| # | Fixture | Expected path | What the message says (fragment) |
|---|---|---|---|
| 00 | control (no change) | - | OK line, exit 0 |
| 01 | unknown scene type | `scenes[2].type` | unknown scene type "hologram" (known: ... lists the 8 types) |
| 02 | numeric colour | `scenes[4].params.can.color` | a colour must be written as text |
| 03 | word anchor not in captions | `camera.keys[5].at` | no caption word matches "unicorn" |
| 04 | word anchor occ too high | `tracks.wavelength.keys[3].at` | occurrence 99 is out of range |
| 05 | unknown set | `scenes[1].set` | you gave "Q" |
| 06 | unknown track name | `scenes[3].params.track` | no number track named "wavelngth" is defined; lists the defined tracks |
| 07 | camera last key before duration | `camera.keys[31].at` | the last key is at 60.5 s, before the end (61.03 s) |
| 08 | duplicate lattice | `scenes[8].type` | a second "lattice" scene |
| 09 | light_rays before lattice | `scenes[0].type` | needs a "lattice" scene listed before it |
| 10 | prop_bust before meter_gadget | `scenes[3].type` | "prop_bust" is listed before "meter_gadget" |
| 11 | missing camera section | `camera` | missing (the scene needs a "camera" section ...) |
| 12 | duration as text | `meta.duration` | wrong value "61.03" (expected a number above 0) |
| 13 | negative number | `captions.gap_em` | wrong value -0.5 (expected a number of 0 or more) |
| 14 | non-finite number (1e999) | `captions.active_scale` | wrong value Infinity |
| 15 | extra field in meta | `meta.music` | unknown field "music" (allowed: ...) |
| 16 | extra field in a scene | `scenes[0].colour` | unknown field "colour" (allowed: ...) |
| 17 | window from after to | `scenes[5].window.from` | window.from (20 s) must be before window.to (10 s) |
| 18 | empty scenes list | `scenes` | the list is empty |
| 19 | bad JSON (missing colon) | `(whole file)` | line 3, column 10: not valid JSON (Expected ':' ...) |

Also tested: one combined file with four independent problems (fixtures 01, 03, 06, 12) gives exactly four problem lines, in order, with no follow-on noise.

### 20.5 What the tests check (`tests/validate.test.cjs`, 87 tests)
- Every fixture: exit code, path and message fragment, through the CLI.
- No stack trace or raw error in any output; errors go to stderr.
- Every error line has a path in the documented form; every problem in-process has a path and a message.
- The chameleon storyboard passes the CLI, the storyboard checker, `checkStoryboard`, the scene-list check and the loader.
- The page's rules (light_rays before lattice, second lattice) are refused by the real `lattice` and `light_rays` modules through `timeline.build`, with the same meaning as the validator.
- `planList` and `build` report the same first problem.
- Checking a file registers nothing on the timeline.
- The loader (used by build, render and regress) refuses a broken file with the validator's message.
- Usage errors exit 2; the generated schema equals the generator's output and accepts the chameleon storyboard; the validator's scene types equal the scene files the page loads.

### 20.6 What it cannot check, and leftovers
- **Not implemented, from the handoff:** the overlap rule (needs an `overlap` flag the page refuses; the chameleon has overlapping scenes with no flag), the 1 s minimum and 20 s maximum scene lengths (the chameleon's `character_stage` is 62 s), and coverage of every second by some scene. Each conflicts with the chameleon storyboard as it stands. Jacob should decide whether to change the storyboard or drop the rules.
- **One problem per section, sometimes.** A scene's params and the camera's keys report only their first bad value; a second bad value in the same section appears after the first is fixed. Anchors inside one track key are reported one at a time.
- **Build-time checks copied, not called.** The track-name checks (`lattice`, `light_rays`, `meter_gadget`, `lights.physics`) and the lattice and light_rays order checks are written in the validator with the page's wording; the page's build makes the same checks. Two of them are tested against the real module code.
- **Picture and audio are not checked.** Whether the voice file exists is checked by the render, not here. Whether a shot or colour looks right is not checked at all.
- **Scene windows** are not checked against the video length (the page shows nothing outside its window).
- **Schema battery for the new schema** was not run (the per-module batteries from section 19 still cover the module schemas).

### 20.7 Not checked, or unsure
- `npm test` was not run as one command (the browser files are run one at a time, as before). The new file is in the `test` line of `package.json`.
- The fixtures are patches, not full copies (the task allowed either); to see one broken file as text, run the patch by hand.
- I did not check how the page shows a validator-only refusal (the page does not run the validator).

### 20.8 Files changed in this group
- Changed: `kit/template/engine/timeline.js` (`planList`, `build` uses it), `kit/tools/storyboard.cjs` (non-finite wording; the loader runs the validator), `kit/package.json` (test list), `kit/README.md` (new section "Checking a storyboard"; test counts; two cross-references), this report (section 20).
- New: `kit/tools/validate.cjs`, `kit/tools/make-storyboard-schema.cjs`, `kit/tools/scene-modules.cjs`, `kit/schema/storyboard.schema.json`, `kit/tests/validate.test.cjs`, `kit/tests/fixtures/broken-storyboards/` (21 files: `00-control-valid.patch.json` (the valid control), `01-` to `18-` (18 broken patches), `19-bad-json.txt` (the 19th broken storyboard, raw text), and `expected.json`).
- Not changed: `tools/build.cjs`, `tools/render.cjs`, `tools/regress.cjs` (they inherit the checks through the loader), the chameleon storyboard, `render_test\`, the Pexels repo.
- Logs: `kit/render/stage2-logs/group-validate-*.txt`.
- Not committed or pushed.

### 20.9 Review round (the coordinator's list, fixed in full)
1. **Directory or unreadable file crashed with a stack trace.** `node tools/validate.cjs <folder>` gave a raw EISDIR error and exit 1. Now the read is guarded: a folder or an unreadable file prints `Cannot read the storyboard file <path> (<code>). Give the path of a file (not a folder) ...` with the usage line, and exits 2. Tests: a real folder (`tools\`, EISDIR, exit 2, no stack), and an unreadable file (the read is mocked to throw EACCES, because Windows has no chmod for this; exit 2, message, no stack).
2. **A non-positive duration and an empty word list multiplied the problems.** `tools/storyboard.cjs`: a duration that is not a number above 0 is reported once and then ignored by the word-time check (it was compared with every word, giving one line per word). The word-anchor checks in tracks, lights and camera now need a non-empty word list. Valid inputs are unchanged. Tests: `duration -5` gives exactly one problem (`meta.duration`), and `words []` gives exactly one problem (`words`), both in `storyboard.test.cjs` (tools level, "not checked" notes excluded) and in `validate.test.cjs` (validator level, exact list of paths).
3. **A scene with no type said "unknown scene type undefined".** `engine/timeline.js` `planList` now says `scene "?" (scenes[N]): missing "type" (every scene needs a "type" text; the scene types the page knows are: ...)`. The validator prints the same text at `scenes[N].type`. The unknown-type message is unchanged for a type that is given. Tests: `timeline.test.cjs` (page text) and `validate.test.cjs` (validator text, and no "undefined" anywhere).
4. **Fixture count wording.** The folder holds 21 files: `00-control-valid.patch.json` (the control), `01-` to `18-` (18 broken patches), `19-bad-json.txt` (the 19th broken storyboard), and `expected.json`. So there are 19 broken storyboards and one control. The README and this section now say the same. No fixture file was changed.

Found while fixing item 2: an edit briefly left a syntax error in `storyboard.cjs` (a `const` between an `if` and its `else`). It was caught by the first test run, fixed, and all tests were re-run.

Node-only files, each alone, after the review round (logs `render/stage2-logs/group-validate-fix-node-<name>.txt`): validate 42/42 (was 37), storyboard 15/15 (was 13), timeline 15/15 (was 14), and unchanged: anchors 33, colors 33, tracks 28, wavelength-track 12, prop-bust 18, meter-gadget 17, interaction 17, character-stage 19, layer-stack 18, character-pair 20, lattice 16, light-rays 20, lights 53, camera 54, all passing. Total 430 of 430.

Browser files, each alone, foreground, free memory 3.8 to 4.0 GB before each: build.cjs exit 0 (`group-validate-fix-build.txt`), build 20/20 (`group-validate-fix-browser-build-test.txt`), render 10/10 (`...-render-test.txt`), regress 21/21 (`...-regress-test.txt`), chapter-tags 10/10 (`...-chapter-tags-test.txt`, 327 s). Default regress, both runs (`node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/validate-fix-regress-default-20261106-151925`): `REGRESS PASS: 2 of 2 runs passed. main: PASS (22 of 22 frames), tag-code: PASS (73 of 73 frames)` (`group-validate-fix-regress-default.txt`). The rebuilt-page regress of 20.3 was not repeated in this round (the page was rebuilt with build.cjs, and build.test passed).

Files changed in this round: `kit/tools/storyboard.cjs`, `kit/tools/validate.cjs`, `kit/template/engine/timeline.js`, `kit/tests/validate.test.cjs`, `kit/tests/storyboard.test.cjs`, `kit/tests/timeline.test.cjs`, `kit/README.md` (test counts 491 total, 430 without a browser, 21 files; fixture wording), and this report. Not committed or pushed.
### 20.10 Review round 2 (the coordinator's list, fixed in full)
1. **A bad word entry caused a cascade, and a null word a raw JavaScript error.** Six cases from the review, real outputs before the fix: `words[47].text = -1` gave 4 lines (3 of them "time ... is not after the key before it" from the tracks, lights and camera anchors); `words[9].start = -1` repeated the value problem as an "earlier than the previous word" line and gave 2 anchor "before 0" lines; `words[21].end = -1` gave 4 lines; `words[31].start = 9999` gave 5 lines; `words[3] = null` gave the real line plus three raw `Cannot read properties of null (reading 'text')` lines (from the anchor code, which the tracks, lights and camera checks called on a null word); a word missing `start` added a camera "has no usable time" line. The fix, in `tools/storyboard.cjs` (words loop, and the three anchor checks):
   - each word field is checked once, and a field already reported is not compared again with the others (a negative start gives only its own line; an end before start is checked only when the start is in range);
   - a start after the end of the video, or out of order, is not used as the "previous" word, so one bad time does not make every later word look out of order;
   - when any word entry has a problem, the anchor checks (tracks, lights, camera) are skipped, and ONE note says so: `anchor-based checks: not checked, because some entries in "words" have problems (see the words problems above); ...`. The note is filtered out of the problem list, like the other "not checked" notes. Empty or non-list words keep their old notes, which existing tests pin.
   - the validator (`tools/validate.cjs`) also has a last-resort safety net around the storyboard checks: if one ever throws, the file is reported at `(whole file)` with a plain message that names the bug, instead of a raw error.
   Valid inputs are unchanged (the same checks run when every word is valid).
   Exact-count tests, one per case, both at the checker level (`tests/storyboard.test.cjs`, 6 cases: exactly one problem and one note) and at the validator level (`tests/validate.test.cjs`, 6 cases: exactly one problem, path and message exact, no raw text). A CLI test checks that the same word prints one problem line, and that the note is not printed among the problems.
   Fuzz test (`tests/validate.test.cjs`): 448 bad word entries (one field replaced by 15 values, a field missing, a whole word replaced by 15 values, an extra field; at 7 word positions: 0, 3, 9, 21, 31, 47 and the last word). Checked: the checker never throws, no message contains a raw JavaScript error text (`Cannot read`, `TypeError`, `is not a function`, `is not iterable`, `(reading`, `Invalid array length`), and every validator problem has a path in the documented form.
2. **Empty path.** `node tools/validate.cjs ""` said "Storyboard file not found: <current folder>". It now prints `An empty path is not a storyboard file. Give the path of a storyboard file.` with the usage line and exits 2. Tests: the function (`main([''])`) and the command line (`runCli('')`). The README's exit-2 description now lists every case: no file, more than one file, a file that does not exist, an empty path, a folder, or a file the system will not read.
3. **Byte order mark.** Checked every changed and new file under `kit`: only `kit/reports/stage2-report.md` had a BOM (added by my PowerShell writes in the first round). The committed version (`git show HEAD:...`) has none. The BOM was removed from the working copy (first bytes now `# S`, the same as HEAD); the content is otherwise unchanged. No other changed file has a BOM.

Counts after round 2 (each file run alone; logs `render/stage2-logs/group-validate-fix2-node-<name>.txt`): validate 51/51 (was 42), storyboard 21/21 (was 15), timeline 15/15, tracks 28, lights 53, camera 54, anchors 33, colors 33, wavelength-track 12, prop-bust 18, meter-gadget 17, interaction 17, character-stage 19, layer-stack 18, character-pair 20, lattice 16, light-rays 20, all passing. Total 445 of 445 without a browser.

Browser files, each alone, foreground, free memory 3.8 to 3.9 GB before each: `build.cjs` exit 0 (`group-validate-fix2-build.txt`); build 20/20 (`group-validate-fix2-browser-build-test.txt`); render 10/10 (`...-render-test.txt`); regress 21/21 (`...-regress-test.txt`); chapter-tags 10/10 (`...-chapter-tags-test.txt`, about 5 minutes). Default regress, both runs (`node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/validate-fix2-regress-default-20261106-153725`, log `group-validate-fix2-regress-default.txt`): `REGRESS PASS: 2 of 2 runs passed. main: PASS (22 of 22 frames passed), tag-code: PASS (73 of 73 frames passed)`.

Files changed in round 2: `kit/tools/storyboard.cjs`, `kit/tools/validate.cjs`, `kit/tests/storyboard.test.cjs`, `kit/tests/validate.test.cjs`, `kit/README.md` (test counts 506 total, 445 without a browser; empty-path and exit-2 wording; a "Bad word entries" paragraph), `kit/reports/stage2-report.md` (BOM removed; section 20 counts; this record). Not committed or pushed.
### 20.11 Review round 3 (the coordinator's list, fixed in full)
1. **A bad caption word hid unrelated errors.** Before: with `words[2] = null`, the validator skipped the tracks, lights, camera and scene checks as a whole, so `lights.blend = -5`, `camera.mode = 'zzz'` and a bad track key value were not reported. The note that said so was also filtered out, so the CLI never printed it. Now (`tools/validate.cjs`, `checkStoryboardFull`):
   - every check that does not need word times runs. The other sections are checked on the words with each bad entry replaced by a placeholder (an em dash, which no word anchor can match, with the start time of the word before it, so the order is kept). Valid words are used unchanged, so a valid storyboard is checked exactly as before;
   - a result that depends on a word time (an anchor that does not match, a key or window out of order, the camera's last key) is not trusted: it is listed under **Not checked**, not reported as a problem. The match is by message (`WORD_TIME_MESSAGE`), which is conservative: a plain-number window with "must be before" is also listed there when words are broken;
   - the CLI prints, after the problem list, a `Not checked (...)` section: one line per skipped or untrusted check, with its path and the reason. The lines are NOT counted in `N problem(s)`, and the exit code stays 1. The first line is always `words`, which says the word anchors were resolved with the bad entries replaced.
   Exact output, `words[2] = null`, `lights.blend = -5`, `camera.mode = 'zzz'`, `tracks.wavelength.keys[0].v = 'q'` (`node tools/validate.cjs <file>`, exit 1):
   ```
   <file> has 4 problem(s). Each line is PATH: what is wrong and what is allowed.
     - words[2]: wrong value null (expected an object with text, start and end)
     - tracks.wavelength.keys[0].v: "v" must be a number (you gave "q")
     - lights.blend: must be a number above 0 (you gave -5)
     - camera.mode: only "raw" is supported (you gave "zzz"); named camera shots come in a later step

   Not checked (these were skipped or not trusted because of the problems above. They are not counted as problems. Fix the problems and run again to check them):
     - words: the word anchors were resolved with the bad caption entries replaced by placeholders, ...
     - scenes[2].params.backdrop.keys[2].at: depends on word times, ... Checks after this one in the same section were not run.
     - scenes[3].params.glow_shrink.to: ...
     - scenes[7].params.first.skin.keys[0].at: ...
   ```
   Tests in `tests/validate.test.cjs`: this exact case gives 4 problem lines and the Not checked section (the four paths are checked); `words[2] = null` with `meta.duration = 'x'` and `chapters = []` gives exactly 3 problem lines (`words[2]`, `meta.duration`, `chapters`). The pin from round 2 ("the note is not printed") is replaced by the new behaviour: one word problem, then a Not checked section that is not counted.
   The storyboard checker (`tools/storyboard.cjs`) is unchanged in this round. Its own word-time note remains for code that calls it directly; the CLI and the loader use the validator's list.
2. **`[object Object]` in a track value.** `engine/tracks.js` wrote the value with `String(k.v)`. Now a number is written as before (so `NaN` and `Infinity` pins are unchanged), text in JSON quotes, a list as `a list [...]`, and an object as `an object {...}`, with the same wording as `engine/colors.js` `describeKind`. A key-level message that names a field ('"v" must be a number') now gives the field in the path: `tracks.wavelength.keys[0].v`. Tests: `{}` gives `"v" must be a number (you gave an object {})`, and `'q'` gives `(you gave "q")`.
   **Status (added later, strict-mode group):** the list and object wording in this item is out of date. A list is now written as its JSON, so a list value gives `"v" must be a number (you gave [1])`, and an object gives `{}`. The change is described in section 22.15.

Counts after round 3 (each file run alone; logs `render/stage2-logs/group-validate-fix3-node-<name>.txt`): validate 54/54, storyboard 21/21, timeline 15/15, tracks 28, lights 53, camera 54, anchors 33, colors 33, wavelength-track 12, prop-bust 18, meter-gadget 17, interaction 17, character-stage 19, layer-stack 18, character-pair 20, lattice 16, light-rays 20, all passing. Total 448 of 448 without a browser.

Browser files, each alone, foreground, free memory 3.85 to 4.0 GB before each: `build.cjs` exit 0 (`group-validate-fix3-build.txt`); build 20/20; render 10/10; regress 21/21; chapter-tags 10/10 (about 5 minutes). Default regress, both runs (`node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/validate-fix3-regress-default-20261106-160033`): `REGRESS PASS: 2 of 2 runs passed. main: PASS (22 of 22 frames passed), tag-code: PASS (73 of 73 frames passed)`. Rebuilt page (`node tools/build.cjs ...`, then `node tools/regress.cjs --cand build/chameleon.html --only main --out render/validate-fix3-regress-rebuilt-20261106-160117`): `REGRESS PASS: 1 of 1 runs passed. main: PASS (22 of 22 frames passed)`.

Files changed in round 3: `kit/tools/validate.cjs` (rewritten flow: `checkStoryboardFull`, `sanitisedWords`, `checkScenes` returns problems and not-checked, the Not checked section in the CLI, key-field paths); `kit/template/engine/tracks.js` (`describeValue`, the `v` message; this is page code, so the browser runs above were repeated); `kit/tests/validate.test.cjs` (pin replaced; four new tests; `problemLines` stops at the Not checked section); `kit/README.md` (Bad word entries, Not checked, exit 1 wording, counts 509 total and 448 without a browser); `kit/reports/stage2-report.md` (counts; this record). Not committed or pushed.
### 20.12 Review round 4 (the coordinator's list, fixed in full)
1. **A bad word hid later errors in the same section.** A word anchor that did not resolve made the section's plan stop at that anchor, so later independent errors in the same section (camera keys, camera shake and orbit, lights moods) were dropped with only a vague note. Now (`tools/validate.cjs`, `neutraliseAnchors`): when the words are broken, each word anchor under tracks, lights, camera and scenes that does not resolve against the words is replaced, in a copy of the storyboard, by a plain time: the last time that did resolve earlier in the same section, plus 0.001 s (0 when there is none). Bad plain times are not replaced (they are real problems). Each replacement is listed under Not checked with its path and the time. The section checks then run, and independent errors appear as problems. Exact output for `words[9].start = "x"` with `camera.keys[5].pos = "q"` (one of five such cases; each is its own test):
   ```
   has 2 problem(s).
     - words[9].start: wrong value "x" (expected a number of 0 or more (seconds))
     - camera.keys[5].pos: must be a list of three numbers [x, y, z] (you gave "q")
   Not checked (...)
     - words: the word anchors were resolved with the bad caption entries replaced by placeholders, ...
     - lights.moods[1].at: the word anchor did not resolve (some caption words have problems), so it was replaced by the plain time ... s ...
     - camera.keys[1].at: the word anchor did not resolve ...
     - ...
   ```
   The other four cases are `camera.keys[5].ease = "q"`, `camera.shake = 5`, `camera.orbit.radius = 5` and `lights.moods[3].key.colour = 12`; each reports exactly its own problem, plus `words[9].start`. Tests: five exact-output tests in `tests/validate.test.cjs`.
   Limit: a check that is stopped by a word time ordering (for example a key that is now out of order because of a replaced time) is still listed under Not checked, and the rest of that section is not run for that message.
2. **A bad word hid a scene's track name.** A scene whose params failed only because of a word time was still counted as failed, so its `params.track` name was not checked. Now only a failure that is not a word time stops the track-name check. Exact output for `words[10].start = "x"` with `scenes[0].params.track = "nope"`: `words[10].start: wrong value "x" ...` and `scenes[0].params.track: no number track named "nope" is defined. The defined tracks are: wavelength. ...` Test: `tests/validate.test.cjs`.
3. **Two lines for one bad value.** `sets.A = "q"` gave `wrong value "q" (expected a number ...)` and `must be a number (you gave "q")` at the same path. The validator now keeps one line per path (`oneLinePerPath`): the first message, which is the storyboard checker's own. Exact output: one line, `sets.A: wrong value "q" (expected a number (the set's x position))`. A sweep test (`tests/validate.test.cjs`) runs about 150 leaves of the main sections, each set to text, to -1 and to null (450 single-value mutations), and checks that no two problem lines share a path, that every path matches the path rule, and that no raw JavaScript error text appears.

Counts after round 4 (each file run alone; logs `render/stage2-logs/group-validate-fix4-node-<name>.txt`): validate 62/62 (was 54), storyboard 21/21, timeline 15/15, tracks 28, lights 53, camera 54, anchors 33, colors 33, wavelength-track 12, prop-bust 18, meter-gadget 17, interaction 17, character-stage 19, layer-stack 18, character-pair 20, lattice 16, light-rays 20, all passing. Total 456 of 456 without a browser.

Browser: not re-run this round, because no page code changed (`storyboard.cjs`, `tracks.js` and `timeline.js` are unchanged since round 3, and their browser runs passed then). `build.cjs` was run (exit 0, `group-validate-fix4-build.txt`), because the page is rebuilt from the loader. Default regress, both runs (`--out render/validate-fix4-regress-default-20261106-161307`, log `group-validate-fix4-regress-default.txt`): REGRESS PASS 2 of 2 runs passed. main 22/22 frames, tag-code 73/73 frames. Rebuilt page (`regress --cand build/chameleon.html --only main --out render/validate-fix4-regress-rebuilt-20261106-161351`, log `group-validate-fix4-regress-rebuilt.txt`): REGRESS PASS 1 of 1, 22/22 frames.

Files changed in round 4: `kit/tools/validate.cjs` (`neutraliseAnchors`, `oneLinePerPath`, track-name fix in `checkScenes`, the replacement step in `checkStoryboardFull`); `kit/tests/validate.test.cjs` (import; five independent-error tests; the track-name test; the one-line test; the sweep test; the `problemLines` helper from round 3 unchanged); `kit/README.md` ("Bad word entries" paragraph, counts 517 total and 456 without a browser); `kit/reports/stage2-report.md` (counts, this record). Not committed or pushed.
### 20.13 Review round 5 (the coordinator's list, fixed in full)
1. **A replaced time produced a false window problem.** Replaced anchors could make a window or an order check fail on a time that the validator had made up. Fix: the classification is now structural (`tools/validate.cjs`, `replacedDependencies`), not a match on message words. A message goes to Not checked only when its path is a replaced path, or when it is an order or window message (`must be before`, `is not after the key before it`, `must go forward`) and its involved anchors include a replaced path (the key before it, or the other end of its window). Otherwise it is a problem. Exact output (words[10].end = -1 and `scenes[3].window.from` = `{word: "zzz"}`): one problem (`words[10].end`), and `scenes[3].window.from` under Not checked. The same holds for `scenes[1]` with `window.from` replaced and `window.to = "what"` (a malformed value): that one is a problem at `scenes[1].window.to`, and nothing else. Tests: two tests in `tests/validate.test.cjs`.
2. **The bare word `anchor` moved real errors to Not checked.** The round-4 message list matched the word `anchor`, so plain-time and malformed anchors were demoted. The message list is gone. A bad plain time, a malformed anchor (a bad `occ`, `edge` or `offset`) and any other error stay problems, because a replaced anchor is only one that is well formed and does not resolve. Exact output for each (with words[10].end = -1, so the words problem is also there): `tracks.wavelength.keys[3].at = {"time":-3}`, `lights.moods[2].at = {"time":-3}`, `camera.keys[5].at = {"time":-3}`, `camera.keys[7].at.edge = "middle"`, `scenes[2].window.to = {"time":-3}`, `scenes[0].window.to.occ = 0` — each gives exactly two problems, the words problem and that path. Also an order error between two untouched anchors (`camera.keys[5].at = {"time":1}`) stays a problem. Tests: six tests plus one, in `tests/validate.test.cjs`.
   Note: the round-5 list named `scenes[0].params.grow.to.occ`, which is a number in the chameleon (not an anchor), so the test uses `scenes[0].window.to.occ`, a real word anchor.
3. **A bad word can silently shift a later anchor.** Removing a bad entry removes one occurrence of its word, so a later anchor for the same word can resolve without error to a later occurrence. The validator found this only through the false order problems in the probe. Fix: a well-formed word anchor that resolves at or after a bad entry, and shares a word with it (or whose entry has no readable text), is replaced in the same way as an unresolved one, and listed under Not checked with the reason "resolves after a bad caption entry with the same word". The key lookup for "the key before it" also accepts a module's `keys[N]` path.
4. **Fuzz: problems hidden by two mistakes together (bug 3 of the list).** Bounded fuzz, scratch script `scratchpad/fuzz-r5.cjs` (copy saved as `render/stage2-logs/group-validate-fix5-fuzz-script.txt`), seed 20261106, 2,249 leaves of the storyboard, values q, -1, null, true, 5, {}, [], "middle", {time:-3}, {word:"zzz"}, Infinity. Single mistakes: 5,000 runs. Pairs: 4,997 runs (2,500 at distinct paths, 2,497 in the same section). Each pair is run together, and each mistake alone. Every problem path of a mistake alone must still be present with both applied. Results (`render/stage2-logs/group-validate-fix5-fuzz.txt`): dropped in the same section: 925; dropped across sections: 8 (down from 11 before item 3); dropped to Not checked: 124; raw JavaScript error texts: 0; time limit reached: no (about 140 s).
   The remaining 8 cross-section drops (round 5) were NOT one mechanism: the round-6 review showed that two mechanisms were mixed up here, and both are now described in section 20.14.
   Regression test: `tests/validate.test.cjs`, "regression (fuzz): two mistakes in different sections keep each other's problems" (two pairs: sets.A with lights.blend, tracks key value with lights.blend).

Counts after round 5 (each file run alone; logs `render/stage2-logs/group-validate-fix5-node-<name>.txt`): validate 72/72 (was 62), storyboard 21/21, timeline 15/15, tracks 28, lights 53, camera 54, anchors 33, colors 33, wavelength-track 12, prop-bust 18, meter-gadget 17, interaction 17, character-stage 19, layer-stack 18, character-pair 20, lattice 16, light-rays 20, all passing. Total 466 of 466 without a browser.

Browser: not re-run, because no page code changed (the validator only; `storyboard.cjs`, `tracks.js` and `timeline.js` are unchanged since round 3). Default regress, both runs (`--out render/validate-fix5-regress-default-20261106-163313`, log `group-validate-fix5-regress-default.txt`): REGRESS PASS 2 of 2 runs passed. main 22/22 frames, tag-code 73/73 frames. Rebuilt page (`build.cjs` exit 0, then `regress --cand build/chameleon.html --only main --out render/validate-fix5-regress-rebuilt-20261106-163357`, log `group-validate-fix5-regress-rebuilt.txt`): REGRESS PASS 1 of 1, 22/22 frames.

Files changed in round 5: `kit/tools/validate.cjs` (the classifier `replacedDependencies` and `involvedPaths`; `neutraliseAnchors` with the well-formed check and the shifted check; `sanitisedWords` returns the bad entries; the message-list constant removed; the key lookup); `kit/tests/validate.test.cjs` (import of `checkStoryboardFull`; ten new tests in round 5, one of them the fuzz regression; the earlier tests are unchanged); `kit/README.md` ("Bad word entries", "Known limit", counts 527 total and 466 without a browser); `kit/reports/stage2-report.md` (counts; this record). Not committed or pushed.
### 20.14 Review round 6 (the coordinator's list, fixed in full; this is round 7 of the cap)
1. **A bad dependency hid another section's problems (the class, fixed).** Before: a bad `sets` value made the camera plan throw first, so every camera problem vanished silently (no Not checked line). A bad `meta.duration` made the camera plan stop at the end check, hiding its shake and orbit problems. Fix (`tools/validate.cjs`, `checkStoryboardFull`): each section comes from the check that owns it. The structural sections (meta, captions, words, chapters, sets, schema) come from the storyboard as it is. The sections that resolve times (tracks, lights, camera, scenes) come from a copy in which the bad words are replaced, a bad `sets` is replaced by fixed set names, and the duration is switched off for the storyboard checker (its camera end check is done separately). The camera's plan runs once in full, and the end check runs once more on the keys alone (without its shake and orbit), with the real duration. Without a usable duration, the end check is listed under Not checked. A bad tracks section no longer disables the track-name checks: the names are the keys of the tracks section, and without that section each name check is listed under Not checked (`tracks`, `lights.physics.track` and each scene's `params.track`). Exact outputs: `sets.A` set to "q", [], {}, null, {"time":-3} or true, with `camera.shake = 5`, gives exactly two problems (`sets.A`, `camera.shake`); `meta.duration = 1000000` with `camera.orbit.radius = 5` gives the orbit problem and `camera.keys[31].at` (the last key is before the end of a 1,000,000 s video); `meta.duration = "x"` with `camera.shake = 5` gives `meta.duration` and `camera.shake`, and the last-key check is listed under Not checked; `tracks = 5` gives one problem (`tracks`), and the scene and lights track names are listed under Not checked. Tests: ten in `tests/validate.test.cjs` (the six sets values, the orbit case, the two duration cases, the tracks case).
2. **A word with empty, blank or non-text content gave a false order problem (fixed).** An entry whose text has no words (`""`, `"  "`, `5`, `null`) was recorded with an empty token list, which meant "shares no word", so later anchors were not treated as possibly shifted. Now such an entry has unknown tokens (null), and any later well-formed anchor that resolves at or after it is replaced and listed under Not checked. Exact output for each of the four values: one problem (`words[5].text`). Tests: four, in `tests/validate.test.cjs`.
3. **The wording of the cause was wrong (fixed in README "Known limits" and in section 20.13).** The round-5 wording said that the 8 cross-section drops came from one mechanism (a routed error stopping a plan). The fuzz showed two different things. (a) In the earlier 5,000-run fuzz, 3 of the 8 were routed errors (replaced or shifted anchors) that stop a scene's module plan before a later malformed anchor in the same scene (confirmed by probe: `scenes[0].params.links.to.occ = "q"` with `words[0].text = []`; the routed `scenes[0].params.shake.ramp_in` error comes first in the plan). (b) A bad word and a bad duration on the same word entry: only the first of the two word problems is listed (one line per word entry; for example `words[133].end = 5` with `meta.duration = 5`). (b) is a reporting policy, not a plan stop. Section 20.13's sentence was corrected accordingly (it now points here).
4. **Bounded cross-section fuzz, and the acceptance criterion (NOT met).** Acceptance: ZERO dropped cross-section problems. Fixed-seed regression test in `tests/validate.test.cjs` (300 pairs, seed 20261106, both with and without a bad word, sections sets, meta.duration, words, tracks, scenes, camera, lights): zero dropped; the test passes. Larger run, scratch script `scratchpad/fuzz-r6.cjs` (copy in `render/stage2-logs/group-validate-fix6-fuzz-script.txt`), 3,000 pairs, seed 7, 1,500 of them with a bad word, 9,000 validator runs, about 96 s: 5 dropped cross-section problems (mechanism (a): 3 cases, a plan stopped by a routed error in the same scene, lights or tracks; mechanism (b): 2 cases, one line per word entry), 2 dropped same-section problems (the one-error-per-plan limit), 0 raw JavaScript error texts. Results: `render/stage2-logs/group-validate-fix6-fuzz.txt`. Mechanism (a) is NOT fixed in this round: the fix is to re-run a plan after a routed stop, which changes every section plan and is larger than this round. Mechanism (b) is a policy choice (one line per word entry): Jacob should decide whether the second word problem should also be listed.

Counts after round 6 (each file run alone; logs `render/stage2-logs/group-validate-fix6-node-<name>.txt`): validate 87/87 (was 72), storyboard 21/21, timeline 15/15, tracks 28, lights 53, camera 54, anchors 33, colors 33, wavelength-track 12, prop-bust 18, meter-gadget 17, interaction 17, character-stage 19, layer-stack 18, character-pair 20, lattice 16, light-rays 20, all passing. Total 481 of 481 without a browser.

Browser: not re-run (no page code changed; the validator only). build.cjs exit 0 (`group-validate-fix6-build.txt`). Default regress, both runs (`render/validate-fix6-regress-default-20261106-165446`, log `group-validate-fix6-regress-default.txt`): REGRESS PASS 2 of 2 (main 22/22 frames, tag-code 73/73 frames). Rebuilt page (`render/validate-fix6-regress-rebuilt-20261106-165524`, log `group-validate-fix6-regress-rebuilt.txt`): REGRESS PASS 1 of 1 (22/22 frames).

Files changed in round 6: `kit/tools/validate.cjs` (dependency copy and camera end check; `routeProblem`; two-pass `neutraliseAnchors` with evenly spaced replaced times; unknown tokens for empty text; tracks names from the keys of the tracks section); `kit/tests/validate.test.cjs` (87 tests; the sets, duration, tracks, bad-text and bounded fuzz tests); `kit/README.md` ("Known limits" rewritten; counts 542 total, 481 without a browser); `kit/reports/stage2-report.md` (counts; 20.13 sentence corrected; this record). Not committed or pushed.

## 21. Final checks: every-0.5 s regression, full render (2 and 4 chunks), and render times

Note (9 November): sections 21.1 to 21.7 record the earlier run of 6 November (17:06 to 17:13). They are kept as history. They were made before later changes to page files, so they do not cover the final page code. The re-run on the final committed code, and the numbers used in the summary, are in section 21.8.

### 21.1 What was run, earlier run (plain language, commands in order)
1. **Whole-video regression, every 0.5 s (step A).** `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --every 0.5 --out render/stage2-final-every0.5 > render/stage2-logs/final-regress-every0.5.txt`. Two runs, tolerance 0, max 0 % differing pixels.
2. **Full render, 2 chunks (step B).** `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 2 --out render/chameleon-1080-stage2.mp4`. Log: `render/stage2-logs/final-render-2chunks.txt`.
3. **Full render, 4 chunks, stage 2 code (step C, like-for-like with stage 1).** `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 4 --out render/chameleon-1080-stage2-4chunks.mp4`. Log: `render/stage2-logs/final-render-4chunks.txt`.
4. **File checks.** ffprobe and ffmpeg (`framemd5` per frame, `psnr` per frame), on the stage 1 file and both stage 2 files.

Each render and regress was run one at a time. The first 2-chunk render was started in the background and the system stopped it for low memory (see 21.6). It was rerun in the foreground. The 4-chunk render was run in the foreground.

### 21.2 Step A result, earlier run: every-0.5 s regression (zero differing pixels)
- Log: `kit/render/stage2-logs/final-regress-every0.5.txt`. Output: `kit/render/stage2-final-every0.5/main/` and `.../tag-code/` (each has `regress-report.json`).
- Regression: 540x960, tolerance 0, max 0 % pixels (strict: identical render).
- **main** (chapter tag line hidden in both pages): **PASS, 123 of 123 frames, 0 differing pixels.** The 123 timestamps are every 0.5 s from 0 to 61.0 s.
- **tag-code** (chapter tag line visible in both pages, kit setting forced to true in memory): **PASS, 174 of 174 frames, 0 differing pixels.** The 174 timestamps are 123 standard + 51 tag probes from 17 chapters (no probe was already in the standard list). The tool printed this count itself: `tag-code run: 174 timestamps = 123 standard + 51 tag probes`.
- Final lines of the log: `REGRESS PASS: 2 of 2 runs passed.`, `main: PASS (123 of 123 frames passed)`, `tag-code: PASS (174 of 174 frames passed)`. The log has no FAIL line.

### 21.3 Render results, earlier run
The three `RENDER_DONE` lines, copied from the logs (the final-code render is in 21.8):

```
stage 1, 4 chunks:  RENDER_DONE frames=1831 seconds=109.7 fps=16.69 chunks=4 ... out=render/chameleon-1080.mp4 bytes=49964532
stage 2, 2 chunks:  RENDER_DONE frames=1831 seconds=143.9 fps=12.73 chunks=2 ... out=render/chameleon-1080-stage2.mp4 bytes=49946974
stage 2, 4 chunks:  RENDER_DONE frames=1831 seconds=112.1 fps=16.34 chunks=4 ... out=render/chameleon-1080-stage2-4chunks.mp4 bytes=49973791
```

All four worker logs of each render say `"pageErrors": "none"`. No FAILED line in either stage 2 log.

| Render | Chunks | Time (s) | fps | File size (bytes) | Log |
|---|---|---|---|---|---|
| Stage 1 (reference, from section 2.4) | 4 | 109.7 | 16.69 | 49,964,532 | `render/chameleon-1080.log` |
| Stage 2, 2 chunks | 2 | 143.9 | 12.73 | 49,946,974 | `render/stage2-logs/final-render-2chunks.txt` |
| Stage 2, 4 chunks (like-for-like) | 4 | 112.1 | 16.34 | 49,973,791 | `render/stage2-logs/final-render-4chunks.txt` |

**The 2-chunk time (143.9 s) is NOT comparable to the older 4-chunk time (109.7 s).** Two chunks means two Chrome windows at once instead of four, so the render has less parallel work and less memory in use. The like-for-like pair is the two 4-chunk runs: stage 1 109.7 s, stage 2 112.1 s (about 2.4 s, or 2 %, slower). Each figure is one run; the 4-chunk run was not repeated (the final-code 2-chunk re-run is in 21.8), so the 2.4 s difference may be run-to-run noise and is not shown to come from the code.

**Old reference baseline, skipped.** `tools/render.cjs` renders only `kit/template/index.html` (its page is set in `tools/common.cjs`). It has no option for `render_test/index.html`, and I did not change the tool. So no reference 2-chunk baseline was made.

### 21.4 File comparison, earlier run: stage 1 against stage 2 (method and numbers)
**Method.** The same method as stage 1 section 2.4: ffprobe for size, frame rate, frame count (`-count_frames`) and the length of video and audio. Then the decoded frames of each file were compared one by one (ffmpeg `-f framemd5`: one hash per decoded frame), and per-frame PSNR (ffmpeg `psnr` filter). PSNR is a measure of how close two frames are; `inf` means identical. The stage 1 file was not overwritten.

| Item | `chameleon-1080.mp4` (stage 1, 4 chunks) | `chameleon-1080-stage2.mp4` (2 chunks) | `chameleon-1080-stage2-4chunks.mp4` (4 chunks) |
|---|---|---|---|
| Codec, profile, pixel format | H.264 High, yuv420p | same | not checked (see 21.5) |
| Size | 1080x1920 | 1080x1920 | 1080x1920 |
| Frame rate | 30/1 | 30/1 | 30/1 |
| Frames (`nb_read_frames`) | 1831 | 1831 | 1831 |
| Video length | 61.033333 s | 61.033333 s | 61.033333 s |
| Audio length | 61.030000 s (AAC, 48000 Hz, 1 channel) | 61.030000 s (same) | 61.030000 s (same) |
| File size (bytes) | 49,964,532 | 49,946,974 | 49,973,791 |

**Result.** The metadata matches: same frame count (1831), same duration, same size, frame rate and audio format. The files are **not byte-identical**: `cmp` reports a difference, and the 2-chunk file is 17,558 bytes smaller than stage 1.

**Decoded picture content (every frame, hash and PSNR):**

| Pair | Identical frames | Different frames | Lowest PSNR of a differing frame | Mean PSNR of differing frames |
|---|---|---|---|---|
| Stage 1 vs stage 2, 2 chunks | 285 of 1831 | 1546 | 39.12 dB | 52.40 dB |
| Stage 1 vs stage 2, 4 chunks | 566 of 1831 | 1265 | 41.15 dB | 63.32 dB |
| Stage 2, 2 chunks vs stage 2, 4 chunks | 284 of 1831 | 1547 | not measured | not measured |

Frames 0 to 8 (the first 9 frames, counting from 0) are identical in the stage 1 vs 2-chunk pair. From frame 9 on, many frames differ. Of the 1546 differing frames of the 2-chunk pair, 465 have PSNR below 45 dB, and the rest are between 45 dB and 101.6 dB. The differences are small in size but present in many frames; I did not measure how many pixels changed in each frame.

**What the differences are, as far as measured.** The chunk boundaries do not explain all of them, and they do not show one clean pattern either. Frames are counted from 0. The 2-chunk file has one boundary, at frame 916. The 4-chunk file has three, at frames 458, 916 and 1373 (from `round(k * 1831 / chunks)` in `tools/render.cjs`). For the 21 frames around each boundary (boundary minus 10 to plus 10): stage 1 vs 2-chunk, window 916 has 11 identical frames and its differing frames average 45.20 dB (the whole 2-chunk pair averages 52.40 dB). Stage 1 vs 4-chunk: window 458 has 12 identical frames and averages 77.88 dB; window 916 has 11 identical frames and averages 59.02 dB (the whole pair averages 63.32 dB); window 1373 has 10 identical frames and averages 59.62 dB. So the 916 window is below the file average in both pairs, and the 458 window is above it, which is not one consistent boundary effect. The 4-chunk stage 2 file also differs from the 4-chunk stage 1 file, so the chunk count is not the only factor. I did **not** isolate the cause. The likely cause is run-to-run variation in the capture or the encoder. The stage 1 report (section 2.4) recorded that two renders of the same unchanged reference code were not byte-identical (691 of 1831 frames identical in round 2). To check this for stage 2, one would render the same code twice and compare; I did not do that.

**Pixel evidence that does hold.** The every-0.5 s regression (21.2) is the proof that the page draws identically to the reference at 123 and 174 timestamps. The MP4 comparison above is a different check, on encoded files, and does not replace it.

### 21.5 Checks that were NOT run
- ffprobe codec and pixel-format details were printed for the stage 1 and 2-chunk files only; the 4-chunk file was checked for size, frame rate, frame count, duration and audio (not for profile or pixel format).
- No repeat render was made, so the run-to-run variation of stage 2 is not measured.
- Pixel-count checks of the caption and tag bands (stage 1 section 2.4 style) were not repeated on these files; the frame hashes and PSNR above cover the whole frame.

### 21.6 Anything unexpected
- **First 2-chunk render stopped by the system.** The first background attempt was stopped by Claude Code because the system was critically low on memory while the session was idle (the note said this was not a fault of the command). Its log was empty and no MP4 was written. The main conversation then ran the same command again in the foreground, and that run completed (RENDER_DONE above). Memory readings (Win32_OperatingSystem FreePhysicalMemory): 4.32 GB before the every-0.5 s regression, 4.49 GB before the first 2-chunk attempt, 5.17 GB before the frame checks, 5.36 GB before the 4-chunk render. No reading was taken before the foreground 2-chunk rerun by this agent.
- **Chrome processes already running.** 20 Chrome processes were running before any job started. They were not stopped.
- **README.** Checked, not changed. Its chunk note (`README.md` around line 126) describes the earlier 4-chunk attempt that did not finish, which is still true as history.

### 21.7 Files changed in this section
- Changed: `kit/reports/stage2-report.md` (this section 21 only).
- New (generated, not in git): `kit/render/chameleon-1080-stage2.mp4` (2-chunk render), `kit/render/chameleon-1080-stage2-4chunks.mp4`, `kit/render/stage2-final-every0.5/` (main and tag-code regress output), logs `kit/render/stage2-logs/final-regress-every0.5.txt`, `kit/render/stage2-logs/final-render-2chunks.txt`, `kit/render/stage2-logs/final-render-4chunks.txt`. The frame hash and PSNR files were written to the scratchpad folder, not the project.
- Not changed: `kit/render/chameleon-1080.mp4` (stage 1), `kit/README.md`, `render_test\`, the Pexels repo, any tool file.
- Not committed or pushed.

### 21.8 Re-run on the final committed code (9 November)

**What this is.** The two long checks were run again on the final committed code, HEAD `12749e1`. Nothing under `kit/template/`, `kit/tools/`, `kit/schema/` or `kit/storyboards/` differs from HEAD (`git diff HEAD` on those folders shows nothing). The checks were run one at a time, in the foreground, with Jacob's approval. Free memory before them was 2.04 GB and 2.79 GB (reported by the main conversation; I did not measure it). The 4-chunk render was not repeated.

**Commands (run from `kit`), in order:**
1. `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --every 0.5 --out render/stage2-final2-every0.5`, log `render/stage2-logs/final2-regress-every0.5.txt`.
   - `RUN main RESULT: PASS: 123 of 123 frames passed (tolerance 0, max 0% pixels)`.
   - `RUN tag-code RESULT: PASS: 174 of 174 frames passed (tolerance 0, max 0% pixels)`. The tag-code run adds 51 tag probes.
   - Last lines: `REGRESS PASS: 2 of 2 runs passed.`, `main: PASS (123 of 123 frames passed)`, `tag-code: PASS (174 of 174 frames passed)`. The log has no FAIL line.
   - Reports: `render/stage2-final2-every0.5/main/regress-report.json` and `render/stage2-final2-every0.5/tag-code/regress-report.json`.
2. `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 2 --out render/chameleon-1080-stage2-final.mp4`, log `render/stage2-logs/final2-render-2chunks.txt`.
   - `RENDER_DONE frames=1831 seconds=152.5 fps=12.01 chunks=2 method=cdp-jpeg quality=92 waits=2 out=render/chameleon-1080-stage2-final.mp4 bytes=49944031`.
   - The two chunk workers: chunk 0 drew 916 frames and chunk 1 drew 915 frames; each has `"ffmpegExit": 0` and `"pageErrors": "none"`. The log has no FAILED line.
3. ffprobe on `render/chameleon-1080.mp4` (stage 1) and `render/chameleon-1080-stage2-final.mp4`. Both: H.264, 1080 x 1920, 30/1 fps, 1831 frames, video 61.033333 s, audio AAC 48000 Hz mono 61.030000 s. File sizes: 49,964,532 bytes (stage 1) and 49,944,031 bytes (final code).
4. A frame-by-frame hash comparison (ffmpeg `-map 0:v:0 -f framemd5`, video only) of the same two files, written to the scratchpad folder, not the project. **Result: 280 of 1831 frames identical, 1551 different.** For comparison, the earlier 2-chunk file had 285 identical (21.4). This is a hash comparison only; no per-frame PSNR was measured for the final-code file.

**Render times (updated; the same table is in part 5):**

| Render | Chunks | Time (s) | Note |
|---|---|---|---|
| Stage 1 (reference) | 4 | 109.7 | `render/chameleon-1080.log` |
| Stage 2, earlier run | 2 | 143.9 | 6 November |
| Stage 2, final committed code | 2 | 152.5 | 9 November; this section |
| Stage 2, earlier run | 4 | 112.1 | 6 November; not repeated on the final code |

The 2-chunk time is still not comparable with the 4-chunk stage 1 time. The two 2-chunk runs are one run each, and they differ by 8.6 s.

**Not done in this re-run.** The 4-chunk render on the final code. A per-frame PSNR of the final-code MP4 against stage 1. A timing of the sweep (its time is not recorded). The reason the MP4 differs from stage 1 is still not found.

**Files.** New, generated (not in git): `render/chameleon-1080-stage2-final.mp4`, `render/stage2-final2-every0.5/` (main and tag-code), and the logs `render/stage2-logs/final2-regress-every0.5.txt` and `render/stage2-logs/final2-render-2chunks.txt`. Changed in the project: `kit/reports/stage2-report.md` and `kit/README.md` (status and named-shot text only). Not changed: `kit/render/chameleon-1080.mp4`, `storyboards/chameleon/storyboard.json`, any code or test, `render_test\`, the Pexels repo. Not committed, not pushed.

## 22. Named camera shots (step 6): design, calibration, comparison images. Shipped for stage 4 use; not used by the chameleon

Status: built and checked. **Jacob's verdict: 'keep raw for the chameleon; named shots are shipped for stage 4 use'.** The chameleon storyboard keeps `"mode": "raw"`, so the chameleon video keeps the raw camera. Every raw check still passes (the camera's frame-by-frame comparison with the old code is 54 of 54 with `tests/camera.test.cjs`). The named-shot code (the engine's named mode, the schema, the tests and `tools/calibrate-camera.cjs`) is part of the kit and is shipped for stage 4 storyboards. `storyboards/chameleon/camera-named.json` is a comparison file only, not used for the chameleon (see 22.9).

### 22.1 What was built (plain language)
- **Named mode in the engine.** `template/engine/camera.js` now takes `"mode": "named"`: a start pose and a list of nine named
  shots. `plan()` turns the list into keys of the same kind that raw mode uses (8 keys per shot, at equal times, sampled along the
  shot's curve), so `build()` and the rest of the camera are unchanged. The raw branch of `plan()` is the same code as before.
- **Schema.** `schema/storyboard-camera.schema.json` now has two forms (raw and named), with a definition for each shot. The
  limits and defaults are written once, in the schema; `plan()` reads them from there. `schema/storyboard.schema.json` is
  regenerated by `tools/make-storyboard-schema.cjs` (its test checks that the file equals the generator's output, and it passes).
- **Validator.** `tools/validate.cjs` accepts the named storyboard (the OK line says "31 named camera shots"). For a named camera, the
  end-of-video message names `camera.segments[N].to`, not `camera.keys`.
- **Calibration tool.** `tools/calibrate-camera.cjs` (node only, seeded, deterministic). Its results are in 22.4.
- **Comparison storyboard.** `storyboards/chameleon/camera-named.json`: the chameleon storyboard with only its `camera` section
  changed. A test checks that every other section is equal to the shipped file.
- **Fixtures.** Five new patch fixtures in `tests/fixtures/broken-storyboards/`: `20-named-control` (valid), and four broken ones,
  `21-named-fly-to-same-set`, `22-named-push-in-farther`, `23-named-unknown-shot`, `24-named-orbit-angle-400`. Each has its entry in
  `expected.json`; `tests/validate.test.cjs` runs them (92 of 92 pass).
- **Tests.** `tests/camera-named.test.cjs` (47 tests; 39 at first, 8 added in review round 1, see 22.11): determinism, keys, refusals (every shot has path-named refusals), the schema
  battery for the named form (500+ bad values, every one refused by `plan()` with the param named), the storyboard checks, the
  validator on the named file, and the calibration (deterministic, at least 20 candidates per segment, the lowest score chosen).
  `tests/camera.test.cjs` was changed in three expectations, all because named mode now exists: the mode message (named is allowed
  now), the LOOK list (four new internal numbers), and the schema-block marker used by the literal scan. Its battery now runs on the
  raw form only (the named form has its own battery). `tests/schema-check.cjs` got two optional battery settings, `knownSet` and
  `noOtherForms`; no other test uses them.
- **README.** New section "Named shots" (the vocabulary, the calibration, the limits, the comparison images), and the camera section
  now says that raw is the shipped mode. Folder-layout rows for the new tool and the named storyboard.

### 22.2 The vocabulary (nine shots)
Positions are relative to the current set. `target` is `[x, y, z]` from the set's position; `height` is an absolute y. A named
camera's segments must go forward in time; the last `to` must be at or after the video's end. Only `fly_to` changes the set, and it
must name a different set (a `fly_to` within the same set is refused with the path, because the handoff defines it as the move
between sets).

| Shot | What the camera does | Parameters (min to max; default) |
|---|---|---|
| `hold` | nothing until `to` | none |
| `push_in` | straight towards `target`, to `distance` | `target` (-6 to 6 each), `distance` (1 to 20; must be closer than at the start), `ease` (linear) |
| `pull_out` | straight away from `target`, to `distance` | `target`, `distance` (1 to 20; must be farther than at the start), `ease` (linear) |
| `orbit` | circles `target` at the same horizontal radius (the distance in the flat x-z plane; the 3-D distance changes if the height does), `angle` degrees (positive moves the camera from the +z side towards +x), rising or falling to `height` | `target`, `angle` (-360 to 360), `height` (-1 to 6), `ease` (linear) |
| `pan` | stays put; look direction turns sideways by `angle` (positive turns it from the +z side towards -x, the opposite handedness to orbit) | `angle` (-180 to 180), `ease` (linear) |
| `tilt` | stays put; look direction tilts by `angle` (refused past 85 degrees from level) | `angle` (-80 to 80), `ease` (linear) |
| `fly_to` | flies to another set, ends `distance` from `target` at `height`, `azimuth` degrees around it, with an `arc` | `set` (a name from `sets`, not the current one), `target`, `distance` (1 to 20), `height` (-1 to 6), `azimuth` (-360 to 360), `arc` (0 to 6; 0), `ease` (fly) |
| `drift` | camera and target move together by `offset` | `offset` (each -5 to 5), `ease` (linear) |
| `whip` | stays put; look direction swings quickly to `target` | `target`, `ease` (fly) |

Ease is `"linear"` or `"fly"` (the page's quintic curve). The camera's shake and the finale orbit are optional and unchanged from raw.

### 22.3 How the calibration works (plain language, and its limits)
For each raw segment (the stretch between two consecutive raw keys; 31 of them, numbered 0 to 30), the tool:
1. starts from the pose the previous named shot ends on (the first segment starts at the first raw key), so each segment is judged
   on the pose the named camera really has there;
2. tries a few **endpoint fits**: for each shot, the parameters that would land it on the raw key at the end of the segment (for
   example the target, distance, height and azimuth of a `fly_to`). These are starting points for the search, not the answer, and
   each one is measured like any other candidate;
3. tries **24 random parameter sets per shot**, drawn from the schema's limits (seeded: the same numbers on every run);
4. refines the best one by moving one parameter at a time, three rounds with smaller steps.

Each candidate is built with the real camera code (`camera.plan` and `camera.build`, with the real three.js) and compared with the raw
path every 0.25 s of its segment, both ends included: camera position, look-at point, field of view (degrees), and the picture-space
difference (pixels at 540x960: each camera's look-at point is projected through both cameras and the two landings are compared; the
larger of the raw and the named one; recorded, not in the score; review round 1 replaced a version that was always zero, see 22.11). **Score = mean position error + mean look-at error + mean
field-of-view error / 10** (world units; the /10 is a choice I made, and it is listed as such). The lowest score among the candidates
the camera accepts is chosen. Shake and orbit are left out of the per-segment score; the whole-video check below includes them.

Candidate counts: 76 to 217 per segment (5,733 in all); 694 were refused by the camera's own rules (for example a push_in that
would end farther away), and each refusal is recorded with its reason in `calibration.json`.

### 22.4 Results per segment (the chosen shot and its remaining error)
Remaining errors are the chosen candidate's means over its own segment (the path only). "Whole-video chained" is the error of the
full named camera (shake and orbit included) over the segment's time, against the raw camera. Numbers are from
`render/stage2-named-compare/calibration-summary.csv` (git-ignored; the full table with every candidate is in `calibration.json`).

| seg | raw time (s) | set | chosen shot | candidates tried | remaining mean pos | remaining max pos | remaining mean look-at | remaining mean fov (deg) | whole-video chained mean pos |
|---|---|---|---|---|---|---|---|---|---|
| 0 | 0.00 to 3.10 | A | orbit | 217 (28 refused) | 0.238 | 0.435 | 0.000 | 0.003 | 0.223 |
| 1 | 3.10 to 3.40 | A | push_in | 211 (30 refused) | 0.332 | 0.435 | 0.000 | 0.081 | 0.262 |
| 2 | 3.40 to 6.40 | A | push_in | 211 (24 refused) | 0.511 | 0.780 | 0.000 | 0.002 | 0.505 |
| 3 | 6.40 to 7.30 | A to S | fly_to | 76 (6 refused) | 0.383 | 0.780 | 0.140 | 0.901 | 0.303 |
| 4 | 7.30 to 9.70 | S | push_in | 211 (35 refused) | 0.243 | 0.478 | 0.105 | 0.019 | 0.210 |
| 5 | 9.70 to 10.20 | S | push_in | 211 (25 refused) | 0.518 | 0.743 | 0.030 | 0.121 | 0.463 |
| 6 | 10.20 to 14.90 | S | orbit | 217 (30 refused) | 0.396 | 0.743 | 0.000 | 0.035 | 0.383 |
| 7 | 14.90 to 15.60 | S | orbit | 217 (26 refused) | 0.827 | 1.344 | 0.003 | 0.064 | 0.790 |
| 8 | 15.60 to 16.60 | S | push_in | 211 (26 refused) | 0.707 | 1.344 | 0.000 | 0.346 | 0.555 |
| 9 | 16.60 to 18.00 | S to L | fly_to | 76 (6 refused) | 0.414 | 0.796 | 0.146 | 0.708 | 0.415 |
| 10 | 18.00 to 19.20 | L | push_in | 211 (27 refused) | 0.242 | 0.334 | 0.057 | 0.022 | 0.223 |
| 11 | 19.20 to 20.40 | L | push_in | 211 (21 refused) | 0.613 | 0.874 | 0.029 | 0.045 | 0.582 |
| 12 | 20.40 to 21.40 | L | orbit | 217 (35 refused) | 0.573 | 0.874 | 0.000 | 0.203 | 0.525 |
| 13 | 21.40 to 22.60 | L | orbit | 217 (21 refused) | 2.112 | 3.759 | 0.002 | 0.452 | 2.037 |
| 14 | 22.60 to 29.00 | L | orbit | 217 (22 refused) | 3.506 | 4.018 | 0.000 | 0.105 | 3.493 |
| 15 | 29.00 to 29.60 | L | pull_out | 211 (28 refused) | 2.206 | 4.018 | 0.000 | 1.027 | 2.515 |
| 16 | 29.60 to 33.20 | L | orbit | 217 (24 refused) | 0.709 | 1.278 | 0.000 | 0.064 | 0.709 |
| 17 | 33.20 to 34.80 | L | pull_out | 211 (25 refused) | 0.538 | 0.667 | 0.000 | 0.078 | 0.526 |
| 18 | 34.80 to 38.60 | L | orbit | 217 (29 refused) | 0.402 | 0.667 | 0.000 | 0.001 | 0.389 |
| 19 | 38.60 to 39.60 | L to T | fly_to | 76 (6 refused) | 0.188 | 0.376 | 0.000 | 0.337 | 0.294 |
| 20 | 39.60 to 42.90 | T | orbit | 217 (26 refused) | 0.721 | 1.113 | 0.000 | 0.011 | 0.714 |
| 21 | 42.90 to 43.30 | T | orbit | 217 (26 refused) | 0.832 | 1.113 | 0.000 | 0.028 | 0.846 |
| 22 | 43.30 to 45.20 | T | push_in | 211 (26 refused) | 0.318 | 0.612 | 0.000 | 0.094 | 0.291 |
| 23 | 45.20 to 46.20 | T to P | fly_to | 76 (6 refused) | 0.137 | 0.274 | 0.000 | 0.317 | 0.337 |
| 24 | 46.20 to 48.10 | P | push_in | 211 (26 refused) | 0.561 | 1.078 | 0.000 | 0.031 | 0.525 |
| 25 | 48.10 to 49.30 | P | orbit | 217 (25 refused) | 0.664 | 1.078 | 0.000 | 0.236 | 0.590 |
| 26 | 49.30 to 50.50 | P | orbit | 217 (27 refused) | 0.535 | 0.850 | 0.000 | 0.197 | 0.480 |
| 27 | 50.50 to 51.90 | P | pull_out | 211 (26 refused) | 0.627 | 0.875 | 0.000 | 0.094 | 0.586 |
| 28 | 51.90 to 55.00 | P | orbit | 217 (26 refused) | 0.502 | 0.875 | 0.000 | 0.049 | 0.489 |
| 29 | 55.00 to 56.00 | P to A | fly_to | 76 (6 refused) | 0.247 | 0.516 | 0.000 | 0.986 | 0.247 |
| 30 | 56.00 to 61.10 | A | not calibrated: the finale orbit (from 56 s) replaces the camera, so it is written as `hold` | - | - | - | - | - | - |

Chosen shots in all: orbit 13, push_in 9, fly_to 5 (all the set changes), pull_out 3. Whole video, with the shake and the orbit,
against the raw camera (every 0.25 s, 246 samples): **mean position error 0.783 units, worst 4.018 units** (at 29.00 s, segment 15;
the raw camera slides sideways from 22.6 s to 29 s, and no single short shot follows that closely: segments 13 to 15 are the worst),
**look-at mean 0.019 units, field of view mean 0.150 degrees**. For scale, the camera is about 10 units from the subject.

### 22.5 The comparison images (12 largest differences, 6 default timestamps)
**How the pictures were made.** Both pages were rendered by the kit's own page code at 540x960 with the regression tool's capture
(cdp-jpeg, quality 92, the same wait as the regression). The raw page is a built page of the raw storyboard (the frozen reference
cannot be used here, because it does not read a storyboard); the named page is the kit template with `camera-named.json`. Every
0.25 s from 0 to 61.0 s was compared (245 frames). Two counts per frame: the number of pixels whose largest colour difference is above
8 levels (of 255; the regression tool's maximum tolerance), and the number of pixels with any difference at all (strict). The 12
"largest" are the 0.25 s frames with the biggest count above 8 levels, taking at most two per segment. The 6 "default" frames are the
first six default timestamps of `tools/regress.cjs` (its list starts 0.1, 2, 5, 8, 12, 15.5; 0.1 is not on the 0.25 s grid, so its
count came from its own tolerance-8 run). Captions matched in every frame.

Each image has the raw camera on the left and the named camera on the right, with a header that gives the time, the segment, both
pixel counts, and the camera difference at that time (position, look-at, field of view). Files (all in `render/stage2-named-compare/images/`,
git-ignored; `render/stage2-named-compare/index.html` lists them with the same numbers):

| file | time (s) | segment (raw keys) | pixels above 8 levels | pixels, any difference | camera position diff (units) | look-at diff | field-of-view diff (deg) |
|---|---|---|---|---|---|---|---|
| `01-t16.75-seg9.png` | 16.75 | 9 (16.60 to 18.00) | 401,246 (77.4%) | 502,101 (96.9%) | 0.748 | 0.136 | 0.79 |
| `02-t16.50-seg8.png` | 16.50 | 8 (15.60 to 16.60) | 360,424 (69.5%) | 462,143 (89.1%) | 0.560 | 0.000 | 0.79 |
| `03-t45.25-seg23.png` | 45.25 | 23 (45.20 to 46.20) | 282,694 (54.5%) | 420,201 (81.1%) | 0.325 | 0.211 | 0.57 |
| `04-t28.50-seg14.png` | 28.50 | 14 (22.60 to 29.00) | 270,225 (52.1%) | 347,778 (67.1%) | 3.831 | 0.000 | 0.11 |
| `05-t28.25-seg14.png` | 28.25 | 14 (22.60 to 29.00) | 270,114 (52.1%) | 346,561 (66.9%) | 3.741 | 0.000 | 0.11 |
| `06-t42.25-seg20.png` | 42.25 | 20 (39.60 to 42.90) | 269,139 (51.9%) | 378,170 (72.9%) | 1.040 | 0.000 | 0.01 |
| `07-t43.00-seg21.png` | 43.00 | 21 (42.90 to 43.30) | 264,274 (51.0%) | 385,858 (74.4%) | 1.071 | 0.000 | 0.02 |
| `08-t15.50-seg7.png` | 15.50 | 7 (14.90 to 15.60) | 264,123 (50.9%) | 369,424 (71.3%) | 1.305 | 0.005 | 0.07 |
| `09-t29.00-seg15.png` | 29.00 | 15 (29.00 to 29.60) | 255,726 (49.3%) | 324,876 (62.7%) | 4.018 | 0.000 | 0.71 |
| `10-t42.00-seg20.png` | 42.00 | 20 (39.60 to 42.90) | 254,592 (49.1%) | 386,147 (74.5%) | 0.995 | 0.000 | 0.01 |
| `11-t43.25-seg21.png` | 43.25 | 21 (42.90 to 43.30) | 223,466 (43.1%) | 374,611 (72.3%) | 0.622 | 0.000 | 0.04 |
| `12-t15.75-seg8.png` | 15.75 | 8 (15.60 to 16.60) | 220,577 (42.5%) | 345,061 (66.6%) | 0.885 | 0.000 | 0.67 |
| `D1-t0.10-seg0.png` | 0.10 | 0 (0.00 to 3.10) | 35,614 (6.9%) | 171,040 (33.0%) | 0.016 | 0.000 | 0.00 |
| `D2-t2.00-seg0.png` | 2.00 | 0 (0.00 to 3.10) | 116,784 (22.5%) | 217,432 (41.9%) | 0.299 | 0.000 | 0.00 |
| `D3-t5.00-seg2.png` | 5.00 | 2 (3.40 to 6.40) | 170,223 (32.8%) | 281,102 (54.2%) | 0.516 | 0.000 | 0.00 |
| `D4-t8.00-seg4.png` | 8.00 | 4 (7.30 to 9.70) | 6,912 (1.3%) | 30,671 (5.9%) | 0.088 | 0.152 | 0.02 |
| `D5-t12.00-seg6.png` | 12.00 | 6 (10.20 to 14.90) | 144,096 (27.8%) | 264,716 (51.1%) | 0.346 | 0.000 | 0.04 |
| `D6-t15.50-seg7.png` | 15.50 | 7 (14.90 to 15.60) | 264,123 (50.9%) | 369,424 (71.3%) | 1.305 | 0.005 | 0.07 |

Full paths: `E:\Youtube Project\youtube-3d-pipeline\kit\render\stage2-named-compare\images\` plus the file name above. The index is
`E:\Youtube Project\youtube-3d-pipeline\kit\render\stage2-named-compare\index.html`. The per-segment table is
`E:\Youtube Project\youtube-3d-pipeline\kit\render\stage2-named-compare\calibration-summary.csv`.

What Jacob will see: the largest differences are at 15 to 17 s (segments 7 to 9: the calibration picked push_in and orbit there, and
the raw path moves more than they follow), at 28 to 29 s (the worst position error, 3.7 to 4.0 units, where the raw camera slides
sideways), and at 42 to 45 s. The default frames at 0.1 s and 2 s differ in the picture but the camera difference there is small, and
8 s is almost identical (1.3% of pixels above 8 levels). Frame 01 at 16.75 s shows the crystal cubes in a different place, which is
the kind of difference the numbers describe.

### 22.6 Honest limits
- **The named version is close, not the same.** The remaining error is 0.78 units on average over the whole video and 4.0 at worst.
  The comparison pictures show visible differences at several times. Calibration reduces the error; it cannot make a short smooth
  shot follow a hand-placed path exactly.
- **The endpoint fits flatter the search.** For set changes, the `fly_to` fit lands on the raw key exactly, and the move between the
  two keys is a straight line (as the raw path's is, for linear keys), so those segments are close. For the other segments, the fits
  give only starting points; the chosen shot is one of the named shots, and its score is measured like the rest.
- **Greedy, in time order.** Each segment is chosen once, from where the previous one ended. A different order could give different
  shots and different errors. Later segments do not change earlier ones.
- **Piecewise-linear curves.** A named shot is written as 8 keys at equal times, and the camera moves straight between them. For a
  curved shot (an orbit, a pan, a tilt, a fly with an arc) the path is an 8-piece polyline. The calibration measures the result as it
  is built, so this is included in the error; a finer sampling (`LOOK.subSteps`) would change the numbers.
- **The score is my choice.** Position and look-at errors are in world units; the field-of-view error is divided by 10 to be on a
  similar scale. The projected look-at point (pixels) is recorded but not scored.
- **Shake is not calibrated.** The named storyboard keeps the raw shake and the raw finale orbit unchanged. The orbit replaces the
  camera from 56 s, so segment 30 is never seen, and it is written as `hold`.
- **The pixel counts are a measure, not a judgement.** They count pixels above 8 of 255 levels in the regression capture (JPEG at
  quality 92). They say how many pixels moved, not how it looks; Jacob's eye is the verdict.
- **Only the chameleon storyboard was calibrated.** Any other storyboard would need its own calibration run.

### 22.7 Checks run (real output, one file at a time, foreground)
Logs are in `kit/render/stage2-logs/group-named-*.txt`.

Node tests, no browser (each file on its own):

| file | result |
|---|---|
| `anchors.test.cjs` | 33 of 33 pass |
| `colors.test.cjs` | 33 of 33 |
| `tracks.test.cjs` | 28 of 28 |
| `wavelength-track.test.cjs` | 12 of 12 |
| `storyboard.test.cjs` | 21 of 21 |
| `prop-bust.test.cjs` | 18 of 18 |
| `meter-gadget.test.cjs` | 17 of 17 |
| `timeline.test.cjs` | 15 of 15 |
| `interaction.test.cjs` | 17 of 17 |
| `character-stage.test.cjs` | 19 of 19 |
| `layer-stack.test.cjs` | 18 of 18 |
| `character-pair.test.cjs` | 20 of 20 |
| `lattice.test.cjs` | 16 of 16 |
| `light-rays.test.cjs` | 20 of 20 |
| `lights.test.cjs` | 53 of 53 |
| `camera.test.cjs` | 54 of 54 (the frame-by-frame comparison with the old camera passes at every frame and edge) |
| `camera-named.test.cjs` | 47 of 47 (39 at first; 8 added in review round 1, see 22.11) |
| `validate.test.cjs` | 92 of 92 (includes the five new named fixtures) |

Browser tests (each on its own, foreground): `build.test.cjs` 20 of 20; `render.test.cjs` 10 of 10; `regress.test.cjs` 21 of 21
(2 min 30 s); `chapter-tags.test.cjs` (see 22.8). Memory before each long check: 5.8 to 6.1 GB free (the 2 GB floor was not close).

Calibration run (`node tools/calibrate-camera.cjs`, log `group-named-calibrate.txt`): "calibrated 30 of 31 segments; whole video
(chained) mean position error 0.7827, max 4.0177".

Validator on both storyboards: `OK: storyboards/chameleon/storyboard.json is valid (8 scenes, 165 words, 61.03 s, 32 camera keys).` and
`OK: storyboards/chameleon/camera-named.json is valid (8 scenes, 165 words, 61.03 s, 31 named camera shots).`

Comparison runs on the two pages (the named page is not an identical render, so the strict runs fail by design): the scan of all 245
frames ran in four chunks at tolerance 0 (counts only) and at tolerance 8; the six default frames and the twelve largest frames were
rendered strictly, and their side-by-side images were written. Captions matched in all 245 frames. Each run's report is in its folder.

### 22.8 Shipped checks (default regression and the rebuilt page)
The round-1 review re-run of these checks (after the fixes in 22.11) is listed in 22.11. The first-round results follow.
Run after all the tests above, one at a time, with the raw storyboard (the shipped one):
- `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json` (default, both runs, frozen reference, 540x960).
  Output: `RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)`; `RUN tag-code RESULT: PASS: 73 of 73 frames passed (tolerance 0, max 0% pixels)`; `REGRESS PASS: 2 of 2 runs passed.` Log: `group-named-regress-default.txt`.
- `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json` (rebuilt `kit/build/chameleon.html` from the current code; the build exit code was 0), then `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --cand build/chameleon.html --only main`. Output: `RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)`; `REGRESS PASS: 1 of 1 runs passed.` Log: `group-named-regress-rebuilt.txt`.
- `chapter-tags.test.cjs`: 10 of 10 pass (`group-named-chapter-tags.txt`).
- Memory before the long checks: 5.8 to 6.1 GB free.

### 22.9 Jacob's verdict (recorded) and what it means
- **Jacob's verdict, in his words:** 'keep raw for the chameleon; named shots are shipped for stage 4 use'.
- **The chameleon video keeps the raw camera.** `storyboards/chameleon/storyboard.json` is unchanged (its `camera` section is `"mode": "raw"`), and the frozen-reference regression covers it (the default check and the every-0.5 s sweep, section 21.8).
- **Shipped for stage 4 storyboards:** the named-shot code in the engine, the camera schema, the tests (`tests/camera-named.test.cjs` and the named fixtures) and the calibration tool (`tools/calibrate-camera.cjs`).
- **Not used by the chameleon:** `storyboards/chameleon/camera-named.json` stays a comparison file, the same storyboard with only its `camera` section in named mode. Nothing else uses it.
- **Not done:** no full 1080 x 1920 render with the named camera exists. The chameleon does not need one under this verdict.

### 22.10 Leftovers, and what I did not do
- **The composition script for the images** is a one-off in the scratch folder (`C:\Users\jpsve\AppData\Local\Temp\claude\0940443157e4b564\9ce85f6b-c800-4087-82b1-276693421ed6\scratchpad\compose.cjs`), not a kit tool. The pixel numbers come from `regress.cjs`'s own report.
- **Generated folders (git-ignored):** `render/stage2-named-compare/` (the images, the index, the calibration tables, `calibration.json`
  at 3.9 MB, the scan reports, and `pages/` with the built raw page and its audio copy), and `render/stage2-logs/group-named-*.txt`.
- **`kit/build/chameleon.html`** was rebuilt from the current code (the default build), see 22.8.
- **Not committed, not pushed.** The main conversation decides.
- **Not checked:** the named version at 1080x1920 and a full render with it. Only the 540x960 comparison frames were rendered. The
  shipped video's render is not changed by this step.

### 22.11 Review round 1: fixes, and what changed in the numbers
The coordinator's review of the first named-shot code found the problems below. Each one is fixed and tested. The named storyboard,
its chosen shots and its position, look-at and field-of-view errors did not change (the camera path is the same, so the comparison
frames in 22.5 are still the right pictures and were not re-rendered).

1. **Keys that cannot be drawn (fixed).** A shot shorter than the float step of its times gave equal key times, and camAt would
   divide by zero; a huge start position gave Infinity or NaN keys. Now: a named shot must last at least 0.05 s (`LOOK.minSpan`);
   every generated position and look-at point must be finite and within ±1,000,000 units (`LOOK.maxCoord`), and a set's position
   counts too; the start pose is bounded to ±1,000 per axis in the schema (`startPose`, which `plan()` reads). Raw keys get the same
   magnitude check (the schema cannot express it, so plan() is stricter there only for values that would overflow). Refusals name
   their path, for example `camera.segments[1].to: this shot is too short (it lasts 2.22e-16 s; a named shot needs at least 0.05 s)`
   and `camera.start.pos[0]: must be a number from -1000 to 1000 (you gave 1e+308)`.
   Tests: the 2.3e-16 shot, the 1e308 start, a set at 2,000,000, a start that lands at 1,000,999.5, and a bounded seeded fuzz (150
   random named sections, accepted 20 and refused 130 in the run: every accepted section has strictly increasing finite keys, and the
   camera built from it is finite at 21 times along its path; the test requires at least 10 of each).
2. **The picture-space metric was always zero (fixed).** The look-at point was projected through its own camera, so it always landed
   at the same place. Now each camera's look-at point is projected through both cameras and the two landings are compared in pixels
   (the larger of the raw and the named look-at point). It is reported and is not in the score. New numbers: overall (whole video)
   mean 2.333 px, worst 75.4 px; per segment, the chosen shot's mean ranges from 0.000 to 30.2 px. Regenerated: `calibration.json`,
   `calibration-summary.csv` (its px columns) and `camera-samples.csv` (its look-at px column). The header comments and the README
   and report wording now describe the new metric. The comparison images' header text and index show position, look-at and field-of-view
   differences only, so they did not need re-rendering.
3. **Wording (fixed).** The validator's end-of-video message says "the last shot ends at" for a named camera and names
   `camera.segments[N].to`; its not-checked entry names `camera.segments` for a named camera. The storyboard checker's missing-camera
   message no longer says "keys" only: it says a mode of "raw" (with "keys") or "named" (with "start" and "segments"). A named section
   with no `mode` is refused as "camera.mode: missing (use "raw", with "keys", or "named", with "start" and "segments")".
   The orbit is described as keeping its **horizontal radius** (the distance in the flat x-z plane); its 3-D distance changes when the
   height does (test: a camera at (0,0,10) orbits 90 degrees to height 5 and ends at x = 10, z = 0, radius 10).
   **Sign convention** (schema descriptions, README and this report, pinned by tests): a positive pan turns the look direction from the
   +z side towards -x (a camera at z = -10 looking towards +z ends looking at x = -10); a positive orbit moves the camera from the +z
   side towards +x. The two have opposite handedness, as stated.

Checks after the fixes (real output, one file at a time, foreground; logs `kit/render/stage2-logs/group-named-fix1-*.txt`):
- Non-browser: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18, meter-gadget
  17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16, light-rays
  20/20, lights 53/53, camera 54/54, camera-named 47/47, validate 92/92. Total 533.
- Browser: build 20/20, render 10/10, regress 21/21, chapter-tags 10/10. Total 61. Grand total 594.
- Default regression, both runs, frozen reference, fresh folder `render/stage2-fix1-regress-default`: `RUN main RESULT: PASS: 22 of 22
  frames passed (tolerance 0, max 0% pixels)`; `RUN tag-code RESULT: PASS: 73 of 73 frames passed (tolerance 0, max 0% pixels)`;
  `REGRESS PASS: 2 of 2 runs passed.`
- Rebuilt page (`build/chameleon.html` rebuilt from the current code), main run against the frozen reference, fresh folder
  `render/stage2-fix1-regress-rebuilt`: `RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)`; `REGRESS PASS: 1 of 1 runs passed.`
- Schema files regenerated from the module (`storyboard-camera.schema.json`) and by `tools/make-storyboard-schema.cjs`; the schema tests
  pass.
- Memory before each long check: 4.1 to 4.7 GB free (above the 2 GB floor).

Files changed in round 1: `template/engine/camera.js`, `tools/calibrate-camera.cjs`, `tools/validate.cjs`, `tools/storyboard.cjs`,
`tests/camera.test.cjs`, `tests/camera-named.test.cjs`, `schema/storyboard-camera.schema.json`, `schema/storyboard.schema.json`,
`README.md`, `reports/stage2-report.md`. Regenerated, not hand-edited: `calibration.json`, `calibration-summary.csv`,
`camera-samples.csv` (git-ignored, in `render/stage2-named-compare/`). `storyboards/chameleon/camera-named.json` is byte-identical to before.
Not committed, not pushed.

### 22.12 Review round 2: fixes, and what changed in the numbers
The coordinator's second review (round 3 of the 8-round cap) found three problems. Each one is fixed as a class, with tests. The
named storyboard (`camera-named.json`) is byte-identical to before; the chosen shots, the score and the position, look-at and
field-of-view errors did not change; the comparison frames in 22.5 are still the right pictures and were not re-rendered.

1. **A shot of exactly minSpan was refused (fixed as a class, not one example).** The length of a shot is a difference of two float
   times, so 0.35 - 0.3 is 0.04999999999999999 and an exact 0.05 s shot was refused. Now the check allows a tolerance of
   max(1e-9 s, 4 float steps of the larger time) (`LOOK.timeTol`, `LOOK.floatUlps`), so a shot of exactly minSpan passes at any time
   offset. Tests: 0.3 to 0.35, 1e9 + 0.3 to 1e9 + 0.35, 1e6 + 0.3 to 1e6 + 0.35, 0 to 0.05, 10 to 10.05 all pass; 0 to 0.0499 is refused
   and shown as "it lasts 0.0499 s" (the message prints 12 significant digits, `LOOK.printDigits`, so a refusal never reads as 0.05).
   A shot that is 1e-12 short of minSpan passes (it is minSpan to the precision the times carry). The too-short message for
   2.3e-16 now reads "it lasts 2.22044604925e-16 s".

2. **The view, shake and orbit numbers had no bounds (fixed in schema and plan(), one place each).** Each number now has a bound in
   `schema/storyboard-camera.schema.json`, and `plan()` reads that same bound (`lim(schema node)`; the view is read in one helper,
   `viewOf`, for both forms). Limits: `view.height` 0.01 to 100; `view.shift` -100 to 100; shake window `amount` 0 to 1000; shake
   `freq.x` and `freq.y` -1000 to 1000; orbit `angle.amount` and `angle.rate` -1000 to 1000; orbit `radius.base` and `radius.grow`
   -1000000 to 1000000; orbit `height.base`, `height.amount` and `height.angle_scale` -1000 to 1000; orbit `target` each part
   -1000000 to 1000000 (the orbit centre is also checked for drawability). The chameleon's values sit well inside all of them (view
   1.14 and 0.14; shake 0.1 and 0.035; freq 55 and 47; orbit 0.5, 0.6, 10.5, 3, 1.2, 0.5, 0.8), so the shipped camera is unchanged.
   Messages: a number outside its bounds says "must be a number from A to B (you gave X)"; a number that is not finite (Infinity,
   NaN) or text says "must be a number (you gave X)". This changed two existing messages, and their tests were updated: the view
   height message (now "from 0.01 to 100") and the negative shake amount message (now "from 0 to 1000"). Every other message is the same.
   Tests: ten refusals with their path (view 1e-320 and 1e308, shift 1e308, shake amount and frequency 1e308, orbit angle, rate,
   radius base, height amount, target 1e308), each also refused by the schema; the chameleon values are inside the bounds; and a
   bounded seeded fuzz over the raw form (`tests/camera.test.cjs`, 120 cases, seed 777, values from the bounds and beyond them, with
   Infinity and NaN). Any plan() that returns OK draws a finite camera, look-at point, field of view and projection matrix at 61
   times from 0 to 1.5 times the end of the path (so past the end of the video too). The named fuzz in `tests/camera-named.test.cjs`
   (seed 4242, 150 sections) now also takes view, shake and orbit extremes about one time in ten, and samples 41 times to 1.5 times
   the end, checking the projection matrix too. The raw frame-by-frame comparison with the old camera still matches (66 of 66).

3. **Wording, and points behind the camera.** README "worst position error" now matches report 22.4: 4.0177 units at 29.00 s (segment
   15); at 28.00 s the error is 3.66 units (from `camera-samples.csv`: 3.6649). `projectPx` in `tools/calibrate-camera.cjs` did not
   handle a point behind the camera (its clip-space w is not above 0): it now returns null, and `diffRow` gives that row no picture-space
   distance (dpx null). `metrics` leaves such rows out of the picture-space figures and counts them as `pxBehind` (the key is written
   only when some row is behind a camera). Outputs: 495 of the 5,733 candidates had at least one point behind a camera (1,559 rows in all,
   in segments 0 to 18 and 20 to 29). Their picture-space figures changed (for example one candidate's mean went from 320.7 to 247.6
   pixels, because the garbage values from behind the camera are no longer averaged in). Nothing else changed: the chosen shot in every
   segment, the whole-video figures, `calibration-summary.csv` and `camera-samples.csv` are byte-identical (the chosen candidates and the
   chained samples never had a point behind a camera), and `camera-named.json` is byte-identical. `calibration.json` differs only in
   those candidate picture-space fields and the new `pxBehind` counts.

Checks after round 2 (real output; one file at a time, foreground; logs `kit/render/stage2-logs/group-named-fix2-*.txt`):
- Non-browser: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18, meter-gadget
  17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16, light-rays
  20/20, lights 53/53, camera 66/66 (was 54: ten bounds refusals, the bounds fuzz, the chameleon-inside-bounds check), camera-named
  51/51 (was 47: the minSpan cases, the 0.0499 refusal, the named view bound, the behind-camera metric, and the named fuzz extended),
  validate 92/92. Total 549.
- Browser, round 2 (every check now run and passed; the main conversation ran the last three in the foreground, one at a time, after the subagent was stopped). Each number is copied from the log file named.
  - `build.test.cjs` 20/20, `render.test.cjs` 10/10, `regress.test.cjs` 21/21 (logs `group-named-fix2-build.txt`, `group-named-fix2-render.txt`, `group-named-fix2-regress-test.txt`), run by the subagent before it was stopped.
  - `chapter-tags.test.cjs`: 10/10 pass when rerun alone (`group-named-fix2-chapter-tags-rerun.txt`: "ℹ tests 10", "ℹ pass 10", "ℹ fail 0"). The earlier run (`group-named-fix2-chapter-tags.txt`) was stopped by the system at 1831 frames checked, for low memory; it has no summary line and is not counted.
  - Default regression, both runs, frozen reference, fresh folder `render/stage2-fix2-regress-default` (`group-named-fix2-regress-default.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "RUN tag-code RESULT: PASS: 73 of 73 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 2 of 2 runs passed."
  - Rebuilt page: `build/chameleon.html` rebuilt from the current code (`group-named-fix2-build-page.txt`: "built ...\kit\build\chameleon.html (1759495 characters)"; the log does not print an exit code, and the main conversation reported exit 0). Its regression, main run, fresh folder `render/stage2-fix2-regress-rebuilt` (`group-named-fix2-regress-rebuilt.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 1 of 1 runs passed."
- Round 2 status: every check listed in this section has been run and passed. No check is outstanding for round 2.

### 22.13 Review round 3: every time is bounded; update(t) stays finite
The coordinator's third review found that a time such as 1e306 s was accepted: `anchor()` only refused times that were themselves
Infinity or NaN. A camera with keys at 0 and 1e306 s and a shake of frequency 1000 gave a NaN position at t = 3.75e305 (the sine of
t times the frequency overflows). The same applied to the orbit's sine of (t - from) times its rate.

**The fix (one class: every time the camera uses).**
- Every time goes through `anchor()` in `template/engine/camera.js`: key times, the start, the named shots' ends, the shake windows'
  times, and the orbit's start and radius times. `anchor()` now checks the resolved time against the schema's bound on a time
  (`timeAnchor.time.maximum`, 1,000,000 s) and refuses a larger one with its path, for example
  `camera.keys[1].at: the time resolves to 1e+306 s, beyond the longest time the camera can use (1000000 s)`.
- An anchor's offset is bounded too (-1,000,000 to 1,000,000 s), in the timeAnchor and wordAnchor schema entries, and `plan()` reads
  the same bound from the schema through `num()`. The bound is written once, in the schema; `plan()` reads it from there.
- `update(t)` clamps any finite time to the range 0 to 1,000,000 s, so every sine in the camera stays finite for any finite input.
  A time that is not a number (NaN, or text) is refused with a message. The page never asks for a time past the end of the path, so
  what it draws is unchanged.
- The chameleon's times are all far inside the bound (the longest is 61.1 s), so the shipped camera is unchanged.

**Tests added (`tests/camera.test.cjs`, 6 new; `tests/camera-named.test.cjs`, 1 new and the fuzz extended).**
- The bound is the schema's, for the time and for both offsets (one test).
- The round-3 repro is refused with its path, and the schema refuses it too (keys at 0 and 1e306 s).
- A time exactly at the bound passes (1,000,000 s); one above it is refused (1,000,001 s).
- An offset beyond its bound is refused with its path (word anchor, offset 1e9).
- `update(t)` is finite for 3.75e305, Infinity, -Infinity, 1e9, -5, 0, 61.1, 1e6 and 1.5e6, with the shake and the orbit at their
  extremes; NaN is refused by name.
- A raw bounded fuzz with times at the bound and past it (100 cases, seed 991, edge values 1e-300, 0, 30, 61.1, 999999.999, 1e6,
  1000001, 1e306 and Infinity on the key, shake, orbit and radius times, plus shake extremes). Any plan() that returns OK draws a finite
  camera, look-at point, field of view and projection matrix at 61 times from 0 to 1.5 times the end of the path.
- The named fuzz (seed 4242) now also takes time edges about one time in ten (the last shot's end, the orbit's start, the shake's
  window end) and samples 41 times to 1.5 times the end of the path, checking the projection matrix too.
- A named shot that ends at 1e306 s or 1,000,001 s is refused with its path (`camera.segments[8].to`).
- The minimum-length test that used 1e9 s offsets now uses offsets just under the bound (999999.3 and similar), because the 1e9
  offsets are now (correctly) beyond the time bound.

**Outputs (unchanged).** The calibration was rerun. `calibration-summary.csv`, `camera-samples.csv` and `camera-named.json` are
byte-identical to their pre-round-3 copies. The raw frame-by-frame comparison with the old camera still matches (72 of 72 in
`camera.test.cjs`, which includes it).

**Checks after round 3 (real output; one file at a time; foreground; logs `kit/render/stage2-logs/group-named-fix3-*.txt`).**
- Non-browser, all pass: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18,
  meter-gadget 17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16,
  light-rays 20/20, lights 53/53, camera 72/72 (was 66), camera-named 52/52 (was 51), validate 92/92. Total 556.
- Browser, one file at a time: build 20/20 (`group-named-fix3-build.txt`), render 10/10 (`group-named-fix3-render.txt`), regress 21/21
  (`group-named-fix3-regress-test.txt`), chapter-tags 10/10 (`group-named-fix3-chapter-tags.txt`: "ℹ tests 10", "ℹ pass 10", "ℹ fail 0").
  Total browser 61. Grand total 617.
- Default regression, both runs, frozen reference, fresh folder `render/stage2-fix3-regress-default` (`group-named-fix3-regress-default.txt`):
  "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "RUN tag-code RESULT: PASS: 73 of 73 frames passed
  (tolerance 0, max 0% pixels)"; "REGRESS PASS: 2 of 2 runs passed."
- Rebuilt page: `node tools/build.cjs` (`group-named-fix3-build-page.txt`: "built ...\kit\build\chameleon.html (1760897 characters)",
  exit 0), then regress with `--cand build/chameleon.html --only main`, fresh folder `render/stage2-fix3-regress-rebuilt`
  (`group-named-fix3-regress-rebuilt.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 1 of 1 runs passed."
- Memory before each long check: 2.88 to 3.06 GB free (above the 2 GB floor). No browser job was moved to the background or killed in this round.

**Files changed in round 3:** `template/engine/camera.js`; `tests/camera.test.cjs`; `tests/camera-named.test.cjs`; `schema/storyboard-camera.schema.json`
and `schema/storyboard.schema.json` (regenerated); `README.md` (test counts, the bounds bullet with the time bound and the clamp);
`reports/stage2-report.md` (this section). Not committed, not pushed.

### 22.14 Review round 4: a value that is not JSON never throws a raw TypeError
The coordinator's fourth review found that the camera's message helper `shown` was `JSON.stringify` for anything that was not a
non-finite number. `JSON.stringify` throws on a BigInt (so `update(1n)` threw a raw TypeError instead of the camera's error) and
returns undefined for a symbol or a function (so the message said "you gave undefined"). The same pattern was in lights.js, in
tracks.js (one message), in colors.js, in anchors.js (the anchor shown in its messages), in timeline.js (two messages) and in
tools/storyboard.cjs.

**The fix (one describer for the whole engine).** `template/engine/math.js` has a new `describeValue(v)`. It is total: it never
throws, whatever it is given. Numbers as themselves (Infinity and NaN by name); null and undefined by name; text, lists and objects as
JSON, cut to 120 characters; a BigInt as "the big integer 1n"; a symbol as "a symbol"; a function as "a function"; a value JSON cannot
write (a circular object, an object whose toJSON throws, a list holding a BigInt) as "a value that cannot be written as JSON".
Every module that formats a received value now uses it: camera.js (`shown`), lights.js (`shown`), tracks.js (the ease message),
colors.js (`show`, and `describeKind` now names a BigInt and a symbol), anchors.js (`show`, which needed the math module, so its
wrapper now passes it, as the other modules do), timeline.js (the scene type and set messages) and tools/storyboard.cjs (`shown`,
which requires the same module). The page loads math.js before anchors.js, so the browser build works the same way.

**Tests (`tests/describe-value.test.cjs`, new: 11 tests, added to the package.json test list).** The describer for every kind of value;
`update(1n)`, `update(Symbol())`, `update(() => 1)` and `update({})` each give the camera error with the kind named; `plan()` with a
BigInt, a symbol, a function or an object in eleven different places (view, key set, key time, key position, shake amount and
frequency, orbit angle and target, an anchor offset) gives a camera error, never a TypeError; a named shot's distance with a BigInt or a
symbol is refused with its path; the anchor, colour, track ease, light field, timeline scene type and storyboard checker each name the
value. Message wording, exactly: for ordinary values under 120 characters the text is the same as before; longer text, lists and objects are cut with "..."; NaN and Infinity now print by name where the old output said null; a function or a symbol now says what it is (it used to print "undefined" or nothing); a BigInt gives the module's own error instead of a raw TypeError. Also: a tracks "v" of undefined used to read "(you gave a undefined)" and now reads "(you gave undefined)".

**Limit (stated, not fixed).** A symbol inside an object is dropped by JSON, so an anchor such as `{time: Symbol()}` is shown as `{}`.
The message is still path-named and not a raw error; the value is not shown. Showing symbols inside objects would need a custom
serializer, which I did not write.

**Checks after round 4 (real output; one file at a time; foreground; logs `kit/render/stage2-logs/group-named-fix4-*.txt`).**
- Non-browser, all pass: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18,
  meter-gadget 17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16,
  light-rays 20/20, lights 53/53, camera 72/72, camera-named 52/52, describe-value 11/11 (new), validate 92/92. Total 567.
- Browser: build 20/20 (`group-named-fix4-build.txt`), render 10/10 (`group-named-fix4-render.txt`), regress 21/21
  (`group-named-fix4-regress-test.txt`), chapter-tags 10/10 (`group-named-fix4-chapter-tags.txt`: "ℹ tests 10", "ℹ pass 10", "ℹ fail 0").
  The regress test and the chapter-tags run were each moved to the background by the harness after three minutes; both finished
  normally and were not restarted. Total browser 61. Grand total 628.
- Default regression, both runs, frozen reference, fresh folder `render/stage2-fix4-regress-default` (`group-named-fix4-regress-default.txt`):
  "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "RUN tag-code RESULT: PASS: 73 of 73 frames passed
  (tolerance 0, max 0% pixels)"; "REGRESS PASS: 2 of 2 runs passed."
- Rebuilt page: `node tools/build.cjs` (`group-named-fix4-build-page.txt`: "built ...\kit\build\chameleon.html (1762474 characters)", exit 0),
  then regress with `--cand build/chameleon.html --only main`, fresh folder `render/stage2-fix4-regress-rebuilt`
  (`group-named-fix4-regress-rebuilt.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 1 of 1 runs passed."
- Memory before the checks: 3.1 to 3.5 GB free (above the 2 GB floor).

**Files changed in round 4:** `template/engine/math.js` (describeValue); `template/engine/camera.js`; `template/engine/lights.js`;
`template/engine/tracks.js`; `template/engine/colors.js`; `template/engine/anchors.js`; `template/engine/timeline.js`;
`tools/storyboard.cjs`; `tests/describe-value.test.cjs` (new); `package.json` (test list); `README.md` (test counts: 628 in twenty-three
files, 567 without a browser). `reports/stage2-report.md` (this section). Not committed, not pushed.

### 22.15 Review round 5: the whole class (every scene module and the tools), a code-point cut, and the anchor wording
The coordinator's fifth review found that the scene modules still used `JSON.stringify` on received values, so a BigInt threw a raw
TypeError (for example `lattice.plan({... colour: 10n ...}, [])` threw "Do not know how to serialize a BigInt" instead of the lattice
error). The round-4 fix had covered the engine files only.

**1. The class, closed everywhere.**
- Seven scene-module uses were replaced by the shared `M.describeValue` (every scene module already receives `M`, so no wrapper
  changed): `template/scenes/lattice.js` (colour, 1), `light_rays.js` (colour, 1), `interaction.js` (sprite, 1), `layer_stack.js` (colour, 1),
  `character_pair.js` (colour, twice, and the kind: 3). Total 1 + 1 + 1 + 1 + 3 = 7.
- `template/engine/tracks.js` had a local `describeValue` duplicate. It is removed; its one use (the "v" must be a number message) now
  calls the shared helper. Its wording for a list or an object changes from "an object {}" to "{}" (the shared wording). The one test
  that pinned the old wording (`tests/validate.test.cjs`, the track key "v") was updated to the shared wording.
- Checked and clean: `prop_bust.js`, `meter_gadget.js`, `character_stage.js`, `data.js`, `chapters.js`, `captions.js`, `core.js`, and
  every tool. The only remaining `JSON.stringify` calls are writes (the build's page text, the calibration files, the schema file, the
  regression report, the render summary) and a comparison of two storyboard copies in `tools/regress.cjs`.
- **Probe result (before the tests were written).** Every scene module, with a BigInt, a symbol and a function put in each leaf of its
  chameleon parameters (2,676 leaf-and-value combinations, each run with two word lists, the chameleon's words and an empty list: 5,352 plan() calls in the probe): no raw TypeError. The coordinator's lattice repro now gives `LatticeError: scene "lattice" colour: must be "by_wavelength"
  (the wavelength colour rule); you gave the big integer 10n`.

**2. Tests (`tests/describe-value.test.cjs`, now 18 tests).**
- A source scan: no file under `template/` (except `engine/math.js`) uses `JSON.stringify` outside whole-line comments; the whitelist
  for template files is empty. No tool uses `JSON.stringify` on a line that makes a message (the markers are "you gave", "must",
  "Error(", "throw", "fail(", "problem", "message"); the writes are whitelisted by name, each with its reason, and each file must still
  exist.
- Every scene module, with a BigInt, a symbol and a function in each leaf of its chameleon parameters (with the chameleon's words and
  with an empty list): it must give its own error class (a name ending in Error), never a TypeError.
- The lattice repro, as a test.
- tracks.js has no local describer.

**3. The surrogate cut (`template/engine/math.js`).** The cut is now on a code-point boundary: if the last kept unit is a high
surrogate, it is dropped too. Test: a long text ending in an emoji at the cut is well formed (`isWellFormed()`), and plain long text
is cut to 120 characters plus "...".

**4. The anchor wording.** An anchor JSON cannot write now reads "anchor (a value that cannot be written as JSON): ..." (the brackets
are added only for that case; ordinary anchors are printed as before). Test: `anchors.resolve({time: 1n}, ...)` and
`anchors.resolve({word: 'no', offset: 1n}, ...)`.

**5. The round-4 wording claim, corrected.** Section 22.14 said "existing messages for numbers and text are unchanged". The exact scope is:
for ordinary values under 120 characters the text is the same as before; longer text, lists and objects are cut with "..."; NaN and
Infinity now print by name where the old output said null; a function or a symbol now says what it is (it used to print "undefined" or
nothing); a BigInt gives the module's own error instead of a raw TypeError. (A symbol inside an object is still dropped by JSON, so such
an object prints as `{}`; see 22.14.)

**Checks (real output; one file at a time; foreground).** Logs `kit/render/stage2-logs/group-named-fix5-*.txt`.
- Non-browser, all pass: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18,
  meter-gadget 17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16,
  light-rays 20/20, lights 53/53, camera 72/72, camera-named 52/52, describe-value 18/18 (was 11), validate 92/92 (after one wording pin
  was updated, see above). Total 574.
- Browser, one file at a time, foreground (run after memory came back to 2.08 GB or more): build 20/20 (`group-named-fix5-build.txt`), render 10/10 (`group-named-fix5-render.txt`), regress 21/21 (`group-named-fix5-regress-test.txt`), chapter-tags 10/10 (`group-named-fix5-chapter-tags.txt`: "ℹ tests 10", "ℹ pass 10", "ℹ fail 0"). The chapter-tags run was moved to the background by the harness after three minutes; it finished with exit 0 and was not restarted. Total browser 61; grand total 635.
- Default regression, both runs, frozen reference, fresh folder `render/stage2-fix5-regress-default` (`group-named-fix5-regress-default.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "RUN tag-code RESULT: PASS: 73 of 73 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 2 of 2 runs passed."
- Rebuilt page: `node tools/build.cjs` (`group-named-fix5-build-page.txt`: "built ...\kit\build\chameleon.html (1762379 characters)", exit 0), then regress with `--cand build/chameleon.html --only main`, fresh folder `render/stage2-fix5-regress-rebuilt` (`group-named-fix5-regress-rebuilt.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 1 of 1 runs passed."
- Memory readings: 2.39 GB before the source edits; 2.17 GB before the non-browser files; 1.91 GB after them (below the floor, so no browser job was started then); 2.29 GB when it came back, and every browser job started at 2.08 GB or more (2.08 to 2.83 GB during the browser runs).

**Files changed in round 5:** `template/scenes/lattice.js`, `light_rays.js`, `interaction.js`, `layer_stack.js`, `character_pair.js`;
`template/engine/tracks.js`; `template/engine/math.js` (surrogate-safe cut); `template/engine/anchors.js` (the anchor wording);
`tests/describe-value.test.cjs` (7 new tests); `tests/validate.test.cjs` (one pinned wording updated); `README.md` (test counts: 635 in
twenty-three files, 574 without a browser); `reports/stage2-report.md` (this section, and the corrected wording in 22.14). Not committed,
not pushed.

### 22.16 Review round 6: every public name is text, or refused with the module's own error
The coordinator's sixth review found three things. (1) `tracks.value(Symbol('s'), 1)` threw a raw TypeError (the message's template
literal cannot take a symbol), and `tracks.value(Object.create(null), 1)` and `tracks.has(Object.create(null))` threw raw TypeErrors
(`hasOwnProperty.call` turns a null-prototype object into a key, which throws). (2) Wording in the round-5 record. (3) The 120-character
cut of a long value.

**1. The fix, by class.**
- `engine/math.js` has a new `ownName(obj, key)`: true only when `key` is text and `obj` has it as its own property. Any other value is
  simply not a name, so it gives false and never throws. Every own-property lookup of a received name now uses it: `tracks.value`, `tracks.has`,
  `tracks.define`, `tracks.defineAll` (via `define` and the plan's duplicate check), `timeline.register` (the module type), `timeline.planList`
  (the scene type), `colors.parseColor` (the colour names) and `camera` (the set names).
- `tracks.value` refuses a non-text name with the track error, naming the value: `no track named the big integer 10n (defined: ...)` for a
  BigInt, `no track named a symbol ...` for a symbol, `no track named {} ...` for a null-prototype object and for `{}`, `no track named a
  function ...` for a function.
- `tracks.compile` now refuses a name that is not text, with the track error ("a track needs a name (text, not empty); you gave ..."),
  where it used to write the name into its label without a check. Its label for a text name is still `track "name"`.
- The message embeds of the scenes (`lattice.js`, `light_rays.js`, `meter_gadget.js`: "no number track named ...") and of `lights.js`
  (the physics track) are guarded: each module's plan() refuses a track name that is not text before build() embeds it (for the scenes,
  `typeof params.track !== 'string'` in plan; for the lights, `typeof p.track !== 'string'` in physics()). Checked, not changed.
- The other message embeds that take a received value are guarded by a type check on the same line or the line before (for example the
  colour numbers and the "(got N)" messages after a typeof test, the names after a text test). Checked, not changed.

**2. Tests (`tests/describe-value.test.cjs`, now 24 tests).**
- For each of a symbol, a BigInt, a function, a null-prototype object, `{}` and `[]`: `tracks.define`, `tracks.has` (false), `tracks.value`,
  `tracks.compile`; `timeline.register` and `timeline.planList`; `colors.makePalette` and `colors.parseColor`; and the camera's start set and a
  key set. Each must give its module's own error (or false for `has`), never a TypeError.
- `ownName`: text only; a null-prototype object gives false.
- The source scan (see the next paragraph) and the scene-module probe (22.15) still pass.

**3. The source scan, narrowed (`tests/describe-value.test.cjs`).**
- The pattern now catches the dotted form and the bracket form (`JSON['stringify']`, JSON[`stringify`], and a space around the dot); a test
  checks the pattern itself on both forms and on look-alike names.
- The tool whitelist names an exact line, not a file. It has one entry: `tools/render.cjs`, the line
  `throw new Error('worker failed: ' + JSON.stringify(failed));`. Its reason is corrected: the render worker failed, and "failed" is the
  worker's own list of internal errors, not a received storyboard value. A test checks that the line occurs exactly once in the file, so a
  new message-building use there would fail the scan. The other tool uses of JSON.stringify (build, calibrate, schema, regress, render's
  summary) are writes or comparisons and carry no message word, so the scan does not flag them and they need no entry.
- **Limit, stated in the test header.** The scan does not catch `String(x)` applied to a received value: String cannot be told from
  `String()` of a developer's own text without a type analysis. The engine checks each received value's type before it is put in a
  message (see 22.15 and this section); the scan does not prove it by itself.

**4. Wording corrections (the round-5 record).**
- Seven scene-module uses were replaced, not six: lattice 1, light_rays 1, interaction 1, layer_stack 1, character_pair 3 (colour, twice,
  and the kind). Total 7.
- The probe count: 2,676 leaf-and-value combinations, each run with two word lists (the chameleon's words and an empty list), which is
  5,352 plan() calls.
- The undefined case: a tracks "v" of undefined used to read "(you gave a undefined)" and now reads "(you gave undefined)".

**5. Limit: the 120-character cut (stated, not changed).** A long anchor or value is cut at 120 characters, so the tail of a very long
text, list or object is lost from its message (the message ends with "..."). The path and the start of the value are kept.

**Checks after round 6 (real output; one file at a time; foreground; logs `kit/render/stage2-logs/group-named-fix6-*.txt`).**
- Non-browser, all pass: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18,
  meter-gadget 17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16,
  light-rays 20/20, lights 53/53, camera 72/72, camera-named 52/52, describe-value 24/24 (was 18), validate 92/92. Total 580.
- Browser, one file at a time, foreground: build 20/20 (`group-named-fix6-build.txt`), render 10/10 (`group-named-fix6-render.txt`),
  regress 21/21 (`group-named-fix6-regress-test.txt`), chapter-tags 10/10 (`group-named-fix6-chapter-tags.txt`: "ℹ tests 10", "ℹ pass 10",
  "ℹ fail 0"). The chapter-tags run was moved to the background by the harness after three minutes; it finished with exit 0 and was not
  restarted. Total browser 61; grand total 641.
- Default regression, both runs, frozen reference, fresh folder `render/stage2-fix6-regress-default` (`group-named-fix6-regress-default.txt`):
  "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "RUN tag-code RESULT: PASS: 73 of 73 frames passed
  (tolerance 0, max 0% pixels)"; "REGRESS PASS: 2 of 2 runs passed."
- Rebuilt page: `node tools/build.cjs` (`group-named-fix6-build-page.txt`: "built ...\kit\build\chameleon.html (1762926 characters)", exit 0),
  then regress with `--cand build/chameleon.html --only main`, fresh folder `render/stage2-fix6-regress-rebuilt`
  (`group-named-fix6-regress-rebuilt.txt`): "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 1 of 1 runs passed."
- Memory before each check: 2.36 to 3.07 GB free (above the 2 GB floor). Memory was 2.52 GB before the non-browser files.

**Files changed in round 6:** `template/engine/math.js` (`ownName`); `template/engine/tracks.js` (`value`, `has`, `define`, `defineAll`,
`compile`: names checked and described); `template/engine/timeline.js` (`register`, `planList`: `ownName`); `template/engine/colors.js`
(`parseColor`: `ownName`); `template/engine/camera.js` (set-name lookup: `ownName`); `tests/describe-value.test.cjs` (7 new name tests; the
narrowed scan and its pattern test); `README.md` (test counts: 641 in twenty-three files; 580 without a browser); `reports/stage2-report.md`
(this section, and the corrections in 22.15). Not committed, not pushed.

### 22.17 Review round 7 (the last allowed round of the cap): the type test comes first, one probe over every entry point
The coordinator's seventh review found that `lights.js` `num()` compared a value (`v > min`) before testing its type, so a Symbol or a
null-prototype object threw a raw TypeError (78 cases in the probe). The fix is the same one used in camera.js: the type is tested first.

**1. The probe (`tests/describe-value.test.cjs`, "every public entry point ... (the probe)").** Each leaf of each chameleon section is set
to each of eight odd values (a Symbol, a null-prototype object, 10n, a function, `{}`, `[]`, null, undefined), and the entry point is
called. Every outcome must be "no throw", or an error whose class name ends in Error and is not a TypeError. The probe covers:
`lights.plan` (the lights section), `camera.plan` (the camera section, the sets, the words), `tracks.plan`, `timeline.planList` (the scenes
list), each scene module's `plan` (all eight), `validateStoryboard` (the whole storyboard), and, one value at a time, `anchors.resolve`,
`colors.parseColor`, `colors.parseTextColor`, `colors.makePalette` (name and list), `tracks.value`, `tracks.has`, `tracks.compile`,
`tracks.define`, and `timeline.register`. It makes about 42,500 calls and takes about 42 seconds. Before the fixes it found 4,347
raw TypeErrors (lights 78 at the first run, and words 165 from a null-prototype word text); after them, zero.

**2. What was fixed.**
- `template/engine/lights.js` `num()`: the type test is first (`typeof v !== 'number' || !Number.isFinite(v)`), then the bounds. A value that
  is not a number now reads "must be a number (you gave ...)", as in camera.js. Five existing lights expectations were updated to that
  wording (the blend and ambient text cases, and the Infinity, -Infinity and NaN cases), and one in describe-value (the BigInt blend).
- `template/engine/anchors.js` `flatten()`: a caption word's text is tested before it is read (`String(w.text)` used to throw on a
  null-prototype object). A word whose text is not text is refused with an AnchorError that names it ("caption word N: its "text" must be text").
- `template/engine/timeline.js`: the `entry.set` lookup uses `M.ownName` (it was `Object.prototype.hasOwnProperty.call`, safe only because
  `typeof` was tested first; now every lookup of a name goes through `ownName`, as 22.16 says). The `types` registry is `Object.create(null)`:
  `register({type: '__proto__', ...})` used to change the prototype of the `types = {}` object (the out-of-scope note from the review). Now it
  is an ordinary entry; a test checks the prototype is unchanged. `tools/scene-modules.cjs` `typeMap()` is also `Object.create(null)`, to match.
- `template/engine/tracks.js`: two blank lines left after the local describer was removed (round 6) are now one.

**3. Not probed, with the reason (also in the test's comment).**
- `captions.js` and `chapters.js`: page code that runs only after `data.js` has accepted the storyboard. `data.js` shows the message box and
  stops before them, so they never receive an unchecked value. Their functions also need a browser style object, and their word input is the
  `[text, start, end]` shape built from the checked words. Not probed.
- `data.js`: runs at page load on `window.STORYBOARD`; its check is `tools/storyboard.cjs`, which the probe covers (`validateStoryboard`).
- `chameleon.js`: makes geometry from fixed numbers; it takes no received storyboard value.

**4. Limits of the source scan (stated in the test header; also here).** The scan does NOT catch: an aliased use (`const J = JSON; J.stringify(v)`);
a tool message split across lines (the JSON.stringify call on one line, the message words on another); a message whose words are not in its
MESSAGE pattern; a helper with a different name that wraps JSON.stringify where the wrapper is called. It also does not catch `String(x)`
on a received value. It is a guard against the common mistake; the behaviour probe in 22.17 item 1 is the check of behaviour.

**5. Other limits (report only).**
- The 120-character cut of a value (22.16 item 5) still loses the tail of a very long value.
- A symbol inside an object is dropped by JSON, so such an object prints as `{}` (22.14).
- `tracks.evaluate(track, t)` is not probed with odd times; the camera's `update(t)` checks its time (22.13), the tracks evaluator is page code
  that receives validated times from the scene modules.

**Checks after round 7 (real output; one file at a time; foreground; logs `kit/render/stage2-logs/group-named-fix7-*.txt`).**
- Non-browser, all pass: anchors 33/33, colors 33/33, tracks 28/28, wavelength-track 12/12, storyboard 21/21, prop-bust 18/18,
  meter-gadget 17/17, timeline 15/15, interaction 17/17, character-stage 19/19, layer-stack 18/18, character-pair 20/20, lattice 16/16,
  light-rays 20/20, lights 53/53, camera 72/72, camera-named 52/52, describe-value 26/26 (was 24), validate 92/92. Total 582.
- Browser, one file at a time, foreground: build 20/20 (`group-named-fix7-build.txt`), render 10/10 (`group-named-fix7-render.txt`), regress 21/21
  (`group-named-fix7-regress-test.txt`), chapter-tags 10/10 (`group-named-fix7-chapter-tags.txt`: "ℹ tests 10", "ℹ pass 10", "ℹ fail 0").
  The chapter-tags run was moved to the background by the harness; it finished with exit 0 and was not restarted. Total browser 61; grand total 643.
- Default regression, both runs, frozen reference, fresh folder `render/stage2-fix7-regress-default` (`group-named-fix7-regress-default.txt`):
  "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "RUN tag-code RESULT: PASS: 73 of 73 frames passed
  (tolerance 0, max 0% pixels)"; "REGRESS PASS: 2 of 2 runs passed."
- Rebuilt page: `node tools/build.cjs` (`group-named-fix7-build-page.txt`: "built ...\kit\build\chameleon.html (1763699 characters)", exit 0), then
  regress with `--cand build/chameleon.html --only main`, fresh folder `render/stage2-fix7-regress-rebuilt` (`group-named-fix7-regress-rebuilt.txt`):
  "RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)"; "REGRESS PASS: 1 of 1 runs passed."
- Memory before each check: 2.57 to 2.78 GB free (above the 2 GB floor). No job was killed; the chapter-tags run was moved to the background
  and was not restarted.

**Files changed in round 7:** `template/engine/lights.js` (`num`); `template/engine/anchors.js` (`flatten`); `template/engine/timeline.js`
(`types` null-prototype; `entry.set` via `ownName`); `template/engine/tracks.js` (blank lines); `tools/scene-modules.cjs` (`typeMap` null-prototype);
`tests/describe-value.test.cjs` (the probe, the registry test, the limits in the header; 26 tests); `tests/lights.test.cjs` (five expectations
updated to the type-first wording); `README.md` (test counts: 643 in twenty-three files; 582 without a browser); `reports/stage2-report.md`
(this section). Not committed, not pushed.


## 23. Strict mode (`--strict`): the handoff's overlap, scene-length and coverage rules

### 23.1 What was built (plain language)

- `kit/tools/validate.cjs` takes `--strict`, before or after the file. Without it, the validator does what it did before.
- `kit/tools/validate-strict.cjs` (new) holds the strict rules: overlap, scene length, and coverage, checked both as continuous time and at every frame.
- Strict mode runs the normal checks first, then the strict rules on the same storyboard.
- Two optional scene flags: `"overlap": true` (the handoff's name) and `"length_ok": true` (my name, because the handoff does not name one).
  The page and normal mode accept both flags (they must be `true` or `false`), and the page ignores them for drawing (fix round 1, 23.11).
- Strict problems are printed in the same form as the others (`PATH: what is wrong`), counted in the same total, and give exit 1.
  A storyboard that passes gives exit 0 and an OK line that ends with "Strict checks (--strict) passed."
- `README.md` has a "Strict mode" section with the line "Stage 4 must call the validator with --strict", the rules and defaults,
  and the chameleon's failure.
- The chameleon storyboard is not changed. It passes normal mode and fails strict mode, on purpose.

### 23.2 The rules, and which numbers are the handoff's and which are mine

| Rule | Value | Where it comes from |
|---|---|---|
| Overlap needs a flag | the later-listed scene of the pair has `"overlap": true` | Flag name from the handoff (02, "Known risks and tips"). The handoff says "a scene may overlap the previous scene only if it has the flag". I applied it to every earlier-listed scene, not only the one right before it (stricter). This is my reading. |
| Overlap length (with the flag) | at most **4 s** | The handoff's own default, which it says to flag. Not my choice. |
| Scenes shown at once | at most **2** | The handoff ("rejects an overlap of more than two scenes at once"). |
| Scene length | at least **1 s** and at most **20 s** | The handoff's defaults ("these two numbers are your defaults; flag them"). They are defaults, not measured limits. |
| Length flag | `"length_ok": true` exempts both limits | Flag name is **mine** (the handoff names none). Exempting both limits follows the handoff's "unless flagged" wording. |
| Flag values | `true` or `false` only; anything else is refused at the flag's path | **Mine** (fix round 1). Refused by the page's scene check, so normal mode and `--strict` both report it. |
| Continuous coverage | no part of 0 to `meta.duration` without a scene shown in it | The handoff. A gap is reported with its start and end. |
| Frame coverage | every frame k is drawn: frame k is at k / `meta.fps`, for k from 0 to round(duration × fps) − 1 | **Mine** (fix round 2). The renderer's own frame times (`tools/render.cjs`). Scenes that only touch on a frame time leave that frame empty, so the continuous check alone was not enough. |
| Frame limit | the frame check runs up to 2,000,000 frames | **Mine.** Longer videos are listed under "Not checked". |
| Float tolerance | 0.000001 s | **Mine.** A length or overlap within it of a limit is not a problem; a gap shorter than it is not a gap. |
| Counting inside the video | overlaps and crowding counted from 0 to `meta.duration` | **Mine.** |
| "Shown" rule | `from < t < to`, and t = 0 for a scene that starts at 0 | The page's own rule (`engine/timeline.js`, `build().update`), with the windows from the page's own `planList`. |
| Bad words | strict window checks listed under "Not checked", not reported | The task. |

The README table gives the same split.

### 23.3 Fixtures (`tests/fixtures/strict-storyboards/`) and the expected table

Each fixture is a patch on the chameleon that replaces the scene list. The scenes are copies of the chameleon's own scenes with new
windows, so their parameters are valid. Since fix round 2, the boundaries between scenes in the valid fixtures are 0.1 s overlaps with
`"overlap": true` on the later scene, not exact touches. `expected.json` is the table: the exit code in each mode, and each strict
problem's path and message. The test `tests/validate-strict.test.cjs` checks all of it, and checks that the number of problem lines is exact.

| Fixture | Normal exit | Strict exit | Strict problems (count and paths) | What it is |
|---|---|---|---|---|
| `00-valid-strict` | 0 | 0 | 0 (none) | valid: five scenes, every boundary a 0.1 s flagged overlap, lengths 1 s to 20 s, every frame drawn; passes both modes |
| `01-overlap-without-flag` | 0 | 1 | 1 (`scenes[2].overlap`) | 2 s overlap of layer_stack and character_pair with no flag |
| `02-overlap-longer-than-4s` | 0 | 1 | 1 (`scenes[2].window`) | flagged overlap of 5 s (longer than the 4 s limit) |
| `03-three-scenes-at-once` | 0 | 1 | 1 (`scenes[2].window`) | three scenes shown together from 11.2 s to 12 s; every pair overlap is flagged and at most 1 s; meter_gadget and prop_bust are exactly 20 s |
| `04-scene-shorter-than-1s` | 0 | 1 | 1 (`scenes[0].window`) | character_stage lasts 0.5 s with no flag |
| `05-scene-longer-than-20s-without-flag` | 0 | 1 | 1 (`scenes[0].window`) | character_stage lasts 21 s with no flag |
| `06-scene-longer-than-20s-with-flag` | 0 | 0 | 0 (none) | the same 21 s scene with "length_ok": true: passes both modes |
| `07-gap-in-the-middle` | 0 | 1 | 1 (`scenes`) | nothing shown from 25 s to 26 s (a continuous gap; the frames inside it are not reported again) |
| `08-gap-at-the-start` | 0 | 1 | 1 (`scenes`) | nothing shown from 0 s to 1 s |
| `09-gap-at-the-end` | 0 | 1 | 1 (`scenes`) | nothing shown from 58 s to the end (61.03 s) |
| `10-several-strict-errors` | 0 | 1 | 3 (`scenes[3].window`, `scenes[4].window`, `scenes[1].overlap`) | three strict errors at once (a short scene, a long scene, an overlap with no flag); exactly 3 problem lines |
| `11-valid-overlap-flagged` | 0 | 0 | 0 (none) | a 1 s overlap with "overlap": true on the later scene: passes both modes |
| `12-flag-not-true-or-false` | 1 | 1 | 2 (`scenes[1].overlap`, `scenes[1].overlap`) | overlap: "yes" is refused by the page (normal mode and strict mode); strict mode counts it as not set (2 problem lines in strict mode) |
| `13-touch-on-a-frame-time` | 0 | 1 | 1 (`scenes`) | character_stage ends at 12 s and layer_stack starts at 12 s: frame 360 (12 s) is drawn by no scene |
| `14-touch-off-a-frame-time` | 0 | 0 | 0 (none) | the same touch at 12.01 s, which is not a frame time at 30 fps: every frame is drawn; passes both modes |
| `15-tiny-overlap-fix` | 0 | 0 | 0 (none) | the fix for 13: layer_stack starts 0.2 s early with "overlap": true; passes both modes |

Sixteen fixtures: five pass strict mode (00, 06, 11, 14 and 15), eleven fail it. Only fixture 12 (the flag set to `"yes"`) fails normal mode.
Every fixture except 12 passes normal mode, the flagged ones included (normal mode accepts the flags).

### 23.4 Worked example: the chameleon in strict mode (real output)

This is the output of `node tools/validate.cjs storyboards/chameleon/storyboard.json --strict`, on stderr, exit 1. It is
pinned in `tests/fixtures/strict-storyboards/chameleon-strict.expected.txt`, and the test compares it line for line.
It has 43 problem lines, the same count as before fix round 2.

```
storyboards/chameleon/storyboard.json has 43 problem(s). Each line is PATH: what is wrong and what is allowed.
  - scenes[0].window: lasts 23.8 s (from 16.4 s to 40.2 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[1].window: lasts 23.8 s (from 16.4 s to 40.2 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[2].window: lasts 62 s (from 0 s to 62 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[5].window: lasts 62 s (from 0 s to 62 s). A scene may last at most 20 s, unless it has "length_ok": true.
  - scenes[1].overlap: is shown at the same time as scenes[0] (lattice) from 16.4 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[1].window: overlaps scenes[0] (lattice) for 23.8 s (from 16.4 s to 40.2 s). An overlap may be at most 4 s.
  - scenes[2].overlap: is shown at the same time as scenes[0] (lattice) from 16.4 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[2].window: overlaps scenes[0] (lattice) for 23.8 s (from 16.4 s to 40.2 s). An overlap may be at most 4 s.
  - scenes[3].overlap: is shown at the same time as scenes[0] (lattice) from 38.2 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[4].overlap: is shown at the same time as scenes[0] (lattice) from 38.2 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].overlap: is shown at the same time as scenes[0] (lattice) from 16.4 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].window: overlaps scenes[0] (lattice) for 23.8 s (from 16.4 s to 40.2 s). An overlap may be at most 4 s.
  - scenes[6].overlap: is shown at the same time as scenes[0] (lattice) from 16.4 s to 19.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[2].overlap: is shown at the same time as scenes[1] (light_rays) from 16.4 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[2].window: overlaps scenes[1] (light_rays) for 23.8 s (from 16.4 s to 40.2 s). An overlap may be at most 4 s.
  - scenes[3].overlap: is shown at the same time as scenes[1] (light_rays) from 38.2 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[4].overlap: is shown at the same time as scenes[1] (light_rays) from 38.2 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].overlap: is shown at the same time as scenes[1] (light_rays) from 16.4 s to 40.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].window: overlaps scenes[1] (light_rays) for 23.8 s (from 16.4 s to 40.2 s). An overlap may be at most 4 s.
  - scenes[6].overlap: is shown at the same time as scenes[1] (light_rays) from 16.4 s to 19.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[3].overlap: is shown at the same time as scenes[2] (character_stage) from 38.2 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[3].window: overlaps scenes[2] (character_stage) for 8.8 s (from 38.2 s to 47 s). An overlap may be at most 4 s.
  - scenes[4].overlap: is shown at the same time as scenes[2] (character_stage) from 38.2 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[4].window: overlaps scenes[2] (character_stage) for 8.8 s (from 38.2 s to 47 s). An overlap may be at most 4 s.
  - scenes[5].overlap: is shown at the same time as scenes[2] (character_stage) from 0 s to 61.03 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].window: overlaps scenes[2] (character_stage) for 61.03 s (from 0 s to 61.03 s). An overlap may be at most 4 s.
  - scenes[6].overlap: is shown at the same time as scenes[2] (character_stage) from 5.6 s to 19.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[6].window: overlaps scenes[2] (character_stage) for 13.6 s (from 5.6 s to 19.2 s). An overlap may be at most 4 s.
  - scenes[7].overlap: is shown at the same time as scenes[2] (character_stage) from 44.6 s to 56.6 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[7].window: overlaps scenes[2] (character_stage) for 12 s (from 44.6 s to 56.6 s). An overlap may be at most 4 s.
  - scenes[4].overlap: is shown at the same time as scenes[3] (meter_gadget) from 38.2 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[4].window: overlaps scenes[3] (meter_gadget) for 8.8 s (from 38.2 s to 47 s). An overlap may be at most 4 s.
  - scenes[5].overlap: is shown at the same time as scenes[3] (meter_gadget) from 38.2 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].window: overlaps scenes[3] (meter_gadget) for 8.8 s (from 38.2 s to 47 s). An overlap may be at most 4 s.
  - scenes[7].overlap: is shown at the same time as scenes[3] (meter_gadget) from 44.6 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].overlap: is shown at the same time as scenes[4] (prop_bust) from 38.2 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[5].window: overlaps scenes[4] (prop_bust) for 8.8 s (from 38.2 s to 47 s). An overlap may be at most 4 s.
  - scenes[7].overlap: is shown at the same time as scenes[4] (prop_bust) from 44.6 s to 47 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[6].overlap: is shown at the same time as scenes[5] (interaction) from 5.6 s to 19.2 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[6].window: overlaps scenes[5] (interaction) for 13.6 s (from 5.6 s to 19.2 s). An overlap may be at most 4 s.
  - scenes[7].overlap: is shown at the same time as scenes[5] (interaction) from 44.6 s to 56.6 s, but this scene has no "overlap": true flag. A scene may overlap a scene listed before it only with that flag.
  - scenes[7].window: overlaps scenes[5] (interaction) for 12 s (from 44.6 s to 56.6 s). An overlap may be at most 4 s.
  - scenes[7].window: more than 2 scenes are shown at one moment in the stretch from 5.6 s to 56.6 s (scenes shown anywhere in this stretch: scenes[0] (lattice), scenes[1] (light_rays), scenes[2] (character_stage), scenes[3] (meter_gadget), scenes[4] (prop_bust), scenes[5] (interaction), scenes[6] (layer_stack), scenes[7] (character_pair)). The most shown at one moment is 6, from 38.2 s to 40.2 s. At most 2 may be shown at one moment.
```

What it says, in plain words:
- The two scenes that start at 16.4 s (`lattice` and `light_rays`) overlap for 23.8 s, and neither carries the flag. The later one needs the flag, and it is also too long.
- `character_stage` and `interaction` run from 0 s to 62 s. That is longer than 20 s (no flag), and it runs past the end of the video (61.03 s).
- `meter_gadget`, `prop_bust` and `character_pair` overlap other scenes with no flag, and some of those overlaps are longer than 4 s.
- More than two scenes are shown at one moment in the stretch from 5.6 s to 56.6 s. The most shown at one moment is six, and that happens only from
  38.2 s to 40.2 s (the scenes `lattice`, `light_rays`, `character_stage`, `meter_gadget`, `prop_bust` and `interaction`). Elsewhere in the stretch
  three to five are shown. The line's path is `scenes[7]`, the scene that started last in the stretch.
- Nothing is reported under coverage: the two 0-to-62 s scenes cover the whole video, so every frame is drawn.
- Nothing is under "Not checked": every window resolves, and the caption words have no problems.

### 23.5 Normal mode (evidence)

- Before any edit, I recorded the normal-mode output (stdout, stderr and exit code) of all 25 entries in `tests/fixtures/broken-storyboards/`
  (24 patch files and the bad-JSON text file). The record is `tests/fixtures/strict-storyboards/normal-mode-snapshot.json`.
  After fix round 2 the output is still byte-identical to the record (checked with `cmp`). The test `tests/validate-strict.test.cjs` repeats the comparison.
- The chameleon in normal mode: the same OK line as before (`OK: storyboards/chameleon/storyboard.json is valid (8 scenes, 165 words, 61.03 s, 32 camera keys).`), exit 0.
- No broken fixture uses the two flags, and no broken fixture has an unknown field whose name is within two edits of a flag name, so the
  near-miss hint (fix round 2) changes none of the 25 outputs.
- **Change to normal-mode output, on purpose (strict mode change):** the usage text. It now shows `[--strict]` and a line about it. An unknown
  option (for example `--bogus`) prints `Unknown option "--bogus"...` before the usage text. The exit code is still 2.
- **Normal mode accepts the two flags (fix round 1).** Before, a flagged scene was refused as an unknown field.

### 23.6 Checks run (real output)

Non-browser node test files, each run alone with `node --test`, from the kit folder, after fix round 2. Logs:
`kit/render/stage2-logs/group-strict-mode-fix2-node-<name>.txt`, summary in `group-strict-mode-fix2-node-summary.txt`.

| Test file | Tests | Pass | Fail |
|---|---|---|---|
| `tests/anchors.test.cjs` | 33 | 33 | 0 |
| `tests/colors.test.cjs` | 33 | 33 | 0 |
| `tests/tracks.test.cjs` | 28 | 28 | 0 |
| `tests/wavelength-track.test.cjs` | 12 | 12 | 0 |
| `tests/storyboard.test.cjs` | 21 | 21 | 0 |
| `tests/prop-bust.test.cjs` | 18 | 18 | 0 |
| `tests/meter-gadget.test.cjs` | 17 | 17 | 0 |
| `tests/timeline.test.cjs` | 19 | 19 | 0 |
| `tests/interaction.test.cjs` | 17 | 17 | 0 |
| `tests/character-stage.test.cjs` | 19 | 19 | 0 |
| `tests/layer-stack.test.cjs` | 18 | 18 | 0 |
| `tests/character-pair.test.cjs` | 20 | 20 | 0 |
| `tests/lattice.test.cjs` | 16 | 16 | 0 |
| `tests/light-rays.test.cjs` | 20 | 20 | 0 |
| `tests/lights.test.cjs` | 53 | 53 | 0 |
| `tests/camera.test.cjs` | 72 | 72 | 0 |
| `tests/camera-named.test.cjs` | 52 | 52 | 0 |
| `tests/describe-value.test.cjs` | 26 | 26 | 0 |
| `tests/validate.test.cjs` | 92 | 92 | 0 |
| `tests/validate-strict.test.cjs` | 34 | 34 | 0 |

Total: 620 tests in the 20 files above, all passing.

Browser files, each run alone in the foreground after fix round 2. Free memory before each: 2.53 GB (build), 2.46 GB (render), 2.66 GB (regress),
2.11 GB (chapter-tags), 2.35 GB (default regress), 2.28 GB (rebuild). Logs: `kit/render/stage2-logs/group-strict-mode-fix2-browser-<name>.txt`.

| Browser test file | Tests | Pass | Fail | Note |
|---|---|---|---|---|
| `tests/build.test.cjs` | 20 | 20 | 0 | foreground |
| `tests/render.test.cjs` | 10 | 10 | 0 | foreground |
| `tests/regress.test.cjs` | 21 | 21 | 0 | foreground |
| `tests/chapter-tags.test.cjs` | 10 | 10 | 0 | moved to the background by the tool after 180 s (not restarted, not killed); it ran to the end and passed |

Regression runs (`node tools/regress.cjs`):
- Default, both runs, `--storyboard storyboards/chameleon/storyboard.json`, into `kit/render/fix2-regress-default-20261106-223229`:
  main 22 of 22 frames passed, tag-code 73 of 73 frames passed (tolerance 0). `REGRESS PASS: 2 of 2 runs passed.`
- Rebuilt page: `node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json` (exit 0), then
  `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --cand build/chameleon.html --only main` into
  `kit/render/fix2-regress-rebuilt-20261106-223317`: main 22 of 22 frames passed (tolerance 0). `REGRESS PASS: 1 of 1 runs passed.`
- Flagged storyboard (build only, no render): a copy of the chameleon with `"overlap": true` on `scenes[1]`, in the system temp folder.
  `validate.cjs` says OK (exit 0); `build.cjs` built it (exit 0). The real storyboard was not changed.

### 23.7 Limits

- **Flags are not drawn.** The page reads the two flags only to check them. A flagged storyboard is built and drawn the same as without the flags
  (tested in `tests/timeline.test.cjs`). The flagged storyboard was built, not rendered, so no picture comparison was made for it.
- **Frame coverage uses `meta.fps`.** Frames are the renderer's own times (k / fps), so a touch that is a frame time at one frame rate can be fine at
  another (`tests/validate-strict.test.cjs` checks this with 12.04 s at 25 fps and 30 fps). The check covers up to 2,000,000 frames.
- **Strict lines repeat per pair.** Each overlapping pair gets its own line (two lines when the later scene lacks the flag and the
  overlap is too long). The chameleon's lines are that repetition. They are not merged.
- **A crowded stretch names the union.** The "scenes shown anywhere in this stretch" list is every scene shown in the stretch. The
  "most shown at one moment" gives the peak and the time range where it happens. The path is the scene that started last in the stretch.
- **Only inside the video.** Overlaps, crowding and coverage stop at `meta.duration`. A scene's length is its window as written.
- **Words.** The windows use the caption words. A word problem puts every strict window check under "Not checked".
- **Messages cut at 120 characters.** An anchor in an error message is shown as JSON, cut at 120 characters with `...`. The cut is in
  `describeValue` in `engine/math.js`, which `anchors.js` uses for its messages (the task said `anchors.js` `show()`; `show()` calls
  that function). The anchor itself is checked in full. This limit is also in the README Anchors section.
- **Unknown-field message (out-of-scope note, kept).** The unknown-field message in `engine/timeline.js` lists only `type, window, set, params`,
  not `overlap` and `length_ok`. That is deliberate: the list is the same text as before, so the 25 broken-storyboards outputs stay byte-identical.
  The one improvement made without changing those outputs: a near miss of a flag name (within two edits, for example `overlp` or `lenght_ok`)
  gets the hint `Did you mean "overlap"?`. Any other unknown field gets the message as before.
  Reviewer notes (recorded, not changed): (a) the hint also fires for `overlay` (one edit from `overlap`), because the rule is "within two edits",
  so by design an unknown field such as `overlay` now gets the hint where HEAD gave the plain message. That changes that output against HEAD;
  no existing broken fixture has such a field, and the 25 broken outputs are still byte-identical. (b) `inReportedGap` counts a frame at exactly the
  END of a reported gap as part of the gap, so the first run skips that frame. If the gap is fixed by extending the earlier scene to touch the later
  one exactly at the old gap end, the next run reports that touch frame (the fix takes two steps). Left as it is: the frame is real, and reporting it
  in the first run would repeat the gap line. The advice text tells the user to add the overlap flag, which avoids the second step.
- **Floats.** Tolerance is 0.000001 s (see 23.2).
- **No picture checks** for the strict rules. Nothing here looks at the frames.

### 23.8 Not checked, or unsure

- "Previous scene" in the handoff: I read it as any earlier-listed scene. If Jacob means only the scene right before, the rule is narrower and the chameleon's count changes.
- `length_ok` also exempts short scenes. The handoff's "unless flagged" covers both limits, but a short scene with a flag is not a case the handoff describes.
- The frame check is my rule, not the handoff's. It follows the renderer's frame times and the page's shown rule. If the renderer ever draws frames differently, the check must follow it.
- The in-process tests cover odd flag values, a null window, a bad caption word, an unresolved window, the frame rate, and the touch cases. They do not fuzz the strict checks.

### 23.9 Files changed (in this group, after fix round 2)

- `kit/tools/validate-strict.cjs` (new): the strict rules, now with the frame-time coverage check and the peak range in the crowding message.
- `kit/tools/validate.cjs`: `--strict` parsing, the strict branch, the usage text; `--help` combined with another option now says it must be given alone.
- `kit/template/engine/timeline.js`: accepts `overlap` and `length_ok` (booleans only), ignores them for drawing; the near-miss hint in the unknown-field message (the message is otherwise unchanged).
- `kit/tools/make-storyboard-schema.cjs` and `kit/schema/storyboard.schema.json` (the flags, from fix round 1; unchanged in round 2).
- `kit/tests/timeline.test.cjs`: 19 tests (the near-miss hint test added in round 2).
- `kit/tests/validate-strict.test.cjs` (new): 34 tests (help combined with another option; frame rate; the chameleon wording).
- `kit/tests/fixtures/strict-storyboards/`: 16 patch files (00 to 15, rewritten in round 2), `expected.json` (rewritten), `normal-mode-snapshot.json` (unchanged), `chameleon-strict.expected.txt` (re-pinned).
- `kit/package.json` (test line, from before).
- `kit/README.md`: the strict section (coverage row, frame coverage bullet, the crowding sentence, the near-miss hint); test counts (681 tests in 24 files, 620 without a browser).
- `kit/reports/stage2-report.md`: this section 23.
- `kit/render/stage2-logs/group-strict-mode-fix2-*`: the logs.
- Not touched: `storyboards/chameleon/storyboard.json`, the render_test folder, the Pexels repo, `tools/storyboard.cjs`, `tools/regress.cjs`, `tools/build.cjs`.

### 23.10 The three wording items from the last review

- **Lights message.** The README Lights section gives `lights.X: must be a number (you gave ...)`, with the real examples `lights.blend: must be a number (you gave "x")` and `lights.moods[0].ambient: must be a number (you gave [1])` (both checked by running the validator).
- **Old tracks wording (section 20.12, item 2).** A status note follows it, pointing to 22.15. The current wording for a list is `"v" must be a number (you gave [1])`.
- **120-character cut.** Added to the README Anchors section and to 23.7 above.

### 23.11 Fix round 1: the page accepts the two flags

- **Why.** A stage 4 storyboard that uses `overlap` or `length_ok` passed `--strict`, but the page and normal mode refused it as an unknown scene field.
- **What changed.** `engine/timeline.js` (`planList`) accepts `overlap` and `length_ok` as optional fields. A value that is not `true` or `false` is refused
  at the flag's own path. The flags are not passed to the scene module, so drawing is unchanged. The schema generator adds the two flags as optional booleans.
- **Fixtures.** Fixtures 02, 03, 06 and 11 pass normal mode. Fixture 12 ("yes") is refused in both modes.
- **Checks.** Non-browser node tests, browser tests and the regress runs passed (see the fix round 1 logs, `group-strict-mode-fix1-*`).

### 23.12 Fix round 2 (review round 1 of strict mode): the record

The reviewer's findings, and what was done for each:

1. **"Six scenes are shown at once from 5.6 s to 56.6 s" was wrong.** The stretch from 5.6 s to 56.6 s is where MORE THAN TWO scenes are shown
   (it is not six throughout). The most shown at one moment is six, and only from 38.2 s to 40.2 s. An independent recount (splitting the
   time at every window edge) confirms it: 3 to 5 scenes are shown in the rest of the stretch. The tool's message now gives the peak and its
   time range (`The most shown at one moment is 6, from 38.2 s to 40.2 s.`). The docs (README and 23.4) say the same. The pinned file changed
   only on that line; its count of 43 problem lines did not change.
2. **Touching scenes leave a frame empty.** "Scenes that touch leave no gap" was false for drawn output: the page draws a scene only for
   `from < t < to`, so two scenes that touch at t leave t with nothing drawn, and the renderer draws frame k at k / fps (12 s at 30 fps is
   frame 360). Decision: coverage is checked at every frame as well as continuously. The frame times are k / `meta.fps` for k from 0 to
   round(duration × fps) − 1, exactly as `tools/render.cjs` computes them. An undrawn frame is reported (path `scenes`) with its time, the
   two scenes, and the advice (make the later one start slightly earlier AND add `"overlap": true`, or move the shared boundary to a time that is not a frame time). Frames inside a continuous
   gap that is already reported are not reported again. Continuous gaps are still reported as before.
   Fixtures: the valid and the other fixtures no longer rely on exact touches (the boundaries are 0.1 s flagged overlaps). New fixtures:
   13 (touch at 12 s, a frame time: fails), 14 (touch at 12.01 s, not a frame time at 30 fps: passes), 15 (the fix for 13: a 0.2 s flagged
   overlap: passes). A unit test shows the frame rate decides: a touch at 12.04 s passes at 30 fps and fails at 25 fps (frame 301).
   Effect on the chameleon: none in count. Its `character_stage` covers the whole video, so no frame is empty. The pinned file is unchanged
   apart from the stretch line in finding 1.
3. **`--help --strict` said "Unknown option".** It now says `"--help" must be given alone: it prints the usage and does nothing else.`
   (exit 2). A test covers `--help` with `--strict`, `--strict` with `--help` and `-h` with a file.
4. **Out-of-scope note: the unknown-field message does not list the flags.** Kept as it was for the byte-identical broken outputs, but a
   near miss of a flag name now gets a hint (`Did you mean "overlap"?`). The rest is unchanged. Recorded in 23.7.

Wording round (the reviewer approved the logic; wording only):
- Advice text for a touch on a frame time. Before (in tools/validate-strict.cjs, the test, README and this report): `Make scenes[1] start slightly earlier, or overlap them with "overlap": true on scenes[1].`
  This was misleading: an earlier start with no flag makes a new strict error (`scenes[1].overlap`). After: `Make scenes[1] start slightly earlier AND add "overlap": true on scenes[1], or move the shared boundary to a time that is not a frame time (as fixture 14 does).`
  Updated in the message, in the test assertion (validate-strict.test.cjs), in README, and here. The expected table and the pinned chameleon output do not contain the advice (the table holds only the start of the message, and the chameleon has no touches), so they did not change.

Other changes in this round: README and report counts updated (681 tests in 24 files; 620 without a browser); the normal-mode snapshot is
still byte-identical (25 broken-storyboards entries); the chameleon's normal output is unchanged; the chameleon storyboard is unchanged.
