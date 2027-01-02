// The Reset button: closes every branch and goes back to the first view of the tree.
import type { App } from '../types';

/** Phones start a little zoomed out (see phone.ts); Reset returns to the same scale. */
const startScale = (): number => (matchMedia('(max-width: 760px)').matches ? 0.82 : 1);

export function reset(app: App): void {
  app.model.collapseAll();
  // Features that draw over the tree or keep state in the address (a relationship, search marks) let go.
  app.bus.emit('reset', undefined);
  app.select(null);
  history.replaceState(null, '', location.pathname + location.search);
  app.view.render();
  app.view.centerOn(app.model.root, { scale: startScale() });
}

export function install(app: App): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'reset-button';
  button.textContent = 'Reset';
  button.title = 'Close every branch and start again';
  button.addEventListener('click', () => reset(app));
  const zoom = app.ui.toolbar.querySelector('.zoom-controls');
  if (zoom) zoom.after(button);
  else app.ui.toolbar.append(button);
}
