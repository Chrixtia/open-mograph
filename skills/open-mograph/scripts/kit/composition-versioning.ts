/** Version dispatch and lossless (within the v1 JSON value model) canonical serialization. */
import {COMPOSITION_FORMAT, COMPOSITION_VERSION, validateComposition, type CompositionDocument} from './composition';

export const SUPPORTED_COMPOSITION_VERSIONS = [COMPOSITION_VERSION] as const;

export type CompositionMigrationResult = {
  valid: true; sourceVersion: number; targetVersion: typeof COMPOSITION_VERSION;
  /** Empty for a same-version migration. No implicit upgrade or downgrade. */
  steps: readonly {from: number; to: number}[];
  canonicalJson: string; document: CompositionDocument; errors: [];
} | {
  valid: false; sourceVersion: number | null; targetVersion: number; errors: string[];
};

/**
 * Snapshot only ordinary JSON data. Do not invoke getters, toJSON, or silently drop
 * non-enumerable/symbol properties. Object keys are sorted; array order is authored.
 * Bounds match the existing composition validator. Negative zero is retained.
 */
function canonicalValue(value: unknown, depth = 0, state = {count: 0, active: new Set<object>()}): string {
  if (++state.count > 1000000 || depth > 64) throw Error('Document exceeds validation limits');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return Object.is(value, -0) ? '-0' : JSON.stringify(value);
  if (!value || typeof value !== 'object') throw Error('Document must contain finite JSON values');
  if (state.active.has(value)) throw Error('Document contains a circular object');
  const array = Array.isArray(value);
  const proto = Object.getPrototypeOf(value);
  if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null)
    throw Error('Document must contain plain JSON objects and arrays');
  state.active.add(value);
  const keys = Reflect.ownKeys(value);
  const item = (key: string) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !('value' in descriptor))
      throw Error('Document contains a non-JSON property');
    return canonicalValue(descriptor.value, depth + 1, state);
  };
  let result: string;
  if (array) {
    if (keys.length !== value.length + 1 || value.length > 1000000)
      throw Error('Document contains a sparse or non-JSON array');
    result = '[' + Array.from({length: value.length}, (_, i) => item(String(i))).join(',') + ']';
  } else {
    if (keys.some(key => typeof key !== 'string')) throw Error('Document contains a non-JSON property');
    result = '{' + (keys as string[]).sort().map(key => JSON.stringify(key) + ':' + item(key)).join(',') + '}';
  }
  state.active.delete(value);
  return result;
}

/** Detach strictly ordinary finite JSON, using the same bounds as composition migration. */
export function snapshotCompositionData(input: unknown): unknown {
  return JSON.parse(canonicalValue(input));
}

/**
 * Explicitly versioned migration entry point. v1 is the first published schema,
 * so v1 -> v1 is the only supported path today. Add validated, non-destructive
 * source-to-target steps when a second real schema exists; never guess at a version.
 */
export function migrateComposition(input: unknown, targetVersion: number = COMPOSITION_VERSION): CompositionMigrationResult {
  let sourceVersion: number | null = null;
  const fail = (errors: string[]): CompositionMigrationResult => ({valid: false, sourceVersion, targetVersion, errors});
  try {
    const canonicalJson = canonicalValue(input) + '\n';
    const document = JSON.parse(canonicalJson);
    if (document?.format !== COMPOSITION_FORMAT) return fail(['Unsupported composition format; expected ' + COMPOSITION_FORMAT]);
    if (typeof document.version === 'number' && Number.isSafeInteger(document.version)) sourceVersion = document.version;
    if (sourceVersion !== COMPOSITION_VERSION)
      return fail(['Unsupported composition source version; expected explicit version ' + COMPOSITION_VERSION]);
    if (targetVersion !== COMPOSITION_VERSION)
      return fail(['Unsupported composition target version; no migration path to ' + targetVersion]);
    const validation = validateComposition(document);
    if (!validation.valid) return fail(validation.errors);
    // The serial form is a detached, semantically validated read-back of all authored values.
    if (canonicalValue(document) + '\n' !== canonicalJson) return fail(['Composition roundtrip changed authored JSON']);
    return {valid: true, sourceVersion, targetVersion, steps: [], canonicalJson, document, errors: []};
  } catch (error) {
    return fail([(error as Error).message]);
  }
}

/**
 * JSON file entry point rejects ambiguous duplicate member names (including escaped
 * spellings) before canonicalizing. JSON.parse alone would silently keep the last.
 */
export function parseUniqueJson(text: string): unknown {
  const document: unknown = JSON.parse(text);
  const stack: (Set<string> | null)[] = [];
  // JSON.parse above has already checked syntax. Walk each string once, skipping
  // escaped code units, instead of searching with an unanchored backtracking regex.
  for (let i = 0; i < text.length; i++) {
    const token = text[i];
    if (token === '{') stack.push(new Set());
    else if (token === '[') stack.push(null);
    else if (token === '}' || token === ']') stack.pop();
    else if (token === '"') {
      const start = i++;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === '\\') i++;
        i++;
      }
      // Only JSON whitespace can separate an object member name and its colon.
      let next = i + 1;
      while (next < text.length && ' \t\r\n'.includes(text[next])) next++;
      if (text[next] !== ':') continue;
      const names = stack[stack.length - 1]!;
      const key: string = JSON.parse(text.slice(start, i + 1));
      if (names.has(key)) throw Error('Duplicate JSON member name: ' + key);
      names.add(key);
    }
    if (stack.length > 65) throw Error('Document exceeds validation limits');
  }
  return document;
}

export function migrateCompositionJson(text: string, targetVersion: number = COMPOSITION_VERSION): CompositionMigrationResult {
  try {
    return migrateComposition(parseUniqueJson(text), targetVersion);
  } catch (error) {
    return {valid: false, sourceVersion: null, targetVersion, errors: [(error as Error).message]};
  }
}
