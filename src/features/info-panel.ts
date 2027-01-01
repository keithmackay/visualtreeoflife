// The side panel: what the hovered or selected taxon is, its picture, and its line of descent.
import { enrich } from '../data/enrich';
import type { App, TreeNode } from '../types';

const numberFormat = new Intl.NumberFormat('en');
const SPECIES_LEVEL = new Set(['genus', 'subgenus', 'species', 'subspecies', 'variety', 'form']);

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

export function install(app: App): void {
  const panel = el('section', 'info');
  panel.setAttribute('aria-live', 'polite');
  app.ui.side.append(panel);

  let selected: TreeNode | null = null;
  let shown: TreeNode | null = null;

  const show = (node: TreeNode | null): void => {
    if (node === shown && panel.childElementCount > 0) return;
    shown = node;
    panel.replaceChildren();
    if (!node) {
      panel.append(
        el('h2', undefined, 'The tree of life'),
        el(
          'p',
          'hint',
          'Click a branch to open it. Drag to pan, scroll to zoom. Every name comes from the Catalogue of Life.',
        ),
      );
      return;
    }
    const { taxon } = node;
    panel.append(el('div', 'rank', taxon.rank));
    const title = el('h2', SPECIES_LEVEL.has(taxon.rank) ? 'binomial' : undefined, taxon.name);
    panel.append(title);
    const common = el('p', 'common');
    panel.append(common);

    const facts = el('ul', 'facts');
    if (taxon.extinct) facts.append(el('li', 'status-extinct', '† Extinct'));
    if (taxon.speciesCount > 1) {
      facts.append(el('li', undefined, `${numberFormat.format(taxon.speciesCount)} species`));
    }
    if (taxon.authorship) facts.append(el('li', undefined, taxon.authorship));
    panel.append(facts);

    const image = el('img');
    image.alt = '';
    image.hidden = true;
    const summary = el('p', 'summary');
    panel.append(image, summary);

    const lineage = el('ol', 'lineage');
    lineage.setAttribute('aria-label', 'Lineage');
    for (const ancestor of app.model.pathTo(node)) {
      const item = el('li');
      if (ancestor === node) {
        item.textContent = ancestor.taxon.name;
      } else {
        const button = el('button', undefined, ancestor.taxon.name);
        button.type = 'button';
        button.addEventListener('click', () => app.select(ancestor));
        item.append(button);
      }
      lineage.append(item);
    }
    panel.append(lineage);

    if (node !== app.model.root) {
      const source = el('p');
      const link = el('a', undefined, 'Catalogue of Life record');
      link.href = `https://www.catalogueoflife.org/data/taxon/${encodeURIComponent(taxon.id)}`;
      link.target = '_blank';
      link.rel = 'noopener';
      source.append(link);
      panel.append(source);

      void enrich(taxon).then((extra) => {
        if (shown !== node) return;
        if (extra.commonName) common.textContent = extra.commonName;
        if (extra.summary) summary.textContent = extra.summary;
        if (extra.imageUrl) {
          image.src = extra.imageUrl;
          image.alt = extra.commonName ?? taxon.name;
          image.hidden = false;
        }
        if (extra.url) {
          const more = el('a', undefined, 'Read more');
          more.href = extra.url;
          more.target = '_blank';
          more.rel = 'noopener';
          source.append(' · ', more);
        }
      });
    }
  };

  // Hovering previews a taxon; leaving goes back to the selected one.
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  app.bus.on('hover', (node) => {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => show(node ?? selected), node ? 120 : 400);
  });
  app.bus.on('select', (node) => {
    selected = node;
    clearTimeout(hoverTimer);
    show(node);
  });
  show(null);
}
