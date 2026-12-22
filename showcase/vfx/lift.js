// Lift. The generated cutout is used to expose an opaque green plate and score
// the key only. The composite receives no side channel from the cutout.
const W = 1400, H = 1240, sunX = 1018, sunY = 420;
const field = Float32Array.from({length: 512*512}, random(21346));
function noise(x, y) {
  const i = floor(x), j = floor(y);
  const a = smooth(0,1,x-i), b = smooth(0,1,y-j);
  const l = i&511, r = (i+1)&511, u = (j&511)*512, v = ((j+1)&511)*512;
  return lerp(lerp(field[u+l],field[u+r],a),lerp(field[v+l],field[v+r],a),b);
}
function fbm(x,y,n=6) {
  let s=0, w=.51;
  for (let i=0; i<n; i++) {
    s += w*(noise(x,y)-.5);
    [x,y] = [1.77*x + 1.07*y + 13, -1.07*x + 1.77*y + 2.1];
    w *= .5;
  }
  return s;
}
let sky, ridges, mist, balloonColors, fleet, emptyScreen;
function prepare() {
  balloonColors = T.cloth.map(rgb);
  // The same exposure field on the empty screen and on the subject plate.
  // Quantize the two photographs independently.
  emptyScreen=expose(new Uint8Array(4*size*size));
  sky = makeSky();
  fleet = [balloon(.41,.055,true),balloon(.03,.22)];
  ridges = [
    // Elevation, fall across the frame, roughness, atmospheric color, tree size.
    [ 500,  57, 105, '#C9A3A0', 0],
    [ 572, -51,  84, '#9B8790', 0],
    [ 653, 145,  65, '#6F7183', 2],
    [ 767,-201,  73, '#47556D', 4],
    [ 889, 298,  53, '#29384F', 10],
    [1047,-335,  59, T.ridge,   19],
    [1202, 540,  44, '#111D2D', 78],
  ].map(([y,s,h,hex,trees],j) => ridge(j,y,s,h,rgb(hex),trees));
  mist = [0,1].map(cloud);
}

function makeSky() {
  const ctx = canvas(W,H);
  const im = ctx.createImageData(W,H), d = im.data;
  const [top,horizon,light] = T.sky.map(rgb), rand = random(243);
  for (let y=0; y<H; y++) {
    const base = mix(top,horizon,smooth(-50,565,y));
    for (let x=0; x<W; x++) {
      const k = 4*(y*W+x), dx = x-sunX, dy = y-sunY;
      const dist = sqrt(dx*dx+dy*dy);
      const warp = fbm(x*.003, y*.005,4);
      const w = fbm(x/295+warp*1.2, (y+44*warp)/41,7);
      const cloud = smooth(-.015,.215,w+warp*.41);
      const haze = .45*exp(-dist/383);
      const bloom = exp(-dist/128), sun = smooth(42,39,dist);
      const dust = (rand()-.5)*3;
      for (let c=0;c<3;c++) {
        const sky = lerp(base[c],light[c],haze);
        const bands = lerp([255,199,167][c],[255,227,183][c],smooth(150,420,y));
        const v = lerp(sky, bands,cloud*.78) + 14*w + bloom*[82,70,58][c];
        d[k+c] = lerp(v,255,sun)+dust;
      }
      d[k+3]=255;
    }
  }
  ctx.putImageData(im,0,0);
  return ctx;
}

