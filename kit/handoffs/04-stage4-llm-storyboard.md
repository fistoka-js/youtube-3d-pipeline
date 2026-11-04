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
2. Ask for the full storyboard JSON for that plan. Use structured output / JSON mode if the client supports it; otherwise extract and parse robustly.
3. Run `kit/tools/validate.cjs` (call node from Python). If it fails, send the exact validator errors back and ask for a corrected storyboard. Up to 3 repair attempts (your default; flag it).
4. If still invalid: fall back to a deterministic "safe storyboard" builder in Python that uses only 2-3 robust scene types (for example a title/character stage, a labelled diagram, a finale), anchored to sentence starts. The fallback must always validate. Mark the run as `storyboard: fallback` in the review file so Jacob knows.
- Save every prompt and response (without secrets) to the run's work folder for debugging.
- Cost control: log token counts per call; report the typical cost per video in the stage report (estimate from the token counts and the model in use; say it's an estimate).

### 4. Render step (`verticals/render3d.py`)
- Calls `kit/tools/render.cjs` with the storyboard and voice, at 1080x1920, 30 fps, chunk count = number of CPUs available (2 on GitHub).
- Hard timeout per render (default 60 min; flag it). On timeout or crash: one retry; then fail the topic cleanly (move to `queue/failed/` with the log tail, as existing failures do).

### 5. Automated quality checks (`verticals/kit_qa.py`)
Run on the rendered MP4 and on frames from `__renderAt`:
- Black or nearly black frames (mean luminance below a threshold for more than 0.5 s; your numbers, flagged).
- Frozen video (no frame change for more than 2 s while narration continues).
- Caption checks: zoomed word overlap (reuse the stage 1/3 measurement), captions inside the safe area, no chunk wider than the screen.
- Subject framing: at each scene midpoint, the main subject's projected bounding box must be inside the frame and above the caption zone (the page can report this via a debug hook; add one to the template that returns screen-space boxes of named objects).
- Label collisions: chapter tag and scene labels not overlapping each other or the subject by more than a small margin.
- Audio/video length match within one frame.
- Contact sheet image (one frame per second) saved for the review file.
- Optional visual check by the LLM (send the contact sheet image to a vision-capable model with a short rubric: is each frame readable, is anything broken). This costs money per video: implement it behind a setting that is OFF by default, report the estimated cost per video, and ask Jacob whether to turn it on.
- QA result: `pass`, `warn` (uploaded but flagged in the review file), or `fail` (topic goes to `queue/failed/` with reasons, or one automatic storyboard repair round using the QA findings as feedback; your choice, document it).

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
3. The infeasible topic is routed to `queue/needs-scene/` with a sensible explanation.
4. The fallback path is exercised at least once in tests and produces a valid render.
5. QA catches each deliberately broken case in tests.
6. Review loop clean for each commit.

## Report (kit/reports/stage4-report.md)
Standard sections plus: per-video results (gate, storyboard mode, repair attempts, QA, render time, tokens, Jacob's verdict), the main failure modes seen, cost per video (estimate), and what to watch in stage 5.

## Decisions reserved for Jacob
- Turning on the paid visual check.
- Changing which topics the 3D channel takes (the gate rules).
- Anything that changes the look approved in stages 1-3 globally (style changes to shared modules).
