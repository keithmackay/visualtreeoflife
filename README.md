# Tree of Life

Explore how living things are related. The tree is the scientific classification of the [Catalogue of Life](https://www.catalogueoflife.org), drawn with D3 in your browser: the upper levels come from a snapshot shipped with the site, and deeper branches are read live from the Catalogue's public API. The site is live at [visualtreeoflife.org](https://visualtreeoflife.org).

## Contents

- [Why this exists](#why-this-exists)
- [What it does](#what-it-does)
- [Getting started](#getting-started)
- [Development](#development)
- [Snapshot and deploy](#snapshot-and-deploy)
- [Checking the tree's accuracy](#checking-the-trees-accuracy)
- [How it is built](#how-it-is-built)
- [Contributing](#contributing)
- [License](#license)

## Why this exists

My daughter is interested in biology. She turned me onto the [Catalogue of Life](https://www.catalogueoflife.org) and casually said she wished there was a full tree to look at. So Claude and I built this that night.

## What it does

- Click a branch to open or close it; the view centres on it. Shift-click keeps the branches beside it open.
- Drag to pan, scroll or pinch to zoom, **Fit** to see everything that is open, **Reset** to close every branch and start again.
- Hover or select a taxon to see its picture, description, conservation status and line of descent. Breadcrumbs above the tree show the lineage of the selected taxon.
- Search by scientific or common name. Picking a result closes the tree and opens it to that one; **Enter** (or "Show all") closes the tree and opens a path to every match at once.
- Extinct taxa (†) are drawn with dashed, muted links and an Extinct badge. Conservation statuses are marked on the tree with a ring whose pattern, not only its colour, carries the status.
- A minimap shows where the open tree sits and where the current view is.
- Group make-up: the side section for a selected taxon shows which of its children hold the most species, living and lost, and its rank ladder.
- Guided tours and **Surprise me** walk through short stories about how life is related, stop by stop.
- **How are they related?** takes two taxa and animates the route from one up to their deepest shared group and down to the other.
- Pick a look: steampunk (the default), explorer's notebook, modern science or '50s future. Your choice is remembered in a cookie.
- On a phone the tree and the taxon's card each take the whole screen, switched by two tabs at the foot; the other controls fold behind **Menu**.
- The address bar holds the selected taxon (`#t=<id>`), so a link opens the tree at that point.
- **Sources** (in the toolbar, and from the note at the foot of the side column) lists where everything on the site comes from, the Catalogue of Life release in use, and how to cite it.

### Keyboard

Press **?** in the app to see these as well.

| Key | Action |
| --- | --- |
| Right | Open the branch, or move to its first child |
| Left | Close the branch, or move to its parent |
| Up / Down | Previous / next sibling |
| Home / End | First / last sibling |
| Enter | Toggle the branch |
| + / - | Zoom in / out |
| 0 | Fit the tree |

Shift-click in the tree keeps sibling branches open.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 22, the version the CI and deploy workflows use
- npm, which comes with Node.js
- An internet connection: the site reads the Catalogue of Life, Wikipedia and iNaturalist when it runs

### Installation

```sh
git clone git@github.com:keithmackay/visualtreeoflife.git
cd visualtreeoflife
npm install
npm run dev        # http://localhost:5173
```

The package is private and is not published to npm; run it from a clone.

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server at http://localhost:5173 |
| `npm run typecheck` | Type-checks the project with `tsc --noEmit` |
| `npm test` | Runs the unit tests once with Vitest (jsdom); tests never call the live APIs |
| `npm run build` | Type-checks, then builds the static site into `dist/` |
| `npm run preview` | Serves the built `dist/` locally |
| `npm run snapshot` | Rewrites `public/snapshot.json` from the live Catalogue of Life |
| `npm run audit` | Checks the tree against the live Catalogue of Life (see below) |
| `npm run deploy` | Builds, then publishes `dist/` to Cloudflare with Wrangler, skipping the tests |

Before a change is pushed, the checks are:

```sh
npm run typecheck && npm test && npx vite build
```

Features live in `src/features/`, one file each, and are picked up automatically. Colours and fonts come only from the design tokens in `src/styles/base.css`. The rules for contributors are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#rules-for-contributors-human-or-agent).

## Snapshot and deploy

The upper levels of the tree (down to the orders) ship with the site as `public/snapshot.json`, so the first screens load without calling the Catalogue of Life; deeper branches are read live. Refresh the snapshot when the Catalogue of Life publishes a release:

```sh
npm run snapshot
```

The snapshot records the release it was taken from. `npm run audit` reports when that differs from the release the Catalogue now serves.

Deploys are automatic: a push to `main` runs the checks, and only if they pass does `.github/workflows/deploy.yml` publish the tested build to Cloudflare. Pull requests run the checks only. Setup, the Cloudflare token and how to undo a deploy are in [docs/DEPLOY.md](docs/DEPLOY.md).

`www.visualtreeoflife.org` redirects to the bare domain through a redirect rule in the Cloudflare dashboard, not through this repository.

## Checking the tree's accuracy

`npm run audit` compares what the site draws with the live Catalogue of Life. It checks that the snapshot is the current release, that the stored children of the sampled branches match the live API, and that the paths the site builds for sample species agree with a second endpoint of the same API. It exits non-zero if a check fails, so it can gate a deploy, and writes `audit-report.json` (git-ignored).

Options: `--full` checks every snapshot branch, `--sample N` and `--random N` set how many branches and random species to check (default 10 random species), and `--seed N` makes a run repeatable. It makes at most four requests at once.

It cannot show that the Catalogue of Life itself is right, or that branches outside the sample are unchanged (use `--full` for those). Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## How it is built

A static single-page app: Vite, TypeScript and D3 (SVG), with no UI framework and no server. Everything runs in the browser. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes the modules, the handle that features receive, and the rules for skins. Sources, licences and terms are in [docs/SOURCES.md](docs/SOURCES.md) and in the site's Sources dialog.

The taxonomy (names, ranks, relationships, species counts, extinct flags) is derived from the Catalogue of Life (https://www.catalogueoflife.org); pictures, descriptions and conservation statuses come from Wikipedia and iNaturalist. Any errors are [mine](https://www.keithjmackay.com). [Share issues here](https://github.com/keithmackay/visualtreeoflife/issues).

## Contributing

Issues and pull requests are welcome. Fork the repository, make a branch, and open a pull request. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first, and write the test before the change: each feature has unit tests beside its source, and none of them call the live APIs.

## License

The code is under the [MIT License](LICENSE), © 2027 Keith Mackay. The data and pictures keep their own licences, listed in [docs/SOURCES.md](docs/SOURCES.md).
