export const datavizSource = String.raw`import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import board from '../storyboard.json';

const fontSpecs = ['400 100px "Instrument Serif"', '700 100px "Inter Variable"', '500 100px "JetBrains Mono Variable"'];
const color = {
  paper: '#f8f3e7',
  ink: '#142d29',
  muted: '#495c52',
  rule: '#d4cec0',
  orange: '#b64626',
  teal: '#176a5b',
};
const series = [
  {label: 'Before', hours: 5, color: color.orange, top: 93},
  {label: 'After', hours: 3, color: color.teal, top: 233},
] as const;
const maxHours = Math.max(...series.map(row => row.hours));
const saved = series[0].hours - series[1].hours;
const ticks = Array.from({length: maxHours + 1}, (_, hour) => hour);
const chartWidth = 702;
const scale = chartWidth / maxHours;
const xStart = 122;
const serif = '"Instrument Serif", Georgia, serif';
const mono = '"JetBrains Mono Variable", monospace';
const range = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
function reveal(frame: number, start: number, end: number) {
  return interpolate(frame, [start, end], [0, 1], {...range, easing: t => t * t * (3 - 2 * t)});
}

export const MainComp: React.FC = () => {
  const frame = useCurrentFrame();
  const ready = useWaitForFonts(fontSpecs, {strict: true});
  if (!ready) return <AbsoluteFill style={{backgroundColor: color.paper}} />;
  const afterScene = board.scenes[1];
  const isAfter = frame >= afterScene.startFrame;
  const scene = isAfter ? afterScene : board.scenes[0];
  const local = frame - scene.startFrame;
  const title = reveal(local, 0, 17);
  const completed = isAfter ? reveal(local, 67, 91) : 0;
  const bracket = isAfter ? reveal(local, 49, 91) : 0;
  const startBefore = xStart + series[0].hours * scale;

  return (
    <AbsoluteFill style={{
      color: color.ink, background: color.paper, fontFamily: '"Inter Variable", system-ui, sans-serif',
    }}>
      <header style={{
        position: 'absolute', top: 84, left: 96, right: 96, height: 48, display: 'flex',
        justifyContent: 'space-between', borderBottom: '1px solid ' + color.ink,
        fontFamily: mono, fontSize: 17, fontWeight: 550, letterSpacing: '0.06em',
      }}>
        <span>WEEKLY COORDINATION TIME</span><span style={{color: color.muted}}>ILLUSTRATIVE DATA</span>
      </header>
      <div style={{
        position: 'absolute', top: 230, left: 92, width: 658, opacity: title,
        transform: 'translateY(' + (12 * (1 - title)) + 'px)',
      }}>
        <div style={{
          fontSize: 147, fontFamily: serif, fontWeight: 400, letterSpacing: '-0.022em',
          lineHeight: 0.89, maxWidth: 580, textWrap: 'balance',
        }}>{scene.lyricOrHeadline}</div>
        <p style={{
          margin: '32px 0 0 6px', width: 496, color: color.muted,
          fontSize: 25, lineHeight: 1.42, textWrap: 'pretty',
        }}>{isAfter
          ? 'With a shared tracker, the example team spends three hours coordinating each week.'
          : 'How much time does an example team spend coordinating work each week?'}</p>
        {isAfter && (
          <div style={{
            margin: '42px 0 0 6px', display: 'flex', alignItems: 'center', gap: 15,
            color: color.teal, opacity: completed,
          }}>
            <span style={{fontFamily: serif, fontSize: 76, lineHeight: 1}}>−{saved}h</span>
            <span style={{fontSize: 20, fontWeight: 650}}>per week</span>
          </div>
        )}
      </div>

      <div style={{position: 'absolute', top: 266, left: 850, width: 934, height: 488}}>
        {ticks.map(hour => (
          <div key={hour} style={{
            position: 'absolute', top: 31, bottom: 81, left: xStart + hour * scale,
            borderLeft: '1px solid ' + (hour === 0 ? '#9c9d8f' : color.rule),
          }}>
            <span style={{
              position: 'absolute', left: -15, bottom: -30, width: 30, textAlign: 'center',
              fontFamily: mono, fontSize: 17, color: color.muted,
            }}>{hour}</span>
          </div>
        ))}
        <div style={{
          position: 'absolute', top: 454, left: xStart, fontFamily: mono,
          fontSize: 16, letterSpacing: '.025em', color: color.muted,
        }}>HOURS PER WEEK</div>

        {series.map((row, i) => {
          const visible = i === 0 ? 1 : Number(isAfter);
          const fill = i === 0 ? isAfter ? 1 : reveal(local, 14, 62) : reveal(local, 8, 56);
          const valueOpacity = reveal(fill, 0.79, 1);
          return (
            <div key={row.label} style={{opacity: visible}}>
              <span style={{
                position: 'absolute', left: 0, top: row.top + 24,
                fontSize: 23, letterSpacing: '-.03em', fontWeight: 690,
              }}>{row.label}</span>
              <div style={{
                position: 'absolute', left: xStart, top: row.top,
                width: row.hours * scale * fill, height: 74, background: row.color,
                borderRadius: '0 3px 3px 0', opacity: i === 0 && isAfter ? 0.73 : 1,
              }} />
              <span style={{
                position: 'absolute', left: xStart + row.hours * scale + 15,
                top: row.top + 17, opacity: valueOpacity, color: row.color,
                fontFamily: mono, fontSize: 32, fontWeight: 650, letterSpacing: '-.06em',
              }}>{row.hours}h</span>
            </div>
          );
        })}
        {isAfter && (
          <div style={{
            position: 'absolute', top: 332, left: startBefore - saved * scale * bracket, width: saved * scale * bracket,
            height: 15, border: '1px solid ' + color.teal, borderTop: 0,
            opacity: bracket,
          }}>
            <span style={{
              opacity: completed, whiteSpace: 'nowrap', position: 'absolute', top: 25, width: '100%', textAlign: 'center',
              fontFamily: mono, fontSize: 17, fontWeight: 550, color: color.teal,
            }}>{saved}h saved</span>
          </div>
        )}
      </div>
      <div style={{position: 'absolute', left: 96, right: 96, bottom: 88, borderBottom: '1px solid ' + color.ink}} />
    </AbsoluteFill>
  );
};
`;
