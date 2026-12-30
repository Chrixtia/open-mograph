// Offline lookup. Read at most two of the 14 text shards per brief.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const library = new URL('../references/second-brain/', import.meta.url);
const lines = file => readFileSync(new URL(file, library), 'utf8').trimEnd().split(/\r?\n/).map(JSON.parse);
export const routes = lines('intent-triggers.jsonl');
export const tags = [
  'cursor', 'depth', 'edit', 'focus', 'grid', 'hold', 'lighting', 'loop', 'macro', 'mask', 'match', 'morph',
  'orbit', 'palette', 'path', 'progress', 'pulse', 'reveal', 'split', 'texture', 'tracking', 'type', 'wipe', 'zoom',
];

export function readClips(style) {
  if (!routes.some(r => r.styleId.slice(0, 2) === style)) throw new Error('Expected a style from 01 to 14');
  return lines('clips/' + style + '.jsonl');
}

export function lookup(styles, terms = [], {includePrimary = false, excludeTags = []} = {}) {
  if (styles.length < 1 || styles.length > 2) throw new Error('Choose one primary style and at most one companion');
  const wanted = [...new Set(terms.map(t => t.trim().toLowerCase()).filter(Boolean))];
  const candidates = [...new Set(styles)].flatMap(style => readClips(style)
    .filter(clip => !clip.tags.some(tag => excludeTags.includes(tag)))
    .map(clip => {
      const text = (clip.name + ' ' + clip.cue).toLowerCase();
      const matches = wanted.filter(term => clip.tags.includes(term) || text.includes(term));
      const tagHits = matches.filter(term => clip.tags.includes(term)).length;
      return {hits: matches.length, tagHits, clip: {style, ...clip}};
    }));
  candidates.sort((a, b) => b.hits - a.hits || b.tagHits - a.tagHits);
  // Prefer an eligible primary example. Direct searches stay strict.
  const primary = includePrimary && candidates.find(c => c.clip.style === styles[0]);
  const results = primary ? [primary.clip] : [];
  const seen = new Set(results.map(clip => clip.duplicateOf ?? clip.id));
  for (const {hits, clip} of candidates) {
    const key = clip.duplicateOf ?? clip.id;
    if (seen.has(key) || (wanted.length && !hits)) continue;
    seen.add(key);
    results.push(clip);
    if (results.length === 3) break;
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const styles = (process.argv[2] ?? '').split(',');
    console.log(JSON.stringify(lookup(styles, process.argv.slice(3)), null, 2));
  } catch (error) {
    console.error(error.message + '. Usage: node scripts/lookup.mjs 06,07 cursor progress');
    process.exitCode = 1;
  }
}
