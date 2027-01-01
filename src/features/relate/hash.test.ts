import { describe, expect, it } from 'vitest';
import { formatRelateHash, parseRelateHash } from './hash';

describe('relate hash', () => {
  it('reads a pair of taxon ids', () => {
    expect(parseRelateHash('#relate=6MB3T,4QHKG')).toEqual(['6MB3T', '4QHKG']);
  });

  it('round-trips ids that need escaping', () => {
    const hash = formatRelateHash('a b', 'c,d');
    expect(hash).toBe('#relate=a%20b,c%2Cd');
    expect(parseRelateHash(hash)).toEqual(['a b', 'c,d']);
  });

  it('ignores other hashes and malformed pairs', () => {
    for (const hash of ['', '#', '#t=6MB3T', '#relate=', '#relate=a', '#relate=a,', '#relate=,b', '#relate=a,b,c', '#relate=%E0%A4%A,b']) {
      expect(parseRelateHash(hash), hash).toBeNull();
    }
  });
});
