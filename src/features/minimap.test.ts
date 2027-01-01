import { describe, expect, it } from 'vitest';
import { zoomIdentity } from 'd3';
import { boundsOf, layoutToMini, miniToLayout, viewportInLayout } from './minimap';

describe('minimap geometry', () => {
  it('finds padded bounds and a fit scale', () => {
    expect(boundsOf([{ x: 10, y: 20 }, { x: 110, y: 70 }], 200, 140)).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 140,
      scale: 2,
      offsetX: 0,
      offsetY: 20,
    });
  });

  it('maps layout points into the minimap', () => {
    const geometry = boundsOf([{ x: 10, y: 20 }, { x: 110, y: 70 }], 200, 140);
    expect(layoutToMini({ x: 10, y: 20 }, geometry)).toEqual({ x: 0, y: 20 });
    expect(layoutToMini({ x: 110, y: 70 }, geometry)).toEqual({ x: 200, y: 120 });
    expect(miniToLayout({ x: 100, y: 70 }, geometry)).toEqual({ x: 60, y: 45 });
  });

  it('handles empty and degenerate geometry and keeps the viewport in bounds', () => {
    expect(boundsOf([], 200, 140)).toEqual({ x: 0, y: 0, width: 200, height: 140, scale: 1, offsetX: 0, offsetY: 0 });
    expect(boundsOf([{ x: 4, y: 9 }], 200, 140)).toMatchObject({ x: 4, y: 9, scale: 1 });
    const bounds = boundsOf([{ x: 100, y: 100 }], 200, 140, { x: -100, y: -50, width: 500, height: 300 });
    expect(layoutToMini({ x: -100, y: -50 }, bounds).x).toBeGreaterThanOrEqual(0);
    expect(layoutToMini({ x: 400, y: 250 }, bounds).x).toBeLessThanOrEqual(200);
  });

  it('round-trips points and accepts a zero-size stage', () => {
    const bounds = boundsOf([{ x: -4, y: 8 }, { x: 20, y: 30 }], 200, 140);
    const point = { x: 7, y: 19 };
    expect(miniToLayout(layoutToMini(point, bounds), bounds)).toEqual(point);
    expect(viewportInLayout(zoomIdentity, 0, 0)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });

  it('converts the screen viewport back to layout coordinates', () => {
    expect(viewportInLayout(zoomIdentity.translate(40, 30).scale(2), 200, 140)).toEqual({
      x: -20,
      y: -15,
      width: 100,
      height: 70,
    });
  });
});
