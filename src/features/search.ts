// A search box in the toolbar: type a scientific or common name, then pick one hit or show them all.
// Either way the tree first closes completely, so only the branches that lead to the matches are open.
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
    if (found.length > 1) {
      // Not an option of the listbox (the arrows skip it): Enter with nothing highlighted does the same.
      const all = el('li', 'search-all');
      all.setAttribute('role', 'presentation');
      const button = el('button', undefined, `Show all ${found.length} in the tree`);
      button.type = 'button';
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        void showAll(found);
      });
      all.append(button, el('span', 'search-hint', 'Enter'));
      list.append(all);
    }
    setActive(-1);
    setOpen(true);
  };

  // The matches shown together are marked in the tree until the next search.
  let marked = new Set<string>();
  const mark = (): void => {
    app.ui.svg?.querySelectorAll<SVGGElement>('g.node').forEach((g) => {
      g.classList.toggle('search-hit', marked.has(g.getAttribute('data-id') ?? ''));
    });
  };
  const setMarked = (ids: string[]): void => {
    marked = new Set(ids);
    mark();
  };
  app.bus.on('rendered', mark);
  app.bus.on('reset', () => setMarked([]));

  /** Closes the whole tree, then opens it to every match at once and fits them in view. */
  const showAll = async (found: SearchHit[]): Promise<void> => {
    ticket++;
    clearTimeout(timer);
    setOpen(false);
    root.setAttribute('aria-busy', 'true');
    progress.textContent = `Opening the tree to ${found.length} matches…`;
    try {
      const lineages = await Promise.allSettled(found.map((hit) => app.source.lineage(hit.taxon.id)));
      app.model.collapseAll();
      const shown: string[] = [];
      for (const [i, lineage] of lineages.entries()) {
        if (lineage.status !== 'fulfilled') continue;
        // Only the path to each match: with every sibling too, several matches make a thicket.
        app.model.revealPath(lineage.value);
        shown.push(found[i]!.taxon.id);
      }
      app.select(null);
      setMarked(shown);
      app.view.render();
      app.view.fit();
      const missed = found.length - shown.length;
      progress.textContent = missed ? `Showing ${shown.length} of ${found.length} matches.` : '';
    } catch {
      progress.textContent = 'Could not open the matches.';
    } finally {
      root.setAttribute('aria-busy', 'false');
    }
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
      // Start from a closed tree, so the pick's own line of descent is the only branch open.
      setMarked([]);
      app.model.collapseAll();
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
        if (list.hidden || !count) break;
        event.preventDefault();
        // A highlighted hit opens alone; with none highlighted, Enter shows every match.
        if (hit) void pick(hit);
        else if (count === 1) void pick(hits[0]!);
        else void showAll(hits);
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
    const hit = option && hits[[...list.querySelectorAll('[role="option"]')].indexOf(option)];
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
