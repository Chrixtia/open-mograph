# Reference AE Edit Grammar — App-Hopping Lyric Edits

Distilled from frame-level analysis of five shipped 1:1 AE lyric edits (12–40s, 132–145 BPM).
This reference describes **semantic app-hopping edits**. Each lyric fragment appears in an
app that illustrates it. Treat the timing and effects below as observations for that style.
Respect the brief's exclusions, especially requests for a fixed view, reduced motion or no
flashes. Keep the core storyboard budgets and protect reading time.

---

## 1. Beat Grid & Act Arithmetic

- At 132–145 quarter notes per minute, one beat takes `60 / BPM` seconds (0.41–0.45 s). An eighth note takes `30 / BPM` seconds (0.21–0.23 s).
- **Acts ≈ 4 beats** (`1.4–2.2s`); one structural hit per bar; micro-reveals (words, chars,
  key presses, swaps) on vocal/percussion onsets, ~3/s.
- Rapid chains may compress acts to `0.4–0.9s` (2–4 eighths) for one burst section.
- **Loops are exact beat counts** (e.g. 16 beats = 6.67s @144 BPM), played 2×, then broken by
  an outro. Match pose and speed across the seam. A color accent (§6) is optional.
- Transitions run `200–400ms`. Snappiness comes from duration, not bounce: ease-out-expo /
  cubic, mild spring overshoot only on UI-native settles (pill, pin, banner drop).

## 2. Two Staging Modes (Pick Per Act, Never Blend Accidentally)

| Mode | Staging | Hero scale | Use |
| :--- | :--- | :--- | :--- |
| **Full-bleed** | App UI fills 100% of frame, cropped at edges, native density | 40–70% frame width | Narrative / lyric energy (default) |
| **Void** | One hero element floating on flat void, soft drop shadow, 75–90% negative space | 13–68% wide, ≤28% tall | Product calm, Dynamic-Island states, dialog/card beats |

In void mode, place a system component (pill, widget, dialog) against a flat white, grey or
black ground. The examples drift `3–5%` of the frame width and scale `±10–15%` over a second.
Keep the view still when travel competes with the line or obscures a state change. Use
one accent color per state or act in both modes.

## 3. Semantic Diegetic Staging & Reveal Escalation

Assign each lyric fragment to the app that literalizes it (location → Maps, numbers →
Calculator, greeting → assistant pill, answer → lesson chip, PIN → lock screen). Text lives in
native containers; hierarchy comes from the container, not type styling. Escalate the reveal
grammar as intensity rises:

1. **Per-word** typing (bubble, banner) on vocal onsets.
2. **Per-character** typing, metronomic `1 char / 100ms` (PIN, password, compose field).
3. **Per-letter tracking expansion** for the climax word: letter-spacing `0 → ~0.35em`,
   scale `1 → 1.4`, stagger `60ms`/letter — the container becomes a title card, then the
   transition plane (§5).
4. **Per-keypress** digits / per-eighth-note face swaps as instant cuts (no morph).

Desktop acts: the **cursor is an actor** — its clicks cause act transitions (dock click opens
the note; Reconnect click triggers the next act).

## 4. Container Morph (The Core Transition)

Keep one rounded-rect container; change its identity, never cut:

```tsx
// 150ms: contents blur 0->12px + desaturate
// 250-300ms: width/height/aspect resize, AE_EASE.expoSnap or spring w/ slight overshoot
// contents fade in staggered 80ms (artwork -> title -> controls)
// text reveals by clip-mask tied to container width, lagging ~100ms
```

- **Aspect-only morph** (height `2.2×` in ~150ms, width fixed) reads as widget expansion;
  masked artwork scales independently so it "grows into" the new space.
- **Shared-element bridges**: selection highlight → pill from the highlight's exact bbox
  (~200ms); full-bleed screen → widget via zoom-out `2.5×/350ms` hard ease-out (icons settle
  staggered ~400ms); pin → orb across a `400ms` cross-dissolve, growing `2×` so the eye has
  an anchor; hero scale narrative `15% → 20% → 55%` frame width replaces editing.

## 5. Cut punctuation for app-hopping edits

A hard cut can punctuate a beat. Keep the total within two declared effect hits per video.

- **On-beat hard cut** into the next UI *already mid-action* (typing half-done).
- **Glitch break**: 3 frames color-invert + 1–2 frames RGB block glitch, total `<200ms`.
- **Flash cut**: 1 frame overexposure to white + `400ms` exposure settle + vignette close-in —
  reserve for the single biggest act change.
- **Whip-pan**: `200–300ms`, directional blur `≥20px`; hide background color flips and scene
  swaps inside the blur peak. One per video is enough.
