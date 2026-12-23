# Composition versioning and migrations (FND-05)

Use the [composition schema](composition-schema.md) when working with the editable composition JSON format. A storyboard, AEP or FFX is not a composition document. The native AEP/FFX tools and their source/undo rules are unchanged.

## Make a verified editable copy

For the original [composition example](composition-example.json), from a built repository:

    node packages/cli/dist/cli.js migrate-composition skills/open-mograph/references/composition-example.json --to 1 --out composition-copy.json
    node packages/cli/dist/cli.js validate-composition composition-copy.json --json
    node packages/cli/dist/cli.js inspect-renderer composition-copy.json canvas

With an extracted skill, replace the command prefix with `node scripts/open-mograph.mjs`. Omit --out to print canonical JSON to stdout. Use a new file path rather than redirecting stdout onto an existing source. The CLI exclusively creates a new output, refuses existing paths (including the input), checks the written bytes, and never writes on validation failure. Keep the original if writing is interrupted; this is not a transactional file editor or a byte-for-byte source copy.

The engine subpath `@open-mograph/engine/composition-versioning` and portable kit expose:

- `SUPPORTED_COMPOSITION_VERSIONS`, currently [1].
- `migrateComposition(input, targetVersion?)` for plain JSON data.
- `migrateCompositionJson(text, targetVersion?)` for JSON text with duplicate-name detection.

MCP `migrate_composition` accepts a composition and optional targetVersion, returns source/target versions, applied steps, errors and the canonical JSON on success; it never writes files. The engine also returns a detached document. Unsupported versions or validation errors produce no destination document; MCP signals an error and CLI exits nonzero.

## Version policy and guarantees

- Composition v1 is the first published schema. Its sole supported path is v1 → v1, a validated canonical copy with no migration steps. No historical v0 format is invented, no future version is guessed, and package semver does not determine document version.
- Preserve stable asset, composition, layer, effect, mask, controller and property IDs, references, layer/effect/keyframe order, authored values, optional fields and stored expression source. Do not insert defaults, rename IDs, re-time tracks, flatten layers, access assets or execute expressions.
- Canonical serialization sorts object member names by JavaScript UTF-16 code-unit order, preserves array order, uses JSON string escaping and finite IEEE-754 numbers (including signed zero), emits compact UTF-8 JSON with one final newline. It is specific to the Open Mograph JSON value model, not RFC 8785, a preservation of original whitespace, key order or decimal spelling, or a binary format. Source supplied as JSON text rejects duplicate names, including escaped aliases; an already-parsed object cannot recover duplicates lost by an upstream parser.
- Validate the detached document using both schema and graph validation, check canonical read-back, and require byte-idempotence on re-migration. Unknown fields, versions, non-JSON values, duplicated IDs and broken bindings are rejected instead of discarded. Text input follows the finite double model already used by v1; it is not arbitrary-precision decimal storage.

When a genuine v2 or other successor is introduced, retain its predecessor's schema/validator and fixtures. Define an explicit version-to-version transformation, validate before and after each step, report every applied step and any unsupported/lossy field; refuse conversions that cannot preserve authored data. Add predecessor/successor roundtrip, stable-ID and rejection tests before enabling that path. A downgrade is a separate explicit capability and is never inferred.

This milestone provides version dispatch, validation and stable serialization, not conversion from old storyboards, arbitrary Adobe projects, or interoperability/visual parity. See the [renderer contract](renderer-contract.md) for bounded mapping diagnostics.
