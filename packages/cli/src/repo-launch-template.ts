export const repoLaunchSource = String.raw`import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import tokens from '../references/tokens.json';
import board from '../storyboard.json';

const {colors: {background, ink, accent, surface}, type, layout, motion} = tokens;
const split = layout === 'split';
const poster = layout === 'poster';
const mono = '"JetBrains Mono Variable", monospace';
const sans = '"Inter Variable", sans-serif';
const code = type.family === 'JetBrains Mono Variable';
const serif = type.family === 'Instrument Serif';
const fonts = ['700 100px "Inter Variable"', '500 100px "JetBrains Mono Variable"', type.weight + ' 100px "' + type.family + '"'];
const speed = motion.pace === 'punchy' ? 0.62 : motion.pace === 'calm' ? 1.35 : 1;
const radius = code || poster || serif ? 0 : 30;
const ui = code ? background : surface;
const text = code ? ink : '#15161c';
const mix = (a: string, b: string, percent: number) =>
  'color-mix(in srgb, ' + a + ' ' + percent + '%, ' + b + ')';
const line = mix(text, ui, 16);
const muted = mix(text, ui, 70);
const highlight = mix(accent, text, 32);
const timing = {arrive: 38, open: 50, hover: 84, assign: 99};
const request = {id: 'RLY-024', title: 'Review pricing page', team: 'Growth'};
const owner = {name: 'Maya Chen', initials: 'MC', team: 'Design'};

function ramp(frame: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (frame - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function Brand({large = false}: {large?: boolean}) {
  return <div style={{display: 'flex', alignItems: 'center', gap: '0.22em',
    font: '750 ' + (large ? 167 : 45) + 'px ' + sans, letterSpacing: '-0.075em'}}>
    <svg width="1.08em" height="0.85em" viewBox="0 0 52 40" fill={accent}>
      <path d="M0 4h15l11 16-11 16H0l11-16zM23 4h15l11 16-11 16H23l11-16z"/>
    </svg>
    Relay
  </div>;
}

function Trails({progress}: {progress: number}) {
  if (split) return <div style={{position: 'absolute', inset: '155px 92px 94px',
    borderBlock: '2px solid ' + mix(ink, background, 32)}}>
    <div style={{background: accent, width: 148 + progress * 374, height: 8}}/>
  </div>;
  return (
    <svg width="1920" height="1080" viewBox="0 0 1920 1080" style={{position: 'absolute'}}>
      <defs>
        <linearGradient id="stream" x1="0" x2="0.8" y1="1" y2="0">
          <stop stopColor={background}/><stop offset="0.48" stopColor={accent}/>
          <stop offset="0.78" stopColor={mix(accent, ink, 65)}/><stop offset="1" stopColor={background}/>
        </linearGradient>
      </defs>
      {Array.from({length: poster ? 2 : 38}, (_, i) => (
        <path key={i} d={poster ? 'M-310 462L70 780L-310 1098' :
          'M-120 380C336 380 396 1020 990 1020S1536 416 2060 416'}
          fill="none" stroke={poster ? accent : 'url(#stream)'} strokeWidth={poster ? 174 : 4}
          transform={poster ? 'translate(' + (i * 278 + 108 * progress) + ' 0)' :
            'translate(0 ' + (i * 4 - 110) + ') rotate(' + ((i - 19) * (0.83 - 0.44 * progress)) + ' 960 690)'}/>
      ))}
    </svg>
  );
}

const Avatar = () => <span style={{display: 'grid', placeItems: 'center', fontSize: 16,
  width: 36, height: 36, background: highlight, color: ui, borderRadius: '50%'}}>{owner.initials}</span>;

function Ticket({act, frame}: {act: number; frame: number}) {
  const {arrive, open: showMenu, hover, assign} = timing;
  const entering = act === 0;
  const choosing = act === 1;
  const assigned = act === 2 || (choosing && frame >= assign);
  const open = choosing && frame >= showMenu && frame < assign;
  const arrival = entering ? ramp(frame, 0, 32 * speed) : 1;
  const focus = entering ? 0 : choosing ? ramp(frame, 0, 36 * speed) : 1 - ramp(frame, 0, 50 * speed);
  const zoom = motion.camera === 'fixed' ? 0 : focus;
  const scale = split ? 0.97 + zoom * 0.06 : poster ? 1.02 + zoom * 0.11 : 1 + zoom * 0.32;
  const enter = ramp(frame, arrive - 28 * speed, arrive);
  const move = ramp(frame, hover - 23 * speed, hover);
  const leave = ramp(frame, 112, 112 + 32 * speed);
  const press = Math.max(0, 1 - Math.min(Math.abs(frame - showMenu), Math.abs(frame - assign)) / 5);
  const done = choosing ? ramp(frame, assign, assign + 17 * speed) : Number(assigned);
  const active = choosing && frame >= arrive && frame < assign;
  const confirm = choosing ? ramp(frame, assign, assign + 54) : Number(assigned);
  const receipt = act === 2 ? ramp(frame, 10, 79) : 0;

  return (
    <div style={{position: 'absolute', left: split ? 778 : poster ? 670 : 430,
      top: split ? 310 : poster ? 443 : 402, width: 1060, height: 514,
      transform: 'translateY(' + ((1 - arrival) * (poster ? 105 : 40)) + 'px) scale(' + scale + ')',
      opacity: arrival, fontFamily: code ? mono : sans, color: text,
      borderRadius: radius, background: ui, boxShadow: '0 0 0 2px ' +
        (code ? accent : line) + (radius ? ', 0 30px 95px #0006' : '')}}>
      <header style={{height: 96, display: 'flex', alignItems: 'center', gap: 20, paddingInline: 48,
        fontSize: 23, borderBottom: '2px solid ' + line}}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={text} strokeWidth="1.8">
          <path d="M2 13L5 5H19L22 13V20H2ZM2 13H8L10 16H14L16 13H22" strokeLinejoin="round"/>
        </svg>
        <strong>Team inbox</strong><span style={{color: muted}}>/</span>{request.team}
        <span style={{marginLeft: 'auto', font: '500 21px ' + mono, color: muted}}>{request.id}</span>
      </header>
      <div style={{margin: '53px 48px 0', display: 'flex', alignItems: 'center', gap: 14,
        fontWeight: 540, color: assigned ? highlight : muted, fontSize: 23}}>
        <span style={{width: 16, height: 16, borderRadius: '50%', boxSizing: 'border-box',
          background: assigned ? highlight : 'transparent', border: '3px solid currentColor'}}/>
        {assigned ? 'Assigned' : 'Unassigned'}
      </div>
      <div style={{margin: '14px 48px 0', fontSize: code ? 43 : 54, fontWeight: 690, letterSpacing: '-0.05em'}}>
        {request.title}
      </div>
      <div style={{position: 'absolute', right: 48, top: 199, width: 271, height: 76,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 13,
        fontSize: 25, fontWeight: 620, borderRadius: radius * 0.48, color: assigned ? text : ui,
        background: assigned ? mix(accent, ui, 14) : active ? highlight : text,
        transform: 'scale(' + (1 + (choosing && !open && !assigned ? enter * 0.09 : 0) - (open ? 0 : press * 0.045)) + ')'}}>
        {assigned ? <><Avatar/>{owner.name}</> : <>Assign owner
          <svg width="20" height="12" viewBox="0 0 20 12" fill="none">
            <path d="M2 2L10 10L18 2" stroke="currentColor" strokeWidth="2.5"/>
          </svg></>}
      </div>
      {assigned && <div style={{position: 'absolute', inset: '339px 0 0', background: text,
        borderRadius: '0 0 ' + radius + 'px ' + radius + 'px', clipPath: 'inset(0 ' + 100 * (1 - confirm) + '% 0 0)'}}/>}
      <div style={{position: 'absolute', top: 339, opacity: 1 - ramp(receipt, 0, 0.2), left: 48, right: 48, paddingTop: 46,
        borderTop: '2px solid ' + line, display: 'flex', alignItems: 'center', gap: 18,
        color: assigned ? ui : muted, fontSize: 27, fontWeight: assigned ? 630 : 450,
        clipPath: assigned ? 'inset(0 ' + 100 * (1 - confirm) + '% 0 0)' : undefined}}>
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <circle cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="2" strokeDasharray={assigned ? 'none' : '5 5'}/>
          <path d="M11 20l6 6 12-13" stroke="currentColor" strokeWidth="3" pathLength="1"
            strokeDasharray="1" strokeDashoffset={1 - done}/>
        </svg>
        {assigned ? 'Assigned to ' + owner.name : 'Waiting for an owner'}
      </div>
      {receipt > 0 && <div style={{
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: text, color: ui, borderRadius: radius,
        clipPath: 'inset(' + 66 * (1 - receipt) + '% 0 0 0)',
      }}>
        <div style={{display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 20,
          transform: 'translateY(' + 169 * (1 - receipt) + 'px) scale(' + (0.62 + 0.38 * receipt) + ')'}}>
          <div style={{font: '500 23px ' + mono}}>{request.id}</div>
          <div style={{fontSize: 42, fontWeight: 560, letterSpacing: '-0.04em'}}>{request.title}</div>
          <div style={{display: 'flex', alignItems: 'center', gap: 21, fontSize: code ? 52 : 64,
            letterSpacing: '-0.048em', fontWeight: 720}}>
            <svg width="66" height="66" viewBox="0 0 66 66">
              <circle cx="33" cy="33" r="32" fill={ui}/>
              <path d="M17 34l11 11 21-23" stroke={text} strokeWidth="6" fill="none" strokeLinecap="round"
                pathLength="1" strokeDasharray="1" strokeDashoffset={1 - ramp(frame, 44, 74)}/>
            </svg>
            Assigned to {owner.name}
          </div>
        </div>
      </div>}
      {open && <div style={{position: 'absolute', top: 287, right: 48, width: 392,
        background: ui, borderRadius: radius * 0.6, padding: 12, boxShadow: '0 0 0 2px ' + line + ', 0 14px 40px #0002',
        clipPath: frame >= showMenu + 9 * speed ? 'none' : 'inset(0 0 ' + 100 * (1 - ramp(frame, showMenu, showMenu + 9 * speed)) + '% 0)'}}>
        <div style={{padding: '8px 16px 15px', fontSize: 20, color: muted}}>Assign owner</div>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, padding: '16px',
          borderRadius: radius * 0.37, background: frame >= hover ? mix(accent, ui, 20) : mix(text, ui, 4),
          fontSize: 24, fontWeight: 620}}>
          <Avatar/>{owner.name}<span style={{marginLeft: 'auto', color: muted, fontSize: 19}}>{owner.team}</span>
        </div>
      </div>}
      {choosing && <svg width="44" height="52" viewBox="0 0 32 38" style={{
        position: 'absolute', left: 1008 - enter * 66 - move * 94 + leave * 124,
        top: 462 - enter * 215 + move * 139 + leave * 68, opacity: Math.min(1, enter * 3) * (1 - leave),
        transformOrigin: 'top left', transform: 'scale(' + (1 - press * 0.2) + ')',
        filter: 'drop-shadow(0 4px 4px #0003)'}}>
        <path d="M3 3L28 21L17 23L12 34Z" stroke={ui} strokeWidth="2.6" fill={text} strokeLinejoin="round"/>
      </svg>}
    </div>
  );
}

export const MainComp: React.FC = () => {
  const frame = useCurrentFrame();
  const ready = useWaitForFonts(fonts, {strict: true});
  const act = board.scenes.findIndex(scene =>
    frame >= scene.startFrame && frame < scene.startFrame + scene.durationInFrames);
  if (!ready || act < 0) return <AbsoluteFill style={{background}}/>;
  const scene = board.scenes[act];
  const local = frame - scene.startFrame;
  const close = act === 2 ? ramp(local, 88, 106) : 0;
  const lockup = act === 2 ? ramp(local, 100, 116) : 0;
  const title = ramp(local, 0, 13);
  const headline = scene.lyricOrHeadline;
  const size = poster ? (code ? 122 : serif ? 152 : 144) : split ? (code ? 83 : serif ? 136 : 101) : (code ? 99 : serif ? 132 : 114);
  const progress = act === 0 ? ramp(local, 0, 64 * speed) * 0.5 :
    act === 1 ? 0.5 + ramp(local, timing.open, timing.assign) * 0.5 : 1;

  return (
    <AbsoluteFill style={{background, color: ink, fontFamily: type.family, fontWeight: type.weight}}>
      <AbsoluteFill style={{opacity: 1 - close}}>
        <Trails progress={progress}/>
        <div style={{position: 'absolute', top: 63, left: poster ? 1570 : split ? 92 : '50%',
          transform: split || poster ? undefined : 'translateX(-50%)'}}><Brand/></div>
        <div style={{position: 'absolute', top: split ? 202 : poster ? 34 : 140, left: 92, width: split ? 622 : poster ? 1420 : 1736,
          height: split ? 722 : poster ? 344 : 166, display: 'flex', alignItems: 'center', overflow: 'hidden',
          justifyContent: split || poster ? 'flex-start' : 'center'}}>
          <div style={{fontSize: size, lineHeight: 1.02, letterSpacing: serif ? '-0.036em' : '-0.062em',
            textWrap: 'balance', opacity: title, transform: 'translateY(' + (1 - title) * (poster ? 58 : 22) + 'px)'}}>
            {headline}
          </div>
        </div>
        <Ticket act={act} frame={local}/>
      </AbsoluteFill>
      {lockup > 0 && <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center',
        opacity: lockup, transform: 'translateX(' + (-50 * (1 - lockup)) + 'px)'}}>
        <Brand large/>
        <div style={{fontSize: serif ? 75 : 52, letterSpacing: '-0.04em', marginTop: 30}}>{headline}</div>
      </AbsoluteFill>}
    </AbsoluteFill>
  );
};
`;
