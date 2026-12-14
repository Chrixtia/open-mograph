import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {OpticalZoomCut, WhipTransition} from '@open-mograph';
import {SCENE1_DURATION, Scene1OSBento} from './scenes/Scene1OSBento';
import {SCENE2_DURATION, Scene2KineticLyric} from './scenes/Scene2KineticLyric';
import {SCENE3_DURATION, Scene3ThreeCommercial} from './scenes/Scene3ThreeCommercial';
import {SCENE4_DURATION, Scene4SwissBrutalist} from './scenes/Scene4SwissBrutalist';
import {SCENE5_DURATION, Scene5AeVfxFinale} from './scenes/Scene5AeVfxFinale';

const OVERLAP = 14;

export const S1_START = 0;
export const S2_START = S1_START + SCENE1_DURATION - OVERLAP; // 226
export const S3_START = S2_START + SCENE2_DURATION - OVERLAP; // 452
export const S4_START = S3_START + SCENE3_DURATION - OVERLAP; // 678
export const S5_START = S4_START + SCENE4_DURATION - OVERLAP; // 844
export const MASTER_REEL_DURATION = S5_START + SCENE5_DURATION; // 990 frames (16.5s @ 60fps)

const WhipSlot: React.FC<{
  dur: number;
  enterFrom: 'left' | 'right' | 'up' | 'down';
  exitTo: 'left' | 'right' | 'up' | 'down';
  children: React.ReactNode;
}> = ({dur, enterFrom, exitTo, children}) => {
  const f = useCurrentFrame();
  return (
    <WhipTransition f={f} dur={dur} overlap={OVERLAP} enterFrom={enterFrom} exitTo={exitTo}>
      {children}
    </WhipTransition>
  );
};

const ZoomSlot: React.FC<{
  dur: number;
  zoomIn?: boolean;
  children: React.ReactNode;
}> = ({dur, zoomIn = true, children}) => {
  const f = useCurrentFrame();
  return (
    <OpticalZoomCut f={f} dur={dur} overlap={OVERLAP} zoomIn={zoomIn}>
      {children}
    </OpticalZoomCut>
  );
};

export const MasterReel: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: '#05070B'}}>
      {/* Scene 1: OS / Bento / Glass UI Kinetic (opaque start at frame 0) */}
      <Sequence from={S1_START} durationInFrames={SCENE1_DURATION}>
        <Scene1OSBento />
      </Sequence>

      {/* Scene 2: Kinetic Typography & Curved Lyric Flow */}
      <Sequence from={S2_START} durationInFrames={SCENE2_DURATION}>
        <WhipSlot dur={SCENE2_DURATION} enterFrom="right" exitTo="left">
          <Scene2KineticLyric />
        </WhipSlot>
      </Sequence>

      {/* Scene 3: 3D Commercial & Studio Product Launch (@remotion/three) */}
      <Sequence from={S3_START} durationInFrames={SCENE3_DURATION} premountFor={10}>
        <ZoomSlot dur={SCENE3_DURATION} zoomIn>
          <Scene3ThreeCommercial />
        </ZoomSlot>
      </Sequence>

      {/* Scene 4: Swiss / Neo-Brutalist Graphic Grid */}
      <Sequence from={S4_START} durationInFrames={SCENE4_DURATION}>
        <WhipSlot dur={SCENE4_DURATION} enterFrom="right" exitTo="up">
          <Scene4SwissBrutalist />
        </WhipSlot>
      </Sequence>

      {/* Scene 5: AE VFX Signature Finale (Turbulent Displace + CRT Collapse) */}
      <Sequence from={S5_START} durationInFrames={SCENE5_DURATION}>
        <ZoomSlot dur={SCENE5_DURATION} zoomIn={false}>
          <Scene5AeVfxFinale />
        </ZoomSlot>
      </Sequence>
    </AbsoluteFill>
  );
};
