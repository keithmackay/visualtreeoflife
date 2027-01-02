// "Surprise me" and guided tours: fly to a remarkable organism, or walk through a short story stop by stop.
import { searchTaxa } from '../data/search';
import type { App, TreeNode } from '../types';
import './tours.css';
import { anchorX, cameraLift, isPhone, showTreeView } from './phone/frame';
import { CAVEAT, REMARKABLE, TOURS, type Remarkable, type Tour } from './tours/data';

type Fetcher = (url: string) => Promise<unknown>;
type Resolver = (name: string, rank?: string) => Promise<string | undefined>;

export interface ToursOptions {
  fetcher?: Fetcher;
  resolve?: Resolver;
  random?: () => number;
  remarkable?: Remarkable[];
  tours?: Tour[];
}

export interface ToursHandle {
  /** Flies to a random organism; answers its scientific name, or undefined when none could be found. */
  surprise(): Promise<string | undefined>;
  start(tourId: string): Promise<void>;
  next(): Promise<void>;
  back(): Promise<void>;
  exit(): void;
}

const numberFormat = new Intl.NumberFormat('en');

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', className, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** The Catalogue of Life id of the accepted taxon with exactly this name (and rank, when given). */
export async function resolveTaxonId(
  fetcher: Fetcher,
  name: string,
  rank?: string,
): Promise<string | undefined> {
  const hits = await searchTaxa(fetcher, name, 30);
  return hits.find((h) => h.taxon.name === name && (!rank || h.taxon.rank === rank))?.taxon.id;
}

const defaultFetcher: Fetcher = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
};

