// Finds taxa in the Catalogue of Life by scientific name (prefix) or common name.
import type { Taxon } from '../types';
import { COL_API } from './col';

export interface SearchHit {
  taxon: Taxon;
  /** Names of the taxon's ancestors, highest rank first, for telling hits apart. */
  lineage: string[];
}

interface ColSearchResult {
  usage?: {
    id: string;
    parentId?: string;
    extinct?: boolean;
    name?: { scientificName?: string; rank?: string; authorship?: string };
  };
  classification?: { id: string; name: string }[];
}

type Fetcher = (url: string) => Promise<unknown>;

const RANK_ORDER = [
  'domain',
  'superkingdom',
  'kingdom',
  'subkingdom',
  'phylum',
  'subphylum',
  'superclass',
  'class',
  'subclass',
  'superorder',
  'order',
  'suborder',
  'superfamily',
  'family',
  'subfamily',
  'tribe',
  'genus',
  'subgenus',
  'species',
  'subspecies',
];

const rankIndex = (rank: string): number => {
  const i = RANK_ORDER.indexOf(rank);
  return i < 0 ? RANK_ORDER.length : i;
};

/** Exact name matches first, then higher ranks; the sort is stable so the interleaving breaks ties. */
const rankHits = (hits: SearchHit[], query: string): SearchHit[] => {
  const wanted = query.trim().toLowerCase();
  const key = (hit: SearchHit): number =>
    (hit.taxon.name.toLowerCase() === wanted ? 0 : 1000) + rankIndex(hit.taxon.rank);
  return [...hits].sort((a, b) => key(a) - key(b));
};

const toHit = (result: ColSearchResult): SearchHit | undefined => {
  const usage = result.usage;
  if (!usage?.name?.scientificName) return undefined;
  return {
    taxon: {
      id: usage.id,
      parentId: usage.parentId,
      name: usage.name.scientificName,
      rank: usage.name.rank ?? 'unranked',
      authorship: usage.name.authorship,
      extinct: usage.extinct === true,
      // The search does not say; the tree fills these in once the taxon is revealed.
      speciesCount: 0,
      childCount: 0,
    },
    lineage: (result.classification ?? []).slice(0, -1).map((c) => c.name),
  };
};

/**
 * Searches scientific names by prefix and common names together, and answers them interleaved
 * (best scientific match, best common-name match, …) without duplicates, then ranks exact matches
 * and higher ranks first. Never more than `limit`.
 */
export async function searchTaxa(fetcher: Fetcher, query: string, limit = 8): Promise<SearchHit[]> {
  const q = encodeURIComponent(query.trim());
  if (!q) return [];
  // Ask for more than is shown so that ranking has something to choose from.
  const base = `${COL_API}/nameusage/search?status=accepted&limit=${limit * 2}&q=${q}`;
  const [scientific, common] = await Promise.all(
    [`${base}&type=PREFIX`, `${base}&content=VERNACULAR_NAME`].map(async (url) => {
      try {
        const body = (await fetcher(url)) as { result?: ColSearchResult[] };
        return (body.result ?? []).map(toHit).filter((hit) => hit !== undefined);
      } catch {
        return [];
      }
    }),
  );
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < limit * 2; i++) {
    for (const hit of [scientific?.[i], common?.[i]]) {
      if (hit && !seen.has(hit.taxon.id)) {
        seen.add(hit.taxon.id);
        hits.push(hit);
      }
    }
  }
  return rankHits(hits, query).slice(0, limit);
}
