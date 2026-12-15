// Auto-generated xAI Grok Build workflow for open-mograph
export const name = 'open-mograph';
export const description = 'Create, validate, render, and QA benchmark studio-grade AE motion graphics with open-mograph.';
export const steps = [
  '1. Validate or scaffold project via npx open-mograph init <dir> --template <type> or validate-storyboard storyboard.json.',
  '2. Verify 3D viewport lyric/headline bounds using verifyViewportVisibility() across early and late timestamps.',
  '3. Generate stereo procedural foley via npx open-mograph sfx cues.json out/sfx.wav.',
  '4. Render preflight stills via npx open-mograph preflight src/index.ts MainComp storyboard.json and inspect grid.',
  '5. Render chunked H.264 MP4 via npx open-mograph render src/index.ts MainComp out/final.mp4 --gl=auto --chunks=auto.',
  '6. Run strict benchmark gate via npx open-mograph benchmark out/final.mp4 --strict (Score >= 80/100).',
];
