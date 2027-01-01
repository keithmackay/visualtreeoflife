import { describe, expect, it } from 'vitest';
import { searchTaxa } from './search';

const result = (id: string, name: string, extinct = false) => ({
  usage: {
    id,
    parentId: 'p',
    extinct,
    name: { scientificName: name, rank: 'species' },
  },
  classification: [
    { id: 'k', name: 'Animalia' },
    { id, name },
  ],
});

describe('searchTaxa', () => {
  it('interleaves scientific and common-name hits without duplicates', async () => {
    const urls: string[] = [];
    const hits = await searchTaxa(async (url) => {
      urls.push(url);
      return url.includes('type=PREFIX')
        ? {
            result: [result('1', 'Panthera tigris'), result('2', 'Panthera tigris tigris')],
          }
        : {
            result: [result('1', 'Panthera tigris'), result('3', 'Oliva tigrina', true)],
          };
    }, ' tiger ');
    expect(hits.map((h) => h.taxon.id)).toEqual(['1', '2', '3']);
    expect(hits[0]?.lineage).toEqual(['Animalia']);
    expect(hits[2]?.taxon.extinct).toBe(true);
    expect(urls.every((u) => u.includes('q=tiger&'))).toBe(true);
  });

  it('ranks an exact name first, then higher ranks before lower ones', async () => {
    const ranked = (id: string, name: string, rank: string) => ({
      usage: { id, name: { scientificName: name, rank } },
      classification: [{ id, name }],
    });
    const hits = await searchTaxa(
      async (url) => ({
        result: url.includes('PREFIX')
          ? [
              ranked('1', 'Quercus robur', 'species'),
              ranked('2', 'Quercus', 'genus'),
              ranked('3', 'Quercetum', 'family'),
              ranked('4', 'Oak', 'species'),
            ]
          : [],
      }),
      'oak',
    );
    expect(hits.map((h) => h.taxon.id)).toEqual(['4', '3', '2', '1']);
  });

  it('answers what one search found when the other fails, and nothing for a blank query', async () => {
    const hits = await searchTaxa(async (url) => {
      if (url.includes('VERNACULAR')) throw new Error('offline');
      return { result: [result('1', 'Raphus cucullatus')] };
    }, 'raphus');
    expect(hits).toHaveLength(1);
    expect(await searchTaxa(async () => ({}), '  ')).toEqual([]);
  });
});
