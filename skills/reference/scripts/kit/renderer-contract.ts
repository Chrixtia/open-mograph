/** Read-only renderer mapping contract. It does not create layers, evaluate keys or render. */
import {validateComposition, type Composition, type CompositionDocument, type CompositionLayer,
  type CompositionProperty, type CompositionTransform} from './composition';
import {compositionToCentered3D, framesToSeconds} from './composition-space';

export const RENDERER_IDS = ['ae', 'aep', 'remotion', 'three', 'canvas'] as const;
export type RendererId = typeof RENDERER_IDS[number];
type Slot = keyof CompositionTransform;
type Numeric = number | number[];
type Mapping = {target: string; unit: string};
type Capability = {
  timeUnit: 'frame' | 'second';
  squarePixelsOnly: boolean;
  transformSlots: Readonly<Partial<Record<Slot, Mapping>>>;
  layerKinds: readonly CompositionLayer['kind'][];
  interpolation: readonly ('hold' | 'linear')[];
  evidence: 'numeric-mapping-only';
};
const visualKinds = ['solid', 'shape', 'text', 'image', 'video', 'null'] as const;
const aeSlots = {
  anchorPoint: {target: 'ADBE Transform Group/ADBE Anchor Point', unit: 'sample-px'},
  position: {target: 'ADBE Transform Group/ADBE Position', unit: 'sample-px'},
  scale: {target: 'ADBE Transform Group/ADBE Scale', unit: 'percent'},
  rotation: {target: 'ADBE Transform Group/ADBE Rotate Z', unit: 'degree-clockwise'},
  opacity: {target: 'ADBE Transform Group/ADBE Opacity', unit: 'percent'},
} as const;
const capabilities = {
  ae: {timeUnit: 'second', squarePixelsOnly: false, transformSlots: aeSlots},
  aep: {timeUnit: 'second', squarePixelsOnly: false, transformSlots: aeSlots},
  remotion: {timeUnit: 'frame', squarePixelsOnly: true, transformSlots: {
    position: {target: 'translate', unit: 'px'},
    rotation: {target: 'rotate', unit: 'degree-clockwise'},
    scale: {target: 'scale', unit: 'ratio'},
    anchorPoint: {target: 'translateLocal', unit: 'px'},
    opacity: {target: 'opacity', unit: 'ratio'},
  }},
  canvas: {timeUnit: 'second', squarePixelsOnly: true, transformSlots: {
    position: {target: 'ctx.translate', unit: 'px'},
    rotation: {target: 'ctx.rotate', unit: 'radian-clockwise'},
    scale: {target: 'ctx.scale', unit: 'ratio'},
    anchorPoint: {target: 'ctx.translateLocal', unit: 'px'},
    opacity: {target: 'ctx.globalAlpha', unit: 'ratio'},
  }},
  three: {timeUnit: 'second', squarePixelsOnly: true, transformSlots: {
    position: {target: 'pivot.position', unit: 'world-unit'},
    rotation: {target: 'pivot.rotation.z', unit: 'radian-counterclockwise'},
    scale: {target: 'pivot.scale', unit: 'ratio'},
    anchorPoint: {target: 'content.position', unit: 'world-unit'},
  }},
} as const;

export function rendererCapability(renderer: RendererId): Capability {
  if (!RENDERER_IDS.includes(renderer)) throw new RangeError('Unknown renderer: ' + renderer);
  return structuredClone({...capabilities[renderer], layerKinds: visualKinds,
    interpolation: ['hold', 'linear'] as const, evidence: 'numeric-mapping-only' as const});
}

