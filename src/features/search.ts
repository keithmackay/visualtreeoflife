// A search box in the toolbar: type a scientific or common name, pick a hit, and the tree opens to it.
import { searchTaxa, type SearchHit } from '../data/search';
import type { App } from '../types';
import './search.css';

const DEBOUNCE_MS = 200;
const ITALIC_RANKS = new Set(['genus', 'subgenus', 'species', 'subspecies', 'variety', 'form']);
const LISTBOX_ID = 'search-listbox';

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

type Fetcher = (url: string) => Promise<unknown>;

export function install(app: App): void {
  const fetcher = (app.source as { fetchJson?: Fetcher }).fetchJson;
  if (!fetcher) return;

  const root = el('div', 'search');
  root.setAttribute('aria-busy', 'false');
  const input = el('input');
  input.type = 'search';
  input.placeholder = 'Search: tiger, oak, Tyrannosaurus…  ( / )';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-label', 'Search the tree of life');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', LISTBOX_ID);
  input.setAttribute('aria-expanded', 'false');
  const list = el('ul', 'search-results');
  list.id = LISTBOX_ID;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Matching taxa');
  list.hidden = true;
  const progress = el('div', 'search-progress');
  progress.setAttribute('role', 'status');
  root.append(input, list, progress);
  app.ui.toolbar.querySelector('.spacer')?.before(root) ?? app.ui.toolbar.append(root);

  let hits: SearchHit[] = [];
  let active = -1;
  let ticket = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const setOpen = (open: boolean): void => {
    list.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    if (!open) setActive(-1);
  };

  const setActive = (index: number): void => {
    active = index;
    const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
    const current = options[index];
    if (current) {
      input.setAttribute('aria-activedescendant', current.id);
      current.scrollIntoView?.({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };

  const showMessage = (text: string): void => {
    hits = [];
    list.replaceChildren(el('li', 'search-message', text));
    setOpen(true);
  };

  const renderHits = (found: SearchHit[]): void => {
    hits = found;
    if (!found.length) return showMessage('No match in the Catalogue of Life');
    list.replaceChildren(
      ...found.map((hit, i) => {
        const { taxon } = hit;
        const option = el('li', 'search-option');
        option.id = `search-option-${i}`;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        const head = el('div', 'search-head');
        const name = el(ITALIC_RANKS.has(taxon.rank) ? 'i' : 'span', 'search-name', taxon.name);
        head.append(name);
        if (taxon.extinct) {
          const dagger = el('span', 'search-extinct', '†');
          dagger.title = 'Extinct';
          dagger.setAttribute('aria-label', 'extinct');
          head.append(dagger);
        }
        head.append(el('span', 'search-rank', taxon.rank));
        option.append(head);
        const lineage = hit.lineage.slice(-3).reverse().join(' ‹ ');
        if (lineage) option.append(el('div', 'search-lineage', lineage));
        return option;
      }),
    );
    setActive(-1);
    setOpen(true);
  };

  const run = async (query: string): Promise<void> => {
    const mine = ++ticket;
    showMessage('Searching…');
    list.firstElementChild?.classList.add('loading');
    const found = await searchTaxa(fetcher, query).catch(() => []);
    if (mine !== ticket) return; // a newer search has started; this answer is stale
    renderHits(found);
  };

  const pick = async (hit: SearchHit): Promise<void> => {
    ticket++;
    clearTimeout(timer);
    input.value = hit.taxon.name;
    setOpen(false);
    root.setAttribute('aria-busy', 'true');
    progress.textContent = `Opening the tree to ${hit.taxon.name}…`;
    try {
      await app.focusTaxon(hit.taxon.id);
      progress.textContent = '';
    } catch {
      progress.textContent = `Could not open ${hit.taxon.name}.`;
    } finally {
      root.setAttribute('aria-busy', 'false');
    }
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    ticket++; // any answer still in flight is now stale, even before the new search starts
    const query = input.value.trim();
    if (!query) {
      ticket++;
      setOpen(false);
      return;
    }
    timer = setTimeout(() => void run(query), DEBOUNCE_MS);
  });

  input.addEventListener('keydown', (event) => {
    const count = hits.length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (list.hidden) {
          if (count) setOpen(true);
          else if (input.value.trim()) void run(input.value.trim());
          if (!count) return;
        }
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive(active < 0 ? (step > 0 ? 0 : count - 1) : (active + step + count) % count);
        break;
      }
      case 'Enter': {
        const hit = hits[active];
        if (!list.hidden && hit) {
          event.preventDefault();
          void pick(hit);
        }
        break;
      }
      case 'Escape':
        if (!list.hidden) {
          event.preventDefault();
          setOpen(false);
        }
        break;
    }
  });

  input.addEventListener('focus', () => {
    if (hits.length && list.hidden) setOpen(true);
  });

  list.addEventListener('mousedown', (event) => event.preventDefault()); // keep focus in the box
  list.addEventListener('click', (event) => {
    const option = (event.target as Element).closest<HTMLElement>('[role="option"]');
    const hit = option && hits[[...list.children].indexOf(option)];
    if (hit) void pick(hit);
  });

  document.addEventListener('pointerdown', (event) => {
    if (!root.contains(event.target as Node)) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    input.focus();
    input.select();
  });
}
