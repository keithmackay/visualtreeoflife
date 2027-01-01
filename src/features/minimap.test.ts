import { describe, expect, it } from 'vitest';
import { zoomIdentity } from 'd3';
import { boundsOf, layoutToMini, viewportInLayout } from './minimap';

describe('minimap geometry', () => {
  it('finds padded bounds and a fit scale', () => {
    expect(boundsOf([{ x: 10, y: 20 }, { x: 110, y: 70 }], 200, 140)).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 140,
      scale: 2,
    });
  });

  it('maps layout points into the minimap', () => {
    const geometry = boundsOf([{ x: 10, y: 20 }, { x: 110, y: 70 }], 200, 140);
    expect(layoutToMini({ x: 10, y: 20 }, geometry)).toEqual({ x: 0, y: 0 });
    expect(layoutToMini({ x: 110, y: 70 }, geometry)).toEqual({ x: 200, y: 100 });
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
