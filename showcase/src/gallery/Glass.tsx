import React from 'react';
import {MorphSequence} from '../../../skills/open-mograph/scripts/kit/director';
import {MaskPortal} from '../../../skills/open-mograph/scripts/kit/premium';
import {burst, period, pose, range, scene, stages, tau} from './shared';
import {glass as c} from './references/tokens.json';

const play = {w: 330, h: 330, r: 165};
const keys = [
  pose(0, play),
  pose(scene, {w: 610, h: 226, r: 113, ...burst('extended', 'early')}),
  pose(2 * scene, {x: -71, w: 394, h: 394, r: 47, angle: -9, ...burst('extended', 'middle')}),
  pose(period, {...play, transition: 'optical', ...burst('extended', 'late')}),
];

export function Glass({f}: {f: number}) {
  const phase = (tau * f) / period;
  const {second: wave, third: vinyl} = stages(f);
  const {x, w, h, r, angle} = MorphSequence(keys, f);
  const box = {x: -w / 2, y: -h / 2, width: w, height: h, rx: r};
  const transform = `translate(${x} ${15 * Math.sin(phase * 2)}) rotate(${angle})`;
  const cover = Math.max(0, 1 - 2 * (wave + vinyl));
  const controls = Math.max(0, 2 * wave - 1);
  const label = Math.max(0, 2 * vinyl - 1);
  return (
    <svg width="100%" height="100%" viewBox="-360 -360 720 720">
      <defs>
        <linearGradient id="sky" x2=".6" y2="1">
          <stop stopColor={c.butter} />
          <stop offset=".48" stopColor={c.peach} />
          <stop offset="1" stopColor={c.berry} />
        </linearGradient>
        <radialGradient id="orb" cx=".27" cy=".2" r=".78">
          <stop stopColor={c.butter} />
          <stop offset=".4" stopColor={c.peach} />
          <stop offset=".79" stopColor={c.berry} />
          <stop offset="1" stopColor={c.plum} />
        </radialGradient>
        <linearGradient id="silk" x2=".6" y2=".92">
          <stop stopColor={c.berry} />
          <stop offset=".5" stopColor={c.plum} />
          <stop offset=".8" stopColor={c.orchid} />
          <stop offset="1" stopColor={c.peach} />
        </linearGradient>
        <linearGradient id="frost" x2=".85" y2=".85">
          <stop stopColor={c.white} stopOpacity=".63" />
          <stop offset=".5" stopColor={c.white} stopOpacity=".14" />
          <stop offset="1" stopColor={c.white} stopOpacity=".39" />
        </linearGradient>
        <linearGradient id="rim" x2=".5" y2="1">
          <stop stopColor={c.white} />
          <stop offset=".48" stopColor={c.white} stopOpacity=".28" />
          <stop offset="1" stopColor={c.white} stopOpacity=".86" />
        </linearGradient>
        <filter id="frostBlur">
          <feGaussianBlur stdDeviation="27" />
        </filter>
        <filter id="shade">
          <feGaussianBlur stdDeviation="19" />
        </filter>
        <MaskPortal id="player" w={w} h={h} r={r} />
        <g id="wallpaper">
          <rect x="-490" y="-490" width="980" height="980" fill="url(#sky)" />
          <circle cx="205" cy="-222" r="206" fill="url(#orb)" />
          <path d="M-470 -223 C-45 -372 -17 252 470 -45 V470 H-470Z" fill="url(#silk)" />
          <circle cx="-203" cy="263" r="220" fill="url(#orb)" />
        </g>
        <g id="record">
          <circle r="184" fill={c.dark} />
          {range(21).map((i) => (
            <circle
              key={i}
              r={78 + i * 5}
              fill="none"
              stroke={c.orchid}
              strokeOpacity=".32"
              strokeWidth="2"
            />
          ))}
          <path
            d="M-159 -90 A183 183 0 0 1 -83 -163 L159 90 A183 183 0 0 1 83 163Z"
            fill={c.white}
            opacity=".16"
          />
          <circle r="72" fill={c.peach} />
          <circle r="12" fill={c.dark} />
        </g>
      </defs>
      <use href="#wallpaper" />
      <g transform={transform}>
        <rect {...box} y={box.y + 23} fill={c.plum} opacity=".46" filter="url(#shade)" />
        {vinyl > 0 && (
          <use
            href="#record"
            transform={`translate(${179 * vinyl} 0) scale(${vinyl}) rotate(${(720 * f) / period})`}
          />
        )}
        <g clipPath="url(#player)">
          <g transform={`rotate(${-angle}) translate(${-x} ${-15 * Math.sin(phase * 2)})`}>
            <use href="#wallpaper" filter="url(#frostBlur)" />
          </g>
          <rect {...box} fill={c.plum} opacity=".28" />
          <rect {...box} fill="url(#frost)" />
          <path
            d="M-70 -330 H18 L-149 330 H-240Z"
            transform={`translate(${470 * Math.sin(phase)})`}
            fill={c.white}
            opacity=".09"
          />
          <g fill={c.white}>
            <path
              transform={`scale(${cover * (1 + 0.045 * Math.sin(phase * 6))})`}
              d="M-47 -66 Q-47 -86 -28 -75 L78 -12 Q96 0 78 12 L-28 75 Q-47 86 -47 66Z"
            />
            {controls > 0 && (
              <g transform={`scale(${controls})`}>
                <rect x="-243" y="-40" width="24" height="80" rx="8" />
                <rect x="-203" y="-40" width="24" height="80" rx="8" />
                {range(25).map((i) => {
                  const bar =
                    17 +
                    (63 + 47 * Math.cos(i * 0.5 + phase * 6)) * (0.54 + 0.46 * Math.sin(i * 2 - phase * 13));
                  return <rect key={i} x={-122 + 15 * i} y={-bar / 2} width="9" height={bar} rx="4.5" />;
                })}
              </g>
            )}
            {label > 0 && (
              <g transform={`scale(${label})`}>
                <g transform={`translate(0 -55) rotate(${f * 0.44})`}>
                  {range(12).map((i) => (
                    <ellipse key={i} cy="-61" rx="22" ry="53" transform={`rotate(${i * 30})`} />
                  ))}
                  <circle r="23" fill={c.berry} />
                </g>
                <text
                  y="144"
                  textAnchor="middle"
                  fontFamily="Instrument Serif"
                  fontStyle="italic"
                  fontSize="105"
                >
                  Bloom
                </text>
              </g>
            )}
          </g>
        </g>
        <rect {...box} fill="none" stroke="url(#rim)" strokeWidth="4" />
      </g>
    </svg>
  );
}
