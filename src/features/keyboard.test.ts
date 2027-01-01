import { describe, expect, it } from 'vitest';
import { nextVisible, visibleNodes } from './keyboard';
import type { TreeNode } from '../types';

const n = (id: string, parent: TreeNode | null = null, expanded = false): TreeNode => ({
  taxon: { id, name: id, rank: 'x', extinct: false, speciesCount: 0, childCount: 0 },
  parent, children: [], expanded, loading: false, fetched: 0,
});

describe('keyboard tree order', () => {
  it('walks the drawn preorder and crosses branches', () => {
    const root = n('root', null, true), a = n('a', root, true), b = n('b', root), c = n('c', a);
    root.children = [a, b]; a.children = [c];
    expect(visibleNodes(root).map((x) => x.taxon.id)).toEqual(['root', 'a', 'c', 'b']);
    expect(nextVisible(root, a, 'next')?.taxon.id).toBe('b');
    expect(nextVisible(root, c, 'next')?.taxon.id).toBe('b');
    expect(nextVisible(root, b, 'previous')?.taxon.id).toBe('a');
  });

  it('moves home and end within the sibling set', () => {
    const root = n('root', null, true), a = n('a', root), b = n('b', root), c = n('c', root);
    root.children = [a, b, c];
    expect(nextVisible(root, b, 'home')?.taxon.id).toBe('a');
    expect(nextVisible(root, b, 'end')?.taxon.id).toBe('c');
    expect(nextVisible(root, root, 'home')?.taxon.id).toBe('root');
    expect(nextVisible(root, root, 'end')?.taxon.id).toBe('root');
  });
});
