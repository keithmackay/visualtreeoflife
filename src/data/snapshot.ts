// The static snapshot: the upper levels of the tree (down to the orders), saved at build time by
// scripts/snapshot.mjs and served with the site, so the first screens need no call to the live API.
import type { Page, Taxon, TaxonSource } from '../types';

/** [id, name, rank, authorship, extinct, species, children], as scripts/snapshot.mjs packs a taxon. */
export type PackedTaxon = [string, string, string, string, 0 | 1, number, number];

interface PackedPage {
  total: number;
  taxa: PackedTaxon[];
}

export interface Snapshot {
  /** The Catalogue of Life release the snapshot was taken from. */
  release: number;
  taken: string;
  roots: PackedPage;
  /** The first children of each taxon in the snapshot, by its id. */
  children: Record<string, PackedPage>;
}

const unpack = ([id, name, rank, authorship, extinct, speciesCount, childCount]: PackedTaxon, parentId?: string): Taxon => ({
  id,
  parentId,
  name,
  rank,
  authorship: authorship || undefined,
  extinct: extinct === 1,
  speciesCount,
  childCount,
});

/**
 * The slice of a stored page a request asks for, or undefined when the snapshot cannot answer it
 * in full: it holds only a taxon's first children, so a page reaching past them is read live.
 */
function slice(stored: PackedPage | undefined, offset: number, limit: number, parentId?: string): Page | undefined {
  if (!stored) return undefined;
  const complete = stored.taxa.length >= stored.total;
  if (!complete && offset + limit > stored.taxa.length) return undefined;
  return {
    total: stored.total,
    taxa: stored.taxa.slice(offset, offset + limit).map((t) => unpack(t, parentId)),
  };
}

/**
 * Answers roots and children from the snapshot where it can, and from `live` otherwise. A snapshot
 * that fails to load (or is absent in development) just means every answer comes from `live`.
 */
export function withSnapshot<S extends TaxonSource>(live: S, load: () => Promise<Snapshot>): S {
  let loading: Promise<Snapshot | undefined> | undefined;
  const snapshot = (): Promise<Snapshot | undefined> => (loading ??= load().catch(() => undefined));
  return {
    ...live,
    roots: async () => slice((await snapshot())?.roots, 0, Number.MAX_SAFE_INTEGER) ?? live.roots(),
    children: async (id, offset, limit) =>
      slice((await snapshot())?.children[id], offset, limit, id) ?? live.children(id, offset, limit),
  };
}

/** Fetches the snapshot shipped with the site. */
export async function loadSnapshot(): Promise<Snapshot> {
  const response = await fetch(`${import.meta.env.BASE_URL}snapshot.json`);
  if (!response.ok) throw new Error(`No snapshot: ${response.status}`);
  return (await response.json()) as Snapshot;
}
