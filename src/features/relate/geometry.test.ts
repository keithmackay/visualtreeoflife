import { linkHorizontal } from 'd3';
import { describe, expect, it } from 'vitest';
import { bounds, edgesOf, linkPath, routeLengths, routePath, travelDuration } from './geometry';

const p = (x: number, y: number) => ({ x, y });

describe('linkPath', () => {
  it('is the same curve the tree draws its links with, from parent to child', () => {
    const treeLink = linkHorizontal<{ source: [number, number]; target: [number, number] }, [number, number]>();
    expect(linkPath(p(0, 0), p(230, 52))).toBe(treeLink({ source: [0, 0], target: [230, 52] }));
  });

  it('traces the same curve backwards when travelling from child to parent', () => {
    expect(linkPath(p(230, 52), p(0, 0))).toBe('M230,52C115,52,115,0,0,0');
  });
});

describe('routePath', () => {
  it('joins the links into one unbroken path so a dash can run along all of it', () => {
    const d = routePath([p(460, 26), p(230, 0), p(0, 0), p(230, -26)]);
    expect(d).toBe('M460,26C345,26,345,0,230,0C115,0,115,0,0,0C115,0,115,-26,230,-26');
    expect(d.match(/M/g)).toHaveLength(1);
  });

  it('is a single point for a route of one taxon, and empty for none', () => {
    expect(routePath([p(5, 6)])).toBe('M5,6');
    expect(routePath([])).toBe('');
  });
});

describe('routeLengths', () => {
  it('measures how far along the route each stop is', () => {
    const lengths = routeLengths([p(0, 0), p(230, 0), p(230, 0), p(460, 0)]);
    expect(lengths[0]).toBe(0);
    expect(lengths[1]).toBeCloseTo(230, 3);
    expect(lengths[2]).toBeCloseTo(230, 3);
    expect(lengths[3]).toBeCloseTo(460, 3);
  });

  it('measures curves longer than the straight line between their ends', () => {
    const [, bent] = routeLengths([p(0, 0), p(230, 100)]);
    expect(bent).toBeGreaterThan(Math.hypot(230, 100));
    expect(bent).toBeLessThan(330);
  });
});

describe('edgesOf', () => {
  const positions = new Map([
    ['a', p(460, 26)],
    ['m', p(230, 0)],
    ['b', p(460, -26)],
  ]);

  it('gives one drawable segment per link of the route whose two ends are in view', () => {
    const edges = edgesOf(['a', 'm', 'b'], (id) => positions.get(id));
    expect(edges.map((e) => e.key)).toEqual(['a>m', 'm>b']);
    expect(edges[0]?.d).toBe(linkPath(p(460, 26), p(230, 0)));
  });

  it('leaves out links whose nodes are no longer drawn', () => {
    const edges = edgesOf(['x', 'a', 'm', 'b'], (id) => (id === 'b' ? undefined : positions.get(id)));
    expect(edges.map((e) => e.key)).toEqual(['a>m']);
  });
});

describe('bounds', () => {
  it('boxes the route', () => {
    expect(bounds([p(0, 5), p(230, -20), p(460, 10)])).toEqual({ x0: 0, x1: 460, y0: -20, y1: 10 });
  });
});

describe('travelDuration', () => {
  it('takes 4 to 8 seconds depending on the length of the journey', () => {
    expect(travelDuration(1)).toBe(4000);
    expect(travelDuration(6)).toBeGreaterThan(4000);
    expect(travelDuration(12)).toBeGreaterThan(travelDuration(6));
    expect(travelDuration(60)).toBe(8000);
  });
});
