// Where two lineages meet: the deepest taxon both share in the Catalogue of Life, and the two lines that leave it.
import type { Taxon } from '../../types';

export type RelationKind =
  /** The same taxon twice. */
  | 'same'
  /** The first taxon is an ancestor of the second. */
  | 'a-contains-b'
  /** The second taxon is an ancestor of the first. */
  | 'b-contains-a'
  /** Two lines that part ways below their shared group. */
  | 'apart';

export interface Relation {
  a: Taxon;
  b: Taxon;
  kind: RelationKind;
  /** The deepest shared taxon; the root (Life) when they share nothing else. */
  common: Taxon;
  /** Every shared taxon below the root, highest rank first, ending with `common`. */
  shared: Taxon[];
  /** From just below `common` down to `a`, highest rank first. Empty when `a` is `common`. */
  up: Taxon[];
  /** From just below `common` down to `b`, highest rank first. Empty when `b` is `common`. */
  down: Taxon[];
  /** The ranks of the first taxa on each side below `common`: where the lines split. */
  splitRanks: [string | undefined, string | undefined];
  /** Links between `a` and `b` in the tree. */
  steps: number;
}

/**
 * Compares two lineages (highest rank first, each ending with its taxon, as TaxonSource.lineage
 * gives them). The root is put in front of a lineage that does not start with it, so two taxa
 * always share at least the root.
 */
export function relate(lineageA: Taxon[], lineageB: Taxon[], root: Taxon): Relation {
  if (lineageA.length === 0 || lineageB.length === 0) throw new Error('A lineage cannot be empty');
  const rooted = (line: Taxon[]) => (line[0]?.id === root.id ? line : [root, ...line]);
  const lineA = rooted(lineageA);
  const lineB = rooted(lineageB);
  let depth = 0;
  while (depth < lineA.length && depth < lineB.length && lineA[depth]!.id === lineB[depth]!.id) {
    depth++;
  }
  const a = lineA[lineA.length - 1]!;
  const b = lineB[lineB.length - 1]!;
  const common = lineA[depth - 1]!;
  const up = lineA.slice(depth);
  const down = lineB.slice(depth);
  const kind: RelationKind =
    up.length === 0 && down.length === 0
      ? 'same'
      : up.length === 0
        ? 'a-contains-b'
        : down.length === 0
          ? 'b-contains-a'
          : 'apart';
  return {
    a,
    b,
    kind,
    common,
    shared: lineA.slice(1, depth),
    up,
    down,
    splitRanks: [up[0]?.rank, down[0]?.rank],
    steps: up.length + down.length,
  };
}

/** The taxa the route passes, in travel order: `a`, up to `common`, then down to `b`. */
export function routeOf(relation: Relation): Taxon[] {
  return [...[...relation.up].reverse(), relation.common, ...relation.down];
}
