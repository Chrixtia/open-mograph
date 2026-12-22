# VFX and CGI in After Effects and Open Mograph

Use this manual across styles. Start with the shot, the available source material and the delivery format. Choose the look separately. VFX can be invisible cleanup, graphic isolation or a visible invention. CGI can supply a single shadow, an object or the whole frame.

**Host boundary.** The AE instructions below describe Adobe After Effects. The kit runs in code, outside AE. Call out the actual host, renderer, plug-ins and any approximations in the handoff. A render from Canvas, Three.js or Blender does not establish that an AE project was opened, rendered or compared pixel for pixel.

## 1. Decide what the shot needs

| Evidence in the shot | Start here | Change course when |
| --- | --- | --- |
| A clean alpha or layered artwork | Interpret its alpha, then use a track matte for occlusion | A colored fringe suggests a wrong matte interpretation or contaminated edge color |
| A distinct screen color | Sample the screen, pull a soft key and isolate spill | The subject shares that color, the screen varies or the shot has glass, smoke or complex motion blur |
| A graphic traveling across a surface | Track one point, two points or a plane, then apply the insert | Parallax between stationary features requires camera reconstruction or separate depth planes |
| A subject against an uncontrolled background | Roto Brush, masks, or an aligned difference matte for a locked shot | Occlusion or large shape changes need new reference frames or manual corrections |
| A change of viewpoint reveals sides, specular reflections or contact | Render real geometry, or import matched CG passes | A flat illustration intentionally uses separate cutouts and optical depth cues |
| Only existing footage needs grading | Match the plate with a targeted correction | An added element needs a matte, reflections, a receiver or a lighting change |

Log the source frame rate, pixel aspect, lens, exposure, transfer function, alpha convention and intended output. Distinguish measured values from estimates. Check the first, most difficult and last frames. Preserve a plate's cadence, framing and camera motion. Where the storyboard only supports 24, 30 or 60 fps, document any conform and verify duration and sync. Keep the original source.

Use the existing scene `refs[]` for evidence and `fx[]` for ordered steps. The validator checks IDs and string shape. It cannot inspect the pixels. Name the actual layers or passes and the comparison that could disprove the plan in `references/SOURCES.md`. For example, test the same edge over black, white and its destination. A shot can use any storyboard style or `hybrid`.

## 2. Set color and alpha before compositing

1. **Inputs.** In AE, check Interpret Footage → Main for Straight (Unmatted) or Premultiplied (Matted With Color). Match the actual matte color. Compare a fractional edge on dark and light solids before applying chokes. [PNG][png] carries straight color. [OpenEXR][exr] conventionally stores associated color, but confirm the exporter. Alpha measures coverage and receives no display gamma.
2. **Color.** Identify the source encoding, working primaries, transform and delivery display. For photographic mixtures use a compatible linear working space at 16 or 32 bpc. Use 32 bpc float for HDR values, emission and over-range arithmetic, and check effect support. AE's **Linearize Working Space** changes processing throughout the project. **Blend Colors Using 1.0 Gamma** changes blending only. Choose at setup. A log plate needs its correct input transform.
3. **Pipeline.** Use Adobe color management or the agreed OCIO configuration. In OCIO record the config/version, input, working space, display/view and output. View once and perform one intended output conversion. Keep depth, IDs, masks and normal/vector data out of display transforms. When reproducing a display-referred illustration, preserve the authored colors and check the final display.
4. **Math.** For linear straight foreground color F and opacity a, associated RGB is f = aF. Over an associated background b of opacity d, output RGB is f + (1 − a)b and output opacity is a + (1 − a)d. Filter associated channels together. For a correction requiring straight RGB, unassociate safely, correct and reassociate. Preserve separate zero-alpha emission until it has been added over the scene. A 50% white edge over opaque black should display near sRGB byte 188 under a simple sRGB view.

[Adobe footage interpretation][interpret] · [Color management][color] · [OCIO and ACES][ocio] · [W3C source over][over]

## 3. Shoot and key a colored screen

**Before shooting.** Choose a screen separated from the wardrobe, object, reflections and expected grade. Compare test frames including hair, reflective edges and motion. Light the screen evenly and separately from the foreground. Check a waveform for gradients, wrinkles and clipped channels. Increase subject separation or flag spill. Light the subject from the direction, elevation, apparent size and color of the destination sources. Capture a clean empty screen, a clean destination plate and useful gray/chrome references when possible. Prefer low compression and adequate chroma sampling. A 4:2:0 delivery copy may already have lost critical edge detail.

