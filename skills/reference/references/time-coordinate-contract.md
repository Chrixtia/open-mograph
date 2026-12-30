# Composition v1 time, coordinates and color (FND-03)

This contract applies only to the [unified composition data](composition-schema.md), not retroactively to existing storyboard, camera-rig, AE or renderer APIs. The [renderer contract](renderer-contract.md) maps a narrow subset of these conventions and reports unsupported properties. The separate [transform hierarchy](transform-hierarchy.md) evaluates parent chains and precomp instances numerically. No time-remapping, 3D projection, color-managed AE import or visual renderer parity is implied.

## One clock per composition

- `fps` is a positive finite number (at most 1000). Optional `timebase: {numerator, denominator}` denotes an exact rational **frames per second** with positive integers up to 2^31−1. When present, `fps` must equal the numeric quotient (e.g. 30000/1001, not rounded 29.97). It is never guessed from a decimal. Seconds are elapsed time, not drop-frame timecode.
- All frame positions in one composition (including property keys, layer in/out/start) are zero-based in that containing composition's clock. Subframes and negative times remain authored data. Duration is a positive integer frame **count**; display interval is [0, durationInFrames), and the last displayed frame is count−1.
- A layer is active at [inFrame, outFrame) unless disabled. It is not automatically clamped to the composition range. Out must exceed in. startFrame is when unstretched source time zero occurs, default 0; trimming inFrame does not shift source timing. A precomp has its own fps; convert via seconds using `compositionToSourceFrame`. Layer stretch/remap and evaluation are future features.
- Engine helpers `framesToSeconds`, `secondsToFrames`, `convertCompositionFrame` and `compositionDurationSeconds` use IEEE-754 doubles. Explicit rounding modes are exact (default, unquantized), floor, ceil or nearest (ties toward positive infinity). Discrete conversion recognizes exact frame-boundary seconds from the same clock, not an arbitrary epsilon. Floor/ceil also distinguish adjacent representable seconds when multiplication rounds them to the same integer frame. Overflow/non-finite results are errors. Do not treat these helpers as integer timecode or infinite-precision arithmetic.

## Coordinates, anchor and pixel aspect

- Width and height count sample pixels; pixelAspectRatio optionally specifies physical pixel width ÷ height (0.001–1000, default 1). Display extent is width × pixelAspectRatio by height before resampling. Storage coordinates remain sample pixels. Import non-square pixels explicitly; no automatic resampling.
- Composition edges are (0,0) through (width,height); x right, y down, pixel centers at (i+0.5,j+0.5). Normalized coordinates divide by width/height, not width−1 or display extent; outside-canvas positions are legal and never clamped.
- Local anchor, path vertices and tangent offsets are authored sample-pixel values in layer-local coordinates. Position is in parent space (composition space if unparented). Scale is a percentage (100 = unchanged, negative = mirror); 2D rotation in degrees, positive clockwise. Opacity is percent, 0 transparent to 100 opaque. Out-of-range authored numeric values are preserved; renderer policy must be explicit, not imposed by data validation.
- Single 2D transform: position + R(rotation) × (scale / 100) × (point − anchor), evaluated by `transformCompositionPoint2D`. It maps the anchor exactly to position. Parent chains and skew are not evaluated here.
- 3D composition axes: x right, y down, z away from viewer; z=0 is composition plane. A 3D rotation vector denotes degrees around fixed parent x, y, z axes, applied X then Y then Z in that order (right-hand rule in authored axes); camera orientation/order conversion is a renderer responsibility. Scale components are percentages. A 2D property is not silently promoted to a 3D one.
- `compositionToCentered3D` and inverse map a point (not a direction or camera rotation) to a right-handed centered space with x right, y up, z toward viewer, via [(x−width/2)×PAR/ppu, (height/2−y)/ppu, −z/ppu]. pixelsPerUnit defaults to 100. This is a basis/units conversion, not the existing camera rig or a projection. A backend must account for origin, PAR, rotations, normals, camera and hierarchy explicitly.

## Color and alpha

- Authored color values are straight (unassociated) normalized SDR sRGB RGBA, each channel in [0,1]. Alpha is linear coverage, not gamma-encoded. This specifies interpretation of v1 data; it does not change the source AE project working space or approximate HDR/profile-managed colors.
- `compositionColorToLinear` decodes sRGB with the standard piecewise transfer then premultiplies linear channels by alpha, matching the existing [VFX buffer pipeline](../scripts/kit/vfx.ts). `linearToCompositionColor` reverses it for valid associated SDR, returning transparent black at alpha=0 (hidden RGB is lost at association); invalid/HDR/emissive channels are rejected rather than clipped. Keep original authored straight values for editing. The VFX pipeline supports separate over-range float compositing; don't use this strict SDR boundary to represent HDR.
- Use linear premultiplied buffers for compositing and convert only at the display boundary. Neither this helper nor the schema runs color management, effects, interpolation or renderer adapters.

## Small numeric example

An original 720×480 sample-grid composition with PAR 4/3 and 30000/1001 fps:

```ts
import {
  framesToSeconds, compositionDisplaySize, compositionPointToNormalized,
  compositionToCentered3D, compositionToSourceFrame, transformCompositionPoint2D,
} from '@open-mograph/engine/composition-space';

const comp = {width:720, height:480, pixelAspectRatio:4/3,
  fps:30000/1001, timebase:{numerator:30000, denominator:1001}};
framesToSeconds(30, comp); // 1.001 seconds
compositionDisplaySize(comp); // [960, 480]
compositionPointToNormalized([360,240], comp); // [0.5, 0.5]
compositionToCentered3D([0,0,100], comp); // [-4.8, 2.4, -1]
compositionToSourceFrame(30, 0, comp, {fps:24}); // 24.024 source frames
transformCompositionPoint2D([10,20], {anchor:[10,20],position:[360,240],
  scale:[125,100],rotation:90}); // [360, 240]
```

The optional clock and PAR fields are additive to v1; original v1 documents without them validate with their original numeric fps and default square pixels. Older strict validators will reject the newly added fields: reader negotiation/migration belongs to FND-05. Tests cover external schema, clock/rounding, coordinate inverses, anchor semantics, color conversion and comparison with existing VFX math. Validate project data with `validate-composition` / MCP `validate_composition`. No renderer behavior is changed.
