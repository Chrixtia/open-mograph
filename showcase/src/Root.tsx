import React from 'react';
import {Composition} from 'remotion';
import {COMMERCIAL_AD_DURATION, CommercialAd} from './commercial/CommercialAd';
import {MASTER_REEL_DURATION, MasterReel} from './MasterReel';
import {SCENE1_DURATION, Scene1OSBento} from './scenes/Scene1OSBento';
import {SCENE2_DURATION, Scene2KineticLyric} from './scenes/Scene2KineticLyric';
import {SCENE3_DURATION, Scene3ThreeCommercial} from './scenes/Scene3ThreeCommercial';
import {SCENE4_DURATION, Scene4SwissBrutalist} from './scenes/Scene4SwissBrutalist';

export const ASPECT_PRESETS = {
  square: {width: 1080, height: 1080},
  readme16x9: {width: 1280, height: 720},
  landscape: {width: 1920, height: 1080},
  vertical: {width: 1080, height: 1920},
} as const;

export const RemotionRoot: React.FC = () => {
  const {width, height} = ASPECT_PRESETS.square;
  const fps = 60;

  return (
    <>
      <Composition
        id="CommercialAd"
        component={CommercialAd}
        durationInFrames={COMMERCIAL_AD_DURATION}
        fps={fps}
        width={ASPECT_PRESETS.readme16x9.width}
        height={ASPECT_PRESETS.readme16x9.height}
      />

      <Composition
        id="MasterReel"
        component={MasterReel}
        durationInFrames={MASTER_REEL_DURATION}
        fps={fps}
        width={width}
        height={height}
      />

      <Composition
        id="StyleOSBento"
        component={() => <Scene1OSBento standalone />}
        durationInFrames={SCENE1_DURATION}
        fps={fps}
        width={width}
        height={height}
      />

      <Composition
        id="StyleKineticType"
        component={() => <Scene2KineticLyric standalone />}
        durationInFrames={SCENE2_DURATION}
        fps={fps}
        width={width}
        height={height}
      />

      <Composition
        id="Style3DCommercial"
        component={() => <Scene3ThreeCommercial standalone />}
        durationInFrames={SCENE3_DURATION}
        fps={fps}
        width={width}
        height={height}
      />

      <Composition
        id="StyleSwissBrutalist"
        component={() => <Scene4SwissBrutalist standalone />}
        durationInFrames={SCENE4_DURATION}
        fps={fps}
        width={width}
        height={height}
      />
    </>
  );
};
