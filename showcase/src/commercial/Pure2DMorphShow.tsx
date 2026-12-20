import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  AE_EASE,
  AnimatedCounter,
  CursorTypewriter,
  EditorialHeadline,
  FONT_STACKS,
  MorphBox2D,
  SpecularSweep,
  Stage2D,
  clamp,
  clamp01,
  evalCameraRig3D,
  evalMorphBox,
  evalSpringTrack,
  lerp,
  lerpHexColor,
  type CamMove3D,
  type MorphBoxKeyframe,
} from '@open-mograph';

export const PURE_2D_DURATION = 900;

// The 60 fps strongBeatFrames from the demo score. Keep the composition usable without audio tools.
const DEMO_BEAT_FRAMES = [
  1, 28, 57, 84, 113, 140, 169, 197, 225, 253, 281,
  309, 337, 365, 394, 421, 450, 477, 506, 534, 562, 590,
  618, 646, 675, 702, 731, 758, 787, 814, 843, 871, 899,
] as const;

/** Smooth dual-edge opacity window inside a continuous morph plateau */
const phaseAlpha = (f: number, fadeInStart: number, fullStart: number, fullEnd: number, fadeOutEnd: number): number => {
  if (f <= fadeInStart || f >= fadeOutEnd) return 0;
  if (f < fullStart) return AE_EASE.aeFlowMid((f - fadeInStart) / Math.max(1, fullStart - fadeInStart));
  if (f > fullEnd) return 1 - AE_EASE.aeFlowSmooth((f - fullEnd) / Math.max(1, fadeOutEnd - fullEnd));
  return 1;
};

/** Smooth beat-synced envelope over strongBeatFrames, tapering cleanly to 0 at loop endpoints (f=0, f=899) */
const evalBeatPulse = (f: number): number => {
  const loopMask = clamp01(f / 5) * clamp01((PURE_2D_DURATION - 1 - f) / 5);
  if (loopMask <= 0) return 0;
  let peak = 0;
  for (const bf of DEMO_BEAT_FRAMES) {
    const dt = f - bf;
    if (dt >= 0 && dt < 16) {
      const env = Math.sin(clamp01(dt / 2.2) * Math.PI * 0.5) * Math.exp(-dt * 0.23);
      if (env > peak) peak = env;
    }
  }
  return peak * loopMask;
};

/** Strictly Pure-2D camera choreography (dx, dy, drz, dLogZoom only; deltas strictly sum to 0 for Frame 0 === Frame 899) */
const CAM_MOVES_2D: CamMove3D[] = [
  {s: 0, e: 150, dx: -26, dy: -16, dLogZoom: 0.055, drz: -0.55, ez: AE_EASE.aeFlowMid},
  {s: 115, e: 280, dx: -24, dy: 24, dLogZoom: -0.065, drz: 0.8, ez: AE_EASE.aeFlowMid},
  {s: 245, e: 410, dx: 48, dy: -26, dLogZoom: 0.068, drz: -0.65, ez: AE_EASE.aeFlowSym},
  {s: 375, e: 545, dx: -24, dy: 22, dLogZoom: -0.048, drz: 0.5, ez: AE_EASE.aeFlowMid},
  {s: 510, e: 685, dx: 28, dy: -18, dLogZoom: 0.05, drz: -0.45, ez: AE_EASE.aeFlowSym},
  {s: 645, e: 785, dx: -16, dy: 20, dLogZoom: -0.032, drz: 0.4, ez: AE_EASE.aeFlowMid},
  {s: 750, e: 895, dx: 14, dy: -6, dLogZoom: -0.028, drz: -0.05, ez: AE_EASE.aeFlowSmooth},
];

