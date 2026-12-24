import {graphTiming, validateKeyframeGraph, type GraphEase, type GraphSide, type KeyframeGraph} from './keyframe-graph';

/** Numeric spatial-path evaluation. Orientation is a tangent, not a full 3D rotation rig. */
export type MotionPathPoint = {
  distance: number; segmentIndex: number; parameter: number;
  position: number[]; tangent: number[] | null; angleDegrees: number | null;
};
export type MotionPathFrame = MotionPathPoint & {frame: number; speed: number; velocity: number[] | null};
type Segment = {
  start: number[]; end: number[]; delta: number[]; out: number[]; incoming: number[];
  linear: boolean; timing: GraphEase; scale: number; length: number;
  stationary: number[]; stationaryDistances: number[];
};
const reject = (message: string): never => {throw new RangeError(message);};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function derivative(s: Segment, t: number): number[] {
  if (s.linear) return [...s.delta];
  const q = 1-t;
  // Adjacent-control differences avoid cancellation of large absolute positions.
  return s.delta.map((d,i) => 3*(q*q*s.out[i]+2*q*t*(d+s.incoming[i]-s.out[i])-t*t*s.incoming[i]));
}
function position(s: Segment, t: number): number[] {
  if (t === 0) return [...s.start];
  if (t === 1) return [...s.end];
  const q = 1-t;
  return s.start.map((v,i) => v+(s.linear ? t*s.delta[i] :
    3*q*q*t*s.out[i]+3*q*t*t*(s.delta[i]+s.incoming[i])+t*t*t*s.delta[i]));
}

// Split at interior zeros of the vector derivative. Quadrature alone can miss
// a narrow reversal near an interval boundary, falsely converging across a cusp.
function stationaryParameters(s: Segment): number[] {
  if (s.linear) return [];
  const coefficients=s.delta.map((d,i)=>{
    const a=s.out[i], b=d+s.incoming[i]-a, c=-s.incoming[i];
    return [a-2*b+c,2*(b-a),a];
  });
  const largest=(v:number[])=>Math.max(...v.map(Math.abs));
  const [a,b,c]=coefficients.reduce((best,v)=>largest(v)>largest(best)?v:best);
  const size=Math.max(Math.abs(a),Math.abs(b),Math.abs(c));
  if(size===0)return [];
  // The stable quadratic formula avoids cancellation at roots near endpoints.
  let roots:number[]=[];
  if(Math.abs(a)<=Number.EPSILON*size){if(b!==0)roots=[-c/b];}
  else {
    const discriminant=b*b-4*a*c;
    if(discriminant>=0){
      const q=-.5*(b+(b<0?-1:1)*Math.sqrt(discriminant));
      roots=q===0?[-b/(2*a)]:[q/a,c/q];
    }
  }
  return [...new Set(roots.filter(t=>t>0&&t<1&&
    Math.hypot(...derivative(s,t))<=64*Number.EPSILON*s.scale))].sort((x,y)=>x-y);
}

