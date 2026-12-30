<h1 align="center">
  <img src="./assets/open-mograph-banner.svg" alt="Open Mograph" width="100%" />
</h1>

<!-- Add future index badges inside this centered paragraph so they wrap together. -->
<p align="center">
  <a href="https://www.tensorblock.co/mcp/servers/github-chrixtia-open-mograph-52a45b8e"><img src="https://mcp-index.tensorblock.co/v1/servers/github-chrixtia-open-mograph-52a45b8e/badge.svg" alt="Indexed on TensorBlock MCP Index" /></a>
  <a href="https://github.com/Sagargupta16/awesome-mcp-servers"><img src="https://sagargupta.online/awesome-mcp-servers/badge.svg" alt="Listed in Awesome MCP Servers" /></a>
  <a href="https://github.com/michielhdoteth/awesome-ai-agent-tools"><img src="https://img.shields.io/badge/Listed_in-Awesome_AI_Agent_Tools-blue" alt="Listed in Awesome AI Agent Tools" /></a>
</p>

<p align="center">
  <strong>From brief to editable motion graphics</strong><br />
  20 linked skills for After Effects, Remotion, Three.js and HTML Canvas.
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick&nbsp;start</strong></a> ·
  <a href="#skills">Skills</a> ·
  <a href="#releases">Releases</a> ·
  <a href="#showcase">Showcase</a> ·
  <a href="#research">Research</a> ·
  <a href="#after-effects">After&nbsp;Effects</a> ·
  <a href="./ROADMAP.md">Roadmap</a> ·
  <a href="#local-development">Development</a>
</p>

## Quick start

Open Mograph gives each production task its own skill. Start with [brief](./skills/brief/SKILL.md) for a new video or [inspect](./skills/inspect/SKILL.md) for an existing After Effects file. Your agent follows the links between skills in the same conversation.

Install all 20 skills together in Codex, Claude Code, Cursor or another compatible agent. The folders share tools and references, so keep them side by side.

```sh
npx skills add Chrixtia/open-mograph --skill '*'
```

