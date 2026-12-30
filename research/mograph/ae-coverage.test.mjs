import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { auditCoverage } from './ae-coverage.mjs';

const revision = 'a'.repeat(40);
const inventory = {
  schemaVersion: 1,
  profile: { id: 'orbit', build: '24.0x55', platforms: ['windows', 'macos'], qualification: 'candidate' },
  features: [{
    id: 'text-animator',
    title: 'Text animator',
    source: 'fixture',
    owner: 'AE-04',
    operations: [{ id: 'edit', route: 'host', editable: true, dependencies: [], fixture: 'Orbit' }],
  }],
};
const evidence = {
  profile: 'orbit',
  revision,
  build: '24.0x55',
  platform: 'windows',
  feature: 'text-animator',
  operation: 'edit',
  route: 'host',
  kind: 'adobe-host',
  outcome: 'pass',
  editable: true,
  fixture: 'Orbit',
  dependencies: [],
  artifact: 'host-result.json',
  sha256: 'b'.repeat(64),
};

test('separate per-platform requirements stay open until both have evidence', () => {
  const report = auditCoverage(inventory, { evidence: [evidence], revision });
  assert.equal(report.operationEvidenceComplete, false);
  assert.equal(report.recordedPasses, 1);
  assert.equal(report.gaps[0].platform, 'macos');
  assert.equal(report.gaps[0].feature, 'text-animator');
  assert.equal(report.gaps[0].outcome, 'missing');
});

test('unknown effects and stale Adobe builds cannot count toward coverage', () => {
  const report = auditCoverage(inventory, {
    revision,
    evidence: [{ ...evidence, feature: 'unknown-effect' }, { ...evidence, build: '25.0x1' }],
  });
  assert.deepEqual(report.unknown.map(JSON.parse), [['windows', 'unknown-effect', 'edit', 'host']]);
  assert.equal(report.stale.length, 1);
  assert.equal(report.recordedPasses, 0);
});

test('duplicates, headless proof and flattened delivery cannot pass the gate', () => {
  assert.throws(() => auditCoverage({ ...inventory, features: [...inventory.features, ...inventory.features] }),
    /Duplicate feature/);
  assert.throws(() => auditCoverage(inventory, {
    evidence: [{ ...evidence, kind: 'headless' }], revision,
  }), /Adobe host artifacts/);
  assert.throws(() => auditCoverage(inventory, {
    evidence: [{ ...evidence, editable: false }], revision,
  }), /editability/);
});

test('removed and changed requirements appear in the release diff', () => {
  const previous = structuredClone(inventory);
  const edit = previous.features[0].operations[0];
  edit.fixture = 'Older Orbit';
  previous.features[0].operations.push({ ...edit, id: 'preserve' });
  const report = auditCoverage(inventory, {
    previous, revision, evidence: [evidence, { ...evidence, platform: 'macos' }],
  });
  assert.equal(report.diff.removed.length, 2);
  assert.equal(report.diff.changed.length, 2);
  assert.equal(report.operationEvidenceComplete, false);
});

test('strict CLI checks artifact bytes relative to the results file on both platforms', t => {
  const root = mkdtempSync(join(tmpdir(), 'ae-coverage-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const bundle = join(root, 'bundle');
  mkdirSync(bundle);
  const results = join(bundle, 'results.json');
  const profile = join(root, 'inventory.json');
  writeFileSync(profile, JSON.stringify(inventory));
  const cli = fileURLToPath(new URL('./ae-coverage.mjs', import.meta.url));
  const run = (strict = true) => spawnSync(process.execPath, [
    cli, profile, '--evidence', results, '--revision', revision, ...(strict ? ['--strict'] : []),
  ], { encoding: 'utf8' });
  const records = ['windows', 'macos'].map(platform => ({
    ...evidence, platform, artifact: platform + '.json',
    sha256: createHash('sha256').update(platform).digest('hex'),
  }));
  writeFileSync(results, JSON.stringify(records));
  assert.equal(run(false).status, 0);
  assert.equal(run().status, 2, 'missing host files');
  for (const row of records) writeFileSync(join(bundle, row.artifact), row.platform);
  const pass = run();
  assert.equal(pass.status, 0, pass.stderr);
  assert.equal(JSON.parse(pass.stdout).verifiedArtifacts, 2);
  writeFileSync(join(bundle, 'macos.json'), 'tampered');
  assert.match(run().stderr, /digest mismatch.*macos.json/i);
  writeFileSync(join(root, 'outside'), 'macos');
  records[1].artifact = '../outside';
  writeFileSync(results, JSON.stringify(records));
  assert.equal(run().status, 2);
  if (process.platform !== 'win32') {
    symlinkSync(join(root, 'outside'), join(bundle, 'escape'));
    records[1].artifact = 'escape';
    writeFileSync(results, JSON.stringify(records));
    assert.equal(run().status, 2);
  }
});

test('platform exclusions require a reason and remain visible in inventory diffs', () => {
  const current = structuredClone(inventory);
  const operation = current.features[0].operations[0];
  operation.exclusions = { macos: 'Importer available on Windows only' };
  const report = auditCoverage(current, { previous: inventory });
  assert.equal(report.required, 1);
  assert.equal(report.gaps[0].platform, 'windows');
  assert.deepEqual(report.diff.removed.map(JSON.parse), [['macos', 'text-animator', 'edit', 'host']]);
  assert.equal(report.excluded[0].reason, operation.exclusions.macos);
  for (const invalid of [{ linux: 'unsupported' }, { windows: '' },
    { macos: 'unsupported', windows: 'unsupported' }, [], null]) {
    operation.exclusions = invalid;
    assert.throws(() => auditCoverage(current), /exclusion/);
  }
});

test('the shipped candidate has no implicit passes and keeps platform limits explicit', () => {
  const candidate = JSON.parse(readFileSync(new URL('../../roadmap/ae-coverage-v1.json', import.meta.url)));
  const report = auditCoverage(candidate);
  assert.equal(report.recordedPasses, 0);
  assert.ok(report.gaps.every(row => row.outcome === 'missing'));
  assert.deepEqual(report.gaps.filter(row => row.feature === 'file-aaf').map(row => row.platform),
    ['windows', 'windows']);
  assert.ok(report.excluded.some(row => row.feature === 'file-omf' && row.platform === 'macos'));
  const roadmap = readFileSync(new URL('../../ROADMAP.md', import.meta.url), 'utf8');
  assert.ok(roadmap.includes(candidate.features.length + ' features'));
  assert.ok(roadmap.includes(report.required.toLocaleString('en-US') + ' required'));
});
