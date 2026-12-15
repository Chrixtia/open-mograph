import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');

const walk = (dir) => {
  const out = [];
  for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.js') || full.endsWith('.d.ts')) out.push(full);
  }
  return out;
};

const resolveRel = (fromFile, spec) => {
  if (!spec.startsWith('./') && !spec.startsWith('../')) return spec;
  if (spec.endsWith('.js') || spec.endsWith('.json')) return spec;
  const dir = path.dirname(fromFile);
  const directJs = path.resolve(dir, `${spec}.js`);
  if (fs.existsSync(directJs)) return `${spec}.js`;
  const indexJs = path.resolve(dir, spec, 'index.js');
  if (fs.existsSync(indexJs)) return `${spec.replace(/\/$/, '')}/index.js`;
  return spec;
};

for (const file of walk(distDir)) {
  const src = fs.readFileSync(file, 'utf8');
  const next = src.replace(
    /((?:from|import)\s+['"])(\.\.?\/[^'"]+)(['"])/g,
    (_, pre, spec, post) => `${pre}${resolveRel(file, spec)}${post}`
  );
  if (next !== src) fs.writeFileSync(file, next, 'utf8');
}
