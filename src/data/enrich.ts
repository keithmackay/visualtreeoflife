// What the Catalogue of Life does not hold about a taxon: a picture, a common name, a short description,
// a conservation status. Wikipedia gives the summary, iNaturalist the licensed photo and IUCN status,
// and the Catalogue of Life's own vernacular names fill in a common name when neither has one.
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
  (taxon: Taxon): Promise<Enrichment>;
  /** What is already known about the taxon, without asking anyone. */
  known(id: string): Enrichment | undefined;
  /** Calls the listener whenever a taxon's enrichment arrives; returns an unsubscribe. */
  onKnown(listener: (id: string, enrichment: Enrichment) => void): () => void;
}

interface WikiSummary {
  type?: string;
  title?: string;
  extract?: string;
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

interface InatTaxon {
  name?: string;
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

  async function fromWikipedia(taxon: Taxon): Promise<Enrichment> {
    const title = encodeURIComponent(taxon.name.replace(/ /g, '_'));
    const page = (await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`)) as WikiSummary;
    if (page.type === 'disambiguation') return {};
    return {
      commonName: page.title && page.title !== taxon.name ? page.title : undefined,
      summary: page.extract,
      imageUrl: page.thumbnail?.source,
      url: page.content_urls?.desktop?.page,
    };
  }

  async function fromInaturalist(taxon: Taxon): Promise<Enrichment> {
    const url = `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(taxon.name)}&per_page=5`;
    const body = (await politely(() => fetchJson(url))) as { results?: InatTaxon[] };
    const match = body.results?.find((result) => result.name === taxon.name);
    if (!match) return {};
    const code = match.conservation_status?.status;
    const conservation = conservationFromIucn(code) ?? (match.extinct ? 'extinct' : undefined);
    return {
      commonName: match.preferred_common_name || undefined,
      imageUrl: match.default_photo?.medium_url || undefined,
      imageCredit: match.default_photo?.attribution || undefined,
      imageLicense: formatLicense(match.default_photo?.license_code),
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

  async function gather(taxon: Taxon): Promise<Enrichment> {
    const [wiki, inat] = await Promise.all([
      fromWikipedia(taxon).catch((): Enrichment => ({})),
      fromInaturalist(taxon).catch((): Enrichment => ({})),
    ]);
    let commonName = inat.commonName ?? wiki.commonName;
    if (!commonName) commonName = await fromCatalogue(taxon).catch(() => undefined);
    const hasPhoto = inat.imageUrl !== undefined;
    return {
      commonName,
      summary: wiki.summary,
      imageUrl: inat.imageUrl ?? wiki.imageUrl,
      imageCredit: hasPhoto ? inat.imageCredit : undefined,
      imageLicense: hasPhoto ? inat.imageLicense : undefined,
      url: wiki.url ?? inat.url,
      conservation: inat.conservation,
      iucn: inat.iucn,
    };
  }

  const enrich = ((taxon: Taxon): Promise<Enrichment> => {
    let answer = answers.get(taxon.id);
    if (!answer) {
      answer = gather(taxon).then(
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
