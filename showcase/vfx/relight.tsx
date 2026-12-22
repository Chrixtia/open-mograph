/** Optional transparent pass. Import the same GLB into Remotion, without the Cycles set. */
import React, {useMemo} from 'react';
import {Composition, registerRoot, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useLoader} from '@react-three/fiber';
import {AnimationMixer, EquirectangularReflectionMapping, LoopOnce, Mesh} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {evalCameraRig3D} from '@open-mograph/camera3d';
import {StudioEnvironment, ThreeStage} from '@open-mograph/three';
import board from './iris.json';

const ObjectPass: React.FC<{time: number}> = ({time}) => {
  const glb = useLoader(GLTFLoader, staticFile('Iris.glb'));
  const {model, mixer, duration} = useMemo(() => {
    const model = glb.scene.clone(true);
    model.traverse((node) => {
      if (node instanceof Mesh) node.castShadow = node.receiveShadow = true;
    });
    const mixer = new AnimationMixer(model);
    const clip = glb.animations[0];
    mixer.clipAction(clip).setLoop(LoopOnce, 1).play();
    return {model, mixer, duration: clip.duration};
  }, [glb]);

  // Address absolute time so a parallel render or backwards seek gives the same pose.
  mixer.setTime(Math.min(time, duration - 1e-6));
  return <primitive object={model} />;
};

type MapName = 'key-small' | 'key-broad' | 'studio';
const Environment: React.FC<{map: MapName}> = ({map}) => {
  const source = useLoader(RGBELoader, staticFile(map + '.hdr'));
  const light = useMemo(() => {
    const texture = source.clone();
    texture.mapping = EquirectangularReflectionMapping;
    return texture;
  }, [source]);
  return <primitive attach="environment" object={light} />;
};

const Relit: React.FC<{shadows: boolean; lighting: 'direct' | MapName}> = ({shadows, lighting}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const ppu = width / 4.8;
  const rig = evalCameraRig3D(frame, [], {y: -ppu, rx: 17, focalLength: 9.5 * ppu});
  return (
    <ThreeStage camera={rig} pixelsPerUnit={ppu} background={null} shadows={shadows}>
      {lighting === 'direct' ? <>
        <StudioEnvironment intensity={0.7} />
        <directionalLight position={[-3, 6, 4]} intensity={2.1} color="#FFF3E3"
          castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0003} />
      </> : <Environment map={lighting} />}
      <ObjectPass time={frame / fps} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <shadowMaterial transparent opacity={0.45} />
      </mesh>
    </ThreeStage>
  );
};

registerRoot(() => (
  <Composition id="IrisRelit" component={Relit} width={board.width} height={board.height}
    fps={board.fps} durationInFrames={board.durationInFrames} defaultProps={{shadows: true, lighting: 'direct'}} />
));
