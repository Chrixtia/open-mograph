import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseBrief} from '../../skills/open-mograph/scripts/brief.mjs';
import {json} from './manifest.mjs';
import Ajv from 'ajv/dist/2020.js';

const schema = json(new URL('../../packages/engine/src/storyboard.schema.json', import.meta.url));
const {brief, fps, width, height, durationInFrames, styleId} = schema.properties;
const conforms = new Ajv({strict: false}).compile({
  type: 'object', properties: {brief, fps, width, height, durationInFrames, styleId},
  required: ['brief', 'fps', 'width', 'height', 'durationInFrames', 'styleId'],
});

test('canvas selection prefers the requested delivery and only falls back to widescreen', () => {
  for (const [brief, expected, source] of [
    ['Make a product demo', [1920, 1080, '16:9'], 'default'],
    ['Animate a square logo into a wordmark', [1920, 1080, '16:9'], 'default'],
    ['Make a product demo for Instagram Reels', [1080, 1920, '9:16'], 'platform'],
    ['Make a product demo for YouTube', [1920, 1080, '16:9'], 'platform'],
    ['Animate a logo reveal in a square video for Instagram Reels', [1080, 1080, '1:1'], 'explicit'],
    ['Animate a logo reveal at 800x800', [800, 800, '1:1'], 'explicit'],
    ['Make a product demo in 4:5', [1080, 1350, '4:5'], 'explicit'],
  ]) {
    const spec = parseBrief(brief);
    assert.deepEqual(spec.canvases.map(({width, height, ratio}) => [width, height, ratio]), [expected], brief);
    assert.equal(spec.sources.canvas, source, brief);
    assert.deepEqual(spec.locks.map(({width, height}) => [width, height]), [expected.slice(0, 2)], brief);
  }
});

test('a resolved spec yields coherent storyboard fields for each requested cut', () => {
  const spec = parseBrief('Make a 5-second kinetic type spot in 16:9 and 4:5, 24 fps. Output MP4 and editable Remotion.');
  assert.deepEqual(spec.questions, []);
  assert.deepEqual(spec.outputs, ['mp4', 'remotion']);
  assert.deepEqual(spec.locks.map(v => [v.width, v.height]), [[1920, 1080], [1080, 1350]]);
  for (const lock of spec.locks) {
    assert.ok(conforms(lock), JSON.stringify(conforms.errors));
    assert.equal(lock.durationInFrames, 120);
    assert.equal(lock.fps, 24);
    assert.equal(lock.styleId, '02-kinetic-type-lyric');
    assert.deepEqual(lock.brief.canvas, {width: lock.width, height: lock.height});
    assert.equal(lock.brief.durationSec, lock.durationInFrames / lock.fps);
  }
});

test('the primary motion survives platform staging and caller-specified dimensions', () => {
  const spec = parseBrief('Minimal logo reveal on Reels, 1440 × 1440, 30fps, silent.');
  assert.equal(spec.canvases[0].ratio, '1:1');
  assert.equal(spec.sources.canvas, 'explicit');
  assert.equal(spec.audio, 'silent');
  assert.equal(spec.primary, '10');
  assert.ok(spec.notices.length);
  assert.ok(spec.references.length > 0 && spec.references.length <= 3);
  assert.ok(spec.references.every(r => r.id && r.noteId && r.line));
});

test('unsupported and conflicting requirements never become storyboard locks', () => {
  for (const [request, code] of [
    ['A 29.97 fps logo sting', 'fps'],
    ['Logo reveal at 24 or 60 fps', 'fps'],
    ['Logo at 1080x1920, 16:9', 'canvas'],
    ['A logo sting, 0 seconds', 'duration'],
    ['A loop lasting 8 beats', 'tempo'],
    ['A logo as an MP4 with transparent background', 'format'],
    ['An animated GIF with sound', 'format'],
    ['Make it pop', 'subject'],
  ]) {
    const spec = parseBrief(request);
    assert.ok(spec.questions.some(q => q.code === code), request);
    assert.deepEqual(spec.locks, []);
  }
  assert.equal(parseBrief('A 29.97 fps logo sting').fps, 29.97);
});

test('frame counts and beat spans share one clock, including quantization', () => {
  const beats = parseBrief('Pulse a logo on a seamless 16-beat loop at 120 bpm, 30 fps');
  assert.equal(beats.locks[0].durationInFrames, 240);
  assert.equal(beats.locks[0].brief.loopBeats, 16);
  assert.equal(parseBrief('Logo for 72 frames at 24 fps').durationSec, 3);
  assert.equal(parseBrief('Kinetic type for 00:15 at 30fps').durationInFrames, 450);
  assert.equal(parseBrief('Logo for 2250ms at 30 fps').durationInFrames, 68);
  assert.equal(parseBrief('Logo for exactly 2250ms at 30 fps').locks.length, 0);
});

