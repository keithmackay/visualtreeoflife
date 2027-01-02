// "How are they related?": pick two taxa, reveal both, travel from one up to their deepest shared group and down to the other.
import { easeCubicInOut, select } from 'd3';
import 'd3-transition';
import { searchTaxa } from '../data/search';
import { COLUMN_WIDTH, ROW_HEIGHT, type Point } from '../tree/view';
import type { App, Taxon, TreeNode } from '../types';
import './relate.css';
import { isPhone, showTreeView } from './phone/frame';
import { relate, routeOf, type Relation } from './relate/ancestry';
import { namesFor, renderCard } from './relate/card';
import { bounds, edgesOf, routeLengths, routePath, travelDuration } from './relate/geometry';
import { formatHash, parseHash } from './relate/hash';
import { createPicker } from './relate/picker';
import { pauseLabel } from './relate/story';

/** How long the route rests at the shared group. */
const PAUSE = 1400;

/** The zoom the finished journey rests at on a phone: names stay readable (the tree starts there too). */
const PHONE_END_SCALE = 0.82;

const EXAMPLES: { label: string; a: string; b: string }[] = [
  { label: 'human and banana', a: 'Homo sapiens', b: 'Musa acuminata' },
  { label: 'whale and hippopotamus', a: 'Balaenoptera musculus', b: 'Hippopotamus amphibius' },
  { label: 'dodo and pigeon', a: 'Raphus cucullatus', b: 'Columba livia' },
  { label: 'octopus and snail', a: 'Octopus vulgaris', b: 'Helix pomatia' },
  { label: 'mushroom and oak', a: 'Agaricus bisporus', b: 'Quercus robur' },
];

type Fetcher = (url: string) => Promise<unknown>;

