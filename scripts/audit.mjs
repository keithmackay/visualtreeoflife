// Checks the branches the site draws against the Catalogue of Life. Run: npm run audit
//   --full        check every branch in the snapshot (default: about 60, chosen with the seed)
//   --sample N    branches to check without --full (default 60)
//   --random N    random species to walk down to and check (default 10)
//   --seed N      seed for every random choice, so a run can be repeated (default 1)
// Exits 1 if a check fails. Writes audit-report.json. See "Checking the tree's accuracy" in docs/ARCHITECTURE.md.
// It runs the site's own TypeScript modules (TreeModel, withSnapshot, the Catalogue of Life client), loaded through
// Vite's module loader, which is already a dev dependency. Plain `node --experimental-strip-types` cannot: model.ts uses
// a constructor parameter property, and Node 26 no longer has --experimental-transform-types.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { compareLineages, diffChildren, gbifDifferences, mulberry32, normalizeEntry, pickSample } from './audit-lib.mjs';

const API = 'https://api.checklistbank.org/dataset/3LR';
const GBIF = 'https://api.gbif.org/v1/species/match';
const USER_AGENT = 'visualtreeoflife.org audit (https://visualtreeoflife.org)';
const CONCURRENCY = 4;

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  const n = i >= 0 ? Number(args[i + 1]) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const full = flag('full');
const sampleSize = option('sample', 60);
const randomCount = option('random', 10);
const seed = option('seed', 1);
const rng = mulberry32(seed);

// ---- polite HTTP: at most 4 requests at once, retries with backoff, answers remembered ----
let active = 0;
const waiting = [];
const slot = async () => {
  if (active >= CONCURRENCY) await new Promise((go) => waiting.push(go));
  active++;
};
const release = () => {
  active--;
  waiting.shift()?.();
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function fetchJson(url) {
  await slot();
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } });
        if (response.ok) return await response.json();
        if (response.status !== 429 && response.status < 500) throw Object.assign(new Error(`${response.status} for ${url}`), { final: true });
        if (attempt === 4) throw Object.assign(new Error(`${response.status} for ${url}`), { final: true });
      } catch (error) {
        if (error.final || attempt === 4) throw error;
      }
      await sleep(attempt * 1500);
    }
  } finally {
    release();
  }
}
const answers = new Map();
const get = (url) => {
  let answer = answers.get(url);
  if (!answer) answers.set(url, (answer = fetchJson(url)));
  return answer;
};
/** Runs fn over items, at most CONCURRENCY at a time (the HTTP layer enforces it too). */
const each = (items, fn) => Promise.all(items.map((item) => fn(item).catch((error) => ({ error: String(error.message ?? error), item }))));

const enc = encodeURIComponent;
const report = { seed, full, taken: new Date().toISOString(), checks: {}, failures: 0 };
const line = (s = '') => console.log(s);
const fail = (n = 1) => (report.failures += n);

// ---- 1. snapshot freshness ----
const snapshot = JSON.parse(readFileSync(new URL('../public/snapshot.json', import.meta.url), 'utf8'));
{
  const dataset = await get(API);
  const fresh = dataset.key === snapshot.release;
  report.checks.freshness = { snapshotRelease: snapshot.release, liveRelease: dataset.key, taken: snapshot.taken, ok: fresh };
  line('1. Snapshot freshness');
  if (fresh) line(`   ok: snapshot and Catalogue of Life are both release ${dataset.key} (snapshot taken ${snapshot.taken})`);
  else {
    fail();
    line(`   FAIL: snapshot is release ${snapshot.release} but the Catalogue of Life is now release ${dataset.key}. Run \`npm run snapshot\`.`);
  }
}

