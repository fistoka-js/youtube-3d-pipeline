# Stage 1 report: storyboard data file and regression harness

Status: round 5 built (this version, after the review's fix list). Not committed. Not yet reviewed by a skeptic round in
this round. Acceptance item 5 (the review loop, two clear rounds in a row) and item 6 (Jacob opens and watches
`kit/build/chameleon.html`) are still pending.

Round 5 fixed every item on the review list: the missing-value bug in the build tool (and the same check in the other
tools), the section 2.9 comment list, the README wording, a comment in the template, the test temp folders, the stray
file, and the "no tag shown" test, which now checks every frame. Section 2.0a lists each one. Round 5 also found and fixed
one more case the review did not list: `--constructor` and `--toString` were accepted as options (section 2.10).

Round 4 had two parts. Part A adds a switch that shows or hides the chapter tag line, and it hides the line in the
chameleon video on purpose. Part B fixes six review nitpicks. Both are described below.

**Important change to the approved look (Part A, approved by Jacob):** the chameleon video no longer shows the chapter
tag line (for example "SKIN LAYERS" at the top). The only difference from the approved page is that missing line. The
caption pop (0.08 s) is unchanged. Section 2.4 says what was measured for this.

## 1. What was built, in plain language

- **Data in one file.** The caption words, chapter texts and times, the video length, the caption style and now the
  chapter tag switch are in `kit/storyboards/chameleon/storyboard.json`. The page reads them from there.
- **Chapter tag switch (new in round 4).** A top-level field `chapter_tags` shows (`true`) or hides (`false`) the small
  chapter label at the top of the picture. If the field is left out, the label is hidden. The chameleon sets it to
  `false` on purpose. Only `true` and `false` are accepted. Any other value is refused by the checker and by the page,
  and the message names the field.
- **The page checks its data before it starts.** If the storyboard is missing, the box says "No storyboard data loaded".
  If a storyboard is there but a field is missing or has the wrong kind of value, the box says "Storyboard data is
  invalid" and names each bad field.
- **three.js is inside the kit.** The exact same file as the reference (three.js 0.160.0, 1.21 MiB) is in `kit/vendor/`.
  The reference page still loads its own copy from the internet, as before.
- **Two regression runs (new in round 4).** By default the regression tool runs two checks and passes only if both pass.
  The **main run** hides the tag line in both pages and checks everything else. The **tag-code run** shows the tag line in
  both pages and checks the tag line itself, at the timestamps where a tag is on screen. The tool prints the settings of
  each run.
- **Strict pass rule.** Every run demands zero differing pixels. Noise tolerance is only available when you type the
  options yourself, and the run then prints a warning.
- **CSS motion switch.** The caption words animate for 0.08 s when they change. The regression tool switches that
  animation off in both pages before comparing (it says so in every run). The renderer does not use the switch, so the
  video keeps its animation. A change to that animation itself is not caught by a default run; `--keep-motion` shows it
  (section 2.3).
- **Caption-text rule** is checked on every storyboard, including the duration literal (61.03), and a test proves the
  checker catches planted violations. The chapter texts remain only in `storyboard.json`.
- **Renderer** (`kit/tools/render.cjs`): renders a storyboard to an MP4. Width, height, frame rate and length come from
  the storyboard. It checks the voice file exists before rendering anything, and refuses bad numbers and bad capture
  method names before any work starts. It now also waits for the fonts before each picture (Part B3).
- **Double-clickable page** (`kit/tools/build.cjs`): writes `kit/build/chameleon.html` with the data and three.js inside
  the page, plus a copy of the voice file. It needs no internet. Its `--name` value is now checked (Part B6).
- **Regression harness** (`kit/tools/regress.cjs`): see "Two regression runs" in `kit/README.md`.
- **Checker for storyboard files** (`kit/tools/storyboard.cjs`): reports each problem with its field name.
- **67 automatic tests** (`kit/tests/`, run with `npm test`). Round 5 count; the results are in section 2.1 (Node 24,
  Node 18 and Node 20). Round 4 had 59 tests.
- **README** (`kit/README.md`): plain steps, the chapter tag switch, the two runs and why there are two, the strict pass
  rule, the CSS motion switch with its limit, and the Caption-text rule with its limits.

## 2. What was measured, with numbers, and how

Line numbers in this report are as of the final files (checked with `grep -n` after the last code edit in round 4).

### 2.0a Round 5 changes (fixes after the review), item by item

| Item | What was done | Result |
|---|---|---|
| R5-1. Missing values after a flag | The three tools now use one shared check, `optionValue` in `tools/common.cjs`. A flag with no value (last on the line, or another `--option` right after it) stops with `USAGE: <flag> needs a value` and exit code 2, and writes nothing. Before, `build.cjs` took the next flag as the value. The reported command now gives `USAGE: --name needs a value`, exit 2, and no file. Negative numbers (`-1`) are values and get their own messages. | Section 2.10 (real output). Tests added in `build.test.cjs`, `render.test.cjs` and `regress.test.cjs`. `storyboard.cjs` has no command-line options, so it has no such test. |
| R5-1b. Names JavaScript objects have | While checking every option, `render.cjs` was found to accept `--constructor 1` and `--toString 1` as real options (it used `in`, which also finds inherited names). It now accepts only its own option names, so these are refused as unknown options. Test added in `render.test.cjs`. | Section 2.10 (real output). |
| R5-2. Section 2.9 | Corrected against `diff` and a comment script (section 2.9). The attract-mates line is reworded, not removed. The three.js heading comment was missing from the list and is now there. The photons comment is three lines, not two. | Section 2.9. |
| R5-3a. Round-history wording in `kit/README.md` | Removed "round 4" and "my choice" wording. The README now describes the current state only. The "Stage 1 is done" line now says the stage waits for Jacob's acceptance. | `kit/README.md`. |
| R5-3b. CAPTIONS comment in the template | Line 885 said the words came from `captions_words.json`, which the page no longer reads. It now says the words come from `window.STORYBOARD.words`. The code is unchanged. The comment still passes the Caption-text rule (the test runs on the real storyboards). | Section 2.9. |
| R5-3c. Test temp folders | Every test now makes its temp folders through `tests/temp-dirs.cjs`. Its cleanup runs when the test file finishes, pass or fail. A scratch test that makes a folder and then fails left zero folders. | Section 2.11 (counts). |
| R5-3d. Stray file | `kit/build/--out-dir.html` (the bug's output, 1,494,356 bytes, same size as the page built from the same template) was deleted. | Section 2.10. |
| R5-4. Tag line on every frame | The "tag line not shown" test now draws every frame (1831 frames, f = 0 to 1830, t = f / 30) in one browser session and reads the tag line's display, visibility, opacity and text. It does not take pictures. The caption-words test now also checks every frame, on both pages. No sampling is left in either test. | Section 2.12 (runtimes). |

### 2.0 Round 4 changes, item by item

| Item | What was done | Result |
|---|---|---|
| A1. Setting: where and how it is checked | Top-level `"chapter_tags": false` in `storyboard.json`, placed just before `chapters`. The checker (`tools/storyboard.cjs`) refuses any value that is not true or false, and it accepts a missing field. The page (`template/index.html`, `sbProblems`) shows its error box for a wrong value. The page reads `SHOW_TAGS` (line 134); when false, the tag element gets the `hide` class and `updTag` returns at once (its early return is on line 875). | Tests: validator accepts true, false and missing; refuses "yes", 1, 0, null, text, list and object (test 3 of `chapter-tags.test.cjs`). Page refuses "yes", 1 and null with its box (test 4). |
| A2. Two regression runs | Main run and tag-code run, with `--only main` and `--only tag-code`. Each run writes to its own folder (`<out>/main`, `<out>/tag-code`). Exit code 1 if either run fails. Reference tag hidden in the main run only, by the style `#tag{display:none !important}` added in memory (`tools/common.cjs`, `TAG_HIDE_CSS`, line 79). In the tag-code run the kit's `chapter_tags` is forced to true in memory. | Section 2.2. |
| A2b. Tag probes | For each of the 17 chapters: the middle, the fade-in point (0.15 s after the start) and the fade-out point (0.12 s before the end). 51 probes. Added to the tag-code run only (not with `--times` or `--after-words`). | Section 2.6: 51 of 51 pass. |
| A2c. Options | `--every`, `--times`, `--after-words`, `--full`, `--captions-only`, `--keep-motion`, `--cand`, `--ref`, `--out` and the rest all still work. `--captions-only` runs both runs (no pictures). `--every` adds the tag probes to the tag-code run. | Section 2.2. |
| A3. Tests | New file `tests/chapter-tags.test.cjs` (9 tests). Regression tests updated for the two runs (19 tests). | Section 2.1. |
| A4. README | Rewritten: the setting, its default (false), the chameleon's false on purpose, the two runs and why, the probes, the built-page rule, the CSS motion limit. | `kit/README.md`. |
| A5. This report | Rewritten. | This file. |
| B1. Step 1 baseline with the current harness | Reference against an unmodified copy of itself (`kit/render/baseline/index.html`, with `voice.mp3` beside it). `fc` found no difference between the copy and `render_test/index.html`. Tag line visible on both sides (tag-code run, no hiding). | PASS, 73 of 73 frames, 0 differing pixels in every frame (section 2.2, row 8). |
| B2. Line numbers | Every line number in this report was taken from the final files with `grep -n` (section 2.9). | Done. |
| B3. Fonts | The kit tools wait for `document.fonts.ready` once when the page opens, and again before each picture capture (`tools/regress.cjs` line 220; `tools/render.cjs` line 183). The frozen reference renderer does not wait at all (`render_test/render_fast.cjs` contains no font wait; a search for "fonts" finds nothing). The comment in `tools/common.cjs` (lines 135 to 136) now says exactly this. | The difference is stated here and in the README. The baseline (row 8) passes with the kit's wait in place. |
| B4. The 509 frames figure | The old figure (509 of 1831, 28 %) is wrong, and the rule behind it is not known. Recounted with exact integer arithmetic: frame f (f = 0 to 1830) is at time f / 30 s; a frame counts when some caption word start s satisfies s <= t < s + 0.1 s. Result: **488 of 1831 frames (26.7 %)**. | Section 2.4. |
| B5. README table | The `meta.canvas` row now says the page uses it for the picture size and the render uses it for the default size. `meta.fps` is marked as render-only. Rows added for `chapter_tags`, `schema_version` and the regression tool's use of fields. | `kit/README.md`, "Where the storyboard fields are used". |
| B6. `--name` in `build.cjs` | A `--name` containing `/`, `\`, `..` or `:` (or an empty name) is refused with a `USAGE:` line and exit code 2. Nothing is written. `build.cjs` usage problems now exit 2 (they exited 1 before), and so does a storyboard that does not load, the same as `render.cjs`. A missing voice file still exits 1. | Section 2.7. Tests in `build.test.cjs`. |
| Motion note | The default run switches CSS transitions off in both pages. A change to the caption transition CSS would not be caught by a default run. The README and this report say so; `--keep-motion` is the option to use for such a change. | Sections 2.3 and `kit/README.md`. |

### 2.1 Test run

`npm test` in `kit` on Node 24.14.1, final round 5 run (output in `kit/render/final-tests-node24-r5.txt`; the run took
6 minutes 41 seconds, `real 6m41.455s`):

```
ℹ tests 67
ℹ suites 0
ℹ pass 67
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 400339.5404
NPM_EXIT=0
```

The same five test files, run directly with the Node 18 and Node 20 binaries from the scratchpad folder
(`node --test tests/build.test.cjs tests/chapter-tags.test.cjs tests/regress.test.cjs tests/render.test.cjs tests/storyboard.test.cjs`),
after the final code change (`render.cjs`, section 2.10). Output files: `kit/render/final-tests-node18-r5.txt` and `kit/render/final-tests-node20-r5.txt`:

- Node 18.20.8: `# tests 67`, `# pass 67`, `# fail 0`, `NODE18_EXIT=0`.
- Node 20.20.2: `# tests 67`, `# pass 67`, `# fail 0`, `NODE20_EXIT=0`.

Test count by file: `build.test.cjs` 18, `chapter-tags.test.cjs` 10, `regress.test.cjs` 21, `render.test.cjs` 10, `storyboard.test.cjs` 8
(total 67). Round 4 had 59 (16, 9, 19, 7, 8).

Slowest tests in the Node 24 run (milliseconds): the caption and box check on every frame, two pages, 216,474 ms; the
tag line on every frame, 146,902 ms; the regression on the template (both runs), 26,168 ms. The flag tests take 0.2 to
30 seconds each (section 2.10).

Two things went wrong during this round and were fixed:

1. Two tests failed with `Navigation timeout of 30000 ms exceeded` (one in `regress.test.cjs`, one in `render.test.cjs`).
   The cause: `node --test` runs the test files at the same time, so several Chrome windows were loading at once, and a
   page load took longer than the 30 second default. The fix is in `tools/common.cjs` lines 126 and 131: page loads may take up to
   120 seconds (the number is my choice). After the fix, `npm test` passed 59 of 59. The reference page also loads
   three.js from the internet, which can be slow; that is the other possible cause, not checked separately.
2. A new test expected the tool to print the tag-line difference on screen. The tool printed only the table. The tool now
   prints the caption check's own reason under each failing row (for example
   `caption check at 8.000 s: chapter tag line: "Skin layers|1|..." vs "Skin layer|1|..."`), so the test and Jacob can
   see the reason without opening the report.

### 2.2a Round 5 regression runs (final code, after the review fixes)

Round 5 changed the template (one comment, line 885) and the tools (argument checks only). So the round 4 numbers in
section 2.2 are not the final ones. These runs were made on the final files, one after another:

| Run | Command (from `kit`) | Result (real output) | Output |
|---|---|---|---|
| Default, both runs | `node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --out render/r5-default` | `RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)`; `RUN tag-code RESULT: PASS: 73 of 73 frames passed (tolerance 0, max 0% pixels)`; `REGRESS PASS: 2 of 2 runs passed.`; exit 0 | `kit/render/r5-default.txt`, `kit/render/r5-default/` |
| Full size, both runs, 0.1, 22, 37, 58 | `... --full --times 0.1,22,37,58 --out render/r5-full` | `main: PASS (4 of 4 frames passed)`, `tag-code: PASS (4 of 4 frames passed)`; `REGRESS PASS: 2 of 2 runs passed.`; exit 0 | `kit/render/r5-full.txt`, `kit/render/r5-full/` |
| Built page, main run | `node tools/build.cjs --storyboard ...` then `node tools/regress.cjs --storyboard ... --cand build/chameleon.html --only main --out render/r5-built` | `RUN main RESULT: PASS: 22 of 22 frames passed (tolerance 0, max 0% pixels)`; `REGRESS PASS: 1 of 1 runs passed.`; exit 0 | `kit/render/r5-built.txt`, `kit/render/r5-built/` |
| Short render (render.cjs changed, so this was run) | `node tools/render.cjs --storyboard ... --duration 1 --width 270 --height 480 --out render/r5-short.mp4 --work <scratchpad folder>` | `RENDER_DONE frames=30 seconds=7.2 fps=4.19 chunks=1 method=cdp-jpeg ... bytes=138699`; exit 0 | `kit/render/r5-short.txt`, `kit/render/r5-short.mp4` |
| Rebuild | `node tools/build.cjs --storyboard ...` | `built ...\kit\build\chameleon.html (1494343 characters)`; `copied audio to ...\kit\build\voice.mp3`; exit 0 | `kit/render/r5-build.txt` |

Why the short render and rebuild: `render.cjs` changed (argument checks only, section 2.10), so the instructions asked for
a short render and a rebuild with its `--only main` regression instead of the full 4-chunk render. No full render was made
in round 5. The chameleon video file in `kit/render/` is still the round 4 one (section 2.4) and does not include the
round 5 comment change, which has no effect on the picture.

Round 5 also ran into a problem of its own: the first check script was stopped, and an earlier copy of it kept running
for a while and wrote into the same output folders. Every output above was made again from scratch after that, with one
script at a time (no other test process was running). The stopped processes were all stopped, and the output files
listed above come from the last run only.

### 2.2 Regression results, round 4 (final code)

Pass rule for every row: tolerance 0 and zero differing pixels, and the caption check must match (caption text, the tag
line, and every word's state). CSS motion is off in every row (the default), so each row is an identical-render result.

| # | Command (run from `kit`, abbreviated) | Size | Run | Frames | Differing pixels | Result | Output (in `kit/render/`) |
|---|---|---|---|---|---|---|---|
| 1 | default: `--storyboard storyboards/chameleon/storyboard.json` | 540x960 | main | 22 | 0 in every frame | PASS, 22 of 22 | `r4-default.txt`, `r4-default/main/` |
| 1 | (same) | 540x960 | tag-code | 73 (22 standard + 51 probes) | 0 in every frame | PASS, 73 of 73 | `r4-default/tag-code/` |
| 2 | `--full --times 0.1,22,37,58,8,45` | 1080x1920 | main | 6 | 0 in every frame | PASS, 6 of 6 | `r4-full.txt` |
| 2 | (same) | 1080x1920 | tag-code | 6 | 0 in every frame | PASS, 6 of 6 | `r4-full/tag-code/` |
| 3 | `--every 2` | 540x960 | main | 31 | 0 in every frame | PASS, 31 of 31 | `r4-every2.txt` |
| 3 | (same) | 540x960 | tag-code | 82 (31 + 51 probes) | 0 in every frame | PASS, 82 of 82 | `r4-every2/tag-code/` |
| 4 | dense sweep: `--only main --after-words 0.03` (all 165 caption words) | 540x960 | main | 165 | 0 in every frame | PASS, 165 of 165 | `r4-dense-main.txt` |
| 5 | dense sweep, reference against itself, run 1: `--cand render_test/index.html --only tag-code --after-words 0.03` | 540x960 | tag-code | 165 | 0 in every frame | PASS, 165 of 165 | `r4-dense-refref-1.txt` |
| 6 | (same), run 2 | 540x960 | tag-code | 165 | 0 in every frame | PASS, 165 of 165 | `r4-dense-refref-2.txt` |
| 7 | captions only: `--captions-only --every 0.1` (both runs) | no pictures | main | 611 | n/a | PASS, 611 of 611 | `r4-captions-only-every0.1.txt` |
| 7 | (same) | no pictures | tag-code | 659 (611 + 48 new probes; 3 probes were already in the list) | n/a | PASS, 659 of 659 | `r4-captions-only/tag-code/` |
| 8 | Step 1 baseline: reference against `kit/render/baseline/index.html` (unmodified copy with `voice.mp3` beside it), `--only tag-code`, tag line visible on both sides | 540x960 | tag-code | 73 | 0 in every frame | PASS, 73 of 73 | `baseline-r4.txt`, `baseline-r4/` |
| 9 | built page `kit/build/chameleon.html` (rebuilt this round), `--only main` | 540x960 | main | 22 | 0 in every frame | PASS, 22 of 22 | `regress-built-r4.txt` |
| 10 | deliberate failure A: copy with the word "are" moved from 7.9 s to 8.2 s, checked at 8 s (both runs) | 540x960 | main | 1 | 6904 (1.3318 %), max diff 255 | FAIL, exit 1 (active word "are" vs "skin") | `r4-deliberate-shift.txt` |
| 10 | (same) | 540x960 | tag-code | 1 | 6904 (1.3318 %), max diff 255 | FAIL, exit 1 (same reason) | `r4-deliberate-shift.txt` |
| 11 | deliberate failure B: copy with chapter 2's text changed from "Skin layers" to "Skin layer", checked at 8 s, `--only tag-code` | 540x960 | tag-code | 1 | 4297 (0.8289 %), max diff 255 | FAIL, exit 1 (chapter tag line text differs) | `r4-deliberate-tagbroken.txt` |
| 11 | (same copy, `--only main`) | 540x960 | main | 1 | 0 | PASS, exit 0 (the tag line is hidden on both sides, so the wrong text is not on screen) | `r4-deliberate-tagbroken-main.txt` |

The tag-code run is the only check that sees a wrong chapter text. Row 11 shows both halves: the tag-code run fails and
the main run passes on the same copy.

How the default run's header reads (copied from `kit/render/r4-default.txt`, the tag-code run):

```
=== TAG-CODE run: chapter tag line visible in BOTH pages (kit setting forced to true, reference untouched) ===
  chapter tag line: VISIBLE in the reference (not changed)
  candidate chapter_tags: forced to true for this run (in memory; the storyboard file is not changed)
```

Earlier results: rounds 2 and 3 ran the single-run harness, before the tag switch existed, so their runs do not test the
tag line. Their output files are in `kit/render/` (for example `final-default.txt`, `dense-*.txt`, `every0.1-*.txt`).
They are kept as history; the rows above are the results for the final code.

### 2.3 CSS motion: what was found, and what the measurements show

**The source.** Both pages have `.w { ... transition: transform .08s, opacity .08s }` (line 23 in the reference
`render_test/index.html` and in `kit/template/index.html`). The page changes a word's class (`on`, `past`) when the word
starts or ends, and the browser animates the change over 0.08 s, in real time. The capture takes a few animation frames
after the page is told the time, so it can land in the middle of that animation.

**Measured with the switch OFF (`--keep-motion`, so CSS motion runs as it does in the renderer). Round 3 numbers, unchanged:**
- Dense check, all 165 caption word starts + 0.03 s, reference vs itself, one run: 31 frames fail (134 pass). The failing
  moments are 0.65, 2.01, 2.43, 3.69, 5.59, 5.75, 6.29, 9.13, 12.47, 17.77, 21.51, 22.57, 22.65, 25.09, 28.11, 28.49,
  29.51, 29.75, 30.33, 32.17, 36.13, 37.73, 40.51, 43.15, 46.13, 49.47, 52.51, 56.43, 57.17 and 59.03 and 59.29 s.
  (`render/keep-motion-dense-ref-vs-ref.txt`.)
- Full size, frames 0 to 239 (t = frame / 30), reference vs itself: 6 frames fail (107, 110, 132, 167, 172, 183). Each is
  the first frame at or just after a caption word start (0.000 to 0.020 s after it). (`render/keep-motion-full-frames0-239.txt`.)

**Measured with the switch ON (the default, so CSS motion is off):** zero failing frames in every round 4 run in section 2.2.

**What this means for a change to the transition itself.** A default run does not see a change to the `.w` transition,
because the transition is switched off before the picture is taken. To check such a change, run with `--keep-motion`.
Its result is not an identical-render result, and the output says so. This is documented in `kit/README.md`.

**Why the switch is a harness setting and not a change to the renderer.** The approved video was rendered with the
transition running (each word pops for 0.08 s). Turning it off in the renderer would change how the video looks. That is
a decision for Jacob (section 5). The renderer is unchanged in this respect.

### 2.4 Full render (4 chunks, 1080x1920), and what was compared

Command (final code): `node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --chunks 4 --out render/chameleon-1080.mp4`
(log: `kit/render/chameleon-1080.log`). Last line:

```
RENDER_DONE frames=1831 seconds=109.7 fps=16.69 chunks=4 method=cdp-jpeg quality=92 waits=2 out=render/chameleon-1080.mp4 bytes=49964532 renderer="ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)"
```

The four worker logs each say `"pageErrors": "none"`. No FAILED line. The render was run twice: the first run was before the
page-load timeout change (section 2.1, item 1), and the second run is the one reported here. The timeout cannot change
any picture. Both runs gave 1831 frames.

Checked with ffprobe (`ffprobe.exe` from the ffmpeg folder), for the kit render and the reference render:

| Item | Reference (`kit/render/reference-1080.mp4`) | Kit, round 4 (`kit/render/chameleon-1080.mp4`) |
|---|---|---|
| Size | 1080x1920 | 1080x1920 |
| Frame rate | 30 | 30 |
| Frames read (`-count_frames`) | 1831 | 1831 |
| Video length | 61.033333 s | 61.033333 s |
| Audio length | 61.030000 s (AAC, 48 kHz) | 61.030000 s (AAC, 48 kHz) |

Both files meet acceptance item 3 (1831 frames; video and audio lengths match within one frame).

**The picture check of the new MP4 (three frames, as asked).** Frames were taken at 8, 30 and 50 s from each file. Files:
`C:\Users\jpsve\AppData\Local\Temp\claude\E--Youtube-Project-youtube-shorts-pipeline\9ce85f6b-c800-4087-82b1-276693421ed6\scratchpad\r4frames\new2_8s.png`,
`...\r4frames\new2_30s.png`, `...\r4frames\new2_50s.png` (kit) and `...\r4frames\ref_8s.png`, `ref_30s.png`, `ref_50s.png`
(reference, from the round 3 reference file). I looked at the 8 s pair: the kit frame has no label at the top and the
reference frame shows "SKIN LAYERS" there; both have the caption "skin are layers of" at the bottom.

Pixel counts (the top band is y 100 to 179 and x 43 to 1036 of 1080 x 1920; a near-white pixel has all three channels
above 200; the caption band is y 1560 to 1759, counting white or yellow text pixels):

| Time | Tag band, near-white pixels: kit | Tag band: reference | Caption band text pixels: kit | Caption band: reference |
|---|---|---|---|---|
| 8 s | 0 | 3016 | 6933 | 6930 |
| 30 s | 0 | 6291 | 22977 | 22984 |
| 50 s | 0 | 3081 | 16693 | 16736 |

The kit's tag band is empty at all three times, and the captions are present with counts within 0.3 % of the reference.

**Not done, on purpose.** The MP4 was not compared frame by frame with `render/reference-1080.mp4`. The chameleon video has
no tag line now, so it differs from the reference by design.

Also, the two renders of this round did not give the same frames. The first render (before the timeout change) gave a
caption band count of 16,735 at 50 s; the second gave 16,693. The first file was overwritten, so this cannot be repeated.
That is the same kind of encoder variation the reference shows (section 2.5, last row).

**The round 3 video, kept.** The round 3 kit render (which had the tag line) was renamed to
`kit/render/chameleon-1080-with-tags.mp4` (log: `kit/render/chameleon-1080-with-tags.log`). It is not used by any check now.

**Reference against reference (round 2, still valid as a fact about the reference).** Two renders of the unchanged
reference renderer, same command: 691 of 1831 frames identical and 1140 different (`render/compare/reference-1080.framemd5`
and `render/compare/ref2.framemd5`). The round 3 kit render was also compared with those files (section 2.4 of round 3:
839 and 633 identical frames). Those rows were for the round 3 kit render, which had the tag line, so they are not about
the chameleon video now.

**The caption transition and the MP4 differences (checked again in round 4).**
- The differing frames between the two reference renders are 1140 frames in 30 runs (checked again this round from
  `render/compare/reference-1080.framemd5` and `ref2.framemd5`). In 11 of the 30 runs, the first differing frame lies
  within 0.1 s after a caption word start. So the start of most runs does not line up with word starts.
- **The count of frames within 0.1 s after a caption word start** (this corrects the old figure of 509 of 1831, 28 %, which
  was wrong, and whose rule is not known). Rule: frame f (f = 0 to 1830) is at time f / 30 s; a frame counts when some caption
  word start s satisfies s <= t < s + 0.1 s. Exact integer arithmetic, so no rounding error. Result: **488 of 1831 frames
  (26.7 %)**.
- Not measured: how far a difference in one captured frame spreads into the following video frames. The usual encoder
  behaviour would produce the long runs of differing frames; I did not test this directly.
- So the caption transition is the likely cause of the MP4 differences, and the picture-level evidence supports it, but
  the MP4 mechanism is not proven.

### 2.5 Determinism: what was searched and checked (handoff step 2)

The sources below were checked in both pages (`render_test/index.html` and `kit/template/index.html`) with searches of the
code and with the regression runs. "Found" means it changes pixels between runs.

| Possible source | Checked how | Result |
|---|---|---|
| CSS transitions | Searched for `transition` in both pages | **Found.** `.w` (caption words), 0.08 s. (`#play` has a 0.15 s hover transition; it is hidden in every capture.) Handled by the switch (section 2.3). |
| CSS animations, `@keyframes` | Searched for `animation` and `@keyframes` | None in either page. |
| Web fonts, `@font-face`, `@import` | Searched | None. Text uses the system font. `document.fonts.ready` is waited for once when a kit page opens (`tools/common.cjs`, line 137), and again before each picture capture in the kit tools (`tools/regress.cjs` line 219, `tools/render.cjs` line 184). The frozen reference renderer has no font wait. |
| Images, `url(...)`, `<img>` | Searched | None. The textures are canvas textures made in code, so they are ready when the scene is built. |
| Asynchronous loading | Searched for `fetch`, `Loader`, `.load(`, `await`, `then(` | Only the three.js module import, before the first frame. The reference loads it from jsdelivr (`await import(...)`), the template from a Blob address. No loader for models or images. |
| `requestAnimationFrame` loop | Read the loop | The loop calls the frame drawing only while no time has been forced by `__renderAt`. Captures always force a time, so the loop does not draw during a capture. The harness waits 2 animation frames for timing only. |
| Player clock (`performance.now`, audio time) | Searched | Used only by the live player, not by frames drawn with `__renderAt`. |
| `Date`, `crypto`, `setTimeout`, `setInterval` | Searched | None in either page. |
| `Math.random` | Searched | Not called by either page. three.js uses it only for object IDs (not pixels). The harness still seeds it (seed 12345). |
| Graphics driver (SwiftShader) | Two separate browsers, same input | Zero differing pixels in every run with the switch on, so the driver is repeatable here. |
| JPEG encoder | Same as above | Repeatable here (same input, same output bytes). |
| Viewport and device scale | Fixed by the harness | 540x960 or 1080x1920, device scale 1. |
| MP4 encoder | Two renders of the same kit code, extracted frames | Not identical (section 2.4, the 50 s caption count). The MP4 is not a frame-identity test. |

Known limit: these checks cover this Windows PC, Chrome and SwiftShader only. Another machine may draw slightly differently.

### 2.6 Tag-code run: coverage of all 17 chapters

From the report of row 1 (`kit/render/r4-default/tag-code/regress-report.json`). For each chapter, the three probe
times (middle, fade-in, fade-out) were all checked. Each row is PASS, and each probe showed the chapter's own tag text in
the reference. The last chapter's fade-out probe is at 61.08 s, past the 61.03 s end of the audio; the page draws it, but
no video frame reaches it.

| # | Chapter (text in storyboard) | Probe times (s) | Result |
|---|---|---|---|
| 0 | The myth | 1.80, 0.55, 3.08 | PASS |
| 1 | Not camouflage | 4.91, 3.37, 6.48 | PASS |
| 2 | Skin layers | 8.21, 6.78, 9.66 | PASS |
| 3 | Pigment granules | 12.49, 9.93, 15.08 | PASS |
| 4 | Nanocrystals | 18.75, 15.35, 22.18 | PASS |
| 5 | Relaxed → blue / green | 25.48, 22.42, 28.56 | PASS |
| 6 | Excited → crystals spread | 31.66, 28.83, 34.53 | PASS |
| 7 | Bigger gaps → yellow / orange / red | 36.67, 34.80, 38.58 | PASS |
| 8 | Tuning a microscopic antenna | 40.90, 38.85, 42.98 | PASS |
| 9 | No paint · No dye · Just physics | 44.28, 43.25, 45.35 | PASS |
| 10 | Emotions | 46.84, 45.62, 48.08 | PASS |
| 11 | Attract mates | 48.74, 48.35, 49.17 | PASS |
| 12 | Fight rivals | 49.88, 49.44, 50.36 | PASS |
| 13 | Body temperature | 51.18, 50.63, 51.76 | PASS |
| 14 | A lost language | 53.54, 52.03, 55.08 | PASS |
| 15 | Elegant light tricks | 56.48, 55.35, 57.65 | PASS |
| 16 | Comment below | 59.48, 57.92, 61.08 | PASS |

Totals: 51 probes, 51 pass. The whole tag-code run: 73 of 73 frames pass, 0 failed.

Test: `tests/chapter-tags.test.cjs`, "the tag-code run covers all 17 chapters at mid, fade-in and fade-out times", runs the
tag-code run in captions-only mode and checks the same three times for each chapter.

### 2.7 Render options and usage errors

Real output from round 3 (unchanged this round; each is exit code 2, with a `USAGE:` line and no stack trace):

```
node tools/render.cjs --storyboard ... --method foo       -> USAGE: --method must be one of png, jpeg, cdp-jpeg, raw (you gave "foo")
node tools/render.cjs --chunks                             -> USAGE: --chunks needs a value
node tools/render.cjs --out x.mp4                          -> USAGE: --storyboard <file> is required, for example --storyboard storyboards/chameleon/storyboard.json
node tools/render.cjs --storyboard ... --frobnicate 1      -> USAGE: unknown option --frobnicate
```

Numeric options are checked before any work starts (rules in `kit/README.md`).

**`build.cjs` (round 4, Part B6).** Real output from this round:

```
node tools/build.cjs ... --name ../x      -> USAGE: --name must be a plain file name, without "/" or "\" (you gave "../x")    exit 2
node tools/build.cjs ... --name a/b       -> USAGE: --name must be a plain file name, without "/" or "\" (you gave "a/b")      exit 2
node tools/build.cjs ... --name ..x       -> USAGE: --name must not contain ".." (you gave "..x")                              exit 2
node tools/build.cjs ... --name c:evil    -> USAGE: --name must not contain ":" (you gave "c:evil")                            exit 2
node tools/build.cjs ... --name ""        -> USAGE: --name must not be empty                                                  exit 2
node tools/build.cjs ... --name           -> USAGE: --name needs a value                                                      exit 2
node tools/build.cjs ... --frob 1         -> USAGE: unknown option --frob                                                     exit 2
node tools/build.cjs ... --name ok-name   -> built ...\ok-name.html ... copied audio ...                                      exit 0
```

Nothing is written when a name is refused (test: the out folder is not created, and nothing is written next to it).
A storyboard that does not load also exits 2 now (with `USAGE:`), as in `render.cjs`. A missing voice file still exits 1.

### 2.8 Page type checks and the error box

The page's own check (`kit/template/index.html`, the `SB_REQUIRED` and `SB_ITEMS` lists and `sbProblems`) tests the kind
of value for each field: numbers must be finite numbers, text must be non-empty text, and `words` and `chapters` must be
non-empty lists. Each word and chapter must have text, start and end with the right kinds.

Round 4 adds `chapter_tags`: if it is there, it must be `true` or `false`. Any other value (including `null`) gives
`"chapter_tags" has the wrong type (expected true or false)` in the box. Tests: `chapter-tags.test.cjs`, "the page refuses a
non-boolean chapter_tags with its on-screen error box".

The box heading depends on whether a storyboard exists:
- No storyboard at all: `No storyboard data loaded.` (followed by `window.STORYBOARD is missing`).
- A storyboard that is present but has a bad field: `Storyboard data is invalid.`, followed by the field lines.

### 2.9 Caption-text rule and grep proof on `kit/template/index.html`

- The duration literal `61.03` (and `61.030`): not in the template (grep: 0 matches for `61.03`, `61.030` and `6.103e1`). The
  test "Caption-text rule" in `storyboard.test.cjs` checks it. The test reads every number in the template and compares it
  with each storyboard's `meta.duration`.
- Caption word literals in the old `["word",0.434,0.5]` form: 0 of 165 found (grep for `["What",0.434`: 0 matches).
- Chapter texts (all 17, case and punctuation ignored): 0 found in the template (checked by the same test).
- Caption runs of three (every run of three consecutive caption words, case and punctuation ignored): 0 found (same test).
- `const WORDS=[` and `const TAGS = [`: 0 matches in the template (grep).
- The new `chapter_tags` code contains only the field name and no chapter text (same test).

Single caption words in comments: the template still contains single ordinary words that are also caption words
("physics", "antenna", "chameleon", "temperature", and others). Jacob decided that single words are allowed.

**Comments compared with the reference** (final line numbers in the template; reference lines in brackets).
Method (round 5): a script compared the text of every `//` comment and every one-line `/* */` comment in both files,
ignoring line numbers. The one comment that spans lines (the CAPTIONS heading) was checked by hand. The script is not in
the repo.

Comments that differ from the reference (reworded or removed):
- Line 136 [65], three.js heading. Reference: "three.js (exact version, CDN with a fallback CDN)". Template: "three.js
  0.160.0 (the same module file the reference loads from jsdelivr; kit/vendor holds a copy)". Reworded because the kit page
  does not load three.js from a CDN. (This one was missing from the earlier list.)
- Line 675 [596], SET T heading. Template: "antenna / paint and dye crossed out". Reference: `"no paint, no dye, just
  physics"`. The reference text is a chapter text, so it was reworded.
- Line 751 [672]. Reference: "attract mates: hearts drift from chameleon 1 to chameleon 2". Template: "hearts drift from
  chameleon 1 to chameleon 2". The words "attract mates:" were removed because they are a chapter text. The rest is the same.
  (An earlier version of this report said the line was removed. It was reworded, and this is the final wording.)
- Line 758 [679]. Reference: "fight rivals: lightning between them". Template: "lightning between the two characters".
  "fight rivals" is a chapter text, so the words were removed and the rest reworded.
- Line 885 [810], CAPTIONS heading (a line inside a multi-line comment). Reference: "built from captions_words.json; current
  word highlighted". Template: "built from the word list in window.STORYBOARD.words; current word highlighted". Changed in
  round 5: the old file is no longer read, so the old name was wrong. The code is unchanged.

Comments that are the same as the reference (no change): photons, lines 649 to 651 [570 to 572]; the temperature comment,
line 761 [682]; "the lost language", line 764 [685].

New comments (not in the reference), with their final line numbers: 62 (storyboard data heading), 64 to 66 (the kinds of
value the page checks), 75 (lists), 87 (what the check returns), 98 (inline note), 103 (the `chapter_tags` check, code on
lines 104 and 105), 113 (the two box headings), 131 (the word list shape), 133 (the `chapter_tags` switch, code on line 134),
137 to 139 (how three.js text is loaded), 150 (where the voice file is), 873 (the hide, code on the same line) and 875 (the
early return in `updTag`).
- Not a comment, but changed: the browser tab title. The reference has the title text in its `<title>`; the template has
  `<title></title>`, and the title comes from `meta.title` in the script.

**The literal `61.1` (open item for stage 2).** The template still has `61.1` in three places, at lines 841, 859 and 921
(the reference has them at 762, 780 and 846). They are not the duration (61.03), so the rule does not flag them. Stage 2
must read them from the storyboard. They are not changed in stage 1 (scenes are out of scope).

### 2.10 Missing values and unknown names: real output (round 5)

Commands run from `kit` after the fix (the first one is the reported bug):

```
node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json --name --out-dir <folder>
  -> USAGE: --name needs a value                       exit 2; the folder was not created; no --out-dir.html written
node tools/build.cjs --storyboard storyboards/chameleon/storyboard.json --out-dir
  -> USAGE: --out-dir needs a value                    exit 2
node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --out
  -> USAGE: --out needs a value                        exit 2
node tools/regress.cjs --ref --cand x
  -> USAGE: --ref needs a value                        exit 2
node tools/regress.cjs --storyboard storyboards/chameleon/storyboard.json --times -1
  -> USAGE: --times must be a list of numbers of 0 or more   exit 2 (a negative number is a value, not a missing one)
node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --start-sec -1 --out x.mp4
  -> USAGE: --start-sec must be a number of 0 or more (seconds) (you gave "-1")   exit 2
node tools/render.cjs --storyboard storyboards/chameleon/storyboard.json --constructor 1
  -> USAGE: unknown option --constructor               exit 2 (before the fix this was accepted as an option)
```

Tests for this (all pass in the final runs, section 2.1):
- `build.test.cjs`: "every build option refuses a missing value ..." (six cases, including the reported one), and "a
  single-dash value is a value ..." (`--name -1` is accepted as `-1.html`).
- `render.test.cjs`: "every render option that takes a value refuses a missing one ..." (21 options, each last on the line
  and each followed by `--no-audio`), "render gives its own message for negative numbers ..." (`--duration -1`,
  `--chunks -1`), and "render refuses names that are not options, even ones JavaScript objects have ..."
  (`--constructor`, `--toString`, `--__proto__`).
- `regress.test.cjs`: "every regress option that takes a value refuses a missing one ..." (13 options, each last and each
  followed by `--full`), and "regress gives its own message for negative numbers ..." (`--times`, `--every`,
  `--tolerance`, `--max-pct`, `--after-words`).
- `storyboard.cjs` has no command-line options, so it has no such test.

Not changed: `--seed -5` is accepted as a seed. A negative whole number is a valid seed for the page's random number
generator, so it is not an error.

Stray file: before the fix, `kit/build/--out-dir.html` existed (1,494,356 bytes, created 13:15:25, the bug's output; its
first bytes are the start of an HTML page). `Get-Item` confirmed it, and it was deleted. `Test-Path` afterwards: `False`.

### 2.11 Temporary test folders: counts before and after (real numbers)

The tests make folders under the Windows temp folder (`C:\Users\jpsve\AppData\Local\Temp\`), named `kit-...`. Each test
file now removes its own folders when it finishes, pass or fail (`tests/temp-dirs.cjs`). Counts were taken with
PowerShell (`Get-ChildItem ... -Filter 'kit-*'`):

| When | `kit-*` folders | Note |
|---|---|---|
| Start of round 5 | 1557 | left by test runs of rounds 1 to 4 (before the cleanup existed) |
| Before the first full `npm test` (Node 24) | 1557 | |
| After the first full `npm test` (Node 24) | 1557 | no new folders (change 0) |
| After the failure check (a scratch test that makes a folder, then fails on purpose) | 0 new | `kit-cleanup-check-*` folders: 0 before, 0 after, although the test failed on purpose |
| Before the final `npm test` (Node 24) | 1588 | up 31 since the first run (see below) |
| After the final `npm test` (Node 24, 67 of 67 passed) | 1588 | no new folders (change 0) |

**What I could not clean up.** I tried to delete the 1557 old `kit-*` folders. The permission check refused the deletion
(it treated it as a sweep of shared scratch space). I did not try any other way around that. The old folders are still
there. They are all from this kit's test runs. Jacob, or the main conversation, can decide whether to delete them.
Nothing in the tests needs them.

**The 31 extra folders.** Between the first full run and the final run the count went up by 31. In between I stopped a
set of test runs that had started twice by mistake (section 2.2a). A stopped process does not run its cleanup, so folders
it had made were left. I think that is the cause. I did not check each of the 31 folders, so this is a likely cause, not a
measured one. The two complete runs after that (Node 18 and Node 20) and the final Node 24 run left no new folders.

The folder `kit_render...` (one folder, from an earlier render run without `--work`) was not touched. It is not part of the
tests.

### 2.12 The per-frame chapter-tag tests (every frame, no sampling)

Both tests in `tests/chapter-tags.test.cjs` now check every frame of the video: f = 0 to 1830 (1831 frames), t = f / 30,
the same count the renderer uses (`round(61.03 * 30)`). Each frame is drawn with `window.__renderAt(t)`, in one browser
session per page. No screenshot is taken.

| Test | What is read in each frame | Frames | Result | Runtime (alone, Windows PC) | Runtime (inside `npm test`, Node 24) |
|---|---|---|---|---|---|
| "the tag line is not visible in ANY frame" | the tag line's display, visibility, opacity and text (chapter_tags false) | 1831 | visible or with text in 0 frames | 95.5 s | 146.9 s |
| "the caption words ... equal ... at EVERY frame" | caption text, every word's text, state and box (x, y, width, height), on two pages (chapter_tags false and true); plus the tag line's display on the false page | 1831 | equal in all 1831 frames | 194.6 s | 216.5 s |

In the second test the chapter_tags true page showed a tag line in 1817 of the 1831 frames. The other 14 frames fall
between chapters, where no tag is shown. The test fails if the true page never shows a tag, so it cannot pass by
accident.

Cost: the two tests take about 3.5 to 4 minutes in all. This is the largest part of the test time (section 2.1). Jacob
can decide whether to keep both tests at this length or sample again (section 5). No other test in the file was changed
in this way; for example, the test "when chapter_tags is left out, the tag line is hidden at every probe time" still checks
6 times, as before.

## 3. What I chose myself (numbers, names, designs) and why

Every number below is either given by the handoff files (marked "given") or chosen by me (marked "chosen"). Round 4
choices are the last group.

| Choice | Value | Given or chosen | Why |
|---|---|---|---|
| Pass tolerance per channel (default) | 0 | given (handoff: tolerance 0 when the page is deterministic) | Determinism check passed with the CSS motion switch on. |
| Max share of differing pixels (default) | 0 (zero pixels) | given (handoff: zero differing pixels when the page is deterministic) | Strict identical-render rule. |
| CSS motion switch in the harness | ON for both pages by default; `--keep-motion` turns it off | chosen (round 3) | Step 2 of the handoff says to remove the source from the harness. The renderer is not changed. |
| Dense timestamp set | each caption word start + 0.03 s (165 frames) | given (skeptic round 2 request) | Lands just after each word starts, where the transition shows. |
| Every-0.1-second sweep | 611 frames (0 to 61.0 s) | given (skeptic round 2 request) | Sampling. |
| Captions-only mode | caption text, tag line and word states; no pictures | chosen (round 3) | Quick check that stays exact about the text. |
| Image names | 3 decimals with `_`, for example `8_000` | chosen (round 3) | Dense timestamps could otherwise share a name and overwrite each other. |
| Opt-in example value for noise tolerance | `--max-pct 0.1` (the old limit) | given, only as an opt-in example | Kept only for a future case where the reference is not deterministic. |
| Seed for the seeded random generator | 12345 | chosen | Any integer works. |
| Caption rule: run length | 3 consecutive caption words | given (overview section 0) | The rule. |
| Caption rule: how words are matched | lower case, apostrophes removed, other punctuation becomes a space | chosen | Jacob said "punctuation ignored"; this is the simplest reading that matches "No paint, no dye" with "no paint no dye". |
| Caption rule: duration literal | any number equal to `meta.duration`, so `61.03`, `61.030` and `6.103e1` | chosen | The overview says "the duration literal". |
| Caption rule: what counts as a number in code | a number not stuck to a letter or digit before it | chosen | So names such as `x61` or `y61_03` are not flagged. |
| Caption rule: tools are not covered | the rule applies to the template and later page modules only | chosen (round 2) | The tools are not page code; `FALLBACK_DURATION` in `regress.cjs` is a tool default. |
| Strict-rule test mark | a 3 x 3 pixel red square at 10 px from the left and top, at 540x960 | chosen | Small enough to pass the old 0.1 % limit (252 pixels measured), and big enough to be a real change. |
| Deliberate failure | word "are" moved 0.3 s | given | The stage file's example. |
| Full-size timestamps | 0.1, 8, 22, 37, 45, 58 | 0.1, 22, 37, 58 given; 8 and 45 chosen | Two extra moments to cover more of the video. |
| Every-N-seconds check | every 2 s (31 frames) | given (Jacob's round-2 request) | Sampling. |
| Full render chunks | 4 | given | Stage file. |
| Built page: allowed web-free schemes in the offline test | `file:`, `blob:`, `data:` | chosen | These do not leave the computer; every other request is blocked and counted. |
| Built page: offline test wait | 120 s | chosen | Same wait the harness uses to open a page. |
| Vendor folder and file names | `kit/vendor/three.module.js`, `kit/vendor/THREE-LICENSE.txt` | chosen | Matches the handoff's "kit/vendor/". |
| Name of the injected text | `window.KIT_THREE_SOURCE` | chosen | Clear, and used in one place in the template. |
| Loading method for three.js | Blob address built from the text | chosen | The only approach that worked under file:// (see section 4). |
| No CDN fallback in the kit page | local copy only | chosen | A fallback would hide a broken local copy. The on-screen error shows instead. |
| Libraries | `pngjs` 7.0.0, `jpeg-js` 0.4.4, puppeteer-core 23.11.1 | chosen earlier (round 1) | Same puppeteer as the reference renderer; small image libraries. |
| Renderer capture | cdp-jpeg, quality 92, 2 animation waits | given (same as the reference) | Matches the reference. |
| Storyboard `schema_version` | 1 | chosen (round 1) | Lets a future format change be detected. |
| Chapter `anchor_hint` text | generated by a one-off script | chosen (round 1) | Notes only (the page does not read them). |
| Build output folder | `kit/build/` | given | Handoff. |
| Default `--every` length when no storyboard is given | 61.03 s | chosen (round 1) | Only a fallback for the frozen reference, which has no data file. |
| Optional `--ref-storyboard <file>` | default none | chosen (round 1) | The frozen reference does not read data. |
| Renderer working folder (`--work`) | made absolute before use | chosen (round 1) | A relative folder made the join step fail. Tested. |
| Options that take a value | stop with `USAGE: <flag> needs a value`, exit 2; one shared check (`optionValue`, round 5) for all three tools | chosen (round 1; round 3 made it a USAGE line; round 5 made it one shared check) | Tested in `build.test.cjs`, `render.test.cjs` and `regress.test.cjs` (section 2.10). |
| **Round 5:** a value that starts with `--` | treated as a missing value (another option), not as the value | chosen (round 5) | No real file name or number starts with `--`. A single `-` value (for example `-1`) is still a value. |
| **Round 5:** option names | only the tool's own option names are accepted (`hasOwnProperty`, not `in`) | chosen (round 5) | `--constructor` and `--toString` were accepted before. |
| **Round 5:** temp folders in tests | made through `tests/temp-dirs.cjs`; removed by an `after()` hook | chosen (round 5) | A test that fails still cleans up (section 2.11). |
| **Round 5:** per-frame tag tests | every frame (1831), no sampling | given (review item 4) | Runtime 2 to 4 minutes (section 2.12). |
| Bad numeric options | refused before any work, exit code 2, `USAGE:` line | chosen (round 2) | Exit code 2 matches the regression tool's setup and usage errors. Tested. |
| Capture method checked up front | png, jpeg, cdp-jpeg, raw | chosen (round 3) | The list in `render_fast.cjs`. Tested. |
| Even width and height | required | chosen (round 2) | The video encoder refuses odd sizes (measured with ffmpeg). |
| Storyboard type kinds on the page | number, text (non-empty string), list (non-empty array) | chosen (round 2) | Covers the wrong-type cases in the skeptic report. Tested. |
| Test script | lists the five test files by name | chosen (round 4; round 2 chose four) | Works on Node 18, 20 and 24 without shell globbing. |
| Empty entry in `regress --times` | refused with exit code 2 | chosen (round 1) | `8,` used to become a 0 s timestamp. Tested. |
| Missing voice file in the renderer | stops before rendering, exit code 1 | chosen (round 1) | The renderer used to fail only at the mux step. |
| Clean-up of old diff/side images | deletes only images listed in `regress-written.json` | chosen (round 1) | The earlier rule deleted files the user made. |
| Size mismatch | side-by-side image written, sizes reported, no diff image | chosen (round 3) | There is no pixel-by-pixel diff for two pictures of different sizes. Tested. |
| **Round 4:** where the switch sits | top level of `storyboard.json`, next to `chapters` | chosen (round 4) | It controls how the chapter list is shown. The other option was `meta`. Either works; this is documented. |
| **Round 4:** default of the switch | false (hidden), when the field is left out | given (Jacob's decision) | The chameleon also sets false on purpose. |
| **Round 4:** tag probe offsets | fade-in 0.15 s after the start; fade-out 0.12 s before the end; plus the middle | chosen (round 4) | The tag fades in over 0.3 s and out over 0.25 s. At 0.15 s the opacity is 0.5 and at 0.12 s before the end it is 0.48, so both edges are really sampled. |
| **Round 4:** tag probes count | 3 per chapter, 51 in all | chosen (round 4) | One per chapter region, plus the two edges. |
| **Round 4:** where probes are added | tag-code run only, and not with `--times` or `--after-words` | chosen (round 4) | The main run uses the standard list. An exact list given by the user is used as given. |
| **Round 4:** probe at 61.08 s | the last chapter's fade-out probe, past the 61.03 s end | chosen (round 4) | The chapter ends at 61.2 s in the storyboard. No video frame reaches it. |
| **Round 4:** probes without a storyboard | taken from the chameleon storyboard | chosen (round 4) | The frozen reference has the same chapter times (checked by the test that compares them). |
| **Round 4:** output folders | `<out>/main` and `<out>/tag-code` | chosen (round 4) | Each run keeps its own report and images. |
| **Round 4:** exit code | 0 only if every run passes; 1 if any run fails; 2 for setup | chosen (round 4) | The task asked that the command fails if either run fails. |
| **Round 4:** caption reason under a failing row | printed | chosen (round 4) | So a tag or caption difference is visible on screen. |
| **Round 4:** page load timeout | 120 s (the default is 30 s) | chosen (round 4) | Two tests timed out at 30 s when the test files ran at the same time. |
| **Round 4:** fonts wait before each capture | `document.fonts.ready` before each picture (kit tools only) | chosen (round 4, Part B3) | Keeps the kit strict; the frozen reference has no such wait (a stated difference). |
| **Round 4:** `--name` rules | no `/`, `\`, `..` or `:`; not empty | chosen (round 4, Part B6) | The colon rule is my addition beyond the requested rules, to stop drive or stream names. |
| **Round 4:** exit code for build usage | 2 (also for a storyboard that does not load) | chosen (round 4, Part B6) | Matches `render.cjs` and `regress.cjs`. A missing voice file stays at 1. |
| **Round 4:** tag hidden in the page | `display: none` (the `hide` class) and no text written | chosen (round 4) | The line takes no space and cannot be seen. |

## 4. What I did not check, or am unsure about

- **MP4 files are not identical frame for frame, even between runs of the same reference renderer.** 691 of 1831 frames
  match between two reference runs (section 2.4). The kit's own two renders also differ slightly (section 2.4). Picture
  checks use the regression tool, which compares each sampled moment directly.
- **The chameleon video now differs from the approved page only by the missing tag line.** This is what the page-level
  checks show, at the moments they sampled: with the tag hidden on both sides, the kit page matches the reference at 22
  default moments, 31 every-2-second moments, 6 full-size moments and 165 dense moments (all with zero differing pixels),
  and the caption states match at 611 moments every 0.1 s. With the tag shown, the tag matches at 51 probe times. The
  full MP4 was not compared picture by picture, so for the MP4 this is a claim based on the page checks plus three frames
  (section 2.4). In those three frames I checked only the tag band (empty) and the caption band (text present, counts
  close to the reference). I did not compare the whole of those frames.
- **Only the moments listed were compared at full size** (6 moments at 1080x1920). The full video was not compared picture
  by picture.
- **The reference renderer was run with `NODE_PATH`** pointing at `kit/node_modules`, because `render_test/` has no packages
  of its own. Its code was not changed.
- **Node versions were tested on this Windows PC only.** `npm test` passed 67 of 67 on Node 24.14.1 (final run). Node 18.20.8
  and 20.20.2 passed the same five test files run directly (not through `npm`), 67 of 67 each (section 2.1). The GitHub
  Linux runner was not tested with any of them.
- **Chrome only, on this Windows PC.** The determinism results (section 2.5) apply to this machine and this Chrome.
- **Test time is now about 6 minutes 41 seconds** on this PC (400 s on Node 24). It was about 2 min 49 s in round 4 (168.8 s).
  The increase is the two per-frame chapter-tag tests (section 2.12). Jacob can decide whether to keep that length.
- **Stale test folders remain.** 1557 `kit-*` folders from earlier runs are still in the Windows temp folder, because the
  deletion was refused (section 2.11). The tests now leave none behind. Jacob or the main conversation can remove the old
  ones.
- **A negative seed is accepted.** `--seed -5` is a whole number, so it is taken as a seed. It is not an error. Not changed.
- **Round 5 found one more option problem beyond the list:** `--constructor` and `--toString` were accepted as options.
  Fixed and tested (section 2.10).
- **Round 5 did not run a full 4-chunk render.** `render.cjs` changed only in its argument checks, so a short render, a
  rebuild and the built-page regression were run instead (section 2.2a). The chameleon MP4 in `kit/render/` is the round 4
  file.
- **No CDN fallback.** If the local copy ever fails to start, the page shows its error box instead of loading from the
  internet. I think that is right (the local copy is tested), but Jacob should know it is a choice.
- **The offline check covers the page's own requests only.** It proves no request left the page in the test run.
- **The page type check was not shown to fail on the old template.** The new test passes; I did not measure the old
  behaviour against it.
- **Caption-text rule limits.** Joined words, split statements and other forms of the number are not caught (README). The
  rule is a guard, not a proof.
- **The `61.1` literals** (section 2.9) are still in the template. Stage 2 must read them from the storyboard.
- **Tools are not covered by the Caption-text rule.** `FALLBACK_DURATION = 61.03` in `kit/tools/regress.cjs` is a tool
  default (documented in a comment). Later stages should decide whether tools count.
- **The built page and the tag-code run.** A built page has its own copy of the storyboard, so its tag line cannot be
  switched by the harness. Use `--only main` for it. Without `--storyboard`, the tag-code run compares the built page as it
  is, and fails, because its line is hidden. This is documented; it is not a bug.
- **Old output folders left in place:** `kit/render/regress/*.json` and the other single-run files from rounds 2 and 3
  (for example `render/regress-full/`, `render/shift-test/out`). They are not used now, and the tool will not write over
  images it did not write. Jacob can delete them.
- **`npm audit` showed 9 high-severity findings** in puppeteer-core 23.11.1's helper packages (`basic-ftp`, `extract-zip`,
  `zod`), as in round 3. The audit was not re-run this round. The fix means moving to puppeteer-core 25, which the audit calls
  breaking. Not changed. Our tools only use an installed Chrome, do not download browsers, and do not read FTP or zip files.
  Needs Jacob's decision.
- **Stage 1 changes data only.** A new storyboard would still show the chameleon scenes.
- **The page only supports 9:16 layouts.** The aspect ratio is still written in the page's style rules.
- **Acceptance 5 is pending.** The review loop has not been run by me; the main conversation runs it.
- **Acceptance 6 is pending.** Jacob must open `kit/build/chameleon.html`, watch it, and confirm it plays the same as the
  approved look, except for the tag line, which is now hidden by his decision.

## 5. Anything Jacob must look at or listen to, and decisions for him

- **Look at the chameleon video without the tag line.** It is the approved video with the chapter label removed, by his
  decision. Please confirm the look: `kit/build/chameleon.html` (double-click, press Play; keep `voice.mp3` beside it), and
  `kit/render/chameleon-1080.mp4` (the full 1080x1920 kit render, 1831 frames, 61.03 s, with voice). Acceptance item 6 is
  still pending until he confirms.
- **Decision (his, already made): the chameleon has no tag line.** The switch is set to false on purpose.
- **Decision for Jacob (not made): where the switch sits.** I put `chapter_tags` at the top level of the storyboard, next
  to `chapters`. Moving it under `meta` would also work. If he prefers `meta`, it is a small change.
- **Decision for Jacob (not made): should the renderer also switch the caption transition off?** It would make every video
  frame repeatable (no more single-frame differences between renders), but it would remove the 0.08 s caption pop, so the
  video would look different from the approved one. Not done. Until he decides, the video keeps the transition, and the
  regression tool keeps the switch on for its own comparisons.
- **Decision for Jacob (not made): the length of the per-frame tests.** The two tests that check every frame take about 3.5 to
  4 minutes. He can keep them, or ask me to sample them again (section 2.12).
- **Decision for Jacob (not made): the old temp folders.** 1557 `kit-*` folders from earlier test runs are in the Windows
  temp folder (section 2.11). I was refused permission to delete them. He can delete them, or allow it.
- `E:\Youtube Project\youtube-3d-pipeline\kit\render\chameleon-1080-with-tags.mp4`: the round 3 render, with the tag line.
  Kept for comparison. Not used by any check.
- `E:\Youtube Project\youtube-3d-pipeline\kit\render\reference-1080.mp4`: the reference render from round 2, made with the
  unchanged reference renderer.

## 6. Commits made, and what is waiting

- No commits. Nothing is pushed. The main conversation commits after the review loop ends clean (if Jacob says so).

Files created or changed in the 3D repo, round 5 (the review fixes):

- `kit/tools/common.cjs`: the shared `UsageError` class and the `optionValue` check (missing value), exported.
- `kit/tools/build.cjs`: uses the shared check for `--storyboard`, `--name` and `--out-dir`.
- `kit/tools/render.cjs`: uses the shared check; accepts only its own option names (section 2.10).
- `kit/tools/regress.cjs`: uses the shared check for every value option.
- `kit/template/index.html`: one comment changed (line 885, CAPTIONS heading). No code changed.
- `kit/tests/temp-dirs.cjs`: new file. The temp-folder helper and its cleanup hook. Not a test file itself.
- `kit/tests/build.test.cjs`, `kit/tests/render.test.cjs`, `kit/tests/regress.test.cjs`: the flag tests (section 2.10); temp folders
  through the helper.
- `kit/tests/chapter-tags.test.cjs`: the "no tag shown" test split in two, and both now check every frame (section 2.12).
- `kit/tests/storyboard.test.cjs`, `kit/tests/chapter-tags.test.cjs`: temp folders through the helper.
- `kit/README.md`: round wording removed; test counts and timings; option rule; the temp-folder helper.
- `kit/reports/stage1-report.md`: this report (section 2.0a and sections 2.1, 2.2a, 2.9 to 2.12, 3, 4, 5 and 6 changed).
- Outputs (git-ignored): `kit/build/chameleon.html` and `kit/build/voice.mp3` (rebuilt); `kit/render/r5-*` (round 5 runs and text
  outputs) and `kit/render/final-tests-*-r5.txt`.
- Deleted: `kit/build/--out-dir.html` (the bug's output).
- Not changed: `render_test/` (frozen reference), `.gitignore`, the Pexels repo, anything committed or pushed (nothing committed).

Files created or changed in the 3D repo, round 4 (rounds 1 to 3 are listed in the round 3 version of this report):

- `kit/storyboards/chameleon/storyboard.json`: added `"chapter_tags": false` (top level, before `chapters`).
- `kit/template/index.html`: the `chapter_tags` check in `sbProblems`, the `SHOW_TAGS` switch, the hidden tag element
  (`updTag` returns early when hidden).
- `kit/tools/storyboard.cjs`: the validator for `chapter_tags`.
- `kit/tools/common.cjs`: `TAG_HIDE_CSS` and `addStyleAtStart(css, id)`, the `hideTag` option of `openPage`, the 120 s page
  load timeout, the fonts comment.
- `kit/tools/regress.cjs`: the two runs (`--only`), the tag probes, the per-run folders, the tag-line column, the caption
  reason under failing rows, the check that a built page cannot take a changed setting.
- `kit/tools/render.cjs`: the fonts wait before each picture.
- `kit/tools/build.cjs`: the `--name` checks, exit code 2 for usage problems.
- `kit/tests/regress.test.cjs`: updated for the two runs; new test for a built page with a changed setting.
- `kit/tests/build.test.cjs`: exit code 2 for a broken storyboard; new tests for `--name`.
- `kit/tests/chapter-tags.test.cjs`: new file, 9 tests.
- `kit/package.json`: the test script lists `tests/chapter-tags.test.cjs`.
- `kit/README.md`: rewritten (two runs, chapter tag switch, build options, field table).
- `kit/reports/stage1-report.md`: rewritten (this file).
- Outputs (git-ignored): `kit/build/chameleon.html` and `kit/build/voice.mp3` (rebuilt); `kit/render/` (new `r4-*` files, the new
  `chameleon-1080.mp4` and its log, the renamed `chameleon-1080-with-tags.mp4` and its log).

Not touched in round 4: `render_test/` (frozen reference; `git status` shows no change there), `.gitignore` (unchanged this
round), the Pexels repo.

## 7. Recommended first step of stage 2

Convert **`layer_stack`** first (the skin cross-section, roughly 6.6 to 15.2 s, set S in the page).

Why, in my judgement:
- It is self-contained: its own group, its own timings, and no other scene depends on its objects.
- It needs both of the things stage 2 must prove: a number that drives it (the green/dark skin value) and labelled
  timings that come from the storyboard instead of the code.
- It has no 3D character, so it is the cheapest test of the approach. The chameleon character is shared by three scenes
  and should be converted after the simpler scene types.

Test for the first conversion: the two-run regression must pass at every default timestamp (both runs), plus the dense check
(`--after-words 0.03`) and a sample of the same moments at full size, before anything else is moved. The Caption-text rule
must be added to the new scene module's test. Stage 2 must also replace the three `61.1` literals (section 2.9) with values
read from the storyboard.
