# Three motion studies

[Briefs](./briefs.json) · [Comparison protocol](./PROTOCOL.md) · [Motion research](../../../skills/open-mograph/references/motion-direction.md) · [Reference board](./references/SOURCES.md)

The set covers a railway ident, a factual explanation and a pocket instrument. Each prompt specifies eight seconds and a subject. All three use 1080 × 1080, 60 fps, 480 frames and original stereo sound. The examples use Remotion with Canvas and Three.js. The research draws on After Effects techniques. There is no After Effects project or reference render.

**Try `compare.html` first.** It plays two silent versions on the same clock. Watch a pair to the end, then choose A, B or a tie. Use 0.5× for a slow replay or step with the slider. Both sides use the same frame even if the player skips an update. The side assignment is random for each film. The key appears after all choices. The page runs locally, stores choices in memory and offers a JSON download. Reloading resets the review. Cadence contains rhythmic pad lights.

## Reproduce the review

From the repository root, use Node 22+, Python 3 with NumPy, and FFmpeg with ffprobe, libx264, AAC and optionally libwebp. Remotion uses Chromium. Set `REMOTION_BROWSER_EXECUTABLE` to a compatible local executable if needed. Software 3D rendering can take several minutes per pass.

```sh
npm ci
npm run build
npm run sync
npm --workspace=showcase run studies -- stills
# Review the five design frames for each film in showcase/out/studies/stills.
npm --workspace=showcase run studies -- audio
npm --workspace=showcase run studies -- draft
# Watch the full 540 × 540, 60 fps previews with and without audio.
npm --workspace=showcase run studies -- control
npm --workspace=showcase run studies -- compare
```

