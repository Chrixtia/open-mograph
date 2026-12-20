import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateManifest, validatePages} from './manifest.mjs';

const read = name => readFileSync(new URL('../../references/' + name, import.meta.url), 'utf8');
const data = read('mograph-manifest.jsonl');
const coverage = JSON.parse(read('mograph-coverage.json'));
const rows = data.trimEnd().split('\n').map(JSON.parse);
const video = rows.find(row => row.mimeType === 'video/mp4');
const mutate = fields => data.replace(JSON.stringify(video), JSON.stringify({...video, ...fields}));

test('the snapshot accounts for each page, folder, file and duplicate candidate', () => {
  const inventory = validateManifest(data, coverage);
  assert.equal(inventory.length, Object.values(coverage.pages).flat().reduce((a, b) => a + b));
  const hashes = inventory.map(r => r.sha256).filter(Boolean);
  assert.equal(hashes.length, 8);
  assert.equal(new Set(hashes).size, 4);
});

test('reject malformed, blank, empty, duplicated and truncated input', () => {
  for (const bad of ['{\n', '\n' + data, '', data + data, data.slice(data.indexOf('\n') + 1)]) {
    assert.throws(() => validateManifest(bad, coverage));
  }
});

test('item schema is closed and parent, MIME, date, size and checksum must agree', () => {
  for (const fields of [
    {url: 'unexpected'}, {id: 'bad id'}, {parentId: video.id}, {path: video.path + '.bak'},
    {name: '../escape'}, {mimeType: 'text/markdown'}, {sizeBytes: -1}, {sizeBytes: null},
    {modifiedTime: '2026-02-30T00:00:00Z'}, {createdTime: null}, {sha256: 'abc'},
  ]) assert.throws(() => validateManifest(mutate(fields), coverage), undefined, JSON.stringify(fields));
  const hashed = rows.find(r => r.sha256);
  const {sha256, ...without} = hashed;
  assert.throws(() => validateManifest(data.replace(JSON.stringify(hashed), JSON.stringify(without)), coverage), /checksum/);
});

test('page count drift and incomplete checkpoint sequences fail closed', () => {
  assert.throws(() => validateManifest(data, {...coverage, pages: {}}), /coverage/);
  const p = {page: 1, more: true, files: [video]};
  const last = {...p, page: 2, more: false};
  assert.doesNotThrow(() => validatePages([p, last]));
  for (const bad of [[], [p], [last], [p, p, last], [{...p, more: false}, last], [{...p, files: Array(51)}, last]]) {
    assert.throws(() => validatePages(bad));
  }
});
