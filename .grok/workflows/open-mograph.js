// Auto-generated xAI Grok Build workflow for open-mograph
export const name = 'open-mograph';
export const description = 'Create, validate, render, and QA benchmark studio-grade AE motion graphics with open-mograph.';
export const steps = [
  '0. Read skills/open-mograph/references/intent.md. Resolve output constraints and retrieve relevant notes from the second-brain index.',
  '1. Validate or scaffold project via npx open-mograph init <dir> --template <type> or validate-storyboard storyboard.json.',
  '2. Verify 3D viewport lyric/headline bounds using verifyViewportVisibility() across early and late timestamps.',
  '3. Gate 1: render 4-8 key stills (preflight) vs reference board; no render until approved.',
  '4. Read skills/open-mograph/references/motion-direction.md. Set the path and speed for each action. Use anchored accents only where cued.',
  '5. Gate 2: half-scale full-fps draft, full-watch with notes, max 3 rounds.',
  '6. Render final once (--gl=auto --chunks=auto); truthful QA by motion-budget profile + full watch (metrics fail, never pass alone).',
];
