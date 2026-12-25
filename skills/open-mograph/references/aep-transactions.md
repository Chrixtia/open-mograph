# Advanced native AEP project transactions

This optional Linux-native workflow extends [native-aep.md](native-aep.md).
It is not an implementation of the After Effects rendering engine. Adobe's
[AEP documentation](https://helpx.adobe.com/after-effects/using/projects.html)
describes a binary project with references to media; Fortiche's
[py-aep documentation](https://forticheprod.github.io/py-aep/) exposes a
reverse-engineered API, including property/keyframe and structural operations.
The [upstream feature matrix](https://github.com/forticheprod/py-aep/blob/main/readme.md)
explicitly excludes expression evaluation and rendering. Proprietary plugin
payloads, installed fonts, source media and version-specific runtime behavior
therefore cannot be validated visually without the corresponding AE installation.
Credit: Fortiche Production / Aurore Delaunay, MIT, py-aep 0.21.0.

## Workflow

Install the optional dependency and inspect the actual file:

```sh
python3 -m pip install -r skills/open-mograph/scripts/aep-requirements.txt
tx=skills/open-mograph/scripts/aep-project.py
python3 "$tx" inventory Client.aep Plan.json
python3 skills/open-mograph/scripts/aep-native.py inspect Client.aep Deep.json --deep
```

Inventory records item/comp/layer IDs, parenting/source IDs, expressions,
gradient stops, renderer names, render queue item IDs, scope hashes and the
source SHA-256. Use deep inspection for numeric property paths. Preserve
`format`, `platform`, and `sourceSha256` and populate `operations` in Plan.json.
For example, replace the illustrative IDs with IDs from the inventory:

```json
[
  {"op":"set-expression","compId":1,"layerId":15,"property":"opacity",
   "expression":"value * 0.9","enabled":true},
  {"op":"marker","compId":1,"frame":24,"comment":"Scene transition"},
  {"op":"add-layer","compId":1,"kind":"camera","name":"Transition camera"}
]
```

```sh
python3 "$tx" apply Client.aep Plan.json Client-Edited.aep --undo Client-Undo.json
python3 "$tx" undo Client-Edited.aep Client-Undo.json Client-Restored.aep
cmp Client.aep Client-Restored.aep
```

Use a new filename for each output. Keep the undo journal private: it contains
compressed original file bytes, potentially substantial portions of the project.
On POSIX the journal is created with owner-only permissions (0600 or stricter).
On other platforms use a private directory with appropriate access controls.
This is a reversible byte splice with SHA-256 binding to the edited file,
**not** a claim that manually reversing arbitrary semantic changes yields the
same binary encoding. The original source is not overwritten. Each transaction
does an exact parse/save/reparse preflight, reopens the edited AEP, evaluates
explicit structural read-back predicates, rejects unexpected changes to
untouched serialized item/layer scopes and global root chunks, preserves XMP,
and verifies exact recovery before publishing. Undo can recover the original
without access to the original source file. The journal is not encryption.
Transactions limit original and edited projects to 256 MiB; undo also bounds
encoded and compressed payloads, journal reads and decompression, rejecting
malformed or oversized records before publishing output.

## Operation reference

Every operation has explicit `op` and uses `compId`, unless creating a comp.
Layer operations require `layerId`; property operations require a deep
`propertyPath` (0-based index + match name per segment) or the shorthand
`property` (position, scale, rotation, opacity, text). Key/stop/queue indices
are 1-based; markers and insertion use a 0-based composition frame.
Operations are allowlisted, not arbitrary Python or JSX execution.

| Operation | Additional fields and scope |
| --- | --- |
| apply-ffx | presetPath, presetSha256, allowExternal (optional boolean); see [presets guide](aep-presets.md) for strict compatibility gates |
| set-effect-parameter | absolute effect propertyPath, value, optional keyIndex; verified numeric parameter editing |
| set-expression | expression string, enabled boolean; stores expression, never evaluates it |
| insert-key | frame, numeric scalar/vector value; existing key metadata must survive |
| remove-key | keyIndex; existing keys must survive, last key becomes static |
| move-key | keyIndex and destination frame; retime an existing numeric key within its neighboring keys |
| set-key-interpolation | keyIndex, inInterpolation/outInterpolation (LINEAR, BEZIER, HOLD as supported by property) |
| set-text | value string, keyIndex for animated source text; verifies authored text and style runs of all keys; refuses mixed-style target documents |
| set-gradient-stop | keyIndex if animated, stopIndex, color [r,g,b] in 0..1; verifies all key values, alpha stops, topology and key metadata |
| marker | frame, comment; optional layerId, otherwise composition marker; rejects existing marker |
| set-layer | field (name, comment, enabled, shy, motion_blur, guide_layer), value |
| set-comp | field (name, comment, motion_blur, hide_shy_layers), value |
| set-parent | parentId or null; preserves local transforms with set_parent_with_jump, rejects cycles |
| set-track-matte | matteId or null, mode (ALPHA, ALPHA_INVERTED, LUMA, LUMA_INVERTED, NO_TRACK_MATTE) |
| replace-source | sourceId of an existing footage or comp item; no expression rewriting, no recursive comp cycle |
| add-effect | matchName of an upstream-supported effect, e.g. ADBE Slider Control |
| add-comp | name, width, height, fps, duration (seconds); root folder |
| add-layer | kind (text, shape, null, camera, light, source), name; text requires text, source requires sourceId |
| set-renderer-quality | value integer 0–100, Advanced 3D only |
| set-render-queue | queueIndex, field (comment or render), value; compId must match |

For Orbit, target Headline opacity key 2 with `{"op":"move-key","compId":1,"layerId":15,"property":"opacity","keyIndex":2,"frame":32}`, using the actual IDs from the inventory. The operation moves the existing key directly. It keeps values, authored ease and interpolation, and verifies every key after binary reopen. The slope of a linear segment can change when its duration changes. Destinations must be displayed composition frames and cannot cross or collide with another key. Roving and auto-Bézier tracks, expressions, and separated dimensions require another verified route.

For structural operations using newly assigned IDs, inventory the saved file
again before the next transaction. Overlapping dependent operations whose
final state cannot satisfy all read-back predicates will fail closed.
For shape geometry and existing numeric-key values, continue to use
`aep-native.py edit` as documented. This transaction interface does not cover
all operations in the upstream API; unknown types, custom plugin parameters,
asset relinking, and unsupported structural operations remain unsupported.

## Verification and scope of proof

The project test uses the [original pinned corpus](aep-corpus.json) and
[six additional pinned fixtures](aep-project-corpus-extra.json) from Fortiche:
nested source comps, animated gradients, mask feather falloff, Essential
Graphics media replacement, Advanced 3D renderer options and OpenEXR render
queue. Original sources: [Airbnb Lottie iOS](https://github.com/airbnb/lottie-ios)
(Apache-2.0), [Fortiche py-aep](https://github.com/forticheprod/py-aep) (MIT),
[Boltframe AEP parser](https://github.com/boltframe/aftereffects-aep-parser)
(MIT). Source SHA-256 and commit pins are checked. No third-party binaries
are distributed.

```sh
# Run from the source repository.
python3 research/mograph/aep/aep-project-test.py /tmp/aep-corpus --download --report project-results.json
python3 research/mograph/aep/test_aep_project.py -v
```

The recorded Linux cloud run passed 24/24 exact no-op round trips (72 compositions, 265 layers), 80/80 edit transactions (126 verified operations), 80/80 byte-exact undos, 1,714 unchanged serialized item/layer scope checks and 2,117 unchanged global root chunk checks. Nine synthetic native/transaction regression tests passed.

See [recorded run](aep-project-results.json) for per-file operation checks,
byte hashes, exact undo, and raw preservation counts. Global RIFX chunks
are independently scanned from on-disk bytes; the Fold container contains
project items, so untouched items and layers are checked with the pinned
backend's serialized chunk payloads. Folder child payloads are checked
individually, not double-counted in parent scope hashes. Expected project
counter/effect table/render-queue changes are allowed only by the relevant
operation. Changes within a targeted layer or comp scope are not proven
semantically harmless; plugin execution/rendering, media availability and
external assets are not proven by a hash. A full Adobe-hosted smoke test and
frame comparison remain necessary to claim visual equivalence.