**Test the capture format.** Key the same fine edge from the camera original and a delivery copy with the settings locked. Compare the clear pixels immediately beside the subject, the partial edge and the solid interior separately. In the Lift study, reducing color resolution from 4:4:4 to 4:2:0 without a video codec raised mean opacity error on partial pixels from 2.81 to 11.82 percentage points. Leakage on clear pixels averaged 0.03 points across the background and 5.48 points within two pixels of the subject. This test used [FFmpeg sampling][scaler] on a synthetic plate. The values depend on the subject, key and resampling. Upsampling cannot recover discarded detail.

**In AE.**

1. Precompose shared transforms. Mask the surplus screen loosely, outside the full motion and blur envelope. Patch a screen-colored prop with a tracked hold-out from the source. Keep the masks registered to the keyed image.
2. Apply **Keylight + Key Cleaner + Advanced Spill Suppressor** from Image Utilities. With suppression still off, sample a representative patch close to a difficult edge using Keylight's Screen Colour eyedropper. Avoid hotspots and contaminated boundary pixels. Inspect Screen Matte and the combined alpha.
3. Adjust Screen Gain or Screen Balance only as needed. Move Clip Black just far enough to remove residual screen and lower Clip White only enough to fill definite foreground. Preserve gray in hair, soft focus, translucent fabric and motion blur. If no setting preserves both core and edge, use a firm interior and a separate soft perimeter with complementary masks. Inspect the join. Duplicate full-strength edges make them denser.
4. For a separate cleanup and spill chain use the preset's intermediate RGB/matte handoff. Check that just one stage handles despill. Restrict Key Cleaner with a feathered effect mask if hard edges soften. Enable Advanced Spill Suppressor only where contamination remains. Toggle it while inspecting saturated parts of the subject. Repair missing alpha independently of RGB.
5. Check several frames at full size, real time and frame by frame. If color or exposure changes, segment the shot or animate settings and inspect between keys. Test on neutral solids and the final plate. For a flame or light bloom, isolate its emission and add it in linear light. A chroma key cannot infer every transparency from one color.

**When to switch.** A clean static background supports Difference Matte while it stays registered. Noise and moving shadows create false positives. With overlapping colors, use masks or Roto Brush in the Layer panel. Start on a clear base frame, propagate in both directions, correct the first failure, use Refine Edge on fine detail, then freeze segmentation. Inspect fast motion and occlusion after freezing. For authored art choose the alpha or luma source in the Track Matte controls and invert when needed. An opaque grayscale image needs luma, while a transparent cutout usually needs alpha.

[Adobe capture][capture] · [Keying][key] · [Keying effects and preset][preset] · [Foundry Keylight controls][foundry] (Nuke reference for the underlying controls, AE UI above) · [Roto Brush][roto] · [Track mattes][matte]

## 4. Match movement and lens

- **Choose a solve.** A static frame may need no track. One AE track point supplies translation, two can add rotation and scale, and four can drive a corner pin. For a planar insert, use a textured region on the same rigid plane in Mocha AE, set its surface, then apply the corner pin. Track the plane beyond the insert and mask foreground crossings separately.
- **Real parallax.** For stationary features at several depths use 3D Camera Tracker. Select the shot type, discard tracks on independently moving objects, inspect the solve, set the ground plane and origin, then create the camera and an anchor. A tripod pan lacks translation for recovering depth. Compare a grid or small solid attached to the plane at the start, maximum parallax and end. Inspect local sliding even with a low average reprojection error.
- **Optics.** Match horizon, vanishing points, scale and field of view. If distortion is material, undistort for tracking and rendering, then restore it once at the end with sufficient overscan. For square pixels, vertical FOV = 2 atan(height / (2 × focal length in pixels)). A dolly changes parallax. A focal change alters angular coverage. Honor the plate's actual zoom.
- **Time and focus.** Match shutter and timing. At constant velocity, exposure in seconds = shutter angle / (360 × fps). Compare the blur of an edge moving at the same speed. Use native 3D motion samples or a renderer's vector convention when appropriate. Avoid blurring already exposed footage twice. Match focus distance, aperture and bokeh. Examine silhouettes crossing other depths for halos.

