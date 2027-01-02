// A picture with its credit, or a quiet placeholder: the one place pictures are drawn, so that none appears
// without its creator, its licence and a link to where it came from. Built with textContent only, never markup.
import type { EnrichedImage } from './data/enrich';
import './photo.css';

function link(text: string, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.textContent = text;
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

/** "Photo: <creator>, <licence>, via <source>", the licence and the source as links. */
export function creditLine(image: EnrichedImage): HTMLElement {
  const line = document.createElement('p');
  line.className = 'credit';
  line.append('Photo: ');
  if (image.creator) line.append(`${image.creator}, `);
  line.append(link(image.licence, image.licenceUrl), ', via ', link(image.sourceName, image.sourceUrl));
  return line;
}

/**
 * The picture, itself a link to its source page, with the credit line directly under it; when there is no
 * usable picture, a placeholder saying so with a link to look for the taxon on iNaturalist.
 */
export function photoBlock(image: EnrichedImage | undefined, taxonName: string, alt: string): HTMLElement {
  const block = document.createElement('div');
  if (!image) {
    block.className = 'photo-block photo-missing';
    const note = document.createElement('p');
    note.append(
      'No freely licensed picture was found. ',
      link('Search iNaturalist', `https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(taxonName)}`),
    );
    block.append(note);
    return block;
  }
  block.className = 'photo-block';
  const picture = document.createElement('img');
  picture.src = image.url;
  picture.alt = alt;
  const a = document.createElement('a');
  a.href = image.sourceUrl;
  a.target = '_blank';
  a.rel = 'noopener';
  a.append(picture);
  block.append(a, creditLine(image));
  return block;
}
