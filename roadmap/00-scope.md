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

## Candidate inventory

The [versioned candidate inventory](ae-coverage-v1.json) uses AE 24.0x55 because the existing native Orbit sample declares that version. Treat the Windows and macOS entries as targets pending host confirmation. A project header identifies the sample format and supplies a starting point for qualification.

The inventory records targets by feature, operation, route and platform. `editable` describes a required result. `dependencies` contains names to resolve before an operation, and `fixture` is an identifier for the fixture the owning phase must supply. These entries describe work to verify. Host observations and pass results belong in separate evidence. The first two Orbit entries specify the native and JSX work for AE-01.

The first-party entries come from the pinned [effect match-name table](https://github.com/docsforadobe/after-effects-scripting-guide/blob/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs/matchnames/effects/firstparty.md). To check the seed set, download that exact Markdown file and run the command below.

```sh
python3 -c 'import pathlib,re,sys; print(len(set(re.findall(r"^\|\s*`([^`]+)`\s*\|", pathlib.Path(sys.argv[1]).read_text(), re.M))))' firstparty.md
```

The expected count is 313 unique match names. Seed effect IDs from the lowercased match name, replacing runs of non-alphanumeric characters with a hyphen. Leave established IDs stable when the display name changes. Legacy entries include inspection, preservation, reopening and rendering from an existing fixture. Other effect rows seed creation and editing as well. Every effect still needs a per-build availability check. Match names in the source may span multiple versions.

Feature-family rows seed scripting, interchange, media and UI-only workflows. The next inventory review must split these into independently testable controls, identify truly inapplicable operations with reasons, and reconcile the rows against the target hosts, Adobe documentation and each build's release notes.

## Run the coverage audit

From the repository root:

```sh
node research/mograph/ae-coverage.mjs roadmap/ae-coverage-v1.json
node research/mograph/ae-coverage.mjs roadmap/ae-coverage-v1.json --previous old-inventory.json
node research/mograph/ae-coverage.mjs roadmap/ae-coverage-v1.json --evidence host-results.json --revision COMMIT_SHA --strict
```

The audit expands the candidate requirements across both target platforms. It lists missing, failed and blocked operations, unknown evidence rows, stale evidence, and added, changed or removed requirements. An evidence file is an array of records with `platform`, `feature` (the feature ID), `operation`, `route`, `profile` (the profile ID), `build`, `revision` and `outcome` (`pass`, `fail` or `blocked`). A pass also needs `kind: "adobe-host"`, a bundle-relative artifact path, its SHA-256, the fixture ID, the dependency list and observed editability. Keep cases from different builds or revisions in separate evidence files.

Without `--strict`, a valid inventory can be printed while work is open. Strict mode returns exit status 1 when required evidence is incomplete or a requirement was removed. Invalid input returns 2. Only once metadata coverage is complete does strict mode stream each distinct passing artifact and compare SHA-256. Put files under the directory containing the results JSON. Absolute paths, URLs, parent traversal, links escaping that directory, missing files and digest mismatches fail with status 2. Use a trusted, immutable bundle. The report field `verifiedArtifacts` counts distinct files or is null when this step did not run. The metadata flag `operationEvidenceComplete` alone cannot qualify a release. AE-07 still requires host provenance, semantic checks and recipient review.

An operation may declare `"exclusions": {"macos": "Adobe limits this importer to Windows"}`. The report lists each excluded row and reason separately. Unrecognized platforms, blank reasons and exclusion of every platform are invalid. If a previously required row becomes excluded, the previous-inventory comparison reports its removal and blocks strict completion. Review the narrower scope explicitly before adopting a new baseline. See [file cases](file-support.md) for the AAF and OMF limitations.
