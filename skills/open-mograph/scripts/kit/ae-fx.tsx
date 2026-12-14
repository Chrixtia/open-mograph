import React, {useId} from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {AE_EASE, CLAMP, clamp, clamp01} from './curves';

export type DeepGlowProps = {
  color?: string;
  intensity?: number;
  radius?: number;
  coreOpacity?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * AE Deep Glow equivalent (plugin-free):
 * Stacked exponential blur radii (1x, 2.8x, 6.5x) tinted via color matrix + crisp SourceGraphic on top.
 */
export const DeepGlow: React.FC<DeepGlowProps> = ({
  color = '#FF3B30',
  intensity = 1.0,
  radius = 8,
  coreOpacity = 1,
  style,
  children,
}) => {
  const rawId = useId();
  const filterId = `om-dglow-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (intensity <= 0.01 || radius <= 0.1) {
    return <span style={style}>{children}</span>;
  }

  // Parse hex color (#RRGGBB) to normalized RGB for feFlood/feColorMatrix
  const hex = color.replace('#', '');
  const validHex = hex.length === 6 ? hex : 'FFFFFF';
  const r = parseInt(validHex.slice(0, 2), 16) / 255;
  const g = parseInt(validHex.slice(2, 4), 16) / 255;
  const b = parseInt(validHex.slice(4, 6), 16) / 255;

  const r1 = Math.max(0.5, radius);
  const r2 = r1 * 2.8;
  const r3 = r1 * 6.5;

  return (
    <span style={{position: 'relative', display: 'inline-block', ...style}}>
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{position: 'absolute', pointerEvents: 'none'}}
      >
        <defs>
          <filter
            id={filterId}
            x="-80%"
            y="-80%"
            width="260%"
            height="260%"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix
              in="SourceAlpha"
              type="matrix"
              values={`0 0 0 0 ${r.toFixed(3)}  0 0 0 0 ${g.toFixed(3)}  0 0 0 0 ${b.toFixed(3)}  0 0 0 ${clamp(intensity, 0, 2.5).toFixed(3)} 0`}
              result="tinted"
            />
            <feGaussianBlur in="tinted" stdDeviation={r1.toFixed(2)} result="b1" />
            <feGaussianBlur in="tinted" stdDeviation={r2.toFixed(2)} result="b2" />
            <feGaussianBlur in="tinted" stdDeviation={r3.toFixed(2)} result="b3" />
            <feMerge>
              <feMergeNode in="b3" />
              <feMergeNode in="b2" />
              <feMergeNode in="b1" />
              {coreOpacity > 0 && <feMergeNode in="SourceGraphic" />}
            </feMerge>
          </filter>
        </defs>
      </svg>
      <span style={{filter: `url(#${filterId})`, display: 'inline-block'}}>
        {children}
      </span>
    </span>
  );
};

export type OpticsCompensationProps = {
  /** Lens curvature intensity (0 = flat, 1 = wide-angle AE curved wall) */
  curvature?: number;
  /** Subtle radial edge vignette opacity */
  vignette?: number;
  /** Peripheral lens softness in px */
  edgeBlur?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * AE Optics Compensation framing: creates wide-lens cylindrical perspective depth,
 * peripheral optical edge softness, and optical vignette falloff.
 */
export const OpticsCompensation: React.FC<OpticsCompensationProps> = ({
  curvature = 0.5,
  vignette = 0.55,
  edgeBlur = 0,
  style,
  children,
}) => {
  const c = clamp(curvature, 0, 1.5);
  const scale = 1 + c * 0.04;
  return (
    <AbsoluteFill
      style={{
        overflow: 'hidden',
        perspective: `${Math.round(900 - c * 280)}px`,
        ...style,
      }}
    >
      <AbsoluteFill
        style={{
          transform: `scale(${scale.toFixed(4)})`,
          transformStyle: 'preserve-3d',
        }}
      >
        {children}
      </AbsoluteFill>
      {edgeBlur > 0.2 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            backdropFilter: `blur(${edgeBlur.toFixed(1)}px)`,
            WebkitBackdropFilter: `blur(${edgeBlur.toFixed(1)}px)`,
            maskImage:
              'radial-gradient(ellipse 68% 64% at 50% 50%, transparent 45%, black 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 68% 64% at 50% 50%, transparent 45%, black 100%)',
          }}
        />
      )}
      {vignette > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(ellipse 75% 70% at 50% 50%, transparent 48%, rgba(0,0,0,${clamp01(vignette).toFixed(3)}) 100%)`,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export type TurbulentRevealProps = {
  /** Reveal progress 0 (heavily displaced/liquid) -> 1 (crisp resolved) */
  progress: number;
  maxScale?: number;
  baseFrequency?: number;
  seed?: number;
  glowColor?: string;
  glowIntensity?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * AE Turbulent Displace + Glow Reveal (reproducing liquid energy logo resolves).
 */
export const TurbulentReveal: React.FC<TurbulentRevealProps> = ({
  progress,
  maxScale = 70,
  baseFrequency = 0.032,
  seed = 7,
  glowColor = '#FFFFFF',
  glowIntensity = 1.15,
  style,
  children,
}) => {
  const rawId = useId();
  const filterId = `om-turb-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const p = clamp01(progress);
  const eased = AE_EASE.expoSnap(p);
  const scale = (1 - eased) * maxScale;
  const freq = baseFrequency + (1 - eased) * 0.025;
  const opacity = interpolate(p, [0, 0.18, 1], [0, 0.9, 1], CLAMP);
  const dynamicGlow = glowIntensity * (0.25 + (1 - eased) * 1.1);

  if (p >= 0.995) {
    return (
      <div style={{opacity: 1, ...style}}>
        {glowIntensity > 0.05 ? (
          <DeepGlow color={glowColor} intensity={glowIntensity * 0.3} radius={6}>
            {children}
          </DeepGlow>
        ) : (
          children
        )}
      </div>
    );
  }

  return (
    <div style={{position: 'relative', opacity, ...style}}>
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{position: 'absolute', pointerEvents: 'none'}}
      >
        <defs>
          <filter
            id={filterId}
            x="-35%"
            y="-35%"
            width="170%"
            height="170%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency={`${freq.toFixed(4)} ${(freq * 1.4).toFixed(4)}`}
              numOctaves={3}
              seed={seed}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={scale.toFixed(2)}
              xChannelSelector="R"
              yChannelSelector="G"
              result="disp"
            />
            <feGaussianBlur
              in="disp"
              stdDeviation={(1 + (1 - eased) * 3.5).toFixed(2)}
              result="glow"
            />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="disp" />
            </feMerge>
          </filter>
        </defs>
      </svg>
      <div style={{filter: `url(#${filterId})`}}>
        <DeepGlow color={glowColor} intensity={dynamicGlow} radius={8}>
          {children}
        </DeepGlow>
      </div>
    </div>
  );
};

