// The Sources and credits dialog: where everything on the site comes from, how to cite it, and how to check or report it.
// The Catalogue of Life release and the snapshot's release are read when the dialog is first opened; the rest is in about/sources.ts.
import { loadSnapshot } from '../data/snapshot';
import type { App } from '../types';
import { API_ENDPOINTS, CATALOGUE, CODE, DESCRIPTIONS, FONTS, LIBRARIES, PICTURES, SITE, type Source } from './about/sources';
import './about.css';

export interface SourcesDeps {
  fetchJson(url: string): Promise<unknown>;
  loadSnapshot(): Promise<{ release: number; taken: string }>;
}

/** The fields of the Catalogue of Life dataset this dialog shows. */
interface Dataset {
  title?: string;
  alias?: string;
  key?: number | string;
  doi?: string;
  issued?: string;
  version?: string;
  description?: string;
  /** Present in the dataset record only if ChecklistBank holds one; shown as it is given. */
  license?: string;
}

const defaultDeps: SourcesDeps = {
  fetchJson: async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Catalogue of Life: ${response.status}`);
    return response.json();
  },
  loadSnapshot,
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function link(text: string, href: string): HTMLAnchorElement {
  const a = el('a', undefined, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

/**
 * A list of sources: each name links to its page. The licence follows after a dot when it is confirmed;
 * an unconfirmed licence is left out rather than guessed.
 */
function sourceList(sources: Source[]): HTMLUListElement {
  const list = el('ul', 'about-list');
  for (const source of sources) {
    const item = el('li');
    item.append(link(source.name, source.url));
    if (source.licence !== null) {
      item.append(' · ');
      if (source.licenceUrl) item.append(link(source.licence, source.licenceUrl));
      else item.append(source.licence);
    }
    list.append(item);
  }
  return list;
}

/** A section of the dialog: a heading and whatever follows it. */
function section(heading: string, ...content: Node[]): HTMLElement {
  const element = el('section', 'about-section');
  element.append(el('h3', undefined, heading), ...content);
  return element;
}

/** The sentences of a description, split only where a sentence ends and a capital or digit starts the next, so "1.9 million" stays whole. */
function sentencesOf(description: string): string[] {
  return description.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((s) => s.trim());
}

/** The sentences of the dataset description that say how complete the classification is, quoted as they are. */
export function coverageSentences(description: string): string {
  const sentences = sentencesOf(description);
  const about = sentences.filter((s) => /%|estimat|cover|complete|includ/i.test(s));
  return (about.length > 0 ? about : sentences).join(' ');
}

/** The sentences of the dataset description that mention fossil groups, quoted as they are; empty if it says nothing about them. */
export function fossilSentences(description: string): string {
  return sentencesOf(description).filter((s) => /fossil/i.test(s)).join(' ');
}

/** Keeps Tab and Shift+Tab inside the dialog. */
function trapTab(event: KeyboardEvent, dialog: HTMLElement): void {
  const focusable = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
  if (focusable.length === 0) return;
  const first = focusable[0]!;
  const last = focusable[focusable.length - 1]!;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Builds the dialog (not yet in the page). It starts reading the release and the snapshot as soon as it is built. */
export function buildSourcesDialog(deps: SourcesDeps = defaultDeps): HTMLDialogElement {
  const dialog = el('dialog', 'about');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'about-title');

  const title = el('h2', undefined, 'Sources and credits');
  title.id = 'about-title';
  const close = el('button', 'about-close', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());

  // Filled in once the Catalogue of Life and the snapshot have answered.
  const release = el('p', 'about-release', 'Reading the release from the Catalogue of Life…');
  const snapshotLine = el('p', 'about-snapshot');
  const coverage = el('div', 'about-coverage');
  const cite = el('p', 'about-cite');
  const citeNote = el('p', 'about-cite-note');

  // Filled in from the dataset record; the licence is never written here from memory.
  const licence = el('p', 'about-licence', 'Licence: reading it from the Catalogue of Life…');
  const fossils = el('div', 'about-fossils');
  const classification = section(
    'The classification',
    el('p', undefined, 'The Catalogue of Life is a global checklist of known species, arranged into one classification by rank. The tree shows that classification.'),
    licence,
    release,
    snapshotLine,
    el('p', undefined, 'It is a classification by rank, not a complete list. The Catalogue of Life’s own description of its coverage, quoted from the dataset:'),
    coverage,
    fossils,
  );

  const citing = section(
    'How to cite',
    el('p', undefined, 'Cite the Catalogue of Life for the release in use:'),
    cite,
    citeNote,
    el('p', undefined, `Cite this site as: ${SITE.author}. ${SITE.name}. ${SITE.url}.`),
  );

  const descriptions = section(
    'Descriptions',
    el('p', undefined, 'Summaries come from Wikipedia. Each card links to its article.'),
    sourceList(DESCRIPTIONS),
  );

  const pictures = section(
    'Pictures and conservation status',
    el('p', undefined, 'Pictures come from iNaturalist, each under its own Creative Commons licence and credited on the picture, and from Wikimedia Commons. Conservation statuses come from the IUCN Red List as relayed by iNaturalist; check iucnredlist.org for the authoritative status.'),
    sourceList(PICTURES),
  );

  const report = el('p', undefined, 'To report an error, ');
  report.append(link('open an issue on GitHub', CODE.issuesUrl), '.');
  const openCode = el('p', undefined, `The code is open (${CODE.licence} licence): `);
  openCode.append(link('the repository', CODE.repoUrl), '.');
  const checking = section(
    'How to check us',
    el('p', undefined, 'Every taxon’s card links to its Catalogue of Life record, so you can read the source directly.'),
    report,
    openCode,
  );

  const services = el('ul', 'about-list');
  for (const endpoint of API_ENDPOINTS) {
    const item = el('li');
    item.append(endpoint.name, ' · ', link('terms of use', endpoint.termsUrl), `. ${endpoint.note}`);
    services.append(item);
  }
  const madeWith = el('p', undefined, 'Made with ');
  madeWith.append(link('Claude Code', 'https://claude.com/claude-code'), '.');
  const building = section(
    'Built with',
    el('p', undefined, 'Libraries:'),
    sourceList(LIBRARIES),
    el('p', undefined, 'Web fonts, as each look loads them. Their licences are not yet recorded here; each family’s page on Google Fonts gives them.'),
    sourceList(FONTS),
    el('p', undefined, 'Data services, each with its own terms of use:'),
    services,
    madeWith,
  );

  const author = section('Author', el('p', undefined, `${SITE.author}, `));
  author.querySelector('p')!.append(link('keithjmackay.com', SITE.authorUrl), `. The code is under the ${CODE.licence} licence; see LICENSE in the repository.`);

  const header = el('header', 'about-header');
  header.append(title, close);
  dialog.append(header, classification, citing, descriptions, pictures, checking, building, author);

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    } else if (event.key === 'Tab') {
      trapTab(event, dialog);
    }
  });

  Promise.all([
    deps.fetchJson(CATALOGUE.apiUrl).then((raw) => (raw ?? {}) as Dataset).catch(() => undefined),
    deps.loadSnapshot().catch(() => undefined),
  ]).then(([dataset, snapshot]) => {
    if (dataset) {
      const label = [
        `${dataset.title ?? CATALOGUE.name}${dataset.alias ? ` (${dataset.alias})` : ''}`,
        dataset.key !== undefined && `key ${dataset.key}`,
        dataset.version && `version ${dataset.version}`,
        dataset.issued && `issued ${dataset.issued}`,
      ]
        .filter(Boolean)
        .join(', ');
      release.replaceChildren(`Release in use: ${label}.`);
      if (dataset.doi) {
        const doi = `https://doi.org/${dataset.doi}`;
        release.append(' DOI: ', link(doi, doi), '.');
      }
      if (dataset.license) {
        licence.textContent = `Licence: ${dataset.license}, as the dataset record states it.`;
      } else {
        licence.replaceChildren('The licence is stated on the ', link('Catalogue of Life’s usage page', CATALOGUE.colUsageUrl), '.');
      }
      if (dataset.description) {
        coverage.append(el('blockquote', undefined, coverageSentences(dataset.description)));
        const fossil = fossilSentences(dataset.description);
        if (fossil) fossils.append(el('p', undefined, 'On fossil groups, the same description says:'), el('blockquote', undefined, fossil));
      }
      cite.textContent = `${label}. ${dataset.doi ? `https://doi.org/${dataset.doi}` : ''}`.trim();
      citeNote.append('Check this against the official wording at ', link(CATALOGUE.colUsageUrl, CATALOGUE.colUsageUrl), '.');
    } else {
      release.textContent = 'Could not read the release from the Catalogue of Life just now.';
      cite.textContent = 'Cite the Catalogue of Life release in use; the release could not be read just now.';
      citeNote.append('The official wording is at ', link(CATALOGUE.colUsageUrl, CATALOGUE.colUsageUrl), '.');
    }
    if (snapshot) {
      snapshotLine.textContent = `The top of the tree was saved from release ${snapshot.release}, taken ${snapshot.taken}.`;
      if (dataset?.key !== undefined && String(dataset.key) !== String(snapshot.release)) {
        snapshotLine.append(' Note: the top of the tree was saved from an earlier release, so it may differ from the live branches below it.');
      }
    }
  });

  return dialog;
}

export function install(app: App, deps: SourcesDeps = defaultDeps): void {
  let dialog: HTMLDialogElement | undefined;

  const open = (opener: Element) => {
    if (!dialog) {
      dialog = buildSourcesDialog(deps);
      document.body.append(dialog);
    }
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.addEventListener('close', () => (opener as HTMLElement).focus?.(), { once: true });
  };

  const button = el('button', undefined, 'Sources');
  button.type = 'button';
  button.title = 'Where the information comes from, and how to cite it';
  button.addEventListener('click', () => open(button));
  const spacer = app.ui.toolbar.querySelector('.spacer');
  if (spacer) spacer.before(button);
  else app.ui.toolbar.append(button);

  // The footer note links here with <a href="#sources" data-sources>; the link opens the dialog instead of navigating.
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLElement>('a[data-sources]') : null;
    if (!link) return;
    event.preventDefault();
    open(link);
  });
}
