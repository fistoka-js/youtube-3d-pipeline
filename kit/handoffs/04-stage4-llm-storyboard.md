# Stage 4: The pipeline writes, checks and repairs storyboards itself

Read `00-kit-overview.md` first, then `kit/reports/stage3-report.md`, `kit/AUTHORING.md` and `kit/topics-feasibility.md`. Stage 3 must be accepted by Jacob.

## Goal

Given a topic, the 3D repo's pipeline can produce a validated storyboard and a quality-checked render with no human in the loop, or else stop cleanly with a clear reason. Humans review only the finished private video (as today).

Still no upload and no music/SFX integration in this stage (stage 5). Work in the 3D repo only.

## New pipeline pieces (Python, in `verticals/`, matching the existing code style)

### 1. Topic gate (`verticals/kit_gate.py`)
- Before drafting, ask the LLM (via the existing `llm.py` client; never touch the key directly) whether the topic can be shown with the current scene catalogue (pass a compact catalogue: type names, one-line purpose, key params). Output: `feasible: yes|no`, the scene types it would use, and if no, the missing capability in one line.
- Combine with a cheap rule: if the topic matches a `no` entry in `kit/topics-feasibility.md`, treat as no.
- If not feasible: move the topic to a new `queue/needs-scene/` folder with a short `.md` explaining what is missing. Do not fail the run; pick the next pending topic (at most 3 attempts per run, your default; flag it).
- Log the decision. Keep a running list `queue/needs-scene/README.md` so Jacob can see which new scene types would unlock the most topics.

### 2. Script for 3D (`draft.py` extension)
- The existing draft step writes Shorts scripts. For 3D, the prompt also receives the catalogue and must write narration that suits the visuals (concrete, visual, one idea per 6-8 seconds). Add this as a 3D mode, keeping the existing mode unchanged (the existing tests must keep passing).
- The audit/redraft step stays exactly as is. A script that ends in "NEEDS FACT CHECK" still continues (as today), and the flag is carried into the review file.

