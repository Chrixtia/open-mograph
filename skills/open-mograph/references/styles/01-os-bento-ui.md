# Style Blueprint 01 — OS / Bento / Glass UI Kinetic

Inspired by Apple Dynamic Island product films, authentic iOS 17/18 system workflows, and macOS tilted 3D UI edits.

> **1-of-1 OS Surface Rule:** Every scene showcases a **distinct native OS app or system surface**; repeating a hero is legal only as loop/reprise with a **new state/mechanic** (Mandate 5), never an identical re-mount.

---

## Visual DNA (Authentic Apple HIG Contrast)

Avoid "single dark box floating on a blank beige/grey solid background." Fill the viewport with rich, layered OS environments blending **full-bleed blurred wallpaper meshes**, **true Light/Dark HIG mode contrasts**, specular glass hairlines, and diagonal sunlight sweeps:

- **iOS Light Mode Tokens:** Canvas `#FFFFFF` / Grouped `#F2F2F7`, Bubble Grey `#E9E9EB`, System Blue `#007AFF`, Red `#FF3B30`, Green `#34C759`, Orange `#FF9500`.
- **iOS Dark Mode Tokens:** Canvas `#000000`, Elevated `#1C1C1E` / `#2C2C2E`, System Blue `#0A84FF`, Red `#FF453A`, Photos Dial Yellow `#FFD60A`, Pink Tapback `#FF2D55`, Hairline `1px solid rgba(255,255,255,0.16)`.
- **Typography:** Bundled `Inter Variable` + `Roboto Flex Variable` (`letter-spacing: -0.025em`); **UI-native type inside app acts** (hierarchy from container, no forced serif pairing), `Instrument Serif` Italic only for editorial emphasis outside native UI (`<CursorTypewriter highlightWord="..." />`).
- **Depth & CPU-Safe Frosted Glass:** Tilt hero 3D planes (`rx: 6–14°`, `ry: -14–16°`) inside `<Stage3D>` with `<SpecularSweep>`. **Crucial VM Performance Rule:** NEVER apply `backdropFilter: blur(...)` inside CSS 3D `preserve-3d`; instead place a 2D blurred wallpaper `<Img>` or animated mesh layer **behind** `<Stage3D>`, and render translucent frosted glass fills (`rgba(..., 0.72–0.88)`) + crisp `1px` specular inner bevels inside the 3D tree.

---

## Pure 2D Full-Bleed Morph & Macro Follow Mode (Standard)

When creating **Pure 2D** UI or social-app edits without perspective skew, stay **strictly orthographic (`0°` 3D tilt)** while driving full-screen macro camera travel:

1. **Always Google-Verify Real App References First:** Look up exact current layouts, top/bottom nav bars, reaction pills, icons, and brand hex codes (`Instagram`, `Duolingo #131F24/#58CC02`, `Facebook #F0F2F5/#1877F2`, `Discord #313338/#5865F2`, `YouTube #0F0F0F/#FF0000`, `X #000000/#1D9BF0`) before authoring—plus crisp vector SVG icons or overlay PNGs so UIs look native.
2. **Full-Bleed Native Screens (Ban Floating Boxed Cards):** NEVER trap an app UI inside a rounded `820×820` floating container card floating over blank pastel margins! Every app act MUST fill `100%` of the viewport edge-to-edge (at native mobile/web canvas density) so camera motion glides directly inside the real interface. *(Sole exception: the parameterised floating-on-void staging mode in [reference-ae-edit-grammar](../reference-ae-edit-grammar.md) §2 — flat void, system-component hero, never-static drift.)*
3. **Mandatory Subject-Follow Macro Camera (`evalFollowCamera2D`):** Never leave the camera parked at static `1.0×`! Stay macro-zoomed (`1.4×–2.6×`) directly on active elements—panning left-to-right across newly typed lyrics or Duolingo chips, diving onto double-tap hearts / Subscribe buttons / Reaction popovers—and zooming (`2.5×–3.0×`) through UI portals cleanly into the next full-bleed app inside `<Stage2D>`.
4. **Zero Perspective Skew & Zero Slide Cuts:** Zero `<Stage3D>`, `perspective`, `rotateX`, `rotateY`, or horizontal slide cuts; use `evalMorphBox` / `lerpHexColor` for sub-element detach/split/merge transitions (`1 → N`, `N → 1`).

