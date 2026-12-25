import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, posix, resolve} from 'node:path';
import {test} from 'node:test';
import {buildAdapters} from '../../packages/cli/dist/adapters.js';
import {packageFiles} from '../../packages/prepare-package.mjs';
import files from '../../packages/skill-files.json' with {type: 'json'};

const root = resolve(import.meta.dirname, '../..');
const {engineKit, ...groups} = files;
const core = [
  ...Object.values(groups).flat(),
  ...[...engineKit, 'transitions.ts'].map(name => 'scripts/kit/' + name),
];
const skillPaths = [
  ...core.map(name => 'skills/open-mograph/' + name),
  ...['dataviz', 'production-team', 'repo-launch', 'shorts', 'web-canvas']
    .map(name => 'skills/open-mograph-' + name + '/SKILL.md'),
];
function gitFiles(...options) {
  return execFileSync('git', ['ls-files', '-z', ...options], {cwd: root, encoding: 'utf8'})
    .split('\0').filter(file => file && lstatSync(join(root, file), {throwIfNoEntry: false}));
}

function exact(actual, expected) {
  assert.deepEqual([...actual].sort(), [...expected].sort());
}

function checkTracked(paths, ignored = []) {
  exact(paths, skillPaths);
  for (const file of ignored) {
    assert.match(file, /^assets\/(samples\/(01-pixel-art|02-3d|03-glassmorphism|04-ios)|showcase\/(fan|gain|pass|shift|wave))\.gif$/);
  }
}

test('Git skills ship the approved files and resolve local links after installation', () => {
  checkTracked(gitFiles('--cached', '--others', '--exclude-standard', '--', 'skills'),
    gitFiles('--cached', '--ignored', '--exclude-from=.gitignore'));
  const read = file => readFileSync(join(root, file), 'utf8');
  assert.equal(read('skills/open-mograph/LICENSE'), read('LICENSE'));
  for (const path of skillPaths) {
    assert.ok(lstatSync(join(root, path)).isFile(), path);
    if (!path.endsWith('.md')) continue;
    for (const [, target] of read(path).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      if (/^https?:/.test(target)) continue;
      const dest = posix.join(posix.dirname(path), target);
      assert.ok(skillPaths.includes(dest), path + ' → ' + target);
      if (path.startsWith('skills/open-mograph/')) assert.ok(dest.startsWith('skills/open-mograph/'), 'Archive depends on a companion: ' + target);
    }
  }
});

test('unlisted scripts, orphaned references, raw media and missing required files fail inventory', () => {
  for (const file of ['scripts/extra.py', 'scripts/test_aep.py', 'references/notes.md']) {
    assert.throws(() => checkTracked([...skillPaths, 'skills/open-mograph/' + file]), assert.AssertionError);
  }
  for (const file of ['LICENSE', 'scripts/aep_preset_codec.py']) {
    assert.throws(() => checkTracked(skillPaths.filter(name => name !== 'skills/open-mograph/' + file)), assert.AssertionError);
  }
  assert.throws(() => checkTracked(skillPaths, ['research/video.MP4']), /video.MP4/);
});

test('actual archive includes both bundles and excludes private local files from prompts and installs', t => {
  const dir = mkdtempSync(join(tmpdir(), 'om-distribution-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  for (const file of ['LICENSE', 'skills/open-mograph', 'packages/skill-files.json', 'packages/engine/src',
    'packages/cli/dist/open-mograph.mjs', 'dist/open-mograph-html.min.js', 'assets/vfx',
    'packages/html-runtime/examples/screen-key.html']) {
    cpSync(join(root, file), join(dir, file), {recursive: true});
  }
  for (const file of ['scripts/test.py', 'references/private.md', 'references/notes.json']) {
    writeFileSync(join(dir, 'skills/open-mograph', file), 'EXCLUDED_LOCAL_FILE');
  }
  buildAdapters({repoRoot: dir});
  assert.doesNotMatch(readFileSync(join(dir, 'llms-full.txt'), 'utf8'), /EXCLUDED_LOCAL_FILE/);
  const listing = execFileSync(process.platform === 'win32' ? 'python' : 'python3',
    ['-c', 'import zipfile; print(*zipfile.ZipFile("dist/open-mograph.skill").namelist(), sep="\\n")'],
    {cwd: dir, encoding: 'utf8'});
  exact(listing.trim().split(/\r?\n/), [...core, 'scripts/open-mograph.mjs', 'scripts/open-mograph-html.min.js']
    .map(file => 'open-mograph/' + file));
  rmSync(join(dir, 'skills/open-mograph/scripts/aep_preset_codec.py'));
  assert.throws(() => buildAdapters({repoRoot: dir}), /aep_preset_codec/);
});

test('npm tarball lists match the approved source outputs, resources and licenses', () => {
  const names = ['cli', 'engine', 'html-runtime', 'mcp'];
  const args = ['pack', '--dry-run', '--json', ...names.map(name => '--workspace=packages/' + name)];
  const [command, ...prefix] = process.env.npm_execpath ? [process.execPath, process.env.npm_execpath] : ['npm'];
  const output = execFileSync(command, [...prefix, ...args], {cwd: root, encoding: 'utf8'});
  const packed = JSON.parse(output);
  exact(packed.map(item => item.name), names.map(name => '@open-mograph/' + name));
  for (const item of packed) {
    const dir = join(root, 'packages', item.name.split('/')[1]);
    const expected = ['README.md', 'package.json', ...packageFiles(dir).map(file => 'dist/' + file)];
    if (item.name === '@open-mograph/engine') expected.push('src/composition.schema.json', 'src/storyboard.schema.json');
    exact(item.files.map(file => file.path), expected);
    assert.deepEqual(readFileSync(join(dir, 'dist/LICENSE')), readFileSync(join(root, 'LICENSE')));
  }
});
