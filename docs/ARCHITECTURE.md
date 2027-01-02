# Architecture

A static single-page app: Vite, TypeScript, D3 (SVG), no UI framework. All data is read in the browser from public APIs; there is no server.

## Data

| Source | Used for | Notes |
| --- | --- | --- |
| Catalogue of Life, via `https://api.checklistbank.org/dataset/3LR` (`3LR` = latest release) | The taxonomy: names, ranks, children, lineage, species counts, extinct flag | CORS open. `GET /tree` (roots), `/tree/{id}/children?offset&limit`, `/tree/{id}` (lineage, self first), `/taxon/{id}`, `/taxon/{id}/info` (vernacular names, distributions), `/nameusage/search?q=`. Tree entries mark extinct taxa with a leading `†` in `labelHtml`; `/taxon/{id}` has `extinct: true`. |
| Wikipedia REST (`/api/rest_v1/page/summary/{title}`) | Picture, summary | CORS open. Articles on a namesake are turned down (`enrich.ts`). |
| iNaturalist (`https://api.inaturalist.org/v1/taxa?q=`) | Photo with licence, common name, IUCN conservation status | CORS open. A namesake of another level or kingdom is skipped. |

`src/data/col.ts` is the only module that knows the Catalogue of Life's URLs. Every answer is cached for the session (`cached`).

## Modules

```
src/main.ts            builds the page frame, model and view, then installs every feature
src/types.ts           Taxon, TreeNode, TaxonSource, App, Feature
src/bus.ts             typed events: hover, select, rendered, theme, reset
src/data/col.ts        Catalogue of Life client (TaxonSource)
src/data/snapshot.ts   withSnapshot(source): answers the upper tree from public/snapshot.json, the rest live
src/data/enrich.ts     enrich(taxon) → picture, common name, summary, conservation status
src/tree/model.ts      TreeModel: loaded taxa, open branches, paging, revealLineage
src/tree/view.ts       TreeView: D3 layout and drawing, zoom, centerOn, fit, addLayer
src/features/*.ts      one file per feature, each exporting install(app)
src/themes/<id>.css    one file per skin
src/styles/base.css    structure and the design tokens
```

## Adding a feature

Create `src/features/<name>.ts` exporting `install(app: App)`. `main.ts` finds it with `import.meta.glob`; **do not edit `main.ts` to register it**. Import the feature's own stylesheet (`src/features/<name>.css`) from the feature file. Tests go beside the source as `<name>.test.ts`.

The `App` handle (see `src/types.ts`):

- `app.model`: `get(id)`, `expand(node)`, `collapse(node)`, `loadMore(node)`, `revealLineage(lineage)`, `pathTo(node)`, `remaining(node)`, `isLeaf(node)`, `root`.
- `app.view`: `render(source?)` after any model change, `centerOn(node, {scale?, duration?})`, `fit()`, `zoomBy(f)`, `positionOf(node)` (layout coordinates), `elementOf(node)` (its `<g>`), `transform` (current zoom), `addLayer(name, 'below' | 'above')` for a feature's own SVG drawing in layout coordinates.
- `app.bus`: `on(event, handler)` / `emit(event, payload)`. To add an event, add it to `Events` in `src/bus.ts`.
- `app.ui.toolbar` (insert controls before its `.spacer`), `app.ui.side` (panels), `app.ui.overlay` (floating elements over the tree), `app.ui.svg`.
- `app.select(node)` and `app.focusTaxon(id)` (loads the lineage, opens the tree down to the taxon, centres and selects it).
- `app.source`: the `TaxonSource`; `createColSource()` also exposes its cached `fetchJson` for other Catalogue of Life endpoints.

Drawn nodes are `g.node[data-id="<taxon id>"]` with classes `rank-<rank>`, `extinct`, `leaf`, `open`, `loading`, `binomial`, `selected`, `more`; each holds `circle.halo`, `circle.dot` and `text > tspan.name + tspan.count`. Links are `path.link[data-target="<taxon id>"]`, with `extinct`. Features may add their own classes and `data-*` attributes to these elements on the `rendered` event (the view resets `class` on each render, so reapply then).

