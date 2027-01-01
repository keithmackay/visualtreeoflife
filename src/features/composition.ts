// The side section that shows what the selected taxon is made of: its children by species, living and lost, and its rank ladder.
import { scaleLinear } from 'd3';
import type { App, Taxon, TreeNode } from '../types';
import './composition.css';

const CHILD_PAGE = 100;
const TOP_N = 8;
const numberFormat = new Intl.NumberFormat('en');

export interface Bar {
  /** Taxon id; null for the summed "others" bar. */
  id: string | null;
  name: string;
  count: number;
  /** Share of the species counted across all loaded children, 0 to 1. */
  share: number;
  extinct: boolean;
  /** How many taxa the bar stands for. */
  taxa: number;
}

export interface Composition {
  bars: Bar[];
  others: Bar | null;
  total: number;
}

/** The biggest n children by species count, and the rest summed as one "others" bar. */
export function topWithOthers(children: readonly Taxon[], n = TOP_N): Composition {
  const sorted = [...children].sort((a, b) => b.speciesCount - a.speciesCount);
  const total = sorted.reduce((sum, c) => sum + c.speciesCount, 0);
  const share = (count: number): number => (total > 0 ? count / total : 0);
  const bars: Bar[] = sorted.slice(0, n).map((c) => ({
    id: c.id,
    name: c.name,
    count: c.speciesCount,
    share: share(c.speciesCount),
    extinct: c.extinct,
    taxa: 1,
  }));
  const rest = sorted.slice(n);
  const restCount = rest.reduce((sum, c) => sum + c.speciesCount, 0);
  const others: Bar | null = rest.length
    ? {
        id: null,
        name: 'others',
        count: restCount,
        share: share(restCount),
        extinct: false,
        taxa: rest.length,
      }
    : null;
  return { bars, others, total };
}

export function formatShare(share: number): string {
  const pct = share * 100;
  return pct > 0 && pct < 1 ? 'less than 1%' : `${Math.round(pct)}%`;
}

/** One plain sentence about who dominates, from the data. */
export function describeComposition(parent: Taxon, bars: readonly Bar[], total: number): string {
  if (bars.length === 0 || total <= 0) {
    return `The Catalogue of Life gives no species counts for the groups inside ${parent.name}.`;
  }
  const top = bars[0]!;
  if (bars.length === 1 && top.share >= 1) {
    return `${parent.name} has one group listed, ${top.name}.`;
  }
  return `${top.name} makes up ${formatShare(top.share)} of the species listed in ${parent.name}.`;
}

export interface Split {
  living: number;
  extinct: number;
  total: number;
  extinctShare: number;
}

export function extinctSplit(children: readonly Taxon[]): Split {
  const extinct = children.filter((c) => c.extinct).length;
  const total = children.length;
  return {
    living: total - extinct,
    extinct,
    total,
    extinctShare: total ? extinct / total : 0,
  };
}

const BASE_GLOSS: Record<string, string> = {
  root: 'The starting point: all life.',
  domain: 'The broadest grouping, such as bacteria or organisms with complex cells.',
  kingdom: 'A major branch of life, such as animals, plants or fungi.',
  phylum: 'A group sharing one basic body plan, such as all animals with a backbone.',
  class: 'A group of related orders, such as mammals or insects.',
  order: 'A group of related families, such as beetles or primates.',
  family: 'A group of closely related genera, such as cats or oaks.',
  tribe: 'A cluster of related genera within a family.',
  genus: 'A group of very similar species, the first half of a species name.',
  species: 'A kind of organism whose members can breed with each other.',
  subspecies: 'A distinct local form or population within one species.',
  variety: 'A minor, naturally occurring variant within a species.',
  form: 'A small variation in appearance within a species.',
  section: 'A subdivision of a genus, between the genus and its species.',
  series: 'A small subdivision of a genus, between the genus and its species.',
  cohort: 'An in-between grouping used to organise classes or orders.',
  legion: 'An in-between grouping used to organise classes or orders.',
};

const MAIN_RANKS = [
  'domain',
  'kingdom',
  'phylum',
  'class',
  'order',
  'family',
  'genus',
  'species',
] as const;

const PREFIXES: [string, (main: string) => string][] = [
  ['super', (r) => `A grouping just above a ${r}, joining several of them.`],
  ['sub', (r) => `A subdivision of a ${r}.`],
  ['infra', (r) => `A level below the subdivisions of a ${r}.`],
  ['parv', (r) => `A small, in-between level beneath a ${r}.`],
  ['micro', (r) => `A small, in-between level beneath a ${r}.`],
  ['mega', (r) => `A large, in-between level above a ${r}.`],
  ['epi', (r) => `An in-between level above a ${r}.`],
  ['giga', (r) => `A large, in-between level above a ${r}.`],
];

