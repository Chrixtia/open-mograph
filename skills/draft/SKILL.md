---
name: draft
description: Produce a review copy at the approved frame rate.
license: MIT
---

# Draft

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Read the approved stills and board revision. Use half-size framing and the final frame rate, duration and sound policy. For Remotion run `preflight src/index.ts MainComp storyboard.json --out-dir out/preflight` and produce the review render. For HTML use a scaled playback view with the original frame clock. Record the actual viewing path and duration.

## Handoff

Pass the playable draft, board and review round to [review](../review/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
