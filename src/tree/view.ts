// Draws the open part of the tree as a left-to-right dendrogram in SVG with D3: layout, transitions, pan and zoom.
import {
  hierarchy,
  linkHorizontal,
  select,
  tree,
  zoom,
  zoomIdentity,
  type HierarchyPointLink,
  type HierarchyPointNode,
  type Selection,
  type ZoomBehavior,
  type ZoomTransform,
} from 'd3';
import 'd3-transition';
import type { Bus } from '../bus';
import type { TreeNode } from '../types';
import type { TreeModel } from './model';

/** Vertical room per row and horizontal room per rank step, in layout units (pixels at zoom 1). */
export const ROW_HEIGHT = 26;
export const COLUMN_WIDTH = 230;

/** What one drawn node stands for: a taxon, or the "show more" stub under a partly loaded taxon. */
export interface Datum {
  key: string;
  node: TreeNode;
  /** Set on the stub: how many of `node`'s children are not loaded. */
  more?: number;
}

export interface Point {
  x: number;
  y: number;
}

type PointNode = HierarchyPointNode<Datum>;
type PointLink = HierarchyPointLink<Datum>;

const SPECIES_LEVEL = new Set(['genus', 'subgenus', 'species', 'subspecies', 'variety', 'form']);
const numberFormat = new Intl.NumberFormat('en');

export const nodeRadius = (node: TreeNode): number =>
  3.5 + 1.3 * Math.log10(node.taxon.speciesCount + 1);

export class TreeView {
  /** Called when a node is clicked or activated from the keyboard. */
  onActivate: (datum: Datum, event: Event) => void = () => {};

  private svg: Selection<SVGSVGElement, unknown, null, undefined>;
  private viewport: Selection<SVGGElement, unknown, null, undefined>;
  private below: Selection<SVGGElement, unknown, null, undefined>;
  private linkLayer: Selection<SVGGElement, unknown, null, undefined>;
  private nodeLayer: Selection<SVGGElement, unknown, null, undefined>;
  private above: Selection<SVGGElement, unknown, null, undefined>;
  private zoomer: ZoomBehavior<SVGSVGElement, unknown>;
  private positions = new Map<string, Point>();
  private selectedId: string | undefined;
  private link = linkHorizontal<PointLink, PointNode>()
    .x((d) => d.y)
    .y((d) => d.x);

