---
name: open-mograph
description: >-
  Use when interpreting rough video prompts, directing original motion graphics, choosing typography, colors or SFX, or creating and
  reviewing After Effects style edits in Remotion, Three.js or single-file HTML Canvas. Covers kinetic type, app UI, product launches,
  Swiss grids, data visualization, Shorts, Reels, lyrics, logos, loops, AMVs, sports packages and isometric explainers.
license: MIT
compatibility: Remotion 4+, Node.js 22+ (@open-mograph/cli & @open-mograph/mcp), optional Three.js & Python 3 + ffmpeg
---

# Open Mograph · Motion design and sound

Turns Remotion, Three.js, and zero-install HTML5 Canvas into a studio-grade AE engine. Flow: **Phase 0 intent and creative direction → A references → B storyboard → Gate 1 stills → C author → Gate 2 draft watch → D final + QA.** No gate, no next phase.

> **Entrypoints:** CLI `npx open-mograph` (`init`, `validate-storyboard`, `audio`, `design-sfx`, `sfx`, `preflight`, `render --gl=auto --chunks=auto`, `qa`, `benchmark`, `sheet`, `gif`, `dissect`, `build-adapters`) · MCP `npx @open-mograph/mcp` · Engine [`scripts/kit/`](./scripts/kit/index.ts)
> **Manuals:** [Grammar](./references/reference-ae-edit-grammar.md) · [Anti-Slop](./references/anti-ai-slop-art-direction.md) · [Motion Physics](./references/motion-physics-and-curves.md) · [Velocity/Optics](./references/velocity-blur-and-optics.md) · [Three.js](./references/threejs-3d-pipeline.md) · [Pitfalls & QA](./references/remotion-pitfalls-and-qa.md) · [Reference Research](./references/online-reference-research.md) · [Production Team](./references/production-team.md) · [`open-mograph-production-team`](../open-mograph-production-team/SKILL.md)
> **Blueprints:** [01 OS Macro](./references/styles/01-os-bento-ui.md) · [02 Kinetic Type](./references/styles/02-kinetic-type-lyric.md) · [03 3D Product](./references/styles/03-3d-commercial-product.md) · [04 Swiss](./references/styles/04-swiss-brutalist-grid.md) · [05 Data-Viz](./references/styles/05-data-viz-vox-maps.md) · [06 Repo Launch](./references/styles/06-saas-repo-launch.md) · [07 9:16 Shorts](./references/styles/07-vertical-shorts-reels.md) · [08 Collage/Halation](./references/styles/08-editorial-collage-halation.md)
> [09 Lyric UI edits](./references/styles/09-ae-lyric-ui-edit.md) · [10 Logo animation](./references/styles/10-logo-animation.md) · [11 Seamless loops](./references/styles/11-loop-gif-mograph.md) · [12 Anime music video edits](./references/styles/12-anime-amv-edit.md) · [13 Sports broadcast packages](./references/styles/13-sports-broadcast-package.md) · [14 Isometric explainers](./references/styles/14-explainer-isometric.md) · Chat-only: [`open-mograph-web-canvas`](../open-mograph-web-canvas/SKILL.md)

The downloadable skill includes its own CLI. Use `node scripts/open-mograph.mjs` from the extracted skill in place of `npx open-mograph`. Inside generated premium projects use `node open-mograph.mjs`. This keeps the project on the same engine as the skill.

## Direct the edit before animating

**First, [repair the brief](./references/intent.md) and [choose a creative direction](./references/creative-direction.md).** Before templates, assets, code or renders, turn even a vague request into an actionable prompt. Preserve exact copy, brand, language, exclusions and facts. Propose safe assumptions. Resolve only blocking gaps. Give the user the chosen direction and why it fits.

For promos, launches, UI showcases and reels, apply [premium morph timing](./references/premium-morph.md) after the concept is clear. Keep the visual and sonic identity chosen for this brief. For explainers, charts and restrained briefs, choose a pace that protects comprehension.

1. Decide what visual property survives each transformation. Show cause and effect through one continuous object. Sketch the most difficult midpoint before polishing endpoints.
2. When choices are open, compare two genuinely different actions or compositions and their sound. Pick one for clarity, specificity and fit. If changing the client name would leave the whole design intact, revise it. Check recent work for repeated framing or motifs. Preserve established brand continuity.
3. Build an original sequence from the brief. Use the included examples for timing and technique. Replace all demo branding, artwork and placeholder copy. Plan interaction, travel, contact and the final read on a single timeline.
4. Render the motion and generate sound from that timeline. Review the full edit with and without audio. Fix weak handoffs before adding polish.

## Core Mandates (Read Before Authoring)

