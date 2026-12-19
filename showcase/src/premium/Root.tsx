import React from 'react';
import {Composition, useCurrentFrame} from 'remotion';
import {editions, premiumBoard, PremiumStage} from '@open-mograph';
export const PremiumReels = () => (
  <>
    {editions.map((id) => {
      const doc = premiumBoard(id);
      const Reel = () => <PremiumStage doc={doc} frame={useCurrentFrame()} />;
      return (
        <Composition
          key={id}
          id={id}
          component={Reel}
          durationInFrames={doc.durationInFrames}
          fps={doc.fps}
          width={doc.width}
          height={doc.height}
        />
      );
    })}
  </>
);
