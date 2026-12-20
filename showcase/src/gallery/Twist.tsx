import React, {useLayoutEffect, useRef} from 'react';
import * as T from 'three';
import {lerp} from '../../../skills/open-mograph/scripts/kit/math';
import {range, tau, width, height, period, stages} from './shared';
import {twist as c} from './references/tokens.json';

function sculpture(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.setSize(width, height, false);
  renderer.setClearColor(c.night);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-360, 360, 360, -360, 1, 2000);
  camera.position.z = 1000;
  // The rim rolls over on both faces. A superellipse rounds each plate
  // from a rectangle to a disc without exchanging meshes during the turn.
  const profile = [
    [0, -1],
    [0.92, -1],
    [0.98, -0.83],
    [1, -0.35],
    [1, 0.35],
    [0.98, 0.83],
    [0.92, 1],
    [0, 1],
  ].map(([x, y]) => new T.Vector2(x, y));
  const geometry = new T.LatheGeometry(profile, 64);
  const original = geometry.attributes.position.clone();
  const roundPlate = (amount: number) => {
    const positions = geometry.attributes.position;
    for (let j = 0; j < positions.count; j++) {
      const x = original.getX(j),
        z = original.getZ(j);
      const radius = Math.hypot(x, z);
      const scale = radius ? radius / (x ** 8 + z ** 8) ** (1 / 8) : 1;
      const factor = lerp(scale, 1, amount);
      positions.setXYZ(j, x * factor, original.getY(j), z * factor);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  const material = new T.MeshPhongMaterial({color: c.blue, shininess: 30, specular: c.ice});
  const ring = new T.InstancedMesh(geometry, material, c.plates);
  const plate = new T.Object3D();
  scene.add(ring, new T.AmbientLight(c.rim, 0.38));
  function light(color: string, intensity: number, x: number, y: number, z: number) {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  light(c.ice, 4, -2, 3, 4);
  light(c.rim, 4, 3, -1, -2);
  light(c.ice, 2, -2, -1, 0.2);

  return {
    draw(f: number) {
      const phase = (tau * (f % period)) / period;
      const {second: helix, third: sphere} = stages(f);
      const stack = helix + sphere;
      roundPlate(sphere);
      ring.rotation.set(
        lerp(0.5 + 0.22 * Math.cos(phase), 0.3 + 0.18 * Math.sin(phase * 2), stack),
        -0.4 + 0.25 * Math.sin(phase),
        0.3 * helix + sphere * (0.85 + 0.48 * Math.sin(phase * 3)),
      );
      for (const i of range(c.plates)) {
        const u = (i + 0.5) / c.plates;
        const a = tau * u;
        const wave = Math.sin(2 * a - phase);
        const radius = 273 * Math.sqrt(1 - (2 * u - 1) ** 2);
        // Unwind the outer plates before spreading the helix to keep its tips in frame.
        plate.position.set(
          (1 - stack) * c.radius * Math.cos(a),
          lerp(c.radius * Math.sin(a), (u - 0.5) * 556, stack ** 2.5),
          (1 - stack) * 32 * wave,
        );
        plate.rotation.set(
          0,
          lerp(1.5 * a - phase + 0.23 * wave, a - phase * 2 + Math.PI, stack),
          a * (1 - stack),
          'ZYX',
        );
        plate.scale.set(
          105 * (1 - stack) + 193 * helix + radius * sphere,
          4 - 1.6 * stack,
          58 * (1 - stack) + 62 * helix + radius * sphere,
        );
        plate.updateMatrix();
        ring.setMatrixAt(i, plate.matrix);
      }
      ring.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      ring.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

export function Twist({f}: {f: number}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<typeof sculpture> | null>(null);
  useLayoutEffect(() => {
    const ring = sculpture(canvas.current!);
    model.current = ring;
    return ring.dispose;
  }, []);
  useLayoutEffect(() => model.current?.draw(f), [f]);
  return <canvas style={{width: '100%', height: '100%'}} ref={canvas} />;
}
