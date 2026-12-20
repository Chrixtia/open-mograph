import React from 'react';
import {burst, period, progress, range, sans, scene, tau} from './shared';
import {ios as c} from './references/tokens.json';

function Landscape({phase}: {phase: number}) {
  return (
    <g>
      <rect width="720" height="720" fill="url(#sunset)" />
      <circle cx="456" cy="400" r="72" fill={c.sun} />
      <path
        d="M0 342L108 379L140 373L246 410L281 406L380 443L515 467L720 438V720H0Z"
        fill={c.ridge}
        opacity=".57"
      />
      <path d="M0 374L113 400L177 432L228 434L287 451L437 483L720 460V720H0Z" fill={c.ridge} />
      <path d="M720 390L655 401L606 432L570 435L482 482H720Z" fill={c.sky} />
      <rect y="477" width="720" height="243" fill="url(#ocean)" />
      {range(34).map((i) => (
        <rect
          key={i}
          x={397 + 32 * Math.sin(i * 5 + phase * 3)}
          y={478 + i * 5}
          width={115 - i * 3}
          height={3}
          rx="2"
          fill={c.sun}
          opacity={0.94 - 0.025 * i}
        />
      ))}
      <path
        d="M0 430Q90 469 205 485L257 507L333 516L0 561Z M720 522L575 587L519 595L315 646L0 686V720H720Z"
        fill={c.sky}
      />
      <path d="M720 568L565 644L492 650L296 720H720Z" fill={c.ink} opacity=".35" />
      <g
        transform={`translate(${16 * Math.sin(phase)} 0)`}
        fill="none"
        stroke={c.sky}
        strokeWidth="4"
        strokeLinecap="round"
      >
        <path d="M171 307q16 -4 26 10q6 -13 24 -13M236 289q10 -3 19 6q4 -9 18 -10" />
      </g>
    </g>
  );
}

function Avatar({x, y}: {x: number; y: number}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="46" fill="url(#avatar)" />
      <text fill={c.paper} textAnchor="middle" fontWeight="550" y="16" fontSize="46">
        J
      </text>
    </g>
  );
}

