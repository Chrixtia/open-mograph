import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PremiumStage} from '../src/premium';
import {AutoFitText} from '../src/typography';
import {compileMotion, premiumBoard, validateStoryboard, type StoryboardDoc} from '../src/storyboard';
import {synthesizeSfxBuffer} from '../src/sfx';

const schema = JSON.parse(readFileSync(new URL('../src/storyboard.schema.json', import.meta.url), 'utf8'));
const conforms = new Ajv({strict: false}).compile(schema);

const directed = (): StoryboardDoc => ({
  ...premiumBoard('FluidInterface', 30),
  palette: {core: ['#17201c', '#ffffed'], accent: '#588154'},
  direction: {
    prompt: 'Open a folded seed packet. The seam becomes the stem of the first sprout.',
    visual: 'Heavy garden labels in peat ink on the packet. Reserve green for the sprout.',
    typography: {family: 'Garden Slab', weight: 650, trackingEm: 0.02, style: 'italic'},
    sound: 'Close paper crease as the flap opens. Leave the growth silent.',
  },
});

test('requiring a creative brief catches a bare starter and incomplete decisions without breaking old boards', () => {
  const starter = premiumBoard('FluidInterface');
  assert.equal(validateStoryboard(starter).valid, true);
  assert.equal(validateStoryboard(starter, {requireDirection: true}).valid, false);
  const board = directed();
  assert.deepEqual(validateStoryboard(board, {requireDirection: true}).errors, []);
  assert.ok(conforms(board), JSON.stringify(conforms.errors));
  for (const change of [{prompt: ' '}, {sound: ''}, {visual: false}, {typography: {}},
    {typography: {family: ' ', weight: 500}}, {typography: {family: 'B', weight: 1200}},
    {typography: {family: 'C', weight: 450, style: 'oblique'}}]) {
    const bad = structuredClone(board);
    Object.assign(bad.direction!, change);
    assert.equal(validateStoryboard(bad).valid, false);
    assert.equal(conforms(bad), false);
  }
});

test('directed stage uses the selected family, style, weight and spacing with a type-free option', () => {
  const board = directed();
  const frame = board.motion!.keys.at(-1)!.frame;
  const markup = () => renderToStaticMarkup(createElement(PremiumStage, {doc: board, frame}));
  const title = markup();
  assert.match(title, /font-family="Garden Slab"/);
  assert.match(title, /font-weight="650"/);
  assert.match(title, /font-style="italic"/);
  assert.match(title, /letter-spacing="0.02em"/);
  assert.doesNotMatch(title, /Inter Variable/);
  board.direction!.typography = null;
  assert.doesNotMatch(markup(), /<text/);
  assert.ok(conforms(board));
  assert.equal(validateStoryboard(board).valid, true);
});

test('directed palette warns about low contrast on declared type, never changes brand colors', () => {
  const board = directed();
  board.palette.core = ['#777', '#fff'];
  const report = validateStoryboard(board);
  assert.ok(report.warnings.some(w => /contrast/i.test(w) && /4.48/.test(w)));
  assert.equal(board.palette.core[0], '#777');
  board.palette.core[0] = '#767676';
  assert.ok(!validateStoryboard(board).warnings.some(w => /contrast/i.test(w)));
  board.palette.core[0] = 'ink';
  assert.equal(validateStoryboard(board).valid, false);
});

test('explicit material cues stay dry at contact or peak, respect gain, accents and silence', () => {
  const board = directed();
  const plan = board.motion!;
  plan.keys = plan.keys.slice(0, 4);
  Object.assign(plan.keys[1], {sound: 'paper', foley: {durationSec: 0.23, gain: 0.25}, syncPoint: 'peak', peakAt: 0.5});
  Object.assign(plan.keys[2], {sound: 'wood', foley: {pitchHz: 190, gain: 0.35}});
  Object.assign(plan.keys[3], {sound: 'snap', foley: {gain: 0.1}});
  assert.deepEqual(validateStoryboard(board).errors, []);
  assert.ok(conforms(board), JSON.stringify(conforms.errors));
  const cues = compileMotion(board).cues;
  assert.deepEqual(cues.map(c => c.type), ['paper', 'wood', 'snap']);
  assert.deepEqual(cues.map(c => c.gain), [0.25, 0.35, 0.1]);
  assert.equal(cues[0].durationSec, 0.23);
  assert.equal(cues[0].anchorFrame, plan.keys[1].frame - Math.floor(plan.keys[1].duration / 2));
  assert.equal(cues[1].pitchHz, 190);
  assert.equal(cues[1].anchorFrame, plan.keys[2].frame);
  plan.sound = 'accents';
  delete plan.keys[3].foley;
  assert.deepEqual(compileMotion(board).cues.map(c => c.type), ['paper', 'wood']);
  plan.sound = 'off';
  assert.deepEqual(compileMotion(board).cues, []);
});

