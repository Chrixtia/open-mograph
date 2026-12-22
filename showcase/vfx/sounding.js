// Sounding. Draw the plates separately so that only the breaking wave and
// the alpha of the animal determine the traveling matte.
const fill = (c,d,ink) => { c.fillStyle=ink; c.fill(new Path2D(d)); };
function stroke(c,d,ink,width=1) {
  c.strokeStyle=ink; c.lineWidth=width; c.lineCap='round'; c.lineJoin='round';
  c.stroke(new Path2D(d));
}
function disk(c,x,y,r,ink) {
  c.fillStyle=ink;
  c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}
function wash(ctx,y0,y1,colors) {
  const g=ctx.createLinearGradient(0,y0,0,y1);
  colors.forEach((color,j)=>g.addColorStop(j/(colors.length-1),color));
  return g;
}
function spark(c,x,y,r,color) {
  c.save();c.translate(x,y);c.scale(r,r);
  fill(c,'M0 -1 Q.04 -.12 .68 0 Q.04 .09 0 1 Q-.04 .09 -.68 0 Q-.04 -.12 0 -1',color);
  c.restore();
}

let backing, tooth;
function prepare() {
  const c=backing=layer(), rnd=random(811);
  c.fillStyle=wash(c,0,780,[T.ink,T.deep,T.sea,T.pool]);
  c.fillRect(0,0,1080,1080);
  for(let i=0;i<365;i++) {
    const x=rnd()*1080, y=rnd()*666;
    c.globalAlpha=.25+.7*rnd();
    if(i%14===0) spark(c,x,y,3+9*rnd(),T.paper);
    else disk(c,x,y,.35+1.18*rnd(),T.paper);
  }
  c.globalAlpha=1;
  // Broad moon with concentric incisions and dry, uneven edges.
  c.save(); c.translate(661,346);
  for(let i=0;i<7;i++) {
    c.strokeStyle=[T.foam,T.pool,T.sea][i%3];
    c.globalAlpha=.66-.07*i;
    c.lineWidth=i===0?2:1;
    c.beginPath(); c.arc(0,0,304+i*7,0,tau); c.stroke();
  }
  c.globalAlpha=1;
  disk(c,0,0,294,wash(c,-294,294,[T.paper,T.moon,'#F3B765']));
  for(let i=0;i<1320;i++) {
    const x=rnd()*580-290, y=rnd()*580-290;
    if(x*x+y*y>292*292) continue;
    c.globalAlpha=.09+.21*rnd();
    disk(c,x,y,.35+rnd()**4*3.4,rnd()>.32?T.paper:'#D59545');
  }
  c.restore();
  // Stable grain. Regenerating the fibers every frame would make the print boil.
  tooth=new Int8Array(size*size);
  let index=0;
  for(let y=0;y<size;y++) {
    let streak=0;
    for(let x=0;x<size;x++) {
      streak=streak*.88+(rnd()-.5)*3;
      const spot=rnd();
      tooth[index++]=Math.round(streak+12*(rnd()+rnd()-1)+(spot<.016?33:spot>.991?-21:0));
    }
  }
}

