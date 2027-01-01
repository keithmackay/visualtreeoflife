// The explorer's-notebook skin's markup: dip-pen SVG filters for the branches and nodes, and a numbered
// caption under each picture so it reads as a mounted plate. Acts only while that skin is the look.
import type { App } from '../types';

const THEME = 'notebook';
const SVG_NS = 'http://www.w3.org/2000/svg';

// Pen: a slight wobble along each stroke, as a steel nib drawn by hand. Pool: the same wobble, with the
// ink spreading a little into the paper fibres, for the nodes where the nib rested.
const FILTERS = `
  <filter id="notebook-pen" x="-5%" y="-20%" width="110%" height="140%" filterUnits="objectBoundingBox">
    <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7" result="wobble"/>
    <feDisplacementMap in="SourceGraphic" in2="wobble" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="notebook-pool" x="-40%" y="-40%" width="180%" height="180%">
    <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="3" result="fibres"/>
    <feDisplacementMap in="SourceGraphic" in2="fibres" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough"/>
    <feGaussianBlur in="rough" stdDeviation="0.35" result="bleed"/>
    <feComposite in="rough" in2="bleed" operator="over"/>
  </filter>`;

const NUMERALS: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

/** 1888 → 'MDCCCLXXXVIII'. */
export function roman(n: number): string {
  let out = '';
  for (const [value, numeral] of NUMERALS) {
    for (; n >= value; n -= value) out += numeral;
  }
  return out;
}

export function install(app: App): void {
  let defs: SVGSVGElement | null = null;
  let observer: MutationObserver | null = null;
  let plates = 0;

  const caption = (): void => {
    for (const image of app.ui.side.querySelectorAll('img')) {
      let plate = image.nextElementSibling;
      if (!plate?.classList.contains('notebook-plate')) plate = null;
      if (image.hidden || !image.alt) {
        plate?.remove();
        continue;
      }
      if (!plate) {
        plate = document.createElement('p');
        plate.className = 'notebook-plate';
        plate.setAttribute('aria-hidden', 'true'); // the picture's alt text already says it
        image.after(plate);
        plates += 1;
        plate.setAttribute('data-plate', String(plates));
      }
      const text = `Pl. ${roman(Number(plate.getAttribute('data-plate')))}. ${image.alt}`;
      if (plate.textContent !== text) plate.textContent = text;
    }
  };

  const activate = (): void => {
    if (defs) return;
    defs = document.createElementNS(SVG_NS, 'svg');
    defs.setAttribute('class', 'notebook-defs');
    defs.setAttribute('aria-hidden', 'true');
    defs.setAttribute('width', '0');
    defs.setAttribute('height', '0');
    defs.style.position = 'absolute';
    defs.innerHTML = `<defs>${FILTERS}</defs>`;
    document.body.append(defs);
    app.ui.svg.classList.add('notebook-ink');
    observer = new MutationObserver(caption);
    observer.observe(app.ui.side, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden', 'alt', 'src'],
    });
    caption();
  };

  const deactivate = (): void => {
    if (!defs) return;
    observer?.disconnect();
    observer = null;
    defs.remove();
    defs = null;
    app.ui.svg.classList.remove('notebook-ink');
    app.ui.side.querySelectorAll('.notebook-plate').forEach((plate) => plate.remove());
  };

  const sync = (): void => (document.documentElement.dataset.theme === THEME ? activate() : deactivate());
  app.bus.on('theme', sync);
  sync();
}
