# Shared frame QA harness (FND-06)

Compare independent, aligned frames and numeric samples, not a rendered file's filename or an unsupported renderer mapping. Use existing [video QA](remotion-pitfalls-and-qa.md) and human review for motion, timing, appearance and sound; this harness adds regression evidence at selected frames.

## Original fixture and reproducible example

The [golden](qa-golden.json) contains three original 8×6 opaque RGB images (MIT, same license as the repository), stored as decoded row-major bytes. They represent a 2×2 green rectangle moving from (1,2) to (5,2) at one pixel per frame, at 2 fps, with straight sRGB green and alpha 128/255 composited in linear light over opaque black. The analytical sRGB green byte is 188. Expected numeric samples are position, velocity and time at frames 0, 2 and 4. No external assets or Adobe/browser/GPU host is used.

From a repository root with npm dependencies:

    node --import tsx research/mograph/qa-fixture.mjs qa-fixture-output
    node packages/cli/dist/cli.js qa-frame-plan 5 3
    node packages/cli/dist/cli.js compare-qa-frames skills/reference/references/qa-golden.json qa-fixture-output/candidate.json skills/reference/references/qa-tolerances.json

The producer separately exercises existing engine track, clock, point transform, linear decode/over/encode math; the checked-in golden is analytical, not regenerated from the engine under test. The producer creates a **new** directory containing report.json, candidate.json and lossless P3 PPM golden/actual/absolute-channel-difference images per frame. It fails on existing directories, never updates the reference, and exits nonzero for comparison failure. CI runs the same fixture on Linux, Windows and macOS and publishes platform-named visual regression artifacts (even if the comparison fails). These are CPU reference images, not full renderer outputs.

The release package uses `node reference/scripts/open-mograph.mjs` in place of the built CLI. The Python-only fallback does not supply these commands. The engine subpath `@open-mograph/engine/frame-qa` and portable kit provide `qaFramePlan` and `compareQaFrames`. MCP provides `plan_qa_frames`, `compare_qa_frames`, guide, golden and tolerance resources; tools read only supplied objects and never write or render.

## Frame set v1

- Version 1, width/height (1–2048), durationInFrames (positive safe integer ≤2,147,483,647), sampleCount (1–256, at most duration), nonempty source provenance string and frames. Total pixels across samples ≤1,000,000. These small decoded fixtures are not full-resolution movie storage.
- Deterministic displayed indices: single sample is frame 0; otherwise floor(i × (duration−1)/(sampleCount−1)), including first and last. Exact same plan/order, dimensions and duration required for reference and candidate. No invisible final out-point, frame guessing, automatic resampling or alignment.
- Each frame has frame index, numeric object of 1–256 named finite values (same names on each corresponding reference and candidate frame), and rgb array of exactly width × height × 3 integer bytes in top-to-bottom row-major order. Use stable IDs with declared units, e.g. pivot.position.x in sample px, track.velocity in px/frame, time.seconds. Compare only compatible units. Use independently captured samples and document actual host/version; source text is a caller claim, not verified provenance.
- RGB is opaque 8-bit SDR sRGB. Composite transparent content over an explicitly fixed background and perform any agreed color conversion upstream. This harness neither decodes nor silently changes images. It does not compare alpha, HDR, sound, color profiles or actual AEP files.

## Explicit tolerances (all required)

Use [fixture tolerances](qa-tolerances.json) as an example, not universal defaults. Numeric absolute/relative tolerance tests `|a−b| ≤ abs + rel × max(|a|,|b|)` for each same-unit sample (relative 0–1). Visual comparisons report maximum absolute channel byte delta (0–255), fraction of pixels with any changed channel (0–1) and weighted RGB RMSE in byte units (0–255, square root of mean of 0.2126×ΔR² + 0.7152×ΔG² + 0.0722×ΔB²). The latter is a Rec.709-weighted **perceptual proxy**, not Delta E, SSIM or color-managed perception. No per-frame failure can be averaged away. Validate and agree tolerances before comparison. Invalid shapes, versions, missing samples, ambiguous JSON member names (CLI input), out-of-order frames and malformed tolerances are errors; no successful report.

The JavaScript engine and portable kit accept ordinary JSON data only: own enumerable data properties and dense arrays, without accessors, hidden or symbol fields, or unexpected fields. The comparator copies validated values before comparing; getters are not invoked. It is not a sandbox for executable JavaScript or Proxy traps.

A passing result means the supplied aligned samples matched the specified bounds. It **does not establish Adobe visual parity, commercial plugin execution, renderer support, perceptual equivalence, or full-watch quality**. A failing result identifies numeric IDs or image metrics; inspect the actual, golden and difference images, correct the confirmed defect rather than loosening tolerances, and repeat the same fixture. Keep authored projects and licensed references unchanged.
