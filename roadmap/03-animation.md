# AE-03 · Timeline and animation

Parent work: ANIM-01 through ANIM-06, FND-04. See the [landing order and evidence contract](README.md).

## Starting point

The numeric graph and hierarchy already evaluate bounded transforms. Adobe timing adds frame rate, source time, layer stretch, remapping and expression evaluation. Preserve layer identity separately from each instance path. Start at [packages/engine/src/transform-hierarchy.ts](../packages/engine/src/transform-hierarchy.ts).

## Work items in order

- [ ] **AE-03.1** Start with two instances of a parented precomp at different offsets. Sample around in/out cuts, reversed time and fractional frame rates. Compare independent expected source times with values read in AE.
- [ ] **AE-03.2** Add one fixture per family: hold/Bezier/roving/spatial keys, separated dimensions, parenting, markers, layer switches, time remap, expressions and expression controls. Test animated and static values. Record expression engine, sampling time, errors and dependency resolution.

## Acceptance and handoff

Move one key on the second instance only. Check neighboring samples, curve handles, unchanged first instance and the reopened AE render. Broken expression dependencies must produce a named diagnostic.

Use the [time contract](../skills/open-mograph/references/time-coordinate-contract.md) and [keyframe graph](../skills/open-mograph/references/keyframe-graph.md). For a first fixture at 30 fps, put an untrimmed source at parent frames 0 and 10. With no stretch/remap, at parent frame 15 expect source frames 15 and 5. Editing the second instance's transform must leave the shared source and first instance intact. Check expression source, evaluated value, sample frame and renderer independently.

## Run the nested timeline fixture

Open an empty, unsaved project on the test host. In After Effects use **File → Scripts → Run Script File** and choose [Timeline.jsx](../research/mograph/ae-timeline/Timeline.jsx). Select an empty evidence directory. The script saves `Timeline-Before.aep`, moves only the second position key of the Later instance in the offset composition from frame 32 to 40, saves and reopens `Timeline-Edited.aep`, and records `Timeline-Host.json`.

The fixture checks normal offsets, explicit linear reverse time remapping, and a 23.976 fps source in a 30 fps parent. Each phase records 84 samples, including subframes and exact in/out points. It reports the source clock, the parented child's source-space coordinates, and the instance's position separately. Project bytes must differ after editing. The reported build, OS, renderer and expression engine travel with the evidence.

```sh
node research/mograph/ae-timeline/verify.mjs /path/to/evidence
node --test research/mograph/ae-timeline/verify.test.mjs
node --import tsx --test packages/engine/tests/ae-timeline.test.ts
```

The checker uses independent clock expectations. The engine regression uses those expectations for its existing unstretched clock and verifies that the later-instance edit leaves the shared child and the early instance unchanged. Adobe render review and the host's reverse-remap results require a real desktop run. Render the same display frame before and after and compare the untouched Early region to an agreed reference. Keep the three evidence files and render metadata together.

## Native key movement

Use the [move-key transaction](../skills/open-mograph/references/aep-transactions.md#operation-reference) to retime an existing numeric property key. Real Orbit projects verified frame 20 to frame 32 on both native formats and byte-exact undo. A separate binary test retimed only the Later instance of a shared precomp and verified that the other instance and the source chunks stayed unchanged. The native route verifies file structure and key metadata. Desktop curve read-back, expression evaluation and rendering remain open.
