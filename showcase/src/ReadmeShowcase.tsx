import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {evalTrack, useWaitForFonts} from '@open-mograph';

const paper = '#F4F0E8', ink = '#20211F', red = '#E5492D';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ramp = (f: number, a: number, b: number) => interpolate(f, [a,b], [0,1], clamp);
const command = 'npx skills add Chrixtia/open-mograph';

/** Original product showcase. Claims: README skill catalog and CLI installation. */
export const ReadmeShowcase: React.FC = () => {
  useWaitForFonts();
  const f = useCurrentFrame();
  const intro = 1-ramp(f,155,180)+ramp(f,850,899);
  const terminal = ramp(f,155,180)*(1-ramp(f,345,370));
  const demos = ramp(f,345,370)*(1-ramp(f,645,670));
  const skills = ramp(f,645,670)*(1-ramp(f,850,890));
  const drift = evalTrack(f, [{frame:0,value:0},{frame:450,value:12},{frame:899,value:0}]);
  const label: React.CSSProperties = {fontSize:18,letterSpacing:2,textTransform:'uppercase',fontWeight:600};
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:'Inter Variable',overflow:'hidden'}}>
    <div style={{position:'absolute',inset:'38px 54px',borderTop:'1px solid #B8B5AE',borderBottom:'1px solid #B8B5AE'}} />
    <div style={{position:'absolute',top:54,left:56,...label}}>open-mograph <span style={{color:red}}> / </span> motion toolkit</div>
    <div style={{position:'absolute',top:54,right:56,...label}}>Code → Motion</div>
    <div style={{position:'absolute',bottom:53,left:56,fontSize:18}}>An engine. Six skills. Your creative direction.</div>
    <div style={{position:'absolute',bottom:53,right:56,fontSize:18}}>OPEN SOURCE / MIT</div>
    <AbsoluteFill style={{opacity:intro,justifyContent:'center',padding:70}}>
      <div style={{fontSize:24,color:red,marginBottom:20}}>THE MOTION STUDIO IN YOUR AGENT</div>
      <div style={{fontSize:112,fontWeight:650,letterSpacing:-7,lineHeight:1.05}}>open-mograph<span style={{color:red}}>.</span></div>
      <div style={{fontSize:44,marginTop:28}}>Motion graphics for <span style={{fontFamily:'Instrument Serif',fontStyle:'italic',fontSize:53}}>AI agents.</span></div>
      <svg width="200" height="140" style={{position:'absolute',right:80,bottom:133,transform:`rotate(${drift}deg)`}} viewBox="0 0 200 140"><path d="M10 70 L75 10 L75 48 L140 10 L140 48 L195 10 L195 130 L140 92 L140 130 L75 92 L75 130 Z" fill={red}/></svg>
    </AbsoluteFill>
    <AbsoluteFill style={{opacity:terminal,padding:'155px 70px'}}>
      <div style={{fontSize:48,fontWeight:600,letterSpacing:-2}}>Give your agent a new skill.</div>
      <div style={{marginTop:32,background:ink,borderRadius:16,padding:'30px 36px',height:230,transform:`translateY(${(1-terminal)*28}px)`}}>
        <div style={{color:'#AAA99F',fontSize:18,marginBottom:34}}>TERMINAL <span style={{float:'right'}}>Install once. Create anywhere.</span></div>
        <div style={{fontFamily:'JetBrains Mono Variable',fontSize:32,color:paper,whiteSpace:'nowrap'}}><span style={{color:red}}>$ </span>{command.slice(0,Math.floor(ramp(f,185,245)*command.length))}<span style={{color:red}}>▌</span></div>
        <div style={{color:'#AAA99F',fontSize:22,marginTop:35}}>Storyboard → Animate → Render → Review</div>
      </div>
    </AbsoluteFill>
    <AbsoluteFill style={{opacity:demos,padding:'130px 56px'}}>
      <div style={{fontSize:46,fontWeight:600,letterSpacing:-2,marginBottom:28}}>Built to move ideas.</div>
      <div style={{display:'flex',gap:18}}>
        {[0,1,2].map(i=><div key={i} style={{width:378,height:330,background:i===0?red:i===1?ink:'#E4DFD4',borderRadius:12,position:'relative',overflow:'hidden',color:i===2?ink:paper}}>
          <div style={{position:'absolute',top:20,left:24,...label,fontSize:14}}>{['01 / KINETIC TYPE','02 / PRODUCT MOTION','03 / DATA VIZ'][i]}</div>
          {i===0?<div style={{position:'absolute',top:88,left:26,fontSize:72,lineHeight:.94,fontWeight:700,letterSpacing:-4,transform:`translateX(${8*Math.sin((f-370)/35)}px)`}}>Make<br/><span style={{fontFamily:'Instrument Serif',fontStyle:'italic',fontWeight:400}}>it move.</span></div>:i===1?<div style={{position:'absolute',left:70,top:92,width:235,height:150,borderRadius:24+20*Math.sin(f/40),background:paper,transform:`rotate(${6*Math.sin(f/45)}deg) scale(${.94+.05*Math.sin(f/24)})`,padding:24}}><div style={{width:48,height:48,borderRadius:'50%',background:red}}/><div style={{height:7,width:160,background:'#BBB7AE',marginTop:18}}/><div style={{height:7,width:110,background:'#BBB7AE',marginTop:10}}/></div>:<div style={{position:'absolute',bottom:60,left:34,right:34,height:180,display:'flex',gap:16,alignItems:'end'}}>{[.42,.65,.51,.86,1].map((v,j)=><div key={j} style={{flex:1,height:180*v*(.86+.14*Math.sin(f/35+j)),background:j===4?red:ink,borderRadius:'5px 5px 0 0'}}/>)}</div>}
          <div style={{position:'absolute',bottom:20,left:24,fontSize:17}}>{['Expressive typography','Shape, timing, continuity','Illustrative demo data'][i]}</div>
        </div>)}
      </div>
    </AbsoluteFill>
    <AbsoluteFill style={{opacity:skills,padding:'142px 70px'}}>
      <div style={{fontSize:72,fontWeight:600,letterSpacing:-4}}>One toolkit. <span style={{color:red,fontFamily:'Instrument Serif',fontStyle:'italic'}}>Six skills.</span></div>
      <div style={{display:'flex',marginTop:40,gap:14}}>{['Core','Production Team','Repo Launch','Shorts','Data Viz','Web Canvas'].map((s,i)=><div key={s} style={{flex:1,borderTop:`3px solid ${i===0?red:ink}`,paddingTop:22,transform:`translateY(${(1-ramp(f,675+i*3,700+i*3))*35}px)`}}><div style={{fontFamily:'Instrument Serif',fontSize:56,color:red}}>0{i+1}</div><div style={{fontSize:25,fontWeight:600,marginTop:16}}>{s}</div></div>)}</div>
      <div style={{fontSize:24,marginTop:40}}>Remotion · HTML Canvas · CLI · MCP</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};
