import * as THREE from 'three';

export const VELOCITY_POST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const VELOCITY_POST_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tDiffuse;
  uniform vec2 uVelocity;
  uniform float uRadialZoom;
  uniform float uChromatic;
  uniform float uVignette;

  varying vec2 vUv;

  void main() {
    vec2 dirFromCenter = vUv - vec2(0.5);
    vec2 radialVec = dirFromCenter * uRadialZoom;
    vec2 totalVel = uVelocity + radialVec;

    float speed = length(totalVel);
    if (speed < 0.0008 && uChromatic < 0.0004) {
      vec4 baseCol = texture2D(tDiffuse, vUv);
      float dist = length(dirFromCenter);
      float vig = 1.0 - smoothstep(0.45, 0.98, dist) * uVignette;
      gl_FragColor = vec4(baseCol.rgb * vig, baseCol.a);
      return;
    }

    const int SAMPLES = 9;
    vec4 accum = vec4(0.0);
    float totalWeight = 0.0;

    for (int i = 0; i < SAMPLES; i++) {
      float t = (float(i) / float(SAMPLES - 1)) - 0.5;
      float w = 1.0 - abs(t) * 0.7;
      vec2 sampleUv = clamp(vUv + totalVel * t, vec2(0.001), vec2(0.999));

      if (uChromatic > 0.0004) {
        vec2 chromaShift = normalize(totalVel + vec2(1e-5)) * uChromatic + dirFromCenter * (uChromatic * 1.4);
        float r = texture2D(tDiffuse, clamp(sampleUv + chromaShift, vec2(0.001), vec2(0.999))).r;
        float g = texture2D(tDiffuse, sampleUv).g;
        float b = texture2D(tDiffuse, clamp(sampleUv - chromaShift, vec2(0.001), vec2(0.999))).b;
        float a = texture2D(tDiffuse, sampleUv).a;
        accum += vec4(r, g, b, a) * w;
      } else {
        accum += texture2D(tDiffuse, sampleUv) * w;
      }
      totalWeight += w;
    }

    vec4 col = accum / max(totalWeight, 1e-5);
    float dist = length(dirFromCenter);
    float vig = 1.0 - smoothstep(0.45, 0.98, dist) * uVignette;
    gl_FragColor = vec4(col.rgb * vig, col.a);
  }
`;

export type VelocityPostUniforms = {
  tDiffuse: {value: THREE.Texture | null};
  uVelocity: {value: THREE.Vector2};
  uRadialZoom: {value: number};
  uChromatic: {value: number};
  uVignette: {value: number};
};

/**
 * Create a Three.js ShaderMaterial implementing Tier 3 GLSL directional velocity blur,
 * radial optical zoom smear, chromatic aberration, and subtle lens vignette.
 */
export const createVelocityPostMaterial = (): THREE.ShaderMaterial => {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: {value: null},
      uVelocity: {value: new THREE.Vector2(0, 0)},
      uRadialZoom: {value: 0},
      uChromatic: {value: 0.0015},
      uVignette: {value: 0.25},
    },
    vertexShader: VELOCITY_POST_VERTEX_SHADER,
    fragmentShader: VELOCITY_POST_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
  });
};
