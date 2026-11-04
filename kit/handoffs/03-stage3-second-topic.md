# Stage 3: Second topic, to measure what a new video really costs

Read `00-kit-overview.md` first, then `kit/reports/stage2-report.md` (especially its list of what still feels chameleon-specific). Stage 2 must be accepted by Jacob.

## Goal

Make one complete new 3D video with the library, end to end, by hand (you write the storyboard; no LLM step yet). Measure honestly how much was reused and how much new work the topic needed. Turn the lessons into an authoring guide that stage 4 will give to the LLM.

## Topic

Use **"Why is the sky blue?"** (Rayleigh scattering). It reuses `light_rays`, colour-by-wavelength and tracks, and needs a few new objects. You may propose a different topic only if you find a concrete reason this one is a bad test (for example, it needs no new scene types at all). In that case stop and ask Jacob before changing it.

Fact accuracy matters: the channel's audit step exists because scripts have contained unsupported claims. Keep the script to well-established physics, for example: shorter wavelengths scatter much more strongly than longer ones (Rayleigh scattering, strength roughly proportional to $1/\lambda^4$); at sunset the light passes through more air, so more blue is scattered out of the direct beam and the Sun looks redder. The question "why not violet?" has several usual parts (the Sun emits less violet than blue, the upper atmosphere absorbs some, and our eyes respond less to violet); include it only if the pipeline's audit step marks each part supported. Every claim in the final script must be marked supported or simplified by the audit step. If a claim comes back unsupported, rewrite or drop it; do not argue with the audit.

## Steps

### 1. Script, voice and timings (use the real pipeline pieces)
- Write the script by running the pipeline's existing draft step from the repo's Python code (it uses the configured API key through the existing code path; never open, read or print any config or token file). If the step cannot run (missing key in this environment, network), write the script yourself in the house style (a hook in the first sentence, 45 to 60 seconds when spoken, plain words, ends with the sign-off "Subscribe for discoveries that blow your mind.") and say which route you used.
- Run the pipeline's audit step on the script. Fix anything it marks unsupported (see the Topic section). Show Jacob the final script before you make the voice and wait for his OK.
- Voice: the pipeline's Edge TTS settings (Andrew, +12%). Timings: the pipeline's Whisper step (base model, word timestamps). Save `words.json` with the same format as the chameleon storyboard's `words`.
- Reconcile caption text with the script (Whisper may split or mishear words; keep the script's spelling and punctuation, take times from Whisper), the same way it was done for the chameleon. Report the words you reconciled.

### 2. Plan the scenes before coding
- Write `kit/storyboards/sky-blue/plan.md`: one row per scene with time range (from word anchors), what the viewer should understand, the scene type, and whether that type exists. Use 6 to 9 scenes and a change of view (new scene or a clear camera move) at least every 8 seconds. This matches the chameleon video's pace; the numbers are defaults, so flag any scene or gap that exceeds them and say why.
- Expected new pieces (your judgement may differ): a sun object, a planet with an atmosphere shell and a ground horizon, a `particle_field`/`scatter` scene (many small particles bouncing short-wavelength light in all directions), a `path_compare` scene (short noon path vs long sunset path through the atmosphere), maybe a prism/spectrum strip (`meter_gadget` may already cover a colour strip). Possibly a person or eye icon for "our eyes are less sensitive to violet" (an icon is enough; do not build a human character).
- Show Jacob the plan (plain table) and get his OK before building new scene types. This is the main design checkpoint of this stage.

### 3. Build what's missing
- Each new scene type follows the stage 2 interface, has a JSON Schema, is documented in the catalogue, and has defaults that look good without tuning.
- Generalise existing types where the stage 2 list says they are too chameleon-specific, but ONLY if the chameleon regression still passes after the change. Run the chameleon regression after every change to a shared module. Never break the approved video.
- New objects go in `assets/`. Keep the visual style consistent with the chameleon video: same lighting approach, same caption/tag look, same colour palette logic, similar camera pacing.
- Use named camera shots only (no raw keys) in the new storyboard. This is the real test of whether named shots are enough. If you must use raw keys somewhere, record exactly where and why; that's a finding.

### 4. Storyboard, render, review
- Write `kit/storyboards/sky-blue/storyboard.json`. Validate with `tools/validate.cjs`.
- Render a fast preview (540x960) first; look at a contact sheet of frames every 1 s (make a single image grid) yourself to catch obvious problems (empty frames, subject off-screen, text over the subject, scene with nothing moving). Fix, then render 1080x1920.
- Run the caption overlap measurement from the chameleon work (zoomed word must not overlap neighbours) on the new captions.
- Give Jacob: the MP4, the self-contained HTML, the contact sheet. Ask him specifically: does each scene make the point clear, is anything confusing, is anything too fast or slow, does it look like the same channel as the chameleon video. Iterate on his notes (up to 3 rounds without asking whether to continue).
- Voice only in this stage: no music and no sound effects (stage 5 adds them). Do not add them even for review.

### 5. Measure the cost honestly
Record in the report:
- Scene types reused unchanged, reused with generalisation, and newly built (names and counts).
- New lines of code per new scene type and asset, and total.
- How long the work took (wall-clock is fine), split into: script/voice, planning, building new types, storyboard writing, review iterations.
- How many of the storyboard's values you had to tune by eye after the first render, and which. This tells us how hard it will be for an LLM.
- Where named shots were not enough.
- Render time locally, and an estimate for the 2-vCPU GitHub runner (scale from the measured 1.26 fps for the chameleon; say it is an estimate).

### 6. Authoring guide for stage 4
Write `kit/AUTHORING.md`: everything an author (human or LLM) needs to write a good storyboard:
- The scene catalogue with one-line "use this when" guidance and a minimal example per type.
- Pacing rules (scene length range, how far scene changes lead the word, how often the camera should move).
- Framing rules (subject above the caption zone, labels not over the subject, text sizes).
- Colour and mood rules.
- Common mistakes found in this stage and how to avoid them.
- A checklist the validator cannot check (judgement items).
Keep it concrete and short enough to fit in an LLM prompt: at most 4,000 words (if you need more, say why in the report and give a version trimmed to 4,000).

### 7. Topic feasibility list
Write `kit/topics-feasibility.md`: take the topics in the Pexels repo's `queue/pending/` and `queue/done/` (read-only; copy the names, do not modify that repo) plus 10 typical science-explainer topics of your choice. For each: can the current library show it (yes / with 1-2 new types / no), and which types it would need. This informs stage 4's topic gate and helps Jacob decide what the 3D channel covers.

## Acceptance criteria
1. The sky-blue video renders at 1080x1920 from the kit, passes the validator and the caption overlap check, and Jacob has said in chat that he would upload it privately as it is (for now without music or sound effects).
2. The chameleon regression still passes (or only documented allowed exceptions).
3. The new storyboard uses no raw camera keys, or the report explains each one.
4. `AUTHORING.md` and `topics-feasibility.md` exist and are reviewed by the skeptic loop.
5. The cost report exists with real numbers.

## Report (kit/reports/stage3-report.md)
Standard sections plus: the cost measurement, Jacob's review notes and what changed, and a recommendation for stage 4: which kinds of topics the LLM should be allowed to take on, and a realistic estimate of what share of queued topics the library can cover without new hand-built types.
