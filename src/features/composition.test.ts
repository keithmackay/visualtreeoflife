import { describe, expect, it } from 'vitest';
import { TreeModel } from '../tree/model';
import type { Taxon, TaxonSource, TreeNode } from '../types';
import {
  describeComposition,
  extinctSplit,
  rankGloss,
  selectChild,
  topWithOthers,
} from './composition';

const t = (name: string, speciesCount: number, extinct = false, rank = 'order'): Taxon => ({
  id: name,
  name,
  rank,
  extinct,
  speciesCount,
  childCount: 0,
});

describe('topWithOthers', () => {
  it('sorts by species count and keeps everything when there are few', () => {
    const { bars, others } = topWithOthers([t('a', 1), t('b', 5), t('c', 3)], 8);
    expect(bars.map((b) => b.name)).toEqual(['b', 'c', 'a']);
    expect(others).toBeNull();
  });

  it('sums the rest as others and gives shares of the whole', () => {
    const kids = Array.from({ length: 10 }, (_, i) => t(`k${i}`, 10 - i));
    const { bars, others, total } = topWithOthers(kids, 8);
    expect(bars).toHaveLength(8);
    expect(total).toBe(55);
    expect(others).toMatchObject({ count: 3, taxa: 2 });
    expect(bars[0]!.share).toBeCloseTo(10 / 55);
    expect(others!.share).toBeCloseTo(3 / 55);
  });

  it('gives zero shares when nothing has a count', () => {
    const { bars, total } = topWithOthers([t('a', 0)], 8);
    expect(total).toBe(0);
    expect(bars[0]!.share).toBe(0);
  });

  it('does not mutate its input', () => {
    const kids = [t('a', 1), t('b', 2)];
    topWithOthers(kids, 8);
    expect(kids[0]!.name).toBe('a');
  });
});

describe('describeComposition', () => {
  const parent = t('Insecta', 100, false, 'class');
  it('names the biggest child and its share', () => {
    const { bars, total } = topWithOthers([t('Coleoptera', 38), t('Diptera', 62)], 8);
    expect(describeComposition(parent, bars, total)).toBe(
      'Diptera makes up 62% of the species listed in Insecta.',
    );
  });
  it('says less than 1% for tiny shares', () => {
    const { bars, total } = topWithOthers([t('Big', 10000), t('Tiny', 1)], 8);
    expect(describeComposition(parent, [bars[1]!], total)).toContain('less than 1%');
  });
  it('handles no counts and no children', () => {
    expect(describeComposition(parent, [], 0)).toMatch(/no species counts/i);
  });
  it('handles a single child', () => {
    const { bars, total } = topWithOthers([t('Only', 4)], 8);
    expect(describeComposition(parent, bars, total)).toBe('Insecta has one group listed, Only.');
  });
});

describe('extinctSplit', () => {
  it('counts living and extinct children', () => {
    const s = extinctSplit([t('a', 1), t('b', 1, true), t('c', 1, true), t('d', 1)]);
    expect(s).toEqual({ living: 2, extinct: 2, total: 4, extinctShare: 0.5 });
  });
  it('is zero for no children', () => {
    expect(extinctSplit([]).extinctShare).toBe(0);
  });
});

describe('rankGloss', () => {
  it('explains the main ranks', () => {
    for (const r of [
      'domain',
      'kingdom',
      'phylum',
      'class',
      'order',
      'family',
      'genus',
      'species',
    ]) {
      expect(rankGloss(r)).not.toBe(rankGloss('zzz'));
    }
  });
  it('explains in-between ranks from their main rank', () => {
    expect(rankGloss('subphylum')).toMatch(/phylum/);
    expect(rankGloss('superfamily')).toMatch(/famil/);
    expect(rankGloss('tribe')).toMatch(/genera|genus/);
    expect(rankGloss('infraclass')).toMatch(/class/);
  });
  it('has generic glosses for unusual ranks', () => {
    expect(rankGloss('parvphylum')).toMatch(/phylum/);
    expect(rankGloss('megaclass')).toMatch(/class/);
    expect(rankGloss('unranked')).toMatch(/no formal rank/i);
    expect(rankGloss('whatever')).toMatch(/\S/);
  });
});

describe('feature registration', () => {
  it('is found by the loader main.ts uses and exports install', () => {
    const found = import.meta.glob(['./*.ts', '!./*.test.ts'], { eager: true }) as Record<
      string,
      { install?: unknown }
    >;
    expect(typeof found['./composition.ts']?.install).toBe('function');
  });
});

describe('selectChild', () => {
  const kid = (id: string, parentId: string): Taxon => ({ ...t(id, 1), parentId });

  it('pages the parent in and opens it so a child beyond the first page is in the model', async () => {
    const all = Array.from({ length: 100 }, (_, i) => kid(`k${i}`, 'p'));
    const p: Taxon = { ...t('p', 100), childCount: 100 };
    const source: TaxonSource = {
      roots: async () => ({ taxa: [p], total: 1 }),
      children: async (_id, offset, limit) => ({
        taxa: all.slice(offset, offset + limit),
        total: all.length,
      }),
      lineage: async () => [],
    };
    const model = new TreeModel(source);
    await model.loadMore(model.root);
    const parent = model.get('p')!;
    expect(model.get('k90')).toBeUndefined();
    let seen: TreeNode | undefined;
    const focusTaxon = async (id: string): Promise<TreeNode> => {
      seen = model.get(id);
      return seen!;
    };
    await selectChild({ model, focusTaxon }, parent, 'k90');
    expect(seen).toBeDefined();
    expect(parent.expanded).toBe(true);
  });
});
