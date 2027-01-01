import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bus } from '../bus';
import type { Enrichment } from '../data/enrich';
import type { App, Taxon, TreeNode } from '../types';

let answer: Promise<Enrichment>;
const asked: string[] = [];
vi.mock('../data/enrich', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/enrich')>()),
  enrich: (t: Taxon) => {
    asked.push(t.id);
    return answer;
  },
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

function setup(t: Taxon, select = true) {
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
  if (select) bus.emit('select', node);
  return Object.assign(side, { bus, node });
}

beforeEach(() => {
  asked.length = 0;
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

  it('gives extinct taxa one Extinct badge at once, not a second chip among the facts', () => {
    answer = new Promise(() => {});
    const side = setup(taxon({ name: 'Raphus cucullatus', extinct: true }));
    const badge = side.querySelector('.status-badge.status-extinct');
    expect(badge?.textContent).toContain('Extinct');
    expect(side.querySelector('.facts .status-extinct')).toBeNull();
    expect(side.textContent?.match(/Extinct/g)).toHaveLength(1);
  });

  it('hides the photo room when no picture turns up', async () => {
    answer = Promise.resolve({});
    const side = setup(taxon());
    await answer;
    await Promise.resolve();
    expect(side.querySelector<HTMLElement>('.photo')?.hidden).toBe(true);
    expect(side.querySelector<HTMLElement>('.status-badge')?.hidden).toBe(true);
  });

  describe('hover', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('asks for a taxon only after the pointer rests on it, and not when it moves on', () => {
      answer = new Promise(() => {});
      const side = setup(taxon(), false);
      const other = { ...side.node, taxon: taxon({ id: 'o', name: 'Other one' }) } as TreeNode;
      side.bus.emit('hover', side.node);
      vi.advanceTimersByTime(50);
      side.bus.emit('hover', other);
      vi.advanceTimersByTime(50);
      expect(asked).toEqual([]);
      vi.advanceTimersByTime(100);
      expect(asked).toEqual(['o']);
    });

    it('does not ask when the pointer leaves before the pause', () => {
      answer = new Promise(() => {});
      const side = setup(taxon(), false);
      side.bus.emit('hover', side.node);
      vi.advanceTimersByTime(60);
      side.bus.emit('hover', null);
      vi.advanceTimersByTime(1000);
      expect(asked).toEqual([]);
    });

    it('asks once the pointer rests on a taxon', () => {
      answer = new Promise(() => {});
      const side = setup(taxon(), false);
      side.bus.emit('hover', side.node);
      vi.advanceTimersByTime(200);
      expect(asked).toEqual(['t']);
    });
  });
});
