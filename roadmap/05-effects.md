# AE-05 · Effects and host extensions

Parent work: DES-07, VFX-03, FND-07. See the [landing order and evidence contract](README.md).

## Starting point

Stored effect descriptors can survive binary editing while the effect cannot execute on the target machine. Separate descriptor preservation, editable controls, evaluation and visual output in the inventory. Start at [skills/open-mograph/references/aep-presets.md](../skills/open-mograph/references/aep-presets.md).

## Work items in order

- [ ] **AE-05.1** Exercise one built-in effect and FFX fixture end to end, then add mixed and legacy presets, repeat application at another time and layer, export and reapply. Check parameter order, units, key times and missing effect handling.
- [ ] **AE-05.2** Qualify plug-ins by product, licensed version, OS, host build and renderer. Test one installed and one missing dependency. Inventory tracking, keying, rotoscoping, stabilization and content-aware operations; record host/API coverage and user steps independently.
- [ ] **AE-05.3** Expand cameras, lights, 3D layers, materials, imported models, renderer-specific controls, shadows, particles and motion blur by fixture. Distinguish native editable properties from assets that must be baked. Record GPU and driver.

## Acceptance and handoff

Change an actual effect parameter, camera or light in the delivered project. Confirm changed pixels on a real host and unchanged unrelated layers. Preserving the chunk or finding a plug-in name alone leaves render status open.

Reuse the [FFX corpus report](../skills/open-mograph/references/ffx-corpus-results.json) and [preset tests](../skills/open-mograph/scripts/test_aep_presets.py). Pick a compatible preset, apply at two time offsets, save, reopen and compare key times in AE. Add one opaque or mixed fixture that requires the host. Record AE effect match name, plug-in version and renderer in each result; repeat with the plug-in absent to verify a precise dependency report and source preservation.
