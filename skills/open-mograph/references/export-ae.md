# Editable After Effects projects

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
