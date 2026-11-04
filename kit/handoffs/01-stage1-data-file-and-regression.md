# Stage 1: Storyboard data file and regression harness

Read `00-kit-overview.md` first. This stage is small on purpose: it proves the approach without touching any scene, and it builds the safety net (the regression harness) every later stage depends on.

## Goal

Captions, chapter tags, duration and metadata are loaded from `kit/storyboards/chameleon/storyboard.json` instead of being written into the page code, and the rendered video is pixel-identical (within a defined noise threshold) to the approved reference `render_test/index.html`.

## Out of scope

- Scenes, camera keys, lights, the chameleon model: leave them exactly as they are in this stage.
- The Python pipeline. The Pexels repo. Any push.
- Any visible change. If anything looks different, that is a bug.

## Folder layout to create (in the 3D repo)

```
kit/
  README.md                  living description of the kit
  template/
    index.html               the template page (starts as a copy of render_test/index.html)
  storyboards/
    chameleon/
      storyboard.json        data for the chameleon video
      voice.mp3              copy of render_test/voice.mp3
  tools/
    render.cjs               renderer (starts as a copy of render_test/render_fast.cjs)
    build.cjs                makes a self-contained HTML (template + storyboard inlined) for normal browsers
    regress.cjs              regression harness (frame comparison)
  reports/
    stage1-report.md
  package.json               node deps for kit/tools (reuse render_test versions)
```

You may adjust names if you have a reason; document it in kit/README.md. Do not touch `render_test/` (it is the frozen reference).

## Steps

### 1. Copy and confirm the baseline
- Copy files into the layout above. Run the regression harness (step 4) comparing `render_test/index.html` against the unmodified copy `kit/template/index.html`. Expect zero differing pixels. This proves the harness itself is sound before any change. If the copies differ, stop and find out why (fonts, timing, nondeterminism).

### 2. Determinism check
- Render the same timestamp twice from the reference page and compare. If two renders of the same page differ, the page has nondeterminism (random numbers, time-based noise, sparkles). Find the source. Acceptable fixes: a seeded random generator inside the template only, used identically in both pages for the regression run, OR a measured noise threshold. Prefer a seeded generator if randomness exists; report which values were random.
- Note: the reference must stay unmodified. If you need a seed in the reference for comparison, inject it from the harness (e.g. override `Math.random` before the page loads in both pages) rather than editing the file.

### 3. Move data out of the page
Move ONLY these into `storyboard.json`:
- `meta`: title, audio file name, duration (61.03), canvas size, fps for rendering (30).
- `words`: the 165 caption words with `text`, `start`, `end` exactly as in `WORDS` (same numbers, no rounding).
- `chapters`: the chapter tag texts and their show/hide times as currently written in the code. Keep times as plain seconds in this stage (word anchors come in stage 2), but add the matching anchor as a comment-like field `anchor_hint` if easy, to help stage 2.
- `captions`: style constants (max words per chunk 4, max characters 22, active scale 1.06, gap 0.5em, positions top 6% / bottom 9%, colours). Only move what is a plain constant; leave the caption logic in the template.

The template must read these from a single global object, for example `window.STORYBOARD`, set before the page script runs.

### 4. Getting the data into the page
The renderer opens the page from a local file, so `fetch('storyboard.json')` will not work reliably. Use injection:
- `tools/render.cjs` takes `--storyboard <path>` and injects the JSON before page scripts run (puppeteer `evaluateOnNewDocument`, setting `window.STORYBOARD`). The audio path also comes from the storyboard folder.
- `tools/build.cjs` writes `kit/build/<name>.html`: the template with `<script>window.STORYBOARD = {...}</script>` inlined and the audio referenced by relative path, so Jacob can double-click it and watch in a browser.
- If `window.STORYBOARD` is missing, the template shows a clear on-screen error, not a blank page.

Decide alone between these and any equivalent approach; explain the choice in the report.

### 5. Regression harness (`tools/regress.cjs`)
This tool is used in every later stage. Make it solid.
- Inputs: reference page + its data (or none for the frozen reference), candidate page + storyboard, list of timestamps, output folder.
- Renders each timestamp in both pages at 540x960 (fast) and optionally 1080x1920 (`--full`), with the same capture method as the renderer.
- Compares pixel by pixel. For each frame reports: number of pixels whose max channel difference exceeds a tolerance, the largest difference, and the percentage of differing pixels. Writes a diff image (differences highlighted) and a side-by-side PNG for any frame that fails.
- Default timestamps: 0.1, 2, 5, 8, 12, 15.5, 19.5, 22, 25, 27, 29, 32, 35, 37, 40, 42, 45, 48, 52, 55, 58, 60.9. Add `--every <seconds>` to sample uniformly.
- Pass rule (you choose within this range and justify): tolerance per channel between 0 and 8 (out of 255); fail the frame if more than 0.1% of pixels exceed it. If the baseline in step 1 is exactly zero, use tolerance 0 now and only relax it if a later stage has a documented reason.
- Exit code 0 on pass, non-zero on any failure, so it can run in CI later.
- Also add a quick "captions only" check: compare the caption DOM text and the active word at each timestamp between reference and candidate (cheap, catches timing slips that pixels might miss when captions are tiny).

### 6. Tests and docs
- Node tests (whatever runner is simplest; `node --test` is fine) for: storyboard loads, missing-field errors are clear, build.cjs output contains the data, regress.cjs passes on identical pages and fails on a deliberately changed page (e.g. a candidate with one caption word shifted by 0.3 s must fail).
- `kit/README.md`: how to build, render and run the regression, in plain steps.

### 7. Full render check
- Render the full video from the kit (1080x1920, chunks 4 locally) and compare duration, frame count and audio length with the reference render. Spot-check the regression at 1080x1920 with `--full` on at least 6 timestamps.
- Make a `kit/build/chameleon.html` for Jacob to open and watch.

## Acceptance criteria (all must hold)
1. Regression: every default timestamp passes; captions-only check passes at every timestamp.
2. The template contains no caption words, no chapter texts and no duration literal; grep proves it (report the grep).
3. The full kit render has 1831 frames, video and audio lengths match the reference within one frame.
4. The deliberate-failure test fails as expected.
5. The review loop ended clean (two clear rounds in a row).
6. Jacob has opened `kit/build/chameleon.html` and confirmed it plays identically (ask him; do not assume).

## Commit and report
- Commit under the CLAUDE.md rules, for example `Kit stage 1: storyboard data file for captions and chapters, regression harness`. Do not push without Jacob's yes.
- Write `kit/reports/stage1-report.md` (see overview section 6). Include the regression table, the determinism findings, and the injection approach.
- Recommend which scene type to convert first in stage 2 and why.

## Known risks
- Fonts: if the caption font loads from the web, a slow load can make the first frames differ. Wait for `document.fonts.ready` in both renderers.
- three.js from CDN: a CDN hiccup would break a render. Consider (decide alone) vendoring three.js 0.160.0 into `kit/vendor/` and loading it locally in the template; the reference keeps its CDN load. This is allowed in stage 1 because it does not change pixels; verify with the regression.
- Windows vs Linux path handling in the renderer (the GitHub runner is Linux).