1. **Motion Budget, Holds Legal When Declared:** Default `V ≠ 0` via `evalTrack` (C¹), `evalSpringTrack`, `evalAnticipation`, overlapping impulses at **65%–84%**. Holds/dead-air are legal only when declared in storyboard `exceptions` and inside budget (dead-air ≤20% runtime; reading hold = words÷3.5s, floor 0.8s) — undeclared stillness still fails.
2. **Exponential Locked Optical Zoom:** Accumulate `dLogZoom`; lock off-center focal targets `< 0.01 px` via `evalLockedOpticalZoom`. One camera rig + one focal length per piece (Phase C).
3. **Type and color serve the subject.** Justify each face by the actual letterforms, scale, role or script. One family or no type is valid. Bundle licensed files, use `useWaitForFonts()`, verify glyphs and fit with `<AutoFitText>`. Derive ink, background and emphasis from evidence or a stated concept. Check local contrast and supply a non-color cue.
4. **Anti-AI-Slop, Rack Focus & Lyric Lock:** Zero debug HUDs/badges, zero `backdropFilter` in CSS 3D, zero `marginTop:auto` voids; heroes lifted (`Layer3D z > 0`) over blurred chrome (2.5–6px); lyric viewport bounds verified (`verifyViewportVisibility`). Exception: a *declared* cropped lyric plane (line intentionally bleeding both edges, keyword readable, storyboard-flagged) is legal staging, not clipping.
5. **1-of-1 Heroes, Repetition Legal With New State:** Every act introduces a unique `heroSurface`/`interactionMechanic` (`storyboard.json` + `validate-storyboard`). Repeating one hero across states, an exact loop ×2, or a compressed reprise is legal when each return carries a new state/mechanic — identical re-mounts with swapped text still fail.
6. **Sound follows the action.** Plan material, force, contact and deliberate silence in Phase 0. Spot cues after picture lock. Silence or unrequested effects under speech/vocals → off. With music, keep accents 6–10 dB below the lead, duck effects and cap cut sounds at one per 4–5s. Anchor attack or peak, seed each cue and review with audio and muted. Metrics alone cannot pass a film.
7. **Morph-First, Cut Punctuation ≤2 Effect-Hits:** Transform shared containers (`evalMorphBox`, `<MorphBox2D>`, `<Stage2D>`, locked portals; split `1→N`/merge `N→1`); never slide/carousel disjoint screens. On-beat hard cut into mid-action UI, 1f glitch/flash, or whip hiding a flip are legal punctuation, budgeted `exceptions.effectHits ≤ 2`/video.
8. **References First + Two Staging Modes:** Before storyboard/code, run [online-reference-research.md](./references/online-reference-research.md) for every UI/screen/icon/image/color/motion item (current version, official sources first); no reference, no scene (user refs count; search unavailable → say so, build generic). Staging is full-bleed edge-to-edge macro (`1.4×–2.6×`, `evalFollowCamera2D`) **or** declared void mode (flat void, system-component hero, soft shadow, never-static drift) — boxed cards in pastel margins stay banned. Vectors for icons/UI; embed images/logos only if licensed/user-provided.
9. **Default Canvas `1:1` (`1080×1080`):** Unless user/platform/named template specifies otherwise (e.g. `9:16` Shorts, `16:9` launch), author composition, storyboard, scaffold, and Single-HTML canvas square `1:1`.
10. **Reference AE Edit Grammar:** App-hopping lyric edits follow [reference-ae-edit-grammar.md](./references/reference-ae-edit-grammar.md): diegetic lyrics in native containers, word→char→letter escalation, container/aspect morphs + clip-mask reveal, acts ≈4 beats on the eighth-note grid, parameterised exceptions only. Outside those parameters the mandates bind.

## Studio Workflow

### Phase 0 — Intent and creative direction
Read [brief interpretation](./references/intent.md). Identify what the viewer should see change. Preserve requested copy, assets, exclusions, aesthetic, audio and every deliverable. Separate source footage, props and shot timings from final output settings.
1. Use explicit finals, then platform/template conventions, then stated defaults. Propose square 1080×1080, 60 fps and MP4 where unspecified. Use 9:16 for Shorts/Reels and 16:9 for repo launches unless overridden. Propose runtime by purpose from the guide.
2. With Node, run `node scripts/brief.mjs 'request'` from this skill or pass text on stdin. Review against conversation and attachments. Resolve conflicting specs, missing essentials and unsupported formats with the fewest questions. Never silently change requested fps, duration or ratio.
3. Write the improved prompt with the viewer payoff, opening, action and final read. Set the type, palette roles, staging and sound plan using [creative direction](./references/creative-direction.md). Then choose an action-led blueprint from the [reference index](./references/second-brain/README.md), plus one companion if useful. Read the relevant facet and up to three cited examples. A note can suggest a technique. Mark further claims `[unverified-meta]`.
4. State the proposed action, canvas per version, fps, duration/frames, loop, register, `motionBudget`, output formats and assumptions. Copy resolved locks to storyboard v2 only. Keep camera, audio, template and composition aligned. Draft at half scale and full fps.
5. Follow the [production team workflow](./references/production-team.md). Each of the eight roles gives a separate verdict. A single agent takes the roles in sequence. Record verdicts in the storyboard `production` block when the project requires formal gates.
### Phase A — Reference Research (enforced)
Scaffold creates `references/` + `references/SOURCES.md` + `references/tokens.json`; the composition **imports** tokens (hex, radii, type scale) — never retyped from memory. For authorized playable video, use `dissect` for timing, acts and camera. The text index never substitutes for playback or permission. Storyboard scenes cite ref ids (`refs[]`); validation fails on an unknown ref id. Bar: current version + date, light+dark pair, state coverage, negative references. Detail: [online-reference-research.md](./references/online-reference-research.md).
```bash
npx open-mograph init my-video --template premium-morph   # or commercial | os-macro | shorts | dataviz | repo-launch
cd my-video
# Only with supplied music
npx open-mograph audio track.mp3 public/audio.mp3 src/beat-sync.json --fps 60
```
### Phase B — Storyboard v2 = the Contract; Pick Blueprint `01`–`14`

