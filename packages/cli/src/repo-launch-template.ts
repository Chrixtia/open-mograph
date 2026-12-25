export const repoLaunchSource = String.raw`import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import board from '../storyboard.json';

const field = 'radial-gradient(ellipse at 77% 53%, #28295e 0%, #191c3b 42%, #111426 78%)';
const fontSpecs = ['740 100px "Inter Variable"', '650 100px "JetBrains Mono Variable"'];
const ink = '#12162a';
const muted = '#626981';
const border = '#e4e7f0';
const accent = '#4c42d8';
const mono = '"JetBrains Mono Variable", monospace';

const stages = [
  {status: 'Unassigned', action: 'Assign owner'},
  {status: 'Unassigned', action: 'Assign owner'},
  {status: 'Assigned', action: 'Maya Chen'},
] as const;

// Local frames within the assignment and outcome scenes.
const timing = {
  pointerArrives: 38,
  open: 50,
  ownerArrives: 84,
  assign: 99,
  pointerExits: 137,
  outcomeHold: 88,
  endCardSettles: 106,
};

const request = {id: 'RLY-024', title: 'Review pricing page', team: 'Growth'};
const owner = {initials: 'MC', name: 'Maya Chen', team: 'Design'};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = (value: number) => value * value * (3 - 2 * value);

function ramp(frame: number, from: number, to: number, start: number, end: number) {
  return interpolate(frame, [from, to], [start, end], {...clamp, easing: ease});
}

const panel = {
  position: 'absolute',
  left: 748,
  top: 176,
  width: 1076,
  height: 728,
} as const;
const buttonPoint = {x: 889, y: 220};
const optionPoint = {x: 894, y: 326};

const Logo: React.FC<{large?: boolean}> = ({large = false}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: large ? 22 : 12}}>
    <svg width={large ? 72 : 36} height={large ? 72 : 36} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="#ada8ff" />
      <path d="M8 21h10l5-7h5M18 25l5-7" fill="none" stroke="#1a1647"
        strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span style={{fontSize: large ? 74 : 34, fontWeight: 740, letterSpacing: '-0.075em'}}>Relay</span>
  </div>
);

const Avatar: React.FC<{size?: number}> = ({size = 30}) => (
  <span style={{
    width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'grid',
    placeItems: 'center', background: '#e9e7ff', color: '#4a36a0',
    fontSize: size * 0.34, fontWeight: 750,
  }}>{owner.initials}</span>
);

const InboxIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 13l2.8-7h10.4l2.8 7v5H4v-5Zm0 0h4.5l1.5 2h4l1.5-2H20"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Check = () => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="m4.5 10 3.6 3.6 7.4-7.4" stroke="currentColor" strokeWidth="2.1"
      strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Pointer({frame}: {frame: number}) {
  const entry = ramp(frame, 7, timing.pointerArrives, 0, 1);
  const choose = ramp(frame, timing.open + 8, timing.ownerArrives, 0, 1);
  const leave = ramp(frame, timing.assign + 15, timing.pointerExits, 0, 1);
  const opacity = ramp(frame, 7, 15, 0, 1) * (1 - leave);
  const x = 1020 + (buttonPoint.x - 1020) * entry + (optionPoint.x - buttonPoint.x) * choose + 57 * leave;
  const y = 455 + (buttonPoint.y - 455) * entry + (optionPoint.y - buttonPoint.y) * choose + 30 * leave;
  const press = [timing.open, timing.assign].reduce((scale, at) =>
    scale - 0.13 * Math.max(0, 1 - Math.abs(frame - at) / 4), 1);
  return (
    <svg width="31" height="37" viewBox="0 0 31 37" aria-hidden="true" style={{
      position: 'absolute', left: x, top: y, opacity, zIndex: 4,
      transform: 'scale(' + press + ')', transformOrigin: 'top left',
      filter: 'drop-shadow(0 2px 3px #15162b42)',
    }}>
      <path d="M3 2.5 26 21l-10.5 1.5L11 33 3 2.5Z" fill="#18182e" stroke="white"
        strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

function Product({act, frame}: {act: number; frame: number}) {
  const interacting = act === 1;
  const assigned = act === 2 || (interacting && frame >= timing.assign);
  const menu = interacting && frame >= timing.open && frame < timing.assign;
  const hover = interacting && frame >= timing.pointerArrives && frame < timing.open;
  const optionHover = menu && frame >= timing.ownerArrives;
  const appearance = act === 0 ? ramp(frame, 0, 22, 0, 1) : 1;
  const departure = act === 2 ? ramp(frame, timing.outcomeHold, timing.endCardSettles, 0, 1) : 0;
  // Move the pointer and panel in the same coordinate space throughout the push.
  const focus = act === 0 ? 0 : interacting ? ramp(frame, 0, 46, 0, 1) : ramp(frame, 0, 83, 1, 0);
  const push = act === 0 ? ramp(frame, 0, 158, 0.88, 1) :
    interacting ? ramp(frame, 0, 158, 1, 1.08) : ramp(frame, 0, 85, 1.08, 1);
  const state = assigned ? stages[2] : stages[act];

  return (
    <section style={{
      ...panel, display: 'flex', background: '#fff', color: ink, borderRadius: 22,
      boxShadow: '0 0 0 1px #dce3ff40, 0 36px 90px #0609187a', overflow: 'hidden',
      opacity: appearance * (1 - departure),
      transform: 'translateY(' + (18 * (1 - appearance) + 8 * departure) + 'px) scale(' + push + ')',
      transformOrigin: '25% center',
    }}>
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', transformOrigin: 'right top',
        transform: 'scale(' + (1 + focus * (panel.width / (panel.width - 328) - 1)) + ')',
    }}>
        <aside style={{
          width: 328, flexShrink: 0, boxSizing: 'border-box', borderRight: '1px solid ' + border,
          background: '#f6f7fc', padding: '38px 28px',
        }}>
          <div style={{display: 'flex', alignItems: 'center', gap: 9, color: accent, fontWeight: 750, fontSize: 19}}>
            <InboxIcon /> Team inbox
          </div>
          <div style={{
            marginTop: 38, padding: '20px 17px', borderRadius: 12,
            background: '#eeedff', border: '1px solid #cfcaff',
          }}>
            <div style={{
              fontFamily: mono, fontSize: 14, fontWeight: 650, color: '#5646ad',
              letterSpacing: '0.015em',
            }}>{request.id}</div>
            <div style={{marginTop: 9, fontSize: 21, fontWeight: 700, letterSpacing: '-0.045em'}}>{request.title}</div>
            <div style={{display: 'flex', alignItems: 'center', gap: 7, marginTop: 17, fontSize: 15, color: assigned ? '#216047' : '#5e6280'}}>
              <span style={{
                width: 8, height: 8, borderRadius: '50%',
                background: assigned ? '#349268' : '#8186a9',
              }} />
              {state.status}
            </div>
          </div>
        </aside>

        <div style={{flex: 1, minWidth: 0, padding: '39px 48px'}}>
          <header style={{display: 'flex', alignItems: 'center', gap: 12, height: 26, color: muted, fontSize: 16}}>
            <span>{request.team}</span>
            <span aria-hidden="true">/</span>
            <span style={{fontFamily: mono, fontSize: 15, color: accent}}>{request.id}</span>
          </header>
          <div style={{marginTop: 36, fontWeight: 740, fontSize: 49, lineHeight: 1.08, letterSpacing: '-0.058em'}}>
            {request.title}
          </div>
          <div style={{position: 'absolute', top: 195, right: 48, display: 'flex', alignItems: 'center', gap: 14}}>
            <span style={{fontSize: 17, color: muted, fontWeight: 620}}>Owner</span>
            <div style={{
              width: 200, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
              borderRadius: 9, border: '1px solid ' + (assigned ? '#cfddda' : '#6258e4'),
              background: assigned ? '#f3faf6' : hover || menu ? '#563fce' : accent,
              color: assigned ? '#174d3b' : '#fff', fontSize: 18, fontWeight: 690,
            }}>
              {assigned && <Avatar size={29} />}
              {state.action}
              {!assigned && <span style={{fontSize: 19}} aria-hidden="true">⌄</span>}
            </div>
          </div>

          <div style={{position: 'absolute', left: 376, right: 48, top: 280, borderTop: '1px solid ' + border, paddingTop: 25}}>
            {assigned ? (
              <div style={{display: 'flex', alignItems: 'center', gap: 11}}>
                <span style={{
                  display: 'grid', placeItems: 'center', width: 27, height: 27,
                  borderRadius: '50%', color: '#216047', background: '#e2f4ea',
                }}><Check /></span>
                <span style={{fontSize: 18, color: '#215443', fontWeight: 660}}>Assigned to {owner.name}</span>
              </div>
            ) : (
              <div style={{color: muted, fontSize: 18}}>Waiting for an owner</div>
            )}
          </div>

          <div style={{
            position: 'absolute', top: 384, left: 376, right: 48,
            border: '1px solid ' + border, borderRadius: 12, padding: '24px 26px',
            background: '#fafbff',
          }}>
            <div style={{fontSize: 20, fontWeight: 730, letterSpacing: '-0.025em'}}>Review checklist</div>
            <ul style={{padding: '0 0 0 20px', margin: '14px 0 0', color: muted, fontSize: 18, lineHeight: 1.85}}>
              <li>Confirm plan names and prices</li>
              <li>Flag copy that needs a final edit</li>
            </ul>
          </div>

          {menu && (
            <div style={{
              position: 'absolute', top: 260, right: 48, width: 280, zIndex: 3,
              borderRadius: 11, border: '1px solid #dcdfed', background: '#fff',
              padding: 9, boxShadow: '0 14px 35px #28325c2c',
              opacity: ramp(frame, timing.open - 1, timing.open + 7, 0, 1),
            }}>
              <div style={{padding: '7px 9px 10px', fontSize: 15, color: muted, fontWeight: 620}}>Assign owner</div>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 11, borderRadius: 7,
                padding: '12px 10px', background: optionHover ? '#efedff' : '#f8f8fd',
              }}>
                <Avatar size={33} />
                <span style={{fontSize: 17, fontWeight: 700}}>{owner.name}</span>
                <span style={{marginLeft: 'auto', color: muted, fontSize: 14}}>{owner.team}</span>
              </div>
            </div>
          )}
        </div>
        {interacting && <Pointer frame={frame} />}
      </div>
    </section>
  );
}

export const MainComp: React.FC = () => {
  const frame = useCurrentFrame();
  const ready = useWaitForFonts(fontSpecs, {strict: true});
  const sceneIndex = board.scenes.findIndex(scene =>
    frame >= scene.startFrame && frame < scene.startFrame + scene.durationInFrames);
  if (!ready || sceneIndex < 0) return <AbsoluteFill style={{background: field}} />;
  const act = Math.min(sceneIndex, stages.length - 1);
  const scene = board.scenes[sceneIndex];
  const local = frame - scene.startFrame;
  const endCard = act === 2 ? ramp(local, timing.outcomeHold + 6, timing.endCardSettles + 6, 0, 1) : 0;
  const title = ramp(local, 0, 13, 0, 1) *
    (act === 2 ? 1 - ramp(local, timing.outcomeHold, timing.outcomeHold + 12, 0, 1) : 1);

  return (
    <AbsoluteFill style={{
      background: field,
      color: '#f5f3ff', fontFamily: '"Inter Variable", system-ui, sans-serif',
    }}>
      <div style={{position: 'absolute', top: 96, left: 96, opacity: 1 - endCard}}>
        <Logo />
      </div>
      <div style={{
        position: 'absolute', left: 96, top: 280, width: 602,
        display: 'flex', alignItems: 'center', height: 474,
        fontSize: 92, fontWeight: 740, lineHeight: 1.015, letterSpacing: '-0.055em',
        textWrap: 'balance', opacity: title, transform: 'translateY(' + (9 * (1 - title)) + 'px)',
      }}>{scene.lyricOrHeadline}</div>
      <Product act={act} frame={local} />
      {endCard > 0 && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 33, opacity: endCard,
          transform: 'translateY(' + (13 * (1 - endCard)) + 'px)',
        }}>
          <Logo large />
          <div style={{fontSize: 43, fontWeight: 530, letterSpacing: '-0.045em', color: '#dad8ff'}}>
            {scene.lyricOrHeadline}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
`;
