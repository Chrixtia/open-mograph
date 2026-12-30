# Motion samples

[Project overview](../README.md) · [VFX and CGI](./vfx/README.md) · [Motion and sound](./src/studies/README.md) · [Research index](../research/README.md)

Install dependencies with `npm ci` from the repository root. The root lockfile covers the showcase workspace.

## Showcase

The [Remotion entry](./src/gallery/index.tsx) renders four independent six-second loops. Each row follows three two-second scenes in the [storyboard](./src/gallery/storyboard.json).

| Source | 0–2 s | 2–4 s | 4–6 s |
| --- | --- | --- | --- |
| [Pixel art](./src/gallery/Coast.tsx) | Daylight | Sunset | Lighthouse beam |
| [3D](./src/gallery/Twist.tsx) | Twisted ring | Helix | Sphere |
| [Glassmorphism](./src/gallery/Glass.tsx) | Play button | Waveform | Record sleeve |
| [iOS](./src/gallery/Ios.tsx) | Lock Screen | Messages | Photo viewer |

The [design notes](./src/gallery/references/SOURCES.md) cover the references and original artwork. The iOS example uses a fictional conversation and an illustrated landscape.

Install the workspace dependencies and FFmpeg. Run these commands from the repository root. Omit the browser flag if Remotion already has a browser installed.

```sh
(cd showcase && npx remotion render src/gallery/index.tsx Proof out/proof --sequence --frames=48,180,288 --image-format=png --gl=swangle --browser-executable=/usr/bin/chromium)
bash showcase/scripts/gallery.sh --browser-executable=/usr/bin/chromium
```

`Proof` shows all four animations together. `Gallery` renders the 720×720 master at 60 fps. The script uses `Gif` to sample the same timeline at 25 fps for an exact 40 ms per frame. It checks each loop against an extra endpoint, excludes that frame from playback and keeps the four intermediate GIFs in the render directory. FFmpeg combines them into [one looping WebP](../assets/samples/four-loops.webp) with four 300 × 300 panels and 150 synchronized frames. To repeat just the encoding step, run `GALLERY_FRAMES=out/gallery bash showcase/scripts/gallery.sh`.

## Earlier SVG studies

The earlier banner and four studies live in [assets/showcase](../assets/showcase) as editable animated SVGs. They use CSS keyframes and respect reduced motion in supporting browsers.

Ripple loops every two seconds. The other four loops last four seconds. The [brief guide](../skills/reference/references/intent.md) informed the choice of one primary style per piece. The links below lead to internal reference notes about the techniques. All artwork and timing here are original.

