import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test, type TestContext} from 'node:test';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

function fixture(t: TestContext) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ae-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const demo = new URL('../../../skills/open-mograph/references/ae-demo.json', import.meta.url);
  const board = JSON.parse(fs.readFileSync(demo, 'utf8'));
  const output = path.join(dir, 'demo.jsx');
  function run() {
    const input = path.join(dir, 'board.json');
    fs.writeFileSync(input, JSON.stringify(board));
    return spawnSync(process.execPath, [fileURLToPath(new URL('../dist/cli.js', import.meta.url)),
      'export-ae', input, '--out', output], {encoding:'utf8'});
  }
  return {board, dir, output, run};
}

test('CLI emits standalone script, top-first stack and scene-relative transform timing', t => {
  const {board, dir, output, run} = fixture(t);
  const scene = board.scenes[0];
  const text = 'He said "hi"\\\n雪\u2028"); throw Error("bad")';
  const src = 'photo "雪" 100%.png';
  fs.writeFileSync(path.join(dir, src), '');
  scene.aeLayers[0].text = text;
  scene.aeLayers.push({name:'Photo', type:'image', src});
  board.durationInFrames += 60;
  board.scenes.unshift({...scene, id:'intro', heroSurface:'intro', interactionMechanic:'intro',
    durationInFrames:60, aeLayers:[scene.aeLayers[2]]});
  scene.startFrame = 60;
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(dir,'demo.report.json'),'utf8'));
  assert.equal(report.layerCount, 5);
  const script = fs.readFileSync(output,'utf8');
  const stack: any[] = [];
  const keys: string[] = [];
  const add = () => {
    const layer = {property:(name:string):any => ({
      value:{}, setValue(){}, property:layer.property, addProperty:layer.property,
      setValueAtTime:(time:number, value:unknown) => keys.push([name,time,value].join('/'))
    })};
    stack.unshift(layer);
    return layer;
  };
  let saved = false;
  class File {
    parent = {absoluteURI:'file:///demo'};
    exists: boolean;
    name = 'new.aep';
    constructor(public fsName:string) { this.exists = fsName !== 'new.aep'; }
    static saveDialog() {return new File('new.aep');}
    static encode = encodeURI;
  }
  const project = {
    items:{addComp(...args:unknown[]) {
      assert.deepEqual(args,['Orbit',1080,1080,1,4,60]);
      return {layers:{add,addShape:add,addText(s:string){assert.equal(s,text);return add();}},openInViewer(){}};
    }},
    importFile(){}, save(){saved=true;}
  };
  const app = {project:{dirty:false,numItems:0},newProject:()=>project};
  const host = {app, File, Folder:class {}, $:{fileName:output}, ParagraphJustification:{},
    ImportOptions:class {constructor(file:File){assert.equal(decodeURI(file.fsName),'file:///demo/'+src);}},
    alert:(s:string)=>assert.fail(s)};
  vm.runInNewContext(script,host);
  assert.ok(saved);
  assert.deepEqual(stack.map(l=>l.name),['Paper','Headline','Disc','Paper','Photo']);
  assert.equal(stack[1].inPoint,1);
  assert.equal(stack[1].outPoint,4);
  assert.ok(keys.includes('ADBE Opacity/1.3333333333333333/100'));
  assert.ok(keys.includes('ADBE Position/1.6/540,604'));
  saved = false;
  app.project.dirty = true;
  assert.throws(()=>vm.runInNewContext(script,host),/close your project/);
  app.project.dirty = false;
  File.saveDialog = () => new File('existing.aep');
  assert.throws(()=>vm.runInNewContext(script,host),/unused/);
  assert.equal(saved,false);
});

test('invalid storyboard and missing or unsupported layer data fail clearly', t => {
  const {board, run, output, dir} = fixture(t);
  board.fps = 0;
  assert.match(run().stderr,/Invalid fps/);
  board.fps = 60;
  const scene = board.scenes[0];
  scene.aeLayers = [];
  assert.match(run().stderr,/missing aeLayers/);
  scene.aeLayers = [{type:'image',name:'Photo',src:'gone.png',effects:['blur'],opacity:[[180,100]]},
    {type:'three'}];
  const result = run();
  assert.notEqual(result.status,0);
  for (const error of ['missing image','unsupported effects','invalid opacity','unsupported layer three'])
    assert.ok(result.stderr.includes(error), result.stderr);
  assert.ok(!fs.existsSync(output));
  assert.ok(fs.existsSync(path.join(dir,'demo.report.json')));
});

test('scene fx produce warnings and invalid board errors reach the report', t => {
  const {board, dir, run} = fixture(t);
  const report = () => JSON.parse(fs.readFileSync(path.join(dir, 'demo.report.json'), 'utf8'));
  board.scenes[0].fx = ['glow'];
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(report().warnings.join(), /unsupported scene fx: glow/);
  board.width = -1;
  assert.notEqual(run().status, 0);
  assert.match(report().errors.join(), /dimensions/);
});
