# Three.js + `@remotion/three` 3D Commercial Pipeline

Use `@remotion/three` when an edit calls for real 3D geometry, PBR metallic/glass reflections, volumetric rim lights, or orbital camera moves that CSS 3D cards cannot pull off convincingly.

---

## 1. Golden Rules for Deterministic Three.js in Remotion

1. **NEVER animate inside `useFrame((state, delta) => ...)`:** Remotion renders frames out-of-order across parallel headless browser tabs. Any animation driven by `delta` or `clock.elapsedTime` will jitter, freeze, or break scrubbing.
2. **Drive EVERY transform, light, camera, and shader uniform directly from `useCurrentFrame()`** (passed down or read inside `<ThreeCanvas>`).
3. **Pass explicit `width` and `height` to `<ThreeCanvas>`** (`<ThreeStage>` handles this automatically via `useVideoConfig()`).
4. **Always pass `layout="none"`** if mounting a `<Sequence>` inside `<ThreeCanvas>`, otherwise Remotion injects an illegal `<div>` into R3F's reconciler.
5. **Enable `preserveDrawingBuffer: true`** on WebGL context so Chromium screenshot capture never grabs cleared blank frames.

---

## 2. Frustum Parity Between CSS 3D & Three.js

`<ThreeStage>` syncs automatically with `evalCameraRig3D()` via `toThreeCameraProps(state, viewport, pixelsPerUnit)`:
- Vertical FOV is computed from CSS focal length & optical zoom:
  $$\text{fov} = 2 \cdot \arctan\left(\frac{H / 2}{\text{focalLength} \cdot \text{zoom}}\right)$$
- That lets you composite crisp CSS/SVG HUD reticles, `DeepGlow` labels, and `Layer3D` callouts directly over a Three.js hero object while tracking the exact same 6-DOF camera trajectory!

---

## 3. Studio Reflections, Lighting & Beveled Geometry Recipe

To avoid flat "plastic/void" 3D geometry:
- **Always mount `<StudioEnvironment intensity={1.2} />`** inside `<ThreeStage>` (`THREE.PMREMGenerator` + `RoomEnvironment`). Without an environment map, metallic and dark clearcoat surfaces reflect dead black outside directional lights.
- **Pair with `<StudioLighting />`** (diagonal soft key directional light + balanced cool/accent rim lights).
- **Use beveled geometry (`RoundedBoxGeometry`)** instead of sharp un-chamfered primitives: layer brushed obsidian plates (`metalness: 0.85, roughness: 0.24`), frosted translucent glass slabs (`transmission: 0.65, roughness: 0.18, ior: 1.5, thickness: 0.4`), and subtle glowing core accents.
- Enable `enableVelocityShader` on `<ThreeStage>` so rapid orbital swings trigger WebGL directional velocity smear and subtle lens chromatic aberration.

---

## 4. Headless Linux Rendering Flags

Always verify GPU/WebGL support before rendering:
```bash
npx remotion gpu
```
- With GPU / ANGLE support: `--gl=angle`
- On headless CPU-only Linux VMs / containers: `--gl=swangle` (Remotion 4 software ANGLE/SwiftShader) or `--gl=swiftshader` depending on Remotion minor version.
- Keep `--concurrency` at or below physical VM core count (e.g., `--concurrency=2` on 2-core VMs).
