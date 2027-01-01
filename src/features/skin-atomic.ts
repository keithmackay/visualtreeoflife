// The '50s-future skin's markup: while that skin is on, the selected node becomes an atom with three orbiting electrons.
// Colours and motion live in src/themes/atomic.css; this only draws the shapes, and removes them when the skin is off.
import { nodeRadius } from '../tree/view';
import type { App, TreeNode } from '../types';

const SVG = 'http://www.w3.org/2000/svg';
const THEME = 'atomic';
/** Three orbits, tilted like the atom on a 1950s textbook cover. */
const TILTS = [0, 60, 120];

const active = (): boolean => document.documentElement.dataset.theme === THEME;

function svgElement(tag: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

/** The orbits for a node of radius `r`: each ellipse drawn twice, once as the track and once as its dashed-down electron. */
function atom(r: number): SVGElement {
  const group = svgElement('g', { class: 'atomic-orbits', 'aria-hidden': 'true' });
  const rx = r + 7;
  const ry = Math.max(3, rx * 0.36);
  TILTS.forEach((tilt, i) => {
    const orbit = svgElement('g', { transform: `rotate(${tilt})`, class: `orbit-${i}` });
    const shape = { rx: rx.toFixed(1), ry: ry.toFixed(1), pathLength: 100 };
    orbit.append(svgElement('ellipse', { ...shape, class: 'orbit' }));
    orbit.append(svgElement('ellipse', { ...shape, class: 'electron' }));
    group.append(orbit);
  });
  return group;
}

export function install(app: App): void {
  let selected: TreeNode | null = null;

  const clear = (): void => {
    app.ui.svg.querySelectorAll('.atomic-orbits').forEach((group) => group.remove());
  };

  const draw = (): void => {
    const element = selected && active() ? app.view.elementOf(selected) : null;
    const current = app.ui.svg.querySelector('.atomic-orbits');
    if (element && current?.parentNode === element) return;
    clear();
    if (!element || !selected) return;
    element.insertBefore(atom(nodeRadius(selected)), element.querySelector('text'));
  };

  app.bus.on('select', (node) => {
    selected = node;
    draw();
  });
  app.bus.on('rendered', draw);
  app.bus.on('theme', draw);
}
