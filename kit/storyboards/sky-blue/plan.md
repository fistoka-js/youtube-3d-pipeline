# Sky-blue video: scene plan (stage 3, step 2)

> Re-voiced on 2026-11-11: new voice (`voice.mp3`, 54.74 s) and `script-final.txt` with new punctuation (no word changed).
> The times in the table below are from the old 51.36 s voice (so are the scene lengths they imply); the table was not rewritten.
> The storyboard has the real anchors for the new voice.
> Details, numbers, attempts and every hand-changed value: `voice-notes.md`. Hand-edited caption words: `reconciliation.txt`.

Voice: `voice.mp3`, 54.74 s (new voice; the times in the table are from the old 51.36 s voice). Script: `script-final.txt` (166 spoken words; 168 if the two dashes are counted). Times below are caption-word times from `words.json`
(the word's start, in seconds). Every scene boundary will be written as a word anchor in the storyboard.
Sizes of new code are **guesses** (calibrated on the stage 2 scene modules: 185 to 390 lines of code each, 109 to 427 lines of schema).

## The scenes

| # | Time (s) | Words that start / end it | What the viewer should understand | Scene type | Exists? | Set | Camera (named shots only) |
|---|---|---|---|---|---|---|---|
| 1 | 0.00 to 8.54 | "Everyone" to just before "Here's" | The common belief (sky = reflection of the sea) is wrong. Then: take the blue out of sunlight and the sky would look strange. | `planet_atmosphere` (sea + sky, seen from the ground) plus `interaction` (red X at "wrong", "?" at "What if") | `planet_atmosphere` NEW; `interaction` reused unchanged | A | hold, then push_in at "What" (4.68) |
| 2 | 8.54 to 12.56 | "Here's" to just before "When" | Sunlight contains every colour of the rainbow (shown by a beam being split into the colours; the white beam and the prism are pictures I add, the script does not mention them). | `spectrum_split` (sun, white beam, prism, seven colour beams from red to violet) | NEW (plus a sun object in `assets/`) | S | cut (from set A) at "Here's", hold, pull_out from the second "Sunlight" (10.08) to the end of "contains" (10.70), then hold |
| 3 | 12.56 to 20.22 | "When" to just before "Blue" | Light meets air molecules and is thrown off in all directions, not equally. | `particle_field` (white photons enter a cloud of molecules and scatter) | NEW | L | cut (from S) at "When", then a slow orbit (to 0.1 s before "Blue") |
| 4 | 20.22 to 24.52 | "Blue" to just before "Think" | Blue has the shorter wavelength, so it is scattered far more than red or orange. | `spectrum_split` in its wave mode (a short blue wave beside a long red wave) | the type is new in scene 2; wave mode is a second use | T | cut (from L) at "Blue", then tilt (to 0.1 s before "Think") |
| 5 | 24.52 to 33.59 (see the note below the table) | "Think" to just before "That's" | Pinball: blue bounces everywhere and fills the sky; red mostly passes straight through. | `particle_field` (blue photons from "Think" to the end of "through" (33.6 s) bounce around; red photons from the second "Red" (29.94 s) to the start of "passes" (32.38 s) go straight through) | NEW (same type as scene 3, different params) | P | cut (from T) at "Think" to a view from a little above, then an orbit (turning 30 degrees and coming down a little) to the second "Red" (29.94), then a second, slower orbit (16 degrees more) for the change of view, to 0.11 s before the second "That's" |
| 6 | 33.59 to 44.74 (see the note below the table) | "That's" to just before "So" | Sunset: low sun means a longer path through the air, the blue is scattered out of the beam, and mostly red and orange reach your eyes. | `path_compare` (short noon path vs long sunset path through the air; beam colour fades toward red along the long path; a small glowing dot at the end) | NEW | S | cut (from P) at 33.59, pan, then a gentle push_in at "By" (39.68) toward the middle of the long path, then hold |
| 7 | 44.74 to 51.36 | "So" to the end | Back to the opening claim: not the ocean (X on the sea), but the air itself (the air shell glows blue). Sign-off. | `planet_atmosphere` (second use, seen from further away) plus `interaction` (X at "ocean") | reused from scene 1 | A | cut (from S) at "So", hold, pull_out at "It is blue" (47.06), then hold to the end |

That is 7 scenes (the handoff asks for 6 to 9). Scene 1 is one entry with two views (the camera push at 4.68 s is the change of view). Scenes 2 and 6 share set S, and scenes 1 and 7 share set A (the plan's `fly_to` had to go to a different set from the one it leaves, so no two neighbouring scenes share a set; the scene changes are now `cut`s, see below). Two of the five sets (A and S) are used twice; none is left over.

(Camera shot times in the table are the moments the view changes; the exact start and end of each shot are fixed when the storyboard is written, because the named shots are contiguous.)

Change made during the build: scene 5's photon windows are the ones in the row above (blue to the end of "through", red from the second "Red" to the start of "passes"), not the whole scene. Reason: without it no blue is left in the frame at 31.5 s.

Change made during the build (scene 6): push_in toward the middle of the long path, not the dot, so the low sun and the beam's start stay in frame.

Change made during the build (scenes 5 and 6): their shared boundary is at 33.59 s (0.01 s before the second "That's"), not 33.60. 33.60 s is a frame time (frame 1008); with the two windows touching there, strict mode left that frame with no scene. Scene 6's window, its lights mood and the cut start at 33.59 s, so frame 1008 belongs to scene 6.

Change made during the build (scene 2): the close prism shot is widened by a pull_out from the second "Sunlight" (10.08 s) to the end of "contains" (10.70 s), so the sun and the fan fit in the frame.

Change made during the build (all six scene changes): each one is a named `cut` (added to the camera for this: the camera keeps its pose until the boundary and is on the new set's framing from the boundary on, with no move and no field-of-view whoosh), not a `fly_to`. The lights' moods change at the same anchors with a `blend` of 0.005 s (less than the 0.0067 s between a boundary and the nearest frame on either side), so each new scene's first frame already has its own background. The sets stay 8 units apart.

Change made during the build (scene 4): `waves_in` runs from 1 s before "Blue" to 0.3 s after it (not from "Blue" to "shorter"), so the scene's first frame (20.2333 s) already shows both waves almost whole.

Change made during the build (scene 5): the push_in ended 9.6 units from (0, -0.4, 0), not 9 units from (0, -0.6, 0), so the photon streaks stayed inside the frame and above the captions. Later replaced (stage 3 group G2): scene 5 no longer has a drift or a push_in; it has two orbits (see the G2 note below and the scene 5 row of the table).

Change made during the build (scene 3): the white photons have `brightness` 0.55, so the thin white streaks are no brighter than the old fat ones.

Change made during the build (scene 7): the X sits at (0.7, 1.5, 3.2), on the sea in the upper right of the planet, not at (0, 0.4, 3.4), where it covered the big land patch.

## MUST-FIX at the preview stage (from the particle_field, spectrum_split and path_compare reviews)

Seen in the `particle_field` stills (1 to 3), the `spectrum_split` stills (4 and 5) and the `path_compare` stills (6). Items 1 to 6 were all fixed in the real storyboard tuning pass (`storyboard.json`); the descriptions below are kept as the record of what was seen:

1. The "not equally" frame near 19.5 s (scene 3): blue shows only as a faint dark-blue smear. "Blue scatters while red goes straight" must read clearly. (Fixed in the real storyboard tuning pass.)
2. Scene 5 near 29.5 s: the blue zig-zags are fat blobs and hard to follow. (Fixed in the real storyboard tuning pass.)
3. Framing: about 380 px of empty black between the cloud and the captions (the cloud sits at about y 245 to 1270 of the 1920 pixels; the captions start near y 1650). (Fixed in the real storyboard tuning pass.)
4. `spectrum_split` waves (scene 4, for example 21 s): the blue wave looks beaded on its steep slopes (its brightest blue per row goes about 198, 235, 198, repeating about every 8 rows) and its crests are clipped to 255 over up to 17 rows at a dip, so it is not evenly bright, although each point's brightness is scaled to make steep and flat parts equally bright (kit/README.md now says what renders). (Fixed in the real storyboard tuning pass.)
5. `spectrum_split` prism opening (scene 2, 9.5 s): the prism-alone shot sits about 200 px lower than the other shots and is small: the drawn part runs from y 687 to 1151 (465 px, 24% of the frame height), its middle at y ≈ 919, while the other spectrum_split stills (11, 12.3, 21 and 23.2 s) have their middles at y ≈ 697 to 753 (measured as the rows above y 1550 with any pixel whose r + g + b is over 120). (Fixed in the real storyboard tuning pass.)
6. `path_compare` close shots (41 s, 43.8 s): the low sun's left rays and halo are cut by the left frame edge (column 0 reaches (87, 56, 52) at row 883 at 43.8 s), and the dashed horizon line runs off the right edge, so its soft end is never seen. Tune the real storyboard's `push_in` so neither is cropped. (Fixed in the real storyboard tuning pass.)
7. G1 (planet view, Earth asset): at 1080x1920 the coastline of the right-hand continent at 50 s is slightly saw-toothed (small regular teeth along the edge, about 2.5 output pixels per texel from the 768-wide texture; a 3x crop of x 740-1000, y 660-920 shows it). Smoother than before (no stair steps, no dotted beach halo) but a close viewer at full resolution can see it. Possible fix: a wider texture or sampling shore pixels in a finer grid; check the build time (about 2.3 s at 768 wide). (Open: not fixed yet.)
8. G2 (scene 5, particle_field): once the flood is bright (about 32 s and 34.5 s), the upper-half molecules look like flat dark almost-opaque dots against the bright blue (holes, not lit spheres), while the lower molecules still look like translucent bubbles; and the 300-molecule cloud runs down into the caption zone (at 27 s several bubbles sit behind the caption near x 330, y 890; the caption stays legible). Possible fixes: keep molecule shading consistent under the flood, tilt the camera or shift the cloud up so the subject stays above the caption zone. (Open: not fixed yet.)

Two rules for the real storyboard:

- The `particle_field` scenes (3 and 5) use the taller molecule box `[3.4, 6, 3.2]` and the molecule colour `#4f6786`, as in the stills. (Replaced in stage 3 group G2: see the note below.)
- The blue photons in scene 5 run to the end of "through" (33.6 s).

Change made during the build (stage 3 group G2, scenes 3 and 5: Jacob asked for a real 3D look and two scenes that are easy to tell apart): the first rule above (box `[3.4, 6, 3.2]`, colour `#4f6786`) no longer holds. Scene 3 is now a close, low look inside the cloud (32 big molecules, `radius` .2, box `[3.8, 3.6, 3.6]`, colour `#8a9ab0`, a grey-blue backdrop); scene 5 is a wider view, from a little above, of a big, tall and deep cloud that fills the frame (300 small molecules, `radius` .1, box `[7.2, 8.6, 5]` (5 deep, after a G2 fix, so blue meets more molecules; it was 7), colour `#5b78a3`, a deep blue backdrop, a stronger flood). Their camera shots (the two cuts' framings and the shots after them; scene 5 is now a cut, then two orbits, with no drift or push_in) and the backgrounds of the moods at "When" and "Think" changed too; the anchors did not. The full list of values is in `kit/README.md` ("The real storyboard's two `particle_field` scenes").

Items 1 to 6 were tuned in the real storyboard (`storyboard.json`).

## Change of view at least every 8 s (default from the handoff)

Changes of view happen at 0, 4.68, 8.54, 12.56, 20.22, 24.52, 29.94, 33.59, 39.68, 44.74 and 47.06 s. The longest gap is
12.56 to 20.22 = **7.66 s** (scene 3), inside the 8 s default. All scene lengths are inside the validator's 1 to 20 s.
**Flags (longer than the 8 s default as a scene, each with a named camera move inside it as its change of view):**
scene 1 is 8.54 s (push_in at 4.68 s), scene 5 is 9.08 s (the second, slower orbit starts at 29.94 s) and scene 6 is 11.14 s (push_in at 39.68 s).
Reason: each is one explanation that should not be cut in two. Scenes 2, 3, 4 and 7 are all 8 s or shorter.
**Overlap flag (strict mode, stage 4's rule: an overlap needs `"overlap": true` on the later scene and must be 4 s or less):** scene 1 and scene 7 each show two entries at once (`planet_atmosphere` and `interaction`). To stay inside the 4 s limit, each `interaction` entry will be given a short window around its icons (the X at "wrong", the "?" at "What if"; in scene 7 the X at "ocean"). There are two separate `interaction` entries, one per scene, because the X has a fixed position per entry. If the "?" and X cannot fit in 4 s I will say so and use `length_ok`/`overlap` flags, not hide it.

## What the existing library gives and what it does not

Reused unchanged: `interaction` (any of 5 sprites, any position and timing; limit: it always has both an `x` icon and a `q` icon, so in scene 7, which wants only an X, the `q` icon is kept at zero opacity), the engine (captions, lights moods,
number tracks, colour rule by wavelength, word anchors, named camera shots, timeline, validator, render tool).

**Not usable as they are** (this is a finding about the stage 2 list, checked against the scene catalogue, not against the module code):
- `light_rays` refuses to build without a `lattice` before it, and its beam layout (source from the left, 64 spheres per row) is fixed in code.
- `meter_gadget`'s colour strip is part of the antenna and radio box; there is no stand-alone strip.
- `prop_bust`, `character_stage`, `layer_stack`, `character_pair`, `lattice`: chameleon or lab props, not needed.
- The page always draws the chameleon video's 1,200 stars, and the storyboard needs all five set names (A, S, L, T, P).

## New scene types (each needs your OK)

| New type | Why it is needed | Rough size (guess) | Used in |
|---|---|---|---|
| `planet_atmosphere` | A ground horizon with sea, a sky whose colour is driven by storyboard keys, and a see-through air shell (seen from outside in scene 7). Nothing in the library draws a sky or a landscape. | about 280 lines of code, 150 of schema, 150 of tests | scenes 1 and 7 |
| `spectrum_split` | A sun, a white beam, a prism and seven colour beams (red to violet, matching "every color of the rainbow"); and a second mode with two wave ribbons (short blue, long red). The nearest existing thing (`light_rays`) is tied to the lattice. | about 260 lines of code, 150 of schema, 150 of tests | scenes 2 and 4 |
| `particle_field` | Many small particles (molecules and photons): photons arrive, and each one either goes straight on or is thrown off in a new direction, with a chance that depends on its colour (blue much more than red). This is the heart of the explanation. | about 330 lines of code, 170 of schema, 170 of tests | scenes 3 and 5 |
| `path_compare` | The noon path and the sunset path through a curved slice of air, with the beam losing its blue along the long path, and a small glowing dot where it ends. | about 300 lines of code, 160 of schema, 150 of tests | scene 6 |
| asset: sun object (`assets/sun.js`) | A glowing sun (core and rays) for scenes 2 and 6. `character_pair` has its own sun, built inside it; I will **not** change that scene (the chameleon must stay identical). So this is a second copy of an idea. | about 60 lines | scenes 2 and 6 |

Total guess for new code: roughly **1,230 lines of scene and asset code, 630 of schema, 620 of tests** (about 2,500 lines). I will report the real count at the end.
Four new scene types is more than the handoff's "a few new objects"; it still fits its list (sun, planet with air shell, `particle_field`, `path_compare`, a spectrum strip).
I do **not** need the eye or person icon for "our eyes are less sensitive to violet": the script has no violet part. The small glowing dot in scene 6 is a part of `path_compare`, not an icon scene.

## Changes to shared code (kept to the minimum; the chameleon regression runs after each)

1. The stars become switchable: a new optional storyboard field (default: on, so the chameleon storyboard and its pixels stay the same); sky-blue turns them off. This touches `engine/core.js`, the storyboard checker and the storyboard schema.
2. The page's fixed dark green background and fog (`engine/core.js`, found by the reviewer; I have not yet checked whether the lights' mood `background` already overrides it). If it does not, the sky scenes need the fog and background to be switchable, with the chameleon's values as the default.
3. The five set names: I will **not** generalise them. The sky-blue storyboard will give all five names (A, S, L, T, P) with x positions and use all five (see the Set column). I record this as a finding for the report.

## Design choices I made myself (flags)

- "Alien" sky in scene 1 turns green-yellow (your reason: with no blue, green would dominate the scattered light). The script says only "totally alien", so this tint is a picture I add; it is your reasoning (stated in the stage 3 report), not a spoken claim. Easy to change to plain grey if you prefer.
- Scene 1 shows the sea and sky from the ground; scene 7 shows the planet from further out with the air shell.
- Blue and red are the only two colours that scatter in scenes 3 and 5 (the other colours are in scene 2 only).
- The script's "pinball machine" line is shown as bouncing particles, not as a pinball picture.
- Scene text: none planned (the captions carry the words). Violet appears only as the last beam of the rainbow in scene 2; there is no "why not violet" claim. No numbers on screen.
- Voice only, no music or sound effects.

## What I need from you

Your OK on the plan, and in particular on the four new scene types and the sun asset. Then I build them, one group at a time, with the chameleon regression after every change to shared code.
