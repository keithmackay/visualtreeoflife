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
  { id: 'steampunk', label: 'Steampunk' },
  { id: 'notebook', label: "Explorer's notebook" },
  { id: 'modern', label: 'Modern science' },
  { id: 'atomic', label: "'50s future" },
];

/** The cookie that holds the look a visitor chose; without it they get the default. */
export const THEME_COOKIE = 'look';
export const DEFAULT_THEME = 'steampunk';
const ONE_YEAR_S = 365 * 24 * 60 * 60;

export function currentTheme(): string {
  return document.documentElement.dataset.theme ?? DEFAULT_THEME;
}

const known = (id: string | undefined): id is string => THEMES.some((t) => t.id === id);

/** Shows the look for this visit. It is not remembered: see chooseTheme. */
export function applyTheme(id: string, bus?: Bus): void {
  const theme = known(id) ? id : DEFAULT_THEME;
  document.documentElement.dataset.theme = theme;
  bus?.emit('theme', theme);
}

/** The visitor picked a look: show it and remember it in a cookie for a year. */
export function chooseTheme(id: string, bus?: Bus): void {
  applyTheme(id, bus);
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${THEME_COOKIE}=${encodeURIComponent(currentTheme())}; Max-Age=${ONE_YEAR_S}; Path=/; SameSite=Lax${secure}`;
}

/** The look the visitor chose on an earlier visit, or the default. */
export function storedTheme(): string {
  const pair = document.cookie.split('; ').find((entry) => entry.startsWith(`${THEME_COOKIE}=`));
  const id = pair ? decodeURIComponent(pair.slice(THEME_COOKIE.length + 1)) : undefined;
  return known(id) ? id : DEFAULT_THEME;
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
  selectEl.addEventListener('change', () => chooseTheme(selectEl.value, bus));
  label.append(caption, selectEl);
  return label;
}
