# Remotion Pitfalls & Anti-PowerPoint QA Standards

Battle-tested engineering guardrails for rendering zero-glitch 30/60 fps motion graphics in Remotion and Linux headless environments.

---

## 1. Critical Remotion Technical Traps

1. **Crossfade Black Flash (`opacity = inP * (1 - outP)` Bug):**
   - Multiplying `inP * (1 - outP)` drops both outgoing and incoming layers to `0.5` opacity at midpoint, letting the dark root background bleed through as a flash.
   - **Fix:** `<WhipTransition>` and `<OpticalZoomCut>` keep the outgoing scene **100% opaque (`opacity = inP`)** while translating/scaling/blurring underneath the incoming scene. Never place a solid opaque dark wrapper on a card sliding in over a light scene before it covers the frame.
2. **Broken Overscan (`<AbsoluteFill style={{ inset: -80 }}>`):**
   - `<AbsoluteFill>` enforces `width: 100%; height: 100%`, so negative `inset` shifts content off-center to top-left instead of expanding boundaries.
   - **Fix:** Always use `transform: scale(1.04–1.08)` with `transformOrigin: '50% 50%'` (`Stage3D` handles this automatically).
3. **Headless `<Audio>` IPv6 Crash (`ECONNREFUSED ::1:3000`):**
   - Rendering `<Audio>` in Linux containers/VMs frequently fails connecting to Remotion's local proxy over IPv6.
   - **Fix:** Render video-only H.264 first, then mux audio safely with:
     ```bash
     python3 scripts/open_mograph_cli.py mux out/raw.mp4 public/audio.mp3 out/final.mp4
     ```
4. **`<CameraMotionBlur>` Frame Context Rule:**
   - Components wrapped in `@remotion/motion-blur`'s `<CameraMotionBlur>` (`<ShutterMotionBlur>`) **must call `useCurrentFrame()` inside the child**, not pass a parent frame integer down.
5. **CPU Concurrency Caps:**
   - Passing `--concurrency` higher than VM cores triggers CLI rejection or OOM kills in Chromium. Match `--concurrency` to `nproc` (typically `2`–`4`).
6. **Headless Software-Compositing Bottlenecks (`backdropFilter`, DOM Cloning, Oversized Blurs):**
   - On CPU-only Linux VMs (`--gl=swangle`), using `backdropFilter: blur(...)` inside 3D `preserve-3d` scenes or full-viewport overlays forces costly Skia framebuffer readbacks on every frame (`2+ s/frame`). Keep `blurBg={0}` on `MorphContainer` and `edgeBlur={0}` on `OpticsCompensation` unless targeting GPU hosts.
   - Never clone an entire `<Stage3D>` tree multiple times for zoom echoes (`VelocityBlur` keeps `radialEchoes={0}` by default for zero-clone optical pulses).
   - Avoid applying live CSS `dofAperture` blur to giant `>1400px` background grids; keep `dofAperture={0}` on oversized background layers.

---

## 2. Gates Before QA (stills → draft → final)

- **Gate 1 — stills approval:** 4–8 key stills at final framing (hero ≥⅓ frame height, transition midpoint, settle, loop-seam pair) + contact sheet vs reference board. No motion render until stills pass.
- **Gate 2 — draft full-watch:** half-scale, **full-fps** draft (never half-fps — it cannot judge smoothness, 1–2f flash/glitch, or beat hits), watched in full with timestamped notes, motion strips across transitions; max 3 rounds, re-check touched beats only.
- **Phase D:** estimate render cost from preflight timing, render final **once** at locked canvas/fps (Phase 0 brief lock; 16:9 fallback, 60fps).

## 3. Honest Anti-PowerPoint QA Protocol

Run the Node audit with the same storyboard used for the render. The lightweight Python fallback lacks storyboard exceptions and uses the continuous profile.
```bash
npx open-mograph qa out/final.mp4 --storyboard storyboard.json --fps 15 --strict
```

### Check the actual subject
The CLI gates motion over the full frame. An action off-center must count. `--center` changes the diagnostic crop. Inspect both, then check the actual landmark in the video. A moving background or waveform can conceal an unintended freeze.
- **Full Frame AND 50%×50% Center Crop** (`mean_diff`, `near_static_pct`, `mean_jerk`).
- **Same-FPS Comparison Rule:** Never compare a `10 fps` metric to a `30 fps` or `15 fps` metric—always compare reference vs output at identical `--fps`.
- **Dead-stop detection** flags full-frame changes below `thresh` for longer than `--max-static-run` samples. The Node score removes measured excused holds from the static percentage. Timed scene `holdBudget` values are seconds. A higher mean frame difference earns no extra flow points. The JSON key `center_flow` remains for compatibility. Scores before this change used a different basis.
- **Black-Flash Detection:** Flags isolated dark frames (`luma < 8`) flanked by normal frames (`> 40`).
- **Asymmetric Edge-Bleed Detection:** Flags camera shake/tilt clips exposing pure-black canvas borders.

