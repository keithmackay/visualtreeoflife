// Tells a relation in words: the sentence on the result card, the label at the shared group, the ladder of ranks.
// Honest to the source: this is a rank-based classification, so it says "share the group" and
// "part ways at", never dates or "evolved from".
import type { Taxon } from '../../types';
import type { Relation } from './ancestry';

/** Common names from enrichment, when known: for the two taxa and for their shared group. */
export interface Names {
  a?: string;
  b?: string;
  common?: string;
}

export interface LadderRow {
  /** A rank both share, the point where they split, or a rank on one side or both below it. */
  kind: 'shared' | 'split' | 'apart';
  rank: string;
  shared: Taxon | undefined;
  a: Taxon | undefined;
  b: Taxon | undefined;
}

const UNRANKED = new Set(['unranked', 'other', 'root', 'no rank']);
const isRanked = (taxon: Taxon): boolean => !UNRANKED.has(taxon.rank);

/**
 * "Blue whale" → "blue whale"; leaves "DNA virus" alone, and a name in title case ("Roman Snail") too:
 * lowering it whole would also lower the proper nouns in it, lowering one word gives "roman Snail".
 */
const lowerFirst = (text: string): string =>
  /^[A-Z][a-z]/.test(text) && !/[\s-][A-Z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text;
const upperFirst = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

const nameOf = (taxon: Taxon, common?: string): string =>
  common ? `the ${lowerFirst(common)}` : taxon.name;

const rankAndName = (taxon: Taxon): string =>
  isRanked(taxon) ? `${taxon.rank} ${taxon.name}` : taxon.name;

const groupOf = (taxon: Taxon, common?: string): string => {
  if (common) return `the group ${lowerFirst(common)} (${rankAndName(taxon)})`;
  return isRanked(taxon) ? `the ${taxon.rank} ${taxon.name}` : `the group ${taxon.name}`;
};

const isVirus = (taxon: Taxon | undefined): boolean => taxon?.name === 'Viruses';

export function sentence(relation: Relation, names: Names): string {
  const { a, b, common, kind } = relation;
  const nameA = nameOf(a, names.a);
  const nameB = nameOf(b, names.b);
  if (kind === 'same') return `Both picks are ${nameA}: a taxon shares every group with itself.`;
  if (kind !== 'apart') {
    const lower = kind === 'a-contains-b' ? nameB : nameA;
    const steps = `${relation.steps} step${relation.steps === 1 ? '' : 's'}`;
    return `${upperFirst(lower)} belongs to ${groupOf(common, names.common)}: it sits ${steps} below it.`;
  }
  const pair = `${upperFirst(nameA)} and ${nameB}`;
  if (relation.shared.length === 0) {
    const virus =
      isVirus(relation.up[0]) !== isVirus(relation.down[0])
        ? ' The Catalogue of Life keeps viruses apart from cellular life, in a group of their own.'
        : '';
    return `${pair} share no group below Life, the root of the tree: they part ways at the very top.${virus}`;
  }
  const [rankA, rankB] = relation.splitRanks;
  const where =
    rankA === rankB && rankA && !UNRANKED.has(rankA)
      ? `at the ${rankA} level`
      : isRanked(common)
        ? `just below the ${common.rank}`
        : `just below ${common.name}`;
  const count = relation.shared.length;
  return (
    `${pair} share ${groupOf(common, names.common)}. ` +
    `They share ${count} of their ranks and part ways ${where}.`
  );
}

/** A common name worth showing: without a bracketed disambiguation, and not just the scientific name again. */
export function commonName(title: string | undefined, scientific: string): string | undefined {
  const name = title?.replace(/\s*\(.*\)\s*$/, '').trim();
  return name && name.toLowerCase() !== scientific.toLowerCase() ? name : undefined;
}

/** Plurals that do not end in s. */
const PLURAL = /\b(algae|archaea|bacteria|cacti|cattle|deer|fungi|geese|lice|mice|sheep)$/i;
/** Ends in s and is no singular such as grass, octopus or mantis: iNaturalist names groups in the plural. */
const isPlural = (name: string): boolean => PLURAL.test(name) || /[^sui]s$/.test(name);

/** A group's common name as a plural ("Mammal" → "mammals", "Molluscs" → "molluscs"), for "both are …". */
export function groupName(title: string | undefined, scientific: string): string | undefined {
  const name = commonName(title, scientific);
  if (!name) return undefined;
  const lower = lowerFirst(name);
  if (isPlural(lower)) return lower;
  if (/(s|x|z|ch|sh)$/.test(lower)) return `${lower}es`;
  if (/[^aeiou]y$/.test(lower)) return `${lower.slice(0, -1)}ies`;
  return `${lower}s`;
}

/** The words shown at the shared group while the route pauses there. */
export function pauseLabel(relation: Relation, commonName?: string): string {
  const { common } = relation;
  if (relation.shared.length === 0) return 'They meet only at Life, the root';
  if (commonName) return `Both are ${lowerFirst(commonName)}: ${rankAndName(common)}`;
  return `Both in ${rankAndName(common)}`;
}

/**
 * The two lineages side by side: the shared ranks as single rows, then a split row, then the two
 * lines below it, paired where their ranks match and alone where only one side has that rank.
 */
export function ladder(relation: Relation): LadderRow[] {
  const rows: LadderRow[] = relation.shared.map((taxon) => ({
    kind: 'shared',
    rank: taxon.rank,
    shared: taxon,
    a: undefined,
    b: undefined,
  }));
  if (relation.kind === 'same') return rows;
  rows.push({ kind: 'split', rank: '', shared: relation.common, a: undefined, b: undefined });
  const { up, down } = relation;
  let i = 0;
  let j = 0;
  const row = (a: Taxon | undefined, b: Taxon | undefined): LadderRow => ({
    kind: 'apart',
    rank: (a ?? b)!.rank,
    shared: undefined,
    a,
    b,
  });
  while (i < up.length || j < down.length) {
    const a = up[i];
    const b = down[j];
    if (a && b && a.rank === b.rank) {
      rows.push(row(a, b));
      i++;
      j++;
    } else if (a && (!b || !down.slice(j).some((t) => t.rank === a.rank))) {
      rows.push(row(a, undefined));
      i++;
    } else if (b && (!a || !up.slice(i).some((t) => t.rank === b.rank))) {
      rows.push(row(undefined, b));
      j++;
    } else {
      rows.push(row(a, undefined));
      i++;
    }
  }
  return rows;
}
