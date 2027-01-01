import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, readTokens } from './contrast';

const css = readFileSync('src/themes/notebook.css', 'utf8');
const tokens = readTokens(css, 'notebook');

describe("skin notebook (explorer's notebook)", () => {
  it('sets every design token', () => {
    for (const token of [
      '--bg', '--surface', '--ink', '--ink-muted', '--line', '--accent', '--node-fill',
      '--node-stroke', '--extinct', '--threatened', '--font-display', '--font-body', '--radius',
    ]) {
      expect(tokens[token], token).toBeTruthy();
    }
  });

  it.each(['--bg', '--surface'])('keeps ink at 7:1 and muted ink at 4.5:1 on %s', (background) => {
    expect(contrast(tokens['--ink']!, tokens[background]!)).toBeGreaterThanOrEqual(7);
    expect(contrast(tokens['--ink-muted']!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['--bg', '--surface'])('keeps pencilled extinct labels and red-ink links readable on %s', (background) => {
    expect(contrast(tokens['--extinct']!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens['--accent']!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens['--threatened']!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws nodes and links visibly against the paper', () => {
    expect(contrast(tokens['--node-stroke']!, tokens['--node-fill']!)).toBeGreaterThanOrEqual(7);
    expect(contrast(tokens['--line']!, tokens['--bg']!)).toBeGreaterThanOrEqual(3);
  });

  it('loads its web fonts first and keeps system fallbacks', () => {
    expect(css.trimStart().startsWith('@import')).toBe(true);
    expect(tokens['--font-display']).toMatch(/,\s*serif$/);
    expect(tokens['--font-body']).toMatch(/,\s*serif$/);
  });

  it('keeps extinct taxa dashed, not told apart by colour alone', () => {
    expect(css).toMatch(/\.link\.extinct[^{]*\{[^}]*stroke-dasharray/);
    expect(css).toMatch(/\.node\.extinct \.dot[^{]*\{[^}]*stroke-dasharray/);
  });

  it('respects reduced motion', () => {
    expect(css).toContain('prefers-reduced-motion: reduce');
  });

  it('scopes every rule to the notebook theme', () => {
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;/g, '');
    const selectors = [...body.matchAll(/(?:^|})\s*([^{}@]+?)\s*\{/g)].map((m) => m[1]!);
    for (const selector of selectors) {
      if (/^(from|to|\d+%)/.test(selector)) continue; // keyframe steps
      for (const part of selector.split(/,(?![^(]*\))/)) expect(part, part).toContain("data-theme='notebook'");
    }
  });
});
