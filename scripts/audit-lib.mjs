// The pure parts of scripts/audit.mjs: comparing child lists and lineages, and the seeded sampler.
// No network and no file access here, so src/audit-lib.test.ts can cover them.

/** Reads a live /tree entry, or a packed snapshot taxon, as one comparable shape. */
export function normalizeEntry(e) {
  if (Array.isArray(e)) {
    const [id, name, rank, , extinct, speciesCount, childCount] = e;
    return { id, name, rank, extinct: extinct === 1, speciesCount, childCount };
  }
  return {
    id: e.id,
    name: e.name,
    rank: e.rank ?? 'unranked',
    extinct: e.extinct === true || (e.labelHtml ?? '').startsWith('†'),
    speciesCount: e.count ?? e.speciesCount ?? 0,
    childCount: e.childCount ?? 0,
  };
}

const FIELDS = ['name', 'rank', 'extinct', 'speciesCount', 'childCount'];

/** What differs between the stored children of a taxon and the live ones, matched by id. */
export function diffChildren(stored, live) {
  const before = new Map(stored.map((t) => [t.id, t]));
  const after = new Map(live.map((t) => [t.id, t]));
  const added = live.filter((t) => !before.has(t.id));
  const removed = stored.filter((t) => !after.has(t.id));
  const changed = [];
  for (const [id, old] of before) {
    const now = after.get(id);
    if (!now) continue;
    const fields = {};
    for (const f of FIELDS) if (old[f] !== now[f]) fields[f] = [old[f], now[f]];
    if (Object.keys(fields).length > 0) changed.push({ id, name: old.name, fields });
  }
  return { added, removed, changed, same: !added.length && !removed.length && !changed.length };
}

/** Compares two paths (root first) position by position: any other id, a missing or an extra rank is a difference. */
export function compareLineages(ours, theirs) {
  const differences = [];
  for (let index = 0; index < Math.max(ours.length, theirs.length); index++) {
    const a = ours[index] ?? null;
    const b = theirs[index] ?? null;
    if (a?.id !== b?.id) differences.push({ index, ours: a, theirs: b });
  }
  return { ok: differences.length === 0, differences };
}

/** A small seeded generator (mulberry32): the same seed gives the same run. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** n distinct items: every `required` one that exists, then random others (partial Fisher-Yates). */
export function pickSample(items, n, rng, required = []) {
  const have = new Set(items);
  const chosen = [...new Set(required.filter((r) => have.has(r)))];
  if (n >= items.length) return [...items];
  const rest = items.filter((i) => !chosen.includes(i));
  for (let i = 0; chosen.length < n && i < rest.length; i++) {
    const j = i + Math.floor(rng() * (rest.length - i));
    [rest[i], rest[j]] = [rest[j], rest[i]];
    chosen.push(rest[i]);
  }
  return chosen;
}

export const GBIF_RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus'];

/** The ranks, among kingdom to genus, where the Catalogue of Life's classification and GBIF's match name different taxa. */
export function gbifDifferences(colClassification, gbifMatch) {
  const out = [];
  for (const rank of GBIF_RANKS) {
    const col = colClassification.find((s) => s.rank === rank)?.name ?? null;
    const gbif = gbifMatch[rank] ?? null;
    if (col !== gbif) out.push({ rank, col, gbif });
  }
  return out;
}