// Orthographic height fields. Keep a horizon for each column as the mesh
// advances towards the viewer and shade exposed faces from finite differences.
function ridge(j,base,slope,scale,color,trees) {
  const ctx=canvas(W,H), im=ctx.createImageData(W,H), d=im.data, rand=random(329+j);
  const edges = new Float32Array(W).fill(H);
  const last = edges.slice(), row = edges.slice();
  const rows=340, off=j*13.57, rough= j<2 ? 1.22 : .84;
  for (let z=0; z<rows; z++) {
    for (let x=0; x<W; x++) {
      const u = (x-700)/1080;
      const a = x/210 + off, b = z/145 + 29;
      const hill = fbm(a*.57+8,b*.48+off,4);
      const crag = fbm(a+.14*hill, b+.6*hill,7);
      const cliff = abs(crag+.065)*rough - hill;
      row[x] = base + slope*u - 115*u*u + scale*(cliff*2.38-.56) + z*2.05;
      edges[x] = min(edges[x],row[x]);
    }
    for (let x=0; x<W; x++) {
      const nx = (row[min(x+1,W-1)]-row[max(x-1,0)])*.5;
      const nz = (row[x]-last[x])-2.05;
      const lambert = (nx*.75 + nz*.95+.2)/sqrt(nx*nx+nz*nz+1);
      const edge = floor(row[x]), end = z===0 ? min(H,edge+9) : min(H,floor(last[x]));
      const glow = exp(-abs(x-sunX)/225)*(.98-j*.129);
      for (let y=max(0,min(end,edge)); y<max(end,min(H,edge+1)); y++) {
        const i=(y*W+x)*4;
        const t = max(0,y-edges[x]);
        const texture=(rand()-.5)*(3+trees*.07);
        const light=max(0,lambert)*(.44+.56*noise(x*.015+off,z*.01));
        const veil = j===6 ? 0 : smooth(0,179+j*8,t)*(.83-j*.063);
        const sun = glow*exp(-max(0,y-sunY)/415);
        for (let c=0;c<3;c++) {
          const v = color[c] + texture + light*[46,28,15][c]*max(.25,1-.13*j);
          d[i+c] = lerp(v,[250,199,166][c],veil)+sun*[105,58,8][c];
        }
        d[i+3]=255;
      }
    }
    last.set(row);
  }
  // Extend the bottom below the camera frame even on very steep slopes.
  for (let x=0;x<W;x++) {
    const y0 = min(H-1,floor(last[x]));
    for (let y=y0+1;y<H;y++) {
      const i=4*(y*W+x);
      for (let c=0;c<4;c++) d[i+c]=d[i+c-4*W];
    }
  }
  ctx.putImageData(im,0,0);
  if (trees) {
    for (let i=0; i<Math.max(410,7800/trees); i++) {
      const x=floor(rand()*W), y=edges[x]+3, h=(rand()**2*.85+.36)*trees;
      if (y-h>H || y>H-1) continue;
      const k=4*(min(H-1,floor(y))*W+x), l=.71+.36*rand();
      ctx.fillStyle = 'rgb('+[0,1,2].map(c => d[k+c]*l).join(',')+')';
      ctx.save();
      ctx.translate(x,y-h);
      ctx.rotate((rand()-.5)*.15);
      ctx.fillRect(-h*.011,0,h*.022,h*1.3);
      const n = 6+floor(h*.35);
      ctx.beginPath();
      for(let b=0; b<n; b++) {
        const v = b/n, z = .91*h*v, w=(.19+rand()*.04)*h*(.05+.95*v**.73);
        for (let sign of [-1,1]) {
          const r = sign*w*(.4+rand()*.61);
          ctx.moveTo(0,z);
          ctx.lineTo(r*.41,z+h*.036);
          ctx.lineTo(r,z+h*(.046+rand()*.074));
          ctx.lineTo(.45*r,z+h*.086);
          ctx.lineTo(.57*r,z+h*.133);
          ctx.lineTo(0,z+h*.081);
        }
      }
      ctx.fill();
      ctx.restore();
    }
  }
  return ctx;
}

function cloud(j) {
  const ctx=canvas(W,420), im=ctx.createImageData(W,420),d=im.data;
  for (let y=0;y<420;y++) {
    for (let x=0;x<W;x++) {
      const k=4*(y*W+x), u=x/270+j*31, v=y/85;
      const haze = fbm(u,v,5), tendrils=fbm(u+haze,v*1.7+haze*2,7);
      const a = (.25+haze+.65*tendrils)*sin(PI*y/420)**2;
      const t = .18+.82*exp(-abs(x-sunX)/440);
      d[k]=146+109*t+49*haze;
      d[k+1]=151+69*t+32*haze;
      d[k+2]=172+14*t+22*haze;
      d[k+3]=255*clamp01(a*1.7);
    }
  }
  ctx.putImageData(im,0,0);
  return ctx;
}

function landscape(progress) {
  const ctx=layer();
  const put=(plate,x,y) => ctx.drawImage(plate.canvas, x-160,y-80);
  put(sky,-2*progress,2*progress);
  for (let i=0;i<ridges.length;i++) {
    const shift = (progress-.5)*(3+6*i*i);
    put(ridges[i],-shift,shift*.37);
    if (i===2) {
      put(mist[0],-shift,470+shift*.2);
      ctx.globalAlpha=.47;
      ctx.drawImage(fleet[0].canvas, 779-progress*23, 509-progress*27,54,70.7);
      ctx.globalAlpha=.36;
      ctx.drawImage(fleet[1].canvas, 918-progress*33, 443-progress*23,31,40.6);
      ctx.globalAlpha=1;
    }
    if (i===4) put(mist[1],-shift,656+shift*.3);
  }
  return ctx;
}
// Radius and derivative of the fabric profile measured from crown to mouth.
function profile(t) {
  if (t<.38) {
    const u=(t-.38)/.38, r=sqrt(1-u*u);
    return [r,-u/(.38*r)];
  }
  const u=(t-.38)/.62;
  return [1-2.139*u*u+1.266*u*u*u,(-4.278*u+3.798*u*u)/.62];
}

