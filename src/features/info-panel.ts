// The side panel: what the hovered or selected taxon is, its picture, and its line of descent.
import { conservationLabel, enrich, iucnCode, kingdomOf, type Conservation } from '../data/enrich';
import type { App, TreeNode } from '../types';
import './info-panel.css';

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

/** The labelled status badge: full words, the IUCN code, and a glyph so it does not rely on colour. */
function setBadge(badge: HTMLElement, status: Conservation, code?: string): void {
  const extinct = status === 'extinct';
  const label = conservationLabel(status);
  const iucn = code ?? iucnCode(status);
  badge.className = `status-badge status-${status}`;
  badge.textContent = `${extinct ? '† ' : ''}${label}${iucn ? ` (${iucn})` : ''}`;
  badge.hidden = false;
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
    const badge = el('p', 'status-badge');
    badge.hidden = true;
    const showStatus = (status: Conservation | undefined, code?: string): void => {
      if (status) setBadge(badge, status, code);
    };
    panel.append(common, badge);
    if (taxon.extinct) showStatus('extinct');

    const facts = el('ul', 'facts');
    if (taxon.speciesCount > 1) {
      facts.append(el('li', undefined, `${numberFormat.format(taxon.speciesCount)} species`));
    }
    if (taxon.authorship) facts.append(el('li', undefined, taxon.authorship));
    panel.append(facts);

    const canEnrich = node !== app.model.root;
    const figure = el('figure', canEnrich ? 'photo loading' : 'photo');
    figure.hidden = !canEnrich;
    const image = el('img');
    image.alt = '';
    image.hidden = true;
    const credit = el('figcaption', 'credit');
    credit.hidden = true;
    figure.append(image, credit);
    const summary = el('p', canEnrich ? 'summary loading' : 'summary');
    panel.append(figure, summary);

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

      const kingdom = kingdomOf(app.model.pathTo(node).map((n) => n.taxon));
      void enrich(taxon, kingdom).then((extra) => {
        if (shown !== node) return;
        figure.classList.remove('loading');
        summary.classList.remove('loading');
        if (extra.commonName) common.textContent = extra.commonName;
        if (extra.summary) summary.textContent = extra.summary;
        if (!taxon.extinct || extra.conservation === 'extinct') showStatus(extra.conservation, extra.iucn);
        if (extra.imageUrl) {
          image.src = extra.imageUrl;
          image.alt = extra.commonName ?? taxon.name;
          image.hidden = false;
          const { imageCredit, imageLicense } = extra;
          const parts = [imageCredit, imageLicense && !imageCredit?.includes(imageLicense) ? imageLicense : undefined];
          const line = parts.filter(Boolean).join(' · ');
          credit.textContent = line ? `Photo: ${line}` : '';
          credit.hidden = !line;
        } else {
          figure.hidden = true;
        }
        if (!extra.summary) summary.hidden = true;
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
