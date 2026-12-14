import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {FilmGrain, useWaitForFonts} from '@open-mograph';
import {ACT1_DURATION, Act1EditorialHook} from './Act1EditorialHook';
import {ACT2_DURATION, Act2TactileComposer} from './Act2TactileComposer';
import {ACT3_DURATION, Act3CurvedKineticType} from './Act3CurvedKineticType';
import {ACT4_DURATION, Act4ThreeStudio} from './Act4ThreeStudio';
import {ACT5_DURATION, Act5SwissAndLoop} from './Act5SwissAndLoop';

export const COMMERCIAL_AD_DURATION =
  ACT1_DURATION + ACT2_DURATION + ACT3_DURATION + ACT4_DURATION + ACT5_DURATION; // 900 frames = 15.00s @ 60fps

const ACT2_START = ACT1_DURATION; // 180
const ACT3_START = ACT2_START + ACT2_DURATION; // 372
const ACT4_START = ACT3_START + ACT3_DURATION; // 558
const ACT5_START = ACT4_START + ACT4_DURATION; // 732

export const CommercialAd: React.FC = () => {
  const frame = useCurrentFrame();
  const fontsReady = useWaitForFonts();

  if (!fontsReady) {
    return <AbsoluteFill style={{backgroundColor: '#F5F2EB'}} />;
  }

  return (
    <AbsoluteFill style={{backgroundColor: '#0A0A0C', overflow: 'hidden'}}>
      <Sequence from={0} durationInFrames={ACT1_DURATION}>
        <Act1EditorialHook />
      </Sequence>
      <Sequence from={ACT2_START} durationInFrames={ACT2_DURATION}>
        <Act2TactileComposer />
      </Sequence>
      <Sequence from={ACT3_START} durationInFrames={ACT3_DURATION}>
        <Act3CurvedKineticType />
      </Sequence>
      <Sequence from={ACT4_START} durationInFrames={ACT4_DURATION}>
        <Act4ThreeStudio />
      </Sequence>
      <Sequence from={ACT5_START} durationInFrames={ACT5_DURATION}>
        <Act5SwissAndLoop />
      </Sequence>

      <FilmGrain opacity={0.03} frame={frame} />
    </AbsoluteFill>
  );
};