### Dual-Timestamp Pre-Flight Check (Early + Late Frame per Scene)
Never validate a multi-scene edit from a single midpoint still per scene before rendering a full 30/60 fps timeline:
- Render **at least two stills per key lyric/hero scene**—an **early frame** (`start + 20..40f`, verifying initial UI hooks like top search typing start cleanly inside frame) AND a **late frame** (`end - 35..50f`, verifying the active lyric did NOT scroll off the top edge or clip left/right under late zoom-ins).
- Inspect `Layer3D` depth scenes (`blur` + raised hero layers) directly on Chromium SwANGLE stills to confirm foreground text and peripheral bokeh separate cleanly without `backdropFilter` artifacts.

### Visual Contact Sheet Checklist
Always visually inspect `open_mograph_cli.py sheet out/final.mp4 out/sheet_2fps.png --fps 2` (plus a `6 fps` strip across transitions) for:
- Clipped text near tilted horizontal edges (keep `>= 84–104px` inner safe padding on full-width tilted `1080px` rows so `ry` foreshortening never slices edge letters/icons)
- **Lyric Persistence & Viewport Lock:** Every spoken/sung lyric line stays continuously legible inside the viewport throughout its vocal phrase (zero silent off-screen typing bars or scrolled-off headers)
- **Rack-Focus Focal Separation:** Dense grids, keyboards, and inbox lists visibly blur/soften behind the primary foreground subject rather than reading flat
- Unintended font fallbacks widening rows, blank Three.js WebGL frames, or overblown `DeepGlow` washing out legible glyphs
- **Scene Uniqueness Audit:** No identical hero re-mounts; repetition/reprise legal only with new state/mechanic (Mandate 5)
- **Authentic OS Chrome, Tall `9:19.5` Macro & Cross-App Depth:** Real `1080×2340` edge-bleed phone proportions traversed by macro zoom/tilt (no squashed square iPad boxes), authentic Light/Dark chrome, SVG tails, dials, and layered depth
- **Non-Latin / CJK & Emoji Glyphs:** Verify Hangul, Kanji, and OS emojis render cleanly (zero missing tofu boxes `□□□`) using installed fonts like `Noto Sans CJK KR` on pre-flight stills

### Truthful QA profile (by declared motion budget)

QA honours storyboard-declared exceptions — it must not veto the target style
(holds, voids, black tails, cropped lyric planes) nor excuse undeclared slop:

- **Profile:** `continuous` (V≠0, overlap discipline) vs `burst-hold` (bursts +
  declared holds). Dead-air ≤20% runtime, effect-hits ≤2, cropped plane and
  static ending pass only if declared in `exceptions` before render.
- **Sync offset in frames:** reveal/cut vs vocal/beat onset, median reported,
  **fail >3f** (cuts may anticipate onsets 10–80ms when declared). No free
  points: no beat file = no beat score; ±0.15s tolerance is not sync.
- **Loudness:** **−14±1 LUFS integrated, true peak ≤−1 dBTP**. Music-as-master:
  anchored SFX only, −6…−10dB under lead, ducked; silence is punctuation.
- **Loop seam:** first/last frame diff (geometry, background, luminance);
  seam masked by 1–2f flash counts against effect-hit budget.
- **Readability:** canvas-relative min type size, dwell ≥ words÷3.5s (floor
  0.8s), contrast vs background, keyword readable inside cropped planes,
  hero ≥⅓ frame height in Gate 1 stills.
- **Overshoot/settle & colour:** ≈4% UI overshoot (10–15% declared pop only,
  never opacity/colour), one accent per act, clean finish (grain/halation
  OFF unless opted in), keyword-only glow.
- **Sampling honesty:** aspect-preserving sampling (never squash to square
  grayscale), fps high enough to see 1–2f flash/glitch; same-FPS comparisons.
- **Metrics can fail, never pass alone:** automated scores (incl.
  `benchmark --strict`) are a floor check — PASS also requires the Gate 2 /
  final **full watch** with timestamped notes and reference-fidelity check
  against the board (`refs[]` ids resolve; tokens match `tokens.json`).

### Reading visual contrast

QA compares full-frame luma variation with the strongest region in a 4×4 grid at each sample. A small mark on a plain field can carry a shot. Each sample contributes at most ten points before averaging, so occasional high contrast cannot offset long flat stretches. Inspect `visual_contrast.local_detail_samples` for sparse layouts and `weak_samples` for possible washout or intentional fades. A timestamp, noisy patch or bright border can also raise the score. Verify actual text contrast and legibility at delivery size.