test('only the requested deliverable and positive style constraints drive routing', () => {
  const spec = parseBrief('Lyrics typed into app notifications on TikTok. No camera shake, no halation. Single HTML, no MP4.');
  assert.equal(spec.primary, '09');
  assert.equal(spec.companion, '07');
  assert.deepEqual(spec.outputs, ['html']);
  assert.ok(spec.avoid.includes('camera shake') && spec.avoid.includes('halation'));
  assert.equal(spec.sources.fps, 'default');
  assert.ok(spec.shards.includes('typography.md'));
});

test('source specs, short component timings and aesthetic decades do not overwrite the master', () => {
  const spec = parseBrief('24 fps source footage. Export a 15s logo at 30fps, including a 2-frame hit.');
  assert.equal(spec.fps, 30);
  assert.equal(spec.durationSec, 15);
  assert.equal(spec.locks.length, 1);
  assert.equal(parseBrief('A 90s style kinetic type title for eight seconds').durationSec, 8);
  assert.equal(parseBrief('Logo for 00:01:05').durationSec, 65);
  assert.equal(parseBrief('A 1-minute 30-second chart animation').durationSec, 90);
  assert.equal(parseBrief('Logo at 24 or 60 fps. Export MP4 and WebM.').questions.length, 1);
});

test('negation covers lists and prevents reintroducing rejected defaults', () => {
  const spec = parseBrief('Lyric video without UI or halation. No music or sound effects. No 3D.');
  assert.equal(spec.primary, '02');
  assert.deepEqual(spec.avoid, ['ui', 'halation', 'music', 'sound effects', '3d']);
  assert.ok(!spec.aesthetic.includes('halation'));
  assert.notEqual(spec.audio, 'requested');
  assert.equal(parseBrief('Make a logo for 3 seconds, not 6 seconds').locks[0].durationInFrames, 180);
  assert.equal(parseBrief('Logo. No 60fps').locks.length, 0);
});

test('output instructions take precedence over props, sources and platform hints', () => {
  const spec = parseBrief('Morph a 16:9 screen into a 9:16 phone. Final output 1:1, 24fps.');
  assert.deepEqual(spec.canvases, [{width: 1080, height: 1080, ratio: '1:1'}]);
  assert.equal(parseBrief('A looping website loader in a single HTML file').outputs[0], 'html');
  const versions = parseBrief('Logo reel at 60 fps master plus a 20 fps GIF preview.');
  assert.equal(versions.fps, 60);
  assert.equal(versions.gifFps, 20);
  assert.ok(versions.locks.length > 0);
});

test('examples from the intent guide retain both deliverables and only ask for real conflicts', () => {
  const reel = parseBrief('Give me a restrained launch Reel for our CLI, 12s at 30, no audio, plus the editable project.');
  assert.deepEqual(reel.outputs, ['mp4', 'remotion']);
  assert.deepEqual([reel.primary, reel.companion, reel.durationInFrames, reel.audio], ['06', '07', 360, 'silent']);
  const mark = parseBrief('A transparent MP4 of the mark at 25 fps.');
  assert.deepEqual(mark.questions.map(q => q.code), ['fps', 'format']);
  const poster = parseBrief('A 5-second Swiss grid poster at 24fps, 4:5, MP4');
  assert.equal(poster.primary, '04');
  assert.equal(poster.companion, null);
  assert.deepEqual(poster.canvases, [{width: 1080, height: 1350, ratio: '4:5'}]);
});

test('every documented trigger retrieves the relevant style within two bounded shards', async () => {
  const {routes} = await import('../../skills/open-mograph/scripts/lookup.mjs');
  for (const r of routes) for (const signal of r.signals) {
    const spec = parseBrief('Create a ' + signal + ' for a museum, 8s.');
    assert.ok([spec.primary, spec.companion].includes(r.styleId.slice(0, 2)), signal);
    assert.ok(spec.references.length && spec.references.length <= 3, signal);
    assert.ok(spec.references.every(c => spec.shards.includes('clips/' + c.style + '.jsonl')));
  }
});

