import React from 'react';
import {AE_EASE, clamp01, evalSpringTrack, lerp} from './math';
import {FONT_STACKS, buildFontVariation} from './fonts';

export type AnimatedCounterProps = {
  value: number;
  from?: number;
  f: number;
  startFrame?: number;
  dur?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  style?: React.CSSProperties;
};

/**
 * Velocity-eased editorial counter with tabular numerals for zero digit jitter.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  from = 0,
  f,
  startFrame = 0,
  dur = 36,
  prefix = '',
  suffix = '',
  decimals = 0,
  fontSize = 64,
  color = '#0A0A0C',
  fontFamily = FONT_STACKS.editorialGrotesque,
  style,
}) => {
  const u = clamp01((f - startFrame) / Math.max(1, dur));
  const eased = AE_EASE.expoSnap(u);
  const current = lerp(from, value, eased);
  const formatted = current.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily,
        fontSize,
        fontWeight: 780,
        fontVariationSettings: buildFontVariation({wght: 780, wdth: 100}),
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '-0.03em',
        color,
        ...style,
      }}
    >
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export type KineticChartDatum = {
  label: string;
  value: number;
  color?: string;
  highlight?: boolean;
};

export type KineticChartProps = {
  data: KineticChartDatum[];
  f: number;
  type?: 'bar' | 'horizontalBar' | 'line' | 'donut';
  startFrame?: number;
  stagger?: number;
  width?: number;
  height?: number;
  accentColor?: string;
  mutedColor?: string;
  inkColor?: string;
  fps?: number;
  unit?: string;
};

/**
 * Editorial SVG KineticChart (bar, horizontalBar, line, donut) driven by deterministic
 * analytical springs (`evalSpringTrack`).
 */
