// A relationship in the address beside the tree's own taxon: #relate=<idA>,<idB>&t=<id>.
// The pair always comes first, so main.ts's `^#t=(.+)$` never takes the pair for part of its id.

export interface HashState {
  pair: [string, string] | null;
  /** The tree's selected taxon (`t=`), kept whole so its deep link survives. */
  taxon: string | null;
}

const decode = (text: string): string | null => {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
};

export function parseHash(hash: string): HashState {
  const state: HashState = { pair: null, taxon: null };
  for (const part of hash.replace(/^#/, '').split('&')) {
    const [key, value] = [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)];
    if (key === 't' && value) state.taxon = decode(value);
    if (key === 'relate') {
      const ids = value.split(',');
      if (ids.length !== 2 || !ids[0] || !ids[1]) continue;
      const [a, b] = [decode(ids[0]), decode(ids[1])];
      if (a !== null && b !== null) state.pair = [a, b];
    }
  }
  return state;
}

export function formatHash({ pair, taxon }: HashState): string {
  const parts: string[] = [];
  if (pair) parts.push(`relate=${encodeURIComponent(pair[0])},${encodeURIComponent(pair[1])}`);
  if (taxon !== null) parts.push(`t=${encodeURIComponent(taxon)}`);
  return parts.length > 0 ? `#${parts.join('&')}` : '';
}
