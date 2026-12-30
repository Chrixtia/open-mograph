import { verifyArtifacts } from './ae-artifacts.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const platforms = new Set(['windows', 'macos']);
const operations = new Set(['inspect', 'create', 'edit', 'preserve', 'undo', 'save', 'reopen', 'render', 'export']);
const routes = new Set(['native', 'jsx', 'host']);
const outcomes = new Set(['pass', 'fail', 'blocked']);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const strings = value => Array.isArray(value) && value.every(nonempty);
const gitRevision = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function indexInventory(inventory) {
  const { profile, features } = inventory ?? {};
  requireCondition(
    inventory?.schemaVersion === 1 && nonempty(profile?.id) && nonempty(profile.build) &&
    profile.qualification === 'candidate' &&
    strings(profile.platforms) && profile.platforms.length === platforms.size &&
    new Set(profile.platforms).size === platforms.size &&
    profile.platforms.every(platform => platforms.has(platform)) &&
    Array.isArray(features) && features.length > 0,
    'Invalid AE coverage inventory or candidate profile',
  );
  const featureIds = new Set();
  const rows = new Map();
  const excluded = new Map();
  for (const feature of features) {
    requireCondition(
      nonempty(feature?.id) && nonempty(feature.title) && nonempty(feature.source) &&
      nonempty(feature.owner) && Array.isArray(feature.operations) && feature.operations.length > 0,
      'Invalid AE feature',
    );
    requireCondition(!featureIds.has(feature.id), `Duplicate feature: ${feature.id}`);
    featureIds.add(feature.id);
    for (const operation of feature.operations) {
      requireCondition(
        operations.has(operation?.id) && routes.has(operation.route) &&
        typeof operation.editable === 'boolean' && strings(operation.dependencies) &&
        nonempty(operation.fixture),
        `Invalid operation for ${feature.id}`,
      );
      const { exclusions = {} } = operation;
      requireCondition(
        exclusions && typeof exclusions === 'object' && !Array.isArray(exclusions) &&
        Object.keys(exclusions).length < platforms.size &&
        Object.entries(exclusions).every(([name, reason]) => platforms.has(name) && nonempty(reason)),
        `Invalid platform exclusion for ${feature.id}/${operation.id}`,
      );
      for (const platform of profile.platforms) {
        const key = rowKey(platform, feature.id, operation.id, operation.route);
        requireCondition(!rows.has(key) && !excluded.has(key), `Duplicate coverage row: ${key}`);
        if (Object.hasOwn(exclusions, platform)) {
          excluded.set(key, {
            platform, feature: feature.id, id: operation.id, route: operation.route,
            reason: exclusions[platform],
          });
          continue;
        }
        rows.set(key, {
          platform, feature: feature.id, id: operation.id, route: operation.route,
          editable: operation.editable, dependencies: [...operation.dependencies].sort(),
          fixture: operation.fixture,
        });
      }
    }
  }
  return { rows, excluded: [...excluded.values()] };
}

function rowKey(platform, feature, operation, route) {
  return JSON.stringify([platform, feature, operation, route]);
}

function indexEvidence(evidence, inventory, rows, revision) {
  const observed = new Map();
  const unknown = [];
  const stale = [];
  for (const result of evidence) {
    const { platform, feature, operation, route, build, outcome } = result ?? {};
    requireCondition(
      platforms.has(platform) && nonempty(feature) && operations.has(operation) &&
      routes.has(route) && nonempty(build) && outcomes.has(outcome) &&
      nonempty(result.profile) && gitRevision(result.revision),
      'Invalid AE evidence row',
    );
    if (outcome === 'pass') {
      requireCondition(
        result.kind === 'adobe-host' && nonempty(result.artifact) &&
        digest(result.sha256) && nonempty(result.fixture) &&
        strings(result.dependencies) && typeof result.editable === 'boolean',
        'Passing evidence requires Adobe host artifacts and observed editability',
      );
    }
    const key = rowKey(platform, feature, operation, route);
    const expected = rows.get(key);
    if (!expected) {
      unknown.push(key);
      continue;
    }
    if (result.profile !== inventory.profile.id || build !== inventory.profile.build ||
        result.revision !== revision) {
      stale.push(key);
      continue;
    }
    if (outcome === 'pass') {
      requireCondition(
        result.fixture === expected.fixture &&
        JSON.stringify([...result.dependencies].sort()) === JSON.stringify(expected.dependencies) &&
        (!expected.editable || result.editable),
        `Evidence does not meet fixture, dependencies or editability for ${key}`,
      );
    }
    requireCondition(!observed.has(key), `Duplicate evidence row: ${key}`);
    observed.set(key, outcome);
  }
  return { observed, unknown, stale };
}

export function auditCoverage(inventory, { previous, evidence = [], revision } = {}) {
  const { rows, excluded } = indexInventory(inventory);
  requireCondition(Array.isArray(evidence), 'AE evidence must be an array');
  requireCondition(!evidence.length || gitRevision(revision), 'Evidence requires a Git revision');
  const { observed, unknown, stale } = indexEvidence(evidence, inventory, rows, revision);
  const priorRows = previous ? indexInventory(previous).rows : rows;
  const added = [...rows.keys()].filter(key => !priorRows.has(key));
  const removed = [...priorRows.keys()].filter(key => !rows.has(key));
  const changed = [...rows.keys()].filter(key =>
    priorRows.has(key) && JSON.stringify(rows.get(key)) !== JSON.stringify(priorRows.get(key)),
  );
  const gaps = [...rows].flatMap(([key, row]) => {
    const outcome = observed.get(key);
    return outcome === 'pass' ? [] : [{ ...row, outcome: outcome ?? 'missing' }];
  });
  return {
    profile: inventory.profile,
    required: rows.size,
    recordedPasses: rows.size - gaps.length,
    operationEvidenceComplete: !gaps.length && !unknown.length && !stale.length && !removed.length,
    gaps,
    excluded,
    unknown,
    stale,
    diff: { previousProfile: previous?.profile ?? null, added, removed, changed },
  };
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: {
        previous: { type: 'string' },
        evidence: { type: 'string' },
        revision: { type: 'string' },
        strict: { type: 'boolean' },
      },
    });
    requireCondition(positionals.length === 1,
      'Usage: ae-coverage.mjs INVENTORY [--previous INVENTORY] [--evidence RESULTS --revision SHA] [--strict]');
    const evidence = values.evidence ? readJson(values.evidence) : [];
    const report = auditCoverage(readJson(positionals[0]), {
      previous: values.previous && readJson(values.previous),
      evidence,
      revision: values.revision,
    });
    report.verifiedArtifacts = values.strict && report.operationEvidenceComplete
      ? await verifyArtifacts(values.evidence, evidence)
      : null;
    console.log(JSON.stringify(report, null, 2));
    if (values.strict && !report.operationEvidenceComplete) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