export const KineticChart: React.FC<KineticChartProps> = ({
  data,
  f,
  type = 'horizontalBar',
  startFrame = 0,
  stagger = 6,
  width = 760,
  height = 420,
  accentColor = '#FF3B1D',
  mutedColor = '#CBD5E1',
  inkColor = '#0A0A0C',
  fps = 60,
  unit = '',
}) => {
  if (!data.length) return null;
  const maxVal = Math.max(1e-6, ...data.map((d) => d.value));

  if (type === 'donut') {
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.34;
    const strokeW = r * 0.32;
    const circ = 2 * Math.PI * r;
    const total = data.reduce((acc, d) => acc + Math.max(0, d.value), 0) || 1;
    let offsetAccum = 0;

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {data.map((d, i) => {
          const prog = clamp01(
            evalSpringTrack(
              f,
              [
                {frame: startFrame + i * stagger, value: 0},
                {frame: startFrame + i * stagger + 32, value: 1},
              ],
              {stiffness: 170, damping: 18, fps}
            ).value
          );
          const frac = Math.max(0, d.value) / total;
          const arcLen = frac * circ * prog;
          const dashOffset = -offsetAccum * circ;
          offsetAccum += frac;
          return (
            <circle
              key={d.label}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={d.color ?? (d.highlight ? accentColor : mutedColor)}
              strokeWidth={strokeW}
              strokeDasharray={`${arcLen.toFixed(2)} ${circ.toFixed(2)}`}
              strokeDashoffset={dashOffset.toFixed(2)}
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          );
        })}
      </svg>
    );
  }

  if (type === 'line') {
    const padL = 44;
    const padR = 48;
    const padT = 36;
    const padB = 44;
    const plotW = Math.max(20, width - padL - padR);
    const plotH = Math.max(20, height - padT - padB);
    const pts = data.map((d, i) => ({
      x: padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW),
      y: padT + plotH - (d.value / maxVal) * plotH,
      ...d,
    }));
    const dAttr = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const prog = clamp01(
      AE_EASE.expoSnap((f - startFrame) / Math.max(12, data.length * stagger + 24))
    );
    const totalLen = pts.reduce((acc, p, i) => {
      if (i === 0) return 0;
      return acc + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    }, 0);

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <line
          x1={padL}
          y1={padT + plotH}
          x2={width - padR}
          y2={padT + plotH}
          stroke={inkColor}
          strokeOpacity={0.2}
          strokeWidth={1.5}
        />
        <path
          d={dAttr}
          fill="none"
          stroke={accentColor}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${totalLen.toFixed(1)} ${totalLen.toFixed(1)}`}
          strokeDashoffset={(totalLen * (1 - prog)).toFixed(1)}
        />
        {pts.map((p, i) => {
          const threshold = data.length <= 1 ? 0 : i / (data.length - 1);
          const vis = prog >= threshold ? 1 : 0;
          return (
            <g key={p.label} opacity={vis}>
              <circle cx={p.x} cy={p.y} r={5.5} fill={accentColor} />
              <text
                x={p.x}
                y={height - 14}
                textAnchor="middle"
                fill={inkColor}
                fontSize={13}
                fontFamily={FONT_STACKS.precisionMono}
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  if (type === 'bar') {
    const padB = 42;
    const padT = 36;
    const colW = width / data.length;
    const barW = Math.min(84, colW * 0.62);
    const maxH = Math.max(20, height - padB - padT);

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {data.map((d, i) => {
          const prog = clamp01(
            evalSpringTrack(
              f,
              [
                {frame: startFrame + i * stagger, value: 0},
                {frame: startFrame + i * stagger + 24, value: 1},
              ],
              {stiffness: 190, damping: 17, fps}
            ).value
          );
          const barH = Math.max(2, (d.value / maxVal) * maxH * prog);
          const x = i * colW + (colW - barW) / 2;
          const y = height - padB - barH;
          return (
            <g key={d.label}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={8}
                fill={d.color ?? (d.highlight ? accentColor : mutedColor)}
              />
              <text
                x={x + barW / 2}
                y={height - 14}
                textAnchor="middle"
                fill={inkColor}
                fontSize={14}
                fontFamily={FONT_STACKS.precisionMono}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // Horizontal editorial rank bars
  const rowH = height / data.length;
  const labelW = Math.min(200, width * 0.3);
  const trackW = Math.max(40, width - labelW - 96);

  return (
    <div style={{width, height, display: 'flex', flexDirection: 'column', justifyContent: 'space-around'}}>
      {data.map((d, i) => {
        const prog = clamp01(
          evalSpringTrack(
            f,
            [
              {frame: startFrame + i * stagger, value: 0},
              {frame: startFrame + i * stagger + 26, value: 1},
            ],
            {stiffness: 190, damping: 17, fps}
          ).value
        );
        const pct = clamp01(d.value / maxVal) * prog;
        const valShown = (d.value * prog).toFixed(0);
        return (
          <div
            key={d.label}
            style={{
              display: 'flex',
              alignItems: 'center',
              height: rowH * 0.72,
              gap: 14,
            }}
          >
            <div
              style={{
                width: labelW,
                fontFamily: FONT_STACKS.editorialGrotesque,
                fontWeight: d.highlight ? 750 : 600,
                fontSize: 18,
                color: inkColor,
                textAlign: 'right',
                whiteSpace: 'nowrap',
              }}
            >
              {d.label}
            </div>
            <div style={{width: trackW, height: 22, borderRadius: 6, background: 'rgba(128,128,128,0.14)', overflow: 'hidden'}}>
              <div
                style={{
                  width: `${(pct * 100).toFixed(2)}%`,
                  height: '100%',
                  borderRadius: 6,
                  background: d.color ?? (d.highlight ? accentColor : mutedColor),
                }}
              />
            </div>
            <div
              style={{
                width: 72,
                fontFamily: FONT_STACKS.precisionMono,
                fontWeight: 600,
                fontSize: 16,
                fontVariantNumeric: 'tabular-nums',
                color: d.highlight ? accentColor : inkColor,
              }}
            >
              {valShown}
              {unit}
            </div>
          </div>
        );
      })}
    </div>
  );
};

type Point2D = {x: number; y: number};

const parsePathPoints = (d: string, samplesPerCurve = 12): {pts: Point2D[]; closed: boolean} => {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:[eE][+-]?\d+)?/g) ?? [];
  const pts: Point2D[] = [];
  let idx = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let closed = false;

  const nextNum = (): number => Number(tokens[idx++] ?? 0);

  while (idx < tokens.length) {
    const tk = tokens[idx];
    if (/^[a-zA-Z]$/.test(tk)) {
      cmd = tk;
      idx++;
      if (cmd === 'Z' || cmd === 'z') {
        pts.push({x: startX, y: startY});
        cx = startX;
        cy = startY;
        closed = true;
        continue;
      }
    }
    const isRel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'M') {
      const nx = nextNum() + (isRel ? cx : 0);
      const ny = nextNum() + (isRel ? cy : 0);
      cx = nx;
      cy = ny;
      startX = nx;
      startY = ny;
      pts.push({x: cx, y: cy});
      cmd = isRel ? 'l' : 'L';
    } else if (C === 'L') {
      cx = nextNum() + (isRel ? cx : 0);
      cy = nextNum() + (isRel ? cy : 0);
      pts.push({x: cx, y: cy});
    } else if (C === 'H') {
      cx = nextNum() + (isRel ? cx : 0);
      pts.push({x: cx, y: cy});
    } else if (C === 'V') {
      cy = nextNum() + (isRel ? cy : 0);
      pts.push({x: cx, y: cy});
    } else if (C === 'Q') {
      const qx = nextNum() + (isRel ? cx : 0);
      const qy = nextNum() + (isRel ? cy : 0);
      const ex = nextNum() + (isRel ? cx : 0);
      const ey = nextNum() + (isRel ? cy : 0);
      for (let s = 1; s <= samplesPerCurve; s++) {
        const t = s / samplesPerCurve;
        const mt = 1 - t;
        pts.push({
          x: mt * mt * cx + 2 * mt * t * qx + t * t * ex,
          y: mt * mt * cy + 2 * mt * t * qy + t * t * ey,
        });
      }
      cx = ex;
      cy = ey;
    } else if (C === 'C') {
      const x1 = nextNum() + (isRel ? cx : 0);
      const y1 = nextNum() + (isRel ? cy : 0);
      const x2 = nextNum() + (isRel ? cx : 0);
      const y2 = nextNum() + (isRel ? cy : 0);
      const ex = nextNum() + (isRel ? cx : 0);
      const ey = nextNum() + (isRel ? cy : 0);
      for (let s = 1; s <= samplesPerCurve; s++) {
        const t = s / samplesPerCurve;
        const mt = 1 - t;
        pts.push({
          x:
            mt * mt * mt * cx +
            3 * mt * mt * t * x1 +
            3 * mt * t * t * x2 +
            t * t * t * ex,
          y:
            mt * mt * mt * cy +
            3 * mt * mt * t * y1 +
            3 * mt * t * t * y2 +
            t * t * t * ey,
        });
      }
      cx = ex;
      cy = ey;
    } else {
      idx++;
    }
  }
  return {pts, closed};
};

const resamplePoints = (pts: Point2D[], count: number): Point2D[] => {
  if (pts.length === 0) return Array.from({length: count}, () => ({x: 0, y: 0}));
  if (pts.length === 1) return Array.from({length: count}, () => ({...pts[0]}));

  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = cum[cum.length - 1] || 1;
  const out: Point2D[] = [];
  for (let k = 0; k < count; k++) {
    const target = (k / Math.max(1, count - 1)) * total;
    let seg = 0;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const u = clamp01((target - cum[seg]) / segLen);
    out.push({
      x: lerp(pts[seg].x, pts[seg + 1].x, u),
      y: lerp(pts[seg].y, pts[seg + 1].y, u),
    });
  }
  return out;
};

/**
 * Deterministically interpolate between any two SVG path `d` strings (M/L/H/V/Q/C/Z)
 * by uniformly resampling both contours to `samples` points.
 */
export const interpolateSvgPath = (
  pathA: string,
  pathB: string,
  progress: number,
  samples = 48
): string => {
  const p = clamp01(progress);
  if (p <= 0.0001) return pathA;
  if (p >= 0.9999) return pathB;
  const a = parsePathPoints(pathA);
  const b = parsePathPoints(pathB);
  const ra = resamplePoints(a.pts, samples);
  const rb = resamplePoints(b.pts, samples);
  const cmds = ra.map((pa, i) => {
    const pb = rb[i];
    const x = lerp(pa.x, pb.x, p).toFixed(2);
    const y = lerp(pa.y, pb.y, p).toFixed(2);
    return `${i === 0 ? 'M' : 'L'} ${x},${y}`;
  });
  if (a.closed || b.closed) cmds.push('Z');
  return cmds.join(' ');
};

export type MorphPathProps = {
  fromPath: string;
  toPath: string;
  progress: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  samples?: number;
};

export const MorphPath: React.FC<MorphPathProps> = ({
  fromPath,
  toPath,
  progress,
  fill = '#FF3B1D',
  stroke = 'none',
  strokeWidth = 0,
  samples = 48,
}) => {
  const d = interpolateSvgPath(fromPath, toPath, progress, samples);
  return <path d={d} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
};
