export const datavizSource = String.raw`import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import board from '../storyboard.json';
import tokens from '../references/tokens.json';

const {colors, type, layout, motion} = tokens;
const headline = JSON.stringify(type.family);
const fontSpecs = [type.weight + ' 100px ' + headline, '700 100px "Inter Variable"', '500 100px "JetBrains Mono Variable"'];
const original = colors.background.toUpperCase() === '#F8F3E7' && colors.ink.toUpperCase() === '#142D29' &&
  colors.accent.toUpperCase() === '#B64626';
const color = {
  paper: colors.background,
  ink: colors.ink,
  muted: 'color-mix(in srgb, ' + colors.ink + ' 76%, ' + colors.background + ')',
  rule: 'color-mix(in srgb, ' + colors.ink + ' 18%, ' + colors.background + ')',
  result: original ? '#176a5b' : colors.ink,
};
const centered = layout === 'center';
const poster = layout === 'poster';
const serif = type.family === 'Instrument Serif';
const headingSize = serif && !centered ? 147 : 110;
const series = [
  {label: 'Before', hours: 5, color: colors.accent, top: 93},
  {label: 'After', hours: 3, color: color.result, top: 233},
] as const;
const maxHours = Math.max(...series.map(row => row.hours));
const saved = series[0].hours - series[1].hours;
const ticks = Array.from({length: maxHours + 1}, (_, hour) => hour);
const chartWidth = 702;
const scale = chartWidth / maxHours;
const xStart = 122;
const mono = '"JetBrains Mono Variable", monospace';
const range = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
function reveal(frame: number, start: number, end: number) {
  return interpolate(frame, [start, end], [0, 1], {
    ...range,
    easing: t => motion.pace === 'punchy' ? 1 - (1 - t) ** 4
      : motion.pace === 'calm' ? t ** 2 : t * t * (3 - 2 * t),
  });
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
  const push = motion.camera === 'push' ? 0.95 + 0.05 * reveal(frame, 0, 62) : 1;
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
        position: 'absolute', top: centered ? 178 : 230, left: centered ? 96 : poster ? 1140 : 92,
        width: centered ? 1728 : 658, opacity: title, textAlign: centered ? 'center' : 'left',
        transform: 'translateY(' + (12 * (1 - title)) + 'px)',
      }}>
        <div style={{
          fontSize: headingSize, fontFamily: headline, fontWeight: type.weight, letterSpacing: serif ? '-0.022em' : '-0.055em',
          lineHeight: serif ? 0.89 : 1, maxWidth: centered ? '100%' : 580, textWrap: 'balance',
        }}>{scene.lyricOrHeadline}</div>
        <p style={{
          margin: centered ? '24px auto 0' : '32px 0 0 6px', width: centered ? '100%' : 496, color: color.muted,
          fontSize: 25, lineHeight: 1.42, textWrap: 'pretty',
        }}>{isAfter
          ? 'With a shared tracker, the example team spends three hours coordinating each week.'
          : 'How much time does an example team spend coordinating work each week?'}</p>
        {isAfter && (
          <div style={{
            margin: centered ? '0 auto' : '42px 0 0 6px', display: 'flex', alignItems: 'center', gap: 15,
            ...(centered ? {position: 'absolute', top: 716, width: '100%', justifyContent: 'center'} as const : {}),
            color: color.result, opacity: completed,
          }}>
            <span style={{fontFamily: headline, fontWeight: type.weight, fontSize: centered ? 60 : 76, lineHeight: 1}}>−{saved}h</span>
            <span style={{fontSize: 20, fontWeight: 650}}>per week</span>
          </div>
        )}
      </div>

      <div style={{
        position: 'absolute', top: centered ? 380 : 266, left: centered ? 493 : poster ? 96 : 850,
        width: 934, height: 488, transformOrigin: xStart + 'px center', transform: 'scale(' + push + ')',
      }}>
        {ticks.map(hour => (
          <div key={hour} style={{
            position: 'absolute', top: 31, bottom: 81, left: xStart + hour * scale,
            borderLeft: '1px solid ' + (hour === 0 ? color.muted : color.rule),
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
                top: row.top + 17, opacity: valueOpacity, color: original ? row.color : color.ink,
                fontFamily: mono, fontSize: 32, fontWeight: 650, letterSpacing: '-.06em',
              }}>{row.hours}h</span>
            </div>
          );
        })}
        {isAfter && (
          <div style={{
            position: 'absolute', top: 332, left: startBefore - saved * scale * bracket, width: saved * scale * bracket,
            height: 15, border: '1px solid ' + color.result, borderTop: 0,
            opacity: bracket,
          }}>
            <span style={{
              opacity: completed, whiteSpace: 'nowrap', position: 'absolute', top: 25, width: '100%', textAlign: 'center',
              fontFamily: mono, fontSize: 17, fontWeight: 550, color: color.result,
            }}>{saved}h saved</span>
          </div>
        )}
      </div>
      <div style={{position: 'absolute', left: 96, right: 96, bottom: 88, borderBottom: '1px solid ' + color.ink}} />
    </AbsoluteFill>
  );
};
`;
