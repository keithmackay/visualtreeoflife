import { describe, expect, it, vi } from 'vitest';
import { cached, createColSource, toTaxon } from './col';

describe('toTaxon', () => {
  it('reads extinction from the dagger the tree endpoints put in the label', () => {
    const dodo = toTaxon({
      id: '4RKVF',
      parentId: '7773',
      name: 'Raphus cucullatus',
      rank: 'species',
      count: 0,
      childCount: 0,
      labelHtml: '†<i>Raphus cucullatus</i> (Linnaeus, 1758)',
    });
    expect(dodo.extinct).toBe(true);
    expect(toTaxon({ id: 'N', name: 'Animalia', labelHtml: 'Animalia' }).extinct).toBe(false);
  });

  it('defaults the fields the API leaves out', () => {
    expect(toTaxon({ id: 'x', name: 'X' })).toMatchObject({
      rank: 'unranked',
      speciesCount: 0,
      childCount: 0,
    });
  });
});

describe('cached', () => {
  it('asks once per URL and retries after a failure', async () => {
    const fetcher = vi
      .fn<(url: string) => Promise<unknown>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ok: true });
    const get = cached(fetcher);
    await expect(get('u')).rejects.toThrow('offline');
    await expect(get('u')).resolves.toEqual({ ok: true });
    await get('u');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('createColSource', () => {
  it('pages children and returns the lineage highest rank first', async () => {
    const urls: string[] = [];
    const source = createColSource(async (url) => {
      urls.push(url);
      if (url.includes('/children')) {
        return { total: 90, result: [{ id: 'c1', name: 'Child', rank: 'genus', count: 3, childCount: 3 }] };
      }
      return [
        { id: 's', name: 'Species', rank: 'species' },
        { id: 'g', name: 'Genus', rank: 'genus' },
      ];
    });
    const page = await source.children('P 1', 40, 40);
    expect(page.total).toBe(90);
    expect(page.taxa[0]).toMatchObject({ id: 'c1', speciesCount: 3 });
    expect(urls[0]).toContain('/tree/P%201/children?offset=40&limit=40');
    expect((await source.lineage('s')).map((t) => t.id)).toEqual(['g', 's']);
  });
});
