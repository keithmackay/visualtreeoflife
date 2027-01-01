// What the Catalogue of Life does not hold about a taxon: a picture, a common name, a short description,
// a conservation status. Wikipedia gives the summary, iNaturalist the licensed photo and IUCN status,
// and the Catalogue of Life's own vernacular names fill in a common name when neither has one.
// Both are asked by name, and names are shared (Danaus is a butterfly and a king; Acanthocephala a phylum
// of worms and a genus of bugs), so an answer counts only once it is shown to be about this taxon.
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

export interface Enrichment {
  commonName?: string;
  summary?: string;
  imageUrl?: string;
  /** Who made the image, as the source words it. */
  imageCredit?: string;
  /** The image's licence, readable ("CC BY-NC"). */
  imageLicense?: string;
  /** A page to read more on. */
  url?: string;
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
  return Object.entries(STATUS).find(([, s]) => s.conservation === status)?.[0].toUpperCase() ?? '';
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

/** A photo may be shown when its licence says so; iNaturalist gives no code for "all rights reserved". */
const isOpenLicense = (code: string | null | undefined): boolean => /^(cc|pd)/i.test(code ?? '');
/** Wikimedia Commons takes only freely licensed pictures; Wikipedia's own uploads may be fair use. */
const isOnCommons = (url: string | undefined): boolean =>
  url?.startsWith('https://upload.wikimedia.org/wikipedia/commons/') ?? false;
const COMMONS_CREDIT = 'from Wikipedia; see the article for its author and licence';

/** "cc-by-nc" → "CC BY-NC"; "cc0" → "CC0". */
export function formatLicense(code: string | null | undefined): string | undefined {
  if (!code) return undefined;
  const lower = code.toLowerCase();
  if (lower === 'cc0') return 'CC0';
  if (!lower.startsWith('cc-')) return code.toUpperCase();
  return `CC ${lower.slice(3).toUpperCase()}`;
}

type FetchJson = (url: string) => Promise<unknown>;

const defaultFetchJson: FetchJson = async (url) => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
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

interface InatTaxon {
  name?: string;
  rank?: string;
  /** The broad group it files the taxon under: "Insecta", "Plantae". */
  iconic_taxon_name?: string | null;
  preferred_common_name?: string;
  default_photo?: { medium_url?: string; attribution?: string; license_code?: string | null } | null;
  conservation_status?: { status?: string } | null;
  extinct?: boolean;
  wikipedia_url?: string | null;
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
  async function fromWikipedia(taxon: Taxon, title = taxon.name): Promise<Enrichment | undefined> {
    const path = encodeURIComponent(title.replace(/ /g, '_'));
    const page = (await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${path}`)) as WikiSummary;
    if (!isArticleOn(page, taxon)) return undefined;
    const image = page.thumbnail?.source;
    return {
      commonName: page.title && withoutBrackets(page.title) !== taxon.name ? page.title : undefined,
      summary: page.extract,
      imageUrl: isOnCommons(image) ? image : undefined,
      url: page.content_urls?.desktop?.page,
    };
  }

  async function fromInaturalist(taxon: Taxon, kingdom: string | undefined): Promise<Enrichment> {
    // Enough results to reach past a namesake and its species to the taxon itself.
    const url = `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(taxon.name)}&per_page=30`;
    const body = (await politely(() => fetchJson(url))) as { results?: InatTaxon[] };
    const match = body.results?.find((result) => isSameTaxon(result, taxon, kingdom));
    if (!match) return {};
    const code = match.conservation_status?.status;
    const conservation = conservationFromIucn(code) ?? (match.extinct ? 'extinct' : undefined);
    const photo = isOpenLicense(match.default_photo?.license_code) ? match.default_photo : undefined;
    return {
      commonName: match.preferred_common_name || undefined,
      imageUrl: photo?.medium_url || undefined,
      imageCredit: photo?.attribution || undefined,
      imageLicense: formatLicense(photo?.license_code),
      url: match.wikipedia_url || undefined,
      conservation,
      iucn: conservation && code && conservationFromIucn(code) ? code.toUpperCase() : undefined,
    };
  }

  async function fromCatalogue(taxon: Taxon): Promise<string | undefined> {
    const info = (await fetchJson(`${COL_API}/taxon/${encodeURIComponent(taxon.id)}/info`)) as {
      vernacularNames?: { vernacularName?: string; language?: string }[];
    };
    const names = info.vernacularNames ?? [];
    return (names.find((n) => n.language === 'eng') ?? names[0])?.vernacularName;
  }

  async function gather(taxon: Taxon, kingdom: string | undefined): Promise<Enrichment> {
    const [named, inat] = await Promise.all([
      fromWikipedia(taxon).catch((): Enrichment => ({})),
      fromInaturalist(taxon, kingdom).catch((): Enrichment => ({})),
    ]);
    // The name belongs to another subject's article: try the one iNaturalist links, then "Danaus (genus)".
    let wiki = named;
    const linked = wikiTitle(inat.url);
    const others = [linked, taxon.rank === 'genus' ? `${taxon.name} (genus)` : undefined];
    for (const title of new Set(others)) {
      if (wiki) break;
      if (title && title !== taxon.name) wiki = await fromWikipedia(taxon, title).catch(() => undefined);
    }
    // Without an article, iNaturalist's link is no use if it leads to the one just turned down.
    const url = wiki ? (wiki.url ?? inat.url) : undefined;
    wiki ??= {};
    let commonName = inat.commonName ?? wiki.commonName;
    if (!commonName) commonName = await fromCatalogue(taxon).catch(() => undefined);
    const hasPhoto = inat.imageUrl !== undefined;
    return {
      commonName,
      summary: wiki.summary,
      imageUrl: inat.imageUrl ?? wiki.imageUrl,
      imageCredit: hasPhoto ? inat.imageCredit : wiki.imageUrl && COMMONS_CREDIT,
      imageLicense: hasPhoto ? inat.imageLicense : undefined,
      url,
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
