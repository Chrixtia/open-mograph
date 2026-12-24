/** Renderer-independent affine hierarchy evaluation of composition v1. */
import {migrateComposition} from './composition-versioning';
import {compositionToSourceFrame, isLayerActiveAtFrame, type Point3} from './composition-space';
import type {Composition, CompositionLayer, CompositionProperty} from './composition';

/** Row-major 3x4 affine matrix, multiplying column points [x,y,z,1]. */
export type AffineTransform = readonly [number,number,number,number,number,number,number,number,number,number,number,number];
type NumericProperty = CompositionProperty<'number'|'vector2'|'vector3'>;
type Dimension = 2 | 3;
export type HierarchySample = {
  compositionId: string; layerId: string; frame: number; dimension: Dimension;
  local: AffineTransform; world: AffineTransform;
  /** Percent, not inherited from transform parents. */
  opacity: number;
  /** Timing/enabled flag, not a rendered visibility or occlusion prediction. */
  active: boolean;
  /** Outer-to-inner instance opacity factors; not flattened compositing. */
  instances: readonly {compositionId: string; layerId: string; frame: number; opacity: number}[];
};
const identity: AffineTransform = [1,0,0,0,0,1,0,0,0,0,1,0];
function finite(n: number): number {
  if (!Number.isFinite(n)) throw new RangeError('Non-finite transform result');
  return n === 0 ? 0 : n;
}
function affine(values: number[]): AffineTransform {
  return values.map(finite) as unknown as AffineTransform;
}
function multiply(a: AffineTransform, b: AffineTransform): AffineTransform {
  const out: number[] = [];
  for (let r=0;r<3;r++) for (let c=0;c<4;c++) {
    const i=r*4;
    out.push(a[i]*b[c]+a[i+1]*b[c+4]+a[i+2]*b[c+8]+(c===3?a[i+3]:0));
  }
  return affine(out);
}
export function mapHierarchyPoint(matrix: AffineTransform, point: Point3): Point3 {
  if (matrix.length!==12 || point.length!==3) throw new RangeError('Invalid affine matrix or point dimension');
  for (const n of [...matrix,...point]) finite(n);
  return [0,4,8].map(i=>finite(matrix[i]*point[0]+matrix[i+1]*point[1]+matrix[i+2]*point[2]+matrix[i+3])) as unknown as Point3;
}
function sampleProperty(p: NumericProperty, frame: number): number | number[] {
  if (p.expression?.enabled) throw Error('Enabled transform expression is unsupported: '+p.id);
  const keys=p.keyframes ?? [];
  if (keys.some(k=>k.interpolation==='bezier')) throw Error('Transform Bézier requires authored handles: '+p.id);
  if (!keys.length) return p.value;
  if (frame<=keys[0].frame) return keys[0].value;
  if (frame>=keys[keys.length-1].frame) return keys[keys.length-1].value;
  let lo=0,hi=keys.length-1;
  while (hi-lo>1) {
    const mid=Math.floor((lo+hi)/2);
    if (keys[mid].frame<=frame) lo=mid; else hi=mid;
  }
  const a=keys[lo], b=keys[hi];
  if (a.frame===frame || a.interpolation==='hold') return a.value;
  // Scaling the clock prevents overflow for large finite opposite-sign frames.
  const m=Math.max(Math.abs(a.frame),Math.abs(b.frame),1);
  const span=b.frame-a.frame;
  const t=Number.isFinite(span)?(frame-a.frame)/span:(frame/m-a.frame/m)/(b.frame/m-a.frame/m);
  const blend=(x:number,y:number)=>finite(x*(1-t)+y*t);
  return typeof a.value==='number' ? blend(a.value,b.value as number) :
    a.value.map((v,i)=>blend(v,(b.value as number[])[i]));
}
function localTransform(layer: CompositionLayer, frame: number, includeOpacity = true) {
  const t=layer.transform ?? {};
  const dimensions=new Set<Dimension>();
  for (const p of [t.anchorPoint,t.position,t.scale,t.rotation]) {
    if (p) dimensions.add(p.valueType==='vector3'?3:2);
  }
  if (dimensions.size>1) throw Error('Mixed transform dimensions: '+layer.id);
  const dimension: Dimension=dimensions.has(3)?3:2;
  const vector=(p: NumericProperty|undefined, fallback: number[]): number[] =>
    p ? sampleProperty(p,frame) as number[] : fallback;
  const a=vector(t.anchorPoint,[0,0,0]), p=vector(t.position,[0,0,0]), s=vector(t.scale,[100,100,100]);
  const rotation=t.rotation?sampleProperty(t.rotation,frame):0;
  const [rx,ry,rz]=typeof rotation==='number'?[0,0,rotation]:rotation;
  const trig=(deg:number)=>{const rad=(deg%360)*Math.PI/180;return [Math.cos(rad),Math.sin(rad)];};
  const [cx,sx]=trig(rx),[cy,sy]=trig(ry),[cz,sz]=trig(rz);
  const x=s[0]/100,y=s[1]/100,z=(s[2]??100)/100;
  // Rz * Ry * Rx * S; fixed parent-axis X then Y then Z.
  const matrix=affine([
    cz*cy*x,(cz*sy*sx-sz*cx)*y,(cz*sy*cx+sz*sx)*z,0,
    sz*cy*x,(sz*sy*sx+cz*cx)*y,(sz*sy*cx-cz*sx)*z,0,
    -sy*x,cy*sx*y,cy*cx*z,0,
  ]);
  const offset=mapHierarchyPoint(matrix,[a[0],a[1],a[2]??0]);
  const local=affine(matrix.map((v,i)=>i%4===3?(p[Math.floor(i/4)]??0)-offset[Math.floor(i/4)]:v));
  const opacity=includeOpacity&&t.opacity?sampleProperty(t.opacity,frame) as number:100;
  if (opacity<0 || opacity>100) throw RangeError('Sampled opacity must be within [0,100]: '+layer.id);
  return {dimension,local,opacity};
}
const compActive=(c:Composition,f:number)=>f>=0&&f<c.durationInFrames;

