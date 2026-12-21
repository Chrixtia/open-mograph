import React from 'react';
import {MorphSequence, type Pose} from './director';
import {useWaitForFonts} from './fonts';
import {measureTextWidth} from './typography';
import {contrastRatio, type StoryboardDoc} from './storyboard';
type Point = [number, number];
const list = (n: number) => Array.from({length: n}, (_, i) => i);
const clip = (x: number) => Math.min(1, Math.max(0, x));
// Sample closed outlines by arc length. Pair the first landmarks and winding in source art.
export function MorphShape(a: Point[], b: Point[], t: number, count = 64) {
  function normalize(path: Point[]) {
    const lengths = path.map(([x, y], i) =>
      Math.hypot(x - path[(i + 1) % path.length][0], y - path[(i + 1) % path.length][1]),
    );
    const total = lengths.reduce((s, l) => s + l, 0);
    if (!total) throw Error('Empty silhouette');
    return list(count).map((i) => {
      let d = (total * i) / count,
        j = 0;
      while (j < lengths.length - 1 && d >= lengths[j]) d -= lengths[j++];
      return path[j].map((v, k) => v + ((path[(j + 1) % path.length][k] - v) * d) / (lengths[j] || 1));
    });
  }
  const target = normalize(b);
  return normalize(a)
    .map((p, i) => p.map((v, k) => v + (target[i][k] - v) * clip(t)).join(','))
    .join(' ');
}
export const SplitMerge = (n: number, span: number, t: number) =>
  list(n).map((i) => ((i + 0.5) / n - 0.5) * span * clip(t));
export const TransitionCamera = (x: number, y: number, scale: number) =>
  'translate(' + x + ' ' + y + ') scale(' + scale + ')';
export const MotionTrail = (keys: Pose[], frame: number, shutter = 180, samples = 3) =>
  list(samples).map((i) => MorphSequence(keys, frame - ((shutter / 360) * (i + 1)) / samples));