/** A one-line plain-English meaning of a rank name. */
export function rankGloss(rank: string): string {
  const r = rank.toLowerCase().replace(/_/g, ' ');
  if (BASE_GLOSS[r]) return BASE_GLOSS[r];
  if (r === 'unranked' || r === 'clade' || r === 'no rank' || r === 'informal') {
    return 'A group with no formal rank, placed in the tree by its ancestry alone.';
  }
  for (const [prefix, gloss] of PREFIXES) {
    if (!r.startsWith(prefix)) continue;
    const rest = r.slice(prefix.length);
    const main = (MAIN_RANKS as readonly string[]).includes(rest) ? rest : null;
    if (main) return gloss(main);
    if (rest === 'tribe') return 'A subdivision of a tribe of related genera.';
  }
  return `A rank used by taxonomists (“${rank}”) to place this group between its neighbours.`;
}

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

const SVG_NS = 'http://www.w3.org/2000/svg';
const LADDER_KEY = 'composition.ladder.open';
let patternCounter = 0;

function readLadderOpen(): boolean {
  try {
    return sessionStorage.getItem(LADDER_KEY) !== 'false';
  } catch {
    return true;
  }
}

function writeLadderOpen(open: boolean): void {
  try {
    sessionStorage.setItem(LADDER_KEY, String(open));
  } catch {
    /* storage unavailable: the choice lasts until the next render only */
  }
}

interface Loaded {
  taxa: Taxon[];
  total: number;
}

/**
 * Selects a child shown in the chart. The chart read its children straight from the source, so the
 * tree may not hold them yet: open the parent and page its children in until the child is there,
 * then let the app open the lineage, centre and select it.
 */
export async function selectChild(
  app: Pick<App, 'model' | 'focusTaxon'>,
  parent: TreeNode,
  id: string,
): Promise<void> {
  const { model } = app;
  await model.expand(parent);
  while (!model.get(id) && model.remaining(parent) > 0) {
    const before = parent.fetched;
    await model.loadMore(parent);
    if (parent.fetched === before) break;
  }
  await app.focusTaxon(id);
}

