# Phase 6 — Designer-facing skills and AI production workflow (P1/P2)

[Product roadmap](../ROADMAP.md) · [AE execution briefs](README.md)

Dependencies: each companion guide must be grounded in maintained functionality. Deliver guides/examples gradually rather than shipping empty skill shells.

- [ ] **SKILL-01 Workflow router:** core skill determines composition goals, asset constraints, renderer, effects, compatibility, editable delivery and review gates.
- [ ] **SKILL-02 Animation:** open-mograph-animation — curves, keyframes, motion paths, parenting, physics and editing recipes.
- [ ] **SKILL-03 Effects:** open-mograph-effects — stacks, color, masks, matte/compositing and original stylization.
- [ ] **SKILL-04 Typography:** open-mograph-typography — kinetic type, text animators, font fidelity, language fallback and readability. Check timed captions against a transcript and test long translations.
- [ ] **SKILL-05 Expressions:** open-mograph-expressions — safe procedural controls, links and supported functions.
- [ ] **SKILL-06 Character:** open-mograph-character — rigging, poses, constraints, lipsync/gesture workflows where supported.
- [ ] **SKILL-07 3D:** open-mograph-3d — prompt/reference-to-model specifications, procedural modeling, geometry/material QA, interoperable assets, cameras, lighting, object/product motion and renderer limits; depends on demonstrated VFX-03 milestones.
- [ ] **SKILL-08 VFX:** open-mograph-vfx — tracking, keying, particles, plate matching and compositing; extend existing guide.
- [ ] **SKILL-09 Presets:** open-mograph-presets — reusable originals, FFX inspection, native/desktop routing, dependency reporting and exact undo.
- [ ] **SKILL-10 QA:** open-mograph-qa — frame comparisons, motion verification, accessibility, artifact checks, compatibility reports and human approval gates.
- [ ] **SKILL-11 Unified CLI/MCP:** Expose the shared edit operations for compositions, layers, keys, effects and preview. Provide schemas, stable error codes, change previews, undo and synced adapters. Each batch job needs an ID, progress, cancellation, bounded retries and independent results.
- [ ] **SKILL-12 AI production loop:** Carry brief, authorized references, storyboard and creative controls through still approval, preview, revision, full-watch QA and export. Bind feedback and approvals to revision, frame and output. Test stale edits, repeated requests and locked layers.
- [ ] **SKILL-13 Cross-renderer delivery:** Use [output-specific checks](../ROADMAP.md#delivery-and-recovery) for supported editable AEP, Remotion source, Three.js scene, HTML Canvas, MP4 and image sequences. Preserve assets, disclose mapping losses and verify the delivered artifact.
- [ ] **SKILL-14 Designer onboarding:** tutorials, example projects, before/after previews, troubleshooting, recipe index and feedback loop.

### Release checks for integrations

- **Public API (FX-01, SKILL-11/14).** Document supported entry points, schema and package versions, error recovery, deprecation windows and migration examples. Have an external developer build one effect or exporter using public APIs only. Run its compatibility tests against the last supported and current releases.
- **Editorial delivery (DES-03, UI-02, SKILL-04/10/13).** Verify requested captions, transcript, mix and sync, including intentional silence. Scope waveform trimming, track mixing and stems separately where editors need them.
- **Product boundary (P2).** Keep local projects and local rendering usable independently. Use failed handoffs and demand to prioritize Premiere templates, interactive runtimes, advanced color or shared rendering. Any hosted offering needs project permissions, resource isolation, quotas, job history and retention controls.

Exit when a designer and a developer complete the same brief, revise it with human review and deliver outputs that a recipient can reopen and verify.
