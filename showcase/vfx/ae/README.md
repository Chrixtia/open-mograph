# Three shot studies for After Effects

Start with **Build Studies.jsx** in the extracted folder. The three films are silent, each 1080 × 1080, four seconds, 60 fps. Frame numbers start at 0. The artwork and models are original. Lift and Sounding were rendered in Canvas with Open Mograph. Iris was rendered in Blender Cycles.

The script builds six compositions from local files. The wiring has been tested with mock After Effects objects. The importer, project and effects still need a native AE check. You can also open each shot’s `reference.mp4` and the matching PNGs directly.

**Included tools.** Open `Screen Key.html` locally in a browser. The installable `open-mograph.skill` contains the VFX guide, keyboard and mouse controls for the keyer, the command-line tool and the shot inspector. It is a ZIP archive that you can also extract to read `open-mograph/references/vfx-cgi.md`. If included, open `Proof.html` for the synchronized viewer and `Field guide.pdf` for the illustrated comparisons.

## Setup

1. Extract the **entire ZIP**. Keep its files together. The compact kit has still layers at the inspection frames. The motion kit adds nine timed PNG sequences and an EXR. Both have finished movies and the editable camera. Each kit stands alone.
2. Open a new project. For the closest match to the Canvas layer blends use an sRGB working space, **Linearize Working Space** and 32 bits per channel. Check Interpret Footage for straight alpha on cutouts. The still images are sRGB. Grayscale opacity, normals and depth are data. Avoid a display transform on those channels when using them for calculations.
3. In After Effects choose **File → Scripts → Run Script File** and select `Build Studies.jsx`. The script adds one folder, keeps your project settings and leaves saving to you. If import stops midway, undo the group. If AE asks about alpha, choose **Straight – Unmatted** for the PNGs.
4. Start at the frame shown in each composition. In the motion kit, keep `sequences.txt` next to the script. Each sequence runs from `0000.png` through `0239.png`. If manually importing, select the first image and enable PNG Sequence. Set its interpretation to 60 fps.

