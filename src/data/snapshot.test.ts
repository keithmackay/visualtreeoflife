import { describe, expect, it, vi } from 'vitest';
import type { Page, TaxonSource } from '../types';
import { withSnapshot, type PackedTaxon, type Snapshot } from './snapshot';

const packed = (id: string, extinct: 0 | 1 = 0): PackedTaxon => [id, `Name ${id}`, 'class', '', extinct, 10, 2];
const livePage: Page = { total: 1, taxa: [{ id: 'live', name: 'Live', rank: 'order', extinct: false, speciesCount: 1, childCount: 0 }] };

function liveSource() {
  return {
    roots: vi.fn<TaxonSource['roots']>(async () => livePage),
    children: vi.fn<TaxonSource['children']>(async () => livePage),
    lineage: vi.fn<TaxonSource['lineage']>(async () => []),
  };
}

const snapshot: Snapshot = {
  release: 1,
  taken: '2027-01-01',
  roots: { total: 2, taxa: [packed('a'), packed('b', 1)] },
  children: {
    a: { total: 3, taxa: [packed('a1'), packed('a2'), packed('a3')] },
    // Only the first two of five are stored.
    b: { total: 5, taxa: [packed('b1'), packed('b2')] },
  },
};

describe('withSnapshot', () => {
  it('answers roots and stored children without the live source', async () => {
    const live = liveSource();
    const source = withSnapshot(live, async () => snapshot);
    const roots = await source.roots();
    expect(roots.taxa.map((t) => t.id)).toEqual(['a', 'b']);
    expect(roots.taxa[1]).toMatchObject({ extinct: true, speciesCount: 10, childCount: 2, authorship: undefined });
    const page = await source.children('a', 1, 40);
    expect(page).toMatchObject({ total: 3 });
    expect(page.taxa.map((t) => [t.id, t.parentId])).toEqual([['a2', 'a'], ['a3', 'a']]);
    expect(live.roots).not.toHaveBeenCalled();
    expect(live.children).not.toHaveBeenCalled();
  });

  it('goes live for a taxon outside the snapshot and for a page reaching past what is stored', async () => {
    const live = liveSource();
    const source = withSnapshot(live, async () => snapshot);
    expect((await source.children('zzz', 0, 40)).taxa[0]?.id).toBe('live');
    expect((await source.children('b', 0, 40)).taxa[0]?.id).toBe('live');
    expect((await source.children('b', 0, 2)).taxa.map((t) => t.id)).toEqual(['b1', 'b2']);
    expect(live.children).toHaveBeenCalledTimes(2);
  });

  it('falls back to the live source when the snapshot cannot be loaded, asking for it only once', async () => {
    const live = liveSource();
    const load = vi.fn(async (): Promise<Snapshot> => {
      throw new Error('404');
    });
    const source = withSnapshot(live, load);
    expect((await source.roots()).taxa[0]?.id).toBe('live');
    expect((await source.children('a', 0, 40)).taxa[0]?.id).toBe('live');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('keeps the live source\'s other members', () => {
    const live = { ...liveSource(), fetchJson: async () => ({}) };
    expect(withSnapshot(live, async () => snapshot).fetchJson).toBe(live.fetchJson);
  });
});