test('motion validation rejects malformed foley and preserves the impact density cap', () => {
  for (const foley of [null, [], {}, {gain: 2}, {gain: -1}, {gain: 0.1, pitchHz: 0},
    {gain: 0.1, durationSec: -1}, {gain: 0.1, extra: 1}]) {
    const board = directed();
    Object.assign(board.motion!.keys[1], {foley});
    assert.equal(validateStoryboard(board).valid, false);
    assert.throws(() => compileMotion(board));
    assert.equal(conforms(board), false);
  }
  const board = directed();
  board.motion!.keys.slice(1, 3).forEach(key => Object.assign(key, {sound: 'impact', foley: {gain: 0.3}}));
  assert.equal(compileMotion(board).cues.filter(c => c.type === 'impact' && c.timeSec < 4.5).length, 1);
});

test('a copied brief cannot accidentally inherit tactile layers under a lead or a silent export', () => {
  const board = directed();
  for (const sfx of ['off', 'accents'] as const) {
    board.brief!.sfx = sfx;
    assert.equal(validateStoryboard(board).valid, false);
    assert.throws(() => compileMotion(board), /sfx/i);
  }
  board.motion!.sound = 'accents';
  assert.equal(validateStoryboard(board).valid, true);
  board.brief!.sfx = 'off';
  board.motion!.sound = 'off';
  assert.deepEqual(compileMotion(board).cues, []);
  board.scenes[0].audioCues = [{type: 'impact', anchorFrame: 2}];
  assert.equal(validateStoryboard(board).valid, false);
});

test('material sounds are distinct repeatable PCM signals at the authored sample, with a quiet tail', () => {
  const audio = (type: 'paper' | 'wood' | 'water') => synthesizeSfxBuffer(
    [{type, timeSec: 0, anchorFrame: 12, durationSec: 0.25}], 1, 48000, 7, 24);
  const materials = ['paper', 'wood', 'water'] as const;
  const rendered = materials.map(audio);
  for (const [i, samples] of rendered.entries()) {
    assert.deepEqual(samples, audio(materials[i]));
    assert.ok(samples.every(v => Number.isFinite(v) && Math.abs(v) < 1));
    assert.ok(samples.slice(0, 48000).every(v => v === 0));
    assert.ok(samples.slice(48000, 48480).some(v => Math.abs(v) > 0.01));
    assert.ok(samples.slice(71808).every(v => Math.abs(v) < 0.005));
    assert.notDeepEqual(samples.slice(48000, 48200), rendered[(i + 1) % 3].slice(48000, 48200));
  }
});

test('directed copy replaces demo text and keeps the same field across finishes', () => {
  for (const id of ['ProductPulse', 'FluidInterface', 'Velocity'] as const) {
    const board = directed();
    board.motion = premiumBoard(id, board.fps).motion;
    const key = board.motion!.keys.at(-1)!;
    key.label = 'Breathe & grow';
    const render = () => renderToStaticMarkup(createElement(PremiumStage, {doc: board, frame: key.frame + 20}));
    const art = render();
    assert.match(art, /Breathe &amp; grow/);
    assert.match(art, /width="1080" height="1080" fill="#ffffed"/);
    assert.doesNotMatch(art, /PULSE|Studio 01|>Orbit\.|>Velocity/);
    delete key.label;
    assert.doesNotMatch(render(), /<text/);
  }
});

