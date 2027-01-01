// The tree's state: which taxa are loaded, which branches are open. Knows nothing of drawing.
import type { Taxon, TaxonSource, TreeNode } from '../types';

/** Children read per request: about what a viewport shows; the rest come with "show more". */
export const PAGE_SIZE = 40;
export const ROOT_ID = 'life';

const ROOT_TAXON: Taxon = {
  id: ROOT_ID,
  name: 'Life',
  rank: 'root',
  extinct: false,
  speciesCount: 0,
  childCount: 0,
};

export class TreeModel {
  readonly root: TreeNode;
  private byId = new Map<string, TreeNode>();

  constructor(private source: TaxonSource) {
    this.root = this.makeNode({ ...ROOT_TAXON }, null);
  }

  get(id: string): TreeNode | undefined {
    return this.byId.get(id);
  }

  /** How many of the node's children are not in the tree yet. */
  remaining(node: TreeNode): number {
    return Math.max(0, (node.totalChildren ?? node.taxon.childCount) - node.children.length);
  }

  isLeaf(node: TreeNode): boolean {
    return node !== this.root && node.taxon.childCount === 0 && node.children.length === 0;
  }

  /** Opens the branch, loading its first page of children if it has none yet. */
  async expand(node: TreeNode): Promise<void> {
    if (this.isLeaf(node)) return;
    if (node.totalChildren === undefined) await this.loadMore(node);
    node.expanded = true;
  }

  collapse(node: TreeNode): void {
    node.expanded = false;
  }

  /** Closes every branch, leaving only the root's own children in view. Nothing loaded is forgotten. */
  collapseAll(): void {
    for (const node of this.byId.values()) node.expanded = node === this.root;
  }

  /** Closes every open branch beside this one, so one line of descent stays in view. */
  collapseSiblings(node: TreeNode): void {
    for (const sibling of node.parent?.children ?? []) {
      if (sibling !== node) sibling.expanded = false;
    }
  }

  /** Loads the node's next page of children. */
  async loadMore(node: TreeNode): Promise<void> {
    if (node.loading) return;
    node.loading = true;
    try {
      const page =
        node === this.root
          ? await this.source.roots()
          : await this.source.children(node.taxon.id, node.fetched, PAGE_SIZE);
      node.fetched += page.taxa.length;
      node.totalChildren = page.total;
      if (node === this.root) {
        node.taxon.childCount = page.total;
        node.taxon.speciesCount = page.taxa.reduce((sum, t) => sum + t.speciesCount, 0);
      }
      for (const taxon of page.taxa) this.adopt(node, taxon);
    } finally {
      node.loading = false;
    }
  }

  /**
   * Opens the tree along a lineage (highest rank first, as TaxonSource.lineage gives it) and
   * answers the node of its last taxon. A taxon beyond its parent's loaded pages is added on its own.
   */
  async revealLineage(lineage: Taxon[]): Promise<TreeNode> {
    let node = this.root;
    for (const taxon of lineage) {
      await this.expand(node);
      node.expanded = true;
      node = this.byId.get(taxon.id) ?? this.adopt(node, taxon);
    }
    return node;
  }

  /**
   * Opens the tree along a lineage like revealLineage, but adds only the lineage's own taxa: no
   * siblings are loaded, so several paths can be shown side by side without their whole
   * neighbourhoods. The siblings stay one "more" away (see remaining).
   */
  revealPath(lineage: Taxon[]): TreeNode {
    let node = this.root;
    for (const taxon of lineage) {
      node.expanded = true;
      node = this.byId.get(taxon.id) ?? this.adopt(node, taxon);
    }
    return node;
  }

  /** The node's ancestors and itself, root first. */
  pathTo(node: TreeNode): TreeNode[] {
    const path: TreeNode[] = [];
    for (let n: TreeNode | null = node; n; n = n.parent) path.unshift(n);
    return path;
  }

  private adopt(parent: TreeNode, taxon: Taxon): TreeNode {
    const known = this.byId.get(taxon.id);
    if (known) return known;
    const child = this.makeNode(taxon, parent);
    parent.children.push(child);
    return child;
  }

  private makeNode(taxon: Taxon, parent: TreeNode | null): TreeNode {
    const node: TreeNode = {
      taxon,
      parent,
      children: [],
      expanded: false,
      loading: false,
      fetched: 0,
    };
    this.byId.set(taxon.id, node);
    return node;
  }
}
