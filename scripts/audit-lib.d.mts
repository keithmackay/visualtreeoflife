export interface Entry {
  id: string;
  name: string;
  rank: string;
  extinct: boolean;
  speciesCount: number;
  childCount: number;
}
export interface Step {
  id?: string;
  name: string;
  rank: string;
}
export function normalizeEntry(e: unknown): Entry;
export function diffChildren(
  stored: Entry[],
  live: Entry[],
): {
  added: Entry[];
  removed: Entry[];
  changed: { id: string; name: string; fields: Record<string, [unknown, unknown]> }[];
  same: boolean;
};
export function compareLineages(
  ours: Step[],
  theirs: Step[],
): { ok: boolean; differences: { index: number; ours: Step | null; theirs: Step | null }[] };
export function mulberry32(seed: number): () => number;
export function pickSample<T>(items: T[], n: number, rng: () => number, required?: T[]): T[];
export function gbifDifferences(
  col: { rank: string; name: string }[],
  gbif: Record<string, string | undefined>,
): { rank: string; col: string | null; gbif: string | null }[];
