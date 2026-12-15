import {projectWorldToScreen, type CameraState3D} from './camera3d';

export type WorldRect = {
  /** Center X in Stage3D world coordinates */
  x: number;
  /** Center Y in Stage3D world coordinates */
  y: number;
  /** Center Z in Stage3D world coordinates (default 0) */
  z?: number;
  width: number;
  height: number;
};

export type ClippedEdge = 'left' | 'right' | 'top' | 'bottom';

export type ViewportVisibilityResult = {
  visible: boolean;
  clippedEdges: ClippedEdge[];
  minMarginPx: number;
  projectedBounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
};

/**
 * Deterministic layout & lyric viewport lock verifier:
 * Projects all 4 corners of any Stage3D / Layer3D bounding box through exact CSS 3D perspective
 * math and reports whether any edge crosses inside `safeMarginPx`.
 */
export const verifyViewportVisibility = (
  rect: WorldRect,
  state: CameraState3D,
  viewport: {width: number; height: number},
  safeMarginPx = 32
): ViewportVisibilityResult => {
  const z = rect.z ?? 0;
  const hw = rect.width / 2;
  const hh = rect.height / 2;
  const corners = [
    {x: rect.x - hw, y: rect.y - hh, z},
    {x: rect.x + hw, y: rect.y - hh, z},
    {x: rect.x - hw, y: rect.y + hh, z},
    {x: rect.x + hw, y: rect.y + hh, z},
  ].map((pt) => projectWorldToScreen(pt, state, viewport));

  const minX = Math.min(...corners.map((c) => c.x));
  const maxX = Math.max(...corners.map((c) => c.x));
  const minY = Math.min(...corners.map((c) => c.y));
  const maxY = Math.max(...corners.map((c) => c.y));

  const marginLeft = minX;
  const marginRight = viewport.width - maxX;
  const marginTop = minY;
  const marginBottom = viewport.height - maxY;

  const clippedEdges: ClippedEdge[] = [];
  if (marginLeft < safeMarginPx) clippedEdges.push('left');
  if (marginRight < safeMarginPx) clippedEdges.push('right');
  if (marginTop < safeMarginPx) clippedEdges.push('top');
  if (marginBottom < safeMarginPx) clippedEdges.push('bottom');

  const minMarginPx = Math.min(marginLeft, marginRight, marginTop, marginBottom);

  return {
    visible: clippedEdges.length === 0,
    clippedEdges,
    minMarginPx: Math.round(minMarginPx * 100) / 100,
    projectedBounds: {
      minX: Math.round(minX * 100) / 100,
      maxX: Math.round(maxX * 100) / 100,
      minY: Math.round(minY * 100) / 100,
      maxY: Math.round(maxY * 100) / 100,
    },
  };
};

export type SceneTimelineCheck = {
  label: string;
  frame: number;
  rect: WorldRect;
  camera: CameraState3D;
};

export type SceneTimelineReport = {
  passed: boolean;
  totalChecks: number;
  failures: Array<{
    label: string;
    frame: number;
    result: ViewportVisibilityResult;
  }>;
};

/**
 * Evaluate a list of early/mid/late scene viewport bounds and summarize failures.
 */
export const verifySceneTimeline = (
  checks: SceneTimelineCheck[],
  viewport: {width: number; height: number},
  safeMarginPx = 32
): SceneTimelineReport => {
  const failures: SceneTimelineReport['failures'] = [];
  for (const check of checks) {
    const result = verifyViewportVisibility(check.rect, check.camera, viewport, safeMarginPx);
    if (!result.visible) {
      failures.push({label: check.label, frame: check.frame, result});
    }
  }
  return {
    passed: failures.length === 0,
    totalChecks: checks.length,
    failures,
  };
};