// Eight-point Gaussian quadrature, adaptive comparison against two half intervals.
// Bounded work; reject nonconvergence instead of silently publishing dubious length.
const nodes = [0.1834346424956498,0.525532409916329,0.7966664774136267,0.9602898564975363];
const weights = [0.362683783378362,0.3137066458778873,0.2223810344533745,0.1012285362903763];
function integrate(s: Segment, end: number): number {
  if (end === 0) return 0;
  if (s.linear) return s.scale*end;
  let calls = 0;
  const quad = (a: number,b: number) => {
    if (++calls > 8192) return reject('Path arc-length integration budget exceeded');
    const mid = (a+b)/2, half = (b-a)/2;
    return half*nodes.reduce((sum,x,i) => sum+weights[i]*(
      Math.hypot(...derivative(s,mid-half*x))+Math.hypot(...derivative(s,mid+half*x))),0);
  };
  const solve = (a: number,b: number,whole: number,tol: number,depth: number): number => {
    const m=(a+b)/2, l=quad(a,m), r=quad(m,b);
    if (Math.abs(l+r-whole) <= tol) return l+r;
    if (depth === 40) return reject('Path arc-length integration did not converge');
    return solve(a,m,l,tol/2,depth+1)+solve(m,b,r,tol/2,depth+1);
  };
  const bounds=[0,...s.stationary.filter(t=>t<end),end];
  let length=0;
  for(let i=1;i<bounds.length;i++){
    const a=bounds[i-1],b=bounds[i];
    length+=solve(a,b,quad(a,b),s.scale*1e-10/(bounds.length-1),0);
  }
  return length;
}
function prepare(input: unknown) {
  const graph = validateKeyframeGraph(input);
  const {keys,segments} = graph, dim=keys[0].value.length;
  if (dim < 2 || keys.length < 2 || keys.length > 257) return reject('Expected 2D/3D path with 2–257 keys');
  const cumulative = [0];
  const pieces = segments.map((spec,i): Segment => {
    if (spec.mode !== 'linear' && spec.mode !== 'spatial-bezier') return reject('Motion paths require linear or spatial-bezier segments');
    const start=keys[i].value, end=keys[i+1].value, delta=end.map((v,d)=>v-start[d]);
    const linear=spec.mode==='linear';
    const out=spec.mode==='spatial-bezier'?spec.outOffset:delta.map(d=>d/3);
    const incoming=spec.mode==='spatial-bezier'?spec.inOffset:delta.map(d=>-d/3);
    const scale=linear?Math.hypot(...delta):Math.hypot(...out)+Math.hypot(...delta.map((v,d)=>v+incoming[d]-out[d]))+Math.hypot(...incoming);
    const s: Segment={start,end,delta,out,incoming,linear,timing:spec.mode==='spatial-bezier'?spec.timing:'linear',scale,length:0,stationary:[],stationaryDistances:[]};
    s.stationary=stationaryParameters(s);
    s.length=integrate(s,1);
    s.stationaryDistances=s.stationary.map(t=>integrate(s,t));
    if (!Number.isFinite(s.length) || s.length < 1e-8 || cumulative[i]+s.length<=cumulative[i])
      return reject('Path segment length is zero or below supported numeric resolution');
    cumulative.push(cumulative[i]+s.length);
    return s;
  });
  return {graph,pieces,cumulative,dim};
}

function invert(s: Segment,d: number): number {
  if (d<=0) return 0;
  if (d>=s.length) return 1;
  if (s.linear) return d/s.length;
  // Snap only at roundoff-scale distance from a known stationary point.
  // An inverse arc-length search is ill-conditioned exactly at these points.
  for(let i=0;i<s.stationary.length;i++){
    if(Math.abs(d-s.stationaryDistances[i])<=64*Number.EPSILON*s.scale)return s.stationary[i];
  }
  let lo=0,hi=1, t=d/s.length;
  for (let i=0;i<48;i++) {
    const length=integrate(s,t);
    if (length===d) return t;
    if (length<d) lo=t; else hi=t;
    t=(lo+hi)/2;
  }
  return t;
}
function locate(bounds: number[],value: number,side: GraphSide): number {
  let lo=0,hi=bounds.length-1;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(bounds[mid]<value)lo=mid+1;else hi=mid;}
  return bounds[lo]===value&&side==='right'&&lo<bounds.length-1?lo:Math.max(0,lo-1);
}
function checkSample(value: number,side: GraphSide) {
  if (!Number.isFinite(value)||(side!=='left'&&side!=='right')) return reject('Invalid path sample');
}

