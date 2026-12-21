# Directing premium morph edits

Choose this profile when a shared object's transformation explains the action or the brief requests it. See [motion direction](./motion-direction.md) for other treatments. Slow down for instruction, accessibility, narration or a complex product. Preserve the user's visual identity. Replace demonstration artwork, motion and sounds with an original concept.
Plan [creative direction](./creative-direction.md) before applying this profile.

## Find one physical idea

Write a one-sentence promise and choose a shape the viewer can follow. For a recording app, a fingertip compresses a record button. The rim stretches into a waveform. The peaks regroup into a speaker grille. A lit aperture resolves into the brand mark. Carry the same red across those handoffs. A viewer watching on mute should know what changed and why.

Before drawing, lock canvas, fps, duration, intended platform, focal object, visual references, type hierarchy, materials, palette, lighting direction, sonic palette and the final message. Use the supplied product and licensed art. For an original concept, design an original silhouette. Research real UI states when depicting an existing product. Build a board of hero, midpoint, contact, readable settle and closing frames.

## Choose the incoming transition

Set `transition` on the destination key in `motion.keys`. The key's `frame` remains the landing and default sound contact. Travel starts at `frame - duration`. Leave the property out for the original `morph`.

| Preset | Best use | Midpoint check |
| --- | --- | --- |
| `optical` | Product detail or macro enlargement | Width and height follow scale ratios. Keep x and y unchanged to hold the centre. |
| `iris` | Icon to artwork | A circle expands from the shared centre until the corners clear. |
| `split` | Artwork to player or a central label | A vertical opening expands both ways from the middle. |
| `wipe` | Directional handoff inside a moving object | The opening follows the local x axis as the object rotates. |

The last three presets reveal a different state inside the same silhouette in `PremiumStage`. Each face carries its own fill to protect contrast. Keep critical labels away from the moving boundary at the reading beat. Reuse the same state for uninterrupted motion without a face swap.

## Time a short-form accent

For a short or lyric UI sequence, choose the arrival first. Use `burstTiming` from `kit/storyboard` on an incoming key. The example below fits travel between the first two keys and puts a sound on peak motion.

```ts
const [previous, incoming] = board.motion.keys;
Object.assign(incoming, burstTiming(board.fps, incoming.frame - previous.frame, 'quick', 'early'));
incoming.syncPoint = 'peak';
const aligned = alignMorphBeats(board, report);
const {at, cues} = compileMotion(aligned);
```

- Choose `quick` (267 ms), `regular` (375 ms) or `extended` (575 ms). The helper rounds to frames and caps duration at the available gap. These are starting points from 351 tracked bursts across a short-form study. For a tight gap, check that the action still reads.
- Choose `early`, `middle` or `late` independently. The engine accelerates up to `peakAt` (0.417, 0.5 or 0.563 of travel time) and brakes to rest. Set a number strictly between 0 and 1 for custom timing. This controls progress velocity. Screen velocity can differ during zoom or rotation.
- Keep `syncPoint: "landing"` for physical contact. Choose `"peak"` for a passing accent. Peak mode defaults to a centred peak and aligns to an audio onset within 50 ms, falling back to strong beats when onset data is absent. The entire move shifts together. A missing match leaves the authored timing intact. Use the returned board for both render and sound.
- Omit both fields for the original easing and sound behaviour. Do not infer a universal lead or delay from the reference clips.

## Choreograph the handoffs

For every change, write down the outgoing shape, retained landmark, incoming shape, point of maximum speed, contact frame, secondary action and sound. Build one continuous coordinate system. Move the mask with its contents. Let the outgoing stroke become the next outline. Use negative space to direct attention. A hard cut works when the subject is already in motion and matches across the cut.

| Action | Starting range | Direction |
|---|---|---|
| Micro interaction | 60–140 ms | Compress a control or advance one glyph |
| Anticipation | 40–100 ms | Pull against travel before a large leap |
| Fast morph | 140–280 ms | Keep a recognizable edge or center |
| Major transformation | 280–500 ms | Hold the landmark through the change |
| Follow-through | 60–180 ms | Let one detail trail the body |
| Camera move | 250–650 ms | Use one focal target and settle before reading |

Alternate dense bursts with clarity. Aim for a visual development every 0.4–1.2 seconds and a change of composition every 1.5–3 seconds. Leave the last 1–2 seconds for recognition. Allow at least max(0.8, words / 3.5) seconds for meaningful copy. Single glyph accents can land faster. Remove copy before reducing readability.

Use settling velocities near zero for contact. Carry momentum through adjacent moves with the camera, a trailing stroke or a second object. Overlap secondary movement with the next action. Avoid pushing every layer on the same frame. Skip decorative shakes, arbitrary spins, full-screen crossfades, floating placeholder cards and identical zooms on every beat.

## Author a picture and sound timeline

The packaged skill includes a local CLI. From its open-mograph directory run `node scripts/open-mograph.mjs init spot --template premium-morph`, then `cd spot`, `npm install` and `npm run render`. The generated starter carries its own CLI. Use `node open-mograph.mjs` in place of `open-mograph` inside the project.

