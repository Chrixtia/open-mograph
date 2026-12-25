import {copyFileSync, readdirSync} from 'node:fs';
import {basename, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {resources} from './mcp/resource-files.mjs';
import files from './skill-files.json' with {type: 'json'};

function inventory(root) {
  return readdirSync(root, {recursive: true, withFileTypes: true})
    .filter(file => !file.isDirectory())
    .map(file => {
      if (!file.isFile()) throw Error('Unexpected link or special file in ' + root + '/' + file.name);
      return relative(root, resolve(file.parentPath, file.name)).replaceAll('\\', '/');
    });
}

export function packageFiles(directory) {
  const pkg = basename(directory);
  const expected = ['LICENSE'];
  for (const source of inventory(resolve(directory, 'src'))) {
    if (!/\.tsx?$/.test(source)) continue;
    const module = source.replace(/\.tsx?$/, '');
    expected.push(module + '.js', module + '.d.ts', module + '.js.map');
    if (pkg === 'engine') expected.push(module + '.d.ts.map');
  }
  if (pkg === 'engine') expected.push('composition.schema.json', 'storyboard.schema.json');
  if (pkg === 'cli') expected.push('open-mograph.mjs', ...files.engineKit.map(file => 'kit/' + file));
  if (pkg === 'html-runtime') expected.push('open-mograph-html.min.js');
  if (pkg === 'mcp') expected.push(...resources.map(file => 'resources/' + file));
  return expected;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const expected = new Set(packageFiles(process.cwd()));
  for (const file of inventory('dist')) {
    if (!expected.delete(file)) throw Error('Unexpected package file: dist/' + file);
  }
  expected.delete('LICENSE');
  if (expected.size) throw Error('Missing package outputs: ' + [...expected].join(', '));
  copyFileSync('../../LICENSE', 'dist/LICENSE');
}