test('ordinary portrait designs, input footage, shot descriptions and direct exclusions retain their scope', () => {
  assert.equal(parseBrief('Minimal 6s logo intro at 30fps').durationSec, 6);
  assert.equal(parseBrief('120 frames of kinetic type at 24fps').durationSec, 5);
  assert.equal(parseBrief('Animate the chart for 1:15').durationSec, 75);
  assert.equal(parseBrief('Make a logo clip for YouTube and TikTok').canvases.length, 2);
  assert.equal(parseBrief('TikTok without captions, lyric video without UI').primary, '02');
  assert.equal(parseBrief('Make a logo, no MP4').status, 'clarify');
  assert.equal(parseBrief('Logo, use #00CC88 with black').palette[0], '#00cc88');
  assert.ok(parseBrief('Logo for a retro event, reduced motion').reduced);
});

test('source runtimes and literal titles stay out of the final output clock', () => {
  const demo = parseBrief('Vertical UI demo from a 20s source clip. Export 8s at 30fps.');
  assert.equal(demo.durationSec, 8);
  assert.equal(demo.primary, '01');
  const copy = parseBrief('Kinetic text "60 fps in 5 seconds" on a 9:16 master at 24fps for 7 seconds.');
  assert.deepEqual([copy.fps, copy.durationSec], [24, 7]);
  assert.equal(parseBrief('Logo for 10s, actually 6s total').durationSec, 6);
  assert.equal(parseBrief('Logo for 10s or 6s').status, 'clarify');
  assert.equal(parseBrief('Animated headline with 35 words in 2 seconds').questions.some(q => q.code === 'readability'), true);
});

test('the canvas describes delivery rather than an object, and missing subjects stay unresolved', () => {
  const clip = parseBrief('A 9:16 logo on a 1:1 canvas, 5s, MP4.');
  assert.deepEqual(clip.canvases.map(c => c.ratio), ['1:1']);
  assert.ok(parseBrief('Make me a short clip for TikTok').questions.some(q => q.code === 'subject'));
  assert.deepEqual(parseBrief('Wide sports broadcast intro for 5s').canvases.map(c => c.ratio), ['16:9']);
  assert.ok(parseBrief('A 4K product ad. Export alpha and solid versions.').questions.some(q => q.code === 'format'));
});

test('distinct audio and visual instructions survive intent parsing', () => {
  const muted = parseBrief('Logo reveal, muted palette, with music. No shaking, flashes or grain.');
  assert.equal(muted.audio, 'requested');
  assert.deepEqual(muted.avoid, ['shaking', 'flashes', 'grain']);
  assert.equal(parseBrief('A silent logo with narration.').questions[0]?.code, 'audio');
  assert.equal(parseBrief('A type only intro, no voiceover, add music.').audio, 'requested');
  assert.equal(parseBrief('Logo. Match a reference.').questions[0]?.code, 'reference');
});

test('excluded defaults, shared time units and separate previews stay actionable', () => {
  for (const brief of ['Logo, not 3 seconds', 'Logo for 2 or 3 seconds', 'Logo lasting 2s or 3s']) {
    assert.equal(parseBrief(brief).questions[0]?.code, 'duration', brief);
  }
  const beats = parseBrief('Logo loop 8 beats @120 BPM, 24 fps.');
  assert.deepEqual([beats.fps, beats.durationInFrames], [24, 96]);
  const preview = parseBrief('A 60 fps master plus a 20 fps preview GIF of our logo.');
  assert.deepEqual(preview.outputs, ['mp4', 'gif']);
  assert.equal(preview.gifFps, 20);
  const source = parseBrief('The source clip is 20 seconds. Export a 6 second logo at 24fps.');
  assert.equal(source.durationInFrames, 144);
});

test('a frame shape or a named segment does not override the total frame budget', () => {
  const lyrics = parseBrief('Kinetic lyrics in a 4:3 frame for 120 frames at 24 fps.');
  assert.deepEqual([lyrics.durationSec, lyrics.durationInFrames], [5, 120]);
  const demo = parseBrief('Make a 15s product demo at 30fps. Give the hook 2s and the end card 3s.');
  assert.deepEqual([demo.durationSec, demo.durationInFrames], [15, 450]);
});

test('a secondary shard cannot displace every primary example', () => {
  const result = parseBrief('Use blueprint 01 for a calendar control on a 720p vertical master, 4s @30.');
  assert.ok(result.references.some(clip => clip.style === '01'));
  assert.ok(result.references.some(clip => clip.style === '07'));
  assert.ok(result.notices.some(s => s.includes('style example')));
});

