import { beforeEach, describe, expect, it } from 'vitest';
import { Bus } from '../bus';
import type { Conservation, Enrichment } from '../data/enrich';
import type { App } from '../types';
import { installStatusMarks, markNodes, type StatusSource } from './status-marks';

function drawNode(id: string, classes = 'node rank-species leaf'): SVGGElement {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', classes);
  g.dataset.id = id;
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('class', 'dot');
  dot.setAttribute('r', '6');
  g.append(dot);
  document.body.append(g);
  return g;
}

/** What the view does on each render: reset the class. */
const redraw = (g: Element, classes = 'node rank-species leaf') => g.setAttribute('class', classes);

function fakeSource(initial: Record<string, Conservation> = {}) {
  const known = new Map(Object.entries(initial));
  const listeners: Array<(id: string, e: Enrichment) => void> = [];
  const source: StatusSource = {
    known: (id) => (known.has(id) ? { conservation: known.get(id) } : undefined),
    onKnown: (l) => {
      listeners.push(l);
      return () => {};
    },
  };
  return {
    source,
    learn(id: string, conservation: Conservation) {
      known.set(id, conservation);
      listeners.forEach((l) => l(id, { conservation }));
    },
  };
}

beforeEach(() => {
  document.body.replaceChildren();
});

describe('markNodes', () => {
  it('adds a status class and a ring with a distinct pattern for threatened taxa', () => {
    const vu = drawNode('a');
    const en = drawNode('b');
    const lc = drawNode('c');
    const unknown = drawNode('d');
    const statuses: Record<string, Conservation> = {
      a: 'vulnerable',
      b: 'critically-endangered',
      c: 'least-concern',
    };
    markNodes(document.body, (id) => statuses[id]);
    expect(vu.classList.contains('status-vulnerable')).toBe(true);
    expect(en.classList.contains('status-critically-endangered')).toBe(true);
    const ring = (g: Element) => g.querySelector('circle.status-ring');
    expect(ring(vu)).not.toBeNull();
    expect(ring(en)).not.toBeNull();
    expect(ring(vu)!.getAttribute('data-pattern')).not.toBe(ring(en)!.getAttribute('data-pattern'));
    expect(Number(ring(en)!.getAttribute('r'))).toBeGreaterThan(6);
    expect(lc.classList.contains('status-least-concern')).toBe(true);
    expect(ring(lc)).toBeNull();
    expect(unknown.className.baseVal).toBe('node rank-species leaf');
    expect(ring(unknown)).toBeNull();
  });

  it('does not stack rings when applied twice, and removes a ring that no longer applies', () => {
    const g = drawNode('a');
    markNodes(document.body, () => 'endangered');
    markNodes(document.body, () => 'endangered');
    expect(g.querySelectorAll('circle.status-ring')).toHaveLength(1);
    markNodes(document.body, () => 'least-concern');
    expect(g.querySelectorAll('circle.status-ring')).toHaveLength(0);
  });
});

describe('installStatusMarks', () => {
  function setup(statuses: Record<string, Conservation> = {}, extinctIds: string[] = []) {
    const bus = new Bus();
    const overlay = document.createElement('div');
    document.body.append(overlay);
    const app = {
      bus,
      ui: { overlay },
      model: { get: (id: string) => ({ taxon: { extinct: extinctIds.includes(id) } }) },
    } as unknown as App;
    const fake = fakeSource(statuses);
    installStatusMarks(app, fake.source);
    return { bus, overlay, ...fake };
  }

  it('marks known statuses again after every render', () => {
    const { bus } = setup({ a: 'endangered' });
    const g = drawNode('a');
    bus.emit('rendered', undefined);
    expect(g.classList.contains('status-endangered')).toBe(true);
    redraw(g);
    expect(g.classList.contains('status-endangered')).toBe(false);
    bus.emit('rendered', undefined);
    expect(g.classList.contains('status-endangered')).toBe(true);
    expect(g.querySelectorAll('circle.status-ring')).toHaveLength(1);
  });

  it('marks a node as soon as its status arrives', () => {
    const { learn } = setup();
    const g = drawNode('a');
    learn('a', 'vulnerable');
    expect(g.classList.contains('status-vulnerable')).toBe(true);
  });

  it('treats taxa the Catalogue of Life calls extinct as extinct', () => {
    const { bus } = setup({}, ['x']);
    const g = drawNode('x', 'node extinct leaf');
    bus.emit('rendered', undefined);
    expect(g.classList.contains('status-extinct')).toBe(true);
  });

  it('puts a collapsible legend in the overlay that explains every mark', () => {
    const { overlay } = setup();
    const legend = overlay.querySelector('details.legend');
    expect(legend).not.toBeNull();
    const text = legend!.textContent ?? '';
    for (const words of [
      'Living',
      'Near threatened / vulnerable',
      'Endangered / critically endangered',
      'Extinct in the wild',
      'Extinct (†)',
      'number of species',
    ]) {
      expect(text).toContain(words);
    }
  });
});
