import React from 'react';
import {interpolate, useVideoConfig} from 'remotion';
import {AE_EASE, CLAMP, clamp01} from './math';
import {DeepGlow, StrikeSweep} from './ae-fx';
import {
  FONT_STACKS,
  buildFontVariation,
  computeVelocityFontAxes,
  type FontVariationAxes,
} from './fonts';

let _measureCtx: CanvasRenderingContext2D | null = null;
const _widthCache = new Map<string, number>();

/**
 * Measure exact pixel width via offscreen Canvas 2D with caching and SSR fallback.
 */
export const measureTextWidth = (text: string, font: string): number => {
  const key = `${font}__${text}`;
  const fontsLoaded =
    typeof document !== 'undefined' && document.fonts?.status === 'loaded';
  const cached = _widthCache.get(key);
  if (cached !== undefined) return cached;

  let width = text.length * 36;
  if (typeof document !== 'undefined') {
    if (!_measureCtx) {
      _measureCtx = document.createElement('canvas').getContext('2d');
    }
    if (_measureCtx) {
      _measureCtx.font = font;
      width = _measureCtx.measureText(text).width;
      if (fontsLoaded) {
        _widthCache.set(key, width);
      }
    }
  }
  return width;
};

/**
 * Deterministic auto-fit font size calculator preventing tilted-viewport clipping or awkward line wraps.
 */
export const computeAutoFitFontSize = (
  text: string,
  opts: {
    maxWidth: number;
    maxFontSize: number;
    minFontSize?: number;
    maxLines?: number;
    avgCharWidthRatio?: number;
    letterSpacingEm?: number;
    wdth?: number;
  }
): {fontSize: number; estimatedWidth: number; fittedToLines: number} => {
  const minFont = opts.minFontSize ?? 16;
  const maxFont = Math.max(minFont, opts.maxFontSize);
  const maxLines = Math.max(1, opts.maxLines ?? 1);
  const wdthScale = (opts.wdth ?? 100) / 100;
  const avgRatio = (opts.avgCharWidthRatio ?? 0.56) * wdthScale;
  const spacing = opts.letterSpacingEm ?? -0.025;
  const charCount = Math.max(1, text.length);

  const effectiveUnitWidth =
    charCount * avgRatio + Math.max(0, charCount - 1) * spacing;
  const targetSpan = Math.max(20, opts.maxWidth * maxLines * 0.94);

  if (effectiveUnitWidth <= 0) {
    return {fontSize: maxFont, estimatedWidth: 0, fittedToLines: 1};
  }
  const idealFont = Math.floor(targetSpan / effectiveUnitWidth);
  const fontSize = Math.max(minFont, Math.min(maxFont, idealFont));
  const estimatedWidth = fontSize * effectiveUnitWidth;
  return {
    fontSize,
    estimatedWidth,
    fittedToLines: Math.min(maxLines, Math.max(1, Math.ceil(estimatedWidth / opts.maxWidth))),
  };
};

export type AutoFitTextProps = {
  text: string;
  /** Measure the actual copy after useWaitForFonts has resolved. */
  measureLoadedFont?: boolean;
  maxWidth: number;
  maxFontSize?: number;
  minFontSize?: number;
  maxLines?: number;
  fontFamily?: string;
  fontWeight?: number;
  wdth?: number;
  letterSpacingEm?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  style?: React.CSSProperties;
};

/**
 * AutoFitText: Deterministic variable-type headline wrapper that scales fontSize safely
 * inside `maxWidth` so tilted 3D phone & hero headlines never clip off horizontal margins.
 */
