// Build the two fixed research examples with the shipped runtime and public CLI.
// The studies live outside the skill package and never drive style selection.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {cueStartSec} from '@open-mograph/engine/sfx';
import {study} from './boards.mjs';

if (!process.argv[2]) throw Error('Pass a scratch directory with the two Fontsource packages in node_modules.');
const scratch = resolve(process.argv[2]);
const root = resolve(import.meta.dirname, '../../..');
const read = (file) => readFileSync(file, 'utf8');
const shipped = read(join(root, 'dist/open-mograph-html.min.js'));
const runtimeLicense = read(join(root, 'LICENSE'));
const run = (...args) => execFileSync(process.execPath, [join(root, 'packages/cli/dist/cli.js'), ...args]);

const families = {
  bakery: ['@fontsource-variable/fraunces', 'fraunces-latin-full-normal'],
  swim: ['@fontsource/barlow-condensed', 'barlow-condensed-latin-800-italic'],
};

for (const [id, [pkg, face]] of Object.entries(families)) {
  const board = study(id);
  const dir = join(scratch, id);
  mkdirSync(join(dir, 'references'), {recursive: true});
  const type = board.direction.typography;
  const tokens = {palette: board.palette, typography: type};
  const file = join(dir, 'storyboard.json');
  const sheet = join(dir, 'cues.json');
  writeFileSync(join(dir, 'references/tokens.json'), JSON.stringify(tokens, null, 2) + '\n');
  writeFileSync(file, JSON.stringify(board, null, 2) + '\n');
  run('validate-storyboard', file, '--require-direction');
  run('design-sfx', file, '--out', sheet);
  run(
    'sfx',
    sheet,
    join(dir, 'effects.wav'),
    '--fps',
    String(board.fps),
    '--duration',
    String(board.durationInFrames / board.fps),
  );
  const cues = JSON.parse(read(sheet)).map((cue) => ({
    ...cue,
    frame: Math.round(cueStartSec(cue, board.fps) * board.fps),
  }));
  const family = join(scratch, 'node_modules', pkg);
  const font = readFileSync(join(family, 'files', face + '.woff2')).toString('base64');
  const license = read(join(family, 'LICENSE'));
  const player = read(join(import.meta.dirname, 'art', 'player.js'));
  const artwork = read(join(import.meta.dirname, 'art', id + '.js'));
  const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${board.title} · motion study</title>
<!-- ${license} -->
<!-- ${runtimeLicense} -->
<style>
@font-face{font-family:"${type.family}";font-weight:${id === 'bakery' ? '100 900' : 800};font-style:${type.style ?? 'normal'};src:url(data:font/woff2;base64,${font}) format('woff2')}
*{box-sizing:border-box}
body{margin:0;display:grid;place-items:center;background:#151515;color:white;min-height:100svh;font:500 14px/1.35 system-ui}
main{width:min(100vw,calc(100svh - 72px),1080px)} canvas{display:block;width:100%;height:auto}
footer{display:flex;gap:8px;align-items:center;padding:12px 8px}
button,input{font:inherit;cursor:pointer;color:inherit;accent-color:white}
button{background:transparent;border:1px solid #777;padding:8px 14px;border-radius:22px;white-space:nowrap}
button:hover,button:focus-visible{background:#383838}
input{width:1px;flex:1}
@media(max-width:375px),(max-height:420px){footer{gap:4px}button{padding:8px}}
</style>
<main>
<canvas id="picture" width="${board.width}" height="${board.height}" aria-label="${board.title}"></canvas>
<footer>
<button id="start">Play</button>
<input type="range" aria-label="Frame" id="scrub" value="0" min="0" max="${board.durationInFrames - 1}">
<button id="mute">Sound on</button>
<button id="download">WebM</button>
</footer>
<div role="status" id="message"></div></main>
<script>${shipped}</script>
<script>
'use strict';
const board=${JSON.stringify(board)}, tokens=${JSON.stringify(tokens)}, cues=${JSON.stringify(cues)};
${artwork}
${player}
</script></html>`;
  const output = join(dir, id + '.html');
  writeFileSync(output, html);
  console.log(output);
}
