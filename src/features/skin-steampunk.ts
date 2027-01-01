// The steampunk skin's markup: SVG gradients for brass rivets and gauges, a metallic filter for the copper
// pipes, and the gaslit pipework down to the selected taxon. Acts only while the skin is active.
import type { App, TreeNode } from '../types';

const THEME = 'steampunk';

// Stop colours come from the design tokens, so the fittings follow the skin's palette.
const stop = (offset: number, colour: string): string =>
  `<stop offset="${offset}" style="stop-color: ${colour}"/>`;
const mix = (a: string, b: string, percent: number): string =>
  `color-mix(in srgb, var(${a}) ${percent}%, var(${b}))`;

const DEFS = `
<defs>
  <radialGradient id="sp-rivet" cx="0.5" cy="0.5" r="0.5" fx="0.36" fy="0.32">
    ${stop(0, mix('--ink', '--accent', 75))}
    ${stop(0.3, 'var(--accent)')}
    ${stop(0.7, 'var(--node-stroke)')}
    ${stop(1, mix('--node-stroke', '--bg', 50))}
  </radialGradient>
  <radialGradient id="sp-gauge" cx="0.5" cy="0.5" r="0.5" fx="0.4" fy="0.36">
    ${stop(0, mix('--node-fill', '--ink', 78))}
    ${stop(0.45, 'var(--node-fill)')}
    ${stop(0.56, 'var(--node-fill)')}
    ${stop(0.62, 'var(--node-stroke)')}
    ${stop(0.7, 'var(--node-fill)')}
    ${stop(1, mix('--node-fill', '--bg', 60))}
  </radialGradient>
  <radialGradient id="sp-tarnish" cx="0.5" cy="0.5" r="0.5" fx="0.38" fy="0.34">
    ${stop(0, mix('--extinct', '--ink', 60))}
    ${stop(0.45, 'var(--extinct)')}
    ${stop(1, mix('--extinct', '--bg', 40))}
  </radialGradient>
  <filter id="sp-pipe" filterUnits="userSpaceOnUse" x="-20000" y="-200000" width="60000" height="400000"
      color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="round"/>
    <feSpecularLighting in="round" surfaceScale="2.2" specularConstant="0.85" specularExponent="16"
        style="lighting-color: ${mix('--ink', '--accent', 60)}" result="shine">
      <feDistantLight azimuth="240" elevation="48"/>
    </feSpecularLighting>
    <feComposite in="shine" in2="SourceAlpha" operator="in" result="sheen"/>
    <feComposite in="SourceGraphic" in2="sheen" operator="arithmetic" k1="0" k2="1" k3="0.75" k4="0"/>
  </filter>
</defs>`;

export function install(app: App): void {
  let defs: SVGSVGElement | null = null;
  let selected: TreeNode | null = null;

  const active = (): boolean => document.documentElement.dataset.theme === THEME;

  const unlight = (): void => {
    app.ui.svg.querySelectorAll('path.sp-live').forEach((path) => path.classList.remove('sp-live'));
  };

  const light = (): void => {
    unlight();
    if (!active() || !selected) return;
    const lit = new Set(app.model.pathTo(selected).map((node) => node.taxon.id));
    app.ui.svg.querySelectorAll<SVGPathElement>('path.link').forEach((path) => {
      if (lit.has(path.dataset.target ?? '')) path.classList.add('sp-live');
    });
  };

  const sync = (): void => {
    if (active() && !defs) {
      defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      defs.classList.add('sp-defs');
      defs.setAttribute('aria-hidden', 'true');
      defs.setAttribute('focusable', 'false');
      defs.setAttribute('width', '0');
      defs.setAttribute('height', '0');
      defs.style.position = 'absolute';
      defs.style.overflow = 'hidden';
      defs.innerHTML = DEFS;
      document.body.append(defs);
    } else if (!active() && defs) {
      defs.remove();
      defs = null;
    }
    light();
  };

  app.bus.on('theme', sync);
  app.bus.on('rendered', light);
  app.bus.on('select', (node) => {
    selected = node;
    light();
  });
  sync();
}