export type RendererDiagnostic = {
  path: string;
  code: 'pixel-aspect' | 'layer-kind' | 'layer-content' | 'hierarchy' | 'matte' |
    'effect' | 'mask' | 'controller' | 'property' | 'expression' | 'transform-dimension' |
    'interpolation' | 'range' | 'time' | 'transform-slot' | 'layer-metadata';
  message: string;
};
export type MappedProperty = Mapping & {
  sourcePath: string;
  propertyId: string;
  value: Numeric;
  keys: {time: number; value: Numeric; interpolation: 'hold' | 'linear'}[];
};
type LayerMapping = {
  id: string;
  timing?: {in: number; out: number; start?: number};
  properties: MappedProperty[];
};
export type RendererReport =
  | {valid: false; errors: string[]}
  | {valid: true; contractVersion: 1; renderer: RendererId; rendered: false;
     capability: Capability; source: CompositionDocument;
     compositions: {id: string; layers: LayerMapping[]}[]; diagnostics: RendererDiagnostic[]};

const convertValue = (renderer: RendererId, slot: Slot, v: Numeric, comp: Composition): Numeric => {
  if (renderer === 'ae' || renderer === 'aep') return Array.isArray(v) ? [...v] : v;
  if (slot === 'anchorPoint') {
    const [x,y] = v as number[];
    return renderer === 'three' ? [-x/100, y/100, 0] : [-x, -y];
  }
  if (slot === 'position') {
    const [x,y] = v as number[];
    return renderer === 'three' ? [...compositionToCentered3D([x,y,0],comp,100)] : [x,y];
  }
  if (slot === 'scale') {
    const [x,y] = (v as number[]).map(n=>n/100);
    return renderer === 'three' ? [x,y,1] : [x,y];
  }
  if (slot === 'rotation') {
    const angle = v as number;
    return renderer === 'three' ? -angle*(Math.PI/180) :
      renderer === 'canvas' ? angle*(Math.PI/180) : angle;
  }
  return (v as number)/100;
};
const finiteNumeric = (v: Numeric) => Array.isArray(v) ? v.every(Number.isFinite) : Number.isFinite(v);

