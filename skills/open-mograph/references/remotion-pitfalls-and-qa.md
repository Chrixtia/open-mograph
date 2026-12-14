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

## 2. Honest Anti-PowerPoint QA Protocol

Run `open_mograph_cli.py qa` after every render:
```bash
python3 scripts/open_mograph_cli.py qa out/final.mp4 --fps 15 --center 0.5 --max-static-run 6 --strict
```

### Why Center-Crop Auditing Matters
A slowly shifting background gradient or bottom audio waveform can push full-frame `near_static` to `0%` while the **main headline or UI card in the center sits frozen dead**. `open_mograph_cli.py qa` checks:
- **Full Frame AND 50%×50% Center Crop** (`mean_diff`, `near_static_pct`, `mean_jerk`).
- **Same-FPS Comparison Rule:** Never compare a `10 fps` metric to a `30 fps` or `15 fps` metric—always compare reference vs output at identical `--fps`.
- **Dead-Stop Run Detection:** Flags any span where center crop stays below `thresh` longer than `--max-static-run` samples.
- **Black-Flash Detection:** Flags isolated dark frames (`luma < 8`) flanked by normal frames (`> 40`).
- **Asymmetric Edge-Bleed Detection:** Flags camera shake/tilt clips exposing pure-black canvas borders.

### Visual Contact Sheet Checklist
Always visually inspect `open_mograph_cli.py sheet out/final.mp4 out/sheet_2fps.png --fps 2` (plus a `6 fps` strip across transitions) for:
- Clipped text near safe margins (`>= 6%` padding on all sides)
- Unintended font fallbacks widening rows
- Blank Three.js WebGL frames
- Overblown `DeepGlow` washing out legible glyphs
- **Scene Uniqueness Audit:** Zero repeated hero UI components or recycled templates across acts (every scene introduces a bespoke 1-of-1 visual surface)
- **Authentic OS Chrome, Tall `9:19.5` Macro & Cross-App Depth:** Real `1080×2340` edge-bleed phone proportions traversed by macro zoom/tilt (no squashed square iPad boxes), authentic Light/Dark chrome, SVG tails, dials, and layered depth
- **Non-Latin / CJK & Emoji Glyphs:** Verify Hangul, Kanji, and OS emojis render cleanly (zero missing tofu boxes `□□□`) using installed fonts like `Noto Sans CJK KR` on pre-flight stills
