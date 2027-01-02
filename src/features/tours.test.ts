// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../types';
import { REMARKABLE, TOURS, type Tour } from './tours/data';
import { createTours, resolveTaxonId } from './tours';

describe('feature registration', () => {
  it('is found by the glob main.ts uses to install every feature', async () => {
    // Lazy, so that no other feature or test file is run by this one.
    const features = import.meta.glob<{ install?: unknown }>(['./*.ts', '!./*.test.ts']);
    const load = features['./tours.ts'];
    expect(load).toBeDefined();
    expect(typeof (await load!()).install).toBe('function');
  });
});

/** A Catalogue of Life search answer with the given (id, name, rank) hits. */
const answer = (...hits: [string, string, string][]) => ({
  result: hits.map(([id, name, rank]) => ({
    usage: { id, name: { scientificName: name, rank } },
    classification: [{ id, name }],
  })),
});

describe('the curated data', () => {
  it('lists at least 60 remarkable organisms, each with a name, a common name and a hook', () => {
    expect(REMARKABLE.length).toBeGreaterThanOrEqual(60);
    expect(new Set(REMARKABLE.map((r) => r.name)).size).toBe(REMARKABLE.length);
    for (const r of REMARKABLE) {
      expect(r.name.trim(), r.name).not.toBe('');
      expect(r.common.trim(), r.name).not.toBe('');
      expect(r.hook.trim().length, r.name).toBeGreaterThan(20);
    }
  });

  it('has at least 6 tours with unique ids and 4 to 7 stops each', () => {
    expect(TOURS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(TOURS.map((t) => t.id)).size).toBe(TOURS.length);
    for (const tour of TOURS) {
      expect(tour.title.trim(), tour.id).not.toBe('');
      expect(tour.blurb.trim(), tour.id).not.toBe('');
      expect(tour.stops.length, tour.id).toBeGreaterThanOrEqual(4);
      expect(tour.stops.length, tour.id).toBeLessThanOrEqual(7);
      for (const stop of tour.stops) {
        expect(stop.title.trim(), tour.id).not.toBe('');
        expect(stop.text.trim().length, `${tour.id}: ${stop.title}`).toBeGreaterThan(30);
      }
    }
  });

  it('never visits the same taxon twice in one tour', () => {
    for (const tour of TOURS) {
      const keys = tour.stops.filter((s) => s.name).map((s) => `${s.name}|${s.rank ?? ''}`);
      expect(new Set(keys).size, tour.id).toBe(keys.length);
    }
  });
});

describe('resolveTaxonId', () => {
  it('takes the exact, accepted name match and ignores look-alike prefixes', async () => {
    const urls: string[] = [];
    const id = await resolveTaxonId(async (url) => {
      urls.push(url);
      return url.includes('type=PREFIX')
        ? answer(['x', 'Homo sapiens idaltu', 'subspecies'], ['6MB3T', 'Homo sapiens', 'species'])
        : answer();
    }, 'Homo sapiens');
    expect(id).toBe('6MB3T');
    expect(urls.every((u) => u.includes('status=accepted'))).toBe(true);
  });

  it('uses the rank to tell same-named taxa apart', async () => {
    const fetcher = async () =>
      answer(['g', 'Vertebrata', 'genus'], ['s', 'Vertebrata', 'subphylum']);
    expect(await resolveTaxonId(fetcher, 'Vertebrata', 'subphylum')).toBe('s');
    expect(['g', 's']).toContain(await resolveTaxonId(fetcher, 'Vertebrata'));
  });

  it('answers undefined when nothing matches exactly or the fetch fails', async () => {
    expect(
      await resolveTaxonId(async () => answer(['1', 'Raphus solitarius', 'species']), 'Raphus'),
    ).toBe(undefined);
    expect(
      await resolveTaxonId(async () => {
        throw new Error('offline');
      }, 'Raphus'),
    ).toBe(undefined);
  });
});

function makeApp() {
  const toolbar = document.createElement('div');
  const spacer = document.createElement('span');
  spacer.className = 'spacer';
  toolbar.append(spacer);
  const overlay = document.createElement('div');
  const focused: string[] = [];
  const app = {
    source: {},
    model: { root: { taxon: { id: 'root', speciesCount: 0 } } },
    ui: { toolbar, overlay },
    select: vi.fn(),
    focusTaxon: vi.fn(async (id: string) => {
      focused.push(id);
      return { taxon: { id, speciesCount: 1234567 } };
    }),
  } as unknown as App;
  return { app, toolbar, overlay, focused };
}

const tour: Tour = {
  id: 't',
  title: 'A test tour',
  blurb: 'Four stops.',
  stops: [
    {
      name: 'Alpha',
      title: 'First',
      text: 'The first stop has {count} species in it.',
    },
    {
      name: 'Beta',
      title: 'Second',
      text: 'The second stop, which we cannot find.',
    },
    { title: 'Third', text: 'A stop with no taxon stays where the tree is.' },
    { name: 'Gamma', title: 'Fourth', text: 'The last stop of the test tour.' },
  ],
};

