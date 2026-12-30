# Open Mograph roadmap

**First release goal** — A designer hands over a project, changes one title, moves the package to another machine and can still edit and render that title. Qualify each file type and operation on a named After Effects build. Keep Remotion, Three.js and Canvas available for their own deliverables.

[File research and test cases](roadmap/file-support.md) · [AE implementation briefs](roadmap/README.md) · [Current capabilities](skills/reference/references/capability-matrix.md) · [Progress log](#progress-log)

## What the evidence says

The [candidate inventory](roadmap/ae-coverage-v1.json) starts at **24.0x55**, the version recorded by Orbit. It contains 388 features, 3,021 required operation and platform combinations and five documented exclusions. Without submitted host results all 3,021 remain open. This is a planning baseline. For each additional build, reconcile the inventory against release notes and both desktops before freezing its requirements.

The repository contains structural reports for [18 AEP inputs](skills/reference/references/aep-corpus-results.json), [24 project cases](skills/reference/references/aep-project-results.json) and [eight FFX fixtures](skills/reference/references/ffx-corpus-results.json). These establish what to retest. They cannot certify Adobe playback, visual fidelity or commercial plug-ins.

## Recommended first update

1. **AE-00 / AE-01** — Collect the [Orbit bundle](roadmap/01-host.md#orbit-bench) on a licensed desktop. Compare native and JSX creation at frame 20, change the headline and move key two to frame 32. Save, close, reopen and render. Repeat on the other OS. Record a missing font and cancelled save.
2. **AE-02** — Bind a change to one copy by source digest, composition, layer ID, property match name, index and previous value. Run [AEP, AEPX, AET and version migration cases](research/mograph/ae-interchange/README.md). A stale binding, unknown writable chunk or ambiguous import must leave the source intact.
3. **AE-03 → AE-04** — Qualify the [nested timeline](roadmap/03-animation.md) before adding editable text ranges, shapes, mattes and effects to the [title test](#one-editable-title-in-three-formats). Preserve independent instance clocks and capture values before and after expression evaluation.
4. **AE-05 and AE-06** — After AE-02, test one preset and one moved media package independently. Expand by match name, format, codec, plug-in and renderer. Use the [file cases](roadmap/file-support.md) to choose the next missing fixture.
5. **AE-07** — Reproduce the handoff on a clean machine. Publish the supported combinations, exclusions, failed cases, evidence and exact versions. Keep each unsupported operation visible.

Without a desktop, build the next fixture and rejection case, fix unsafe resume (FX-10), require reader compatibility (FND-05) or add output-specific validation (SKILL-13). Leave the desktop task open.

## Architecture and ownership

| Boundary | Owns | Change rule |
| --- | --- | --- |
| [Designer workflow](skills/reference/references/designer-workflow.md) | Intent, deliverable, source custody and route | Expose a new operation only when the [matrix](skills/reference/references/capability-matrix.md) names the tested route and limits. |
| [Engine](packages/engine/src) | Versioned composition, clocks, property math and diagnostics | Keep host calls out of evaluation. Reuse the same fixture for CLI, MCP and editor changes. |
| [Native scripts](skills/reference/scripts) | Binary project and preset operations | Gate writes on preservation, expected values, new paths, read-back and exact undo where supported. Preserve opaque data. |
| [JSX exporter](packages/cli/src/ae.ts) and [bridge](packages/cli/src/ae-bridge.ts) | Create, inspect and patch on a named host | Re-resolve imported IDs, reject stale selection and capture a fresh snapshot after Save As. |
| [CLI](packages/cli/src), [MCP](packages/mcp/src), [HTML runtime](packages/html-runtime/src) | User interfaces and packaging | Call shared operations. Keep capability and failure semantics identical across callers. Generate the kit and adapters via npm run sync. |
| [Verification](research/mograph) | Independent expectations, rejection tests and release reports | Keep evidence separate from requirements. Compare observed properties and decoded frames before accepting a handoff. |

## How to use this roadmap

Read [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md), the [designer workflow](skills/reference/references/designer-workflow.md) and [capability matrix](skills/reference/references/capability-matrix.md). Reuse the engine, CLI, MCP tools, browser runtime, [linked skills](README.md#skills) and binary workflows already here. For an existing file, separate inspection, targeted editing and preset application from new creative work.

- **P0** protects saved work and proves the first handoff. **P1** makes repeated designer and developer work practical. **P2** requires evidence of demand or a demonstrated technical need.
- Count the 69 parent tasks once. VFX-03a through VFX-03h are child checks. Checkboxes describe verified scope, not effort, total progress or release readiness.
- New creative work follows brief, storyboard, approved stills, full draft review and final QA. Maintenance and scoped file edits use the checks relevant to that change.

## One editable title in three formats

Use one original, licensed test project from the first preview through delivery. Use the following settings for the regression fixture only.

1. **Start with a visible move.** Keep the [pivot](skills/reference/references/renderer-example.json) as a numeric control. Add a visible child logo under a null, a locked background and editable headline. Use 90 frames at 30 fps, an eased move and a legible hold. Add Trim Paths and an alpha matte as their implementations land. Leave the full test open until all are present.
2. **Make one edit.** Save, reopen, change only the headline in the inspector and scrub across the reveal. Undo and redo once. In a second revision, drag the pivot, reshape a path and adjust the speed curve. Pin feedback to a frame and revision. A later change invalidates affected approvals.
3. **Automate the same edit.** Start from the same saved revision. Run the headline change through CLI and MCP by stable ID. Compare the resulting values and untouched fields with the UI version. Generate 1920×1080, 1080×1920 and 1080×1080 layouts. Swap the logo and try a long translation. Reject missing glyphs or overflow before delivery. Preserve locks, approved breaks, colors, safe areas, timing and key handles.
4. **Hand off.** On a clean second machine, move one asset, relink by verified identity, switch from proxy to original, reopen and export only the requested outputs. A recipient must change the headline again in each output advertised as editable. Keep source alongside rendered outputs when requested.
5. **Check frames and people.** Use [frame QA](skills/reference/references/frame-qa.md) at displayed frames 0, 22, 44, 66 and 89. Compare independent, same-size SDR references at 512×288, 288×512 or 384×384 for the corresponding layout. Agree per-target numeric, pixel and text bounds tolerances before the run. Save golden, actual and diff for each frame. Inspect full-resolution type, alpha over light and dark backgrounds, key neighbors, the complete motion and any sound separately. Record unaided time to first edit, handoff failures and steps that required code.

**Pass per target.** All required properties meet the requested editability, all samples meet their recorded limits, the revision survives reopening and the recipient completes the edit. Any unexplained change to locked or unrelated content fails the run. Publish failures by renderer and version. A pass on one backend grants no status to another.

### One edit path for people and tools

- Map storyboard scene IDs to composition, layer, property and graph IDs in a versioned binding record. Store source revision, generated defaults and manual overrides separately. Regenerating one shot must preserve unrelated overrides and flag conflicts on the same field.
- Use one typed change plan for UI, CLI and MCP. Include base revision, request ID, target IDs, expected values and replacements. Preview the diff, check locks, commit atomically and retain an inverse. Replaying the request returns the prior result. Reject stale or ambiguous changes with the affected path and a recovery action.
- Extend the [graph](packages/engine/src/keyframe-graph.ts), [hierarchy](packages/engine/src/transform-hierarchy.ts) and [mapping diagnostics](packages/engine/src/renderer-contract.ts). Resolve instance paths and source time once per frame. Feed the same evaluated values to preview and export. Keep the inspector read-only. Add actual renderer tests separately.
- For every target, report each property as **editable**, **baked**, **approximated** or **unsupported**. Record the source ID, target path, reason, tested version and evidence. Mark untouched opaque data as preserved separately. A strict request blocks on loss of required editability. Offer a preview or baked copy only when the user accepts that change.

## Phase 0 — Inventory, architecture and quality gates (P0)

Dependencies: none. Establish a common vocabulary and avoid duplicate work.

- [x] **FND-01 Capability audit:** [capability matrix](skills/reference/references/capability-matrix.md), [designer workflow](skills/reference/references/designer-workflow.md), [contribution workflow](CONTRIBUTING.md). Baseline scope and evidence recorded in [PR #33](https://github.com/Chrixtia/open-mograph/pull/33), merged; keep the matrix current as capabilities land.
- [x] **FND-02 Unified composition schema:** [v1 contract, validation and example](skills/reference/references/composition-schema.md). Separate from existing storyboard and renderer paths; validates structure, types, identities, references, key ordering and dependency cycles. CLI/MCP exposed; merged in [PR #34](https://github.com/Chrixtia/open-mograph/pull/34); renderer integration and any future cross-version migration remain separate.
- [x] **FND-03 Time and coordinate contract:** [v1 time, space and color contract](skills/reference/references/time-coordinate-contract.md); rational clocks, pixel aspect, source timing, explicit rounding, normalized/sample coordinates, anchor transforms, centered 3D basis and straight/linear-associated SDR conversion. No renderer integration.
- [x] **FND-04 Renderer contract:** [numeric mapping contract, capability declarations, diagnostic report and original example](skills/reference/references/renderer-contract.md). AE/AEP, Remotion, Three.js and Canvas map a bounded 2D transform/clock subset, preserve authored data, and explicitly report unsupported properties. CLI/MCP exposed; not actual renderer/host integration.
- [x] **FND-05 Versioning and migrations:** [version policy, validated canonical copies and designer example](skills/reference/references/composition-versioning.md). Explicit v1 dispatch, stable IDs/references, read-back and deterministic serialization; unknown versions rejected. No cross-version step exists until a successor schema is published.
- [x] **FND-06 QA harness:** [shared frame QA contract and original licensed fixture](skills/reference/references/frame-qa.md). Implemented deterministic sampling, explicit numeric and RGB perceptual-proxy tolerances, golden/actual/diff artifacts; CPU fixture and artifacts verified across Linux/Windows/macOS; no actual renderer parity claim.
- [ ] **FND-07 Desktop interoperability:** Run the [desktop protocol](#after-effects-interchange) for Windows and macOS, record host and plug-in manifests, attach reference renders and import/export reports, and expand the AEP/FFX corpus. Leave untested combinations open.

The shared foundations can support other work now. Close Phase 0 when the baseline matrix, validated fixture, unsupported behavior and repeatable QA include the required FND-07 desktop results.

## After Effects interchange

Start with [file routing and acceptance cases](roadmap/file-support.md). Extend one operation per fixture. The [phase index](roadmap/README.md) owns the dependency order. Explicitly report preservation, editing, reopening, rendering and export separately.

### Faster path for recurring work

1. **Keep the source project.** Inventory a trusted master once per content digest. Bind editable fields to composition and layer IDs, match-name/index paths, expected types and original values. Recheck source and locks for every copy. Rebuild bindings after import into another project because [AE assigns new layer IDs](https://developer.adobe.com/after-effects/uxp/after-effects-api/layer). Refuse ambiguous targets.
2. **Change only the data.** Benchmark independent native transactions against one trusted AE template using [JSON or CSV footage](https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/data-driven-animation/data-driven-animations.html). Give each variant isolated data and output paths. Include the data layer for collection. Exercise short and long text, locale, logo swaps and a missing font. Reject unapproved substitutions and reopen each packaged copy after moving the source data.
3. **Try a small host panel.** Keep the existing JSX route. Prototype [Adobe UXP](https://developer.adobe.com/after-effects/uxp/) behind the same snapshot and change-plan interface on supported builds. Start with read-only inventory, then one text change and Save As. Check [project methods](https://developer.adobe.com/after-effects/uxp/after-effects-api/project) and host support at runtime. Adopt only if it reduces manual steps while matching read-back and render evidence. Treat beta APIs as optional.
4. **Test desktop results.** On Windows and macOS record AE build, OS, renderer, fonts, footage, color settings, plug-ins and fixture digest. Open, edit a visible control, save a copy, reopen, confirm the edit and render before/after with [aerender](https://helpx.adobe.com/after-effects/desktop/render-and-export/automate-rendering/automated-rendering-network-rendering.html) or the Render Queue. Align host frame numbering. Compare a changed frame and an unaffected region against approved references. Include a missing dependency and a cancelled save. Attach sanitized results per combination.

Keep the [AEP](skills/reference/references/aep-corpus-results.json), [undo](skills/reference/references/aep-project-results.json) and [FFX](skills/reference/references/ffx-corpus-results.json) reports as structural baselines. Record tested and failed counts by operation, fixture and version. A generated script, a simulated host, a binary reopen and an AE-rendered frame are different evidence. FND-07 requires actual desktop runs. Keep projects, machine paths and undo journals private.

Reference the Adobe guides for [project formats](https://helpx.adobe.com/after-effects/desktop/work-with-projects/after-effects-projects/projects.html), [preset scope](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/effects-and-animation-presets/effects-animation-presets-overview.html) and [Motion Graphics templates](https://helpx.adobe.com/after-effects/desktop/motion-graphics/work-with-motion-graphics-templates/creating-motion-graphics-templates.html) when expanding this matrix.

## Delivery and recovery

### Protect older projects — FND-05 follow-up with ANIM-05

Keep validated v1 copies and strict readers. The [layer fixture](skills/reference/references/layer-management-example.json) and the [legacy example](skills/reference/references/composition-example.json) both declare v1. The reader at `1da8d4c` rejects the new fields. Keep minimum reader and required feature IDs in a package manifest outside strict v1 JSON. Check them before opening or exporting. Use a new schema version for incompatible changes with an explicit migration, retained validators and a loss report.

Test both fixtures against the current and legacy readers. Verify ID, order, links, values and key times after save and reopen. Test unknown features, malformed data and unsupported downgrade with zero destination writes. Never discard markers, group membership, solo or shy flags to force compatibility.

### Resume only matching work — FX-10 / SKILL-11

**Reproduced on `1da8d4c`.** Seed the render directory with a valid first chunk from an earlier title. Change the entry, keep the same composition ID, directory and settings, then use `--resume` for two chunks. In a 20-frame H.264 probe, decoded frames 0–9 matched the old title and 10–19 matched a clean render of the new one. Until fixed, use a fresh directory and a clean render for changed inputs.

The current [chunk loop](packages/cli/src/media.ts) uses a composition directory, chunk number and size above 8,192 bytes. Replace that test with a job manifest and completed-chunk records.

- Fingerprint entry and transitive source, dependency versions, input props, media and font content, renderer and browser builds, GL backend, composition, dimensions, fps, scale, color, codec, exact frame range and relevant settings. Give the manifest its own version. Track final audio and mux inputs separately. Disable reuse when an input cannot be identified reliably.
- Write a temporary chunk, verify decode, frame count and checksum, then publish atomically. Reuse only a complete match. Isolate concurrent jobs. Reject truncated chunks, missing manifests, overlaps and gaps before concatenation.
- Interrupt a two-chunk job after frames 0–9. Resume once unchanged, then repeat with changed source, media, range, settings or draft scale. Compare decoded frames 0–19, timestamps and applicable audio against a clean run. Require zero stale frames. Include cancellation, corrupt data and out-of-order retries.
- After correctness, benchmark [one Remotion bundle per unchanged build](https://www.remotion.dev/docs/bundle) with distinct input props. Recompute composition metadata per variant. Measure cold and warm time, peak memory and output equality on the same machine. Use separate keys for the code bundle and rendered pixels. Keep a clean-render fallback.

### Validate the requested output — SKILL-13 / UI-06

The MP4 requirement applies to the optional [production v1 validator](packages/engine/src/storyboard.ts). Independent routes already exist. Keep old boards working. Introduce explicit delivery profiles for new requests and preserve the existing default when omitted. Update the [schema](packages/engine/src/storyboard.schema.json), [tests](packages/engine/tests/engine-v2.test.ts), [production guide](skills/reference/references/production-team.md), CLI, MCP and generated adapters together. Preserve ordered human review, relative project paths and silence rules.

| Requested profile | Required evidence |
| --- | --- |
| Editable only | Reopen AEP or supported source in the named target and change the required fields. Report plug-ins, fonts, controls and any losses. No mandatory movie. |
| Web only | Open the HTML package on a clean target. Verify dependencies, layout, interaction, captions where requested and reduced motion. Test offline if promised. |
| Video or image sequence | Decode and check size, frame count, rational fps, color, alpha, ordered frames and the requested sound or silence. Include only the requested masters. |
| Mixed | Require every requested artifact. Validate each independently against the same approved revision. Fail missing, duplicate or conflicting outputs. |

Before rendering, resolve media, sequences, fonts, rights, plug-ins and linked data separately from schema validation. Record relative paths, digests, proxy/original pairs, allowed redistribution and relink instructions. Block on missing required originals or unapproved substitutions. After delivery, verify the package offline where promised. Keep private assets and absolute paths out of shared diagnostics.

## Shared product backlog

| Workstream | Next verifiable outcome |
| --- | --- |
| [Animation](roadmap/product-phase-1.md) | Two instances of one source retain distinct clocks through reopen. |
| [Effects](roadmap/product-phase-2.md) | One editable stack survives a change and a clean render matches resume. |
| [Designer tools](roadmap/product-phase-3.md) | A second user can apply a supported preset at two times. |
| [VFX and 3D](roadmap/product-phase-4.md) | A changed light or camera survives reopen in the selected renderer. |
| [Editor](roadmap/product-phase-5.md) | Scrub, select, edit the headline, undo and reopen without code. |
| [Skills and delivery](roadmap/product-phase-6.md) | CLI and MCP produce the same approved change and verify each requested output. |

## Definition of done for every implementation PR

**MANDATORY — update ROADMAP.md before finishing every repository development task.** Follow [CONTRIBUTING.md](CONTRIBUTING.md) for the dependency exception and review checklist. Record the task, source revision, scope, failing case, passing result and remaining limitations. Keep partial tasks open.

From the built checkout with the pinned Python dependencies installed, run `npm run verify:ae` for offline checks. Run `npm test`, `npm run sync:check` and `npm --workspace=showcase run typecheck` for integration. Follow the [coverage audit](roadmap/00-scope.md#run-the-coverage-audit) with a fresh evidence bundle for release qualification.

## Progress log

- SKILL-12 — Refreshed the skills ZIP checksum for the dependency upgrades in [#75](https://github.com/Chrixtia/open-mograph/pull/75). Verified adapter sync, archived skill links and blank project creation.

- SKILL-14 — Combined the [four motion loops](README.md#four-motion-loops) into a single six-second WebP. Each panel retains its source link and shares a 25 fps clock.

- SKILL-14 — Updated the [README](README.md) with entry points for the 20 linked skills, source and ZIP installation, migration, MCP resources and offline verification.

- SKILL-01 / SKILL-12 — Split the package into [single-purpose skills](README.md#skills). Check names, handoffs, links, packaged CLI and archive contents before release. The main branch workflow publishes the verified ZIP and digest after all platform checks pass. Live publication awaits a successful run on main.

- AE-00 / AE-06 — Added 17 file cases and explicit platform exclusions. Checked all 313 seeded match names against the pinned scripting guide. Remaining work includes the full importer and exporter inventory per build.
- AE-07 — Strict coverage now checks the bytes of local artifacts after metadata coverage is complete. Offline tests reject missing, substituted and out-of-bundle evidence. Host provenance and recipient acceptance remain open.
- [Prior changes, reviews and merge evidence](roadmap/history.md)
