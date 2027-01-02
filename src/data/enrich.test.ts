import { describe, expect, it } from 'vitest';
import type { Taxon } from '../types';
import { conservationFromIucn, conservationLabel, createEnricher, formatLicense, kingdomOf, usablePhoto } from './enrich';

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
        id: 42,
        medium_url: 'https://inat/tiger.jpg',
        attribution: '(c) Someone, some rights reserved (CC BY-NC)',
        attribution_name: 'Someone',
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
    const { fetchJson, urls } = fakeFetch({
      'inaturalist.org': tiger,
      'wikipedia.org': wiki,
    });
    const enrich = createEnricher({ fetchJson, ...instant });
    const result = await enrich(taxon('t', 'Panthera tigris'));
    expect(result).toMatchObject({
      commonName: 'Tiger',
      summary: 'The tiger is a big cat.',
      image: {
        url: 'https://inat/tiger.jpg',
        creator: 'Someone',
        licence: 'CC BY-NC',
        licenceUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
        sourceName: 'iNaturalist',
        sourceUrl: 'https://www.inaturalist.org/photos/42',
      },
      conservation: 'endangered',
      iucn: 'EN',
    });
    expect(urls.some((u) => u.includes('q=Panthera%20tigris&per_page=30'))).toBe(true);
  });

  it('only accepts the result whose name equals the taxon name exactly', async () => {
    const { fetchJson } = fakeFetch({
      'inaturalist.org': {
        results: [
          {
            name: 'Panthera tigris altaica',
            conservation_status: { status: 'cr' },
          },
        ],
      },
      'wikipedia.org': { ...wiki, thumbnail: undefined },
      '/info': { vernacularNames: [] },
    });
    const result = await createEnricher({ fetchJson, ...instant })(taxon('t', 'Panthera tigris'));
    expect(result.conservation).toBeUndefined();
    expect(result.image).toBeUndefined();
  });

  it('marks extinct taxa', async () => {
    const { fetchJson } = fakeFetch({
      'inaturalist.org': {
        results: [{ name: 'Raphus cucullatus', extinct: true }],
      },
      'wikipedia.org': { ...wiki, thumbnail: undefined },
    });
    const result = await createEnricher({ fetchJson, ...instant })(taxon('d', 'Raphus cucullatus'));
    expect(result.conservation).toBe('extinct');
  });

  describe('iNaturalist photo rights', () => {
    const photo = (id: number, license_code: string | null, extra = {}) => ({
      id,
      medium_url: `https://inat/${id}.jpg`,
      attribution: `(c) Person ${id}`,
      license_code,
      ...extra,
    });
    const run = async (match: object, more: Answers = {}) => {
      const f = fakeFetch({
        'api.inaturalist.org/v1/taxa?': {
          results: [{ name: 'Panthera tigris', id: 9, ...match }],
        },
        'wikipedia.org': { ...wiki, thumbnail: undefined },
        ...more,
      });
      const result = await createEnricher({
        fetchJson: f.fetchJson,
        ...instant,
      })(taxon('t', 'Panthera tigris'));
      return { result, urls: f.urls };
    };

    it('refuses an all-rights-reserved default photo and takes the first usable other photo', async () => {
      const { result, urls } = await run({
        default_photo: photo(1, null),
        taxon_photos: [{ photo: photo(1, null) }, { photo: photo(2, 'cc-by-nd') }, { photo: photo(3, 'cc-by-sa') }],
      });
      expect(result.image).toMatchObject({
        url: 'https://inat/3.jpg',
        creator: '(c) Person 3',
        licence: 'CC BY-SA',
        licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
        sourceName: 'iNaturalist',
        sourceUrl: 'https://www.inaturalist.org/photos/3',
      });
      expect(urls.filter((u) => u.includes('inaturalist'))).toHaveLength(1);
    });

    it('asks the taxon itself for more photos when the search answer has none', async () => {
      const { result, urls } = await run(
        { default_photo: photo(1, null) },
        {
          '/v1/taxa/9': {
            results: [{ taxon_photos: [{ photo: photo(5, 'cc0') }] }],
          },
        },
      );
      expect(result.image?.url).toBe('https://inat/5.jpg');
      expect(result.image?.licence).toBe('CC0');
      expect(urls.some((u) => u.endsWith('/v1/taxa/9'))).toBe(true);
    });

    it('asks the taxon when the search answer photos are empty or all refused', async () => {
      const detail = { '/v1/taxa/9': { results: [{ taxon_photos: [{ photo: photo(6, 'cc-by') }] }] } };
      for (const taxon_photos of [[], [{ photo: photo(2, null) }]]) {
        const { result } = await run({ default_photo: photo(1, null), taxon_photos }, detail);
        expect(result.image?.url).toBe('https://inat/6.jpg');
      }
    });

    it('shows no picture when no photo is licensed', async () => {
      const { result } = await run({
        default_photo: photo(1, null),
        taxon_photos: [{ photo: photo(2, 'all-rights-reserved') }],
      });
      expect(result.image).toBeUndefined();
    });

    it('prefers attribution_name for the creator', async () => {
      const { result } = await run({
        default_photo: photo(1, 'cc-by', { attribution_name: 'Ada Lovelace' }),
      });
      expect(result.image?.creator).toBe('Ada Lovelace');
    });
  });

  describe('Wikimedia Commons fallback', () => {
    const thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Tiger%20in%20the_wild.jpg/330px-Tiger.jpg';
    const commons = (meta: Record<string, string>) => ({
      query: {
        pages: {
          '123': {
            title: 'File:Tiger in the wild.jpg',
            imageinfo: [
              {
                descriptionurl: 'https://commons.wikimedia.org/wiki/File:Tiger_in_the_wild.jpg',
                extmetadata: Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, { value: v }])),
              },
            ],
          },
        },
      },
    });
    const run = async (file: unknown, thumbnail: string | undefined = thumb) => {
      const f = fakeFetch({
        'api.inaturalist.org': { results: [] },
        'wikipedia.org/api/rest_v1': {
          ...wiki,
          thumbnail: thumbnail ? { source: thumbnail } : undefined,
        },
        'commons.wikimedia.org': file,
        '/info': { vernacularNames: [] },
      });
      const result = await createEnricher({
        fetchJson: f.fetchJson,
        ...instant,
      })(taxon('t', 'Panthera tigris'));
      return { result, urls: f.urls };
    };

    it('uses the thumbnail with licence, creator (tags stripped) and file page from Commons', async () => {
      const { result, urls } = await run(
        commons({
          LicenseShortName: 'CC BY-SA 4.0',
          LicenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
          Artist: '<a href="//commons.wikimedia.org/wiki/User:X">Jane <b>Doe</b></a><script>alert(1)</script> &amp; Co',
          Credit: 'Own work',
        }),
      );
      expect(result.image).toEqual({
        url: thumb,
        creator: 'Jane Doe & Co',
        licence: 'CC BY-SA 4.0',
        licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        sourceName: 'Wikimedia Commons',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tiger_in_the_wild.jpg',
      });
      const asked = urls.find((u) => u.includes('commons.wikimedia.org'))!;
      expect(asked).toContain('titles=File%3ATiger%20in%20the_wild.jpg');
      expect(asked).toContain('iiprop=extmetadata%7Curl');
      expect(asked).toContain('origin=*');
    });

    it('falls back to Credit when there is no Artist', async () => {
      const { result } = await run(commons({ LicenseShortName: 'CC0', Credit: '<i>Own work</i>' }));
      expect(result.image?.creator).toBe('Own work');
      expect(result.image?.licenceUrl).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
    });

    it('refuses a licence that does not allow reuse', async () => {
      expect((await run(commons({ LicenseShortName: 'CC BY-ND 4.0', Artist: 'X' }))).result.image).toBeUndefined();
      expect((await run(commons({ Artist: 'X' }))).result.image).toBeUndefined();
    });

    it('refuses files that are not on Commons, without asking Commons', async () => {
      const local = 'https://upload.wikimedia.org/wikipedia/en/thumb/a/ab/Logo.png/200px-Logo.png';
      const { result, urls } = await run(commons({ LicenseShortName: 'CC0' }), local);
      expect(result.image).toBeUndefined();
      expect(urls.some((u) => u.includes('commons.wikimedia.org'))).toBe(false);
    });

    it('refuses when Commons has no such file or fails', async () => {
      expect((await run({ query: { pages: { '-1': { missing: '' } } } })).result.image).toBeUndefined();
      expect((await run(new Error('offline'))).result.image).toBeUndefined();
    });

    it('does not ask Commons when iNaturalist already gave a usable photo', async () => {
      const f = fakeFetch({
        'inaturalist.org': tiger,
        'wikipedia.org': { ...wiki, thumbnail: { source: thumb } },
      });
      await createEnricher({ fetchJson: f.fetchJson, ...instant })(taxon('t', 'Panthera tigris'));
      expect(f.urls.some((u) => u.includes('commons.wikimedia.org'))).toBe(false);
    });
  });

  it('reads the source of the taxon in the Catalogue of Life', async () => {
    const f = fakeFetch({
      'inaturalist.org': tiger,
      'wikipedia.org': wiki,
      '/taxon/t/info': {
        source: { title: 'World Register of Marine Species', alias: 'WoRMS' },
      },
    });
    const result = await createEnricher({ fetchJson: f.fetchJson, ...instant })(taxon('t', 'Panthera tigris'));
    expect(result.classificationSource).toBe('World Register of Marine Species');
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
    const result = await createEnricher({
      fetchJson: bare.fetchJson,
      ...instant,
    })(taxon('s', 'Panthera tigris sumatrae'));
    expect(result.commonName).toBe('Sumatran tiger');

    const rich = fakeFetch({
      'inaturalist.org': tiger,
      'wikipedia.org': wiki,
      '/info': info,
    });
    const richResult = await createEnricher({
      fetchJson: rich.fetchJson,
      ...instant,
    })(taxon('t', 'Panthera tigris'));
    expect(richResult.commonName).toBe('Tiger');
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
    const { fetchJson, urls } = fakeFetch({
      'inaturalist.org': tiger,
      'wikipedia.org': wiki,
    });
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
    const { fetchJson } = fakeFetch({
      'inaturalist.org': tiger,
      'wikipedia.org': wiki,
    });
    const enrich = createEnricher({ fetchJson, ...instant });
    const seen: string[] = [];
    enrich.onKnown((id, e) => seen.push(`${id}:${e.conservation}`));
    await enrich(taxon('t', 'Panthera tigris'));
    expect(seen).toEqual(['t:endangered']);
    expect(enrich.known('t')?.conservation).toBe('endangered');
  });
});

