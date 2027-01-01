// Downloads the upper levels of the Catalogue of Life tree (down to the orders) into public/snapshot.json,
// so the site serves them itself and only asks the live API for deeper branches. Run: npm run snapshot
import { writeFileSync } from 'node:fs';

const API = 'https://api.checklistbank.org/dataset/3LR';
/** Children stored per taxon: the app pages by 40 and charts by 100; more than this is read live. */
const LIMIT = 100;
const CONCURRENCY = 4;
/** A taxon of one of these ranks has its children stored; orders and below are left to the live API. */
const EXPAND = new Set([
  'domain', 'realm', 'subrealm', 'superkingdom', 'kingdom', 'subkingdom', 'infrakingdom',
  'superphylum', 'phylum', 'subphylum', 'infraphylum', 'parvphylum', 'superdivision', 'division',
  'subdivision', 'superclass', 'megaclass', 'gigaclass', 'class', 'subclass', 'infraclass',
  'subterclass', 'parvclass', 'superorder', 'magnorder', 'grandorder', 'mirorder',
]);
/** Unranked groups sit anywhere; only the ones near the top (such as Viruses) are followed. */
const UNRANKED_MAX_DEPTH = 2;

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'visualtreeoflife.org snapshot' },
    });
    if (response.ok) return response.json();
    if (attempt === 4) throw new Error(`${response.status} for ${url}`);
    await new Promise((done) => setTimeout(done, attempt * 1500));
  }
}

// [id, name, rank, authorship, extinct, species, children]; src/data/snapshot.ts reads these.
const pack = (e) => [
  e.id, e.name, e.rank ?? 'unranked', e.authorship ?? '',
  e.extinct === true || (e.labelHtml ?? '').startsWith('†') ? 1 : 0, e.count ?? 0, e.childCount ?? 0,
];
const toPage = (body) => ({ total: body.total ?? body.result?.length ?? 0, taxa: (body.result ?? []).map(pack) });
const follows = (entry, depth) =>
  (entry.childCount ?? 0) > 0 &&
  (EXPAND.has(entry.rank) || ((entry.rank ?? 'unranked') === 'unranked' && depth <= UNRANKED_MAX_DEPTH));

const release = (await get(API)).key;
const rootsBody = await get(`${API}/tree?limit=${LIMIT}`);
const snapshot = { release, taken: new Date().toISOString().slice(0, 10), limit: LIMIT, roots: toPage(rootsBody), children: {} };

let queue = rootsBody.result.filter((e) => follows(e, 1)).map((e) => ({ id: e.id, depth: 1 }));
let taxa = rootsBody.result.length;
while (queue.length > 0) {
  const next = [];
  for (let i = 0; i < queue.length; i += CONCURRENCY) {
    await Promise.all(
      queue.slice(i, i + CONCURRENCY).map(async ({ id, depth }) => {
        const body = await get(`${API}/tree/${encodeURIComponent(id)}/children?offset=0&limit=${LIMIT}`);
        snapshot.children[id] = toPage(body);
        taxa += body.result?.length ?? 0;
        for (const e of body.result ?? []) if (follows(e, depth + 1)) next.push({ id: e.id, depth: depth + 1 });
      }),
    );
  }
  process.stderr.write(`level done: ${queue.length} taxa opened, ${next.length} to go\n`);
  queue = next;
}

const json = JSON.stringify(snapshot);
writeFileSync('public/snapshot.json', json);
console.log(`release ${release}: ${Object.keys(snapshot.children).length} branches, ${taxa} taxa, ${(json.length / 1024).toFixed(0)} KB`);
