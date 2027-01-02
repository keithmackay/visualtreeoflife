import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  API_ENDPOINTS,
  ALL_SOURCES,
  CATALOGUE,
  CODE,
  DESCRIPTIONS,
  FONTS,
  LIBRARIES,
  PICTURES,
  SITE,
} from './sources';

// Vitest runs from the project root.
const themesDir = join(process.cwd(), 'src/themes');

/** The family names in every @import url(...) line of the theme stylesheets. */
function familiesInThemes(): string[] {
  const families = new Set<string>();
  for (const file of readdirSync(themesDir).filter((f) => f.endsWith('.css'))) {
    const css = readFileSync(join(themesDir, file), 'utf8');
    for (const line of css.split('\n').filter((l) => l.startsWith('@import'))) {
      for (const [, family] of line.matchAll(/family=([^:&'"]+)/g)) {
        families.add(family!.replace(/\+/g, ' '));
      }
    }
  }
  return [...families].sort();
}

describe('sources data', () => {
  it('gives every source a name, a licence and an https link', () => {
    expect(ALL_SOURCES.length).toBeGreaterThan(0);
    for (const source of ALL_SOURCES) {
      expect(source.name, source.url).not.toBe('');
      expect(source.url, source.name).toMatch(/^https:\/\//);
      if (source.licenceUrl) expect(source.licenceUrl, source.name).toMatch(/^https:\/\//);
      if (source.licence === null) {
        // Not yet confirmed against the live source: listed under 'To confirm' in docs/SOURCES.md.
        expect([CATALOGUE.name, ...FONTS.map((f) => f.name)], source.name).toContain(source.name);
      } else {
        expect(source.licence, source.name).not.toBe('');
      }
    }
  });

  it('asserts no font licence, since none has been confirmed against its page', () => {
    for (const font of FONTS) expect(font.licence).toBeNull();
  });

  it('lists every web font the themes load, and only those', () => {
    expect(FONTS.map((f) => f.name).sort()).toEqual(familiesInThemes());
  });

  it('links each font to its Google Fonts page', () => {
    for (const font of FONTS) {
      expect(font.url).toBe(`https://fonts.google.com/specimen/${font.name.replace(/ /g, '+')}`);
    }
  });

  it('points to the Catalogue of Life dataset API and its official citation guidance, and states no licence from memory', () => {
    expect(CATALOGUE.apiUrl).toBe('https://api.checklistbank.org/dataset/3LR');
    expect(CATALOGUE.colUsageUrl).toBe('https://www.catalogueoflife.org/about/colusage');
    expect(CATALOGUE.licence).toBeNull();
    expect(CATALOGUE.licenceUrl).toBe(CATALOGUE.colUsageUrl);
  });

  it('covers descriptions, pictures, statuses and libraries', () => {
    expect(DESCRIPTIONS.map((s) => s.name)).toContain('Wikipedia');
    expect(PICTURES.map((s) => s.name)).toEqual(
      expect.arrayContaining(['iNaturalist', 'Wikimedia Commons', 'IUCN Red List']),
    );
    expect(LIBRARIES.map((s) => s.name)).toEqual(expect.arrayContaining(['D3', 'Vite', 'TypeScript']));
  });

  it('names the author, the repository and the issue tracker', () => {
    expect(SITE.author).toBe('Keith Mackay');
    expect(SITE.authorUrl).toBe('https://www.keithjmackay.com');
    expect(CODE.repoUrl).toBe('https://github.com/keithmackay/visualtreeoflife');
    expect(CODE.issuesUrl).toBe('https://github.com/keithmackay/visualtreeoflife/issues');
    expect(CODE.licence).toBe('MIT');
  });

  it('lists the API endpoints with their terms links', () => {
    expect(API_ENDPOINTS.map((e) => e.name)).toEqual([
      'ChecklistBank API',
      'Wikipedia REST API',
      'Wikimedia Commons API',
      'iNaturalist API',
    ]);
    for (const endpoint of API_ENDPOINTS) {
      expect(endpoint.termsUrl, endpoint.name).toMatch(/^https:\/\//);
      expect(endpoint.url, endpoint.name).toMatch(/^https:\/\//);
    }
  });
});