[Tracking and Mocha AE][track] · [3D Camera Tracker][solve] · [Camera and light controls][cameras] · [Advanced 3D focus][dof]

## 5. Select the renderer and light the scene

| Need | AE route | Open Mograph or external route |
| --- | --- | --- |
| Flat cutouts, type or a multiplane illustration | Classic 3D, 3D switches and camera, with intentional layer order | Canvas layers, SVG or projected cards |
| Editable model, physically based materials, reflections | Import a supported model such as GLB, check Model Settings and use Advanced 3D. Select an embedded clip under Animation Options → Name when available | Three.js geometry or GLTFLoader, or a rendered sequence |
| Extruded type or shapes | Compare Cinema 4D composition renderer and supported Advanced 3D features | Extruded geometry or a DCC render |
| A Cinema 4D project, simulation or specialist shader | Cineware for .c4d where supported, or render passes externally | Render in the originating DCC and composite the passes |

**Match observable cues.** Read the direction of cast shadows, catchlights, reflected shapes, black level, fill color and highlight width. Compare a gray diffuse object and a reflective one. A larger apparent emitter softens shadows. Broad highlights can also come from rougher material. Change one variable at a time. In a graphic treatment the reference may call for a flat fill, a single hard shadow or no shading.

- **Parallel** gives a common direction, useful for distant sun. **Point** radiates from a location. **Spot** adds cone angle and feather. Match falloff for local practicals. **Ambient** lifts the whole scene without a cast shadow. **Environment** in Advanced 3D uses an image for lighting and reflections. Orient an appropriate HDR/EXR source before adding lights. A matching visible background is separate from the light source.
- A key describes direction, fill controls contrast and a rim can separate silhouettes. Use only the roles the shot motivates. A photographed flat layer already contains its own shading. A 3D switch alone cannot reconstruct its surface normals. For interactive light on a plate, track a localized correction with falloff and occlusion or render a lighting pass.
- **Light and shadow edges.** In an AE Spot light, Cone Feather softens the edge of the illuminated pool. Shadow Diffusion softens the silhouette cast inside that pool. Check both with a caster between light and ground. A change in diffusion alone cannot give metal the reflection of a larger softbox. For that, change what the surface reflects. Use an environment that contains the desired source shape or a renderer with an area emitter.
- **Contact.** Align a 3D solid to the receiving plane below the model, above the plate. Enable shadow casting on the supported light and model. Set the solid's Material Options → **Accepts Shadows → Only**. **Casts Shadows → Only** hides the caster. Check softness, hue, the contact patch and separation as the object rises. Check for intervening 2D layers that split a 3D group. For Environment shadows, ensure the casting box includes the whole move before raising resolution.
- **Materials.** Check scale, pivot, normals, UVs and dependencies on import. Inspect a neutral turntable, then add reflection sources. In glTF the base color and emissive color textures are sRGB. Metallic, roughness and normals are data. Verify glass and extension support with a small test. Keep an externally rendered fallback when the receiving renderer cannot reproduce an important effect.

**Version check.** Adobe's older [model FAQ][faq] and its feature pages describe different releases. The [light guide][shadows] flags Point shadows in Advanced 3D as beta. Verify the installed build and GPU using a light, a caster and a receiver. Use a supported Spot, Parallel or Environment light, a separate shadow pass, or another renderer if needed. Confirm in-engine depth of field and model formats before promising them. Turn off Draft 3D for final checks.

[3D layer interactions][layers] · [Advanced 3D][advanced] · [Model import][model] · [Embedded animations][animation] · [Cineware][cineware] · [Image-based light][ibl] · [Shadow catchers][catcher] · [Area sources][area] · [glTF 2.0][gltf]

**Load a light map in AE.** Set the composition renderer to Advanced 3D. Import a linear HDR or EXR panorama and place it in the composition as a 2D layer. Choose Layer → New → Light → Environment. Under Light Options set Source to the panorama layer. Its visibility normally switches off. Check the direction of a bright patch in a polished surface before adjusting intensity or exposure. Enable Casts Shadows on the environment light if the scene needs contact. Use a separate layer for a visible background. In builds supporting [animated environments][animated-ibl], try a footage layer or precomp for moving illumination. Check that bright values survive import and the chosen working space.

## 6. Integrate rendered passes and finish

