import { describe, expect, it } from 'vitest';
import reference from './erfa-reference.json';
import { SKY_GALAXIES, SKY_STARS } from './catalog';
import { makeHorizontal, RAD } from './projection';

describe('independent ERFA fixed catalog direction to horizon', () => {
  it('compares 80 samples across 4 dates, 4 sites and 5 targets', () => {
    expect(reference.records).toHaveLength(80);
    for (const r of reference.records) {
      const target = [...SKY_STARS, ...SKY_GALAXIES].find(
        (t) => t.id === r.id,
      )!;
      const actual = makeHorizontal(Date.parse(r.date), r)(target);
      const toVector = (altitude: number, azimuth: number) => {
        const a = altitude * RAD,
          b = azimuth * RAD;
        return [
          Math.cos(a) * Math.sin(b),
          Math.cos(a) * Math.cos(b),
          Math.sin(a),
        ];
      };
      const x = toVector(actual.altitude, actual.azimuth),
        y = toVector(r.altitude, r.azimuth);
      const cross = [
        x[1] * y[2] - x[2] * y[1],
        x[2] * y[0] - x[0] * y[2],
        x[0] * y[1] - x[1] * y[0],
      ];
      const angle =
        (Math.atan2(
          Math.hypot(...cross),
          x.reduce((s, v, i) => s + v * y[i], 0),
        ) /
          RAD) *
        3600;
      expect(angle, `${r.id} ${r.date} ${r.latitude}`).toBeLessThan(1);
    }
  });
});
