import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {build} from 'esbuild';

const pkgRoot = path.resolve(import.meta.dirname, '..');
const repoRoot = path.resolve(pkgRoot, '../..');
const entry = path.join(pkgRoot, 'src', 'runtime.ts');
const pkgDistMin = path.join(pkgRoot, 'dist', 'open-mograph-html.min.js');
const rootDistMin = path.join(repoRoot, 'dist', 'open-mograph-html.min.js');

fs.mkdirSync(path.dirname(rootDistMin), {recursive: true});

await build({
  entryPoints: [entry],
  bundle: true,
  minify: true,
  format: 'iife',
  globalName: 'OpenMograph',
  target: ['es2020'],
  outfile: pkgDistMin,
});

fs.copyFileSync(pkgDistMin, rootDistMin);
const raw = fs.readFileSync(rootDistMin);
const gz = zlib.gzipSync(raw);
console.log(
  `Bundled open-mograph-html.min.js: ${raw.byteLength} bytes (${gz.byteLength} bytes gzipped)`
);
