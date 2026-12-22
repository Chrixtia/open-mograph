import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

/** PR must change ROADMAP.md relative to its own merge base, not merely inherit a change. */
export function checkRoadmapUpdate(base, head, cwd = process.cwd()) {
  if (![base, head].every(sha => typeof sha === 'string' && /^[0-9a-f]{40}([0-9a-f]{24})?$/.test(sha)))
    throw new Error('Expected base and head commit SHAs');
  const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', base + '...' + head, '--', 'ROADMAP.md'],
    {cwd, encoding: 'utf8'}).trim();
  return changed.split(/\r?\n/).includes('ROADMAP.md');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!checkRoadmapUpdate(process.argv[2], process.argv[3])) {
      console.error('Update ROADMAP.md with verified completion or partial progress before finishing this PR.');
      process.exitCode = 1;
    } else console.log('ROADMAP.md progress update found.');
  } catch (error) {
    console.error(String(error));
    process.exitCode = 1;
  }
}
