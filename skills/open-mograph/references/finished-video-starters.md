# Finish a motion graphics video

Use these four short projects to study timing and finish. Start from the blank template for a new brief, or adapt a starter when its structure fits the piece. Replace the sample copy and direction before delivery.

| Starter | What to look for |
| --- | --- |
| `repo-launch` | Follow the same request from the inbox through the owner picker to the assigned state. Read the result before the brand lockup. |
| `lyric-video` | Three original phrases use a fixed frame, word-timed emphasis and moving mattes. Edit the cue timeline independently of the typography. |
| `dataviz` | Compare five hours and three hours on one scale, then read the difference. |
| `poster-short` | Watch an illustrated sun change into a moon inside a phone-safe composition. |

All four render at 60 fps in 1920 × 1080 (1080 × 1920 for the poster) with bundled fonts, original visuals and no audio. Relay is a fictional app. Its interface and copy demonstrate the motion.

## Start and adapt

```sh
npx open-mograph init ./launch --template repo-launch
npx open-mograph init ./lyrics --template lyric-video
npx open-mograph init ./chart --template dataviz
npx open-mograph init ./poster --template poster-short
cd lyrics
npm install
npm run typecheck
node open-mograph.mjs validate-storyboard storyboard.json --require-direction
npm run studio
```

The generated CLI sits beside the storyboard. With FFmpeg installed, `npm run render` writes `out/final.mp4`. Use a fresh output filename for changed drafts. Render a half-size full-rate draft with `node open-mograph.mjs render src/index.ts MainComp out/draft.mp4 --draft --chunks=1`, then watch it at normal speed.

### Product proof

Pick one real change the product makes. Capture the same object before the action, during interaction and after the result. Match the app's actual controls, values and labels in all three frames. Keep the relevant UI large enough to read at delivery size, including during camera moves. Lead the eye into the click or drag, then leave time to read the changed state before the next cut. Remove the headline for a review pass and check that the action still makes sense.

The example's storyboard controls act lengths and headlines. Edit the product label, request data and interface states in `src/MainComp.tsx`. Keep product evidence in `references/SOURCES.md`.

### Lyric timing and type

Set each phrase in `storyboard.json`. Set one `{word, timeSec}` record per word in `word-cues.json`, in reading order, using absolute seconds from frame zero. Keep matching words in each scene's half-open time range. The supplied numbers are rehearsal timings. If you use an authorized recording, enter the actual vocal onsets, confirm the edit at normal speed and carry the same recording into the export. Keep the voice clear.

Choose the keyword and leave space for its widest state. Use a matte for arrivals and departures, and a stagger only when each offset has a perceptible purpose. For each edit, inspect the first legible frame, the fastest moving frame, the settled line and the cut. Check punctuation, line wraps, diacritics and the longest variation at the delivery aspect ratio. If the timing or layout no longer fits the three-act example, adjust the composition as well as the storyboard.

### Editorial comparison

Replace the illustrative numbers in `src/MainComp.tsx` with verified data and update the headline and source record together. Keep both marks on the same scale. Check the endpoint against the source, including units, rounding and the stated difference. Stop the frame midway and make sure an interpolated value cannot be mistaken for a reported figure.

### Illustrated vertical short

Start with a recognizable silhouette. Reuse its position to connect two different states. Check the transition with platform controls overlaid and keep the key copy inside x 64–920 and y 260–1440 on the 1080 × 1920 canvas. Test on a phone at actual playback size. Use `shorts` for the existing audio-driven morph example.

## Sign off the rendered file

Check the exported MP4 at delivery size and at its expected embed size. Inspect transition frames for clipping, text contrast and flashes. Watch the complete file at normal speed. Record intentional reading holds and silent delivery in the brief and storyboard. The starter QA command skips loudness for its silent defaults. Enable loudness checks again after adding audio, and check vocal onsets against the finished mix.

## Read a contact sheet before you animate

Compare the opening, first change, sharpest change and settled frame. In the uploaded visual studies, the Linear and Vercel launch sheets use different framing but both move from a product detail to a restrained brand frame. Follow one real interaction in your own app and give the result a frame of its own. The kinetic typography sheets pair a stable line or shape with one changing word. Preserve the anchor through a scale or color change so the reader can keep their place. In the editorial data sheets, the comparison becomes clear when the marks share a baseline and the annotation is close to the affected values. In the illustrated vertical studies, a recognizable silhouette survives the cut while the environment changes.

Write down the one visual decision you are borrowing and the frame where you will test it. Use original assets and copy, or assets cleared for your project. Contact sheets establish staging and sequencing. Use the rendered draft to verify timing, transitions and any synchronization.
