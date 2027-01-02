// Every source the site draws on, in one place: the Sources dialog (src/features/about.ts) and docs/SOURCES.md say the same thing.
// Facts that are read at run time (the Catalogue of Life release, the snapshot's release) are not here; see about.ts.
// Licences and terms marked "to confirm" in docs/SOURCES.md are not yet checked against the live pages.

export interface Source {
  name: string;
  /** The page that describes the source. */
  url: string;
  /**
   * How it may be used, in a few words. `null` when it has not been confirmed against the live source:
   * the dialog then shows no licence claim, and docs/SOURCES.md lists it under 'To confirm'.
   */
  licence: string | null;
  licenceUrl?: string;
}

/**
 * The licence is not written here: the dialog shows the one the dataset record states, and otherwise links to the usage page.
 */
export const CATALOGUE: Source & { apiUrl: string; colUsageUrl: string } = {
  name: 'Catalogue of Life',
  url: 'https://www.catalogueoflife.org',
  licence: null,
  licenceUrl: 'https://www.catalogueoflife.org/about/colusage',
  apiUrl: 'https://api.checklistbank.org/dataset/3LR',
  colUsageUrl: 'https://www.catalogueoflife.org/about/colusage',
};

export const DESCRIPTIONS: Source[] = [
  {
    name: 'Wikipedia',
    url: 'https://en.wikipedia.org',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
];

export const PICTURES: Source[] = [
  {
    name: 'iNaturalist',
    url: 'https://www.inaturalist.org',
    licence: "each photo's own Creative Commons licence, credited on the picture",
    licenceUrl: 'https://www.inaturalist.org/pages/terms',
  },
  {
    name: 'Wikimedia Commons',
    url: 'https://commons.wikimedia.org',
    licence: "each file's own licence",
    licenceUrl: 'https://commons.wikimedia.org/wiki/Commons:Licensing',
  },
  {
    name: 'IUCN Red List',
    url: 'https://www.iucnredlist.org',
    licence: 'conservation statuses as relayed by iNaturalist; check the Red List for the authoritative status',
    licenceUrl: 'https://www.iucnredlist.org/terms/terms-of-use',
  },
];

export const LIBRARIES: Source[] = [
  {
    name: 'D3',
    url: 'https://d3js.org',
    licence: 'ISC',
    licenceUrl: 'https://github.com/d3/d3/blob/main/LICENSE',
  },
  {
    name: 'Vite',
    url: 'https://vite.dev',
    licence: "the licence in Vite's repository",
    licenceUrl: 'https://github.com/vitejs/vite/blob/main/LICENSE',
  },
  {
    name: 'TypeScript',
    url: 'https://www.typescriptlang.org',
    licence: "the licence in TypeScript's repository",
    licenceUrl: 'https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt',
  },
];

/**
 * Web fonts loaded by the skins in src/themes/*.css. Each family's licence is to be confirmed on its Google Fonts page;
 * until then no licence is stated for them.
 */
export const FONTS: Source[] = [
  'Cinzel',
  'Alegreya',
  'Atomic Age',
  'Jost',
  'IBM Plex Mono',
  'Instrument Sans',
  'Caveat',
  'EB Garamond',
  'IM Fell English',
  'IM Fell English SC',
].map((name) => {
  const url = `https://fonts.google.com/specimen/${name.replace(/ /g, '+')}`;
  return { name, url, licence: null, licenceUrl: url };
});

/** Every source the dialog lists. */
export const ALL_SOURCES: Source[] = [
  CATALOGUE,
  ...DESCRIPTIONS,
  ...PICTURES,
  ...FONTS,
  ...LIBRARIES,
];

export interface ApiEndpoint {
  name: string;
  /** The base URL the site calls. */
  url: string;
  termsUrl: string;
  /** Rate or fair-use guidance, as the service states it. */
  note: string;
}

export const API_ENDPOINTS: ApiEndpoint[] = [
  {
    name: 'ChecklistBank API',
    url: 'https://api.checklistbank.org',
    termsUrl: 'https://www.checklistbank.org',
    note: 'The taxonomy (dataset 3LR, the latest Catalogue of Life release).',
  },
  {
    name: 'Wikipedia REST API',
    url: 'https://en.wikipedia.org/api/rest_v1',
    termsUrl: 'https://foundation.wikimedia.org/wiki/Terms_of_Use',
    note: 'Summaries and pictures, one page at a time.',
  },
  {
    name: 'Wikimedia Commons API',
    url: 'https://commons.wikimedia.org/w/api.php',
    termsUrl: 'https://foundation.wikimedia.org/wiki/Terms_of_Use',
    note: 'Licence and attribution details for pictures.',
  },
  {
    name: 'iNaturalist API',
    url: 'https://api.inaturalist.org/v1',
    termsUrl: 'https://www.inaturalist.org/pages/terms',
    note: 'Photos, common names and conservation statuses. The site queues its requests about a second apart.',
  },
];

export const SITE = {
  name: 'Tree of Life',
  url: 'https://visualtreeoflife.org',
  author: 'Keith Mackay',
  authorUrl: 'https://www.keithjmackay.com',
};

export const CODE = {
  licence: 'MIT',
  repoUrl: 'https://github.com/keithmackay/visualtreeoflife',
  issuesUrl: 'https://github.com/keithmackay/visualtreeoflife/issues',
};
