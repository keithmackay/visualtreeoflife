import { zoomIdentity } from 'd3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bus } from '../bus';
import { TreeModel } from '../tree/model';
import type { TreeView } from '../tree/view';
import type { App, Taxon, TaxonSource, TreeNode } from '../types';
import { install } from './relate';

vi.mock('../data/enrich', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/enrich')>()),
  enrich: async (taxon: Taxon) => {
    if (taxon.id === 'artiodactyla') return { commonName: 'Even-toed ungulate' };
    if (taxon.id !== 'whale') return {};
    return {
      image: {
        url: 'https://x/whale.jpg',
        creator: 'W. Hale',
        licence: 'CC BY 4.0',
        licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
        sourceName: 'Wikimedia Commons',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Whale.jpg',
      },
    };
  },
}));

const taxon = (id: string, rank: string, parentId?: string, childCount = 0): Taxon => ({
  id,
  parentId,
  name: id[0]!.toUpperCase() + id.slice(1),
  rank,
  extinct: false,
  speciesCount: 1,
  childCount,
});

const TAXA: Taxon[] = [
  taxon('animalia', 'kingdom', undefined, 2),
  taxon('plantae', 'kingdom', undefined, 1),
  taxon('mammalia', 'class', 'animalia', 1),
  taxon('aves', 'class', 'animalia', 1),
  taxon('artiodactyla', 'order', 'mammalia', 2),
  taxon('whale', 'species', 'artiodactyla'),
  taxon('hippo', 'species', 'artiodactyla'),
  taxon('chicken', 'species', 'aves'),
  taxon('musa', 'species', 'plantae'),
];
const byId = new Map(TAXA.map((t) => [t.id, t]));

const source: TaxonSource = {
  roots: async () => ({ taxa: TAXA.filter((t) => !t.parentId), total: 2 }),
  children: async (id) => {
    const taxa = TAXA.filter((t) => t.parentId === id);
    return { taxa, total: taxa.length };
  },
  lineage: async (id) => {
    const line: Taxon[] = [];
    for (let t = byId.get(id); t; t = t.parentId ? byId.get(t.parentId) : undefined) line.unshift(t);
    return line;
  },
};

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

function fakeApp(): App & { svg: SVGSVGElement } {
  document.body.innerHTML = `
    <header class="toolbar"><span class="spacer"></span></header>
    <svg><g class="layers-below"></g><g class="nodes"></g><g class="layers-above"></g></svg>
    <div class="overlay"></div><aside class="side"></aside>`;
  const svg = document.querySelector('svg')!;
  const layerOf = (name: string) => svg.querySelector(`.${name}`)!;
  const bus = new Bus();
  const model = new TreeModel(source);
  let positions = new Map<string, { x: number; y: number }>();
  const view = {
    render: vi.fn(() => {
      positions = new Map();
      svg.querySelectorAll('g.node').forEach((g) => g.remove());
      let row = 0;
      const walk = (node: TreeNode, depth: number): void => {
        positions.set(node.taxon.id, { x: depth * 230, y: row++ * 26 });
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'node');
        g.dataset.id = node.taxon.id;
        layerOf('nodes').append(g);
        if (node.expanded) node.children.forEach((child) => walk(child, depth + 1));
      };
      walk(model.root, 0);
      bus.emit('rendered', undefined);
    }),
    positionOf: (node: TreeNode) => positions.get(node.taxon.id),
    elementOf: (node: TreeNode) => svg.querySelector<SVGGElement>(`g.node[data-id="${node.taxon.id}"]`),
    // As TreeView.addLayer(name, where): 'below' goes under the nodes, 'above' over them.
    addLayer: (name: string, where: 'below' | 'above' = 'above') => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', `layer layer-${name}`);
      layerOf(where === 'below' ? 'layers-below' : 'layers-above').append(g);
      return g;
    },
    duration: 0,
    fit: vi.fn(),
    centerOn: vi.fn(),
    transform: zoomIdentity,
  };
  return {
    svg,
    source: Object.assign(source, { fetchJson: async () => ({ result: [] }) }),
    model,
    view: view as unknown as TreeView,
    bus,
    ui: {
      toolbar: document.querySelector('.toolbar')!,
      side: document.querySelector('.side')!,
      overlay: document.querySelector('.overlay')!,
      svg,
    },
    select: vi.fn(),
    focusTaxon: vi.fn(),
  };
}

