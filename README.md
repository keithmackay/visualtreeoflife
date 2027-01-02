# Tree of Life

Explore how living things are related. The tree is the scientific taxonomy of the [Catalogue of Life](https://www.catalogueoflife.org), read live from its public API and drawn with D3.


## Why this exists

My daughter is interested in biology. She turned me onto the [Catalogue of Life](https://www.catalogueoflife.org) and casually said she wished there was a full tree to look at. So Claude and I built this that night.

## What it does

- Click a branch to open or close it; the view centres on it. Shift-click keeps the branches beside it open.
- Drag to pan, scroll or pinch to zoom, **Fit** to see everything that is open, **Reset** to close every branch and start again.
- Hover or select a taxon to see its picture, description and line of descent.
- Search by scientific or common name. Picking a result closes the tree and opens it to that one; **Enter** (or "Show all") closes the tree and opens a path to every match at once.
- Extinct taxa (†) are drawn dashed and muted.
- Pick a look: steampunk (the default), explorer's notebook, modern science or '50s future. Your choice is remembered in a cookie.
- On a phone the tree and the taxon's card each take the whole screen, switched by two tabs at the foot; the other controls fold behind **Menu**.
- The address bar holds the selected taxon (`#t=<id>`), so a link opens the tree at that point.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
```

```sh
npm run typecheck && npm test   # checks
npm run build                   # static site in dist/
```

## Snapshot and deploy

The upper levels of the tree (down to the orders) ship with the site as `public/snapshot.json`, so the first screens load without calling the Catalogue of Life; deeper branches are read live. Refresh it when the Catalogue of Life publishes a release:

```sh
npm run snapshot   # rewrites public/snapshot.json (about 900 requests, a minute or two)
npm run deploy     # builds and publishes to Cloudflare by hand (visualtreeoflife.org)
```

A push to `main` publishes by itself once its tests pass; see [docs/DEPLOY.md](docs/DEPLOY.md).

`www.visualtreeoflife.org` redirects to the bare domain through a redirect rule in the Cloudflare dashboard, not through this repository.

## How it is built

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Data: Catalogue of Life (taxonomy, CC BY 4.0), Wikipedia (summaries and pictures), iNaturalist (photos and conservation status).

The taxonomy (names, ranks, relationships, species counts, extinct flags) is derived from the Catalogue of Life (https://www.catalogueoflife.org); pictures, descriptions and conservation statuses come from Wikipedia and iNaturalist. Any errors are [mine](https://www.keithjmackay.com). [Share issues here](https://github.com/keithmackay/visualtreeoflife/issues).
