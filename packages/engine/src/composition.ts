/** Versioned editable composition data, not a renderer or expression evaluator. */
import Ajv from 'ajv';
import {compositionDurationSeconds, type FrameRate, type CompositionCanvas} from './composition-space';
import schema from './composition.schema.json' with {type: 'json'};

export const COMPOSITION_FORMAT = 'open-mograph-composition' as const;
export const COMPOSITION_VERSION = 1 as const;
export const compositionSchema = schema;
export type CompositionVector2 = [number, number];
export type CompositionVector3 = [number, number, number];
export type CompositionColor = [number, number, number, number];
export type CompositionPath = {
  closed: boolean; vertices: CompositionVector2[]; inTangents: CompositionVector2[]; outTangents: CompositionVector2[];
};
type Values = {
  number: number; vector2: CompositionVector2; vector3: CompositionVector3;
  color: CompositionColor; boolean: boolean; text: string; path: CompositionPath;
};
export type CompositionValueType = keyof Values;
export type CompositionExpression = {
  language: 'after-effects' | 'open-mograph'; source: string; enabled: boolean;
  bindings?: {name: string; layerId: string; propertyId: string}[];
};
export type CompositionProperty<K extends CompositionValueType = CompositionValueType> = {
  [V in K]: {
    id: string; name?: string; matchName?: string; valueType: V; value: Values[V];
    keyframes?: {frame: number; value: Values[V]; interpolation: 'hold' | 'linear' | 'bezier'}[];
    expression?: CompositionExpression;
  };
}[K];
export type CompositionTransform = {
  anchorPoint?: CompositionProperty<'vector2' | 'vector3'>;
  position?: CompositionProperty<'vector2' | 'vector3'>;
  scale?: CompositionProperty<'vector2' | 'vector3'>;
  rotation?: CompositionProperty<'number' | 'vector3'>;
  opacity?: CompositionProperty<'number'>;
};
export type CompositionEffect = {id: string; matchName: string; name?: string; enabled: boolean; parameters: CompositionProperty[]};
export type CompositionMask = {
  id: string; name?: string; mode: 'add' | 'subtract' | 'intersect' | 'none';
  inverted?: boolean; path: CompositionProperty<'path'>; properties?: CompositionProperty[];
};
export type CompositionAsset = {id: string; kind: 'image' | 'video' | 'audio' | 'font' | 'model'; name?: string; uri: string; sha256?: string};
export type CompositionMarker = {id: string; frame: number; durationInFrames?: number; label?: string};
export type CompositionLayer = {
  id: string; name: string;
  kind: 'solid' | 'shape' | 'text' | 'image' | 'video' | 'audio' | 'model' | 'precomp' | 'null' | 'camera' | 'light' | 'adjustment' | 'group';
  inFrame: number; outFrame: number; startFrame?: number; enabled?: boolean; locked?: boolean;
  solo?: boolean; shy?: boolean; groupId?: string; markers?: CompositionMarker[];
  source?: {kind: 'asset' | 'composition'; id: string}; parentId?: string;
  transform?: CompositionTransform; properties: CompositionProperty[];
  effects?: CompositionEffect[]; masks?: CompositionMask[];
  matte?: {layerId: string; mode: 'alpha' | 'alpha-inverted' | 'luma' | 'luma-inverted'};
  controllers?: CompositionProperty[];
};
export type Composition = FrameRate & CompositionCanvas & {
  id: string; name: string; durationInFrames: number;
  markers?: CompositionMarker[];
  /** Ordered front to back. */
  layers: CompositionLayer[];
};
export type CompositionDocument = {
  format: typeof COMPOSITION_FORMAT; version: typeof COMPOSITION_VERSION; title: string;
  rootCompositionId: string; assets: CompositionAsset[]; compositions: Composition[];
};
export type CompositionValidation = {valid: boolean; errors: string[]};

// Lazily compile once; merely importing motion math does not compile a schema.
let shapeCheck: ReturnType<Ajv['compile']> | undefined;
const assetKinds = new Set(['image', 'video', 'audio', 'model']);

