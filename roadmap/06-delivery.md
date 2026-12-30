# AE-06 · Media, rendering and delivery

Parent work: FX-10, UI-06, SKILL-13. See the [landing order and evidence contract](README.md).

## Starting point

Renderer resume and packaging can fail even when property edits are correct. AE Render Queue and Open Mograph rendering have different settings and dependencies. Record which engine produced every artifact. Start at [packages/cli/src/media.ts](../packages/cli/src/media.ts).

## Work items in order

- [ ] **AE-06.1** Collect and move a fixture with footage, proxy, image sequence, audio and data. Relink by identity on another machine. Verify interpretation, frame rate, audio sync, proxy switching and missing-media refusal.
- [ ] **AE-06.2** Exercise bit depths, color management, linear light, alpha interpretation, codecs, channels, audio and output-module settings per supported build. Test clean versus resumed render, cache invalidation and render failure. Capture full decoded frames and audio samples.
- [ ] **AE-06.3** Test Essential Graphics controls, media replacement and MOGRT export in AE. Install, edit, render and reopen in a declared Premiere build. Track Premiere-authored templates and other integration hosts as separate rows.

- [ ] **AE-06.4** Supply the [17 file fixtures](file-support.md#file-fixtures-for-ae-06), compare each importer and exporter against the named build, and split remaining format families by direction and codec. Record unsupported combinations and versions.

## Acceptance and handoff

For AEP-only, movie-only and mixed requests, compare the artifact list with the request. Check rendered duration, alpha, color and sync against declared tolerances. Record missing encoder, stale cache and missing font as failures, then retry from the same source.

Use the [delivery and recovery protocol](../ROADMAP.md#delivery-and-recovery). Render a clean lossless sequence, interrupt a second render, change one input and resume. Compare each decoded frame against a new clean render with the changed input. For cross-machine handoff, remove access to the original media root before opening the package. Scrub across a frame using replaced footage and check both channels of an identifiable stereo cue.
