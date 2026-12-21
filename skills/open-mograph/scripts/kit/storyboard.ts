export * from './director';
import type {SfxCueType} from './sfx';
import {motionErrors, soundPlanErrors, type MotionPlan} from './director';
import {HOUSE_EASE_NAMES, isHouseEaseName, type HouseEaseName} from './math';

export type StagingMode = 'fullBleed' | 'void';
export type RevealLevel = 'word' | 'char' | 'letter' | 'keypress' | 'swap';
export type CameraMoveType =
  | 'static'
  | 'push-in'
  | 'pull-out'
  | 'pan'
  | 'follow'
  | 'whip'
  | 'orbit'
  | 'locked-zoom';
export type MotionBudget = 'continuous' | 'burst-hold';
export type Register = 'clean-ui' | 'expressive-pop';

export const STAGING_MODES: readonly StagingMode[] = ['fullBleed', 'void'];
export const REVEAL_LEVELS: readonly RevealLevel[] = ['word', 'char', 'letter', 'keypress', 'swap'];
export const CAMERA_MOVE_TYPES: readonly CameraMoveType[] = [
  'static',
  'push-in',
  'pull-out',
  'pan',
  'follow',
  'whip',
  'orbit',
  'locked-zoom',
];
export const MOTION_BUDGETS: readonly MotionBudget[] = ['continuous', 'burst-hold'];
export const REGISTERS: readonly Register[] = ['clean-ui', 'expressive-pop'];

/** Declared-exception budgets (reference grammar): punctuation, not the norm. */
export const STORYBOARD_BUDGETS = {
  /** Hard-cut / glitch / flash / whip effect-hits per piece. */
  maxEffectHits: 2,
  /** Dead-air system holds as a fraction of runtime. */
  maxDeadAirRatio: 0.2,
  /** Reading-time hold: words / 3.5s, floor 0.8s. */
  readingWordsPerSec: 3.5,
  minReadingHoldSec: 0.8,
  /** Brief-lock fps default (final render) when the brief omits fps. */
  defaultFps: 60,
} as const;

export type StoryboardWordCue = {
  word: string;
  /** Scene-relative seconds (0 = scene start), so cues validate within the scene. */
  startSec: number;
  endSec: number;
};

export type StoryboardAudioCue = {
  type: string;
  /** Absolute frame the cue anchors to (peak/attack/end per SFX type). */
  anchorFrame?: number;
  timeSec?: number;
  gainDb?: number;
  seed?: number;
};

export type StoryboardExceptions = {
  /** Declared effect-hits (hard-cut/glitch/flash/whip) in this scene. */
  effectHits?: number;
  /** Declared dead-air hold seconds in this scene. */
  deadAirSec?: number;
  /** Intentional static ending (last scene only). */
  staticEnding?: boolean;
  /** Declared static-hold budget for this scene, seconds. */
  holdBudget?: number;
};

export type StoryboardScene = {
  id: string;
  startFrame: number;
  durationInFrames: number;
  heroSurface: string;
  interactionMechanic: string;
  lyricOrHeadline?: string;
  /** Absolute frames [first fully legible, first obscured or exiting). */
  readableFrames?: [number, number];
  maxHoldFrames?: number;
  bridgeOut?: string;
  // --- v2 optional blocks (backward-compatible; old boards omit them) ---
  stagingMode?: StagingMode;
  /** Lyric fragment -> app/mechanic it is staged as. Also declares hero state. */
  semanticMap?: Record<string, string>;
  revealLevel?: RevealLevel;
  camera?: {
    subject: string;
    zoomRange?: [number, number];
    moveType?: CameraMoveType;
  };
  /** Named house motion token (see HOUSE_MOTION_TOKENS in math.ts). */
  easing?: HouseEaseName;
  fx?: string[];
  audioCues?: StoryboardAudioCue[];
  /** Reference ids cited from the top-level `references` registry. */
  refs?: string[];
  accentColor?: string;
  exceptions?: StoryboardExceptions;
  wordCues?: StoryboardWordCue[];
};

export type StoryboardBrief = {
  /** "1080x1080", "1:1", or explicit dimensions; must match the doc canvas. */
  canvas?: string | {width: number; height: number};
  /** Explicit fps lock; defaults to 60 (final) when omitted. */
  fps?: number;
  durationSec?: number;
  loopBeats?: number;
  motionBudget?: MotionBudget;
  register?: Register;
  /** Maximum effects budget from the request. The edit may always be quieter. */
  sfx?: MotionPlan['sound'];
  excludeSfx?: SfxCueType[];
};

/** The artist's decisions. Palette tokens and cue timings live on the board only once. */
export type CreativeDirection = {
  prompt: string;
  visual: string;
  sound: string;
  /** Primary bundled family, or null for a deliberate type-free treatment. */
  typography: {family: string; weight: number; style?: 'normal' | 'italic'; trackingEm?: number} | null;
};

export type StoryboardReference = {
  id: string;
  kind?: string;
  title?: string;
  source?: string;
  path?: string;
  url?: string;
};

/** Production-team roles. Exactly these eight, once each, when declared. */
export const PRODUCTION_ROLES = [
  'producer',
  'director',
  'storyboard-artist',
  'motion-designer',
  '3d-artist',
  'sound-designer',
  'editor',
  'qa',
] as const;
export type ProductionRole = (typeof PRODUCTION_ROLES)[number];

