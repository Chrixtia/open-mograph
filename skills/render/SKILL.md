---
name: render
description: Render the approved video master once at its locked settings.
license: MIT
---

# Render

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Check the approved draft revision and render estimate first. Match frame count, dimensions, fps, alpha and audio requirements. Write a new output path. For Remotion use the package CLI with `render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto`. Include audio options only when requested. Preserve the approved source and record the exact command.

## Handoff

Send the master, board and render settings to [verify](../verify/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