export function install(app: App): void {
  const section = el('section', 'composition');
  app.ui.side.append(section);

  const cache = new Map<string, Promise<Loaded>>();
  const load = (node: TreeNode): Promise<Loaded> => {
    const id = node.taxon.id;
    let pending = cache.get(id);
    if (!pending) {
      const page =
        node === app.model.root ? app.source.roots() : app.source.children(id, 0, CHILD_PAGE);
      pending = page.then((p) => ({ taxa: p.taxa, total: p.total }));
      pending.catch(() => cache.delete(id));
      cache.set(id, pending);
    }
    return pending;
  };

  let current: TreeNode | null = null;

  const choose = (id: string): void => {
    if (current) void selectChild(app, current, id);
  };

  const drawBars = (parent: Taxon, comp: Composition, unloaded: number): HTMLElement => {
    const box = el('div', 'bars');
    const rows = [...comp.bars, ...(comp.others ? [comp.others] : [])];
    const width = 308;
    const rowH = 36;
    const labelW = 0;
    const max = Math.max(1, ...rows.map((r) => r.count));
    const x = scaleLinear()
      .domain([0, max])
      .range([0, width - labelW]);
    const patternId = `composition-hatch-${patternCounter++}`;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${rows.length * rowH}`);
    svg.setAttribute('class', 'bar-chart');
    svg.setAttribute('role', 'img');
    svg.setAttribute(
      'aria-label',
      `Children of ${parent.name} by species: ` +
        rows
          .map((r) => `${r.name} ${numberFormat.format(r.count)} (${formatShare(r.share)})`)
          .join(', '),
    );
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML =
      `<pattern id="${patternId}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<rect width="6" height="6" class="hatch-bg"/><line x1="0" y1="0" x2="0" y2="6" class="hatch-line"/></pattern>`;
    svg.append(defs);

    rows.forEach((row, i) => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('transform', `translate(0,${i * rowH})`);
      g.setAttribute('class', `bar${row.extinct ? ' extinct' : ''}${row.id ? ' clickable' : ''}`);
      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('class', 'bar-label');
      label.setAttribute('y', '13');
      const name = document.createElementNS(SVG_NS, 'tspan');
      name.setAttribute('class', 'bar-name');
      name.textContent = (row.extinct ? '† ' : '') + row.name + (row.id ? '' : ` (${row.taxa})`);
      const figures = document.createElementNS(SVG_NS, 'tspan');
      figures.setAttribute('class', 'bar-figures');
      figures.setAttribute('dx', '6');
      figures.textContent = `${numberFormat.format(row.count)} · ${formatShare(row.share)}`;
      label.append(name, figures);
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('class', 'bar-rect');
      rect.setAttribute('x', '0');
      rect.setAttribute('y', '19');
      rect.setAttribute('height', '10');
      rect.setAttribute('width', String(row.count > 0 ? Math.max(2, x(row.count)) : 0));
      if (row.extinct) rect.setAttribute('fill', `url(#${patternId})`);
      g.append(label, rect);
      if (row.id) {
        const id = row.id;
        g.setAttribute('role', 'button');
        g.setAttribute('tabindex', '0');
        g.setAttribute('aria-label', `Select ${row.name}`);
        g.addEventListener('click', () => choose(id));
        g.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            choose(id);
          }
        });
      }
      svg.append(g);
    });
    box.append(svg);

    // Visually hidden table: the chart's text alternative.
    const table = el('table', 'visually-hidden');
    table.append(el('caption', undefined, `Children of ${parent.name} by number of species`));
    const head = el('tr');
    for (const h of ['Group', 'Species', 'Share']) head.append(el('th', undefined, h));
    table.append(head);
    for (const row of rows) {
      const tr = el('tr');
      tr.append(
        el('td', undefined, row.name + (row.extinct ? ' (extinct)' : '')),
        el('td', undefined, numberFormat.format(row.count)),
        el('td', undefined, formatShare(row.share)),
      );
      table.append(tr);
    }
    box.append(table);

    if (unloaded > 0) {
      box.append(
        el(
          'p',
          'note',
          `${numberFormat.format(unloaded)} more ${unloaded === 1 ? 'group is' : 'groups are'} not loaded, so these shares cover only the groups shown.`,
        ),
      );
    }
    return box;
  };

  const drawLiving = (split: Split): HTMLElement => {
    const box = el('div', 'living');
    const bar = el('div', 'split');
    bar.setAttribute('role', 'img');
    bar.setAttribute(
      'aria-label',
      `${split.living} living and ${split.extinct} extinct of ${split.total} groups`,
    );
    const living = el('span', 'split-living');
    living.style.flexGrow = String(split.living);
    const lost = el('span', 'split-extinct');
    lost.style.flexGrow = String(split.extinct);
    bar.append(living, lost);
    box.append(
      bar,
      el(
        'p',
        'split-figures',
        `${numberFormat.format(split.living)} living · † ${numberFormat.format(split.extinct)} extinct (${formatShare(split.extinctShare)})`,
      ),
      el(
        'p',
        'note',
        'The Catalogue of Life lists only some fossil groups, so the extinct share is a floor.',
      ),
    );
    return box;
  };

  const drawLadder = (node: TreeNode): HTMLElement => {
    const details = el('details', 'ladder');
    details.open = readLadderOpen();
    details.addEventListener('toggle', () => writeLadderOpen(details.open));
    details.append(el('summary', undefined, 'Rank ladder'));
    const list = el('ol', 'rungs');
    for (const step of app.model.pathTo(node)) {
      const item = el('li', step === node ? 'rung current' : 'rung');
      if (step === node) item.setAttribute('aria-current', 'step');
      item.append(
        el('span', 'rung-rank', step.taxon.rank),
        el('span', 'rung-name', step.taxon.name),
        el('span', 'rung-gloss', rankGloss(step.taxon.rank)),
      );
      list.append(item);
    }
    details.append(list);
    return details;
  };

  const render = async (node: TreeNode | null): Promise<void> => {
    current = node;
    section.replaceChildren();
    if (!node) return;
    const ladder = drawLadder(node);
    const { taxon } = node;
    if (taxon.childCount === 0 && node !== app.model.root) {
      section.append(ladder);
      return;
    }
    const inside = el('section', 'inside');
    inside.append(el('h3', undefined, 'What’s inside'), el('p', 'loading', 'Loading…'));
    section.append(inside);
    section.append(ladder);
    let loaded: Loaded;
    try {
      loaded = await load(node);
    } catch {
      if (current === node)
        inside.replaceChildren(
          el('h3', undefined, 'What’s inside'),
          el('p', 'note', 'Could not load the groups inside.'),
        );
      return;
    }
    if (current !== node) return;
    const comp = topWithOthers(loaded.taxa, TOP_N);
    const unloaded = Math.max(0, loaded.total - loaded.taxa.length);
    inside.replaceChildren(
      el('h3', undefined, 'What’s inside'),
      el('p', 'sentence', describeComposition(taxon, comp.bars, comp.total)),
      loaded.taxa.length ? drawBars(taxon, comp, unloaded) : el('p', 'note', 'No groups listed.'),
    );
    if (loaded.taxa.length) {
      const living = el('section', 'living-lost');
      living.append(el('h3', undefined, 'Living and lost'), drawLiving(extinctSplit(loaded.taxa)));
      inside.after(living);
    }
  };

  app.bus.on('select', (node) => void render(node));
}
