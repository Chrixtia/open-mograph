// npm ships dist/ only. Preserve the relative paths used by the skill and the server.
import {chmodSync, cpSync, readdirSync} from 'node:fs';

chmodSync('dist/server.js', 0o755);
// Include only the guides served by the MCP resources. Private reference
// downloads and other files from the author's workspace stay out of npm.
const guides = 'skills/open-mograph/references';
for (const item of [
  'skills/open-mograph/SKILL.md',
  'skills/open-mograph-production-team/SKILL.md',
  'skills/open-mograph/assets/vfx-studies.jpg',
  ...['intent', 'creative-direction', 'finished-video-starters', 'designer-workflow', 'capability-matrix', 'composition-schema', 'composition-versioning', 'frame-qa', 'keyframe-graph', 'keyframe-edit', 'transform-hierarchy', 'layer-management', 'motion-path', 'time-coordinate-contract', 'renderer-contract', 'vfx-cgi', 'threejs-3d-pipeline'].map(name => `${guides}/${name}.md`),
  ...readdirSync('../../' + guides + '/styles')
    .filter(name => /^\d\d-[a-z0-9-]+\.md$/.test(name))
    .map(name => `${guides}/styles/${name}`),
  'skills/open-mograph/scripts/screen-key.html',
  'skills/open-mograph/scripts/inspect-shot.jsx',
  'skills/open-mograph/scripts/light-map.mjs',
  'skills/open-mograph/scripts/studio-lights.json',
  'skills/open-mograph/scripts/kit/vfx.ts',
  'skills/open-mograph/scripts/kit/three/ThreeStage.tsx',
  'skills/open-mograph-web-canvas/SKILL.md',
  'packages/engine/src/storyboard.schema.json',
  'packages/engine/src/composition.schema.json',
  'skills/open-mograph/references/composition-example.json',
  'skills/open-mograph/references/renderer-example.json',
  'skills/open-mograph/references/keyframe-graph-example.json',
  'skills/open-mograph/references/keyframe-edit-example.json',
  'skills/open-mograph/references/transform-hierarchy-example.json',
  'skills/open-mograph/references/layer-management-example.json',
  'skills/open-mograph/references/qa-golden.json',
  'skills/open-mograph/references/qa-tolerances.json',
]) {
  cpSync('../../' + item, 'dist/resources/' + item);
}
