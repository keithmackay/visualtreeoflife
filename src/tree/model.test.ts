import { describe, expect, it } from 'vitest';
import type { Page, Taxon, TaxonSource } from '../types';
import { PAGE_SIZE, TreeModel } from './model';

const taxon = (id: string, parentId?: string, childCount = 0): Taxon => ({
  id,
  parentId,
  name: id,
  rank: 'genus',
  extinct: false,
  speciesCount: 1,
  childCount,
});

/** A source over a fixed parent → children table, recording the pages it was asked for. */
function fakeSource(table: Record<string, Taxon[]>): TaxonSource & { calls: string[] } {
  const calls: string[] = [];
  const page = (all: Taxon[], offset: number, limit: number): Page => ({
    taxa: all.slice(offset, offset + limit),
    total: all.length,
  });
  return {
    calls,
    roots: async () => {
      calls.push('roots');
      return page(table.life ?? [], 0, 100);
    },
    children: async (id, offset, limit) => {
      calls.push(`${id}@${offset}`);
      return page(table[id] ?? [], offset, limit);
    },
    lineage: async () => [],
  };
}

const many = (parent: string, n: number): Taxon[] =>
  Array.from({ length: n }, (_, i) => taxon(`${parent}-${i}`, parent));

describe('TreeModel', () => {
  it('loads the roots when the root is expanded', async () => {
    const model = new TreeModel(fakeSource({ life: [taxon('a', undefined, 2), taxon('b')] }));
    await model.expand(model.root);
    expect(model.root.expanded).toBe(true);
    expect(model.root.children.map((c) => c.taxon.id)).toEqual(['a', 'b']);
    expect(model.get('a')?.parent).toBe(model.root);
  });

  it('fetches a branch once, however often it is reopened', async () => {
    const source = fakeSource({ life: [taxon('a', undefined, 2)], a: many('a', 2) });
    const model = new TreeModel(source);
    await model.expand(model.root);
    const a = model.get('a')!;
    await model.expand(a);
    model.collapse(a);
    await model.expand(a);
    expect(source.calls).toEqual(['roots', 'a@0']);
    expect(a.children).toHaveLength(2);
  });

  it('pages through a large branch with loadMore', async () => {
    const total = PAGE_SIZE + 5;
    const source = fakeSource({ life: [taxon('a', undefined, total)], a: many('a', total) });
    const model = new TreeModel(source);
    await model.expand(model.root);
    const a = model.get('a')!;
    await model.expand(a);
    expect(a.children).toHaveLength(PAGE_SIZE);
    expect(model.remaining(a)).toBe(5);
    await model.loadMore(a);
    expect(a.children).toHaveLength(total);
    expect(model.remaining(a)).toBe(0);
  });

  it('does not expand a leaf', async () => {
    const source = fakeSource({ life: [taxon('a')] });
    const model = new TreeModel(source);
    await model.expand(model.root);
    const a = model.get('a')!;
    await model.expand(a);
    expect(a.expanded).toBe(false);
    expect(source.calls).toEqual(['roots']);
  });

  it('collapses the open branches beside a node', async () => {
    const model = new TreeModel(
      fakeSource({ life: [taxon('a', undefined, 1), taxon('b', undefined, 1)], a: many('a', 1), b: many('b', 1) }),
    );
    await model.expand(model.root);
    await model.expand(model.get('a')!);
    await model.expand(model.get('b')!);
    model.collapseSiblings(model.get('b')!);
    expect(model.get('a')!.expanded).toBe(false);
    expect(model.get('b')!.expanded).toBe(true);
  });

  it('reveals bare paths without loading siblings, which stay one "more" away', async () => {
    const source = fakeSource({ life: [taxon('a', undefined, 3)], a: many('a', 3) });
    const model = new TreeModel(source);
    await model.expand(model.root);
    const a = taxon('a', undefined, 3);
    const leaf = model.revealPath([a, taxon('a-2', 'a')]);
    expect(source.calls).toEqual(['roots']);
    expect(model.get('a')!.expanded).toBe(true);
    expect(model.get('a')!.children.map((c) => c.taxon.id)).toEqual(['a-2']);
    expect(model.remaining(model.get('a')!)).toBe(2);
    expect(leaf.taxon.id).toBe('a-2');
    // Asking for more brings the siblings in, without a second copy of the one already there.
    await model.loadMore(model.get('a')!);
    expect(model.get('a')!.children.map((c) => c.taxon.id).sort()).toEqual(['a-0', 'a-1', 'a-2']);
    expect(model.remaining(model.get('a')!)).toBe(0);
  });

  it('collapses everything but the root', async () => {
    const model = new TreeModel(
      fakeSource({ life: [taxon('a', undefined, 1), taxon('b', undefined, 1)], a: many('a', 1), b: many('b', 1) }),
    );
    await model.expand(model.root);
    await model.expand(model.get('a')!);
    await model.expand(model.get('b')!);
    model.collapseAll();
    expect(model.root.expanded).toBe(true);
    expect(model.get('a')!.expanded).toBe(false);
    expect(model.get('b')!.expanded).toBe(false);
    expect(model.get('a')!.children).toHaveLength(1);
  });

  it('reveals a lineage, adding a taxon that lies beyond the loaded page', async () => {
    const total = PAGE_SIZE + 10;
    const children = many('a', total);
    const deep = children[total - 1]!;
    const model = new TreeModel(fakeSource({ life: [taxon('a', undefined, total)], a: children }));
    const node = await model.revealLineage([taxon('a', undefined, total), deep]);
    expect(node.taxon.id).toBe(deep.id);
    expect(model.root.expanded).toBe(true);
    expect(model.get('a')!.expanded).toBe(true);
    expect(node.parent).toBe(model.get('a'));
    expect(model.pathTo(node).map((n) => n.taxon.id)).toEqual(['life', 'a', deep.id]);
    // Loading the rest later must not add the revealed taxon a second time.
    await model.loadMore(model.get('a')!);
    expect(model.get('a')!.children.filter((c) => c.taxon.id === deep.id)).toHaveLength(1);
  });
});
