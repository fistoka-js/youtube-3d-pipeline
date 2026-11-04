# 3D video kit

This folder turns a storyboard (a JSON data file) into a 3D explainer video, or into a page you can watch in a browser.
Everything here is run from the `kit` folder. Stage 1 is built and waits for Jacob's acceptance (see the stage 1 report).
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
| `template/index.html` | The page. It plays any storyboard. It holds the scenes, camera, lights and the chameleon model (scene code moves out in stage 2). |
| `storyboards/chameleon/storyboard.json` | Data for the chameleon video: meta (title, audio file, duration, fps, canvas), caption style, the chapter tag switch (`chapter_tags`, set to false), 165 caption words, 17 chapters. |
| `storyboards/chameleon/voice.mp3` | The narration the storyboard points to (copy of `render_test/voice.mp3`). |
| `vendor/three.module.js` | three.js 0.160.0, the exact module file the reference page loads from jsdelivr (1,272,972 bytes, SHA-256 `76dea815...61a495`). |
| `vendor/THREE-LICENSE.txt` | The three.js license (MIT), copied from the same release. |
| `tools/render.cjs` | Renders a storyboard to an MP4 (frames from Chrome, joined with ffmpeg, voice muxed). |
| `tools/build.cjs` | Makes a page you can double-click: `build/chameleon.html` plus `build/voice.mp3`. three.js is inside the page. |
| `tools/regress.cjs` | Regression check: renders the same timestamps in two pages and compares them. Runs two checks by default (main and tag-code). |
| `tools/storyboard.cjs` | Loads and checks a storyboard. Reports each problem with its field path. |
| `tools/common.cjs` | Shared helpers: finds Chrome and ffmpeg, opens the page the same way for every tool, and holds the CSS motion switch and the tag-line hide used by the regression tool. |
| `tests/` | Automatic tests (`npm test`). `caption-rule.cjs` holds the Caption-text rule check and `temp-dirs.cjs` the temporary test folders (neither is a test file itself). |
| `package.json`, `package-lock.json` | The Node packages the tools need and the npm scripts (`test`, `render`, `build`, `regress`). Installed by `npm install`. |
| `handoffs/` | The stage instructions (overview and stages 1 to 5). |
| `reports/` | Stage reports. `reports/stage1-report.md` is the stage 1 report. |
| `build/` | Output of `build.cjs` (ignored by git). |
| `render/` | Output of `render.cjs` and `regress.cjs` (ignored by git). |
| `node_modules/` | Installed packages (ignored by git). |

## One-time setup

1. Install Node.js 18 or newer (puppeteer-core 23 needs 18 or newer). `npm test` passes on Node 24. The same five test
   files also pass on Node 18 and Node 20 when run directly with each Node (the test script lists its files by name, so it
   does not depend on the shell's glob rules). The exact results are in the stage 1 report, section 2.1.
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
4. If three.js cannot start, the page shows a box that says so (with the reason) instead of a blank screen.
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
- **The tag code stays in the kit** (`template/index.html`, the `SHOW_TAGS` switch and `updTag`). When the switch is
  false, the line is given the `hide` style (`display: none`), so no text is written to it and it takes no space.
- **The caption pop is not changed.** The 0.08 s caption transition stays in the kit page and in the video.

## Make the video (MP4)

1. Run:
   `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 4 --out render/chameleon-1080.mp4`
2. Width, height, frames per second and length come from the storyboard (1080 x 1920, 30 fps, 61.03 s).
   Add `--width 540 --height 960` for a quick small test, or `--duration 2` for a short clip.
3. `--chunks 4` renders four parts at the same time. On a machine with few CPU cores, use 1 or 2.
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
dense frames in one run). Numbers are in the stage 1 report, section 2.2.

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

Enforced by: `tests/storyboard.test.cjs`, test "Caption-text rule: the template has no chapter text, no run of 3 caption
words and no duration literal, for every storyboard". The rule itself is in `tests/caption-rule.cjs`. The test checks every
storyboard in `storyboards/` against the template. A second test, "the Caption-text rule check catches planted
violations", runs the checker on small planted examples of each kind of violation (and on allowed cases).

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

Later stages must apply the same rule to the template, the engine and the scene modules: add each new file to the test
(it is one line per file) when it is created.

Known: the template still has the literal `61.1` in three places (the camera key at the end, a camera offset, and the frame
clamp). They are not the duration, so this rule does not flag them. Stage 2 must read them from the storyboard.

## Run the tests

From the `kit` folder, run `npm test`. There are 67 tests in five files: `tests/build.test.cjs` (18),
`tests/chapter-tags.test.cjs` (10), `tests/regress.test.cjs` (21), `tests/render.test.cjs` (10) and
`tests/storyboard.test.cjs` (8). The test script lists these files by name: when you add a new test file, add it to the
`test` line in `package.json` as well. The build, regress, chapter-tag and render tests start Chrome or run the tools,
so the whole run takes about 6 minutes 40 seconds on the Windows PC used for stage 1 (400 seconds on Node 24). Most of
that time is the two per-frame chapter-tag tests (about 150 s and 215 s) and the regression tests.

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

## Scene catalogue

Empty for now. Stage 2 turns the scenes in `template/index.html` into reusable scene types.

## How three.js gets into the page

The template needs three.js 0.160.0. Chrome will not import a module file that is opened from disk (the browser blocks it
as a cross-origin request under `file://`; this was tested). So the module text is passed in as a string instead:

- `build.cjs` writes the text into the built page as `window.KIT_THREE_SOURCE`.
- `render.cjs` and `regress.cjs` put the same text into the page before any page script runs (the `vendorThree` option in
  `tools/common.cjs`).
- The template turns the text into a Blob address (`URL.createObjectURL`) and imports it from there. Chrome accepts that.

The frozen reference page (`render_test/index.html`) keeps its own jsdelivr load. It is not changed.

## Where the storyboard fields are used

| Field | Used by |
|---|---|
| `schema_version` | checked by `tools/storyboard.cjs` only (must be 1). The page does not read it. |
| `meta.title` | page title (browser tab) |
| `meta.audio` | voice file name (page and render) |
| `meta.duration` | page: end of the video, progress bar, caption end. Render: length of the video. Regression: the last time used by `--every`. |
| `meta.canvas` | page: picture size (canvas width and height). Render: default width and height (the `--width` and `--height` options override them). |
| `meta.fps` | render only: frames per second (the page does not read it; `--fps` overrides it). |
| `captions.max_words`, `max_chars`, `comma_break_min_chars` | page: how words are grouped into caption lines |
| `captions.active_scale`, `gap_em`, `base_color`, `active_color` | page: caption look (set as CSS variables at start-up) |
| `captions.bottom_percent`, `tag_top_percent` | page: caption position and chapter tag line position |
| `words` | page: caption text and the highlighted word. Regression: `--after-words` times. |
| `chapter_tags` | page: shows the chapter tag line when true; hidden when false or left out. Regression: the tag-code run sets it to true in memory. The checker accepts only true, false or no value. |
| `chapters` | page: chapter tag text and when it shows. Regression: the tag probe times (tag-code run). |
| `chapters[].anchor_hint` | a note for stage 2 (not used by the page or the tools) |
