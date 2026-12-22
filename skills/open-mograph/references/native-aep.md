# Headless native After Effects projects (.aep)

Use the optional Python backend when explicitly asked to create or edit native
AEP files without Adobe After Effects installed. This is a binary RIFX reader
and writer, not JSX or AEPX renamed to AEP. It works in a Linux Python 3.12
environment with no Adobe installation. The native app remains the final
compatibility and rendering authority.

## Research and upstream credits

Adobe documents [AEP as binary and AEPX as partially binary-encoded XML](https://helpx.adobe.com/mena_en/after-effects/desktop/work-with-projects/after-effects-projects/projects.html).

- **[Fortiche Production / Aurore Delaunay — py-aep](https://github.com/forticheprod/py-aep)**:
  core backend, MIT, copyright 2023 Fortiche production. Version 0.21.0 is pinned.
  It synthesizes new projects and parses/writes the native format, including
  editable layers, transforms and keyframes. See its [API docs](https://forticheprod.github.io/py-aep/).
  Open Mograph calls the upstream package, not a vendored or forked copy.
- [ChenxingM/AEP-Tools](https://github.com/ChenxingM/AEP-Tools): researched
  as a candidate for native RIFX parsing and existing-project write-back.
  Not a dependency.
- [virtualritz/dot-aep](https://github.com/virtualritz/dot-aep): researched as
  a read-only Rust parser, not suitable as the sole creation backend.
- [Mattia Basaglia / python-lottie](https://gitlab.com/mattbas/python-lottie/):
  version 0.7.2 used separately for an independent AEP/RIFX parse of the
  generated samples. AGPL-3.0-or-later; not bundled or linked as a dependency.

## Setup

From the repo root (or the extracted skill root, adjusting the paths):

```sh
python3 -m pip install -r skills/open-mograph/scripts/aep-requirements.txt
native=skills/open-mograph/scripts/aep-native.py
```

Use a virtual environment if needed. These commands do not start AE, require
an Adobe license or require a network connection after dependency installation.

## Create, inspect, edit

```sh
python3 "$native" create skills/open-mograph/references/ae-demo.json Orbit.aep
python3 "$native" inspect Orbit.aep Orbit.json
```

The creation command uses storyboard `aeLayers` (front-to-back):
text, rectangle, ellipse, local frame timing, position, scale, Z rotation,
opacity and keyframes. Position and scale pairs are expanded to the native
three-component representation. Unsupported layer types (including images),
unknown layer fields and invalid keys fail; renderer effects, camera,
scene easing and audio are not converted. Default AEP target is Windows
AE 24.0; `--platform macos` before the command and `create --version`
allow an explicit target. Default text face is upstream's Myriad Pro; AE
may substitute a missing font.

The inspector reads actual binary files and emits composition and layer IDs,
timing, names, editable properties, key values and a SHA-256 of the source.
Add explicit entries to the snapshot's initially empty `edits` array, using
the actual IDs read from the source:

```json
[
  {"compId":1,"layerId":15,"property":"text","value":"OPEN MOGRAPH"},
  {"compId":1,"layerId":15,"property":"opacity","keyIndex":2,"value":80}
]
```

```sh
python3 "$native" edit Orbit.aep Orbit.json Orbit-Edited.aep
python3 "$native" inspect Orbit-Edited.aep Orbit-Edited.json
```

The editor verifies the source hash and refuses to overwrite any destination.
It accepts layer names, static text, native transform values, and existing
transform-key values by 1-based key index. Locked targets, expression-driven properties and separated position dimensions
are rejected. It writes to a temporary file, checks the actual
RIFX header and length, reparses, then publishes a new AEP. Keep the original
and compare the edited snapshot. Never promise arbitrary unknown effects,
plug-ins, expressions, fonts, asset linking, mixed text styling or project
versions survive a third-party binary rewrite losslessly; use the AE-hosted
bridge for higher-fidelity changes where possible. This is not a headless
AE renderer and does not convert arbitrary React/Remotion code to native layers.

## Verification

```sh
python3 skills/open-mograph/scripts/test_aep_native.py -v
```

The tests actually create, read, edit, save and reparse binary files with one
1080×1080, 60 fps, three-second composition, three layers, native editable
text and shape contents, and keyframes. They verify original-file integrity,
key timing, preserved shapes and validation/overwrite refusal.

In the Linux cloud, Orbit.aep (69,660 bytes) and Orbit-Edited.aep (69,684 bytes)
were written and reopened. The text changed from ORBIT to OPEN MOGRAPH and
the second opacity key changed from 100 to 80 at the same 1/3-second timestamp.
An independent python-lottie 0.7.2 AepParser also parsed both files to EOF.
These byte counts describe the proof sample, not fixed output-size requirements.
Native After Effects opening and rendering remain unverified; ask for a
desktop smoke test before asserting app compatibility.