function balloon(phase,heat,alternate=false) {
  const h=936, scale=.428, radius=h*scale;
  const ctx=canvas(h, h*1.31), im=ctx.createImageData(h,h), d=im.data;
  const rand=random(832), n=T.gores;
  const [red,cream,gold,ox]=balloonColors;
  // Project fluted meridians. Sample the slopes as well as the silhouette
  // so the surface lighting follows the sewn panels as the envelope turns.
  const columns=1456, strip=[];
  for(let i=0;i<=columns;i++) {
    const a=(i/columns-.50)*3.67;
    const angle=a/tau*n+phase+n, index=floor(angle);
    const u=(angle-index)*2-1, k=abs(u);
    const r=1-.026*k**2.6;
    const theta=a+Math.atan(.026*2.6*n/PI*u*k**.6);
    strip.push({index,u,k,x:r*sin(a),nx:sin(theta),ny:cos(theta)});
  }
  for (let y=0;y<h;y++) {
    const t=(y+.5)/h, [rad,slope]=profile(t), dz=slope*scale;
    const normal=1/sqrt(dz*dz+1), r=radius*rad;
    // Rasterize both sides towards the front. A fluted silhouette can fold
    // back on itself. Drawing only increasing spans leaves no gaps at a fold.
    for(let q0=0;q0<columns;q0++) {
      const i=q0%2 ? columns-1-floor(q0/2) : floor(q0/2);
      const {index,u,k,x,nx,ny}=strip[i];
      const x1=Math.round(h/2+x*r), x2=Math.round(h/2+strip[i+1].x*r);
      if(x2<=x1) continue;
      const seam=t*18 + .12*u*u;
      const q=seam-floor(seam), horizontal = q<.026 || q>.993;
      const sun = (nx*.815 - ny*.44 + dz*.36)*normal;
      const face = clamp01(.40+.60*(.75*nx+.25*dz)*normal);
      const direct = .54*face+.77*max(0,sun)+.29;
      const hot = heat*exp(-((1-t)**2)*31);
      const edge = (1-abs(ny)*normal)**6 * clamp01(.44+nx);
      const band = t<.076 || (t>.705 && t<.805) || t>.941;
      const pin = abs(t-.698)<.004 || abs(t-.813)<.004 || abs(t-.941)<.005;
      const diamond = abs(t-.755)*25+k*1.35;
      let cloth = (index%2===0) !== alternate ? red:cream;
      if(band) cloth = t>.941 ? ox : red;
      if(pin || (band && diamond<1)) cloth = gold;
      if(band && diamond<.68) cloth=cream;
      if (t>.978) cloth=ox;
      const shadows=(1-.23*k**8)*(horizontal?.845:1)*(k>.981?.6:1);
      const tint=1+.049*sin(8.6*index+floor(seam)*3.4)+.05*sin(PI*q);
      const crimp = .018*cos(47*u+2*sin(61*t+index))*k**3 + .02*sin(q*11+u)*k;
      for(let px=x1;px<x2;px++) {
        const l=4*(y*h+px), grain=rand()-.5;
        const light=direct*shadows*(tint+crimp+.044*grain);
        const transmit=(.16+.42*face**2)*(1-.65*k**2)*shadows;
        d[l]=cloth[0]*(light+transmit)+12+edge*91+hot*140;
        d[l+1]=cloth[1]*light*.83+transmit*cloth[1]*.52+8+edge*63+hot*69;
        d[l+2]=cloth[2]*light*.73+13+edge*46+hot*10;
        d[l+3]=255;
      }
    }
  }
  ctx.putImageData(im,0,0);
  ctx.translate(h/2,h);
  ctx.strokeStyle='#422B22';
  ctx.lineWidth=1.48;
  for (let i=0;i<n;i++) {
    const x=sin((i+phase)/n*tau);
    ctx.beginPath();
    ctx.moveTo(x*51,-2);
    ctx.lineTo(24*Math.sign(x),135);
    ctx.stroke();
  }
  // Suspension bar, pilot flame and woven basket.
  ctx.fillStyle='#251D20';
  ctx.fillRect(-51,-2,102,6);
  ctx.fillRect(-27,131,54,5);
  for (let x of [-22,19]) ctx.fillRect(x,135,4,40);
  ctx.fillRect(-15,120,30,13);
  if (heat>.001) {
    ctx.globalAlpha=heat;
    ctx.fillStyle='#FFD268';
    ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(11,93);ctx.lineTo(7,121);ctx.lineTo(-8,121);
    ctx.lineTo(-13,96);ctx.closePath();ctx.fill();
    ctx.fillStyle='#FFFAEE';ctx.fillRect(-5,82,9,38);
    ctx.globalAlpha=1;
  }
  const wicker=ctx.createLinearGradient(-53,0,53,0);
  wicker.addColorStop(0,'#3D2522');wicker.addColorStop(.67,'#6D3F22');wicker.addColorStop(1,'#BB722C');
  ctx.fillStyle=wicker;
  ctx.beginPath();ctx.moveTo(-51,172);ctx.lineTo(51,172);ctx.lineTo(44,230);ctx.lineTo(-44,230);ctx.fill();
  ctx.fillStyle='#2A1D20';ctx.fillRect(-55,167,110,10);ctx.fillRect(-44,226,88,6);
  for(let i=-1;i<=1;i++)ctx.fillRect(29*i,176,5,50);
  ctx.fillStyle='#221B242E';
  for(let i=0;i<12;i++)ctx.fillRect(-45,177+i*4,90,2);
  return ctx;
}

