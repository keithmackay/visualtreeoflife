import { describe, expect, it } from 'vitest';
import type { Taxon } from '../../types';
import { relate } from './ancestry';
import { commonName, groupName, ladder, pauseLabel, sentence } from './story';

const taxon = (id: string, rank: string, name = id): Taxon => ({
  id,
  name,
  rank,
  extinct: false,
  speciesCount: 0,
  childCount: 0,
});

const LIFE = taxon('life', 'root', 'Life');
const top = [
  taxon('animalia', 'kingdom', 'Animalia'),
  taxon('chordata', 'phylum', 'Chordata'),
  taxon('mammalia', 'class', 'Mammalia'),
  taxon('artiodactyla', 'order', 'Artiodactyla'),
];
const whale = [
  ...top,
  taxon('whippo', 'unranked', 'Whippomorpha'),
  taxon('balaenopteridae', 'family', 'Balaenopteridae'),
  taxon('balaenoptera', 'genus', 'Balaenoptera'),
  taxon('bmusculus', 'species', 'Balaenoptera musculus'),
];
const hippo = [
  ...top,
  taxon('hippopotamidae', 'family', 'Hippopotamidae'),
  taxon('hippopotamus', 'genus', 'Hippopotamus'),
  taxon('hamphibius', 'species', 'Hippopotamus amphibius'),
];

describe('sentence', () => {
  it('says which group they share and where they part ways, in rank terms only', () => {
    const text = sentence(relate(whale, hippo, LIFE), {
      a: 'blue whale',
      b: 'hippopotamus',
      common: 'even-toed ungulates',
    });
    expect(text).toBe(
      'The blue whale and the hippopotamus share the group even-toed ungulates (order Artiodactyla). ' +
        'They share 4 of their ranks and part ways just below the order.',
    );
    expect(text).not.toMatch(/evolved|million|years/);
  });

  it('names the level when both lines split at the same rank', () => {
    const text = sentence(relate(whale.filter((t) => t.id !== 'whippo'), hippo, LIFE), {});
    expect(text).toContain('Balaenoptera musculus and Hippopotamus amphibius share the order Artiodactyla.');
    expect(text).toContain('part ways at the family level');
  });

  it('explains taxa that meet only at the root, and viruses', () => {
    const banana = [taxon('plantae', 'kingdom', 'Plantae'), taxon('musa', 'species', 'Musa')];
    expect(sentence(relate(hippo, banana, LIFE), {})).toContain(
      'share no group below Life, the root of the tree: they part ways at the very top.',
    );
    const virus = [taxon('viruses', 'realm', 'Viruses'), taxon('sars', 'species', 'SARS-CoV-2')];
    expect(sentence(relate(virus, hippo, LIFE), {})).toContain(
      'The Catalogue of Life keeps viruses apart from cellular life',
    );
  });

  it('handles an ancestor and the same taxon twice', () => {
    expect(sentence(relate(top.slice(0, 3), hippo, LIFE), {})).toBe(
      'Hippopotamus amphibius belongs to the class Mammalia: it sits 4 steps below it.',
    );
    expect(sentence(relate(hippo, top.slice(0, 3), LIFE), {})).toBe(
      'Hippopotamus amphibius belongs to the class Mammalia: it sits 4 steps below it.',
    );
    expect(sentence(relate(hippo, hippo, LIFE), {})).toBe(
      'Both picks are Hippopotamus amphibius: a taxon shares every group with itself.',
    );
  });
});

describe('pauseLabel', () => {
  it('names the shared group, with its common name when known', () => {
    const r = relate(whale, hippo, LIFE);
    expect(pauseLabel(r, 'even-toed ungulates')).toBe('Both are even-toed ungulates: order Artiodactyla');
    expect(pauseLabel(r)).toBe('Both in order Artiodactyla');
    expect(pauseLabel(relate(hippo, [taxon('plantae', 'kingdom')], LIFE))).toBe(
      'They meet only at Life, the root',
    );
  });
});

describe('ladder', () => {
  it('merges the shared ranks, marks the split and pairs the rest by rank', () => {
    const rows = ladder(relate(whale, hippo, LIFE));
    expect(rows.filter((r) => r.kind === 'shared').map((r) => r.shared?.name)).toEqual([
      'Animalia',
      'Chordata',
      'Mammalia',
      'Artiodactyla',
    ]);
    const split = rows.findIndex((r) => r.kind === 'split');
    expect(split).toBe(4);
    expect(rows.slice(split + 1).map((r) => [r.rank, r.a?.name, r.b?.name])).toEqual([
      ['unranked', 'Whippomorpha', undefined],
      ['family', 'Balaenopteridae', 'Hippopotamidae'],
      ['genus', 'Balaenoptera', 'Hippopotamus'],
      ['species', 'Balaenoptera musculus', 'Hippopotamus amphibius'],
    ]);
  });

  it('puts a rank only one side has on its own row, whichever side has it', () => {
    const rows = ladder(relate(hippo, whale, LIFE)).filter((r) => r.kind === 'apart');
    expect(rows[0]).toMatchObject({ rank: 'unranked', a: undefined, b: { name: 'Whippomorpha' } });
  });

  it('has no split row for the same taxon twice', () => {
    const rows = ladder(relate(hippo, hippo, LIFE));
    expect(rows.every((r) => r.kind === 'shared')).toBe(true);
    expect(rows).toHaveLength(7);
  });
});

describe('groupName', () => {
  it('turns a Wikipedia title for a group into a plural common name, or nothing', () => {
    expect(groupName('Even-toed ungulate', 'Artiodactyla')).toBe('even-toed ungulates');
    expect(groupName('Mammal', 'Mammalia')).toBe('mammals');
    expect(groupName('Fish', 'Pisces')).toBe('fishes');
    expect(groupName('Butterfly', 'Lepidoptera')).toBe('butterflies');
    expect(groupName('Primates', 'Primates')).toBeUndefined();
    expect(groupName('Musa (plant)', 'Musa')).toBeUndefined();
    expect(groupName(undefined, 'Musa')).toBeUndefined();
  });
});

describe('wording', () => {
  it('leaves a plural alone', () => {
    expect(groupName('Molluscs', 'Mollusca')).toBe('molluscs');
    expect(groupName('Mammals', 'Mammalia')).toBe('mammals');
    expect(groupName('Ray-finned Fishes', 'Actinopterygii')).toBe('Ray-finned Fishes');
    expect(groupName('Bacteria', 'Bacillati')).toBe('bacteria');
    expect(groupName('Octopus', 'Octopodidae')).toBe('octopuses');
    expect(groupName('Grass', 'Poaceae')).toBe('grasses');
  });

  it('never lowers half of a name in title case', () => {
    const text = sentence(relate(whale, hippo, LIFE), { a: 'Rex Sole', b: 'Red Junglefowl', common: 'molluscs' });
    expect(text).toContain('The Rex Sole and the Red Junglefowl share the group molluscs (');
    expect(sentence(relate(whale, hippo, LIFE), { a: 'Human', b: 'Blue whale' })).toContain(
      'The human and the blue whale share',
    );
  });
});

describe('commonName', () => {
  it('drops a disambiguation in brackets and a title that only repeats the scientific name', () => {
    expect(commonName('Blue whale', 'Balaenoptera musculus')).toBe('Blue whale');
    expect(commonName('Quercus robur', 'Quercus robur')).toBeUndefined();
    expect(commonName('Octopus (genus)', 'Octopus')).toBeUndefined();
  });
});