export const AutoFitText: React.FC<AutoFitTextProps> = ({
  text,
  measureLoadedFont = false,
  maxWidth,
  maxFontSize = 64,
  minFontSize = 20,
  maxLines = 1,
  fontFamily = FONT_STACKS.editorialGrotesque,
  fontWeight = 760,
  wdth = 100,
  letterSpacingEm = -0.025,
  color = '#FFFFFF',
  align = 'center',
  style,
}) => {
  // Keep the deterministic estimate for SSR and legacy projects. Measuring
  // the shaped run accounts for kerning and the selected face's proportions.
  const avgCharWidthRatio = measureLoadedFont && text && typeof document !== 'undefined'
    ? measureTextWidth(text, `${style?.fontStyle ?? 'normal'} ${fontWeight} 100px ${fontFamily}`) / (100 * text.length)
    : undefined;
  const fit = computeAutoFitFontSize(text, {
    maxWidth,
    maxFontSize,
    minFontSize,
    maxLines,
    wdth,
    avgCharWidthRatio,
    letterSpacingEm,
  });

  return (
    <div
      style={{
        maxWidth,
        fontFamily,
        fontSize: fit.fontSize,
        fontWeight,
        fontVariationSettings: buildFontVariation({wght: fontWeight, wdth}),
        letterSpacing: `${letterSpacingEm.toFixed(4)}em`,
        lineHeight: 1.08,
        textAlign: align,
        color,
        whiteSpace: maxLines === 1 ? 'nowrap' : 'normal',
        overflowWrap: 'break-word',
        ...style,
      }}
    >
      {text}
    </div>
  );
};

export type KineticRowProps = {
  words: string[];
  f: number;
  startFrame?: number;
  stagger?: number;
  dur?: number;
  y?: number;
  canvasWidth?: number;
  fontSize?: number;
  fontWeight?: number;
  entryWeight?: number;
  fontFamily?: string;
  color?: string;
  accentWords?: Record<string, {color: string; glowColor?: string; intensity?: number}>;
  gap?: number;
  driftY?: number;
};

export const KineticRow: React.FC<KineticRowProps> = ({
  words,
  f,
  startFrame = 0,
  stagger = 8,
  dur = 18,
  y = 540,
  canvasWidth = 1080,
  fontSize = 72,
  fontWeight = 700,
  entryWeight,
  fontFamily = FONT_STACKS.editorialGrotesque,
  color = '#F8FAFC',
  accentWords,
  gap = 22,
  driftY = -0.18,
}) => {
  const fontSpec = `${fontWeight} ${fontSize}px ${fontFamily}`;
  const widths = words.map((w) => measureTextWidth(w, fontSpec));
  const progs = words.map((_, i) =>
    interpolate(f, [startFrame + i * stagger, startFrame + i * stagger + dur], [0, 1], {
      easing: AE_EASE.expoSnap,
      ...CLAMP,
    })
  );

  let totalW = 0;
  words.forEach((_, i) => {
    const p = progs[i];
    if (p > 0.001) {
      totalW += widths[i] * p + (i > 0 ? gap * p : 0);
    }
  });

  let cursorX = (canvasWidth - totalW) / 2;
  const globalDriftY = Math.max(0, f - startFrame) * driftY;

  return (
    <div style={{position: 'relative', width: canvasWidth, height: fontSize * 1.4, pointerEvents: 'none'}}>
      {words.map((word, i) => {
        const p = progs[i];
        const x = cursorX;
        cursorX += widths[i] * p + gap * p;
        if (p <= 0.001) return null;

        const blur = (1 - p) * 14;
        const ty = (1 - p) * 26 + globalDriftY;
        const sc = 0.88 + 0.12 * p;
        const cleanKey = word.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
        const accent = accentWords?.[word] ?? accentWords?.[cleanKey];
        const activeWeight =
          entryWeight !== undefined
            ? Math.round(entryWeight + (fontWeight - entryWeight) * p)
            : fontWeight;

        const textSpan = (
          <span
            style={{
              fontFamily,
              fontSize,
              fontWeight: activeWeight,
              fontVariationSettings: buildFontVariation({wght: activeWeight}),
              color: accent?.color ?? color,
              whiteSpace: 'nowrap',
              letterSpacing: '-0.025em',
            }}
          >
            {word}
          </span>
        );

        return (
          <div
            key={`${word}-${i}`}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              opacity: clamp01(p * 1.25),
              filter: blur > 0.25 ? `blur(${blur.toFixed(1)}px)` : undefined,
              transform: `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`,
              transformOrigin: 'left center',
            }}
          >
            {accent ? (
              <DeepGlow
                color={accent.glowColor ?? accent.color}
                intensity={accent.intensity ?? 1.15}
                radius={8}
              >
                {textSpan}
              </DeepGlow>
            ) : (
              textSpan
            )}
          </div>
        );
      })}
    </div>
  );
};