/** Mapping data is separate from its deep-copied source; unsupported authored data is never dropped. */
export function inspectRenderer(input: unknown, renderer: RendererId): RendererReport {
  const capability = rendererCapability(renderer);
  const validation = validateComposition(input);
  if (!validation.valid) return {valid: false, errors: validation.errors};
  const source = structuredClone(input as CompositionDocument);
  const diagnostics: RendererDiagnostic[] = [];
  const warn = (path: string, code: RendererDiagnostic['code'], message: string) =>
    diagnostics.push({path, code, message});
  const compositions = source.compositions.map((comp, ci) => {
    const cp = '/compositions/' + ci;
    const time = (frame: number) => capability.timeUnit === 'frame' ? frame : framesToSeconds(frame,comp);
    const pixelBlocked = capability.squarePixelsOnly && (comp.pixelAspectRatio ?? 1) !== 1;
    if (pixelBlocked) warn(cp+'/pixelAspectRatio','pixel-aspect','Non-square pixel mapping needs explicit resampling; transform mappings withheld.');
    if (comp.markers !== undefined) warn(cp+'/markers','layer-metadata','Composition markers are retained, not mapped.');
    const layers = comp.layers.map((layer, li): LayerMapping => {
      const lp = cp+'/layers/'+li;
      const properties: MappedProperty[] = [];
      const result: LayerMapping = {id:layer.id,properties};
      try {
        const a = time(layer.inFrame), b = time(layer.outFrame);
        if (b <= a) throw new RangeError('Mapped interval collapsed.');
        result.timing = {in:a,out:b,...(layer.startFrame === undefined ? {} : {start:time(layer.startFrame)})};
      } catch (e) { warn(lp,'time','Layer interval cannot be represented: '+(e as Error).message); }
      const kindBlocked = !capability.layerKinds.includes(layer.kind);
      if (kindBlocked) warn(lp+'/kind','layer-kind','Layer type is outside the numeric mapping subset.');
      else if (layer.kind !== 'null') warn(lp+'/kind','layer-content','Layer creation, geometry, text, media and styling are not mapped.');
      for (const key of ['groupId','solo','shy','markers'] as const) if (layer[key] !== undefined)
        warn(lp+'/'+key,'layer-metadata','Editorial/timeline metadata is retained, not mapped.');
      if (layer.parentId !== undefined) warn(lp+'/parentId','hierarchy','Parent-space transform mapping is not implemented.');
      if (layer.matte !== undefined) warn(lp+'/matte','matte','Matte compositing is not mapped.');
      for (const [i] of (layer.effects ?? []).entries()) warn(lp+'/effects/'+i,'effect','Effect stack entry is preserved, not mapped or executed.');
      for (const [i] of (layer.masks ?? []).entries()) warn(lp+'/masks/'+i,'mask','Mask is preserved, not mapped.');
      for (const [i] of (layer.controllers ?? []).entries()) warn(lp+'/controllers/'+i,'controller','Controller is preserved, not evaluated.');
      for (const [i] of layer.properties.entries()) warn(lp+'/properties/'+i,'property','Generic properties have no declared renderer semantics.');
      const transforms = Object.entries(layer.transform ?? {}) as [Slot, CompositionProperty][];
      const dimensionBlocked = transforms.some(([slot,p])=>p.valueType !== (slot === 'opacity'||slot === 'rotation'?'number':'vector2'));
      if (dimensionBlocked) warn(lp+'/transform','transform-dimension','3D or mixed-dimensional transform mapping is not implemented.');
      for (const [slot,p] of transforms) {
        const path = lp+'/transform/'+slot;
        if (p.expression) warn(path+'/expression','expression',p.expression.enabled ?
          'Enabled expression prevents mapping its authored values as an evaluated result.' : 'Disabled expression is retained in source only.');
        if (kindBlocked || pixelBlocked || dimensionBlocked || layer.parentId !== undefined || p.expression?.enabled) continue;
        const mapping = capability.transformSlots[slot];
        if (!mapping) {warn(path,'transform-slot','No generic mapping for this transform slot.'); continue;}
        const keys = p.keyframes ?? [];
        if (keys.some(k=>k.interpolation === 'bezier')) {warn(path+'/keyframes','interpolation','Bezier mapping requires handle semantics; track withheld.');continue;}
        const values = [p.value,...keys.map(k=>k.value)] as Numeric[];
        if (slot==='opacity' && values.some(v=>(v as number)<0||(v as number)>100)) {
          warn(path,'range','Opacity outside [0,100] cannot be mapped without clamping.');continue;
        }
        // Keep authored multi-turn rotations intact, but reject radian tracks whose
        // trigonometric phase no longer matches the normalized degree reference.
        if (slot === 'rotation' && (renderer === 'canvas' || renderer === 'three') &&
            values.some(v => {
              const degrees = v as number;
              const radians = degrees * (Math.PI / 180);
              const phase = (degrees % 360) * (Math.PI / 180);
              return Math.hypot(Math.cos(radians) - Math.cos(phase),
                Math.sin(radians) - Math.sin(phase)) > 1e-9;
            })) {
          warn(path,'range','Radian conversion loses rotation phase; track withheld, authored degrees preserved.');
          continue;
        }
        let value: Numeric, mappedKeys: MappedProperty['keys'];
        try {
          value = convertValue(renderer,slot,values[0],comp);
          mappedKeys = keys.map(k=>({time:time(k.frame),value:convertValue(renderer,slot,k.value as Numeric,comp),
            interpolation:k.interpolation as 'hold'|'linear'}));
          if (!finiteNumeric(value)||mappedKeys.some(k=>!finiteNumeric(k.value))) throw new RangeError('Non-finite mapped value.');
        } catch (e) {warn(path,'range','Cannot represent mapped track: '+(e as Error).message);continue;}
        if (mappedKeys.some((k,i)=>i>0&&k.time<=mappedKeys[i-1].time)) {
          warn(path+'/keyframes','time','Distinct source key times collapse in the renderer clock.');continue;
        }
        properties.push({...mapping,sourcePath:path,propertyId:p.id,value,keys:mappedKeys});
      }
      return result;
    });
    return {id:comp.id,layers};
  });
  return {valid:true,contractVersion:1,renderer,rendered:false,capability,source,compositions,diagnostics};
}
