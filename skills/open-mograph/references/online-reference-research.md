# Online Reference Research — Mandatory for Every Video Request

Never author a video from memory of what things look like. For **every** video
request — UI edit, lyric edit, product launch, dataviz, collage, any blueprint —
search online first for the references the video needs, then build against what
you found. Memory of an app's layout, a logo's shape, or a product's proportions
is stale the moment the real thing updates; a searched reference is ground truth.

## Step 0 — Reference pass (before storyboard, before code)

Run this pass at the start of Phase A, before scaffolding scenes:

1. **List what the video needs to depict.** Per act/scene, enumerate every
   real-world thing that will appear on screen:
   - App/platform UIs and screens (exact screen states: feed, player, composer,
     profile, settings, notifications, streaks, story tray, …)
   - Icons, glyphs, reaction sets, emoji/sticker styles
   - Images: product shots, album art, photos, textures, environments
   - Typography: brand fonts, weights, casing, label copy conventions
   - Color: brand hex tokens, gradients, dark/light mode palettes
   - Motion references: how the real UI animates (tap feedback, sheet physics,
     like bursts, progress fills) and AE/edit references for the requested style
2. **Search online for each item.** Use web search and image search (Google or
   the agent's equivalent). Prefer, in order: the product's own site/help/press
   kit, app-store screenshots, design-system docs, then reputable screenshots
   and recordings. Check dates — use the **current** version of the UI, not a
   years-old screenshot, and note the version/date you verified.
3. **Capture a reference board in the project (scaffold-enforced).** Scaffold
   creates `references/` + `references/SOURCES.md` + `references/tokens.json`.
   `SOURCES.md` lists per item: stable **ref id** (e.g. `ref:ig-feed-2026-12`),
   what it is, source URL, version/date accessed, licence basis. Extracted
   tokens (hex, proportions, radii, icon shapes, type scale) go in
   `tokens.json`, which the composition **imports** — tokens are never
   retyped from memory mid-build. Storyboard scenes cite ids in `refs[]`;
   **validation fails on an unknown ref id**, and a scene with no ref entry
   is not ready to build.
4. **Extract, don't eyeball; dissect video references.** Pull concrete values
   into `tokens.json`. Video/motion references go through `dissect`
   (transition timing/durations, act segmentation, camera inventory, reveal
   cadence), not screenshots alone — record findings against the ref id.
5. **Verify stills against the board (Gate 1).** Compare the 4–8 Gate 1 stills
   side-by-side with their cited refs: layout, colors, icon shapes, label
   copy, and imported tokens must match, allowing only deliberate,
   documented stylisation. No stills pass, no render.

When source code is available, trace the relevant scene and named tracks before borrowing a technique. Use the [repository studies and proof frames](./finished-video-starters.md#study-code-that-produces-the-shot) to turn a style observation into a testable shot choice.

## Rules

- **No reference, no scene.** If an act depicts a real app, product, place, or
  object and no online reference was found, say so explicitly and either pick a
  depictable alternative or mark the act as invented/generic — never present a
  from-memory reconstruction as the real thing.
- **Search even when you "know" it.** Familiar apps change constantly (icon
  redesigns, renamed tabs, new gradients). The search is the verification.
- **Reference ≠ asset theft.** References ground layout, color, and motion.
  Recreate icons/UI as crisp vectors; only embed actual images/logos when they
  are licensed, press-kit supplied, or provided by the user. Note the licence
  basis in `SOURCES.md` for anything embedded.
- **User-provided references count.** Files the user supplies (Drive folders,
  uploads, links) satisfy the pass for what they cover; search online for
  everything they don't cover.
- **Offline fallback.** If search is unavailable, state that plainly, build
  generic/stylised UI instead of fake-authentic UI, and flag every unverified
  element in the delivery report.
- **Keep it fast.** Batch searches per act, reuse one board across acts of the
  same app, and timebox: the pass exists to prevent wrong-looking video, not to
  become the project. A typical edit needs one board, built once, cited often.

## Per-act checklist (copy into storyboard notes)

- [ ] Real-world items in this act listed
- [ ] Each item searched online; current version confirmed with date
- [ ] Reference saved in `references/` + ref-id entry in `references/SOURCES.md`; storyboard `refs[]` cites it
- [ ] Tokens in `references/tokens.json` and imported (hex, proportions, radii, icon shapes, copy)
- [ ] Light+dark pair + state coverage captured; negative reference noted
- [ ] Video refs dissected (transitions, acts, camera), not screenshot-only
- [ ] Embedded assets licensed/user-provided, basis noted
- [ ] Gate 1 stills compared against reference board + negative refs

## Enforcement mechanics & quality bar

- **Ref ids are the contract:** every storyboard scene depicting something real
  carries `refs[]`; unknown/missing id = validation failure. Renaming a ref
  means updating SOURCES.md, tokens.json, and storyboard together.
- **Current version + date** on every entry; stale screenshots of a redesigned
  UI are a failed reference, however pretty.
- **Light+dark pair** for every app surface used in either mode; **state
  coverage** for every state shown (empty/loading/active/error, pressed/
  selected) — do not invent unreferenced states.
- **Negative references:** save 1–3 examples of what this video must *not* look
  like (boxed-card mockups, generic dashboard, wrong-era UI) with one line each
  on why; Gate 1 stills are checked against them too.
- **Tokens imported, not retyped:** if a hex/radius/type value is in the
  composition, it traces to `tokens.json` or a documented deliberate deviation.
