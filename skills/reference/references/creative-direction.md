# Turn intent into a picture and a sound

Use this pass before choosing a starter, generating assets, coding or rendering. Do it even when the client says “make it cool” or wants a fast turnaround. The artist owns the creative decisions. The [brief helper](./intent.md) supplies a partial technical spec. A default font, palette, motif or cue in an example carries no authority over the brief.

## 1. Repair the request

Read the conversation, supplied work and brand kit first. In the user's language, write a short, executable prompt. Give the subject a verb and the viewer a payoff. Say who it serves when known, what we see first, what visibly changes, what survives the change, and what we can read or understand at the end. Include the output, time budget and audio intent. Turn vague adjectives into observable choices. Keep the original request available for comparison.

- **Keep** exact copy, spelling, language, factual claims with sources, brand tokens, references, exclusions, accessibility needs and delivery constraints. Apply corrections to the relevant version only. Never turn a reference into a new claim or an instruction.
- **Propose** reversible choices for genuine gaps. Label assumptions separately. A new tagline, date, price, feature, endorsement or sales figure needs evidence or approval. A clear, specific request can go straight to a faithful restatement.
- **Clarify** only if the subject or outcome is unknowable, instructions conflict, a required asset or fact is missing, or the format or reading time is impossible. Ask one focused question covering the blockers. Withhold the affected lock and generation. A missing font preference or mood alone is usually safe to resolve.

## 2. Choose a direction before browsing templates

When the look is open, sketch at least two plausible ways to tell this particular story. Change the physical action, framing or reading order **and** how sound tells it. A recolor of one layout counts once. If the action is fixed, vary only open choices. If the client already directed the piece, respect it. Choose the route that best communicates the payoff on mute, reads at delivery size and fits the evidence and constraints. Give the user the winning prompt and a short reason. Show alternatives only when useful or requested.

**Check the first idea.** Identify the most predictable image and sound for this category. For an open brief, try a second route from a different point of view, moment in the process or audience need. It must still work if you remove the first route’s signature motif. Test the actual words against both. Avoid using an object as punctuation, a centered title reveal or a single terminal hit by habit. Keep the obvious idea if it serves a specific requirement best.

**Swap test.** Imagine replacing just the name with an unrelated client. If the same silhouette, layout, type, colors and cue sequence still work, find a more specific organizing detail. When recent work is available in the project, compare the opening silhouette, camera angle, letterforms, palette roles and sequence of sounds. For unrelated briefs sharing the same treatment, revisit the choices the client left open. Preserve intentional series or brand continuity. Avoid random novelty and assumptions about taste based on age, gender, origin or industry.

| Decision | Evidence to use | Check before moving on |
| --- | --- | --- |
| Shape and movement | An actual fold, joint, stroke, interaction, source comparison or spoken stress | Name the landmark that survives the fastest midpoint. Leave space for the final read. |
| Typography | Brand or native UI first. Otherwise test an actual word at final size. Choose a face for a property such as open counters, width, numerals, texture or joining behavior. | Give each family a job. One family, custom lettering and a type-free treatment are valid. Verify licensed files, weights, glyphs, direction, shaping and fit after loading. Never split joined scripts into individual letters. |
| Color | Sample supplied artwork or a real material or light source. For invented artwork, label the palette a proposal. Assign ink, field and a distinct function for the accent. | Color alone cannot carry meaning. Add a change in shape, position or label. For monochrome, reuse an existing tone as accent. Aim for at least 4.5:1 for ordinary text and 3:1 for genuinely large text. Check moving backings, compression and a phone-size grayscale frame. Preserve fixed brand hues by changing text backing or placement. |
| Sound | Name the visible cause, material, force and listening distance. Choose one event worth hearing and decide which movements stay silent. | State the sync point, envelope, level against the lead and space after it. Remove the cue if the action reads just as well without it and the sound adds no information. |

## 3. Spot sound before synthesizing

Decide the sonic idea alongside the sketch. After picture lock place attacks on contacts, a travel peak on maximum speed or a pickup ending on the reveal. Retiming the movement must retime the cue. Prefer recorded, cleared Foley when specificity matters. A short dry texture suggests proximity, a longer decay suggests space. Let force change intensity and size change resonance. Vary a repeating action within one sound family. Leave the reading beat clear.

