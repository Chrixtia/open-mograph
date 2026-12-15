import React from 'react';
import {Composition} from 'remotion';
import {COMMERCIAL_AD_DURATION, CommercialAd} from './commercial/CommercialAd';

export const ASPECT_PRESETS = {
  square: {width: 1080, height: 1080},
  readme16x9: {width: 1280, height: 720},
  landscape: {width: 1920, height: 1080},
  vertical: {width: 1080, height: 1920},
} as const;

export const RemotionRoot: React.FC = () => {
  const fps = 60;

  return (
    <Composition
      id="CommercialAd"
      component={CommercialAd}
      durationInFrames={COMMERCIAL_AD_DURATION}
      fps={fps}
      width={ASPECT_PRESETS.readme16x9.width}
      height={ASPECT_PRESETS.readme16x9.height}
    />
  );
};