export type CurvedLyricLine = {
  words: string[];
  startFrame: number;
  stagger?: number;
  accent?: Record<string, {color: string; glowColor?: string; intensity?: number}>;
};

export type CurvedLyricStageProps = {
  lines: CurvedLyricLine[];
  f: number;
  lineHeight?: number;
  fontSize?: number;
  curveDepthPx?: number;
  canvasWidth?: number;
  color?: string;
  fontFamily?: string;
};

export const CurvedLyricStage: React.FC<CurvedLyricStageProps> = ({
  lines,
  f,
  lineHeight = 108,
  fontSize = 68,
  curveDepthPx = 90,
  canvasWidth = 1080,
  color = '#F8FAFC',
  fontFamily = FONT_STACKS.editorialGrotesque,
}) => {
  let activeLine = 0;
  for (let i = 0; i < lines.length; i++) {
    if (f >= lines[i].startFrame - 6) activeLine = i;
  }

  return (
    <div
      style={{
        position: 'relative',
        width: canvasWidth,
        height: lines.length * lineHeight,
        transformStyle: 'preserve-3d',
      }}
    >
      {lines.map((line, idx) => {
        const distFromActive = idx - activeLine;
        const arcAngle = distFromActive * 7.5;
        const arcZ = -Math.abs(distFromActive) * curveDepthPx * 0.45;
        const lineFade =
          f < line.startFrame - 12
            ? 0
            : Math.max(0.28, 1 - Math.abs(distFromActive) * 0.36);

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: 0,
              top: idx * lineHeight,
              width: canvasWidth,
              opacity: lineFade,
              transform: `translateZ(${arcZ.toFixed(1)}px) rotateX(${arcAngle.toFixed(2)}deg)`,
              transformStyle: 'preserve-3d',
            }}
          >
            <KineticRow
              words={line.words}
              f={f}
              startFrame={line.startFrame}
              stagger={line.stagger ?? 7}
              y={0}
              canvasWidth={canvasWidth}
              fontSize={fontSize}
              fontWeight={800}
              entryWeight={450}
              fontFamily={fontFamily}
              color={color}
              accentWords={line.accent}
              driftY={-0.12}
            />
          </div>
        );
      })}
    </div>
  );
};

export type VariableKineticTextProps = {
  text: string;
  axes?: FontVariationAxes;
  velocitySpeed?: number;
  baseAxes?: {wght?: number; wdth?: number; slnt?: number};
  trackingEm?: number;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  italic?: boolean;
  style?: React.CSSProperties;
};

export const VariableKineticText: React.FC<VariableKineticTextProps> = ({
  text,
  axes,
  velocitySpeed,
  baseAxes,
  trackingEm = -0.025,
  fontFamily = FONT_STACKS.editorialGrotesque,
  fontSize = 72,
  color = '#FFFFFF',
  italic = false,
  style,
}) => {
  const dyn =
    velocitySpeed !== undefined
      ? computeVelocityFontAxes(velocitySpeed, baseAxes)
      : null;

  const resolvedAxes: FontVariationAxes = {
    wght: axes?.wght ?? dyn?.wght ?? baseAxes?.wght ?? 700,
    wdth: axes?.wdth ?? dyn?.wdth ?? baseAxes?.wdth ?? 100,
    slnt: axes?.slnt ?? dyn?.slnt ?? baseAxes?.slnt ?? 0,
    opsz: axes?.opsz,
    grad: axes?.grad,
  };

  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily,
        fontSize,
        fontWeight: Math.round(resolvedAxes.wght ?? 700),
        fontStyle: italic ? 'italic' : 'normal',
        fontVariationSettings: buildFontVariation(resolvedAxes),
        letterSpacing: `${trackingEm.toFixed(4)}em`,
        color,
        whiteSpace: 'nowrap',
        lineHeight: 1.02,
        ...style,
      }}
    >
      {text}
    </span>
  );
};

