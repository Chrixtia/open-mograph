import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {FilmGrain, useWaitForFonts} from '@open-mograph';
import {ACT1_DURATION, Act1IosLockScreen} from './Act1IosLockScreen';
import {ACT2_DURATION, Act2IosMessages} from './Act2IosMessages';
import {ACT3_DURATION, Act3IosSpotlightStack} from './Act3IosSpotlightStack';
import {ACT4_DURATION, Act4IosControlCenter} from './Act4IosControlCenter';
import {ACT5_DURATION, Act5IosSpatialLoop} from './Act5IosSpatialLoop';

export const COMMERCIAL_AD_DURATION =
  ACT1_DURATION + ACT2_DURATION + ACT3_DURATION + ACT4_DURATION + ACT5_DURATION; // 900 frames = 15.00s @ 60fps

const ACT2_START = ACT1_DURATION; // 168
const ACT3_START = ACT2_START + ACT2_DURATION; // 365
const ACT4_START = ACT3_START + ACT3_DURATION; // 562
const ACT5_START = ACT4_START + ACT4_DURATION; // 731

export const CommercialAd: React.FC = () => {
  const frame = useCurrentFrame();
  const fontsReady = useWaitForFonts();

  if (!fontsReady) {
    return <AbsoluteFill style={{backgroundColor: '#FFF7EE'}} />;
  }

  return (
    <AbsoluteFill style={{backgroundColor: '#FFF7EE', overflow: 'hidden'}}>
      <Sequence from={0} durationInFrames={ACT1_DURATION}>
        <Act1IosLockScreen />
      </Sequence>
      <Sequence from={ACT2_START} durationInFrames={ACT2_DURATION}>
        <Act2IosMessages />
      </Sequence>
      <Sequence from={ACT3_START} durationInFrames={ACT3_DURATION}>
        <Act3IosSpotlightStack />
      </Sequence>
      <Sequence from={ACT4_START} durationInFrames={ACT4_DURATION}>
        <Act4IosControlCenter />
      </Sequence>
      <Sequence from={ACT5_START} durationInFrames={ACT5_DURATION}>
        <Act5IosSpatialLoop />
      </Sequence>

      <FilmGrain opacity={0.026} frame={frame} />
    </AbsoluteFill>
  );
};