| Source | Motion study | What to check when editing |
| --- | --- | --- |
| [Banner](../assets/showcase/fan.svg) | [Identity](../skills/reference/references/second-brain/clips/10.jsonl#L15) | The 28 blades turn through seven positions in four seconds. The upper overlap closes the ring. Keep the play mark clear at maximum fold. |
| [Gain](../assets/showcase/gain.svg) | [Interface](../skills/reference/references/second-brain/clips/01.jsonl#L23) | The pointer grips the knob, reverses at 1.48 seconds and reaches the high stop at 2.6 seconds. Match the arc length to the needle angle. |
| [Shift](../assets/showcase/shift.svg) | [Kinetic type](../skills/reference/references/second-brain/clips/02.jsonl#L56) | Outline rows travel one word width. Keep the solid word readable as the ball passes behind it. |
| [Alpine pass](../assets/showcase/pass.svg) | [Layered loop](../skills/reference/references/second-brain/clips/11.jsonl#L8) | The two cars follow different cable slopes. Each advances exactly one spacing. Check the foreground tree line across the join. |
| [Ripple](../assets/showcase/wave.svg) | [Isometric motion](../skills/reference/references/second-brain/clips/14.jsonl#L9) | Each impact starts a two-second wave. The 49 keys respond by distance from the center. The shadow follows the struck key. |

The banner uses the [project palette](./src/banner/references/tokens.json) and letter outlines from the bundled Instrument Serif Italic and Inter fonts. Its drawing area is 1600 × 600. Each gallery study uses 720 × 720. To generate GIFs locally, capture the banner at 960 × 360 and each study at 480 × 480. Sample every 40 ms. Check that the endpoint matches the opening frame, then omit the endpoint. Export 50 frames for Ripple and 100 for each other GIF at 25 fps with infinite looping.

## Earlier Remotion banner

The [optical rack composition](./src/banner/ReadmeBanner.tsx) uses a 60 fps master. Follow the [banner export instructions](./src/banner/references/SOURCES.md) to regenerate its 25 fps GIF at `showcase/out/open-mograph-preview.gif`.

## Earlier product film

Original editorial composition: 15 seconds, 1280×720, 60 fps. Silent GIF delivery at 800×450, 20 fps. Ivory, ink and vermilion; bundled Inter, Instrument Serif and JetBrains Mono.

Sequence: brand (0–3s), installation (3–6s), original typography/product/chart demonstrations (6–11s), six-skill catalog and brand return (11–15s). Chart values are illustrative, not benchmarks. Product copy and installation command are grounded in the repository README and skill catalog. No external imagery is used.

From `showcase/`:

```sh
npx remotion render src/index.ts ReadmeShowcase out/readme-showcase.mp4 --browser-executable=/usr/bin/chromium --gl=swangle --concurrency=2 --codec=h264
```

From the repository root:

```sh
node packages/cli/dist/cli.js gif showcase/out/readme-showcase.mp4 showcase/out/readme-showcase.gif --width 800 --fps 20 --max-mb 8
```

The browser path is environment-specific. Keep this earlier film's exports in `showcase/out/`.

## Commercial demo audio

`CommercialAd` uses 33 beat positions at 60 fps. You can preview and render it without generating audio. From the repository root, run `npm --workspace=showcase run render` followed by `npm --workspace=showcase run mux` for the scored version.

The mux step uses Python 3, NumPy and FFmpeg. It creates `showcase/public/demo-beat.mp3` if missing and preserves an existing track. Run `npm --workspace=showcase run beat` to replace the score and regenerate its full analysis. Git ignores both outputs. If you change the music, review `strongBeatFrames` in `showcase/out/beat-sync.json` and align `DEMO_BEAT_FRAMES` in [Pure2DMorphShow](./src/commercial/Pure2DMorphShow.tsx).

## Flagship: ONE SHAPE. EVERY STUDIO.

The production-team flagship (`src/flagship/OneShapeEveryStudio.tsx`):
14 seconds, 1920×1080, 60 fps. One vermilion play-aperture is directed,
split into nine studio plates, edited on an After Effects-style timeline
with keyframes and a graph-editor spline, set as kinetic type, rebuilt in
real Three.js (`@remotion/three` via the engine `ThreeStage`), scored, and
merged back into the wordmark. Its storyboard
(`src/flagship/storyboard.json`) carries the full `production` team block;
the score is an original 120 BPM A-minor generator
(`scripts/gen_flagship_music.py`, no samples) and SFX are anchored in
`src/flagship/sfx-cues.json`. Generated audio/video land in `showcase/out/`
and are not committed.

From the repository root, after `npm run build`:

```sh
bash showcase/scripts/flagship.sh stills   # Gate 1 stills, final framing
bash showcase/scripts/flagship.sh draft    # Gate 2 half-scale full-fps draft + mastered sound
bash showcase/scripts/flagship.sh audio    # music + SFX mix, loudnorm master to -14 LUFS
bash showcase/scripts/flagship.sh final    # final render once + mux + QA + sheet + GIF
bash showcase/scripts/flagship.sh qa       # validate storyboard, benchmark final, contact sheet
```

Set `REMOTION_BROWSER_EXECUTABLE=/usr/bin/chromium` if Remotion has no
browser installed. The same steps are `npm --workspace=showcase run
flagship:stills|flagship:draft|flagship:audio|flagship:final|flagship:qa`.