1. Get the renderer's pass definitions and a beauty reference. Check resolution, aspect, frame numbering, handles, shutter, camera, alpha association, color transforms and depth units. Keep the untouched beauty for a difference comparison. In AE use EXtractoR for named OpenEXR channels and IDentifier for compatible ID data. Channel names beyond RGBA depend on the exporter.
2. Reconstruct only the documented contributions. Some outputs already include albedo or shadowing. Add disjoint light contributions in linear light. Multiply a shadow ratio only when defined as such. Keep illumination already present in the beauty from being applied twice. A material ID selects pixels for correction. It contributes no light.
3. For an AE 3D scene, precompose it and use 3D Channel Extract where supported. Check a known near surface and a known distant one before setting Black Point and White Point. Adobe's [scene example][depth] shows near white. Its [channel reference][channels] describes Z distance with far white. For haze, transmission in a uniform medium is exp(−density × distance). Use increasing scene distance or deliberately author an approximation. Keep foreground mattes for occlusions. One depth sample cannot separate overlapping glass, hair or motion blur.
4. Match black and white levels, contrast and saturation before adding atmosphere or an optional narrow, motivated light wrap. Inspect in grayscale and RGB. Match edge sharpness, lens response and noise to the plate. For Match Grain sample quiet, well-exposed areas away from texture and edges. Retain clean graphic edges if called for. Review the encoded file for banding and flicker.
5. Render RGB + Alpha with an alpha-capable format and an explicit association when handing off a cutout. Reimport and composite over both black and white. Supply a flattened viewing copy separately. Check frame count, endpoints and sync. Identify any steps verified only by reading documentation.

[EXR and 3D channels][channels] · [Scene depth][depth] · [Transmittance][transmission] · [Match Grain][grain]

**A pass check you can repeat.** In the Iris Cycles study, each of Diffuse, Glossy and Transmission has separate Color, Direct and Indirect channels. For each group multiply Color by the sum of Direct and Indirect. Add the three products and Emission, then compare the result to the renderer's **Noisy Image** before denoising or display conversion. On the 1080-square frame 56 the maximum absolute RGB channel difference was below 0.000005 in scene-linear units. The denoised Combined image has already been filtered and gives a different result. This set filled the frame with opaque geometry and had no volume. Check each renderer's channel definitions, transparency, world visibility and omitted contributions before using that equation elsewhere.

## 7. Use the bundled tools

**Inspect an AE composition.** Put the playhead on a difficult frame and choose File → Scripts → Run Script File. Select [inspect-shot.jsx](../scripts/inspect-shot.jsx). Its read-only report lists the renderer, project color settings, shutter, active camera, lights, top-level layers, footage alpha, ordered effects and track mattes that the host exposes. Hidden matte layers can still control a visible one. Inspect nested comps separately. Unsupported properties can be absent. A setting alone cannot establish a good key, correct color transform or physical contact. The script was tested with mock host objects. Confirm the report against the installed build before relying on it.

[Adobe scripts][scripts] · [Community scripting guide for compositions][comp-api] · [Layers and track mattes][layer-api] · [Lights][light-api] · [Model layers][model-api]

**Make an HDR environment.** A captured environment is useful for matching a location. For a designed set, edit a copy of [studio-lights.json](../scripts/studio-lights.json), then run the [generator](../scripts/light-map.mjs) from the extracted skill with Node 22+. It writes a new 2:1 Radiance HDR panorama.

```sh
node scripts/light-map.mjs scripts/studio-lights.json studio.hdr
node scripts/light-map.mjs my-lights.json test.hdr 1024
```

- The default width is 2048. Set an even width from 64 to 4096. The map is sampled at `origin`, with +Y up, +X at the center and +Z three quarters across from the left. A receiver may orient the panorama differently. Align a single asymmetric source first.
- Each rectangle has a `position`, a `size` of [width, height], a positive `power` and an optional sRGB hex `color`. Use the same units for positions and sizes. Aim with `target` (defaults to the origin) and turn the rectangle in its own plane with `rollDegrees`. The uniform `ambient` is already linear RGB. The provided file describes the Iris study at frame 56. Change the layout, tints and number of sources to fit the shot.
- To isolate apparent size, keep one source. Compare [0.34, 0.42] and [3.4, 4.2] with the same power and position. Look at the reflection in glass and metal. Preserve highlight range. If a tiny source vanishes when filtered, test a larger map and check the receiver's environment resolution.
- The generator uses a [one-sided diffuse emitter][area] with relative radiance proportional to power divided by π times area. It sums overlapping sources and stores linear sRGB as [RGBE][rgbe]. A static [distant environment][infinite] captures directions at one point. It cannot preserve nearby parallax, light blockers, separate diffuse and specular controls or a moving lamp. For those, keep the editable lighting rig or render the needed passes.