describe('usablePhoto', () => {
  it.each([
    ['cc0', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
    ['cc-by', 'CC BY', 'https://creativecommons.org/licenses/by/4.0/'],
    ['cc-by-sa', 'CC BY-SA', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    ['cc-by-nc', 'CC BY-NC', 'https://creativecommons.org/licenses/by-nc/4.0/'],
    ['cc-by-nc-sa', 'CC BY-NC-SA', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'],
    ['pd', 'Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'],
    ['CC BY-SA 3.0', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
    ['CC-BY-2.0', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'],
    ['  Cc-By-Nc  ', 'CC BY-NC', 'https://creativecommons.org/licenses/by-nc/4.0/'],
    ['Public domain', 'Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'],
    ['PD-old-100', 'Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'],
  ])('accepts %s', (code, licence, licenceUrl) => {
    expect(usablePhoto(code)).toEqual({ licence, licenceUrl });
  });

  it.each([
    null,
    undefined,
    '',
    '  ',
    'all-rights-reserved',
    'All rights reserved',
    'cc-by-nd',
    'CC BY-NC-ND 4.0',
    'fair use',
    'gpl',
    'cc-by-xx',
    'pd-unknown',
    'public-domain-fake',
    'pd-',
    'pd-old-abc',
    'pdx',
  ])('refuses %s', (code) => {
    expect(usablePhoto(code)).toBeUndefined();
  });
});
