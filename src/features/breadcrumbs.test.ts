import { describe, expect, it } from 'vitest';
import { collapseLineage } from './breadcrumbs';

describe('breadcrumb collapsing', () => {
  it('keeps the ends and collapses the middle', () => {
    expect(collapseLineage(['Life', 'Animalia', 'Chordata', 'Mammalia', 'Primates'], 3)).toEqual([
      'Life', 'ellipsis', 'Primates',
    ]);
  });
  it('does not collapse a short lineage', () => {
    expect(collapseLineage(['Life', 'Animalia'], 4)).toEqual(['Life', 'Animalia']);
  });
});
