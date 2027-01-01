// The route's shape in layout coordinates: the tree's own link curve between each pair of stops, joined into one path.
import { linkHorizontal } from 'd3';
import type { Point } from '../../tree/view';

/** The view's curve: positions are already x = depth, y = breadth. */
const link = linkHorizontal<{ source: Point; target: Point }, Point>()
  .x((p) => p.x)
  .y((p) => p.y);

/**
 * The tree's link between two nodes. The curve is symmetric, so travelling from child to parent
 * traces exactly the link the tree draws from parent to child.
 */
export function linkPath(from: Point, to: Point): string {
  return link({ source: from, target: to }) ?? '';
}

/** One unbroken path through every stop (a dash offset runs along it without restarting). */
export function routePath(points: Point[]): string {
  const [first, ...rest] = points;
  if (!first) return '';
  let d = `M${first.x},${first.y}`;
  let previous = first;
  for (const point of rest) {
    const segment = linkPath(previous, point);
    d += segment.slice(segment.indexOf('C'));
    previous = point;
  }
  return d;
}

const cubicLength = (a: Point, b: Point): number => {
  // The link's control points sit halfway across, level with each end.
  const mx = (a.x + b.x) / 2;
  const at = (t: number, p0: number, p1: number, p2: number, p3: number) =>
    (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;
  let length = 0;
  let x = a.x;
  let y = a.y;
  const samples = 48;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const nx = at(t, a.x, mx, mx, b.x);
    const ny = at(t, a.y, a.y, b.y, b.y);
    length += Math.hypot(nx - x, ny - y);
    x = nx;
    y = ny;
  }
  return length;
};

/** How far along the route each stop lies, starting at 0. */
export function routeLengths(points: Point[]): number[] {
  const lengths: number[] = [];
  let total = 0;
  points.forEach((point, i) => {
    if (i > 0) total += cubicLength(points[i - 1]!, point);
    lengths.push(total);
  });
  return lengths;
}

export interface Edge {
  /** `<from id>>` + `<to id>`, in travel order. */
  key: string;
  d: string;
}

/** The route as separate links, leaving out any whose ends are not drawn now. */
export function edgesOf(ids: string[], positionOf: (id: string) => Point | undefined): Edge[] {
  const edges: Edge[] = [];
  for (let i = 1; i < ids.length; i++) {
    const from = positionOf(ids[i - 1]!);
    const to = positionOf(ids[i]!);
    if (from && to) edges.push({ key: `${ids[i - 1]}>${ids[i]}`, d: linkPath(from, to) });
  }
  return edges;
}

export function bounds(points: Point[]): { x0: number; x1: number; y0: number; y1: number } {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** The journey's length in milliseconds: 4 s for a short hop, growing to 8 s for a long one. */
export function travelDuration(steps: number): number {
  return Math.round(Math.min(8000, Math.max(4000, 3200 + steps * 240)));
}
