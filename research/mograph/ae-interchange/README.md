# After Effects interchange fixture protocol

Use an independent run directory for each host and scenario. Start with the original [Orbit storyboard](../../../skills/open-mograph/references/ae-demo.json) so the fixture has supported editable properties and no paid plug-ins, external footage or fonts to transfer. The artifact verifier checks file structure, immutability and preservation of the values exposed by the existing AE bridge. Adobe reopens and snapshots the project on the desktop.

## Prepare and record the source

Build the CLI and generate the [desktop bench bundle](../../../roadmap/01-host.md), or follow the [binary creation](../../../skills/open-mograph/references/native-aep.md) and [JSX export](../../../skills/open-mograph/references/export-ae.md) workflows. Keep the generated project beside its sanitized evidence. Copy the project to a new directory as `Source.aep`. Generate the existing inspector once.

```sh
node packages/cli/dist/cli.js import-ae --out /path/to/run/Inspect.jsx
```

Open the saved `Source.aep` in AE, run `Inspect.jsx` through **File → Scripts → Run Script File**, and write `Before.json`. Record the build shown by AE and the OS before converting the project.

```sh
python3 research/mograph/ae-interchange/verify.py record-source /path/to/run aepx 24.0x55 windows
```

Replace the scenario, build and OS with the actual run values. The command refuses to replace an existing receipt. Keep `Source.aep` and `Before.json` intact until after verification.

## Produce the result on the host

| Scenario | Adobe procedure |
| --- | --- |
| `aep` | Choose **File → Save As → Save a Copy** and name it `Result.aep`. Close the source and open the copy. |
| `aepx` | Choose **File → Save As → Save a Copy As XML** and name it `Interchange.aepx`. Record the intermediate before opening it. Close the source, open the XML project, and use **File → Save As → Save As** to save a binary `Result.aep`. Close and reopen it. |
| `aet` | Copy the binary project as `Template.aet`, then record the intermediate. Close the source and open the template. Adobe creates an untitled project. Save it as `Result.aep`, then close and reopen the copy. |
| `older` | Choose **File → Save As → Save a Copy As <previous major version>** and name it `Result.aep`. Reopen it on the corresponding older AE version. Record the exact receiving build. If the command or receiving host is unavailable, record the scenario as blocked. |

The [Adobe project format guide](https://helpx.adobe.com/after-effects/using/projects.html) documents the XML save command, the template naming convention and the previous-major Save a Copy command. The XML validator uses the Adobe namespace and root found in an [exported AEPX sample](https://github.com/inlife/aftereffects-project-research/blob/9f94f5a5dcb38f3ca2dba98c681afbbcfd287cf4/projects/empty.aepx). The fixture tests cover UTF-8 and UTF-16. It refuses malformed XML, unrelated XML and declarations that can expand external or inline entities.

For `aepx` and `aet`, record the file you will open before opening it.

```sh
python3 research/mograph/ae-interchange/verify.py record-intermediate /path/to/run
```

After reopening the result, run the same inspector and write `After.json`. Verify using the actual receiving build. For the `older` scenario, record the receiving major version separately from the exact source build.

```sh
python3 research/mograph/ae-interchange/verify.py verify /path/to/run 24.0x55
```

The verifier ignores item and layer IDs because interchange may reallocate them. It compares ordered composition and layer metadata, bridge-visible values, and each precomp binding when captured by the current inspector. The inspector emits a source composition ID or null. The verifier resolves IDs to their position in the captured composition list, so a regenerated ID passes but a binding to another, identically named composition fails. For binding evidence, generate both captures with the current inspector and include a nested composition in the fixture. Legacy captures can still prove the earlier metadata and property checks. It refuses unsupported snapshot properties rather than accepting two matching failure markers. Review external footage bindings, missing media, renderer state, plug-in data, and rendered appearance separately on the host. For cancellation or interruption, retain the original source receipt and record the observed failure. An absent or partial result must fail verification. A failed conversion does not satisfy AE-02.2.

Attach the receipt and verifier output to the host run record with the actual AE builds. The verifier's `hostProvenanceVerified` is always false. A passing local check can confirm supplied evidence is internally consistent. The separate desktop evidence establishes that Adobe produced the files.

## Run the verifier tests

```sh
python3 -m unittest discover -s research/mograph/ae-interchange -v
```

The tests use synthetic fixtures to exercise the four accepted scenarios, altered source and intermediate files, wrong binaries, stale snapshots, unsafe XML and observable drift.