export function Ios({f}: {f: number}) {
  const phase = (tau * f) / period;
  const expanded = progress(f, scene, burst('extended', 'late'));
  const open = progress(f, 2 * scene, burst('extended', 'middle'));
  const reset = progress(f, period, burst('extended', 'early'));
  // Restore the notification under the full-screen photo before it recedes.
  const enter = open === 1 ? 0 : expanded;
  const chat = Math.max(0, 2 * (expanded - open) - 1);
  const viewer = Math.max(0, 2 * (open - reset) - 1);
  const lock = Math.max(0, 1 - 2 * (expanded - reset));
  const tap = progress(f, 180, burst('quick', 'early')) - progress(f, 218);
  const photo = progress(f, 151) - reset;
  const side = 310 + 410 * open;
  const x = 38 * (1 - open),
    y = 306 - 306 * open;
  return (
    <svg width="100%" height="100%" viewBox="0 0 720 720" fontFamily={sans} letterSpacing="-.9">
      <defs>
        <linearGradient id="sunset" x2="0" y2=".68">
          <stop stopColor={c.sky} />
          <stop offset=".66" stopColor={c.blush} />
          <stop offset="1" stopColor={c.sun} />
        </linearGradient>
        <linearGradient id="ocean" x2="0" y2="1">
          <stop stopColor={c.blush} />
          <stop offset=".72" stopColor={c.water} />
        </linearGradient>
        <linearGradient id="avatar" x2="0" y2="1">
          <stop stopColor="#B7C2D3" />
          <stop offset="1" stopColor="#69768A" />
        </linearGradient>
        <clipPath id="attachment">
          <rect width="720" height="720" rx={70 * (1 - open)} />
        </clipPath>
      </defs>
      <rect width="720" height="720" fill="url(#sunset)" />
      <path d="M0 325Q310 295 438 558T720 590V720H0Z" fill={c.blush} />
      <path d="M0 548C301 636 482 247 720 305V720H0Z" fill="url(#ocean)" />
      <path d="M0 627C340 689 361 398 720 393V720H0Z" fill={c.sky} opacity=".65" />
      {lock > 0 && (
        <g opacity={lock} textAnchor="middle" fill={c.paper} transform={`translate(0 ${-42 * (1 - lock)})`}>
          <rect x="258" y="18" width="204" height="56" rx="28" fill={c.ink} />
          <text x="360" y="137" fontSize="36" fontWeight="530">
            Friday, June 12
          </text>
          <text x="353" y="283" fontSize={c.clock} fontWeight="670" letterSpacing="-8">
            9:41
          </text>
        </g>
      )}
      {(open < 1 || reset > 0) && (
        <>
          <rect
            x={26 * (1 - enter)}
            y={(520 + 9 * Math.cos(phase * 3)) * (1 - enter)}
            width={668 + 52 * enter}
            height={145 + 575 * enter}
            rx={c.radius * (1 - enter)}
            fill={c.paper}
            opacity={0.85 + 0.15 * enter}
          />
          <g opacity={lock} transform={`translate(0 ${9 * Math.cos(phase * 3) - 373 * enter})`}>
            <Avatar x={103} y={593} />
            <rect x="116" y="607" width="43" height="43" rx="11" fill={c.green} />
            <path d="M124 628a14 11 0 1 1 8 10l-6 3 2-5q-4 -3 -4 -8" fill={c.paper} />
            <text x="177" y="582" fontSize="34" fontWeight="650">
              June
            </text>
            <text x="650" y="580" fontSize="26" textAnchor="end" fill={c.muted}>
              now
            </text>
          </g>
          <g opacity={chat}>
            <rect width="720" height="183" fill={c.chrome} />
            <Avatar x={360} y={66} />
            <text x="360" y="153" textAnchor="middle" fontSize="29" fontWeight="540">
              June ›
            </text>
            <g stroke={c.message} strokeWidth="6" fill="none" strokeLinejoin="round" strokeLinecap="round">
              <path d="M57 61L34 84L57 107" />
              <rect x="617" y="66" width="42" height="34" rx="9" />
              <path d="M659 79l22 -11v30l-22 -11" />
            </g>
            <rect x="36" y="208" width="385" height="76" rx="38" fill={c.bubble} />
            <path d="M42 241Q46 276 27 283Q54 283 64 270" fill={c.bubble} />
            <circle cx="62" cy="667" r="34" fill={c.chrome} />
            <path d="M46 667H78M62 651V683" stroke={c.muted} strokeWidth="4" />
            <rect
              x="113"
              y="632"
              width="571"
              height="70"
              rx="35"
              fill="none"
              stroke={c.bubble}
              strokeWidth="3"
            />
            <text x="140" y="678" fontSize="32" fill={c.muted}>
              iMessage
            </text>
          </g>
          <text
            x={177 - 113 * enter}
            y={630 - 373 * enter + 9 * Math.cos(phase * 3) * (1 - enter)}
            fontSize={c.body}
            opacity={Math.max(0, 1 - 2 * (open - reset))}
          >
            Look at this sunset
          </text>
        </>
      )}
      {photo > 0 && (
        <g transform={`translate(${x} ${y}) scale(${side / 720})`} opacity={photo}>
          <g clipPath="url(#attachment)">
            <Landscape phase={phase} />
          </g>
        </g>
      )}
      {tap > 0 && (
        <g transform={`translate(345 314) scale(${tap})`}>
          <circle r="46" fill={c.bubble} stroke={c.paper} strokeWidth="4" />
          <circle cx="35" cy="39" r="10" fill={c.bubble} />
          <circle cx="51" cy="52" r="5" fill={c.bubble} />
          <path d="M0 25C-55 -8 -14 -38 0 -15C14 -38 55 -8 0 25" fill={c.heart} />
        </g>
      )}
      {viewer > 0 && (
        <g opacity={viewer} fill={c.paper}>
          <circle cx="68" cy="69" r="38" fill={c.ink} opacity=".35" />
          <path d="M56 57l24 24m0 -24L56 81" stroke={c.paper} strokeWidth="5" strokeLinecap="round" />
          <text x="360" y="66" fontSize="32" fontWeight="600" textAnchor="middle">
            June
          </text>
          <text x="360" y="102" fontSize="25" textAnchor="middle">
            Today, 9:41 PM
          </text>
          <circle cx="650" cy="69" r="38" fill={c.ink} opacity=".35" />
          <path
            d="M632 66v22h36V66M650 73V46m-13 13 13-13 13 13"
            stroke={c.paper}
            strokeWidth="4"
            fill="none"
          />
          <rect x="239" y="690" width="242" height="9" rx="4.5" />
        </g>
      )}
    </svg>
  );
}
