// Starts the app: builds the page frame, the tree and its data source, then installs every feature in src/features.
import { Bus } from './bus';
import { createColSource } from './data/col';
import { loadSnapshot, withSnapshot } from './data/snapshot';
import './styles/base.css';
import { applyTheme, storedTheme, themePicker } from './themes';
import { TreeModel } from './tree/model';
import { TreeView, type Datum } from './tree/view';
import type { App, Feature, TreeNode } from './types';

applyTheme(storedTheme());

const root = document.querySelector<HTMLElement>('#app')!;
root.innerHTML = `
  <header class="toolbar">
    <h1 class="brand">Tree of Life</h1>
    <span class="spacer"></span>
  </header>
  <main class="stage">
    <svg aria-label="Tree of life"></svg>
    <div class="overlay"></div>
  </main>
  <aside class="side"></aside>
`;
const toolbar = root.querySelector<HTMLElement>('.toolbar')!;
const side = root.querySelector<HTMLElement>('.side')!;
const overlay = root.querySelector<HTMLElement>('.overlay')!;
const svg = root.querySelector<SVGSVGElement>('svg')!;

const bus = new Bus();
// The upper levels come from the snapshot shipped with the site; deeper branches from the live API.
const source = withSnapshot(createColSource(), loadSnapshot);
const model = new TreeModel(source);
const view = new TreeView(svg, model, bus);

function notify(message: string): void {
  const notice = document.createElement('div');
  notice.className = 'notice';
  notice.setAttribute('role', 'alert');
  notice.textContent = message;
  overlay.append(notice);
  setTimeout(() => notice.remove(), 6000);
}

const app: App = {
  source,
  model,
  view,
  bus,
  ui: { toolbar, side, overlay, svg },
  select(node) {
    bus.emit('select', node);
    if (node) {
      view.centerOn(node);
      history.replaceState(null, '', node === model.root ? '#' : `#t=${node.taxon.id}`);
    }
  },
  async focusTaxon(id) {
    const node = await model.revealLineage(await source.lineage(id));
    view.render(node.parent ?? model.root);
    app.select(node);
    return node;
  },
};

async function toggle(node: TreeNode, keepSiblings: boolean): Promise<void> {
  if (node.expanded) {
    model.collapse(node);
  } else {
    const opening = model.expand(node);
    view.render(node); // shows the loading pulse while the children are fetched
    await opening;
    if (!keepSiblings) model.collapseSiblings(node);
  }
  view.render(node);
  app.select(node);
}

view.onActivate = (datum: Datum, event: Event) => {
  const work =
    datum.more !== undefined
      ? model.loadMore(datum.node).then(() => view.render(datum.node))
      : toggle(datum.node, (event as MouseEvent).shiftKey === true);
  work.catch((error: unknown) => {
    view.render(datum.node);
    notify(`Could not load from the Catalogue of Life. ${error instanceof Error ? error.message : ''}`);
  });
};

// Toolbar basics: zoom and the skin picker. Features add their own controls before the spacer.
const zoomControls = document.createElement('div');
zoomControls.className = 'zoom-controls';
const zoomButton = (label: string, title: string, act: () => void): void => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.title = title;
  button.setAttribute('aria-label', title);
  button.addEventListener('click', act);
  zoomControls.append(button);
};
zoomButton('−', 'Zoom out', () => view.zoomBy(1 / 1.4));
zoomButton('+', 'Zoom in', () => view.zoomBy(1.4));
zoomButton('Fit', 'Fit the open tree in view', () => view.fit());
toolbar.append(zoomControls, themePicker(bus));

// Every module in src/features with an `install` export is a feature; adding a file adds the feature.
const features = import.meta.glob<Feature>(['./features/*.ts', '!./features/*.test.ts'], { eager: true });
for (const [path, feature] of Object.entries(features)) {
  if (path.includes('.test.')) continue;
  try {
    feature.install?.(app);
  } catch (error) {
    console.error(`Feature ${path} failed to start`, error);
  }
}

async function start(): Promise<void> {
  await model.expand(model.root);
  view.render();
  view.centerOn(model.root, { duration: 0 });
  const linked = /^#t=(.+)$/.exec(location.hash)?.[1];
  if (linked) await app.focusTaxon(decodeURIComponent(linked));
}

start().catch((error: unknown) => {
  notify(`Could not reach the Catalogue of Life. ${error instanceof Error ? error.message : ''}`);
});
