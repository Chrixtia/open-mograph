// Recheck private connector note checkpoints without publishing their contents.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {json, readManifest} from './manifest.mjs';
import {readClips, routes} from '../../skills/open-mograph/scripts/lookup.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node research/mograph/audit-notes.mjs CHECKPOINT_DIRECTORY');
const items = readManifest();
const clips = routes.flatMap(r => readClips(r.styleId.slice(0, 2)));
const notes = new Map();
const records = new Map();
const key = (parent, name) => parent + '/' + name;
const videos = new Map(items.filter(i => i.mimeType === 'video/mp4').map(v => [key(v.parentId, v.name), v]));
const durations = new Map();
let count = 0;
let sidecars = 0;
for (const item of items) {
  if (!['text/markdown', 'application/json'].includes(item.mimeType)) continue;
  const {id, content} = json(join(dir, 'note-' + item.id + '.json'));
  assert.equal(id, item.id);
  assert.equal(Buffer.byteLength(content), item.sizeBytes, id + ' truncated or changed');
  if (item.mimeType === 'text/markdown') {
    notes.set(id, content.split(/\r?\n/));
    continue;
  }
  sidecars++;
  for (const entry of JSON.parse(content)) {
    const file = entry.filename ?? entry.file;
    const video = videos.get(key(item.parentId, file));
    assert.ok(video, id + ' contains an unmatched file');
    if (entry.drive_file_id) assert.equal(video.id, entry.drive_file_id);
    if (entry.drive_folder_id) assert.equal(video.parentId, entry.drive_folder_id);
    const seconds = entry.duration_s ?? entry.duration;
    assert.ok(Number.isFinite(seconds) && seconds > 0, id);
    if (durations.has(video.id)) assert.equal(seconds, durations.get(video.id), 'conflicting duration ' + id);
    durations.set(video.id, seconds);
    records.set(key(id, video.id), entry);
    count++;
  }
}

let names = 0;
let links = 0;
for (const clip of clips) {
  const excerpt = notes.get(clip.noteId).slice(clip.line - 1, clip.line + 2).join('\n');
  const entry = records.get(key(clip.sidecarId, clip.id));
  assert.equal(clip.reportedSeconds, durations.get(clip.id), clip.id);
  if (clip.sidecarId) assert.ok(entry, 'missing cited sidecar record ' + clip.id);
  if (excerpt.includes(clip.name)) names++;
  else {
    const source = entry?.url ?? entry?.source_url;
    assert.ok(source && excerpt.includes(source), 'check note link ' + clip.id);
    links++;
  }
}
console.log({markdown: notes.size, sidecars, records: count, withDuration: durations.size,
  filenameMatches: names, sourceLinkMatches: links, citations: clips.length});
