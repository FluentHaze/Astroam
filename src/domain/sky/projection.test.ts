import { describe, expect, it } from 'vitest';
import {
  AstroTime,
  EquatorFromVector,
  Horizon,
  Observer,
  RotateVector,
  Rotation_EQJ_EQD,
  Spherical,
  VectorFromSphere,
} from 'astronomy-engine';
import { SKY_STARS, SKY_GALAXIES, SKY_GROUPS, STAR_BY_HR } from './catalog';
import {
  DEFAULT_LOCATION,
  MAP_RADIUS,
  CENTER,
  makeHorizontal,
  project,
  validLocation,
  interpolate,
} from './projection';

describe('catalog integrity and horizontal sky projection', () => {
  it('contains genuine catalog coordinates and the seven distinct Big Dipper members', () => {
    expect(SKY_STARS).toHaveLength(1268);
    expect(new Set(SKY_STARS.map((s) => s.hr)).size).toBe(SKY_STARS.length);
    expect(
      SKY_STARS.every(
        (s) =>
          s.ra >= 0 &&
          s.ra < 360 &&
          Math.abs(s.dec) <= 90 &&
          Number.isFinite(s.mag),
      ),
    ).toBe(true);
    const dipper = SKY_GROUPS.find((g) => g.id === 'big-dipper')!;
    expect(dipper.members).toEqual([4301, 4295, 4554, 4660, 4905, 5054, 5191]);
    expect(
      SKY_GROUPS.every((g) => g.members.every((hr) => STAR_BY_HR.has(hr))),
    ).toBe(true);
    expect(STAR_BY_HR.get(4301)!.ra).toBeCloseTo(165.932, 2);
    expect(STAR_BY_HR.get(424)!.dec).toBeGreaterThan(89);
    expect(SKY_GALAXIES.map((g) => g.id)).toEqual([
      'M31',
      'M33',
      'M51',
      'M81',
      'M82',
      'M101',
      'M104',
    ]);
    expect(SKY_GALAXIES[0].ra).toBeCloseTo(10.675, 2);
    expect(SKY_GALAXIES[0].dec).toBeCloseTo(41.267, 2);
  });
  it('matches Astronomy Engine equator-of-date Horizon through the independent conversion path', () => {
    for (const location of [
      DEFAULT_LOCATION,
      { latitude: -33.8688, longitude: 151.2093 },
      { latitude: 0, longitude: 0 },
      { latitude: 89, longitude: -92 },
    ]) {
      for (const utcMs of [
        Date.UTC(2000, 0, 1, 12),
        Date.UTC(2026, 11, 24, 12),
        Date.UTC(2050, 11, 31, 12),
      ]) {
        const projectHorizontal = makeHorizontal(utcMs, location);
        const time = new AstroTime(new Date(utcMs));
        const obs = new Observer(location.latitude, location.longitude, 0);
        for (const target of [
          STAR_BY_HR.get(4301)!,
          STAR_BY_HR.get(424)!,
          SKY_GALAXIES[0],
        ]) {
          const equiv = EquatorFromVector(
            RotateVector(
              Rotation_EQJ_EQD(time),
              VectorFromSphere(new Spherical(target.dec, target.ra, 1), time),
            ),
          );
          const ref = Horizon(time, obs, equiv.ra, equiv.dec);
          const actual = projectHorizontal(target);
          expect(actual.altitude).toBeCloseTo(ref.altitude, 7);
          expect(
            Math.abs(((actual.azimuth - ref.azimuth + 540) % 360) - 180),
          ).toBeLessThan(1e-7);
        }
      }
    }
  });
  it('uses the north-up east-left orientation and distinct geometric horizon', () => {
    expect(project({ altitude: 90, azimuth: 0 }, false)).toEqual({
      x: CENTER,
      y: CENTER,
    });
    expect(project({ altitude: 0, azimuth: 0 }, false).y).toBe(
      CENTER - MAP_RADIUS,
    );
    expect(project({ altitude: 0, azimuth: 90 }, false).x).toBe(
      CENTER - MAP_RADIUS,
    );
    expect(project({ altitude: 0, azimuth: 270 }, false).x).toBe(
      CENTER + MAP_RADIUS,
    );
    expect(project({ altitude: 0, azimuth: 0 }, true).y).toBe(
      CENTER - MAP_RADIUS / 2,
    );
    expect(validLocation(-90, 180)).toBe(true);
    expect(validLocation(90.01, 0)).toBe(false);
    expect(validLocation(0, NaN)).toBe(false);
  });
  it('great-circle lines cross right ascension zero via a short arc', () => {
    const points = interpolate({ ra: 350, dec: 0 }, { ra: 10, dec: 0 });
    expect(points[8].ra % 360).toBeCloseTo(0, 7);
    expect(points[8].dec).toBeCloseTo(0, 7);
  });
});
