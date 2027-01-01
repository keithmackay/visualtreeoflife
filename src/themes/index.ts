// The skins. Each is a CSS file of custom properties under :root[data-theme='<id>'] (see tokens in styles/base.css).
import type { Bus } from '../bus';
import './notebook.css';
import './steampunk.css';
import './modern.css';
import './atomic.css';

export interface Theme {
  id: string;
  label: string;
}

export const THEMES: Theme[] = [
  { id: 'notebook', label: "Explorer's notebook" },
  { id: 'steampunk', label: 'Steampunk' },
  { id: 'modern', label: 'Modern science' },
  { id: 'atomic', label: "'50s future" },
];

const STORAGE_KEY = 'treeoflife.theme';
const DEFAULT_THEME = 'notebook';

export function currentTheme(): string {
  return document.documentElement.dataset.theme ?? DEFAULT_THEME;
}

export function applyTheme(id: string, bus?: Bus): void {
  const theme = THEMES.some((t) => t.id === id) ? id : DEFAULT_THEME;
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Private windows may refuse storage; the theme still applies for this visit.
  }
  bus?.emit('theme', theme);
}

export function storedTheme(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** The picker for the toolbar. */
export function themePicker(bus: Bus): HTMLElement {
  const label = document.createElement('label');
  label.className = 'theme-picker';
  const caption = document.createElement('span');
  caption.textContent = 'Look';
  const selectEl = document.createElement('select');
  selectEl.setAttribute('aria-label', 'Choose a look');
  for (const theme of THEMES) {
    const option = document.createElement('option');
    option.value = theme.id;
    option.textContent = theme.label;
    selectEl.append(option);
  }
  selectEl.value = currentTheme();
  selectEl.addEventListener('change', () => applyTheme(selectEl.value, bus));
  label.append(caption, selectEl);
  return label;
}
