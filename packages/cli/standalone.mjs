// Package the local CLI with each editable starter, independent of global npm installs.
import {build} from 'esbuild';
import {cpSync} from 'node:fs';
import files from '../skill-files.json' with {type: 'json'};
await build({
  entryPoints: ['dist/cli.js'],
  outfile: 'dist/open-mograph.mjs',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
});
for (const file of files.engineKit) cpSync('../engine/src/' + file, 'dist/kit/' + file);
