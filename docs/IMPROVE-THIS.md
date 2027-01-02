Run on 2027-01-02, commit 6c78bb2 (main), by Claude Sonnet 5.5 (claude-sonnet-5-5), skill: improve-this

# improve-this report: Tree of Life

**Scope:** the whole project as it stands on this branch: `src/` (code and tests), `README.md`, `docs/`, `CLAUDE.md`, `AGENTS.md`, `scripts/`, `wrangler.jsonc`, `public/_headers`, `.github/workflows/`, `CITATION.cff`.

**Project type (inferred):** a static single-page web app (Vite + TypeScript + D3, no server) with a build/deploy pipeline on Cloudflare Workers, a data-audit script and a docs set. Artifacts present: README, agent instruction files (`CLAUDE.md`, `AGENTS.md`). No skill/command files.

**Categories:** Accuracy & Consistency, README Quality, Agent Instructions, Security, Test Coverage & Quality, Clarity & Simplification, Load Performance, UI/UX, Documentation. This run was non-interactive, so the confirmation step (Step 3) and the save/plan questions (Step 6) were not asked.

Method note: findings come from reading the files and checking claims against them. No tests, build or app were run, so anything about runtime behaviour is unverified.

## Part 1: Priority list

```
#1  [Impact: Medium | Confidence: High]   Accuracy & Consistency — ARCHITECTURE.md module map is stale (photo.ts, about/, relate/, tours/, phone/ missing)
#2  [Impact: Medium | Confidence: High]   Security — public/_headers sets only cache rules; no CSP, frame or referrer headers
#3  [Impact: Medium | Confidence: High]   Accuracy & Consistency — ci.yml and deploy.yml pin different action versions
#4  [Impact: Medium | Confidence: Medium] Test Coverage — the audit is not part of any automated gate; snapshot freshness is checked by hand
#5  [Impact: Medium | Confidence: Medium] README Quality — no prerequisites (Node version) and the audit script is undocumented there
#6  [Impact: Medium | Confidence: Medium] Accuracy & Consistency — Node version mismatch between CI (22) and the audit's stated need (Node 26)
#7  [Impact: Low    | Confidence: High]   README Quality — duplicated data/credit paragraphs at the end
#8  [Impact: Low    | Confidence: High]   Agent Instructions — CLAUDE.md and ARCHITECTURE.md state the same rules in two places
#9  [Impact: Low    | Confidence: Medium] Agent Instructions — task-shaped rule with no reason; auto-deploy on merge not mentioned
#10 [Impact: Low    | Confidence: Medium] Clarity — ARCHITECTURE.md skin paragraph is hard to parse; audit section is long for an architecture doc
#11 [Impact: Low    | Confidence: Medium] Load Performance — snapshot.json has a 1-hour cache; web fonts come from a third party
#12 [Impact: Low    | Confidence: Low]    Documentation — SOURCES.md licences are "from the project brief, not yet from the live pages"
```

## Part 2: Categorized breakdown

### Accuracy & Consistency

**#1 ARCHITECTURE.md's module map is out of date.** The "Modules" block lists `main.ts`, `types.ts`, `bus.ts`, `data/*`, `tree/*`, `features/*.ts`, `themes`, `styles/base.css`. Missing from it: `src/photo.ts` (and `photo.css`), `src/features/about/sources.ts` (SOURCES.md names it as the source of the Sources dialog's facts), `src/features/relate/` (ancestry, geometry, story, hash, picker, card), `src/features/tours/data.ts`, `src/themes/contrast.ts`. Only `src/features/phone/frame.ts` is explained, and only in the "Phone layout" paragraph. `features/*.ts` is described as "one file per feature", which is no longer true for relate, tours, about and phone, which are a file plus a folder. Why it matters: CLAUDE.md tells agents to read this file before changing anything, so a stale map sends them to the wrong place or makes them reinvent `photo.ts`. The bus events listed in the doc (hover, select, rendered, theme, reset) do match `src/bus.ts`.

**#3 The two workflows pin different action versions.** `ci.yml` uses `actions/checkout@v4` and `actions/setup-node@v4`; `deploy.yml` uses `@v7` (plus `upload-artifact@v7`, `download-artifact@v8`). The same `check` steps run in both, so a PR can pass on different actions than the ones main is published with. Confirm the version tags are the intended ones and pick one set. CLAUDE.md forbids editing `.github/` without a task, so this is report-only.

**#6 Node version is inconsistent.** CI and deploy use `node-version: 22`. ARCHITECTURE.md says the audit loads TypeScript through Vite because "Node 26 has no transform flag", and the local machine runs Node 26. `package.json` has no `engines` field and the README says nothing about Node. A contributor cannot tell which version is supported, and the audit (run locally only) has not been shown to work on 22.

### Security

**#2 No security headers.** `public/_headers` contains only two `Cache-Control` blocks. Searched for `Content-Security-Policy`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `X-Content-Type-Options`: none in `_headers` or `index.html`. The app fetches from three known origins (`api.checklistbank.org`, Wikipedia, iNaturalist) plus images and fonts, so a tight `connect-src`/`img-src`/`font-src` CSP looks feasible and would limit the damage of any injection through API-supplied text (ARCHITECTURE.md says tree entries carry markup in `labelHtml`). How that HTML is inserted was not audited here; check each `innerHTML` use separately.

