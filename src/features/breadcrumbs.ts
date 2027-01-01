import type { App, TreeNode } from '../types';
import './breadcrumbs.css';

export function collapseLineage(names: string[], max: number): string[] {
  if (names.length <= max || max < 3) return names.slice();
  return [names[0] ?? '', '…', names[names.length - 1] ?? ''];
}

export function install(app: App): void {
  const bar = document.createElement('nav');
  bar.className = 'breadcrumbs'; bar.setAttribute('aria-label', 'Lineage');
  app.ui.overlay.append(bar);
  const render = (node: TreeNode | null): void => {
    bar.replaceChildren(); if (!node) return;
    const path = app.model.pathTo(node);
    const compact = collapseLineage(path.map((n) => n.taxon.name), 5);
    compact.forEach((name, index) => {
      if (index) bar.append(' › ');
      if (name === '…') { const more = document.createElement('button'); more.textContent = '…'; more.title = 'Show hidden lineage'; more.addEventListener('click', () => { const menu = document.createElement('span'); menu.className = 'breadcrumb-menu'; path.slice(1, -1).forEach((hidden) => { const button = document.createElement('button'); button.textContent = hidden.taxon.name; button.addEventListener('click', () => app.select(hidden)); menu.append(button); }); bar.append(menu); }); bar.append(more); return; }
      const actual = path.find((n) => n.taxon.name === name); if (!actual) return;
      const button = document.createElement('button'); button.type = 'button';
      button.innerHTML = `<small>${actual.taxon.rank}</small><span>${actual.taxon.name}</span>`;
      button.addEventListener('click', () => { app.select(actual); app.view.centerOn(actual); }); bar.append(button);
    });
  };
  app.bus.on('select', render); render(null);
}