- **Rotation hand-off**: outgoing banner rotates `−14°` + scales `2.2×` into a wipe plane;
  incoming scene enters tilted `~15°` and rotates upright. Rotation is continuous across the cut.
- If a slide represents a real swipe, match the finger and the page. Otherwise carry the lyric across the cut with a retained detail.

## 6. Color-Flash Beat Accents

Full-frame saturated wash (pink = locked/restart, green = unlocked/success) at full strength
1–2 frames, fading `300–500ms`, timed to state changes and the loop seam. The flash *is* the
transition. Accent color is semantic and consistent per state.

## 7. Camera Grammar

- **Push-in to crop**: `1 → 2.2×` over a phrase (2–3s) ease-out-expo, most movement in the
  first 35%; let text/UI bleed off both edges; re-stagger words during the push.
- **Punch-in/reset**: zoom `1.6×/300ms` onto the punchline word, hold `~600ms`, snap back to
  `0.55×` with `200ms` blur-whip.
- **Snap zoom** `1.7×/200ms` (login → avatar); **zoom-out reveal** `0.3s` (full-bleed clip →
  floating card); **caret-tracking pan** at constant text height (~18% frame) following typing.
- Roll `±2°` on lyric planes, lateral sway `±5–8%` on particle finales. No shake except glitch.
- **Dead-air system hold** (exception to zero dead stops): boot bar / crash screen / power-off
  held `3–7s`, ≤20% of runtime, with audio dropping out or running against visual stillness.
  The contrast makes re-entry hit. Budget it; never drift into it.

## 8. 3D Moves

- **Card flip**: `rotateY 0→360°`, `0.65s` ease-in-out, perspective `800–1000px`, motion blur
  on edge-on frames, land at `rotateZ ~−3°`, settle flat `0.3s`. Grey void behind.
- **Flatten with anchor**: `rotateX 0→~72°/1.25s` ease-out (height 28%→6% of frame),
  `rotateZ −8°`; an icon/pin pops in (scale overshoot, `200ms`) and stays screen-facing while
  the card disappears under it; exit via whip-blur + colored arc streak `~250ms`.
- **Barrel pinch**: vertical fisheye squeeze to `~45%` frame height, in `400ms` ease-in-out,
  hold `600ms`, release `500ms` — once, on the title/hook word.
- Tilt skew `5–14°` with perspective during push-ins sells UI as physical cards in space.

## 9. Kinetic Lyric Plane

- Lines `130–150%` frame width, cropped both sides; line height `5–6%` frame at wide scale,
  up to `~11%` at punch-in. Camera drifts continuously (pan `3–5%` frame/s + roll).
- **Ghost reveal**: next word at `25–30%` opacity + blur `6px` → solid + sharp on its onset;
  upcoming lines blurred `30–40px` as depth of field; background is the same plane blurred
  `~40px` and darkened (spotlight pool behind the active line).
- **Letter scatter exit**: letters skew + rise/drop + blur-fade, stagger `~30ms`, `250ms`
  total — but keep the letter that starts the next line in place (**carryover letter**);
  assemble the next line around it from skewed fragments.
- **Keyword accent**: one word per line in the single reserved accent color, glow blur
  `≈0.5×` cap height ramping in `300ms` on the word's onset, optional emoji at cap height.
  Accent appears nowhere else.

## 10. Motion Budgeting

Pick one philosophy per piece: **continuous camera** (near-static frames `<25%`, hard cuts
`≤2`) or **burst-and-hold** (near-static `50–68%`, motion concentrated in transition spikes,
holds filled with drift). Static endings are standard: `≥0.6s` black hold (loop point),
logo zoom-out `55%→30%/1s` + `1s` hold, or diegetic power-off (pill width `45%→12%`, text
clipped inside, fade to black). Outro/credit spends `13–15%` of runtime; credit is front-loaded
+ diegetic (username, fine print) for narrative pieces, particle/logo end card for loop pieces.
Lowercase sans, soft glow, no logos.

## Engine Mapping

| Mechanic | Primitive |
| :--- | :--- |
| Container/aspect morph | `evalMorphBox`, `<MorphBox2D>`, `lerpHexColor` |
| Macro follow / push-in / punch | `evalFollowCamera2D` (1.4–2.6×), `evalLockedOpticalZoom` |
| Whip / rotation hand-off / flip | `evalCameraRig3D` impulses, `<Stage3D>` `Layer3D` rx/ry |
| Ghost reveal / scatter / tracking | `evalTrack` per-word tracks, `<VariableKineticText>`, `<AutoFitText>` |
| Flash / glitch / pinch | overlay opacity tracks, `<ChromaticSplit>`, scaleY lens band |
| Beat grid / loop arithmetic | storyboard `durationInFrames` from BPM; `open-mograph audio` onsets |