// ---- 2. snapshot content against live children ----
{
  const branchIds = Object.keys(snapshot.children);
  const kingdoms = branchIds.filter((id) => {
    const entry = [snapshot.roots, ...Object.values(snapshot.children)].flatMap((p) => p.taxa).find((t) => t[0] === id);
    return entry?.[2] === 'kingdom';
  });
  const ids = full ? branchIds : pickSample(branchIds, Math.max(0, sampleSize - 1), rng, kingdoms);
  const jobs = ['', ...ids]; // '' is the roots
  const results = await each(jobs, async (id) => {
    const stored = id === '' ? snapshot.roots : snapshot.children[id];
    const live = await get(id === '' ? `${API}/tree?limit=${snapshot.limit}` : `${API}/tree/${enc(id)}/children?offset=0&limit=${snapshot.limit}`);
    const diff = diffChildren(stored.taxa.map(normalizeEntry), (live.result ?? []).map(normalizeEntry));
    const totalChanged = stored.total !== (live.total ?? live.result?.length ?? 0);
    return { id: id || 'roots', storedTotal: stored.total, liveTotal: live.total ?? null, totalChanged, ...diff };
  });
  const errors = results.filter((r) => r.error);
  const bad = results.filter((r) => !r.error && (!r.same || r.totalChanged));
  report.checks.content = {
    branchesChecked: jobs.length, branchesInSnapshot: branchIds.length + 1,
    errors: errors.map((e) => ({ id: e.item || 'roots', error: e.error })), different: bad,
    ok: errors.length === 0 && bad.length === 0,
  };
  line(`\n2. Snapshot content against live children (${jobs.length} of ${branchIds.length + 1} branches${full ? ', all' : `, seed ${seed}`})`);
  if (report.checks.content.ok) line('   ok: ids, names, ranks, extinct flags and counts all match');
  else fail();
  for (const e of errors) line(`   ERROR ${e.item || 'roots'}: ${e.error}`);
  for (const b of bad.slice(0, 40)) {
    line(`   FAIL ${b.id}: +${b.added.length} added, -${b.removed.length} removed, ~${b.changed.length} changed${b.totalChanged ? `, total ${b.storedTotal} -> ${b.liveTotal}` : ''}`);
    for (const t of b.added.slice(0, 3)) line(`        + ${t.name} (${t.rank})`);
    for (const t of b.removed.slice(0, 3)) line(`        - ${t.name} (${t.rank})`);
    for (const c of b.changed.slice(0, 3)) line(`        ~ ${c.name}: ${Object.entries(c.fields).map(([f, [a, z]]) => `${f} ${a} -> ${z}`).join(', ')}`);
  }
  if (bad.length > 40) line(`   ... and ${bad.length - 40} more in audit-report.json`);
}

// ---- 3. path assembly, with the site's own modules ----
const vite = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('..', import.meta.url)),
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
});
const load = (path) => vite.ssrLoadModule(path);
const { TreeModel } = await load('/src/tree/model.ts');
const { createColSource } = await load('/src/data/col.ts');
const { withSnapshot } = await load('/src/data/snapshot.ts');

const source = withSnapshot(createColSource(get), async () => snapshot);
const model = new TreeModel(source);

const step = (t) => ({ id: t.id, name: t.name, rank: t.rank });

/** Picks the accepted usage whose scientific name is exactly `name`. */
async function resolve(name) {
  const body = await get(`${API}/nameusage/search?q=${enc(name)}&limit=50`);
  const plain = (s) => (s ?? '').replace(/ \([^)]*\)/, ''); // "Drosophila (Sophophora) melanogaster" is Drosophila melanogaster
  const hit = (body.result ?? []).find((r) => r.usage?.status === 'accepted' && plain(r.usage?.name?.scientificName) === name);
  return hit ? { id: hit.id, name, classification: hit.classification ?? [] } : null;
}

/** Walks down random children from the root until a taxon with none: a species, or the end of a branch. */
async function randomSpecies() {
  let page = await get(`${API}/tree?limit=100`);
  for (let depth = 0; depth < 60; depth++) {
    const kids = (page.result ?? []).filter((e) => e.status !== 'synonym');
    if (kids.length === 0) return null;
    const pick = kids[Math.floor(rng() * kids.length)];
    if ((pick.childCount ?? 0) === 0) return { id: pick.id, name: pick.name };
    page = await get(`${API}/tree/${enc(pick.id)}/children?offset=0&limit=100`);
  }
  return null;
}

async function checkPath({ id, name }) {
  const lineage = await source.lineage(id);
  const node = await model.revealLineage(lineage);
  const ours = model.pathTo(node).slice(1).map((n) => step(n.taxon)); // without the site's own "Life" root
  const fresh = new TreeModel(source);
  const viaPath = fresh.pathTo(fresh.revealPath(lineage)).slice(1).map((n) => step(n.taxon));

  const [ancestors, self] = await Promise.all([get(`${API}/taxon/${enc(id)}/classification`), get(`${API}/taxon/${enc(id)}`)]);
  const theirs = [...ancestors.map(step), { id, name: self.name?.scientificName ?? name, rank: self.name?.rank ?? '' }];
  const lineageDiff = compareLineages(ours, theirs);
  const pathDiff = compareLineages(viaPath, theirs);

  // each node's parent in our tree against the parentId of the taxon itself
  const parentProblems = [];
  const nodes = model.pathTo(node).slice(1);
  const taxa = await Promise.all(nodes.map((n) => get(`${API}/taxon/${enc(n.taxon.id)}`)));
  nodes.forEach((n, i) => {
    const expected = taxa[i].parentId ?? null; // a top-level taxon has none: it hangs from the site's root
    const actual = n.parent === model.root ? null : n.parent?.taxon.id ?? null;
    if (expected !== actual) parentProblems.push({ id: n.taxon.id, name: n.taxon.name, ourParent: actual, parentId: expected });
  });
  return { id, name, depth: ours.length, ours, theirs, lineageDiff: lineageDiff.differences, revealPathDiff: pathDiff.differences, parentProblems,
    ok: lineageDiff.ok && pathDiff.ok && parentProblems.length === 0 };
}