Open `showcase/out/studies/compare.html` in an H.264-capable browser. To review your own pairs, use [the portable comparison tool](../../../skills/open-mograph/references/motion-direction.md#optional-offline-timing-review).

After draft approval, run the master render once. Each stage rechecks the unedited prompt and the storyboard.

```sh
npm --workspace=showcase run studies -- final
npm --workspace=showcase run studies -- report
npm --workspace=showcase run studies -- samples
```

- `showcase/out/studies/` contains `Nightjar.mp4`, `Freshwater.mp4` and `Cadence.mp4`. Open `films.html` for the full masters with sound and interactive velocity graphs. Each graph shows one signed property in source units per frame. Pixel motion also depends on projection and scale.
- `boards/` contains the parser output. `preview/` contains the audible drafts. `draft/`, `control/`, `pairs/` and `final/` contain silent intermediate files. `samples/` contains smaller WebP previews sampled at 20 fps. Use the MP4s for timing.
- `reports/` contains QA at 15 and 60 samples per second, file hashes, content checks and decoded pair differences. To audit existing masters, run `npm --workspace=showcase run studies -- qa`. Append a film name to process one title, except for `stills`, `compare` and `report`. Different encoders and graphics drivers can change the file hashes.
- `npm test` checks the engine, exclusion handling, review builder, boards, matched curves, contact frames and data integrity with small fixtures. CI does not render the full films.

## What changed

The [protocol](./PROTOCOL.md) and all three [prompts](./briefs.json) were committed before implementation in `bde51a9`. In `8ece0e3` the parser filled the first two aesthetics with `clean` and the product with `premium morph`. The new parser returns empty `aesthetic` and `requestedMotion` arrays for all three. It still suggests a blueprint and planning defaults. The author chose the artwork, movement, camera and scores.

| Film | Blueprint | Question for the viewer | Treatment chosen after reading the brief |
| --- | --- | --- | --- |
| [Nightjar](./Nightjar.json) | 10, identity | Can you identify the service and the passage of time? | Track a train, widen to show the crossing and lift the wing mark into the morning sky. |
| [Freshwater](./Freshwater.json) | 05, data | What is the share and what does the whole represent? | A wave covers a text change. Keep 40 equal units fixed through the comparison. The [estimate](./references/SOURCES.md) includes ice. |
| [Cadence](./Cadence.json) | 03, product | What is the device and when does a pad play? | Turn a lit 3D instrument in space. Tie the pad travel and recovery to an original four-bar [score](./score.json). |

The [timing tracks](./timing.ts) and [tests](../../tests/studies.test.ts) hold the key times, values, influence handles, artwork, exposures and cut points constant. Only endpoint speeds on those tracks change. Both versions use Bézier interpolation. Both feed the same composition, the same half-scale rendering path and the same encoding settings. One combined frame drives the two display surfaces. [The review builder](../../../skills/open-mograph/scripts/compare.mjs) checks presentation timestamps before and after pairing.

This tests one choice in animation timing. It cannot compare the whole skill to its predecessor or establish a universal preference. The author knows the treatments and selected the three subjects. Automated test clicks are excluded. No independent preference votes were collected.

## What to check in the MP4s

Frames are zero-based. Each `readableFrames` range includes its first frame and excludes its last. The [content checks](../../scripts/check-studies.py) were developed during review. They are diagnostics for these shots. They do not judge beauty or certify accessibility.

- **Nightjar**. At 3.60 s the travel key carries 3.80 units per frame. Template matching in the masonry band at frames 206, 211, 216, 221 and 226 gives leftward displacements of 19, 19, 19 and 18 pixels. On an equal-size comparison of the two drafts, rescaled to 1080 pixels, the zero-speed version moves 8, 2, 2 and 6 pixels. The dawn line reads from 5.25 s and the final name from 6.85 s.
- **Freshwater**. At 2.30 s the wave covers the text swap. Sampling all 40 droplet centers detects 40 blue units on frames 240–274 and one orange-red plus 39 blue on each of frames 326–479. The highlighted cell stays in row two, column four. The answer reads for 154 frames.
- **Cadence**. Check the six marked kicks and snares from 2.00 through 4.50 s. Compare the local peak in lime illumination with the largest rise in first-difference audio RMS in 200-sample bins, within five frames of each cue. Use the median of the preceding five frames as the light baseline because a previous strike can still be lit at the window edge. This measurement covers six visible hits. The source test separately checks all 45 scored contacts. The name reads from frame 383.

## Production record

One author evaluated the eight workflow roles in sequence. The gates in each board record production decisions. They are separate from independent viewer judgments.

| Role | Review evidence |
| --- | --- |
| Director | Approved five original stills per film and the complete draft sequences. See each board’s `production.gates`. |
| Storyboard artist | Validated the message, references, scene continuity and reading windows. Corrected the missing grid allowance described below. |
| Motion designer | Checked travel through the crossing, the fully covered wave swap, bounded pad travel and all headline reads. |
| 3D artist | Checked dial detail, pad separation, side jack at 5.23 s, lights and final silhouette in Cadence. The other films use 2D drawing. |
| Sound designer | Synthesized stereo instruments and percussion at 48 kHz from [the score generator](../../scripts/study-sound.py). Audited the encoded AAC mix against −14 ± 1 LUFS and ≤ −1 dBTP. |
| Editor | Reviewed two draft rounds for Nightjar and Freshwater, one for Cadence. Replaced additive exposure averaging on opaque art after a color step at 1.92 s in Freshwater. The fast 3D passages use three centered samples. |
| QA | See the playback record below. |
| Producer | See the release decision below. |

### Hold audit history

The first 15 Hz Freshwater master audit **failed** at 3.87–4.53 s. The 60 Hz diagnostic located the pause at 3.80–4.60 s. The board already specified “Hold all positions before emphasis” in `793ddae`. It omitted a numeric budget. The four-word line “All water on Earth” needs 69 frames at 3.5 words/s rounded up. Adding `holdBudget: 1.15` to the units scene cleared the flag with the same MP4 hash, difference threshold and 0.4 s run limit. The final answer has its own 2.4 s hold. No camera drift was added.

To reproduce the original result on that master, make a copy of `Freshwater.json`, remove only `scenes[1].exceptions.holdBudget` and pass the copy to `node packages/cli/dist/cli.js qa showcase/out/studies/Freshwater.mp4 --storyboard path/to/copy.json --json`.

### Playback record

The master checks use H.264, yuv420p, a zero first timestamp and 48 kHz stereo AAC. All three had 480 frames of picture and 8.000 seconds of audio. The audit used a luma difference threshold of 0.15 and a 0.4 s run limit at both sampling rates. The 60 Hz audit reported no unexcused freezes, black flashes or edge bleeds. Generic beat correlation is N/A. The six measured Cadence light peaks and audio attacks fell in the same video frames at 120, 150, 180, 210, 240 and 270.

| Master | Integrated loudness | True peak | SHA-256 of the reviewed MP4 |
| --- | ---: | ---: | --- |
| Nightjar | −14.00 LUFS | −4.44 dBTP | `2e92707961483894fc572d0cf12b323b385de3ebd494f8d72252c06f3be8123a` |
| Freshwater | −14.01 LUFS | −2.85 dBTP | `9bf53b0e04a9d2ae84a45f6ff4e88a538cabf348ed5ff2e04da4a0c3a1abb052` |
| Cadence | −14.02 LUFS | −2.71 dBTP | `85c433cd9251b31a974a8bf0023d51fe0706f7adfe1394f3ed838018f59752a9` |

The paired drafts differed by more than one mean luma level on 476, 260 and 384 of the 480 frames respectively, measured on the decoded 320 × 160 comparison frames. Exposure samples and interframe compression can produce small pixel differences even on a shared key. This is a check against accidentally comparing a clip with itself. It does not rank the motions.

**QA verdict.** All three files pass the technical checks and the recorded production review. Each master played through to 8.00 s in headless Chromium 156, once muted and once with audio enabled. The player reported 0–4 dropped frames per pass. Separate decoded strips covered every frame, and ffprobe verified all 1,440 presentation timestamps within one microsecond of the 60 fps schedule. The original stereo scores were also checked as mono listening copies.

**Producer decision.** Release all three studies for review with their matched controls and the documented hold correction. Keep the choices open to viewers. The films demonstrate different treatments for the three subjects, with no claim of a preferred style or of equivalence to another tool.
