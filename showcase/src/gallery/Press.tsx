import React from 'react';
import {detent, ease, range, sans, serif, tau, partitionMorphBox} from './shared';
const paper = '#f6ebd7',
  carbon = '#1d1b16',
  acid = '#c1f429';
function sun(x: number, y: number, r: number, rotation: number, color: string) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotation})`} fill={color}>
      {range(12).map((i) => (
        <rect
          key={i}
          x={-r * 0.085}
          y={-r}
          width={r * 0.17}
          height={r * 2}
          transform={`rotate(${i * 15})`}
        />
      ))}
    </g>
  );
}
export function Press({f}: {f: number}) {
  const cycle = (f * tau) / 96;
  const u = detent(f, 0, 14) - detent(f, 76, 96);
  const ratio = 0.7 - 0.13 * u;
  const [a, b] = partitionMorphBox({x: 360, y: 360, width: 676, height: 676}, [ratio, 1 - ratio]);
  const x = 22 + a.width,
    y = 371 + 50 * u,
    r = a.width * 0.202,
    cx = x - r - 7,
    cy = 22 + (y - 22) * 0.5;
  const z = 18 ** (ease(f, 27, 39) - ease(f, 62, 74));
  const shift = ease(f, 30, 39) - ease(f, 62, 71);
  const sx = cx + (360 - cx) * shift,
    sy = cy + (360 - cy) * shift;
  const pressure = detent(f, 38, 49) - detent(f, 54, 65);
  return (
    <svg width="720" height="720" style={{background: paper, fontFamily: sans}} fill={carbon}>
      <defs>
        <clipPath id="counter">
          <ellipse cx={sx} cy={sy} rx={r * 0.46 * z} ry={(y - 22) * 0.27 * z} />
        </clipPath>
      </defs>
      <g transform={`translate(${sx} ${sy}) scale(${z}) translate(${-cx} ${-cy})`}>
        <rect x={22} y={22} width={676} height={676} fill="none" stroke={carbon} strokeWidth={4} />
        <rect x={x} y={22} width={b.width} height={y - 22} fill={acid} />
        <path d={`M${x} 22V698M22 ${y}H698`} stroke={carbon} strokeWidth={4} />
        <text
          x={24}
          y={y - 20}
          fontWeight={910}
          fontSize={(y - 22) * 1.16}
          textLength={a.width * 0.53}
          lengthAdjust="spacingAndGlyphs"
        >
          F
        </text>
        <ellipse cx={cx} cy={cy} rx={r} ry={(y - 22) * 0.448} />
        <text
          x={26}
          y={680}
          fontWeight={910}
          fontSize={(698 - y) * 1.17}
          letterSpacing="-20"
          textLength={a.width - 29}
          lengthAdjust="spacingAndGlyphs"
        >
          RM
        </text>
        {sun(b.x, cy, b.width * 0.407, (cycle * 180) / Math.PI, carbon)}
        <text
          x={b.x}
          y={(y + 698) / 2 + 40}
          textAnchor="middle"
          fontFamily={serif}
          fontStyle="italic"
          fontSize={122}
          textLength={b.width - 34}
          lengthAdjust="spacingAndGlyphs"
        >
          print
        </text>
      </g>
      <g clipPath="url(#counter)">
        <rect width={720} height={720} fill={acid} />
        <g
          transform={`translate(360 360) rotate(${-14 + pressure * 6}) scale(${0.72 + 0.28 * pressure} ${1.28 - 0.28 * pressure})`}
        >
          <path d="M-450 -219H450M-450 224H450" stroke={carbon} strokeWidth={9} />
          <text
            fontFamily={serif}
            fontSize={508}
            fontStyle="italic"
            textAnchor="middle"
            x={-18}
            y={168}
            textLength={596}
            lengthAdjust="spacingAndGlyphs"
          >
            Ink
          </text>
        </g>
        {sun(580, 95, 74, -f * 3, carbon)}
        {sun(136, 627, 74, -f * 3, carbon)}
      </g>
    </svg>
  );
}
