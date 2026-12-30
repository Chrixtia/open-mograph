# Production Team — One Shape, Every Studio

A motion piece ships like a studio job, not a prompt. Eight roles own eight
different verdicts. One agent may wear every hat, but never two hats in the
same breath: each gate is judged from a named role, with evidence, before the
next phase spends render time.

The storyboard carries the contract in its optional `production` block
(`version: 1`). `validate-storyboard` enforces it: exactly the eight roles
once, one assignment per scene, gates approved in order with evidence,
relative deliverables with at least one `.mp4`, and a silent audio plan with
no cues. Boards without the block validate exactly as before.

Before assigning scenes, the producer resolves the request, the director compares concepts and the sound designer selects audible events and intentional gaps. Record the [chosen direction](./creative-direction.md) before the first still. Recheck the prompt against the original constraints at every handoff.

## The eight roles

| Role | Owns | Inputs | Outputs | Hands off to |
| --- | --- | --- | --- | --- |
| `producer` | Objective, audience, message, schedule, deliverables, ship/no-ship | Brief, constraints, deadline | `production` block, gate calendar, final verdict | Director at brief lock; everyone at ship |
| `director` | Story, staging, hero continuity, taste | Objective, references | Scene intent, hero/mechanic per act, Gate 1 verdict | Storyboard artist, motion designer |
| `storyboard-artist` | Board accuracy: scenes, timing, bridges, exceptions | Director intent, references | `storyboard.json` that validates | Motion designer, 3D artist, sound designer |
| `motion-designer` | 2D animation, typography, morphs, curves | Approved stills, board | Remotion scenes, transition midpoints | Editor |
| `3d-artist` | Three.js scenes, lighting, materials, camera | Approved stills, board | Real 3D acts (`@remotion/three` / `ThreeStage`) | Editor |
| `sound-designer` | Music plan, SFX cues, mix, loudness | Picture lock frames, audio mode | Music, `sfx-cues.json`, mastered mix at −14±1 LUFS, TP ≤ −1 dBTP | Editor, QA |
| `editor` | Assembly, pacing, render, mux, deliverable files | Picture, sound, board | Draft, final render once, deliverables on disk | QA, producer |
| `qa` | Truth: metrics, full watch, defect list | Draft/final file, board, cues | QA report, pass/fail with timestamps | Producer (ship verdict), owners (fixes) |

Rules that keep the team honest:

- Every scene has one `lead` role in `production.assignments`; `support`
  lists helpers and never repeats the lead.
- The person who made a thing does not approve it. Director approves
  stills, QA approves the file, producer approves shipping. Three separate
  verdicts, recorded separately.
- A verdict without evidence is an opinion. Approved gates name the stills
  grid, draft file, or QA report that earned approval.
- Fixes go back to the owning role. QA reports defects; QA does not quietly
  patch picture or sound and then pass its own patch.

## Gates

Gates approve in one order only. The validator rejects out-of-order approval.

1. **`gate-1-stills`** — 4–8 key stills at final framing (hero, transition
   midpoint, settle, ending) against the reference board. Director verdict.
   No motion code or render before this passes; animating an unapproved
   look is the most expensive mistake in the pipeline.
2. **`gate-2-draft`** — half-scale, full-fps draft watched in full, with
   timestamped notes. Editor assembles, sound designer lays the anchored
   cue plan, director judges story and pacing. Maximum three rounds; a
   third failure stops the job for a producer decision.
3. **`final-qa`** — final rendered once at locked canvas/fps, mastered
   audio muxed, `qa`/`benchmark` run, and a full watch with and without
   sound. QA verdict first, then the producer ship verdict. Metrics can
   fail a video; they never pass one alone.

Gate states are `pending`, `approved`, or `changes-requested`. Approval is
a prefix: `final-qa` cannot be approved while `gate-2-draft` is pending.

## Single-agent hat protocol

Most open-mograph runs are one agent. Wear the hats in sequence and say so:

1. **Announce the hat.** Start each phase by naming the role and its one
   question. Producer: "Is the objective locked?" Director: "Does the
   still earn the next 1.6 seconds?" QA: "What does the file actually do?"
2. **Write the artifact before judging it.** Board, stills, draft, and QA
   report are files. A hat change means reading the previous hat's file
   cold, not remembering intentions.
3. **Judge against the contract, not the effort.** Compare stills to the
   reference board, draft to the storyboard, final to the deliverables
   list. Effort spent is not evidence.
4. **Record the verdict in the board.** Update `production.gates` with
   status, evidence path, and `approvedBy` role before moving on. Re-run
   `validate-storyboard` after every gate change.
5. **Batch fixes by owner.** Collect all notes from a gate, fix them under
   the owning hats, then re-judge only the touched beats.

With real subagents, give each role its own brief, the board, and its
inputs from the table above. The producer integrates; roles do not edit
each other's artifacts without a handoff note.

## Flagship workflow

The reference production is `ONE SHAPE. EVERY STUDIO.`
(`showcase/src/flagship/`): a 14s, 1920×1080, 60fps film where one vermilion
play-aperture is directed, split into nine studio plates, edited on an
After Effects-style timeline, set as kinetic type, rebuilt in real Three.js,
scored, and merged back into the wordmark.

Run any flagship-class piece the same way:

1. Producer locks objective/audience/message and the deliverables list.
2. Director picks one hero shape that survives every transformation.
3. Storyboard artist boards every act with lead/support assignments and
   anchored audio cues; the board validates before code.
4. Gate 1 stills prove composition and type at final framing.
5. Motion designer and 3D artist build their acts against the same hero
   geometry; editor assembles; sound designer anchors cues to cut frames.
6. Gate 2 draft is watched in full; notes are batched by owner.
7. Final renders once, audio masters to −14 LUFS, QA audits the file, and
   producer ships only on QA pass plus full watch.

## Audio and deliverables

- `production.audio.mode` is one of `silent`, `music`, `music+sfx`,
  `sfx-only`, `voice+music`. Silent means silent: no scene `audioCues`, no
  music or cue paths. Use `music+sfx` for effects under an instrumental lead.
  Under `voice+music`, only an explicit request for effects permits
  `brief.sfx: "accents"`. Keep `motion.sound` at `accents` or `off` in that case.
- Music is the master. SFX are anchored accents on cut frames, ducked
  under the lead, density-capped. A silent AAC track is a failed mix, not
  a pass: QA loudness fails it.
- Deliverable paths are relative to the project. Absolute paths, URLs, and
  `..` escapes fail validation. At least one deliverable is the `.mp4`
  master; GIFs, stills, and cue sheets ride along as extra entries.
