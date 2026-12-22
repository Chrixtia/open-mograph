# Style Blueprint 03 — 3D Commercial & Studio Product Launch

Built for studio hardware reveals, sleek software-device monoliths, and architectural glass/metal product films powered by `@remotion/three` (`kit/three`), procedural `RoomEnvironment` PMREM softboxes, and synchronized editorial typography.

---

The dark studio setup below is one example. For a bright sweep, matte surfaces, a plate match or an illustrated scene, choose the light, reflections and finish from the reference. Read [VFX and CGI](../vfx-cgi.md) before compositing a model into footage.

## Visual DNA & Materials

- **Studio stage.** Use the material, edge contrast and light direction to choose the backdrop. A reflective object needs an environment such as `<StudioEnvironment intensity={1.25} blur={0.04} />`. Check the silhouette in grayscale.
- **One metal assembly example.** Replace these values with evidence from the product.
  - Anodized obsidian chassis (`metalness: 0.88`, `roughness: 0.24`, `#141418`)
  - Frosted smoked optical slab (`transmission: 0.65`, `roughness: 0.14`, `clearcoat: 1.0`, `ior: 1.5`)
  - Brushed titanium rails/rings (`metalness: 0.94`, `roughness: 0.18`, `#9CA3AF`)
  - Single vermilion signal core (`#FF3B1D`, restrained `emissiveIntensity: 0.65`)
- **Geometry Discipline:** For this chamfered hardware use `RoundedBoxGeometry` (beveled chamfers catching key/rim glints) and smooth chamfered `TorusGeometry` rings—never bare un-beveled boxes or wireframe octahedrons floating in empty black space.

---

## Camera Choreography & 1:1 CSS ↔ Three.js Frustum Parity

`<ThreeStage>` consumes the exact same `CameraRig3D` state object (`toThreeCameraProps`), ensuring foreground CSS typography and background 3D WebGL objects share identical optical projection at `z = 0`:

```tsx
const cam = evalCameraRig3D(
  f,
  [
    {s: 0, e: 70, rx: 14, dry: -32, zoomFactor: 1.16, ez: AE_EASE.aeFlowTail},
    {s: 52, e: 128, drx: -20, dry: 54, zoomFactor: 1.24, ez: AE_EASE.aeFlowMid},
    // Square up orbital yaw/pitch -> 0 deg so 3D slabs match-cut flat into a 2D Swiss grid
    {s: 112, e: 168, drx: 6, dry: -22, zoomFactor: 0.88, ez: AE_EASE.expoSnap},
  ],
  {focalLength: 1080, zoom: 1.0},
  {autoBank: false}
);

<ThreeStage camera={cam} enableVelocityShader shutterAngle={210} background="#0A0A0C">
  <StudioEnvironment intensity={1.25} />
  <StudioLighting rimColorA="#E2E8F0" rimColorB="#FF3B1D" />
  <ProductAssembly f={f} />
</ThreeStage>
```

---

## Signature Motion & Match-Cut Pipeline

1. **Deterministic Frame-Driven Motion (Zero `useFrame` Timers):** Compute all sub-assembly explosions, rotor orbits, and material emissive pulses straight from Remotion `useCurrentFrame()` (`evalSpringTrack`, `AE_EASE`)—never accumulate `delta` inside R3F `useFrame` hooks.
2. **Optional velocity and chromatic shader.** Enable `<ThreeStage enableVelocityShader shutterAngle={210}>` so fast orbital dollies smear highlights radially along `uVelocity` + subtle peripheral RGB separation via [`VelocityShader.ts`](../../scripts/kit/three/VelocityShader.ts).
3. **3D-to-2D Geometric Match Cut:** Drive orbital angles `(rx, ry, rz) -> (0, 0, 0)` on the final 30 frames while aligning a central beveled frame directly with a 2D editorial portal/grid cell of matching pixel ratio (`pixelsPerUnit = 100`).
4. **CPU-Only Headless VM Rendering:** Always pass `--gl=swangle` (or use `open-mograph render --gl=auto`) and `preserveDrawingBuffer: true` (built into `<ThreeStage>`) so headless Chromium never captures blank WebGL frames.

---

## Procedural SFX & Anti-Patterns

- **SFX.** Spot the actual mechanism. Try a short dry snap on a latch, a low hollow knock on a wood enclosure, or silence during a soft light sweep. Match decay to the room. Retain the [sound plan](../creative-direction.md).
- **Anti-Patterns:** Missing reflection sources on polished metal, un-beveled primitive shapes, R3F `useFrame((s, dt) => mesh.rotation.y += dt)` breaking multi-process deterministic chunks, and debug telemetry HUD labels (`3D FRUSTUM PARITY`).

## Connect material to function

The [Glowura serum study by harish.3d](https://www.youtube.com/watch?v=FV6-7cbj_Yc) pairs a dropper macro with the bottle over water. Try following one highlight along a glass edge into a droplet. Use the reflection on the surface below to lead back to the full silhouette. Check that the light direction survives the scale change and the brightest reflection clears the label.
