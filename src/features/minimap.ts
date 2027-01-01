import type { ZoomTransform } from 'd3';
import type { App, TreeNode } from '../types';
import type { Point } from '../tree/view';
import './minimap.css';

export interface MiniBounds { x: number; y: number; width: number; height: number; scale: number }
export interface MiniRect { x: number; y: number; width: number; height: number }

export function boundsOf(points: Point[], width: number, height: number): MiniBounds {
  if (!points.length) return { x: 0, y: 0, width, height, scale: 1 };
  const x0 = Math.min(...points.map((p) => p.x));
  const y0 = Math.min(...points.map((p) => p.y));
  const x1 = Math.max(...points.map((p) => p.x));
  const y1 = Math.max(...points.map((p) => p.y));
  const scale = Math.min(width / Math.max(1, x1 - x0), height / Math.max(1, y1 - y0));
  return { x: x0, y: y0, width, height, scale };
}

export function layoutToMini(point: Point, bounds: MiniBounds): Point {
  return { x: (point.x - bounds.x) * bounds.scale, y: (point.y - bounds.y) * bounds.scale };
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
  toggle.setAttribute('aria-label', 'Collapse minimap');
  toggle.textContent = '−';
  panel.append(canvas, toggle);
  app.ui.overlay.append(panel);
  const context = canvas.getContext('2d');
  if (!context) return;

  let selected: TreeNode | null = null;
  let frame = 0;
  const colors = (): { line: string; fill: string; extinct: string; accent: string } => {
    const style = getComputedStyle(app.ui.svg);
    const token = (name: string): string => style.getPropertyValue(name).trim() || getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
    return { line: token('--line'), fill: token('--node-fill'), extinct: token('--extinct'), accent: token('--accent') };
  };
  const redraw = (): void => {
    frame = 0;
    if (panel.classList.contains('collapsed')) return;
    const nodes = openNodes(app.model.root).map((node) => ({ node, point: app.view.positionOf(node) })).filter((item): item is { node: TreeNode; point: Point } => !!item.point);
    const bounds = boundsOf(nodes.map((item) => item.point), canvas.width, canvas.height);
    const color = colors();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineWidth = 1;
    context.strokeStyle = color.line;
    for (const item of nodes) {
      if (!item.node.parent || !item.node.parent.expanded) continue;
      const parent = app.view.positionOf(item.node.parent);
      if (!parent) continue;
      const a = layoutToMini(parent, bounds); const b = layoutToMini(item.point, bounds);
      context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke();
    }
    for (const item of nodes) {
      const p = layoutToMini(item.point, bounds);
      context.fillStyle = item.node === selected ? color.accent : item.node.taxon.extinct ? color.extinct : color.fill;
      context.beginPath(); context.arc(p.x, p.y, item.node === selected ? 3 : 2, 0, Math.PI * 2); context.fill();
    }
    const rect = viewportInLayout(app.view.transform, app.ui.svg.getBoundingClientRect().width || 1200, app.ui.svg.getBoundingClientRect().height || 800);
    const a = layoutToMini({ x: rect.x, y: rect.y }, bounds); const b = layoutToMini({ x: rect.x + rect.width, y: rect.y + rect.height }, bounds);
    context.strokeStyle = color.accent; context.lineWidth = 1.5; context.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  };
  const schedule = (): void => { if (!frame) frame = requestAnimationFrame(redraw); };
  const pan = (event: PointerEvent): void => {
    const r = canvas.getBoundingClientRect();
    const nodes = openNodes(app.model.root).map((node) => app.view.positionOf(node)).filter((point): point is Point => !!point);
    const bounds = boundsOf(nodes, canvas.width, canvas.height);
    app.view.panTo({ x: bounds.x + (event.clientX - r.left) / bounds.scale, y: bounds.y + (event.clientY - r.top) / bounds.scale });
    schedule();
  };
  canvas.addEventListener('pointerdown', (event) => { canvas.setPointerCapture(event.pointerId); pan(event); });
  canvas.addEventListener('pointermove', (event) => { if (canvas.hasPointerCapture(event.pointerId)) pan(event); });
  toggle.addEventListener('click', () => { panel.classList.toggle('collapsed'); toggle.textContent = panel.classList.contains('collapsed') ? '+' : '−'; toggle.setAttribute('aria-label', panel.classList.contains('collapsed') ? 'Expand minimap' : 'Collapse minimap'); schedule(); });
  app.bus.on('select', (node) => { selected = node; schedule(); });
  app.bus.on('rendered', schedule);
  app.bus.on('theme', schedule);
  new MutationObserver(schedule).observe(app.ui.svg, { attributes: true, subtree: true, attributeFilter: ['transform'] });
  schedule();
}
