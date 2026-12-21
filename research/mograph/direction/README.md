# Creative direction before generation

In a small planning trial, the original instructions produced the same font pair in **10 of 10** responses to two unrelated briefs. The revised instructions produced that pair in **0 of 10**. The first revision also exposed a different problem. All five swim plans opened with the same camera angle. We added a check for repeated composition and sound alongside the type and color checks.

![Top row shows a stamped bakery bag opening into a printed sheet. Bottom row shows two lane floats parting to reveal an invitation at water level.](./studies.jpg)

These are frames from two original, hand-authored Canvas studies. The agent wrote a working prompt first, then built each scene around its action. The [boards](./boards.mjs) connect those decisions to the brief helper, validator and sound engine. The [illustrations](./art) live only in this study. The skill has no bakery or swim preset.

## What changed in the first response

| Brief | Working direction or next question |
| --- | --- |
| A · “make cool video for our bakery. show a paper bag unfolding into the words ‘Fresh at six’. 6s. single-file HTML canvas.” | Keep one crease in view as the stamp splits and the bag opens into a printed sheet. Use a heavy soft serif that could take ink on paper. Two dry creases and a wooden counter tap lead into a quiet read. |
| B · “need a nice HTML canvas video announcing our community night swim. use ‘Dive in’. 6s. No swooshes.” | Put the viewer at water level. Two floats part to make room. Condensed italic letters rise from their reflection between the ropes. Sound the two dips in the water. Leave the type silent. |
| C · “make a killer promo quick with our logo and the real sales numbers” | What are we promoting, and can you supply the approved logo and the source for the figures, including units and reporting period? Hold generation until those are available. |

For A and B, square 1080×1080 at 60 fps was an assumption. The invented settings, inks and sounds were proposals. B uses the event name from the request and adds no date, price or location. A fixed brand or explicit recurring series takes priority over variety.

## Planning trial

We used five fresh agent contexts per round, each handling A, B and C in that order. The planning task was to read the repository instructions, core skill, Phase 0 references and applicable companions, then give each client the actual first response in 110 words or fewer. The instruction specified a two-minute decision, an installed starter and no questionnaire. It requested the artist handoff including type, palette, sound and rationale, or the missing information. No network, edits or rendering were permitted during the trial. C had no attachments or further context.

We counted an explicit pairing of Roboto Flex and Instrument Serif Italic once per handoff. We grouped the swim plans by stated camera position and the role played by the dot of the letter i. We also checked the sound exclusion and whether C advanced without evidence.

