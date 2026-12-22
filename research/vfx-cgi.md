# What changes a composite?

[Research index](./README.md) · [Lift](#1-screen-color-exposure-and-partial-coverage) · [Iris](#2-the-studio-light-floor-and-materials-in-iris) · [Sounding](#3-traveling-matte-in-sounding) · [Reproduction](#reproduction)

![A striped balloon over a misty mountain valley, a studio camera on a lilac backdrop and a whale in a moonlit relief print](../assets/vfx/three-studies.jpg)

These studies separate three questions. Can a key recover a soft boundary? Does changing the source of light change the apparent shape of a surface? What happens when the same foreground matte is applied twice?

Start with the [AE and Open Mograph field guide](../skills/open-mograph/references/vfx-cgi.md) for the decisions and sources. See [the three shots](../showcase/vfx/README.md) for the render steps. Documentation and measurements checked 21–22 December 2026.

## Evidence and limits

- **Host behavior** comes from Adobe's feature pages. Older FAQs and feature pages can describe different releases. Verify model formats, shadows, GPU support and depth effects on the receiving build.
- **Math** comes from the [W3C definition of source over](https://www.w3.org/TR/compositing-1/), [OpenEXR channel conventions](https://openexr.com/en/latest/TechnicalIntroduction.html) and [PBRT's transmittance](https://pbr-book.org/4ed/Volume_Scattering/Transmittance). The [keyer](../packages/engine/src/vfx.ts) uses an explicit color-difference estimate. Keylight uses its own controls and algorithm.
- **Measurements** come from this implementation, one separately published image with a reference matte, and three original shots. The shots were chosen to exercise different techniques. All three are 1080 square, four seconds, 60 frames per second, silent, with matching input and diagnostic views. Their subjects, materials and motion differ. Avoid inferring a style preference, a population error rate or the quality of an AE render from them.
- **Authoring** used Canvas and the bundled frame helpers for Lift and Sounding, Blender Cycles for Iris, and a separate Three.js import test. Native After Effects was unavailable. The AE instructions are documented routes to try. No AE performance or pixel comparison was measured.

## 1. Screen color, exposure and partial coverage

Run `npm run build`, then `node research/key-study.mjs`. The generator mixes in double-precision linear sRGB and rounds to straight sRGB bytes before calling the engine. Each row samples every opacity from 0 to 1 in 0.01 increments. Error is 100 times mean absolute alpha difference, in **percentage points**. Lower is closer to the reference.

For green the screen is RGB (24,218,24). Compare neutral (155,155,155), warm (224,72,40), cool (40,72,224) and a subject identical to the screen sample. Each trial is repeated with both the subject and background channels permuted to red and blue. The three permutations give the same values to the shown precision. This checks channel symmetry under a controlled exchange. Real screens, sensors and wardrobes do not undergo such an exchange.

| Subject | Linear screen level | Default | Known balance | Known balance + empty screen |
| --- | ---: | ---: | ---: | ---: |
| Neutral | 100% | 0.230 | 0.230 | 0.230 |
| Neutral | 88% | 6.009 | 6.009 | 0.267 |
| Warm | 100% | 24.610 | 0.190 | 0.190 |
| Warm | 88% | 28.997 | 6.006 | 0.170 |
| Cool | 100% | 24.610 | 0.190 | 0.190 |
| Cool | 88% | 28.997 | 6.006 | 0.170 |
| Matches sample | 100% | 50.000 | 50.000 | 50.000 |
| Matches sample | 88% | 45.394 | 45.394 | 49.943 |

The default uses the stronger other channel. The calibrated control gives the keyer extra information from a **known subject swatch**. Its balance is the fraction of the distance from the weaker to the stronger non-key channel occupied by the subject's key channel, after linearization. Equal channels fall back to 1. The last column also supplies the true empty background at the current exposure. A single balance will not describe every color in a real shot.

With an identical subject and screen, every coverage gives the same observed RGB. No choice of threshold recovers that missing information. Use a separate matte or alter the capture. At 88% the foreground remains at the original level. The faint exposure cue does not make the key reliable.

### External check on a photographed subject

Chuang, Curless, Salesin and Szeliski, [*A Bayesian Approach to Digital Matting*, CVPR 2001, section 4.1](https://grail.cs.washington.edu/projects/digital-matting/papers/cvpr2001.pdf), photographed a toy lion against a blue monitor. Their reference came from five additional radiance-corrected captures on different solid backgrounds. Use the first blue-screen example on the [public results page](https://grail.cs.washington.edu/projects/digital-matting/image-matting/). The data stays outside this repository. This test uses the authors' reference, without reimplementing their algorithm.

```sh
mkdir -p showcase/out/uw-lion
for file in input.jpg mask.png alpha.truth.png; do
  curl -fL "https://grail.cs.washington.edu/projects/digital-matting/image-matting/summary/lion/$file" -o "showcase/out/uw-lion/$file"
done
node research/check-key.mjs showcase/out/uw-lion
```

FFmpeg 7.1.5 decoded the 864 × 576 JPEG and the two 8-bit grayscale PNGs. Treat the JPEG as sRGB, read the PNGs as data. The screen sample was the per-channel upper median (31,53,236) of 64,999 blue-dominant pixels in the outer 5% border. No reference alpha or segmentation enters the sampling or default key. The **binary** column thresholds the default key at 0.5. **Assisted** uses the supplied segmentation to hold white, discard black and leave the unknown region alone. These three columns use the same source.

| Reference interval | Pixels | Binary | Soft | Assisted |
| --- | ---: | ---: | ---: | ---: |
| Entire image | 497,664 | 5.165 | 3.533 | 3.451 |
| Background, alpha ≤ 0.05 | 118,143 | 1.208 | 2.425 | 1.696 |
| Fractional, 0.05 < alpha < 0.95 | 85,364 | 25.473 | 14.279 | 14.809 |
| Core, alpha ≥ 0.95 | 294,157 | 0.860 | 0.860 | 0.860 |

The soft key improves fractional coverage over a binary cut and leaves more background residue. Enforcing the supplied segmentation improves the full-frame mean but hurts the fractional region slightly. The background and core together occupy 83% of the frame. A single score can therefore hide an edge problem. Inspect the edge separately, keep masks away from fine strands and check a moving plate for chatter. A still cannot test temporal stability. JPEG subsampling, color assumptions and decoder differences also affect this result.

<details>
<summary>SHA-256 of the three local test inputs</summary>

```text
38b06496d386d912e48b2dd43e3306f1d38170c77bc758233a4630e4bebd8066  input.jpg
b4f3274f06a6eb2ef181b86f441bea84d700c68e8e973c89416083d2cf6705d9  alpha.truth.png
ab333a5e1f29734a1933f2f267a09155ba2db8f3bdc0c9bcd945c385b1bafc82  mask.png
```
</details>

### Moving screen test in Lift

The [generator](../showcase/vfx/lift.js) draws a fabric envelope with fine suspension wires. It saves the original coverage for measurement, then composites the subject over a synthetic green field in linear light to make an **opaque** sRGB source. The key receives the opaque image, never the stored coverage. Linear screen intensity varies by position. The field is registered exactly to the empty-screen capture. A real moving or wrinkled screen may violate that assumption.

Keep sample (26,214,26), black 0.009, white 0.978, balance 0.32 and despill 1 fixed. Compare a single sample against the same settings plus the empty screen. The author tuned these settings on the study. Report pooled pixel errors on all 240 frames, ahead of the haze and separate additive burner light. Here the source supplies exact 0 and 1 endpoints, so the three regions differ from the tolerance bands used for the photographed subject.

| Reference region | Pixel observations | Single sample | Registered empty screen |
| --- | ---: | ---: | ---: |
| Clear, alpha = 0 | 242,878,247 | 5.693 | 0.000 |
| Partial, 0 < alpha < 1 | 1,356,072 | 5.706 | 2.779 |
| Solid, alpha = 1 | 35,701,681 | 0.021 | 0.023 |

The worst frame for partial coverage was 84 in both cases (7.085 and 3.771 percentage points). The empty screen reduced background leakage and partial coverage error, while the solid region lost a little more opacity. The errors describe alpha only. Check color, edges, flare and motion by eye. The [offline tool](../skills/open-mograph/scripts/screen-key.html) uses a separate half-size frame 120 for immediate feedback.

### What did chroma sampling cost on the same shot?

The [sampling test](./check-chroma.mjs) sends both the opaque balloon plate and its empty screen through each path. The screen key, settings, dimensions and reference coverage stay fixed. The RGB control uses the original bytes. The other paths convert to limited-range 8-bit Y′CbCr with the BT.709 matrix and back to full-range RGB, without a transfer function change or a video codec. FFmpeg 7.1.5 uses [scale](https://ffmpeg.org/ffmpeg-filters.html#scale-1) with centered chroma, bilinear filtering, accurate rounding and [full chroma input and interpolation](https://ffmpeg.org/ffmpeg-scaler.html).

All three Y′CbCr paths keep the same number of luma samples. Each chroma channel has one sample per pixel in 4:4:4, per horizontal pair in 4:2:2 and per 2 × 2 block in 4:2:0. The 4:4:4 control helps separate color conversion and rounding from reduced chroma resolution. The table gives mean absolute opacity error in percentage points over all 240 frames.

| Key input | Entire clear region | Clear beside subject | Partial | Solid |
| --- | ---: | ---: | ---: | ---: |
| Original RGB | 0.000 | 0.000 | 2.779 | 0.023 |
| 4:4:4 | 0.000 | 0.000 | 2.811 | 0.026 |
| 4:2:2 | 0.016 | 3.197 | 9.785 | 0.030 |
| 4:2:0 | 0.028 | 5.476 | 11.816 | 0.049 |

“Clear beside subject” counts the 1,222,999 clear pixels whose centered 5 × 5 neighborhood includes some nonzero reference coverage. The average over the entire clear region conceals leakage at the wires and silhouette. Inspect a short test in the acquisition format before choosing a source. If only a delivery copy exists, use a local edge repair or a separate matte where detail is lost. Converting a subsampled source to 4:4:4 later cannot restore missing information. These values apply to this synthetic subject, screen hue, sampling grid, filter and fixed key. Different footage, reconstruction filters, compression and retuning can change the result.

## 2. The studio light, floor and materials in Iris

The [Cycles scene](../showcase/vfx/iris.py) uses a real camera transform, a turning housing, two glass elements and a ground plane that curves into a backdrop. A strip light moves independently. The 74 mm lens, AgX view, exposure and set stay fixed for the light-size comparison. The neutral clay override isolates form. A separate broad-key pass keeps the original materials and world. The full rig adds fill, edge light, a traveling strip and two colored reflection sources.

**Apparent light size.** Compare the same frame, 56, with a rectangular emitter at (-3.6, -4.6, 6.3) facing (0,0,1). Keep its 610 W setting, color, world, framing, exposure and 32-sample cap fixed. Change its dimensions from 0.34 × 0.42 to 3.4 × 4.2 in scene units. In the larger-source image the floor shadow softens and the metal and glass reflect a broader shape. See [PBRT on area lights](https://pbr-book.org/4ed/Light_Sources/Area_Lights) and [surface roughness](https://pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory). Altering roughness would also change highlights, so these two frames hold it fixed.

| Emitter | Median shadow transition | Interquartile span | Min to max |
| --- | ---: | ---: | ---: |
| Small | 2.78 px | 2.70 to 3.16 | 2.52 to 3.99 |
| Broad | 21.69 px | 18.51 to 26.25 | 17.08 to 32.70 |

[Measurement](./check-light.py) uses 19 vertical profiles of the floor below the lens, x = 500 to 680 in steps of 10, each averaged over seven columns. The region was selected by inspecting the images. For y = 858 through 937 normalize the first and last five rows to 0 and 1. Linearly interpolate the first 10% and 90% crossings and subtract their y coordinates. Decode sRGB, then use Rec. 709 luminance. The AgX tone mapping remains in the image. This is a screen-space description of one patch. It depends on geometry, receiver distance, exposure, filtering and view. It cannot prescribe a light size for a different scene.

**Rebuild the light contributions.** The full-light multilayer EXR at 56 stores 32-bit floats. In each of the Diffuse, Glossy and Transmission groups, compute `Color × (Direct + Indirect)`. Sum the three products and add Emission. The opaque sweep fills the frame and there are no volumes. Compare in scene-linear RGB before display conversion with [the EXR checker](./verify-iris.py).

| Target | Mean absolute channel difference | Maximum |
| --- | ---: | ---: |
| Noisy Image, before denoising | 0.000000106 | 0.00000477 |
| Combined, after denoising | 0.02466 | 2.76791 |

Denoising changes pixels spatially. Compare like stages before diagnosing a bad pass. The peak Combined RGB component was 10.67, illustrating how early conversion to an SDR byte buffer would clip highlights. Z ranged from 6.918 to 15.007 scene units. The optional inspection PNG maps near to white and far to black. The normal preview maps each XYZ component from [-1,1] to [0,1]. Use the original data channels for math.

**Portability and contact.** The GLB contains 206 meshes, 17 materials and four animated channels in one clip. Khronos glTF Validator 2.0.0-dev.3.10 reported zero errors and zero warnings. Blender 4.5.6 reopened the source file. The bottom of the foot's world-space bounding box stayed at z = 0 for all 240 frames. This is a geometry check. The floor shadow still needs visual review.

[Remotion and Three.js](../showcase/vfx/relight.tsx) loaded the GLB at two times, frames 56 and 106. In paired 540-square PNGs at frame 56, enabling shadow maps added partial alpha to 9,426 formerly transparent pixels. Maximum alpha there was 115/255, consistent with a 0.45-opacity catcher. The four corners remained transparent and no opaque pixel became translucent. A different renderer and lighting rig produce different reflections. The GLB excludes the Blender sweep, camera and lights. Verify the installed AE build's material extension support separately.

### What survives moving the studio into an environment map?

![The same lens under the small key, broad key and full studio environment, in order](../assets/vfx/iris-reflections.png)

The [editable lighting layout](../skills/open-mograph/scripts/studio-lights.json) records the six lights at frame 56. Converting Blender coordinates (x, y, z) to (x, z, −y) gives the GLB convention. I checked the positions, three axes, linear colors, rectangle sizes and power settings against the saved scene within 0.00001 in their respective units. Blender’s Normalize setting was on. The [portable generator](../skills/open-mograph/scripts/light-map.mjs) casts a 4 × 4 grid of rays per panorama pixel, weighted by solid angle, from the point (0, 1, 0). For these examples each rectangle contributes its linear tint times power / (π × area). This follows [the diffuse area-source relationship](https://pbr-book.org/4ed/Light_Sources/Area_Lights). The output uses relative light values. No exposure calibration between hosts is implied.

[Independent readback](./check-illumination.py) decodes the 2048 × 1024 [Radiance RGBE](https://radsite.lbl.gov/radiance/refer/filefmts.pdf) files with FFmpeg. Subtract the measured ambient red, integrate over the sphere, and divide by the peak red above ambient. The result estimates the rectangle's solid angle. For a centered rectangle of half-sides a and b at distance d, the reference is 4 atan(ab / (d √(d² + a² + b²))). The direction check compares the normalized first angular moment to the known source center.

| Map | Reference solid angle | Measured solid angle | Direction error | Peak red above ambient |
| --- | ---: | ---: | ---: | ---: |
| Small key | 0.002294 sr | 0.002282 sr | 0.0049° | 1351.85 |
| Broad key | 0.216944 sr | 0.216958 sr | 0.0006° | 13.60 |

The crops above show the same region of the Three.js GLB at 540 × 540, with only the environment changed. Each crop is 150 × 150 pixels starting at (150, 254), enlarged threefold without smoothing. All three alpha planes matched exactly. To measure the reflection, I chose a disk inside the lens by inspection, radius strictly under 53 pixels around (228, 329), using zero-based coordinates. Counts below give the number of its 8,797 pixels whose arithmetic mean of displayed RGB bytes reaches each threshold. The three thresholds check whether the observation depends on a particular cutoff.

| Environment | ≥100 | ≥150 | ≥185 |
| --- | ---: | ---: | ---: |
| Small key | 20 | 15 | 15 |
| Broad key | 346 | 328 | 316 |
| Full studio | 626 | 498 | 369 |

The broad source occupies more of the reflection at all three cutoffs. Counts describe this lens, filtering and view. The full rig changes several sources together. The [environment](https://pbr-book.org/4ed/Light_Sources/Infinite_Area_Lights) treats the sources as distant, omits the studio sweep's bounce and freezes the moving strip. It cannot retain the original per-ray visibility choices. These GLB stills use no direct light or shadow map. For the floor shadow test above, use the actual Cycles light comparison. For an AE trial, use [Environment light → Source](https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/create-realistic-reflections-and-ambient-lighting/image-based-lighting.html) and verify the import on the receiving build.

## 3. Traveling matte in Sounding

The [illustration](../showcase/vfx/sounding.js) moves the whale, flukes, fin, foreground water and two planes of spray independently. Each droplet has an authored launch time and an analytic arc. A stationary paper texture keeps the grain from changing with each frame. This is a stylized breach, with no claim to reconstruct a measured animal trajectory.

Let the whale have coverage `a` and the visible wave have coverage `m`. The correct contribution of the whale is `a(1 − m)`. An inverted matte isolates that contribution. Applying the same visible wave over the already isolated result reduces it again, to `a(1 − m)²`. The lost coverage is `a m(1 − m)`. Use a visible water layer over the full animal, or combine the two complementary contributions once.

[Independent PNG readback](./check-layers.py) found 85,238 pixels with a nonzero animal and a partially covered water edge across 197 of 240 frames. On this subset, applying the wave twice would remove **14.062 percentage points** of the whale's contribution on average and up to 25.000. This measures the whale's weight in the mixture. The final opaque sky would mask the error in the final alpha channel. The saved isolated alpha matched the single-application prediction to within 0.499 of one 8-bit code value. The largest floating-point difference from the combined alpha equation was below 0.00000006.

At frames 0, 45, 87, 120, 184 and 239, the visible portions of the animal's on-canvas alpha mass were 12.8%, 82.1%, 98.6%, 100%, 72.9% and 0%. These are coverage sums over the part drawn inside the frame. They do not measure the animal's true projected area outside the frame. Review the point of contact, texture and spray placement in the movie.

## Can someone rebuild the images from the exported layers?

[Independent reconstruction](./check-composite.py) reads the actual 8-bit PNG sequences in Python, without calling Canvas or the engine. It decodes straight sRGB to linear RGB, applies source over to the individual layers, adds the burner in Lift, re-encodes to sRGB, and restores the stationary paper pattern in Sounding. The comparison is against the original lossless output, before H.264 compression. Each row includes all 839,808,000 RGB channel values in the 240 frames.

| Rebuilt shot | Exactly equal values | Mean absolute error in 8-bit levels | Maximum |
| --- | ---: | ---: | ---: |
| Lift | 99.7774% | 0.00222949 | 2 |
| Sounding | All except 3 | 0.00000000357 | 1 |

Lift's foreground was originally held in floating point. Exporting a straight cutout and an additive light as 8-bit PNGs introduces rounding. The isolated alpha check also changes slightly when rounded. On the same 1,356,072 partial pixels, reading the single-sample and registered PNG mattes gives 5.705 and 2.774 percentage points of error respectively. Use the earlier table for the unrounded calculation.

The [command-line keyer](../packages/cli/src/key.ts) also processed the original 240 screen PNGs with the same registered empty frame and settings. All 279,936,000 exported grayscale values matched the Canvas matte bytes. Both routes share the engine, so this checks the decoding, frame numbering and export path. The held-out silhouette provides the separate accuracy check.

For Sounding, the original compositor adds the water and the complementarily masked whale, then places the pair over the sky. This independent test uses a different calculation. It puts the full whale on the sky first and then the visible water over both, before the near spray. The near-identical results verify the visible layer order. The optional After Effects script builds that second stack with the paper left off for inspection. These tests check layer data and arithmetic. They cannot check After Effects import settings or the appearance of a particular display.

## Reproduction

Follow [the render guide](../showcase/vfx/README.md) to create the PNG folders and JSON lines. Analysis uses Node, FFmpeg, Python, NumPy and Pillow. The multilayer readback additionally uses OpenEXR 3.5.5. The measurements used Node 24, Chromium 156, Remotion 4.0.549, Blender 4.5.6 and FFmpeg 7.1.5 on CPU. Renderer, font, antialiasing and decoder differences can change edge pixels.

```sh
root=showcase/out/vfx
node research/check-chroma.mjs "$root/final/lift"
python3 research/check-layers.py "$root/final/lift" "$root/lift.jsonl"
python3 research/check-layers.py "$root/final/sounding" "$root/sounding.jsonl"
python3 research/check-light.py "$root/final/iris"
python3 research/check-illumination.py "$root/model" --stills "$root"
python3 research/check-composite.py "$root/final"
python3 research/verify-iris.py "$root/final/iris/data/0056.exr" --previews "$root/final/iris/data"
```

[Back to the studies ↑](#what-changes-a-composite) · [Research index](./README.md) · [Project overview](../README.md)
