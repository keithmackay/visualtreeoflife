import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bus } from '../bus';
import type { App } from '../types';
import { install } from './search';

vi.mock('./search.css', () => ({}));

const hit = (id: string, name: string, opts: { rank?: string; extinct?: boolean } = {}) => ({
  usage: {
    id,
    extinct: opts.extinct === true,
    name: { scientificName: name, rank: opts.rank ?? 'species' },
  },
  classification: [
    { id: 'a', name: 'Mammalia' },
    { id: 'b', name: 'Carnivora' },
    { id: 'c', name: 'Felidae' },
    { id, name },
  ],
});

interface Deferred {
  url: string;
  resolve: (value: unknown) => void;
}

function setup(answer?: (url: string) => unknown) {
  document.body.innerHTML = '<div class="toolbar"><span class="spacer"></span></div>';
  const toolbar = document.querySelector<HTMLElement>('.toolbar')!;
  const pending: Deferred[] = [];
  const urls: string[] = [];
  const fetchJson = vi.fn((url: string) => {
    urls.push(url);
    if (answer) return Promise.resolve(answer(url));
    return new Promise((resolve) => pending.push({ url, resolve }));
  });
  let finishFocus: () => void = () => {};
  const focusTaxon = vi.fn(
    () => new Promise((resolve) => (finishFocus = () => resolve({ taxon: {} }))),
  );
  const app = {
    source: { fetchJson },
    bus: new Bus(),
    ui: { toolbar },
    focusTaxon,
  } as unknown as App;
  install(app);
  const input = toolbar.querySelector<HTMLInputElement>('input[role="combobox"]')!;
  const type = (value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const key = (k: string) =>
    input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
  const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
  return {
    input,
    type,
    key,
    options,
    listbox,
    pending,
    urls,
    fetchJson,
    focusTaxon,
    finishFocus: () => finishFocus(),
    toolbar,
  };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('search feature', () => {
  it('debounces typing into a single lookup', async () => {
    const s = setup(() => ({ result: [hit('1', 'Panthera tigris')] }));
    s.type('t');
    s.type('ti');
    s.type('tig');
    await vi.advanceTimersByTimeAsync(150);
    expect(s.fetchJson).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(s.fetchJson).toHaveBeenCalled();
    expect(s.urls.every((u) => u.includes('q=tig&'))).toBe(true);
  });

  it('shows a loading state, then name, rank, dagger and lineage for each hit', async () => {
    const s = setup();
    s.type('tiger');
    await vi.advanceTimersByTimeAsync(200);
    expect(s.listbox().textContent).toContain('Searching');
    for (const p of s.pending) {
      p.resolve(
        p.url.includes('PREFIX')
          ? {
              result: [
                hit('1', 'Panthera tigris'),
                hit('2', 'Smilodon', { rank: 'genus', extinct: true }),
              ],
            }
          : { result: [] },
      );
    }
    await flush();
    const [second, first] = s.options(); // the genus outranks the species
    expect(first?.querySelector('i')?.textContent).toBe('Panthera tigris');
    expect(first?.textContent).toContain('species');
    expect(first?.textContent).toContain('Felidae ‹ Carnivora ‹ Mammalia');
    expect(first?.textContent).not.toContain('†');
    expect(second?.textContent).toContain('†');
    expect(s.input.getAttribute('aria-expanded')).toBe('true');
  });

  it('does not show names above genus in italics', async () => {
    const s = setup(() => ({
      result: [hit('1', 'Felidae', { rank: 'family' })],
    }));
    s.type('fel');
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    expect(s.options()[0]?.querySelector('i')).toBeNull();
  });

  it('ignores an old answer that arrives during the newer query debounce window', async () => {
    const s = setup();
    s.type('oak');
    await vi.advanceTimersByTimeAsync(200);
    const old = [...s.pending];
    s.pending.length = 0;
    s.type('oaks');
    await vi.advanceTimersByTimeAsync(50); // the new search has not started yet
    for (const p of old) p.resolve({ result: [hit('1', 'Stale name')] });
    await flush();
    expect(s.listbox().textContent).not.toContain('Stale');
    expect(s.options()).toHaveLength(0);
  });

  it('ignores an answer that arrives after a newer search', async () => {
    const s = setup();
    s.type('oak');
    await vi.advanceTimersByTimeAsync(200);
    const old = [...s.pending];
    s.pending.length = 0;
    s.type('oaks');
    await vi.advanceTimersByTimeAsync(200);
    const fresh = [...s.pending];
    for (const p of fresh) {
      p.resolve({
        result: p.url.includes('PREFIX') ? [hit('2', 'Quercus robur')] : [],
      });
    }
    await flush();
    for (const p of old) p.resolve({ result: [hit('1', 'Stale name')] });
    await flush();
    expect(s.options()).toHaveLength(1);
    expect(s.listbox().textContent).toContain('Quercus robur');
    expect(s.listbox().textContent).not.toContain('Stale');
  });

  it('says so when nothing matches', async () => {
    const s = setup(() => ({ result: [] }));
    s.type('zzzz');
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    expect(s.options()).toHaveLength(0);
    expect(s.listbox().textContent).toContain('No match in the Catalogue of Life');
  });

  it('selects with arrows and Enter following the combobox pattern', async () => {
    const s = setup(() => ({
      result: [hit('1', 'Panthera tigris'), hit('2', 'Panthera leo')],
    }));
    s.type('pan');
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    const [a, b] = s.options();
    expect(s.input.hasAttribute('aria-activedescendant')).toBe(false);
    s.key('ArrowDown');
    expect(s.input.getAttribute('aria-activedescendant')).toBe(a?.id);
    s.key('ArrowDown');
    expect(s.input.getAttribute('aria-activedescendant')).toBe(b?.id);
    expect(b?.getAttribute('aria-selected')).toBe('true');
    s.key('ArrowDown'); // wraps
    expect(s.input.getAttribute('aria-activedescendant')).toBe(a?.id);
    s.key('ArrowUp'); // wraps back
    expect(s.input.getAttribute('aria-activedescendant')).toBe(b?.id);
    s.key('Enter');
    expect(s.focusTaxon).toHaveBeenCalledWith('2');
    expect(s.input.getAttribute('aria-expanded')).toBe('false');
    expect(s.input.value).toBe('Panthera leo');
  });

  it('Escape closes the list, and a click picks a result', async () => {
    const s = setup(() => ({ result: [hit('1', 'Panthera tigris')] }));
    s.type('pan');
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    s.key('Escape');
    expect(s.input.getAttribute('aria-expanded')).toBe('false');
    s.key('ArrowDown');
    expect(s.input.getAttribute('aria-expanded')).toBe('true');
    s.options()[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(s.focusTaxon).toHaveBeenCalledWith('1');
    expect(s.input.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on an outside click', async () => {
    const s = setup(() => ({ result: [hit('1', 'Panthera tigris')] }));
    s.type('pan');
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(s.input.getAttribute('aria-expanded')).toBe('false');
  });

  it('"/" focuses the box, except while typing elsewhere', () => {
    const s = setup(() => ({ result: [] }));
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: '/',
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(document.activeElement).toBe(s.input);
    s.input.blur();
    const other = document.createElement('textarea');
    document.body.append(other);
    other.focus();
    other.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: '/',
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(document.activeElement).toBe(other);
  });

  it('shows progress while the tree opens to the pick, then clears it', async () => {
    const s = setup(() => ({ result: [hit('1', 'Panthera tigris')] }));
    s.type('pan');
    await vi.advanceTimersByTimeAsync(200);
    await flush();
    s.key('ArrowDown');
    s.key('Enter');
    const status = document.querySelector<HTMLElement>('[role="status"]')!;
    expect(status.textContent).toContain('Opening the tree to Panthera tigris');
    expect(s.toolbar.querySelector('.search')?.getAttribute('aria-busy')).toBe('true');
    s.finishFocus();
    await flush();
    expect(s.toolbar.querySelector('.search')?.getAttribute('aria-busy')).toBe('false');
    expect(status.textContent).toBe('');
  });
});
