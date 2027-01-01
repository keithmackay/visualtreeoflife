import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Bus } from '../bus';
import type { App, TreeNode } from '../types';
import { cardLabel, install } from './phone';

const node = (name: string): TreeNode =>
  ({ taxon: { id: name, name, rank: 'species', extinct: false, speciesCount: 1, childCount: 0 } }) as TreeNode;

function setup(isPhone = true) {
  document.body.innerHTML = `
    <div id="app">
      <header class="toolbar"><h1 class="brand">Tree</h1><button class="tours-button">Tours</button>
        <div class="zoom-controls"><button class="zoom">+</button></div></header>
      <main class="stage"><svg></svg><div class="overlay"><details class="legend" open></details></div></main>
      <aside class="side"></aside>
    </div>`;
  const frame = document.querySelector<HTMLElement>('#app')!;
  vi.stubGlobal('matchMedia', () => ({ matches: isPhone, addEventListener: () => {} }));
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => (run(), 0));
  const bus = new Bus();
  const root = node('Life');
  const centerOn = vi.fn();
  const fit = vi.fn();
  const app = {
    bus,
    model: { root },
    view: { centerOn, fit },
    ui: {
      toolbar: frame.querySelector('.toolbar'),
      side: frame.querySelector('.side'),
      overlay: frame.querySelector('.overlay'),
      svg: frame.querySelector('svg'),
    },
  } as unknown as App;
  install(app);
  const [treeTab, cardTab] = [...frame.querySelectorAll<HTMLButtonElement>('.view-tabs button')];
  return { frame, bus, root, centerOn, fit, treeTab: treeTab!, cardTab: cardTab! };
}

describe('phone layout', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('starts on the tree and switches between the tree and the card', () => {
    const { frame, treeTab, cardTab } = setup();
    expect(frame.dataset.view).toBe('tree');
    expect(treeTab.getAttribute('aria-selected')).toBe('true');
    cardTab.click();
    expect(frame.dataset.view).toBe('card');
    expect(cardTab.getAttribute('aria-selected')).toBe('true');
    expect(treeTab.getAttribute('aria-selected')).toBe('false');
  });

  it('names the card tab after the selected taxon and flags it until it is read', () => {
    const { bus, cardTab } = setup();
    expect(cardTab.textContent).toContain('Details');
    bus.emit('select', node('Raphus cucullatus'));
    expect(cardTab.textContent).toContain('Raphus cucullatus');
    expect(cardTab.classList.contains('has-news')).toBe(true);
    cardTab.click();
    expect(cardTab.classList.contains('has-news')).toBe(false);
    expect(cardLabel(null)).toBe('Details');
  });

  it('re-centres the tree on the selected taxon when coming back to it', () => {
    const { bus, centerOn, treeTab, cardTab } = setup();
    const dodo = node('Raphus cucullatus');
    bus.emit('select', dodo);
    cardTab.click();
    centerOn.mockClear();
    treeTab.click();
    expect(centerOn).toHaveBeenCalledWith(dodo, { duration: 0 });
  });

  describe('the answer to "How are they related?"', () => {
    const title = 'How they’re related';
    const note = (frame: HTMLElement) => frame.querySelector<HTMLElement>('.phone-answer')!;

    it('shows over the tree, takes the card tab, and leads to the card', () => {
      const { frame, bus, cardTab, treeTab, fit } = setup();
      bus.emit('select', node('Chordata'));
      bus.emit('answer', { title, text: 'They share the phylum Mollusca.' });
      expect(note(frame).hidden).toBe(false);
      expect(note(frame).textContent).toContain('They share the phylum Mollusca.');
      expect(cardTab.textContent).toContain(title);
      expect(cardTab.classList.contains('has-news')).toBe(true);
      expect(frame.classList.contains('has-answer')).toBe(true);
      note(frame).querySelector('button')!.click();
      expect(frame.dataset.view).toBe('card');
      treeTab.click();
      expect(fit).toHaveBeenCalled();
    });

    it('takes better wording without coming back once closed', () => {
      const { frame, bus } = setup();
      bus.emit('answer', { title, text: 'Whale and Hippo' });
      note(frame).querySelectorAll('button')[1]!.click();
      bus.emit('answer', { title, text: 'The blue whale and the hippopotamus' });
      expect(note(frame).hidden).toBe(true);
      expect(note(frame).textContent).toContain('The blue whale');
    });

    it('gives way to the next taxon picked, and to being cleared', () => {
      const { frame, bus, cardTab } = setup();
      bus.emit('answer', { title, text: 'x' });
      bus.emit('select', node('Chordata'));
      expect(note(frame).hidden).toBe(true);
      expect(cardTab.textContent).toContain('Chordata');
      expect(frame.classList.contains('has-answer')).toBe(false);
      bus.emit('answer', null);
      bus.emit('answer', { title, text: 'y' });
      expect(note(frame).hidden).toBe(false);
      bus.emit('answer', null);
      expect(note(frame).hidden).toBe(true);
      expect(cardTab.textContent).toContain('Chordata');
    });
  });

  it('folds the toolbar behind a Menu button that closes once something is chosen, but not on zoom', () => {
    const { frame } = setup();
    const toolbar = frame.querySelector('.toolbar')!;
    const more = frame.querySelector<HTMLButtonElement>('.toolbar-more')!;
    more.click();
    expect(toolbar.classList.contains('menu-open')).toBe(true);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    frame.querySelector<HTMLButtonElement>('.zoom')!.click();
    expect(toolbar.classList.contains('menu-open')).toBe(true);
    frame.querySelector<HTMLButtonElement>('.tours-button')!.click();
    expect(toolbar.classList.contains('menu-open')).toBe(false);
  });

  it('folds the legend on a phone and leaves it open on a desktop', async () => {
    const phone = setup(true);
    await Promise.resolve();
    expect(phone.frame.querySelector('details.legend')!.hasAttribute('open')).toBe(false);
    const desktop = setup(false);
    await Promise.resolve();
    expect(desktop.frame.querySelector('details.legend')!.hasAttribute('open')).toBe(true);
  });
});
