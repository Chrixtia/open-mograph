import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,readFileSync,rmSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('shared CPU fixture independently matches licensed golden and emits real frame evidence without overwriting',()=>{
  const root=fileURLToPath(new URL('../../',import.meta.url));
  const tmp=mkdtempSync(join(tmpdir(),'om-frame-qa-')), out=join(tmp,'evidence');
  try {
    const golden=join(root,'skills/open-mograph/references/qa-golden.json');
    const original=readFileSync(golden);
    const run=()=>spawnSync(process.execPath,['--import','tsx','research/mograph/qa-fixture.mjs',out],{cwd:root,encoding:'utf8'});
    const result=run();
    assert.equal(result.status,0,result.stderr);
    const report=JSON.parse(readFileSync(join(out,'report.json'),'utf8'));
    assert.equal(report.passed,true);
    assert.equal(report.frames.length,3);
    assert.deepEqual(readdirSync(out).sort(),['candidate.json','report.json',...[0,2,4].flatMap(f=>['actual','diff','golden'].map(k=>'frame-'+f+'-'+k+'.ppm'))].sort());
    for(const f of [0,2,4]){
      const actual=readFileSync(join(out,'frame-'+f+'-actual.ppm'),'utf8');
      const reference=readFileSync(join(out,'frame-'+f+'-golden.ppm'),'utf8');
      assert.equal(actual,reference);
      assert.match(actual,/^P3\n8 6\n255\n/);
      assert.equal(readFileSync(join(out,'frame-'+f+'-diff.ppm'),'utf8').split(/\s+/).filter(Boolean).slice(4).every(v=>v==='0'),true);
    }
    assert.notEqual(run().status,0);
    assert.deepEqual(readFileSync(golden),original);
  } finally {rmSync(tmp,{recursive:true,force:true});}
});