// Store the stationary paper texture as signed sRGB code offsets. A gray
// value of 128 is neutral. Add after conversion to the display encoding.
function exportControl() {
  const ctx=canvas(), raster=ctx.createImageData(size,size), d=raster.data;
  for (let p=0; p<tooth.length; p++) {
    const i=4*p;
    d[i]=d[i+1]=d[i+2]=128+tooth[p];
    d[i+3]=255;
  }
  ctx.putImageData(raster,0,0);
  return ctx.canvas.toDataURL();
}
function cloudRibbon(c,x,y,w,scale,ink) {
  c.save(); c.translate(x,y); c.scale(w/550,scale);
  fill(c,'M-18 5 C21 4 30 -4 58 -5 L102 -5 Q136 -7 162 -27 C202 -51 236 -10 274 -10 L342 -10 Q356 -12 375 -9 C400 -5 422 -30 441 -19 C476 -2 494 -5 558 3 L487 6 L258 6 L308 11 Q184 9 71 14 L102 7Z',ink);
  stroke(c,'M47 22 L184 18 M249 15 L420 12 M147 -6 Q195 -26 232 -12 M339 21 L389 21',ink,2.5);
  c.restore();
}
function skyPlate(p) {
  const c=layer(), dx=10-20*p;
  c.drawImage(backing.canvas,dx-15,-14,1110,1110);
  cloudRibbon(c,-135-p*40,265,611,1.12,T.pool);
  cloudRibbon(c,881-p*22,274,452,.63,T.sea);
  cloudRibbon(c,873-p*58,532,429,1.28,T.pool);
  cloudRibbon(c,-83-p*33,495,403,.78,T.foam);
  const rnd=random(514);
  for(let i=0;i<4;i++) {
    c.beginPath();
    c.moveTo(-10,812);
    for(let x=-10;x<=1095;x+=4) {
      const v=x-22*p;
      const y=652+19*i+24*sin(.011*v+2*i)+22*cos(.018*v+i)+rnd()*5;
      c.lineTo(x,y);
    }
    c.lineTo(1095,824);
    c.fillStyle=[T.sea,T.deep,T.pool,T.sea][i];c.fill();
  }
  c.fillStyle=wash(c,703,1015,[T.sea,T.deep,T.ink]);
  c.fillRect(0,716,1080,390);
  return c;
}

function fluke(c,angle) {
  c.save();
  c.translate(-335,30); c.rotate(angle);
  fill(c,'M36 -32 Q-41 -13 -85 -55 Q-129 -87 -199 -58 Q-145 -58 -136 -20 Q-120 17 -75 20 Q-116 25 -133 69 Q-157 119 -200 120 Q-88 145 -32 82 Q5 45 35 28Z',T.ink);
  fill(c,'M-15 19 Q-68 19 -98 53 Q-128 104 -179 119 Q-90 113 -47 77 Q-24 60 -14 35 Z',T.foam);
  fill(c,'M-48 64 Q-93 117 -162 121 Q-100 131 -58 91Z',T.paper);
  stroke(c,'M-194 -58 Q-131 -78 -96 -47 Q-74 -25 -40 -23 M-126 -42 Q-94 -12 -58 -9',T.pool,4);
  stroke(c,'M-94 96 Q-73 91 -38 53 M-86 73 Q-48 43 -42 43 M-94 56 L-60 40',T.ink,3);
  c.restore();
}

function pectoral(c,angle) {
  c.save(); c.translate(132,41); c.rotate(angle);
  fill(c,'M-38 -10 Q-82 40 -105 100 C-151 198 -264 213 -264 255 Q-246 267 -205 252 Q-173 249 -153 229 Q-137 230 -120 211 Q-107 214 -88 197 Q-69 199 -56 181 Q-28 180 -25 156 Q1 144 1 127 Q17 119 15 106 Q36 76 21 11 Z',T.ink);
  fill(c,'M6 25 Q27 88 -5 111 Q-2 130 -32 142 Q-33 165 -61 167 Q-77 186 -97 186 Q-106 203 -127 200 Q-144 219 -162 219 Q-181 242 -207 241 Q-246 260 -257 253 C-204 219 -128 190 -81 124 Q-28 54 -21 19 Q-7 7 6 25Z',T.paper);
  fill(c,'M-34 57 C-88 163 -175 207 -223 239 Q-118 211 -68 137 Q-39 96 -18 39 Q-16 28 -34 57Z',T.pool);
  stroke(c,'M-37 36 Q-91 177 -219 233 M-73 66 Q-114 160 -182 200 M-199 220 L-247 246',T.foam,3);
  for (let i=0;i<10;i++) {
    const t=i/9, x=-10-188*t*t, y=70+155*t;
    disk(c,x,y,2.4+1.55*sin(i),T.deep);
  }
  c.restore();
}

