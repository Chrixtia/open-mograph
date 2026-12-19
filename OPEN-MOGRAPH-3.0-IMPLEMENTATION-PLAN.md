# Open Mograph 3.0 implementation plan

**Creative objective**
Produce premium product and UI edits in which the viewer can follow one object through successive transformations. Couple the motion to tactile sound. Use this approach by default for promos and reels. Preserve the pacing required by the brief for other formats.

The 3.0 name describes this project. Existing package versions and the v2 storyboard contract remain compatible. The editing environment is Remotion with optional Three.js. The separate HTML Canvas runtime remains available. Native After Effects projects are outside this release.

## 1. Direct the edit

- Start with a one-sentence product promise, a recognizable silhouette and a final brand frame. Lock the platform, aspect, fps, duration, reference material, typography, hierarchy, material, lighting and sonic palette.
- Plan each bridge around a persistent landmark. Draw the start, the difficult midpoint and the landing. Add secondary action after the primary path works.
- Replace generic introductions and repeated title cards with a useful interaction. Use fast motion to explain a relationship. Protect legibility, accent contrast, product fidelity and intentional silence.

## 2. Build the motion system

| Layer | Implementation | Acceptance |
|---|---|---|
| Timeline | Extend storyboard with an optional premium-morph plan, shared element, finish, sound policy and frame keys | Existing boards work unchanged. Reject invalid geometry and overlapping moves. |
| Shape | Interpolate position, size, angle, radius and color with asymmetric easing. Resample compatible closed outlines. | Geometry reaches the authored endpoint without a jump. |
| Composition | Keep one shared object in a moving mask. Support splits, merges, type reveals, camera movement and custom SVG content. | The landmark survives the transition. Inspect midpoint, contact and settle. |
| Finish | Select clean, expressive or cinematic direction. Use shutter trails, focus softness, controlled glow, reflections and contact shadows selectively. | Type remains crisp. Preview filters can be disabled. Alpha is available with a compatible export codec. |

Start with 60–140 ms interactions, 40–100 ms anticipation, 140–280 ms fast morphs, 280–500 ms major transformations, 60–180 ms secondary movement and 250–650 ms camera changes. Target a visual development every 0.4–1.2 seconds and a major change every 1.5–3 seconds. Reserve 1–2 seconds for the final read. Extend meaningful copy to at least the larger of 0.8 seconds and word count divided by 3.5.

## 3. Design the sound

1. Compile picture and sound from the same frame keys. Optionally align landings to nearby strong beats before compiling both. Keep vocal onsets authoritative.
2. Shape reverse pickups, filtered air, taps, pops, snaps, digital ticks, glass tones, resonant tails and sub impacts. Use a short tonal signature for the final reveal. Derive balance from travel, timing and material.
3. Keep large impacts at least 4.5 seconds apart. Allow quieter details to follow small actions. Use tactile mode for standalone sound, accents with music and off for narration unless effects are requested.
4. Support licensed local samples alongside procedural synthesis. Keep seed, pan, pitch, duration and gain editable. Resolve anchor frames using the composition fps, including 24 and 30 fps.
5. Inspect the encoded mix for contact alignment within one frame, integrated loudness of −14 ±1 LUFS and true peak at or below −1 dBTP.

## 4. Integrate authoring and delivery

- Add premium-morph to the CLI and MCP. Make promotional scaffolds immediately renderable from matching storyboard and cue files. Expose design-sfx and design_sfx for regeneration.
- Update the core skill, companion instructions, reference guide, adapter generator and downloadable skill package. Ship editable examples and a local workflow.
- Render each demonstration at half resolution and full 60 fps for review. Include a stereo WAV, cue sheet, storyboard and transition sheet. Keep full-size composition settings in source.

| Example | Format | Motion idea |
|---|---|---|
| Fluid Interface | 12 s square | Pointer into button, search, album, player, waveform and brand |
| Product Pulse | 15 s square | Dial into a metallic speaker with moving reflections and macro details |
| Velocity | 10 s portrait | Dot, stroke, repeated bars, kinetic type and rhythmic targets |

## 5. Verify and release

Run the workspace build, test suite, showcase type check, adapter regeneration and drift check. Test all three timelines at 24, 30 and 60 fps, deterministic audio, beat retiming, sample placement, invalid boards and generated starters. Probe encoded frame counts, aspect ratios, audio streams and loudness. Compare transition sheets, review sound in isolation and watch the entire audiovisual edit before final sign-off. Automated metrics alone cannot establish creative approval.

### Reproduce locally

From the repository root with Node 22+, FFmpeg and workspace dependencies installed, run the following commands.

```sh
npm run build
npm run sync
npm test
npm --workspace=showcase run typecheck
npm run sync:check
node packages/cli/dist/cli.js init my-spot --template premium-morph
node packages/cli/dist/cli.js design-sfx my-spot/storyboard.json --out my-spot/src/sfx-cues.json
```

For the three previews, run these commands from the showcase directory.

```sh
for id in FluidInterface ProductPulse Velocity
do
  npx remotion render src/index.ts "$id" "out/$id.mp4" --scale=0.5 --crf=15
done
node scripts/premium.mjs out/premium out
```

Use the editable timeline and original artwork for each new commission. Remove the preview scale flag for full resolution after review.
