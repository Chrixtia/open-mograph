import {PremiumReels} from './premium/Root';
import {ReadmeBanner, BANNER_FRAMES} from './banner/ReadmeBanner';
import {ReadmeShowcase} from './ReadmeShowcase';
import React from 'react';
import {Composition} from 'remotion';
import {COMMERCIAL_AD_DURATION, CommercialAd} from './commercial/CommercialAd';
import {
  FLAGSHIP_FRAMES,
  FLAGSHIP_HEIGHT,
  FLAGSHIP_WIDTH,
  OneShapeEveryStudio,
} from './flagship/OneShapeEveryStudio';

export const ASPECT_PRESETS = {
  square: {width: 1080, height: 1080},
  readme16x9: {width: 1280, height: 720},
  landscape: {width: 1920, height: 1080},
  vertical: {width: 1080, height: 1920},
} as const;

export const RemotionRoot: React.FC = () => {
  const fps = 60;

  return (
    <>
      <PremiumReels/>
      <Composition
        id="ReadmeBanner"
        component={ReadmeBanner}
        durationInFrames={BANNER_FRAMES}
        fps={fps}
        {...ASPECT_PRESETS.readme16x9}
      />
      <Composition
        id="ReadmeShowcase"
        component={ReadmeShowcase}
        durationInFrames={900}
        fps={60}
        width={1280}
        height={720}
      />
      <Composition
        id="OneShapeEveryStudio"
        component={OneShapeEveryStudio}
        durationInFrames={FLAGSHIP_FRAMES}
        fps={fps}
        width={FLAGSHIP_WIDTH}
        height={FLAGSHIP_HEIGHT}
      />
      <Composition
        id="CommercialAd"
        component={CommercialAd}
        durationInFrames={COMMERCIAL_AD_DURATION}
        fps={fps}
        width={ASPECT_PRESETS.readme16x9.width}
        height={ASPECT_PRESETS.readme16x9.height}
      />
    </>
  );
};