export type ChromaticSplitProps = {
  /** Pixel dispersion between R and B channels */
  amount?: number;
  angleDeg?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * Velocity- or beat-driven RGB Chromatic Aberration split.
 */
export const ChromaticSplit: React.FC<ChromaticSplitProps> = ({
  amount = 0,
  angleDeg = 0,
  style,
  children,
}) => {
  if (Math.abs(amount) < 0.25) {
    return (
      <div style={{position: 'relative', width: '100%', height: '100%', ...style}}>
        {children}
      </div>
    );
  }
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad) * amount;
  const dy = Math.sin(rad) * amount;

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', ...style}}>
      <div style={{position: 'relative', width: '100%', height: '100%'}}>
        {children}
      </div>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`,
          opacity: clamp(Math.abs(amount) * 0.08, 0.12, 0.55),
          mixBlendMode: 'screen',
          filter: 'drop-shadow(0 0 1px rgba(255,40,80,0.9))',
        }}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          transform: `translate(${(-dx).toFixed(2)}px, ${(-dy).toFixed(2)}px)`,
          opacity: clamp(Math.abs(amount) * 0.08, 0.12, 0.55),
          mixBlendMode: 'screen',
          filter: 'drop-shadow(0 0 1px rgba(40,210,255,0.9))',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export type GlossyFloorProps = {
  reflectionOpacity?: number;
  blurPx?: number;
  gap?: number;
  shadowOpacity?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

/**
 * Studio floor reflection + elliptical contact shadow underneath hero cards/UI windows.
 */
export const GlossyFloor: React.FC<GlossyFloorProps> = ({
  reflectionOpacity = 0.28,
  blurPx = 4,
  gap = 10,
  shadowOpacity = 0.35,
  style,
  children,
}) => {
  return (
    <div style={{position: 'relative', display: 'inline-block', ...style}}>
      {children}
      {/* Contact shadow */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '8%',
          right: '8%',
          bottom: -gap - 10,
          height: 24,
          borderRadius: '50%',
          background: `radial-gradient(ellipse at center, rgba(0,0,0,${shadowOpacity}) 0%, transparent 72%)`,
          filter: 'blur(8px)',
          pointerEvents: 'none',
        }}
      />
      {/* Mirrored reflection */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '100%',
          marginTop: gap,
          transform: 'scaleY(-1)',
          transformOrigin: 'top center',
          opacity: reflectionOpacity,
          filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
          maskImage:
            'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.18) 38%, transparent 75%)',
          WebkitMaskImage:
            'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.18) 38%, transparent 75%)',
          pointerEvents: 'none',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export type SpecularSweepProps = {
  progress: number;
  angleDeg?: number;
  widthPct?: number;
  opacity?: number;
  color?: string;
};

/**
 * Animated diagonal glass specular highlight sweep (place inside overflow: hidden container).
 */
export const SpecularSweep: React.FC<SpecularSweepProps> = ({
  progress,
  angleDeg = 24,
  widthPct = 36,
  opacity = 0.42,
  color = '255, 255, 255',
}) => {
  const p = clamp01(progress);
  const leftPct = lerp(-widthPct - 25, 125, p);
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: '-40%',
        bottom: '-40%',
        left: `${leftPct.toFixed(2)}%`,
        width: `${widthPct}%`,
        transform: `rotate(${angleDeg}deg)`,
        background: `linear-gradient(90deg, rgba(${color},0) 0%, rgba(${color},${opacity}) 50%, rgba(${color},0) 100%)`,
        pointerEvents: 'none',
      }}
    />
  );
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export type CrtCollapseProps = {
  /** Collapse progress: 0 = open, 0.55 = compressed laser line, 1 = extinguished */
  progress: number;
  glowColor?: string;
  children: React.ReactNode;
};

/**
 * Anamorphic CRT power-off collapse into a blazing horizontal optical flare & clean black.
 */
export const CrtCollapse: React.FC<CrtCollapseProps> = ({
  progress,
  glowColor = '#DCEBFF',
  children,
}) => {
  const p = clamp01(progress);
  if (p <= 0.001) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  const scaleY = interpolate(p, [0, 0.48, 0.72, 1], [1, 0.012, 0.005, 0], CLAMP);
  const scaleX = interpolate(p, [0, 0.48, 0.86, 1], [1, 1.04, 0.03, 0], CLAMP);
  const lineOpacity = interpolate(p, [0.18, 0.48, 0.85, 1], [0, 1, 0.85, 0], CLAMP);
  const coreDot = interpolate(p, [0.7, 0.86, 1], [0, 1, 0], CLAMP);

  return (
    <AbsoluteFill style={{backgroundColor: '#040508'}}>
      <AbsoluteFill
        style={{
          transform: `scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`,
          transformOrigin: '50% 50%',
          filter: `brightness(${(1 + p * 2.2).toFixed(2)})`,
        }}
      >
        {children}
      </AbsoluteFill>
      {lineOpacity > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: `${((1 - scaleX) * 50).toFixed(2)}%`,
            right: `${((1 - scaleX) * 50).toFixed(2)}%`,
            top: '50%',
            height: 4,
            marginTop: -2,
            borderRadius: 999,
            opacity: lineOpacity,
            backgroundColor: '#FFFFFF',
            boxShadow: `0 0 18px 4px ${glowColor}, 0 0 54px 14px ${glowColor}`,
            pointerEvents: 'none',
          }}
        />
      )}
      {coreDot > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 24,
            height: 24,
            marginLeft: -12,
            marginTop: -12,
            borderRadius: '50%',
            opacity: coreDot,
            transform: `scale(${(0.4 + coreDot * 1.4).toFixed(3)})`,
            backgroundColor: '#FFFFFF',
            boxShadow: `0 0 42px 18px ${glowColor}`,
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export type WhipDirection = 'left' | 'right' | 'up' | 'down';

export type WhipTransitionProps = {
  /** Local frame relative to scene start */
  f: number;
  /** Total duration of scene in frames */
  dur: number;
  /** Overlap window in frames (default 14 at 60fps / 7 at 30fps) */
  overlap?: number;
  /** Incoming whip direction (scene slides IN from this edge) */
  enterFrom?: WhipDirection;
  /** Outgoing whip direction (scene slides OUT toward this edge) */
  exitTo?: WhipDirection;
  /** Viewport span in px for full slide (default 1080) */
  spanPx?: number;
  children: React.ReactNode;
};

const dirSign = (d: WhipDirection): {dx: number; dy: number} => {
  switch (d) {
    case 'left':
      return {dx: -1, dy: 0};
    case 'right':
      return {dx: 1, dy: 0};
    case 'up':
      return {dx: 0, dy: -1};
    case 'down':
      return {dx: 0, dy: 1};
  }
};

/**
 * Black-flash-proof Whip Transition wrapper:
 * Outgoing scene stays `opacity: 1` behind incoming scene and translates/blurs out
 * while incoming scene enters with directional blur — NEVER multiplies `inP * (1 - outP)`.
 */
export const WhipTransition: React.FC<WhipTransitionProps> = ({
  f,
  dur,
  overlap = 14,
  enterFrom = 'right',
  exitTo = 'left',
  spanPx = 1080,
  children,
}) => {
  if (f < -2 || f > dur + overlap + 2) return null;

  const inP = interpolate(f, [0, overlap], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const outP = interpolate(f, [dur - overlap, dur], [0, 1], {
    easing: AE_EASE.expoIn,
    ...CLAMP,
  });

  const enterVec = dirSign(enterFrom);
  const exitVec = dirSign(exitTo);

  const tx = (1 - inP) * enterVec.dx * spanPx * 0.45 + outP * exitVec.dx * spanPx * 0.45;
  const ty = (1 - inP) * enterVec.dy * spanPx * 0.45 + outP * exitVec.dy * spanPx * 0.45;
  const blur = (1 - inP) * 14 + outP * 14;
  const scale = 1 - (1 - inP) * 0.04 + outP * 0.05;

  return (
    <AbsoluteFill
      style={{
        opacity: inP, // Outgoing remains opaque (1) so background never flashes black!
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        filter: blur > 0.25 ? `blur(${blur.toFixed(1)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export type OpticalZoomCutProps = {
  f: number;
  dur: number;
  overlap?: number;
  zoomIn?: boolean;
  children: React.ReactNode;
};

/**
 * Exponential optical zoom-through scene wrapper (zero black flash).
 */
export const OpticalZoomCut: React.FC<OpticalZoomCutProps> = ({
  f,
  dur,
  overlap = 14,
  zoomIn = true,
  children,
}) => {
  if (f < -2 || f > dur + overlap + 2) return null;
  const inP = interpolate(f, [0, overlap], [0, 1], {
    easing: AE_EASE.expoSnap,
    ...CLAMP,
  });
  const outP = interpolate(f, [dur - overlap, dur], [0, 1], {
    easing: AE_EASE.expoIn,
    ...CLAMP,
  });
  const scaleIn = zoomIn ? Math.pow(0.72, 1 - inP) : Math.pow(1.45, 1 - inP);
  const scaleOut = zoomIn ? Math.pow(1.65, outP) : Math.pow(0.65, outP);
  const blur = (1 - inP) * 12 + outP * 14;

  return (
    <AbsoluteFill
      style={{
        opacity: inP,
        transform: `scale(${(scaleIn * scaleOut).toFixed(4)})`,
        filter: blur > 0.25 ? `blur(${blur.toFixed(1)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export type StrikeSweepProps = {
  progress: number;
  color?: string;
  thickness?: number;
  angleDeg?: number;
};

/**
 * Editorial strike-through bar sweeping smoothly left-to-right across a target word.
 */
export const StrikeSweep: React.FC<StrikeSweepProps> = ({
  progress,
  color = '#FF3B1D',
  thickness = 6,
  angleDeg = -2.5,
}) => {
  const p = AE_EASE.expoSnap(clamp01(progress));
  if (p <= 0.005) return null;
  return (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: '-4%',
        right: '-4%',
        top: '54%',
        height: thickness,
        marginTop: -thickness / 2,
        borderRadius: thickness,
        backgroundColor: color,
        transform: `rotate(${angleDeg}deg) scaleX(${p.toFixed(4)})`,
        transformOrigin: 'left center',
        pointerEvents: 'none',
      }}
    />
  );
};

const GRAIN_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.65'/%3E%3C/svg%3E";

export type FilmGrainProps = {
  opacity?: number;
  frame?: number;
};

/**
 * Zero-cost pre-baked subtle 35mm cinema grain overlay that breaks up digital
 * gradient banding without running expensive SVG filters every frame.
 */
export const FilmGrain: React.FC<FilmGrainProps> = ({
  opacity = 0.032,
  frame = 0,
}) => {
  if (opacity <= 0.001) return null;
  const ox = (frame * 47) % 160;
  const oy = (frame * 83) % 160;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity,
        mixBlendMode: 'overlay',
        backgroundImage: `url("${GRAIN_DATA_URI}")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '160px 160px',
        backgroundPosition: `${ox}px ${oy}px`,
      }}
    />
  );
};