/** Protect the API on non-JSON input as well as files parsed from JSON. */
function jsonTreeError(input: unknown): string | undefined {
  const stack: {value: unknown; depth: number; exit?: boolean}[] = [{value: input, depth: 0}];
  const active = new Set<object>();
  let count = 0;
  while (stack.length) {
    const {value, depth, exit} = stack.pop()!;
    if (exit) { active.delete(value as object); continue; }
    if (++count > 1000000 || depth > 64) return 'Document exceeds validation limits';
    if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value))) continue;
    if (!value || typeof value !== 'object') return 'Document must contain finite JSON values';
    if (active.has(value)) return 'Document contains a circular object';
    if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
      return 'Document must contain plain JSON objects';
    const entries = Object.entries(value);
    if (Array.isArray(value) && entries.length !== value.length) return 'Document contains a sparse or non-JSON array';
    active.add(value);
    stack.push({value, depth, exit: true});
    for (const [, child] of entries) stack.push({value: child, depth: depth + 1});
  }
  return undefined;
}

function indexById<T extends {id: string}>(items: T[], label: string, errors: string[]): Map<string, T> {
  const index = new Map<string, T>();
  for (const item of items) {
    if (index.has(item.id)) errors.push(label + ': duplicate id ' + item.id);
    else index.set(item.id, item);
  }
  return index;
}

/** Kahn traversal: bounded stack even for long chains; missing IDs reported separately. */
function checkCycles(edges: Map<string, string[]>, label: string, errors: string[]): void {
  const degree = new Map([...edges.keys()].map(id => [id, 0]));
  for (const refs of edges.values()) for (const ref of refs)
    if (degree.has(ref)) degree.set(ref, degree.get(ref)! + 1);
  const ready = [...degree].filter(([, n]) => n === 0).map(([id]) => id);
  let count = 0;
  while (ready.length) {
    const id = ready.pop()!;
    count++;
    for (const ref of edges.get(id)!) if (degree.has(ref)) {
      const n = degree.get(ref)! - 1;
      degree.set(ref, n);
      if (n === 0) ready.push(ref);
    }
  }
  if (count !== edges.size) errors.push(label + ': dependency cycle');
}

function layerProperties(layer: CompositionLayer): CompositionProperty[] {
  return [
    ...layer.properties, ...Object.values(layer.transform ?? {}), ...(layer.controllers ?? []),
    ...(layer.effects ?? []).flatMap(effect => effect.parameters),
    ...(layer.masks ?? []).flatMap(mask => [mask.path, ...(mask.properties ?? [])]),
  ];
}

function checkProperty(p: CompositionProperty, label: string, errors: string[]): void {
  let previous = -Infinity;
  for (const key of p.keyframes ?? []) {
    if (key.frame <= previous) errors.push(label + ': keyframe frames must be strictly increasing');
    previous = key.frame;
  }
  if (p.valueType === 'path') {
    for (const v of [p.value, ...(p.keyframes ?? []).map(k => k.value)])
      if (v.vertices.length !== v.inTangents.length || v.vertices.length !== v.outTangents.length)
        errors.push(label + ': path vertex and tangent counts differ');
  }
  if (p.expression?.enabled && !p.expression.source.trim()) errors.push(label + ': enabled expression is empty');
  const names = new Set<string>();
  for (const binding of p.expression?.bindings ?? []) {
    if (names.has(binding.name)) errors.push(label + ': duplicate expression binding ' + binding.name);
    names.add(binding.name);
  }
}

