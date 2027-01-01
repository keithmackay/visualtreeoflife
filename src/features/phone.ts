// The phone layout: the tree and the taxon's card each get the whole screen, switched by two tabs at the
// foot, and the toolbar folds to one row (name, search, menu). Does nothing on wider screens.
import type { App, TreeNode } from '../types';
import './phone.css';

export const PHONE_QUERY = '(max-width: 760px)';
export type PhoneView = 'tree' | 'card';
const PHONE_START_SCALE = 0.82;

/** What the card tab says: the selected taxon's name, so the tab shows what tapping it opens. */
export function cardLabel(node: TreeNode | null): string {
  return node ? node.taxon.name : 'Details';
}

export function install(app: App): void {
  const frame = app.ui.toolbar.parentElement;
  if (!frame) return;
  const phone = matchMedia(PHONE_QUERY);
  let selected: TreeNode | null = null;
  /** A relationship's answer is up and nothing else was picked since: it has the card tab. */
  let answering = false;

  // Tabs: Tree | <taxon>
  const tabs = document.createElement('nav');
  tabs.className = 'view-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'View');
  const tab = (view: PhoneView, text: string): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'tab');
    button.dataset.view = view;
    const label = document.createElement('span');
    label.className = 'view-tab-label';
    label.textContent = text;
    button.append(label);
    button.addEventListener('click', () => show(view));
    tabs.append(button);
    return button;
  };
  const treeTab = tab('tree', 'Tree');
  const cardTab = tab('card', cardLabel(null));
  const cardCaption = document.createElement('small');
  cardCaption.textContent = 'Card';
  cardTab.prepend(cardCaption);
  const treeCaption = document.createElement('small');
  treeCaption.textContent = 'Explore';
  treeTab.prepend(treeCaption);
  frame.append(tabs);

  function show(view: PhoneView): void {
    frame!.dataset.view = view;
    treeTab.setAttribute('aria-selected', String(view === 'tree'));
    cardTab.setAttribute('aria-selected', String(view === 'card'));
    cardTab.classList.remove('has-news');
    if (view === 'tree') {
      // The tree was hidden, so anything centred meanwhile was centred on a guess at its size.
      requestAnimationFrame(() =>
        answering ? app.view.fit() : app.view.centerOn(selected ?? app.model.root, { duration: 0 }),
      );
    } else {
      app.ui.side.scrollTop = 0;
      answer.hidden = true;
    }
  }

  // The answer to "How are they related?" is a card, which a phone hides behind the tree: say it over the
  // tree too, and give it the card tab, first in the column, until another taxon is picked.
  const answer = document.createElement('section');
  answer.className = 'phone-answer';
  answer.hidden = true;
  const answerText = document.createElement('p');
  answerText.setAttribute('role', 'status');
  const seeAll = document.createElement('button');
  seeAll.type = 'button';
  seeAll.textContent = 'See the full answer';
  seeAll.addEventListener('click', () => show('card'));
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.textContent = 'Close';
  dismiss.addEventListener('click', () => (answer.hidden = true));
  answer.append(answerText, seeAll, dismiss);
  app.ui.overlay.append(answer);

  const setAnswering = (on: boolean): void => {
    answering = on;
    frame.classList.toggle('has-answer', on);
    answer.hidden = !on || frame.dataset.view === 'card';
  };
  let known = false;
  app.bus.on('answer', (found) => {
    if (found) answerText.textContent = found.text;
    // Better wording for an answer already given does not bring it back once it was closed or left.
    if (found && known) return;
    known = found !== null;
    setAnswering(known);
    cardTab.querySelector('.view-tab-label')!.textContent = found ? found.title : cardLabel(selected);
    if (found && frame.dataset.view === 'tree') cardTab.classList.add('has-news');
  });

  app.bus.on('select', (node) => {
    const changed = node !== selected;
    selected = node;
    setAnswering(false);
    cardTab.querySelector('.view-tab-label')!.textContent = cardLabel(node);
    // A dot on the card tab says there is something new to read there.
    if (changed && node && frame.dataset.view === 'tree') cardTab.classList.add('has-news');
  });

  // Toolbar menu: everything but the name and the search folds behind one button.
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'toolbar-more';
  more.textContent = 'Menu';
  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-label', 'More controls');
  const setMenu = (open: boolean): void => {
    app.ui.toolbar.classList.toggle('menu-open', open);
    more.setAttribute('aria-expanded', String(open));
  };
  more.addEventListener('click', () => setMenu(!app.ui.toolbar.classList.contains('menu-open')));
  app.ui.toolbar.append(more);
  // Choosing something from the menu closes it, so what it did is in view. Zooming keeps it open.
  app.ui.toolbar.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (button && button !== more && !button.closest('.zoom-controls, .search')) setMenu(false);
  });

  // The legend opens on a desktop and starts folded on a phone, where it would cover the tree.
  const foldLegend = (): void => {
    if (phone.matches) app.ui.overlay.querySelector<HTMLDetailsElement>('details.legend')?.removeAttribute('open');
  };
  queueMicrotask(foldLegend);

  // A phone shows less of the tree, so it starts a little zoomed out (pinch to change it).
  if (phone.matches) {
    const stop = app.bus.on('rendered', () => {
      stop();
      setTimeout(() => app.view.centerOn(selected ?? app.model.root, { scale: PHONE_START_SCALE, duration: 0 }));
    });
  }

  phone.addEventListener('change', () => {
    setMenu(false);
    foldLegend();
    show('tree');
  });
  show('tree');
}
