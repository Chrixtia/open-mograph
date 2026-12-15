import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT_STACKS, SpecularSweep, clamp01} from '@open-mograph';

export type MeshBackdropProps = {
  frame: number;
  opacity?: number;
};

/**
 * 2D sunlit warm apricot / ivory / coral wallpaper mesh rendered BEHIND <Stage3D>.
 * Never put backdropFilter inside CSS 3D preserve-3d.
 */
export const SunlitMeshBackdrop: React.FC<MeshBackdropProps> = ({
  frame,
  opacity = 1,
}) => {
  const driftX = Math.sin(frame * 0.018) * 6;
  const driftY = Math.cos(frame * 0.015) * 5;
  const x1 = (24 + driftX).toFixed(2);
  const y1 = (26 + driftY).toFixed(2);
  const x2 = (78 - driftX * 0.8).toFixed(2);
  const y2 = (72 - driftY * 0.9).toFixed(2);
  const x3 = (52 + Math.sin(frame * 0.012) * 8).toFixed(2);
  const y3 = (88 + Math.cos(frame * 0.014) * 4).toFixed(2);

  return (
    <AbsoluteFill
      style={{
        opacity,
        overflow: 'hidden',
        background: `
          radial-gradient(ellipse 68% 64% at ${x1}% ${y1}%, rgba(255, 138, 76, 0.42) 0%, transparent 66%),
          radial-gradient(ellipse 62% 58% at ${x2}% ${y2}%, rgba(251, 113, 133, 0.36) 0%, transparent 68%),
          radial-gradient(ellipse 74% 55% at ${x3}% ${y3}%, rgba(253, 186, 116, 0.46) 0%, transparent 70%),
          linear-gradient(140deg, #FFF7EE 0%, #FFE8D9 46%, #FCE3EC 100%)
        `,
        pointerEvents: 'none',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '-15%',
          background:
            'linear-gradient(125deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.12) 32%, transparent 56%)',
          transform: `translateX(${(driftX * 3).toFixed(1)}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * 2D OLED Obsidian + warm vermilion/amber rim light wallpaper mesh rendered BEHIND <Stage3D>.
 */
export const ObsidianMeshBackdrop: React.FC<MeshBackdropProps> = ({
  frame,
  opacity = 1,
}) => {
  const driftX = Math.sin(frame * 0.022) * 7;
  const driftY = Math.cos(frame * 0.019) * 5;
  const x1 = (26 + driftX).toFixed(2);
  const y1 = (24 + driftY).toFixed(2);
  const x2 = (76 - driftX * 0.85).toFixed(2);
  const y2 = (78 - driftY * 0.8).toFixed(2);

  return (
    <AbsoluteFill
      style={{
        opacity,
        overflow: 'hidden',
        background: `
          radial-gradient(ellipse 60% 56% at ${x1}% ${y1}%, rgba(255, 59, 29, 0.24) 0%, transparent 64%),
          radial-gradient(ellipse 58% 54% at ${x2}% ${y2}%, rgba(245, 158, 11, 0.16) 0%, transparent 66%),
          linear-gradient(145deg, #070709 0%, #0D0D11 55%, #131116 100%)
        `,
        pointerEvents: 'none',
      }}
    />
  );
};

export type IosStatusBarProps = {
  mode?: 'light' | 'dark';
  width?: number;
  timeText?: string;
  opacity?: number;
};

/**
 * Authentic iOS 18 Status Bar (9:41 tabular clock, 4-bar cellular, Wi-Fi arcs, battery).
 */
export const IosStatusBar: React.FC<IosStatusBarProps> = ({
  mode = 'light',
  width = 880,
  timeText = '9:41',
  opacity = 1,
}) => {
  const ink = mode === 'dark' ? '#FFFFFF' : '#111114';
  const mutedBorder = mode === 'dark' ? 'rgba(255,255,255,0.45)' : 'rgba(17,17,20,0.42)';

  return (
    <div
      style={{
        width,
        height: 36,
        padding: '0 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontFamily: FONT_STACKS.uiSans,
        color: ink,
        opacity,
      }}
    >
      <span
        style={{
          fontSize: 18,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {timeText}
      </span>

      <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
        {/* 4 Cellular Bars */}
        <svg width="20" height="14" viewBox="0 0 20 14" fill="none">
          <rect x="1" y="9" width="3" height="4" rx="1" fill={ink} />
          <rect x="6" y="6.5" width="3" height="6.5" rx="1" fill={ink} />
          <rect x="11" y="3.5" width="3" height="9.5" rx="1" fill={ink} />
          <rect x="16" y="1" width="3" height="12" rx="1" fill={ink} />
        </svg>

        {/* Wi-Fi Arcs */}
        <svg width="18" height="14" viewBox="0 0 18 14" fill="none">
          <path
            d="M1.5 4.8C5.8 1.2 12.2 1.2 16.5 4.8"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M4.2 7.8C7 5.5 11 5.5 13.8 7.8"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="9" cy="11.2" r="1.6" fill={ink} />
        </svg>

        {/* Battery */}
        <div style={{display: 'flex', alignItems: 'center', gap: 1.5}}>
          <div
            style={{
              width: 28,
              height: 14,
              borderRadius: 4,
              border: `1.5px solid ${mutedBorder}`,
              padding: 1.8,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '86%',
                height: '100%',
                borderRadius: 2,
                backgroundColor: ink,
              }}
            />
          </div>
          <div
            style={{
              width: 2,
              height: 5.5,
              borderRadius: '0 2px 2px 0',
              backgroundColor: mutedBorder,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export type DynamicIslandPillProps = {
  width: number;
  height: number;
  radius?: number;
  frame?: number;
  contentOpacity?: number;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  barHeights?: number[];
};

/**
 * Elastic iOS Dynamic Island capsule shared cleanly across Frame 0, Act 1 expansion,
 * and Frame 899 infinite-loop collapse.
 */
export const DynamicIslandPill: React.FC<DynamicIslandPillProps> = ({
  width,
  height,
  radius = 999,
  frame = 0,
  contentOpacity = 0,
  title = 'OPEN MOGRAPH',
  subtitle = '60 FPS · C¹ SPLINES',
  accentColor = '#FF3B1D',
  barHeights,
}) => {
  const cOp = clamp01(contentOpacity);
  const seedDotOpacity = clamp01(1 - cOp * 1.4);
  const bars =
    barHeights ??
    [0.52, 0.92, 0.68, 1.0, 0.58].map((base, idx) => {
      const wave = 0.45 + 0.55 * Math.abs(Math.sin(frame * 0.24 + idx * 1.15));
      return Math.round(clamp01(base * wave) * 28 + 8);
    });

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        borderRadius: Math.min(radius, height / 2),
        background: 'linear-gradient(160deg, #16161B 0%, #070709 62%, #0C0C10 100%)',
        border: '1px solid rgba(255,255,255,0.16)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.2), 0 10px 26px rgba(0,0,0,0.28), 0 28px 60px rgba(0,0,0,0.2)',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: `0 ${Math.round(clamp01((width - 210) / 140) * 14 + 14)}px`,
      }}
    >
      {/* Idle / Loop Seed Hardware Lens + Center Beacon */}
      {seedDotOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 18px',
            opacity: seedDotOpacity,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              backgroundColor: accentColor,
              boxShadow: `0 0 14px ${accentColor}`,
            }}
          />
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: '50%',
              background:
                'radial-gradient(circle at 38% 35%, #3B82F6 0%, #1E1B4B 48%, #050507 100%)',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          />
        </div>
      )}

      {/* Expanded Live Activity Content */}
      {cOp > 0.01 && (
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            opacity: cOp,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: `linear-gradient(145deg, ${accentColor} 0%, #EA580C 100%)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 16px rgba(255,59,29,0.38)',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  border: '3px solid #FFFFFF',
                }}
              />
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 3}}>
              <span
                style={{
                  fontFamily: FONT_STACKS.uiSans,
                  fontSize: 18,
                  fontWeight: 720,
                  color: '#FFFFFF',
                  letterSpacing: '-0.02em',
                  whiteSpace: 'nowrap',
                }}
              >
                {title}
              </span>
              <span
                style={{
                  fontFamily: FONT_STACKS.precisionMono,
                  fontSize: 12,
                  fontWeight: 500,
                  color: '#A1A1AA',
                  letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                }}
              >
                {subtitle}
              </span>
            </div>
          </div>

          <div style={{display: 'flex', alignItems: 'center', gap: 4, height: 34}}>
            {bars.map((bh, i) => (
              <div
                key={i}
                style={{
                  width: 4,
                  height: bh,
                  borderRadius: 999,
                  backgroundColor: i % 2 === 0 ? accentColor : '#FF8A65',
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export type GlassSurface25DProps = {
  width?: number;
  height?: number;
  radius?: number;
  mode?: 'light' | 'dark';
  sweepProgress?: number;
  padding?: string | number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
};

/**
 * Tactile Apple HIG translucent glass card (CPU-safe zero backdropFilter for preserve-3d).
 * Uses multi-tier contact/ambient depth shadows, 1px top-left specular bevel, and optional SpecularSweep.
 */
export const GlassSurface25D: React.FC<GlassSurface25DProps> = ({
  width,
  height,
  radius = 30,
  mode = 'light',
  sweepProgress = -1,
  padding = 0,
  style,
  children,
}) => {
  const isLight = mode === 'light';
  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        padding,
        borderRadius: radius,
        background: isLight
          ? 'linear-gradient(145deg, rgba(255,255,255,0.92) 0%, rgba(246,246,250,0.84) 100%)'
          : 'linear-gradient(145deg, rgba(38,38,44,0.94) 0%, rgba(20,20,24,0.90) 100%)',
        border: isLight
          ? '1.5px solid rgba(255,255,255,0.92)'
          : '1.5px solid rgba(255,255,255,0.16)',
        boxShadow: isLight
          ? 'inset 0 1.5px 0 rgba(255,255,255,0.95), 0 8px 22px rgba(24,18,14,0.08), 0 26px 56px rgba(24,18,14,0.14)'
          : 'inset 0 1.5px 0 rgba(255,255,255,0.22), 0 10px 26px rgba(0,0,0,0.34), 0 32px 68px rgba(0,0,0,0.48)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
      {sweepProgress >= 0 && sweepProgress <= 1 && (
        <SpecularSweep
          progress={sweepProgress}
          angleDeg={24}
          widthPct={32}
          opacity={isLight ? 0.45 : 0.22}
        />
      )}
    </div>
  );
};

export type IosSpeechTailProps = {
  side: 'left' | 'right';
  color: string;
};

/**
 * Authentic curved iOS iMessage bottom tail SVG.
 */
export const IosSpeechTail: React.FC<IosSpeechTailProps> = ({side, color}) => {
  const isLeft = side === 'left';
  return (
    <svg
      width="18"
      height="16"
      viewBox="0 0 18 16"
      fill="none"
      style={{
        position: 'absolute',
        bottom: 0,
        left: isLeft ? -7 : undefined,
        right: isLeft ? undefined : -7,
        transform: isLeft ? undefined : 'scaleX(-1)',
        pointerEvents: 'none',
      }}
    >
      <path d="M18 0C14 7 11 12 0 15.5C9 16 14.5 14.5 18 9.5V0Z" fill={color} />
    </svg>
  );
};

export type IosAppTileSpec = {
  name: string;
  bg: string;
  glyph: React.ReactNode;
};

/**
 * 16 crisp iOS squircle icon designs for defocused shallow-DOF Home Grid depth planes.
 */
export const IOS_APP_ICONS: IosAppTileSpec[] = [
  {
    name: 'Photos',
    bg: 'linear-gradient(180deg, #FFFFFF 0%, #F4F4F6 100%)',
    glyph: (
      <svg width="52" height="52" viewBox="0 0 52 52">
        <ellipse cx="26" cy="14" rx="5.5" ry="9" fill="#FF9500" />
        <ellipse cx="38" cy="26" rx="9" ry="5.5" fill="#FF2D55" />
        <ellipse cx="26" cy="38" rx="5.5" ry="9" fill="#007AFF" />
        <ellipse cx="14" cy="26" rx="9" ry="5.5" fill="#34C759" />
      </svg>
    ),
  },
  {
    name: 'Calendar',
    bg: '#FFFFFF',
    glyph: (
      <div style={{textAlign: 'center', fontFamily: FONT_STACKS.uiSans, lineHeight: 1}}>
        <div style={{fontSize: 11, fontWeight: 800, color: '#FF3B30'}}>TUE</div>
        <div style={{fontSize: 28, fontWeight: 700, color: '#111114'}}>15</div>
      </div>
    ),
  },
  {
    name: 'Messages',
    bg: 'linear-gradient(180deg, #5CE074 0%, #24B944 100%)',
    glyph: (
      <svg width="42" height="42" viewBox="0 0 42 42">
        <path
          d="M21 8C12.7 8 6 13.6 6 20.5C6 24.4 8.2 27.9 11.6 30.2L9.5 35.5L15.7 32.3C17.4 32.8 19.2 33 21 33C29.3 33 36 27.4 36 20.5C36 13.6 29.3 8 21 8Z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  {
    name: 'Music',
    bg: 'linear-gradient(180deg, #FB5C74 0%, #FA233B 100%)',
    glyph: (
      <svg width="38" height="38" viewBox="0 0 38 38">
        <path d="M15 26V10L30 7V23" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <circle cx="11.5" cy="27" r="4.5" fill="#FFFFFF" />
        <circle cx="26.5" cy="24" r="4.5" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    name: 'Weather',
    bg: 'linear-gradient(180deg, #4BA3F7 0%, #1E64D8 100%)',
    glyph: (
      <svg width="46" height="46" viewBox="0 0 46 46">
        <circle cx="18" cy="18" r="7.5" fill="#FFD60A" />
        <rect x="13" y="21" width="22" height="12" rx="6" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    name: 'Maps',
    bg: 'linear-gradient(135deg, #A7F3D0 0%, #60A5FA 100%)',
    glyph: (
      <svg width="42" height="42" viewBox="0 0 42 42">
        <circle cx="21" cy="21" r="10" fill="#007AFF" stroke="#FFFFFF" strokeWidth="3.5" />
      </svg>
    ),
  },
  {
    name: 'Notes',
    bg: '#FFFFFF',
    glyph: (
      <div style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
        <div style={{height: 20, backgroundColor: '#FFD60A'}} />
        <div style={{flex: 1, borderTop: '2px dashed rgba(0,0,0,0.12)', margin: '10px 10px 0'}} />
      </div>
    ),
  },
  {
    name: 'Settings',
    bg: 'linear-gradient(180deg, #9CA3AF 0%, #6B7280 100%)',
    glyph: (
      <svg width="40" height="40" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="11" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="4 3" fill="none" />
        <circle cx="20" cy="20" r="4.5" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    name: 'Camera',
    bg: 'linear-gradient(180deg, #E5E7EB 0%, #9CA3AF 100%)',
    glyph: (
      <svg width="40" height="40" viewBox="0 0 40 40">
        <rect x="7" y="12" width="26" height="18" rx="4" fill="#1F2937" />
        <circle cx="20" cy="21" r="5.5" fill="#9CA3AF" />
      </svg>
    ),
  },
  {
    name: 'Clock',
    bg: '#111114',
    glyph: (
      <svg width="46" height="46" viewBox="0 0 46 46">
        <circle cx="23" cy="23" r="17" fill="#FFFFFF" />
        <path d="M23 12V23L30 27" stroke="#111114" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    name: 'Safari',
    bg: '#FFFFFF',
    glyph: (
      <svg width="44" height="44" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="16" fill="#0A84FF" />
        <polygon points="29,15 20,20 15,29 24,24" fill="#FF3B30" />
      </svg>
    ),
  },
  {
    name: 'Mail',
    bg: 'linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)',
    glyph: (
      <svg width="40" height="40" viewBox="0 0 40 40">
        <rect x="8" y="12" width="24" height="16" rx="3" fill="#FFFFFF" />
        <path d="M8 14L20 22L32 14" stroke="#0284C7" strokeWidth="2.5" fill="none" />
      </svg>
    ),
  },
  {
    name: 'Files',
    bg: '#FFFFFF',
    glyph: (
      <svg width="42" height="42" viewBox="0 0 42 42">
        <path d="M8 13H17L20 16H34V30H8V13Z" fill="#007AFF" />
      </svg>
    ),
  },
  {
    name: 'Shortcuts',
    bg: '#1C1C22',
    glyph: (
      <svg width="38" height="38" viewBox="0 0 38 38">
        <polygon points="19,6 32,14 19,22 6,14" fill="#FB7185" />
        <polygon points="19,16 32,24 19,32 6,24" fill="#38BDF8" />
      </svg>
    ),
  },
  {
    name: 'Reminders',
    bg: '#FFFFFF',
    glyph: (
      <div style={{display: 'flex', flexDirection: 'column', gap: 7, width: '64%'}}>
        {['#007AFF', '#FF3B30', '#FF9500'].map((c, idx) => (
          <div key={idx} style={{display: 'flex', alignItems: 'center', gap: 6}}>
            <div style={{width: 8, height: 8, borderRadius: '50%', backgroundColor: c}} />
            <div style={{height: 3, flex: 1, borderRadius: 2, backgroundColor: '#D1D5DB'}} />
          </div>
        ))}
      </div>
    ),
  },
  {
    name: 'Studio',
    bg: 'linear-gradient(145deg, #FF3B1D 0%, #EA580C 100%)',
    glyph: (
      <div
        style={{
          width: 24,
          height: 24,
          borderRadius: '50%',
          border: '4px solid #FFFFFF',
        }}
      />
    ),
  },
];
