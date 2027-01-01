# Tree of Life

Explore how living things are related. The tree is the scientific taxonomy of the [Catalogue of Life](https://www.catalogueoflife.org), read live from its public API and drawn with D3.


## Why this exists

My daughter is interested in biology. She turned me onto the [Catalogue of Life](https://www.catalogueoflife.org) and casually said she wished there was a full tree to look at. So Claude and I built this that night.

## What it does

- Click a branch to open or close it; the view centres on it. Shift-click keeps the branches beside it open.
- Drag to pan, scroll or pinch to zoom, **Fit** to see everything that is open.
- Hover or select a taxon to see its picture, description and line of descent.
- Extinct taxa (†) are drawn dashed and muted.
- Pick a look: explorer's notebook, steampunk, modern science or '50s future.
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
npm run deploy     # builds and publishes to Cloudflare (visualtreeoflife.org)
```

`www.visualtreeoflife.org` redirects to the bare domain through a one-line Worker in `redirect-www/` (`npm run deploy:www`, only needed if that file changes).

## How it is built

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Data: Catalogue of Life (taxonomy, CC BY 4.0), Wikipedia (summaries and pictures), iNaturalist (photos and conservation status).

The taxonomy (names, ranks, relationships, species counts, extinct flags) is derived from the Catalogue of Life (https://www.catalogueoflife.org); pictures, descriptions and conservation statuses come from Wikipedia and iNaturalist. Any errors are [mine](https://www.keithjmackay.com). [Share issues here](https://github.com/keithmackay/visualtreeoflife/issues).
