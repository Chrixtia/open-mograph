# Phase 5 — Visual design editor (P0 essentials, P1/P2 expansion)

[Product roadmap](../ROADMAP.md) · [AE execution briefs](README.md)

Deliver the smallest usable editor alongside Phase 1 using the shared schema and edit operations. Start with UI-01, UI-02, UI-04 and UI-07. Add advanced effect inspection after FX-01. Defer the node view until the first workflow is proven.

- [ ] **UI-01 Composition preview:** Start with frame-accurate playback, scrubbing, zoom, guides, time and renderer status. Add direct selection and dragging of anchors and path vertices. Transform back into local coordinates and verify the saved result.
- [ ] **UI-02 Timeline:** layer tree, keyframes, markers, selection, trimming, snapping, nested comps and multi-select edits.
- [ ] **UI-03 Curve editor:** value/speed curves, handles, presets, numeric controls and interpolation diagnostics.
- [ ] **UI-04 Property inspector:** Start with headline and transform fields, locks, per-property compatibility and a visible change preview. Expand to parameters, stacks, expressions, controllers, masks and shapes.
- [ ] **UI-05 Node/graph view:** layer dependencies, effect flow, masks, linked properties and cycle/error visualization.
- [ ] **UI-06 Asset/preset browser:** Browse media, licensed presets, previews, fonts and color tokens. Add search, proxy switching, collect, relink and the [output preflight](../ROADMAP.md#delivery-and-recovery).
- [ ] **UI-07 Non-destructive edits:** Use one undoable transaction per change, redo, separate exports and revision comparison. Test autosave and crash recovery during a nested edit with an intact last good revision.
- [ ] **UI-08 Usability:** Test keyboard focus, accessible labels, touch where practical, readable contrast and reduced motion. Run the title task unaided with designers and developers. Record failures and set supported scene-size limits from measurements.

Exit when a designer can author, revise, preview, recover and reopen the title without code. Repeat on a realistic nested scene. Publish hardware, layer count, nesting depth, asset sizes, p95 scrub latency, peak memory, export time and recovery time.
