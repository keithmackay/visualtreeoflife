// Marks tree nodes whose conservation status is known, and explains the marks in a small legend.
// The mark is a ring whose pattern differs per status, so it never relies on colour alone.
import { enrich, type Conservation, type Enrichment } from '../data/enrich';
import type { App } from '../types';
import './status-marks.css';

const SVG = 'http://www.w3.org/2000/svg';

/** Ring pattern per status; the stroke-dasharray for each is in status-marks.css. */
const PATTERN: Record<Conservation, string | undefined> = {
  'least-concern': undefined,
  'near-threatened': 'thin',
  vulnerable: 'solid',
  endangered: 'broken',
  'critically-endangered': 'broken-tight',
  'extinct-in-wild': 'dotted',
  extinct: 'dashed',
};

const ALL_CLASSES = Object.keys(PATTERN).map((status) => `status-${status}`);

/** The parts of the enricher this feature needs; tests pass a fake. */
export interface StatusSource {
  known(id: string): Enrichment | undefined;
  onKnown(listener: (id: string, enrichment: Enrichment) => void): () => void;
}

/** Applies `status-<conservation>` and a ring to each drawn node whose status is known; clears what no longer applies. */
export function markNodes(root: ParentNode, statusOf: (id: string) => Conservation | undefined): void {
  for (const node of root.querySelectorAll<SVGGElement>('g.node[data-id]')) {
    const status = statusOf(node.dataset.id ?? '');
    node.classList.remove(...ALL_CLASSES);
    if (status) node.classList.add(`status-${status}`);

    const pattern = status ? PATTERN[status] : undefined;
    let ring = node.querySelector<SVGCircleElement>(':scope > circle.status-ring');
    if (!pattern) {
      ring?.remove();
      continue;
    }
    if (!ring) {
      ring = document.createElementNS(SVG, 'circle');
      ring.setAttribute('class', 'status-ring');
      ring.setAttribute('aria-hidden', 'true');
      const dot = node.querySelector('circle.dot');
      dot ? dot.after(ring) : node.append(ring);
    }
    const radius = Number(node.querySelector('circle.dot')?.getAttribute('r') ?? 6);
    ring.setAttribute('r', String(radius + 4));
    ring.setAttribute('data-pattern', pattern);
  }
}

function swatch(pattern: string | undefined, extinct = false): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'swatch');
  svg.setAttribute('viewBox', '-12 -12 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const dot = document.createElementNS(SVG, 'circle');
  dot.setAttribute('class', extinct ? 'dot extinct' : 'dot');
  dot.setAttribute('r', '4');
  svg.append(dot);
  if (pattern) {
    const ring = document.createElementNS(SVG, 'circle');
    ring.setAttribute('class', 'status-ring');
    ring.setAttribute('data-pattern', pattern);
    ring.setAttribute('r', '8');
    svg.append(ring);
  }
  return svg;
}

function buildLegend(): HTMLDetailsElement {
  const legend = document.createElement('details');
  legend.className = 'legend';
  legend.open = true;
  const title = document.createElement('summary');
  title.textContent = 'Legend';
  legend.append(title);

  const list = document.createElement('ul');
  const rows: Array<[SVGSVGElement, string]> = [
    [swatch(undefined), 'Living'],
    [swatch('solid'), 'Near threatened / vulnerable'],
    [swatch('broken'), 'Endangered / critically endangered'],
    [swatch('dotted'), 'Extinct in the wild'],
    [swatch('dashed', true), 'Extinct (†)'],
  ];
  for (const [mark, label] of rows) {
    const item = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = label;
    item.append(mark, text);
    list.append(item);
  }
  const size = document.createElement('li');
  size.className = 'note';
  size.textContent = 'Node size shows the number of species.';
  list.append(size);
  legend.append(list);
  return legend;
}

export function installStatusMarks(app: App, source: StatusSource): void {
  const statusOf = (id: string): Conservation | undefined => {
    const known = source.known(id)?.conservation;
    if (known) return known;
    return app.model.get(id)?.taxon.extinct ? 'extinct' : undefined;
  };
  const remark = (): void => markNodes(app.ui.svg ?? document, statusOf);

  app.bus.on('rendered', remark);
  source.onKnown(remark);
  app.ui.overlay.append(buildLegend());
}

export function install(app: App): void {
  installStatusMarks(app, enrich);
}
