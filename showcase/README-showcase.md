# README product showcase

Original editorial composition: 15 seconds, 1280×720, 60 fps. Silent GIF delivery at 800×450, 20 fps. Ivory, ink and vermilion; bundled Inter, Instrument Serif and JetBrains Mono.

Sequence: brand (0–3s), installation (3–6s), original typography/product/chart demonstrations (6–11s), five-skill catalog and brand return (11–15s). Chart values are illustrative, not benchmarks. Product copy and installation command are grounded in the repository README and skill catalog. No external imagery is used.

From `showcase/`:

```sh
npx remotion render src/index.ts ReadmeShowcase out/readme-showcase.mp4 --browser-executable=/usr/bin/chromium --gl=swangle --concurrency=2 --codec=h264
```

From the repository root:

```sh
node packages/cli/dist/cli.js gif showcase/out/readme-showcase.mp4 assets/open-mograph-readme-showcase.gif --width 800 --fps 20 --max-mb 8
```

The browser path is environment-specific. The original CommercialAd composition remains separately available.
