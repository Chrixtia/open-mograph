// Run after npm run build. CHROME_PATH selects a local Chromium installation.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.resolve(root, '../packages/cli/dist/open-mograph.mjs');
mkdirSync(path.join(root, 'out'), {recursive: true});
const out = mkdtempSync(path.join(root, 'out', 'style-proof-'));
console.log(out);
const variants = {
  push: 'studio',
  fixed: 'studio, no zoom',
  fast: 'studio, fast',
};
const imports = [];
const shots = [];
for (const [name, style] of Object.entries(variants)) {
  const dir = path.join(out, name);
  execFileSync(process.execPath, [cli, 'init', dir, '--template', 'repo-launch', '--style', style]);
  const {width, height, fps, durationInFrames} = JSON.parse(readFileSync(path.join(dir, 'storyboard.json')));
  imports.push('import {MainComp as ' + name + '} from "./' + name + '/src/MainComp";');
  shots.push(`<Composition id="${name}" component={${name}} width={${width}} height={${height}}
    fps={${fps}} durationInFrames={${durationInFrames}} />`);
}
const fonts = readFileSync(path.join(out, 'push/src/index.ts'), 'utf8').split('\n')
  .filter(line => line.startsWith("import '@fontsource"));
const entryPoint = path.join(out, 'index.tsx');
writeFileSync(entryPoint, [...fonts, ...imports, "import React from 'react';",
  "import {Composition, registerRoot} from 'remotion';", 'registerRoot(() => <>' + shots.join('') + '</>);'].join('\n'));
const serveUrl = await bundle({entryPoint, rootDir: root, enableCaching: false});
const browserExecutable = process.env.CHROME_PATH;
const puppeteerInstance = await openBrowser('chrome', {browserExecutable});
const options = {serveUrl, browserExecutable, puppeteerInstance};
const pixels = {};
const frames = [80, 184, 246, 462];
// Compare the ticket interior. Chromium can rasterize the fine SVG paths outside it differently.
const crop = '480:222:240:216';
try {
  for (const id of Object.keys(variants)) {
    const composition = await selectComposition({...options, id});
    for (const frame of frames) {
      const output = path.join(out, id + '-' + frame + '.png');
      await renderStill({...options, composition, output, frame, scale: 0.5});
      pixels[id + frame] = execFileSync('ffmpeg', [
        '-v', 'error', '-i', output, '-vf', 'crop=' + crop, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-',
      ], {maxBuffer: 2 * 1024 * 1024});
    }
  }
} finally {
  await puppeteerInstance.close({silent: true});
}

function changed(a, b) {
  let count = 0;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) count++;
  }
  return count;
}

// Antialiasing and shadows can change a few edge pixels between identical poses.
const tolerance = {sameMaxFraction: 0.005, differentMinFraction: 0.05};
const report = {};
for (const id of ['fixed', 'fast']) {
  const deltas = frames.map(frame => changed(pixels['push' + frame], pixels[id + frame]));
  report[id] = deltas;
  const fractions = deltas.map((count, i) => count / (pixels[id + frames[i]].length / 3));
  assert.ok(fractions[0] <= tolerance.sameMaxFraction, 'The opening hold should match.');
  assert.ok(fractions[1] >= tolerance.differentMinFraction, 'The selection approach should move differently.');
  if (id === 'fixed') assert.ok(fractions[2] >= tolerance.differentMinFraction, 'The fixed view should stay wide.');
  else assert.ok(fractions[2] <= tolerance.sameMaxFraction, 'Both speeds should reach the same hover state.');
  assert.ok(fractions[3] <= tolerance.sameMaxFraction, 'The lockup should match.');
}
const result = {frames, variants, crop, tolerance, changedPixelsAgainstPush: report};
writeFileSync(path.join(out, 'report.json'), JSON.stringify(result, null, 2));
console.log(result);