function animal(x,y,angle,tailAngle,finAngle) {
  const c=layer(), rnd=random(93);
  c.save();
  c.translate(x,y); c.rotate(angle); c.scale(.99,.99);
  fluke(c,tailAngle);
  const silhouette='M-364 9 Q-304 -14 -241 -63 L-255 -91 Q-218 -97 -181 -88 C-95 -130 40 -139 157 -119 C209 -112 216 -122 264 -103 L307 -91 Q327 -96 336 -85 Q371 -82 376 -74 Q408 -69 416 -51 Q421 -41 414 -30 Q425 -3 399 26 C360 67 218 121 84 124 Q-36 124 -152 83 Q-272 46 -348 74Z';
  fill(c,silhouette,T.ink);
  c.save();c.clip(new Path2D(silhouette));
  fill(c,'M-350 15 Q-225 -59 -193 -74 Q-32 -154 176 -101 Q286 -75 387 -74 L414 -100 L378 -174 L-353 -132Z',T.sea);
  fill(c,'M-358 31 Q-270 -33 -211 -43 C-261 -12 -263 7 -358 54Z',T.sea);
  fill(c,'M-233 -73 Q10 -159 154 -113 Q250 -94 286 -99 Q97 -147 -33 -136Z',T.foam);
  fill(c,'M-259 -77 Q-231 -86 -201 -81 Q-238 -94 -265 -92Z',T.foam);
  for(let i=0; i<28; i++) {
    const y0=-59+3.21*i, x0=-310+rnd()*85, len=115+rnd()*132;
    stroke(c,`M${x0} ${y0+65} q${len*.5} ${-34-rnd()*51} ${len} ${-35-rnd()*26}`,i%4===0?T.pool:T.deep,.8+rnd()*1.55);
  }
  for(let i=0;i<20;i++) {
    const x0=-156+rnd()*257, y0=-106+rnd()*36;
    stroke(c,`M${x0} ${y0} q43 -9 ${66+rnd()*65} ${rnd()*15-18}`,i%4===0?T.pool:T.sea,1+rnd()*2);
  }
  // White ventral grooves run from the lower jaw toward the abdomen.
  const throat='M421 -46 C347 -34 299 9 226 5 Q220 26 190 16 Q117 36 59 44 Q-69 77 -157 55 L-253 50 Q-79 127 28 151 Q194 197 369 96 L446 4Z';
  fill(c,throat,T.foam);
  c.save();c.clip(new Path2D(throat));
  fill(c,'M451 -47 Q294 47 181 45 Q89 90 -95 76 Q-45 120 112 178 L461 96Z',T.paper);
  for(let i=0; i<20; i++) {
    const t=i/19;
    const x0=428-61*t;
    stroke(c,`M${x0} ${-43+t*101} C${336-34*t} ${36+t*98} ${95-30*t} ${49+112*t} ${-156+113*t} ${76+25*t}`,T.ink,2.05+t*.9);
  }
  c.restore();
  fill(c,'M-260 47 Q-168 77 -78 73 Q-28 83 17 84 Q-71 109 -181 84Z',T.ink);
  stroke(c,'M419 -46 C350 -43 285 7 223 -1 Q189 -2 168 13',T.pool,3.5);
  stroke(c,'M345 -68 Q306 -72 283 -67 M277 -69 Q263 -74 253 -72',T.foam,3);
  // Breach scars, mottling, rostral tubercles and the eye ridge.
  for(let i=0;i<225;i++) {
    const u=rnd(), v=rnd();
    const x0=-333+733*u, y0=6+v*87-67*u;
    c.globalAlpha=.23+.7*rnd();
    const r=.48+2.82*rnd()**3;
    disk(c,x0,y0,r,i%3?T.sea:T.foam);
  }
  c.globalAlpha=1;
  for(let i=0;i<43;i++) {
    const x0=246+rnd()*164, y0=-91+(x0-246)*.19+rnd()*33;
    disk(c,x0,y0,1.9+rnd()*3.5,T.sea);
    disk(c,x0-1,y0-1,.9+rnd()*1.5,T.foam);
  }
  stroke(c,'M161 -17 Q195 -42 222 -19 Q235 -10 251 -17',T.sea,6);
  stroke(c,'M181 -15 Q199 -29 220 -10',T.foam,2.3);
  disk(c,201,-11,8.6,T.ink);disk(c,201,-11,5.8,T.moon);disk(c,203,-12,4,T.ink);disk(c,201,-13,1.6,T.paper);
  c.restore();
  pectoral(c,finAngle);
  c.restore();
  return c;
}

