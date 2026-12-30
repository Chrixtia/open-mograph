/** Atomic, non-destructive composition v1 structural edits; no native file or render execution. */
import {migrateComposition, snapshotCompositionData} from './composition-versioning';
import {isLayerActiveAtFrame} from './composition-space';
import type {CompositionDocument, Composition, CompositionLayer, CompositionAsset, CompositionMarker} from './composition';

type LayerPatch = Partial<Pick<CompositionLayer,'name'|'inFrame'|'outFrame'>> & {
  [K in 'startFrame'|'enabled'|'locked'|'solo'|'shy'|'groupId'|'parentId'|'source'|'matte'|'markers']?: NonNullable<CompositionLayer[K]> | null;
};
export type CompositionEdit =
  | {op:'add-composition'; composition:Composition}
  | {op:'remove-composition'; compositionId:string}
  | {op:'set-root'; compositionId:string}
  | {op:'set-composition'; compositionId:string; patch:{name?:string; markers?:CompositionMarker[]|null}}
  | {op:'add-asset'; asset:CompositionAsset}
  | {op:'remove-asset'; assetId:string}
  | {op:'add-layer'; compositionId:string; layer:CompositionLayer; index:number}
  | {op:'remove-layer'; compositionId:string; layerId:string}
  | {op:'move-layer'; compositionId:string; layerId:string; index:number}
  | {op:'set-layer'; compositionId:string; layerId:string; patch:LayerPatch};

function snapshot(input:unknown): CompositionDocument {
  const r=migrateComposition(input);
  if(!r.valid) throw Error('Invalid composition: '+r.errors.join('; '));
  return r.document;
}
function object(v:unknown): Record<string,unknown> {
  if(!v || typeof v!=='object' || Array.isArray(v)) throw Error('Expected edit object');
  return v as Record<string,unknown>;
}
function fields(v:Record<string,unknown>, allowed:string[], required=allowed) {
  if(Object.keys(v).some(k=>!allowed.includes(k)) || required.some(k=>!Object.hasOwn(v,k)))
    throw Error('Invalid edit fields');
}
function id(v:unknown): string {
  if(typeof v!=='string' || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v)) throw Error('Invalid edit ID');
  return v;
}
function find<T extends {id:string}>(list:T[], value:unknown): number {
  const key=id(value), i=list.findIndex(x=>x.id===key);
  if(i<0) throw Error('Unknown ID: '+key);
  return i;
}
function unique<T extends {id:string}>(list:T[], value:unknown): void {
  const key=id(object(value).id);
  if(list.some(x=>x.id===key)) throw Error('Duplicate ID: '+key);
}
function index(v:unknown,max:number): number {
  if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>max) throw Error('Invalid stack index');
  return v;
}
function patch(target:object, value:unknown, allowed:string[], optional:string[]) {
  const p=object(value);
  fields(p,allowed,[]);
  if(!Object.keys(p).length) throw Error('Empty edit patch');
  const t=target as Record<string,unknown>;
  for(const [k,v] of Object.entries(p)) {
    if(v===null) {
      if(!optional.includes(k)) throw Error('Required field cannot be cleared: '+k);
      delete t[k];
    } else t[k]=v;
  }
}
const layerOptional=['startFrame','enabled','locked','solo','shy','groupId','parentId','source','matte','markers'];
/** Apply ordered operations, validate each resulting document shape and all final references.
 * Intentional changes to a dependency may require an ordered batch, but no invalid intermediate
 * graph is accepted: remove dependents/clear references first, add sources before references.
 */
export function editCompositionDocument(input:unknown, edits:readonly CompositionEdit[]): CompositionDocument {
  let d=snapshot(input);
  const plan=snapshotCompositionData(edits);
  if(!Array.isArray(plan)||!plan.length||plan.length>1000) throw Error('Expected 1–1000 edit operations');
  // Intermediate validation makes every operation well-defined, rather than allowing
  // malformed transient layers to be inserted and removed without validation.
  for(const raw of plan) {
    const e=object(raw);
    switch(e.op) {
      case 'add-composition': fields(e,['op','composition']);unique(d.compositions,e.composition);d.compositions.push(e.composition as Composition);break;
      case 'remove-composition': {
        fields(e,['op','compositionId']);const i=find(d.compositions,e.compositionId);
        if(d.compositions[i].layers.some(l=>l.locked)) throw Error('Composition contains locked layers');
        d.compositions.splice(i,1);break;
      }
      case 'set-root': fields(e,['op','compositionId']);d.rootCompositionId=id(e.compositionId);break;
      case 'set-composition': fields(e,['op','compositionId','patch']);patch(d.compositions[find(d.compositions,e.compositionId)],e.patch,['name','markers'],['markers']);break;
      case 'add-asset': fields(e,['op','asset']);unique(d.assets,e.asset);d.assets.push(e.asset as CompositionAsset);break;
      case 'remove-asset': fields(e,['op','assetId']);d.assets.splice(find(d.assets,e.assetId),1);break;
      case 'add-layer': {
        fields(e,['op','compositionId','layer','index']);
        const layers=d.compositions[find(d.compositions,e.compositionId)].layers;
        unique(layers,e.layer);layers.splice(index(e.index,layers.length),0,e.layer as CompositionLayer);break;
      }
      case 'remove-layer': case 'move-layer': case 'set-layer': {
        const op=e.op;
        fields(e,['op','compositionId','layerId',...(op==='move-layer'?['index']:op==='set-layer'?['patch']:[])]);
        const layers=d.compositions[find(d.compositions,e.compositionId)].layers;
        const i=find(layers,e.layerId), l=layers[i];
        if(l.locked && !(op==='set-layer' && Object.keys(object(e.patch)).length===1 && object(e.patch).locked===false))
          throw Error('Locked layer: '+l.id);
        if(op==='remove-layer') layers.splice(i,1);
        else if(op==='move-layer') {const j=index(e.index,layers.length-1);layers.splice(i,1);layers.splice(j,0,l);}
        else patch(l,e.patch,['name','inFrame','outFrame',...layerOptional],layerOptional);
        break;
      }
      default: throw Error('Unknown composition edit operation');
    }
    d=snapshot(d);
  }
  return d;
}
/** Timeline metadata only: candidate visibility before mattes, effects, media and rendering.
 * Solo is composition-local; shy is an editor listing filter; neither inherits through groups.
 */
export function inspectLayerStack(input:unknown, compositionId:string, frame:number, hideShy=false) {
  if(!Number.isFinite(frame)||typeof hideShy!=='boolean') throw Error('Invalid stack inspection options');
  const doc=snapshot(input), c=doc.compositions[find(doc.compositions,compositionId)];
  const hasSolo=c.layers.some(l=>l.kind!=='group'&&l.solo===true);
  return c.layers.map((l,index)=>{
    const active=frame>=0&&frame<c.durationInFrames&&isLayerActiveAtFrame(frame,l);
    return {id:l.id,index,kind:l.kind,groupId:l.groupId,locked:l.locked===true,solo:l.solo===true,shy:l.shy===true,
      listed:!hideShy||l.shy!==true,active,
      previewCandidate:l.kind!=='group'&&active&&(!hasSolo||l.solo===true)};
  });
}
