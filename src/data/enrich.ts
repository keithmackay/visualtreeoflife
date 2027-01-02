// What the Catalogue of Life does not hold about a taxon: a picture, a common name, a short description,
// a conservation status. Wikipedia gives the summary, iNaturalist or Wikimedia Commons the licensed photo
// (only ever one whose licence allows reuse) and iNaturalist the IUCN status; the Catalogue of Life's own
// vernacular names fill in a common name when neither has one.
// Wikipedia and iNaturalist are asked by name, and names are shared (Danaus is a butterfly and a king;
// Acanthocephala a phylum of worms and a genus of bugs), so an answer counts only once it is shown to be
// about this taxon.
import type { Taxon } from '../types';
import { COL_API } from './col';

export type Conservation =
  | 'extinct'
  | 'extinct-in-wild'
  | 'critically-endangered'
  | 'endangered'
  | 'vulnerable'
  | 'near-threatened'
  | 'least-concern';

/** A picture we may show, with everything its credit line needs. */
export interface EnrichedImage {
  url: string;
  /** Who made the picture; absent when the source names nobody. */
  creator?: string;
  /** The licence, readable ("CC BY-SA 4.0"). */
  licence: string;
  licenceUrl: string;
  /** Where the picture lives ("iNaturalist", "Wikimedia Commons") and the address of its own page there. */
  sourceName: string;
  sourceUrl: string;
}

export interface Enrichment {
  commonName?: string;
  summary?: string;
  /** Absent when no freely licensed picture was found. */
  image?: EnrichedImage;
  /** The Wikipedia article the summary comes from; when Wikipedia gave none, any page to read more on. */
  url?: string;
  /** The checklist the Catalogue of Life took this taxon from ("World Register of Marine Species"). */
  classificationSource?: string;
  conservation?: Conservation;
  /** The IUCN Red List code of `conservation` ("EN"), when iNaturalist gave one. */
  iucn?: string;
}

const STATUS: Record<string, { conservation: Conservation; label: string }> = {
  ex: { conservation: 'extinct', label: 'Extinct' },
  ew: { conservation: 'extinct-in-wild', label: 'Extinct in the wild' },
  cr: { conservation: 'critically-endangered', label: 'Critically endangered' },
  en: { conservation: 'endangered', label: 'Endangered' },
  vu: { conservation: 'vulnerable', label: 'Vulnerable' },
  nt: { conservation: 'near-threatened', label: 'Near threatened' },
  lc: { conservation: 'least-concern', label: 'Least concern' },
};

/** IUCN code (any case) to our status; undefined for data deficient and anything unknown. */
export function conservationFromIucn(code: string | null | undefined): Conservation | undefined {
  return code ? STATUS[code.toLowerCase()]?.conservation : undefined;
}

export function conservationLabel(status: Conservation): string {
  return Object.values(STATUS).find((s) => s.conservation === status)?.label ?? status;
}

export function iucnCode(status: Conservation): string {
  return (
    Object.entries(STATUS)
      .find(([, s]) => s.conservation === status)?.[0]
      .toUpperCase() ?? ''
  );
}

/** Ranks named with one word at genus level, and those named with two or more. */
const GENUS_RANKS = new Set(['genus', 'subgenus']);
const SPECIES_RANKS = new Set(['species', 'subspecies', 'variety', 'subvariety', 'form', 'subform', 'hybrid']);
const level = (rank: string): string =>
  GENUS_RANKS.has(rank) ? 'genus' : SPECIES_RANKS.has(rank) ? 'species' : 'group';

/** The kingdom in a lineage, for telling a plant from an animal of the same name. */
export function kingdomOf(lineage: Taxon[]): string | undefined {
  return lineage.find((taxon) => taxon.rank === 'kingdom')?.name;
}

