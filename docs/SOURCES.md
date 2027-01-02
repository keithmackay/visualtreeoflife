# Sources and credits

This is the same list the site shows in its **Sources** dialog (`src/features/about/sources.ts` holds the facts for both).

## The classification

- **Catalogue of Life**, <https://www.catalogueoflife.org>. Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  - The release in use is read at run time from the dataset `3LR` at <https://api.checklistbank.org/dataset/3LR>: its title, version, issued date, DOI and description. The dialog shows them, quotes the coverage sentences from the description, and gives the DOI link.
  - The top of the tree ships as `public/snapshot.json`, which records the release it was taken from and the date. The dialog says so plainly when that release differs from the one in use.
  - It is a classification by rank, not a complete list. Fossil groups are only partly covered.
- Citation: the dialog builds a citation from the dataset metadata (title, version, issued date, DOI). The official wording is at <https://www.catalogueoflife.org/about/colusage>, which the dialog links to.

## Descriptions

- **Wikipedia**, summaries via the REST API. Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each card links to its article.

## Pictures and conservation status

- **iNaturalist**, <https://www.inaturalist.org>. Photos carry their own Creative Commons licence, credited on each picture. Terms: <https://www.inaturalist.org/pages/terms>.
- **Wikimedia Commons**, <https://commons.wikimedia.org>. Each file carries its own licence.
- **IUCN Red List** statuses, as relayed by iNaturalist. The authoritative status is at <https://www.iucnredlist.org>.

## Web fonts

Loaded by the skins in `src/themes/*.css`. Each family's licence is on its Google Fonts page.

| Family | Page |
| --- | --- |
| Cinzel | <https://fonts.google.com/specimen/Cinzel> |
| Alegreya | <https://fonts.google.com/specimen/Alegreya> |
| Atomic Age | <https://fonts.google.com/specimen/Atomic+Age> |
| Jost | <https://fonts.google.com/specimen/Jost> |
| IBM Plex Mono | <https://fonts.google.com/specimen/IBM+Plex+Mono> |
| Instrument Sans | <https://fonts.google.com/specimen/Instrument+Sans> |
| Caveat | <https://fonts.google.com/specimen/Caveat> |
| EB Garamond | <https://fonts.google.com/specimen/EB+Garamond> |
| IM Fell English | <https://fonts.google.com/specimen/IM+Fell+English> |
| IM Fell English SC | <https://fonts.google.com/specimen/IM+Fell+English+SC> |

## Libraries

- **D3**, <https://d3js.org>. Licence: [ISC](https://github.com/d3/d3/blob/main/LICENSE).
- **Vite**, <https://vite.dev>. Licence: see [its repository](https://github.com/vitejs/vite/blob/main/LICENSE).
- **TypeScript**, <https://www.typescriptlang.org>. Licence: see [its repository](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt).

Made with [Claude Code](https://claude.com/claude-code).

## Data services and their terms

| Service | Used for | Endpoint(s) | Terms of use |
| --- | --- | --- | --- |
| ChecklistBank API | The taxonomy (dataset `3LR`) | `https://api.checklistbank.org` | <https://www.checklistbank.org> |
| Wikipedia REST API | Summaries and pictures | `https://en.wikipedia.org/api/rest_v1` | <https://foundation.wikimedia.org/wiki/Terms_of_Use> |
| Wikimedia Commons API | Licence and attribution for pictures | `https://commons.wikimedia.org/w/api.php` | <https://foundation.wikimedia.org/wiki/Terms_of_Use> |
| iNaturalist API | Photos, common names, conservation statuses | `https://api.inaturalist.org/v1` | <https://www.inaturalist.org/pages/terms> |

iNaturalist's API documentation, with its request-rate guidance, is at <https://api.inaturalist.org/v1/docs/>. The site queues its iNaturalist requests about a second apart (`src/data/enrich.ts`). Every answer is cached for the session.

## Code and data licences

The code is under the [MIT licence](../LICENSE), copyright Keith Mackay. **The MIT licence covers the code only.** The data and pictures keep their own licences, listed above: the Catalogue of Life data under CC BY 4.0, Wikipedia text under CC BY-SA 4.0, and each picture under its own licence.

Author: Keith Mackay, <https://www.keithjmackay.com>. Errors and omissions: <https://github.com/keithmackay/visualtreeoflife/issues>. Citation for the site: [`CITATION.cff`](../CITATION.cff).

## To confirm

These were not checked against the live pages, because web access was not granted while this was written. Each needs reading from its page before it is asserted here or in the dialog.

- **Catalogue of Life licence.** CC BY 4.0 is taken from the project brief; confirm on the Catalogue of Life's own pages and in the `3LR` dataset's licence field.
- **Official citation wording** at <https://www.catalogueoflife.org/about/colusage>. The dialog's citation is built from dataset metadata, not copied from that page.
- **Coverage figure.** The dialog quotes the coverage sentences from the `3LR` description at run time. Confirm the description says what the code expects (it is shown as the API gives it).
- **Dataset fields.** Confirm `3LR` returns `title`, `version`, `issued`, `doi` and `description`. The dialog copes with any of them missing.
- **Font licences.** Each family's licence is on its Google Fonts page, and the dialog links there rather than naming one. The Open Font License is expected for these families; it is not confirmed.
- **Vite and TypeScript licences.** Both are linked to their repositories' licence files; the licence names are not recorded here.
- **iNaturalist terms and rate guidance**, at <https://www.inaturalist.org/pages/terms> and <https://api.inaturalist.org/v1/docs/>. The one-request-a-second rate is what the code does; whether that matches iNaturalist's stated guidance is unconfirmed.
- **Wikipedia attribution wording** for CC BY-SA content, and the Wikimedia Terms of Use link.
- **Wikimedia Commons licensing page** (`https://commons.wikimedia.org/wiki/Commons:Licensing`), linked from the pictures list; confirm it is the right page.
- **IUCN Red List terms** (`https://www.iucnredlist.org/terms/terms-of-use`), linked from the pictures list.
- **ChecklistBank terms.** The link is to the ChecklistBank home page; confirm there is a terms-of-use page to link instead.