const curated = JSON.parse(readFileSync(new URL('./audit-taxa.json', import.meta.url), 'utf8')).taxa;
const resolved = await each(curated, resolve);
const found = resolved.filter((r) => r && !r.error);
const unresolved = curated.filter((_, i) => !resolved[i] || resolved[i].error);
// random walks share the seeded generator, so run them one after another
const randoms = [];
for (let i = 0; i < randomCount; i++) {
  try {
    const r = await randomSpecies();
    if (r) randoms.push(r);
  } catch (error) {
    randoms.push({ error: String(error.message ?? error) });
  }
}
const toCheck = [
  ...found.map((f) => ({ id: f.id, name: f.name, kind: 'curated' })),
  ...randoms.filter((r) => !r.error).map((r) => ({ ...r, kind: 'random' })),
];
// paths are built one after another into the shared model, as a visitor's session would
const paths = [];
for (const t of toCheck) {
  try {
    paths.push({ kind: t.kind, ...(await checkPath(t)) });
  } catch (error) {
    paths.push({ kind: t.kind, id: t.id, name: t.name, ok: false, error: String(error.message ?? error) });
  }
}
const badPaths = paths.filter((p) => !p.ok);
// A path that was never built proves nothing, so missing coverage fails the check as well.
const randomDone = toCheck.length - found.length;
const randomMissing = randomCount - randomDone;
const coverageGaps = unresolved.length + randomMissing + (paths.length === 0 ? 1 : 0);
report.checks.paths = {
  checked: paths.length, curated: found.length, random: toCheck.length - found.length,
  unresolvedNames: unresolved, randomErrors: randoms.filter((r) => r.error), randomMissing: randomMissing, failed: badPaths,
  ok: badPaths.length === 0 && coverageGaps === 0, taxa: paths.map((p) => ({ kind: p.kind, id: p.id, name: p.name, depth: p.depth, ok: p.ok })),
};
if (!report.checks.paths.ok) fail();
line(`\n3. Path assembly (${found.length} curated organisms + ${toCheck.length - found.length} random species, seed ${seed})`);
if (report.checks.paths.ok) line(`   ok: ${paths.length} paths match the classification endpoint rank by rank, and every parent matches parentId`);
for (const p of badPaths) {
  line(`   FAIL ${p.name} (${p.id})${p.error ? `: ${p.error}` : ''}`);
  for (const d of [...(p.lineageDiff ?? []), ...(p.revealPathDiff ?? [])].slice(0, 4))
    line(`        position ${d.index}: site ${d.ours ? `${d.ours.name} ${d.ours.id}` : 'none'} vs catalogue ${d.theirs ? `${d.theirs.name} ${d.theirs.id}` : 'none'}`);
  for (const d of (p.parentProblems ?? []).slice(0, 4)) line(`        ${d.name}: our parent ${d.ourParent}, catalogue parentId ${d.parentId}`);
}
if (unresolved.length) line(`   FAIL: ${unresolved.length} curated name(s) not found as an accepted name, so no path was checked: ${unresolved.join(', ')}`);
for (const r of randoms.filter((x) => x.error)) line(`   FAIL: a random walk failed: ${r.error}`);
if (randomMissing > 0) line(`   FAIL: only ${randomDone} of ${randomCount} random species were reached`);
if (paths.length === 0) line('   FAIL: no path was checked at all');

// ---- 4. second opinion: GBIF backbone (report only) ----
{
  const rows = await each(found, async (f) => {
    const [ancestors, match] = await Promise.all([get(`${API}/taxon/${enc(f.id)}/classification`), get(`${GBIF}?name=${enc(f.name)}`)]);
    const col = [...ancestors, { rank: 'species', name: f.name }];
    return { name: f.name, matchType: match.matchType ?? 'NONE', gbifStatus: match.status ?? null, differences: gbifDifferences(col, match) };
  });
  const ok = rows.filter((r) => !r.error);
  const differing = ok.filter((r) => r.differences.length > 0);
  report.checks.gbif = { compared: ok.length, differing, errors: rows.filter((r) => r.error).map((r) => ({ name: r.item?.name, error: r.error })) };
  line(`\n4. Second opinion: GBIF backbone (report only; ${ok.length} curated organisms compared)`);
  if (differing.length === 0) line('   no differences from kingdom to genus');
  for (const r of differing) {
    line(`   ${r.name}${r.matchType === 'NONE' ? ' (no GBIF match)' : r.matchType === 'FUZZY' ? ' (fuzzy GBIF match)' : ''}`);
    for (const d of r.differences) line(`        ${d.rank}: Catalogue of Life ${d.col ?? '-'}, GBIF ${d.gbif ?? '-'}`);
  }
  for (const e of report.checks.gbif.errors) line(`   note: GBIF lookup failed for ${e.name}: ${e.error}`);
}

report.ok = report.failures === 0;
writeFileSync(new URL('../audit-report.json', import.meta.url), JSON.stringify(report, null, 2));
line(`\n${report.ok ? 'PASS' : `FAIL (${report.failures} check${report.failures === 1 ? '' : 's'} failed)`} — details in audit-report.json`);
await vite.close();
process.exit(report.ok ? 0 : 1);
