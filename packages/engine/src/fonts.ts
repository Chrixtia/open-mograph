import {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender} from 'remotion';
import {clamp, clamp01} from './math';

export const FONT_STACKS = {
  editorialGrotesque: '"Roboto Flex Variable", "Inter Variable", sans-serif',
  editorialSerif: '"Instrument Serif", Georgia, serif',
  uiSans: '"Inter Variable", "Roboto Flex Variable", sans-serif',
  precisionMono: '"JetBrains Mono Variable", monospace',
} as const;

export type FontVariationAxes = {
  wght?: number;
  wdth?: number;
  slnt?: number;
  opsz?: number;
  grad?: number;
};

/**
 * Build a deterministic CSS `font-variation-settings` string clamped to safe OpenType ranges.
 */
export const buildFontVariation = (axes: FontVariationAxes): string => {
  const parts: string[] = [];
  if (axes.wght !== undefined) {
    parts.push(`'wght' ${Math.round(clamp(axes.wght, 100, 1000))}`);
  }
  if (axes.wdth !== undefined) {
    parts.push(`'wdth' ${clamp(axes.wdth, 25, 151).toFixed(1)}`);
  }
  if (axes.slnt !== undefined) {
    parts.push(`'slnt' ${clamp(axes.slnt, -10, 0).toFixed(2)}`);
  }
  if (axes.opsz !== undefined) {
    parts.push(`'opsz' ${clamp(axes.opsz, 8, 144).toFixed(1)}`);
  }
  if (axes.grad !== undefined) {
    parts.push(`'GRAD' ${Math.round(clamp(axes.grad, -200, 150))}`);
  }
  return parts.join(', ');
};

export type VelocityFontOptions = {
  speedRef?: number;
  maxWdthBoost?: number;
  maxWghtBoost?: number;
  maxSlnt?: number;
};

/**
 * Couple motion velocity (px/frame) directly to real variable-font axes.
 */
export const computeVelocityFontAxes = (
  speedPxPerFrame: number,
  base: {wght?: number; wdth?: number; slnt?: number} = {},
  opts: VelocityFontOptions = {}
): {
  wght: number;
  wdth: number;
  slnt: number;
  variationSettings: string;
} => {
  const speedRef = opts.speedRef ?? 36;
  const norm = clamp01(Math.abs(speedPxPerFrame) / Math.max(1e-4, speedRef));

  const wght = Math.round(
    clamp((base.wght ?? 650) + norm * (opts.maxWghtBoost ?? 220), 100, 1000)
  );
  const wdth = clamp(
    (base.wdth ?? 100) + norm * (opts.maxWdthBoost ?? 36),
    25,
    151
  );
  const slntMag = clamp(
    Math.abs(base.slnt ?? 0) + norm * (opts.maxSlnt ?? 9),
    0,
    10
  );
  const slnt = slntMag === 0 ? 0 : -slntMag;

  return {
    wght,
    wdth,
    slnt,
    variationSettings: buildFontVariation({wght, wdth, slnt}),
  };
};

const DEFAULT_LOAD_SPECS = [
  '700 48px "Roboto Flex Variable"',
  '500 48px "Inter Variable"',
  '400 48px "Instrument Serif"',
  'italic 400 48px "Instrument Serif"',
  '500 48px "JetBrains Mono Variable"',
];

/**
 * Remotion delayRender guard ensuring bundled variable & editorial fonts are
 * completely loaded into `document.fonts` before any headless Chromium frame capture.
 */
export const useWaitForFonts = (
  fontSpecs: string[] = DEFAULT_LOAD_SPECS,
  {sample, strict = false}: {sample?: string; strict?: boolean} = {},
): boolean => {
  const [ready, setReady] = useState(() => typeof document === 'undefined');

  useEffect(() => {
    if (!fontSpecs.length || typeof document === 'undefined' || !('fonts' in document)) {
      setReady(true);
      return;
    }

    let cancelled = false;
    const handle = delayRender('Waiting for open-mograph bundled fonts');
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<void>((_, reject) => {
      timer = setTimeout(() => reject(Error('Font load timed out: ' + fontSpecs.join(', '))), 4500);
    });

    Promise.race([
      Promise.all([
        document.fonts.ready,
        ...fontSpecs.map(async spec => {
          const request = document.fonts.load(spec, sample || ' ');
          const faces = await (strict ? request : request.catch(() => []));
          if (strict && !faces.length) throw Error('Bundle the requested font before rendering: ' + spec);
        }),
      ]),
      timeout,
    ])
      .catch(error => {
        if (strict && !cancelled) cancelRender(error);
      })
      .finally(() => {
        clearTimeout(timer);
        if (!cancelled) {
          setReady(true);
        }
        continueRender(handle);
      });

    return () => {
      cancelled = true;
    };
  }, [fontSpecs, sample, strict]);

  return ready;
};