export type EditorialTokenVariant = 'grotesque' | 'serif' | 'serifItalic' | 'mono';

export type EditorialToken = {
  text: string;
  variant?: EditorialTokenVariant;
  color?: string;
  wght?: number;
  wdth?: number;
  slnt?: number;
  scale?: number;
  trackingEm?: number;
  glowColor?: string;
  glowIntensity?: number;
  strikeProgress?: number;
  strikeColor?: string;
  delayOffset?: number;
};

export type EditorialHeadlineProps = {
  tokens: EditorialToken[];
  f: number;
  startFrame?: number;
  stagger?: number;
  dur?: number;
  canvasWidth?: number;
  fontSize?: number;
  gap?: number;
  defaultColor?: string;
  align?: 'center' | 'left';
  driftY?: number;
};

const resolveVariantStyle = (
  variant: EditorialTokenVariant,
  fontSize: number,
  token: EditorialToken
): {
  fontFamily: string;
  fontStyle: 'normal' | 'italic';
  fontWeight: number;
  scaledSize: number;
  variationSettings?: string;
} => {
  const scale = token.scale ?? (variant === 'serifItalic' || variant === 'serif' ? 1.12 : 1.0);
  const scaledSize = fontSize * scale;

  if (variant === 'serifItalic' || variant === 'serif') {
    return {
      fontFamily: FONT_STACKS.editorialSerif,
      fontStyle: variant === 'serifItalic' ? 'italic' : 'normal',
      fontWeight: 400,
      scaledSize,
    };
  }
  if (variant === 'mono') {
    const wght = token.wght ?? 500;
    return {
      fontFamily: FONT_STACKS.precisionMono,
      fontStyle: 'normal',
      fontWeight: wght,
      scaledSize: scaledSize * 0.72,
      variationSettings: buildFontVariation({wght}),
    };
  }
  const wght = token.wght ?? 750;
  const wdth = token.wdth ?? 100;
  const slnt = token.slnt ?? 0;
  return {
    fontFamily: FONT_STACKS.editorialGrotesque,
    fontStyle: 'normal',
    fontWeight: wght,
    scaledSize,
    variationSettings: buildFontVariation({wght, wdth, slnt}),
  };
};

