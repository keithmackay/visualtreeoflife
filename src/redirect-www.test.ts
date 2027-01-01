import { describe, expect, it } from 'vitest';
// @ts-expect-error The Worker is plain JavaScript with no types of its own.
import { redirectTarget } from '../redirect-www/index.js';

describe('www redirect', () => {
  it('sends www to the bare domain over https, keeping path, query and hash', () => {
    expect(redirectTarget('http://www.visualtreeoflife.org/')).toBe('https://visualtreeoflife.org/');
    expect(redirectTarget('https://www.visualtreeoflife.org/snapshot.json?x=1#t=4RKVF')).toBe(
      'https://visualtreeoflife.org/snapshot.json?x=1#t=4RKVF',
    );
  });
});
