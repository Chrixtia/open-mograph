# README motion samples

The [hero composition](./src/banner/ReadmeBanner.tsx) uses a 60 fps master. Follow the [banner export instructions](./src/banner/references/SOURCES.md) to regenerate its 25 fps GIF.

## Gallery

The [gallery entry](./src/gallery/index.tsx) registers a four-panel proof and four 720×720 sequences. Each sequence includes 96 playback frames at 24 fps and one additional endpoint for seam comparison. The GIF export discards the endpoint. The botanical illustrations and the 30-tooth escapement are procedural. The hourly departures are illustrative.

After installing the workspace dependencies, run from the repository root. The browser executable flag is optional on machines with a Remotion browser installed.

```sh
(cd showcase && npx remotion still src/gallery/index.tsx Proof out/proof.png --frame=48 --gl=swangle)
bash showcase/scripts/gallery.sh --browser-executable=/usr/bin/chromium
```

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