/** The kingdoms iNaturalist and the Catalogue of Life draw alike; its other iconic groups are all animals. */
const KINGDOMS = new Set(['Animalia', 'Plantae', 'Fungi']);
const ICONIC_ANIMALS = new Set([
  'Animalia',
  'Actinopterygii',
  'Amphibia',
  'Arachnida',
  'Aves',
  'Insecta',
  'Mammalia',
  'Mollusca',
  'Reptilia',
]);

/**
 * Whether iNaturalist's taxon is this one and not a namesake: the same name, a genus for a genus and a
 * group for a group (the sources rank groups differently, so their exact ranks need not agree), and not
 * from another kingdom.
 */
function isSameTaxon(result: InatTaxon, taxon: Taxon, kingdom: string | undefined): boolean {
  if (result.name !== taxon.name) return false;
  if (result.rank && level(result.rank) !== level(taxon.rank)) return false;
  const iconic = result.iconic_taxon_name;
  const theirs = iconic && ICONIC_ANIMALS.has(iconic) ? 'Animalia' : iconic;
  return !(theirs && kingdom && KINGDOMS.has(theirs) && KINGDOMS.has(kingdom) && theirs !== kingdom);
}

/** Words an article about a group of living things uses and one about a king, a shape or a band does not. */
const TAXONOMIC =
  /\b(genus|genera|(sub)?species|(sub)?phylum|phyla|clades?|tax(on|a)|taxonom\w*|(sub|super|infra)(class|order|famil(y|ies))|(micro)?organisms?|(eu|pro)karyot\w*|(in)?vertebrates?)\b/i;

const withoutBrackets = (title: string): string => title.replace(/\s*\(.*\)\s*$/, '');

/** Whether a Wikipedia article is about this taxon. Species names have two words and are not shared. */
function isArticleOn(page: WikiSummary, taxon: Taxon): boolean {
  if (page.type === 'disambiguation') return false;
  if (taxon.name.includes(' ')) return true;
  const text = `${page.description ?? ''} ${page.extract ?? ''}`;
  // "Insecta" leads to the article "Insect", which gives the scientific name.
  if (page.title && withoutBrackets(page.title) !== taxon.name && text.includes(taxon.name)) return true;
  return TAXONOMIC.test(text);
}

/** The title in a link to an English Wikipedia article. */
function wikiTitle(url: string | null | undefined): string | undefined {
  const match = /^https?:\/\/en\.wikipedia\.org\/wiki\/([^?#]+)/.exec(url ?? '');
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]!).replace(/_/g, ' ');
  } catch {
    return undefined;
  }
}

/** "cc-by-nc" → "CC BY-NC"; "cc0" → "CC0". */
export function formatLicense(code: string | null | undefined): string | undefined {
  if (!code) return undefined;
  const lower = code.toLowerCase();
  if (lower === 'cc0') return 'CC0';
  if (!lower.startsWith('cc-')) return code.toUpperCase();
  return `CC ${lower.slice(3).toUpperCase()}`;
}

/**
 * The only licences we show a picture under: Creative Commons CC0, BY, BY-SA, BY-NC and BY-NC-SA, and public domain.
 * The site is non-commercial and changes nothing, so NC is acceptable; ND is refused to keep the rule simple.
 * No licence, an unknown one or "all rights reserved" means no picture.
 */
const REUSE_LICENCES = ['cc0', 'cc-by', 'cc-by-sa', 'cc-by-nc', 'cc-by-nc-sa'];

// Only these public-domain wordings (iNaturalist "pd", Commons tags such as "PD-old-100"); anything else is unknown.
const PUBLIC_DOMAIN = /^(?:pd|pdm|public-domain|pd-old(?:-\d+)?|pd-art|pd-us|pd-usgov|pd-self)$/;
const CREATIVE_COMMONS = /^(cc0|cc-zero|cc-by(?:-nc)?(?:-sa)?)(?:-(\d(?:\.\d)?))?$/;

export interface UsableLicence {
  /** Readable: "CC BY-SA 4.0". */
  licence: string;
  /** The deed on creativecommons.org. */
  licenceUrl: string;
}

