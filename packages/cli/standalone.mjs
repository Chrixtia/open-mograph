// Package the local CLI with each editable starter, independent of global npm installs.
import {build} from 'esbuild';
import {cpSync} from 'node:fs';
await build({
  entryPoints: ['dist/cli.js'],
  outfile: 'dist/open-mograph.mjs',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
});
cpSync('../engine/src', 'dist/kit', {recursive: true});