// Resolves every name except Beta to "id-<name>".
const resolve = async (name: string) => (name === 'Beta' ? undefined : `id-${name}`);

const key = (k: string) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const flush = () => new Promise((r) => setTimeout(r, 0));
const card = (overlay: HTMLElement) => overlay.querySelector('.tour-card');

describe('surprise me', () => {
  const items = [
    { name: 'One', common: 'first', hook: 'The first remarkable thing.' },
    { name: 'Two', common: 'second', hook: 'The second remarkable thing.' },
    { name: 'Three', common: 'third', hook: 'The third remarkable thing.' },
  ];

  it('flies to a random organism and shows its hook', async () => {
    const { app, overlay, focused } = makeApp();
    const tours = createTours(app, {
      remarkable: items,
      resolve,
      random: () => 0.5,
    });
    expect(await tours.surprise()).toBe('Two');
    expect(focused).toEqual(['id-Two']);
    expect(card(overlay)?.textContent).toContain('The second remarkable thing.');
    expect(card(overlay)?.textContent).toContain('second');
  });

  it('skips an organism that does not resolve and tries another', async () => {
    const { app, focused } = makeApp();
    const failing = async (name: string) => (name === 'Two' ? undefined : `id-${name}`);
    const tours = createTours(app, {
      remarkable: items,
      resolve: failing,
      random: () => 0.5,
    });
    const shown = await tours.surprise();
    expect(shown).not.toBe('Two');
    expect(focused).toHaveLength(1);
  });

  it('gives up quietly when nothing resolves, and does not repeat itself until the list is used up', async () => {
    const { app, overlay, focused } = makeApp();
    const none = createTours(app, {
      remarkable: items,
      resolve: async () => undefined,
    });
    expect(await none.surprise()).toBeUndefined();
    expect(card(overlay)?.textContent).toMatch(/could not/i);

    const { app: app2, focused: focused2 } = makeApp();
    const tours = createTours(app2, {
      remarkable: items,
      resolve,
      random: () => 0,
    });
    const seen = [await tours.surprise(), await tours.surprise(), await tours.surprise()];
    expect(new Set(seen).size).toBe(3);
    expect(focused2).toHaveLength(3);
    expect(focused).toHaveLength(0);
  });

  it('puts a Surprise me and a Tours button in the toolbar before the spacer', () => {
    const { app, toolbar } = makeApp();
    createTours(app, { resolve });
    const labels = [...toolbar.querySelectorAll('button')].map((b) => b.textContent);
    expect(labels).toEqual(expect.arrayContaining(['Surprise me', 'Tours']));
    expect(toolbar.lastElementChild?.className).toBe('spacer');
  });
});