/** Production gates, in the only legal approval order. */
export const PRODUCTION_GATE_IDS = ['gate-1-stills', 'gate-2-draft', 'final-qa'] as const;
export type ProductionGateId = (typeof PRODUCTION_GATE_IDS)[number];
export type ProductionGateStatus = 'pending' | 'approved' | 'changes-requested';
export const PRODUCTION_GATE_STATUSES: readonly ProductionGateStatus[] = [
  'pending',
  'approved',
  'changes-requested',
];

export const PRODUCTION_AUDIO_MODES = [
  'silent',
  'music',
  'music+sfx',
  'sfx-only',
  'voice+music',
] as const;
export type ProductionAudioMode = (typeof PRODUCTION_AUDIO_MODES)[number];

/**
 * Optional production-team contract. Boards without it validate exactly as
 * before. When present it is strict: a named team, one assignment per scene,
 * gates approved in order with evidence, and relative deliverable paths.
 */
export type StoryboardProduction = {
  version: 1;
  objective: string;
  audience: string;
  message: string;
  team: Array<{role: ProductionRole; owner?: string; note?: string}>;
  assignments: Array<{
    sceneId: string;
    lead: ProductionRole;
    support?: ProductionRole[];
  }>;
  gates: Array<{
    id: ProductionGateId;
    status: ProductionGateStatus;
    /** Required when status is approved: stills, draft, or QA report path/note. */
    evidence?: string;
    approvedBy?: ProductionRole;
    note?: string;
  }>;
  deliverables: Array<{path: string; kind?: string}>;
  audio: {
    mode: ProductionAudioMode;
    musicPath?: string;
    cuesPath?: string;
    loudnessLufs?: number;
    truePeakDbtp?: number;
  };
};

export type StoryboardDoc = {
  motion?: MotionPlan;
  title: string;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  styleId: string;
  maxStaticHoldSec?: number;
  palette: {
    core: string[];
    accent: string;
  };
  scenes: StoryboardScene[];
  // --- v2 optional top-level blocks ---
  brief?: StoryboardBrief;
  direction?: CreativeDirection;
  references?: StoryboardReference[];
  production?: StoryboardProduction;
};

export type StoryboardValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

export const countWords = (text: string): number =>
  text
    .trim()
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Reading-time hold for on-screen text: words/3.5s, floor 0.8s. */
export const readingTimeSec = (text: string): number =>
  Math.max(
    STORYBOARD_BUDGETS.minReadingHoldSec,
    countWords(text) / STORYBOARD_BUDGETS.readingWordsPerSec
  );

/** Full-scene dwell is a fallback for older boards. Fail closed on bad ranges. */
export const readableFrameCount = (scene: {
  startFrame?: number;
  durationInFrames?: number;
  readableFrames?: number[];
}): number => {
  const {startFrame = 0, durationInFrames = 0, readableFrames: range} = scene;
  if (range === undefined) return durationInFrames;
  if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isInteger)) return 0;
  const [first, end] = range;
  if (first < startFrame || end > startFrame + durationInFrames || first >= end) return 0;
  return end - first;
};

// Effect punctuation is governed separately by the effectHits budget.
const SLIDE_DECK_RE =
  /\b(slide[- ]?(in|out|left|right|up|down|cut|transition)|carousel|push[- ]?transition|wipe[- ]?cut)\b/i;
const EFFECT_PUNCTUATION_RE = /\b(hard[- ]?cut|glitch|flash|whip)\b/i;
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function colorDigits(hex: string) {
  return hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1);
}