Working from a local checkout? Run `npx skills add . --skill '*'` from the repository root. For a version tied to a specific commit, use the [release ZIP](#releases).

**Try a new video**

> Use brief to plan a silent 12-second Reel of our CLI turning photos into a contact sheet. Keep one photo in view as the grid forms. End on “Ready to review”.

At 60 fps the Reel runs for 720 frames. Approve the storyboard and stills, then watch the half-size draft at full speed before the final render.

**Try an existing project**

> Use inspect on the attached AEP. Find the Headline layer, report its current text and tell me whether it can be edited. Leave the project unchanged.

An inspection ends with the report. If you request a change, the agent passes the observed values to [edit](./skills/edit/SKILL.md) and checks the new copy with [verify](./skills/verify/SKILL.md).

[Browse all skills](#skills) · [Build a project locally](#local-development) · [Connect an MCP client](#mcp-server) · [Choose a style](#style-blueprints)

<details>
<summary><strong>Try the brief offline with Node.js 22+</strong></summary>

From the repository root, try the same brief without installing dependencies. The first script proposes settings. The second finds up to three cited examples of cursor and progress animations.

```sh
tools=skills/reference/scripts
node "$tools/brief.mjs" <<'BRIEF'
Make a silent 12-second Reel
of our CLI turning photos into
a contact sheet. Keep one photo
in view as the grid forms.
End on “Ready to review”.
BRIEF
node "$tools/lookup.mjs" \
  06,07 cursor progress
```

Read [how the brief is interpreted](./skills/reference/references/intent.md) and [how to choose the picture and sound](./skills/reference/references/creative-direction.md). Both scripts return text.

</details>

## Showcase

### VFX and CGI

[![A balloon rises over a misty valley, light moves across a camera lens and a whale breaches in a moonlit print.](./assets/vfx/three-studies.webp)](./showcase/vfx/README.md)

Three original shots, each compared with a variation of the same scene.

**4 seconds** · **1080 × 1080** · **60 fps** · Silent · Preview at 20 fps

| Shot | What to look for |
| --- | --- |
| [**Lift**](./showcase/vfx/lift.js) | Follow the wires against sky and rock. An aligned [empty screen](./research/vfx-cgi.md#moving-screen-test-in-lift) cut mean opacity error at partial edges from **5.71 to 2.78 percentage points**. |
| [**Iris**](./showcase/vfx/iris.py) | Look under the lens. At fixed power, a [broader light](./research/vfx-cgi.md#2-the-studio-light-floor-and-materials-in-iris) widened the median shadow edge on the floor from **2.78 to 21.69 pixels**. |
| [**Sounding**](./showcase/vfx/sounding.js) | Trace the crest over the whale. Applying the [wave matte twice](./research/vfx-cgi.md#3-traveling-matte-in-sounding) would reduce the whale’s contribution by **14.06 percentage points** on average at partial overlaps. |

[Compare the original layers](./skills/reference/assets/vfx-studies.jpg) · [Rebuild the shots](./showcase/vfx/README.md) · [Read the measurements](./research/vfx-cgi.md)

### Four motion loops

Select a preview to open its Remotion source. Each loop moves through three scenes in six seconds.

<p align="center">
  <a href="./showcase/src/gallery/Coast.tsx"><img src="./assets/samples/01-pixel-art.gif" alt="Pixel art of a lighthouse from daylight to sunset and a night beacon" width="24%" /></a>
  <a href="./showcase/src/gallery/Twist.tsx"><img src="./assets/samples/02-3d.gif" alt="Blue 3D plates unfold from a twisted ring into a helix and a ribbed sphere" width="24%" /></a>
  <a href="./showcase/src/gallery/Glass.tsx"><img src="./assets/samples/03-glassmorphism.gif" alt="A glass play button stretches into a waveform and folds into a record sleeve" width="24%" /></a>
  <a href="./showcase/src/gallery/Ios.tsx"><img src="./assets/samples/04-ios.gif" alt="An iOS notification opens Messages and a sunset photo fills the screen" width="24%" /></a>
</p>

<p align="center">
  <strong><a href="./showcase/src/gallery/Coast.tsx">Pixel coast</a></strong> ·
  <strong><a href="./showcase/src/gallery/Twist.tsx">3D helix</a></strong> ·
  <strong><a href="./showcase/src/gallery/Glass.tsx">Glass player</a></strong> ·
  <strong><a href="./showcase/src/gallery/Ios.tsx">iOS Messages</a></strong>
</p>

[Render the loops](./showcase/README-showcase.md#showcase) · [See the storyboard](./showcase/src/gallery/storyboard.json) · [Explore earlier SVG studies](./showcase/README-showcase.md#earlier-svg-studies)

### Three short films from open briefs

How much can timing change a shot? [Try the blind comparison](./showcase/src/studies/README.md#reproduce-the-review) before opening the previews. Each pair uses the same artwork, key poses and edit points. Only the speed between poses changes.

<details>
<summary><strong>Watch Nightjar, Freshwater and Cadence</strong> · silent previews</summary>

<p align="center">
  <a href="./showcase/src/studies/Nightjar.ts"><img src="./assets/studies/Nightjar.webp" width="32%" alt="Nightjar crosses a mountain viaduct between dusk and dawn" /></a>
  <a href="./showcase/src/studies/Freshwater.ts"><img src="./assets/studies/Freshwater.webp" width="32%" alt="Freshwater highlights one of forty equal drops" /></a>
  <a href="./showcase/src/studies/Cadence.tsx"><img src="./assets/studies/Cadence.webp" width="32%" alt="A four-pad drum machine lights up in time with its score" /></a>
</p>

The [three briefs](./showcase/src/studies/briefs.json) set the subject and an eight-second duration. The [production notes](./showcase/src/studies/README.md) cover the camera, original stereo scores, reading time and a failed hold check in *Freshwater*. *Cadence* includes rhythmic lights.

</details>

## Research

The [research index](./research/README.md) links each question to its method, source material and limits. These findings describe the samples tested.

| Study | Finding |
| --- | --- |
| [Reference catalog](./CATALOG.md) | The **660 entries** include 374 video placements. Four duplicate pairs leave 370 distinct video files by content. |
| [Brief evaluation](./research/mograph/eval/README.md) | On 37 clear test briefs the parser matched **148 of 148** scored fields. Another 27 cases test when to ask a question. |
| [Creative direction](./research/mograph/direction/README.md) | In a trial with two briefs, the same font pairing appeared in **10 of 10** original plans and **0 of 10** plans after revision. |
| [Local contrast](./research/README.md#contact-sheet-study) | Across 408 contact sheets, **1,156 of 2,013** low-contrast cells had a high-contrast region. The audit now checks smaller areas. |
| [Motion and audio](./research/README.md#motion-and-audio-study) | Of 29 clips, 27 yielded 351 motion bursts with a median duration of **375 ms**. Audio matches were close to the time-shifted control. |
| [AE lyric edits](./skills/reference/references/reference-ae-edit-grammar.md) | In five square edits, transitions took **200–400 ms** as each lyric moved into an app that illustrated it. |
| [Timing review](./showcase/src/studies/README.md#playback-record) | In *Cadence*, all **six** sampled pad lights peaked in the same frames as their audio attacks. |
| [VFX and CGI](./research/vfx-cgi.md) | The [three shots](#vfx-and-cgi) test a clean plate, light size and a moving matte. A [photographed subject](./research/vfx-cgi.md#external-check-on-a-photographed-subject) tests the key against a published matte. |

[Search the motion library](./skills/reference/references/second-brain/README.md) · [Read the motion guide](./skills/reference/references/motion-direction.md) · [Reproduce the checks](./research/README.md#run-the-checks)

## How the AI workflow works

Each [handoff](./skills/reference/references/handoff.md) carries the project revision, input files, approved decisions, test results and any outstanding approval. Start at a later stage if you already have its inputs.

| Request | Typical path |
| --- | --- |
| Silent Remotion video | brief → reference → storyboard → stills → animate → draft → review → render → verify |
| Single-file browser animation | brief → reference → storyboard → stills → canvas → draft → review → verify |
| Change a title in an existing AEP | inspect → edit → verify |
| Apply a compatible FFX preset | inspect → preset → verify |

![AI workflow: interpret the brief, resolve blockers, research and storyboard, review stills, author motion, review the draft, then render and deliver. Failed reviews return to the relevant work.](./assets/ai-workflow.webp)

For new creative work, [stills](./skills/stills/SKILL.md) and [review](./skills/review/SKILL.md) are approval points. A rejected draft goes back to the skill responsible for the fix. After three unsuccessful rounds, stop and report the remaining issues. For a targeted file edit, preserve the source and check the requested change against the original snapshot.

See the [designer workflow](./skills/reference/references/designer-workflow.md) for routing and the [capability matrix](./skills/reference/references/capability-matrix.md) for supported operations.

## After Effects

| Job | Skill | What to check |
| --- | --- | --- |
| Inventory a project or preset | [inspect](./skills/inspect/SKILL.md) | Record source identity, layers, current values and missing dependencies. |
| Change a project copy | [edit](./skills/edit/SKILL.md) | Confirm the target, compare reopened values and preserve unrelated layers. |
| Apply an animation preset | [preset](./skills/preset/SKILL.md) | Check compatibility, target selection, effect order and key times. |
| Create a new editable project | [export](./skills/export/SKILL.md) | Provide explicit `aeLayers` and check the exported layers against the approved board. |

**Verification limits.** Offline tools can check project structure and exact binary round trips for supported inputs. Adobe playback, rendering and plug-in behavior require a compatible desktop installation. See the [file support research](./roadmap/file-support.md) and [desktop test plan](./roadmap/01-host.md) for outstanding checks.

The [compositing guide](./skills/reference/references/vfx-cgi.md) covers Keylight, spill removal, tracking, light matching, shadows, color management and render passes.

- **Pull a key.** Save [Screen Key](./skills/reference/scripts/screen-key.html) locally and open it in a browser. Toggle the clean plate, inspect the wires and export the matte or transparent cutout.
- **Light a model.** Edit the [studio light layout](./skills/reference/scripts/studio-lights.json) and generate an HDR panorama for an Advanced 3D environment light.
- **Inspect a composition.** Run [inspect-shot.jsx](./skills/reference/scripts/inspect-shot.jsx) through **File → Scripts → Run Script File** for a read-only report on the camera, layers, effects and mattes.

The shots were rendered in Canvas and Blender Cycles, with a separate Three.js lighting test. The study scripts passed tests with simulated After Effects objects. They still need verification in After Effects.

<details>
<summary><strong>Try the keyer, light map and editable AE project bridge</strong></summary>

From the repository root after the [local build](#local-development), run these shell commands with the bundled samples. Use a fresh output directory for the key.

```sh
cli=packages/cli/dist/cli.js
skill=skills/reference
tools=$skill/scripts
out=showcase/out

node "$cli" key \
  assets/vfx/lift-screen.png \
  "$out/balloon" --screen 1ad61a \
  --clean assets/vfx/lift-empty.png \
  --balance 0.32 \
  --black 0.009 --white 0.978

node "$tools/light-map.mjs" \
  "$tools/studio-lights.json" \
  "$out/studio.hdr"

node "$cli" export-ae \
  "$skill/references/ae-demo.json" \
  --out "$out/Orbit.jsx"
```

In `showcase/out`, inspect the `balloon/cutout` and `balloon/matte` PNGs, import `studio.hdr` as an environment light or open `Orbit.report.json` to check the export before running the JSX.

The [Orbit example](./skills/reference/references/ae-demo.json) specifies editable text and shapes in `aeLayers`. The [JSX exporter](./skills/reference/references/export-ae.md) supports text, rectangles, ellipses and local stills. Camera rigs, renderer effects and audio stay in the original project.

**Existing project in After Effects 22.0 or later**

1. From the built repository root, run `node packages/cli/dist/cli.js import-ae --out inspect.jsx`.
2. Run the inspector inside AE with the saved project open. Save the snapshot as `snapshot.json` and add the intended edits using the [bridge guide](./skills/reference/references/export-ae.md).
3. Run `node packages/cli/dist/cli.js apply-ae snapshot.json --out edit.jsx`. Review the script, run it in AE and reopen the new copy to verify the change.

**Offline binary workflows**

The optional [Python backend](./skills/reference/references/native-aep.md) uses [py-aep](https://github.com/forticheprod/py-aep) for supported creation, inspection and edits. Require an exact-byte round trip before editing an existing project. The [transaction guide](./skills/reference/references/aep-transactions.md) covers structural changes, keyframes, expression storage and exact undo. The [preset guide](./skills/reference/references/aep-presets.md) explains which effect-only FFX files can be applied directly and when to use AE.

To assemble the three VFX studies from rendered layers, follow the [study kit instructions](./showcase/vfx/ae/README.md).

</details>

## Skills

Each name below opens the skill's instructions, required inputs and next step. Use the [workflow examples](#how-the-ai-workflow-works) to pick a starting point.

| Skill | Job |
| --- | --- |
| [brief](./skills/brief/SKILL.md) | Turn a new motion request into a production brief with explicit constraints. |
| [reference](./skills/reference/SKILL.md) | Find and document visual references for a motion brief. |
| [launch](./skills/launch/SKILL.md) | Ground a software launch demonstration in observable product behavior. |
| [chart](./skills/chart/SKILL.md) | Design an accurate animated comparison from supplied data. |
| [vertical](./skills/vertical/SKILL.md) | Plan the safe framing of a vertical video. |
| [storyboard](./skills/storyboard/SKILL.md) | Write a timed storyboard from an approved brief and documented references. |
| [crew](./skills/crew/SKILL.md) | Assign production responsibilities for the scenes in a storyboard. |
| [stills](./skills/stills/SKILL.md) | Prepare the still frames needed for the first approval gate. |
| [animate](./skills/animate/SKILL.md) | Author a Remotion or Three.js motion track from approved stills. |
| [composite](./skills/composite/SKILL.md) | Integrate a foreground element into a supplied plate. |
| [canvas](./skills/canvas/SKILL.md) | Implement a Single-HTML Canvas animation from an approved board. |
| [sound](./skills/sound/SKILL.md) | Prepare a synchronized sound effects track for an approved picture. |
| [draft](./skills/draft/SKILL.md) | Produce a review copy at the approved frame rate. |
| [review](./skills/review/SKILL.md) | Review a complete motion draft for the second approval gate. |
| [render](./skills/render/SKILL.md) | Render the approved video master once at its locked settings. |
| [inspect](./skills/inspect/SKILL.md) | Inspect an existing After Effects file without writing to it. |
| [edit](./skills/edit/SKILL.md) | Apply a targeted change to a copy of an existing After Effects project. |
| [preset](./skills/preset/SKILL.md) | Apply a verified animation preset to a specific AE layer. |
| [export](./skills/export/SKILL.md) | Create a new editable After Effects project from explicit layer data. |
| [verify](./skills/verify/SKILL.md) | Verify a delivered artifact against its approved requirements. |

### Releases

The [release workflow](./.github/workflows/ci.yml) runs on every push to `main`, including merge, squash and rebase updates. After Linux, Windows and macOS checks pass, it creates a GitHub Release tagged `skills-<full commit SHA>`. Pull requests run checks only. The workflow publishes a ZIP and checksum to GitHub Releases and leaves npm versions unchanged.

Download `open-mograph.zip` and `open-mograph.zip.sha256` from the **same [release](https://github.com/Chrixtia/open-mograph/releases)**. In the download directory, verify the checksum before extracting into a fresh folder.

```sh
sha256sum -c open-mograph.zip.sha256  # macOS: shasum -a 256 -c open-mograph.zip.sha256
unzip open-mograph.zip -d open-mograph-skills
npx skills add ./open-mograph-skills --skill '*'
```

The ZIP includes a portable CLI. With Node.js 22 or later, run `node open-mograph-skills/reference/scripts/open-mograph.mjs init my-edit --template blank` from the download directory to create a project.

**Upgrading from the six-skill layout?** Check for name collisions before installing. Confirm the new skills are visible before removing the old `open-mograph` and `open-mograph-*` entries. Update scripts that use `skills/open-mograph/scripts` to use `skills/reference/scripts` in a checkout or `reference/scripts` in the extracted package.

### Style blueprints

Choose one of 14 guides for the action you want to show. Add a second when the format calls for it.

- **Interfaces and products** · [App UI](./skills/reference/references/styles/01-os-bento-ui.md) · [3D products](./skills/reference/references/styles/03-3d-commercial-product.md) · [Software launches](./skills/reference/references/styles/06-saas-repo-launch.md)
- **Type and identity** · [Kinetic type](./skills/reference/references/styles/02-kinetic-type-lyric.md) · [Swiss grids](./skills/reference/references/styles/04-swiss-brutalist-grid.md) · [Lyric UI](./skills/reference/references/styles/09-ae-lyric-ui-edit.md) · [Logos](./skills/reference/references/styles/10-logo-animation.md)
- **Explanations** · [Charts and maps](./skills/reference/references/styles/05-data-viz-vox-maps.md) · [Editorial collage](./skills/reference/references/styles/08-editorial-collage-halation.md) · [Isometric scenes](./skills/reference/references/styles/14-explainer-isometric.md)
- **Formats and edits** · [Vertical video](./skills/reference/references/styles/07-vertical-shorts-reels.md) · [Loops](./skills/reference/references/styles/11-loop-gif-mograph.md) · [Anime edits](./skills/reference/references/styles/12-anime-amv-edit.md) · [Sports broadcasts](./skills/reference/references/styles/13-sports-broadcast-package.md)

## Local development

For future updates, follow the [roadmap](./ROADMAP.md) and [contributor workflow](./CONTRIBUTING.md).

Use **Node.js 22+** and npm. Install FFmpeg and FFprobe for media work. From the repository root, build the engine, CLI, HTML runtime and MCP server, then generate the skills ZIP.

```sh
npm ci
npm run build
npm run sync
```

To start an edit, create a project and open Remotion Studio.

```sh
node packages/cli/dist/cli.js \
  init my-edit --template blank
cd my-edit
npm install
npm run studio
```

For a new composition, edit `storyboard.json`, `references/` and `src/MainComp.tsx`. For a working demo, choose [`--template premium-morph`](./skills/reference/references/premium-morph.md) or `--template commercial` during setup.

<details>
<summary><strong>Validate, preview and render your project</strong></summary>

Run from `my-edit` after filling in the [creative direction](./skills/reference/references/creative-direction.md). Compare with an earlier board by adding `--compare-with previous.json` to validation.

```sh
node open-mograph.mjs \
  validate-storyboard \
  storyboard.json \
  --require-direction
node open-mograph.mjs preflight \
  src/index.ts MainComp \
  storyboard.json
```

Review the stills, then render and watch the full draft.

```sh
node open-mograph.mjs render \
  src/index.ts MainComp \
  out/draft.mp4 --draft
```

Once the draft is approved, run `npm run render` and `npm run qa`. Watch the master to check framing, legibility, timing and sound.

</details>

### MCP server

From the repository root after building, use `node packages/mcp/dist/server.js` for stdio. For Streamable HTTP, set `MCP_TOKEN` to a private value and start the server.

```sh
node packages/mcp/dist/server.js \
  --http --port 3333 \
  --token "${MCP_TOKEN:?}"
```

Connect to `http://127.0.0.1:3333/mcp` with the same bearer token. Read `open-mograph://skill/brief` or `open-mograph://skill/inspect` to start. Each skill is available at `open-mograph://skill/<name>`. Use `open-mograph://skill/handoff` for the shared handoff rules.

### Package and verification

[Engine](./packages/engine) · [CLI](./packages/cli) · [MCP](./packages/mcp) · [Canvas runtime](./packages/html-runtime) · [Python fallback](./skills/reference/scripts/open_mograph_cli.py)

`npm run sync` builds `dist/open-mograph.zip` locally and refreshes the [digest](./dist/open-mograph.zip.sha256), [prompt packs](./dist/prompt-packs), [AGENTS.md](./AGENTS.md), [Claude](./CLAUDE.md), [Gemini](./GEMINI.md) and [Copilot](./.github/copilot-instructions.md) instructions.

Run the [project checks](./.github/workflows/ci.yml) from the repository root after building.

```sh
npm test
npm -w showcase run typecheck
npm run sync:check
npm run validate:manifest
npm run eval:brief
python3 research/mograph/check-package.py
```

The package check verifies the checksum, compares every archived skill with its source, resolves local links and creates a blank project using the extracted CLI.

For offline AE checks, install the pinned Python backend in a virtual environment. With Python 3.12 and FFmpeg available, run these commands from the built repository on Linux.

```sh
python3 -m venv ../open-mograph-venv
. ../open-mograph-venv/bin/activate
python3 -m pip install -r skills/reference/scripts/aep-requirements.txt
npm run verify:ae
```

For engine development, see the [composition schema](./skills/reference/references/composition-schema.md), [time and coordinates](./skills/reference/references/time-coordinate-contract.md) and [renderer contract](./skills/reference/references/renderer-contract.md).

---

<p align="center">
  <a href="https://github.com/Chrixtia">Chrixtia</a> ·
  <a href="https://discord.com/users/1443584667235389623">Discord</a> ·
  <a href="mailto:christian.pangan.viente@gmail.com">Email</a> ·
  <a href="./LICENSE">MIT license</a> ·
  <a href="#quick-start">Back to quick start ↑</a>
</p>