**Try a still.** Open the [offline screen key](../scripts/screen-key.html) in a browser. Choose Matte, toggle the clean plate and inspect the balloon cables. Compare Cutout and Composite over black and white. Open **Inspect a pixel** and click an edge, or focus the preview and move with the arrow keys. The magnifier follows the selected view. The readout always shows the original RGB and recovered opacity at the same pixel.

To test another image, open a local sRGB plate, sample a screen pixel and optionally load an aligned empty screen of the same dimensions. Save a straight-alpha cutout or a grayscale matte. Expand **Use these settings on a movie** for the command with the current settings. Substitute your paths, check a matching source frame and inspect changing edges over time. The browser processes the image locally. The packaged skill also includes `scripts/open-mograph-html.min.js` for building offline Canvas work.

**Pull a key from local footage.** The bundled CLI uses the same engine. With Node 22+, FFmpeg and FFprobe, run these commands from the extracted skill. Supply a sampled RRGGBB value and a new destination. The second command reproduces the key on the numbered plates in the Lift motion kit.

```sh
node scripts/open-mograph.mjs key plate.mov output-key --screen 245bd4
node scripts/open-mograph.mjs key Lift/screen lift-key --fps 60 --screen 1ad61a \
  --clean Lift/empty.png --balance 0.32 --black 0.009 --white 0.978
```

- Input can be a movie, a still or a folder of consecutively numbered PNGs such as `0000.png` through `0239.png`. Supply `--fps` only for a folder. Fractions such as `24000/1001` are supported. The optional `--clean` is a registered empty image. The optional `--inside` and `--outside` are fixed grayscale masks with white marking the affected area. All must match the input dimensions. Use animated masks in a compositor or pass new masks to the frame API for a moving subject.
- Import `cutout/000000.png` as a straight-alpha PNG sequence. `matte/` contains the same opacity in grayscale for checking or separate use. Set the footage rate from `key.json`. A nonuniform movie cannot be reconstructed by assigning its average frame rate. Use the original timestamps in `sourceTimesSec` or conform before pulling a key. Keep source audio separately. A complete run writes `key.json` last.
- The command keys decoded 8-bit RGB as sRGB. It preserves stored raster orientation. Check the source rotation and pixel aspect before delivery. Convert log, HDR and other color encodings with the production color pipeline before this SDR path. Check the matte over time and compare color on both dark and light backgrounds.

Use `@open-mograph/engine/vfx`, a scaffold's `./kit/vfx` or the same functions on `window.OpenMograph` in the built Canvas runtime. These deterministic CPU helpers operate on equally sized frames. They implement a small color-difference key, compositing and fog. For Keylight, automatic roto, camera solving, OCIO or EXR decoding, use the relevant host.

```ts
import {decodeRgba, keyScreen, overLinear, encodeRgba} from './kit/vfx';

function composite(source: ImageData, back: ImageData, sample: [number, number, number]) {
  if (source.width !== back.width || source.height !== back.height) {
    throw new Error('Register the two frames first');
  }
  const foreground = keyScreen(source.data, {screen: sample});
  const rgba = encodeRgba(overLinear(foreground, decodeRgba(back.data)));
  const result = new ImageData(source.width, source.height);
  result.data.set(rgba);
  return result;
}
```

