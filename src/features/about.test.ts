import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../types';
import { ALL_SOURCES, CODE, CATALOGUE } from './about/sources';
import { buildSourcesDialog, install, type SourcesDeps } from './about';

vi.mock('./about.css', () => ({}));

// jsdom has no <dialog> methods; a minimal stand-in keeps the open attribute and the close event in step.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

const DATASET = {
  title: 'Catalogue of Life',
  alias: 'COL',
  key: 317052,
  doi: '10.48580/example',
  issued: '2027-01-01',
  version: '2027-01',
  description: 'Covers about 1.9 million species. Fossil groups are only partly included.',
};

function deps(overrides: Partial<SourcesDeps> = {}): SourcesDeps {
  return {
    fetchJson: vi.fn(async () => DATASET),
    loadSnapshot: vi.fn(async () => ({ release: 317052, taken: '2027-01-01' })),
    ...overrides,
  };
}

/** Lets pending promises (the dataset and snapshot reads) settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('sources dialog', () => {
  let dialog: HTMLDialogElement;

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    dialog?.remove();
  });

  it('opens, lists every source, and closes on Escape', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    dialog.showModal();
    await settle();

    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const text = dialog.textContent ?? '';
    for (const source of ALL_SOURCES) {
      expect(text, source.name).toContain(source.name);
    }

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dialog.open).toBe(false);
  });

  it('closes from its close button', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.about-close')!.click();
    expect(dialog.open).toBe(false);
  });

  it('shows the release in use with its DOI, and the snapshot release and date', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    await settle();

    const doi = dialog.querySelector<HTMLAnchorElement>('a[href="https://doi.org/10.48580/example"]');
    expect(doi).not.toBeNull();
    expect(dialog.textContent).toContain('Catalogue of Life (COL), key 317052, version 2027-01, issued 2027-01-01');
    expect(dialog.textContent).toContain('The top of the tree was saved from release 317052, taken 2027-01-01.');
    expect(dialog.textContent).not.toContain('saved from an earlier release');
  });

  it('says plainly when the top of the tree was saved from an earlier release', async () => {
    dialog = buildSourcesDialog(
      deps({ loadSnapshot: vi.fn(async () => ({ release: 300000, taken: '2026-05-01' })) }),
    );
    document.body.append(dialog);
    await settle();

    expect(dialog.textContent).toContain('the top of the tree was saved from an earlier release');
  });

  it('quotes the coverage sentences from the dataset description', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    await settle();

    const quote = dialog.querySelector('blockquote');
    expect(quote?.textContent).toContain('Covers about 1.9 million species.');
    expect(dialog.textContent).toContain('On fossil groups, the same description says:');
    expect(dialog.querySelectorAll('blockquote')[1]?.textContent).toBe('Fossil groups are only partly included.');
  });

  it('quotes no statement about fossil groups that the description does not make', async () => {
    dialog = buildSourcesDialog(
      deps({ fetchJson: vi.fn(async () => ({ ...DATASET, description: 'Covers about 1.9 million species.' })) }),
    );
    document.body.append(dialog);
    await settle();

    expect(dialog.textContent).not.toContain('fossil');
  });

  it('shows the Catalogue of Life licence, CC BY 4.0, linked to its licence page', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    await settle();
    expect(dialog.querySelector('.about-licence')?.textContent).toContain('CC BY 4.0');
    expect(dialog.querySelector('.about-licence a')?.getAttribute('href')).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
  });

  it('lists each font family with its licence', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    await settle();
    expect(dialog.textContent).toContain('Cinzel');
    expect(dialog.textContent).toContain('SIL Open Font License');
  });

  it('builds the citation from the dataset metadata and links the official wording', async () => {
    dialog = buildSourcesDialog(deps());
    document.body.append(dialog);
    await settle();

    const cite = dialog.querySelector('.about-cite')?.textContent ?? '';
    expect(cite).toContain('Catalogue of Life');
    expect(cite).toContain('2027-01');
    expect(cite).toContain('https://doi.org/10.48580/example');
    const links = [...dialog.querySelectorAll<HTMLAnchorElement>('a')].map((a) => a.href);
    expect(links).toContain(CATALOGUE.colUsageUrl);
    expect(links).toContain(CODE.issuesUrl);
    expect(links).toContain(CODE.repoUrl);
  });

  it('still lists the sources, with a plain note, when the dataset cannot be read', async () => {
    dialog = buildSourcesDialog(
      deps({ fetchJson: vi.fn(async () => Promise.reject(new Error('offline'))) }),
    );
    document.body.append(dialog);
    await settle();

    expect(dialog.textContent).toContain('Could not read the release from the Catalogue of Life just now.');
    expect(dialog.textContent).toContain('iNaturalist');
  });
});

describe('sources toolbar button', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div class="toolbar"><span class="spacer"></span></div>';
  });

  it('inserts a Sources button before the spacer that opens the dialog', async () => {
    const toolbar = document.querySelector<HTMLElement>('.toolbar')!;
    const app = { ui: { toolbar } } as unknown as App;
    install(app, deps());

    const button = toolbar.querySelector<HTMLButtonElement>('button');
    expect(button?.textContent).toBe('Sources');
    expect(button?.nextElementSibling?.classList.contains('spacer')).toBe(true);
    button!.click();
    const modal = document.querySelector<HTMLDialogElement>('dialog.about');
    expect(modal?.open).toBe(true);
    modal!.close();
  });

  it('opens from a footer link marked data-sources without following it', () => {
    document.body.innerHTML =
      '<div class="toolbar"><span class="spacer"></span></div><a href="#sources" data-sources>Sources and credits</a>';
    const toolbar = document.querySelector<HTMLElement>('.toolbar')!;
    install({ ui: { toolbar } } as unknown as App, deps());
    const link = document.querySelector<HTMLAnchorElement>('a[data-sources]')!;
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector<HTMLDialogElement>('dialog.about')?.open).toBe(true);
  });
});

describe('wiring', () => {
  it('is picked up by the feature loader in main.ts, which installs every top-level features module', () => {
    // main.ts loads src/features/*.ts this way; the Sources feature must be one of them, with an install export.
    const features = import.meta.glob<{ install?: unknown }>(['./*.ts', '!./*.test.ts'], { eager: true });
    expect(Object.keys(features)).toContain('./about.ts');
    expect(typeof features['./about.ts']?.install).toBe('function');
  });
});
