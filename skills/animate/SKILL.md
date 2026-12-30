---
name: animate
description: Author a Remotion or Three.js motion track from approved stills.
license: MIT
---

# Animate

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

1. **Motion budget.** Choose `continuous` for sustained travel or `burst-hold` for action and reads. Use `evalTrack` for through-speed, separate incoming/outgoing velocities for contact, and stops for intentional rests. Declare holds in storyboard `exceptions` (dead air ≤20% runtime, reading hold ≥ max(0.8s, words÷3.5)). Never add drift to raise a score.
2. **Camera.** Keep it still when position is evidence. For tracking, keep one rig and focal length. For optical moves accumulate `dLogZoom` and lock off-center focal targets within 0.01 px via `evalLockedOpticalZoom`.
3. **Type and color serve the subject.** Justify each face by the actual letterforms, scale, role or script. One family or no type is valid. Bundle licensed files, use `useWaitForFonts()`, verify glyphs and fit with `<AutoFitText>`. Derive ink, background and emphasis from evidence or a stated concept. Check local contrast and supply a non-color cue.
4. **Focus and legibility.** Remove debug labels and generic filler. Use contrast, scale or selective focus to isolate the subject. Avoid `backdropFilter` in CSS 3D. Check `verifyViewportVisibility`. Intentional lyric bleed must be declared and the keyword must stay readable.

5. **1-of-1 Heroes, Repetition Legal With New State:** Every act introduces a unique `heroSurface`/`interactionMechanic` (`storyboard.json` + `validate-storyboard`). Repeating one hero across states, an exact loop ×2, or a compressed reprise is legal when each return carries a new state/mechanic — identical re-mounts with swapped text still fail.

Separate path from timing. Use [named curves](../reference/references/motion-physics-and-curves.md) or explicit speed handles. At each key decide whether to pass through, stop or make contact. Settle type before its read. A 200–400 ms transition and 40–60 ms stagger are starting points for UI. Match duration to distance and purpose. Never overshoot colour, opacity or reported values. Add blur, grain, glow and tactile sound only where motivated. Inspect critical frames before and after compositing.

Use the [Three.js guide](../reference/references/threejs-3d-pipeline.md) for spatial scenes. Keep the approved frame indices reproducible. Check the keys and their neighboring frames.

## Handoff

Send the composition and cue frames to [sound](../sound/SKILL.md) if audio is requested, otherwise send the silent composition to [draft](../draft/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