**Deploy pipeline (for the record):** the design is sound: documented least-privilege token scopes, secrets only in a `production` environment limited to `main`, no checkout or `npm ci` in the publishing job, `permissions: {}`, Wrangler pinned. One nit: `wrangler@4.177.0` is installed globally from the registry without integrity checking; acceptable, but it is the one unlocked dependency in the privileged job.

### Test Coverage & Quality

**#4 The audit is not a gate.** ARCHITECTURE.md says the audit "can gate a deploy" and that "that choice, and any workflow for it, is left to the maintainer". Nothing runs it: not CI, not deploy. Snapshot staleness (`release` in `public/snapshot.json` against `3LR`) is therefore only found when someone remembers. Opportunity: a documented manual cadence (for example "after each Catalogue of Life release and before a deploy"), without adding a scheduled workflow.

**Strengths:** every feature has a co-located test file, the audit's pure helpers are tested (`src/audit-lib.test.ts`), contrast is tested per skin (`themes/contrast.test.ts`), and tests are stated never to call live APIs. Gaps from the file list only: `relate/card.ts`, `relate/picker.ts` and `tours/data.ts` have no test files of their own (they may be covered through `relate.test.ts` and `tours.test.ts`); `src/tree/view.ts` (324 lines of D3 layout, zoom and layers) has no `view.test.ts`. Confidence is Low-Medium because indirect coverage was not measured.

### README Quality

**#5 Missing prerequisites and an undocumented script.** "Run it" starts at `npm install` with no Node version (see #6). `package.json` defines `audit`, and ARCHITECTURE.md documents it at length, but the README never mentions `npm run audit`, although it tells the reader to run `npm run snapshot` and `npm run deploy`. The README's check line is `npm run typecheck && npm test`; CLAUDE.md adds `npx vite build`. One canonical check line would avoid drift.

**#7 Redundancy at the end.** "Data: Catalogue of Life (taxonomy, CC BY 4.0), Wikipedia..., iNaturalist..." is followed by a second paragraph saying the same with more detail. The credits also live in SOURCES.md and the in-app Sources dialog, so three copies can drift. Suggest one line linking to SOURCES.md. The opening (what it is, in a sentence) is good; the "Why this exists" story is the author's choice and is left alone. Relative links checked: `docs/DEPLOY.md` and `docs/ARCHITECTURE.md` exist; `docs/SOURCES.md` and `docs/PHONE-CHECK.md` are not linked from the README.

### Agent Instructions

CLAUDE.md is 11 lines (roughly 250 tokens). AGENTS.md is a one-line pointer to CLAUDE.md and ARCHITECTURE.md. Both are cheap, with no emphasis inflation and no contradictions, and every named command, path and directory exists.

**#8 Duplicated rules.** "Do not change `package.json` or `package-lock.json` unless the task says so", "typecheck, test and vite build must pass" and "do not edit `main.ts` to register features" appear in both CLAUDE.md and ARCHITECTURE.md's "Rules for contributors". Two copies will diverge. Keep one.

**#9 Task-shaped rule, and a missing fact.** "Do not change `package.json`, `package-lock.json` or `.github/` unless the task says so" gives no reason, so an agent cannot tell whether a needed dependency or CI fix is in scope. "Write the test first" likewise has no "because". The most useful fact for an agent that can merge is missing: a push to `main` deploys to the live site automatically (docs/DEPLOY.md). It is not in CLAUDE.md, and the audit script isn't either.

### Clarity & Simplification

**#10** ARCHITECTURE.md's "Skins" paragraph ends: "Decoration that needs markup ... goes in CSS ... or in `src/themes/<id>.ts`, a feature-style module the skin's task may add under `src/features/skin-<id>.ts`." Two paths are given for one thing, and `src/themes/` has no per-skin `.ts` files; they live as `src/features/skin-*.ts`. Rewrite as one rule. The "Checking the tree's accuracy" section is about a quarter of the document and operational; it could move to `docs/AUDIT.md` with a pointer. The explanation of the Node 26 limitation will go stale when Node changes.

**Code size:** largest sources are `relate.ts` (538 lines), `enrich.ts` (484), `composition.ts` (418), `tours.ts` (329), `view.ts` (324). Relate has already been split into a folder; `enrich.ts` (Wikipedia and iNaturalist matching, namesake rejection) is the next candidate. Low confidence: size alone is not a defect.

### Load Performance

**#11** `public/_headers` caches `/assets/*` immutably, which is right. `/snapshot.json` (352 KB) gets one hour plus `must-revalidate`; sensible for an unhashed file, though every visitor revalidates hourly. Fonts are loaded from a third-party host by the skins (per SOURCES.md), which adds connections and a third-party request in an app otherwise free of them; self-hosting would remove that. `index.html` preconnects only to `api.checklistbank.org`. None of this was measured.

### UI/UX

Read from docs only. `docs/PHONE-CHECK.md` is thorough and candid about what was driven by hand versus covered by unit tests. Two points: it says the scratch scripts "are not in the repository", so the check cannot be repeated exactly, and it is a record of one session rather than a procedure, so it will age. Mark it as a dated report or add a short "how to redo this".

### Documentation

**#12** SOURCES.md says "Licences stated here come from the project brief, not yet from the live pages" and ends with a "To confirm" list. Unverified licence statements on a page that is also shown in the app and relied on by CITATION.cff are a risk if any is wrong. Verify each against the provider's page and drop the caveat. `CITATION.cff` itself has title, author, URLs and MIT licence; it has no `version` or `date-released`, while `package.json` says 0.1.0.

## Not done

No project file was changed for this review other than adding this report. No finding was acted on.