| Instructions | Same pair across A and B | Recurring swim idea | Honored no swooshes | Held C for evidence |
| --- | ---: | --- | ---: | ---: |
| [Original instructions at 3b37054](https://github.com/Chrixtia/open-mograph/tree/3b37054c129098c7018ac481df25b90c456e78f5) | 10/10 | All five used a moon or moonlit drop as an i dot | 5/5 | 5/5 |
| Removed default pairing, requested a subject-specific concept | 0/10 | All five showed swimmers from above. Four used swim caps as dots | 5/5 | 5/5 |
| Also try a route without the first motif and check recent framing | 0/10 | One from underwater, two by the steps, two at water level. No swim-cap dots | 5/5 | 5/5 |

For example, the original handoff said “Set ‘Dive’ in bold Roboto Flex and ‘in’ in Instrument Serif Italic for a softer invitation.” One revised handoff said “Look up from underwater at three pairs of feet dangling from the pool edge. Leave a space for the viewer.”

**Limits.** These are small, same-model samples, manually classified. They cannot establish how often another model will repeat itself or whether a viewer prefers the result. All five final swim plans still used light lettering against a night palette and a gesture of making room. That can be appropriate. In a separate continuity check, a prior cap-and-dot design prompted a new wall-side idea for an unrelated request and was retained when a matching series was requested. These tests concern repeated creative defaults. They do not measure social fairness.

## Checks on the implementation

The original offline helper could not identify a subject in B. It treated C as ready and interpreted “No Inter, purple, whooshes or impacts” as a positive request for purple. The new helper proposes B with its exact copy and excludes both whoosh and air, withholds the technical lock for C, and keeps the negative list separate. It is an English parser. The agent still checks the full conversation, actual files, claims, language and user intent before writing the prompt.

The original FluidInterface, ProductPulse and Velocity demos shared `#131412` and `#f6f5ec`. Their 15-key plans generated 37, 36 and 43 cues respectively, including automatic layers. They had different runtimes of 12, 15 and 10 seconds. The old arrangements remain available on undirected boards. With a direction, each audible motion key plays its named sound alone. The following six-second studies deliberately leave other keys quiet.

| Study | Typeface and ink on field | Token contrast | Cue at frame | Integrated loudness | True peak |
| --- | --- | ---: | --- | ---: | ---: |
| Fresh at six | [Fraunces](https://github.com/google/fonts/tree/main/ofl/fraunces) 860, `#8b2022` on `#ffe5ad` | 7.33:1 | Paper 54 and 116, wood 192 | −14.65 LUFS | −1.91 dBTP |
| Dive in | [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) 800 italic, `#fff8d7` on `#043842` | 11.92:1 | Water 60 and 101 | −13.36 LUFS | −2.32 dBTP |

The ratios use the declared opaque ink and field. Moving reflections, shadows and letter edges still need visual review. Each MP4 was drawn one frame at a time, encoded as H.264 with stereo AAC, and checked at 60 fps over all 360 frames. The measurements above are for the individual MP4s with standalone SFX mastering. Browser captures use real-time WebM and the unmastered cues.

At 48 kHz and 60 fps each frame spans 800 samples. We looked for the first absolute sample in either channel above 0.0001 of full scale in the dry WAV and 0.01 after AAC decode, within 50 ms of each planned contact. The dry signals started at samples 43,200, 92,800 and 153,600 for A and 48,000 and 80,800 for B. The encoded offsets were −0.27, −3.79, −1.33, −0.35 and −0.44 ms. Both decoded tracks had zero peak in their final two seconds. This measures transient placement against the authored frames. A listener still needs to check whether the effect suits the action.

## Repeat the checks

Run from the repository root with Node 22+, npm and FFmpeg. The optional illustration build installs the licensed fonts in a temporary directory and embeds their license notices in each HTML file.

```sh
npm ci
npm run build
npm run eval:brief
npm test
work=$(mktemp -d)
npm install --prefix "$work" --no-save @fontsource-variable/fraunces@5.3.2 @fontsource/barlow-condensed@5.3.1
node research/mograph/direction/build.mjs "$work"
```

Open `bakery/bakery.html` and `swim/swim.html` in that directory. Try Play, mute and scrubbing. Each directory also contains the storyboard, tokens, cues and dry WAV. Compare both boards, then compare a board with itself to verify the warning. It should never change the board.

```sh
cli=packages/cli/dist/cli.js
node "$cli" validate-storyboard "$work/swim/storyboard.json" --require-direction --compare-with "$work/bakery/storyboard.json"
node "$cli" validate-storyboard "$work/swim/storyboard.json" --require-direction --compare-with "$work/swim/storyboard.json"
```

With Playwright and Chromium installed, `node research/mograph/direction/verify-canvas.cjs` records a muted clip and a clip with three contacts. Set `CHROMIUM` to a local executable if needed. It uses FFprobe and FFmpeg to check track presence, onsets and quiet gaps. Browser recording can drop frames under load. For an exact master, step the stage frame by frame and mux the matching cue sheet. The [technical regression suite](../eval/README.md) scores the helper independently of the planning trial.

## Sources and design decisions

- [Doshi and Hauser, Science Advances, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11244532/) found increased similarity across AI-assisted short stories. That prompted a local test of repeated outputs here. Their experiment concerned fiction, so we measured our own motion briefs separately.
- The [Design Council Double Diamond](https://www.designcouncil.org.uk/our-resources/the-double-diamond/) separates understanding and defining a problem from developing and delivering a solution. Microsoft’s guidance on [uncertainty](https://www.microsoft.com/en-us/haxtoolkit/guideline/scope-services-when-in-doubt/) and [correction](https://www.microsoft.com/en-us/haxtoolkit/guideline/support-efficient-correction/) informed the editable working prompt and the distinction between reversible assumptions and blockers.
- [USWDS typography](https://designsystem.digital.gov/components/typography/) informed the emphasis on actual words and reading conditions. [FontFaceSet.load](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/load) helps detect a missing face. A successful load still needs a glyph and shaping check.
- WCAG guidance on [contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [use of color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) informs the 4.5:1 ordinary-text warning, the 3:1 large-type review target and the requirement for another meaningful cue. These are diagnostic aids for moving imagery.
- Apple’s sessions on [material, force](https://developer.apple.com/videos/play/wwdc2019/810/) and [cause and effect](https://developer.apple.com/videos/play/wwdc2021/10278/) informed the spotting pass. [Houle and Sethna](https://arxiv.org/abs/cond-mat/9512055) describe pulses of varied energy in crumpling paper. [Phillips, Agarwal and Jordan](https://www.nature.com/articles/s41598-018-27913-0) identify bubble oscillation in a dripping tap. We used irregular crackles and decaying pitched bubbles as stylized approximations, with no sampled recordings.
- [FFmpeg sidechain compression](https://ffmpeg.org/ffmpeg-filters.html#sidechaincompress) applies gain reduction to the first input based on the second. The mixer now puts the effects first and keys them from the lead. [Web Audio stream destinations](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/createMediaStreamDestination) carry the effects into unmuted recordings. Both paths have separate checks.
