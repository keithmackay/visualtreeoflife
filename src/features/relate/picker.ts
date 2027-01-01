// One taxon picker for the relate panel: a name search with a list of hits, and "use the selected taxon".
import type { SearchHit } from '../../data/search';
import type { Taxon } from '../../types';

export interface Picker {
  element: HTMLElement;
  /** The chosen taxon, or null while nothing is chosen. */
  readonly taxon: Taxon | null;
  set(taxon: Taxon | null): void;
  /** Whether "use the selected taxon" has something to use. */
  setSelectable(taxon: Taxon | null): void;
}

interface Options {
  label: string;
  search: (query: string) => Promise<SearchHit[]>;
  onChange: () => void;
}

let pickers = 0;

export function createPicker({ label, search, onChange }: Options): Picker {
  const id = `relate-picker-${++pickers}`;
  const element = document.createElement('div');
  element.className = 'relate-picker';
  element.innerHTML = `
    <label for="${id}"></label>
    <input id="${id}" type="search" autocomplete="off" spellcheck="false"
      placeholder="Search a name" role="combobox" aria-expanded="false" aria-controls="${id}-hits" />
    <ul class="relate-hits" id="${id}-hits" role="listbox" hidden></ul>
    <button type="button" class="relate-use-selected" disabled>Use the selected taxon</button>
  `;
  element.querySelector('label')!.textContent = label;
  const input = element.querySelector('input')!;
  const list = element.querySelector('ul')!;
  const useSelected = element.querySelector<HTMLButtonElement>('.relate-use-selected')!;

  let taxon: Taxon | null = null;
  let selectable: Taxon | null = null;
  let hits: SearchHit[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asked = 0;

  const closeList = (): void => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  };

  const set = (next: Taxon | null): void => {
    taxon = next;
    element.classList.toggle('chosen', next !== null);
    if (next) input.value = next.name;
    closeList();
    onChange();
  };

  const show = (found: SearchHit[]): void => {
    hits = found;
    list.replaceChildren();
    for (const hit of found) {
      const item = document.createElement('li');
      item.setAttribute('role', 'option');
      const button = document.createElement('button');
      button.type = 'button';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = `${hit.taxon.extinct ? '† ' : ''}${hit.taxon.name}`;
      const where = document.createElement('span');
      where.className = 'where';
      where.textContent = [hit.taxon.rank, hit.lineage.slice(-2).join(' › ')].filter(Boolean).join(' · ');
      button.append(name, where);
      button.addEventListener('click', () => {
        set(hit.taxon);
        input.focus();
      });
      button.addEventListener('keydown', (event) => {
        const buttons = [...list.querySelectorAll('button')];
        const at = buttons.indexOf(button);
        if (event.key === 'ArrowDown') buttons[at + 1]?.focus();
        else if (event.key === 'ArrowUp') (buttons[at - 1] ?? input).focus();
        else if (event.key === 'Escape') {
          closeList();
          input.focus();
        } else return;
        event.preventDefault();
        event.stopPropagation();
      });
      item.append(button);
      list.append(item);
    }
    if (found.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No names found';
      list.append(empty);
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  input.addEventListener('input', () => {
    if (taxon) {
      taxon = null;
      element.classList.remove('chosen');
      onChange();
    }
    clearTimeout(timer);
    const query = input.value.trim();
    if (query.length < 2) {
      closeList();
      return;
    }
    timer = setTimeout(() => {
      const ask = ++asked;
      void search(query).then((found) => {
        if (ask === asked && !taxon) show(found);
      });
    }, 250);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && !list.hidden) {
      list.querySelector('button')?.focus();
    } else if (event.key === 'Enter' && hits[0] && !taxon && !list.hidden) {
      set(hits[0].taxon);
    } else if (event.key === 'Escape' && !list.hidden) {
      closeList();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });
  useSelected.addEventListener('click', () => {
    if (selectable) set(selectable);
  });

  return {
    element,
    get taxon() {
      return taxon;
    },
    set,
    setSelectable(next) {
      selectable = next;
      useSelected.disabled = next === null;
      useSelected.title = next ? `Use ${next.name}` : 'Select a taxon in the tree first';
    },
  };
}