## Phone layout

`src/features/phone.ts` handles screens up to 760 px wide: `#app[data-view='tree' | 'card']` shows either the stage or the side column full-screen, switched by `.view-tabs` at the foot, and the toolbar shows only the brand, the search and a Menu button (`.toolbar.menu-open` unfolds the rest). A feature needs nothing special: its toolbar controls fold into the menu and its side panels appear on the card tab.

## Skins

The look a visitor picks is remembered in the `look` cookie for a year (`chooseTheme` in `src/themes/index.ts`); without it they get steampunk.

A skin is `src/themes/<id>.css`: the design tokens under `:root[data-theme='<id>']`, plus any rules of its own scoped the same way. The tokens are listed at the top of `src/styles/base.css`. Colours and fonts anywhere else in the app come only from tokens, so every feature works in every skin. A skin never changes layout metrics the view depends on (row height, column width). Decoration that needs markup (SVG filters, textures) goes in CSS (`background-image`, data URIs) or in `src/themes/<id>.ts`, a feature-style module the skin's task may add under `src/features/skin-<id>.ts`.

## Checking the tree's accuracy

`npm run audit` (`scripts/audit.mjs`, pure helpers in `scripts/audit-lib.mjs`, tested in `src/audit-lib.test.ts`) compares what the site draws with the live Catalogue of Life. It exits non-zero if a check fails, so it can gate a deploy; it also writes `audit-report.json` (git-ignored). Options: `--full` (every snapshot branch, not about 60), `--sample N`, `--random N` (random species, default 10), `--seed N` (every random choice, so a run can be repeated). It makes at most 4 requests at once, names visualtreeoflife.org in its User-Agent and retries with backoff.

1. **Snapshot freshness**: `release` in `public/snapshot.json` against `key` of `/dataset/3LR`. If they differ, run `npm run snapshot`.
2. **Snapshot content**: for the roots, every kingdom and a seeded sample of the other branches, the stored children against the live `/tree/{id}/children`: added, removed and changed taxa (id, name, rank, extinct flag, child and species counts).
3. **Path assembly**: for the organisms in `scripts/audit-taxa.json` plus random species reached by walking down random children, the path is built as the site does it (`TreeModel.revealLineage` and `revealPath` over `withSnapshot(createColSource())`) and compared, id by id and in order, with `/taxon/{id}/classification`. Each node's parent in our tree must also equal `parentId` from `/taxon/{id}`.
4. **Second opinion** (never a failure): where the GBIF backbone puts the curated organisms differently from kingdom to genus. Those are differences between authorities, or a name resolved to a homonym; they are not errors in the tree.

The audit loads the site's own TypeScript (`model.ts`, `snapshot.ts`, `col.ts`) through Vite's module loader, because `model.ts` has a constructor parameter property that `node --experimental-strip-types` cannot read and Node 26 has no transform flag.

What it proves: the snapshot is the release the Catalogue now serves, it matches the live children on the branches it sampled, and on the paths it tried our assembly (paging, de-duplication, snapshot slicing) agrees with a second endpoint of the same API. What it does not prove: that the Catalogue of Life is right (its classification is one of several, and GBIF, for one, differs), that branches outside the sample are unchanged (use `--full`), or that the drawing is correct; both reads come from the same service, so an error the Catalogue makes in both is invisible. It also tests curated organisms the Catalogue actually holds: it has few fossils, so the extinct ones are recent extinctions.

The audit can be run before each deploy or on a schedule; that choice, and any workflow for it, is left to the maintainer.

## Rules for contributors (human or agent)

- No new runtime dependencies without need; `d3` is installed. Do not change `package.json` or `package-lock.json` unless the task says so.
- Every feature has unit tests (vitest, jsdom) for its logic. Network calls are injected or mocked; tests never hit the live APIs.
- `npm run typecheck`, `npm test` and `npx vite build` must pass.
- Keep it fast: fetch lazily, cache, never block the first paint on a secondary source.
- Accessible: keyboard reachable, visible focus, `prefers-reduced-motion` respected, text contrast at least 4.5:1 in every skin.