/**
 * Whether a licence, worded as iNaturalist ("cc-by-nc") or Wikimedia Commons ("CC BY-SA 4.0", "Public domain") do,
 * lets us show the picture. Gives its readable name and deed address, or undefined to refuse.
 */
export function usablePhoto(code: string | null | undefined): UsableLicence | undefined {
  const key = code
    ?.trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  if (!key) return undefined;
  if (PUBLIC_DOMAIN.test(key)) {
    return {
      licence: 'Public domain',
      licenceUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    };
  }
  const match = CREATIVE_COMMONS.exec(key);
  if (!match) return undefined;
  const family = match[1] === 'cc-zero' ? 'cc0' : match[1]!;
  if (!REUSE_LICENCES.includes(family)) return undefined;
  if (family === 'cc0')
    return {
      licence: 'CC0',
      licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    };
  const terms = family.slice(3);
  const version = match[2];
  return {
    licence: `CC ${terms.toUpperCase()}${version ? ` ${version}` : ''}`,
    // iNaturalist names no version; its deeds are the current 4.0 ones.
    licenceUrl: `https://creativecommons.org/licenses/${terms}/${version ?? '4.0'}/`,
  };
}

/** The text of an HTML fragment, never markup: parsed inertly (nothing runs or loads) and read back as text. */
function plainText(html: string | undefined): string | undefined {
  if (!html) return undefined;
  const bare = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const text =
    typeof DOMParser === 'undefined'
      ? bare.replace(/<[^>]*>/g, '')
      : (new DOMParser().parseFromString(bare, 'text/html').body.textContent ?? '');
  return text.replace(/\s+/g, ' ').trim() || undefined;
}

type FetchJson = (url: string) => Promise<unknown>;

const defaultFetchJson: FetchJson = async (url) => {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response.json();
};

export interface EnricherOptions {
  fetchJson?: FetchJson;
  /** Least time between two iNaturalist requests. */
  minIntervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export interface Enricher {
  /** The kingdom, when known, keeps out a namesake from another one. */
  (taxon: Taxon, kingdom?: string): Promise<Enrichment>;
  /** What is already known about the taxon, without asking anyone. */
  known(id: string): Enrichment | undefined;
  /** Calls the listener whenever a taxon's enrichment arrives; returns an unsubscribe. */
  onKnown(listener: (id: string, enrichment: Enrichment) => void): () => void;
}

interface WikiSummary {
  type?: string;
  title?: string;
  /** Wikidata's few words on the subject: "Genus of butterflies". */
  description?: string;
  extract?: string;
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

interface Article {
  enrichment: Enrichment;
  thumbnail?: string;
}

interface InatPhoto {
  id?: number;
  medium_url?: string;
  attribution?: string;
  attribution_name?: string | null;
  license_code?: string | null;
}

interface InatTaxon {
  id?: number;
  name?: string;
  rank?: string;
  /** The broad group it files the taxon under: "Insecta", "Plantae". */
  iconic_taxon_name?: string | null;
  preferred_common_name?: string;
  default_photo?: InatPhoto | null;
  taxon_photos?: { photo?: InatPhoto | null }[];
  conservation_status?: { status?: string } | null;
  extinct?: boolean;
  wikipedia_url?: string | null;
}

interface CommonsAnswer {
  query?: {
    pages?: Record<
      string,
      {
        imageinfo?: {
          descriptionurl?: string;
          extmetadata?: Record<string, { value?: string } | undefined>;
        }[];
      }
    >;
  };
}

/** The photo as iNaturalist credits it, when its licence lets us show it. */
function inatImage(photo: InatPhoto | null | undefined): EnrichedImage | undefined {
  const licence = usablePhoto(photo?.license_code);
  if (!photo || !licence || !photo.medium_url || photo.id === undefined) return undefined;
  return {
    url: photo.medium_url,
    creator: photo.attribution_name || photo.attribution || undefined,
    ...licence,
    sourceName: 'iNaturalist',
    sourceUrl: `https://www.inaturalist.org/photos/${photo.id}`,
  };
}

const COMMONS_THUMBNAIL =
  /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/;

/** The Commons file behind a Wikipedia thumbnail; undefined for files held only on English Wikipedia. */
function commonsFileName(thumbnail: string): string | undefined {
  const name = COMMONS_THUMBNAIL.exec(thumbnail)?.[1];
  if (!name) return undefined;
  try {
    return decodeURIComponent(name);
  } catch {
    return undefined;
  }
}

export function createEnricher(options: EnricherOptions = {}): Enricher {
  const fetchJson = options.fetchJson ?? defaultFetchJson;
  const minInterval = options.minIntervalMs ?? 1100;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const now = options.now ?? Date.now;

  const answers = new Map<string, Promise<Enrichment>>();
  const settled = new Map<string, Enrichment>();
  const listeners = new Set<(id: string, enrichment: Enrichment) => void>();

  // iNaturalist asks for about one request a second: requests queue and start at least minInterval apart.
  let queue: Promise<unknown> = Promise.resolve();
  let lastStart = Number.NEGATIVE_INFINITY;
  const politely = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(async () => {
      const wait = lastStart + minInterval - now();
      if (wait > 0) await sleep(wait);
      lastStart = now();
      return task();
    });
    queue = run.catch(() => undefined);
    return run;
  };

