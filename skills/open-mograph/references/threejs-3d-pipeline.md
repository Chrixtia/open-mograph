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

## 3. Choose light and material from the shot

Start with [VFX and CGI](./vfx-cgi.md) for integration, or [03](./styles/03-3d-commercial-product.md) for a studio product example. Match shadow direction, emitter size and reflections. A graphic silhouette can deliberately use an unlit material. A rough dielectric, polished metal and translucent shell respond differently to the same lighting.

- Supply reflection sources for metallic surfaces. A matched environment, authored light cards or `<StudioEnvironment intensity={1.2} />` are options. The included room uses PMREM. Use `<StudioLighting />` only when its fixed arrangement and colored rims fit the brief. Author custom lights for other setups.
- For a portable HDR set, see [the light map generator](./vfx-cgi.md#7-use-the-bundled-tools). In Three.js r172 use `RGBELoader`, set the texture’s mapping to `EquirectangularReflectionMapping` and attach it to the scene’s `environment`. Keep `background` separate. Compare the object at one fixed pose with each map. A scene environment alone supplies no shadow map for `ShadowMaterial`.
- Use the [material's texture conventions](https://threejs.org/docs/pages/MeshStandardMaterial.html). Keep roughness, normals and metalness as data. Bevel an edge when the physical object calls for a chamfer. Check the silhouette with a neutral material.
- For an isolated element, choose `background={null}`. This skips the velocity shader by default and removes the opaque background. Keep a transparent renderer all the way to the output. The default opaque stage retains the existing post effect. Set `enableVelocityShader={false}` for clean opaque plates. The optional smear approximates camera motion, including peripheral color separation on opaque stages. It cannot recover individual object velocities.
- [Drive animated values by frame](https://www.remotion.dev/docs/three-canvas). A second draw of the same frame must give the same result. For a transparent contact shadow over a separate backplate, adapt the ground position and light extent to the shot. Shadow maps require a shadow-casting light, geometry and a receiver.

```tsx
<ThreeStage camera={cam} background={null} shadows>
  <directionalLight castShadow position={[3, 5, 4]} intensity={2} />
  <mesh castShadow position={[0, 0.5, 0]}>
    <sphereGeometry args={[0.5, 48, 32]} />
    <meshStandardMaterial color="white" roughness={0.6} />
  </mesh>
  <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[10, 10]} />
    <shadowMaterial transparent opacity={0.35} />
  </mesh>
</ThreeStage>
```

Inspect the alpha over a contrasting background. Check that hiding the light removes its shadow, the contact patch stays attached, the frame corners are transparent and the plate has no unintended vignette.

---

## 4. Headless Linux Rendering Flags

Always verify GPU/WebGL support before rendering:
```bash
npx remotion gpu
```
- With GPU / ANGLE support: `--gl=angle`
- On headless CPU-only Linux VMs / containers: `--gl=swangle` (Remotion 4 software ANGLE/SwiftShader) or `--gl=swiftshader` depending on Remotion minor version.
- Keep `--concurrency` at or below physical VM core count (e.g., `--concurrency=2` on 2-core VMs).
