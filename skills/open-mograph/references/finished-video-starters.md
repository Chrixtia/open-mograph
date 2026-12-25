# Finish a motion graphics video

Use these four short projects to study timing and finish. Start from the blank template for a new brief, or adapt a starter when its structure fits the piece. Replace the sample copy and direction before delivery.

| Starter | What to look for |
| --- | --- |
| `repo-launch` | Follow the same request from the inbox through the owner picker to the assigned state. Read the result before the brand lockup. |
| `lyric-video` | Three original phrases use a fixed frame, word-timed emphasis and three local matte directions. Edit the cue timeline independently of the typography. |
| `dataviz` | Compare five hours and three hours on one scale, then read the difference. |
| `poster-short` | Watch an illustrated sun turn into a moon with its silhouette visible through the cut. |

All four render at 60 fps in 1920 × 1080 (1080 × 1920 for the poster) with bundled fonts, original visuals and no audio. Relay is a fictional app. Its interface and copy demonstrate the motion.

## Match a description or reference

Choose the starter for the action. Choose the treatment separately. Run these commands with the CLI built from this branch, or substitute `node packages/cli/dist/open-mograph.mjs` for `open-mograph`.

```sh
open-mograph init ./news --template repo-launch --style "Quiet magazine, split, fixed camera"
open-mograph init ./loud --template repo-launch --style "Bold kinetic poster, fast push"
open-mograph init ./shell --template repo-launch --style "Developer console, monospace, no zoom"
open-mograph init ./brand --template repo-launch --style "centered serif, slow push" --style-ref palette.png
open-mograph init ./numbers --template dataviz --style-ref ./news/references/tokens.json
```

In MCP pass the same description as `style` and a local file path as `styleRef` to `scaffold_project`. These options apply to the four starters here. Other templates keep their existing behavior and reject these options.

| Starting point | Example cues | What changes in Relay |
| --- | --- | --- |
| `studio` | cinematic, sleek, minimal | A centered headline and a bundle of paths frame a push toward the picker. |
| `editorial` | magazine, print, literary | A ruled spread pairs a serif headline with a fixed product view. |
| `signal` | kinetic, playful, brutalist | Oversized lettering and cropped chevrons point toward a faster handoff. |
| `terminal` | developer, CLI, console | A dark, square inbox uses monospaced type and a fixed frame. |

Without a match, Relay starts in studio. Lyrics keep their three color changes, the chart uses paper and the short keeps its blue and yellow illustration. The English matcher uses a small vocabulary. A named preset takes priority over general cues. Check the resolved values in the CLI or `references/SOURCES.md` before assuming it understood an unusual reference.

- Combine cues such as `terminal, centered serif, fast push, navy background, peach accent`. Use split, centered or poster framing, serif, sans or mono type, calm or fast timing and a fixed camera or push. You can specify hex colors as `#15172A background, #FFFFFF ink, #FF9777 accent`.
- Supply a local PNG or JPEG for color. FFmpeg samples a 64 × 64 grid, ignores transparent pixels and groups similar colors. The largest group becomes the field. The first frequent contrasting group supplies ink. A third distinct color supplies emphasis when available. Flat swatches work best. Photos can yield unexpected choices. The sampler cannot infer fonts, motion or layout from an image.
- For exact values, use a JSON file like the one below. Include all three colors. The remaining fields are optional. Provided values take priority over descriptive cues. A fixed-camera request wins over a push. Ink needs 4.5:1 contrast with the field and the accent needs 3:1. The product UI keeps its own readable surface.
- Inspect supplied motion references separately. Identify the anchor, when the camera moves and how long the result stays visible. Translate those observations into tokens and record anything outside these controls for manual authoring. Preserve exclusions. Never treat a matching keyword as approval to copy a shot.

```json
{
  "colors": {"background": "#2B132B", "ink": "#FFF1DA", "accent": "#FF7293"},
  "type": {"family": "Instrument Serif", "weight": 400},
  "layout": "split",
  "motion": {"pace": "calm", "camera": "fixed"}
}
```

The compositions read `references/tokens.json` at render time. Edit this file to compare variants without overwriting a project. Update the storyboard palette and direction when you choose a version. The other bundled display families are Inter Variable and JetBrains Mono Variable. Pace changes the entrance and handoff curves within the original scene times. Word onsets and reported values stay fixed.

### Compare the same action

Run `npx remotion still src/index.ts MainComp out/picker.png --frame=246 --scale=0.5` inside each installed launch project. Compare frames 80, 246, 397 and 462 for setup, hover, assignment and lockup. Check the pointer against the control at 210 and 259. Compare a fixed view against a push with the same palette. For lyrics compare 93, 212 and 335. For the chart compare 90 and 260. Check the poster disk at 149 and 150, then the crescent at 222.

To isolate motion after a repository build, run `node showcase/scripts/starter-styles.mjs`. Set `CHROME_PATH` if you use local Chromium. The script holds color, typography and framing constant. It checks decoded pixels before, during and after selection. Changing pace should alter the approach and reach the same hover. Changing camera should keep the fixed view wide at hover. The script saves the PNGs and report under `showcase/out/`.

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

## Study code that produces the shot

Use the supplied contact sheets to identify a visible decision, then look for the code that produces it in a relevant public repo. Inspect the scene order, the component that changes and the frame sampling or comparison tool. A README or still sheet can establish staging. It cannot establish the edit’s exact timing or sound.

