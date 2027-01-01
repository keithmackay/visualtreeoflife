import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, readTokens } from './contrast';

const css = readFileSync('src/themes/steampunk.css', 'utf8');
const tokens = readTokens(css, 'steampunk');
const token = (name: string): string => tokens[name]!;

/** A selector list split at its top-level commas, not those inside :where(…) or :not(…). */
function splitTopLevel(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const char of selector) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts;
}

describe('steampunk skin', () => {
  it('sets every design token', () => {
    for (const name of [
      '--bg', '--surface', '--ink', '--ink-muted', '--line', '--accent', '--node-fill',
      '--node-stroke', '--extinct', '--threatened', '--font-display', '--font-body', '--radius',
    ]) {
      expect(tokens[name], name).toBeTruthy();
    }
  });

  it('keeps ink at 7:1 and muted ink at 4.5:1 on both backgrounds', () => {
    for (const background of ['--bg', '--surface']) {
      expect(contrast(token('--ink'), token(background)), background).toBeGreaterThanOrEqual(7);
      expect(contrast(token('--ink-muted'), token(background)), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps accent links and extinct labels readable on both backgrounds', () => {
    for (const background of ['--bg', '--surface']) {
      expect(contrast(token('--accent'), token(background)), background).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('--extinct'), token(background)), background).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('--threatened'), token(background)), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('shows pipes, node rims and the tree labels plate distinctly', () => {
    for (const colour of ['--line', '--node-stroke']) {
      expect(contrast(token(colour), token('--bg')), colour).toBeGreaterThanOrEqual(3);
    }
    // The nameplate is brass with dark lettering.
    expect(contrast(token('--bg'), token('--accent'))).toBeGreaterThanOrEqual(7);
  });

  it('loads its web fonts first and falls back to local serifs', () => {
    expect(css.trimStart().startsWith('/*') || css.trimStart().startsWith('@import')).toBe(true);
    expect(css.indexOf('@import')).toBeLessThan(css.indexOf(':root'));
    expect(css).toMatch(/@import url\(['"]?https:\/\/fonts\.googleapis\.com\//);
    expect(token('--font-display')).toMatch(/serif$/);
    expect(token('--font-body')).toMatch(/serif$/);
  });

  it('takes colours only from the tokens outside the token block', () => {
    const rules = css.slice(css.indexOf('}', css.indexOf(":root[data-theme='steampunk'] {")) + 1);
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it('scopes every rule to the skin', () => {
    const rules = css.slice(css.indexOf('}', css.indexOf(":root[data-theme='steampunk'] {")) + 1);
    const selectors = rules
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
      .replace(/@media[^{]+\{/g, '')
      .match(/(^|\})\s*[^{}@]+\{/g)!
      .map((s) => s.replace(/^\}?\s*/, '').replace(/\{$/, '').trim())
      .filter((s) => s.length > 0);
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors) {
      for (const part of splitTopLevel(selector)) {
        expect(part.trim(), selector).toMatch(/^:root\[data-theme='steampunk'\]/);
      }
    }
  });

  it('keeps the dashed broken-pipe treatment for extinct taxa and respects reduced motion', () => {
    expect(css).toMatch(/\.link\.extinct[^{]*\{[^}]*stroke-dasharray/);
    expect(css).toMatch(/\.node\.extinct[^{]*\.dot[^{]*\{[^}]*stroke-dasharray/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it('leaves the layout metrics alone', () => {
    expect(css).not.toMatch(/\br\s*:/);
    expect(css).not.toMatch(/ROW_HEIGHT|COLUMN_WIDTH/);
  });
});
