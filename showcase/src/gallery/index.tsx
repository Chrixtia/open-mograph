import '../fonts';
import React from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {useWaitForFonts} from '../../../skills/open-mograph/scripts/kit/fonts';
import {Archive} from './Archive';
import {Product} from './Product';
import {Press} from './Press';
import {Departures} from './Departures';

const shots = [Archive, Product, Press, Departures];
const Proof = () => {
  const frame = useCurrentFrame();
  useWaitForFonts();
  return (
    <div style={{display: 'grid', gridTemplateColumns: '720px 720px'}}>
      {shots.map((Shot, i) => (
        <div key={i} style={{position: 'relative', width: 720, height: 720, overflow: 'hidden'}}>
          <Shot f={frame} />
        </div>
      ))}
    </div>
  );
};
// A separate endpoint frame in each segment is for comparing the seam only.
const Gallery = () => {
  const frame = useCurrentFrame();
  useWaitForFonts();
  const Shot = shots[Math.floor(frame / 97)];
  return <Shot f={(frame % 97) % 96} />;
};
registerRoot(() => (
  <>
    <Composition
      id="Proof"
      component={Proof}
      width={1440}
      height={1440}
      durationInFrames={96}
      fps={24}
    />
    <Composition
      id="Gallery"
      component={Gallery}
      width={720}
      height={720}
      durationInFrames={388}
      fps={24}
    />
  </>
));
