# Style Blueprint 07 — Vertical `9:16` Shorts, Reels & TikTok

Engineered for `1080×1920` (`9:16`) mobile-first vertical edits with aggressive `0–1.5s` retention hooks, strict platform UI safe-zone clearance, beat-locked kinetic captions, and continuous `2.0–3.5s` visual resets.

---

## Mandatory `1080×1920` Platform Safe Zones

Every vertical platform (YouTube Shorts, Instagram Reels, TikTok) overlays translucent navigation chrome, right-rail engagement buttons, and bottom descriptions/audio pills over the video frame. **Never place primary titles, kinetic captions, or focal UI cards inside covered zones:**

- **Top Safe Margin (`y: 0..220 px`):** Keep clear for Shorts/Reels status bar, Following/For You header, and camera/search icons.
- **Bottom Unsafe Overlay (`y: 1580..1920 px` — bottom `340 px`):** Covered by account handle, multi-line caption, audio ticker, and progress bar. Keep captions strictly above `y = 1480 px`.
- **Right Rail Unsafe Column (`x: 920..1080 px` — right `160 px`):** Covered by Like / Comment / Share / Remix buttons (`y: 950..1620 px`).
- **Golden Hero Zone:** Center-weighted **`920×1180`** box spanning `x: 64..920 px`, `y: 260..1440 px`. Verify every caption & visual anchor inside this box using `verifyViewportVisibility(..., {width: 1080, height: 1920}, /* custom or inner box check */)` and `<AutoFitText maxWidth={820} />`.

---

## Retention Pacing & Beat Reset Architecture (`60 fps`)

1. **Zero-Latency Hook (`Frames 0–90` / `0–1.5s`):** Start mid-motion on Frame 0 (zero empty black fade-in). Deliver `<ScaleSlamText fromScale={4.0} toScale={1.0} dur={20}>` + punchy `impact` SFX inside the first `1.0s`, locking an unmistakable visual curiosity gap immediately.
2. **2.0–3.5s Visual Reset Cadence:** Switch scene motif cleanly every `120–210` frames (`1-of-1` unique surfaces—e.g. Vertical Kinetic Hook -> Split-Screen Proof / B-Roll Window -> Tall OS Card Macro Glide -> Dynamic Chart Callout -> Punchy Closing Slam).
3. **Chunked Kinetic Captions (`1–4` Words Max per Pop):**
   - Place center-balanced above center (`y: 520–680` or `y: 1120–1320`, never cramped at bottom edge).
   - Pop active word in `Instrument Serif` Italic `#FF3B1D` / `#FACC15` or crisp high-contrast pill with `<DeepGlow mode="css" />` subtle outline for readability over rich footage.
4. **Continuous Micro-Motion (Anti-Retention-Drop):** Keep camera gliding smoothly (`1.04x <-> 1.14x` rhythmic breath + gentle `autoBank` yaw/roll) plus staggered inset cards so `center_crop` `near_static` stays `< 5%`.

---

## Vertical Macro OS Composition (`9:16` Inside `1080×1920`)

Because `1080×1920` matches mobile phone aspect ratio closely, avoid dead vertical letterbox bars:
- Render `<TallPhoneCanvas>` background edge-to-edge (`1480×2400` bleed plane) tilted lightly (`rx: 6°`, `ry: -8°..+8°`) with elevated `<Layer3D z={48}>` hero notifications or split B-roll inset cards framed inside the Golden Zone (`y: 260..1440 px`).

---

## Procedural SFX & Anti-Patterns

- **SFX Cues:** Frame-1 `impact` sub drop on visual hook, crisp `ui_tap` ticks on staggered caption keyword pops, tight stereo `whoosh` (`durationSec: 0.28`) across every 2.5s visual reset.
- **Anti-Patterns:** Subtitles placed at `y > 1520px` (hidden behind TikTok/Shorts UI), `6+` word dense paragraph blocks, `> 1.0s` static talking-head holds without cutaways/b-roll motion, or multi-app horizontal desktop dashboards shrunk unreadable to fit `1080px` width.

## Build density inside a locked crop

Mathias Lynge’s hand-drawn crosswalk study uses accumulating traffic in an overhead view. Try a portrait frame with one open lane through the middle. Introduce a single traveller, add opposing streams and clear a path on the payoff. Keep the crossing fixed. Preview with platform controls overlaid to check that the decisive opening stays visible.
