import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill} from 'remotion';
import {instrument, type InstrumentPose} from './instrument';
import {expose, size} from './drawing';
import {Cadence as c} from './references/tokens.json';

export function Cadence({
  pose,
  frame = 0,
  sample,
}: {
  pose: InstrumentPose;
  frame?: number;
  sample?: (t: number) => InstrumentPose;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<{view: ReturnType<typeof instrument>; source: HTMLCanvasElement} | null>(null);
  useLayoutEffect(() => {
    const source = document.createElement('canvas');
    const view = instrument(source);
    model.current = {view, source};
    return view.dispose;
  }, []);
  useLayoutEffect(() => {
    const {view, source} = model.current!;
    const fast =
      sample &&
      ((frame >= 58 && frame <= 104) || (frame >= 258 && frame <= 292) || (frame >= 318 && frame <= 366));
    expose(
      canvas.current!.getContext('2d')!,
      frame,
      100,
      fast ? 3 : 1,
      (t) => {
        view.draw(fast ? sample(t) : pose);
        return source;
      },
      true
    );
  }, [pose, frame, sample]);
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(ellipse at 23% 0%, #424346 0%, #1e1f21 42%, #0e0f11 85%)',
        color: c.light,
        alignItems: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: 720,
          height: 70,
          top: 967,
          opacity: 0.9 * pose.title,
          background: 'radial-gradient(ellipse, #000d, transparent 68%)',
        }}
      />
      <canvas style={{position: 'absolute'}} ref={canvas} width={size} height={size} />
      <div style={{position: 'absolute', top: 52, overflow: 'hidden', textAlign: 'center'}}>
        <div style={{transform: 'translateY(' + (1 - pose.title) * 100 + '%)'}}>
          <div
            style={{
              fontFamily: c.print,
              fontSize: 195,
              lineHeight: 1,
              letterSpacing: -13,
              fontWeight: 810,
              color: c.accent,
              paddingRight: 13,
            }}
          >
            Cadence
          </div>
          <div style={{fontFamily: c.legend, fontSize: 24, letterSpacing: 6, fontWeight: 550, marginTop: 16}}>
            POCKET DRUM MACHINE
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}
