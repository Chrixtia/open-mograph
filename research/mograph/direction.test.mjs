import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseBrief} from '../../skills/open-mograph/scripts/brief.mjs';

test('the working brief protects exact copy, font names and exclusions from design and delivery parsing', () => {
  const spec = parseBrief('Kinetic title “No music. 90s. Blue” in 6 seconds. No narration. Font: "Red Hat Display". Use #ffa. No Inter, purple, whooshes or impacts.');
  assert.equal(spec.status, 'proposed');
  assert.deepEqual(spec.copy, ['No music. 90s. Blue']);
  assert.deepEqual(spec.fonts, ['Red Hat Display']);
  assert.deepEqual(spec.palette, ['#ffa']);
  assert.deepEqual(spec.avoid, ['narration', 'inter', 'purple', 'whooshes', 'impacts']);
  assert.equal(spec.durationSec, 6);
  assert.equal(spec.audio, 'unspecified');
  assert.equal(spec.primary, '02');
});

test('sparse requests with an actual subject can advance without inventing an identity', () => {
  const swim = parseBrief('need a nice HTML canvas video announcing our community night swim. use “Dive in”. 6s. No swooshes.');
  assert.equal(swim.status, 'proposed');
  assert.deepEqual(swim.copy, ['Dive in']);
  assert.deepEqual(swim.outputs, ['html']);
  assert.deepEqual(swim.avoid, ['swooshes']);
  assert.equal(swim.durationInFrames, 360);
  const cafe = parseBrief('Make a cool 6s promo for my cafe.');
  assert.equal(cafe.status, 'proposed');
  assert.equal(cafe.sources.style, 'inferred');
  assert.deepEqual(cafe.fonts, []);
  assert.deepEqual(cafe.palette, []);
  assert.deepEqual(cafe.copy, []);
  assert.deepEqual(parseBrief('A 6s promo for my cafe.').aesthetic, []);
  for (const subject of ['this bakery', '3D printers']) {
    assert.equal(parseBrief('Make a 6s promo for ' + subject).status, 'proposed', subject);
  }
});

test('missing subjects, sources and conflicts withhold the handoff instead of guessing', () => {
  for (const [request, code] of [
    ['Make it look premium. No purple or whooshes.', 'subject'],
    ['Make a cool promo for TikTok.', 'subject'],
    ['Make a video for something nice.', 'subject'],
    ['Make a promo for me.', 'subject'],
    ['make a killer promo quick with our logo and the real sales numbers', 'evidence'],
    ['App promo with our attached logo and real sales numbers.', 'evidence'],
    ['Silent logo reveal with paper SFX.', 'audio'],
    ['Logo in purple. No purple.', 'palette'],
    ['Use #FAC for the poster. No #FFAACC.', 'palette'],
    ['Promo for a cafe. No swoosh. Use a whoosh.', 'audio'],
    ['Logo promo. Use music. No music.', 'audio'],
    ['No text. Set “Arctic” in Helvetica on a poster.', 'copy'],
    ['Logo with a voiceover. No narration.', 'audio'],
    ['Logo using Inter. No Inter.', 'font'],
    ['Kinetic title “All seven words must have time to breathe” for 1s.', 'readability'],
  ]) {
    const spec = parseBrief(request);
    assert.ok(spec.questions.some(q => q.code === code), request);
    assert.deepEqual(spec.locks, [], request);
  }
  assert.equal(parseBrief('Animate our real sales numbers from the attached CSV.').status, 'proposed');
  assert.equal(parseBrief('Animate the attached sales figures in a chart with our real sales numbers.').status, 'proposed');
});

test('punctuation and type directions keep their own meaning', () => {
  const a = parseBrief("Title ‘Don’t blink’ with text 'Don't look'. Font: Red Hat Display. No orange.");
  assert.deepEqual(a.copy, ['Don’t blink', "Don't look"]);
  assert.deepEqual(a.fonts, ['Red Hat Display']);
  assert.deepEqual(a.palette, []);
  assert.deepEqual(a.avoid, ['orange']);
  const b = parseBrief('Title “OK”. Use “Inter” for the headline. Do not show “sound”.');
  assert.deepEqual(b.fonts, ['Inter']);
  assert.deepEqual(b.copy, ['OK']);
  assert.equal(b.audio, 'unspecified');
  const c = parseBrief('Poster. Font: Fraunces for the title. No swooshes, chimes or clicks.');
  assert.deepEqual(c.fonts, ['Fraunces']);
  assert.deepEqual(c.excludeSfx, ['whoosh', 'air', 'chime', 'tick', 'ui_tap']);
});

