import { describe, expect, it } from 'vitest';
import {
  MIN_VIEW_SIZE,
  OVERVIEW,
  panViewport,
  zoomViewport,
  sameViewport,
} from './viewport';

describe('sky chart camera geometry', () => {
  it('keeps a mouse or pinch anchor at the same normalized location when zooming', () => {
    const anchor = { x: 0.25, y: 0.7 };
    const before = {
      x: OVERVIEW.x + anchor.x * OVERVIEW.size,
      y: OVERVIEW.y + anchor.y * OVERVIEW.size,
    };
    const zoom = zoomViewport(OVERVIEW, 2, anchor);
    expect(zoom.size).toBe(300);
    expect(zoom.x + anchor.x * zoom.size).toBeCloseTo(before.x);
    expect(zoom.y + anchor.y * zoom.size).toBeCloseTo(before.y);
  });
  it('supports free pan without leaving the chart and clamps zoom at 1–8x', () => {
    const zoom = zoomViewport(OVERVIEW, 100);
    expect(zoom.size).toBe(MIN_VIEW_SIZE);
    expect(panViewport(zoom, { x: 100, y: -100 })).toEqual({
      x: 0,
      y: 525,
      size: 75,
    });
    expect(zoomViewport(zoom, 0.001)).toEqual(OVERVIEW);
    expect(sameViewport(panViewport(OVERVIEW, { x: 1, y: 1 }), OVERVIEW)).toBe(
      true,
    );
  });
  it('keeps the map bounded at an edge anchor, even after repeated zoom out/in', () => {
    let view = zoomViewport(OVERVIEW, 4, { x: 1, y: 0 });
    expect(view).toEqual({ x: 450, y: 0, size: 150 });
    view = zoomViewport(view, 0.5, { x: 1, y: 0 });
    expect(view).toEqual({ x: 300, y: 0, size: 300 });
    expect(zoomViewport(view, NaN)).toEqual(view);
  });
});
