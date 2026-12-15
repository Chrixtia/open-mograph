import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FilmGrain, useWaitForFonts} from '@open-mograph';
import {PURE_2D_DURATION, Pure2DMorphShow} from './Pure2DMorphShow';

export const COMMERCIAL_AD_DURATION = PURE_2D_DURATION;

export const CommercialAd: React.FC = () => {
  const frame = useCurrentFrame();
  useWaitForFonts();

  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <Pure2DMorphShow />
      <FilmGrain opacity={0.024} frame={frame} />
    </AbsoluteFill>
  );
};