test('an isolated chime has a decaying pitched body after the attack', () => {
  const samples = synthesizeSfxBuffer([{type: 'chime', timeSec: 0, durationSec: 0.45}], 0.45);
  assert.ok(samples.slice(9600, 14400).some(v => Math.abs(v) > 0.02));
  assert.ok(samples.slice(-480).every(v => Math.abs(v) < 0.005));
});

test('authored projects never inherit extra air, tones or impacts from demo contact presets', () => {
  const board = directed();
  const plan = board.motion!;
  plan.keys = plan.keys.slice(0, 4);
  plan.keys[1].sound = 'snap';
  plan.keys[2].sound = 'chime';
  plan.keys[3].sound = 'silent';
  assert.deepEqual(compileMotion(board).cues.map(c => c.type), ['snap', 'chime']);
  plan.sound = 'accents';
  assert.deepEqual(compileMotion(board).cues.map(c => c.type), ['chime']);
  delete board.direction;
  assert.ok(compileMotion(board).cues.some(c => c.type === 'glass'));
});

test('excluded effects block contradictory cues and remove implicit layers on older motion plans', () => {
  const board = directed();
  board.motion!.keys[1].sound = 'impact';
  board.brief!.excludeSfx = ['air', 'whoosh', 'impact'];
  assert.ok(conforms(board));
  assert.throws(() => compileMotion(board), /impact/);
  assert.ok(validateStoryboard(board).errors.some(e => e.includes('impact')));
  board.motion!.sound = 'off';
  assert.deepEqual(compileMotion(board).cues, []);
  board.scenes[0].audioCues = [{type: 'whoosh', anchorFrame: 2}];
  assert.equal(validateStoryboard(board).valid, false);
  delete board.scenes[0].audioCues;
  delete board.direction;
  board.motion!.sound = 'tactile';
  board.motion!.keys.forEach(k => k.sound = 'chime');
  const types = compileMotion(board).cues.map(c => c.type);
  assert.ok(types.includes('glass'));
  assert.ok(!types.includes('impact') && !types.includes('air'));
  for (const invalid of ['swoosh', ['invalid'], [123]]) {
    Object.assign(board.brief!, {excludeSfx: invalid});
    assert.equal(validateStoryboard(board).valid, false);
    assert.equal(conforms(board), false);
    assert.throws(() => compileMotion(board));
  }
});

test('music-only and silent production settings cannot be overridden by active motion cues', () => {
  const board = directed();
  for (const mode of ['music', 'silent', 'voice+music'] as const) {
    board.production = {audio: {mode}} as StoryboardDoc['production'];
    assert.throws(() => compileMotion(board), /audio plan/i);
    board.motion!.sound = 'off';
    assert.deepEqual(compileMotion(board).cues, []);
    board.motion!.sound = 'tactile';
  }
});

test('a vocal mix requires explicit permission for sparse effects', () => {
  const board = directed();
  board.production = {audio: {mode: 'voice+music'}} as StoryboardDoc['production'];
  board.motion!.sound = 'accents';
  board.motion!.keys[1].sound = 'water';
  assert.throws(() => compileMotion(board), /audio plan/i);
  board.brief!.sfx = 'accents';
  assert.ok(compileMotion(board).cues.some(c => c.type === 'water'));
  board.motion!.sound = 'tactile';
  assert.throws(() => compileMotion(board), /lead track/);
});

test('optional comparison flags repeated design choices without blocking intentional continuity', () => {
  const board = directed();
  board.palette = {core: ['#123', '#fff'], accent: '#a40'};
  const previous = structuredClone(board);
  previous.direction!.typography!.family = 'garden slab';
  previous.palette = {core: ['#112233', '#FFFFFF'], accent: '#AA4400'};
  previous.title = 'A completely unrelated campaign';
  const result = validateStoryboard(board, {compareWith: previous});
  assert.equal(result.valid, true);
  const warning = result.warnings.find(w => w.includes('Repeat'));
  for (const term of ['typeface', 'palette', 'action', 'sound']) assert.ok(warning?.includes(term), term);
  assert.deepEqual(validateStoryboard(board).warnings.filter(w => w.includes('Repeat')), []);
  board.palette = {core: ['#2e1010', '#fff'], accent: '#aa0'};
  board.scenes[0].interactionMechanic = 'open into a leaf';
  board.motion!.sound = 'off';
  assert.ok(!validateStoryboard(board, {compareWith: previous}).warnings.some(w => w.includes('Repeat')));
  for (const scene of [null, {heroSurface: 3}, {heroSurface: 'leaf', interactionMechanic: []}]) {
    const compareWith = {...previous, scenes: [scene]} as unknown as StoryboardDoc;
    const report = validateStoryboard(board, {compareWith});
    assert.equal(report.valid, true);
    assert.ok(report.warnings.some(w => w.includes('Skipping design comparison')));
  }
});

