# After Effects file support research

[Roadmap](../ROADMAP.md) · [Candidate inventory](ae-coverage-v1.json) · [Acceptance briefs](README.md)

Research snapshot, December 2026. Adobe's guides describe several releases. The Orbit sample declares 24.0x55. Even when an API appears in the current documentation, confirm availability in that exact build before selecting it. The work below defines experiments. Only the [capability matrix](../skills/open-mograph/references/capability-matrix.md) describes current product support.

## Decide what the recipient needs

An editor asks for “the same project with a new title.” First establish which text, timing and media must remain editable, what applications the recipient has, and which outputs they requested. Identify each source by digest and type, inventory linked assets and record the host build and OS. Keep the original read-only. Resolve the target using the current snapshot, including expected values. Write a new copy and verify it in a separate open session. If the only available route flattens a required control, stop before writing.

The [Adobe format table][formats] separates import from export. In this inventory, an inspection of imported media uses the existing host importer. An edit means a control remains editable in the project. A render checks appearance or sound in a composition. Export means producing the named format and opening it in a second reader. A render using Illustrator artwork establishes nothing about writing Illustrator files.

## Projects, scripts and templates

| Input | Research finding and implementation | First failure to reproduce |
| --- | --- | --- |
| AEP | Adobe's [project guide][projects] identifies the binary master. Gate the [native writer](../skills/open-mograph/references/native-aep.md) on exact no-op bytes. Compare the same edit through the [JSX bridge](../packages/cli/src/ae-bridge.ts). Preserve unknown chunks and compare untouched fields after reopen. | Change the source after inspection. Reject the stale edit before creating an output. Restore a valid native edit with its own journal and compare the original digest. |
| AEPX | XML includes hex-encoded binary state. Use AE Save As, capture the project structure and import the copy into an empty project. [Layer IDs change on import][layer]. Match by scope, type, source graph and ordered siblings, then bind fresh IDs. | Two identically named siblings exchange sources. Detect the changed reference even when names and dimensions still match. |
| AET | [Opening a template creates an untitled project][projects]. Instantiate twice, edit only the first, save both as new AEPs and compare the second to the original snapshot. | An edit leaks to instance two or changes the template digest. |
| FFX | [Presets][presets] can contain animation and effects. Use the [preset codec](../skills/open-mograph/scripts/aep_preset_codec.py) only for verified structures. The [scripting guide][layer] says applyPreset targets the selection and can create a solid when nothing is selected. Exercise the existing selection and time restoration on success and error. | Preselect two unrelated layers. Apply at two distinct times. Verify only the intended layer changed, then repeat with the effect missing. |
| MOGRT | [Essential Graphics][mogrt] exposes supported controls from the primary hierarchy. Record the authoring app, controller names and values. Export from AE, install in Premiere, edit text and replace media, save and reopen the sequence. | A visible headline is baked or an exposed control belongs to a disconnected composition. Reject editable delivery even if the first frame matches. |
| JSX, JSXBIN, panels and plug-ins | [Scripts][scripts] can operate on the open project. Separate data import from execution. Inventory unknown code without running it. Use a reviewed bridge in an isolated host with recorded permissions. Test plug-ins only with licensed versions. | Disabled file writing, cancelled save or missing plug-in must leave the source untouched and identify the blocked step. |

## File fixtures for AE-06

Each suffix below maps to a feature ID beginning with `file-` in the inventory. Supply a licensed tiny fixture and an independent expected result per case. The names identify planned fixtures. A machine-readable requirement alone supplies no test result.