/** Validate shape, identity and graph relationships without mutating or evaluating the document. */
export function validateComposition(input: unknown): CompositionValidation {
  const problem = jsonTreeError(input);
  if (problem) return {valid: false, errors: [problem]};
  shapeCheck ??= new Ajv({allErrors: false, strict: true, ownProperties: true}).compile(compositionSchema);
  if (!shapeCheck(input)) return {valid: false, errors: (shapeCheck.errors ?? []).map(e => (e.instancePath || '/') + ': ' + e.message)};
  const doc = input as CompositionDocument;
  const errors: string[] = [];
  const assets = indexById(doc.assets, 'assets', errors);
  const comps = indexById(doc.compositions, 'compositions', errors);
  if (!comps.has(doc.rootCompositionId)) errors.push('rootCompositionId: missing composition ' + doc.rootCompositionId);
  const precompEdges = new Map<string, string[]>();
  for (const comp of doc.compositions) {
    const label = 'composition ' + comp.id;
    try { compositionDurationSeconds(comp); }
    catch (error) { errors.push(label + ': ' + (error as Error).message); }
    const layers = indexById(comp.layers, label + ' layers', errors);
    indexById(comp.markers ?? [], label + " markers", errors);
    const groupEdges = new Map<string, string[]>();
    const layerEdges = new Map<string, string[]>();
    const propIndexes = new Map<string, Map<string, CompositionProperty>>();
    const precomps: string[] = [];
    for (const layer of comp.layers) {
      const l = label + '/layer ' + layer.id;
      if (layer.outFrame <= layer.inFrame) errors.push(l + ': outFrame must be greater than inFrame');
      const refs = [layer.parentId, layer.matte?.layerId].filter((v): v is string => v !== undefined);
      for (const id of refs) if (!layers.has(id)) errors.push(l + ': missing parent/matte layer ' + id);
      layerEdges.set(layer.id, refs);
      for (const id of refs) if (layers.get(id)?.kind === 'group') errors.push(l + ': editorial group cannot be a transform parent or matte');
      groupEdges.set(layer.id, layer.groupId === undefined ? [] : [layer.groupId]);
      if (layer.groupId !== undefined && layers.get(layer.groupId)?.kind !== 'group')
        errors.push(l + ': groupId must reference an editorial group in the same composition');
      if (layer.kind === 'group' && (layer.parentId !== undefined || layer.matte || layer.transform ||
          layer.properties.length || layer.effects?.length || layer.masks?.length || layer.controllers?.length || layer.solo !== undefined))
        errors.push(l + ': editorial group cannot contain render properties or solo metadata');
      indexById(layer.markers ?? [], l + ' markers', errors);
      const source = layer.source;
      if (layer.kind === 'precomp') {
        if (source?.kind !== 'composition' || !comps.has(source.id))
          errors.push(l + ': precomp needs an existing composition source');
        else precomps.push(source.id);
      } else if (assetKinds.has(layer.kind)) {
        if (source?.kind !== 'asset' || assets.get(source.id)?.kind !== layer.kind)
          errors.push(l + ': missing or incompatible asset source');
      } else if (source) errors.push(l + ': unexpected source for ' + layer.kind);
      indexById(layer.effects ?? [], l + ' effects', errors);
      indexById(layer.masks ?? [], l + ' masks', errors);
      const properties = layerProperties(layer);
      propIndexes.set(layer.id, indexById(properties, l + ' properties', errors));
      for (const p of properties) checkProperty(p, l + '/property ' + p.id, errors);
    }
    // Parent and matte dependencies share a graph; even mixed cycles are invalid.
    checkCycles(groupEdges, label + " editorial groups", errors);
    checkCycles(layerEdges, label + ' parent/matte', errors);
    const propertyEdges = new Map<string, string[]>();
    const propertyKey = (layerId: string, propertyId: string) => JSON.stringify([layerId, propertyId]);
    for (const [layerId, properties] of propIndexes) for (const p of properties.values()) {
      const refs: string[] = [];
      for (const binding of p.expression?.bindings ?? []) {
        if (!propIndexes.get(binding.layerId)?.has(binding.propertyId))
          errors.push(label + '/layer ' + layerId + '/property ' + p.id + ': missing expression binding target');
        else if (p.expression?.enabled) refs.push(propertyKey(binding.layerId, binding.propertyId));
      }
      propertyEdges.set(propertyKey(layerId, p.id), refs);
    }
    checkCycles(propertyEdges, label + ' expression bindings', errors);
    precompEdges.set(comp.id, precomps);
  }
  checkCycles(precompEdges, 'precompositions', errors);
  return {valid: errors.length === 0, errors};
}
