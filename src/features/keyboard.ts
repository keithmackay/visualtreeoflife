import type { App, TreeNode } from '../types';
import './keyboard.css';

export type Direction = 'previous' | 'next' | 'home' | 'end';

export function visibleNodes(root: TreeNode): TreeNode[] {
  const result: TreeNode[] = [];
  const visit = (node: TreeNode): void => {
    result.push(node);
    if (node.expanded) node.children.forEach(visit);
  };
  visit(root);
  return result;
}

export function nextVisible(root: TreeNode, node: TreeNode, direction: Direction): TreeNode | undefined {
  if (direction === 'home' || direction === 'end') {
    const siblings = node.parent?.children ?? [node];
    return siblings[direction === 'home' ? 0 : siblings.length - 1];
  }
  const list = visibleNodes(root), index = list.indexOf(node) + (direction === 'next' ? 1 : -1);
  return list[index];
}

const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable);

export function install(app: App): void {
  let selected: TreeNode | null = null;
  app.bus.on('select', (node) => { selected = node; focus(app, node); });
  app.bus.on('rendered', () => focus(app, selected));

  const help = document.createElement('button');
  help.type = 'button'; help.textContent = '?'; help.title = 'Keyboard shortcuts'; help.setAttribute('aria-label', 'Keyboard shortcuts');
  app.ui.toolbar.insertBefore(help, app.ui.toolbar.querySelector('.spacer'));
  const dialog = document.createElement('dialog');
  dialog.className = 'shortcuts';
  dialog.innerHTML = '<form method="dialog"><h2>Shortcuts</h2><p>Right opens or enters · Left closes or goes to parent · Up/Down move · Home/End first/last sibling · Enter toggles · +/− zoom · 0 fit</p><p>Mouse: click opens/selects, Shift-click keeps siblings open, drag pans, scroll zooms.</p><button>Close</button></form>';
  app.ui.overlay.append(dialog); help.addEventListener('click', () => dialog.showModal());

  app.ui.svg.addEventListener('keydown', (event) => {
    if (typing(event.target) || !selected) return;
    const node = selected;
    if (event.key === '?') { event.preventDefault(); dialog.showModal(); return; }
    if (event.key === '+' || event.key === '=') { event.preventDefault(); app.view.zoomBy(1.4); return; }
    if (event.key === '-') { event.preventDefault(); app.view.zoomBy(1 / 1.4); return; }
    if (event.key === '0') { event.preventDefault(); app.view.fit(); return; }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); const next = nextVisible(app.model.root, node, event.key === 'ArrowUp' ? 'previous' : event.key === 'ArrowDown' ? 'next' : event.key.toLowerCase() as Direction);
      if (next) app.select(next); return;
    }
    if (event.key === 'ArrowLeft' && node.parent) { event.preventDefault(); if (node.expanded) app.model.collapse(node); else app.select(node.parent); app.view.render(node); app.select(node); return; }
    if (event.key === 'ArrowRight' && !app.model.isLeaf(node)) { event.preventDefault(); if (node.expanded && node.children[0]) app.select(node.children[0]); else void app.model.expand(node).then(() => { app.view.render(node); app.select(node.children[0] ?? node); }); return; }
    if (event.key === 'Enter') { event.preventDefault(); if (node.expanded) app.model.collapse(node); else void app.model.expand(node); app.view.render(node); app.select(node); }
  });
}

function focus(app: App, node: TreeNode | null): void { app.view.elementOf(node ?? app.model.root)?.focus(); }
