import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';

const base = fileURLToPath(new URL('../../skills/', import.meta.url));
const skills = readdirSync(base, {withFileTypes: true}).filter(d => d.isDirectory()).map(d => d.name);
const read = name => readFileSync(join(base, name, 'SKILL.md'), 'utf8');

test('skill names, local links and handoffs resolve after installing the package', () => {
  for (const name of skills) {
    assert.match(name, /^[a-z]+$/);
    const doc = read(name);
    assert.ok(doc.startsWith(`---\nname: ${name}\ndescription: `), name);
    for (const [, link] of doc.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      if (/^https?:/.test(link)) continue;
      const file = resolve(base, name, link);
      assert.ok(file.startsWith(base) && existsSync(file), name + ': ' + link);
    }
    assert.match(doc, /## Handoff\n/);
  }
});

test('all specialists are reachable and have a path to verification', () => {
  const graph = new Map(skills.map(name => [name,
    [...read(name).split('## Handoff').at(-1).matchAll(/\]\(\.\.\/([a-z]+)\/SKILL\.md\)/g)].map(m => m[1])
  ]));
  function reachable(start) {
    const visited = new Set([start]);
    for (const node of visited) for (const next of graph.get(node)) visited.add(next);
    return visited;
  }
  const fromEntries = new Set([...reachable('brief'), ...reachable('inspect')]);
  for (const name of skills) {
    assert.ok(fromEntries.has(name), name);
    assert.ok(reachable(name).has('verify'), name);
  }
});
