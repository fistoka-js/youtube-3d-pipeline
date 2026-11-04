# 3D Video Kit: Overview and Shared Rules (read this before any stage)

This file is the shared context for five stage handoffs (01 to 05). Read it fully before starting a stage, then read that stage's file. Each stage file says what to build, how to verify it, and what you may decide alone. If a stage file and this file disagree, the stage file wins for that stage; CLAUDE.md wins over both.

## 0. Definitions (these words mean exactly this in every handoff file)

- **Repo root**: `E:\Youtube Project\youtube-3d-pipeline`. All paths like `kit/reports/...` are relative to it. The handoff files themselves live in `kit/handoffs/`.
- **Reference page**: `render_test/index.html` with `render_test/voice.mp3`. It is the approved chameleon video and is FROZEN: never edit, move or delete anything in `render_test/`.
- **Flag**: make the decision yourself, keep going, and list it in the stage report under "What you chose yourself" with the value and the reason.
- **Ask / stop and ask**: stop work on that item, write the question and your recommendation in chat, and wait for Jacob's answer. Do not continue with a guess.
- **Accepted**: Jacob has written in chat that the stage is accepted (or told you to start the next one). Delivering a report is NOT acceptance. After you deliver a stage report, stop and wait.
- **Clean review**: two fresh skeptic rounds in a row that both return CLEAR, using the review loop in CLAUDE.md (fixer, then fresh skeptics, cap 8 rounds). If the cap is reached without two clear rounds in a row, stop, report what is still open, and do not commit unless Jacob tells you to. If the fixer disagrees with a skeptic finding, stop the loop and let Jacob decide.
- **Identical render**: zero differing pixels versus the reference at every checked timestamp. A frame may differ only under the rule in the stage file that allows it, with the cause explained and the side-by-side image in the report.
- **Caption-text rule** (applies to the template, engine and scene modules, in every stage): the code must not contain (a) any chapter text, (b) any run of 3 or more consecutive caption words from any storyboard, or (c) the video duration literal. Single ordinary words in code comments, variable names or asset names (for example "physics", "antenna") are allowed. A test must enforce (a) to (c) using the real storyboard files.
- **Plain language**: short sentences; any technical term is explained once in a few words; numbers come with a unit.
- **Guess**: anything you did not measure or verify in this session. Label it "guess" or "estimate" in reports.
- **If a handoff is ambiguous**: choose the reading that changes least of what Jacob has already approved (looks, sound, behaviour), state the reading you chose in the report, and carry on. If the ambiguity touches a hard rule, money, the Pexels repo, a push, or a visible change to an approved video, ask instead.

## 1. The goal

Jacob runs an automated faceless YouTube Shorts channel. The current pipeline (the "Pexels repo") makes stock-footage videos. A prototype 3D explainer page about chameleons was built, refined, and approved by Jacob. He wants 3D videos like it, with the pipeline's music and sound effects, to become the main format, produced on a second channel.

The kit is the machinery that turns any suitable topic into a 3D video automatically:

1. A storyboard data file (JSON) describes a video: its scenes, their parameters, and when things happen (anchored to spoken words).
2. A fixed template page (three.js) plays any valid storyboard.
3. A scene library of reusable scene types (written once by hand, reused by many videos).
4. An LLM step that writes the storyboard from the script and word timings.
5. A renderer that turns the page into an MP4, plus music, sound effects and loudness.
6. Pipeline integration: topic, script, voice, timings, storyboard, render, mix, private upload, human review.

The five stages:

| Stage | File | Outcome |
|---|---|---|
| 1 | 01-stage1-data-file-and-regression.md | Captions, chapters and metadata come from storyboard.json; renders are identical to the reference (see definitions); regression harness exists |
| 2 | 02-stage2-scene-library.md | Every scene, camera move and light is driven by the storyboard; no topic-specific times in the page code |
| 3 | 03-stage3-second-topic.md | A second topic is made with the library; we measure how much new work a topic costs |
| 4 | 04-stage4-llm-storyboard.md | The pipeline writes and validates storyboards itself, with automated quality checks |
| 5 | 05-stage5-pipeline-integration.md | Full 3D pipeline in the 3D repo: render, music, SFX, loudness, private upload, review |

Do one stage at a time. Do not start the next stage until Jacob has accepted the current one (see "Accepted" in the definitions). If a stage turns out to need work that belongs to another stage, do not do it early: write it in the report as a recommendation.

## 2. The person

Jacob is a Computer Engineering student with no coding background. He reads your reports, not your code.

- Report in plain language. Short sentences, no jargon without a one-line explanation.
- Say plainly when something is a guess, and flag every number you chose yourself (thresholds, timings, sizes).
- Verify before claiming. Never say something works unless you ran it and saw the result. Say what you did not check.
- He judges looks and sound himself. You cannot see or hear in a human way; when a result needs his eyes or ears, prepare it (frames, a short clip, a side-by-side) and ask.
- Do not comment on how long the session is, breaks, or how much work it is.

## 3. Hard rules (never break these)

