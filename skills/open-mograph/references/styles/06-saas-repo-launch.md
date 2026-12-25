# Style Blueprint 06 — SaaS & Open-Source Repo Launch Trailers

Use this blueprint for product trailers, developer tool launches and README films. Choose a change you can prove inside the product. The [repo-launch starter](../finished-video-starters.md#product-proof) shows a request moving from the inbox through assignment and holds on the result. Use tilted terminal or browser framing when it helps the viewer follow the action.

---

## Visual DNA & Code-Grounded Factuality

- **Rule #1 of Repo Launch Videos (Zero Hallucinated Metrics):** Every CLI command, star/test metric, API snippet, or benchmark shown on screen **MUST be read straight from the target project's `README.md`, `package.json`, source files, or test output**. Never invent benchmark numbers or fake feature claims.
- **Product identity.** Read the real interface, README and brand tokens before choosing stage colors or type.
  - Carry a distinctive element from the product into the opening. Use only evidence the project supports.
  - Choose code typography for glyph discrimination and real line length. Match the verified theme and document any substitutions.

---

## Signature 4-Act Launch Structure (`15s–24s` @ `60 fps`)

1. **Act 1.** Show the real friction the project resolves. Use the visual property that will survive into the demo. Choose type and framing from the product.
2. **Act 2 — Tilted 3D Terminal / IDE Dive (`3.0–7.5s`):** Oblique `<Stage3D>` glass terminal card (`rx: 8°`, `ry: -14°`, `<GlossyFloor />`) typing the actual install/CLI command via `<CursorTypewriter>` (`charsPerSec: 32`) + live animated terminal output lines appearing staggered on beat, ending in an `evalLockedOpticalZoom` dive straight into the output window.
3. **Act 3 — Architecture / Interactive Product Tour (`7.5–12.5s`):** Distinct 1-of-1 UI surface (never reuse the terminal card!)—e.g. a split live preview card with cursor drag interacting with a control/chart (`<KineticChart>` or animated API response pill) + rack-focus elevated callout chip (`Layer3D z: +48`).
4. **Act 4 — Verified Proof & CTA Lockup (`12.5–15.0s`):** `<AnimatedCounter>` displaying real verified stats (e.g. `100% pass`, `MIT`, exact install command `npx ...`), expanding via clean portal into crisp final wordmark (`<TurbulentReveal>`).

---

## Camera & Match-Cut Rig Pattern

```tsx
const cam = evalCameraRig3D(f, [
  {s: 0, e: 48, rx: 10, dry: -16, zoomFactor: 1.06, ez: AE_EASE.aeFlowTail},
  {s: 36, e: 120, dx: -140, dy: 30, dry: 24, zoomFactor: 1.18, ez: AE_EASE.aeFlowMid},
], {focalLength: 1080}, {
  autoBank: {gain: 0.07, maxDeg: 4},
  lockedZooms: [{s: 132, e: 168, fromFocus: {x: 180, y: 20}, toFocus: {x: 180, y: 20}, fromZoom: 1, toZoom: 3.2, ez: AE_EASE.expoIn}],
});
```

---

## Procedural SFX & Anti-Patterns

- **SFX.** Pick the input or output that proves the feature. A single quiet keystroke may earn the reveal. Skip simulated typing when the real result is the point. Keep voice clear.
- **Anti-Patterns:** Developer debug labels pretending to be UI copy (`60 FPS LIVE`, `STYLE 01 //`), generic SaaS bento blobs with illegible `9px` filler text, idle cursor holds `> 0.6s`, or crossfade black flashes between light/dark acts.

## Prove a change inside the product

Study the close views of working screens in [Introducing the new Linear](https://www.youtube.com/watch?v=cqUgMrqNsog). For a triage feature, start on a real unassigned issue, follow the pointer into the owner picker and return to the same row with its new owner. Keep the issue title visible across the move. Remove the headline for one review pass and check the benefit is still visible.
