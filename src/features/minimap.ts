import type { ZoomTransform } from 'd3';
import type { App, TreeNode } from '../types';
import type { Point } from '../tree/view';
import './minimap.css';

export interface MiniBounds { x: number; y: number; width: number; height: number; scale: number; offsetX: number; offsetY: number }
export interface MiniRect { x: number; y: number; width: number; height: number }

export function boundsOf(points: Point[], width: number, height: number, viewport?: MiniRect): MiniBounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const point of points) { x0 = Math.min(x0, point.x); y0 = Math.min(y0, point.y); x1 = Math.max(x1, point.x); y1 = Math.max(y1, point.y); }
  if (viewport) { x0 = Math.min(x0, viewport.x); y0 = Math.min(y0, viewport.y); x1 = Math.max(x1, viewport.x + viewport.width); y1 = Math.max(y1, viewport.y + viewport.height); }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, width, height, scale: 1, offsetX: 0, offsetY: 0 };
  const rangeX = x1 - x0;
  const rangeY = y1 - y0;
  const scale = rangeX === 0 && rangeY === 0 ? 1 : Math.min(width / Math.max(1, rangeX), height / Math.max(1, rangeY));
  return { x: x0, y: y0, width, height, scale, offsetX: (width - (x1 - x0) * scale) / 2, offsetY: (height - (y1 - y0) * scale) / 2 };
}

export function layoutToMini(point: Point, bounds: MiniBounds): Point {
  return { x: bounds.offsetX + (point.x - bounds.x) * bounds.scale, y: bounds.offsetY + (point.y - bounds.y) * bounds.scale };
}

export function miniToLayout(point: Point, bounds: MiniBounds): Point {
  return { x: bounds.x + (point.x - bounds.offsetX) / bounds.scale, y: bounds.y + (point.y - bounds.offsetY) / bounds.scale };
}

export function viewportInLayout(transform: ZoomTransform, width: number, height: number): MiniRect {
  return { x: -transform.x / transform.k, y: -transform.y / transform.k, width: width / transform.k, height: height / transform.k };
}

const openNodes = (node: TreeNode): TreeNode[] => [node, ...(node.expanded ? node.children.flatMap(openNodes) : [])];

export function install(app: App): void {
  const panel = document.createElement('section');
  panel.className = 'minimap';
  panel.setAttribute('aria-label', 'Tree minimap');
  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 140;
  const toggle = document.createElement('button');
  toggle.className = 'minimap-toggle';
  toggle.type = 'button';
  panel.append(canvas, toggle);
  app.ui.overlay.append(panel);
  const context = canvas.getContext('2d');
  if (!context) return;
  let selected: TreeNode | null = null;
  let frame = 0;
  let cachedBounds = boundsOf([], canvas.width, canvas.height);
  const setCollapsed = (collapsed: boolean): void => {
    panel.classList.toggle('collapsed', collapsed);
    toggle.textContent = collapsed ? '+' : '−';
    toggle.setAttribute('aria-label', collapsed ? 'Expand minimap' : 'Collapse minimap');
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  setCollapsed(false);
  const stageSize = (): { width: number; height: number } => {
    const rect = app.ui.svg.getBoundingClientRect();
    return { width: rect.width || 1200, height: rect.height || 800 };
  };
  const colors = (): { line: string; fill: string; extinct: string; accent: string } => {
    const style = getComputedStyle(app.ui.svg);
    const root = getComputedStyle(document.documentElement);
    const token = (name: string): string => style.getPropertyValue(name).trim() || root.getPropertyValue(name).trim() || '#888';
    return { line: token('--line'), fill: token('--node-fill'), extinct: token('--extinct'), accent: token('--accent') };
  };
  const redraw = (): void => {
    frame = 0;
    if (panel.classList.contains('collapsed')) return;
    const nodes = openNodes(app.model.root).map((node) => ({ node, point: app.view.positionOf(node) })).filter((item): item is { node: TreeNode; point: Point } => !!item.point);
    const size = stageSize();
    const rect = viewportInLayout(app.view.transform, size.width, size.height);
    cachedBounds = boundsOf(nodes.map((item) => item.point), canvas.width, canvas.height, rect);
    const color = colors();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineWidth = 1;
    context.strokeStyle = color.line;
    for (const item of nodes) {
      if (!item.node.parent || !item.node.parent.expanded) continue;
      const parent = app.view.positionOf(item.node.parent);
      if (!parent) continue;
      const a = layoutToMini(parent, cachedBounds);
      const b = layoutToMini(item.point, cachedBounds);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    for (const item of nodes) {
      const point = layoutToMini(item.point, cachedBounds);
      context.fillStyle = item.node === selected ? color.accent : item.node.taxon.extinct ? color.extinct : color.fill;
      context.beginPath();
      context.arc(point.x, point.y, item.node === selected ? 3 : 2, 0, Math.PI * 2);
      context.fill();
    }
    const a = layoutToMini({ x: rect.x, y: rect.y }, cachedBounds);
    const b = layoutToMini({ x: rect.x + rect.width, y: rect.y + rect.height }, cachedBounds);
    context.strokeStyle = color.accent;
    context.lineWidth = 1.5;
    context.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  };
  const schedule = (): void => { if (!frame) frame = requestAnimationFrame(redraw); };
  const pan = (event: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    const point = miniToLayout({ x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height }, cachedBounds);
    app.view.panTo(point, { duration: 0 });
    schedule();
  };
  canvas.addEventListener('pointerdown', (event) => { canvas.setPointerCapture(event.pointerId); pan(event); });
  canvas.addEventListener('pointermove', (event) => { if (canvas.hasPointerCapture(event.pointerId)) pan(event); });
  const release = (event: PointerEvent): void => { if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId); };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  toggle.addEventListener('click', () => { setCollapsed(!panel.classList.contains('collapsed')); schedule(); });
  app.bus.on('select', (node) => { selected = node; schedule(); });
  app.bus.on('rendered', schedule);
  app.bus.on('theme', schedule);
  const viewport = app.ui.svg.querySelector<SVGGElement>('.viewport');
  if (viewport) new MutationObserver(schedule).observe(viewport, { attributes: true, attributeFilter: ['transform'] });
  schedule();
}