const plainFetch: Fetcher = async (url) => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Catalogue of Life answered ${response.status}`);
  return response.json();
};

const reducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface Journey {
  relation: Relation;
  /** Taxon ids in travel order. */
  ids: string[];
  nodes: TreeNode[];
  lit: Set<string>;
  /** Revealing: the tree is opening, nothing drawn yet. */
  phase: 'revealing' | 'travelling' | 'done';
  label: string;
}

export function install(app: App): void {
  const { model, view, bus, ui } = app;
  const fetchJson = (app.source as { fetchJson?: Fetcher }).fetchJson ?? plainFetch;
  const search = (query: string) => searchTaxa(fetchJson, query, 6);

  const below = select(view.addLayer('relate', 'below'));
  const above = select(view.addLayer('relate-top', 'above'));

  let journey: Journey | null = null;
  /** Bumped by every new play, skip and clear, so stale async work stops. */
  let generation = 0;
  let selected: TreeNode | null = null;

  // Toolbar button and panel.
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'relate-toggle';
  toggle.textContent = 'How are they related?';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'relate-panel');
  ui.toolbar.insertBefore(toggle, ui.toolbar.querySelector('.spacer'));

  const panel = document.createElement('section');
  panel.className = 'relate-panel';
  panel.id = 'relate-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'How are they related?');
  panel.innerHTML = `
    <header><h2>How are they related?</h2><button type="button" class="relate-close" aria-label="Close">×</button></header>
    <div class="relate-pickers"></div>
    <div class="relate-go-row"><button type="button" class="relate-go" disabled>Go</button></div>
    <p class="relate-examples-label">Or try</p>
    <ul class="relate-examples"></ul>
    <p class="relate-status" role="status"></p>
  `;
  ui.overlay.append(panel);
  const status = panel.querySelector<HTMLElement>('.relate-status')!;
  const go = panel.querySelector<HTMLButtonElement>('.relate-go')!;
  const pickers = ['First', 'Second'].map((label) =>
    createPicker({
      label,
      search,
      onChange: () => (go.disabled = !pickers.every((p) => p.taxon)),
    }),
  );
  panel.querySelector('.relate-pickers')!.append(...pickers.map((p) => p.element));

  const setOpen = (open: boolean): void => {
    if (open) showTreeView();
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('input')?.focus();
  };
  // On a phone the keyboard covers the lower half of the screen: bring the field being typed in to the top of the panel.
  panel.addEventListener('focusin', (event) => {
    const field = event.target as HTMLElement;
    if (isPhone() && field.matches('input')) setTimeout(() => field.scrollIntoView({ block: 'start', behavior: 'smooth' }), 300);
  });
  toggle.addEventListener('click', () => setOpen(panel.hidden !== false));
  panel.querySelector('.relate-close')!.addEventListener('click', () => {
    setOpen(false);
    toggle.focus();
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      toggle.focus();
    }
  });
  go.addEventListener('click', () => {
    const [a, b] = pickers.map((p) => p.taxon);
    if (a && b) {
      setOpen(false);
      void play(a.id, b.id);
    }
  });

  const resolve = async (name: string): Promise<Taxon> => {
    // Only the exact name will do: the nearest other hit could be anything (a rex sole for Tyrannosaurus rex).
    const hit = (await search(name)).find((h) => h.taxon.name.toLowerCase() === name.toLowerCase());
    if (!hit) throw new Error(`The Catalogue of Life lists no ${name}.`);
    return hit.taxon;
  };
  const examples = panel.querySelector('.relate-examples')!;
  for (const example of EXAMPLES) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = example.label;
    button.addEventListener('click', async () => {
      status.textContent = `Finding ${example.label}…`;
      try {
        const [a, b] = await Promise.all([resolve(example.a), resolve(example.b)]);
        pickers[0]!.set(a);
        pickers[1]!.set(b);
        status.textContent = '';
        setOpen(false);
        await play(a.id, b.id);
      } catch (error) {
        status.textContent = `Could not find them. ${error instanceof Error ? error.message : ''}`;
      }
    });
    item.append(button);
    examples.append(item);
  }

  bus.on('select', (node) => {
    selected = node && node !== model.root ? node : null;
    for (const picker of pickers) picker.setSelectable(selected?.taxon ?? null);
    // app.select writes `#t=<id>` (or `#`) over the whole hash just after this event; put the pair back beside it.
    if (journey) queueMicrotask(() => journey && writeHash([journey.relation.a.id, journey.relation.b.id]));
  });

  const skipButton = document.createElement('button');
  skipButton.type = 'button';
  skipButton.className = 'relate-skip';
  skipButton.textContent = 'Skip';
  skipButton.hidden = true;
  skipButton.addEventListener('click', () => finish());
  ui.overlay.append(skipButton);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && journey?.phase === 'travelling') finish();
  });

  function notify(message: string): void {
    if (!panel.hidden) {
      status.textContent = message;
      return;
    }
    const notice = document.createElement('div');
    notice.className = 'notice';
    notice.setAttribute('role', 'alert');
    notice.textContent = message;
    ui.overlay.append(notice);
    setTimeout(() => notice.remove(), 6000);
  }

  /** Closes every open branch that is not on the way to either taxon. */
  function collapseUnrelated(nodes: TreeNode[]): void {
    const keep = new Set<TreeNode>();
    for (const node of nodes) for (const n of model.pathTo(node).slice(0, -1)) keep.add(n);
    const walk = (node: TreeNode): void => {
      if (!node.expanded) return;
      if (!keep.has(node)) {
        model.collapse(node);
        return;
      }
      node.children.forEach(walk);
    };
    walk(model.root);
  }

  // Drawing.
  const position = (id: string): Point | undefined => {
    const node = model.get(id);
    return node ? view.positionOf(node) : undefined;
  };

  function markNodes(): void {
    ui.svg.querySelectorAll('.relate-on-path').forEach((g) =>
      g.classList.remove('relate-on-path', 'relate-lit', 'relate-common', 'relate-end'),
    );
    if (!journey) return;
    const { relation, lit } = journey;
    for (const node of journey.nodes) {
      const g = view.elementOf(node);
      if (!g) continue;
      const id = node.taxon.id;
      g.classList.add('relate-on-path');
      g.classList.toggle('relate-lit', lit.has(id));
      g.classList.toggle('relate-common', id === relation.common.id);
      g.classList.toggle('relate-end', id === relation.a.id || id === relation.b.id);
    }
  }

  function drawEdges(): void {
    const edges = journey ? edgesOf(journey.ids, position) : [];
    const duration = reducedMotion() ? 0 : view.duration;
    below
      .selectAll<SVGPathElement, (typeof edges)[number]>('path.relate-edge')
      .data(edges, (e) => e.key)
      .join(
        (enter) => enter.append('path').attr('d', (e) => e.d),
        (update) => update,
        (exit) => exit.remove(),
      )
      .attr('class', 'relate-edge')
      .attr('data-edge', (e) => e.key)
      .transition()
      .duration(duration)
      .attr('d', (e) => e.d);
  }

  /** The ring and the words at the shared group. */
  function drawCommon(pulse: boolean): void {
    above.selectAll('.relate-mark').remove();
    if (!journey) return;
    const at = position(journey.relation.common.id);
    if (!at) return;
    const mark = above
      .append('g')
      .attr('class', `relate-mark${pulse ? ' pulse' : ''}`)
      .attr('transform', `translate(${at.x},${at.y})`);
    mark.append('circle').attr('class', 'relate-ring').attr('r', 14);
    // Centred words would run off the left edge of a phone, where the shared group is often the leftmost thing.
    const phone = isPhone();
    const text = mark
      .append('text')
      .attr('class', 'relate-label')
      .attr('x', phone ? -14 : 0)
      .attr('y', -22)
      .attr('text-anchor', phone ? 'start' : 'middle');
    text.text(journey.label);
  }

  function clearDrawing(): void {
    below.selectAll('*').interrupt().remove();
    above.selectAll('*').interrupt().remove();
    skipButton.hidden = true;
  }

  bus.on('rendered', () => {
    if (!journey) return;
    if (journey.phase === 'travelling') {
      // The tree moved under the route: jump to the end rather than travel along stale positions.
      finish();
      return;
    }
    markNodes();
    if (journey.phase === 'revealing') return;
    drawEdges();
    drawCommon(false);
  });

  let card: HTMLElement | null = null;
  function showCard(relation: Relation): void {
    card?.remove();
    card = renderCard(relation, {
      replay: () => void play(relation.a.id, relation.b.id),
      swap: () => void play(relation.b.id, relation.a.id),
      copyLink: () => navigator.clipboard.writeText(location.href),
      clear,
    });
    ui.side.prepend(card);
    announceCard();
  }

  // On a phone the card is on the other tab: point the visitor to it rather than leave them wondering.
  let chip: HTMLButtonElement | null = null;
  let watch: MutationObserver | null = null;
  const dropChip = (): void => {
    chip?.remove();
    chip = null;
    watch?.disconnect();
    watch = null;
  };
  function announceCard(): void {
    const frame = document.querySelector<HTMLElement>('#app');
    if (!isPhone() || frame?.dataset.view !== 'tree') return;
    const tab = frame.querySelector<HTMLButtonElement>('.view-tabs [data-view="card"]');
    tab?.classList.add('has-news');
    dropChip();
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'relate-chip';
    chip.textContent = 'See how they are related';
    chip.addEventListener('click', () => tab?.click());
    ui.overlay.append(chip);
    watch = new MutationObserver(() => {
      if (frame.dataset.view !== 'tree') dropChip();
    });
    watch.observe(frame, { attributes: true, attributeFilter: ['data-view'] });
  }

  function finish(): void {
    if (!journey) return;
    generation++;
    clearDrawing();
    journey.phase = 'done';
    for (const id of journey.ids) journey.lit.add(id);
    markNodes();
    drawEdges();
    drawCommon(false);
    showCard(journey.relation);
    const common = model.get(journey.relation.common.id);
    // A whole route is wide and a phone is tall: fitting it makes every name unreadable. Rest on the shared
    // group at the size the tree starts at on a phone, and leave the rest to a pan.
    if (isPhone() && common) view.centerOn(common, { scale: PHONE_END_SCALE });
    else view.fit();
  }

  /** Sets the pair in the hash (null removes it), keeping the tree's own `t=<id>`. */
  function writeHash(pair: [string, string] | null): void {
    const hash = formatHash({ pair, taxon: parseHash(location.hash).taxon });
    if (hash === location.hash) return;
    history.replaceState(null, '', hash || location.pathname + location.search);
  }

  function clear(): void {
    generation++;
    clearDrawing();
    journey = null;
    markNodes();
    card?.remove();
    card = null;
    dropChip();
    // The dot said a result was waiting on the Card tab; there is none now.
    document.querySelector('#app .view-tabs [data-view="card"]')?.classList.remove('has-news');
    if (parseHash(location.hash).pair) writeHash(null);
  }

  async function play(idA: string, idB: string): Promise<void> {
    const run = ++generation;
    showTreeView();
    dropChip();
    clearDrawing();
    journey = null;
    markNodes();
    try {
      const [lineageA, lineageB] = await Promise.all([app.source.lineage(idA), app.source.lineage(idB)]);
      if (run !== generation) return;
      const relation = relate(lineageA, lineageB, model.root.taxon);
      const nodeA = await model.revealLineage(lineageA);
      const nodeB = await model.revealLineage(lineageB);
      if (run !== generation) return;
      collapseUnrelated([nodeA, nodeB]);
      const route = routeOf(relation);
      const nodes = route.map((t) => model.get(t.id)).filter((n): n is TreeNode => n !== undefined);
      journey = {
        relation,
        ids: nodes.map((n) => n.taxon.id),
        nodes,
        lit: new Set(),
        phase: 'revealing',
        label: pauseLabel(relation),
      };
      const current = journey;
      void namesFor(relation).then(({ names }) => (current.label = pauseLabel(relation, names.common)));
      writeHash([idA, idB]);
      card?.remove();
      card = null;
      view.render();
      if (reducedMotion()) {
        finish();
        return;
      }
      journey.phase = 'travelling';
      view.fit();
      await wait(view.duration + 300);
      if (run !== generation) return;
      await travel(current, run);
      if (run === generation) finish();
    } catch (error) {
      if (run !== generation) return;
      notify(`Could not trace that relationship. ${error instanceof Error ? error.message : ''}`);
    }
  }

  /** The animated journey: up the first line to the shared group, a pause, down the second. */
  async function travel(current: Journey, run: number): Promise<void> {
    const points = current.nodes.map((n) => view.positionOf(n));
    if (points.some((p) => !p) || points.length < 1) return;
    const stops = points as Point[];
    const lengths = routeLengths(stops);
    const total = lengths[lengths.length - 1]!;
    const commonAt = current.relation.up.length;
    skipButton.hidden = false;

    const route = below.append('path').attr('class', 'relate-route').attr('d', routePath(stops));
    const path = route.node()!;
    const measured = total > 0 && typeof path.getTotalLength === 'function' ? path.getTotalLength() : total;
    const scale = total > 0 ? measured / total : 1;
    route.attr('stroke-dasharray', `${measured} ${measured}`).attr('stroke-dashoffset', measured);
    const marker = above
      .append('circle')
      .attr('class', 'relate-marker')
      .attr('r', 7)
      .attr('cx', stops[0]!.x)
      .attr('cy', stops[0]!.y);

    // The camera follows at a scale that keeps a few columns and rows around the marker.
    const box = bounds(stops);
    const size = ui.svg.getBoundingClientRect();
    const followScale = Math.max(
      0.5,
      Math.min(
        1.1,
        (size.width || 1200) / (box.x1 - box.x0 + 2 * COLUMN_WIDTH),
        (size.height || 800) / (box.y1 - box.y0 + 8 * ROW_HEIGHT),
      ),
    );

    const travelTime = travelDuration(current.relation.steps);
    const light = (index: number): void => {
      const id = current.ids[index]!;
      if (current.lit.has(id)) return;
      current.lit.add(id);
      markNodes();
    };
    light(0);
    view.centerOn(current.nodes[0]!, { scale: followScale, duration: 900 });

    const leg = async (from: number, to: number): Promise<void> => {
      const start = lengths[from]!;
      const end = lengths[to]!;
      if (end <= start) return;
      const duration = travelTime * ((end - start) / total);
      const perStop = duration / (to - from);
      let next = from + 1;
      view.centerOn(current.nodes[next]!, { scale: followScale, duration: perStop * 1.2 });
      await route
        .transition()
        .duration(duration)
        .ease(easeCubicInOut)
        .tween('travel', () => (t: number) => {
          const along = start + (end - start) * t;
          route.attr('stroke-dashoffset', measured - along * scale);
          if (typeof path.getPointAtLength === 'function') {
            const p = path.getPointAtLength(along * scale);
            marker.attr('cx', p.x).attr('cy', p.y);
          }
          while (next <= to && lengths[next]! <= along + 0.5) {
            light(next);
            next++;
            const ahead = current.nodes[Math.min(next, to)]!;
            view.centerOn(ahead, { scale: followScale, duration: perStop * 1.2 });
          }
        })
        .end();
    };

    try {
      await leg(0, commonAt);
      if (run !== generation) return;
      light(commonAt);
      drawCommon(true);
      await wait(PAUSE);
      if (run !== generation) return;
      await leg(commonAt, current.ids.length - 1);
      if (run !== generation) return;
      await wait(500);
    } catch {
      // Interrupted: skipped, cleared or replaced by another journey.
    }
  }

  /** Brings back the taxon a shared link had selected, without moving the camera off the route. */
  async function restoreSelection(id: string): Promise<void> {
    try {
      const node = await model.revealLineage(await app.source.lineage(id));
      view.render();
      bus.emit('select', node);
    } catch {
      // A stale taxon in a shared link is not worth an error over the relationship.
    }
  }

  // Share by URL: play a pair from the address when the tree first appears, and whenever it changes.
  // main.ts only reads a hash that is `#t=<id>` alone, so a link with a pair and a taxon is ours to open.
  let booted = false;
  bus.on('rendered', () => {
    if (booted) return;
    booted = true;
    const { pair, taxon } = parseHash(location.hash);
    if (!pair) return;
    void play(...pair).then(() => {
      if (taxon !== null && journey) return restoreSelection(taxon);
    });
  });
  // Reset closes the whole tree: the relationship, its card and its place in the address go with it.
  bus.on('reset', () => {
    if (journey || card) clear();
  });
  window.addEventListener('hashchange', () => {
    const { pair } = parseHash(location.hash);
    if (!pair) {
      // The address moved on (to a taxon, or to nothing): the relationship goes, the new hash stays.
      if (journey || card) clear();
      return;
    }
    const shown = journey && [journey.relation.a.id, journey.relation.b.id];
    if (shown && shown[0] === pair[0] && shown[1] === pair[1]) return;
    void play(...pair);
  });
}
