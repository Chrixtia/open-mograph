---
name: brief
description: Turn a new motion request into a production brief with explicit constraints.
license: MIT
---

# Brief

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Read [brief interpretation](../reference/references/intent.md). Identify what the viewer should see change. Preserve requested copy, assets, exclusions, aesthetic, audio and every deliverable. Separate source footage, props and shot timings from final output settings.
1. Use explicit finals, then platform/template conventions, then stated defaults. Where unspecified, propose 1920×1080 (16:9), 60 fps and MP4. Use 9:16 for Shorts/Reels unless overridden. Propose runtime by purpose from the guide.
2. With Node, run `node ../reference/scripts/brief.mjs 'request'` from the brief directory or pass text on stdin. Review against conversation and attachments. Resolve conflicting specs, missing essentials and unsupported formats with the fewest questions. Never silently change requested fps, duration or ratio.

Record the visible change, payoff, audience, exact copy, supplied assets, exclusions, motion budget, sound intent, format, dimensions, frame rate and duration in frames. Separate proposed defaults from approved decisions. For an existing project, skip creative planning.

## Handoff

Send the brief to [reference](../reference/SKILL.md). For an existing file send its path and requested operation to [inspect](../inspect/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
