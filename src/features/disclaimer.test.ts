import { describe, expect, it } from 'vitest';
import type { App } from '../types';
import { AUTHOR_URL, install, ISSUES_URL, SOURCE_URL } from './disclaimer';

describe('disclaimer', () => {
  it('names and links the source, owns the errors and says where to report them', () => {
    const side = document.createElement('aside');
    install({ ui: { side } } as unknown as App);
    const note = side.querySelector('.disclaimer');
    expect(note?.textContent).toContain(
      'The taxonomy here is derived from the Catalogue of Life (www.catalogueoflife.org)',
    );
    expect(note?.textContent).toContain('Any errors are mine. Share issues here.');
    const links = Object.fromEntries(
      [...(note?.querySelectorAll('a') ?? [])].map((a) => [a.textContent, a.getAttribute('href')]),
    );
    expect(links).toEqual({
      'Catalogue of Life': SOURCE_URL,
      mine: AUTHOR_URL,
      'Share issues here': ISSUES_URL,
      'Sources and credits': '#sources',
    });
    expect(note?.querySelector('a[data-sources]')?.textContent).toBe('Sources and credits');
  });
});
