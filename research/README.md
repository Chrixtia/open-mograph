# Contact sheet study

For the prompt trials, typography, color and sound research, see [Creative direction before generation](./mograph/direction/README.md). It includes two playable Canvas studies and instructions for repeating the checks.

Run `python research/contact_sheets.py INPUT.zip sheets.csv` with Python 3, NumPy and Pillow. The script reads the original archive in place, writes per-sheet and per-cell CSVs and prints group totals. Keep the archive and sheet CSVs outside the repository. The [Drive catalog](../CATALOG.md) inventories a separate snapshot of folder entries.

## What changed

- **Keep a shared centre during large visual changes.** In 2,144 of 3,475 high-change pairs, the edge centroid moved at most 0.10 in normalized image coordinates. This pattern was especially common in loops (163/210) and collage (181/235). The iris and split presets reveal new material around the existing centre. Optical scales the shared shape by ratio. These are design choices inspired by the sample. Contact sheets cannot identify the original easing curves.
- **Allow directed travel.** In lyric UI only 120/230 high-change pairs met that stability threshold. The wipe moves along a rotating object's local axis. Centroid travel incurs no automatic penalty. It can be intentional, and multiple subjects can produce a misleading average.
- **Give small subjects credit.** Of 2,013 cells below the existing global SD threshold, 1,156 had a region above it. This occurred in 321 sheets. UI and SaaS together account for 314 such cells. Preserve each face's own background during masked moves so a label cannot inherit the other face's low-contrast fill.
- **Cap each sample before averaging.** The old ten-point contrast term saturated on 348 of 408 sheets. The revised term saturated on 163. The 279 weak cells include possible fades and padding. A weak sample is a diagnostic, never an automatic rejection. These counts describe this collection and do not establish a human quality rating.

## Measurements by style

Local counts cells with global SD below 28 and peak tile SD at least 28. Stable/large counts pairs meeting the stability threshold among large changes. Edge density and RGB change are medians of sheet-level measurements. Each sheet may have different sampling intervals.

| Style | Sheets | Cells | Local | Stable/large | Edges % | RGB change |
|---|---:|---:|---:|---:|---:|---:|
| UI | 27 | 348 | 105 | 92/144 | 8.8 | 25.6 |
| Kinetic type | 63 | 792 | 155 | 226/421 | 10.21 | 54.81 |
| Product | 57 | 684 | 112 | 228/377 | 11.64 | 40.87 |
| Swiss grid | 10 | 240 | 42 | 47/82 | 11.95 | 30.1 |
| Data visualization | 9 | 216 | 31 | 64/106 | 15.21 | 33.75 |
| SaaS | 64 | 828 | 209 | 253/442 | 10.16 | 38.49 |
| Vertical | 27 | 315 | 45 | 72/117 | 16.08 | 30.93 |
| Collage | 27 | 315 | 22 | 181/235 | 22.5 | 51.28 |
| Lyric UI | 30 | 384 | 75 | 120/230 | 13.26 | 51.89 |
| Logo | 20 | 504 | 103 | 125/218 | 9.04 | 25.69 |
| Loops | 20 | 504 | 61 | 163/210 | 8.73 | 29.88 |
| AMV | 18 | 456 | 37 | 193/323 | 14.56 | 65.63 |
| Sports | 17 | 456 | 65 | 233/358 | 19.6 | 57.57 |
| Isometric | 19 | 504 | 94 | 147/212 | 13.9 | 23.93 |
| Total | 408 | 6546 | 1156 | 2144/3475 | 11.97 | 42.51 |

## Reproduction and limitations

The 408 JPEGs use several grid layouts. Split in reading order, remove gutters and inset two pixels, then resize proportionally to a 160-pixel long edge. All 6,546 cells count, including black cells, repeated shots and possible unused slots. Some sheets cover the same work at different densities. These counts are neither unique clips nor frame rates.

- Compute luma using RGB weights 0.299, 0.587 and 0.114. Measure population SD globally and within 16 tiles. The new contrast term averages `10 × min(1, max(global SD, peak tile SD) / 28)`. The old term applied the cap after averaging global SD. The live CLI uses decoded grayscale, so JPEG measurements are approximations. The other 90 points and the missing-beat adjustment are unchanged.
- Record mean channel range as chroma. Measure edge density as the fraction of interior pixels with forward gradient magnitude at least 20. Weight the normalized edge centroid by gradient magnitude. Exclude pairs from tracking if either cell has no edge mass or peak SD below 12. A large change means mean absolute RGB difference of at least 30. Stability uses Euclidean distance in unit-width and unit-height coordinates. These are descriptive thresholds.
- The sheet CSV identifies the largest change by the one-based cell preceding it. The cell CSV gives one-based row/column and peak tile coordinates, with change and drift relative to the preceding cell. Missing drift indicates insufficient evidence or a first cell.
- Contact sheets cannot establish audio sync, frame timing, actual gaze or readability. Captions, timestamps, letterboxing and noise can all affect local contrast. Review rendered motion in context before approval.

## Motion and audio study

Run `python research/video_timing.py clips/*.mp4 > timing.jsonl` with FFmpeg, ffprobe, OpenCV, NumPy and SciPy. Supply local clips with both audio and video. Each JSON line contains frame counts, presentation duration, movement intervals in seconds with normalized peak position, visual accent times, nearest audio onset offsets in seconds and a time-shifted control count. Positive offsets mean the visual change followed the audio transient.

The available sample covered 20 vertical references and 9 lyric UI references (19 TikTok and 10 Facebook links). YouTube was inaccessible. This study covers 16,040 frames over 608.28 seconds. It is separate from the contact sheet study. No media is distributed.

| Measurement | Lower quartile | Median | Upper quartile |
|---|---:|---:|---:|
| Motion burst duration | 267 ms | 375 ms | 575 ms |
| Time of peak speed as a share of burst duration | 41.7% | 50% | 56.3% |

**Easing and travel.** Track up to 90 corners between consecutive frames with pyramidal Lucas–Kanade flow at a 256-pixel long edge. Reject large tracking errors and round trips exceeding one pixel. Use the 85th percentile speed of surviving features, smooth over three intervals, then measure the width of distinct peaks at 80% of prominence down from the top. Assign each speed to the midpoint of its frame pair. Reject intervals with strong discontinuities, missing interior tracks or too few frames. Two clips yielded no qualifying burst. The 351 retained bursts from 27 clips are pooled, so busy clips contribute more. Camera motion, recorded screens and layered motion can all affect this estimate. These are apparent speed envelopes, not recovered authoring curves.

The optional `burstTiming` helper uses the two rows independently. A continuous velocity curve accelerates to the selected peak and brakes to rest. The same normalized speed controls blur and trails. Existing boards keep their original timing.

**Audio.** Compare prominent frame differences with positive spectral changes in mono audio using a 32 ms window and 10 ms hop. Respect stream start times. Of 561 visual accents, 244 (43.5%) landed within 50 ms of a detected onset. Shifting the audio events circularly by 39 evenly spaced offsets yielded a mean of 233.8 (41.7%). Dense audio can produce chance matches. Visual changes can be cuts, and onsets can be voice, percussion or other sounds. This small difference does not establish a universal offset or an editor's intent.

Keep landing sync for contacts. For an explicitly selected passing accent, `syncPoint: "peak"` uses a 50 ms retiming limit and the engine's onset report. The controller moves the full interval, preserves its duration, and checks both neighbours. The offline spectral detector and the engine's existing beat detector are separate.
