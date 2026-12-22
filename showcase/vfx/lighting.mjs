// Static lighting examples for Iris at frame 56. Coordinates use the glTF
// convention (X, Y, Z) = Blender (X, Z, -Y). The GLB has no embedded lights.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {lightMap} from '../../skills/open-mograph/scripts/light-map.mjs';

const out = process.argv[2];
if (!out) throw Error('Pass the render model directory.');
mkdirSync(out,{recursive:true});
const rig = JSON.parse(readFileSync(new URL('../../skills/open-mograph/scripts/studio-lights.json',import.meta.url)));
const key = rig.lights.find(l => l.name === 'Warm key');
for (const [name, lights] of [
  ['key-small',[{...key,size:key.size.map(x => x/10)}]],
  ['key-broad',[key]],
  ['studio',rig.lights],
]) {
  const data = lightMap({...rig,lights});
  const path = join(out,name+'.hdr');
  writeFileSync(path,data);
  console.log(path, data.length);
}
