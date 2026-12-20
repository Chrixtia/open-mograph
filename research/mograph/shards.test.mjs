import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';
import {readManifest, json} from './manifest.mjs';
import {lookup, routes, readClips, tags} from '../../skills/open-mograph/scripts/lookup.mjs';

const root = new URL('../../skills/open-mograph/references/', import.meta.url);
const clips = new URL('second-brain/clips/', root);
const manifest = readManifest();
const byId = new Map(manifest.map(row => [row.id, row]));
const styles = routes.map(row => row.styleId.slice(0, 2));

test('intent routes agree with engine style IDs and cover all 14 blueprints', () => {
  const schema = json(new URL('../../packages/engine/src/storyboard.schema.json', import.meta.url));
  assert.deepEqual(routes.map(r => r.styleId), schema.properties.styleId.enum.filter(id => id !== 'hybrid'));
  assert.deepEqual(readdirSync(clips).sort(), styles.map(style => style + '.jsonl'));
  for (const {styleId, signals, decision} of routes) {
    assert.ok(existsSync(new URL('styles/' + styleId + '.md', root)));
    assert.ok(signals.length > 0 && signals.length === new Set(signals).size && decision.length > 0);
  }
});

test('every video has a source anchor, controlled tags and one canonical search result per byte sequence', () => {
  const seen = new Set();
  const canonical = new Map();
  const used = new Set();
  const videos = manifest.filter(f => f.mimeType === 'video/mp4');
  for (const v of videos) if (v.sha256 && !canonical.has(v.sha256)) canonical.set(v.sha256, v.id);
  for (const style of styles) {
    for (const clip of readClips(style)) {
      const {id, name, line, noteId, sidecarId, reportedSeconds, duplicateOf, cue} = clip;
      const video = byId.get(id);
      assert.equal(video.mimeType, 'video/mp4');
      assert.equal(video.name, name);
      assert.equal(byId.get(video.parentId).name.slice(0, 2), style);
      assert.ok(!seen.has(id), id);
      seen.add(id);
      assert.equal(byId.get(noteId).mimeType, 'text/markdown');
      assert.equal(byId.get(noteId).parentId, video.parentId);
      assert.ok(Number.isInteger(line) && line > 0);
      if (sidecarId) {
        assert.equal(byId.get(sidecarId).mimeType, 'application/json');
        assert.equal(byId.get(sidecarId).parentId, video.parentId);
        assert.ok(Number.isFinite(reportedSeconds) && reportedSeconds > 0);
      } else assert.equal(reportedSeconds, undefined);
      const first = canonical.get(video.sha256);
      assert.equal(duplicateOf, first === id ? undefined : first);
      assert.ok(cue.length > 15 && cue.length <= 140 && !/https?:|@/.test(cue));
      assert.equal(new Set(clip.tags).size, 2);
      for (const tag of clip.tags) {
        assert.ok(tags.includes(tag), tag);
        used.add(tag);
      }
    }
  }
  assert.deepEqual(used, new Set(tags));
  assert.deepEqual(seen, new Set(videos.map(v => v.id)));
});

test('lookup ranks relevant tags, caps output and collapses duplicate placements', () => {
  const matches = lookup(['06', '07'], ['cursor', 'progress']);
  assert.equal(matches.length, 3);
  assert.ok(matches[0].tags.includes('cursor') && matches[0].tags.includes('progress'));
  assert.ok(matches.every(c => ['06', '07'].includes(c.style)));
  assert.equal(lookup(['02', '12'], ['iluxhaep', 'love-me-not']).filter(c => c.name.includes('love-me-not')).length, 1);
  assert.match(lookup(['11'], ['loop', 'river'])[0].name, /river/);
  assert.deepEqual(lookup(['04'], ['nonexistent-token']), []);
  assert.throws(() => lookup(['../'], []));
  assert.throws(() => lookup(['01', '02', '03'], []));
});

test('all Markdown clip citations resolve to an actual line in the indicated shard', () => {
  for (const file of ['style-archetypes', 'pacing-timing', 'typography', 'camera-transitions']) {
    const text = readFileSync(new URL('second-brain/' + file + '.md', root), 'utf8');
    const links = [...text.matchAll(/\(\.\/clips\/(\d\d)\.jsonl#L(\d+)\)/g)];
    assert.ok(links.length >= 4, file);
    for (const [, style, line] of links) assert.ok(readClips(style)[Number(line) - 1], file + ' / ' + style);
  }
});
