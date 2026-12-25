import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test, type TestContext} from 'node:test';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
function fixture(t: TestContext, withPrecomp = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ae-bridge-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const run = (...args:string[]) => spawnSync(process.execPath, [cli,...args], {encoding:'utf8'});
  const script = (name:string) => fs.readFileSync(path.join(dir,name),'utf8');
  const importer = path.join(dir,'import.jsx');
  const editor = path.join(dir,'edit.jsx');
  const snapshotPath = path.join(dir,'snapshot.json');
  let written = '', saved = '', dialog = 'snapshot.json', alerts:string[] = [], writes = 0;
  class File {
    constructor(public fsName:string) {}
    get name(){return path.basename(this.fsName);}
    get exists(){return ['/projects/Original.aep','existing.aep','existing.json'].includes(this.fsName);}
    static saveDialog(){return dialog ? new File(dialog) : null;}
    open(){return true;}
    write(v:string){written=v;return true;}
    close(){}
  }
  class Prop {
    expressionEnabled=false;
    dimensionsSeparated=false;
    constructor(public value:any, public keys:Array<{time:number;value:any}> = []) {}
    get numKeys(){return this.keys.length;}
    keyTime(k:number){return this.keys[k-1].time;}
    keyValue(k:number){return this.keys[k-1].value;}
    setValue(v:any){this.value=v;writes++;}
    setValueAtKey(k:number,v:any){this.keys[k-1].value=v;writes++;}
  }
  const text=new Prop({text:'ORBIT 雪 " \\ \n',fontSize:196});
  const opacity=new Prop(0,[{time:0,value:0},{time:1,value:100}]);
  const position=new Prop([540,620]);
  const scale=new Prop([100,100]);
  const rotation=new Prop(0);
  const layer={
    source: undefined as CompItem | undefined,
    id:42,name:'Headline',locked:false,inPoint:0,outPoint:3,
    property(name:string) {
      if(name==='ADBE Text Properties') return {property:()=>text};
      return {property:(n:string)=>({'ADBE Opacity':opacity,'ADBE Position':position,'ADBE Scale':scale,'ADBE Rotate Z':rotation}[n])};
    },
    effects:['untouched glow']
  };
  const layers = [layer];
  class CompItem {
    id=12;name='Orbit';width=1080;height=1080;frameRate=60;duration=3;
    constructor(private items = layers) {}
    get numLayers(){return this.items.length;}
    layer(index:number){return this.items[index - 1];}
  }
  const comp=new CompItem();
  const nested = new CompItem([]);
  nested.id=13;
  nested.name='Nested';
  if (withPrecomp) layers.push({...layer,id:43,name:'Precomp',source:nested});
  const project={file:new File('/projects/Original.aep'),dirty:false,numItems:withPrecomp ? 2 : 1,item:(i:number)=>[comp,nested][i-1],save(f:File){saved=f.fsName;}};
  const app={project,beginUndoGroup(){},endUndoGroup(){}};
  const host={app,File,Folder:class {exists=false;},CompItem,alert:(s:string)=>alerts.push(s)};
  const result=run('import-ae','--out',importer);
  assert.equal(result.status,0,result.stderr);
  vm.runInNewContext(script('import.jsx'),host);
  const snapshot=JSON.parse(written);
  assert.equal(snapshot.comps[0].layers[0].properties.text.value,text.value.text);
  assert.deepEqual(snapshot.comps[0].layers[0].properties.opacity.keys,opacity.keys);
  assert.deepEqual(snapshot.comps[0].layers[0].properties.position.value,[540,620]);
  assert.equal(snapshot.comps[0].layers[0].sourceCompId,null);
  assert.equal(writes,0);
  snapshot.edits=[
    {compId:12,layerId:42,property:'name',value:'Edited title'},
    {compId:12,layerId:42,property:'text',value:'NEW 雪 " \\'},
    {compId:12,layerId:42,property:'opacity',keyIndex:2,value:66},
    {compId:12,layerId:42,property:'position',value:[600,620]}
  ];
  function generate(){
    fs.writeFileSync(snapshotPath,JSON.stringify(snapshot));
    return run('apply-ae',snapshotPath,'--out',editor);
  }
  function execute(target='Edited.aep'){
    alerts=[];dialog=target;
    vm.runInNewContext(script('edit.jsx'),host);
    return {saved,writes,alerts};
  }
  return {run,generate,execute,snapshot,project,layer,layers,text,opacity,position,editor,importer};
}

