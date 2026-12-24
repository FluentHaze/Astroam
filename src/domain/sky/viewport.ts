export type SkyViewport = { x: number; y: number; size: number };
export type Point = { x: number; y: number };

export const OVERVIEW: SkyViewport = { x: 0, y: 0, size: 600 };
export const MIN_VIEW_SIZE = 75;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function clampViewport(viewport: SkyViewport): SkyViewport {
  const size = clamp(viewport.size, MIN_VIEW_SIZE, OVERVIEW.size);
  if (size === OVERVIEW.size) return OVERVIEW;
  return {
    size,
    x: clamp(viewport.x, 0, OVERVIEW.size - size),
    y: clamp(viewport.y, 0, OVERVIEW.size - size),
  };
}

/** Zoom an azimuthal chart without changing its geocentric projection.
 * Anchor is the normalized point in the square displayed viewport. */
export function zoomViewport(
  view: SkyViewport,
  factor: number,
  anchor: Point = { x: 0.5, y: 0.5 },
): SkyViewport {
  if (!Number.isFinite(factor) || factor <= 0) return view;
  const size = clamp(view.size / factor, MIN_VIEW_SIZE, OVERVIEW.size);
  return clampViewport({
    size,
    x: view.x + (view.size - size) * clamp(anchor.x, 0, 1),
    y: view.y + (view.size - size) * clamp(anchor.y, 0, 1),
  });
}

/** Drag delta is normalized to the displayed square; content follows pointer. */
export function panViewport(view: SkyViewport, delta: Point): SkyViewport {
  return clampViewport({
    size: view.size,
    x: view.x - delta.x * view.size,
    y: view.y - delta.y * view.size,
  });
}

export function sameViewport(a: SkyViewport, b: SkyViewport) {
  return (
    Math.abs(a.size - b.size) < 0.001 &&
    Math.abs(a.x - b.x) < 0.001 &&
    Math.abs(a.y - b.y) < 0.001
  );
}

export const viewBoxFor = ({ x, y, size }: SkyViewport) =>
  `${x} ${y} ${size} ${size}`;