export function createTours(app: App, options: ToursOptions = {}): ToursHandle {
  const remarkable = options.remarkable ?? REMARKABLE;
  const tours = options.tours ?? TOURS;
  const random = options.random ?? Math.random;
  const fetcher =
    options.fetcher ?? (app.source as { fetchJson?: Fetcher }).fetchJson ?? defaultFetcher;
  const ids = new Map<string, string>();
  const resolve: Resolver =
    options.resolve ??
    (async (name, rank) => {
      const key = `${name}|${rank ?? ''}`;
      let id = ids.get(key);
      if (!id) {
        id = await resolveTaxonId(fetcher, name, rank);
        if (id) ids.set(key, id);
      }
      return id;
    });

  /** Bumped by everything that moves the tree, so a slow answer for a stop we left is dropped. */
  let token = 0;
  let card: HTMLElement | null = null;
  let menu: HTMLElement | null = null;
  let active: { tour: Tour; index: number } | null = null;
  let paint: (count: number | null, noteText?: string) => void = () => {};
  let pool: Remarkable[] = [];

  const closeCard = (): void => {
    card?.remove();
    card = null;
    active = null;
  };
  const closeMenu = (): void => {
    menu?.remove();
    menu = null;
    toursButton.setAttribute('aria-expanded', 'false');
  };
  const newCard = (label: string): HTMLElement => {
    closeCard();
    const element = el('section', 'tour-card');
    element.setAttribute('aria-label', label);
    app.ui.overlay.append(element);
    card = element;
    return element;
  };

  /** On a phone the caption fills the foot of the tree: lift the taxon into the part that is left. */
  const clearOfCaption = (node: TreeNode): void => {
    if (!isPhone() || !card) return;
    const at = app.view.positionOf(node);
    if (!at) return;
    const stage = app.ui.svg.getBoundingClientRect();
    const lift = cameraLift(stage, card.getBoundingClientRect().top);
    if (lift <= 0) return;
    const k = app.view.transform.k;
    const across = anchorX(stage.width, node.expanded);
    app.view.panTo(
      { x: at.x + (stage.width / 2 - across) / k, y: at.y + lift / k },
      { duration: Math.round(app.view.duration * 1.5) },
    );
  };

  /* Surprise me */
  const showMessage = (text: string): void => {
    const element = newCard('Surprise me');
    element.append(el('p', 'tour-text', text), button('Close', 'tour-exit', closeCard));
  };
  const showSurprise = (item: Remarkable): void => {
    const element = newCard('Surprise me');
    const scientific = el('p', 'tour-sci');
    const name = el(
      item.name.includes(' ') || item.rank === 'genus' ? 'em' : 'span',
      undefined,
      item.name,
    );
    scientific.append(name);
    const actions = el('div', 'tour-actions');
    actions.append(
      button('Another', 'tour-next', () => void surprise()),
      button('Close', 'tour-exit', closeCard),
    );
    element.append(
      el('div', 'tour-kicker', 'Surprise me'),
      el('h2', 'tour-title', item.common),
      scientific,
      el('p', 'tour-text', item.hook),
      actions,
    );
  };

  async function surprise(): Promise<string | undefined> {
    const mine = ++token;
    showTreeView();
    closeMenu();
    closeCard();
    for (let tried = 0; tried < remarkable.length; tried++) {
      if (pool.length === 0) pool = [...remarkable];
      const item = pool.splice(Math.floor(random() * pool.length), 1)[0]!;
      let id: string | undefined;
      try {
        id = await resolve(item.name, item.rank);
      } catch {
        id = undefined;
      }
      if (mine !== token) return undefined;
      if (!id) continue;
      let node: TreeNode;
      try {
        node = await app.focusTaxon(id);
      } catch {
        continue;
      }
      if (mine !== token) return undefined;
      showSurprise(item);
      clearOfCaption(node);
      return item.name;
    }
    if (mine === token)
      showMessage('Could not find anything to show just now. Try again in a moment.');
    return undefined;
  }

  /* Tours */
  async function go(index: number): Promise<void> {
    if (!active) return;
    const mine = ++token;
    const { tour } = active;
    const stop = tour.stops[index]!;
    active.index = index;
    paint(stop.name ? null : 0);
    if (!stop.name) return;
    let missing = false;
    let count = 0;
    let focused: TreeNode | undefined;
    try {
      const id = await resolve(stop.name, stop.rank);
      if (mine !== token) return;
      if (id) {
        focused = await app.focusTaxon(id);
        count = focused.taxon.speciesCount;
      } else {
        missing = true;
      }
    } catch {
      missing = true;
    }
    if (mine !== token) return;
    paint(
      count,
      missing
        ? 'This name is not in this release of the Catalogue of Life, so the tree stays where it is.'
        : undefined,
    );
    if (focused) clearOfCaption(focused);
  }

  async function start(tourId: string): Promise<void> {
    const tour = tours.find((t) => t.id === tourId);
    if (!tour) return;
    showTreeView();
    closeMenu();
    const element = newCard(tour.title);
    active = { tour, index: 0 };
    const kicker = el('div', 'tour-kicker');
    const title = el('h2', 'tour-title');
    const text = el('p', 'tour-text');
    const note = el('p', 'tour-note');
    note.hidden = true;
    const dots = el('ol', 'tour-dots');
    tour.stops.forEach(() => dots.append(el('li')));
    const back = button('Back', 'tour-back', () => void backStop());
    const next = button('Next', 'tour-next', () => void nextStop());
    const exitButton = button('Exit', 'tour-exit', exit);
    const actions = el('div', 'tour-actions');
    actions.append(back, next, exitButton);
    element.append(kicker, title, text, note, dots, actions);

    paint = (count, noteText) => {
      if (!active) return;
      const { index } = active;
      const stop = tour.stops[index]!;
      const shown = count === null ? '…' : count > 0 ? numberFormat.format(count) : 'many';
      kicker.textContent = `${tour.title} · Stop ${index + 1} of ${tour.stops.length}`;
      title.textContent = stop.title;
      text.textContent = stop.text.replaceAll('{count}', shown);
      note.textContent = noteText ?? '';
      note.hidden = !noteText;
      [...dots.children].forEach((dot, i) => {
        dot.className = i < index ? 'done' : i === index ? 'current' : '';
        if (i === index) dot.setAttribute('aria-current', 'step');
        else dot.removeAttribute('aria-current');
        dot.replaceChildren(el('span', 'sr-only', `Stop ${i + 1}`));
      });
      text.scrollTop = 0; // on a small phone a long text scrolls inside the card: start each stop at the top
      back.disabled = index === 0;
      next.textContent = index === tour.stops.length - 1 ? 'Finish' : 'Next';
    };
    await go(0);
    next.focus({ preventScroll: true });
  }

  const nextStop = async (): Promise<void> => {
    if (!active) return;
    if (active.index >= active.tour.stops.length - 1) exit();
    else await go(active.index + 1);
  };
  const backStop = async (): Promise<void> => {
    if (active && active.index > 0) await go(active.index - 1);
  };
  function exit(): void {
    token++;
    closeCard();
  }

  /* Toolbar and menu */
  const surpriseButton = button('Surprise me', 'surprise-button', () => void surprise());
  const toursButton = button('Tours', 'tours-button', () => toggleMenu());
  toursButton.setAttribute('aria-haspopup', 'true');
  toursButton.setAttribute('aria-expanded', 'false');
  const spacer = app.ui.toolbar.querySelector('.spacer');
  app.ui.toolbar.insertBefore(surpriseButton, spacer);
  app.ui.toolbar.insertBefore(toursButton, spacer);

  function toggleMenu(): void {
    if (menu) return closeMenu();
    showTreeView();
    const element = el('div', 'tours-menu');
    element.append(el('h2', 'tour-title', 'Guided tours'));
    const list = el('ul');
    for (const tour of tours) {
      const item = el('li');
      const pick = button('', 'tour-pick', () => void start(tour.id));
      pick.append(
        el('span', 'tour-pick-title', tour.title),
        el('span', 'tour-pick-blurb', `${tour.blurb} (${tour.stops.length} stops)`),
      );
      item.append(pick);
      list.append(item);
    }
    element.append(list, el('p', 'tour-note', CAVEAT));
    app.ui.overlay.append(element);
    menu = element;
    toursButton.setAttribute('aria-expanded', 'true');
    element.querySelector('button')?.focus({ preventScroll: true });
  }

  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'Escape') {
      if (menu) closeMenu();
      else if (card) exit();
      else return;
    } else if (active && event.key === 'ArrowRight') void nextStop();
    else if (active && event.key === 'ArrowLeft') void backStop();
    else return;
    event.preventDefault();
  });

  return { surprise, start, next: nextStop, back: backStop, exit };
}

export function install(app: App): void {
  createTours(app);
}
