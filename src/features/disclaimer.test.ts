import { describe, expect, it } from 'vitest';
import type { App } from '../types';
import { install, SOURCE_URL } from './disclaimer';

describe('disclaimer', () => {
  it('names and links the source and owns the errors', () => {
    const side = document.createElement('aside');
    install({ ui: { side } } as unknown as App);
    const note = side.querySelector('.disclaimer');
    expect(note?.textContent).toContain('The taxonomy here is derived from the Catalogue of Life (www.catalogueoflife.org)');
    expect(note?.textContent).toContain('Any errors are mine.');
    expect(note?.querySelector('a')?.getAttribute('href')).toBe(SOURCE_URL);
  });
});
