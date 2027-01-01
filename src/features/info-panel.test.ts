import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Bus } from '../bus';
import type { Enrichment } from '../data/enrich';
import type { App, Taxon, TreeNode } from '../types';

let answer: Promise<Enrichment>;
vi.mock('../data/enrich', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/enrich')>()),
  enrich: () => answer,
}));

const { install } = await import('./info-panel');

const taxon = (over: Partial<Taxon> = {}): Taxon => ({
  id: 't',
  name: 'Panthera tigris',
  rank: 'species',
  extinct: false,
  speciesCount: 1,
  childCount: 0,
  ...over,
});

function setup(t: Taxon) {
  const root = { taxon: taxon({ id: 'root', name: 'Life', rank: 'root' }), children: [] } as unknown as TreeNode;
  const node = { taxon: t, children: [] } as unknown as TreeNode;
  const side = document.createElement('div');
  const bus = new Bus();
  const app = {
    bus,
    ui: { side },
    model: { root, pathTo: () => [root, node] },
    select: () => {},
  } as unknown as App;
  install(app);
  bus.emit('select', node);
  return side;
}

beforeEach(() => {
  document.body.replaceChildren();
});

describe('info panel', () => {
  it('shows a skeleton while loading, then badge, credited photo and common name', async () => {
    let finish!: (e: Enrichment) => void;
    answer = new Promise((resolve) => (finish = resolve));
    const side = setup(taxon());
    expect(side.querySelector('.photo.loading')).not.toBeNull();
    expect(side.querySelector('.summary.loading')).not.toBeNull();

    finish({
      commonName: 'Tiger',
      summary: 'A big cat.',
      imageUrl: 'https://x/tiger.jpg',
      imageCredit: '(c) Someone (CC BY-NC)',
      imageLicense: 'CC BY-NC',
      conservation: 'critically-endangered',
      iucn: 'CR',
    });
    await answer;
    await Promise.resolve();

    expect(side.querySelector('.loading')).toBeNull();
    expect(side.querySelector('.common')?.textContent).toBe('Tiger');
    expect(side.querySelector('.status-badge')?.textContent).toBe('Critically endangered (CR)');
    expect(side.querySelector('img')?.getAttribute('src')).toBe('https://x/tiger.jpg');
    expect(side.querySelector('.credit')?.textContent).toContain('(c) Someone (CC BY-NC)');
    expect(side.querySelector('.summary')?.textContent).toBe('A big cat.');
  });

  it('gives extinct taxa an Extinct badge at once and keeps the existing fact', () => {
    answer = new Promise(() => {});
    const side = setup(taxon({ name: 'Raphus cucullatus', extinct: true }));
    const badge = side.querySelector('.status-badge.status-extinct');
    expect(badge?.textContent).toContain('Extinct');
    expect(side.querySelector('.facts .status-extinct')?.textContent).toBe('† Extinct');
  });

  it('hides the photo room when no picture turns up', async () => {
    answer = Promise.resolve({});
    const side = setup(taxon());
    await answer;
    await Promise.resolve();
    expect(side.querySelector<HTMLElement>('.photo')?.hidden).toBe(true);
    expect(side.querySelector<HTMLElement>('.status-badge')?.hidden).toBe(true);
  });
});
