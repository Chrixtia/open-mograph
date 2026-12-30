---
name: inspect
description: Inspect an existing After Effects file without writing to it.
license: MIT
---

# Inspect

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Record the source digest, type and target build. For AEP follow the [native read-only checks](../reference/references/native-aep.md) and [host snapshot guide](../reference/references/export-ae.md). For FFX use [preset inspection](../reference/references/aep-presets.md). Record composition and layer IDs, property paths, current values, locks, dependencies and unsupported data. Never execute supplied scripts.

## Handoff

Finish inspection-only requests with the inventory. For approved changes pass the snapshot and source digest to [edit](../edit/SKILL.md) or the preset and target to [preset](../preset/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
