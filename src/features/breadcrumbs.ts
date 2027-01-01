import type { App, TreeNode } from '../types';
import './breadcrumbs.css';

export function collapseLineage<T>(items: T[], max: number): Array<T | 'ellipsis'> {
  if (items.length <= max || max < 3) return items.slice();
  const trailing = Math.max(1, max - 2);
  return [items[0]!, 'ellipsis', ...items.slice(-trailing)];
}

export function install(app: App): void {
  const bar = document.createElement('nav');
  bar.className = 'breadcrumbs'; bar.setAttribute('aria-label', 'Lineage');
  const list = document.createElement('ol'); bar.append(list); app.ui.overlay.append(bar);
  let menu: HTMLUListElement | null = null;
  const closeMenu = (): void => { menu?.remove(); menu = null; };
  const render = (node: TreeNode | null): void => {
    closeMenu(); list.replaceChildren(); if (!node) return;
    const path = app.model.pathTo(node); const compact = collapseLineage(path, Math.max(3, Math.floor(bar.clientWidth / 120)));
    compact.forEach((item, index) => {
      const li = document.createElement('li'); if (index) { const separator = document.createElement('span'); separator.textContent = '›'; separator.setAttribute('aria-hidden', 'true'); li.append(separator); }
      if (item === 'ellipsis') { const button = document.createElement('button'); button.type = 'button'; button.textContent = '…'; button.title = 'Show hidden lineage'; button.addEventListener('click', () => { closeMenu(); menu = document.createElement('ul'); menu.className = 'breadcrumb-menu'; path.slice(1, -Math.max(1, compact.length - 2)).forEach((hidden) => { const menuItem = document.createElement('li'); const hiddenButton = document.createElement('button'); hiddenButton.type = 'button'; hiddenButton.textContent = hidden.taxon.name; hiddenButton.addEventListener('click', () => { closeMenu(); app.select(hidden); app.view.centerOn(hidden); }); menuItem.append(hiddenButton); menu!.append(menuItem); }); bar.append(menu); }); li.append(button);
      } else { const button = document.createElement('button'); button.type = 'button'; const rank = document.createElement('small'); rank.textContent = item.taxon.rank; const name = document.createElement('span'); name.textContent = item.taxon.name; button.append(rank, name); button.addEventListener('click', () => { app.select(item); app.view.centerOn(item); }); if (index === compact.length - 1) { li.setAttribute('aria-current', 'page'); } li.append(button); }
      list.append(li);
    });
  };
  app.bus.on('select', render); render(null); document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
}
