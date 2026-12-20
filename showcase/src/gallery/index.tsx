import '../fonts';
import React from 'react';
import {Composition, registerRoot, useCurrentFrame, useVideoConfig} from 'remotion';
import {useWaitForFonts} from '../../../skills/open-mograph/scripts/kit/fonts';
import {Ios} from './Ios';
import {Coast} from './Coast';
import {Glass} from './Glass';
import {Twist} from './Twist';
import {width, height, fps, period} from './shared';

const shots = [Coast, Twist, Glass, Ios];
const Proof = () => {
  const frame = useCurrentFrame();
  useWaitForFonts();
  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr'}}>
      {shots.map((Shot, i) => (
        <div key={i} style={{position: 'relative', width, height, overflow: 'hidden'}}>
          <Shot f={frame} />
        </div>
      ))}
    </div>
  );
};
// Sample the master at the output clock. Include a virtual endpoint for the seam test.
const gifFps = 25;
const segment = (rate: number) => (period * rate) / fps + 1;
const Gallery = () => {
  const frame = useCurrentFrame();
  const {fps: rate} = useVideoConfig();
  useWaitForFonts();
  const Shot = shots[Math.floor(frame / segment(rate))];
  return <Shot f={((frame % segment(rate)) * fps) / rate} />;
};
registerRoot(() => (
  <>
    <Composition
      id="Proof"
      component={Proof}
      width={2 * width}
      height={2 * height}
      durationInFrames={period + 1}
      fps={fps}
    />
    <Composition
      id="Gif"
      component={Gallery}
      width={width}
      height={height}
      durationInFrames={shots.length * segment(gifFps)}
      fps={gifFps}
    />
    <Composition
      id="Gallery"
      component={Gallery}
      width={width}
      height={height}
      durationInFrames={shots.length * segment(fps)}
      fps={fps}
    />
  </>
));
