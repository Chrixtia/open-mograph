# AE-02 · Projects and interchange

Parent work: FND-05, FND-07, DES-07. See the [landing order and evidence contract](README.md).

## Starting point

Use the pinned py-aep backend for its documented subset and the existing snapshot/JSX bridge for host operations. An exact no-op round trip is the admission gate for a native edit. IDs can change when a project is imported. Start at [skills/open-mograph/references/aep-transactions.md](../skills/open-mograph/references/aep-transactions.md).

## Work items in order

- [ ] **AE-02.1** On copies of a licensed AEP inventory folders, comps, nested layers, source references and opaque chunks. Bind the edit by ID, path, type and expected value. Compare native and JSX edits on an overlapping property; verify undo, stale snapshots and locked layers.
- [ ] **AE-02.2** Create separate import/export fixtures for AEP, AEPX and AET. Test template instantiation, XML save/reopen and an older-version save on supported builds. Test missing sources, duplicate names, imported IDs, unsupported chunks and recovery from interrupted writes. Route each unsupported native operation to a tested host operation or leave it open.

## Acceptance and handoff

Edit one property, reopen in AE and compare all untouched scopes. Undo must restore the promised byte or semantic identity. An ambiguous edit or incompatible target build must leave the source intact and produce no successful output report.

Read the [project transaction tests](../skills/open-mograph/scripts/test_aep_project.py) and [host edit bridge](../packages/cli/src/ae-bridge.ts). Use a snapshot taken before an unrelated layer is inserted; checking a layer index alone would edit the wrong layer. Repeat on a fresh snapshot. Include footage collection and external dependency IDs in the manifest handed to AE-06. Keep private source files and inverse journals outside published artifacts.

The JSX bridge now rejects duplicate IDs and a changed ordered layer ID list before an edit. A CLI regression exercises duplicate names, a same-length reorder, a deletion, and a valid edit against the original order. The native path uses a source digest and byte-exact undo. The cross-route read-back in After Effects remains open.

The [interchange protocol and verifier](../research/mograph/ae-interchange/README.md) record a source receipt, an intermediate receipt when applicable and the reopened snapshot. The verifier can run headlessly. Each conversion still needs an actual Adobe run to qualify.

For AE-02.2, capture both sides with the current importer and include a precomp layer to check nested source bindings. The interchange verifier rejects unknown and redirected composition references even when the target name matches. Footage binding and Adobe observations remain pending.
