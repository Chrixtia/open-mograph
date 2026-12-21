// Optional integration check. Requires Playwright with Chromium, FFmpeg and FFprobe.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {mkdtempSync, rmSync, writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {chromium} = require('playwright');

async function check() {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM});
  const dir = mkdtempSync(join(tmpdir(), 'mograph-canvas-'));
  try {
    const page = await browser.newPage();
    await page.setContent('<canvas></canvas>');
    await page.addScriptTag({path: 'dist/open-mograph-html.min.js'});
    const recordings = await page.evaluate(async () => {
      const canvas = document.querySelector('canvas');
      const stage = OpenMograph.createMotionStage({
        canvas, width: 320, height: 320, fps: 30, durationInFrames: 48,
        sfxCues: [{type: 'water', frame: 6}, {type: 'wood', frame: 19}, {type: 'paper', frame: 32}],
        renderFrame(ctx, f) {
          ctx.fillStyle = 'rgb(' + f * 5 + ',50,90)';
          ctx.fillRect(0, 0, 320, 320);
        },
      });
      stage.pause();
      const files = [];
      for (const muted of [true, false]) {
        stage.setMuted(muted);
        const blob = await stage.exportWebM();
        files.push(Array.from(new Uint8Array(await blob.arrayBuffer())));
      }
      stage.destroy();
      return files;
    });
    for (const [index, data] of recordings.entries()) {
      const file = join(dir, index + '.webm');
      writeFileSync(file, Buffer.from(data));
      const {streams} = JSON.parse(execFileSync('ffprobe', [
        '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'json', file,
      ]));
      assert.equal(streams.filter(s => s.codec_type === 'video').length, 1);
      assert.equal(streams.filter(s => s.codec_type === 'audio').length, index);
      if (!index) continue;
      const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-']);
      const samples = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
      // A real-time MediaRecorder can jitter. Check contacts and gaps separately.
      for (const frame of [6, 19, 32]) {
        const start = frame * 1600;
        const hit = samples.slice(start - 3200, start + 3200).findIndex(v => Math.abs(v) > 0.02);
        assert.ok(hit >= 0, 'Missing contact at ' + frame);
        assert.ok(samples.slice(start - 6200, start - 3400).every(v => Math.abs(v) < 0.015), 'Unexpected audio before ' + frame);
        console.log('Contact', frame, 'onset offset (ms)', ((hit - 3200) / 48).toFixed(1));
      }
      assert.ok(samples.length > 1.45 * 48000, 'Lost the quiet tail');
    }
  } finally {
    await browser.close();
    rmSync(dir, {recursive: true, force: true});
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
