import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Bus } from '../bus';
import type { App, TreeNode } from '../types';
import { install } from './skin-modern';

function node(id: string, parent: TreeNode | null): TreeNode {
  const taxon = { id, name: id, rank: 'genus', extinct: false, speciesCount: 1, childCount: 0 };
  return { taxon, parent, children: [], expanded: false, loading: false, fetched: 0 };
}

const root = node('root', null);
const animals = node('animals', root);
const cats = node('cats', animals);
const plants = node('plants', root);

function setup(): { app: App; svg: SVGSVGElement } {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const id of ['animals', 'cats', 'plants']) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', 'link');
    path.dataset.target = id;
    svg.append(path);
  }
  document.body.append(svg);
  const bus = new Bus();
  const model = {
    root,
    pathTo(n: TreeNode) {
      const path: TreeNode[] = [];
      for (let p: TreeNode | null = n; p; p = p.parent) path.unshift(p);
      return path;
    },
  };
  const app = { bus, model, ui: { svg } } as unknown as App;
  install(app);
  return { app, svg };
}

const marked = (svg: SVGSVGElement, cls: string): string[] =>
  [...svg.querySelectorAll<SVGPathElement>(`path.link.${cls}`)].map((p) => p.dataset.target!);

describe('skin-modern', () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = 'modern';
  });
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('traces the selected taxon back to the root', () => {
    const { app, svg } = setup();
    app.bus.emit('select', cats);
    expect(marked(svg, 'modern-lineage')).toEqual(['animals', 'cats']);
  });

  it('traces the hovered taxon separately and clears it on leave', () => {
    const { app, svg } = setup();
    app.bus.emit('hover', plants);
    expect(marked(svg, 'modern-trace')).toEqual(['plants']);
    app.bus.emit('hover', null);
    expect(marked(svg, 'modern-trace')).toEqual([]);
  });

  it('reapplies the trace after the view redraws, which resets classes', () => {
    const { app, svg } = setup();
    app.bus.emit('select', cats);
    svg.querySelectorAll('path.link').forEach((p) => p.setAttribute('class', 'link'));
    app.bus.emit('rendered', undefined);
    expect(marked(svg, 'modern-lineage')).toEqual(['animals', 'cats']);
  });

  it('does nothing under another skin and cleans up when the skin changes', () => {
    const { app, svg } = setup();
    app.bus.emit('select', cats);
    document.documentElement.dataset.theme = 'notebook';
    app.bus.emit('theme', 'notebook');
    expect(marked(svg, 'modern-lineage')).toEqual([]);
    app.bus.emit('select', animals);
    expect(marked(svg, 'modern-lineage')).toEqual([]);

    document.documentElement.dataset.theme = 'modern';
    app.bus.emit('theme', 'modern');
    expect(marked(svg, 'modern-lineage')).toEqual(['animals']);
  });
});
