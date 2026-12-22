import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = path => readFileSync(resolve(root, path), 'utf8');
const base = 'skills/open-mograph/references/';
const matrix = read(base + 'capability-matrix.md');
const workflow = read(base + 'designer-workflow.md');
const roadmap = read('ROADMAP.md');

test('capability matrix has a status per backend and evidence for every row', () => {
  const rows = matrix.split('\n').filter(line => /^\| (?!Capability|---)/.test(line));
  assert.ok(rows.length >= 20);
  for (const row of rows) {
    const cells = row.split('|').slice(1, -1).map(s => s.trim());
    assert.equal(cells.length, 7, row);
    for (const status of cells.slice(1, 6)) assert.match(status, /^[SPHNR]$/, row);
    assert.ok(cells[6], row);
  }
});

test('designer and capability guides have resolvable local links', () => {
  for (const file of [base + 'designer-workflow.md', base + 'capability-matrix.md', 'CONTRIBUTING.md']) {
    for (const match of read(file).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      const target = match[1];
      if (/^https?:/.test(target)) continue;
      assert.ok(existsSync(resolve(root, dirname(file), target)), file + ': ' + target);
    }
  }
});

test('workflow separates maintenance and existing edits from creative production gates', () => {
  assert.match(workflow, /Read-only inspection/);
  assert.match(workflow, /Targeted, non-destructive edit/);
  assert.match(workflow, /requires-after-effects/);
  assert.match(workflow, /no creative approval gates/);
  assert.match(workflow, /do not require inventing a new storyboard/);
  assert.match(workflow, /actual desktop preview\/render/);
  assert.match(roadmap, /- \[x\] \*\*FND-01 Capability audit/);
  assert.match(roadmap, /- \[x\] \*\*FND-02 Unified composition schema/);
  assert.match(roadmap, /MANDATORY — update ROADMAP.md before finishing every repository development task/);
  assert.match(roadmap, /- \[x\] \*\*FND-03 Time and coordinate contract/);
  assert.match(roadmap, /- \[ \] \*\*FND-04 Renderer contract/);
  for (const dir of readdirSync(resolve(root, 'skills'))) {
    const skill = 'skills/' + dir + '/SKILL.md';
    if (existsSync(resolve(root, skill))) assert.match(read(skill), /designer-workflow\.md.*capability-matrix\.md/, skill);
  }
});
