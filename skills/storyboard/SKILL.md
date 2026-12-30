---
name: storyboard
description: Write a timed storyboard from an approved brief and documented references.
license: MIT
---

# Storyboard

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Use [creative direction](../reference/references/creative-direction.md) to compare two openings, including a fixed camera. Pick the one that makes the change easiest to follow. Give each scene a frame range, action, focal subject, transition and source IDs.

Choose by what drives the edit. For example, use 02 when words carry the action, 09 when an interface performs the lyric, and 12 when footage leads. Use 07 for vertical staging alongside the primary style. Pass the two-digit ID to MCP and the full filename stem as storyboard `styleId` (or `hybrid` for a blend).

Compare the opening, a transition midpoint and the landing in a reference strip. Record what stays fixed, what changes and where the eye lands in `SOURCES.md`. Contact sheets establish composition and sequence. Verify timing, easing and audio against playable media before claiming a match. Treat blueprint studies as starting points for original work.

Carry the refined brief, visual rationale, typography and sound intent into `direction`. Set `brief.sfx` and `brief.excludeSfx` per version. Replace starter cues and link each scene to its sources with `refs[]`. Mark headline `readableFrames` as absolute frames from the first legible frame to the first exiting frame, exclusive. Preserve the approved reading time. For related versions compare with `--compare-with previous.json`.

Run `validate-storyboard storyboard.json --require-direction` with the package CLI. Resolve timing gaps and unknown references before handing off.

## Handoff

For a formal production send the board to [crew](../crew/SKILL.md). Otherwise send the validated board to [stills](../stills/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
