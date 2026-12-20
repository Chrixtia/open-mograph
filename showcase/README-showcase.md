# Motion samples

Install dependencies with `npm ci` from the repository root. The root lockfile covers the showcase workspace.

## README loops

The [banner and gallery](../README.md) use looping GIFs so playback works in viewers that show only the first frame of an animated SVG. The editable SVGs below use CSS keyframes and respect reduced motion in supporting browsers. GIF playback depends on the viewer’s animation settings.

Ripple loops every two seconds. The other four loops last four seconds. The [brief guide](../skills/open-mograph/references/intent.md) informed the choice of one primary style per piece. The links below lead to internal reference notes about the techniques. All artwork and timing here are original.

| Source | Motion study | What to check when editing |
| --- | --- | --- |
| [Banner](../assets/showcase/fan.svg) | [Identity](../skills/open-mograph/references/second-brain/clips/10.jsonl#L15) | The 28 blades turn through seven positions in four seconds. The upper overlap closes the ring. Keep the play mark clear at maximum fold. |
| [Gain](../assets/showcase/gain.svg) | [Interface](../skills/open-mograph/references/second-brain/clips/01.jsonl#L23) | The pointer grips the knob, reverses at 1.48 seconds and reaches the high stop at 2.6 seconds. Match the arc length to the needle angle. |
| [Shift](../assets/showcase/shift.svg) | [Kinetic type](../skills/open-mograph/references/second-brain/clips/02.jsonl#L56) | Outline rows travel one word width. Keep the solid word readable as the ball passes behind it. |
| [Alpine pass](../assets/showcase/pass.svg) | [Layered loop](../skills/open-mograph/references/second-brain/clips/11.jsonl#L8) | The two cars follow different cable slopes. Each advances exactly one spacing. Check the foreground tree line across the join. |
| [Ripple](../assets/showcase/wave.svg) | [Isometric motion](../skills/open-mograph/references/second-brain/clips/14.jsonl#L9) | Each impact starts a two-second wave. The 49 keys respond by distance from the center. The shadow follows the struck key. |

The banner uses the [project palette](./src/banner/references/tokens.json) and letter outlines from the bundled Instrument Serif Italic and Inter fonts. Its drawing area is 1600 × 600. Each gallery study uses 720 × 720. For the GIFs, capture the banner at 960 × 360 and each study at 480 × 480. Sample every 40 ms. Check that the endpoint matches the opening frame, then omit the endpoint. Export 50 frames for Ripple and 100 for each other GIF at 25 fps with infinite looping.

## Earlier Remotion banner

The [optical rack composition](./src/banner/ReadmeBanner.tsx) uses a 60 fps master. Follow the [banner export instructions](./src/banner/references/SOURCES.md) to regenerate its 25 fps GIF at `showcase/out/open-mograph-preview.gif`.

## Earlier Remotion gallery

The [gallery entry](./src/gallery/index.tsx) registers a four-panel proof and four 720×720 sequences. Each sequence includes 96 playback frames at 24 fps and one additional endpoint for seam comparison. The GIF export discards the endpoint and writes each loop once to `showcase/out/gallery/`. The botanical illustrations and the 30-tooth escapement are procedural. The hourly departures are illustrative.

After installing the workspace dependencies, run from the repository root. The browser executable flag is optional on machines with a Remotion browser installed.

```sh
(cd showcase && npx remotion still src/gallery/index.tsx Proof out/proof.png --frame=48 --gl=swangle)
bash showcase/scripts/gallery.sh --browser-executable=/usr/bin/chromium
```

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

The browser path is environment-specific. Keep this earlier film's exports in `showcase/out/`. The README uses the banner and four gallery samples above.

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
