// A relationship in the address: #relate=<idA>,<idB>, beside the tree's own #t=<id>.
const PATTERN = /^#relate=([^,]+),([^,]+)$/;

/** The pair of taxon ids in the hash, or null when the hash is not a relationship. */
export function parseRelateHash(hash: string): [string, string] | null {
  const match = PATTERN.exec(hash);
  if (!match) return null;
  try {
    return [decodeURIComponent(match[1]!), decodeURIComponent(match[2]!)];
  } catch {
    return null;
  }
}

export function formatRelateHash(a: string, b: string): string {
  return `#relate=${encodeURIComponent(a)},${encodeURIComponent(b)}`;
}