// WCAG relative luminance for opaque sRGB. A token check cannot see video
// backgrounds, transparency or the size of the delivered text.
function luminance(hex: string) {
  const digits = colorDigits(hex);
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(digits.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function validateDirection(doc: StoryboardDoc, errors: string[], warnings: string[]) {
  const d = doc.direction;
  if (!isRecord(d)) {
    errors.push('Provide direction with the refined prompt, visual choices, typography and sound plan.');
    return;
  }
  for (const field of ['prompt', 'visual', 'sound'] as const) {
    if (typeof d[field] !== 'string' || !d[field].trim()) errors.push('Missing direction.' + field);
  }
  const t = d.typography;
  if (t === null && Array.isArray(doc.motion?.keys) && doc.motion.keys.some(key => key?.label)) {
    errors.push('Remove motion labels or select direction.typography for this copy.');
  }
  if (t !== null && (!isRecord(t) || typeof t.family !== 'string' || !t.family.trim() ||
      !Number.isFinite(t.weight) || t.weight < 1 || t.weight > 1000 ||
      (t.trackingEm !== undefined && !Number.isFinite(t.trackingEm)) ||
      (t.style !== undefined && !['normal', 'italic'].includes(t.style)))) {
    errors.push('direction.typography needs a font family and weight (1–1000), or null for no type.');
  }
  const core = doc.palette?.core;
  if (!Array.isArray(core) || core.length < 2) return; // Reported by the palette checks.
  if (![...core, doc.palette.accent].every(c => typeof c === 'string' && HEX_COLOR_RE.test(c))) {
    errors.push('Directed palettes use opaque #RGB or #RRGGBB colors.');
  } else if (t) {
    const ratio = contrastRatio(core[0], core[1]);
    if (ratio < 4.5) warnings.push('Ink/background contrast ' + ratio.toFixed(2) +
      ':1 is below 4.5:1 for normal text. Check the real reading frame or change the text backing.');
  }
}

// Compare only projects the caller supplies. Two overlapping decisions
// warrant a second look, never a failed validation or an automatic restyle.
function repeatedChoices(board: StoryboardDoc, previous: StoryboardDoc) {
  function choices(doc: StoryboardDoc) {
    const colors = [...doc.palette.core, doc.palette.accent];
    const sound = doc.motion?.sound === 'off' ? [] : (doc.motion?.keys.slice(1)
      .map(k => k.sound).filter(s => s !== 'silent') ?? []);
    return {
      typeface: doc.direction?.typography?.family.trim().toLowerCase(),
      palette: colors.every(c => HEX_COLOR_RE.test(c)) ? colors.map(colorDigits).join('/').toLowerCase() : '',
      action: doc.scenes.map(s => s.interactionMechanic.trim().toLowerCase()).join('/'),
      sound: sound.join('/'),
    };
  }
  const current = choices(board), prior = choices(previous);
  return (Object.keys(current) as (keyof typeof current)[]).filter(k => current[k] && current[k] === prior[k]);
}

/** Declared hero state: what makes a repeated hero a new state, not a repeat. */
const stateSignature = (s: StoryboardScene): string =>
  JSON.stringify([
    s.semanticMap ?? null,
    s.stagingMode ?? null,
    s.revealLevel ?? null,
    s.camera?.subject ?? null,
    s.accentColor ?? null,
  ]);

const isRelativeDeliverablePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  !value.startsWith('/') &&
  !value.startsWith('\\') &&
  !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) &&
  !value.split(/[\\/]/).includes('..');

/** Strict checks for the optional production block; absent block = no-op. */
const validateProduction = (doc: StoryboardDoc, errors: string[]): void => {
  const prod = doc.production;
  if (prod === undefined) return;
  if (!isRecord(prod)) {
    errors.push('production must be an object.');
    return;
  }
  if (prod.version !== 1) {
    errors.push(`production.version must be 1 (got ${JSON.stringify(prod.version)}).`);
  }
  for (const field of ['objective', 'audience', 'message'] as const) {
    if (typeof prod[field] !== 'string' || !prod[field].trim()) {
      errors.push(`production.${field} must be a non-empty string.`);
    }
  }

  // Team: exactly the eight roles, once each.
  if (!Array.isArray(prod.team)) {
    errors.push('production.team must be an array with exactly the 8 production roles.');
  } else {
    const roles = prod.team.map((member) => (isRecord(member) ? member.role : undefined));
    for (const role of roles) {
      if (!PRODUCTION_ROLES.includes(role as ProductionRole)) {
        errors.push(
          `production.team has unknown role '${String(role)}'. Expected: ${PRODUCTION_ROLES.join(', ')}.`
        );
      }
    }
    for (const role of PRODUCTION_ROLES) {
      const count = roles.filter((r) => r === role).length;
      if (count !== 1) {
        errors.push(`production.team must include role '${role}' exactly once (got ${count}).`);
      }
    }
    if (prod.team.length !== PRODUCTION_ROLES.length) {
      errors.push(
        `production.team must have exactly ${PRODUCTION_ROLES.length} members (got ${prod.team.length}).`
      );
    }
  }

  // Assignments: every scene exactly once, lead not repeated in support.
  const sceneIds = Array.isArray(doc.scenes)
    ? doc.scenes.map((scene) => scene?.id).filter((id): id is string => typeof id === 'string')
    : [];
  if (!Array.isArray(prod.assignments)) {
    errors.push('production.assignments must be an array covering every scene exactly once.');
  } else {
    const assigned = new Map<string, number>();
    for (const assignment of prod.assignments) {
      if (!isRecord(assignment) || typeof assignment.sceneId !== 'string' || !assignment.sceneId) {
        errors.push('Every production.assignments entry must declare a sceneId.');
        continue;
      }
      assigned.set(assignment.sceneId, (assigned.get(assignment.sceneId) ?? 0) + 1);
      if (!sceneIds.includes(assignment.sceneId)) {
        errors.push(`production.assignments cites unknown scene '${assignment.sceneId}'.`);
      }
      if (!PRODUCTION_ROLES.includes(assignment.lead as ProductionRole)) {
        errors.push(
          `production.assignments for '${assignment.sceneId}' has unknown lead role '${String(assignment.lead)}'.`
        );
      }
      const support = assignment.support ?? [];
      if (!Array.isArray(support)) {
        errors.push(`production.assignments support for '${assignment.sceneId}' must be an array of roles.`);
      } else {
        for (const role of support) {
          if (!PRODUCTION_ROLES.includes(role as ProductionRole)) {
            errors.push(
              `production.assignments for '${assignment.sceneId}' has unknown support role '${String(role)}'.`
            );
          }
        }
        if (new Set(support).size !== support.length) {
          errors.push(`production.assignments support for '${assignment.sceneId}' repeats a role.`);
        }
        if (support.includes(assignment.lead as ProductionRole)) {
          errors.push(
            `production.assignments lead '${String(assignment.lead)}' for '${assignment.sceneId}' must not also appear in support.`
          );
        }
      }
    }
    for (const sceneId of sceneIds) {
      const count = assigned.get(sceneId) ?? 0;
      if (count !== 1) {
        errors.push(
          `production.assignments must cover scene '${sceneId}' exactly once (got ${count}).`
        );
      }
    }
  }

  // Gates: exact ids in order; approval is a prefix and needs evidence.
  if (!Array.isArray(prod.gates)) {
    errors.push(`production.gates must list ${PRODUCTION_GATE_IDS.join(', ')} in order.`);
  } else {
    const ids = prod.gates.map((gate) => (isRecord(gate) ? gate.id : undefined));
    if (JSON.stringify(ids) !== JSON.stringify([...PRODUCTION_GATE_IDS])) {
      errors.push(
        `production.gates must be exactly ${PRODUCTION_GATE_IDS.join(', ')} in order (got ${ids.map(String).join(', ') || 'none'}).`
      );
    }
    let seenUnapproved = false;
    for (const gate of prod.gates) {
      if (!isRecord(gate)) continue;
      if (!PRODUCTION_GATE_STATUSES.includes(gate.status as ProductionGateStatus)) {
        errors.push(
          `production gate '${String(gate.id)}' has invalid status '${String(gate.status)}'. Expected: ${PRODUCTION_GATE_STATUSES.join(', ')}.`
        );
        continue;
      }
      if (gate.approvedBy !== undefined && !PRODUCTION_ROLES.includes(gate.approvedBy as ProductionRole)) {
        errors.push(`production gate '${String(gate.id)}' has unknown approvedBy role '${String(gate.approvedBy)}'.`);
      }
      if (gate.status === 'approved') {
        if (seenUnapproved) {
          errors.push(
            `production gate '${String(gate.id)}' is approved out of order: earlier gates must be approved first.`
          );
        }
        if (typeof gate.evidence !== 'string' || !gate.evidence.trim()) {
          errors.push(`production gate '${String(gate.id)}' is approved but declares no evidence.`);
        }
      } else {
        seenUnapproved = true;
      }
    }
  }

  // Deliverables: relative paths, at least one MP4 master.
  if (!Array.isArray(prod.deliverables) || prod.deliverables.length === 0) {
    errors.push('production.deliverables must declare at least one deliverable, including an .mp4 master.');
  } else {
    let hasMp4 = false;
    for (const deliverable of prod.deliverables) {
      const deliverablePath = isRecord(deliverable) ? deliverable.path : undefined;
      if (!isRelativeDeliverablePath(deliverablePath)) {
        errors.push(
          `production.deliverables path '${String(deliverablePath)}' must be a relative path inside the project (no absolute paths, URLs, or '..').`
        );
      } else if (/\.mp4$/i.test(deliverablePath.trim())) {
        hasMp4 = true;
      }
    }
    if (!hasMp4) {
      errors.push('production.deliverables must include at least one .mp4 deliverable.');
    }
  }

  // Audio plan: mode enum; silent boards may not carry cues or music.
  if (!isRecord(prod.audio)) {
    errors.push(`production.audio must be an object with a mode (${PRODUCTION_AUDIO_MODES.join(', ')}).`);
  } else {
    if (!PRODUCTION_AUDIO_MODES.includes(prod.audio.mode as ProductionAudioMode)) {
      errors.push(
        `Invalid production.audio.mode='${String(prod.audio.mode)}'. Expected one of: ${PRODUCTION_AUDIO_MODES.join(', ')}.`
      );
    }
    for (const field of ['musicPath', 'cuesPath'] as const) {
      const value = prod.audio[field];
      if (value !== undefined && !isRelativeDeliverablePath(value)) {
        errors.push(`production.audio.${field} must be a relative path inside the project.`);
      }
    }
    if (prod.audio.mode === 'silent') {
      const sceneCues = Array.isArray(doc.scenes)
        ? doc.scenes.some((scene) => Array.isArray(scene?.audioCues) && scene.audioCues.length > 0)
        : false;
      if (sceneCues || prod.audio.musicPath || prod.audio.cuesPath) {
        errors.push(
          'production.audio.mode is silent but the storyboard declares audio cues or music/cue paths; remove them or choose a non-silent mode.'
        );
      }
    }
  }
};

/**
 * Deterministic Storyboard IR validator (v2). Enforces:
 * 1) Hero uniqueness, relaxed: a repeated hero is legal when its declared
 *    state differs (semanticMap/staging/reveal/camera subject/accent);
 *    undeclared repeats and exact repeats still fail.
 * 2) Hold cap (default 0.6s), relaxed by declared exceptions
 *    (holdBudget/deadAirSec/staticEnding) and by reading-time for lyric text.
 * 3) Restrained <= 4-value core palette; full timeline frame bounds.
 * 4) No slide-deck/carousel transitions. Hard-cut/glitch/flash/whip are
 *    budgeted punctuation: total effectHits <= 2, deadAir <= 20% runtime.
 * 5) v2 enums, brief lock, reference-id existence, easing-token validity,
 *    wordCue ordering within the scene, reading-time dwell for lyric text.
 * All v2 blocks are optional; pre-v2 storyboards validate as before.
 */
export const validateStoryboard = (
  doc: StoryboardDoc,
  options: {requireDirection?: boolean; compareWith?: StoryboardDoc} = {},
): StoryboardValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!doc || typeof doc !== 'object') {
    return {valid: false, errors: ['Storyboard must be a JSON object.'], warnings};
  }
  if (doc.motion !== undefined) errors.push(...motionErrors(doc.motion, doc.durationInFrames));
  if (doc.direction !== undefined || options.requireDirection) validateDirection(doc, errors, warnings);
  errors.push(...soundPlanErrors(doc));
  if (!doc.title || typeof doc.title !== 'string') {
    errors.push('Missing required string field: title.');
  }
  if (![24, 30, 60].includes(doc.fps)) {
    errors.push(`Invalid fps=${doc.fps}. Expected 24, 30, or 60.`);
  }
  if (!doc.durationInFrames || doc.durationInFrames < 30) {
    errors.push('durationInFrames must be >= 30.');
  }
  if (!doc.palette || !Array.isArray(doc.palette.core)) {
    errors.push('Missing palette.core color array.');
  } else {
    if (doc.palette.core.length < 2 || doc.palette.core.length > 4) {
      errors.push(
        `Palette restraint violation: palette.core must have 2..4 colors (got ${doc.palette.core.length}).`
      );
    }
    if (!doc.palette.accent) {
      errors.push('Missing palette.accent single signal color.');
    }
  }

  const fps = doc.fps || STORYBOARD_BUDGETS.defaultFps;
  const runtimeSec = (doc.durationInFrames || 0) / fps;
  const maxHoldSec = doc.maxStaticHoldSec ?? 0.6;

  // --- Brief lock ---
  if (doc.brief !== undefined) {
    const brief = doc.brief;
    if (!isRecord(brief)) {
      errors.push('brief must be an object.');
    } else {
      if (brief.fps === undefined) {
        warnings.push(
          `brief omits fps; assuming the ${STORYBOARD_BUDGETS.defaultFps}fps final default — lock fps explicitly in the brief.`
        );
      } else if (![24, 30, 60].includes(brief.fps)) {
        errors.push(`Invalid brief.fps=${brief.fps}. Expected 24, 30, or 60.`);
      } else if (brief.fps !== doc.fps) {
        errors.push(
          `Brief-lock violation: brief.fps=${brief.fps} does not match storyboard fps=${doc.fps}.`
        );
      }
      if (brief.durationSec !== undefined) {
        if (!(brief.durationSec > 0)) {
          errors.push('brief.durationSec must be > 0.');
        } else if (Math.abs(brief.durationSec - runtimeSec) > 0.51) {
          errors.push(
            `Brief-lock violation: brief.durationSec=${brief.durationSec} does not match runtime ${runtimeSec.toFixed(2)}s (${doc.durationInFrames}f @ ${fps}fps).`
          );
        }
      }
      if (brief.loopBeats !== undefined && !(brief.loopBeats > 0)) {
        errors.push('brief.loopBeats must be > 0.');
      }
      if (brief.motionBudget !== undefined && !MOTION_BUDGETS.includes(brief.motionBudget)) {
        errors.push(
          `Invalid brief.motionBudget='${brief.motionBudget}'. Expected one of: ${MOTION_BUDGETS.join(', ')}.`
        );
      }
      if (brief.register !== undefined && !REGISTERS.includes(brief.register)) {
        errors.push(
          `Invalid brief.register='${brief.register}'. Expected one of: ${REGISTERS.join(', ')}.`
        );
      }
      if (brief.canvas !== undefined) {
        const dims =
          typeof brief.canvas === 'string'
            ? /^(\d+)x(\d+)$/.exec(brief.canvas.trim())
            : null;
        const ratio =
          typeof brief.canvas === 'string'
            ? /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(brief.canvas.trim())
            : null;
        if (isRecord(brief.canvas)) {
          if (brief.canvas.width !== doc.width || brief.canvas.height !== doc.height) {
            errors.push(
              `Brief-lock violation: brief.canvas=${brief.canvas.width}x${brief.canvas.height} does not match storyboard canvas ${doc.width}x${doc.height}.`
            );
          }
        } else if (dims) {
          if (Number(dims[1]) !== doc.width || Number(dims[2]) !== doc.height) {
            errors.push(
              `Brief-lock violation: brief.canvas='${brief.canvas}' does not match storyboard canvas ${doc.width}x${doc.height}.`
            );
          }
        } else if (ratio) {
          const briefRatio = Number(ratio[1]) / Number(ratio[2]);
          if (Math.abs(briefRatio - doc.width / doc.height) > 0.01) {
            errors.push(
              `Brief-lock violation: brief.canvas='${brief.canvas}' ratio does not match storyboard canvas ${doc.width}x${doc.height}.`
            );
          }
        } else {
          errors.push(
            `Invalid brief.canvas='${String(brief.canvas)}'. Expected "1080x1080", "1:1", or {width, height}.`
          );
        }
      }
    }
  }

  // --- Reference registry ---
  const referenceIds = new Set<string>();
  if (doc.references !== undefined) {
    if (!Array.isArray(doc.references)) {
      errors.push('references must be an array of {id, ...} registry entries.');
    } else {
      for (const ref of doc.references) {
        if (!ref || typeof ref.id !== 'string' || !ref.id.trim()) {
          errors.push('Every references[] entry must declare a non-empty string id.');
        } else if (referenceIds.has(ref.id)) {
          errors.push(`Duplicate reference id '${ref.id}' in references registry.`);
        } else {
          referenceIds.add(ref.id);
        }
      }
    }
  }

  validateProduction(doc, errors);

  if (!Array.isArray(doc.scenes) || doc.scenes.length === 0) {
    errors.push('Storyboard must declare at least 1 scene.');
    return {valid: false, errors, warnings};
  }
  if (!doc.scenes.every(isRecord)) {
    errors.push('Each storyboard scene must be an object.');
    return {valid: false, errors, warnings};
  }

  const seenIds = new Set<string>();
  const seenSurfaces = new Map<string, StoryboardScene[]>();
  const sorted = [...doc.scenes].sort((a, b) => a.startFrame - b.startFrame);
  let totalEffectHits = 0;
  let totalDeadAirSec = 0;

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const isLast = i === sorted.length - 1;
    if (!s.id) errors.push(`Scene at index ${i} is missing id.`);
    else if (seenIds.has(s.id)) errors.push(`Duplicate scene id '${s.id}'.`);
    else seenIds.add(s.id);

    if (s.startFrame < 0 || s.durationInFrames <= 0) {
      errors.push(`Scene '${s.id}' has invalid frame range (${s.startFrame}, +${s.durationInFrames}).`);
    }
    if (s.startFrame + s.durationInFrames > doc.durationInFrames + 2) {
      errors.push(
        `Scene '${s.id}' ends at ${s.startFrame + s.durationInFrames} exceeding durationInFrames=${doc.durationInFrames}.`
      );
    }
    const sceneDurSec = Math.max(0, s.durationInFrames) / fps;
    const dwellSec = readableFrameCount(s) / fps;
    if (s.readableFrames !== undefined && !dwellSec) {
      errors.push(`Scene '${s.id}' needs readableFrames [first, end) within its frame range.`);
    }

    // Hero / mechanic uniqueness (mandate 5, relaxed for declared states).
    const surfKey = typeof s.heroSurface === 'string' ? s.heroSurface.trim().toLowerCase() : '';
    if (!surfKey) {
      errors.push(`Scene '${s.id}' is missing heroSurface.`);
    } else {
      const prior = seenSurfaces.get(surfKey) ?? [];
      const exactRepeat = prior.find((p) => stateSignature(p) === stateSignature(s));
      if (exactRepeat) {
        errors.push(
          `1-of-1 Scene Uniqueness violation: heroSurface '${s.heroSurface}' reused by '${exactRepeat.id}' and '${s.id}' with no declared state change (semanticMap/stagingMode/revealLevel/camera.subject/accentColor). Repeating a hero is legal only in a new declared state/mechanic.`
        );
      } else if (prior.length > 0) {
        warnings.push(
          `Scene '${s.id}' repeats heroSurface '${s.heroSurface}' in a new declared state (mandate-5 reprise, legal).`
        );
      }
      seenSurfaces.set(surfKey, [...prior, s]);
    }

    // A mechanic may recur on a different hero or in a new declared state;
    // the identical hero+state repeat is caught by the hero check above.
    if (typeof s.interactionMechanic !== 'string' || !s.interactionMechanic.trim()) {
      errors.push(`Scene '${s.id}' is missing interactionMechanic.`);
    }

    // --- v2 enum / shape checks ---
    if (s.stagingMode !== undefined && !STAGING_MODES.includes(s.stagingMode)) {
      errors.push(
        `Invalid stagingMode='${s.stagingMode}' in '${s.id}'. Expected one of: ${STAGING_MODES.join(', ')}.`
      );
    }
    if (s.revealLevel !== undefined && !REVEAL_LEVELS.includes(s.revealLevel)) {
      errors.push(
        `Invalid revealLevel='${s.revealLevel}' in '${s.id}'. Expected one of: ${REVEAL_LEVELS.join(', ')}.`
      );
    }
    if (s.easing !== undefined && !isHouseEaseName(s.easing)) {
      errors.push(
        `Unknown easing token '${s.easing}' in '${s.id}'. Expected a house token: ${HOUSE_EASE_NAMES.join(', ')}.`
      );
    }
    if (s.semanticMap !== undefined) {
      if (!isRecord(s.semanticMap) || Object.keys(s.semanticMap).length === 0) {
        errors.push(`semanticMap in '${s.id}' must be a non-empty object (lyric fragment -> app/mechanic).`);
      } else if (Object.entries(s.semanticMap).some(([k, v]) => !k.trim() || typeof v !== 'string' || !v.trim())) {
        errors.push(`semanticMap in '${s.id}' must map non-empty fragments to non-empty app/mechanic strings.`);
      }
    }
    if (s.camera !== undefined) {
      if (!isRecord(s.camera) || typeof s.camera.subject !== 'string' || !s.camera.subject.trim()) {
        errors.push(`camera in '${s.id}' must declare a non-empty subject.`);
      } else {
        if (s.camera.moveType !== undefined && !CAMERA_MOVE_TYPES.includes(s.camera.moveType)) {
          errors.push(
            `Invalid camera.moveType='${s.camera.moveType}' in '${s.id}'. Expected one of: ${CAMERA_MOVE_TYPES.join(', ')}.`
          );
        }
        if (s.camera.zoomRange !== undefined) {
          const z = s.camera.zoomRange;
          if (
            !Array.isArray(z) ||
            z.length !== 2 ||
            !(z[0] > 0) ||
            !(z[1] > 0) ||
            z[0] > z[1]
          ) {
            errors.push(
              `camera.zoomRange in '${s.id}' must be [min, max] with 0 < min <= max (got ${JSON.stringify(z)}).`
            );
          }
        }
      }
    }
    if (s.accentColor !== undefined && !HEX_COLOR_RE.test(s.accentColor)) {
      errors.push(`accentColor in '${s.id}' must be a hex color (#RGB or #RRGGBB), got '${s.accentColor}'.`);
    }
    if (s.fx !== undefined && (!Array.isArray(s.fx) || s.fx.some((f) => typeof f !== 'string' || !f.trim()))) {
      errors.push(`fx in '${s.id}' must be an array of non-empty strings.`);
    }
    if (s.refs !== undefined) {
      if (!Array.isArray(s.refs) || s.refs.some((r) => typeof r !== 'string' || !r.trim())) {
        errors.push(`refs in '${s.id}' must be an array of reference id strings.`);
      } else {
        for (const refId of s.refs) {
          if (!referenceIds.has(refId)) {
            errors.push(
              `Unknown reference id '${refId}' cited by scene '${s.id}': declare it in the top-level references registry.`
            );
          }
        }
      }
    }
    if (s.audioCues !== undefined) {
      if (!Array.isArray(s.audioCues)) {
        errors.push(`audioCues in '${s.id}' must be an array.`);
      } else {
        for (const cue of s.audioCues) {
          if (!cue || typeof cue.type !== 'string' || !cue.type.trim()) {
            errors.push(`audioCues in '${s.id}' must each declare a non-empty type.`);
          } else if (
            cue.anchorFrame !== undefined &&
            (cue.anchorFrame < s.startFrame || cue.anchorFrame > s.startFrame + s.durationInFrames)
          ) {
            errors.push(
              `audioCue '${cue.type}' in '${s.id}' anchors at frame ${cue.anchorFrame}, outside the scene (${s.startFrame}..${s.startFrame + s.durationInFrames}).`
            );
          } else if (cue.timeSec !== undefined && !(cue.timeSec >= 0)) {
            errors.push(`audioCue '${cue.type}' in '${s.id}' has invalid timeSec=${cue.timeSec}.`);
          }
        }
      }
    }
    if (s.wordCues !== undefined) {
      if (!Array.isArray(s.wordCues)) {
        errors.push(`wordCues in '${s.id}' must be an array of {word, startSec, endSec}.`);
      } else {
        let prevStart = -Infinity;
        for (const cue of s.wordCues) {
          if (!cue || typeof cue.word !== 'string' || !cue.word.trim()) {
            errors.push(`wordCues in '${s.id}' must each declare a non-empty word.`);
            continue;
          }
          if (!(cue.startSec >= 0) || !(cue.endSec > cue.startSec)) {
            errors.push(
              `wordCue '${cue.word}' in '${s.id}' has invalid range ${cue.startSec}..${cue.endSec}s (need 0 <= startSec < endSec).`
            );
          } else if (cue.endSec > sceneDurSec + 1e-6) {
            errors.push(
              `wordCue '${cue.word}' in '${s.id}' ends at ${cue.endSec}s, outside the scene (${sceneDurSec.toFixed(2)}s). wordCue times are scene-relative.`
            );
          }
          if (cue.startSec < prevStart) {
            errors.push(
              `wordCues in '${s.id}' must be ordered by startSec ('${cue.word}' at ${cue.startSec}s follows ${prevStart}s).`
            );
          }
          prevStart = Math.max(prevStart, cue.startSec);
        }
      }
    }

    // --- Exceptions + budgets ---
    const ex = s.exceptions ?? {};
    if (s.exceptions !== undefined && !isRecord(s.exceptions)) {
      errors.push(`exceptions in '${s.id}' must be an object.`);
    }
    if (ex.effectHits !== undefined && (!Number.isInteger(ex.effectHits) || ex.effectHits < 0)) {
      errors.push(`exceptions.effectHits in '${s.id}' must be a non-negative integer.`);
    }
    if (ex.deadAirSec !== undefined && !(ex.deadAirSec >= 0)) {
      errors.push(`exceptions.deadAirSec in '${s.id}' must be >= 0.`);
    } else if (ex.deadAirSec !== undefined && ex.deadAirSec > sceneDurSec + 1e-6) {
      errors.push(
        `exceptions.deadAirSec=${ex.deadAirSec} in '${s.id}' exceeds the scene duration ${sceneDurSec.toFixed(2)}s.`
      );
    }
    if (ex.holdBudget !== undefined && !(ex.holdBudget > 0)) {
      errors.push(`exceptions.holdBudget in '${s.id}' must be > 0 seconds.`);
    }
    if (ex.staticEnding && !isLast) {
      errors.push(
        `exceptions.staticEnding in '${s.id}' is only legal on the last scene ('${sorted[sorted.length - 1].id}').`
      );
    }

    // Effect punctuation in bridgeOut/fx counts against the budget; a
    // declared effectHits count is authoritative, otherwise count 1 implicit.
    const punctuationDeclared =
      (s.bridgeOut !== undefined && EFFECT_PUNCTUATION_RE.test(s.bridgeOut)) ||
      (Array.isArray(s.fx) && s.fx.some((f) => typeof f === 'string' && EFFECT_PUNCTUATION_RE.test(f)));
    if (ex.effectHits !== undefined) {
      totalEffectHits += Math.max(0, ex.effectHits);
    } else if (punctuationDeclared) {
      totalEffectHits += 1;
      warnings.push(
        `Scene '${s.id}' uses effect punctuation (hard-cut/glitch/flash/whip) without declaring exceptions.effectHits; counted as 1 of the ${STORYBOARD_BUDGETS.maxEffectHits}-hit budget.`
      );
    }
    totalDeadAirSec += Math.max(0, ex.deadAirSec ?? 0);

    // --- Reading time + hold cap ---
    // Phrase-level text (revealLevel word or undeclared) must dwell long
    // enough to read; char/keypress/swap reveals are timed micro-events.
    if (s.lyricOrHeadline !== undefined && typeof s.lyricOrHeadline !== 'string') {
      errors.push(`Scene '${s.id}' needs a text lyricOrHeadline.`);
    }
    const phraseText =
      typeof s.lyricOrHeadline === 'string' && countWords(s.lyricOrHeadline) > 0 &&
      (s.revealLevel === undefined || s.revealLevel === 'word')
        ? s.lyricOrHeadline
        : undefined;
    const readingSec = phraseText ? readingTimeSec(phraseText) : 0;
    if (phraseText && dwellSec < readingSec - 1e-6) {
      errors.push(
        `Reading-time violation in '${s.id}': "${phraseText}" (${countWords(phraseText)} words) needs ${readingSec.toFixed(2)}s (words/3.5, floor 0.8s). Declared dwell is ${dwellSec.toFixed(2)}s.`
      );
    }
    if (phraseText && ex.holdBudget !== undefined && ex.holdBudget < readingSec - 1e-6) {
      errors.push(
        `Reading-time violation in '${s.id}': exceptions.holdBudget=${ex.holdBudget}s is below the ${readingSec.toFixed(2)}s reading hold for "${phraseText}".`
      );
    }

    const holdCapSec = Math.max(
      maxHoldSec,
      readingSec,
      ex.holdBudget ?? 0,
      ex.deadAirSec ?? 0,
      ex.staticEnding && isLast ? sceneDurSec : 0
    );
    const maxAllowedHoldFrames = Math.round(holdCapSec * fps);
    if (s.maxHoldFrames !== undefined && s.maxHoldFrames > maxAllowedHoldFrames) {
      errors.push(
        `Anti-PowerPoint hold violation in '${s.id}': maxHoldFrames=${s.maxHoldFrames} exceeds ${Number(holdCapSec.toFixed(2))}s (${maxAllowedHoldFrames}f @ ${fps}fps). Declare exceptions.holdBudget/deadAirSec/staticEnding or shorten the hold.`
      );
    }

    if (s.bridgeOut !== undefined && typeof s.bridgeOut !== 'string') {
      errors.push(`Scene '${s.id}' needs a text bridgeOut.`);
    } else if (s.bridgeOut && SLIDE_DECK_RE.test(s.bridgeOut)) {
      errors.push(
        `Slide-deck transition violation in '${s.id}': bridgeOut '${s.bridgeOut}' uses a banned slide/carousel transition. Motivate the change with a shared subject, a moving boundary, or a budgeted cut.`
      );
    } else if (i < sorted.length - 1 && (!s.bridgeOut || !s.bridgeOut.trim())) {
      warnings.push(
        `Scene '${s.id}' omits bridgeOut. Describe how the eye reaches '${sorted[i + 1].id}'.`
      );
    }

    if (i > 0) {
      const prev = sorted[i - 1];
      const prevEnd = prev.startFrame + prev.durationInFrames;
      if (s.startFrame > prevEnd) {
        warnings.push(`Timeline gap between '${prev.id}' (ends ${prevEnd}) and '${s.id}' (starts ${s.startFrame}).`);
      }
    }
  }

  if (totalEffectHits > STORYBOARD_BUDGETS.maxEffectHits) {
    errors.push(
      `Effect-hit budget violation: ${totalEffectHits} declared/implicit effect-hits exceed the budget of ${STORYBOARD_BUDGETS.maxEffectHits} per piece.`
    );
  }
  const deadAirBudgetSec = STORYBOARD_BUDGETS.maxDeadAirRatio * runtimeSec;
  if (totalDeadAirSec > deadAirBudgetSec + 1e-6) {
    errors.push(
      `Dead-air budget violation: ${totalDeadAirSec.toFixed(2)}s of declared deadAirSec exceeds 20% of runtime (${deadAirBudgetSec.toFixed(2)}s of ${runtimeSec.toFixed(2)}s).`
    );
  }

  if (!errors.length && options.compareWith !== undefined) {
    if (!validateStoryboard(options.compareWith).valid) {
      warnings.push('Previous storyboard is invalid. Skipping design comparison.');
    } else {
      const same = repeatedChoices(doc, options.compareWith);
      if (same.length > 1) warnings.push('Repeated choices from the previous board (' + same.join(', ') +
        '). Confirm intentional continuity or revisit the open choices.');
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};
export * from './presets';
