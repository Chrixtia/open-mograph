---
name: vertical
description: Plan the safe framing of a vertical video.
license: MIT
---

# Vertical

Check the [workflow](../reference/references/designer-workflow.md) and [capability matrix](../reference/references/capability-matrix.md) for the requested route.

Scale the example margins to the actual platform and supplied overlay. Preserve the requested ratio.

## Safe Zones & Pacing Laws
1. **Strict `1080×1920` Safe Clearance:** Follow [Blueprint 07 — Vertical Shorts & Reels](../reference/references/styles/07-vertical-shorts-reels.md):
   - Keep **top `220 px`** (`y < 220`), **bottom `340 px`** (`y > 1580`), and **right `160 px`** (`x > 920`) clear of focal captions and UI buttons so TikTok/Shorts overlays never block key content.
   - Center primary captions & heroes inside `x: 64..920 px`, `y: 260..1440 px` and enforce `<AutoFitText maxWidth={820} />` + `verifyViewportVisibility`.
2. **Opening.** Establish a recognizable subject early. Time each change to the action and allow the message to be read. A vertical canvas does not dictate pace.
3. **Chunked Kinetic Captions (`1–4` Words):** Emphasize a keyword with weight, scale or a brand accent. Never cram multi-line paragraphs near bottom frame edges.

For each scene give the canvas, crop, platform overlays, caption bounds and available focal area. Flag a conflict when inherited copy cannot fit at a readable size.

## Handoff

Send the layout and safe bounds to [storyboard](../storyboard/SKILL.md). Follow the [handoff rules](../reference/references/handoff.md).
