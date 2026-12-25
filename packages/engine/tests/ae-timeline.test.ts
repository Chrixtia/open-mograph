import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {compileTransformHierarchy, mapHierarchyPoint} from '../src/transform-hierarchy.js';
import type {CompositionDocument, CompositionLayer, CompositionProperty} from '../src/composition.js';

type Point = [number, number];

const expectations = JSON.parse(readFileSync(
  new URL('../../../research/mograph/ae-timeline/expected.json', import.meta.url), 'utf8',
)) as {sourceClocks: [number, number | null, number | null, number | null][]};

function position(value: Point, keys: [number, Point][] = []): CompositionProperty<'vector2'> {
  const property = {id: 'position', valueType: 'vector2', value} as const;
  return keys.length ? {
    ...property, keyframes: keys.map(([frame, value]) => ({frame, value, interpolation: 'linear'})),
  } : property;
}

function fixture(sourceFps: number, secondKey: number): CompositionDocument {
  const source = {kind: 'composition', id: 'shared'} as const;
  const instances: CompositionLayer[] = [
    {
      id: 'early', name: 'Early', kind: 'precomp', source, inFrame: 0, outFrame: 60,
      transform: {position: position([150, 180])}, properties: [],
    },
    {
      id: 'later', name: 'Later', kind: 'precomp', source, inFrame: 10, outFrame: 70, startFrame: 10,
      transform: {position: position([350, 180], [[10, [350, 180]], [secondKey, [430, 180]]])},
      properties: [],
    },
  ];
  const sourceDuration = Math.ceil(sourceFps * 3);
  return {
    format: 'open-mograph-composition', version: 1, title: 'AE timeline fixture',
    rootCompositionId: 'parent', assets: [],
    compositions: [
      {id: 'parent', name: 'Parent', width: 640, height: 360, fps: 30, durationInFrames: 90, layers: instances},
      {
        id: 'shared', name: 'Shared', width: 640, height: 360, fps: sourceFps,
        durationInFrames: sourceDuration,
        layers: [
          {id: 'rig', name: 'Rig', kind: 'null', inFrame: 0, outFrame: sourceDuration, properties: [],
            transform: {position: position([100, 50], [[0, [100, 50]], [2.5 * sourceFps, [175, 50]]])}},
          {id: 'child', name: 'Child', kind: 'shape', parentId: 'rig', inFrame: 0, outFrame: sourceDuration,
            properties: [], transform: {position: position([7, 11])}},
        ],
      },
    ],
  };
}

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} differs from ${expected}`);
}

test('the shared timeline fixture resolves offset and fractional source clocks in the engine', () => {
  for (const fps of [30, 24000 / 1001]) {
    const before = compileTransformHierarchy(fixture(fps, 32));
    const after = compileTransformHierarchy(fixture(fps, 40));
    for (const [frame, early, later] of expectations.sourceClocks) {
      for (const [id, sourceClock] of [['early', early], ['later', later]] as const) {
        const original = before.sampleInstance([id], 'child', frame);
        const edited = after.sampleInstance([id], 'child', frame);
        assert.equal(original.active, sourceClock !== null, `${id} at parent frame ${frame}`);
        assert.equal(edited.active, original.active);
        near(edited.frame, original.frame);
        if (id === 'early') assert.deepEqual(edited, original);
        if (sourceClock === null) continue;

        near(edited.frame, sourceClock * fps / 30);
        const [x, y] = mapHierarchyPoint(edited.world, [0, 0, 0]);
        const placement = id === 'early' ? 150 : 350 + 80 * Math.min(1, (frame - 10) / 30);
        near(x, placement + 107 + sourceClock);
        near(y, 241);
      }
    }
  }
});
