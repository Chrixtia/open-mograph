---
name: sound
description: Prepare a synchronized sound effects track for an approved picture.
license: MIT
---

# Sound

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

**Sound follows the action.** Plan material, force, contact and deliberate silence in Phase 0. Spot cues after picture lock. Silence or unrequested effects under speech/vocals → off. With music, keep accents 6–10 dB below the lead, duck effects and cap cut sounds at one per 4–5s. Anchor attack or peak, seed each cue and review with audio and muted. Metrics alone cannot pass a film.

Map approved actions to frame-indexed cues. Preserve intentional silence. For a silent request skip synthesis and mixing. Use `design-sfx storyboard.json --out src/sfx-cues.json` and `sfx src/sfx-cues.json out/sfx.wav` when applicable. Check sync against the project clock.

## Handoff

Send picture, cue sheet and any requested track to [draft](../draft/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