- `decodeRgba` and `encodeRgba` convert between straight 8-bit **sRGB** bytes and associated linear sRGB Float32 RGBA. `overLinear(front, back)` retains HDR contributions until the SDR encoding boundary. Convert other spaces before use. Decode the exact frame for the requested time. Read only origin-clean canvases. Cache static passes or pre-render long sequences.
- `keyScreen(bytes, {screen, cleanPlate?, balance?, black?, white?, despill?, inside?, outside?})` returns associated linear RGBA. Sample three sRGB bytes with one dominant primary. An optional registered, opaque clean screen must retain that primary at every pixel. The estimate uses the key channel's excess over a weighted mix of the other channels. Balance 0 uses the weaker channel and 1 the stronger. Tune on a difficult edge. If the subject's key-channel value falls between its other two values, a local starting balance in linear light is (key − low) / (high − low). Skip equal denominators. No single balance handles arbitrary subjects.
- `black` and `white` remap the matte in [0,1], with black strictly below white. `despill` mixes in sampled screen subtraction from 0 to 1 without changing opacity. It cannot remove all reflected light. `inside` restores original pixels and `outside` discards them, one byte per pixel. Existing alpha is respected and outside wins. Mask screen-colored objects. These controls use engine units, independent of AE sliders.
- `trackMatte(frame, mask, 'alpha' | 'luma', invert)` uses associated linear float buffers. Luma here is Rec.709 luminance weighted by coverage. Apply complementary mattes once. `depthFog(frame, distance, density, [r,g,b])` accepts a uniform distance or one finite nonnegative Float32 value per pixel. The fog color is an sRGB byte triplet. Coverage stays unchanged.
- In [ThreeStage][three-stage], use `background={null}` for a transparent plate and `shadows` for shadow maps. Set `castShadow` on the light and meshes and `receiveShadow` on the receiver. A plane with [ShadowMaterial][shadow-material] can catch just the shadow. Transparency disables the velocity pass by default. Drive objects and lights by frame. See the [Three.js workflow][three-guide].

## 8. Test the result without favoring one look

**Keep technical and visual decisions separate.** Use the same output dimensions, frame rate, viewing conditions and review time when presenting alternatives. Compare the opening, difficult motion and landing. Show input, an isolating view (matte, clay, light-only or depth) and result at the same frame. State which parts are authored, photographed, rendered, measured or inferred. Avoid grading a graphic illustration against a photorealism target.

| Failure to look for | Test | Action if it fails |
| --- | --- | --- |
| Opaque specks in clear screen | Inspect the matte outside the motion path | Mask the unused region or match the uneven screen before tightening thresholds |
| Missing strands or thinned blur | Compare the alpha and the edge on light, dark and final backgrounds | Protect the core and retain a separate soft edge |
| Green or blue fringe with correct alpha | Toggle suppression on RGB while holding coverage fixed | Correct the contaminated colors locally |
| Sliding shadow or floating CG | Disable the catcher, then follow the foot and reflection through the move | Recheck ground, tracking, scale and the direction and size of the source |
| Dark outline on an occluder | Compare the visible occluding layer alone against a version also using an inverse matte | Apply the occlusion once. For an ordinary foreground layer its own alpha already hides the layer behind it |
| Haze in front of the wrong object | Compare isolated Z to measured near and far points | Check polarity, units and whether Z was color transformed |

**Why measure the regions separately?** On the [University of Washington blue-screen lion][lion], the bundled key's mean absolute opacity error on pixels with reference alpha between 0.05 and 0.95 was 14.28 percentage points. Thresholding that same key at 0.5 gave 25.47. On reference background pixels (alpha ≤ 0.05) the respective errors were 2.42 and 1.21. These are measurements of one image using a median blue border sample and a single setting. They show why it helps to clean the background separately. They provide no estimate for a new shot or for Adobe Keylight. For moving sources also check chatter, contact, blur and drift at playback speed and frame by frame.

**Three matched frames.** Each row below is one frame. Look across a row to inspect the change. Look down the last column to see three different visual treatments. The examples are original and unranked.

![A balloon on green, its key and the valley composite. A camera under a small key, a broad key and a full studio rig. A whale, the wave matte and the moving print.](../assets/vfx-studies.jpg)

| Study and host | Left | Center | Right | Detail to inspect |
| --- | --- | --- | --- | --- |
| Lift · Canvas · frame 120 | Synthetic screen | Recovered alpha | Valley and burner | Suspension wires against bright and dark areas |
| Iris · Cycles · frame 56 | Small key and world | Broad key and world | All lights | Width of the shadow under the lens |
| Sounding · Canvas · frame 45 | Uncut artwork | Wave coverage | Printed scene | Partial edges where the whale crosses the water |

**Controls in the three studies.** In Lift, compare a single-sample key to an otherwise identical key with a registered empty screen. Mean opacity error across 1,356,072 partially covered pixels over 240 frames fell from 5.71 to 2.78 percentage points. The original silhouette was reserved for measurement. In Iris, increase the size of the rectangular key tenfold along both axes while holding power, view, materials and exposure fixed. The median 10% to 90% brightness transition widened from 2.78 to 21.69 pixels across 19 profiles of the floor shadow. In Sounding, the wave of opacity m leaves a fraction (1 − m) of the whale. Putting that same wave over the already isolated whale would remove another m(1 − m) times its original coverage. The measured mean loss at partial intersections would be 14.06 percentage points. These measurements apply to the specific images and settings above.

