# Editable After Effects projects

For direct binary creation and editing **without After Effects installed**, use the [headless AEP guide](native-aep.md). This page documents the original Adobe-hosted JSX route.

Use only for explicit requests for an editable After Effects project. From the repository root after `npm run build`, generate the three-second Orbit demo with one command.

```sh
node packages/cli/dist/cli.js export-ae skills/open-mograph/references/ae-demo.json --out packages/cli/dist/demo.jsx
```

Check the exit status and adjacent `demo.report.json` before running the script. Layer errors block generation. Never run a stale JSX from an earlier export. The script contains its own data and needs no Node runtime in AE. Only explicit layers are built. Remotion, Three.js, Canvas, scene effects, camera rigs, easing and audio are outside this format.

## Scene extension

In a valid storyboard give every scene a nonempty `aeLayers` array, front to back. Layers span the scene, from startFrame inclusive to the end exclusive. Each requires a name and type. See [Orbit](ae-demo.json).

| type | additional required fields |
| --- | --- |
| text | text, fontSize in pixels, color as #RRGGBB. Uses the current AE font and centered point text. |
| rectangle or ellipse | size as [width,height] in pixels and color as #RRGGBB |
| image | src pointing to a local still image relative to the storyboard |

Optional position (pixel pair), scale (percentage pair), rotation (degrees) and opacity (0–100) each take an increasing array of [scene-local frame, value] pairs starting at frame 0 or later. Use one pair for a constant. For example `"opacity": [[0,0],[12,100]]` fades in over 12 frames. The exporter adds scene start before dividing by fps.

Image paths are rewritten relative to the JSX. Preserve this layout when moving the script and keep footage available after saving. Keep private images, reports, paths and generated projects outside version control.

## Desktop smoke test

1. Save and close other work. Start AE with a fresh untouched empty project in a version supporting Project.dirty.
2. Choose **File → Scripts → Run Script File** and select demo.jsx. Pick an unused .aep filename. Cancel to leave the project unchanged.
3. Close and reopen the saved project. Confirm 1080×1080, 60 fps, three seconds and Headline above Disc above Paper. Preview the rotating ellipse and fading text. Render once.
4. Edit Headline text, drag the second opacity keyframe later, save and render again. Confirm both changes in the second render.

## Import and edit an existing AEP (After Effects 22.0+)

This is a host-mediated, non-destructive bridge, not a binary decoder. Adobe's
[project format documentation](https://helpx.adobe.com/mena_en/after-effects/desktop/work-with-projects/after-effects-projects/projects.html)
identifies AEP as a binary format and AEPX as XML containing binary-encoded data.
Rebuilding arbitrary projects from XML or reverse-engineered chunks risks losing
unknown plugins, media references, and animation. Instead, use the installed AE
application to read and write native files, with the
[ExtendScript interface](https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html).
The cloud CLI generates portable JSX, but only AE can verify the native result.

1. In AE, open the original .aep, save it, and enable scripting file writes in preferences.
2. Generate the inspector: `npx open-mograph import-ae --out inspect.jsx`.
   Run it via File → Scripts → Run Script File; choose an unused JSON path.
   The original AEP is not modified. The snapshot contains the original project
   path, composition IDs/names, dimensions, duration, frame rate, and layer IDs,
   names, order, in/out times, lock state, and supported properties.
3. Keep the snapshot's original data intact. Add entries to its initially empty
   `edits` array. Use actual IDs from the snapshot (the IDs below are illustrative).
   Static values omit `keyIndex`; existing keyframe values use a 1-based index.
   Units are native AE units (pixels, scale %, degrees, opacity %, seconds).
   
   ```json
   [
     {"compId":12,"layerId":42,"property":"text","value":"NEW TITLE"},
     {"compId":12,"layerId":42,"property":"opacity","keyIndex":2,"value":80},
     {"compId":12,"layerId":42,"property":"position","value":[540,620]}
   ]
   ```
   
4. Generate a fresh script: `npx open-mograph apply-ae snapshot.json --out edit.jsx`.
   Open the same saved, unchanged project in AE and run edit.jsx. Choose a new
   AEP filename. The script verifies the project path, composition/layer IDs
   and names, the saved layer order in each target composition, and original
   property values before changing anything. Import a fresh snapshot if a layer
   was inserted, deleted or reordered. Duplicate snapshot IDs are rejected. The source
   file is not overwritten. If AE rejects an edit during application, undo the
   edit group or reopen the original without saving. Do not reuse stale scripts.
5. Close and reopen the copy. Run inspect.jsx again to a new JSON path and compare
   the changed values and unchanged layer order. Preview or render in AE.

Supported edits: layer name, static source text, position, scale, Z rotation,
opacity, and existing transform keyframe values. Keyframe timing, expressions,
separated position axes, animated text, shape contents, masks, fonts, effects,
and new/deleted layers are not editable through this version's patch format.
It does not reconstruct a storyboard from arbitrary projects or translate
AE effects into Remotion/Canvas. Unedited components remain in the original
native project rather than being rebuilt; changing source text can affect mixed
character styling and changing names may affect name-based expressions. Review
the copy before delivery. Snapshots and scripts may contain private paths and
text; keep them out of version control.

### Verification

From a built repository, run:

```sh
node --import tsx --test packages/cli/tests/ae*.test.ts
```

The tests execute the emitted JSX in Node with simulated AE objects. They cover
creation, import, text and transform edits, retaining existing key times,
preserving untouched layers/properties, validation errors, locking, stale
snapshots, cancel and output overwrite refusal. This is not an AE host test.
For a native smoke test, export Orbit with the earlier steps, import its saved
AEP, change Headline text and its second opacity key value, save a copy, reopen,
and inspect/preview both files. Record the AE version and the before/after
snapshots. Do not mark native-file compatibility verified until this passes.

API references: [Project](https://ae-scripting.docsforadobe.dev/general/project/),
[Layer.id](https://ae-scripting.docsforadobe.dev/layer/layer/#layerid),
[Property](https://ae-scripting.docsforadobe.dev/property/property/).
