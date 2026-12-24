import { describe, expect, it } from 'vitest';
import reference from './horizons-reference.json';
import type { BodyId } from './types';
import { positionAt } from './engine';

type Vector = number[];
const AU_KM = 149597870.7;
const ARCSEC_PER_RAD = 206264.806247;
function xyz(body: BodyId, t: number): Vector {
  const { xAu, yAu, zAu } = positionAt(body, t);
  return [xAu, yAu, zAu];
}
const subtract = (a: Vector, b: Vector) => a.map((v, i) => v - b[i]);
function metrics(actual: Vector, expected: Vector) {
  const cross = [
    actual[1] * expected[2] - actual[2] * expected[1],
    actual[2] * expected[0] - actual[0] * expected[2],
    actual[0] * expected[1] - actual[1] * expected[0],
  ];
  const dot = actual.reduce((s, v, i) => s + v * expected[i], 0);
  return {
    angleArcsec: Math.atan2(Math.hypot(...cross), dot) * ARCSEC_PER_RAD,
    errorKm: Math.hypot(...subtract(actual, expected)) * AU_KM,
    relativeError:
      Math.hypot(...subtract(actual, expected)) / Math.hypot(...expected),
  };
}
describe('independent NASA/JPL Horizons geometric vectors', () => {
  it('compares 50 target/date vectors in ICRF with no light-time correction', () => {
    expect(reference.dates).toHaveLength(5);
    expect(Object.keys(reference.reference)).toHaveLength(10);
    for (const [body, values] of Object.entries(reference.reference)) {
      expect(values.vectors).toHaveLength(5);
      reference.dates.forEach((date, i) => {
        const t = Date.parse(date);
        const actual =
          body === 'Sun'
            ? subtract(xyz('Sun', t), xyz('Earth', t))
            : xyz(body as BodyId, t);
        if (body === 'Sun') expect(xyz('Sun', t)).toEqual([0, 0, 0]);
        const result = metrics(actual, values.vectors[i]);
        expect(result.angleArcsec, `${body} ${date} angle`).toBeLessThan(30);
        expect(result.relativeError, `${body} ${date} relative`).toBeLessThan(
          0.00015,
        );
      });
    }
  });
  it('also checks meaningful lunar distance and direction relative to Earth', () => {
    reference.dates.forEach((date, i) => {
      const t = Date.parse(date);
      const actual = subtract(xyz('Moon', t), xyz('Earth', t));
      const expected = subtract(
        reference.reference.Moon.vectors[i],
        reference.reference.Earth.vectors[i],
      );
      const result = metrics(actual, expected);
      expect(result.errorKm).toBeLessThan(100);
      expect(result.angleArcsec).toBeLessThan(30);
    });
  });
});
