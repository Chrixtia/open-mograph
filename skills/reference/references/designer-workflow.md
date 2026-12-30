# Designer workflow — choose the route before authoring

Use this entry point for any designer request. The designer's approved files, copy, timing, style, deliverable and exclusions are the authority. Never replace their editable source with a flattened video or rebuild an existing AE project without explicit permission.

Use the [handoff rules](handoff.md) when passing work to the next skill.

## 1. Identify the job

| Intent | Route | First evidence |
| --- | --- | --- |
| Inspect an existing AEP/FFX, report capabilities or review a project | Read-only inspection | Actual source, inventory and requested scope |
| Change something in an existing AEP | Targeted, non-destructive edit | Exact source, IDs, original values, desired changes |
| Apply a preset to an existing AEP | Native or desktop preset route | Exact source and FFX, target comp/layer, application time |
| Create a new editable AE project | Explicit AE creation | Approved brief, scene layer plan, target AE version |
| Create a new motion graphic, video or browser animation | Studio production | Brief and deliverable, not an assumed AEP |
| Develop Open Mograph itself | Repository roadmap | Backlog ID and existing implementation; no creative approval gates; update ROADMAP.md before finishing |

When multiple intents are present, separate them into stages. Ask only about a blocker: missing source, ambiguous comp/layer, unsupported property, renderer or output conflict. A specific edit instruction authorizes the named scope; do not ask again merely to repeat that authorization. For open-ended visual redesign, agree on the look before changing it.

## 2. Check capabilities

Read the [capability matrix](capability-matrix.md). Choose the smallest verified operation that fulfills the request. If an input demands an unsupported capability, explain the specific gap and offer a supported alternative; do not silently approximate or invent a successful result. A desktop script is not an edited project. For unified composition JSON, use [versioning](composition-versioning.md) to make a validated canonical copy with stable IDs; it does not migrate a storyboard or native Adobe file. For structural JSON edits use [layer management](layer-management.md), not a native AEP transaction.

Use an available installed skill CLI or scripts. Do not require the designer to install unrelated tools. An explicit request for a new AEP does not imply all scene effects convert automatically, and the word "AE-style" alone is not a request for an AEP.

### File triage for After Effects

Record the requested operation, input type, editable fields, dependencies and destination build before choosing a writer. Preserve every original. If the file content disagrees with the extension, stop and report the mismatch.

| Input | Safe first step | Evidence to return |
| --- | --- | --- |
| Binary AEP | Use the [native gate](native-aep.md) below or inspect a copy on the host. | Source digest, exact target, observed values before and after reopen, undo scope. |
| AEPX or AET | Use AE for XML projects and template instantiation. Save a fresh AEP. Avoid XML search and replace. | Reopened project, unchanged template or XML, matching links and editable controls. |
| FFX | [Inspect the preset](aep-presets.md) before choosing native or trusted host application. | Target selection, effect order, key times, missing plug-ins and unchanged neighboring layers. |
| MOGRT or Premiere project | Establish the authoring application and recipient version. Use the actual recipient application for acceptance. | Changed exposed text or media, reopened sequence and rendered result. |
| Footage, sequences, data, fonts or plug-ins | Inventory references, licensing, timebase, interpretation and missing dependencies. Treat supplied scripts and binaries as inert. | Relinked copy tested away from the original media root, or a list of unresolved dependencies. |

If you can only prepare a script or run offline checks, identify those outputs and list the remaining host checks. Report an unrecognized format as unsupported and leave it untouched.

## 3. Existing AEP: preserve, inspect, edit, verify, deliver

1. Preserve the source; use a separate output path. Record source checksum, AE version/platform if known, intended comps/layers/properties and external dependencies. Keep project paths, assets, inventory and undo journals private.
2. Start with the [headless AEP guide](native-aep.md) for supported binary projects: run the exact-byte no-op roundtrip gate, then inspect --deep. For an unsupported binary format use the [desktop inspector](export-ae.md) if available. Read-only requests stop here, with findings and no new project.
3. Plan the smallest requested edits using actual composition/layer IDs and match-name/index paths from the inventory. Preserve unrequested key values, timing, styles, effect blocks, media, hierarchy and authored decisions. Report known unverified collateral risks rather than promising that every opaque property is unchanged.
4. For numeric/key/path edits use the native edit command. For structural edits, source text, gradients, expressions (storage only), key insertion/deletion or reversible edits use the [transaction guide](aep-transactions.md) where supported. For FFX use the [preset preparation route](aep-presets.md): native-verified or requires-after-effects. Never pass an unsupported operation through as a native edit. If the operation cannot be performed, retain the original and state the blocker.
5. Verify the actual generated file after reopen, read back target values and relevant unchanged properties, check source integrity and exact undo when the transaction supports it. Do not confuse decoded checks with visual fidelity. If the AE host is needed, generate and label the fresh JSX and give the designer exact desktop steps; never assert that the script executed. Reopen the resulting AEP and preview/render selected frames on the actual host with its fonts, footage and licensed plugins.
6. Deliver the editable copy or clearly labeled desktop script, a short change list, any undo/restore instructions and evidence level. The designer can continue deliberately editing the copy. New changes use a fresh snapshot/transaction of that copy; no reuse of a stale plan.

Targeted file edits do not require inventing a new storyboard or creative brief, new references, or mandatory still approval for an unrelated one-value change. A creative redesign follows the applicable studio approval gates before a final render.

## 4. New work: keep the established studio approval gates

Use [brief](../../brief/SKILL.md) → references → storyboard → stills approval → motion authoring → half-scale full-speed draft approval → final render and honest QA. For an explicitly editable AE project, author explicit aeLayers and use [native creation](native-aep.md) or [desktop JSX export](export-ae.md). For web/video use the supported renderer and retain editable source. For VFX, read [VFX/CGI](vfx-cgi.md). Follow the user's chosen canvas, frame rate, references and assets; don't substitute defaults for approved values.

For regression comparisons, use [frame QA](frame-qa.md) with aligned independently sampled frames and explicit numeric/visual tolerances. It supplements the visual review, not evidence of a host run.

## 5. Handoff — keep it useful and concise

Report only applicable fields:

- **Requested outcome and actual route:** inspect / native edit / transaction / desktop script / new project / video or web.
- **Delivered:** actual paths or links, version and format; source retained.
- **Changed / retained:** requested scope, key values and verified preservation; limitations.
- **Evidence:** generated, reopened and structurally verified, mocked-host only, actual desktop preview/render, full visual review. Distinguish each; "not run" is allowed.
- **Next action:** edit the copy, run the script on the host, review selected frames, approve a draft, or supply a missing dependency.

Never claim a roadmap item, unsupported mapping, a generated script or a mock test proves a designer can freely edit every AE capability.
