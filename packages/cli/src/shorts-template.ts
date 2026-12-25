export const shortsSource = String.raw`import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import board from '../storyboard.json';
import tokens from '../references/tokens.json';

const {colors, type, layout, motion} = tokens;
const {background, ink, accent} = colors;
const original = background.toUpperCase() === '#FFE48A' && ink.toUpperCase() === '#132A97' && accent.toUpperCase() === '#173CD8';
const mix = (a: string, b: string, amount: number) => 'color-mix(in srgb, ' + a + ' ' + amount + '%, ' + b + ')';
const looks = [
  {sky: background, ink, orb: accent, orbit: original ? '#C29C31' : mix(ink, background, 42),
    earth: accent, ridges: original ? '#8198FF' : mix(background, accent, 48)},
  {sky: original ? '#182D97' : ink, ink: original ? '#FFF2BD' : background, orb: background,
    orbit: original ? '#5772E0' : mix(background, ink, 42), earth: original ? '#101F69' : mix(ink, background, 83),
    ridges: original ? '#516FDD' : mix(background, ink, 42)},
] as const;
const centered = layout === 'center';
const split = layout === 'split';
const family = JSON.stringify(type.family);
const pace = motion.pace === 'calm' ? 1.4 : motion.pace === 'punchy' ? 0.6 : 1;
const stars = [[220, 967, 14], [720, 898, 10], [915, 1050, 22], [283, 1120, 8], [650, 940, 8]];
const rings = [218, 280, 352];
const orbSize = 242;
const crescentFrames = 14;
const fontSpecs = [type.weight + ' 110px ' + family];
const sample = board.scenes.map(scene => scene.lyricOrHeadline).join(' ');

export const MainComp: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const ready = useWaitForFonts(fontSpecs, {sample, strict: true});
  const index = board.scenes.findIndex(scene =>
    frame >= scene.startFrame && frame < scene.startFrame + scene.durationInFrames);
  const scene = board.scenes[index];
  const look = looks[Math.max(0, index) % looks.length];
  if (!scene || !ready) return <AbsoluteFill style={{backgroundColor: look.sky}} />;

  const scale = Math.min(width / 1080, height / 1920);
  const night = index % 2 === 1;
  const local = frame - scene.startFrame;
  const phase = local / Math.max(1, scene.durationInFrames - 1);
  const travel = motion.pace === 'punchy' ? Easing.inOut(Easing.cubic)(phase)
    : motion.pace === 'calm' ? phase : (1 - Math.cos(Math.PI * phase)) / 2;
  const orbitProgress = night ? 1 - travel : travel;
  // Both posters share a visible disk at the turn, above the foreground hill.
  const orbX = centered ? 540 : 326 + 428 * orbitProgress;
  const orbY = centered ? 1220 - 220 * orbitProgress : 1240 - 180 * orbitProgress - 135 * Math.sin(Math.PI * orbitProgress);
  const push = motion.camera === 'push' ? 1 + 0.04 * orbitProgress : 1;
  const crescent = interpolate(local, [0, crescentFrames * pace], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const titleArrival = interpolate(phase, [0, 0.13 * pace], [20, 0], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const words = (scene.lyricOrHeadline ?? '').trim().split(/\s+/u).filter(Boolean);
  const emphasis = words.at(-1);
  const lead = words.slice(0, -1).join(' ');
  const mono = type.family === 'JetBrains Mono Variable';
  const leadWidth = Math.max(1, [...lead].length);
  const fontSize = Math.min(153, (mono ? 1370 : 1530) / leadWidth,
    1320 / Math.max(1, (emphasis?.length ?? 0) * (split ? 1.6 : 1)));

  return (
    <AbsoluteFill style={{backgroundColor: look.sky, overflow: 'hidden'}}>
      <div style={{
        position: 'absolute', width: 1080, height: 1920, left: '50%', top: '50%',
        transform: 'translate(-50%, -50%) scale(' + scale * push + ')', overflow: 'hidden',
      }}>
        <div aria-hidden style={{
          position: 'absolute', width: 768, height: 392, left: 155, top: 969,
          borderRadius: '50%', border: '2px solid ' + look.orbit, transform: 'rotate(15deg)',
        }} />
        <div aria-hidden style={{
          position: 'absolute', width: 818, height: 458, left: 133, top: 943,
          borderRadius: '50%', border: '2px dashed ' + look.orbit, transform: 'rotate(-14deg)',
        }} />
        {night && stars.map(([x, y, size], star) => (
          <div aria-hidden key={x} style={{
            position: 'absolute', left: x, top: y, width: size, height: size, backgroundColor: look.orb,
            transform: 'rotate(45deg)', opacity: 0.65 + 0.35 * Math.sin(local / 22 + star) ** 2,
          }} />
        ))}
        <div aria-hidden style={{
          position: 'absolute', left: orbX, top: orbY, width: orbSize, height: orbSize, transform: 'translate(-50%, -50%)',
        }}>
          {!night && rings.map(radius => (
            <div key={radius} style={{
              position: 'absolute', left: '50%', top: '50%', width: radius + 45, height: radius + 45,
              transform: 'translate(-50%, -50%)', border: '2px solid ' + look.orbit, borderRadius: '50%',
            }} />
          ))}
          <div style={{
            position: 'absolute', inset: 0, backgroundColor: look.orb, borderRadius: '50%', overflow: 'hidden',
          }}>
            {night && <div style={{
              position: 'absolute', inset: 0, borderRadius: '50%', backgroundColor: look.sky,
              transform: 'translate(' + (110 - 79 * crescent) + '%, -17%)',
            }} />}
          </div>
        </div>
        <div aria-hidden style={{
          position: 'absolute', left: -165, right: -165, top: 1220, height: 985,
          borderRadius: '50% 50% 0 0 / 15% 15% 0 0', transform: 'rotate(-11deg)',
          backgroundColor: look.earth,
        }}>
          {[0, 1, 2, 3].map(ridge => (
            <div key={ridge} style={{
              position: 'absolute', left: -95, right: -95, height: 370, top: 58 + ridge * 80,
              borderTop: '5px solid ' + look.ridges, borderRadius: '50%',
            }} />
          ))}
        </div>
        <div style={{
          position: 'absolute', left: 96, right: 177, top: centered ? 310 : 360,
          textAlign: centered ? 'center' : 'left',
          transform: 'translateY(' + titleArrival + 'px)', overflowWrap: 'anywhere',
          color: look.ink, fontFamily: family, fontWeight: type.weight,
          fontSize, lineHeight: 0.96, letterSpacing: type.family === 'Instrument Serif' ? '-0.02em' : '-0.05em',
        }}>
          {lead && <div style={{fontSize: split ? '0.76em' : '1em'}}>{lead}</div>}
          {emphasis && <div style={{
            textAlign: split ? 'right' : 'inherit', fontSize: split ? '1.6em' : '1em',
          }}>{emphasis}</div>}
        </div>
      </div>
    </AbsoluteFill>
  );
};
`;
