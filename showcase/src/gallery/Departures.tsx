import React from 'react';
import {AE_EASE, clamp01, detent, ease, evalMorphBox, mono, sans} from './shared';

const slate = '#152832',
  bright = '#ffca48',
  white = '#f1f6ed',
  low = '#89a5b3';
const counts = [12, 21, 16, 29, 24, 36, 30];
export function Departures({f}: {f: number}) {
  const drag = ease(f, 4, 45);
  const travel = drag * 6;
  const active = Math.round(travel);
  const value = counts[active];
  const grab = ease(f, 0, 5) - ease(f, 45, 49);
  const click = ease(f, 46, 50) - ease(f, 50, 54);
  const scrubX = 78 + 564 * drag;
  const snap = detent(f, 50, 64);
  const morph = clamp01(snap);
  const seek = ease(f, 58, 86);
  const cursorX = scrubX + 20 * (1 - grab) - click * 15 - 101 * seek;
  const cursorY = 606 + 25 * (1 - grab) - click * 18 - 150 * seek;
  const reset = f >= 88;
  const pan = (t: number) => 720 * AE_EASE.snappyWhip(clamp01(t / 8));
  const speed = pan(f - 88) - pan(f - 89);
  function layout(loop: boolean) {
    const idx = loop ? 0 : active;
    const x = loop ? 78 : scrubX;
    const k = loop ? 0 : morph;
    const n = loop ? counts[0] : value;
    const hour = String(idx + 6).padStart(2, '0');
    const spin = loop ? 0 : 1 - ease(Math.abs(travel - active), 0.32, 0.5);
    return (
      <g transform={`translate(${loop ? 720 : 0} 0)`}>
        <rect width={720} height={720} fill={slate} />
        <path
          fill={bright}
          transform="translate(54 54) scale(1.8) rotate(38 12 12)"
          d="M22 16v-2l-8.5-5V3a1.5 1.5 0 0 0-3 0v6L2 14v2l8.5-2.5V19L8 21v1l4-1 4 1v-1l-2.5-2v-5.5Z"
        />
        <text x={116} y={92} fontSize={46} fontWeight={610} letterSpacing={-2}>
          Departures
        </text>
        <text x={665} y={92} fontFamily={mono} textAnchor="end" fill={bright} fontSize={38}>
          {hour}:00
        </text>
        <path d="M52 129H668" stroke={low} strokeWidth={2} />
        {String(n)
          .split('')
          .map((v, i) => (
            <g key={i} transform={`translate(${53 + i * 101} 151)`}>
              <rect width={94} height={127} rx={12} fill="#314754" />
              <text
                x={47}
                y={66}
                dy={40}
                fontSize={116}
                textAnchor="middle"
                fontWeight={680}
                transform={`translate(0 ${65 * (1 - spin)}) scale(1 ${spin})`}
              >
                {v}
              </text>
              <path d="M0 63H94" stroke={slate} strokeWidth={4} />
            </g>
          ))}
        <text x={274} y={263} fontSize={38} fill={low}>
          flights
        </text>
        {counts.map((v, i) => {
          const height = v * 6.25;
          const bar = evalMorphBox(k, [
            {
              frame: 0,
              x: 78 + i * 94,
              y: 548 - height / 2,
              width: 64,
              height,
              radius: 9,
              easing: AE_EASE.aeFlowMid,
            },
            {
              frame: 1,
              x: i < 4 ? 122 + i * 159 : 199 + (i - 4) * 162,
              y: i < 4 ? 365 : 472,
              width: 143,
              height: 84,
              radius: 42,
            },
          ]);
          const selected = i === idx;
          const pop = loop ? 1 : 1 + (snap - k);
          const distance = Math.abs(i - (loop ? 0 : travel));
          return (
            <g key={i} transform={`translate(${bar.x} ${bar.y}) scale(${pop})`}>
              <rect
                x={-bar.width / 2}
                y={-bar.height / 2}
                width={bar.width}
                height={bar.height}
                rx={bar.radius}
                fill={selected ? bright : distance < 1.3 ? '#acc5cd' : '#526f7d'}
              />
              {k > 0.25 && (
                <text
                  fontSize={43}
                  textAnchor="middle"
                  y={15}
                  fontWeight={700}
                  fill={selected || distance < 1.3 ? slate : white}
                  transform={`scale(${clamp01((k - 0.25) / 0.75)})`}
                >
                  {v}
                </text>
              )}
            </g>
          );
        })}
        <path d="M78 606H642" stroke="#496472" strokeWidth={10} strokeLinecap="round" />
        <path d={`M78 606H${x}`} stroke={bright} strokeWidth={10} strokeLinecap="round" />
        {counts.map((_, i) => (
          <g key={i}>
            <circle cx={78 + 94 * i} cy={606} r={5} fill={white} />
            <text
              x={78 + i * 94}
              y={670}
              textAnchor="middle"
              fontSize={28}
              fontFamily={mono}
              fill={i === idx ? bright : low}
            >
              {String(i + 6).padStart(2, '0')}
            </text>
          </g>
        ))}
        <circle
          cx={x}
          cy={606}
          r={loop ? 19 : 19 + grab * 5 + click * 8}
          stroke={slate}
          strokeWidth={5}
          fill={bright}
        />
        <path
          transform={`translate(${loop ? 98 : cursorX} ${loop ? 631 : cursorY}) rotate(-12) scale(${loop ? 1 : 1 - 0.16 * click})`}
          d="M0 0L3 62L19 46L30 71L44 65L31 41L54 38Z"
          strokeLinejoin="round"
          fill={white}
          stroke={slate}
          strokeWidth={4}
        />
      </g>
    );
  }
  return (
    <svg width={720} height={720} style={{background: slate, fontFamily: sans}} fill={white}>
      <defs>
        <filter id="whip" x="-50%" width="200%">
          <feGaussianBlur stdDeviation={`${speed * 0.065} 0`} />
        </filter>
      </defs>
      <g transform={`translate(${-pan(f - 88)} 0)`} filter={reset ? 'url(#whip)' : undefined}>
        {layout(false)}
        {reset && layout(true)}
      </g>
    </svg>
  );
}