<!-- Links checked 2026-12-21 and 2026-12-22. -->
[png]: https://www.w3.org/TR/png-3/
[exr]: https://openexr.com/en/latest/TechnicalIntroduction.html
[interpret]: https://helpx.adobe.com/after-effects/desktop/work-with-footage-items/import-and-interpret-footage-items/importing-interpreting-footage-items.html
[color]: https://helpx.adobe.com/after-effects/desktop/adjust-colors/color-management/color-management.html
[ocio]: https://helpx.adobe.com/after-effects/desktop/adjust-colors/opencolorio-and-aces-color-management/opencolorio-aces-color-management.html
[over]: https://www.w3.org/TR/compositing-1/
[capture]: https://www.adobe.com/creativecloud/video/discover/how-to-use-green-screen.html
[scaler]: https://ffmpeg.org/ffmpeg-scaler.html
[key]: https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/keying/keying.html
[preset]: https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/work-with-keying-effects/keying-effects.html
[foundry]: https://learn.foundry.com/nuke/content/reference_guide/keyer_nodes/keylight.html
[roto]: https://helpx.adobe.com/after-effects/desktop/roto-brush-and-refine-matte/roto-brush/roto-brush-refine-matte.html
[matte]: https://helpx.adobe.com/after-effects/desktop/work-with-transparency-and-compositing/work-with-track-mattes-and-traveling-mattes/track-mattes-and-traveling-mattes.html
[track]: https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/track-motion/tracking-stabilizing-motion-cs5.html
[solve]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/3d-camera-tracker-effect/tracking-3d-camera-movement.html
[cameras]: https://helpx.adobe.com/after-effects/desktop/work-with-layers/camera-layer/cameras-lights-points-interest.html
[dof]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/work-with-3d-scene-depth-data/enable-in_engine-depth-of-field-in-advanced-3d.html
[faq]: https://helpx.adobe.com/after-effects/desktop/import-files/import-and-add-3d-models/faq-3d-model-import-in-after-effects.html
[shadows]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/cast-and-accept-shadows/enable-lights-to-cast-shadows.html
[layers]: https://helpx.adobe.com/after-effects/desktop/work-with-layers/3d-layers/3d-layers.html
[advanced]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/advanced-3d-renderer/advanced-3d-renderer.html
[model]: https://helpx.adobe.com/after-effects/desktop/import-files/import-and-add-3d-models/import-3d-model.html
[animation]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/animate-embedded-3d-model/embedded-3d-model-animations.html
[cineware]: https://helpx.adobe.com/after-effects/desktop/work-with-other-applications/work-with-cinema-4d-and-cineware/c4d.html
[ibl]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/create-realistic-reflections-and-ambient-lighting/image-based-lighting.html
[animated-ibl]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/create-realistic-reflections-and-ambient-lighting/animated-environment-lights.html
[catcher]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/cast-and-accept-shadows/shadow-catchers.html
[area]: https://pbr-book.org/4ed/Light_Sources/Area_Lights
[infinite]: https://pbr-book.org/4ed/Light_Sources/Infinite_Area_Lights
[rgbe]: https://radsite.lbl.gov/radiance/refer/filefmts.pdf
[gltf]: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
[channels]: https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/3d-channel-effects.html
[depth]: https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/work-with-3d-scene-depth-data/3d-depth-data-extraction.html
[transmission]: https://pbr-book.org/4ed/Volume_Scattering/Transmittance
[grain]: https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/noise-grain-effects.html
[shadow-material]: https://threejs.org/docs/pages/ShadowMaterial.html
[lion]: https://grail.cs.washington.edu/projects/digital-matting/image-matting/
[three-stage]: ../scripts/kit/three/ThreeStage.tsx
[three-guide]: ./threejs-3d-pipeline.md
[scripts]: https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html
[comp-api]: https://ae-scripting.docsforadobe.dev/item/compitem/
[layer-api]: https://ae-scripting.docsforadobe.dev/layer/avlayer/
[light-api]: https://ae-scripting.docsforadobe.dev/layer/lightlayer/
[model-api]: https://ae-scripting.docsforadobe.dev/layer/threedmodellayer/
