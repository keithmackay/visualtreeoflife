import type { App, TreeNode } from '../types';
import './keyboard.css';

export type Direction = 'previous' | 'next' | 'home' | 'end';

export function visibleNodes(root: TreeNode): TreeNode[] {
  const result: TreeNode[] = [];
  const visit = (node: TreeNode): void => { result.push(node); if (node.expanded) node.children.forEach(visit); };
  visit(root); return result;
}
function depth(node: TreeNode): number { let value = 0; for (let parent = node.parent; parent; parent = parent.parent) value += 1; return value; }
export function nextVisible(root: TreeNode, node: TreeNode, direction: Direction): TreeNode | undefined {
  if (node !== root && (!node.parent || !node.parent.children.includes(node))) return undefined;
  const siblings = node.parent?.children ?? [root];
  if (direction === 'home' || direction === 'end') return siblings[direction === 'home' ? 0 : siblings.length - 1];
  const step = direction === 'next' ? 1 : -1; const index = siblings.indexOf(node);
  if (index < 0) return undefined;
  if (siblings[index + step]) return siblings[index + step];
  const sameDepth = visibleNodes(root).filter((candidate) => depth(candidate) === depth(node));
  const sameIndex = sameDepth.indexOf(node);
  if (sameIndex >= 0 && sameDepth[sameIndex + step]) return sameDepth[sameIndex + step];
  for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
    const branchSiblings = ancestor.parent?.children ?? [root]; const branchIndex = branchSiblings.indexOf(ancestor) + step;
    const branch = branchSiblings[branchIndex];
    if (branch) { const candidates = visibleNodes(branch).filter((candidate) => depth(candidate) === depth(node)); return step > 0 ? candidates[0] : candidates.at(-1); }
  }
  return undefined;
}
const isTyping = (target: EventTarget | null): boolean => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable);
function refocus(app: App, node: TreeNode | null): void { if (document.activeElement === document.body || app.ui.svg.contains(document.activeElement)) app.view.elementOf(node ?? app.model.root)?.focus({ preventScroll: true }); }
export function install(app: App): void {
  let selected: TreeNode | null = null;
  app.bus.on('select', (node) => { selected = node; refocus(app, node); }); app.bus.on('rendered', () => refocus(app, selected));
  const help = document.createElement('button'); help.type = 'button'; help.textContent = '?'; help.title = 'Keyboard shortcuts'; help.setAttribute('aria-label', 'Keyboard shortcuts'); app.ui.toolbar.insertBefore(help, app.ui.toolbar.querySelector('.spacer'));
  const dialog = document.createElement('dialog'); dialog.className = 'shortcuts'; const form = document.createElement('form'); form.method = 'dialog'; const title = document.createElement('h2'); title.textContent = 'Shortcuts'; form.append(title);
  const list = document.createElement('dl'); const shortcuts: Array<[string, string]> = [['Right', 'Open or move to first child'], ['Left', 'Close or move to parent'], ['Up / Down', 'Previous / next sibling'], ['Home / End', 'First / last sibling'], ['Enter', 'Toggle branch'], ['+ / -', 'Zoom in / out'], ['0', 'Fit tree'], ['?', 'Open this help']]; shortcuts.forEach(([key, value]) => { const dt = document.createElement('dt'); dt.textContent = key; const dd = document.createElement('dd'); dd.textContent = value; list.append(dt, dd); }); form.append(list); const mouse = document.createElement('p'); mouse.textContent = 'Mouse: click, Shift-click to keep siblings open, drag to pan, scroll to zoom.'; form.append(mouse); const close = document.createElement('button'); close.type = 'submit'; close.textContent = 'Close'; form.append(close); dialog.append(form); app.ui.overlay.append(dialog); help.addEventListener('click', () => dialog.showModal());
  document.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return; const node = selected ?? app.model.root;
    if (event.key === '?') { event.preventDefault(); dialog.showModal(); return; }
    if (event.key === '+' || event.key === '=') { event.preventDefault(); app.view.zoomBy(1.4); return; } if (event.key === '-' || event.key === '_') { event.preventDefault(); app.view.zoomBy(1 / 1.4); return; } if (event.key === '0') { event.preventDefault(); app.view.fit(); return; }
    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const direction: Direction = event.key === 'ArrowUp' ? 'previous' : event.key === 'ArrowDown' ? 'next' : event.key.toLowerCase() as Direction; const next = nextVisible(app.model.root, node, direction); if (next) app.select(next); return; }
    if (event.key === 'ArrowLeft') { event.preventDefault(); if (node.expanded) { app.model.collapse(node); app.view.render(node); app.select(node); } else if (node.parent) app.select(node.parent); return; }
    if (event.key === 'ArrowRight' && !app.model.isLeaf(node)) { event.preventDefault(); if (node.expanded && node.children[0]) { app.select(node.children[0]); return; } if (node.loading) return; void app.model.expand(node).then(() => { app.view.render(node); app.select(node.children[0] ?? node); }).catch((error: unknown) => { console.error(error); app.view.render(node); }); return; }
    if (event.key === 'Enter' && !app.model.isLeaf(node)) { event.preventDefault(); if (node.expanded) { app.model.collapse(node); app.view.render(node); app.select(node); } else if (!node.loading) void app.model.expand(node).then(() => { app.view.render(node); app.select(node); }).catch((error: unknown) => { console.error(error); app.view.render(node); }); }
  });
}
