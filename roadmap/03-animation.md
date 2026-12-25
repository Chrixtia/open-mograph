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