describe('a guided tour', () => {
  let ctx: ReturnType<typeof makeApp>;
  let tours: ReturnType<typeof createTours>;
  beforeEach(() => {
    document.body.innerHTML = '';
    ctx = makeApp();
    tours = createTours(ctx.app, { tours: [tour], resolve });
  });

  it('focuses the first stop and shows its caption, with the species count from the tree', async () => {
    await tours.start('t');
    expect(ctx.focused).toEqual(['id-Alpha']);
    const text = card(ctx.overlay)?.textContent ?? '';
    expect(text).toContain('First');
    expect(text).toContain('1,234,567 species');
    expect(text).toContain('1 of 4');
  });

  it('moves forward and back, with progress dots, and Back is disabled on the first stop', async () => {
    await tours.start('t');
    const back = ctx.overlay.querySelector<HTMLButtonElement>('button.tour-back')!;
    expect(back.disabled).toBe(true);
    expect(ctx.overlay.querySelectorAll('.tour-dots li')).toHaveLength(4);

    await tours.next();
    expect(card(ctx.overlay)?.textContent).toContain('Second');
    expect(ctx.overlay.querySelector('.tour-dots li[aria-current="step"]')?.textContent).toBe(
      'Stop 2',
    );
    expect(back.disabled).toBe(false);

    await tours.back();
    expect(card(ctx.overlay)?.textContent).toContain('First');
    expect(ctx.focused).toEqual(['id-Alpha', 'id-Alpha']);
  });

  it('keeps the caption and says so when a stop does not resolve; a stop with no taxon leaves the tree alone', async () => {
    await tours.start('t');
    await tours.next();
    expect(ctx.focused).toEqual(['id-Alpha']);
    expect(card(ctx.overlay)?.textContent).toMatch(/not in this release/i);
    await tours.next();
    expect(ctx.focused).toEqual(['id-Alpha']);
    expect(card(ctx.overlay)?.textContent).toContain('Third');
    expect(card(ctx.overlay)?.textContent).not.toMatch(/not in this release/i);
  });

  it('responds to the arrow keys and Escape, and stops listening when it is over', async () => {
    await tours.start('t');
    key('ArrowRight');
    await flush();
    expect(card(ctx.overlay)?.textContent).toContain('Second');
    key('ArrowLeft');
    await flush();
    expect(card(ctx.overlay)?.textContent).toContain('First');
    key('Escape');
    expect(card(ctx.overlay)).toBeNull();
    key('ArrowRight');
    await flush();
    expect(card(ctx.overlay)).toBeNull();
  });

  it('ignores keys typed into an input', async () => {
    await tours.start('t');
    const input = document.createElement('input');
    document.body.append(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await flush();
    expect(card(ctx.overlay)?.textContent).toContain('First');
  });

  it('finishes on Next at the last stop, and Exit closes it at any time', async () => {
    await tours.start('t');
    await tours.next();
    await tours.next();
    await tours.next();
    expect(ctx.overlay.querySelector('button.tour-next')?.textContent).toBe('Finish');
    await tours.next();
    expect(card(ctx.overlay)).toBeNull();

    await tours.start('t');
    ctx.overlay.querySelector<HTMLButtonElement>('button.tour-exit')!.click();
    expect(card(ctx.overlay)).toBeNull();
  });

  it('opens a list of tours from the Tours button and starts the one picked', async () => {
    const toursButton = [...ctx.toolbar.querySelectorAll('button')].find(
      (b) => b.textContent === 'Tours',
    )!;
    toursButton.click();
    const items = ctx.overlay.querySelectorAll<HTMLButtonElement>('.tours-menu button');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('A test tour');
    items[0]!.click();
    await flush();
    expect(ctx.overlay.querySelector('.tours-menu')).toBeNull();
    expect(card(ctx.overlay)?.textContent).toContain('First');
  });

  it('ignores a slow answer from a stop the visitor has already left', async () => {
    const slow = new Map<string, () => void>();
    const { app, overlay } = makeApp();
    const gate = (name: string) =>
      new Promise<string>((done) => slow.set(name, () => done(`id-${name}`)));
    const t = createTours(app, { tours: [tour], resolve: gate });
    const started = t.start('t');
    await flush();
    const moved = t.next();
    await flush();
    slow.get('Beta')?.();
    await moved;
    slow.get('Alpha')?.();
    await started;
    expect(overlay.querySelector('.tour-card')?.textContent).toContain('Second');
  });
});

describe('on a phone', () => {
  const stage = { top: 0, bottom: 500, left: 0, right: 390, width: 390, height: 500 };

  function phoneApp() {
    const ctx = makeApp();
    const panTo = vi.fn();
    const view = {
      positionOf: () => ({ x: 1000, y: 600 }),
      transform: { k: 0.5 },
      duration: 420,
      panTo,
    };
    Object.assign(ctx.app, { view });
    Object.assign(ctx.app.ui, { svg: { getBoundingClientRect: () => stage } });
    // The caption covers the lower 200 px of the 500 px stage.
    const original = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('tour-card')
        ? ({ top: 300, bottom: 495, left: 8, right: 382, width: 374, height: 195 } as DOMRect)
        : original.call(this);
    });
    return { ...ctx, panTo };
  }

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 760px)' }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('lifts the taxon clear of the caption after flying to a tour stop', async () => {
    const { app, overlay, panTo } = phoneApp();
    const t = createTours(app, { tours: [tour], resolve });
    await t.start('t');
    await flush();
    expect(card(overlay)).not.toBeNull();
    expect(panTo).toHaveBeenCalledTimes(1);
    // Covered 200 px, so 100 px up; at zoom 0.5 that is 200 layout units. The node is not expanded, so it sits
    // at 30% across (117 px) and the camera centre (195 px) is 78 px, or 156 units, to its right.
    expect(panTo.mock.calls[0]![0]).toEqual({ x: 1000 + 156, y: 600 + 200 });
  });

  it('does the same for Surprise me', async () => {
    const { app, panTo } = phoneApp();
    const t = createTours(app, {
      remarkable: [{ name: 'One', common: 'first', hook: 'The first remarkable thing.' }],
      resolve,
      random: () => 0,
    });
    await t.surprise();
    expect(panTo).toHaveBeenCalledTimes(1);
  });

  it('leaves the camera alone for a stop with no taxon', async () => {
    const { app, panTo } = phoneApp();
    const t = createTours(app, { tours: [tour], resolve });
    await t.start('t');
    await flush();
    await t.next(); // Beta: not found, the tree stays put
    await t.next(); // Third: no taxon
    panTo.mockClear();
    await t.back();
    await t.back();
    expect(panTo).toHaveBeenCalledTimes(1); // only Alpha, back at the start
  });

  it('shows each stop of a long caption from its top', async () => {
    const { app } = phoneApp();
    const set = vi.spyOn(Element.prototype, 'scrollTop', 'set');
    const t = createTours(app, { tours: [tour], resolve });
    await t.start('t');
    await t.next();
    expect(set).toHaveBeenCalledWith(0);
    expect(set.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('comes back to the tree when a tour starts from the card tab', async () => {
    document.body.innerHTML =
      '<div id="app" data-view="card"><nav class="view-tabs"><button data-view="tree"></button></nav></div>';
    const clicked = vi.fn();
    document.querySelector('[data-view="tree"]')!.addEventListener('click', clicked);
    const { app } = phoneApp();
    await createTours(app, { tours: [tour], resolve }).start('t');
    expect(clicked).toHaveBeenCalled();
  });
});
