// Offline conversion of allowlisted Google Drive connector checkpoints. No URLs, tokens or note bodies.
import {readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {folderType, json, pageSize, references, rootId, rootPath, validateManifest, validatePages} from './manifest.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node research/mograph/snapshot.mjs CHECKPOINT_DIRECTORY');
const read = file => json(join(dir, file));
const root = read('root.json');
if (root.id !== rootId || root.mime_type !== folderType || 'MyDrive/' + root.title !== rootPath) {
  throw new Error('Unexpected Drive root');
}

const folders = new Map();
const hashes = new Map();
for (const file of readdirSync(dir).sort()) {
  if (file.startsWith('page-') && file.endsWith('.json')) {
    const page = read(file);
    if (!folders.has(page.folder)) folders.set(page.folder, []);
    folders.get(page.folder).push(page);
  }
  if (file.startsWith('hash-') && file.endsWith('.json')) {
    const hash = read(file);
    hashes.set(hash.id, hash);
  }
}

const pages = {};
const items = [];
const queue = new Map([[rootId, rootPath]]);
for (const [parentId, parentPath] of queue) {
  const batch = folders.get(parentId) ?? [];
  batch.sort((a, b) => a.page - b.page);
  validatePages(batch);
  pages[parentId] = batch.map(p => p.files.length);
  for (const f of batch.flatMap(p => p.files)) {
    const path = parentPath + '/' + f.title;
    if (f.mime_type === folderType) queue.set(f.id, path);
    const hash = hashes.get(f.id);
    if (hash && (hash.modified_time !== f.modified_time || hash.size !== f.size)) {
      throw new Error('Stale checksum for ' + f.id);
    }
    items.push({
      id: f.id, parentId, name: f.title, path, mimeType: f.mime_type,
      createdTime: f.created_time, modifiedTime: f.modified_time,
      sizeBytes: f.size === null ? null : Number(f.size), sha256: hash?.sha256_checksum,
    });
  }
}
if (folders.size !== queue.size) throw new Error('Orphaned checkpoint folder');
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
items.sort((a, b) => order(a.path, b.path) || order(a.id, b.id));
const coverage = {rootId, pageSize, pages};
const manifest = items.map(row => JSON.stringify(row)).join('\n') + '\n';
validateManifest(manifest, coverage);
writeFileSync(new URL('mograph-manifest.jsonl', references), manifest);
writeFileSync(new URL('mograph-coverage.json', references), JSON.stringify(coverage, null, 2) + '\n');
console.log('Converted', Object.values(pages).flat().length, 'pages from', queue.size, 'folders into', items.length, 'rows.');
