import { describe, it, expect } from 'vitest';
import {
  constrainPanorama,
  panoramaProjection,
  panoramaFocus,
  INITIAL_PANORAMA,
} from './panorama';
describe('observer-centered rectilinear sky', () => {
  it('centers view and projects east to right when facing north', () => {
    const p = panoramaProjection(
      { azimuth: 0, altitude: 30, fov: 60 },
      800,
      600,
    );
    expect(p.project({ azimuth: 0, altitude: 30 })).toEqual({ x: 400, y: 300 });
    expect(p.project({ azimuth: 25, altitude: 30 })!.x).toBeGreaterThan(400);
    expect(p.project({ azimuth: 335, altitude: 30 })!.x).toBeLessThan(400);
    expect(p.project({ azimuth: 0, altitude: 60 })!.y).toBeLessThan(300);
    expect(p.project({ azimuth: 180, altitude: 0 })).toBeNull();
    expect(p.project({ azimuth: 0, altitude: 0 })!.y).toBeCloseTo(p.horizon);
  });
  it('wraps azimuth and constrains altitude and vertical FOV', () => {
    expect(constrainPanorama({ azimuth: -5, altitude: 99, fov: 110 })).toEqual({
      azimuth: 355,
      altitude: 89.9,
      fov: 90,
    });
    expect(constrainPanorama({ azimuth: 365, altitude: -5, fov: 5 })).toEqual({
      azimuth: 5,
      altitude: 0,
      fov: 18,
    });
  });
  it('centers visible targets across north and refuses a below-ground focus', () => {
    expect(
      panoramaFocus([{ altitude: -20, azimuth: 15 }], INITIAL_PANORAMA),
    ).toBeNull();
    const camera = panoramaFocus(
      [
        { altitude: 40, azimuth: 355 },
        { altitude: 40, azimuth: 5 },
      ],
      INITIAL_PANORAMA,
    )!;
    expect(Math.min(camera.azimuth, 360 - camera.azimuth)).toBeLessThan(1e-6);
    const exact = panoramaFocus(
      [{ altitude: 22, azimuth: 240 }],
      INITIAL_PANORAMA,
    )!;
    expect(
      panoramaProjection(exact, 800, 600).project({
        altitude: 22,
        azimuth: 240,
      })!.x,
    ).toBeCloseTo(400);
  });
});
