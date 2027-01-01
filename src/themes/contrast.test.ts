import { describe, expect, it } from 'vitest';
import { contrast, readTokens } from './contrast';
import { THEMES } from './index';

const sheets = import.meta.glob<string>('./*.css', { query: '?raw', import: 'default', eager: true });

describe('contrast', () => {
  it('measures the WCAG ratio', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#fff', '#ffffff')).toBeCloseTo(1, 5);
  });
});

describe.each(THEMES)('skin $id', ({ id }) => {
  const tokens = readTokens(sheets[`./${id}.css`] ?? '', id);

  it('sets every design token', () => {
    for (const token of [
      '--bg', '--surface', '--ink', '--ink-muted', '--line', '--accent', '--node-fill',
      '--node-stroke', '--extinct', '--threatened', '--font-display', '--font-body', '--radius',
    ]) {
      expect(tokens[token], token).toBeTruthy();
    }
  });

  it('keeps body text readable on both backgrounds', () => {
    for (const background of ['--bg', '--surface']) {
      expect(contrast(tokens['--ink']!, tokens[background]!)).toBeGreaterThanOrEqual(7);
      expect(contrast(tokens['--ink-muted']!, tokens[background]!)).toBeGreaterThanOrEqual(3);
    }
  });
});
