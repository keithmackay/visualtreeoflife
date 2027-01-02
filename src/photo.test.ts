import { describe, expect, it } from 'vitest';
import { creditLine, photoBlock } from './photo';

const image = {
  url: 'https://x/a.jpg',
  creator: 'Jane Doe',
  licence: 'CC BY-SA 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  sourceName: 'Wikimedia Commons',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg',
};

describe('photoBlock', () => {
  it('puts the credit line directly under a picture that links to its source', () => {
    const block = photoBlock(image, 'Panthera tigris', 'Tiger');
    expect(block.firstElementChild?.tagName).toBe('A');
    expect(block.firstElementChild?.getAttribute('href')).toBe(image.sourceUrl);
    expect(block.querySelector('img')?.alt).toBe('Tiger');
    expect(block.lastElementChild?.textContent).toBe('Photo: Jane Doe, CC BY-SA 4.0, via Wikimedia Commons');
  });

  it('leaves out the creator when the source names none', () => {
    expect(creditLine({ ...image, creator: undefined }).textContent).toBe('Photo: CC BY-SA 4.0, via Wikimedia Commons');
  });

  it('gives a placeholder, not an empty frame, when there is no picture', () => {
    const block = photoBlock(undefined, 'Homo sapiens', 'x');
    expect(block.querySelector('img')).toBeNull();
    expect(block.textContent).toContain('No freely licensed picture was found');
    expect(block.querySelector('a')?.getAttribute('href')).toBe(
      'https://www.inaturalist.org/taxa/search?q=Homo%20sapiens',
    );
  });
});
