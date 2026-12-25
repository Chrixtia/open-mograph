import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {createOpenMographMcpServer} from '../src/tools.js';

test('MCP Server lists resources/tools and executes validate_storyboard, verify_viewport_bounds, get_style_blueprint & generate_sfx_track', async () => {
  const repoRoot = path.resolve(import.meta.dirname, '../../..');
  const server = createOpenMographMcpServer(repoRoot);
  const client = new Client({name: 'test-client', version: '1.0.0'});
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-mcp-test-'));
  try {
    const tools = await client.listTools();
    const names = tools.tools.map((t) => t.name);
    assert.ok(names.includes('get_style_blueprint'));
    assert.ok(names.includes('validate_storyboard'));
    assert.ok(names.includes('verify_viewport_bounds'));
    assert.ok(names.includes('generate_sfx_track'));
    assert.ok(names.includes('run_qa_benchmark'));

    const resources = await client.listResources();
    assert.ok(resources.resources.some((r) => r.uri === 'open-mograph://skill/core'));
    assert.ok(resources.resources.some((r) => r.uri === 'open-mograph://skill/production-team'));
    const manual = await client.readResource({uri: 'open-mograph://skill/creative-direction'});
    assert.equal(manual.contents[0].text, fs.readFileSync(path.join(repoRoot, 'skills/open-mograph/references/creative-direction.md'), 'utf8'));
    for (const name of ['designer-workflow', 'capability-matrix', 'keyframe-graph', 'keyframe-edit', 'transform-hierarchy', 'layer-management', 'motion-path', 'finished-video-starters']) {
      const uri = 'open-mograph://skill/' + name;
      assert.ok(resources.resources.some(r => r.uri === uri));
      const expected = fs.readFileSync(path.join(repoRoot, 'skills/open-mograph/references/' + name + '.md'), 'utf8');
      assert.equal((await client.readResource({uri})).contents[0].text, expected);
    }
    assert.ok(names.includes('validate_composition'));
    assert.ok(names.includes('inspect_renderer'));
    assert.ok(names.includes('migrate_composition'));
    assert.ok(resources.resources.some(r => r.uri === 'open-mograph://skill/composition-versioning'));
    const plan = await client.callTool({name:'plan_qa_frames',arguments:{durationInFrames:5,sampleCount:3}});
    assert.equal(plan.isError ?? false,false);
    assert.deepEqual(JSON.parse((plan.content as {text:string}[])[0].text),[0,2,4]);
    const invalidPlan=await client.callTool({name:'plan_qa_frames',arguments:{durationInFrames:2,sampleCount:3}});
    assert.equal(invalidPlan.isError,true);
    const golden=JSON.parse((await client.readResource({uri:'open-mograph://skill/qa-golden.json'})).contents[0].text as string);
    const tolerances=JSON.parse((await client.readResource({uri:'open-mograph://skill/qa-tolerances.json'})).contents[0].text as string);
    const compare=(candidate:unknown)=>client.callTool({name:'compare_qa_frames',arguments:{reference:golden,candidate,tolerances}});
    assert.equal((await compare(golden)).isError,false);
    const badFrame=structuredClone(golden);badFrame.frames[0].rgb[0]=255;
    assert.equal((await compare(badFrame)).isError,true);
    const composition = JSON.parse(fs.readFileSync(path.join(repoRoot, 'skills/open-mograph/references/composition-example.json'),'utf8'));
    const migrated = await client.callTool({name:'migrate_composition',arguments:{composition,targetVersion:1}});
    assert.equal(migrated.isError,false);
    const migration = JSON.parse((migrated.content as {text:string}[])[0].text);
    assert.deepEqual(JSON.parse(migration.canonicalJson),composition);
    assert.deepEqual(migration.steps,[]);
    const rejected = await client.callTool({name:'migrate_composition',arguments:{composition,targetVersion:2}});
    assert.equal(rejected.isError,true);
    assert.equal('canonicalJson' in JSON.parse((rejected.content as {text:string}[])[0].text),false);
    const rendererExample = JSON.parse(fs.readFileSync(path.join(repoRoot,'skills/open-mograph/references/renderer-example.json'),'utf8'));
    const mapped = await client.callTool({name:'inspect_renderer',arguments:{composition:rendererExample,renderer:'three',strict:true}});
    assert.equal(mapped.isError,false);
    assert.equal(JSON.parse((mapped.content as {text:string}[])[0].text).rendered,false);
    const unsupported = await client.callTool({name:'inspect_renderer',arguments:{composition,renderer:'canvas',strict:true}});
    assert.equal(unsupported.isError,true);
    assert.ok(JSON.parse((unsupported.content as {text:string}[])[0].text).diagnostics.length);
    const validComposition = await client.callTool({name:'validate_composition', arguments:{composition}});
    assert.equal(validComposition.isError, false);
    const invalidComposition = await client.callTool({name:'validate_composition', arguments:{composition:{...composition,version:2}}});
    assert.equal(invalidComposition.isError,true);
    const timed = structuredClone(composition);
    timed.compositions[0].fps=30000/1001;
    timed.compositions[0].timebase={numerator:30000,denominator:1001};
    timed.compositions[0].pixelAspectRatio=4/3;
    assert.equal((await client.callTool({name:'validate_composition',arguments:{composition:timed}})).isError,false);
    timed.compositions[0].fps=29.97;
    assert.equal((await client.callTool({name:'validate_composition',arguments:{composition:timed}})).isError,true);
    const rendererResource = (await client.readResource({uri:'open-mograph://skill/renderer-example.json'})).contents[0];
    assert.equal(rendererResource.text,fs.readFileSync(path.join(repoRoot,'skills/open-mograph/references/renderer-example.json'),'utf8'));
    const compositionSchema = await client.readResource({uri:'open-mograph://schema/composition'});
    assert.equal(compositionSchema.contents[0].text,fs.readFileSync(path.join(repoRoot,'packages/engine/src/composition.schema.json'),'utf8'));
    const scaffoldDir = path.join(tmp, 'lyrics');
    const lyric = await client.callTool({name: 'scaffold_project', arguments: {targetDir: scaffoldDir, template: 'lyric-video', style: 'fast developer console, no zoom'}});
    assert.equal(lyric.isError ?? false, false);
    assert.ok(fs.existsSync(path.join(scaffoldDir, 'word-cues.json')));
    const tokens = JSON.parse(fs.readFileSync(path.join(scaffoldDir, 'references/tokens.json'), 'utf8'));
    assert.equal(tokens.type.family, 'JetBrains Mono Variable');
    assert.deepEqual(tokens.motion, {pace: 'punchy', camera: 'fixed'});
    const withoutDirection = await client.callTool({
      name: 'validate_storyboard',
      arguments: {storyboard: {title: 'No brief'}, requireDirection: true},
    });
    assert.match((withoutDirection.content[0] as {text: string}).text, /direction/);
    const {premiumBoard} = await import('@open-mograph/engine/storyboard');
    const example = premiumBoard('ProductPulse');
    const compared = await client.callTool({
      name: 'validate_storyboard',
      arguments: {storyboard: example, compareWith: example},
    });
    assert.match((compared.content[0] as {text: string}).text, /Repeated choices.*palette.*action/);
    const teamSkill = await client.readResource({uri: 'open-mograph://skill/production-team'});
    assert.ok((teamSkill.contents[0].text as string).includes('open-mograph-production-team'));
    assert.ok((teamSkill.contents[0].text as string).includes('gate-1-stills'));

    const guideUri = 'open-mograph://skill/vfx-cgi';
    assert.ok(resources.resources.some((r) => r.uri === guideUri));
    const guide = fs.readFileSync(path.join(repoRoot, 'skills/open-mograph/references/vfx-cgi.md'), 'utf8');
    assert.equal((await client.readResource({uri: guideUri})).contents[0].text, guide);
    const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages/engine/src/storyboard.schema.json'), 'utf8'));
    const styles = path.join(repoRoot, 'skills/open-mograph/references/styles');
    const files = fs.readdirSync(styles).filter((file) => /^\d{2}-.*\.md$/.test(file)).sort();
    assert.deepEqual(schema.properties.styleId.enum, [...files.map((file) => file.slice(0, -3)), 'hybrid']);
    for (const file of files) {
      const styleId = file.slice(0, 2);
      const uri = 'open-mograph://blueprints/' + styleId;
      assert.ok(resources.resources.some((r) => r.uri === uri), uri);
      const expected = fs.readFileSync(path.join(styles, file), 'utf8');
      const result = await client.callTool({name: 'get_style_blueprint', arguments: {styleId}});
      assert.equal((result.content[0] as {text: string}).text, expected);
      assert.equal((await client.readResource({uri})).contents[0].text, expected);
    }

    const sbCall = await client.callTool({
      name: 'validate_storyboard',
      arguments: {
        storyboard: {
          title: 'MCP Test',
          fps: 60,
          width: 1280,
          height: 720,
          durationInFrames: 120,
          styleId: '02-kinetic-type-lyric',
          palette: {core: ['#F5F2EB', '#0A0A0C'], accent: '#FF3B1D'},
          scenes: [
            {id: 's1', startFrame: 0, durationInFrames: 60, heroSurface: 'kinetic-type', interactionMechanic: 'slam'},
            {id: 's2', startFrame: 60, durationInFrames: 60, heroSurface: 'brand-portal', interactionMechanic: 'wipe'},
          ],
        },
      },
    });
    assert.equal(sbCall.isError, false);

    const boundsCall = await client.callTool({
      name: 'verify_viewport_bounds',
      arguments: {
        viewportWidth: 1080,
        viewportHeight: 1080,
        safeMarginPx: 32,
        moves: [{s: 0, e: 60, dx: 0, dy: 0, zoomFactor: 1.15}],
        targets: [
          {
            label: 'center-lyric',
            frames: [10, 50],
            rect: {x: 0, y: 0, z: 0, width: 420, height: 120},
          },
        ],
      },
    });
    assert.equal(boundsCall.isError, false);

    const bp05 = await client.callTool({name: 'get_style_blueprint', arguments: {styleId: '05'}});
    assert.equal(bp05.isError ?? false, false);
    assert.ok((bp05.content[0] as {text: string}).text.includes('Style Blueprint 05'));

    const bpHtml = await client.callTool({name: 'get_style_blueprint', arguments: {styleId: 'html-canvas'}});
    assert.equal(bpHtml.isError ?? false, false);
    assert.ok((bpHtml.content[0] as {text: string}).text.includes('Single-HTML'));

    const cuesPath = path.join(tmp, 'cues.json');
    const wavPath = path.join(tmp, 'mcp-sfx.wav');
    fs.writeFileSync(cuesPath, JSON.stringify([{type: 'whoosh', timeSec: 0.2, gain: 0.8}]));
    const sfxCall = await client.callTool({
      name: 'generate_sfx_track',
      arguments: {cuesJsonPath: cuesPath, outWavPath: wavPath, durationSec: 1.0},
    });
    assert.equal(sfxCall.isError ?? false, false);
    assert.equal(fs.existsSync(wavPath), true);
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
    await client.close();
    await server.close();
  }
});

