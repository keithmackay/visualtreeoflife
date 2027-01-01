import { describe, expect, it } from 'vitest';
import type { Taxon } from '../types';
import { conservationFromIucn, conservationLabel, createEnricher, formatLicense } from './enrich';

const taxon = (id: string, name: string, extinct = false): Taxon => ({
  id,
  name,
  rank: 'species',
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
const wiki = {
  type: 'standard',
  title: 'Tiger',
  extract: 'The tiger is a big cat.',
  thumbnail: { source: 'https://wiki/tiger.jpg' },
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
    expect(urls.some((u) => u.includes('q=Panthera%20tigris&per_page=5'))).toBe(true);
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
    expect(result.imageUrl).toBe('https://wiki/tiger.jpg');
  });

  it("falls back to Wikipedia's picture and marks extinct taxa", async () => {
    const { fetchJson } = fakeFetch({
      'inaturalist.org': { results: [{ name: 'Raphus cucullatus', extinct: true }] },
      'wikipedia.org': wiki,
    });
    const enrich = createEnricher({ fetchJson, ...instant });
    const result = await enrich(taxon('d', 'Raphus cucullatus'));
    expect(result.imageUrl).toBe('https://wiki/tiger.jpg');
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