---

## Edge-Bleed `1080×2340` (`9:19.5`) Tall Phone Macro Architecture (Opt-In 3D)

When rendering mobile OS macro edits with oblique 3D tilts inside a `1080×1080` square (or `16:9`) frame, **never shrink the iPhone into a square floating card**:

1. **Seamless Coordinate Plane:** Author scenes inside a `<TallPhoneCanvas>` outer surface bleed of **`1680×2940`** (`PHONE_BLEED = 300`) containing the centered **`1080×2340`** authentic iPhone UI layout safe column with `84–104px` inner safe horizontal padding so oblique tilts never clip edge icons or characters.
2. **Macro Pan & Tilt Camera Choreography:** Drive `evalCameraRig3D` at **`zoom: 1.04–1.35`**, oblique tilt **`rx: 9°–15°`**, **`ry: -14°–+14°`**, keeping the primary lyric/action safely centered throughout its vocal window rather than panning past it mid-phrase.
3. **No-`marginTop: auto` Void Rule:** Never push a bottom `IosQwertyKeyboard`, Dock, or toolbar down with `marginTop: 'auto'` inside a `2340px`-tall flex column—it creates huge white/grey empty voids under short threads. Always stack composer bars and keyboards with explicit `marginTop: 20–32px` directly beneath the active content.

---

## Elevated `Layer3D` Rack-Focus Pattern (Dense UI Isolation)

When rendering dense grids (16-app Home Screen), typing keyboards, or modal sheets inside `<Stage3D>`, isolate the foreground focal subject onto raised `Layer3D` planes while softening peripheral UI with standard `filter` blur (never `backdropFilter` inside CSS 3D):

```tsx
<Stage3D camera={camera} background="transparent" overscan={1.04}>
  {/* Background Plane (z=0): blurred 4x4 Home Screen / keyboard chrome */}
  <Layer3D x={0} y={0} z={0}>
    <TallPhoneCanvas background="#E27125">
      <div style={{ filter: 'blur(5.5px) brightness(0.84)' }}>{homeIconGridAndDock}</div>
    </TallPhoneCanvas>
  </Layer3D>

  {/* Raised Foreground Hero #1 (z=56): crisp notification banner */}
  <Layer3D x={0} y={-875} z={56}>
    <PushBanner width={780} copy="remember this moment" />
  </Layer3D>

  {/* Raised Foreground Hero #2 (z=44): centered Smart Stack widget */}
  <Layer3D x={0} y={-490} z={44}>
    <MemoriesSmartStack size={476} />
  </Layer3D>
</Stage3D>
```

---

## Authentic Cross-App & iOS 17/18 UI Anatomy Checklist

When building an OS/app scene, implement genuine platform anatomy—never generic rounded rectangles:

