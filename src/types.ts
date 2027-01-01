// Shared types: the taxon as the Catalogue of Life gives it, the tree node the app keeps, and the App handle features receive.
import type { Bus } from './bus';
import type { TreeModel } from './tree/model';
import type { TreeView } from './tree/view';

export interface Taxon {
  id: string;
  parentId?: string;
  name: string;
  rank: string;
  authorship?: string;
  /** Catalogue of Life marks the taxon as extinct (†). */
  extinct: boolean;
  /** Accepted species at or below this taxon. */
  speciesCount: number;
  /** Direct children. */
  childCount: number;
}

export interface Page {
  taxa: Taxon[];
  total: number;
}

/** Where taxa come from. The Catalogue of Life client implements it; tests pass a fake. */
export interface TaxonSource {
  roots(): Promise<Page>;
  children(id: string, offset: number, limit: number): Promise<Page>;
  /** The taxon's ancestors and itself, highest rank first. */
  lineage(id: string): Promise<Taxon[]>;
}

export interface TreeNode {
  taxon: Taxon;
  parent: TreeNode | null;
  /** The children loaded so far. */
  children: TreeNode[];
  expanded: boolean;
  loading: boolean;
  /** How many children the source says there are; undefined until the first page is loaded. */
  totalChildren?: number;
  /** How many children have been read from the source, which pages on from here. */
  fetched: number;
}

/** What a feature module gets in `install(app)`. See docs/ARCHITECTURE.md. */
export interface App {
  source: TaxonSource;
  model: TreeModel;
  view: TreeView;
  bus: Bus;
  ui: {
    /** Top bar: put buttons and inputs here. */
    toolbar: HTMLElement;
    /** Right-hand column: panels stack here. */
    side: HTMLElement;
    /** Covers the tree, pointer-events none: for floating things (tooltips, legends, a minimap). */
    overlay: HTMLElement;
    /** The tree's <svg>. */
    svg: SVGSVGElement;
  };
  /** Marks the node as the current one (emits `select`) and centres it. */
  select(node: TreeNode | null): void;
  /** Loads the taxon's lineage, opens the tree down to it, centres and selects it. */
  focusTaxon(id: string): Promise<TreeNode>;
}

export interface Feature {
  install(app: App): void;
}