With the upgraded workspace CLI on PATH, start from one example.

```sh
open-mograph init spot --template premium-morph
cd spot
npm install
# Replace the demo board and record direction before validating the new edit.
open-mograph validate-storyboard storyboard.json --require-direction
open-mograph design-sfx storyboard.json --out src/sfx-cues.json
open-mograph sfx src/sfx-cues.json out/sfx.wav --fps 60 --duration 12
open-mograph render src/index.ts MainComp out/draft.mp4 --draft --sfx src/sfx-cues.json --master-sfx
open-mograph qa out/draft.mp4 --storyboard storyboard.json --strict
```

The square UI, square speaker and portrait type examples use premium-morph, commercial and shorts respectively. Set the actual fps and duration on standalone audio commands. The generated render script recompiles cues. Preserve hand edits in a separate file and pass that file directly to render.

The optional storyboard motion block holds one persistent sharedElement, a finish (clean, cinematic or expressive), a sound mode and an ordered keys array. Each key has an absolute landing frame, incoming duration in frames, center-relative x and y, w, h, corner radius r, angle in degrees, six-digit hex fill, state and sound. Start at frame zero with duration zero. Prevent overlapping moves on the same object. Use additional tracks for concurrent motion.

With just the bundled skill, copy scripts/kit into a Remotion project. Use premiumBoard('FluidInterface'), premiumBoard('ProductPulse') or premiumBoard('Velocity') from kit/storyboard. Change the geometry, colors and states. Use alignMorphBeats(board, report) to attract landings within 90 ms of a strong beat while preserving move duration. Save the returned board before compiling. Keep word onsets authoritative for spoken content.

Render PremiumStage from kit/premium with doc and frame. Supply renderFace(key, pose, frame) to draw custom SVG centered in the moving mask. Return undefined for built-in artwork. Use MorphShape for closed polygon outlines with aligned winding and first landmarks. Resample curves before passing points. Use MaskPortal for different topology. SplitMerge returns symmetric offsets for child objects. Add depth with the existing 3D rig when parallax contributes to the reveal.

Use shutter in degrees for sampled silhouette trails. Preview mode skips those trails and optional filters. Apply focusBlur in pixels to soften rapid movement. Use bloom only for luminous material. Keep type crisp. Use transparent with PNG frames or an alpha-capable video codec. H.264 previews are opaque.

## Design the sound with the picture

Start with the sound of a real action in the concept. Assign a cause, material, force and sync point to every selected event. Keep other keys silent. Decide what the viewer should notice if the picture is muted or the sound is heard alone.

For a single contact use `"sound": "paper", "foley": {"gain": 0.4, "durationSec": 0.26}` on an incoming key. The gain is linear. A `foley` block plays just that contact at the chosen peak or landing, even in `accents`. Tune optional `pitchHz` and `durationSec` for the object. Material takes survive retiming. Set an integer `foley.seed` to keep the same variation if keys change order. `paper`, `wood` and `water` are always single contacts. No automatic sweetening. A knock on a large hollow box might need lower resonance and longer decay than a small block.

With `direction`, an active contact plays only its named sound. In `accents`, ordinary presets are skipped except chimes and impacts. Use explicit `foley` or a material contact for another deliberate accent. A legacy board without `direction` or `foley` retains automatic resonance, air, pickups, impacts and pitched layers. `brief.excludeSfx` blocks conflicting named keys and omits excluded automatic layers. Check the compiled cue sheet and any recorded tracks against every exclusion. `sound: "silent"` skips one key and `motion.sound: "off"` silences the plan.

- With no soundtrack, tactile can carry the action. Add a reverse pickup only if the reveal needs it. Let silence separate phrases. Major impacts are spaced at least 4.5 seconds apart.
- With music use accents. With vocals or narration start with off. Add specific quiet accents only when requested and listen for masking. Keep the lead clear. Use --master-sfx only for a standalone effects mix.
- Choose a material, pop, snap, tick, glass, ui_tap, impact, chime or silent per key. For licensed samples set samplePath relative to the cue sheet, trim leading silence and set durationSec. The CLI decodes samples using FFmpeg. Keep a rights record.
- Without the CLI, compileMotion(board).cues feeds synthesizeSfxBuffer(cues, seconds, 48000, undefined, board.fps) and encodeWav16Stereo from kit/sfx. Mux the WAV with the silent render. Regenerate both after retiming.

## Review

Check the first frame, fastest midpoint and landing of every move. Look for inverted silhouettes, missing landmarks, mask leaks, accidental crops and blurred copy. Review at phone size. Listen with eyes closed for repetitive sweeps, harsh clicks or a buried voice. Watch the complete edit in real time with sound, then muted. Verify visible contacts against transients within one frame. Measure the encoded file at −14 ±1 LUFS and at most −1 dBTP for standard promos. Report unverified checks explicitly.
