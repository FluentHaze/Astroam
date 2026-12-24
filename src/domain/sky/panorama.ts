import { RAD, type Horizontal } from './projection';

export type PanoramaView = { azimuth: number; altitude: number; fov: number };
export const INITIAL_PANORAMA: PanoramaView = {
  azimuth: 0,
  altitude: 48,
  fov: 68,
};
export const MIN_FOV = 18;
export const MAX_FOV = 90;
export function constrainPanorama(view: PanoramaView): PanoramaView {
  return {
    azimuth: ((view.azimuth % 360) + 360) % 360,
    altitude: Math.min(89.9, Math.max(0, view.altitude)),
    fov: Math.min(MAX_FOV, Math.max(MIN_FOV, view.fov)),
  };
}
export function directionVector({ azimuth, altitude }: Horizontal) {
  const a = azimuth * RAD,
    h = altitude * RAD;
  return [
    Math.cos(h) * Math.sin(a),
    Math.cos(h) * Math.cos(a),
    Math.sin(h),
  ] as const;
}
/** East/north/up world; camera right is east when looking north.
 * True rectilinear perspective, focal length defined by vertical FOV. */
export function panoramaProjection(
  view: PanoramaView,
  width: number,
  height: number,
) {
  const a = view.azimuth * RAD,
    h = view.altitude * RAD;
  const forward = directionVector(view);
  const right = [Math.cos(a), -Math.sin(a), 0];
  const up = [
    -Math.sin(h) * Math.sin(a),
    -Math.sin(h) * Math.cos(a),
    Math.cos(h),
  ];
  const focal = height / (2 * Math.tan((view.fov * RAD) / 2));
  const dot = (v: readonly number[], w: readonly number[]) =>
    v[0] * w[0] + v[1] * w[1] + v[2] * w[2];
  const project = (pos: Horizontal) => {
    const v = directionVector(pos),
      z = dot(v, forward);
    if (z <= 1e-5) return null;
    return {
      x: width / 2 + (focal * dot(v, right)) / z,
      y: height / 2 - (focal * dot(v, up)) / z,
    };
  };
  return { project, focal, horizon: height / 2 + focal * Math.tan(h) };
}
export function panoramaFocus(
  positions: Horizontal[],
  fallback: PanoramaView,
): PanoramaView | null {
  const above = positions.filter((p) => p.altitude >= 0);
  if (!above.length) return null;
  const sum = above.reduce(
    (v, p) => {
      const d = directionVector(p);
      return [v[0] + d[0], v[1] + d[1], v[2] + d[2]];
    },
    [0, 0, 0],
  );
  if (Math.hypot(...sum) < 1e-8) return fallback;
  const azimuth = Math.atan2(sum[0], sum[1]) / RAD;
  const altitude = Math.atan2(sum[2], Math.hypot(sum[0], sum[1])) / RAD;
  // Generous view for groups; individual targets get a closer but still contextual view.
  return constrainPanorama({
    azimuth,
    altitude,
    fov: above.length > 1 ? 65 : 40,
  });
}
