// Compare values exported by Timeline.jsx with independently authored expectations.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const expected = JSON.parse(readFileSync(new URL('expected.json', import.meta.url), 'utf8'));
const phases = ['before', 'edited', 'reopened'];
const instances = ['Early', 'Later'];
const hostFields = ['version', 'build', 'os', 'expressionEngine', 'renderer'];

function key(row) {
  return JSON.stringify([row.case, row.instance, row.parentFrame]);
}

function expectedRows(phase, schemaVersion) {
  const rows = new Map();
  for (const [scenario, sourceFps] of Object.entries(expected.sourceFps)) {
    const secondKey = scenario === 'offset' && phase !== 'before' ? 40 : 32;
    for (const [frame, early, offset, reverse] of expected.sourceClocks) {
      for (const instance of instances) {
        const sourceClock = instance === 'Early' ? early : scenario === 'reverse' ? reverse : offset;
        const progress = Math.max(0, Math.min(1, (frame - 10) / (secondKey - 10)));
        const row = {
          case: scenario,
          instance,
          parentFrame: frame,
          visible: sourceClock !== null,
          inFrame: instance === 'Early' ? 0 : 10,
          outFrame: instance === 'Early' ? 60 : scenario === 'reverse' ? 55 : 70,
          sourceSeconds: sourceClock === null ? null : sourceClock / 30,
          sourceFps,
          compFps: 30,
          childWorldX: sourceClock === null ? null : 107 + sourceClock,
          childWorldY: sourceClock === null ? null : 61,
          instanceX: instance === 'Early' ? 150 : 350 + 80 * progress,
          laterSecondKeyFrame: secondKey,
        };
        if (schemaVersion === 2) {
          const gain = 2 + Math.min(frame, 60) / 10;
          Object.assign(row, {
            expression: "effect('Base')(1) + 2 * effect('Gain')(1)",
            expressionBase: 5,
            expressionGain: gain,
            expressionRaw: 17,
            expressionValue: 5 + 2 * gain,
          });
        }
        rows.set(key(row), row);
      }
    }
  }
  return rows;
}

export function verifyTimeline(observation) {
  if (![1, 2].includes(observation?.schemaVersion) ||
      !hostFields.every(field => typeof observation[field] === 'string' &&
        observation[field].trim() && observation[field] !== 'undefined')) {
    throw new Error('Expected Timeline.jsx host metadata');
  }
  const failures = [];
  for (const phase of phases) {
    const expectedByKey = expectedRows(phase, observation.schemaVersion);
    const seen = new Set();
    if (!Array.isArray(observation[phase])) throw new Error('Missing ' + phase + ' observations');
    for (const row of observation[phase]) {
      const rowKey = key(row);
      const reference = expectedByKey.get(rowKey);
      if (!reference || seen.has(rowKey)) {
        failures.push({ phase, row: rowKey, error: reference ? 'duplicate' : 'unknown' });
        continue;
      }
      seen.add(rowKey);
      for (const [field, value] of Object.entries(reference)) {
        const actual = row[field];
        const tolerance = field === 'sourceFps' ? 0.001 : 0.0001;
        const matches = typeof value === 'number'
          ? Number.isFinite(actual) && Math.abs(value - actual) <= tolerance
          : actual === value;
        if (!matches) failures.push({ phase, row: rowKey, field, expected: value, actual });
      }
    }
    for (const rowKey of expectedByKey.keys()) {
      if (!seen.has(rowKey)) failures.push({ phase, row: rowKey, error: 'missing' });
    }
  }
  return failures;
}

function projectDigest(file) {
  const data = readFileSync(file);
  if (data.length <= 12 || data.toString('ascii', 0, 4) !== 'RIFX' || data.toString('ascii', 8, 12) !== 'Egg!') {
    throw new Error('Expected a binary After Effects project: ' + file);
  }
  return createHash('sha256').update(data).digest('hex');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node verify.mjs EVIDENCE_DIRECTORY');
    const directory = process.argv[2];
    const observation = JSON.parse(readFileSync(resolve(directory, 'Timeline-Host.json'), 'utf8').replace(/^\uFEFF/, ''));
    const failures = verifyTimeline(observation);
    const before = projectDigest(resolve(directory, 'Timeline-Before.aep'));
    const edited = projectDigest(resolve(directory, 'Timeline-Edited.aep'));
    if (before === edited) throw new Error('Timeline project bytes did not change');
    console.log(JSON.stringify({
      artifactCheck: failures.length ? 'fail' : 'pass',
      schemaVersion: observation.schemaVersion,
      hostProvenanceVerified: false,
      host: Object.fromEntries(hostFields.map(field => [field, observation[field]])),
      projectDigests: { before, edited },
      observationsPerPhase: Object.fromEntries(phases.map(phase => [phase, observation[phase].length])),
      failures,
    }, null, 2));
    if (failures.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
