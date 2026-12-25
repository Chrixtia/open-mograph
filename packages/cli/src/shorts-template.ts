export const shortsSource = String.raw`import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {useWaitForFonts} from './kit/fonts';
import board from '../storyboard.json';

const cobalt = '#173CD8';
const butter = '#FFE48A';
const looks = [
  {sky: butter, ink: '#132A97', orb: cobalt, mask: butter, orbit: '#C29C31', earth: cobalt, ridges: '#8198FF'},
  {sky: '#182D97', ink: '#FFF2BD', orb: butter, mask: '#182D97', orbit: '#5772E0', earth: '#101F69', ridges: '#516FDD'},
] as const;
const stars = [[220, 967, 14], [720, 898, 10], [873, 1050, 22], [283, 1120, 8], [650, 940, 8]];
const rings = [218, 280, 352];
const orbSize = 242;
const crescentFrames = 14;
const fontSpecs = ['860 110px "Inter Variable"'];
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
  const travel = (1 - Math.cos(Math.PI * phase)) / 2;
  const orbitProgress = night ? 1 - travel : travel;
  // Both posters share a visible disk at the turn, above the foreground hill.
  const orbX = 326 + 428 * orbitProgress;
  const orbY = 1240 - 180 * orbitProgress - 135 * Math.sin(Math.PI * orbitProgress);
  const crescent = interpolate(local, [0, crescentFrames], [0, 1], {
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const titleArrival = interpolate(phase, [0, 0.13], [20, 0], {
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const words = (scene.lyricOrHeadline ?? '').trim().split(/\s+/u).filter(Boolean);
  const emphasis = words.at(-1);
  const lead = words.slice(0, -1).join(' ');
  const fontSize = Math.min(153, 1430 / Math.max(7, ...words.map(word => [...word].length)));

  return (
    <AbsoluteFill style={{backgroundColor: look.sky, overflow: 'hidden'}}>
      <div style={{
        position: 'absolute', width: 1080, height: 1920, left: '50%', top: '50%',
        transform: 'translate(-50%, -50%) scale(' + scale + ')', overflow: 'hidden',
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
            position: 'absolute', left: x, top: y, width: size, height: size, backgroundColor: butter,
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
              position: 'absolute', inset: 0, borderRadius: '50%', backgroundColor: look.mask,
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
          position: 'absolute', left: 96, right: 154, top: 360,
          transform: 'translateY(' + titleArrival + 'px)', overflowWrap: 'anywhere',
          color: look.ink, fontFamily: '"Inter Variable", sans-serif', fontWeight: 860,
          fontSize, lineHeight: 0.96, letterSpacing: '-0.077em',
        }}>
          {lead && <div>{lead}</div>}
          {emphasis && <div>{emphasis}</div>}
        </div>
      </div>
    </AbsoluteFill>
  );
};
`;
