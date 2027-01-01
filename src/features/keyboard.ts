import type { App, TreeNode } from '../types';
import './keyboard.css';

export type Direction = 'previous' | 'next' | 'home' | 'end';
export function visibleNodes(root: TreeNode): TreeNode[] { const nodes: TreeNode[] = []; const visit = (node: TreeNode): void => { nodes.push(node); if (node.expanded) node.children.forEach(visit); }; visit(root); return nodes; }
export function nextVisible(root: TreeNode, node: TreeNode, direction: Direction): TreeNode | undefined {
  const siblings = node.parent?.children ?? [root];
  if (direction === 'home' || direction === 'end') return siblings[direction === 'home' ? 0 : siblings.length - 1];
  const step = direction === 'next' ? 1 : -1;
  const index = siblings.indexOf(node) + step;
  if (siblings[index]) return siblings[index];
  let ancestor = node.parent;
  while (ancestor) { const parentSiblings = ancestor.parent?.children ?? [root]; const ancestorIndex = parentSiblings.indexOf(ancestor) + step; if (parentSiblings[ancestorIndex]) return parentSiblings[ancestorIndex]; ancestor = ancestor.parent; }
  return undefined;
}
const isTyping = (target: EventTarget | null): boolean => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable);
function focus(app: App, node: TreeNode | null): void { app.view.elementOf(node ?? app.model.root)?.focus(); }
export function install(app: App): void {
  let selected: TreeNode | null = null;
  app.bus.on('select', (node) => { selected = node; focus(app, node); }); app.bus.on('rendered', () => focus(app, selected));
  const help = document.createElement('button'); help.type = 'button'; help.textContent = '?'; help.title = 'Keyboard shortcuts'; help.setAttribute('aria-label', 'Keyboard shortcuts'); app.ui.toolbar.insertBefore(help, app.ui.toolbar.querySelector('.spacer'));
  const dialog = document.createElement('dialog'); dialog.className = 'shortcuts'; const form = document.createElement('form'); form.method = 'dialog'; const title = document.createElement('h2'); title.textContent = 'Shortcuts'; form.append(title);
  const list = document.createElement('dl'); const shortcuts: Array<[string, string]> = [['Right', 'Open or move to first child'], ['Left', 'Close or move to parent'], ['Up / Down', 'Previous / next sibling'], ['Home / End', 'First / last sibling'], ['Enter', 'Toggle branch'], ['+ / -', 'Zoom in / out'], ['0', 'Fit tree'], ['?', 'Open this help']]; shortcuts.forEach(([key, value]) => { const dt = document.createElement('dt'); dt.textContent = key; const dd = document.createElement('dd'); dd.textContent = value; list.append(dt, dd); }); form.append(list);
  const mouse = document.createElement('p'); mouse.textContent = 'Mouse: click, Shift-click to keep siblings open, drag to pan, scroll to zoom.'; form.append(mouse); const close = document.createElement('button'); close.type = 'submit'; close.textContent = 'Close'; form.append(close); dialog.append(form); app.ui.overlay.append(dialog); help.addEventListener('click', () => dialog.showModal());
  app.ui.svg.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return; const node = selected ?? app.model.root;
    if (event.key === '?') { event.preventDefault(); dialog.showModal(); return; } if (event.key === '+' || event.key === '=' || event.key === '_') { event.preventDefault(); app.view.zoomBy(1.4); return; } if (event.key === '-') { event.preventDefault(); app.view.zoomBy(1 / 1.4); return; } if (event.key === '0') { event.preventDefault(); app.view.fit(); return; }
    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) { event.preventDefault(); let direction: Direction; if (event.key === 'ArrowUp') direction = 'previous'; else if (event.key === 'ArrowDown') direction = 'next'; else direction = event.key.toLowerCase() as Direction; const next = nextVisible(app.model.root, node, direction); if (next) app.select(next); return; }
    if (event.key === 'ArrowLeft') { event.preventDefault(); if (node.expanded) { app.model.collapse(node); app.view.render(node); app.select(node); } else if (node.parent) { app.view.render(node.parent); app.select(node.parent); } return; }
    if (event.key === 'ArrowRight' && !app.model.isLeaf(node)) { event.preventDefault(); if (node.expanded && node.children[0]) { app.select(node.children[0]); return; } void app.model.expand(node).then(() => { app.view.render(node); app.select(node.children[0] ?? node); }).catch(() => { app.view.render(node); app.select(node); }); return; }
    if (event.key === 'Enter' && !app.model.isLeaf(node)) { event.preventDefault(); if (node.expanded) { app.model.collapse(node); app.view.render(node); app.select(node); } else void app.model.expand(node).then(() => { app.view.render(node); app.select(node); }).catch(() => { app.view.render(node); app.select(node); }); }
  });
}