test('copy, declined fonts and colors are distinct even when the same word occurs in both', () => {
  const spec = parseBrief('Show the words “Never say no to #C0FFEE” and title "Focus". No #c0ffee, gradients or serif fonts. Use "Space Grotesk" as the font.');
  assert.deepEqual(spec.copy, ['Never say no to #C0FFEE', 'Focus']);
  assert.deepEqual(spec.fonts, ['Space Grotesk']);
  assert.deepEqual(spec.avoid, ['#c0ffee', 'gradients', 'serif fonts']);
  assert.deepEqual(spec.palette, []);
  assert.deepEqual(spec.questions, []);
});

test('the effects budget follows the master and preserves requested exceptions', () => {
  for (const [phrase, expected] of [
    ['silent', 'off'], ['no sound effects', 'off'], ['no SFX', 'off'],
    ['with my voice-over', 'off'], ['use vocals', 'off'], ['music only', 'off'],
    ['a GIF', 'off'], ['with music, no foley', 'off'],
    ['use narration with quiet SFX', 'accents'], ['with music', 'accents'],
    ['with music and a GIF preview plus an MP4', 'accents'],
    ['with paper foley, no music', 'tactile'], ['no music', 'tactile'],
    ['no voice-over or music', 'tactile'],
  ]) {
    const spec = parseBrief('Logo reveal, ' + phrase);
    assert.deepEqual(spec.questions, [], phrase);
    assert.equal(spec.sfx, expected, phrase);
    assert.equal(spec.locks[0].brief.sfx, expected, phrase);
  }
});

test('requested copy and prohibited lettering are never silently swapped', () => {
  const a = parseBrief('Show “DON’T STOP” for a dance club. Use the font “Blue Monday”. Avoid the font "Rose Gold". No dark blue gradients or chimes.');
  assert.deepEqual(a.copy, ['DON’T STOP']);
  assert.deepEqual(a.fonts, ['Blue Monday']);
  assert.deepEqual(a.palette, []);
  assert.deepEqual(a.avoid, ['rose gold', 'dark blue gradients', 'chimes']);
  assert.deepEqual(a.locks[0].brief.excludeSfx, ['chime']);
  const b = parseBrief('Promo for Inter Milan. No text, no swooshes or impacts. Do not show “New”.');
  assert.equal(b.status, 'proposed');
  assert.deepEqual(b.copy, []);
  assert.deepEqual(b.fonts, []);
  assert.deepEqual(b.locks[0].brief.excludeSfx, ['whoosh', 'air', 'impact']);
  assert.ok(b.avoid.includes('New'));
  const c = parseBrief('Kinetic title "حرية" in 6 seconds. Font: "Noto Sans Arabic". No music.');
  assert.deepEqual(c.copy, ['حرية']);
  assert.deepEqual(c.fonts, ['Noto Sans Arabic']);
  assert.equal(c.status, 'proposed');
  assert.ok(parseBrief('Title “Breathe”. No text.').questions.some(q => q.code === 'copy'));
});

test('effects policy treats common natural-language limits and instructions as audio constraints', () => {
  for (const [phrase, expected] of [
    ["don't add any sounds", 'off'], ['without sound-effects', 'off'], ['no background music or SFX', 'off'],
    ['singing, no music', 'off'], ['voiceover and one quiet chime', 'accents'],
    ['music-only, no swoosh', 'off'], ['with only music', 'off'], ['no music or voiceover', 'tactile'],
    ['No SFX, just the voice.', 'off'],
    ['SFX off', 'off'], ['sound effects: none', 'off'], ['audio = off', 'off'],
    ['with spoken word', 'off'], ['keep dialogue', 'off'], ['with speech', 'off'],
    ['preserve the narrator', 'off'], ['just the original voice', 'off'],
    ['a quiet wood tap over the narration', 'accents'], ['no dialogue', 'tactile'],
  ]) {
    const spec = parseBrief('Logo, ' + phrase);
    assert.deepEqual(spec.questions, [], phrase);
    assert.equal(spec.sfx, expected, phrase);
  }
  assert.equal(parseBrief('Logo, audio: none').audio, 'silent');
});

test('the two study briefs carry their copy, locks and exclusions into playable cue sheets', async () => {
  const {study} = await import('./direction/boards.mjs');
  const {compileMotion, validateStoryboard} = await import('@open-mograph/engine/storyboard');
  for (const [id, title, contacts] of [
    ['bakery', 'Fresh at six', [['paper', 54], ['paper', 116], ['wood', 192]]],
    ['swim', 'Dive in', [['water', 60], ['water', 101]]],
  ]) {
    const board = study(id);
    const result = validateStoryboard(board, {requireDirection: true});
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.warnings, []);
    assert.equal(board.scenes[0].lyricOrHeadline, title);
    assert.equal(board.durationInFrames, 360);
    assert.deepEqual(compileMotion(board).cues.map(c => [c.type, c.anchorFrame]), contacts);
  }
});