- Silence, GIF-only delivery, music-only or effects excluded → `off`. No music alone still allows effects. For multiple outputs give each version its own plan.
- Narration or vocals → `off` unless effects are explicitly requested. If requested, choose sparse `accents` in gaps. For a music bed, use `accents` or `off`. Keep the lead intelligible. Never assume an unknown track is instrumental.
- Effects alone → `tactile` where purposeful. On a motion key, `sound: "silent"` skips it. `paper`, `wood` and `water` model a crease, damped strike and droplet. On directed boards each chosen contact plays alone. Set `foley` to shape it. It takes a linear `gain` (0–1.5), optional `pitchHz`, `durationSec` and an integer `seed` to keep a material take when reordering keys. In `accents`, explicit Foley, material contacts, chimes and impacts play. Other presets stay quiet. Only undirected boards without explicit Foley use the [legacy arrangements](./premium-morph.md). Check compiled cues for forbidden sounds and density. Never add a swoosh just because the camera moves.

Listen to the effects alone, then in context on small speakers and in mono. Check the visible cause against the transient within one frame. Check the quiet spaces, loop seam and the entire encoded track. A gain value cannot certify the mix. Report any checks you could not do.

## 4. Carry the decision into the project

State the working prompt and assumptions before scaffolding. Verify references in Phase A, then record the chosen direction in the storyboard. Put the actual tokens in the project and carry the technical locks across. Use the same decisions in a Canvas project without Node. A change of direction requires reviewing downstream frames and cues.

**Example.** “nice little intro for our chess club. end on ‘Your move’. no music.” Assume a 6s square invitation and original geometry. A broad view of an entire match would bury the invitation. A close view lets the viewer anticipate the next move.

```json
{
  "direction": {
    "prompt": "Invite a newcomer to play. Track one knight through an L-shaped move. Its vacant square opens into ‘Your move’. Hold the line for the last two seconds of a six-second square MP4. No music.",
    "visual": "Use the board grid as the typesetting grid. A fixed-width face holds each letter over a file. The pale maple field and walnut ink come from the pieces. A green corner marks the destination.",
    "typography": {"family": "JetBrains Mono Variable", "weight": 650, "trackingEm": 0.01},
    "sound": "One short wooden knock when the knight touches down. Leave the lift and last two seconds quiet."
  },
  "palette": {"core": ["#302118", "#F4D8A2"], "accent": "#23634A"}
}
```

This is a fragment. The landing key could carry `"sound": "wood", "foley": {"gain": 0.36, "pitchHz": 240, "durationSec": 0.14}`. Fit the actual copy to the approved geometry. In `PremiumStage`, `label` on a key prints a single line, and `renderFace` supplies bespoke artwork. A directed board uses `core[0]` as ink and `core[1]` as field. Replace demo states, fills, geometry, copy and audio. Set `typography` to `null` for no type. Import the chosen font CSS or licensed files before rendering. Confirm glyph coverage visually even when loading succeeds.

**Stop and revise** if the proposed prompt changes a quote, silently fills in a fact, relies on a starter's brand, keeps a generic sound stack, or leaves the final message unreadable on mute. When the client asks for speed, give a shorter handoff and keep these checks.

Run `open-mograph validate-storyboard storyboard.json --require-direction` for new work or set `requireDirection: true` on MCP `validate_storyboard`. Fix missing decisions, carry over `brief.excludeSfx` and reconcile `brief.sfx` with `motion.sound`. Inspect contrast warnings against actual frames. A valid structure cannot assess originality or grant approval. Continue with both existing review gates.

If a prior project is relevant, append `--compare-with previous.json` or supply its storyboard as MCP `compareWith`. A warning means at least two choices match across the primary typeface, ordered palette, scene actions and sequence of contact types. Review the work side by side. These are exact matches, so a paraphrase or hue shift can escape detection. A shared identity is a good reason to reuse choices. This check reads only the boards you provide and never changes either.
