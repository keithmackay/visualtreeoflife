import { beforeEach, describe, expect, it } from 'vitest';
import { Bus } from '../bus';
import type { App, TreeNode } from '../types';
import { install } from './skin-atomic';

const SVG = 'http://www.w3.org/2000/svg';

function treeNode(id: string, speciesCount = 10): TreeNode {
  return {
    taxon: { id, name: id, rank: 'family', extinct: false, speciesCount, childCount: 2 },
    parent: null,
    children: [],
    expanded: false,
    loading: false,
    fetched: 0,
  };
}

/** A node's <g> as the view draws it: halo, dot, then the label. */
function drawn(svg: SVGSVGElement, node: TreeNode): SVGGElement {
  const g = document.createElementNS(SVG, 'g');
  g.setAttribute('class', 'node');
  g.dataset.id = node.taxon.id;
  for (const name of ['halo', 'dot']) {
    const circle = document.createElementNS(SVG, 'circle');
    circle.setAttribute('class', name);
    g.append(circle);
  }
  g.append(document.createElementNS(SVG, 'text'));
  svg.append(g);
  return g;
}

describe('skin-atomic', () => {
  let bus: Bus;
  let svg: SVGSVGElement;
  let elements: Map<TreeNode, SVGGElement>;
  const a = treeNode('a');
  const b = treeNode('b', 5000);

  const setTheme = (id: string): void => {
    document.documentElement.dataset.theme = id;
    bus.emit('theme', id);
  };
  const orbits = (): Element[] => [...svg.querySelectorAll('.atomic-orbits')];

  beforeEach(() => {
    document.body.replaceChildren();
    document.documentElement.dataset.theme = 'atomic';
    bus = new Bus();
    svg = document.createElementNS(SVG, 'svg');
    document.body.append(svg);
    elements = new Map([a, b].map((node) => [node, drawn(svg, node)]));
    const app = {
      bus,
      view: { elementOf: (node: TreeNode) => elements.get(node) ?? null },
      ui: { svg },
    } as unknown as App;
    install(app);
  });

  it('puts orbiting electrons round the selected node, under its label', () => {
    bus.emit('select', a);
    const group = elements.get(a)!.querySelector('.atomic-orbits')!;
    expect(group).not.toBeNull();
    expect(group.getAttribute('aria-hidden')).toBe('true');
    expect(group.querySelectorAll('.electron')).toHaveLength(3);
    expect(group.querySelectorAll('.orbit')).toHaveLength(3);
    expect(group.nextElementSibling?.tagName).toBe('text');
  });

  it('sizes the orbits to the node', () => {
    bus.emit('select', a);
    const small = Number(svg.querySelector('.orbit')!.getAttribute('rx'));
    bus.emit('select', b);
    const large = Number(svg.querySelector('.orbit')!.getAttribute('rx'));
    expect(large).toBeGreaterThan(small);
  });

  it('moves the orbits when the selection changes, and drops them when it clears', () => {
    bus.emit('select', a);
    bus.emit('select', b);
    expect(orbits()).toHaveLength(1);
    expect(elements.get(b)!.contains(orbits()[0]!)).toBe(true);
    bus.emit('select', null);
    expect(orbits()).toHaveLength(0);
  });

  it('puts them back after a render redraws the node', () => {
    bus.emit('select', a);
    elements.get(a)!.remove();
    elements.set(a, drawn(svg, a));
    bus.emit('rendered', undefined);
    expect(orbits()).toHaveLength(1);
    expect(elements.get(a)!.querySelector('.atomic-orbits')).not.toBeNull();
  });

  it('acts only while the atomic skin is on', () => {
    bus.emit('select', a);
    setTheme('notebook');
    expect(orbits()).toHaveLength(0);
    bus.emit('select', b);
    bus.emit('rendered', undefined);
    expect(orbits()).toHaveLength(0);
    setTheme('atomic');
    expect(orbits()).toHaveLength(1);
    expect(elements.get(b)!.querySelector('.atomic-orbits')).not.toBeNull();
  });
});
