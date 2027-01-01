// What the Catalogue of Life does not hold about a taxon: a picture, a common name, a short description.
// This first version asks Wikipedia by scientific name; richer sources plug in behind the same function.
import type { Taxon } from '../types';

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
  /** Who made the image and under what licence, when the source says. */
  imageCredit?: string;
  /** A page to read more on. */
  url?: string;
  conservation?: Conservation;
}

interface WikiSummary {
  type?: string;
  title?: string;
  extract?: string;
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

const known = new Map<string, Promise<Enrichment>>();

async function fromWikipedia(taxon: Taxon): Promise<Enrichment> {
  const title = encodeURIComponent(taxon.name.replace(/ /g, '_'));
  const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`);
  if (!response.ok) return {};
  const page = (await response.json()) as WikiSummary;
  if (page.type === 'disambiguation') return {};
  return {
    commonName: page.title && page.title !== taxon.name ? page.title : undefined,
    summary: page.extract,
    imageUrl: page.thumbnail?.source,
    url: page.content_urls?.desktop?.page,
  };
}

/** Never rejects: a taxon nothing is known about answers an empty object. */
export function enrich(taxon: Taxon): Promise<Enrichment> {
  let answer = known.get(taxon.id);
  if (!answer) {
    answer = fromWikipedia(taxon).catch(() => ({}));
    known.set(taxon.id, answer);
  }
  return answer;
}
