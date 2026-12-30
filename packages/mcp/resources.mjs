// npm ships dist/ only. Preserve the relative paths used by the skill and the server.
import {chmodSync, cpSync, readdirSync} from 'node:fs';

chmodSync('dist/server.js', 0o755);
// Include only the guides served by the MCP resources. Private reference
// downloads and other files from the author's workspace stay out of npm.
const guides = 'skills/reference/references';
for (const item of [
  ...readdirSync('../../skills').filter(name => /^[a-z]+$/.test(name)).map(name => `skills/${name}/SKILL.md`),
  'skills/reference/assets/vfx-studies.jpg',
  ...['handoff', 'intent', 'creative-direction', 'designer-workflow', 'capability-matrix', 'composition-schema', 'composition-versioning', 'frame-qa', 'keyframe-graph', 'keyframe-edit', 'transform-hierarchy', 'layer-management', 'motion-path', 'time-coordinate-contract', 'renderer-contract', 'vfx-cgi', 'threejs-3d-pipeline'].map(name => `${guides}/${name}.md`),
  ...readdirSync('../../' + guides + '/styles')
    .filter(name => /^\d\d-[a-z0-9-]+\.md$/.test(name))
    .map(name => `${guides}/styles/${name}`),
  'skills/reference/scripts/screen-key.html',
  'skills/reference/scripts/inspect-shot.jsx',
  'skills/reference/scripts/light-map.mjs',
  'skills/reference/scripts/studio-lights.json',
  'skills/reference/scripts/kit/vfx.ts',
  'skills/reference/scripts/kit/three/ThreeStage.tsx',
  'packages/engine/src/storyboard.schema.json',
  'packages/engine/src/composition.schema.json',
  'skills/reference/references/composition-example.json',
  'skills/reference/references/renderer-example.json',
  'skills/reference/references/keyframe-graph-example.json',
  'skills/reference/references/keyframe-edit-example.json',
  'skills/reference/references/transform-hierarchy-example.json',
  'skills/reference/references/layer-management-example.json',
  'skills/reference/references/qa-golden.json',
  'skills/reference/references/qa-tolerances.json',
]) {
  cpSync('../../' + item, 'dist/resources/' + item);
}
