# Style Blueprint 03 — 3D Commercial & Studio Product Launch

Built on `@remotion/three` (`kit/three`) + procedural `<StudioEnvironment>` softbox reflections + synchronized editorial typography.

## Visual DNA
- **Environment:** Obsidian studio (`#0A0A0C`) illuminated by `<StudioEnvironment intensity={1.2} />` (`THREE.PMREMGenerator` + `RoomEnvironment`) + balanced `<StudioLighting />` so metallic and glass bevels catch authentic studio softbox reflections.
- **Geometry & Materials:** Sculpted beveled assemblies via `RoundedBoxGeometry` (anodized dark obsidian plates, frosted translucent glass slabs with `transmission`/`clearcoat`, brushed titanium lens bezels, and a single restrained `#FF3B1D` vermilion optical core).
- **Foreground Synergy:** Pair 3D slabs with crisp editorial split typography (`Instrument Serif` Italic + `Roboto Flex` expanded) tracking the camera clock.

## Signature Motion & Curve Recipe
1. **Orbital Dolly + Optical Push:** Sweep `ry: -34° → +22° → 0°` and `rx: +14° → -6° → 0°` while pushing optical `zoom` continuously via overlapping `CamMove3D` relays.
2. **GLSL Velocity Smear:** Enable `<ThreeStage enableVelocityShader shutterAngle={210}>` so orbital swings naturally smear specular highlights and trigger subtle peripheral chromatic aberration.
3. **Geometric Match-Cut Alignment:** Square the camera up (`ry → 0°`) in the final frames so 3D slabs flatten cleanly into a 2D Swiss poster grid.

## FX Stack & Anti-Patterns
- **FX Stack:** `<ThreeStage enableVelocityShader>`, `<StudioEnvironment />`, `<StudioLighting />`, `RoundedBoxGeometry`, foreground editorial type, `<FilmGrain>`.
- **Avoid:** Bare unreflected primitives (`octahedronGeometry` + wireframe in `#000000` void), R3F `useFrame` delta timers, or debug telemetry HUDs (`3D FRUSTUM PARITY`).
