import { describe, expect, it } from 'vitest';
import { SKY_STARS } from './catalog';
import { starAppearance, starColor } from './starAppearance';

describe('catalog-driven visual star appearance', () => {
  it('retains real magnitude and color fields with no synthetic stars', () => {
    expect(SKY_STARS).toHaveLength(5080);
    expect(SKY_STARS.filter((s) => s.bv !== null).length).toBeGreaterThan(4000);
    expect(SKY_STARS.every((s) => s.mag <= 6 || s.id.startsWith('HR '))).toBe(
      true,
    );
  });
  it('uses neutral for unavailable color and cooler hues for lower B-V', () => {
    expect(starColor(null)).toBe('#dce4f2');
    expect(starColor(-0.2)).toBe('#aecbff');
    expect(starColor(1.7)).toBe('#f6b78f');
    expect(starAppearance(0, 0.4).radius).toBeGreaterThan(
      starAppearance(6, 0.4).radius,
    );
    expect(starAppearance(0, 0.4).opacity).toBeGreaterThan(
      starAppearance(6, 0.4).opacity,
    );
  });
});
