# Stage 5: Full 3D pipeline: music, sound effects, loudness, GitHub Actions, private upload

Read `00-kit-overview.md` first, then `kit/reports/stage4-report.md`. Stage 4 must be accepted by Jacob.

## Goal

The 3D repo produces a finished 3D Short end to end on GitHub Actions, with music, sound effects and loudness, and uploads it PRIVATELY to Jacob's second YouTube channel for review. The Pexels repo and its channel are untouched.

## Out of scope
- Any change to the Pexels repo (read-only reference only).
- A schedule, unless Jacob approves one at the end of this stage.
- Public publishing. Uploads stay private.

## Steps

### 1. Sound effects
There is no sound-effect library in the repo yet. Build one in a licence-safe way:
- Needed effects: soft whoosh (camera fly / scene change), pop (icon or label appears), tick/click (number counter, gadget), shimmer (sparkles, colour change), low rumble (shake), soft "wrong" buzz (X over a prop), soft chime (answer / reveal). Short (0.1-1.2 s), gentle, no harsh transients.
- Sources, in this order (research done 2026-11-04; the facts below are what that research found, and items marked "unverified" must be checked before relying on them):
  1. **Earshot** (github.com/Leonxlnx/earshot, MIT licence). A code-based sound generator with a bank of 252 effects (whooshes, pops, ticks, chimes, shimmers, sub drops). Its `sfx list` and `sfx render` commands need no network and load no AI models. It is about three weeks old and maintained by one person, so install it at one pinned commit and write that commit hash in `kit/sfx/SOURCES.csv`. Render 2-3 variants per needed effect with a duration of 0.1-1.2 s, then choose the best 15-25 by ear and commit only the chosen WAV files together with a copy of Earshot's MIT LICENSE file. After that the pipeline never needs Earshot again. That audio rendered by Earshot is free to use commercially is an interpretation, not a statement from the author (unverified); record it as such in the report. An unofficial lighter port, `earshot-sfx-lite` (numpy and scipy only), exists; use it only if the official install is a problem, and do not rely on its claim of identical output (unverified).
  2. **uisfx** (github.com/romainsimon/uisfx, audio licence CC0 1.0, no credit needed). Take a few pops, ticks, clicks and soft chimes from one soft-sounding pack. It has no whooshes or rumbles. Copy the LICENSE-AUDIO file next to the files.
  3. **`scripts/make_sfx.py`** (numpy + ffmpeg, our own synthesis) only for effects the two sources above cannot supply, such as the soft "wrong" buzz.
- Skip these (decided from the research): the Real SFX / Clipwing skill (it needs an interactive Claude Code session and adds nothing to our mixer), live calls to Openverse or Freesound during any GitHub run, and Freesound's API for original downloads (non-commercial use only without a licence).
- Optional, only if Jacob asks: up to 5 hand-picked recordings from Openverse, searched by hand with `source=freesound&license=cc0`. Open each Freesound page and confirm the licence yourself. Never use NC, ND or SA licences. Content ID claims on "free" Freesound sounds are a known problem, so treat this as a backup.
- Normalise every chosen file once: 48 kHz mono WAV, trimmed, 5 ms fade in and 20 ms fade out, and the same peak level. Save to `sfx/` with `sfx/sfx.yaml` describing each file, its measured loudness and a gain.
- Keep `sfx/SOURCES.csv` with one row per file: file name, tool or source, source URL, creator, licence and licence URL, date retrieved, Earshot commit hash or seed and parameters, and the SHA-256 hash of the file. This is the evidence if a Content ID claim ever has to be disputed.
- Alternative Jacob may prefer: effects from the YouTube Audio Library ("Attribution not required"), which he downloads himself. Offer this in the report; do not download anything on his behalf. Never put Audio Library files in a public repository: the terms are reported (unverified) to forbid standalone distribution.
- Event mapping (`verticals/sfx.py`): derive SFX events from the storyboard automatically: scene starts with a `fly_to` or large camera move get a whoosh; icon/label/prop appearances get a pop; X marks get the buzz; shakes get the rumble; finale sparkles get the shimmer. Each scene type declares its own events (add an `events(params)` hook to the scene interface, or derive in Python from the storyboard; your choice, document it).
- Density and level rules (defaults; flag them; Jacob decides by ear): at most one effect per 1.5 s, no two effects within 0.25 s, levels as in the audition below, and 3 dB quieter than that level when the effect overlaps a spoken word.
- Make an audition: the sky-blue render mixed at three SFX levels (14, 17 and 20 dB below the voice), plus one version with no SFX, all with the same music. Jacob picks by ear. Until he has chosen, every run (local or GitHub) uses NO sound effects, and no video with sound effects may be uploaded.

### 2. Mix
- Reuse the existing mix: voice, music (track from `allowed_tracks`, `start_at`, `gain_db`, 19 dB below the voice, 1 s fade in, 2 s fade out), then the final two-pass loudness step (about -20 LUFS, true peak at most -1.5 dBTP). Add the SFX bus before the loudness step.
- Check after mixing: the voice-to-music gap stays at about 19 dB (within 1 dB), the SFX level matches the chosen setting, and peaks stay under the limit. Reuse the measurement scripts.
- The 3D render produces video only (or video plus voice); final audio is mixed by the Python step, then muxed onto the rendered video without re-encoding the video.