function wave(ctx,base,period,amp,offset,ink,light,seed) {
  const rnd=random(seed), rr=tau/period;
  const profile=x => base+amp*(.68*sin(x*rr)+.21*sin(x*rr*2-.86)+.11*sin(x*rr*3-.2));
  const point=(x,dy=0)=>[x+offset,profile(x)+dy];
  const p=new Path2D();
  p.moveTo(-60,1200);
  for (let x=-60-offset; x<1150-offset; x+=2) p.lineTo(...point(x));
  p.lineTo(1150,1200); p.closePath();
  ctx.fillStyle=ink;
  ctx.fill(p);
  ctx.save();ctx.clip(p);
  ctx.strokeStyle=light;
  ctx.lineWidth=5;
  ctx.stroke(p);
  // Gouges follow the moving wave instead of the viewport.
  for (let j=0; j<21;j++) {
    const d=3+(j+1)**1.39*1.86;
    let x=-910+rnd()*72;
    while (x<1930) {
      const len=34+rnd()**2*period*.44;
      const a=new Path2D();
      const thickness=(1+4.7*rnd())*(1-j/28);
      for (let s=0;s<len;s+=4) {
        const y=lerp(profile(x+s),base,.008*j)+d+1.2*sin(x*.013+s*.015);
        if(s===0)a.moveTo(x+s+offset,y);
        a.lineTo(x+s+offset,y);
      }
      for (let s=len;s>=0;s-=4) {
        const y=lerp(profile(x+s),base,.008*j)+d+1.2*sin(x*.013+s*.015);
        a.lineTo(x+s+offset,y+thickness*sin(PI*s/len));
      }
      ctx.fillStyle=j%4===0 && j<6 ? T.foam:light;
      ctx.globalAlpha=.33+.64*rnd();ctx.fill(a);
      x+=len+6+rnd()*29;
    }
  }
  ctx.restore();
  for(let n=-3;n<7;n++) {
    const x=(n+.73)*period;
    const foam=random(n+seed);
    if(x+offset < -period*.5 || x+offset>1080+period*.5)continue;
    ctx.save();ctx.translate(...point(x,3));ctx.scale(period/421*(.82+.24*foam()),amp/65*(.72+.42*foam()));
    fill(ctx,'M-136 38 C-64 13 -65 -12 -21 -25 C9 -36 44 -32 56 -5 Q75 25 55 49 Q68 19 37 15 Q12 3 -19 13 Q-78 32 -136 38Z',ink);
    fill(ctx,'M-130 35 Q-87 29 -47 0 Q-16 -23 3 -22 Q39 -29 52 -7 Q38 -20 16 -13 Q-3 -19 -45 9 Q-84 32 -130 35Z',light);
    fill(ctx,'M-74 9 Q-49 -8 -45 -20 Q-47 -11 -40 -15 Q-23 -38 -7 -35 L-15 -28 Q8 -44 22 -37 L13 -34 Q56 -38 61 -6 Q72 4 68 19 Q63 38 54 28 Q64 28 58 12 Q44 -4 42 8 L32 2 Q48 -10 32 -15 Q25 -24 18 -10 Q-4 -24 -25 -9 L-19 -17 Q-29 -13 -50 2 L-43 -8 Z',T.paper);
    stroke(ctx,'M-28 1 C-1 -22 26 -12 29 -2 M11 4 Q30 -7 49 11 M72 9 Q73 -20 45 -35',T.foam,3);
    for(let i=0;i<21;i++) {
      const a=PI+foam()*PI,r=52+45*foam();
      disk(ctx,9+cos(a)*r,17+sin(a)*r,foam()**2*3.6+.55,T.paper);
    }
    ctx.restore();
  }
}

