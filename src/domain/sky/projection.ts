import {
  AstroTime,
  Observer,
  Rotation_EQJ_HOR,
  RotateVector,
  Vector,
  HorizonFromVector,
} from 'astronomy-engine';
import type { Coordinates } from './catalog';

export type Location = { latitude: number; longitude: number };
export type Horizontal = { altitude: number; azimuth: number };
export const DEFAULT_LOCATION: Location = { latitude: 30.59, longitude: 114.3 };
export const RAD = Math.PI / 180;
export const CENTER = 300;
export const MAP_RADIUS = 263;

export function validLocation(latitude: number, longitude: number) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

/** EQJ fixed J2000 positions, true horizontal orientation at the supplied UTC instant.
 * Zero refraction: geometric horizon, not visibility prediction. */
export function makeHorizontal(utcMs: number, location: Location) {
  if (!validLocation(location.latitude, location.longitude))
    throw new RangeError('Invalid observer');
  const t = new AstroTime(new Date(utcMs));
  const rotation = Rotation_EQJ_HOR(
    t,
    new Observer(location.latitude, location.longitude, 0),
  );
  return ({ ra, dec }: Coordinates): Horizontal => {
    const cos = Math.cos(dec * RAD);
    const vector = new Vector(
      cos * Math.cos(ra * RAD),
      cos * Math.sin(ra * RAD),
      Math.sin(dec * RAD),
      t,
    );
    const horizontal = HorizonFromVector(RotateVector(rotation, vector), '');
    return { altitude: horizontal.lat, azimuth: horizontal.lon };
  };
}

/** Azimuthal equidistant chart viewed upward: north up, east left.
 * In whole-sky mode the horizon is half-radius; the outer half is below horizon. */
export function project(horizontal: Horizontal, wholeSky: boolean) {
  const { altitude, azimuth } = horizontal;
  const radius = ((90 - altitude) / (wholeSky ? 180 : 90)) * MAP_RADIUS;
  return {
    x: CENTER - radius * Math.sin(azimuth * RAD),
    y: CENTER - radius * Math.cos(azimuth * RAD),
  };
}

/** Great-circle interpolation keeps segments near the horizon in the correct hemisphere. */
export function interpolate(
  a: Coordinates,
  b: Coordinates,
  steps = 16,
): Coordinates[] {
  const xyz = ({ ra, dec }: Coordinates) => [
    Math.cos(dec * RAD) * Math.cos(ra * RAD),
    Math.cos(dec * RAD) * Math.sin(ra * RAD),
    Math.sin(dec * RAD),
  ];
  const p = xyz(a),
    q = xyz(b);
  const theta = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        p.reduce((s, v, i) => s + v * q[i], 0),
      ),
    ),
  );
  if (theta < 1e-8) return [a, b];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps,
      w1 = Math.sin((1 - t) * theta) / Math.sin(theta),
      w2 = Math.sin(t * theta) / Math.sin(theta);
    const [x, y, z] = p.map((v, j) => v * w1 + q[j] * w2);
    return {
      ra: (Math.atan2(y, x) / RAD + 360) % 360,
      dec: Math.atan2(z, Math.hypot(x, y)) / RAD,
    };
  });
}
