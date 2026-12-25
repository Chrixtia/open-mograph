# AE-00 · Scope and coverage

Parent work: FND-01, FND-04. See the [landing order and evidence contract](README.md).

## Starting point

Rows currently describe broad capabilities across five backends. A supported native edit and a script emitted for AE carry different evidence. Start from the existing status vocabulary and preserve its meanings. Start at [skills/open-mograph/references/capability-matrix.md](../skills/open-mograph/references/capability-matrix.md).

## Work items in order

- [ ] **AE-00.1** Choose exact supported builds on Windows and macOS with the maintainer. Inventory the Adobe user guide, scripting object hierarchy, built-in effect match names and release notes by version. Add UI-only actions, importers, exporter modules and controls outside scripting. Give every item a stable ID, discovery source and owner.
- [ ] **AE-00.2** Cross features with applicable operations: inspect, create, edit, preserve, undo, save, reopen, render and export. Record route, required editability, dependencies, fixture and evidence. Mark inapplicable combinations with reasons. Diff the inventory against each new build; unknown rows block the full-profile claim.

## Acceptance and handoff

Seed a required untested text animator, an unrecognized effect and a duplicate ID. The coverage checker must report the first two as gaps and reject the duplicate. Removing a required row from a release must show up in the inventory diff.

Use a key such as (host build, OS, feature ID, operation, route, dependency profile). Store observed status separately from the required outcome. A parser can pass "preserve expression source" while "evaluate expression at frame 22" stays open. Start with the layer/property and render-queue sections of the guides in the index, then walk panels and menus on both hosts to find features the APIs omit. Keep team projects, Dynamic Link, proxies, scripts/panels, import/export modules and language-dependent controls visible even if a release excludes them. Publish the inventory diff and count excluded rows alongside passes.
