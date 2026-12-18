import React from 'react';
import {
  AE_EASE,
  ease,
  evalMorphBox,
  evalLockedOpticalZoom,
  partitionMorphBox,
  range,
  sans,
  serif,
  tau,
} from './shared';

const ink = '#152e29',
  blue = '#244cda',
  milk = '#fcfcf5';
const swatches = ['#ffdd9b', '#e2edfc', '#ffccc6'];
const names = ['Cosmos', 'Aster', 'Dahlia'];
function Flower({i, t}: {i: number; t: number}) {
  const petals = [9, 16, 12][i];
  return (
    <svg viewBox="-200 -200 400 400" width="100%" height="100%">
      <path
        d="M-5 230Q40 153 0 4M4 220Q-120 220 -151 137Q-26 125 4 220M20 182Q51 87 184 79Q132 164 20 182"
        fill="#166549"
        stroke="#166549"
        strokeWidth={8}
      />
      <g transform={`translate(0 -19) rotate(${t})`}>
        {range(petals).map((j) => (
          <g key={j} transform={`rotate(${(360 * j) / petals})`}>
            <path
              d={
                i === 1
                  ? 'M0 16 Q-63 -116 -12 -172 Q30 -189 29 -101 Q29 -53 0 16'
                  : 'M0 10 Q-103 -139 -18 -160 Q64 -181 52 -104 Q47 -43 0 10'
              }
              fill={['#ff582b', blue, '#c32a64'][i]}
              stroke={swatches[i]}
              strokeWidth={1.8}
            />
            <path d="M0 -16 Q-12 -72 1 -140 Q-8 -65 6 -18" fill="#151950" opacity=".45" />
          </g>
        ))}
        <circle r={44} fill={ink} />
        {range(65).map((j) => (
          <circle
            key={j}
            r={3.3}
            cx={Math.cos(j * 2.4) * Math.sqrt(j) * 4.9}
            cy={Math.sin(j * 2.4) * Math.sqrt(j) * 4.9}
            fill="#ffce49"
          />
        ))}
      </g>
    </svg>
  );
}
export function Archive({f}: {f: number}) {
  const s = ease(f, 0, 11) - ease(f, 84, 96);
  const dive = ease(f, 28, 41) - ease(f, 67, 80);
  const phase = (tau * f) / 96;
  const frame = {x: 360, y: 360};
  // Centered rail coordinates. The selected cell is the optical pivot.
  const {zoom} = evalLockedOpticalZoom(dive, {
    s: 0,
    e: 1,
    fromFocus: frame,
    toFocus: frame,
    fromZoom: 1.4,
    toZoom: 2.4,
    ez: AE_EASE.aeFlowMid,
  });
  const slots = partitionMorphBox({x: 360, y: 360, width: 444, height: 240}, [1, 1, 1]);
  const detail = evalMorphBox(dive, [
    {frame: 0, x: 360, y: 360, width: 166, height: 240, radius: 21, easing: AE_EASE.aeFlowSym},
    {frame: 1, x: 360, y: 360, width: 310, height: 310, radius: 2},
  ]);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: milk,
        fontFamily: sans,
        color: ink,
        overflow: 'hidden',
      }}
    >
      <div style={{position: 'absolute', inset: 0, transform: `scale(${zoom})`}}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            filter: 'blur(3px)',
            transform: `translateX(${s * 12}px)`,
          }}
        >
          {range(7).map((j) => (
            <div
              key={j}
              style={{
                position: 'absolute',
                left: 21 + j * 102,
                top: 34,
                width: 94,
                height: 50,
                borderRadius: 10,
                background: '#dce4e0',
              }}
            />
          ))}
          <div
            style={{
              position: 'absolute',
              top: 556,
              left: 75,
              width: 550,
              borderTop: '2px solid #acbab5',
              paddingTop: 12,
              fontSize: 30,
            }}
          >
            ←　　　　Collections　　　　　＋
          </div>
        </div>
        <div
          style={{
            position: 'absolute',
            top: 139,
            left: 139,
            fontSize: 49,
            fontWeight: 690,
            letterSpacing: '-.065em',
          }}
        >
          Herbarium
        </div>
        <div
          style={{
            position: 'absolute',
            top: 151,
            right: 143,
            width: 42,
            height: 42,
            borderRadius: 32,
            background: ink,
            color: milk,
            textAlign: 'center',
            fontSize: 30,
          }}
        >
          <svg width="42" height="42" viewBox="0 0 42 42">
            <path d="M13 29L29 13M14 13H29V28" stroke={milk} strokeWidth="3" fill="none" />
          </svg>
        </div>
        <div
          style={{position: 'absolute', left: 139, top: 210, width: 443, borderTop: '1px solid #b6c9bd'}}
        />
        {[0, 2, 1].map((i) => {
          const b = slots[i];
          const box = evalMorphBox(s, [
            {frame: 0, ...b, radius: 0, easing: AE_EASE.aeFlowSym},
            {frame: 1, x: 360 + (i - 1) * 169, y: 360, width: 146, height: 185, radius: 19},
          ]);
          const {x, y, width, height, radius} = i === 1 ? detail : box;
          const outside = i !== 1;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x - width / 2,
                top: y - height / 2,
                width: width + 0.4,
                height,
                overflow: 'hidden',
                borderRadius: outside ? radius : detail.radius,
                background: swatches[i],
                filter: outside ? `blur(${s * 2.2}px)` : 'none',
                transform: `rotate(${outside ? (i - 1) * s * 5 : 0}deg)`,
                boxShadow: i === 1 ? '0 7px 16px #13305924' : 'none',
              }}
            >
              <div
                style={{
                  height: height * (outside ? 0.86 : 0.73),
                  transform: `translateY(${12 + (outside ? 0 : Math.sin(phase) * 4)}px)`,
                }}
              >
                <Flower i={i} t={outside ? i * 8 : Math.sin(phase) * 8 + dive * 46} />
              </div>
              <div
                style={{
                  position: 'absolute',
                  bottom: 9,
                  left: 18,
                  fontFamily: serif,
                  fontStyle: 'italic',
                  fontSize: outside ? 24 : 36 + dive * 14,
                }}
              >
                {names[i]}
              </div>
              {!outside && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 14,
                    right: 14,
                    width: 30,
                    height: 30,
                    background: milk,
                    borderRadius: 30,
                    lineHeight: '29px',
                    fontSize: 19,
                    textAlign: 'center',
                  }}
                >
                  {dive > 0.55 ? '−' : '+'}
                </div>
              )}
            </div>
          );
        })}
        <div
          style={{
            position: 'absolute',
            top: 521,
            left: 157,
            width: 406,
            background: '#e0e9e4',
            height: 5,
            borderRadius: 4,
          }}
        >
          <div
            style={{
              width: 93,
              height: 5,
              background: ink,
              borderRadius: 4,
              transform: `translateX(${157 * s}px)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
