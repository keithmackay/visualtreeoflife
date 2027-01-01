import { describe, expect, it } from 'vitest';
import type { Taxon } from '../../types';
import { relate, routeOf } from './ancestry';

const taxon = (id: string, rank: string, name = id): Taxon => ({
  id,
  name,
  rank,
  extinct: false,
  speciesCount: 0,
  childCount: 0,
});

const LIFE = taxon('life', 'root', 'Life');
const animalia = taxon('animalia', 'kingdom', 'Animalia');
const chordata = taxon('chordata', 'phylum', 'Chordata');
const mammalia = taxon('mammalia', 'class', 'Mammalia');
const artiodactyla = taxon('artiodactyla', 'order', 'Artiodactyla');
const whales = [
  animalia,
  chordata,
  mammalia,
  artiodactyla,
  taxon('balaenopteridae', 'family'),
  taxon('balaenoptera', 'genus'),
  taxon('bmusculus', 'species', 'Balaenoptera musculus'),
];
const hippos = [
  animalia,
  chordata,
  mammalia,
  artiodactyla,
  taxon('hippopotamidae', 'family'),
  taxon('hippopotamus', 'genus'),
  taxon('hamphibius', 'species', 'Hippopotamus amphibius'),
];
const banana = [
  taxon('plantae', 'kingdom', 'Plantae'),
  taxon('tracheophyta', 'phylum'),
  taxon('musa', 'genus'),
  taxon('macuminata', 'species', 'Musa acuminata'),
];
const virus = [taxon('viruses', 'realm', 'Viruses'), taxon('sars', 'species', 'SARS-CoV-2')];

describe('relate', () => {
  it('finds the deepest shared group and the two paths that leave it', () => {
    const r = relate(whales, hippos, LIFE);
    expect(r.kind).toBe('apart');
    expect(r.common.id).toBe('artiodactyla');
    expect(r.shared.map((t) => t.id)).toEqual(['animalia', 'chordata', 'mammalia', 'artiodactyla']);
    expect(r.up.map((t) => t.id)).toEqual(['balaenopteridae', 'balaenoptera', 'bmusculus']);
    expect(r.down.map((t) => t.id)).toEqual(['hippopotamidae', 'hippopotamus', 'hamphibius']);
    expect(r.splitRanks).toEqual(['family', 'family']);
    expect(r.steps).toBe(6);
  });

  it('meets at the root, Life, when nothing is shared', () => {
    const r = relate(whales, banana, LIFE);
    expect(r.kind).toBe('apart');
    expect(r.common).toBe(LIFE);
    expect(r.shared).toEqual([]);
    expect(r.up).toHaveLength(7);
    expect(r.down).toHaveLength(4);
    expect(r.splitRanks).toEqual(['kingdom', 'kingdom']);
    expect(r.steps).toBe(11);
  });

  it('treats viruses like any other top-level group', () => {
    const r = relate(virus, hippos, LIFE);
    expect(r.common).toBe(LIFE);
    expect(r.splitRanks).toEqual(['realm', 'kingdom']);
  });

  it('knows when one taxon is an ancestor of the other, either way round', () => {
    const above = relate(whales.slice(0, 3), whales, LIFE);
    expect(above.kind).toBe('a-contains-b');
    expect(above.common.id).toBe('mammalia');
    expect(above.up).toEqual([]);
    expect(above.down.map((t) => t.id)).toEqual(whales.slice(3).map((t) => t.id));
    expect(above.steps).toBe(4);

    const below = relate(whales, whales.slice(0, 3), LIFE);
    expect(below.kind).toBe('b-contains-a');
    expect(below.down).toEqual([]);
    expect(below.up).toHaveLength(4);
  });

  it('answers a taxon against itself with no steps', () => {
    const r = relate(whales, whales, LIFE);
    expect(r.kind).toBe('same');
    expect(r.common.id).toBe('bmusculus');
    expect(r.steps).toBe(0);
    expect(r.splitRanks).toEqual([undefined, undefined]);
  });

  it('accepts lineages that already start at the root', () => {
    const r = relate([LIFE, ...whales], hippos, LIFE);
    expect(r.common.id).toBe('artiodactyla');
    expect(r.shared).toHaveLength(4);
  });

  it('rejects an empty lineage', () => {
    expect(() => relate([], hippos, LIFE)).toThrow();
  });
});

describe('routeOf', () => {
  it('runs from the first taxon up to the shared group and down to the second', () => {
    const r = relate(whales, hippos, LIFE);
    expect(routeOf(r).map((t) => t.id)).toEqual([
      'bmusculus',
      'balaenoptera',
      'balaenopteridae',
      'artiodactyla',
      'hippopotamidae',
      'hippopotamus',
      'hamphibius',
    ]);
    expect(routeOf(relate(whales, whales, LIFE)).map((t) => t.id)).toEqual(['bmusculus']);
  });
});
