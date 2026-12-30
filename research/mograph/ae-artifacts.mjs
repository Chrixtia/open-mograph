import { createHash } from 'node:crypto';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

// A release bundle can contain large renders shared by multiple operations.
export async function verifyArtifacts(evidencePath, evidence) {
  const root = realpathSync(dirname(evidencePath));
  const digests = new Map();
  for (const { outcome, artifact, sha256 } of evidence) {
    if (outcome !== 'pass') continue;
    if (isAbsolute(artifact) || artifact.includes(':') || artifact.split(/[/\\]/).includes('..')) {
      throw new Error(`Expected a bundle-relative artifact: ${artifact}`);
    }
    const file = realpathSync(resolve(root, artifact));
    const path = relative(root, file);
    if (isAbsolute(path) || path.split(sep)[0] === '..' || !statSync(file).isFile()) {
      throw new Error(`Expected an artifact file inside the bundle: ${artifact}`);
    }
    if (!digests.has(file)) {
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(file)) hash.update(chunk);
      digests.set(file, hash.digest('hex'));
    }
    if (digests.get(file) !== sha256) throw new Error(`Digest mismatch for ${artifact}`);
  }
  return digests.size;
}
