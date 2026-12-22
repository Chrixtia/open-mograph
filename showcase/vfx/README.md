# Three VFX and CGI studies

[Project overview](../../README.md) · [Quick test](#run-a-small-test) · [Full render](#rebuild-the-full-assets) · [Build the viewer and AE kits](#measure-and-package)

![A balloon above a valley, a rotating compact camera and a whale in a moonlit print](../../assets/vfx/three-studies.jpg)

All three films run for four seconds at 60 fps in a square 1080 × 1080 frame. They are silent. Compare each shot against its own purpose. The different subjects, optical choices and motions make these examples unsuitable for ranking styles.

| Film | Construction | Inspect | Compare at the same frame |
| --- | --- | --- | --- |
| [Lift](lift.js) | Canvas landscape with layered ridges and a synthetic green-screen balloon | Thin lines under the envelope and contamination against pale sky | Frame 120, single sample versus aligned empty plate |
| [Iris](iris.py) | Original moving model in Blender Cycles with a separate Three.js import | Reflection on the glass and the foot on the floor | Frame 56, two sizes of the same key at fixed power |
| [Sounding](sounding.js) | Drawn relief print with articulated whale, near and far spray, moving waves | Occlusion at the crest and texture stability | Frame 45, uncut animal, water coverage and isolated result |

[Watch in sync](../../assets/vfx/three-studies.webp) · [Matched frames](../../skills/open-mograph/assets/vfx-studies.jpg) · [Research and measurements](../../research/vfx-cgi.md) · [AE workflow](../../skills/open-mograph/references/vfx-cgi.md) · [Visual references](references/SOURCES.md) · [AE project setup](ae/README.md)

The images are from Canvas and Blender. The two JSX scripts were checked with mock objects. Native After Effects was unavailable. The AE instructions describe a documented way to work with the same materials.

## Run a small test

Start from the repository root. Install the monorepo dependencies with `npm ci` if needed. Use Node 22+, FFmpeg with libx264, FFprobe, Python and Playwright. The tested Blender Python package was `bpy==4.5.6` with Python 3.11. A separate Python environment is useful if your system Python does not have a compatible Blender wheel. The optional EXR readback uses `OpenEXR==3.5.5`. The Canvas render uses a local Chromium if installed, or Playwright’s build.

```sh
npm run build
npm run sync
root=showcase/out/vfx
mkdir -p "$root"
python3.11 -m venv "$root/env"
. "$root/env/bin/activate"
python -m pip install playwright numpy pillow bpy==4.5.6 OpenEXR==3.5.5
# Only needed when a local chromium executable is unavailable
python -m playwright install chromium

for shot in lift iris sounding; do
  node packages/cli/dist/cli.js validate-storyboard "showcase/vfx/$shot.json" --require-direction
done
python showcase/vfx/render.py lift "$root/test/lift" --size 540 --frames 120 --layers
python showcase/vfx/iris.py "$root/test/iris" --size 540 --frames 56 --samples 4
python showcase/vfx/render.py sounding "$root/test/sounding" --size 540 --frames 45 --layers
python showcase/vfx/check-browser.py
```

Each JSON board sets the shot format and references. [tokens.json](references/tokens.json) supplies the art direction. The Canvas studies load the same built runtime shipped in the skill. They also emit one line of measurement data for each requested frame. Keep this output separate from Blender’s logs.

## Inspect motion

Review the opening, turning points, difficult overlap and end of each shot before a full render. Pass `--frames` with a space-separated list to either renderer for selected stills. Use the same frame rate at half size for a draft.

```sh
for shot in lift sounding; do
  python showcase/vfx/render.py "$shot" "$root/draft/$shot" --size 540 \
    --pass-frames 45 120 > "$root/draft-$shot.jsonl"
done
python showcase/vfx/iris.py "$root/draft/iris" --size 540 --samples 4
for shot in lift iris sounding; do
  python showcase/vfx/finish.py "$root/draft/$shot" "$root/draft/$shot.mp4" --sheets "$root/review"
done
```

Watch the drafts in motion. The three sheets per shot show every decoded frame in reading order, 80 per sheet. Look around these events.

- **Lift.** Compare the dim basket at 0, the hotter throat around 93, cables at 120 and the opening between the ridges near 184. Check apparent parallax and any green fringe through 239.
- **Iris.** Watch the moving reflection from 56 through 106 as the barrel extends. The shutter button dips from 93 to 116. Check the floor while the housing turns back after 190.
- **Sounding.** Check the reveal at 45 and the high point around 120. Follow the fin relative to the body, water contact on the return after 184 and the last spray at 239. Keep the paper fixed.

## Rebuild the full assets

The full-resolution Cycles pass is the expensive step. The tested four-core CPU needed about two minutes per frame. Time and results depend on hardware, software versions and sampling. Reserve several gigabytes of scratch space. Supply `--frames` to resume a selection, and leave the numbered folders free of unrelated PNGs.

```sh
dest="$root/delivery"
mkdir -p "$dest"
for shot in lift sounding; do
  python showcase/vfx/render.py "$shot" "$root/final/$shot" --layers > "$root/$shot.jsonl"
done

python showcase/vfx/iris.py "$root/model" --export
node showcase/vfx/lighting.mjs "$root/model"
for pass in small key clay; do
  python showcase/vfx/iris.py "$root/final/iris/$pass" --pass-name "$pass" --frames 56 --samples 32
done
python showcase/vfx/iris.py "$root/final/iris/data" --pass-name data --frames 56 --samples 64
python research/verify-iris.py "$root/final/iris/data/0056.exr" --previews "$root/final/iris/data"
python showcase/vfx/iris.py "$root/final/iris" --samples 64

for title in Lift Iris Sounding; do
  shot=$(printf '%s' "$title" | tr '[:upper:]' '[:lower:]')
  python showcase/vfx/finish.py "$root/final/$shot" "$dest/$title.mp4" --sheets "$root/final-review"
done
```

`finish.py` checks the input sequence, dimensions, frame count, duration, frame rate and every presentation timestamp. Both the individual movies and the synchronized previews are checked for BT.709 primaries, sRGB transfer, a BT.709 matrix and limited video range. H.264 uses 4:2:0 sampling for viewing. Use the original PNGs for edge measurements and the EXR for light arithmetic. The offline screen key’s two embedded samples come from the half-size frame 120 `screen` and `empty` passes. You can replace them with local images.

## Test another renderer

[relight.tsx](relight.tsx) uses the kit’s transparent background and optional shadow maps. It imports the GLB without the original Cycles lighting rig and evaluates the animation at absolute time. The Remotion public directory must contain `Iris.glb`. On GPU hosts adjust the graphics backend. On systems with a browser managed by Remotion, omit the explicit browser path.

```sh
(
  cd showcase
  for f in 56 106; do
    npx remotion still vfx/relight.tsx IrisRelit "out/vfx/relit-$f.png" \
      --frame="$f" --public-dir=out/vfx/model --scale=0.5 --gl=swangle \
      --browser-executable=/usr/bin/chromium --timeout=170000
  done
  npx remotion still vfx/relight.tsx IrisRelit out/vfx/without-shadow.png \
    --frame=56 --props='{"shadows":false}' --public-dir=out/vfx/model \
    --scale=0.5 --gl=swangle --browser-executable=/usr/bin/chromium --timeout=170000
  for map in key-small key-broad studio; do
    npx remotion still vfx/relight.tsx IrisRelit "out/vfx/ibl-$map.png" \
      --frame=56 --props="{\"lighting\":\"$map\",\"shadows\":false}" --public-dir=out/vfx/model \
      --scale=0.5 --gl=swangle --browser-executable=/usr/bin/chromium --timeout=170000
  done
)
```

Compare the paired alphas at frame 56, specifically where the shadow extends beyond the object. Verify the camera silhouette stays opaque and all four corners remain transparent. The separate import check uses a different camera and rig from the Cycles render.

The last three renders use the 2:1 HDR maps made by [lighting.mjs](lighting.mjs). They use the same model at frame 56 without the direct light and catcher shadow. Inspect [the front element](../../assets/vfx/iris-reflections.png). These original portable environments approximate the directions at one point in the set. They freeze the moving strip at frame 56 and omit the cyclorama. The GLB render checks need Three.js r172 as pinned in this workspace. The readback uses FFmpeg with the Radiance HDR decoder.

## Measure and package

```sh
node research/check-chroma.mjs "$root/final/lift"
python research/check-layers.py "$root/final/lift" "$root/lift.jsonl"
python research/check-layers.py "$root/final/sounding" "$root/sounding.jsonl"
python research/check-composite.py "$root/final"
python research/check-light.py "$root/final/iris"
python research/check-illumination.py "$root/model" --stills "$root"
python showcase/vfx/proof.py "$dest" --gallery "$dest/gallery.mp4"
python showcase/vfx/check-browser.py --viewer "$dest/Proof.html"
python showcase/vfx/pack.py "$dest" --viewer
python showcase/vfx/pack.py "$dest" --viewer --motion
```

- `Proof.html` is a self-contained viewer. Its three panels share one synchronized, 1620 × 540 H.264 stream, also exported as `Three-studies.mp4`. A key frame at least every 12 frames keeps the timeline responsive when stepping backward or jumping between frames. Covers use frames 120, 56 and 87. Source, Pass and Result use 120, 56 and 45 so the whale overlaps the foreground. Each slider uses matching 1080-square PNGs. The fonts are embedded with their licenses.
- The optional `--gallery` argument creates a lighter 1080 × 360 movie. Both movie sizes keep all 240 frames and give each shot the same space.
- Select **Compare layers** and use the menu for four comparisons per shot. The last pair opens enlarged. In Lift, inspect the gaps between the wires after chroma subsampling. In Iris, compare the EXR depth and normals. In Sounding, inspect single and double occlusion on the same antialiased edge. These views are built from lossless frames using the engine, FFmpeg and the EXR previews above. The viewer builder writes its diagnostic PNGs under `$root/diagnostics`.
- Render the lighting stills above and run `proof.py` before `pack.py`. `Study-kit.zip` contains the three movies, inspection layers, AE scripts, source model, HDR maps, skill, offline keyer and independent checks. `Motion-layers.zip` contains the same files plus nine moving PNG sequences and the Iris EXR at 56. Use `--viewer` to include the synchronized offline player and `--guide path/to/guide.pdf` for an illustrated guide. [Read the AE instructions](ae/README.md).
- The viewer, capture, archive and diagnostic scripts are independent of `npm test`. They need the render outputs. The standard suite runs the frame math, bundle parity, package, MCP and JSX wiring tests without a Cycles render.

### README preview

The [animated preview](../../assets/vfx/three-studies.webp) samples the synchronized movie at 20 fps. Use the lossless source frames for measurements. To recreate the 900 × 300 preview with FFmpeg and libwebp, run the following command in the same shell.

```sh
ffmpeg -i "$dest/Three-studies.mp4" \
  -vf "fps=20,scale=900:-2:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt601,format=yuv420p" \
  -c:v libwebp_anim -quality 82 -compression_level 4 -loop 0 "$dest/three-studies.webp"
```