/** Validated detached snapshot. No expression evaluation, render execution or time remapping. */
export function compileTransformHierarchy(input: unknown) {
  const result=migrateComposition(input);
  if (!result.valid) throw Error('Invalid composition: '+result.errors.join('; '));
  const doc=result.document;
  const comps=new Map(doc.compositions.map(c=>[c.id,{comp:c,layers:new Map(c.layers.map(l=>[l.id,l]))}]));
  function get(compId:string) {
    const entry=comps.get(compId);
    if (!entry) throw Error('Unknown composition: '+compId);
    return entry;
  }
  function sample(compositionId:string, layerId:string, frame:number): HierarchySample {
    finite(frame);
    const {comp,layers}=get(compositionId);
    const layer=layers.get(layerId);
    if (!layer) throw Error('Unknown layer: '+layerId);
    if (layer.kind==='group') throw Error('Editorial group has no transform: '+layerId);
    // Iterative instead of recursion, including deeply nested valid parent chains.
    const own=localTransform(layer,frame);
    let world=own.local;
    for (let parent=layer.parentId;parent!==undefined;) {
      const l=layers.get(parent)!;
      const ancestor=localTransform(l,frame,false);
      if (ancestor.dimension!==own.dimension) throw Error('Mixed parent dimensions: '+layerId);
      world=multiply(ancestor.local,world);
      parent=l.parentId;
    }
    return {compositionId,layerId,frame,...own,world,
      active:compActive(comp,frame)&&isLayerActiveAtFrame(frame,layer),instances:[]};
  }
  /** Follow explicit precomp layer IDs from root, preserving instance clocks and placements. */
  function sampleInstance(path: readonly string[], layerId:string, rootFrame:number): HierarchySample {
    finite(rootFrame);
    if (!Array.isArray(path) || path.length>=comps.size) throw Error('Invalid instance path');
    let id=doc.rootCompositionId, frame=rootFrame, prefix=identity, active=true;
    const instances: HierarchySample['instances'][number][]=[];
    for (const instanceId of path) {
      const {comp,layers}=get(id), layer=layers.get(instanceId);
      if (layer?.kind!=='precomp'||layer.source?.kind!=='composition') throw Error('Not a precomp instance: '+instanceId);
      const source=get(layer.source.id).comp;
      const instance=sample(id,instanceId,frame);
      if (instance.dimension!==2 || (comp.pixelAspectRatio??1)!==1 || (source.pixelAspectRatio??1)!==1)
        throw Error('Nested instance evaluation requires 2D square-pixel compositions');
      prefix=multiply(prefix,instance.world);
      active=active&&instance.active;
      instances.push({compositionId:id,layerId:instanceId,frame,opacity:instance.opacity});
      frame=compositionToSourceFrame(frame,layer.startFrame??0,comp,source);
      id=source.id;
    }
    const target=sample(id,layerId,frame);
    if (instances.length&&target.dimension!==2) throw Error('Nested instance evaluation requires 2D layers');
    return {...target,world:instances.length?multiply(prefix,target.world):target.world,active:active&&target.active,instances};
  }
  return {sample,sampleInstance};
}
