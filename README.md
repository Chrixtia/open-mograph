<h1 align="center">
  <img src="./assets/open-mograph-banner.svg" alt="Open Mograph" width="100%" />
</h1>

<p align="center">
  <strong>Open Mograph</strong> pairs an open-source motion graphics engine with six agent skills. Turn a brief into a storyboard, then animate it with Remotion, Three.js, or HTML Canvas.
</p>

<p align="center">
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.8%2B-3178C6?style=for-the-badge&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 5.8+" /></a>
  <a href="https://www.remotion.dev/"><img src="https://img.shields.io/badge/Remotion-4.0%2B-000000?style=for-the-badge" alt="Remotion 4.0+" /></a>
  <a href="./packages/mcp"><img src="https://img.shields.io/badge/MCP-stdio%20%2B%20HTTP-16A34A?style=for-the-badge" alt="MCP stdio + HTTP" /></a>
</p>

## Showcase

Each six-second GIF loops through three scenes. Select a style to see its Remotion source.

<p align="center">
  <a href="./showcase/src/gallery/Coast.tsx"><img src="./assets/samples/01-pixel-art.gif" alt="A striped lighthouse overlooks a bright sea, a sunset and a moonlit coast swept by its beam" width="49%" /></a>
  <a href="./showcase/src/gallery/Twist.tsx"><img src="./assets/samples/02-3d.gif" alt="Blue plates unwind from a twisted ring into a helix and form a ribbed sphere" width="49%" /></a>
</p>

**[Pixel art](./showcase/src/gallery/Coast.tsx)** — Daylight → Sunset → Night beacon<br />
**[3D animation](./showcase/src/gallery/Twist.tsx)** — Twisted ring → Helix → Sphere

<p align="center">
  <a href="./showcase/src/gallery/Glass.tsx"><img src="./assets/samples/03-glassmorphism.gif" alt="A frosted play button stretches into a waveform and folds into a sleeve with a spinning record" width="49%" /></a>
  <a href="./showcase/src/gallery/Ios.tsx"><img src="./assets/samples/04-ios.gif" alt="A Lock Screen notification opens a Messages conversation and the attached sunset photo fills the screen" width="49%" /></a>
</p>

**[Glassmorphism](./showcase/src/gallery/Glass.tsx)** — Play button → Waveform → Record sleeve<br />
**[iOS Messages](./showcase/src/gallery/Ios.tsx)** — Lock Screen → Messages → Photo viewer