export function MaskPortal({id, w, h, r}: {id: string; w: number; h: number; r: number}) {
  return (
    <clipPath id={id}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} />
    </clipPath>
  );
}
export function KineticTypeMorph({word, width, progress}: {word: string; width: number; progress: number}) {
  const glyphs = Array.from(word);
  const size = (width / Math.max(1, glyphs.length)) * 1.18;
  return (
    <text
      textAnchor="middle"
      fontSize={size}
      fontWeight={900}
      letterSpacing={-size * 0.035}
      textLength={width}
      lengthAdjust="spacingAndGlyphs"
    >
      {glyphs.map((c, i) => {
        const t = clip(progress * 1.4 - (i * 0.4) / glyphs.length);
        return (
          <tspan
            key={i}
            dy={
              i === 0
                ? size * (0.36 + 1 - t)
                : size * (clip(progress * 1.4 - ((i - 1) * 0.4) / glyphs.length) - t)
            }
          >
            {c}
          </tspan>
        );
      })}
    </text>
  );
}
export type PremiumGeometry = ReturnType<typeof MorphSequence>;
const transform = (p: PremiumGeometry) => TransitionCamera(p.x, p.y, 1) + ' rotate(' + p.angle + ')';
// Both faces use the same moving boundary in the shared element's local space.
// The outer rounded clip still owns the silhouette.
export function revealPath({transition, w, h, t}: PremiumGeometry): string | null {
  if (t <= 0 || t >= 1) return null;
  if (transition === 'iris') {
    const r = Math.hypot(w, h) * t / 2;
    return `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  }
  if (transition === 'split' || transition === 'wipe') {
    const left = transition === 'split' ? -w * t / 2 : -w / 2;
    return `M${left} ${-h / 2}h${w * t}v${h}h${-w * t}Z`;
  }
  return null;
}

export function SharedElement({pose: p, children}: {pose: PremiumGeometry; children: React.ReactNode}) {
  return <g transform={transform(p)}>{children}</g>;
}
export function PremiumStage({
  doc,
  frame,
  transparent = false,
  shutter = 180,
  preview = false,
  renderFace,
  focusBlur = 0,
  bloom = 0,
}: {
  renderFace?: (key: Pose, pose: PremiumGeometry, frame: number) => React.ReactNode;
  focusBlur?: number;
  bloom?: number;
  doc: StoryboardDoc;
  frame: number;
  transparent?: boolean;
  shutter?: number;
  preview?: boolean;
}) {
  const plan = doc.motion!,
    keys = plan.keys,
    p = MorphSequence(keys, frame);
  const {w, h, r, a, b, t} = p,
    sec = frame / doc.fps,
    pi = Math.PI;
  const metal = plan.finish === 'cinematic',
    fast = plan.finish === 'expressive';
  const [ink, paper] = doc.palette.core,
    accent = doc.palette.accent;
  const type = doc.direction?.typography;
  const font = type ? [type.style ?? 'normal', type.weight, '100px', JSON.stringify(type.family)].join(' ') : '';
  const specs = React.useMemo(() => font ? [font] : [], [font]);
  const copy = keys.map(k => k.label).join(' ').trim() || doc.scenes.map(s => s.lyricOrHeadline).join(' ').trim();
  const ready = useWaitForFonts(specs, {sample: copy, strict: Boolean(type)});
  if (!ready && type) return null;
  const end = clip(((frame - keys[keys.length - 1].frame) / doc.fps) * 3);
  const id = 'portal' + plan.sharedElement.replace(/[^a-z0-9]/gi, '');
  const speed = p.speed,
    zoom = 1 + 0.025 * Math.sin(sec * 3) + 0.035 * speed;
  const label = (word: string, size: number, y = 0, color = ink, x = 0) => (
    <text
      x={x}
      y={y + size * 0.35}
      textAnchor="middle"
      fontSize={size}
      fontWeight="700"
      letterSpacing={-size * 0.06}
      fill={color}
    >
      {word}
    </text>
  );
  function face(k: Pose) {
    const custom = renderFace?.(k, p, frame);
    if (custom !== undefined) return custom;
    if (k.label && type !== null) {
      const tracking = type?.trackingEm ?? 0;
      const em = measureTextWidth(k.label, font || '700 100px "Inter Variable"') / 100 +
        Math.max(0, Array.from(k.label).length - 1) * tracking;
      const size = Math.min(h * 0.66, w * 0.84 / Math.max(1, em));
      return <text textAnchor="middle" y={size * 0.35} fontSize={size}
        letterSpacing={tracking + 'em'}
        fill={contrastRatio(k.fill, paper) > contrastRatio(k.fill, ink) ? paper : ink}>{k.label}</text>;
    }
    const s = k.state,
      age = Math.max(0, (frame - k.frame) / doc.fps);
    if (s === 'cursor') return null;
    if (s === 'plus')
      return <path d="M-42 0H42M0 -42V42" stroke={accent} strokeWidth="14" strokeLinecap="round" />;
    if (!doc.direction && (s === 'Orbit' || s === 'Search'))
      return (
        <g>
          <circle cx="-304" cy="-6" r="21" stroke={ink} strokeWidth="7" fill="none" />
          <path d="M-289 9l18 18" stroke={ink} strokeWidth="7" />
          {label(
            s === 'Orbit' ? 'Orbit'.slice(0, Math.min(5, 1 + Math.floor(age * 13))) : s,
            57,
            0,
            s === 'Orbit' ? ink : '#81827d',
            -152,
          )}
          <circle cx="305" r="54" fill={ink} />
          <path d="M283 0h44m-18-18 18 18-18 18" stroke={accent} fill="none" strokeWidth="6" />
        </g>
      );
    if (s === 'album' || s === 'mark')
      return (
        <g transform={'rotate(' + sec * 44 + ')'}>
          {list(12).map((i) => (
            <ellipse
              key={i}
              rx={w * 0.44}
              ry={w * 0.135}
              fill="none"
              stroke={s === 'album' ? ink : accent}
              strokeWidth={w * 0.017}
              transform={'rotate(' + i * 15 + ')'}
            />
          ))}
        </g>
      );
    if (s === 'player')
      return (
        <g>
          <circle cx="-232" r="106" fill={accent} />
          <path d="M-256 -46l72 46-72 46Z" fill={ink} />
          {!doc.direction && label('Orbit', 70, -25, paper, -10)}
          <rect x="-90" y="55" width="390" height="8" rx="4" fill="#575954" />
          <circle cx={-90 + 390 * clip(age * 1.65)} cy="59" r="13" fill={accent} />
        </g>
      );
    if (s === 'wave' || s === 'equalizer' || s === 'bars') {
      const n = s === 'bars' ? 5 : s === 'wave' ? 31 : 11;
      return (
        <g>
          {SplitMerge(n, w * 0.84, 0.5 + 0.5 * clip(age * 4 + 0.6)).map((x, i) => {
            const bh =
              h *
              (s === 'bars'
                ? 0.75 + 0.17 * Math.cos(i + sec * 7)
                : 0.16 + 0.56 * Math.abs(Math.sin(i * 0.47 + sec * 5) * Math.cos(i * 0.15 - sec * 3)));
            return (
              <rect
                key={i}
                x={x - (w * 0.31) / n}
                width={(w * 0.62) / n}
                y={-bh / 2}
                height={bh}
                rx={(w * 0.31) / n}
                fill={fast ? ink : accent}
                transform={fast ? 'skewX(-18)' : undefined}
              />
            );
          })}
        </g>
      );
    }
    if (s === 'dial' || s === 'disc')
      return (
        <g>
          <circle r={w * 0.49} fill="url(#steel)" />
          <circle r={w * 0.474} fill="#141415" />
          {list(72).map((i) => (
            <path
              key={i}
              d={'M0 ' + -w * 0.44 + 'v' + (i % 6 ? 12 : 27)}
              stroke={i < 36 + 30 * Math.sin(sec * 3) ? accent : '#747477'}
              strokeWidth="4"
              transform={'rotate(' + i * 5 + ')'}
            />
          ))}
          <circle r={w * 0.365} fill="url(#steel)" />
          <circle r={w * 0.35} fill="url(#cone)" />
          <g transform={'rotate(' + 160 * Math.sin(sec * 3) + ')'}>
            <circle cy={-w * 0.295} r="10" fill={accent} />
          </g>
        </g>
      );
    if (s === 'shell' || s === 'speaker')
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} fill="url(#steel)" />
          <rect
            x={-w * 0.476}
            y={-h / 2 + w * 0.024}
            width={w * 0.952}
            height={h - w * 0.048}
            rx={w * 0.476}
            fill="url(#mesh)"
          />
          {s === 'speaker' &&
            [-1, 1].map((i) => (
              <g key={i} transform={'translate(0 ' + i * h * 0.215 + ')'}>
                <circle r={w * 0.37} fill="url(#steel)" />
                <circle r={w * 0.36} fill="#101010" />
                <circle r={w * (0.332 + 0.008 * Math.sin(sec * 24))} fill="url(#cone)" />
                <circle r={w * 0.14} fill="url(#steel)" />
                <circle r={w * 0.135} fill="url(#cap)" />
              </g>
            ))}
          <rect x={-w * 0.11} y="-12" width={w * 0.22} height="24" rx="12" fill={accent} />
        </g>
      );
    if (s === 'target')
      return (
        <g>
          {list(6).map((i) => (
            <circle
              key={i}
              r={(w * 0.47 * ((i + sec * 4) % 6)) / 6}
              fill="none"
              stroke={accent}
              strokeWidth="16"
            />
          ))}
        </g>
      );
    if (!doc.direction && ['GO', 'MOVE', 'FASTER'].includes(s))
      return (
        <g fill={ink}>
          <KineticTypeMorph
            word={s}
            progress={k === a || reveal ? 1 : clip((t - 0.32) * 1.6)}
            width={Math.min(w * 0.86, h * s.length * 0.85)}
          />
        </g>
      );
    if (!doc.direction && (s === 'Velocity' || s === 'Orbit.'))
      return label(s, s === 'Velocity' ? 156 : 178, 0, fast ? paper : accent);
    return null;
  }
  const cursor = (a.state === 'cursor' ? 1 - t : 0) + (b.state === 'cursor' ? t : 0);
  const shape = (q: PremiumGeometry) => (
    <rect x={-q.w / 2} y={-q.h / 2} width={q.w} height={q.h} rx={q.r} fill={q.fill} />
  );
  const same = a.state === b.state && a.label === b.label;
  const reveal = same ? null : revealPath(p);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={doc.width}
      height={doc.height}
      viewBox={[-doc.width / 2, -doc.height / 2, doc.width, doc.height].join(' ')}
      fontFamily={type === null ? undefined : type?.family ?? 'Inter Variable, sans-serif'}
      fontWeight={type?.weight}
      fontStyle={type?.style}
      letterSpacing={type ? (type.trackingEm ?? 0) + 'em' : undefined}
    >
      <defs>
        <MaskPortal id={id} w={w} h={h} r={r} />
        {reveal && (
          <>
            <clipPath id={id + '-in'}><path d={reveal} /></clipPath>
            <clipPath id={id + '-out'}>
              <path clipRule="evenodd" d={`M${-w / 2} ${-h / 2}h${w}v${h}h${-w}Z${reveal}`} />
            </clipPath>
          </>
        )}
        <linearGradient id="steel" x2="1" y2=".45">
          {['#525252', '#fff', '#8d8c8a', '#d2d2ce', '#515153', '#fff', '#686867'].map((c, i) => (
            <stop key={i} offset={i / 6} stopColor={c} />
          ))}
        </linearGradient>
        <radialGradient id="cone" cx=".45" cy=".42">
          {['#111', '#444', '#181818', '#303030', '#0b0b0b', '#363636'].map((c, i) => (
            <stop key={i} offset={[0, 0.45, 0.75, 0.86, 0.93, 1][i]} stopColor={c} />
          ))}
        </radialGradient>
        <linearGradient id="cap" x2=".5" y2="1">
          <stop stopColor="#525252" />
          <stop offset="1" stopColor="#0f0f0f" />
        </linearGradient>
        <pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#383838" />
          <circle cx="4" cy="4" r="3" fill="#101010" />
        </pattern>
        <linearGradient id="sheen" x2="1" y2=".2">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="shadow">
          <stop stopOpacity=".28" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      {!transparent && (
        <rect
          x={-doc.width / 2}
          y={-doc.height / 2}
          width={doc.width}
          height={doc.height}
          fill={doc.direction ? paper : fast ? accent : metal ? '#dcdad5' : paper}
        />
      )}
      <g transform={TransitionCamera(fast ? -44 : 0, fast ? -60 : 0, fast ? zoom * 0.93 : zoom)}>
        {metal && (
          <ellipse
            cx={p.x * 0.5}
            cy={Math.min(495, p.y + h / 2 + 70)}
            rx={w * 0.57}
            ry="45"
            fill="url(#shadow)"
          />
        )}
        {speed > 0 &&
          !preview &&
          shutter > 0 &&
          MotionTrail(keys, frame, shutter).map((q, i) => (
            <g key={i} transform={transform(q)} opacity={speed * 0.16 * (1 - cursor)}>
              {shape(q)}
            </g>
          ))}
        <g
          style={
            preview
              ? undefined
              : {
                  filter:
                    [
                      focusBlur > 0 ? 'blur(' + speed * focusBlur + 'px)' : '',
                      bloom > 0 ? 'drop-shadow(0px 0px ' + bloom + 'px ' + accent + '66)' : '',
                    ]
                      .join(' ')
                      .trim() || undefined,
                }
          }
        >
          <SharedElement pose={p}>
            {cursor > 0 ? (
              <polygon
                points={MorphShape(
                  [
                    [-w * 0.46, -h * 0.49],
                    [w * 0.48, h * 0.04],
                    [w * 0.07, h * 0.11],
                    [-w * 0.19, h * 0.48],
                  ],
                  list(64).map((i) => [
                    (w / 2) * Math.cos((i * pi) / 32 - 2.36),
                    (h / 2) * Math.sin((i * pi) / 32 - 2.36),
                  ]),
                  1 - cursor,
                )}
                fill={ink}
              />
            ) : (
              shape(p)
            )}
            <g clipPath={'url(#' + id + ')'}>
              {reveal ? (
                <>
                  <g clipPath={`url(#${id}-out)`}>
                    <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={a.fill} />
                    {face(a)}
                  </g>
                  <g clipPath={`url(#${id}-in)`}>
                    <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={b.fill} />
                    {face(b)}
                  </g>
                </>
              ) : (
                <>
                  <g opacity={same ? 1 : clip(1 - t * 2)}>{face(a)}</g>
                  {!same && t > 0.35 && <g opacity={clip((t - 0.35) / 0.65)}>{face(b)}</g>}
                </>
              )}
            </g>
            {metal && (
              <g clipPath={'url(#' + id + ')'}>
                <rect
                  x={w * (Math.sin(sec * 2) * 1.1 - 0.28)}
                  y={-h / 2}
                  width={w * 0.56}
                  height={h}
                  fill="url(#sheen)"
                  transform="skewX(-18)"
                />
              </g>
            )}
          </SharedElement>
        </g>
        {metal && !doc.direction && (
          <g opacity={end} transform={'translate(0 ' + (1 - end) * 35 + ')'}>
            {label('PULSE', 138, 326)}
            {label('Studio 01', 36, 432)}
          </g>
        )}
      </g>
    </svg>
  );
}
