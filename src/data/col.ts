// The Catalogue of Life client: reads the taxonomic tree from ChecklistBank's public API (the one catalogueoflife.org uses).
import type { Page, Taxon, TaxonSource } from '../types';

/** `3LR` always names the latest release of the Catalogue of Life. */
export const COL_API = 'https://api.checklistbank.org/dataset/3LR';

/** One entry of /tree responses. */
export interface ColTreeEntry {
  id: string;
  parentId?: string;
  name: string;
  rank?: string;
  authorship?: string;
  count?: number;
  childCount?: number;
  labelHtml?: string;
  extinct?: boolean;
}

export function toTaxon(entry: ColTreeEntry): Taxon {
  return {
    id: entry.id,
    parentId: entry.parentId,
    name: entry.name,
    rank: entry.rank ?? 'unranked',
    authorship: entry.authorship,
    // The tree endpoints carry no `extinct` field; they put a dagger before the name instead.
    extinct: entry.extinct === true || (entry.labelHtml ?? '').startsWith('†'),
    speciesCount: entry.count ?? 0,
    childCount: entry.childCount ?? 0,
  };
}

type Fetcher = (url: string) => Promise<unknown>;

const fetchJson: Fetcher = async (url) => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Catalogue of Life answered ${response.status} for ${url}`);
  return response.json();
};

/**
 * Remembers every answer for the session and shares a request in flight, so reopening a branch
 * or hovering it twice costs nothing. A failed request is forgotten so it can be tried again.
 */
export function cached(fetcher: Fetcher): Fetcher {
  const answers = new Map<string, Promise<unknown>>();
  return (url) => {
    let answer = answers.get(url);
    if (!answer) {
      answer = fetcher(url).catch((error: unknown) => {
        answers.delete(url);
        throw error;
      });
      answers.set(url, answer);
    }
    return answer;
  };
}

interface ColPage {
  total?: number;
  result?: ColTreeEntry[];
}

const toPage = (body: unknown): Page => {
  const page = body as ColPage;
  const taxa = (page.result ?? []).map(toTaxon);
  return { taxa, total: page.total ?? taxa.length };
};

export function createColSource(fetcher: Fetcher = cached(fetchJson)): TaxonSource & {
  fetchJson: Fetcher;
} {
  return {
    fetchJson: fetcher,
    roots: async () => toPage(await fetcher(`${COL_API}/tree?limit=100`)),
    children: async (id, offset, limit) =>
      toPage(
        await fetcher(
          `${COL_API}/tree/${encodeURIComponent(id)}/children?offset=${offset}&limit=${limit}`,
        ),
      ),
    lineage: async (id) => {
      const entries = (await fetcher(`${COL_API}/tree/${encodeURIComponent(id)}`)) as ColTreeEntry[];
      return entries.map(toTaxon).reverse();
    },
  };
}
