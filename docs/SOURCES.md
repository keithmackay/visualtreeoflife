# Sources and credits

This is the same list the site shows in its **Sources** dialog. `src/features/about/sources.ts` holds the facts for both, and `src/features/about.ts` reads the release at run time.

Licences stated here come from the project brief, not yet from the live pages. Each one is listed under [To confirm](#to-confirm) at the end.

## The classification

- **Catalogue of Life**, <https://www.catalogueoflife.org>. Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  - The release in use is read at run time from dataset `3LR` at <https://api.checklistbank.org/dataset/3LR>: its title, alias, key, version, issued date, DOI and description. The dialog shows them, with the DOI as a link.
  - The coverage sentences and any sentences about fossil groups are quoted from the dataset's description. The dialog makes no coverage claim of its own beyond that.
  - The top of the tree ships as `public/snapshot.json`, which records the release it was taken from (`release`) and the date (`taken`). When that release differs from the release in use, the dialog says so.
  - The tree is a classification by rank.
- **Citation.** The dialog builds a citation from the dataset's metadata (title, alias, key, version, issued date, DOI). The official wording is at <https://www.catalogueoflife.org/about/colusage>, which the dialog links to.

## Descriptions

- **Wikipedia**, summaries via the REST API. Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each card links to its article.

## Pictures and conservation status

- **iNaturalist**, <https://www.inaturalist.org>. Photos carry their own Creative Commons licence, credited on each picture. Terms: <https://www.inaturalist.org/pages/terms>.
- **Wikimedia Commons**, <https://commons.wikimedia.org>. Each file carries its own licence.
- **IUCN Red List** statuses, as relayed by iNaturalist. The authoritative status is at <https://www.iucnredlist.org>.

## Web fonts

Loaded by the skins in `src/themes/*.css`. Licence: SIL Open Font License, the brief's stated licence for Google Fonts families (see [To confirm](#to-confirm)).

| Family | Page | Licence |
| --- | --- | --- |
| Cinzel | <https://fonts.google.com/specimen/Cinzel> | SIL Open Font License |
| Alegreya | <https://fonts.google.com/specimen/Alegreya> | SIL Open Font License |
| Atomic Age | <https://fonts.google.com/specimen/Atomic+Age> | SIL Open Font License |
| Jost | <https://fonts.google.com/specimen/Jost> | SIL Open Font License |
| IBM Plex Mono | <https://fonts.google.com/specimen/IBM+Plex+Mono> | SIL Open Font License |
| Instrument Sans | <https://fonts.google.com/specimen/Instrument+Sans> | SIL Open Font License |
| Caveat | <https://fonts.google.com/specimen/Caveat> | SIL Open Font License |
| EB Garamond | <https://fonts.google.com/specimen/EB+Garamond> | SIL Open Font License |
| IM Fell English | <https://fonts.google.com/specimen/IM+Fell+English> | SIL Open Font License |
| IM Fell English SC | <https://fonts.google.com/specimen/IM+Fell+English+SC> | SIL Open Font License |

## Libraries

- **D3**, <https://d3js.org>. Licence: [ISC](https://github.com/d3/d3/blob/main/LICENSE), as read on d3js.org.
- **Vite**, <https://vite.dev>. Licence: MIT, see [its repository](https://github.com/vitejs/vite/blob/main/LICENSE).
- **TypeScript**, <https://www.typescriptlang.org>. Licence: Apache-2.0, see [its repository](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt).

Made with [Claude Code](https://claude.com/claude-code).

## Data services and their terms

| Service | Used for | Endpoint(s) | Terms of use |
| --- | --- | --- | --- |
| ChecklistBank API | The taxonomy (dataset `3LR`) | `https://api.checklistbank.org` | <https://www.checklistbank.org> |
| Wikipedia REST API | Summaries and pictures | `https://en.wikipedia.org/api/rest_v1` | <https://foundation.wikimedia.org/wiki/Terms_of_Use> |
| Wikimedia Commons API | Licence and attribution for pictures | `https://commons.wikimedia.org/w/api.php` | <https://foundation.wikimedia.org/wiki/Terms_of_Use> |
| iNaturalist API | Photos, common names, conservation statuses | `https://api.inaturalist.org/v1` | <https://www.inaturalist.org/pages/terms> |

iNaturalist's API documentation, with its request-rate guidance, is at <https://api.inaturalist.org/v1/docs/>. The site queues its iNaturalist requests about a second apart (`src/data/enrich.ts`). Whether that matches iNaturalist's stated guidance is on the [To confirm](#to-confirm) list. Every answer is cached for the session.

## Code and data licences

The code is under the [MIT licence](../LICENSE), copyright Keith Mackay. **The MIT licence covers the code only.** The data and pictures keep their own licences, listed above: the Catalogue of Life data under CC BY 4.0, Wikipedia text under CC BY-SA 4.0, and each picture under its own licence.

Author: Keith Mackay, <https://www.keithjmackay.com>. Errors and omissions: <https://github.com/keithmackay/visualtreeoflife/issues>. Citation for the site: [`CITATION.cff`](../CITATION.cff).

## To confirm

These licences and facts come from the project brief, or from a known default, and have not been read from their live pages. The web fetches needed to read them were refused during development. Each one needs checking against its page.

- **Catalogue of Life licence**, CC BY 4.0, as the brief states it. Confirm on the Catalogue of Life's own pages and in the `3LR` dataset record.
- **Official citation wording** at <https://www.catalogueoflife.org/about/colusage>. The dialog's citation is built from dataset metadata, not copied from that page.
- **Coverage.** The dialog quotes the coverage sentences from the `3LR` description as the API gives them. No coverage figure is stated from memory.
- **Fossil groups.** The dialog quotes a sentence about fossil groups only if the description contains one. Confirm what the description says.
- **Dataset fields.** Confirm `3LR` returns `title`, `alias`, `key`, `version`, `issued`, `doi` and `description`. The dialog copes with any field missing.
- **Font licences.** Each of the ten families above is listed as SIL Open Font License, the brief's stated licence for Google Fonts families. Confirm each family on its Google Fonts page; a family may say otherwise.
- **Vite (MIT) and TypeScript (Apache-2.0)** licence names. Both are stated from the libraries' well-known licences; confirm them in their repositories.
- **Wikipedia licence**, CC BY-SA 4.0, as the brief states it. Confirm on Wikipedia's licensing page, and confirm the attribution wording for the REST API content.
- **iNaturalist terms and rate guidance**, at <https://www.inaturalist.org/pages/terms> and <https://api.inaturalist.org/v1/docs/>. The one-request-a-second rate is what the code does. Whether it matches iNaturalist's stated guidance is unconfirmed.
- **Wikimedia Terms of Use and Commons licensing links**, <https://foundation.wikimedia.org/wiki/Terms_of_Use> and <https://commons.wikimedia.org/wiki/Commons:Licensing>. Confirm both pages say what the list says they do.
- **IUCN Red List terms** at <https://www.iucnredlist.org/terms/terms-of-use>. Confirm the page and its attribution statement.
- **ChecklistBank terms.** The link is to the ChecklistBank home page; confirm there is a terms-of-use page to link instead.