// Emit stable, individually timed droplets. A jet is accelerated down by
// gravity after its launch. The second and third bursts follow re-entry.
function spray(c,f,front) {
  const rnd=random(front?118:897), outline=front?T.foam:T.paper;
  for (const [first,last,x0,x1,lift,count] of [
    [-9,77,355,271,650,610],[58,92,302,193,841,355],
    [170,204,962,548,897,691],[198,235,555,341,535,285],
  ]) {
    for(let j=0;j<count;j++) {
      const q=rnd(), born=lerp(first,last,q), dx=(rnd()-.5)*130;
      const vx=(rnd()-.5)*432-21, vy=-lift*(.29+.83*rnd())*(front?.77:1);
      const r=.6+3.4*rnd()**2, alpha=.56+.43*rnd(), gold=rnd()>.8;
      const t=(f-born)/board.fps;
      if(t<=0)continue;
      const x=lerp(x0,x1,q)+dx+vx*t;
      const rise=vy*t+515*t*t, y=(front?855:819)+rise;
      if(rise>=0)continue;
      c.save();
      c.globalAlpha=alpha*smooth(0,.08,t)*smooth(0,-38,rise);
      c.translate(x,y);
      c.rotate(Math.atan2(-vx,vy+1030*t));
      c.scale(r*.84,r*(1.1+abs(vy+1030*t)*.0024));
      disk(c,0,0,1,gold?T.moon:outline);
      c.restore();
    }
  }
}

function study(f,passes) {
  const poses = {
    0:   [240,1092,-1.25,-.21,-.34],
    45:  [348,656,-1.02,-.11,-.32],
    87:  [466,469,-.75,-.03,-.26],
    120: [537,448,-.54,.06,-.18],
    159: [601,536,-.05,.17,.02],
    184: [634,740,.37,.29,.26],
    212: [686,997,.71,.43,.46],
    239: [710,1321,.9,.49,.55],
  };
  const [x,y,angle,tail,fin] = interpolatePoses(f,poses);
  const progress=f/board.durationInFrames;
  const bg=skyPlate(progress);
  wave(bg,767,242,27,19+progress*53,T.pool,T.foam,791);
  wave(bg,810,335,44,83+progress*78,T.sea,T.pool,810);
  spray(bg,f,false);
  const whale=animal(x,y,angle,tail,fin);
  const water=layer();
  wave(water,846+10*sin(8*progress),460,72+6*sin(10*progress),-36+progress*209,T.deep,T.pool,713);
  wave(water,953-13*sin(9*progress),585,98+8*cos(6*progress),-190+progress*308,T.ink,T.sea,201);
  wave(water,1092+15*sin(7*progress),780,119+11*sin(10*progress),-52+progress*436,T.deep,T.pool,43);
  const sprayLayer=layer();
  spray(sprayLayer,f,true);
  const mask=decodeRgba(pixels(water));
  const subject=decodeRgba(pixels(whale));
  const reveal=trackMatte(subject,mask,'alpha',true);
  // Add complementary coverage once. A second "over" with the same matte
  // would attenuate the animal twice at antialiased wave edges.
  const near=new Float32Array(mask.length);
  let total=0,shown=0,residual=0;
  for(let i=0;i<near.length;i++) {
    near[i]=mask[i]+reveal[i];
    if(i%4===3) {
      total+=subject[i];
      shown+=reveal[i];
      residual=max(residual,abs(near[i]-(mask[i]+subject[i]*(1-mask[i]))));
    }
  }
  const out=overLinear(decodeRgba(pixels(sprayLayer)),overLinear(near,decodeRgba(pixels(bg))));
  const im=encodeRgba(out);
  for (let i=0; i<im.length; i+=4) {
    const k=tooth[i/4];
    im[i]+=k; im[i+1]+=k; im[i+2]+=k;
  }
  const final=canvas();
  final.putImageData(new ImageData(im,size,size),0,0);
  return {final, metrics:{total,shown,residual}, layers: passes ? {sky:bg,water,whale,matte:alphaView(mask),revealed:toCanvas(reveal),spray:sprayLayer}:{}};
}