/** Reparameterize each spatial segment by arc length; preserve authored key times and easing. */
export function compileMotionPath(input: unknown) {
  const {graph,pieces,cumulative,dim}=prepare(input);
  const frames=graph.keys.map(k=>k.frame), total=cumulative[cumulative.length-1];
  const at=(i:number,local:number): MotionPathPoint=>{
    const s=pieces[i], d=clamp(local,0,s.length), t=invert(s,d), v=derivative(s,t), magnitude=Math.hypot(...v);
    // At a collapsed endpoint handle, the limiting tangent comes from the
    // first nonzero control displacement on that side, not an arbitrary axis.
    let direction=v, norm=magnitude;
    if(norm===0&&(t===0||t===1)){
      const alternatives=t===0?[s.delta.map((d,j)=>d+s.incoming[j]),s.delta]:
        [s.delta.map((d,j)=>d-s.out[j]),s.delta];
      for(const candidate of alternatives){const size=Math.hypot(...candidate);if(size>0){direction=candidate;norm=size;break;}}
    }
    const tangent=norm===0||(t>0&&t<1&&norm<=s.scale*1e-10)?null:direction.map(n=>n/norm);
    return {distance:cumulative[i]+d,segmentIndex:i,parameter:t,position:position(s,t),tangent,
      angleDegrees:dim===2&&tangent?Math.atan2(tangent[1],tangent[0])*180/Math.PI:null};
  };
  const sampleDistance=(distance:number,side:GraphSide='right')=>{
    checkSample(distance,side);
    const d=clamp(distance,0,total), i=locate(cumulative,d,side);
    return at(i,d===cumulative[i+1]?pieces[i].length:d-cumulative[i]);
  };
  return {
    length:total,
    // Detached report arrays: callers cannot mutate the compiled path.
    segmentLengths:pieces.map(s=>s.length),
    sampleDistance,
    sampleProgress(progress:number,side:GraphSide='right'):MotionPathPoint {
      checkSample(progress,side);
      return sampleDistance(clamp(progress,0,1)*total,side);
    },
    sampleFrame(frame:number,side:GraphSide='right'):MotionPathFrame {
      checkSample(frame,side);
      const f=clamp(frame,frames[0],frames[frames.length-1]), i=locate(frames,f,side);
      const dt=frames[i+1]-frames[i], u=(f-frames[i])/dt, s=pieces[i], timing=graphTiming(s.timing,u);
      const p=at(i,timing.value*s.length);
      const speed=frame!==f?0:s.length/dt*timing.velocity;
      return {...p,frame,speed,velocity:speed===0?Array<number>(dim).fill(0):p.tangent?.map(n=>n*speed)??null};
    },
  };
}

/** Retime selected interior indices between fixed neighbors according to path length.
 * Integer frame constraints can make ideal uniform speed impossible; report the error.
 */
export function roveMotionPath(input:unknown,indices:readonly number[]):{graph:KeyframeGraph;maxRoundingErrorFrames:number} {
  const {graph,pieces,cumulative}=prepare(input);
  if (!Array.isArray(indices)||Object.getPrototypeOf(indices)!==Array.prototype) return reject('Expected sorted roving key indices');
  const n=Object.getOwnPropertyDescriptor(indices,'length')?.value;
  if (!Number.isSafeInteger(n)||n>graph.keys.length-2||Reflect.ownKeys(indices).length!==n+1) return reject('Invalid roving index list');
  const moving=new Set<number>();let prev=0;
  for(let i=0;i<n;i++){
    const d=Object.getOwnPropertyDescriptor(indices,String(i)), k=d&&'value'in d?d.value:undefined;
    if (!d?.enumerable||!Number.isSafeInteger(k)||k<=prev||k>=graph.keys.length-1) return reject('Roving indices must be distinct, ordered and interior');
    moving.add(k);prev=k;
  }
  let anchor=0,maxRoundingErrorFrames=0;
  for(let end=1;end<graph.keys.length;end++){
    if(moving.has(end))continue;
    if(end>anchor+1){
      if(pieces.slice(anchor,end).some(s=>s.timing!=='linear'))return reject('Roving keys require linear distance timing between fixed anchors');
      const a=graph.keys[anchor].frame,b=graph.keys[end].frame, span=cumulative[end]-cumulative[anchor];
      let previous=a;
      for(let i=anchor+1;i<end;i++){
        const ideal=a+(b-a)*(cumulative[i]-cumulative[anchor])/span;
        const frame=clamp(Math.round(ideal),previous+1,b-(end-i));
        graph.keys[i].frame=frame; previous=frame;
        maxRoundingErrorFrames=Math.max(maxRoundingErrorFrames,Math.abs(frame-ideal));
      }
    }
    anchor=end;
  }
  return {graph,maxRoundingErrorFrames};
}
