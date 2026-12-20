import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const rootId = '1O4sq419eUWPALACvdZPVSfgb4FHHgtSZ';
export const rootPath = 'MyDrive/Mograph References';
export const folderType = 'application/vnd.google-apps.folder';
export const pageSize = 50;
export const references = new URL('../../references/', import.meta.url);
export const json = file => JSON.parse(readFileSync(file, 'utf8'));

const ajv = addFormats(new Ajv({allErrors: true}));
const valid = ajv.compile(json(new URL('mograph-manifest.schema.json', references)));
const suffix = {'video/mp4': '.mp4', 'text/markdown': '.md', 'application/json': '.json', 'application/zip': '.zip'};

export function validatePages(pages) {
  if (!pages.length || pages.some((p, i) => p.page !== i + 1 || p.more !== (i + 1 < pages.length)
    || !Array.isArray(p.files) || p.files.length > pageSize)) {
    throw new Error('missing, repeated, oversized or unterminated page sequence');
  }
}

export function validateManifest(text, coverage) {
  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/);
  const byId = new Map();
  const folders = new Map([[rootId, rootPath]]);
  const children = new Map();
  const videoSizes = new Map();
  const items = lines.map((line, index) => {
    const fail = msg => { throw new Error('line ' + (index + 1) + ': ' + msg); };
    let row;
    try { row = JSON.parse(line); } catch { fail('expected a JSON object'); }
    if (!valid(row)) fail(ajv.errorsText(valid.errors));
    const {id, path, parentId, name, sizeBytes, mimeType} = row;
    if (id === rootId || byId.has(id)) fail('duplicate Drive ID ' + id);
    if (mimeType === folderType) folders.set(id, path);
    else if (!name.toLowerCase().endsWith(suffix[mimeType])) fail('MIME and filename disagree');
    if (mimeType === 'video/mp4') videoSizes.set(sizeBytes, (videoSizes.get(sizeBytes) ?? 0) + 1);
    byId.set(id, row);
    children.set(parentId, (children.get(parentId) ?? 0) + 1);
    return row;
  });

  for (const {id, parentId, name, path, mimeType, sizeBytes, sha256} of items) {
    if (!folders.has(parentId) || path !== folders.get(parentId) + '/' + name) {
      throw new Error(id + ': missing parent or inconsistent path');
    }
    const candidate = mimeType === 'video/mp4' && videoSizes.get(sizeBytes) > 1;
    if (candidate !== Boolean(sha256)) throw new Error(id + ': check duplicate candidate checksum');
  }
  const {pages} = coverage;
  if (coverage.rootId !== rootId || coverage.pageSize !== pageSize || Object.keys(pages).length !== folders.size) {
    throw new Error('folder coverage mismatch');
  }
  for (const [id, path] of folders) {
    const sizes = pages[id];
    if (!Array.isArray(sizes) || !sizes.length || sizes.some(n => !Number.isInteger(n) || n < 0 || n > pageSize)
      || sizes.reduce((a, b) => a + b, 0) !== (children.get(id) ?? 0)) {
      throw new Error(path + ': page coverage mismatch');
    }
  }
  return items;
}

export function readManifest(file = new URL('mograph-manifest.jsonl', references)) {
  return validateManifest(readFileSync(file, 'utf8'), json(new URL('mograph-coverage.json', references)));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const items = readManifest(process.argv[2]);
    const counts = {};
    for (const {mimeType} of items) counts[mimeType] = (counts[mimeType] ?? 0) + 1;
    console.log('Verified', items.length, 'Drive items', counts);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
