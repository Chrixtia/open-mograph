import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkRoadmapUpdate} from './roadmap-check.mjs';

test('roadmap completion gate requires a change made on the PR, not inherited progress', t => {
  const dir = mkdtempSync(join(tmpdir(), 'om-roadmap-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const git = (...args) => execFileSync('git', args, {cwd: dir, encoding: 'utf8', stdio: ['ignore','pipe','pipe']}).trim();
  git('init', '-b', 'main');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'Test');
  writeFileSync(join(dir, 'ROADMAP.md'), '- [ ] FND-01\n');
  git('add', '.'); git('commit', '-m', 'base');
  const base = git('rev-parse', 'HEAD');
  git('switch', '-c', 'feature');
  writeFileSync(join(dir, 'feature.txt'), 'change');
  git('add', '.'); git('commit', '-m', 'feature');
  assert.equal(checkRoadmapUpdate(base, git('rev-parse','HEAD'), dir), false);
  // Base branch changed roadmap independently; the feature still has not.
  git('switch', 'main');
  writeFileSync(join(dir, 'ROADMAP.md'), '- [x] FND-01\n');
  git('add', '.'); git('commit', '-m', 'base progress');
  const newBase = git('rev-parse','HEAD');
  git('switch', 'feature');
  assert.equal(checkRoadmapUpdate(newBase, git('rev-parse','HEAD'), dir), false);
  writeFileSync(join(dir, 'ROADMAP.md'), '- [ ] FND-01\n- [x] Feature\n');
  git('add', '.'); git('commit', '-m', 'progress');
  assert.equal(checkRoadmapUpdate(newBase, git('rev-parse','HEAD'), dir), true);
  git('rm','ROADMAP.md'); git('commit','-m','remove');
  assert.equal(checkRoadmapUpdate(newBase, git('rev-parse','HEAD'), dir), false);
  assert.throws(() => checkRoadmapUpdate('--all', base, dir), /SHAs/);
});
