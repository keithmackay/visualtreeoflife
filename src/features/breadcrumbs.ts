import type { App, TreeNode } from '../types';
import './breadcrumbs.css';

export function collapseLineage<T>(items: T[], max: number): { visible: Array<T | 'ellipsis'>; hidden: T[] } {
  if (items.length <= max || max < 3) return { visible: items.slice(), hidden: [] };
  const trailing = Math.max(1, max - 2);
  return { visible: [items[0]!, 'ellipsis', ...items.slice(-trailing)], hidden: items.slice(1, -trailing) };
}

export function install(app: App): void {
  const bar = document.createElement('nav');
  bar.className = 'breadcrumbs'; bar.setAttribute('aria-label', 'Lineage');
  const list = document.createElement('ol'); bar.append(list); 
  // In the stage's own row above the tree, so it never covers the top branches.
  (app.ui.svg.parentElement ?? app.ui.overlay).prepend(bar);
  let menu: HTMLUListElement | null = null;
  let current: TreeNode | null = null;
  const closeMenu = (): void => { menu?.remove(); menu = null; };
  const render = (node: TreeNode | null): void => {
    current = node;
    closeMenu(); list.replaceChildren(); if (!node) return;
    const path = app.model.pathTo(node); const collapsed = collapseLineage(path, Math.max(3, Math.floor(bar.clientWidth / 120))); const compact = collapsed.visible;
    compact.forEach((item, index) => {
      const li = document.createElement('li'); if (index) { const separator = document.createElement('span'); separator.textContent = '›'; separator.setAttribute('aria-hidden', 'true'); li.append(separator); }
      if (item === 'ellipsis') { const button = document.createElement('button'); button.type = 'button'; button.textContent = '…'; button.title = 'Show hidden lineage'; button.setAttribute('aria-haspopup', 'menu'); button.addEventListener('click', () => { closeMenu(); menu = document.createElement('ul'); menu.className = 'breadcrumb-menu'; menu.setAttribute('role', 'menu'); collapsed.hidden.forEach((hidden) => { const menuItem = document.createElement('li'); const hiddenButton = document.createElement('button'); hiddenButton.type = 'button'; hiddenButton.textContent = hidden.taxon.name; hiddenButton.setAttribute('role', 'menuitem'); hiddenButton.addEventListener('click', () => { closeMenu(); app.select(hidden); app.view.centerOn(hidden); }); menuItem.append(hiddenButton); menu!.append(menuItem); }); bar.append(menu); }); li.append(button);
      } else { const button = document.createElement('button'); button.type = 'button'; const rank = document.createElement('small'); rank.textContent = item.taxon.rank; const name = document.createElement('span'); name.textContent = item.taxon.name; button.append(rank, name); button.addEventListener('click', () => { app.select(item); app.view.centerOn(item); }); if (index === compact.length - 1) button.setAttribute('aria-current', 'page'); li.append(button); }
      list.append(li);
    });
  };
  app.bus.on('select', render); render(null); const resize = new ResizeObserver(() => render(current)); resize.observe(bar); document.addEventListener('pointerdown', (event) => { if (!bar.contains(event.target as Node)) closeMenu(); }); document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
}
