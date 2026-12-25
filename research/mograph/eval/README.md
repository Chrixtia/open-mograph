# Evaluating motion briefs

These 64 synthetic requests test the [brief guide](../../../skills/open-mograph/references/intent.md) and the offline [parser](../../../skills/open-mograph/scripts/brief.mjs). They cover all 14 blueprints, multi-format delivery, time and canvas conflicts, negative constraints, literal copy, accessibility and missing inputs. No account, network access, media or render is required.

```sh
npm run eval:brief
npm run --silent eval:brief -- --json > ../brief-results.json
node --test research/mograph/eval.test.mjs
```

Use Node 22+ from the repo root. The runner exits unsuccessfully if any case loses points. The JSON report includes the four common fields before and after, the proposed spec, source labels, questions, citations, locks and failed categories per ID. The automated tests also run through `npm test`.

## Interpreting the comparison

[Before](./before.json) records the six unmodified CLI starters at [8728a38](https://github.com/Chrixtia/open-mograph/commit/8728a3884c0410bdd1361740270ae63db5bd7c4f). That CLI had a template selector and no free-text parser. Each [fixture](./cases.jsonl) names a starter a person could reasonably pick. The choices favor the subject-specific starter when available, then a similar use case or the general premium-morph starter. They are fixed before scoring. The first six controls cover one exact match per starter.

After uses the same prompt with `parseBrief`. The hand-written `expected` fields describe the target. These are regression cases used during development. The counts depend on the starter choices and include working defaults. They measure field agreement on this set. They cannot establish accuracy on unseen briefs, model behavior or visual quality.

| Shared field on 37 clear briefs | Original starter matches | Parsed matches |
| --- | ---: | ---: |
| All requested canvases, exact pixels | 8 | 37 |
| Master fps | 16 | 37 |
| Seconds before frame rounding | 8 | 37 |
| Primary blueprint | 17 | 37 |
| **Field matches** | **49 / 148** | **148 / 148** |

The baseline runtime is the starter's frame count divided by its fps. Comparing seconds separately prevents a frame-rate difference from counting twice. A multi-cut brief earns its canvas point only when every requested size is present. The 27 clarification cases are excluded from **both** columns. Their decisions are assessed below.

| Fixture | Original starter | Required response |
| --- | --- | --- |
| `control-product` | Commercial, 1080×1080, 60 fps, 15s | Keep those settings and the cinematic look. |
| `launch-reel` | Repo launch, 1080×1080, 60 fps, 12s | Propose 1080×1920 at 30 fps, 360 frames, silent MP4 and editable source. Use 06 with 07. |
| `paper-loop` | Premium morph, 1080×1080, 60 fps, 12s | Derive four seconds from eight beats at 120 BPM. Use 96 frames at 24 fps, 08 with 11, silent GIF. |
| `transparent-pal` | Premium morph starts at 60 fps with no clarification step | Preserve 25 fps and transparency. Resolve the unsupported rate and H.264 alpha conflict before making a lock. |

To reproduce the baseline from a checkout with that commit available locally, run `python3 research/mograph/eval/check_before.py`. It reads the historical package from Git in memory, checks the packaged CLI's SHA-256 and invokes `init <directory> --template <name>` in a temporary directory. It compares five fields from each generated storyboard and never updates the labels. Ordinary tests use the pinned JSON and work in shallow checkouts.

## How the 100-point rubric works

Each row earns all of its points or zero. Every case must pass every row. A high average cannot compensate for an unsafe export or an unsupported citation.

| Category | Points | Test |
| --- | ---: | --- |
| Canvas | 12 | Match all and only the expected pixel sizes. Honor the specified source of the decision. |
| Frame rate | 10 | Match the master fps, including unsupported values and unresolved alternatives. |
| Timing | 13 | Match seconds, frame count, beats and BPM. A range or contradictory clocks must remain unresolved. |
| Style | 12 | Select the intended action-led blueprint and any required companion. Avoid duplicate styles. |
| Delivery | 10 | Match the output set, audio intent, alpha and separate GIF preview rate. |
| Art direction | 10 | Preserve exclusions, palette, reduced motion and loop intent. Check requested look, register or motion budget where specified. |
| Clarification | 15 | Match the exact question categories, meaningful nonempty text, expected status and any required notice. Extra questions fail. |
| Evidence | 8 | Use the requested guide when specified, up to two selected clip shards and three distinct citations. Include the primary style. Verify each row, note and line against the index and both Drive IDs against the manifest. An unresolved style must return no examples. |
| Storyboard safety | 10 | Withhold all locks on any open question. Otherwise produce one compatible lock per canvas with the right style, fps, frames, quantized runtime, register, motion budget and loop beats. |

A provisional value on a clarification case is context for the next question. Only a proposed spec can produce technical locks. A technical lock grants no render approval. The citation check establishes traceability to the internal text index. The [note audit](../audit-notes.mjs) separately checks the underlying private notes when available.

## Add or review a case

1. Write a new synthetic prompt and stable ID. Keep private assets and raw conversation text out of the fixtures. Choose one existing `before` template. Decide the desired response from the guide before running the parser.
2. Enter `canvases`, `fps`, `seconds`, `frames`, `primary`, `outputs` and `questions` in `expected`. Use null for unresolved numeric fields. Round once to whole frames. Pin a companion, source labels, a facet or a notice when important. Output and question order do not matter.
3. Unspecified audio defaults to `unspecified`. Omitted beats, BPM and GIF rates mean null. Alpha, looping and reduced motion default to false. The default palette and exclusion lists are empty. Aesthetic adjectives, register and motion budget are checked where supplied.
4. Run the suite and inspect any failed category. Keep the expected result independent of implementation output. For changes to coverage, refresh the counts here and the repo overview together.

For a human comparison of two skill versions, give both the same brief, attachments and conversation state. Hide version labels. Check whether questions are necessary, whether references support the suggested mechanism and whether the response preserves the user's language and requested deliverable. Record those judgments separately from the deterministic scores.

## Capture a production run outside the repository

Keep private prompts, licensed media, usage exports and reviewer identities outside Git and the installed skill. Freeze one cohort file before running either arm. Each case has a unique ID and a SHA-256 digest of the same prompt and attachment inventory presented to both sessions. Use named outputs, or an empty list and the required blocker. Declare repeats in advance. This small example illustrates the format.

```json
{
  "model": "actual-model-id", "effort": "medium",
  "cases": [
    {"id": "fold", "input": "replace-with-64-hex-digest", "group": "physical", "outputs": ["square"]},
    {"id": "plate", "input": "replace-with-another-digest", "group": "assets", "outputs": [], "blocker": "missing plate"}
  ]
}
```

Use a fresh installed session per case. Save the first output and its evidence before making any correction. Retain every attempt in order, including failures and abandoned work. Use a new session ID for a scheduled repeat and set `repeat` to true. Record the actual installation commit and a common environment fingerprint covering the OS, renderer, tool versions and execution budget. Put this session record beside its files.

```json
{
  "id": "fold", "input": "replace-with-64-hex-digest", "session": "unique-run-id",
  "model": "actual-model-id", "effort": "medium", "revision": "installed-40-hex-commit",
  "environment": "runner-profile", "repeat": false, "repairs": 0, "followups": 0,
  "usage": {"input": 200, "cached": 40, "output": 80, "modelCalls": 1, "toolCalls": 3, "frames": 120, "elapsedMs": 9800},
  "attempts": [
    {"number": 1, "state": "ready", "note": "Decoded and checked",
     "evidence": "observations.json", "files": {"square": "square.mp4"},
     "input": 200, "cached": 40, "output": 80, "modelCalls": 1, "toolCalls": 3, "frames": 120, "elapsedMs": 9800}
  ]
}
```

The example counts are illustrative. Import independent session totals from provider telemetry, including all helpers, and reconcile them to the per-attempt breakdown. Input includes cached tokens. Count rendered frames across probes, drafts and masters. Elapsed time covers non-overlapping wall time. For a failed or blocked attempt, use `failed` or `blocked`, a reason, the observation file and an empty file map if no artifact exists. Missing telemetry leaves a gap. Never supply estimated zeros. Report any dropped or failed session independently until its evidence is available.

```sh
node research/mograph/eval/sessions.mjs ../cohort.json ../main ../fold/session.json
node research/mograph/eval/sessions.mjs ../cohort.json ../main
```

The first command copies bytes into a private content-addressed archive and creates a write-once record for that assignment. Use only trusted local paths. The second checks every scheduled session, rehashes the evidence and prints its costs. Back up the archive and record the cohort digest independently. An operator with filesystem access can replace local data. The recorder checks internal consistency and cannot detect an entire omitted interaction without its independent usage export. A first result is eligible for review. Creative approval requires independent review of the actual work.
