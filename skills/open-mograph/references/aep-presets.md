# Native animation presets and effect plug-in dependencies

## Research and scope

Adobe's [animation preset documentation](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/effects-and-animation-presets/effects-animation-presets-overview.html)
defines FFX as reusable animation settings. Native FFX uses a RIFX/FaFX
container rather than AEP's RIFX/Egg! root. The MIT-licensed
[MarBou92 FFX Compatibility Tool](https://github.com/marbou92/FFX-Compatibility-Tool)
(pinned tree 5b4852741489df20e1e94bc728e67e4fe0b6d6a6) documents the tdsp
target paths, sspc effect blocks and sentinel, repeated definitions, and
property-only preset variants. Its actual multi-plugin fixture is included
in the reproducible test manifest by reference, not redistributed.
The independent codec here uses those format observations and Fortiche
Production's [py-aep](https://github.com/forticheprod/py-aep) 0.21.0's
typed sspc parser/writer, property API and effect attachment mechanism.
No external implementation code or preset binaries are bundled.

Adobe's SDK plug-ins are compiled host modules (Windows .aex, macOS .plugin).
A project's effect blocks are **not** the executable plug-ins. A Linux cloud
worker can deserialize, preserve, and edit stored effect parameters, but
cannot execute proprietary plug-ins, validate licenses, evaluate expressions
or render with Adobe's runtime. Never install or execute downloaded native
plug-ins on the cloud worker. A real licensed AE installation and matching
plug-in versions remain necessary for visual/render verification.

Credits: MarBou92 (MIT), Fortiche Production / Aurore Delaunay (MIT),
and [rendertom/PseudoEffect](https://github.com/rendertom/PseudoEffect) (MIT,
researched desktop apply pattern; not a dependency). The pinned test
manifest also references publicly shared preset examples from
[nelsondooley/after-effects-presets](https://github.com/nelsondooley/after-effects-presets)
and [Matoseb/after-effects-goodies](https://github.com/Matoseb/after-effects-goodies).
Those public collections do not state a license; used only to test local
compatibility, with no source or binaries copied into Open Mograph. Adobe
and plug-in vendor product/parameter names identify compatibility only.

## Cloud workflow

```sh
python3 -m pip install -r skills/open-mograph/scripts/aep-requirements.txt
p=skills/open-mograph/scripts/aep-presets.py
python3 "$p" inspect MyPreset.ffx Preset.json
python3 "$p" roundtrip MyPreset.ffx Preset-Copy.ffx
python3 "$p" catalog Client.aep EffectCatalog.json
```

Inspection validates chunk lengths, preserves padding, identifies target
paths, effect-only candidates, file-format version, match names, preset
dependencies, and XMP or recognized pseudo-effect JSON trailer. It
re-encodes the tree and requires exact byte identity. Opaque plugin blocks
remain opaque. A catalog lists stored effect instances, decoded parameters
and backend built-in match names; **neither list proves a plug-in is
installed**.

To apply the supported native effect-only FFX profile:

```sh
python3 "$p" apply Client.aep MyPreset.ffx Client-Edited.aep \
  --comp-id 1 --layer-id 15 --undo Client-Undo.json
```

Use actual IDs from native inventory. Opt in to inserting external and
pseudo-effect descriptors with `--allow-external`. This does not install or
run the plug-in. The native method requires:

- Complete effect-only FaFX with a matching AEP file-format version (92+),
  matching composition internal timebase on every stamped parameter,
  original effect blocks and a first full parameter descriptor.
- A known direct Effect Parade path, with one final sentinel, matched
  effect block count and supported container structure. The declared match
  name must agree with parameter IDs and the ordered descriptor schema;
  known built-ins must match the pinned backend's clean control types.
  Repeated instances must match the first descriptor. Mismatches are
  rejected even with external opt-in.
- Repeated effects may reuse the first descriptor; multiple conflicting
  descriptors, existing same-match-name definitions in the target project,
  non-owner layer references, property-only presets, legacy formats,
  unknown trailers, and typed binary drift are rejected.
- The preset is inserted at its stored absolute key times (not shifted to
  the current-time indicator). Source and destination dimensions may affect
  normalized point parameter interpretation. Use the AE host if exact
  Adobe application semantics, timing offsets or context rebinding is needed.

Each effect's full serialized sspc bytes, including keyframe data, parameter
definitions, expressions and custom opaque plug-in chunks, must survive
typed parse/write unchanged except explicit owner layer ID remapping. The
transaction checks all preexisting target-layer effect blocks too, retains
untouched item/layer scopes and root chunks, verifies the edited file after
reopening, saves a hash-bound undo journal, and never overwrites source.

### Edit imported effect parameters

Inspect with `aep-native.py inspect --deep` to get a full, absolute
`propertyPath` (0-based indexes and stable match names). In a new
`aep-project.py` transaction inventory, add:

```json
{"op":"set-effect-parameter","compId":1,"layerId":15,
 "propertyPath":[{"index":4,"matchName":"ADBE Effect Parade"},
                 {"index":0,"matchName":"S_BlurMoCurves"},
                 {"index":28,"matchName":"S_BlurMoCurves-0058"}],
 "value":1.25}
```

Indices are illustrative; copy exact path from the target. Include a
1-based `keyIndex` for an existing numeric key. The operation verifies
all decoded keys and metadata, and all serialized effect blocks against
the expected final transaction state. Independent parameter edits on the same
layer can be batched; duplicate targets and unplanned effect-block changes
are rejected. Unsupported custom parameter values and
expression-driven properties fail closed. Apply and undo using the
[transaction workflow](aep-transactions.md). Keep journals private;
they can contain substantial original project bytes.

## Automatic native/desktop routing

For a preset of any Adobe-supported category, use the preparation command.
It makes a native AEP and exact undo journal only when the strict importer
can verify them; otherwise a known compatibility limitation produces a JSX
for Adobe's native loader, not a simulated AEP.

```sh
python3 "$p" prepare Client.aep MyPreset.ffx Client-Edited.aep \
  --undo Client-Undo.json --jsx ApplyPreset.jsx \
  --desktop-source 'C:/Projects/Client.aep' \
  --desktop-preset 'C:/Presets/MyPreset.ffx' \
  --desktop-output 'C:/Projects/Client-edited.aep' \
  --comp-id 1 --layer-id 15 --allow-external
```

Use `--host-only` for Adobe's application semantics (including combined,
property-only, legacy, text, masks, expressions and third-party presets).
Nonzero `--time` also selects the host. If the local inspector cannot
decode a trusted FFX, explicitly add `--allow-opaque` to delegate its
unchanged bytes to After Effects. This never bypasses native safety checks.
Unknown or malformed files are refused by default; Adobe may still reject
them. The preparation command binds both the source AEP and the preset to
SHA-256, validates the target, and returns either `native-verified` or
`requires-after-effects`. The latter does not create an edited project
or undo journal. Dependency discovery is partial, and the desktop must
have the correct Adobe version, compatible layer type and licensed plugins.
No universal native decoding or guaranteed execution is claimed.

## Actual Adobe fallback for unsupported FFX

The generator emits an ES-compatible JSX that uses Adobe's native
[Layer.applyPreset](https://ae-scripting.docsforadobe.dev/layer/layer/#layerapplypreset)
API. It verifies the saved source project, required discovered effect match
names against app.effects, target IDs, unlocked layer, and unused output.
It selects exactly one layer before calling applyPreset (the API otherwise
applies to all selected layers, or creates a solid if none is selected).
It hashes the desktop FFX in binary mode and refuses a SHA-256 mismatch
against the inspected preset (64 MiB maximum). It restores selection and
playhead before saving, and saves only to the new output path.
The `prepare` route additionally verifies the desktop source SHA-256 (256 MiB maximum).
The actual FFX, source AEP, and output path must be accessible on the
desktop; no plugin binary or FFX is installed by the script.

```sh
python3 "$p" host-jsx MyPreset.ffx ApplyPreset.jsx \
  --desktop-source 'C:/Projects/Client.aep' \
  --desktop-preset 'C:/Presets/MyPreset.ffx' \
  --desktop-output 'C:/Projects/Client-edited.aep' \
  --comp-id 1 --layer-id 15 --time 1.5
```

Open the exact saved project in AE 22+ and run the script. On error after
the undo group begins, undo or reopen the unchanged original before
continuing. The cloud does not run the script in actual AE; a mocked-host
test checks selection isolation, missing-plugin refusal, FFX hash mismatch,
restoration on failure and restoration before save. Property
presets and pseudo-effects may have dependencies not discoverable from
direct effect paths. Check missing effects, plugin versions, expressions,
fonts and footage in AE and render reference frames before asserting visual
fidelity. Use a trusted preset in a private directory and avoid changing it
while the host script runs.

Before a production release, repeat the host smoke test on Windows and macOS:
open the exact source, verify missing-plugin and mismatched-FFX refusal, apply
the matching preset to a single selected target, reopen the new output, check
selection/playhead and effect parameters/keyframes, and render reference frames
with the required plug-ins installed. Record the AE and plug-in versions.
Headless CI cannot replace this desktop release gate.

## Reproducible verification

```sh
# Run from the source repository.
python3 research/mograph/aep/aep-presets-test.py /tmp/ffx-cache \
  --aep-cache /tmp/aep-corpus --download --report ffx-results.json
python3 research/mograph/aep/test_aep_presets.py -v
```

Use the existing AEP corpus test/download instructions for the pinned
Boltframe AEP target. The [FFX manifest](ffx-corpus.json) pins every URL,
commit and SHA-256. The [recorded results](ffx-corpus-results.json) include
eight actual FFX files (eight byte-identical roundtrips), seven compatible
direct imports (33 complete effect blocks, seven exact undos), and one
intentional legacy format refusal with no native outputs. The updated corpus
also exercises automatic routing for all eight presets and explicit desktop
script generation for all eight, including the legacy preset. The multi-plugin preset
also imported into the actual Boltframe Property-01 AEP; Sapphire Brightness
was edited from 1.0 to 1.25 and the first Boris Continuum Directional Blur
key from 80 to 75, with successful verification and exact undo for each.
The restored source hash was checked. No third-party plugin execution or
Adobe-rendered frame was tested. A 100% pass rate is limited to the
specified structural test cases, not universal FFX/plugin compatibility.
