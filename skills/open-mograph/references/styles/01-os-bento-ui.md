# Style Blueprint 01 — OS / Bento / Glass UI Kinetic

Inspired by Apple Dynamic Island product films, authentic iOS 17/18 system workflows, and macOS tilted 3D UI edits.

> **1-of-1 OS Surface Rule:** Never reuse the same UI container across two scenes in one edit (e.g., never repeat a Music card in Act 1 and Act 6, or reuse a generic Photo card across multiple acts). Every scene must showcase a **distinct native OS app or system surface**.

---

## Visual DNA (Authentic Apple HIG Contrast)

Avoid "single dark box floating on a blank beige/grey solid background." Fill the viewport with rich, layered OS environments blending **full-bleed blurred wallpaper meshes**, **true Light/Dark HIG mode contrasts**, specular glass hairlines, and diagonal sunlight sweeps:

- **iOS Light Mode Tokens:** Canvas `#FFFFFF` / Grouped `#F2F2F7`, Bubble Grey `#E9E9EB`, System Blue `#007AFF`, Red `#FF3B30`, Green `#34C759`, Orange `#FF9500`.
- **iOS Dark Mode Tokens:** Canvas `#000000`, Elevated `#1C1C1E` / `#2C2C2E`, System Blue `#0A84FF`, Red `#FF453A`, Photos Dial Yellow `#FFD60A`, Pink Tapback `#FF2D55`, Hairline `1px solid rgba(255,255,255,0.16)`.
- **Typography:** Bundled `Inter Variable` + `Roboto Flex Variable` (`letter-spacing: -0.025em`) paired with `Instrument Serif` Italic for editorial emphasis (`<CursorTypewriter highlightWord="..." />`).
- **Depth & CPU-Safe Frosted Glass:** Tilt hero 3D planes (`rx: 6–14°`, `ry: -14–16°`) inside `<Stage3D>` with `<SpecularSweep>`. **Crucial VM Performance Rule:** NEVER apply `backdropFilter: blur(...)` inside CSS 3D `preserve-3d`; instead place a 2D blurred wallpaper `<Img>` or animated mesh layer **behind** `<Stage3D>`, and render translucent frosted glass fills (`rgba(..., 0.72–0.88)`) + crisp `1px` specular inner bevels inside the 3D tree.

---

## Edge-Bleed `1080×2340` (`9:19.5`) Tall Phone Macro Architecture

When rendering mobile OS edits inside a `1080×1080` square (or `16:9`) frame, **never shrink the iPhone into a square floating card**:

1. **Seamless Coordinate Plane:** Author scenes inside a `<TallPhoneCanvas>` outer surface bleed of **`1480×2740`** containing the centered **`1080×2340`** authentic iPhone UI layout safe column (no rounded outer bezel border or gap showing blank canvas during steep tilts).
2. **Macro Pan & Tilt Camera Choreography:** Drive `evalCameraRig3D` at **`zoom: 1.15–1.75`**, oblique tilt **`rx: 10°–20°`**, **`ry: -15°–+15°`**, and vertical pan across **`y: -660 → +520`** so the viewer physically travels across top status bar, mid-screen photography/UI, and bottom keyboards/controls edge-to-edge.

---

## Authentic Cross-App & iOS 17/18 UI Anatomy Checklist

When building an OS/app scene, implement genuine platform anatomy—never generic rounded rectangles:

1. **iOS Lock Screen + Dynamic Island:** Real `IosStatusBar` (`9:41`, 4 signal bars, Wi-Fi arcs, battery), expanding black Dynamic Island with live audio bars, bold oversized SF-style date + `9:41` depth clock, frosted bottom **Now Playing Live Activity** bar, notification stacks, and Home Indicator.
2. **Adobe Lightroom Color Mix & Saturation Wheel:** Dark Lr chrome (`#121214` / `#1E1E22`, blue `#31A8FF` badge, live RGB histogram), full-bleed portrait canvas, 8 color-mix dots (glowing selected orange channel), gradient Saturation slider (`0 → -100`), and Color Grading wheel puck moving cleanly to grey center.
3. **Safari / Google Mobile Search + Clear History:** White/grouped search bar with colored Google `G`/magnifying lens, `<CursorTypewriter>` typing live query, recent search pills, rounded Top Hit photo card, and sliding iOS destructive red `"Clear History"` bottom sheet.
4. **iOS Light-Mode iMessage Thread:** Frosted `#F7F7F9` header with `#007AFF` `<` back chevron + unread pill, centered circular contact avatar + `Name ›`, right `#007AFF` FaceTime camera glyph; true `#E9E9EB` / `#007AFF` speech bubbles with **curved bottom SVG tails** and `#FF2D55` **Tapback heart pill**.
5. **Google Translate + Live QWERTY Keyboard:** Authentic 4-color header + Google Blue `Korean ⇄ English` pill switcher, stacked white source & `#1A73E8` translated cards (rendering native CJK scripts via `Noto Sans CJK KR`), embedded photo glimpse, and full-width `IosQwertyKeyboard` with live pressed-key highlights.
6. **iOS Mail Swipe-to-Trash:** Dark grouped inbox list (`"All Inboxes"`, thumbnail row sliding physically left to expose `#FF3B30` red `Trash` swipe action) + pointer slam + optical zoom dive.
7. **Apple Find My 3D Precision Radar:** Dark street vector map (`#0D1014` avenues, green `#30D158` proximity glow) with a raised `Layer3D` circular portrait pin (`z: +70`) + Apple's concentric `0.1 ft · nearby` direction radar.
8. **Apple Music Fullscreen Live Lyrics:** Gently drifting blurred artwork mesh backdrop (`vignette={0}` on `OpticsCompensation` so zero rectangle seams), oversized left-aligned time-synced lyrics transitioning from blurred dimmed lines to fiery glowing active words, and bottom scrubber + Quote / AirPlay / Queue icons.
9. **Instagram Double-Tap Heart & Color Explosion:** Circular creator handle avatar (`@handle · Seoul`), full-bleed color post image, giant popping translucent-to-`#FF3040` center heart + floating mini heart burst, live incrementing likes counter, and caption row.
10. **Tall 16-App iOS 18 Home Screen + Smart Stack + Glass Dock:** Sunlit blurred wallpaper with diagonal volumetric light rays, 2×2 **Photos "Memories" Smart Stack Widget** (right-edge pager dots), 16 vector squircle Apple + third-party app icons in a 4×4 tall grid, dropping Push Notification banner, `Search` pill, and 4-icon Frosted Dock.
11. **Spotify `"Repeat 1"` Canvas → iOS `"slide to power off"`:** Full-bleed edge-to-edge portrait behind Spotify `PLAYING FROM PLAYLIST` header, scrubber, Play/Pause, pulsing `#1DB954` **`Repeat 1` (`🔁1`)** button, transitioning smoothly into Apple's frosted `"slide to power off"` capsule sliding smoothly to dissolve out.

---

## FX Stack & Anti-Patterns
- **FX Stack:** 2D blurred wallpaper backdrop + `<TallPhoneCanvas>` inside `<Stage3D velocityBlur>` + `<SpecularSweep>` + `<CursorTypewriter>` + `<OpticsCompensation>` + `<FilmGrain opacity={0.03} />`.
- **Avoid:** Shrinking phones into boxed `1:1`/iPad cards inside empty margins, repeating the same app/card component across scenes, fake telemetry (`STYLE 01 //`, `60 FPS LIVE`), `backdropFilter: blur()` inside `preserve-3d`, and dead `> 0.6s` holds.

