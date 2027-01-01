import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Bus } from '../bus';
import type { App, TreeNode } from '../types';
import { install } from './skin-steampunk';

function node(id: string, parent: TreeNode | null): TreeNode {
  const taxon = { id, name: id, rank: 'order', extinct: false, speciesCount: 10, childCount: 1 };
  const made: TreeNode = { taxon, parent, children: [], expanded: true, loading: false, fetched: 0 };
  parent?.children.push(made);
  return made;
}

const root = node('root', null);
const animals = node('animals', root);
const cats = node('cats', animals);
const plants = node('plants', root);

function pathTo(target: TreeNode): TreeNode[] {
  const path: TreeNode[] = [];
  for (let n: TreeNode | null = target; n; n = n.parent) path.unshift(n);
  return path;
}

let bus: Bus;
let svg: SVGSVGElement;

function setup(): void {
  bus = new Bus();
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.innerHTML = ['animals', 'cats', 'plants']
    .map((id) => `<path class="link" data-target="${id}"></path>`)
    .join('');
  document.body.append(svg);
  install({
    bus,
    model: { root, pathTo },
    ui: { svg, toolbar: document.createElement('header'), side: document.createElement('aside') },
  } as unknown as App);
}

const live = (): string[] =>
  [...svg.querySelectorAll('path.sp-live')].map((p) => p.getAttribute('data-target')!);

const switchTo = (theme: string): void => {
  document.documentElement.dataset.theme = theme;
  bus.emit('theme', theme);
};

describe('steampunk skin feature', () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = 'notebook';
  });

  afterEach(() => {
    switchTo('notebook');
    document.body.replaceChildren();
  });

  it('does nothing while another skin is active', () => {
    setup();
    bus.emit('select', cats);
    expect(document.getElementById('sp-pipe')).toBeNull();
    expect(live()).toEqual([]);
  });

  it('adds its filters and gradients when the skin is chosen, and removes them when it is not', () => {
    setup();
    switchTo('steampunk');
    for (const id of ['sp-pipe', 'sp-rivet', 'sp-gauge', 'sp-tarnish']) {
      expect(document.getElementById(id), id).not.toBeNull();
    }
    switchTo('modern');
    expect(document.getElementById('sp-pipe')).toBeNull();
  });

  it('starts active when the page opens in the skin', () => {
    document.documentElement.dataset.theme = 'steampunk';
    setup();
    expect(document.querySelectorAll('#sp-pipe')).toHaveLength(1);
    bus.emit('theme', 'steampunk');
    expect(document.querySelectorAll('#sp-pipe')).toHaveLength(1);
  });

  it('lights the pipework from the root down to the selected taxon', () => {
    setup();
    switchTo('steampunk');
    bus.emit('select', cats);
    expect(live().sort()).toEqual(['animals', 'cats']);
    bus.emit('select', plants);
    expect(live()).toEqual(['plants']);
  });

  it('relights the pipework after each render resets the classes', () => {
    setup();
    switchTo('steampunk');
    bus.emit('select', cats);
    svg.querySelectorAll('path').forEach((p) => p.setAttribute('class', 'link'));
    bus.emit('rendered', undefined);
    expect(live().sort()).toEqual(['animals', 'cats']);
  });

  it('puts the pipes out when the skin is left', () => {
    setup();
    switchTo('steampunk');
    bus.emit('select', cats);
    switchTo('atomic');
    expect(live()).toEqual([]);
    bus.emit('select', plants);
    bus.emit('rendered', undefined);
    expect(live()).toEqual([]);
  });
});
