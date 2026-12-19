export * from './director';
import {motionErrors, type MotionPlan} from './director';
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
};

export type StoryboardReference = {
  id: string;
  kind?: string;
  title?: string;
  source?: string;
  path?: string;
  url?: string;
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
  references?: StoryboardReference[];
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

// Slide-deck/carousel moves stay banned (morph-first is the norm), but the
// grammar's punctuation vocabulary — hard-cut, glitch, flash, whip — is no
// longer banned by regex; it is governed by the effectHits budget below.
const SLIDE_DECK_RE =
  /\b(slide[- ]?(in|out|left|right|up|down|cut|transition)|carousel|push[- ]?transition|wipe[- ]?cut)\b/i;
const EFFECT_PUNCTUATION_RE = /\b(hard[- ]?cut|glitch|flash|whip)\b/i;
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Declared hero state: what makes a repeated hero a new state, not a repeat. */
const stateSignature = (s: StoryboardScene): string =>
  JSON.stringify([
    s.semanticMap ?? null,
    s.stagingMode ?? null,
    s.revealLevel ?? null,
    s.camera?.subject ?? null,
    s.accentColor ?? null,
  ]);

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
export const validateStoryboard = (doc: StoryboardDoc): StoryboardValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!doc || typeof doc !== 'object') {
    return {valid: false, errors: ['Storyboard must be a JSON object.'], warnings};
  }
  if (doc.motion !== undefined) errors.push(...motionErrors(doc.motion, doc.durationInFrames));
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

  if (!Array.isArray(doc.scenes) || doc.scenes.length === 0) {
    errors.push('Storyboard must declare at least 1 scene.');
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

    // Hero / mechanic uniqueness (mandate 5, relaxed for declared states).
    const surfKey = (s.heroSurface ?? '').trim().toLowerCase();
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
    if (!(s.interactionMechanic ?? '').trim()) {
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
    const phraseText =
      s.lyricOrHeadline && countWords(s.lyricOrHeadline) > 0 &&
      (s.revealLevel === undefined || s.revealLevel === 'word')
        ? s.lyricOrHeadline
        : undefined;
    const readingSec = phraseText ? readingTimeSec(phraseText) : 0;
    if (phraseText && sceneDurSec < readingSec - 1e-6) {
      errors.push(
        `Reading-time violation in '${s.id}': lyric "${phraseText}" (${countWords(phraseText)} words) needs a ${readingSec.toFixed(2)}s hold (words/3.5, floor 0.8s) but the scene is ${sceneDurSec.toFixed(2)}s.`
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

    if (s.bridgeOut && SLIDE_DECK_RE.test(s.bridgeOut)) {
      errors.push(
        `Slide-deck transition violation in '${s.id}': bridgeOut '${s.bridgeOut}' uses a banned slide/carousel transition. Use a continuous shared-element transform morph, or budgeted cut punctuation (hard-cut/glitch/flash, exceptions.effectHits).`
      );
    } else if (i < sorted.length - 1 && (!s.bridgeOut || !s.bridgeOut.trim())) {
      warnings.push(
        `Scene '${s.id}' omits bridgeOut; declare an explicit shared-element morph transform into '${sorted[i + 1].id}'.`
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

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};
export * from './presets';