Choose by what drives the edit. For example, use 02 when words carry the action, 09 when an interface performs the lyric, and 12 when footage leads. Use 07 for vertical staging alongside the primary style. Pass the two-digit ID to MCP and the full filename stem as storyboard `styleId` (or `hybrid` for a blend).

Compare the opening, a transition midpoint and the landing in a reference strip. Record what stays fixed, what changes and where the eye lands in `SOURCES.md`. Contact sheets establish composition and sequence. Verify timing, easing and audio against playable media before claiming a match. Treat blueprint studies as starting points for original work.

Per-scene optional blocks (backward-compatible, enums over free text; a field not validated/QA-checked doesn't get added): `stagingMode` (fullBleed|void), `semanticMap` (lyric fragment → app/mechanic), `revealLevel` (word|char|letter|keypress|swap), `camera` (subject, zoom range, move), `easing` (named house token), `fx`, `audioCues` (anchor frame + type), `refs[]`, `accentColor`, `exceptions` (effectHits ≤2, deadAirSec ≤20%, staticEnding, holdBudget, croppedPlane). Validator enforces enums + budgets + reading time, not banned-word regex. Word-cue timing (manual JSON first) lands reveals on vocal onsets ±3f; cuts may anticipate onsets 10–80ms.
For new work, carry the refined prompt, visual rationale, typography and sound plan into `direction`. Set `brief.sfx` and `brief.excludeSfx` per version and replace starter cues. Run `npx open-mograph validate-storyboard storyboard.json --require-direction`. Add `--compare-with previous.json` when checking a related board. Inspect compiled effects for excluded sounds.
### Gate 1 — Stills Approval (no render until pass)
Render **4–8 key stills** at final framing — hero (≥⅓ frame height), transition midpoint, settle, loop-seam pair — plus contact sheet; compare against the reference board (layout, hex, icons, copy). Send stills for approval **before** motion code/render. Fail → fix look/storyboard, re-still. Animating an unapproved look is the most expensive mistake.
### Phase C — Author Under House Constants
Named curves only (≤9 tokens, [motion-physics](./references/motion-physics-and-curves.md)): transitions 200–400ms expo-out, settle 220–500ms, **overshoot ≈4% UI default** (10–15% deliberate pop only; never on opacity/colour; no elastic default), anticipation 2–3f / pre-flash wash 200–300ms before the hit, stagger 40–60ms capped ~400ms, follow-through lag 50–100ms at 30–50% amplitude. One camera rig (target/dolly/orbit/focal) + one focal length (50mm default), depth planes, settle before lyric reads, whip ≤6–10f and ≤1 per 4–5s. **Clean finish default: grain OFF, halation OFF** (opt-in per blueprint/register), glow keyword/credit-only, shadow void-mode only, no chroma except 1f glitch. SFX per Mandate 6, placed after picture lock by anchor frame.
```bash
npx open-mograph design-sfx storyboard.json --out src/sfx-cues.json  # motion boards only
npx open-mograph sfx src/sfx-cues.json out/sfx.wav --mix-music public/audio.mp3 --out-mixed out/audio-mix.m4a
npx open-mograph preflight src/index.ts MainComp storyboard.json --out-dir out/preflight
```
### Gate 2 — Draft Full-Watch (max 3 rounds)
Half-scale, **full-fps** draft (e.g. 540×540 @60) watched **in full** with timestamped notes (fresh critic where possible); motion strips/onion skins across each transition from the rendered file. Fix as a batch, re-check touched beats only. Round 3 still failing → stop, report, don't render final.
### Phase D — Final Render Once + Truthful QA
Estimate render cost from preflight timing before committing; render final **once** at locked canvas/fps. QA profile by `motionBudget` honouring declared exceptions; checks: sync offset in frames (median, fail >3f), readability (min size, dwell, contrast), overshoot/settle, accent/colour discipline, loudness **−14±1 LUFS / true peak ≤−1 dBTP**, loop-seam diff, reference fidelity, aspect preserved, **no free beat points** (no beat file = no beat score). Automated metrics fail, never pass alone — full watch required. Detail: [remotion-pitfalls-and-qa.md](./references/remotion-pitfalls-and-qa.md).
```bash
npx open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto --audio public/audio.mp3 --sfx src/sfx-cues.json
npx open-mograph benchmark out/final.mp4 --beat-sync src/beat-sync.json --strict
npx open-mograph sheet out/final.mp4 out/sheet_2fps.png --fps 2
```
*(Python fallback: `python3 scripts/open_mograph_cli.py` for Python-only installs.)*