[Render the four GIFs](./showcase/README-showcase.md#showcase) · [View the 12-scene storyboard](./showcase/src/gallery/storyboard.json) · [Browse the motion references](./skills/open-mograph/references/second-brain/README.md)

## Fast morphs and tactile sound

[Read the direction guide](./skills/open-mograph/references/premium-morph.md). With workspace dependencies installed, create an editable example.

```sh
npm run build
npm run sync
node packages/cli/dist/cli.js init spot --template premium-morph
cd spot
npm install
npm run render
npm run qa
```

Choose `commercial` for the speaker reveal or `shorts` for kinetic type. The storyboard drives the picture and sound. Edit the keys, then regenerate both with `npm run render`. Use `motion.sound` set to `accents` with music or `off` for a silent edit.

## What is Open Mograph?

Open Mograph is a motion graphics toolkit for creating product launches, UI animations, data visualizations, kinetic typography, and social video with code.

It gives an AI agent a structured workflow for:

1. Turning a rough brief into a working prompt, a visual idea and a sound plan.
2. Planning references and a storyboard.
3. Authoring continuous motion with reusable physics.
4. Rendering through Remotion or HTML Canvas.
5. Checking timing, readability, continuity, and visual defects.

The default canvas is `1080×1080` at 60 fps. Templates can use other formats such as `16:9` launch videos or `9:16` Shorts and Reels.

Browse the [motion reference catalog](./CATALOG.md) or [search by style and technique](./skills/open-mograph/references/second-brain/README.md).

## Try a brief

Start with [creative direction](./skills/open-mograph/references/creative-direction.md). The agent preserves exact copy, facts, brand choices and exclusions, then turns vague words into an action and a payoff. It compares different ways to stage and score that action before picking a template. Missing facts or conflicting requirements get a focused question.

```sh
node skills/open-mograph/scripts/brief.mjs 'A restrained 12s launch Reel for our CLI at 30fps, no audio, plus the editable project'
node skills/open-mograph/scripts/lookup.mjs 06,07 cursor progress
```

These offline helpers propose technical settings and retrieve cited motion cues. Review [how the skill interprets a request](./skills/open-mograph/references/intent.md) before using the proposed storyboard fields. The helpers need only Node 22+ and read no video.

On new work, run `open-mograph validate-storyboard storyboard.json --require-direction`. Add `--compare-with previous.json` to flag repeated choices for review. Existing boards still validate without a direction. See the [planning trials, two illustrated studies and reproducible sound checks](./research/mograph/direction/README.md).

Run `npm run eval:brief` for 64 prompt-to-spec regression cases. The [evaluation guide](./research/mograph/eval/README.md) explains the scoring rubric, the original template comparison and how to add a case.

## Why use it?

- **Motion physics:** C¹ through-velocity splines, analytical springs, anticipation curves, morphing containers, and locked optical zoom.
- **Professional direction:** reusable style blueprints, reference-first planning, typography rules, camera guidance, and anti-slop art direction.
- **AI-native workflows:** six installable Agent Skills, an MCP server, prompt packs, and synchronized instructions for major coding agents.
- **Audio tools** include seeded paper, wood and water Foley, frame-based cue sheets and 48 kHz stereo synthesis for video and Canvas.
- **Flexible output:** Remotion video, optional Three.js scenes, single-file HTML Canvas, MP4, GIF, and WebM workflows.
- **Quality gates:** Storyboard validation, viewport checks, preflight stills, render QA, benchmark scoring, and adapter drift checks.

## Install the skills

Install all six skills for Claude Code, Codex, Cursor, Gemini CLI, Windsurf, OpenCode, or another compatible agent:

```bash
npx skills add Chrixtia/open-mograph
```

For a portable install, run `npm ci`, `npm run build` and `npm run sync`. This builds `dist/open-mograph.skill` locally with the text index and CLI. Git tracks its SHA-256 digest so a clean checkout can verify the build without storing the archive. Run `npm run sync:check` to check the digest and any local package.

The repository also includes synchronized instruction files:

- [`AGENTS.md`](./AGENTS.md)
- [`CLAUDE.md`](./CLAUDE.md)
- [`GEMINI.md`](./GEMINI.md)
- [`.github/copilot-instructions.md`](./.github/copilot-instructions.md)

## The six skills

| Skill | Best for |
| --- | --- |
| [`open-mograph`](./skills/open-mograph/SKILL.md) | Motion physics, 3D camera work, storyboards, SFX, rendering, and QA |
| [`open-mograph-production-team`](./skills/open-mograph-production-team/SKILL.md) | Studio team workflow: producer, director, storyboard, motion, 3D, sound, editor, and QA gates |
| [`open-mograph-repo-launch`](./skills/open-mograph-repo-launch/SKILL.md) | GitHub, SaaS, CLI, and open-source product launch videos |
| [`open-mograph-shorts`](./skills/open-mograph-shorts/SKILL.md) | YouTube Shorts, Reels, TikTok, and other vertical videos |
| [`open-mograph-dataviz`](./skills/open-mograph-dataviz/SKILL.md) | Animated charts, counters, maps, and data-driven explainers |
| [`open-mograph-web-canvas`](./skills/open-mograph-web-canvas/SKILL.md) | Zero-install HTML Canvas and WebAudio projects for chat-only agents |

## Quick start

Install dependencies and scaffold a Remotion project:

```bash
npm install
npx open-mograph init my-edit --template commercial
```

Validate the storyboard, render a video, and run the quality audit:

```bash
npx open-mograph validate-storyboard my-edit/storyboard.json
npx open-mograph render my-edit/src/index.ts MainComp my-edit/out/final.mp4 --gl=auto --chunks=auto
npx open-mograph benchmark my-edit/out/final.mp4 --strict
```

Generate procedural audio and a preflight still grid when needed:

```bash
npx open-mograph sfx my-edit/sfx-cues.json my-edit/out/sfx.wav
npx open-mograph preflight my-edit/src/index.ts MainComp my-edit/storyboard.json
```

## MCP server

Open Mograph includes an MCP server for AI clients. It exposes style blueprints, storyboard validation, viewport verification, project scaffolding, audio analysis, SFX generation, preflight rendering, video rendering, QA, and GIF export.

```bash
# stdio
npx @open-mograph/mcp

# Streamable HTTP
npx @open-mograph/mcp --http --port 3333 --token YOUR_SECRET
```

## Style blueprints

The included blueprints cover common motion design formats:

1. [OS and Bento UI](./skills/open-mograph/references/styles/01-os-bento-ui.md)
2. [Kinetic typography](./skills/open-mograph/references/styles/02-kinetic-type-lyric.md)
3. [3D commercial product launch](./skills/open-mograph/references/styles/03-3d-commercial-product.md)
4. [Swiss and neo-brutalist graphic grids](./skills/open-mograph/references/styles/04-swiss-brutalist-grid.md)
5. [Data visualization and editorial maps](./skills/open-mograph/references/styles/05-data-viz-vox-maps.md)
6. [SaaS and open-source repo launches](./skills/open-mograph/references/styles/06-saas-repo-launch.md)
7. [Vertical Shorts and Reels](./skills/open-mograph/references/styles/07-vertical-shorts-reels.md)
8. [Editorial collage and halation](./skills/open-mograph/references/styles/08-editorial-collage-halation.md)
9. [Lyric UI edits](./skills/open-mograph/references/styles/09-ae-lyric-ui-edit.md)
10. [Logo animation](./skills/open-mograph/references/styles/10-logo-animation.md)
11. [Seamless loops](./skills/open-mograph/references/styles/11-loop-gif-mograph.md)
12. [Anime music video edits](./skills/open-mograph/references/styles/12-anime-amv-edit.md)
13. [Sports broadcast packages](./skills/open-mograph/references/styles/13-sports-broadcast-package.md)
14. [Isometric explainers](./skills/open-mograph/references/styles/14-explainer-isometric.md)

## Packages and runtimes

- [`@open-mograph/engine`](./packages/engine): motion math, storyboard validation, viewport checks, typography helpers, and SFX synthesis.
- [`@open-mograph/cli`](./packages/cli): scaffolding, audio, rendering, QA, benchmarking, GIF export, and video inspection.
- [`@open-mograph/mcp`](./packages/mcp): MCP resources and tools for AI clients.
- [`@open-mograph/html-runtime`](./packages/html-runtime): zero-install browser runtime for single-file Canvas projects.
- [`skills/open-mograph/scripts`](./skills/open-mograph/scripts): Python fallback CLI for lightweight environments.

## Quality checks

The CI workflow runs TypeScript builds, workspace tests, showcase type checks, adapter synchronization, storyboard validation, Agent Skills discovery checks, prompt-pack limits, and Python fallback compilation.

The showcase includes a measured Pure-2D motion benchmark with a `98 / 100` quality score and zero reported dead stops, black flashes, or edge bleeds. See the [CI workflow](./.github/workflows/ci.yml) and project tests for reproducible checks.

## Local development

```bash
npm install
npm run build
npm test
npm --workspace=showcase run typecheck
npm run sync:check
```

See [`showcase/README-showcase.md`](./showcase/README-showcase.md) for the GIF timing notes and Remotion render commands.

## Contact & Developer

<div align="center">

[![GitHub](https://img.shields.io/badge/GitHub-Chrixtia-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Chrixtia)
&nbsp;
[![Discord](https://img.shields.io/badge/Discord-Connect-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/users/1443584667235389623)
&nbsp;
[![Email](https://img.shields.io/badge/Email-Contact_Me-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:christian.pangan.viente@gmail.com)

</div>

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
