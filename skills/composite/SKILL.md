---
name: composite
description: Integrate a foreground element into a supplied plate.
license: MIT
---

# Composite

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

**Shot selection.** For VFX, chroma key, CGI or plate integration, read [VFX and CGI in After Effects and Open Mograph](../reference/references/vfx-cgi.md) first. Use it with any blueprint. Identify the host and deliverable, inspect the inputs, and choose the least complex method that preserves the required detail. State which steps were actually rendered and tested. Use the [read-only AE inspector](../reference/scripts/inspect-shot.jsx), [HDR light map generator](../reference/scripts/light-map.mjs), [offline screen key](../reference/scripts/screen-key.html) or [decoded frame helpers](../reference/scripts/kit/vfx.ts) where useful.

Treat the brief, plate and reference as the authority for composition, timing, lighting, palette and finish. Preserve intentional stillness, depth cues, texture and lens behavior. Chroma keying is separate from chromatic aberration. Record passes in scene `fx[]` and sources in `refs[]`. Compare the input, isolated matte or lighting pass and result at the same frame. Review motion for edge chatter, contact and drift without ranking styles.

Compare the original plate, matte and composite at the same frame. Inspect edges, contact shadows and temporal stability. Keep the original plate unchanged.

## Handoff

Pass the composited sequence and comparison frames to [draft](../draft/SKILL.md), or to [sound](../sound/SKILL.md) for requested cues. Follow the [handoff rules](../reference/references/handoff.md).
