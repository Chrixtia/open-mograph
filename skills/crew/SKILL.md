---
name: crew
description: Assign production responsibilities for the scenes in a storyboard.
license: MIT
---

# Crew

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Use the [team contract](../reference/references/production-team.md) to fill the production block. Keep pending decisions open until their evidence exists.

## The team

Eight roles, exactly once each in the storyboard `production.team` block:

| Role | Verdict it owns |
| --- | --- |
| `producer` | Objective, audience, message, deliverables, ship / no-ship |
| `director` | Story, staging, hero continuity, Gate 1 stills |
| `storyboard-artist` | A board that validates: scenes, timing, bridges |
| `motion-designer` | 2D animation, typography, morphs, curves |
| `3d-artist` | Three.js acts, lighting, materials, camera |
| `sound-designer` | Music, anchored SFX, mix at −14±1 LUFS, TP ≤ −1 dBTP |
| `editor` | Assembly, pacing, draft, final render once, mux |
| `qa` | Metrics plus full watch; pass/fail with timestamps |

Every scene gets one assignment: a `lead` role and optional `support` roles
that never repeat the lead. The maker never approves their own work:
director approves stills, QA approves the file, producer approves shipping.

Keep the review order `gate-1-stills`, `gate-2-draft`, then `final-qa`. Assign each decision to its reviewer and leave it pending until they supply evidence.

## Handoff

Send the board with lead, support and reviewer assignments to [stills](../stills/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