### 3. Storyboard writer (`verticals/storyboard.py`)
Inputs: final script, reconciled word timings (from the existing captions step), topic, niche, catalogue, `AUTHORING.md`, the JSON Schema, and 2 example storyboards (chameleon and sky-blue).
Steps:
1. Ask the LLM for a scene plan first (short list: time span by words, purpose, scene type). Validate the plan cheaply (types exist, anchors resolve, coverage, pacing).
2. Ask for the full storyboard JSON for that plan. Use the LLM client's structured-output or JSON mode if it has one. If it has none, accept the reply only if the whole reply parses as JSON after removing a surrounding code fence; otherwise count it as a failed attempt (it uses one of the 3 repair attempts) and tell the model "reply with JSON only".
3. Run `kit/tools/validate.cjs` (call node from Python). If it fails, send the exact validator errors back and ask for a corrected storyboard. Up to 3 repair attempts (your default; flag it).
4. If still invalid after the 3 repair attempts: fall back to a deterministic "safe storyboard" builder in Python that uses only scene types that need no per-topic objects and cannot fail framing (choose 2 or 3 from the catalogue, for example `character_stage` or a title stage, a labelled diagram, `finale`), anchored to sentence starts. The fallback must always validate for any script. Mark the run as `storyboard: fallback` in the review file so Jacob knows.
- Save every prompt and response (without secrets) to the run's work folder for debugging, and save the final storyboard next to the review file as `queue/review/<topic>.storyboard.json`.
- Cost control: log token counts per call; report the typical cost per video in the stage report (estimate from the token counts and the model in use; say it's an estimate).

### 4. Render step (`verticals/render3d.py`)
- Calls `kit/tools/render.cjs` with the storyboard and voice, at 1080x1920, 30 fps, chunk count = number of CPUs available (2 on GitHub).
- Hard timeout per render: 60 minutes (default; flag it). On timeout or crash: one retry; then fail the topic cleanly (move to `queue/failed/` with the log tail, as existing failures do). The retry is separate from the QA repair round.

### 5. Automated quality checks (`verticals/kit_qa.py`)
Run on the rendered MP4 and on frames from `__renderAt`:
- Black frames: FAIL if the mean luminance of a frame is below 5% of full scale for more than 1.0 s in a row. (The chameleon video has a deliberate dark moment of about 0.6 s around 7.1-7.7 s, which must not trigger it.) Defaults; flag them.
- Frozen video: FAIL if consecutive frames differ by a mean absolute pixel difference below 0.2 (out of 255) for more than 2.0 s while the narration continues. Default; flag it.
- Caption checks: zoomed word overlap (reuse the stage 1/3 measurement), captions inside the safe area, no chunk wider than the screen.
- Subject framing: at each scene midpoint, the main subject's projected bounding box must be inside the frame and above the caption zone (the page can report this via a debug hook; add one to the template that returns screen-space boxes of named objects).
- Label collisions: the chapter tag (only when the storyboard setting `chapter_tags` is true; the default is false, and when it is false there is no tag to check) and scene labels must not overlap each other or the subject. Measure the overlapping area as a share of the smaller box: under 20% is WARN, 20% or more is FAIL.
- Audio/video length match within one frame.
- Contact sheet image (one frame per second) saved for the review file.
- Optional visual check by the LLM (send the contact sheet image to a vision-capable model with a short rubric: is each frame readable, is anything broken). This costs money per video: implement it behind a setting that is OFF by default, report the estimated cost per video, and ask Jacob whether to turn it on.
- QA result: `pass`, `warn` (the video continues to upload and the warnings are written in the review file), or `fail`. On `fail`: run exactly one automatic storyboard repair round (send the QA findings to the storyboard writer as feedback, re-validate, re-render, re-run QA). If the second QA is still `fail`, move the topic to `queue/failed/` with the reasons and the log tail, as existing failures do. FAIL-level checks: black frames, frozen video, length mismatch, subject outside the frame at a scene midpoint, caption word overlap, label collision of 20% or more. WARN-level checks: label collision under 20%, caption within 3% of the screen edge. Defaults; flag them.

### 6. Review file
Extend the existing `queue/review/<topic>.md` with: storyboard mode (LLM / repaired / fallback), scene list, QA results, contact sheet path, render time, token counts.

### 7. Command-line entry
`python -m verticals --kit3d --topic "<topic>" --no-upload` runs everything up to the QA'd MP4 locally. Keep the existing CLI behaviour unchanged.

## Test plan
- Unit tests: gate decisions with mocked LLM, storyboard repair loop with a mocked LLM that returns broken then fixed JSON, fallback builder always validates (property-style test over many random scripts), QA detectors on synthetic videos (a black video, a frozen video, overlapping captions).
- Integration (real LLM, local): run the full `--kit3d --no-upload` on 3 topics from `kit/topics-feasibility.md` marked `yes`, plus 1 marked `no` (must be routed to `needs-scene`). Never use topics from the Pexels repo's live queue in a way that changes that repo; copy topic names only.
- Give Jacob the 3 MP4s with their review files. He judges whether they are uploadable. Record his verdicts.

## Acceptance criteria
1. All existing tests still pass; new tests pass.
2. 3 automatic videos produced; at least 2 judged uploadable by Jacob without edits. If fewer, iterate on prompts, AUTHORING.md and QA (up to 3 rounds), then report honestly.
3. The infeasible topic is routed to `queue/needs-scene/` with a one-paragraph explanation naming the missing scene type or object.
4. The fallback path is exercised at least once in tests and produces a valid render.
5. QA catches each deliberately broken case in tests.
6. Review loop clean for each commit.

## Report (kit/reports/stage4-report.md)
Standard sections plus: per-video results (gate, storyboard mode, repair attempts, QA, render time, tokens, Jacob's verdict), the main failure modes seen, cost per video (estimate), and what to watch in stage 5.

## Decisions reserved for Jacob
- Turning on the paid visual check.
- Changing which topics the 3D channel takes (the gate rules).
- Anything that changes the look approved in stages 1-3 globally (style changes to shared modules).
