import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Bus } from '../bus';
import { applyTheme } from '../themes';
import type { App, Feature } from '../types';
import { install, roman } from './skin-notebook';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeApp(): App {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const side = document.createElement('aside');
  document.body.append(svg, side);
  return { bus: new Bus(), ui: { svg, side } } as unknown as App;
}

function showPlate(app: App, alt: string): HTMLImageElement {
  const panel = document.createElement('section');
  panel.className = 'info';
  const image = document.createElement('img');
  image.hidden = true;
  panel.append(image, document.createElement('p'));
  app.ui.side.replaceChildren(panel);
  image.alt = alt;
  image.hidden = false;
  return image;
}

describe('roman', () => {
  it('numbers plates the way a Victorian book would', () => {
    expect([1, 4, 9, 14, 40, 90, 1888].map(roman)).toEqual(['I', 'IV', 'IX', 'XIV', 'XL', 'XC', 'MDCCCLXXXVIII']);
  });
});

describe('skin-notebook feature', () => {
  let app: App;

  beforeEach(() => {
    document.documentElement.dataset.theme = 'notebook';
    app = fakeApp();
  });

  afterEach(() => {
    document.documentElement.dataset.theme = 'modern';
    app.bus.emit('theme', 'modern');
    document.body.replaceChildren();
  });

  it('adds the pen filters and marks the tree when the notebook is the look', () => {
    install(app);
    expect(document.querySelector('#notebook-pen')).not.toBeNull();
    expect(document.querySelector('#notebook-pool')).not.toBeNull();
    expect(app.ui.svg.classList.contains('notebook-ink')).toBe(true);
  });

  it('does nothing while another look is active', () => {
    document.documentElement.dataset.theme = 'steampunk';
    install(app);
    expect(document.querySelector('#notebook-pen')).toBeNull();
    expect(app.ui.svg.classList.contains('notebook-ink')).toBe(false);
  });

  it('captions a shown picture as a numbered plate', async () => {
    install(app);
    showPlate(app, 'Red fox');
    await tick();
    const caption = app.ui.side.querySelector('img + .notebook-plate');
    expect(caption?.textContent).toBe('Pl. I. Red fox');
    showPlate(app, 'Dodo');
    await tick();
    expect(app.ui.side.querySelector('.notebook-plate')?.textContent).toBe('Pl. II. Dodo');
    expect(app.ui.side.querySelectorAll('.notebook-plate')).toHaveLength(1);
  });

  it('cleans up when the look changes, and returns when it comes back', async () => {
    install(app);
    showPlate(app, 'Red fox');
    await tick();
    document.documentElement.dataset.theme = 'atomic';
    app.bus.emit('theme', 'atomic');
    expect(document.querySelector('#notebook-pen')).toBeNull();
    expect(app.ui.svg.classList.contains('notebook-ink')).toBe(false);
    expect(app.ui.side.querySelector('.notebook-plate')).toBeNull();
    showPlate(app, 'Dodo');
    await tick();
    expect(app.ui.side.querySelector('.notebook-plate')).toBeNull();

    document.documentElement.dataset.theme = 'notebook';
    app.bus.emit('theme', 'notebook');
    expect(document.querySelectorAll('#notebook-pen')).toHaveLength(1);
    expect(app.ui.side.querySelector('.notebook-plate')?.textContent).toMatch(/Dodo$/);
  });
});

describe('skin-notebook at startup', () => {
  afterEach(() => {
    applyTheme('modern');
    document.body.replaceChildren();
  });

  it('is found and installed the way main.ts installs every feature', () => {
    // main.ts registers features by globbing src/features; this is the same discovery, run from here.
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain("import.meta.glob<Feature>('./features/*.ts', { eager: true })");
    const features = import.meta.glob<Feature>(['./*.ts', '!./*.test.ts'], { eager: true });
    const found = Object.entries(features).filter(([path]) => !path.includes('.test.'));
    const notebook = found.find(([path]) => path === './skin-notebook.ts')?.[1];
    expect(notebook?.install).toBeTypeOf('function');

    const app = fakeApp();
    applyTheme('notebook', app.bus); // what main.ts does with the stored theme
    notebook!.install(app);
    expect(document.querySelector('#notebook-pen')).not.toBeNull();
    expect(app.ui.svg.classList.contains('notebook-ink')).toBe(true);

    applyTheme('steampunk', app.bus); // the toolbar's look picker
    expect(document.querySelector('#notebook-pen')).toBeNull();
    expect(app.ui.svg.classList.contains('notebook-ink')).toBe(false);

    applyTheme('notebook', app.bus);
    expect(document.querySelectorAll('#notebook-pen')).toHaveLength(1);
  });
});