| Problem | Decision to try | Proof to render | Source study |
| --- | --- | --- | --- |
| Product reveal | Follow one action from setup to visible consequence. Give the result its own framing and reserve a beat for the lockup. | Inspect the trigger, the first frame where the result is recognizable and the settled result. | [idea-to-app-film · Shot order](https://github.com/AatmanAJ/idea-to-app-film/blob/c11bd8bc0964d029c592e19f8f48dc9a5c27d411/src/film.ts) |
| Product and data handoffs | Carry a single frame, contour or axis through a state change. Redraw the surrounding context around that anchor. | Check both sides of the cut at the same crop. For charts compare baseline, units and endpoint values. | [replit-slides-film · Outline geometry](https://github.com/AatmanAJ/replit-slides-film/blob/5fbc2c0a6574f4719a74ad0549d61d5edc5d5a65/src/parts/travelling-frame.ts) |
| Type and interface | Stage a local edit in the existing layout. Assign the cue to the changing word or control and give the completed state a readable hold. | Sample the onset, the middle of the reveal and the fully legible frame. | [motion-canvas · Timed edits](https://github.com/motion-canvas/motion-canvas/blob/7b91435c301d530351dcf5ebb91dd139c002e405/packages/examples/src/scenes/code-block.tsx) |
| Illustration and match cuts | Match a recognizable part by position and shape. Let unmatched elements leave or enter independently. | Check adjacent frames at the cut for the matched part’s visibility and continuity. | [manim · Matching parts](https://github.com/ManimCommunity/manim/blob/bbb0c588da6d185e93b6753de929f03030abc0a3/manim/animation/transform_matching_parts.py) |
| Fast typography and illustration | Make each movement readable at speed. Consider localized shutter blur only when it improves the movement and clears before the hold. | Inspect the fastest frame and the first settled one. Compare the full clip at delivery speed. | [annual-run-film · Shutter sampling](https://github.com/AatmanAJ/annual-run-film/blob/28318f714dc1a85bd8388a134403fbec001a8b84/src/engine/shutter.ts) |
| Layered product or abstract motion | Review the region that carries the transition. For depth changes, keep an identifiable face or boundary in view. | Pair renders from the same frame indices and crop; check the full image before drawing conclusions from the crop. | [grid-film · Frame and crop comparison](https://github.com/AatmanAJ/grid-film/blob/f63a5bd63c1ed05aeddb24fd337253e52466b4de/src/cli/compare.ts) |

### What to carry into a launch

The following studies isolate decisions that can vary independently. The frame numbers in the right column refer to the original Relay demo. They are review points for our choreography.

| Code inspected | Design observation | Check in Relay |
| --- | --- | --- |
| [idea-to-app-film · press](https://github.com/AatmanAJ/idea-to-app-film/blob/c11bd8bc0964d029c592e19f8f48dc9a5c27d411/src/scenes/press.ts) | The control changes color and scale after contact. Its fill carries the eye into the cut. | At 210 the owner menu should start at the button. At 259 the chosen initials take its place. |
| [ai-studio-new-film · toolbar](https://github.com/AatmanAJ/ai-studio-new-film/blob/aa3fee9388996e1d2223e3c78419102e0b40ad84/src/scenes/toolbar.ts) | The camera, pointer and publish state have separate tracks. | Compare fixed and push at 246. The cursor stays over Maya in both. |
| [time-to-wonder-film · theme](https://github.com/AatmanAJ/time-to-wonder-film/blob/d36336478cc0e621f4923b91c9f706d17336f8d9/src/scenes/theme.ts) | Editor chrome and the selected page share a coordinate system through a scale change. | Compare the ticket at 80 and 397. The ID and request survive the push and return. |
| [t0-film · reveal](https://github.com/AatmanAJ/t0-film/blob/9f420765472555bad8c3f648cce999c6477e3a56/src/scenes/reveal.ts) | The mark changes role across the reveal and becomes part of the reading order. | In signal, follow the paired chevrons into the matching mark at 462. |
| [grid-film · routing](https://github.com/AatmanAJ/grid-film/blob/f63a5bd63c1ed05aeddb24fd337253e52466b4de/src/scenes/routing/flight.ts) | The wires attach to the tile before carrying the panel away. | In studio, check where the paths converge during selection. Keep them behind the ticket. |
| [ai-studio-domains-film · wipe](https://github.com/AatmanAJ/ai-studio-domains-film/blob/268dc382ab716e767e4551988381eb150d54d3b6/src/scenes/showcase/store/wipe.ts) | A directional wave controls when local texture disappears. | Use a local reveal for the menu at 210–223. The request must stay readable. |
| [annual-run-film · type](https://github.com/AatmanAJ/annual-run-film/blob/28318f714dc1a85bd8388a134403fbec001a8b84/src/scenes/type.ts) | The baseline holds while individual letters grow at measured offsets. | Check the incoming headline at 172. Reserve the full reading width before the handoff. |

Record the source revision, the shot or code inspected, the principle you’re adapting and the frame you’ll inspect in `references/SOURCES.md`. Treat code, fonts, artwork and audio as separate assets with separate rights. The linked films include recreation studies. Use their source and stills to study technique, then build an original composition for your brief.

Make two versions of the difficult beat if the direction is open. Keep frame size, crop, copy and sampled frames constant for the comparison. Render the frame before the change, the fastest or most occluded frame, and the first readable hold. If you have a prior render, pair it with the revision at equal frames. Attach the contact strip and a playable draft. Use strict QA to catch repeatable problems and the full watch to judge the rhythm.