export const EditorialHeadline: React.FC<EditorialHeadlineProps> = ({
  tokens,
  f,
  startFrame = 0,
  stagger = 8,
  dur = 18,
  canvasWidth = 1280,
  fontSize = 74,
  gap = 20,
  defaultColor = '#0A0A0C',
  align = 'center',
  driftY = -0.08,
}) => {
  const specs = tokens.map((t) => {
    const variant = t.variant ?? 'grotesque';
    const rs = resolveVariantStyle(variant, fontSize, t);
    const fontSpec = `${rs.fontStyle === 'italic' ? 'italic ' : ''}${rs.fontWeight} ${rs.scaledSize}px ${rs.fontFamily}`;
    const wdthFactor =
      variant === 'grotesque' && t.wdth !== undefined ? t.wdth / 100 : 1;
    const trackingEm =
      t.trackingEm !== undefined
        ? t.trackingEm
        : variant === 'serifItalic'
          ? -0.02
          : -0.035;
    const trackingDelta =
      Math.max(0, t.text.length - 1) * trackingEm * rs.scaledSize;
    const width = Math.max(
      rs.scaledSize * 0.35,
      measureTextWidth(t.text, fontSpec) * (0.35 + 0.65 * wdthFactor) +
        trackingDelta
    );
    return {rs, width, variant};
  });

  const progs = tokens.map((t, i) => {
    const tStart = startFrame + i * stagger + (t.delayOffset ?? 0);
    return interpolate(f, [tStart, tStart + dur], [0, 1], {
      easing: AE_EASE.expoSnap,
      ...CLAMP,
    });
  });

  let totalW = 0;
  tokens.forEach((_, i) => {
    const p = progs[i];
    if (p > 0.001) {
      totalW += specs[i].width * p + (i > 0 ? gap * p : 0);
    }
  });

  let cursorX = align === 'center' ? (canvasWidth - totalW) / 2 : 0;
  const globalDriftY = Math.max(0, f - startFrame) * driftY;
  const boxHeight = fontSize * 1.42;

  return (
    <div
      style={{
        position: 'relative',
        width: canvasWidth,
        height: boxHeight,
        pointerEvents: 'none',
      }}
    >
      {tokens.map((t, i) => {
        const p = progs[i];
        const x = cursorX;
        cursorX += specs[i].width * p + gap * p;
        if (p <= 0.001) return null;

        const {rs, variant} = specs[i];
        const blur = (1 - p) * 11;
        const ty = (1 - p) * 26 + globalDriftY;
        const sc = 0.9 + 0.1 * p;

        const baselineShift =
          variant === 'serifItalic' || variant === 'serif' ? -fontSize * 0.04 : 0;

        const inner = (
          <span
            style={{
              position: 'relative',
              display: 'inline-block',
              fontFamily: rs.fontFamily,
              fontStyle: rs.fontStyle,
              fontWeight: rs.fontWeight,
              fontSize: rs.scaledSize,
              fontVariationSettings: rs.variationSettings,
              letterSpacing:
                t.trackingEm !== undefined
                  ? `${t.trackingEm}em`
                  : variant === 'serifItalic'
                    ? '-0.02em'
                    : '-0.035em',
              color: t.color ?? defaultColor,
              whiteSpace: 'nowrap',
              lineHeight: 1.0,
            }}
          >
            {t.text}
            {t.strikeProgress !== undefined && t.strikeProgress > 0.01 && (
              <StrikeSweep
                progress={t.strikeProgress}
                color={t.strikeColor ?? '#FF3B1D'}
                thickness={Math.max(4, Math.round(rs.scaledSize * 0.075))}
                angleDeg={-2.5}
              />
            )}
          </span>
        );

        return (
          <div
            key={`${t.text}-${i}`}
            style={{
              position: 'absolute',
              left: x,
              top: (boxHeight - rs.scaledSize) / 2 + baselineShift,
              opacity: clamp01(p * 1.35),
              filter: blur > 0.35 ? `blur(${blur.toFixed(1)}px)` : undefined,
              transform: `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`,
              transformOrigin: 'left center',
            }}
          >
            {t.glowColor && (t.glowIntensity ?? 0.9) > 0.05 ? (
              <DeepGlow
                color={t.glowColor}
                intensity={t.glowIntensity ?? 0.9}
                radius={7}
              >
                {inner}
              </DeepGlow>
            ) : (
              inner
            )}
          </div>
        );
      })}
    </div>
  );
};

export type ScaleSlamTextProps = {
  text: string;
  f: number;
  startFrame?: number;
  dur?: number;
  fromScale?: number;
  toScale?: number;
  fromTrackingEm?: number;
  toTrackingEm?: number;
  fromWdth?: number;
  toWdth?: number;
  fromWght?: number;
  toWght?: number;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  italic?: boolean;
  maxBlurPx?: number;
  style?: React.CSSProperties;
};