| Suffix | Acceptance check | Rejection or limit |
| --- | --- | --- |
| aaf, omf | On Windows inspect imported AAF references and reopen the saved project. For OMF compare raw essence duration and channels through export. | Adobe lists Windows-only AAF import and Windows-only raw OMF essence. Five macOS rows are excluded. Keep timeline reconstruction outside the OMF claim. |
| prproj | Exchange a cut with a named Premiere build. Compare source identities, cuts, in/out points and a transition after reimport. | Detect unsupported transitions or flattened Dynamic Link content. Test live linking separately. |
| psd, ai | Import as footage and as layers where available. Compare bounds, anchors, layer order and alpha. Edit one PSD layer transform and separately check PSD export. Magnify AI artwork with continuous rasterization. | Check missing fonts, changed layer names and color-profile conversion. AI is import-only in the table. |
| exr, png | Use a numbered sequence, a known alpha ramp and named EXR channels. Compare linear samples before display conversion and alpha over black and white. | Remove a middle frame. Reject a silent duration change or missing required channel. |
| wav, mov-prores | Align a stereo impulse with a known frame and decode output independently. For MOV specify ProRes 4444 with alpha and compare rational frame timestamps, transfer tags and transparency. | Reject a missing encoder, dropped alpha or channel swap. Container recognition alone cannot qualify a codec. |
| r3d, mxf | Record importer version, camera interpretation, timecode, pixel aspect, color and audio tracks. Reopen after moving the media root. | Fail a wrong reel with the same basename or unsupported essence. Split MXF by codec before release. |
| c4d | Record Cineware version, selected camera, lighting and a texture. Move the package and reopen the exported scene in its intended reader. | Report missing Cineware or texture paths. Test editable geometry separately. |
| json, csv, tsv | Exercise strict JSON, quoted commas, tab delimiters and Unicode headers. Change one value, collect the data layer and render after disconnecting the original path. | Reject invalid JSON, a renamed field and a missing data file. Adobe [recommends a timeline data layer][data] for linked Premiere and Media Encoder workflows. |
| mgjson, jsx-data | Sample time-varying values on both sides of a boundary. For mgJSON test the sync list against a renamed layer. Use a trusted static object as JSX data in a separate import-only fixture. | Fail incorrect sample alignment. Never execute imported data as an automation script. |

## Expand the inventory without overstating coverage

1. For each [release][release], reconcile the format table with the host Import menu, Render Queue output modules, File → Export, Media Encoder and installed extensions. Record direction, OS, version, codec, color depth, alpha and prerequisites. Split the remaining still formats, audio codecs, camera RAW families, video containers, image sequences, 3D models, Maya cameras, XML interchange, LUTs and color profiles into individual fixtures. Check beta features separately. Every unclassified entry remains a discovery gap.
2. Check API availability per build. For example, [CharacterRange][range] arrived in 24.3. On the 24.0 candidate, refuse a mixed-style edit that would flatten text. Use a later profile to test multiple styles, missing glyphs and the case where a mixed attribute returns undefined. For mattes, inspect the actual [matte source][matte] after changing layer order.
3. Match effects by stable identifier. The [pinned table][effects] yielded 313 distinct normalized IDs, all present in the candidate. Enumerate the installed set independently. For each new or legacy entry, record availability, parameter type, range, units, key support, bit depth, renderer and a changed pixel region. Retain absent and obsolete entries in the release diff.
4. Separate media and project extensions. The [AEIO guide][aeio] assigns pixel and audio I/O to media modules and points timeline or project exchange toward AEGPs. Use the existing importer first. Add an extension only for a demonstrated gap with a licensed fixture and its own deployment test.
5. Compare the [render queue item][queue] to each [output module][module]. Capture composition, work area, render settings, sequence numbering, codec and destination. Interrupt a render, change one dependency and compare resumed frames to a clean run. Repeat with a missing font and a missing encoder.
6. Follow [release qualification](07-release.md). Collect source and output digests, before and reopened snapshots, untouched controls, decoded frames, audio samples where relevant and a recipient edit. Keep provenance review separate from byte verification. Every exclusion narrows the release statement.

[projects]: https://helpx.adobe.com/after-effects/using/projects.html
[formats]: https://helpx.adobe.com/after-effects/desktop/get-started/supported-file-formats/supported-file-formats.html
[presets]: https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/effects-and-animation-presets/effects-animation-presets-overview.html
[mogrt]: https://helpx.adobe.com/after-effects/using/creating-motion-graphics-templates.html
[scripts]: https://helpx.adobe.com/after-effects/desktop/automate-in-after-effects/automate-animation/scripts.html
[data]: https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/data-driven-animation/data-driven-animations.html
[release]: https://helpx.adobe.com/after-effects/desktop/what-s-new/release-notes-after-effects.html
[layer]: https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/layer/layer.md
[range]: https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/text/characterrange.md
[matte]: https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/layer/avlayer.md
[effects]: https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/matchnames/effects/firstparty.md
[aeio]: https://github.com/docsforadobe/after-effects-plugin-guide/blob/2f9e318b29cde7079960d54fdb66c3f5472a5773/docs/aeios/aeios.md
[queue]: https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/renderqueue/renderqueueitem.md
[module]: https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/renderqueue/outputmodule.md
