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
transform-key values by 1-based key index. For third-party projects, use the
deep workflow below. Locked layers, expression-driven properties and separated
position leaders are rejected. The writer validates RIFX extent plus the optional
UTF-8 XMP packet, runs an exact no-op serialization preflight, writes to a
temporary file, reparses, verifies edited values and key metadata, and only then
publishes a new AEP. XMP must remain byte-identical. Keep the original
and compare the edited snapshot. Never promise arbitrary unknown effects,
plug-ins, expressions, fonts, asset linking, mixed text styling or project
versions survive a third-party binary rewrite losslessly; use the AE-hosted
bridge for higher-fidelity changes where possible. This is not a headless
AE renderer and does not convert arbitrary React/Remotion code to native layers.

## Human-authored and complex projects

For native FFX effect presets and plug-in dependency inspection, importing compatible effect blocks, and editable parameters, see [native presets and plug-ins](aep-presets.md).

For structural editing, expression storage, key insertion/deletion, animated text and gradient edits, and recoverable transactions, use the [advanced AEP transaction guide](aep-transactions.md). The original value-edit workflow below remains available.

Start with a lossless no-op test **before** edits:

```sh
python3 "$native" roundtrip Client.aep Client-Roundtrip.aep
python3 "$native" inspect Client.aep Client.json --deep
```

`roundtrip` parses, serializes, reparses and compares **every byte**, including
unknown chunks and the XMP trailer. It refuses to publish on any mismatch.
`--deep` gives a recursive tree for nested groups (shape paths and strokes,
mask paths, supported effect parameters, camera, material and 3D transforms),
composition/layer IDs, property types, parenting, source IDs, keyframe times,
interpolation, tangents and temporal easing where decoded. Unsupported types
are marked, not evaluated. It does not render, execute expressions, resolve
missing assets or run plugins.

For a nested value, copy its exact `path` from `propertyTree` into the edit's
`propertyPath`; use the actual composition/layer IDs. The 0-based sibling
index **and** match name resolve each segment, disambiguating duplicate effects
or shapes. For example (illustrative indices):

```json
{"compId":1,"layerId":15,"propertyPath":[
  {"index":1,"matchName":"ADBE Root Vectors Group"},
  {"index":0,"matchName":"ADBE Vector Shape - Rect"},
  {"index":0,"matchName":"ADBE Vector Rect Size"}
],"value":[640,360]}
```

Use `keyIndex` (1-based) for an existing keyframe; omit for a static value.
Supported deep edits include finite numeric scalars/vectors/colors and mask or
vector path geometry (`vertices`, `inTangents`, `outTangents`, `closed` from the
snapshot; same point count, no feather points). Source text still uses the
legacy static-text shorthand. This basic editor does not provide custom values, key insertion/deletion, expression modification, relinking, parenting changes, or effect creation. For supported structural changes, use the advanced transaction guide above. The editor rejects changes that fail read-back or
alter unrequested key values or decoded key timing/interpolation/easing on the targeted property, for
both shorthand and deep paths (including batches of distinct keys). Linear speed calculated from adjacent values
may change with a requested value edit; Bézier ease and spatial tangents
must survive read-back. A
no-op is lossless for validated files; deliberate edits may materialize default
chunks or change encoding, so editing a value back is not guaranteed to restore
the original bytes. Retain the original.

## Reproducible external corpus

The [pinned manifest](aep-corpus.json) lists actual AEP files from:
- [Airbnb Lottie iOS](https://github.com/airbnb/lottie-ios), Apache-2.0 —
  existing motion-design example projects, not generated by Open Mograph.
- [Fortiche / py-aep](https://github.com/forticheprod/py-aep), MIT —
  specialized compatibility fixtures (cameras, masks, keyframes, effects,
  missing footage, track mattes, parenting, expressions, Essential Graphics).
- [Boltframe / aftereffects-aep-parser](https://github.com/boltframe/aftereffects-aep-parser), MIT —
  independent existing binary project examples.

Credits belong to the original authors and contributors; no third-party AEP
binaries are bundled. Downloads are pinned by commit and SHA-256; Git LFS
fixtures use their binary media URL rather than an LFS pointer. Download and
test locally with Python and network access, or omit `--download` for a populated
cache:

```sh
# Run from the source repository.
python3 research/mograph/aep/aep-corpus-test.py /tmp/aep-corpus --download --report report.json
```

The test records unchanged binary roundtrip, targeted edit, read-back, edit
reversal, original-file integrity, and full decoded composition/property
comparison after reversal. It also records blocked edit attempts and whether
reversing the edit recovers the exact bytes; the latter is informative, not a
pass condition. Review the [checked-in compatibility report](aep-corpus-results.json). In the Linux cloud (py-aep 0.21.0), all 18 third-party projects passed unchanged byte identity and one targeted edit/reversal with decoded composition/property identity. Five returned to the same bytes after reversal; 13 did not. The earlier run rejected eleven candidates; the refreshed run distinguishes computed linear speed from authored easing and accepted all preferred candidates. The corpus spans AE 14.0–26.5. Adobe itself is
not installed, so there is no actual AE opening, rendering or visual-identity
claim. Unknown features can survive an unchanged binary roundtrip without
being editable or usable in another AE version.

## Verification

```sh
python3 research/mograph/aep/test_aep_native.py -v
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