test('subject and format alone never prescribe an aesthetic or a camera move', () => {
  const briefs = json(new URL('../../showcase/src/studies/briefs.json', import.meta.url));
  const expected = {Nightjar: '10', Freshwater: '05', Cadence: '03'};
  for (const {id, prompt} of briefs) {
    const spec = parseBrief(prompt);
    assert.equal(spec.status, 'proposed');
    assert.equal(spec.primary, expected[id]);
    assert.deepEqual(spec.aesthetic, []);
    assert.equal(spec.sources.aesthetic, 'unspecified');
    assert.deepEqual(spec.requestedMotion, []);
    assert.equal(spec.durationInFrames, 480);
  }
  for (const route of ['app demo', 'product launch', 'CLI launch', 'Reel about jazz']) {
    const spec = parseBrief('Make a ' + route);
    assert.deepEqual(spec.aesthetic, []);
    assert.deepEqual(spec.requestedMotion, []);
  }
});

test('preserve positive direction and keep excluded motion out of routing', () => {
  const neutral = parseBrief('An app launch. No premium morph, zooming, or bouncing. Locked-off camera.');
  assert.equal(neutral.primary, '06');
  assert.deepEqual(neutral.avoid, ['premium morph', 'zooming', 'bouncing']);
  assert.deepEqual(neutral.aesthetic, []);
  assert.deepEqual(neutral.requestedMotion, ['locked off camera']);

  const explicit = parseBrief('A premium morph of an app icon, followed by a whip pan. No motion blur.');
  assert.deepEqual(explicit.requestedMotion, ['morph', 'whip pan']);
  assert.deepEqual(explicit.aesthetic, ['premium']);
  assert.deepEqual(explicit.avoid, ['motion blur']);
  const quiet = parseBrief('A product launch with reduced motion. No morphs, pans or camera shake.');
  assert.equal(quiet.reduced, true);
  assert.equal(quiet.motionBudget, 'burst-hold');
  assert.deepEqual(quiet.requestedMotion, []);
  assert.deepEqual(quiet.avoid, ['morphs', 'pans', 'camera shake']);
});

test('a blueprint alone never sets a positive motion or aesthetic requirement', () => {
  for (let i = 1; i <= 14; i++) {
    const code = String(i).padStart(2, '0');
    const spec = parseBrief('Use blueprint ' + code + ' for an 8s piece.');
    assert.equal(spec.primary, code);
    assert.deepEqual(spec.requestedMotion, []);
    assert.deepEqual(spec.aesthetic, []);
    assert.equal(spec.sources.requestedMotion, 'unspecified');
  }
});

test('camera exclusions also filter conflicting tags on retrieved examples', () => {
  for (const [prompt, avoid] of [
    ['An app demo without zoom, orbit, or motion blur.', ['zoom', 'orbit', 'motion blur']],
    ['A product ad. Do not use premium morph. No camera pans or zooms.', ['premium morph', 'camera pans', 'zooms']],
    ["Logo. Don't orbit the camera or pan.", ['orbit', 'pan']],
  ]) {
    const spec = parseBrief(prompt);
    assert.deepEqual(spec.avoid, avoid);
    assert.deepEqual(spec.requestedMotion, []);
    assert.deepEqual(spec.aesthetic, []);
    assert.ok(spec.references.length > 0);
    for (const ref of spec.references) {
      for (const tag of ref.tags) {
        const name = tag === 'tracking' ? 'pan' : tag;
        assert.ok(!avoid.some(term => term.includes(name)), prompt + ' retrieved ' + tag);
      }
    }
  }
  const fixed = parseBrief('A product film of a frying pan. Use a fixed camera, no morphs.');
  assert.deepEqual(fixed.requestedMotion, ['fixed camera']);
  assert.ok(fixed.references.every(clip => !clip.tags.some(tag => ['morph', 'orbit', 'tracking', 'zoom'].includes(tag))));
  const directed = parseBrief('An orbit, then dolly out for the product shot. No glow or motion blur.');
  assert.deepEqual(directed.requestedMotion, ['orbit', 'dolly out']);
  assert.deepEqual(directed.avoid, ['glow', 'motion blur']);
});

test('negative transition lists stay negative and camera movement is recognized in verb form', () => {
  const spec = parseBrief('An app demo. No fades, spins, camera shake or morphs. Do not move the camera.');
  assert.deepEqual(spec.avoid, ['fades', 'spins', 'camera shake', 'morphs', 'move the camera']);
  assert.deepEqual(spec.requestedMotion, []);
  assert.ok(spec.references.every(clip => !clip.tags.some(tag => ['morph', 'orbit', 'tracking', 'zoom'].includes(tag))));
  assert.deepEqual(parseBrief('A logo reveal. Crossfade, then rotate.').requestedMotion, ['crossfade', 'rotate']);
});