test('published MCP guide and linked examples work away from the repository', async () => {
  const {createOpenMographMcpServer} = await import('../dist/tools.js');
  const offline = fs.mkdtempSync(path.join(os.tmpdir(), 'om-mcp-installed-'));
  const server = createOpenMographMcpServer(offline);
  const client = new Client({name: 'standalone-test', version: '1.0.0'});
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await Promise.all([client.connect(a), server.connect(b)]);
    const uri = 'open-mograph://skill/vfx-cgi';
    const item = (await client.readResource({uri})).contents[0];
    assert.ok('text' in item);
    const skill = path.resolve(import.meta.dirname, '../../../skills/open-mograph');
    const manual = fs.readFileSync(path.join(skill, 'references/vfx-cgi.md'), 'utf8');
    assert.equal(item.text, manual);
    const links = [...manual.matchAll(/(?:\(|\]: )(\.\.?\/[^\s)]+)/g)].map(match => match[1]);
    assert.ok(links.includes('../assets/vfx-studies.jpg') && links.includes('../scripts/screen-key.html'));
    for (const rel of links) {
      const asset = (await client.readResource({uri: new URL(rel, uri).href})).contents[0];
      const file = fs.readFileSync(path.resolve(skill, 'references', rel));
      if ('blob' in asset) assert.equal(asset.blob, file.toString('base64'));
      else assert.equal(asset.text, file.toString('utf8'));
    }
    for (const guide of ['designer-workflow','capability-matrix','composition-schema','time-coordinate-contract','renderer-contract','keyframe-graph','keyframe-edit','transform-hierarchy','layer-management','motion-path']) {
      const resource = (await client.readResource({uri:'open-mograph://skill/'+guide})).contents[0];
      assert.equal(resource.text,fs.readFileSync(path.join(skill,'references',guide+'.md'),'utf8'));
    }
    for (const guide of ['composition-schema','time-coordinate-contract','renderer-contract','keyframe-graph','keyframe-edit','transform-hierarchy','layer-management','motion-path']) {
      const linked = (await client.readResource({uri:'open-mograph://skill/'+guide+'.md'})).contents[0];
      assert.equal(linked.text,fs.readFileSync(path.join(skill,'references',guide+'.md'),'utf8'));
    }
    const layerExample = (await client.readResource({uri:'open-mograph://skill/layer-management-example.json'})).contents[0];
    assert.equal(layerExample.text,fs.readFileSync(path.join(skill,'references/layer-management-example.json'),'utf8'));
    const hierarchyExample = (await client.readResource({uri:'open-mograph://skill/transform-hierarchy-example.json'})).contents[0];
    assert.equal(hierarchyExample.text,fs.readFileSync(path.join(skill,'references/transform-hierarchy-example.json'),'utf8'));
    const editExample = (await client.readResource({uri:'open-mograph://skill/keyframe-edit-example.json'})).contents[0];
    assert.equal(editExample.text,fs.readFileSync(path.join(skill,'references/keyframe-edit-example.json'),'utf8'));
    const graphExample = (await client.readResource({uri:'open-mograph://skill/keyframe-graph-example.json'})).contents[0];
    assert.equal(graphExample.text,fs.readFileSync(path.join(skill,'references/keyframe-graph-example.json'),'utf8'));
    const example = (await client.readResource({uri:'open-mograph://skill/composition-example.json'})).contents[0];
    assert.equal(example.text,fs.readFileSync(path.join(skill,'references/composition-example.json'),'utf8'));
    const composition = JSON.parse(example.text as string);
    const migrated = await client.callTool({name:'migrate_composition',arguments:{composition,targetVersion:1}});
    assert.equal(migrated.isError,false);
    const migration = JSON.parse((migrated.content as {text:string}[])[0].text);
    assert.deepEqual(JSON.parse(migration.canonicalJson),composition);
    assert.deepEqual(migration.steps,[]);
    const rejected = await client.callTool({name:'migrate_composition',arguments:{composition,targetVersion:2}});
    assert.equal(rejected.isError,true);
    assert.equal('canonicalJson' in JSON.parse((rejected.content as {text:string}[])[0].text),false);
    const rendererExample = (await client.readResource({uri:'open-mograph://skill/renderer-example.json'})).contents[0];
    assert.equal(rendererExample.text,fs.readFileSync(path.join(skill,'references/renderer-example.json'),'utf8'));
    const compositionSchema = (await client.readResource({uri:'open-mograph://schema/composition'})).contents[0];
    assert.equal(compositionSchema.text,fs.readFileSync(path.resolve(skill,'../../packages/engine/src/composition.schema.json'),'utf8'));
    const core = (await client.readResource({uri: 'open-mograph://skill/core'})).contents[0];
    assert.match(String(core.text), /references\/vfx-cgi\.md/);
  } finally {
    await client.close();
    await server.close();
    fs.rmdirSync(offline);
  }
});
