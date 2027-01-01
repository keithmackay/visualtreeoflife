// The source note at the foot of the side column: where the information comes from, and whose the errors are.
import type { App } from '../types';
import './disclaimer.css';

export const SOURCE_URL = 'https://www.catalogueoflife.org';

export function install(app: App): void {
  const note = document.createElement('footer');
  note.className = 'disclaimer';
  const link = document.createElement('a');
  link.href = SOURCE_URL;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Catalogue of Life';
  note.append(
    'The taxonomy here is derived from the ',
    link,
    ` (${SOURCE_URL.replace('https://', '')}); pictures, descriptions and conservation statuses come from Wikipedia and iNaturalist. Any errors are mine.`,
  );
  app.ui.side.append(note);
}
