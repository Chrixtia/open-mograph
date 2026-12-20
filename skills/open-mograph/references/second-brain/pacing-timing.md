# Budget time for the read

## What the library reports

The JSON sidecars give file lengths for 281 of 374 placements. Their median is 34.7 seconds, including repeated placements. These figures describe source files of many kinds. They do not determine the requested runtime, edit rate or frame rate.

| Shard | Lengths available | Median seconds | Caveat |
| --- | ---: | ---: | --- |
| [02 Type](./clips/02.jsonl#L13) | 52/59 | 39.5 | A short word landing can occur inside a full song. |
| [03 Product](./clips/03.jsonl#L34) | 52/57 | 27.5 | An orbit can also be a loop. |
| [06 Software](./clips/06.jsonl#L14) | 52/57 | 49.5 | Presenter segments and product-only spots share the folder. |
| [07 Vertical](./clips/07.jsonl#L25) | 19/27 | 18.7 | A pulse can be a timing guide without a measured beat. |
| [11 Loops](./clips/11.jsonl#L1) | 16/16 | 20.1 | One video can contain several cycles. |
| [13 Broadcast](./clips/13.jsonl#L3) | 14/14 | 60 | Package reels include several short states. |

Each value is reproducible by taking the median of the shard's present `reportedSeconds` values. Each contributing row cites its sidecar by ID. Folders 01 and 09 have no JSON sidecars.

## How to plan an original sequence

- **Reading first.** Reserve at least `max(0.8, words / 3.5)` seconds per meaningful line. Seven words need two seconds. Budget the arrival separately, then shorten the copy or ask for more runtime if it cannot fit. Declare holds in the storyboard.
- **Promos.** The [premium guide](../premium-morph.md) suggests 140–280 ms for a fast change and 280–500 ms for a major transformation. Use the requested fps when rounding boundaries. At 30 fps, 300 ms is nine frames. For an explainer, let the audience see the changed value before moving the camera.
- **Music.** Convert a known beat span using `beats × 60 / BPM`. A 16-beat span at 120 BPM is eight seconds. A tempo alone gives neither the starting offset nor the number of beats. Use onset evidence to place accents. Never derive sync from a contact sheet.
- **Loops.** Compare the first frame and the virtual endpoint, including speed and phase. For four seconds at 24 fps, render frames 0–95 and compare frame 96 with frame 0. Check drifting layers as carefully as the main shape.

One internal review of a broadcast ident describes about three seconds of convergence, three of travel, two of silhouette and two of logo recognition (Drive note `1mjGyoOKZam_CWPF6Q_LpTwHtjZAEmaVi`). Use its sequence of decisions as a prompt. Frame-accurate timings remain unverified.