- Never read, print, or copy `.verticals/config.json`, `.verticals/youtube_token.json`, `client_secret.json`, or any file holding keys or tokens. Never ask Jacob to paste a key or token into chat.
- `CLAUDE.md` and `.claude/` stay local: never commit or push them.
- Git: commits are allowed without asking (run the tests first, stage files BY NAME only, never `git add .` or `-A`, never stage secrets or local files, report the file list and commit message afterwards). Every push needs Jacob's explicit yes, every time. Always `git pull --rebase` before a push. Never force-push.
- The Pexels repo (`E:\Youtube Project\youtube-shorts-pipeline`) is LIVE and scheduled (Mon/Wed/Fri 14:17 UTC; runs often start hours late). You may only READ it, and only in stage 3 (topic names for the feasibility list) and stage 5 (to learn how the upload step and its secrets are named). Never run git commands that change it, never edit a file in it, never push to it. If something in it seems to need a change, stop and ask.
- Push timing: a push to the Pexels repo is never allowed on a run morning (Mon/Wed/Fri until that day's run has finished and its queue-state commit has landed), but this handoff set never pushes to it. For the 3D repo, which has no schedule until Jacob approves one, a push needs Jacob's explicit yes but may happen on any day. Once a schedule exists in the 3D repo, the same run-morning rule applies to it.
- All work happens in the 3D repo: `E:\Youtube Project\youtube-3d-pipeline` (GitHub: `fistoka-js/youtube-3d-pipeline`, PRIVATE). It must stay private (it contains music files). Its workflows are manual-only (`workflow_dispatch`); only stage 5 may add a schedule, and only after Jacob's explicit yes.
- Uploads to YouTube are always private and wait for human review.
- Do not delete Jacob's files outside the 3D repo. Inside the repo, delete only files you created yourself; for anything else, move it to an `_old/` folder and say so in the report.
- Use the review loop defined in CLAUDE.md (see "Clean review" in the definitions above) for every commit that changes code or data. Read-only analysis does not need it. You may run the loop per commit or per group of 2 to 3 related commits; say which in the report.

## 4. What you may decide alone, and what needs Jacob

Decide alone (and flag each decision with a one-line reason):
- Code structure, file names, module layout, internal APIs, test design. If you change a file or folder name that a handoff file mentions, say so in the report.
- Schema field names, as long as they are documented in the schema and `kit/README.md`.
- Numeric thresholds: use the value or range a stage file gives. If the file gives only a default, use it and flag it. If the file gives no number and the value affects what the viewer sees or hears, pick one, flag it, and mention it in the "Anything Jacob must look at or listen to" section.
- Which scene to convert first, the order of sub-steps, how to split commits.
- Fixing bugs you find on the way, if the bug is in code this stage touches. A bug elsewhere: list it in the report and do not fix it.

Ask Jacob first (stop and ask, do not guess):
- Anything that changes how a video looks or sounds compared with what he approved, unless the stage file explicitly allows it.
- Adding a paid service, a new account, a new API key, or anything that costs money.
- Any change to the Pexels repo.
- Every push.
- Making the 3D repo public, adding a schedule, creating or connecting a YouTube channel.
- Expanding the scope of a stage, or skipping an acceptance check.
- Deleting anything you did not create.

If you are blocked, write down what you tried, what failed, and the options, then stop.

## 5. Current facts (as of 2026-11-03)

### 3D repo layout (relevant parts)
- `render_test/index.html`: the approved chameleon page (about 918 lines). Do not modify; it is the reference for regression tests.
- `render_test/voice.mp3`: the narration (61.087 s; Edge TTS `en-US-AndrewNeural`, rate +12%).
- `render_test/render_fast.cjs`, `package.json`, `package-lock.json`: the renderer (puppeteer-core 23.11.1).
- `.github/workflows/render_test.yml`: manual workflow that renders the full video on a GitHub runner and uploads it as an artifact.
- The rest is a copy of the Python pipeline as of Pexels-repo commit 6175512 (package `verticals/`, `tests/`, `niches/`, `music/`, `queue/` empty, `scripts/`).

### The page (render_test/index.html), facts from the code
- three.js 0.160.0 loaded from jsdelivr with unpkg fallback. Canvas renders at 540x960 by default; 1080x1920 output is supported by the renderer.
- Time is driven entirely by the audio clock; `window.__renderAt(t)` draws the frame at time t (used for frame capture).
- `WORDS` (line ~62): 165 caption words with start/end times, now from Whisper (base model, word timestamps). `DURATION = 61.03`.
- Five 3D "sets" placed far apart, the camera flies between them: A (hero/branch), S (skin layers), L (lattice), T (antenna), P (social).
- Camera: about 30 keys `ck(t, OFF.X, x, y, z, ..., ease)`. Lighting moods: table `SC` (about 10 rows) plus a few hard-coded special cases (physics tint 15.2-45 s, finale rim from 55.2 s).
- Helpers: `seg(t, a, b)` eased 0..1 ramps, `lerp`, `clamp`, `wlColor(s)` maps a wavelength number 0..1 (0 blue, 1 red) to a colour.
- Captions: chunks of up to 4 words / 22 characters, active word scales to 1.06 and turns yellow, gap between words 0.5em. `#tag` (chapter label) at top 6%, `#cap` (captions) at bottom 9%, `#shade` gradient behind captions, `cam.setViewOffset(...)` lifts the subject above the caption zone.
- Character: `makeChameleon2` (procedural lofted body, scale texture, casque, turret eyes, staggered legs). Jacob approved its look. Keep it as is.
- Scene changes usually lead the first word of the new scene by about 0.12-0.21 s.

### The video's scenes (time ranges, from the analysis)
| Time | Scene | Generic part |
|---|---|---|
| 0-3.2 s | The myth: chameleon on leafy backdrop, backdrop colour cycles, skin follows | character on a stage with colour cycle |
| 3.2-6.6 s | Red X, then yellow "?" pop up | icon pop-ups |
| 6.6-15.2 s | Skin layers: 4 see-through labelled slabs slide in; pigment granules spread/contract; swatch lighter/darker | layered cross-section with labels and particles |
| 15.2-22.3 s | Dive into the nanocrystal layer; lattice of crystals with joining lines | 3D lattice |
| 22.3-28.7 s | Relaxed: crystals close, blue-green; white light in, blue-green wave out; small chameleon appears | light rays, colour by wavelength |
| 28.7-38.7 s | Excited: lattice shakes, spreads, turns yellow/orange/red; light repeats with longer wavelength | lattice driven by a number |
| 38.7-45.5 s | Antenna and colour strip; tip colour and broadcast rings follow the same number; paint can and dye flask each get an X; atom appears | gadget driven by a number; prop "bust" |
| 45.5-55.2 s | Two chameleons: hearts, lightning + red flash + shake, sun, grey icons fade as both go grey | two characters with effect icons |
| 55.2-61 s | Finale: colour cycle, sparkles, "?" | outro |

### Proposed scene types (judgement from the analysis; refine in stage 2)
`character_stage`, `layer_stack`, `lattice`, `light_rays`, `meter_gadget`, `prop_bust`, `interaction`, `finale`. Shared: named number tracks (e.g. `wavelength`), colour rules (e.g. `by_wavelength`), lighting moods, named camera shots, word anchors.

Word anchor format proposed: `{"word": "reflect", "occ": 1, "edge": "start"|"end", "offset": -0.2}` meaning: the occ-th occurrence of that caption word, at its start or end, plus an offset in seconds. A plain `{"time": 12.3}` is also allowed.

### Rendering, measured
- Renderer: headless Chromium, `__renderAt(t)` per frame, capture method `cdp-jpeg` quality 92 with 2 animation-frame waits, time split into N chunks rendered in parallel, chunks joined by ffmpeg copy, voice muxed. Software WebGL (SwiftShader) on machines without a GPU.
- Jacob's PC (12-core i7, 20 logical CPUs, RTX 3050): full 61 s at 1080x1920 in about 2 minutes.
- GitHub runner, private repo: 2 vCPU. Full video took 1456 s (about 24 min), 1.26 fps, no page errors, output visually identical to the page (Jacob checked). With 2 CPUs, 4 chunks give no benefit over 2.
- The render script opens the page from a local file, so the page cannot fetch other files with XHR/fetch; data must be injected or inlined.

### Pipeline facts (Python package `verticals/`)
- Steps: topic from `queue/pending/` → research → draft (Claude; `draft.py`, returns script and optional `music_mood`) → audit (fact check; can redraft once; writes `queue/review/<topic>.md` with "NEEDS FACT CHECK" if a claim is unsupported) → voice (Edge TTS, Andrew +12%, retries 3 times) → captions (`captions.py`, Whisper base, word timestamps) → music (`music.py`) → assemble (`assemble.py`) → upload private → queue bookkeeping.
- Music: `music/tracks.yaml` holds tags plus measured `start_at` and `gain_db` per track (`scripts/measure_music_tracks.py`). Science niche picks only from `allowed_tracks` in `niches/science.yaml`: pulsar, event-horizon, singularity, nebula. Music sits 19 dB below the voice (Jacob chose this by ear). 1 s fade in, 2 s fade out. Ducking is effectively constant.
- Loudness: final two-pass gain-only step, finished videos about -20 LUFS, true peak at most -1.5 dBTP. Voice-to-music gap preserved. (-14 would need a limiter; not built.)
- Workflow `produce.yml` in the 3D repo is manual-only. Timeout currently 45 min (too short for 3D; stage 5 changes it).
- Typical existing run: 8-14 min. Runs commit queue state back to `queue/`.

## 6. Standard deliverables for every stage

At the end of each stage, write `kit/reports/stageN-report.md` in the 3D repo and give Jacob the same content in chat:
1. What was built, in plain language.
2. What was measured, with numbers, and how.
3. What you chose yourself (numbers, names, designs) and why.
4. What you did not check or are unsure about.
5. Anything Jacob must look at or listen to, with exact file paths.
6. Commits made (hash and message), and whether anything is waiting for a push.
7. Recommended first step of the next stage.

Keep `kit/README.md` up to date as the living description of the kit: folder layout, how to render a storyboard, how to run the regression test, the scene catalogue.
