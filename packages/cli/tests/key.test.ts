import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, {type TestContext} from 'node:test';
import {encodeRgba, keyScreen} from '@open-mograph/engine/vfx';
import {keyFootage} from '../src/key.js';

const cli = path.resolve(import.meta.dirname, '../dist/open-mograph.mjs');
const screen = [24, 221, 24] as const;
const tmp = (t: TestContext) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-plate-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return (...file: string[]) => path.join(dir, ...file);
};

function encode(file: string, bytes: Buffer, dims: string, format = 'rgba', extra: string[] = []) {
  execFileSync('ffmpeg', ['-nostdin','-v','error','-f','rawvideo','-framerate','30',
    '-video_size',dims,'-pix_fmt',format,'-i','pipe:0','-threads:v','1','-c:v','png',
    ...extra, file], {input:bytes});
}

function decode(file: string, fmt: string) {
  return execFileSync('ffmpeg', ['-nostdin','-v','error','-i',file,
    '-pix_fmt',fmt,'-threads:v','1','-f','rawvideo','pipe:1']);
}

test('key exports straight foreground and one exact alpha sample per numbered PNG pixel', async t => {
  const file = tmp(t);
  fs.mkdirSync(file('source'));
  const empty = Buffer.from([...screen,255, 21,195,21,255, ...screen,255, ...screen,255]);
  const first = Buffer.from([...screen,255, 21,195,21,255, 128,177,128,255, 250,17,32,128]);
  const second = Buffer.from([14,34,96,128, 99,159,99,255, 223,103,28,255, 0,0,0,0]);
  const inside = Buffer.from([255,0,0,0]);
  const outside = Buffer.from([0,0,0,127]);
  encode(file('source','%04d.png'), Buffer.concat([first,second]), '2x2', 'rgba', ['-start_number','98']);
  encode(file('empty.png'), empty, '2x2');
  encode(file('hold.png'), inside, '2x2', 'gray');
  encode(file('garbage.png'), outside, '2x2', 'gray');

  const report = await keyFootage(file('source'), file('new folder'), {screen, fps:'24000/1001',
    inside:file('hold.png'), outside:file('garbage.png'), clean:file('empty.png'), balance:.4});
  assert.equal(report.frames, 2);
  assert.equal(report.fps, '24000/1001');
  assert.equal(report.firstInputNumber, 98);
  assert.equal(report.cadence, 'constant');
  assert.deepEqual(report.sourceTimesSec, [0,.041708]);
  for (const [i, plate] of [first, second].entries()) {
    const expected = encodeRgba(keyScreen(plate, {screen, cleanPlate:empty, inside, outside, balance:.4}));
    const name = String(i).padStart(6,'0') + '.png';
    const cutout = decode(file('new folder','cutout',name), 'rgba');
    const matte = decode(file('new folder','matte',name), 'gray');
    assert.deepEqual(cutout, Buffer.from(expected));
    assert.deepEqual(matte, cutout.filter((_, j) => j % 4 === 3));
  }
  await assert.rejects(keyFootage(file('source'),file('new folder'),{screen,fps:'60'}), /Already exists/);
});

test('standalone key CLI reassembles frames spanning pipe chunks and reports variable timestamps', t => {
  const file = tmp(t);
  const frames = [0,1,2,3].map((i) => Buffer.alloc(192*161*4, Buffer.from([i*42,80,116,255])));
  encode(file('input.mov'), Buffer.concat(frames), '192x161', 'rgba',
    ['-vf','setpts=N+2*gte(N\\,2)','-fps_mode','passthrough']);
  const res = spawnSync(process.execPath,
    [cli,'key',file('input.mov'),file('out'),'--screen=#18dd18'], {encoding:'utf8'});
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stderr, /No fixed import rate confirmed/);
  const report = JSON.parse(fs.readFileSync(file('out','key.json'),'utf8'));
  assert.equal(report.frames,4);
  assert.equal(report.cadence,'nonuniform');
  assert.equal(report.fps,null);
  assert.deepEqual(report.sourceTimesSec,[0,.033333,.133333,.166667]);
  for (const [i,frame] of frames.entries()) {
    const keyed = decode(file('out','cutout',String(i).padStart(6,'0') + '.png'), 'rgba');
    assert.deepEqual(keyed,Buffer.from(encodeRgba(keyScreen(frame,{screen}))));
  }
});

test('key rejects ambiguous samples, missing frames, wrong plate size and mistyped flags', async t => {
  const file = tmp(t);
  const out = file('destination');
  const plate = file('0001.png');
  encode(plate, Buffer.from([...screen,255]), '1x1');
  encode(file('0003.png'), Buffer.alloc(8), '2x1');
  await assert.rejects(keyFootage(plate,out,{screen:[99,99,99]}), /primary/);
  await assert.rejects(keyFootage(file(),out,{screen}), /--fps/);
  await assert.rejects(keyFootage(file(),out,{screen,fps:'30'}), /without gaps/);
  await assert.rejects(keyFootage(plate,out,{screen,clean:file('0003.png')}), /dimensions/);
  const typo = spawnSync(process.execPath,
    [cli,'key',plate,out,'--screen','18dd18','--cleen',plate], {encoding:'utf8'});
  assert.equal(typo.status,1);
  assert.match(typo.stderr,/Unknown or incomplete/);
  assert.equal(fs.existsSync(out),false);
});