For a read-only snapshot, activate a composition, move to the desired frame and run **inspect-shot.jsx** the same way. Look for source alpha, the layer supplying a matte, effect order, lights and camera settings. Open nested compositions separately. This script uses the [community scripting guide](https://ae-scripting.docsforadobe.dev/item/compitem/) and [ScriptUI](https://extendscript.docsforadobe.dev/user-interface-tools/control-objects/). It also has mock tests only.

## Lift · frame 120

**Lift / Pull a key** starts with an opaque, synthetic green plate. Select the top layer. In Effects & Presets, apply **Keylight + Key Cleaner + Advanced Spill Suppressor**. Sample green near the fine lines between the envelope and basket. In Keylight’s Screen Matte view, keep intermediate gray on the wires. Adjust Clip Black and Clip White in small steps. Use spill suppression only if a residual tint remains. Check the result over light, dark and final backgrounds.

**Lift / Composite** places an already keyed balloon over the valley and adds a separate burner light. Toggle one hidden layer at a time to inspect the matte, the movie or the chroma test. At frame 120 compare the **4:4:4** and **4:2:0** keys where the wires converge. In the second image the chroma samples span 2 × 2 blocks. Both use the same key settings without a video codec. The grayscale `matte.png` shows recovered opacity on the original RGB. `single.png` uses a single color sample. `truth.png` is the original synthetic silhouette, reserved for measurement. Neither key receives this silhouette.

Open **Screen Key.html** in a browser for an independent color-difference key. It runs locally. The example uses a half-size frame. Try the full-size `screen.png` with and without `empty.png`. Choose **Inspect a pixel** to check a cable against the matte and the final background. The study uses RGB (26, 214, 26), balance 0.32, black 0.009, white 0.978 and despill 1 in Open Mograph. These values belong to that implementation. Keylight has its own controls.

With Node 22+, FFmpeg and FFprobe, run this command in the motion kit to key all 240 screen frames. For one frame in the compact kit, use `Lift/screen.png` as the input and omit `--fps 60`. Keep `lift-key` as the output folder.

```sh
node open-mograph.mjs key Lift/screen lift-key --fps 60 --screen 1ad61a --clean Lift/empty.png --balance 0.32 --black 0.009 --white 0.978
```

Import `lift-key/cutout/000000.png` as a straight-alpha PNG sequence at 60 fps. The `matte` folder contains the corresponding grayscale opacity. This step recovers the foreground before haze and burner light. Choose a new destination for another pass.

## Iris · frame 56

**Iris / Lighting at frame 56** opens on the finished image. Toggle one upper layer at a time. Compare **Small key and world** with **Large key and world** at the shadow below the lens. Only the rectangular emitter’s width and height change. The neutral clay view isolates shape under the full rig. The depth preview has white near. The normal preview maps XYZ to RGB. Both previews are for inspection.

**Iris / Turntable** plays the rendered movie. To relight, import `Iris/Iris.glb` separately into an Advanced 3D composition and select **Animation Options → Name → Scene** if supported. Adjust Model Settings and add a camera and an environment light. Place a receiving 3D solid under the foot. Enable casting on the light and model, and set **Accepts Shadows → Only** on the receiver. Check the ground contact throughout the turn. Glass, specular and clearcoat support vary with the renderer.

The GLB includes the model and its animation. `Iris/Iris.blend` holds the original rig with six sources, studio sweep and camera in Blender 4.5.6. The motion kit’s `Iris/0056.exr` contains scene-linear 32-bit passes for a single frame. Inspect named channels with EXtractoR. Compare the raw light sum to **Noisy Image** before denoising and the AgX view. The PNG has already been display transformed.

**Try the three lighting maps.** Import `Iris/lighting/key-small.hdr`, `key-broad.hdr` and `studio.hdr` as individual images. Add each to the Advanced 3D composition as a 2D layer and disable its visibility. Choose Layer → New → Light → Environment and select one map under **Light Options → Source**. Swap sources at frame 56. Keep the camera, light orientation, exposure and materials fixed. Preserve the linear values above white. See [Adobe’s image-based lighting instructions](https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/create-realistic-reflections-and-ambient-lighting/image-based-lighting.html).

Look for a narrow highlight with the small key, a rectangular reflection with the broad key and extra colored reflections with the studio. The `ibl-*.png` files show the GLB under those maps in Three.js at 540 × 540. This is a separate import test. The original movie uses the Blender rig. A static map cannot reproduce changing local falloff or strip movement. In `Iris/lighting`, edit a copy of `studio-lights.json` and use Node 22+ to create a new HDR file with `node light-map.mjs studio-lights.json new-studio.hdr`. The sample uses +Y up and the same scene units for positions and sizes.

## Sounding · frame 45

**Sounding / Composite** places the full whale behind the visible wave. The wave’s own alpha hides the animal once. The sky includes rear spray. The near spray is a separate layer. Look for contact with the water as the whale rises and dives.

At frame 45, toggle the two hidden **Whale coverage** layers individually. Each shows only the whale’s share of the mixture. In the second one the wave is applied twice. Look at the soft edge near column 302, row 800, with the top left pixel at (0, 0). The contribution falls from 144 to 81 on an 8-bit scale. In the motion kit these two stills and Lift’s chroma pair last one frame each to keep them aligned.

**Sounding / Inverted alpha** uses the water layer as an inverted alpha track matte. Use this isolated cutout when you need only the visible part of the whale. Putting the visible wave over this isolated cutout a second time can thin a soft edge. For the opaque `matte.png` use inverted luma with the coverage values preserved. `revealed.png` is a reference cutout.

The editable stack keeps the artwork clean. The movie and `result.png` also have fixed paper texture. `paper.png` encodes the exact offset as gray values with 128 neutral. The renderer adds (gray − 128) to each 8-bit sRGB channel after linear compositing, then clamps to 0–255. The H.264 movies are viewing copies. Compare the lossless PNGs for edge checks.

## Optional independent checks

From the extracted folder, use Python with NumPy and Pillow. These checks do not require After Effects. The first compares the two image stacks at their inspection frames and the second measures the camera’s floor shadow.

```sh
python check-composite.py
python check-light.py Iris
```

With the motion kit, install the Python OpenEXR package as well to run `python verify-iris.py Iris/0056.exr`.

With FFmpeg and FFprobe supporting the Radiance HDR codec, run `python check-illumination.py Iris/lighting --stills Iris/lighting` to check angles and compare the lens reflection counts.

[Adobe scripts](https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html) · [Image sequences](https://helpx.adobe.com/after-effects/desktop/import-files/import-still-images/preparing-importing-still-images.html) · [Keying preset](https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/work-with-keying-effects/keying-effects.html) · [GLB animation](https://helpx.adobe.com/after-effects/desktop/work-with-3d-composition/animate-embedded-3d-model/embedded-3d-model-animations.html) · [Track mattes](https://helpx.adobe.com/after-effects/desktop/work-with-transparency-and-compositing/work-with-track-mattes-and-traveling-mattes/track-mattes-and-traveling-mattes.html)

[Community scripting reference for ImportOptions](https://ae-scripting.docsforadobe.dev/other/importoptions/) · [FootageSource](https://ae-scripting.docsforadobe.dev/sources/footagesource/) · [AVLayer](https://ae-scripting.docsforadobe.dev/layer/avlayer/)
