export type StoryboardScene = {
  id: string;
  startFrame: number;
  durationInFrames: number;
  heroSurface: string;
  interactionMechanic: string;
  lyricOrHeadline?: string;
  maxHoldFrames?: number;
  bridgeOut?: string;
};

export type StoryboardDoc = {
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
};

export type StoryboardValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

const BANNED_SLIDE_TRANSITION_RE =
  /\b(slide[- ]?(in|out|left|right|up|down|cut|transition)|carousel|push[- ]?transition|wipe[- ]?cut|hard[- ]?cut|crossfade[- ]?only)\b/i;

/**
 * Deterministic Storyboard IR validator enforcing:
 * 1) 1-of-1 Scene Uniqueness (zero repeated heroSurface or interactionMechanic)
 * 2) Anti-PowerPoint max hold <= 0.6s
 * 3) Restrained <= 4-value core palette
 * 4) Full timeline frame bounds & continuity
 * 5) Zero slide-deck / carousel transitions (continuous shared-element morphs)
 */
export const validateStoryboard = (doc: StoryboardDoc): StoryboardValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!doc || typeof doc !== 'object') {
    return {valid: false, errors: ['Storyboard must be a JSON object.'], warnings};
  }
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

  const maxHoldSec = doc.maxStaticHoldSec ?? 0.6;
  const maxAllowedHoldFrames = Math.round(maxHoldSec * (doc.fps || 60));

  if (!Array.isArray(doc.scenes) || doc.scenes.length === 0) {
    errors.push('Storyboard must declare at least 1 scene.');
    return {valid: false, errors, warnings};
  }

  const seenSurfaces = new Map<string, string>();
  const seenMechanics = new Map<string, string>();
  const sorted = [...doc.scenes].sort((a, b) => a.startFrame - b.startFrame);

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (!s.id) errors.push(`Scene at index ${i} is missing id.`);
    if (s.startFrame < 0 || s.durationInFrames <= 0) {
      errors.push(`Scene '${s.id}' has invalid frame range (${s.startFrame}, +${s.durationInFrames}).`);
    }
    if (s.startFrame + s.durationInFrames > doc.durationInFrames + 2) {
      errors.push(
        `Scene '${s.id}' ends at ${s.startFrame + s.durationInFrames} exceeding durationInFrames=${doc.durationInFrames}.`
      );
    }

    const surfKey = (s.heroSurface ?? '').trim().toLowerCase();
    if (!surfKey) {
      errors.push(`Scene '${s.id}' is missing heroSurface.`);
    } else if (seenSurfaces.has(surfKey)) {
      errors.push(
        `1-of-1 Scene Uniqueness violation: heroSurface '${s.heroSurface}' reused by '${seenSurfaces.get(surfKey)}' and '${s.id}'.`
      );
    } else {
      seenSurfaces.set(surfKey, s.id);
    }

    const mechKey = (s.interactionMechanic ?? '').trim().toLowerCase();
    if (!mechKey) {
      errors.push(`Scene '${s.id}' is missing interactionMechanic.`);
    } else if (seenMechanics.has(mechKey)) {
      errors.push(
        `1-of-1 Scene Uniqueness violation: interactionMechanic '${s.interactionMechanic}' reused by '${seenMechanics.get(mechKey)}' and '${s.id}'.`
      );
    } else {
      seenMechanics.set(mechKey, s.id);
    }

    if (s.maxHoldFrames !== undefined && s.maxHoldFrames > maxAllowedHoldFrames) {
      errors.push(
        `Anti-PowerPoint hold violation in '${s.id}': maxHoldFrames=${s.maxHoldFrames} exceeds 0.6s (${maxAllowedHoldFrames}f @ ${doc.fps}fps).`
      );
    }

    if (s.bridgeOut && BANNED_SLIDE_TRANSITION_RE.test(s.bridgeOut)) {
      errors.push(
        `Slide-deck transition violation in '${s.id}': bridgeOut '${s.bridgeOut}' uses a banned slide/carousel/hard-cut transition. Use a continuous shared-element transform morph instead.`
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

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};