### 3. Workflow (`.github/workflows/produce.yml` in the 3D repo)
- Steps: checkout, Python setup (same versions as now), Node 20, Playwright Chromium with system deps (as in `render_test.yml`), ffmpeg, the pipeline in 3D mode with upload.
- Cache the Chromium download and pip/npm caches to save minutes.
- `timeout-minutes: 120` (measured: the render alone took about 24 minutes on 2 vCPU for a 61 s video; the total run is an estimate of 30 to 45 minutes; 120 leaves room). Flag the number, and replace the estimate with the measured total after the first GitHub run.
- Concurrency group `produce-3d-queue`, `cancel-in-progress: false`. It must NOT reuse the Pexels group name.
- Manual trigger only (`workflow_dispatch`). No schedule yet.
- Commit queue state back to the 3D repo's `queue/` the same way the Pexels workflow does.
- Upload rendered MP4, contact sheet and review file as workflow artifacts (retention 7 days) so Jacob can check runs without YouTube.
- Minutes: report the expected monthly use from the measured run time (for example, if a run takes 40 minutes and runs 3 times a week, about 13 runs a month is about 520 minutes). The private-repo free allowance was 2,000 minutes a month as far as we know; check GitHub's current documentation with a web fetch and report what it says. If you cannot check, say so and mark the number as unverified.

### 4. Second YouTube channel and credentials (Jacob does the sensitive parts)
- Jacob creates the second channel himself. You never create accounts.
- Read the Pexels-repo workflow and `scripts/setup_youtube_oauth.py` (read-only) to learn which secrets/files the upload step needs and how the token is produced. Do NOT read any token or secret file.
- Write `kit/CHANNEL_SETUP.md`: plain step-by-step instructions for Jacob to (a) run the OAuth setup locally while signed into the NEW channel, (b) store the result as GitHub Actions secrets in the 3D repo (exact secret names, where to click in GitHub), (c) confirm. Say whether the same Google Cloud project and client can be reused for the second channel (probably yes, but check how the existing setup script works before saying so). The upload quota is shared by everything using that Google Cloud project: as far as we know an upload costs about 1,600 of a default 10,000 daily units, so a few uploads a day is fine. Verify these numbers in Google's current documentation with a web fetch, and mark them unverified if you cannot.
- Add a safety check to the upload step: before uploading, ask YouTube which channel the stored login belongs to (the channel ID and title are not secret), and compare the ID with a `CHANNEL_ID` value stored in the 3D repo's config file (not a secret; Jacob supplies the value after creating the channel). If it does not match, or `CHANNEL_ID` is not set, do not upload; fail the run with a clear message. This prevents a 3D video ever landing on the Pexels channel.
- Upload privacy: always `private`. Title, description and tags reuse the existing upload code paths.

### 5. Queue and topics
- The 3D repo has its own `queue/` (empty). Seed it with 5-10 topics from `kit/topics-feasibility.md` marked feasible, after Jacob approves the list.
- Adapt the topic-suggester and "queue low" issue workflows (currently manual-only in the 3D repo) to suggest only feasible topics (pass the catalogue to the suggester prompt). Keep them manual-only until Jacob turns on the schedule.

### 6. Dry runs, then real runs
1. Local: `python -m verticals --kit3d --no-upload` for one queued topic: full mix, QA, review file.
2. GitHub, no upload: manual run with an input flag `upload: false`. Check run time, artifact, review file.
3. GitHub, with upload: after Jacob has done CHANNEL_SETUP and said yes. One run. Confirm the video is private on the NEW channel (ask Jacob to check in YouTube Studio) and the channel safety check logged a match.
4. Two more uploaded runs on different topics.

### 7. Hand-over
- Update `kit/README.md` with: how a run works end to end, how to add a topic, how to add a new scene type (pointing to AUTHORING.md and the stage 2 interface), how to read a review file, and what to do when a topic lands in `needs-scene/` or `failed/`.
- Update the root `README.md` of the 3D repo.
- Propose a schedule to Jacob (days/time; avoid overlapping the Pexels repo's Mon/Wed/Fri 14:17 UTC runs). He decides. Only add the `schedule:` block after his explicit yes, in its own commit, pushed with his yes.

## Acceptance criteria
1. Jacob has chosen the SFX level by ear (or chosen "no sound effects"), and the choice is stored in the config file.
2. A GitHub run (upload off) completes inside the timeout, artifacts present, QA pass or warn with reasons.
3. Three private uploads on the second channel, each with a review file; Jacob judges them acceptable.
4. The channel safety check is tested (unit test with a mismatching channel ID must refuse to upload).
5. The Pexels repo is unchanged: record its latest non-bot commit hash at the start of the stage and show it is the same at the end (its own bot commits to `queue/` do not count), and show that `git status` in it has no changes made by this stage.
6. All tests pass; review loop clean for each commit; every push had Jacob's yes.

## Report (kit/reports/stage5-report.md)
Standard sections plus: run times per step on GitHub, monthly minutes estimate, SFX choices, the channel setup outcome, the three videos with their review summaries, and a list of improvements for later (for example: faster rendering with 2 chunks or 24 fps, a limiter for louder output, brightness/exposure, more scene types unlocked by `queue/needs-scene/`).