  constructor(
    private element: SVGSVGElement,
    private model: TreeModel,
    private bus: Bus,
  ) {
    this.svg = select(element);
    this.viewport = this.svg.append('g').attr('class', 'viewport');
    this.below = this.viewport.append('g').attr('class', 'layers-below');
    this.linkLayer = this.viewport.append('g').attr('class', 'links');
    this.nodeLayer = this.viewport.append('g').attr('class', 'nodes').attr('role', 'tree');
    this.above = this.viewport.append('g').attr('class', 'layers-above');
    this.zoomer = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.12, 4])
      .on('zoom', (event: { transform: ZoomTransform }) => {
        this.viewport.attr('transform', event.transform.toString());
      });
    this.svg.call(this.zoomer).on('dblclick.zoom', null);
    bus.on('select', (node) => this.markSelected(node));
  }

  /**
   * A <g> inside the zoomed viewport for a feature's own drawing (a relationship path, a
   * highlight), in layout coordinates: under the links or over the nodes.
   */
  addLayer(name: string, where: 'below' | 'above' = 'above'): SVGGElement {
    const parent = where === 'below' ? this.below : this.above;
    return parent.append('g').attr('class', `layer layer-${name}`).node()!;
  }

  /** Where the node was last drawn, in layout coordinates; undefined when it is not in view. */
  positionOf(node: TreeNode): Point | undefined {
    return this.positions.get(node.taxon.id);
  }

  /** The node's <g>, if drawn. */
  elementOf(node: TreeNode): SVGGElement | null {
    return this.element.querySelector<SVGGElement>(`g.node[data-id="${CSS.escape(node.taxon.id)}"]`);
  }

  get transform(): ZoomTransform {
    return zoomTransformOf(this.element);
  }

  get duration(): number {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
  }

  /**
   * Lays the tree out again and animates to it. New nodes grow out of `source` (the node just
   * opened) and removed ones shrink back into it.
   */
  render(source: TreeNode = this.model.root): void {
    const root = hierarchy<Datum>(this.datumOf(this.model.root), (d) => this.childrenOf(d));
    const laid = tree<Datum>()
      .nodeSize([ROW_HEIGHT, COLUMN_WIDTH])
      .separation((a, b) => (a.parent === b.parent ? 1 : 1.35))(root);
    const nodes = laid.descendants();
    const links = laid.links();

    const from = this.positions.get(source.taxon.id) ?? { x: 0, y: 0 };
    const next = new Map<string, Point>();
    for (const d of nodes) next.set(d.data.key, { x: d.y, y: d.x });
    const to = next.get(source.taxon.id) ?? from;
    this.positions = next;

    const t = this.duration;
    const at = (p: Point) => `translate(${p.x},${p.y})`;

    const node = this.nodeLayer
      .selectAll<SVGGElement, PointNode>('g.node')
      .data(nodes, (d) => d.data.key);

    const entered = node
      .enter()
      .append('g')
      .attr('data-id', (d) => d.data.key)
      .attr('transform', at(from))
      .attr('opacity', 0)
      .attr('tabindex', 0)
      .attr('role', 'treeitem')
      .on('click', (event: Event, d) => this.onActivate(d.data, event))
      .on('keydown', (event: KeyboardEvent, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.onActivate(d.data, event);
        }
      })
      .on('pointerenter focus', (_event, d) => {
        if (d.data.more === undefined) this.bus.emit('hover', d.data.node);
      })
      .on('pointerleave blur', () => this.bus.emit('hover', null));
    entered.append('circle').attr('class', 'halo');
    entered.append('circle').attr('class', 'dot');
    const label = entered.append('text').attr('dy', '0.32em');
    label.append('tspan').attr('class', 'name');
    label.append('tspan').attr('class', 'count');

    const merged = entered.merge(node);
    merged
      .attr('class', (d) => this.classOf(d))
      .attr('aria-label', (d) => this.ariaLabel(d.data))
      .attr('aria-expanded', (d) =>
        d.data.more !== undefined || this.model.isLeaf(d.data.node) ? null : d.data.node.expanded,
      );
    merged
      .select('circle.dot')
      .attr('r', (d) => (d.data.more !== undefined ? 3.5 : nodeRadius(d.data.node)));
    merged
      .select('circle.halo')
      .attr('r', (d) => (d.data.more !== undefined ? 8 : nodeRadius(d.data.node) + 5));
    merged
      .select('text')
      .attr('text-anchor', (d) => (d.children ? 'end' : 'start'))
      .attr('x', (d) => {
        const gap = (d.data.more !== undefined ? 3.5 : nodeRadius(d.data.node)) + 7;
        return d.children ? -gap : gap;
      });
    merged.select('tspan.name').text((d) => this.nameOf(d.data));
    merged.select('tspan.count').text((d) => this.countOf(d));
    merged
      .transition()
      .duration(t)
      .attr('transform', (d) => at({ x: d.y, y: d.x }))
      .attr('opacity', 1);

    node.exit().transition().duration(t).attr('transform', at(to)).attr('opacity', 0).remove();

    const collapsed = (p: Point): string => {
      const o = { x: p.y, y: p.x } as unknown as PointNode;
      return this.link({ source: o, target: o }) ?? '';
    };
    const path = this.linkLayer
      .selectAll<SVGPathElement, PointLink>('path.link')
      .data(links, (d) => d.target.data.key);
    path
      .enter()
      .append('path')
      .attr('d', collapsed(from))
      .attr('opacity', 0)
      .merge(path)
      .attr('class', (d) => {
        const target = d.target.data;
        const extinct = target.more === undefined && target.node.taxon.extinct;
        return `link${extinct ? ' extinct' : ''}${target.more !== undefined ? ' more' : ''}`;
      })
      .attr('data-target', (d) => d.target.data.key)
      .transition()
      .duration(t)
      .attr('d', (d) => this.link(d) ?? '')
      .attr('opacity', 1);
    path.exit().transition().duration(t).attr('d', collapsed(to)).attr('opacity', 0).remove();

    this.bus.emit('rendered', undefined);
  }

  /** Pans (and optionally zooms) so the node sits left of centre, leaving room for its children. */
  centerOn(node: TreeNode, options: { scale?: number; duration?: number } = {}): void {
    const p = this.positions.get(node.taxon.id);
    if (!p) return;
    const { width, height } = this.size();
    const k = options.scale ?? this.transform.k;
    // An open node sits left of centre so its children show; on a phone-width tree it goes almost to
    // the left edge, since one column of children is all that fits beside it. A closed leaf on a narrow
    // tree sits left of centre too, leaving room for its name.
    const narrow = width < 600;
    const x = node.expanded ? (narrow ? 64 : width * 0.36) : width * (narrow ? 0.3 : 0.5);
    const target = zoomIdentity.translate(x - p.x * k, height / 2 - p.y * k).scale(k);
    this.svg
      .transition()
      .duration(options.duration ?? Math.round(this.duration * 1.5))
      .call(this.zoomer.transform, target);
  }

  /** Pans so a layout point sits at the centre of the stage. */
  panTo(point: Point, options: { duration?: number } = {}): void {
    const { width, height } = this.size();
    const k = this.transform.k;
    const target = zoomIdentity.translate(width / 2 - point.x * k, height / 2 - point.y * k).scale(k);
    this.svg.transition().duration(options.duration ?? this.duration).call(this.zoomer.transform, target);
  }

  zoomBy(factor: number): void {
    this.svg.transition().duration(this.duration).call(this.zoomer.scaleBy, factor);
  }

  /** Scales and pans so every drawn node is in view. */
  fit(): void {
    const points = [...this.positions.values()];
    if (points.length === 0) return;
    const { width, height } = this.size();
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const [x0, x1] = [Math.min(...xs) - 60, Math.max(...xs) + COLUMN_WIDTH];
    const [y0, y1] = [Math.min(...ys) - ROW_HEIGHT, Math.max(...ys) + ROW_HEIGHT];
    const k = Math.max(0.12, Math.min(1.25, width / (x1 - x0), height / (y1 - y0)));
    const target = zoomIdentity
      .translate(width / 2 - ((x0 + x1) / 2) * k, height / 2 - ((y0 + y1) / 2) * k)
      .scale(k);
    this.svg.transition().duration(this.duration).call(this.zoomer.transform, target);
  }

  private size(): { width: number; height: number } {
    const box = this.element.getBoundingClientRect();
    return { width: box.width || 1200, height: box.height || 800 };
  }

  private datumOf(node: TreeNode): Datum {
    return { key: node.taxon.id, node };
  }

  private childrenOf(d: Datum): Datum[] | null {
    if (d.more !== undefined || !d.node.expanded) return null;
    const children = d.node.children.map((child) => this.datumOf(child));
    const remaining = this.model.remaining(d.node);
    if (remaining > 0 && d.node.totalChildren !== undefined) {
      children.push({ key: `more:${d.node.taxon.id}`, node: d.node, more: remaining });
    }
    return children.length > 0 ? children : null;
  }

  private classOf(d: PointNode): string {
    if (d.data.more !== undefined) return 'node more';
    const { node } = d.data;
    const classes = ['node', `rank-${node.taxon.rank.replace(/\s+/g, '-')}`];
    if (node.taxon.extinct) classes.push('extinct');
    if (this.model.isLeaf(node)) classes.push('leaf');
    if (node.expanded) classes.push('open');
    if (node.loading) classes.push('loading');
    if (SPECIES_LEVEL.has(node.taxon.rank)) classes.push('binomial');
    if (node.taxon.id === this.selectedId) classes.push('selected');
    return classes.join(' ');
  }

  private nameOf(d: Datum): string {
    if (d.more !== undefined) return `${numberFormat.format(d.more)} more…`;
    return `${d.node.taxon.extinct ? '† ' : ''}${d.node.taxon.name}`;
  }

  private countOf(d: PointNode): string {
    const { node, more } = d.data;
    if (more !== undefined || d.children || node.taxon.speciesCount <= 1) return '';
    return `  ${numberFormat.format(node.taxon.speciesCount)} spp.`;
  }

  private ariaLabel(d: Datum): string {
    if (d.more !== undefined) return `Show ${d.more} more in ${d.node.taxon.name}`;
    const { taxon } = d.node;
    return `${taxon.name}, ${taxon.rank}${taxon.extinct ? ', extinct' : ''}`;
  }

  private markSelected(node: TreeNode | null): void {
    this.selectedId = node?.taxon.id;
    this.nodeLayer
      .selectAll<SVGGElement, PointNode>('g.node')
      .classed('selected', (d) => d.data.more === undefined && d.data.key === this.selectedId);
  }
}

function zoomTransformOf(element: SVGSVGElement): ZoomTransform {
  const stored = (element as unknown as { __zoom?: ZoomTransform }).__zoom;
  return stored ?? zoomIdentity;
}