test('generated inspector records a precomp binding by item ID',t=>{
  const {snapshot} = fixture(t,true);
  assert.equal(snapshot.comps[0].layers[1].sourceCompId,snapshot.comps[1].id);
});

test('import and apply round trip using generated JSX and simulated AE host',t=>{
  const f=fixture(t);
  const r=f.generate();
  assert.equal(r.status,0,r.stderr);
  const result=f.execute();
  assert.equal(result.saved,'Edited.aep');
  assert.equal(result.writes,3);
  assert.match(result.alerts[0],/Saved edited AEP/);
  assert.equal(f.layer.name,'Edited title');
  assert.equal(f.text.value.text,'NEW 雪 " \\');
  assert.equal(f.text.value.fontSize,196);
  assert.deepEqual(f.opacity.keys,[{time:0,value:0},{time:1,value:66}]);
  assert.deepEqual(Array.from(f.position.value),[600,620]);
  assert.deepEqual(f.layer.effects,['untouched glow']);
  assert.equal(f.project.file.fsName,'/projects/Original.aep');
});

test('reject stale keys, wrong project, locked layer, existing target and cancel before changes',t=>{
  const f=fixture(t);
  assert.equal(f.generate().status,0);
  f.opacity.keys[1].value=90;
  assert.match(f.execute().alerts[0],/Stale property/);
  f.opacity.keys[1].value=100;
  f.project.file.fsName='/projects/Other.aep';
  assert.match(f.execute().alerts[0],/original project/);
  f.project.file.fsName='/projects/Original.aep';
  f.layer.locked=true;
  assert.match(f.execute().alerts[0],/locked layer/);
  f.layer.locked=false;
  assert.match(f.execute('existing.aep').alerts[0],/unused/);
  assert.deepEqual(f.execute(''),{saved:'',writes:0,alerts:[]});
  assert.equal(f.layer.name,'Headline');
});

test('CLI rejects unsupported, duplicate and malformed edits, and refuses to overwrite JSX',t=>{
  const f=fixture(t);
  const original=f.snapshot.edits.slice();
  f.snapshot.edits=[{...original[2],value:101}];
  assert.match(f.generate().stderr,/Invalid value/);
  f.snapshot.edits=[{...original[2],keyIndex:3}];
  assert.match(f.generate().stderr,/Invalid value/);
  f.snapshot.edits=[original[0],original[0]];
  assert.match(f.generate().stderr,/Duplicate edit/);
  f.snapshot.edits=[{...original[0],property:'effects'}];
  assert.match(f.generate().stderr,/Invalid edit target/);
  f.snapshot.edits=original;
  assert.equal(f.generate().status,0);
  assert.match(f.generate().stderr,/EEXIST/);
  assert.match(f.run('import-ae','--out',f.importer).stderr,/EEXIST/);
});

test('a stale stack cannot write to the wrong layer when names are identical',t=>{
  const f=fixture(t);
  const target = f.snapshot.comps[0].layers[0];
  const other = {...f.layer,id:43};
  f.layers.unshift(other);
  f.snapshot.comps[0].layers.unshift({...target,id:43,index:1});
  target.index=2;
  assert.equal(f.generate().status,0);
  f.layers.reverse();
  assert.match(f.execute().alerts[0],/Stale layer stack/);
  f.layers.shift();
  assert.match(f.execute().alerts[0],/Stale layer stack/);
  f.layers.push(f.layer);
  assert.equal(f.execute().saved,'Edited.aep');
  assert.equal(f.layer.name,'Edited title');
  assert.equal(other.name,'Headline');
});

test('CLI rejects ambiguous imported IDs before generating an edit script',t=>{
  const f=fixture(t);
  const comp=f.snapshot.comps[0];
  f.snapshot.comps.push({...comp});
  assert.match(f.generate().stderr,/duplicate composition ID/);
  f.snapshot.comps.pop();
  comp.layers.push({...comp.layers[0]});
  assert.match(f.generate().stderr,/duplicate layer ID/);
  assert.equal(fs.existsSync(f.editor),false);
});