async function start(hash: string) {
  history.replaceState(null, '', hash);
  const app = fakeApp();
  install(app);
  await app.model.expand(app.model.root);
  app.view.render();
  await flush();
  return app;
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce'),
    media: query,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, '', '#');
});

describe('relate feature', () => {
  it('adds a toolbar button that opens the pickers with example pairs', async () => {
    const app = await start('#');
    const button = [...app.ui.toolbar.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('How are they related?'),
    )!;
    expect(button.nextElementSibling?.className).toBe('spacer');
    button.click();
    const panel = app.ui.overlay.querySelector<HTMLElement>('.relate-panel')!;
    expect(panel.hidden).toBe(false);
    expect(panel.querySelectorAll('input[type="search"]')).toHaveLength(2);
    expect(panel.textContent).toContain('whale and hippopotamus');
    expect(panel.textContent).toContain('Use the selected taxon');
  });

  it('credits each picture on the card, and says so when a taxon has none', async () => {
    const app = await start('#relate=whale,hippo');
    const [whale, hippo] = [...app.ui.side.querySelectorAll('.relate-pair figure')];
    expect(whale!.querySelector('img')?.closest('a')?.getAttribute('href')).toBe(
      'https://commons.wikimedia.org/wiki/File:Whale.jpg',
    );
    expect(whale!.querySelector('.credit')?.textContent).toBe('Photo: W. Hale, CC BY 4.0, via Wikimedia Commons');
    expect(whale!.querySelector('.credit a')?.getAttribute('href')).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
    expect(hippo!.querySelector('img')).toBeNull();
    expect(hippo!.querySelector('.photo-missing a')?.getAttribute('href')).toBe(
      'https://www.inaturalist.org/taxa/search?q=Hippo',
    );
  });

  it('plays a pair from the URL: reveals both, draws the route and shows the card', async () => {
    const app = await start('#relate=whale,hippo');
    const whale = app.model.get('whale')!;
    const hippo = app.model.get('hippo')!;
    expect(app.view.positionOf(whale)).toBeDefined();
    expect(app.view.positionOf(hippo)).toBeDefined();
    // The branch that has nothing to do with the pair is closed again.
    expect(app.model.get('plantae')?.expanded ?? false).toBe(false);

    const edges = app.svg.querySelectorAll('.layer-relate path.relate-edge');
    expect([...edges].map((e) => e.getAttribute('data-edge'))).toEqual(['whale>artiodactyla', 'artiodactyla>hippo']);
    expect(app.view.elementOf(app.model.get('artiodactyla')!)?.classList.contains('relate-common')).toBe(true);

    const card = app.ui.side.querySelector('.relate-card')!;
    expect(card.textContent).toContain('share the group even-toed ungulates (order Artiodactyla)');
    expect(card.textContent).toContain('2 steps');
    expect(card.querySelector('.relate-ladder .split')).not.toBeNull();
    expect(location.hash).toBe('#relate=whale,hippo');
  });

  it('refuses an example the Catalogue does not list, rather than compare the nearest name', async () => {
    const near = { usage: { id: 'sole', name: { scientificName: 'Glyptocephalus zachirus', rank: 'species' } } };
    const fresh = fakeApp();
    Object.assign(fresh.source, { fetchJson: async () => ({ result: [near] }) });
    install(fresh);
    const panel = fresh.ui.overlay.querySelector<HTMLElement>('.relate-panel')!;
    [...panel.querySelectorAll('button')].find((b) => b.textContent === 'dodo and pigeon')!.click();
    await flush();
    expect(panel.querySelector('.relate-status')!.textContent).toContain('lists no');
    expect(fresh.ui.side.querySelector('.relate-card')).toBeNull();
  });

  it('keeps the path through re-renders and hides links that leave the view', async () => {
    const app = await start('#relate=whale,hippo');
    app.view.render();
    expect(app.svg.querySelectorAll('.layer-relate path.relate-edge')).toHaveLength(2);
    expect(app.view.elementOf(app.model.get('whale')!)?.classList.contains('relate-on-path')).toBe(true);
    app.model.collapse(app.model.get('artiodactyla')!);
    app.view.render();
    expect(app.svg.querySelectorAll('.layer-relate path.relate-edge')).toHaveLength(0);
  });

  it('meets at Life for taxa in different kingdoms', async () => {
    const app = await start('#relate=musa,chicken');
    const card = app.ui.side.querySelector('.relate-card')!;
    expect(card.textContent).toContain('share no group below Life');
    expect(app.svg.querySelectorAll('.layer-relate path.relate-edge')).toHaveLength(5);
  });

  it('swaps and clears', async () => {
    const app = await start('#relate=whale,hippo');
    const card = () => app.ui.side.querySelector('.relate-card');
    const buttonOf = (label: string) => [...card()!.querySelectorAll('button')].find((b) => b.textContent === label)!;
    buttonOf('Swap').click();
    await flush();
    expect(location.hash).toBe('#relate=hippo,whale');
    expect(app.svg.querySelector('.layer-relate path.relate-edge')?.getAttribute('data-edge')).toBe(
      'hippo>artiodactyla',
    );
    buttonOf('Clear').click();
    expect(card()).toBeNull();
    expect(app.svg.querySelectorAll('.layer-relate path')).toHaveLength(0);
    expect(app.svg.querySelector('.relate-on-path')).toBeNull();
    expect(location.hash).toBe('');
  });

  it("keeps the tree's #t=<id> beside the pair, and on Clear", async () => {
    const app = await start('#t=chicken');
    history.replaceState(null, '', '#relate=whale,hippo&t=chicken');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush();
    expect(app.ui.side.querySelector('.relate-card')).not.toBeNull();
    expect(location.hash).toBe('#relate=whale,hippo&t=chicken');
    [...app.ui.side.querySelectorAll('.relate-card button')]
      .find((b) => b.textContent === 'Clear')!
      .dispatchEvent(new MouseEvent('click'));
    expect(location.hash).toBe('#t=chicken');
  });

  it('keeps the pair when the tree writes its own #t=<id> on selection', async () => {
    const app = await start('#relate=whale,hippo');
    // What app.select does in main.ts: emit, then replace the hash with the taxon alone.
    app.bus.emit('select', app.model.get('whale')!);
    history.replaceState(null, '', '#t=whale');
    await flush();
    expect(location.hash).toBe('#relate=whale,hippo&t=whale');
  });

  it('clears the relationship when the hash no longer holds a pair, leaving the hash alone', async () => {
    const app = await start('#relate=whale,hippo');
    history.replaceState(null, '', '#t=chicken');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush();
    expect(app.ui.side.querySelector('.relate-card')).toBeNull();
    expect(app.svg.querySelectorAll('.layer-relate path')).toHaveLength(0);
    expect(app.svg.querySelector('.relate-on-path')).toBeNull();
    expect(location.hash).toBe('#t=chicken');
  });

  it('opens a shared link with both a pair and a selected taxon', async () => {
    const app = await start('#relate=whale,hippo&t=chicken');
    expect(app.ui.side.querySelector('.relate-card')).not.toBeNull();
    expect(app.view.positionOf(app.model.get('chicken')!)).toBeDefined();
    expect(location.hash).toBe('#relate=whale,hippo&t=chicken');
  });

  it('puts the route under the tree and its marker and label over it', async () => {
    const app = await start('#relate=whale,hippo');
    expect(app.svg.querySelector('.layers-below > .layer-relate')).not.toBeNull();
    expect(app.svg.querySelector('.layers-above > .layer-relate-top')).not.toBeNull();
  });

  it('while travelling, draws only the animated route, then the finished path once skipped', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
    }));
    const app = await start('#relate=whale,hippo');
    // The journey lets the tree settle (view.duration + 300 ms) before it sets off.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const layer = app.svg.querySelector('.layer-relate')!;
    expect(layer.querySelectorAll('path.relate-route')).toHaveLength(1);
    expect(layer.querySelectorAll('path.relate-edge')).toHaveLength(0);
    expect(app.svg.querySelector('.relate-marker')).not.toBeNull();
    expect(app.ui.side.querySelector('.relate-card')).toBeNull();

    app.ui.overlay.querySelector<HTMLButtonElement>('.relate-skip')!.click();
    expect(layer.querySelectorAll('path.relate-route')).toHaveLength(0);
    expect(layer.querySelectorAll('path.relate-edge')).toHaveLength(2);
    expect(app.svg.querySelector('.relate-marker')).toBeNull();
    expect(app.ui.side.querySelector('.relate-card')).not.toBeNull();
  });

  it('plays a pair typed into the address bar later', async () => {
    const app = await start('#');
    history.replaceState(null, '', '#relate=whale,whale');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush();
    expect(app.ui.side.querySelector('.relate-card')?.textContent).toContain('Both picks are Whale');
  });
});

