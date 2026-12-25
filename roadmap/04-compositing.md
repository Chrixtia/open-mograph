# AE-04 · Typography and compositing

Parent work: ANIM-08/09, FX-02, DES-01. See the [landing order and evidence contract](README.md).

## Starting point

The existing exporter accepts explicit aeLayers. Its text and simple shape support does not cover an AE property tree. Extend named properties in narrow batches and retain editable controls in the saved project. Start at [skills/open-mograph/references/ae-demo.json](../skills/open-mograph/references/ae-demo.json).

## Work items in order

- [ ] **AE-04.1** Build the editable title fixture from the root roadmap. Add point and paragraph text, per-character ranges, animators/selectors and font fallback one family at a time. Exercise long and right-to-left copy, line breaks and font substitution.
- [ ] **AE-04.2** Add paths and operators (including Trim Paths), masks and feather, mattes, blending, layer styles, adjustment layers and precomp ordering. Compare alpha on light and dark grounds. Bind each row to an editable property or a documented host-only route.

## Acceptance and handoff

Reopen the file on a clean machine, change text, trim and matte independently, render changed and adjacent frames and inspect editable keys. Block strict delivery on missing glyphs, flattened controls or an unexplained pixel change.

Start from the [JSX generator](../packages/cli/src/ae.ts) and its [tests](../packages/cli/tests/ae.test.ts). Extend the generator only for explicitly authored controls. Inspect AE match names and child indices after a second identical operator is added to the same shape group. Retargeting the second operator must leave the first untouched. Save straight-alpha frames, composite over contrasting backgrounds and check the edge pixels for halos.
