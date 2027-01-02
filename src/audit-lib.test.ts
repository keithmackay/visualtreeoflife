import { describe, expect, it } from 'vitest';
import {
  compareLineages,
  diffChildren,
  gbifDifferences,
  mulberry32,
  normalizeEntry,
  pickSample,
} from '../scripts/audit-lib.mjs';

const t = (id: string, name: string, extra = {}) => ({
  id, name, rank: 'order', extinct: false, speciesCount: 10, childCount: 2, ...extra,
});

describe('normalizeEntry', () => {
  it('reads a live tree entry the way the snapshot packs it', () => {
    expect(normalizeEntry({ id: 'A', name: 'Aa', rank: 'class', count: 5, childCount: 1, labelHtml: '† Aa' })).toEqual({
      id: 'A', name: 'Aa', rank: 'class', extinct: true, speciesCount: 5, childCount: 1,
    });
    expect(normalizeEntry({ id: 'B', name: 'Bb' })).toEqual({
      id: 'B', name: 'Bb', rank: 'unranked', extinct: false, speciesCount: 0, childCount: 0,
    });
  });
  it('reads a packed snapshot taxon', () => {
    expect(normalizeEntry(['A', 'Aa', 'class', '', 1, 5, 1])).toEqual({
      id: 'A', name: 'Aa', rank: 'class', extinct: true, speciesCount: 5, childCount: 1,
    });
  });
});

describe('diffChildren', () => {
  it('finds nothing when the lists agree, whatever their order', () => {
    const a = [t('1', 'One'), t('2', 'Two')];
    expect(diffChildren(a, [a[1]!, a[0]!])).toEqual({ added: [], removed: [], changed: [], same: true });
  });
  it('reports added, removed and changed taxa, naming the fields', () => {
    const stored = [t('1', 'One'), t('2', 'Two'), t('3', 'Three')];
    const live = [t('1', 'Uno', { speciesCount: 11 }), t('3', 'Three'), t('4', 'Four')];
    const d = diffChildren(stored, live);
    expect(d.same).toBe(false);
    expect(d.added.map((x) => x.id)).toEqual(['4']);
    expect(d.removed.map((x) => x.id)).toEqual(['2']);
    expect(d.changed).toEqual([
      { id: '1', name: 'One', fields: { name: ['One', 'Uno'], speciesCount: [10, 11] } },
    ]);
  });
  it('sees a flipped extinct flag and rank', () => {
    const d = diffChildren([t('1', 'One')], [t('1', 'One', { extinct: true, rank: 'family' })]);
    expect(Object.keys(d.changed[0]!.fields).sort()).toEqual(['extinct', 'rank']);
  });
});

describe('compareLineages', () => {
  const p = (...ids: string[]) => ids.map((id) => ({ id, name: id.toUpperCase(), rank: 'x' }));
  it('accepts identical paths', () => {
    expect(compareLineages(p('a', 'b', 'c'), p('a', 'b', 'c'))).toEqual({ ok: true, differences: [] });
  });
  it('flags a different id at a position', () => {
    const r = compareLineages(p('a', 'b', 'c'), p('a', 'x', 'c'));
    expect(r.ok).toBe(false);
    expect(r.differences).toEqual([{ index: 1, ours: p('b')[0], theirs: p('x')[0] }]);
  });
  it('flags a missing and an extra rank', () => {
    const r = compareLineages(p('a', 'b'), p('a', 'b', 'c'));
    expect(r.differences).toEqual([{ index: 2, ours: null, theirs: p('c')[0] }]);
    expect(compareLineages(p('a', 'b', 'c'), p('a', 'b')).differences[0]).toMatchObject({ index: 2, theirs: null });
  });
  it('flags the same ids in a different order', () => {
    expect(compareLineages(p('a', 'b'), p('b', 'a')).ok).toBe(false);
  });
});

describe('mulberry32 and pickSample', () => {
  it('repeats for the same seed and differs for another', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const c = mulberry32(8);
    const xs = [a(), a(), a()];
    expect(xs).toEqual([b(), b(), b()]);
    expect(xs).not.toEqual([c(), c(), c()]);
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  it('always includes the required items and fills to n without repeats', () => {
    const items = Array.from({ length: 100 }, (_, i) => `id${i}`);
    const s = pickSample(items, 20, mulberry32(1), ['id5', 'id99']);
    expect(s).toHaveLength(20);
    expect(new Set(s).size).toBe(20);
    expect(s).toContain('id5');
    expect(s).toContain('id99');
    expect(pickSample(items, 20, mulberry32(1), ['id5', 'id99'])).toEqual(s);
  });
  it('returns everything when n is at least the population, and ignores unknown required ids', () => {
    expect(pickSample(['a', 'b'], 5, mulberry32(1), ['zz']).sort()).toEqual(['a', 'b']);
  });
});

describe('gbifDifferences', () => {
  const col = [
    { rank: 'kingdom', name: 'Animalia' }, { rank: 'phylum', name: 'Chordata' },
    { rank: 'class', name: 'Mammalia' }, { rank: 'order', name: 'Primates' },
    { rank: 'family', name: 'Hominidae' }, { rank: 'genus', name: 'Homo' },
  ];
  it('lists only the ranks where the two authorities disagree', () => {
    const gbif = { kingdom: 'Animalia', phylum: 'Chordata', class: 'Mammalia', order: 'Primates', family: 'Hominidae', genus: 'Pan' };
    expect(gbifDifferences(col, gbif)).toEqual([{ rank: 'genus', col: 'Homo', gbif: 'Pan' }]);
  });
  it('treats a rank one side lacks as a difference', () => {
    expect(gbifDifferences(col, { kingdom: 'Animalia' }).map((d) => d.rank)).toEqual([
      'phylum', 'class', 'order', 'family', 'genus',
    ]);
  });
  it('does not count a rank both lack', () => {
    expect(gbifDifferences([], {})).toEqual([]);
  });
});
