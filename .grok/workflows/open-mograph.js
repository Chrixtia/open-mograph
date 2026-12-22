// Auto-generated xAI Grok Build workflow for open-mograph
export const name = 'open-mograph';
export const description = 'Create, validate, render, and QA benchmark studio-grade AE motion graphics with open-mograph.';
export const steps = [
  'Route by designer-workflow.md and capability-matrix.md first; existing AEP edits and inspections do not require a new storyboard. For repository work follow ROADMAP.md and CONTRIBUTING.md; update ROADMAP.md before finishing.',
  '0. Read skills/open-mograph/references/intent.md and creative-direction.md. Resolve blockers. Preserve constraints and copy. Turn vague language into a working prompt, compare open visual and sound options, then recommend one before choosing a starter. Verify references.',
  'For VFX and CGI read skills/open-mograph/references/vfx-cgi.md first. Match the plate and verify matte, lighting and contact in motion.',
  '1. Scaffold via npx open-mograph init <dir> --template <type>, replace demo assets, record direction and validate new work with validate-storyboard storyboard.json --require-direction.',
  '2. Verify 3D viewport lyric/headline bounds using verifyViewportVisibility() across early and late timestamps.',
  '3. Gate 1: render 4-8 key stills (preflight) vs reference board; no render until approved.',
  '4. Read skills/open-mograph/references/motion-direction.md. Set the path and speed for each action. Use anchored accents only where cued.',
  '5. Gate 2: half-scale full-fps draft, full-watch with notes, max 3 rounds.',
  '6. Render final once (--gl=auto --chunks=auto); truthful QA by motion-budget profile + full watch (metrics fail, never pass alone).',
];
