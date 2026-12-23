import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const validSha = sha => typeof sha === 'string' && /^[0-9a-f]{40}([0-9a-f]{24})?$/.test(sha);
const validateShas = (base, head) => {
  if (![base, head].every(validSha)) throw new Error('Expected base and head commit SHAs');
};

/**
 * The workflow verifies the PR author's identity and head repository before calling
 * this exception. Only dependency manifests and action workflow updates qualify.
 * Application source, generated artifacts, deletions, and empty PRs still require ROADMAP.md.
 */
export function checkDependabotDependencyUpdate(base, head, cwd = process.cwd()) {
  validateShas(base, head);
  const changes = execFileSync('git', ['diff', '--name-status', '--no-renames', '-z', base + '...' + head],
    {cwd, encoding: 'utf8'}).split('\0').filter(Boolean);
  const allowed = /^(?:package(?:-lock)?\.json|packages\/(?:cli|engine|html-runtime|mcp)\/package\.json|showcase\/package\.json|skills\/open-mograph\/scripts\/aep-requirements\.txt|\.github\/workflows\/[^/]+\.ya?ml)$/;
  return changes.length > 0 && changes.length % 2 === 0 &&
    changes.every((part, i) => i % 2 === 0 ? part === 'M' || part === 'A' : allowed.test(part));
}

/** PR must change ROADMAP.md relative to its own merge base, not merely inherit a change. */
export function checkRoadmapUpdate(base, head, cwd = process.cwd()) {
  validateShas(base, head);
  const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', base + '...' + head, '--', 'ROADMAP.md'],
    {cwd, encoding: 'utf8'}).trim();
  return changed.split(/\r?\n/).includes('ROADMAP.md');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [base, head] = process.argv.slice(2);
    if (checkRoadmapUpdate(base, head)) {
      console.log('ROADMAP.md progress update found.');
    } else if (process.env.DEPENDABOT_PR === 'true' && checkDependabotDependencyUpdate(base, head)) {
      console.log('Verified dependency-only Dependabot PR; all remaining CI checks still apply.');
    } else {
      console.error('Update ROADMAP.md with verified completion or partial progress before finishing this PR.');
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(String(error));
    process.exitCode = 1;
  }
}
