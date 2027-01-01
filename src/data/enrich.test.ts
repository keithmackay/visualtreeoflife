import { describe, expect, it } from 'vitest';
import type { Taxon } from '../types';
import { conservationFromIucn, conservationLabel, createEnricher, formatLicense, kingdomOf } from './enrich';

const taxon = (id: string, name: string, extinct = false, rank = 'species'): Taxon => ({
  id,
  name,
  rank,
  extinct,
  speciesCount: 1,
  childCount: 0,
});

type Answers = Record<string, unknown>;

/** A fetcher answering by URL fragment; records every URL asked. */
function fakeFetch(answers: Answers) {
  const urls: string[] = [];
  const fetchJson = async (url: string): Promise<unknown> => {
    urls.push(url);
    const key = Object.keys(answers).find((k) => url.includes(k));
    if (key === undefined) throw new Error(`no answer for ${url}`);
    const answer = answers[key];
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { urls, fetchJson };
}

const instant = { sleep: async () => {}, now: () => 0 };

const tiger = {
  results: [
    { name: 'Panthera tigris tigris', preferred_common_name: 'Bengal tiger' },
    {
      name: 'Panthera tigris',
      preferred_common_name: 'Tiger',
      default_photo: {
        medium_url: 'https://inat/tiger.jpg',
        attribution: '(c) Someone, some rights reserved (CC BY-NC)',
        license_code: 'cc-by-nc',
      },
      conservation_status: { status: 'en' },
      extinct: false,
      wikipedia_url: 'https://en.wikipedia.org/wiki/Tiger',
    },
  ],
};
const TIGER_ON_COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/thumb/t/tiger.jpg';
const wiki = {
  type: 'standard',
  title: 'Tiger',
  extract: 'The tiger is a big cat.',
  thumbnail: { source: TIGER_ON_COMMONS },
  content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Tiger' } },
};

describe('conservationFromIucn', () => {
  it('maps the IUCN codes', () => {
    expect(conservationFromIucn('ex')).toBe('extinct');
    expect(conservationFromIucn('EW')).toBe('extinct-in-wild');
    expect(conservationFromIucn('cr')).toBe('critically-endangered');
    expect(conservationFromIucn('en')).toBe('endangered');
    expect(conservationFromIucn('vu')).toBe('vulnerable');
    expect(conservationFromIucn('nt')).toBe('near-threatened');
    expect(conservationFromIucn('lc')).toBe('least-concern');
    expect(conservationFromIucn('dd')).toBeUndefined();
    expect(conservationFromIucn(undefined)).toBeUndefined();
  });

  it('has full words for every status', () => {
    expect(conservationLabel('critically-endangered')).toBe('Critically endangered');
    expect(conservationLabel('extinct-in-wild')).toBe('Extinct in the wild');
  });
});

describe('formatLicense', () => {
  it('writes Creative Commons codes readably', () => {
    expect(formatLicense('cc-by-nc')).toBe('CC BY-NC');
    expect(formatLicense('cc0')).toBe('CC0');
    expect(formatLicense(null)).toBeUndefined();
  });
});

describe('enrich', () => {
  it('merges iNaturalist and Wikipedia: status and photo from iNaturalist, summary from Wikipedia', async () => {
    const { fetchJson, urls } = fakeFetch({ 'inaturalist.org': tiger, 'wikipedia.org': wiki });
    const enrich = createEnricher({ fetchJson, ...instant });
    const result = await enrich(taxon('t', 'Panthera tigris'));
    expect(result).toMatchObject({
      commonName: 'Tiger',
      summary: 'The tiger is a big cat.',
      imageUrl: 'https://inat/tiger.jpg',
      imageCredit: '(c) Someone, some rights reserved (CC BY-NC)',
      imageLicense: 'CC BY-NC',
      conservation: 'endangered',
      iucn: 'EN',
    });
    expect(urls.some((u) => u.includes('q=Panthera%20tigris&per_page=30'))).toBe(true);
    expect(urls.some((u) => u.includes('checklistbank'))).toBe(false);
  });

  it('only accepts the result whose name equals the taxon name exactly', async () => {
    const { fetchJson } = fakeFetch({
      'inaturalist.org': {
        results: [{ name: 'Panthera tigris altaica', conservation_status: { status: 'cr' } }],
      },
      'wikipedia.org': wiki,
      '/info': { vernacularNames: [] },
    });
    const enrich = createEnricher({ fetchJson, ...instant });
    const result = await enrich(taxon('t', 'Panthera tigris'));
    expect(result.conservation).toBeUndefined();
    expect(result.imageUrl).toBe(TIGER_ON_COMMONS);
  });

  it("falls back to Wikipedia's picture and marks extinct taxa", async () => {
    const { fetchJson } = fakeFetch({
      'inaturalist.org': { results: [{ name: 'Raphus cucullatus', extinct: true }] },
      'wikipedia.org': wiki,
    });
    const enrich = createEnricher({ fetchJson, ...instant });
    const result = await enrich(taxon('d', 'Raphus cucullatus'));
    expect(result.imageUrl).toBe(TIGER_ON_COMMONS);
    expect(result.conservation).toBe('extinct');
  });

  it('takes the Catalogue of Life English common name only when the others give none', async () => {
    const info = {
      vernacularNames: [
        { vernacularName: 'Tigre', language: 'fra' },
        { vernacularName: 'Sumatran tiger', language: 'eng' },
      ],
    };
    const bare = fakeFetch({
      'inaturalist.org': { results: [] },
      'wikipedia.org': { type: 'standard', title: 'Panthera tigris sumatrae' },
      '/taxon/s/info': info,
    });
    const result = await createEnricher({ fetchJson: bare.fetchJson, ...instant })(
      taxon('s', 'Panthera tigris sumatrae'),
    );
    expect(result.commonName).toBe('Sumatran tiger');

    const rich = fakeFetch({ 'inaturalist.org': tiger, 'wikipedia.org': wiki, '/info': info });
    await createEnricher({ fetchJson: rich.fetchJson, ...instant })(taxon('t', 'Panthera tigris'));
    expect(rich.urls.some((u) => u.includes('/info'))).toBe(false);
  });

  describe('namesakes', () => {
    const article = (title: string, description: string, extract: string) => ({
      type: 'standard',
      title,
      description,
      extract,
      content_urls: { desktop: { page: `https://en.wikipedia.org/wiki/${title.replace(/ /g, '_')}` } },
    });
    const king = article(
      'Danaus',
      'King of Libya in Greek mythology',
      'In Greek mythology, Danaus was the king of Libya. His myth is a foundation legend of Argos.',
    );
    const butterflies = article(
      'Danaus (butterfly)',
      'Genus of butterflies',
      'Danaus, commonly called tigers, milkweeds, monarchs, wanderers, and queens, is a genus of butterflies.',
    );
    const genus = taxon('d', 'Danaus', false, 'genus');
    const inatDanaus = {
      name: 'Danaus',
      rank: 'genus',
      iconic_taxon_name: 'Insecta',
      preferred_common_name: 'Tiger Milkweed Butterflies',
    };

    it('turns down an article on something else and follows the one iNaturalist links', async () => {
      const { fetchJson } = fakeFetch({
        'summary/Danaus_(butterfly)': butterflies,
        'summary/Danaus': king,
        'inaturalist.org': {
          results: [{ ...inatDanaus, wikipedia_url: 'http://en.wikipedia.org/wiki/Danaus_(butterfly)' }],
        },
      });
      const result = await createEnricher({ fetchJson, ...instant })(genus);
      expect(result.summary).toContain('genus of butterflies');
      expect(result.url).toBe('https://en.wikipedia.org/wiki/Danaus_(butterfly)');
      expect(result.commonName).toBe('Tiger Milkweed Butterflies');
    });

    it('tries "(genus)" when nothing is linked, and a title in brackets is no common name', async () => {
      const { fetchJson } = fakeFetch({
        'summary/Danaus_(genus)': { ...butterflies, title: 'Danaus (genus)' },
        'summary/Danaus': king,
        'inaturalist.org': { results: [] },
        '/info': { vernacularNames: [] },
      });
      const result = await createEnricher({ fetchJson, ...instant })(genus);
      expect(result.summary).toContain('genus of butterflies');
      expect(result.commonName).toBeUndefined();
    });

    it('says nothing, and links nowhere, rather than describe the king', async () => {
      const { fetchJson } = fakeFetch({
        'summary/Danaus_(genus)': new Error('404'),
        'summary/Danaus': king,
        'inaturalist.org': { results: [{ ...inatDanaus, wikipedia_url: 'https://en.wikipedia.org/wiki/Danaus' }] },
      });
      const result = await createEnricher({ fetchJson, ...instant })(genus);
      expect(result.summary).toBeUndefined();
      expect(result.url).toBeUndefined();
      expect(result.commonName).toBe('Tiger Milkweed Butterflies');
    });

    it('accepts an article under a common name that gives the scientific one', async () => {
      const { fetchJson } = fakeFetch({
        'summary/Coleoptera': article('Beetle', 'Order of insects', 'Beetles are insects that form the order Coleoptera.'),
        'inaturalist.org': { results: [] },
      });
      const result = await createEnricher({ fetchJson, ...instant })(taxon('c', 'Coleoptera', false, 'order'));
      expect(result).toMatchObject({ commonName: 'Beetle', summary: expect.stringContaining('Coleoptera') });
    });

    it('takes the phylum of worms, not the genus of bugs', async () => {
      const bugs = { name: 'Acanthocephala', rank: 'genus', preferred_common_name: 'Spine-headed Bugs' };
      const worms = { name: 'Acanthocephala', rank: 'phylum', preferred_common_name: 'Thorny-headed Worms' };
      const phylum = taxon('a', 'Acanthocephala', false, 'phylum');
      const ask = (results: unknown[]) =>
        createEnricher({ ...fakeFetch({ 'inaturalist.org': { results }, '/info': {} }), ...instant })(phylum);
      expect((await ask([bugs, worms])).commonName).toBe('Thorny-headed Worms');
      expect((await ask([bugs])).commonName).toBeUndefined();
    });

    it('does not mind the sources ranking a group differently', async () => {
      const { fetchJson } = fakeFetch({
        'inaturalist.org': { results: [{ name: 'Ammonoidea', rank: 'subclass', preferred_common_name: 'Ammonites' }] },
      });
      const result = await createEnricher({ fetchJson, ...instant })(taxon('m', 'Ammonoidea', true, 'order'));
      expect(result.commonName).toBe('Ammonites');
    });

    it('keeps a plant and an animal of the same name apart', async () => {
      const gannets = { name: 'Morus', rank: 'genus', iconic_taxon_name: 'Aves', preferred_common_name: 'Gannets' };
      const mulberries = { name: 'Morus', rank: 'genus', iconic_taxon_name: 'Plantae', preferred_common_name: 'Mulberries' };
      const ask = (kingdom?: string) =>
        createEnricher({ ...fakeFetch({ 'inaturalist.org': { results: [gannets, mulberries] } }), ...instant })(
          taxon('m', 'Morus', false, 'genus'),
          kingdom,
        );
      expect((await ask('Plantae')).commonName).toBe('Mulberries');
      expect((await ask('Animalia')).commonName).toBe('Gannets');
      expect(kingdomOf([taxon('e', 'Eukaryota', false, 'domain'), taxon('p', 'Plantae', false, 'kingdom')])).toBe('Plantae');
    });
  });

  describe('photo rights', () => {
    const whale = (license_code: string | null) => ({
      results: [
        {
          name: 'Balaenoptera musculus',
          default_photo: { medium_url: 'https://inat/whale.jpg', attribution: '(c) Someone', license_code },
        },
      ],
    });
    const ask = (license: string | null, source: string) =>
      createEnricher({
        ...fakeFetch({ 'inaturalist.org': whale(license), 'wikipedia.org': { ...wiki, thumbnail: { source } } }),
        ...instant,
      })(taxon('w', 'Balaenoptera musculus'));

    it('does not show an all-rights-reserved photo: a Wikimedia Commons one stands in, credited', async () => {
      const result = await ask(null, TIGER_ON_COMMONS);
      expect(result.imageUrl).toBe(TIGER_ON_COMMONS);
      expect(result.imageCredit).toContain('Wikipedia');
      expect(result.imageLicense).toBeUndefined();
    });

    it("shows none at all when Wikipedia's own picture may be fair use", async () => {
      const result = await ask(null, 'https://upload.wikimedia.org/wikipedia/en/w/whale.jpg');
      expect(result.imageUrl).toBeUndefined();
      expect(result.imageCredit).toBeUndefined();
    });

    it('keeps open licences', async () => {
      expect((await ask('cc0', TIGER_ON_COMMONS)).imageUrl).toBe('https://inat/whale.jpg');
      expect((await ask('cc-by-nc-sa', TIGER_ON_COMMONS)).imageUrl).toBe('https://inat/whale.jpg');
    });
  });

  it('survives failing sources', async () => {
    const { fetchJson } = fakeFetch({
      'inaturalist.org': new Error('offline'),
      'wikipedia.org': wiki,
      '/info': new Error('offline'),
    });
    const result = await createEnricher({ fetchJson, ...instant })(taxon('t', 'Panthera tigris'));
    expect(result.summary).toBe('The tiger is a big cat.');
  });

  it('asks once per taxon, however often and however concurrently', async () => {
    const { fetchJson, urls } = fakeFetch({ 'inaturalist.org': tiger, 'wikipedia.org': wiki });
    const enrich = createEnricher({ fetchJson, ...instant });
    const t = taxon('t', 'Panthera tigris');
    await Promise.all([enrich(t), enrich(t)]);
    await enrich(t);
    expect(urls.filter((u) => u.includes('inaturalist'))).toHaveLength(1);
  });

  it('spaces iNaturalist requests at least the interval apart, in order', async () => {
    let clock = 0;
    const starts: number[] = [];
    const fetchJson = async (url: string): Promise<unknown> => {
      if (url.includes('inaturalist')) {
        starts.push(clock);
        return { results: [] };
      }
      return { type: 'standard' };
    };
    const enrich = createEnricher({
      fetchJson,
      minIntervalMs: 1000,
      now: () => clock,
      sleep: async (ms) => {
        clock += ms;
      },
    });
    await Promise.all(['a', 'b', 'c'].map((n) => enrich(taxon(n, `Genus ${n}`))));
    expect(starts).toHaveLength(3);
    expect(starts[1]! - starts[0]!).toBeGreaterThanOrEqual(1000);
    expect(starts[2]! - starts[1]!).toBeGreaterThanOrEqual(1000);
  });

  it('tells listeners what became known', async () => {
    const { fetchJson } = fakeFetch({ 'inaturalist.org': tiger, 'wikipedia.org': wiki });
    const enrich = createEnricher({ fetchJson, ...instant });
    const seen: string[] = [];
    enrich.onKnown((id, e) => seen.push(`${id}:${e.conservation}`));
    await enrich(taxon('t', 'Panthera tigris'));
    expect(seen).toEqual(['t:endangered']);
    expect(enrich.known('t')?.conservation).toBe('endangered');
  });
});
