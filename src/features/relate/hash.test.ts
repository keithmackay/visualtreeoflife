import { describe, expect, it } from 'vitest';
import { formatHash, parseHash } from './hash';

describe('relate hash', () => {
  it('reads a pair of taxon ids', () => {
    expect(parseHash('#relate=6MB3T,4QHKG')).toEqual({ pair: ['6MB3T', '4QHKG'], taxon: null });
  });

  it("reads the tree's own #t=<id> beside a pair, or alone", () => {
    expect(parseHash('#relate=a,b&t=6MB3T')).toEqual({ pair: ['a', 'b'], taxon: '6MB3T' });
    expect(parseHash('#t=6MB3T')).toEqual({ pair: null, taxon: '6MB3T' });
    expect(parseHash('#t=x&relate=a,b')).toEqual({ pair: ['a', 'b'], taxon: 'x' });
  });

  it('round-trips ids that need escaping', () => {
    const hash = formatHash({ pair: ['a b', 'c,d'], taxon: 'e&f' });
    expect(hash).toBe('#relate=a%20b,c%2Cd&t=e%26f');
    expect(parseHash(hash)).toEqual({ pair: ['a b', 'c,d'], taxon: 'e&f' });
  });

  it('writes the pair first, so the tree never reads the pair as part of its taxon id', () => {
    expect(formatHash({ pair: ['a', 'b'], taxon: null })).toBe('#relate=a,b');
    expect(formatHash({ pair: null, taxon: 'x' })).toBe('#t=x');
    expect(formatHash({ pair: null, taxon: null })).toBe('');
    expect(/^#t=(.+)$/.test(formatHash({ pair: ['a', 'b'], taxon: 'x' }))).toBe(false);
  });

  it('ignores other hashes and malformed pairs', () => {
    for (const hash of [
      '',
      '#',
      '#relate=',
      '#relate=a',
      '#relate=a,',
      '#relate=,b',
      '#relate=a,b,c',
      '#relate=%E0%A4%A,b',
    ]) {
      expect(parseHash(hash).pair, hash).toBeNull();
    }
  });
});
