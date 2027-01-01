// The result card in the side column: the two taxa with pictures, the sentence, the ladder of ranks, the actions.
import { enrich, kingdomOf, type Enrichment } from '../../data/enrich';
import type { Taxon } from '../../types';
import type { Relation } from './ancestry';
import { commonName, groupName, ladder, sentence, type Names } from './story';

const SPECIES_LEVEL = new Set(['genus', 'subgenus', 'species', 'subspecies', 'variety', 'form']);

export interface CardActions {
  replay(): void;
  swap(): void;
  copyLink(): Promise<void>;
  clear(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const taxonName = (taxon: Taxon): HTMLElement => {
  const name = el('span', SPECIES_LEVEL.has(taxon.rank) ? 'name binomial' : 'name', taxon.name);
  if (taxon.extinct) name.prepend('† ');
  return name;
};

const rung = (taxon: Taxon | undefined): HTMLTableCellElement => {
  const cell = el('td');
  if (taxon) cell.append(el('span', 'rank', taxon.rank), taxonName(taxon));
  return cell;
};

/** What enrichment says about the two taxa and their shared group; never rejects. */
export async function namesFor(relation: Relation): Promise<{ names: Names; extra: [Enrichment, Enrichment] }> {
  const root = relation.shared.length === 0;
  const { shared, up, down } = relation;
  const [a, b, common] = await Promise.all([
    enrich(relation.a, kingdomOf([...shared, ...up])),
    enrich(relation.b, kingdomOf([...shared, ...down])),
    root ? Promise.resolve<Enrichment>({}) : enrich(relation.common, kingdomOf(shared)),
  ]);
  return {
    names: {
      a: commonName(a.commonName, relation.a.name),
      b: commonName(b.commonName, relation.b.name),
      common: groupName(common.commonName, relation.common.name),
    },
    extra: [a, b],
  };
}

export function renderCard(relation: Relation, actions: CardActions): HTMLElement {
  const card = el('section', 'relate-card');
  card.setAttribute('aria-label', 'How they are related');
  card.append(el('div', 'rank', 'How they are related'));

  const pair = el('div', 'relate-pair');
  const figures = [relation.a, relation.b].map((taxon) => {
    const figure = el('figure');
    const image = el('img');
    image.alt = '';
    image.hidden = true;
    const caption = el('figcaption');
    const common = el('span', 'common');
    caption.append(taxonName(taxon), common);
    figure.append(image, caption);
    pair.append(figure);
    return { image, common };
  });
  card.append(pair);

  const text = el('p', 'relate-sentence', sentence(relation, {}));
  card.append(text);
  const steps = relation.steps;
  card.append(
    el(
      'p',
      'relate-steps',
      steps === 0 ? 'The same place in the tree' : `${steps} step${steps === 1 ? '' : 's'} apart in the tree`,
    ),
  );

  const table = el('table', 'relate-ladder');
  const head = el('thead');
  const headRow = el('tr');
  for (const taxon of [relation.a, relation.b]) {
    const th = el('th');
    th.scope = 'col';
    th.append(taxonName(taxon));
    headRow.append(th);
  }
  head.append(headRow);
  const body = el('tbody');
  for (const row of ladder(relation)) {
    const tr = el('tr', row.kind);
    if (row.kind === 'apart') {
      tr.append(rung(row.a), rung(row.b));
    } else {
      const cell = el('td');
      cell.colSpan = 2;
      if (row.kind === 'split') {
        cell.textContent = relation.shared.length === 0 ? 'They part ways at the root' : 'They part ways here';
      } else if (row.shared) {
        cell.append(el('span', 'rank', row.shared.rank), taxonName(row.shared));
        if (row.shared.id === relation.common.id) tr.classList.add('common');
      }
      tr.append(cell);
    }
    body.append(tr);
  }
  table.append(head, body);
  card.append(table);

  const buttons = el('div', 'relate-actions');
  const button = (label: string, act: () => void): HTMLButtonElement => {
    const b = el('button', undefined, label);
    b.type = 'button';
    b.addEventListener('click', act);
    buttons.append(b);
    return b;
  };
  button('Replay', actions.replay);
  button('Swap', actions.swap);
  const copy = button('Copy link', () => {
    void actions.copyLink().then(
      () => (copy.textContent = 'Link copied'),
      () => (copy.textContent = 'Copy the address bar'),
    );
  });
  button('Clear', actions.clear);
  card.append(buttons);

  void namesFor(relation).then(({ names, extra }) => {
    text.textContent = sentence(relation, names);
    extra.forEach((found, i) => {
      const figure = figures[i]!;
      const name = i === 0 ? names.a : names.b;
      if (name) figure.common.textContent = name;
      if (found.imageUrl) {
        figure.image.src = found.imageUrl;
        figure.image.alt = name ?? (i === 0 ? relation.a : relation.b).name;
        figure.image.hidden = false;
      }
    });
  });
  return card;
}
