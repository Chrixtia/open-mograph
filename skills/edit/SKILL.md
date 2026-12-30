---
name: edit
description: Apply a targeted change to a copy of an existing After Effects project.
license: MIT
---

# Edit

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Recheck source digest, identity, locks, expected values and exact native round trip. Use [transactions](../reference/references/aep-transactions.md) for supported edits or the [host bridge](../reference/references/export-ae.md) for an explicit host operation. Reject stale or ambiguous bindings. Preserve unrelated data, the original and any undo journal.

## Handoff

Send the new copy or prepared script and expected property diff to [verify](../verify/SKILL.md). Request a new snapshot from [inspect](../inspect/SKILL.md) if the source changed. Follow the [handoff rules](../reference/references/handoff.md).