1. **iOS Lock Screen + Dynamic Island:** Real `IosStatusBar` (`9:41`, 4 signal bars, Wi-Fi arcs, battery), expanding black Dynamic Island with live audio bars, bold oversized SF-style date + `9:41` depth clock, frosted bottom **Now Playing Live Activity** bar, stacked notifications, and Home Indicator.
2. **Adobe Lightroom Color Mix & Saturation Wheel:** Dark Lr chrome (`#121214` / `#1E1E22`, blue `#31A8FF` badge, live RGB histogram), full-bleed portrait canvas, 8 color-mix dots (glowing selected orange channel), gradient Saturation slider (`0 → -100`), Color Grading wheel puck moving cleanly to grey center, and subtly softened secondary readouts (`Hue`/`Luminance`).
3. **Safari / Google Mobile Search + Clear History:** White/grouped search bar with colored Google `G`/magnifying lens, `<CursorTypewriter>` typing live query dead-center at scene entry, recent search pill, rounded Top Hit photo card preserving the lyric below pan, and sliding iOS destructive red `"Clear History"` bottom sheet with blurred header backdrop.
4. **iOS Light-Mode iMessage Thread:** Frosted `#F7F7F9` header with `#007AFF` `<` back chevron + unread pill, centered circular contact avatar + `Name ›`, right `#007AFF` FaceTime camera glyph; true `#E9E9EB` / `#007AFF` speech bubbles with **curved bottom SVG tails**, `#FF2D55` **Tapback heart pill**, and softly blurred (`3.2px`) bottom composer & keyboard.
5. **Google Translate + Live QWERTY Keyboard:** Authentic 4-color header + Google Blue `Korean ⇄ English` pill switcher, stacked white source & `#1A73E8` translated cards (rendering native CJK scripts via `Noto Sans CJK KR`) with no cheesy fake badges, and softly defocused `IosQwertyKeyboard` highlighting typed keys.
6. **iOS Mail Swipe-to-Trash:** Dark grouped inbox list (row sliding `-195px` left keeping title unclipped while exposing `#FF3B30` red `Trash` button) + blurred neighbor inbox rows + pointer slam + optical zoom dive.
7. **Apple Find My 3D Precision Radar:** Softly blurred (`2px`) dark street vector map (`#0D1014` avenues, green `#30D158` proximity glow) beneath sharp pulsing radar rings, raised `Layer3D` circular portrait pin (`z: +64`), and Apple's `0.1 ft · nearby` direction sheet.
8. **Apple Music Fullscreen Live Lyrics:** Gently drifting blurred artwork mesh backdrop (`vignette={0}` on `OpticsCompensation` so zero rectangle seams), oversized time-synced lyrics locked cleanly center-frame across the full beat, blurred adjacent lines (`3.2px`), and softened scrubber + Quote / AirPlay / Queue icons.
9. **Instagram Double-Tap Heart & Color Explosion:** Softened top nav bar, `@handle · Seoul` creator avatar, color post image preserving full head framing, giant popping gradient-to-`#FF3040` center heart + rising mini hearts, live incrementing likes counter, and editorial caption row.
10. **Tall 16-App iOS 18 Home Screen + Rack-Focus Smart Stack:** Sunlit blurred wallpaper + `5.5px` defocused 16-app grid behind elevated `<Layer3D>` Push Notification banner (showing the active lyric or headline) and centered 2×2 **Memories Smart Stack** cycling full-color photos on beat.
11. **Spotify `"Repeat 1"` Canvas → iOS `"slide to power off"`:** Full-bleed golden-hour canvas behind Spotify controls, pulsing `#1DB954` **`Repeat 1` (`🔁1`)** icon, and expanded focal Live Lyrics card transitioning smoothly into blurred backdrop behind Apple's frosted `"slide to power off"` capsule sliding continuously to warm cream dissolve.

---

## FX Stack & Anti-Patterns
- **FX Stack (clean finish default):** 2D blurred wallpaper backdrop + `<TallPhoneCanvas>` inside `<Stage3D velocityBlur>` + raised `<Layer3D>` focal planes + `<SpecularSweep>` + `<CursorTypewriter>` + `<OpticsCompensation>`. **Grain OFF, halation OFF** (opt-in only), glow keyword-only, shadow void-mode only. House constants: ≤9 named curves, ≈4% overshoot, anticipation/stagger per [motion-physics](../motion-physics-and-curves.md); SFX music-as-master, anchored accents only.
- **Avoid:** Shrinking phones into boxed `1:1`/iPad cards inside empty margins, `marginTop: 'auto'` voids on `2340px` flex columns, scrolling hero lyrics off-screen mid-beat, uniform unblurred density across 16 icons/keyboards, `backdropFilter: blur()` inside `preserve-3d`, undeclared dead holds (declared/budgeted holds and void staging are legal — Mandates 1/8), and grain/halation left on by default.

## Keep the active surface in view

Study [Elio Khattar’s Dynamic Island reveal](https://www.youtube.com/watch?v=rMBopDh_Vsw). Try moving from a compact timer to an expanded control. Keep the digits on one baseline while the container grows, reveal controls inside the new bounds, then collapse to the updated time. Scrub backwards to catch a jump between the two layouts.
