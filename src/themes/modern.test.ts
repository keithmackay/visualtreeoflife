import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, readTokens } from './contrast';

const css = readFileSync('src/themes/modern.css', 'utf8');

const TOKENS = [
  '--bg', '--surface', '--ink', '--ink-muted', '--line', '--accent', '--node-fill',
  '--node-stroke', '--extinct', '--threatened', '--font-display', '--font-body', '--radius',
];

/** The dark variant: the same token block, inside the prefers-color-scheme: dark query. */
function darkTokens(): Record<string, string> {
  const start = css.indexOf('@media (prefers-color-scheme: dark)');
  expect(start, 'dark variant').toBeGreaterThan(-1);
  return readTokens(css.slice(start), 'modern');
}

/** A selector list split on its top-level commas, leaving those inside :is(), :where(), :not() alone. */
function topLevelParts(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const ch of selector) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts;
}

describe.each([
  ['light', () => readTokens(css, 'modern')],
  ['dark', darkTokens],
])('modern skin, %s', (_variant, read) => {
  const tokens = read();

  it('sets every design token', () => {
    for (const token of TOKENS) expect(tokens[token], token).toBeTruthy();
  });

  it('keeps ink at 7:1 and muted ink at 4.5:1 on both backgrounds', () => {
    for (const background of ['--bg', '--surface']) {
      expect(contrast(tokens['--ink']!, tokens[background]!)).toBeGreaterThanOrEqual(7);
      expect(contrast(tokens['--ink-muted']!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps accent, extinct and threatened text readable', () => {
    for (const background of ['--bg', '--surface']) {
      for (const token of ['--accent', '--extinct', '--threatened']) {
        expect(contrast(tokens[token]!, tokens[background]!), token).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('draws nodes that stand out from the background', () => {
    expect(contrast(tokens['--node-stroke']!, tokens['--node-fill']!)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens['--node-stroke']!, tokens['--bg']!)).toBeGreaterThanOrEqual(3);
  });
});

describe('modern skin rules', () => {
  it('loads its web fonts before any rule', () => {
    const firstRule = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    expect(firstRule.startsWith('@import url(')).toBe(true);
    expect(firstRule).toContain('fonts.googleapis.com');
  });

  it('scopes every rule to the theme', () => {
    const selectors = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@import url\([^)]*\);/g, '')
      .match(/[^{}]+(?=\{)/g)!
      .map((s) => s.trim())
      .filter((s) => !s.startsWith('@') && !/^(from|to|\d+%)$/.test(s));
    for (const selector of selectors) {
      for (const part of topLevelParts(selector)) {
        expect(part.trim(), part).toMatch(/data-theme='modern'/);
      }
    }
  });

  it('keeps extinct taxa dashed, not only recoloured', () => {
    expect(css).toMatch(/\.link\.extinct[^{]*\{[^}]*stroke-dasharray/);
    expect(css).toMatch(/\.node\.extinct \.dot[^{]*\{[^}]*stroke-dasharray/);
  });

  it('leaves the layout metrics alone', () => {
    expect(css).not.toMatch(/(^|[;{\s])r\s*:/);
    expect(css).not.toMatch(/\.node[^{]*\{[^}]*transform\s*:/);
  });

  it('respects reduced motion', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
