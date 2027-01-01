import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, readTokens } from './contrast';

const css = readFileSync('src/themes/atomic.css', 'utf8');
const tokens = readTokens(css, 'atomic');
const token = (name: string): string => tokens[name]!;

/** The skin's CSS with comments removed, so the checks below read rules only. */
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');

describe("skin 'atomic'", () => {
  it('sets every design token', () => {
    for (const name of [
      '--bg', '--surface', '--ink', '--ink-muted', '--line', '--accent', '--node-fill',
      '--node-stroke', '--extinct', '--threatened', '--font-display', '--font-body', '--radius',
    ]) {
      expect(tokens[name], name).toBeTruthy();
    }
  });

  it('sets its own palette tokens as hex colours', () => {
    for (const name of ['--atomic-tangerine', '--atomic-mustard', '--atomic-pink', '--atomic-teal']) {
      expect(token(name), name).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('keeps ink at 7:1 and muted ink at 4.5:1 on bg and surface', () => {
    for (const background of ['--bg', '--surface']) {
      expect(contrast(token('--ink'), token(background)), background).toBeGreaterThanOrEqual(7);
      expect(contrast(token('--ink-muted'), token(background)), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps text drawn in accent, extinct and threatened readable', () => {
    for (const colour of ['--accent', '--extinct', '--threatened']) {
      for (const background of ['--bg', '--surface']) {
        expect(contrast(token(colour), token(background)), `${colour} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps links and node outlines visible against the background', () => {
    for (const colour of ['--line', '--node-stroke', '--extinct']) {
      expect(contrast(token(colour), token('--bg')), colour).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps ink readable on the decorative fills buttons light up with', () => {
    for (const fill of ['--atomic-tangerine', '--atomic-mustard', '--atomic-pink']) {
      expect(contrast(token('--ink'), token(fill)), fill).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('loads web fonts from Google Fonts before any rule, with fallbacks', () => {
    expect(rules.trim()).toMatch(/^@import url\(['"]https:\/\/fonts\.googleapis\.com\//);
    expect(token('--font-display')).toMatch(/,\s*(sans-serif|serif|cursive)$/);
    expect(token('--font-body')).toMatch(/,\s*sans-serif$/);
  });

  it('scopes every rule to the atomic theme', () => {
    const selectors = [...rules.matchAll(/(?:^|[;{}])\s*([^@{};\s][^{};]*)\{/g)].map((m) => m[1]!.trim());
    expect(selectors.length).toBeGreaterThan(20);
    for (const selector of selectors) {
      if (/^(from|to|\d+%)/.test(selector)) continue; // keyframe steps
      for (const part of selector.split(/,(?![^()]*\))/)) {
        expect(part.trim(), selector).toMatch(/data-theme='atomic'/);
      }
    }
  });

  it('styles controls with theme-wide element rules, not per container', () => {
    for (const element of ['button', 'select', 'input']) {
      expect(rules).toMatch(new RegExp(`:where\\(:root\\[data-theme='atomic'\\]\\) ${element}[\\s,{:]`));
    }
  });

  it('depends only on the app frame and the tree, never on a feature’s classes', () => {
    const frame = ['toolbar', 'side', 'overlay', 'stage', 'links', 'link', 'node', 'dot', 'halo', 'name', 'count'];
    const states = ['extinct', 'leaf', 'open', 'more', 'loading', 'selected'];
    const own = /^(atomic-|orbit|electron)/;
    const text = rules
      .replace(/^@import[^;]*;/m, '')
      .replace(/url\("[^"]*"\)|url\('[^']*'\)/g, '');
    for (const [, name] of text.matchAll(/(?<![\w\d])\.([a-z][\w-]*)/gi)) {
      if (own.test(name!)) continue;
      expect([...frame, ...states], `.${name}`).toContain(name);
    }
  });

  it('keeps extinct taxa dashed, not told apart by colour alone', () => {
    expect(rules).toMatch(/\.link\.extinct[^{]*\{[^}]*stroke-dasharray/);
    expect(rules).toMatch(/\.node\.extinct[^{]*\.dot[^{]*\{[^}]*stroke-dasharray/);
  });

  it('never changes node radii or other layout metrics', () => {
    expect(rules).not.toMatch(/(^|[;{\s])(r|rx|ry|cx|cy|x|y)\s*:/);
    // The view positions each node with its transform attribute; a CSS transform would override it.
    expect(rules).not.toMatch(/\.node[^{]*\{[^}]*(^|[;{\s])transform\s*:/);
  });

  it('stills its motion under prefers-reduced-motion', () => {
    expect(rules).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});
