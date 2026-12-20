# README motion samples

The [hero composition](./src/banner/ReadmeBanner.tsx) uses a 60 fps master. Follow the [banner export instructions](./src/banner/references/SOURCES.md) to regenerate its 25 fps GIF.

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

`Proof` shows all four animations together. `Gallery` renders the 720×720 master at 60 fps. The script uses `Gif` to sample the same timeline at 25 fps for an exact 40 ms per frame. It checks each loop against an extra endpoint, excludes that frame from playback and writes 150 frames per GIF to [assets/samples](../assets/samples). To repeat just the encoding step, run `GALLERY_FRAMES=out/gallery bash showcase/scripts/gallery.sh`.

## Earlier product film

Original editorial composition: 15 seconds, 1280×720, 60 fps. Silent GIF delivery at 800×450, 20 fps. Ivory, ink and vermilion; bundled Inter, Instrument Serif and JetBrains Mono.

Sequence: brand (0–3s), installation (3–6s), original typography/product/chart demonstrations (6–11s), five-skill catalog and brand return (11–15s). Chart values are illustrative, not benchmarks. Product copy and installation command are grounded in the repository README and skill catalog. No external imagery is used.

From `showcase/`:

```sh
npx remotion render src/index.ts ReadmeShowcase out/readme-showcase.mp4 --browser-executable=/usr/bin/chromium --gl=swangle --concurrency=2 --codec=h264
```

From the repository root:

```sh
node packages/cli/dist/cli.js gif showcase/out/readme-showcase.mp4 showcase/out/readme-showcase.gif --width 800 --fps 20 --max-mb 8
```

The browser path is environment-specific. The original CommercialAd composition remains separately available.
