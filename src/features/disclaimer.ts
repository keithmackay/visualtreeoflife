// The source note at the foot of the side column: where the information comes from, whose the errors are,
// and where to report them.
import type { App } from '../types';
import './disclaimer.css';

export const SOURCE_URL = 'https://www.catalogueoflife.org';
export const AUTHOR_URL = 'https://www.keithjmackay.com';
export const ISSUES_URL = 'https://github.com/keithmackay/visualtreeoflife/issues';

function link(text: string, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = text;
  return a;
}

/** Opens the Sources and credits dialog (src/features/about.ts), which listens for data-sources. */
function sourcesLink(): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = '#sources';
  a.dataset.sources = '';
  a.textContent = 'Sources and credits';
  return a;
}

export function install(app: App): void {
  const note = document.createElement('footer');
  note.className = 'disclaimer';
  note.append(
    'The taxonomy here is derived from the ',
    link('Catalogue of Life', SOURCE_URL),
    ` (${SOURCE_URL.replace('https://', '')}); pictures, descriptions and conservation statuses come from Wikipedia and iNaturalist. Any errors are `,
    link('mine', AUTHOR_URL),
    '. ',
    link('Share issues here', ISSUES_URL),
    '. ',
    sourcesLink(),
    '.',
  );
  app.ui.side.append(note);
}