  /** The article under this title, or undefined when there is one but it is about something else. */
  async function fromWikipedia(taxon: Taxon, title = taxon.name): Promise<Article | undefined> {
    const path = encodeURIComponent(title.replace(/ /g, '_'));
    const page = (await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${path}`)) as WikiSummary;
    if (!isArticleOn(page, taxon)) return undefined;
    return {
      enrichment: {
        commonName: page.title && withoutBrackets(page.title) !== taxon.name ? page.title : undefined,
        summary: page.extract,
        url: page.content_urls?.desktop?.page,
      },
      thumbnail: page.thumbnail?.source,
    };
  }

  /** The Commons file behind a Wikipedia thumbnail with its licence and credit; refused unless the licence allows reuse. */
  async function fromCommons(thumbnail: string): Promise<EnrichedImage | undefined> {
    const file = commonsFileName(thumbnail);
    if (!file) return undefined;
    const url =
      'https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=extmetadata%7Curl&format=json&origin=*' +
      `&titles=${encodeURIComponent(`File:${file}`)}`;
    const answer = (await fetchJson(url)) as CommonsAnswer;
    const info = Object.values(answer.query?.pages ?? {})[0]?.imageinfo?.[0];
    const meta = info?.extmetadata;
    const licence = usablePhoto(meta?.LicenseShortName?.value);
    if (!info || !licence || !info.descriptionurl?.startsWith('https://')) return undefined;
    const declared = plainText(meta?.LicenseUrl?.value);
    return {
      url: thumbnail,
      creator: plainText(meta?.Artist?.value) ?? plainText(meta?.Credit?.value),
      licence: plainText(meta?.LicenseShortName?.value) ?? licence.licence,
      licenceUrl: declared?.startsWith('https://creativecommons.org/') ? declared : licence.licenceUrl,
      sourceName: 'Wikimedia Commons',
      sourceUrl: info.descriptionurl,
    };
  }

  async function fromInaturalist(taxon: Taxon, kingdom: string | undefined): Promise<Enrichment> {
    // Enough results to reach past a namesake and its species to the taxon itself.
    const url = `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(taxon.name)}&per_page=30`;
    const body = (await politely(() => fetchJson(url))) as {
      results?: InatTaxon[];
    };
    const match = body.results?.find((result) => isSameTaxon(result, taxon, kingdom));
    if (!match) return {};
    const code = match.conservation_status?.status;
    const conservation = conservationFromIucn(code) ?? (match.extinct ? 'extinct' : undefined);
    let image = inatImage(match.default_photo);
    if (!image) {
      // The default photo is refused: take the first usable one of the taxon's others; if the search answer's
      // photos give none, ask the taxon itself before giving up.
      const firstUsable = (photos: InatTaxon['taxon_photos']): EnrichedImage | undefined => {
        for (const entry of photos ?? []) {
          const found = inatImage(entry.photo);
          if (found) return found;
        }
        return undefined;
      };
      image = firstUsable(match.taxon_photos);
      if (!image && match.id !== undefined) {
        const one = (await politely(() => fetchJson(`https://api.inaturalist.org/v1/taxa/${match.id}`))) as {
          results?: InatTaxon[];
        };
        image = firstUsable(one.results?.[0]?.taxon_photos);
      }
    }
    return {
      commonName: match.preferred_common_name || undefined,
      image,
      url: match.wikipedia_url || undefined,
      conservation,
      iucn: conservation && code && conservationFromIucn(code) ? code.toUpperCase() : undefined,
    };
  }

  async function fromCatalogue(taxon: Taxon): Promise<{ commonName?: string; source?: string }> {
    const info = (await fetchJson(`${COL_API}/taxon/${encodeURIComponent(taxon.id)}/info`)) as {
      vernacularNames?: { vernacularName?: string; language?: string }[];
      source?: string | { title?: string; alias?: string; citation?: string } | null;
    };
    const names = info.vernacularNames ?? [];
    const { source } = info;
    const text = typeof source === 'string' ? source : source?.title || source?.alias || source?.citation;
    return {
      commonName: (names.find((n) => n.language === 'eng') ?? names[0])?.vernacularName,
      source: text?.trim() || undefined,
    };
  }

  async function gather(taxon: Taxon, kingdom: string | undefined): Promise<Enrichment> {
    const [named, inat, catalogue] = await Promise.all([
      fromWikipedia(taxon).catch((): Article => ({ enrichment: {} })),
      fromInaturalist(taxon, kingdom).catch((): Enrichment => ({})),
      fromCatalogue(taxon).catch((): { commonName?: string; source?: string } => ({})),
    ]);
    // The name belongs to another subject's article: try the one iNaturalist links, then "Danaus (genus)".
    let wiki = named;
    for (const title of [wikiTitle(inat.url), taxon.rank === 'genus' ? `${taxon.name} (genus)` : undefined]) {
      if (wiki) break;
      if (title && title !== taxon.name) wiki = await fromWikipedia(taxon, title).catch(() => undefined);
    }
    // Without an article, iNaturalist's link is no use: it leads to one just turned down.
    const url = wiki ? (wiki.enrichment.url ?? inat.url) : undefined;
    let image = inat.image;
    if (!image && wiki?.thumbnail) image = await fromCommons(wiki.thumbnail).catch(() => undefined);
    return {
      commonName: inat.commonName ?? wiki?.enrichment.commonName ?? catalogue.commonName,
      summary: wiki?.enrichment.summary,
      image,
      url,
      classificationSource: catalogue.source,
      conservation: inat.conservation,
      iucn: inat.iucn,
    };
  }

  const enrich = ((taxon: Taxon, kingdom?: string): Promise<Enrichment> => {
    let answer = answers.get(taxon.id);
    if (!answer) {
      answer = gather(taxon, kingdom).then(
        (result) => {
          settled.set(taxon.id, result);
          listeners.forEach((listener) => listener(taxon.id, result));
          return result;
        },
        (): Enrichment => ({}),
      );
      answers.set(taxon.id, answer);
    }
    return answer;
  }) as Enricher;

  enrich.known = (id) => settled.get(id);
  enrich.onKnown = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return enrich;
}

const shared = createEnricher();

/** Never rejects: a taxon nothing is known about answers an empty object. Cached for the session; iNaturalist calls are queued. */
export const enrich: Enricher = shared;