describe('relate feature on a phone', () => {
  async function startOnPhone(hash: string, view: 'tree' | 'card' = 'tree') {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce') || query === '(max-width: 760px)',
      media: query,
    }));
    history.replaceState(null, '', hash);
    const app = fakeApp();
    const frame = document.createElement('div');
    frame.id = 'app';
    frame.dataset.view = view;
    frame.innerHTML =
      '<nav class="view-tabs"><button data-view="tree"></button><button data-view="card"></button></nav>';
    document.body.append(frame);
    const tabs = Object.fromEntries(
      [...frame.querySelectorAll<HTMLButtonElement>('button')].map((b) => [b.dataset.view!, b]),
    ) as Record<'tree' | 'card', HTMLButtonElement>;
    // As phone.ts does: a tab switches the view and clears its dot.
    for (const [name, tab] of Object.entries(tabs))
      tab.addEventListener('click', () => {
        frame.dataset.view = name;
        tab.classList.remove('has-news');
      });
    install(app);
    await app.model.expand(app.model.root);
    app.view.render();
    await flush();
    return { app, frame, tabs };
  }

  it('tells the visitor the result is on the Card tab when the journey ends', async () => {
    const { app, frame, tabs } = await startOnPhone('#relate=whale,hippo');
    expect(app.ui.side.querySelector('.relate-card')).not.toBeNull();
    expect(tabs.card.classList.contains('has-news')).toBe(true);
    const chip = app.ui.overlay.querySelector<HTMLButtonElement>('.relate-chip')!;
    expect(chip.textContent).toContain('related');
    chip.click();
    await flush();
    expect(frame.dataset.view).toBe('card');
    expect(app.ui.overlay.querySelector('.relate-chip')).toBeNull();
  });

  it('removes the prompt when the relationship is cleared', async () => {
    const { app } = await startOnPhone('#relate=whale,hippo');
    expect(app.ui.overlay.querySelector('.relate-chip')).not.toBeNull();
    app.ui.side.querySelector<HTMLButtonElement>('.relate-card button:last-of-type')!.click();
    expect(app.ui.overlay.querySelector('.relate-chip')).toBeNull();
  });

  it('takes the dot off the Card tab when the relationship is cleared from the tree', async () => {
    const { app, tabs } = await startOnPhone('#relate=whale,hippo');
    expect(tabs.card.classList.contains('has-news')).toBe(true);
    app.ui.side.querySelector<HTMLButtonElement>('.relate-card button:last-of-type')!.click();
    expect(tabs.card.classList.contains('has-news')).toBe(false);
  });

  it('goes back to the tree when a journey is played from the card tab', async () => {
    const { app, frame, tabs } = await startOnPhone('#', 'card');
    history.replaceState(null, '', '#relate=whale,hippo');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flush();
    expect(frame.dataset.view).toBe('tree');
    expect(tabs.card.classList.contains('has-news')).toBe(true);
    expect(app.ui.overlay.querySelector('.relate-chip')).not.toBeNull();
  });

  it('opens the pickers on the tree, not behind the card tab', async () => {
    const { app, frame } = await startOnPhone('#', 'card');
    const toggle = [...app.ui.toolbar.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('How are they related?'),
    )!;
    toggle.click();
    expect(frame.dataset.view).toBe('tree');
  });

  it('writes the label at the shared group to the right of its ring so it is not clipped', async () => {
    const { app } = await startOnPhone('#relate=whale,hippo');
    const label = app.svg.querySelector('.relate-label')!;
    expect(label.getAttribute('text-anchor')).toBe('start');
  });

  it('ends on the shared group at a readable zoom instead of fitting the whole route', async () => {
    const { app } = await startOnPhone('#relate=whale,hippo');
    expect(app.view.fit).not.toHaveBeenCalled();
    expect(app.view.centerOn).toHaveBeenLastCalledWith(
      expect.objectContaining({ taxon: expect.objectContaining({ id: 'artiodactyla' }) }),
      { scale: 0.82 },
    );
  });

  it('shows no prompt on a wide screen', async () => {
    const app = await start('#relate=whale,hippo');
    expect(app.ui.side.querySelector('.relate-card')).not.toBeNull();
    expect(app.ui.overlay.querySelector('.relate-chip')).toBeNull();
    expect(app.svg.querySelector('.relate-label')?.getAttribute('text-anchor')).toBe('middle');
    expect(app.view.fit).toHaveBeenCalled();
  });
});
