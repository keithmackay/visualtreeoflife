import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Bus } from '../bus';
import type { App } from '../types';
import { install } from './reset';

function setup() {
  document.body.innerHTML = '<header class="toolbar"><div class="zoom-controls"></div><label class="theme-picker"></label></header>';
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const toolbar = document.querySelector<HTMLElement>('.toolbar')!;
  const order: string[] = [];
  const bus = new Bus();
  bus.on('reset', () => void order.push('reset event'));
  const root = { taxon: { id: 'life' } };
  const app = {
    bus,
    model: { root, collapseAll: vi.fn(() => void order.push('collapseAll')) },
    view: {
      render: vi.fn(() => void order.push('render')),
      centerOn: vi.fn(() => void order.push('centerOn')),
    },
    ui: { toolbar },
    select: vi.fn((node: unknown) => void order.push(`select:${String(node)}`)),
  } as unknown as App;
  install(app);
  return { app, order, button: toolbar.querySelector<HTMLButtonElement>('.reset-button')!, root };
}

describe('reset', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  });

  it('sits beside the zoom controls', () => {
    const { button } = setup();
    expect(button.textContent).toBe('Reset');
    expect(button.previousElementSibling?.className).toBe('zoom-controls');
  });

  it('closes every branch, clears the selection and the address, and goes back to the root', () => {
    history.replaceState(null, '', '/#t=4RKVF');
    const { app, order, button, root } = setup();
    button.click();
    expect(order).toEqual(['collapseAll', 'reset event', 'select:null', 'render', 'centerOn']);
    expect(app.view.centerOn).toHaveBeenCalledWith(root, { scale: 1 });
    expect(location.hash).toBe('');
    expect(location.href.endsWith('#')).toBe(false);
  });
});