export const ScaleSlamText: React.FC<ScaleSlamTextProps> = ({
  text,
  f,
  startFrame = 0,
  dur = 26,
  fromScale = 4.4,
  toScale = 1.0,
  fromTrackingEm = 0.14,
  toTrackingEm = -0.04,
  fromWdth = 146,
  toWdth = 104,
  fromWght = 920,
  toWght = 760,
  fontSize = 86,
  color = '#0A0A0C',
  fontFamily = FONT_STACKS.editorialGrotesque,
  italic = false,
  maxBlurPx = 14,
  style,
}) => {
  const rawU = clamp01((f - startFrame) / Math.max(1, dur));
  if (f < startFrame) return null;

  const p = AE_EASE.expoSnap(rawU);
  const scale = Math.pow(fromScale, 1 - p) * Math.pow(toScale, p);
  const tracking = fromTrackingEm + (toTrackingEm - fromTrackingEm) * p;
  const wdth = fromWdth + (toWdth - fromWdth) * p;
  const wght = Math.round(fromWght + (toWght - fromWght) * p);
  const opacity = interpolate(rawU, [0, 0.22, 1], [0, 1, 1], CLAMP);
  const blur = rawU < 0.85 ? (1 - p) * maxBlurPx * 0.75 : 0;

  return (
    <div
      style={{
        display: 'inline-block',
        opacity,
        transform: `scale(${scale.toFixed(4)})`,
        transformOrigin: '50% 50%',
        filter: blur > 0.35 ? `blur(${blur.toFixed(1)}px)` : undefined,
        ...style,
      }}
    >
      <VariableKineticText
        text={text}
        axes={{wght, wdth}}
        trackingEm={tracking}
        fontFamily={fontFamily}
        fontSize={fontSize}
        color={color}
        italic={italic}
      />
    </div>
  );
};

export type CursorTypewriterProps = {
  text: string;
  f: number;
  startFrame?: number;
  charsPerSec?: number;
  fps?: number;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  color?: string;
  cursorColor?: string;
  highlightWord?: string;
  highlightProgress?: number;
  highlightColor?: string;
  highlightTextColor?: string;
  style?: React.CSSProperties;
};

export const CursorTypewriter: React.FC<CursorTypewriterProps> = ({
  text,
  f,
  startFrame = 0,
  charsPerSec = 26,
  fps: propFps,
  fontSize = 34,
  fontFamily = FONT_STACKS.editorialGrotesque,
  fontWeight = 600,
  color = '#F8FAFC',
  cursorColor = '#FF3B1D',
  highlightWord,
  highlightProgress = 0,
  highlightColor = '#FF3B1D',
  highlightTextColor = '#FFFFFF',
  style,
}) => {
  const vc = useVideoConfig();
  const fps = propFps ?? vc.fps;
  const elapsed = Math.max(0, f - startFrame);
  const count = Math.min(text.length, Math.floor((elapsed / fps) * charsPerSec));
  const typed = text.slice(0, count);
  const doneTyping = count >= text.length;
  const blinkOn = !doneTyping || Math.floor(elapsed / Math.max(1, fps * 0.42)) % 2 === 0;

  const hlIdx = highlightWord ? typed.indexOf(highlightWord) : -1;
  const hp = clamp01(highlightProgress);

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        fontFamily,
        fontSize,
        fontWeight,
        fontVariationSettings: buildFontVariation({wght: fontWeight}),
        letterSpacing: '-0.025em',
        color,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {hlIdx >= 0 && highlightWord ? (
        <>
          <span>{typed.slice(0, hlIdx)}</span>
          <span
            style={{
              position: 'relative',
              display: 'inline-block',
              padding: '3px 15px 3px 10px',
              margin: '0 2px',
              borderRadius: 6,
              color: hp > 0.4 ? highlightTextColor : color,
              fontFamily: FONT_STACKS.editorialSerif,
              fontStyle: 'italic',
              fontWeight: 400,
              fontSize: fontSize * 1.15,
            }}
          >
            {hp > 0.01 && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 6,
                  backgroundColor: highlightColor,
                  transform: `scaleX(${hp.toFixed(3)})`,
                  transformOrigin: 'left center',
                  zIndex: 0,
                }}
              />
            )}
            <span style={{position: 'relative', zIndex: 1}}>
              {typed.slice(hlIdx, hlIdx + highlightWord.length)}
            </span>
          </span>
          <span>{typed.slice(hlIdx + highlightWord.length)}</span>
        </>
      ) : (
        <span>{typed}</span>
      )}
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: Math.max(2.5, Math.round(fontSize * 0.08)),
          height: fontSize * 1.05,
          marginLeft: 3,
          borderRadius: 2,
          backgroundColor: cursorColor,
          opacity: blinkOn ? 1 : 0,
        }}
      />
    </div>
  );
};
