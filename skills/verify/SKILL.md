---
name: verify
description: Verify a delivered artifact against its approved requirements.
license: MIT
---

# Verify

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Open the actual output and identify its source revision. Check every requested deliverable separately.

- Video: decode dimensions, fps, duration, alpha and requested audio. Run `benchmark out/final.mp4 --storyboard storyboard.json --strict`, use [frame comparisons](../reference/references/frame-qa.md) and watch the entire file.
- HTML: open offline, check dependencies, resize and test playback at the beginning, midpoint and loop boundary.
- AE: compare source digest and reopened properties with the expected diff. Verify untouched layers. Report structural checks, host reopen and rendered evidence separately. Leave unavailable host checks pending.

Record evidence paths and a verdict for each requirement. A passing metric alone cannot approve delivery.

## Handoff

Return the report to the requester. On failure send the exact reproduction to the producing skill, such as [render](../render/SKILL.md) for an incorrect encode or [edit](../edit/SKILL.md) for a wrong property. Never silently repeat an approved render. Follow the [handoff rules](../reference/references/handoff.md).