/** Primary Hero Surface: Island -> Notification -> iMessage -> Smart Stack -> Control Slider Tile -> Brand Card -> Island */
const HERO_MAIN_KEYS: MorphBoxKeyframe[] = [
  {frame: 0, x: 0, y: 0, width: 210, height: 54, radius: 27, scale: 1, rotate: 0, opacity: 1, bg: '#0C0C0E', borderColor: '#2A2B30', mode: 'bezier', easing: AE_EASE.elasticBack},
  {frame: 28, x: 0, y: -14, width: 242, height: 58, radius: 29, scale: 1.04, rotate: 0, opacity: 1, bg: '#0C0C0E', borderColor: '#2A2B30', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 72, x: 0, y: 4, width: 760, height: 204, radius: 36, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#E2E8F0', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 142, x: 0, y: -6, width: 768, height: 210, radius: 36, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#E2E8F0', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 188, x: 0, y: 0, width: 790, height: 530, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 334, x: 0, y: -4, width: 794, height: 530, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 390, x: 0, y: 78, width: 650, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 536, x: 0, y: 72, width: 654, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.aeFlowMid},
  // Clean horizontal-first Bento grid split (left piece carves out without overlapping tiles B/C)
  {frame: 560, x: -228, y: 42, width: 204, height: 298, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#888B94', borderColor: '#565A64', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 590, x: -245, y: 12, width: 204, height: 320, radius: 42, scale: 1, rotate: 0, opacity: 1, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 710, x: -245, y: 8, width: 204, height: 320, radius: 42, scale: 1, rotate: 0, opacity: 1, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 756, x: 0, y: 0, width: 760, height: 344, radius: 44, scale: 1, rotate: 0, opacity: 1, bg: '#121216', borderColor: '#2D2F36', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 840, x: 0, y: -4, width: 764, height: 344, radius: 44, scale: 1, rotate: 0, opacity: 1, bg: '#121216', borderColor: '#2D2F36', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 895, x: 0, y: 0, width: 210, height: 54, radius: 27, scale: 1, rotate: 0, opacity: 1, bg: '#0C0C0E', borderColor: '#2A2B30', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 899, x: 0, y: 0, width: 210, height: 54, radius: 27, scale: 1, rotate: 0, opacity: 1, bg: '#0C0C0E', borderColor: '#2A2B30', mode: 'bezier', easing: AE_EASE.linear},
];

/** Detached Blue iMessage Bubble -> Spotlight Search Pill -> Docks cleanly into Tile B's f=560 bounds */
const DETACH_PILL_KEYS: MorphBoxKeyframe[] = [
  {frame: 0, x: 132, y: 162, width: 260, height: 48, radius: 24, scale: 0.85, rotate: 0, opacity: 0, bg: '#007AFF', borderColor: '#0066DB', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 244, x: 132, y: 162, width: 260, height: 48, radius: 24, scale: 0.85, rotate: 0, opacity: 0, bg: '#007AFF', borderColor: '#0066DB', mode: 'bezier', easing: AE_EASE.elasticBack},
  {frame: 258, x: 128, y: 142, width: 396, height: 64, radius: 26, scale: 1, rotate: 0, opacity: 1, bg: '#007AFF', borderColor: '#0066DB', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 334, x: 128, y: 140, width: 396, height: 64, radius: 26, scale: 1, rotate: 0, opacity: 1, bg: '#007AFF', borderColor: '#0066DB', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 390, x: 0, y: -150, width: 710, height: 84, radius: 42, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 536, x: 0, y: -152, width: 712, height: 84, radius: 42, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 558, x: 114, y: -14, width: 446, height: 146, radius: 36, scale: 0.96, rotate: 0, opacity: 0, bg: '#888B94', borderColor: '#565A64', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 580, x: 118, y: -64, width: 470, height: 162, radius: 38, scale: 1, rotate: 0, opacity: 0, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.linear},
];

/** Smart Stack 1 -> 3 Split Tile B (Top-Right OLED Morph Toggle) -> 3 -> 1 Merge into Brand Card */
const SPLIT_TILE_B_KEYS: MorphBoxKeyframe[] = [
  {frame: 0, x: 0, y: 74, width: 652, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 0, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 534, x: 0, y: 72, width: 654, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 0, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 538, x: 0, y: 72, width: 654, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.aeFlowMid},
  {frame: 560, x: 114, y: -14, width: 446, height: 146, radius: 36, scale: 1, rotate: 0, opacity: 1, bg: '#888B94', borderColor: '#565A64', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 590, x: 118, y: -64, width: 470, height: 162, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 710, x: 118, y: -66, width: 470, height: 162, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 744, x: 0, y: 0, width: 760, height: 344, radius: 44, scale: 1, rotate: 0, opacity: 0.35, bg: '#121216', borderColor: '#2D2F36', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 756, x: 0, y: 0, width: 760, height: 344, radius: 44, scale: 1, rotate: 0, opacity: 0, bg: '#121216', borderColor: '#2D2F36', mode: 'bezier', easing: AE_EASE.linear},
];

/** Smart Stack 1 -> 3 Split Tile C (Bottom-Right 48 kHz Foley Spectrum) -> 3 -> 1 Merge into Brand Card */
const SPLIT_TILE_C_KEYS: MorphBoxKeyframe[] = [
  {frame: 0, x: 0, y: 74, width: 652, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 0, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 534, x: 0, y: 72, width: 654, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 0, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.linear},
  {frame: 538, x: 0, y: 72, width: 654, height: 286, radius: 34, scale: 1, rotate: 0, opacity: 1, bg: '#FFFFFF', borderColor: '#CBD5E1', mode: 'bezier', easing: AE_EASE.aeFlowMid},
  {frame: 560, x: 114, y: 146, width: 446, height: 146, radius: 36, scale: 1, rotate: 0, opacity: 1, bg: '#888B94', borderColor: '#565A64', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 590, x: 118, y: 114, width: 470, height: 152, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 710, x: 118, y: 112, width: 470, height: 152, radius: 38, scale: 1, rotate: 0, opacity: 1, bg: '#1C1C20', borderColor: '#2F313A', mode: 'bezier', easing: AE_EASE.expoSnap},
  {frame: 744, x: 0, y: 0, width: 760, height: 344, radius: 44, scale: 1, rotate: 0, opacity: 0.35, bg: '#121216', borderColor: '#2D2F36', mode: 'bezier', easing: AE_EASE.aeFlowSmooth},
  {frame: 756, x: 0, y: 0, width: 760, height: 344, radius: 44, scale: 1, rotate: 0, opacity: 0, bg: '#121216', borderColor: '#2D2F36', mode: 'bezier', easing: AE_EASE.linear},
];

const BOKEH_TILES = [
  {x: -440, y: -210, c: '#FF6B4A'},
  {x: -290, y: -228, c: '#38BDF8'},
  {x: 310, y: -222, c: '#34C759'},
  {x: 455, y: -190, c: '#FF9F0A'},
  {x: -455, y: 200, c: '#007AFF'},
  {x: -310, y: 228, c: '#AF52DE'},
  {x: 318, y: 224, c: '#FF3B30'},
  {x: 460, y: 196, c: '#5AC8FA'},
];

const FOLEY_BAR_WEIGHTS = [0.42, 0.72, 0.95, 0.62, 0.88, 1.0, 0.78, 0.56, 0.9, 0.68, 0.52, 0.38];

/** Evaluate point along the Smart Stack C1 SVG curve for continuous playhead dot */
const evalSmartSplineY = (t: number): number => {
  const x = lerp(12, 570, clamp01(t));
  return 58 + 38 * Math.cos(t * Math.PI * 1.8) - 18 * Math.sin(t * Math.PI * 3.1) - (x - 12) * 0.04;
};

const SpeechTailLeft: React.FC<{color: string}> = ({color}) => (
  <svg
    width="14"
    height="16"
    viewBox="0 0 14 16"
    style={{position: 'absolute', left: -6, bottom: 0, pointerEvents: 'none'}}
  >
    <path d="M14 16 C6 16 2 11 0 3 C3 8 6 10 14 10 Z" fill={color} />
  </svg>
);

const SpeechTailRight: React.FC<{color: string}> = ({color}) => (
  <svg
    width="14"
    height="16"
    viewBox="0 0 14 16"
    style={{position: 'absolute', right: -6, bottom: 0, pointerEvents: 'none'}}
  >
    <path d="M0 16 C8 16 12 11 14 3 C11 8 8 10 0 10 Z" fill={color} />
  </svg>
);

export const Pure2DMorphShow: React.FC = () => {
  const frame = useCurrentFrame();
  const f = clamp(frame, 0, PURE_2D_DURATION - 1);

  const theta = (f / (PURE_2D_DURATION - 1)) * Math.PI * 2;
  const loopEnv = clamp01(f / 6) * clamp01((PURE_2D_DURATION - 1 - f) / 6);
  const beatPulse = evalBeatPulse(f);

  const baseCam = evalCameraRig3D(f, CAM_MOVES_2D, {x: 0, y: 0, zoom: 1, rz: 0});
  const cam = {
    state: {
      ...baseCam.state,
      x: baseCam.state.x + Math.sin(theta * 3) * 6 * loopEnv,
      y: baseCam.state.y + beatPulse * 4.5,
      zoom: baseCam.state.zoom * Math.exp(beatPulse * 0.022),
    },
    velocity: baseCam.velocity,
  };

  const heroBox = evalMorphBox(f, HERO_MAIN_KEYS);
  const detachBox = evalMorphBox(f, DETACH_PILL_KEYS);
  const tileBBox = evalMorphBox(f, SPLIT_TILE_B_KEYS);
  const tileCBox = evalMorphBox(f, SPLIT_TILE_C_KEYS);

  const darkMix =
    f < 536
      ? 0
      : f < 590
        ? AE_EASE.aeFlowMid((f - 536) / 54)
        : f < 838
          ? 1
          : f < 894
            ? 1 - AE_EASE.aeFlowSmooth((f - 838) / 56)
            : 0;

  const baseBg = lerpHexColor('#F8E9D6', '#121318', darkMix);
  const statusFg = lerpHexColor('#0F172A', '#F8FAFC', darkMix);

  // Content alpha windows overlapped tightly at transitions so the center crop never goes stagnant white
  const islandAlpha = Math.max(
    phaseAlpha(f, -1, 0, 26, 46),
    phaseAlpha(f, 864, 886, 900, 901)
  );
  const notifAlpha = phaseAlpha(f, 54, 72, 138, 156);
  const msgAlpha = phaseAlpha(f, 152, 170, 330, 348);
  const typingBubbleAlpha = phaseAlpha(f, 154, 162, 178, 190);
  const bubbleMsgAlpha = phaseAlpha(f, 246, 258, 328, 344);
  const stackAlpha = phaseAlpha(f, 378, 392, 526, 542);
  const spotlightAlpha = phaseAlpha(f, 378, 392, 522, 536);
  const tileAAlpha = phaseAlpha(f, 578, 592, 694, 710);
  const tileBAlpha = phaseAlpha(f, 578, 592, 694, 710);
  const tileCAlpha = phaseAlpha(f, 578, 592, 694, 710);
  const brandAlpha = phaseAlpha(f, 742, 756, 830, 846);

  // Sub-element beat-synced kinetics
  const tapbackHeart = evalSpringTrack(
    f,
    [{frame: 279, value: 0}, {frame: 282, value: 1}],
    {stiffness: 320, damping: 15, mass: 0.9, fps: 60}
  ).value;
  const bubble1Pop = evalSpringTrack(
    f,
    [{frame: 180, value: 0}, {frame: 185, value: 1}],
    {stiffness: 260, damping: 20, fps: 60}
  ).value;
  const bubble2Pop = evalSpringTrack(
    f,
    [{frame: 206, value: 0}, {frame: 211, value: 1}],
    {stiffness: 260, damping: 20, fps: 60}
  ).value;
  const bokehAlpha = phaseAlpha(f, 368, 400, 522, 546);

  // Act 3 Smart Stack internal Pure-2D morph (spline chart -> 100/100 STRICT PASS)
  const stackFlipProgress = clamp01((f - 450) / 36);
  const stackEased = AE_EASE.aeFlowSym(stackFlipProgress);
  const splineTravelT = clamp01((f - 378) / 72);
  const splineDotX = lerp(12, 570, splineTravelT);
  const splineDotY = clamp(evalSmartSplineY(splineTravelT), 16, 108);

  // Act 4 Control Center kinetics (shutter slider <= 66%, green toggle snap, 48kHz EQ)
  const shutterFillPct = lerp(28, 64, AE_EASE.aeFlowSym(clamp01((f - 594) / 68))) + beatPulse * 1.8;
  const toggleOn = clamp01((f - 616) / 14);
  const toggleEase = AE_EASE.aeFlowSmooth(toggleOn);
  const toggleColor = lerpHexColor('#3A3A3C', '#34C759', toggleEase);

  // Act 5 + Light Morph Specular Sweeps
  const lightSweepProgress = f < 220 ? clamp01((f - 134) / 48) : clamp01((f - 332) / 48);
  const lightSweepActive = (f >= 134 && f <= 182) || (f >= 332 && f <= 380);
  const brandSweepProgress = clamp01((f - 762) / 56);

  return (
    <AbsoluteFill style={{background: baseBg, overflow: 'hidden'}}>
      {/* Ambient cyclic mesh light orbs (Frame 0 === Frame 899 mathematically) */}
      <div
        style={{
          position: 'absolute',
          left: 170 + Math.cos(theta) * 70,
          top: 75 + Math.sin(theta) * 42,
          width: 720,
          height: 720,
          borderRadius: 999,
          background:
            darkMix < 0.5
              ? 'radial-gradient(circle, rgba(255,126,56,0.42) 0%, rgba(255,126,56,0) 70%)'
              : 'radial-gradient(circle, rgba(0,122,255,0.28) 0%, rgba(0,122,255,0) 70%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: 110 + Math.sin(theta) * 62,
          bottom: 30 + Math.cos(theta) * 44,
          width: 760,
          height: 760,
          borderRadius: 999,
          background:
            darkMix < 0.5
              ? 'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(56,189,248,0) 70%)'
              : 'radial-gradient(circle, rgba(255,59,29,0.22) 0%, rgba(255,59,29,0) 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Safe top Apple status chrome (strictly inside safe margins >= 36px) */}
      <div
        style={{
          position: 'absolute',
          top: 28,
          left: 48,
          right: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: statusFg,
          opacity: 0.78,
          fontFamily: FONT_STACKS.uiSans,
          fontSize: 15,
          fontWeight: 600,
          letterSpacing: '-0.01em',
          pointerEvents: 'none',
        }}
      >
        <span>9:41</span>
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <div style={{display: 'flex', alignItems: 'flex-end', gap: 2.5, height: 11}}>
            {[5, 7, 9, 11].map((h, i) => (
              <div
                key={i}
                style={{
                  width: 3,
                  height: h,
                  borderRadius: 1.5,
                  background: statusFg,
                }}
              />
            ))}
          </div>
          <div
            style={{
              width: 24,
              height: 12,
              borderRadius: 4,
              border: `1.5px solid ${statusFg}`,
              padding: 1.5,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <div style={{width: '82%', height: '100%', borderRadius: 2, background: statusFg}} />
          </div>
        </div>
      </div>

      {/* Main Flat Orthographic Pure-2D Stage */}
      <Stage2D
        camera={cam}
        overscan={1.06}
        velocityBlur
        shutterAngle={180}
        maxBlurPx={20}
      >
        {/* Subtle defocused iOS Home Screen bokeh background during Act 3 */}
        {bokehAlpha > 0.01 &&
          BOKEH_TILES.map((t, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 68,
                height: 68,
                borderRadius: 18,
                background: t.c,
                opacity: bokehAlpha * 0.24,
                filter: 'blur(5px)',
                transform: `translate(-50%, -50%) translate3d(${t.x}px, ${t.y}px, 0)`,
                pointerEvents: 'none',
              }}
            />
          ))}

        {/* SPLIT TILE B (Behind Hero -> Splits 1->3 into Top-Right OLED Control Center Toggle) */}
        {tileBBox.opacity > 0.01 && (
          <MorphBox2D box={tileBBox} shadow="0 18px 44px rgba(0,0,0,0.34)">
            {tileBAlpha > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: '26px 30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  opacity: tileBAlpha,
                  fontFamily: FONT_STACKS.uiSans,
                }}
              >
                <div>
                  <div style={{fontSize: 13, fontWeight: 600, color: '#94A3B8', letterSpacing: '0.04em'}}>
                    CONTINUOUS PURE 2D
                  </div>
                  <div style={{fontSize: 28, fontWeight: 700, color: '#FFFFFF', marginTop: 4, letterSpacing: '-0.02em'}}>
                    Morph Continuity
                  </div>
                  <div style={{fontSize: 15, fontWeight: 500, color: '#A1A1AA', marginTop: 4}}>
                    Zero slide cuts · 60 fps fluid
                  </div>
                </div>
                <div
                  style={{
                    width: 82,
                    height: 46,
                    borderRadius: 23,
                    background: toggleColor,
                    padding: 4,
                    display: 'flex',
                    alignItems: 'center',
                    boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.28)',
                    transform: `scale(${(1 + beatPulse * 0.05).toFixed(4)})`,
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      background: '#FFFFFF',
                      transform: `translateX(${(toggleEase * 36).toFixed(2)}px)`,
                      boxShadow: '0 3px 10px rgba(0,0,0,0.32)',
                    }}
                  />
                </div>
              </div>
            )}
          </MorphBox2D>
        )}

        {/* SPLIT TILE C (Behind Hero -> Splits 1->3 into Bottom-Right OLED 48 kHz Foley Spectrum) */}
        {tileCBox.opacity > 0.01 && (
          <MorphBox2D box={tileCBox} shadow="0 18px 44px rgba(0,0,0,0.34)">
            {tileCAlpha > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: '22px 30px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  opacity: tileCAlpha,
                  fontFamily: FONT_STACKS.uiSans,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                    <div
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        background: '#FF3B1D',
                        transform: `scale(${(1 + beatPulse * 0.35).toFixed(3)})`,
                      }}
                    />
                    <span style={{fontSize: 22, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.02em'}}>
                      48 kHz Stereo Foley
                    </span>
                  </div>
                  <span style={{fontSize: 13, fontWeight: 600, color: '#94A3B8', fontFamily: FONT_STACKS.precisionMono}}>
                    CAMERA SYNCED
                  </span>
                </div>
                <div style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 52, gap: 8}}>
                  {FOLEY_BAR_WEIGHTS.map((w, idx) => {
                    const wave = 0.5 + 0.38 * Math.sin(f * 0.24 + idx * 0.72) + beatPulse * 0.28;
                    const barH = Math.min(50, Math.round(12 + w * wave * 34));
                    return (
                      <div
                        key={idx}
                        style={{
                          flex: 1,
                          height: barH,
                          borderRadius: 6,
                          background: idx % 4 === 2 ? '#FF3B1D' : '#F8FAFC',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </MorphBox2D>
        )}

        {/* PRIMARY HERO SHAPE */}
        <MorphBox2D
          box={heroBox}
          shadow={
            darkMix > 0.5
              ? '0 22px 54px rgba(0,0,0,0.45)'
              : '0 14px 36px rgba(15,23,42,0.12), 0 28px 64px rgba(15,23,42,0.12)'
          }
        >
          {/* Act 1a / Act 5b: Dynamic Island Capsule Seed */}
          {islandAlpha > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: '0 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: islandAlpha,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    background: '#34C759',
                    boxShadow: '0 0 8px rgba(52,199,89,0.55)',
                  }}
                />
                <div style={{width: 24, height: 14, borderRadius: 7, background: '#1A1C22', border: '1px solid #2D313B'}} />
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: 3}}>
                {[10, 18, 12].map((h, i) => (
                  <div
                    key={i}
                    style={{
                      width: 3.5,
                      height: h + Math.round(beatPulse * (i === 1 ? 6 : 3)),
                      borderRadius: 2,
                      background: '#FF9F0A',
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Act 1b: Lock Screen Notification Card */}
          {notifAlpha > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: '28px 32px',
                display: 'flex',
                alignItems: 'center',
                gap: 24,
                opacity: notifAlpha,
                fontFamily: FONT_STACKS.uiSans,
              }}
            >
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 20,
                  background: '#FF3B1D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transform: `scale(${(1 + beatPulse * 0.08).toFixed(4)})`,
                }}
              >
                <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                  <path
                    d="M7 26C10 10 26 26 29 10"
                    stroke="#FFFFFF"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <circle cx="7" cy="26" r="3.5" fill="#FFFFFF" />
                  <circle cx="29" cy="10" r="3.5" fill="#FFFFFF" />
                </svg>
              </div>
              <div style={{flex: 1, minWidth: 0}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span style={{fontSize: 15, fontWeight: 700, color: '#64748B', letterSpacing: '0.02em'}}>
                    open-mograph
                  </span>
                  <span style={{fontSize: 14, fontWeight: 500, color: '#94A3B8'}}>now</span>
                </div>
                <div style={{fontSize: 30, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.025em', marginTop: 4}}>
                  Motion in code that never stops.
                </div>
                <div style={{fontSize: 17, fontWeight: 500, color: '#475569', marginTop: 6}}>
                  Pure 2D continuous morph physics · Remotion + Canvas
                </div>
              </div>
            </div>
          )}

          {/* Act 2: Light iMessage Window */}
          {msgAlpha > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                opacity: msgAlpha,
                fontFamily: FONT_STACKS.uiSans,
              }}
            >
              <div
                style={{
                  height: 92,
                  padding: '0 28px',
                  background: '#F8FAFC',
                  borderBottom: '1.5px solid #E2E8F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 8, color: '#007AFF', fontSize: 18, fontWeight: 600}}>
                  <svg width="12" height="20" viewBox="0 0 12 20" fill="none">
                    <path d="M10 2L2 10L10 18" stroke="#007AFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>Back</span>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      background: '#0F172A',
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    OM
                  </div>
                  <div style={{fontSize: 19, fontWeight: 700, color: '#0F172A', letterSpacing: '-0.015em'}}>
                    open-mograph
                  </div>
                </div>
                <div style={{width: 58, textAlign: 'right', color: '#007AFF', fontSize: 14, fontWeight: 600}}>v2.0</div>
              </div>

              <div style={{position: 'relative', padding: '32px 34px', display: 'flex', flexDirection: 'column', gap: 22}}>
                {/* Live typing indicator inside center zone bridges 154..186 into Bubble 1 */}
                {typingBubbleAlpha > 0.01 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 34,
                      top: 32,
                      padding: '18px 24px',
                      borderRadius: 24,
                      background: '#E9E9EB',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      opacity: typingBubbleAlpha,
                    }}
                  >
                    {[0, 1, 2].map((dot) => {
                      const bounce = Math.sin(f * 0.42 - dot * 0.95);
                      return (
                        <div
                          key={dot}
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            background: '#64748B',
                            transform: `translateY(${(bounce * 4).toFixed(2)}px)`,
                          }}
                        />
                      );
                    })}
                    <SpeechTailLeft color="#E9E9EB" />
                  </div>
                )}

                <div
                  style={{
                    position: 'relative',
                    alignSelf: 'flex-start',
                    maxWidth: 420,
                    padding: '16px 22px',
                    borderRadius: 24,
                    background: '#E9E9EB',
                    color: '#0F172A',
                    fontSize: 22,
                    fontWeight: 600,
                    letterSpacing: '-0.015em',
                    transform: `scale(${lerp(0.86, 1, bubble1Pop).toFixed(4)})`,
                    transformOrigin: 'left bottom',
                    opacity: clamp01(bubble1Pop * 1.5),
                  }}
                >
                  Zero dead-end stops or slide cuts?
                  <SpeechTailLeft color="#E9E9EB" />
                </div>

                <div
                  style={{
                    position: 'relative',
                    alignSelf: 'flex-start',
                    maxWidth: 490,
                    padding: '16px 22px',
                    borderRadius: 24,
                    background: '#E9E9EB',
                    color: '#0F172A',
                    fontSize: 22,
                    fontWeight: 600,
                    letterSpacing: '-0.015em',
                    transform: `scale(${lerp(0.86, 1, bubble2Pop).toFixed(4)})`,
                    transformOrigin: 'left bottom',
                    opacity: clamp01(bubble2Pop * 1.5),
                  }}
                >
                  C1 splines. Locked zoom. Pure 2D morphs.
                  <SpeechTailLeft color="#E9E9EB" />
                </div>
              </div>
            </div>
          )}

          {/* Subtle cool specular highlight during light card morph bridges */}
          {lightSweepActive && (
            <SpecularSweep progress={lightSweepProgress} angleDeg={20} widthPct={28} opacity={0.14} color="#007AFF" />
          )}

          {/* Act 3: Smart Stack Widget (Pure 2D spline-to-scorecard internal morph) */}
          {stackAlpha > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: '28px 34px',
                opacity: stackAlpha,
                fontFamily: FONT_STACKS.uiSans,
              }}
            >
              {/* Smart Stack Layer 1: C1 Spline Graph + continuous animated playhead dot */}
              <div
                style={{
                  position: 'absolute',
                  inset: '28px 34px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  opacity: 1 - stackEased,
                  transform: `translateY(${(-stackEased * 18).toFixed(2)}px) scale(${(1 - stackEased * 0.06).toFixed(4)})`,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span style={{fontSize: 15, fontWeight: 700, color: '#007AFF', letterSpacing: '0.02em'}}>
                    SMART STACK · C1 SPLINES
                  </span>
                  <div style={{display: 'flex', gap: 6}}>
                    <div style={{width: 16, height: 7, borderRadius: 4, background: '#0F172A'}} />
                    <div style={{width: 7, height: 7, borderRadius: 4, background: '#CBD5E1'}} />
                  </div>
                </div>
                <svg width="582" height="122" viewBox="0 0 582 122" fill="none">
                  <path
                    d="M12 104 C96 104, 130 22, 224 22 C310 22, 344 82, 434 56 C498 38, 536 16, 570 16"
                    stroke="#007AFF"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <circle cx="224" cy="22" r={7 + beatPulse * 2.5} fill="#FFFFFF" stroke="#007AFF" strokeWidth="4" />
                  <circle cx="434" cy="56" r={7 + beatPulse * 2.5} fill="#FFFFFF" stroke="#FF3B1D" strokeWidth="4" />
                  <circle cx={splineDotX} cy={splineDotY} r={8.5} fill="#FF3B1D" stroke="#FFFFFF" strokeWidth="3" />
                </svg>
                <div style={{fontSize: 22, fontWeight: 700, color: '#0F172A', letterSpacing: '-0.02em'}}>
                  Continuous velocity across every keyframe
                </div>
              </div>

              {/* Smart Stack Layer 2: 100/100 STRICT PASS Scoreboard */}
              <div
                style={{
                  position: 'absolute',
                  inset: '28px 34px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  opacity: stackEased,
                  transform: `translateY(${((1 - stackEased) * 18).toFixed(2)}px) scale(${(0.94 + stackEased * 0.06).toFixed(4)})`,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                  <span style={{fontSize: 15, fontWeight: 700, color: '#16A34A', letterSpacing: '0.02em'}}>
                    BENCHMARK GATE · STRICT
                  </span>
                  <div style={{display: 'flex', gap: 6}}>
                    <div style={{width: 7, height: 7, borderRadius: 4, background: '#CBD5E1'}} />
                    <div style={{width: 16, height: 7, borderRadius: 4, background: '#16A34A'}} />
                  </div>
                </div>
                <div style={{display: 'flex', alignItems: 'baseline', gap: 16}}>
                  <AnimatedCounter
                    from={62}
                    value={100}
                    f={f}
                    startFrame={456}
                    dur={36}
                    fontSize={86}
                    color="#0F172A"
                    style={{fontWeight: 800}}
                  />
                  <span style={{fontSize: 32, fontWeight: 700, color: '#64748B'}}>/100</span>
                  <span
                    style={{
                      marginLeft: 'auto',
                      padding: '8px 16px',
                      borderRadius: 999,
                      background: '#DCFCE7',
                      color: '#15803D',
                      fontSize: 16,
                      fontWeight: 700,
                      transform: `scale(${(1 + beatPulse * 0.05).toFixed(4)})`,
                    }}
                  >
                    STRICT PASS
                  </span>
                </div>
                <div style={{fontSize: 20, fontWeight: 600, color: '#475569', fontFamily: FONT_STACKS.precisionMono}}>
                  0.00 px optical drift · 0 dead stops
                </div>
              </div>
            </div>
          )}

          {/* Act 4 Tile A: Left 180-deg Velocity Blur Shutter Slider */}
          {tileAAlpha > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                background: '#272930',
                opacity: tileAAlpha,
                fontFamily: FONT_STACKS.uiSans,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: `${shutterFillPct.toFixed(2)}%`,
                  background: '#F8FAFC',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <div style={{fontSize: 26, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.03em'}}>180°</div>
                <div style={{fontSize: 12, fontWeight: 700, color: '#475569', letterSpacing: '0.06em'}}>
                  SHUTTER BLUR
                </div>
              </div>
            </div>
          )}

          {/* Act 5a: Dark Brand Card Lockup + Specular Sweep */}
          {brandAlpha > 0.01 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: '34px 44px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: brandAlpha,
                fontFamily: FONT_STACKS.uiSans,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <div
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    background: '#1E2028',
                    border: '1px solid #323540',
                    color: '#FF3B1D',
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    fontFamily: FONT_STACKS.precisionMono,
                    transform: `scale(${(1 + beatPulse * 0.045).toFixed(4)})`,
                  }}
                >
                  OPEN-MOGRAPH v2.0
                </div>
                <div style={{fontSize: 14, fontWeight: 600, color: '#94A3B8', fontFamily: FONT_STACKS.precisionMono}}>
                  100/100 STRICT
                </div>
              </div>

              <div>
                <EditorialHeadline
                  tokens={[
                    {text: 'Pure 2D', variant: 'grotesque', color: '#FFFFFF', wght: 800},
                    {text: 'physics', variant: 'serifItalic', color: '#FF5B3B'},
                    {text: 'for every AI.', variant: 'grotesque', color: '#FFFFFF', wght: 700},
                  ]}
                  f={f}
                  startFrame={738}
                  stagger={2}
                  dur={16}
                  fontSize={52}
                  align="left"
                  canvasWidth={672}
                />
              </div>

              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16}}>
                <span style={{fontSize: 15, fontWeight: 500, color: '#A1A1AA', whiteSpace: 'nowrap'}}>
                  After Effects splines · Pure 2D Morphs
                </span>
                <span
                  style={{
                    padding: '8px 14px',
                    borderRadius: 10,
                    background: '#1E2028',
                    border: '1px solid #2D313B',
                    color: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    fontFamily: FONT_STACKS.precisionMono,
                    whiteSpace: 'nowrap',
                  }}
                >
                  npx skills add Chrixtia/open-mograph
                </span>
              </div>

              <SpecularSweep progress={brandSweepProgress} angleDeg={22} widthPct={26} opacity={0.3} color="#FFFFFF" />
            </div>
          )}
        </MorphBox2D>

        {/* DETACH PILL: Outgoing Blue Bubble -> Morphs seamlessly into Spotlight Search Pill */}
        {detachBox.opacity > 0.01 && (
          <MorphBox2D
            box={detachBox}
            shadow={
              f < 365
                ? '0 10px 26px rgba(0,122,255,0.28)'
                : '0 16px 40px rgba(15,23,42,0.12)'
            }
            style={{overflow: 'visible'}}
          >
            {/* iMessage Blue Bubble Text + Tapback Heart (fades BEFORE bubble turns light) */}
            {bubbleMsgAlpha > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: '0 24px',
                  display: 'flex',
                  alignItems: 'center',
                  opacity: bubbleMsgAlpha,
                  fontFamily: FONT_STACKS.uiSans,
                }}
              >
                <span style={{fontSize: 22, fontWeight: 600, color: '#FFFFFF', letterSpacing: '-0.015em', whiteSpace: 'nowrap'}}>
                  Ships everywhere. Morphs live →
                </span>
                <SpeechTailRight color="#007AFF" />
                {tapbackHeart > 0.01 && (
                  <div
                    style={{
                      position: 'absolute',
                      right: -14,
                      top: -18,
                      width: 38,
                      height: 34,
                      borderRadius: 17,
                      background: '#FF3B1D',
                      border: '2.5px solid #FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transform: `scale(${tapbackHeart.toFixed(4)})`,
                      boxShadow: '0 6px 14px rgba(255,59,29,0.36)',
                    }}
                  >
                    <svg width="18" height="16" viewBox="0 0 18 16" fill="#FFFFFF">
                      <path d="M9 15C9 15 1.5 10.2 1.5 5.2C1.5 2.8 3.4 1 5.6 1C7.1 1 8.4 1.8 9 3C9.6 1.8 10.9 1 12.4 1C14.6 1 16.5 2.8 16.5 5.2C16.5 10.2 9 15 9 15Z" />
                    </svg>
                  </div>
                )}
              </div>
            )}

            {/* Spotlight Search Pill Contents (fades OUT cleanly BEFORE dock morph begins) */}
            {spotlightAlpha > 0.01 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  padding: '0 28px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  opacity: spotlightAlpha,
                }}
              >
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                  <circle cx="11.5" cy="11.5" r="8" stroke="#64748B" strokeWidth="2.8" />
                  <path d="M17.5 17.5L23.5 23.5" stroke="#64748B" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
                <CursorTypewriter
                  text="open-mograph benchmark --strict"
                  f={f}
                  startFrame={386}
                  charsPerSec={38}
                  fps={60}
                  fontSize={24}
                  fontWeight={600}
                  color="#0F172A"
                  cursorColor="#007AFF"
                  highlightWord="--strict"
                  highlightProgress={clamp01((f - 462) / 24)}
                  highlightColor="#007AFF"
                  highlightTextColor="#FFFFFF"
                />
              </div>
            )}
          </MorphBox2D>
        )}
      </Stage2D>
    </AbsoluteFill>
  );
};