function expose(cutout) {
  // Make an opaque test plate in linear light. Include a mild spatial change
  // of screen intensity. Key settings are constant throughout the take.
  const plate=decodeRgba(cutout);
  const screen=decodeRgba(new Uint8Array([...T.screen,255]));
  for(let i=0; i<plate.length; i+=4) {
    const alpha=plate[i+3];
    const level=1+.082*((i/4%size)/size-.5)-.12*(i/plate.length);
    for(let c=0;c<3;c++) plate[i+c] += (1-alpha)*screen[c]*level;
    plate[i+3]=1;
  }
  return encodeRgba(plate);
}

function measure(cutout,result) {
  let core=0,miss=0,outside=0,leak=0,edge=0,error=0;
  for(let i=3;i<cutout.length;i+=4) {
    const a=cutout[i]/255,b=result[i];
    if (a===1) {core++;miss+=1-b;}
    else if(a===0) {outside++;leak+=b;}
    else {edge++;error+=abs(a-b);}
  }
  return {core,miss,outside,leak,edge,error};
}
// Emission adds light through the air. It cannot be recovered from a
// coverage key. A separate zero-alpha pass keeps the suspension visible.
function burner(cx,cy,heat) {
  const frame=new Float32Array(size*size*4), unit=1080/size;
  for (let y=max(0,floor((cy-110)/unit));y<min(size,(cy+110)/unit);y++) {
    for (let x=max(0,floor((cx-110)/unit));x<min(size,(cx+110)/unit);x++) {
      const k=4*(y*size+x);
      const r2=(x*unit-cx)**2+(y*unit-cy)**2*.56;
      const energy=heat*(.88*exp(-r2/103)+.23*exp(-r2/801));
      frame[k]=energy;
      frame[k+1]=energy*.269;
      frame[k+2]=energy*.031;
    }
  }
  return frame;
}
function balloonPlate(f) {
  const poses = {
    0:   [.00, 354, 296, 402, -.15, .08],
    51:  [.19, 380, 232, 440, -.02, .76],
    93:  [.39, 402, 162, 476,  .14, .96],
    120: [.50, 422, 123, 505,  .22, .82],
    184: [.76, 479,  94, 564,  .49, .03],
    239: [1.0, 523,  69, 611,  .69, .48],
  };
  const [progress,x,top,h,phase,burn]=interpolatePoses(f,poses);
  const heat=burn*(.926+.056*sin(.51*f)+.018*sin(1.57*f));
  const subject = layer();
  subject.drawImage(balloon(phase,heat).canvas,x-h/2,top,h,h*1.31);
  return {reference:pixels(subject), x, top, h, heat, progress};
}

// Keep the original opacity available for independent checks without
// supplying the key with the silhouette. Export only the measurement layer.
function exportControl(f) {
  return alphaView(decodeRgba(balloonPlate(f).reference)).canvas.toDataURL();
}

function study(f,passes) {
  const {reference,x,top,h,heat,progress}=balloonPlate(f);
  const landscapeLayer=landscape(progress);
  const plate = expose(reference);
  const settings = {screen:T.screen,black:.009,white:.978,balance:.32};
  const key = keyScreen(plate, {...settings,cleanPlate:emptyScreen});
  const fg = depthFog(key, 475/h, .012, rgb(T.sun));
  const comp = overLinear(fg,decodeRgba(pixels(landscapeLayer)));
  const flare=burner(x,top+h*1.07,heat);
  const final=toCanvas(overLinear(flare,comp));
  const result = {final,metrics:measure(reference,key)};
  if(passes) {
    const screen=canvas();
    screen.putImageData(new ImageData(plate,size,size),0,0);
    const empty=canvas();
    empty.putImageData(new ImageData(emptyScreen,size,size),0,0);
    const uniform = keyScreen(plate,settings);
    result.metrics.singleSample = measure(reference,uniform);
    const light = flare.slice();
    for (let i=3; i<light.length; i+=4) light[i]=1;
    result.layers = {screen, empty, truth:alphaView(decodeRgba(reference)),
      matte:alphaView(key), recovered:toCanvas(fg),
      single:alphaView(uniform), valley:landscapeLayer, light:toCanvas(light)};
  }
  return result;
}