test('labels use the more legible palette color on the actual backing', () => {
  const board = directed();
  board.palette.core = ['#121', '#fff'];
  const key = board.motion!.keys.at(-1)!;
  key.fill = '#112211';
  key.label = 'Read me';
  const render = () => renderToStaticMarkup(createElement(PremiumStage, {doc: board, frame: key.frame + 20}));
  assert.match(render(), /<text[^>]+fill="#fff"[^>]*>Read me/);
  assert.match(render(), /<text[^>]+letter-spacing="0.02em"/);
  key.fill = '#faedbc';
  assert.match(render(), /<text[^>]+fill="#121"[^>]*>Read me/);
});

test('after font loading a directed headline fits actual advances, even at equal character counts', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  const context = {
    font: '',
    measureText(text: string) {
      assert.equal(this.font, 'italic 800 100px "Example Face"');
      return {width: text.length * (text.startsWith('W') ? 100 : 24)};
    },
  };
  Object.defineProperty(globalThis, 'document', {configurable: true, value: {
    fonts: {status: 'loaded'}, createElement: () => ({getContext: () => context}),
  }});
  const size = (text: string) => renderToStaticMarkup(createElement(AutoFitText, {
    text, maxWidth: 400, maxFontSize: 80, fontFamily: '"Example Face"', fontWeight: 800,
    style: {fontStyle: 'italic'}, letterSpacingEm: 0, measureLoadedFont: true,
  }));
  assert.match(size('W'.repeat(10)), /font-size:37px/);
  assert.match(size('i'.repeat(10)), /font-size:80px/);
});

test('a directed material keeps its timbre when retimed, panned or replayed as a single Web Audio cue', () => {
  for (const type of ['paper', 'water', 'wood'] as const) {
    const cue = {type, timeSec: 0, durationSec: 0.3, seed: 29, gain: 0.42};
    const playback = synthesizeSfxBuffer([cue], 0.3);
    const edit = synthesizeSfxBuffer([
      {...cue, seed: 1, gain: 0}, {...cue, anchorFrame: 30, timeSec: 0.5},
    ], 0.8);
    assert.ok(playback.every((sample, i) => sample === edit[i + 48000]), type);
    const panned = synthesizeSfxBuffer([{...cue, pan: -1, gain: 0.25}], 0.3);
    assert.ok(playback.every((v, i) => i % 2 === 1 ? panned[i] === 0 : Math.sign(v) === Math.sign(panned[i])));
    const variant = synthesizeSfxBuffer([{...cue, seed: 42}], 0.3);
    assert.notDeepEqual(variant.slice(0, 1000), playback.slice(0, 1000));
  }
});

test('moving a paper key on the board retimes the same take and supports an explicit variation', () => {
  const board = directed();
  const plan = board.motion!;
  plan.keys = plan.keys.slice(0, 2);
  const key = plan.keys[1];
  key.sound = 'paper';
  const initial = compileMotion(board).cues[0];
  key.frame += 3;
  const later = compileMotion(board).cues[0];
  assert.equal(later.anchorFrame, initial.anchorFrame! + 3);
  assert.equal(later.seed, initial.seed);
  key.foley = {gain: 0.4, seed: 53};
  assert.ok(conforms(board));
  assert.equal(compileMotion(board).cues[0].seed, 53);
  key.foley.seed = 1.5;
  assert.equal(conforms(board), false);
  assert.throws(() => compileMotion(board));
});
