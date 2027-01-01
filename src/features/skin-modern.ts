// Modern science skin: marks the links from the root to the selected taxon (and to the hovered one), so the
// lineage reads as an accent path through the hairline tree. Acts only while data-theme is 'modern'.
import type { App, TreeNode } from '../types';

const THEME = 'modern';
const LINEAGE = 'modern-lineage';
const TRACE = 'modern-trace';

export function install(app: App): void {
  let selected: TreeNode | null = null;
  let hovered: TreeNode | null = null;

  const active = (): boolean => document.documentElement.dataset.theme === THEME;

  const mark = (node: TreeNode | null, cls: string): void => {
    app.ui.svg.querySelectorAll(`path.link.${cls}`).forEach((path) => path.classList.remove(cls));
    if (!node || !active()) return;
    for (const step of app.model.pathTo(node)) {
      if (step === app.model.root) continue;
      app.ui.svg
        .querySelector(`path.link[data-target="${CSS.escape(step.taxon.id)}"]`)
        ?.classList.add(cls);
    }
  };

  const refresh = (): void => {
    mark(selected, LINEAGE);
    mark(hovered, TRACE);
  };

  app.bus.on('select', (node) => {
    selected = node;
    mark(selected, LINEAGE);
  });
  app.bus.on('hover', (node) => {
    hovered = node;
    mark(hovered, TRACE);
  });
  app.bus.on('rendered', refresh);
  app.bus.on('theme', refresh);
}
