# Sources and credits

This is the same list the site shows in its **Sources** dialog. `src/features/about/sources.ts` holds the facts for both, and `src/features/about.ts` reads the release and licence at run time.

A licence is written here only where it has been read from its source. Where it has not, the entry says so, and the item is listed under [To confirm](#to-confirm) at the end.

## The classification

- **Catalogue of Life**, <https://www.catalogueoflife.org>.
  - Licence: not recorded here. The dialog shows the licence the dataset record states, and otherwise links to the [usage page](https://www.catalogueoflife.org/about/colusage). See [To confirm](#to-confirm).
  - The release in use is read at run time from dataset `3LR` at <https://api.checklistbank.org/dataset/3LR>: its title, alias, key, version, issued date, DOI and description. The dialog shows them, with the DOI as a link.
  - The coverage sentences and any sentences about fossil groups are quoted from the dataset's description. The dialog makes no coverage claim of its own beyond that.
  - The top of the tree ships as `public/snapshot.json`, which records the release it was taken from (`release`) and the date (`taken`). When that release differs from the release in use, the dialog says so.
  - The tree is a classification by rank.
- **Citation.** The dialog builds a citation from the dataset's metadata (title, alias, key, version, issued date, DOI). The official wording is at <https://www.catalogueoflife.org/about/colusage>, which the dialog links to.

## Descriptions

- **Wikipedia**, summaries via the REST API. Each card links to its article. Licence: CC BY-SA 4.0, as stated in the [To confirm](#to-confirm) list.

## Pictures and conservation status

- **iNaturalist**, <https://www.inaturalist.org>. Photos carry their own Creative Commons licence, credited on each picture. Terms: <https://www.inaturalist.org/pages/terms>.
- **Wikimedia Commons**, <https://commons.wikimedia.org>. Each file carries its own licence.
- **IUCN Red List** statuses, as relayed by iNaturalist. The authoritative status is at <https://www.iucnredlist.org>.

## Web fonts

Loaded by the skins in `src/themes/*.css`. Each family's licence is to be confirmed on its Google Fonts page. No licence is stated for any family until it has been checked.

| Family | Page | Licence |
| --- | --- | --- |
| Cinzel | <https://fonts.google.com/specimen/Cinzel> | to confirm |
| Alegreya | <https://fonts.google.com/specimen/Alegreya> | to confirm |
| Atomic Age | <https://fonts.google.com/specimen/Atomic+Age> | to confirm |
| Jost | <https://fonts.google.com/specimen/Jost> | to confirm |
| IBM Plex Mono | <https://fonts.google.com/specimen/IBM+Plex+Mono> | to confirm |
| Instrument Sans | <https://fonts.google.com/specimen/Instrument+Sans> | to confirm |
| Caveat | <https://fonts.google.com/specimen/Caveat> | to confirm |
| EB Garamond | <https://fonts.google.com/specimen/EB+Garamond> | to confirm |
| IM Fell English | <https://fonts.google.com/specimen/IM+Fell+English> | to confirm |
| IM Fell English SC | <https://fonts.google.com/specimen/IM+Fell+English+SC> | to confirm |

## Libraries

- **D3**, <https://d3js.org>. Licence: [ISC](https://github.com/d3/d3/blob/main/LICENSE), as read on d3js.org.
- **Vite**, <https://vite.dev>. Licence: see [its repository](https://github.com/vitejs/vite/blob/main/LICENSE). The licence name is not recorded here.
- **TypeScript**, <https://www.typescriptlang.org>. Licence: see [its repository](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt). The licence name is not recorded here.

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

The code is under the [MIT licence](../LICENSE), copyright Keith Mackay. **The MIT licence covers the code only.** The data and pictures keep their own licences, listed above: the Catalogue of Life data under the licence its dataset record states, Wikipedia text under its own licence, and each picture under its own licence.

Author: Keith Mackay, <https://www.keithjmackay.com>. Errors and omissions: <https://github.com/keithmackay/visualtreeoflife/issues>. Citation for the site: [`CITATION.cff`](../CITATION.cff).

## To confirm

These were not confirmed against their live pages. The web fetches needed to read them were refused during development, so none of them is asserted in the dialog or above. Each needs reading from its page before it is stated.

- **Catalogue of Life licence.** Not stated anywhere on the site. The dialog reads the licence from the `3LR` record if it has one, and otherwise links the usage page. Confirm the licence on the usage page and check whether the record carries a licence field.
- **Official citation wording** at <https://www.catalogueoflife.org/about/colusage>. The dialog's citation is built from dataset metadata, not copied from that page.
- **Coverage.** The dialog quotes the coverage sentences from the `3LR` description as the API gives them. No coverage figure is stated from memory.
- **Fossil groups.** The dialog quotes a sentence about fossil groups only if the description contains one. Confirm what the description says.
- **Dataset fields.** Confirm `3LR` returns `title`, `alias`, `key`, `version`, `issued`, `doi`, `description` and, if present, `license`. The dialog copes with any field missing.
- **Font licences.** The licence of each of the ten Google Fonts families above is unconfirmed. The dialog states none.
- **Wikipedia licence.** CC BY-SA 4.0 is taken from the project brief; confirm it on Wikipedia's licensing page, and confirm the attribution wording for the REST API content.
- **Vite and TypeScript licence names.** Both are linked to their repositories' licence files; the names are not recorded.
- **iNaturalist terms and rate guidance**, at <https://www.inaturalist.org/pages/terms> and <https://api.inaturalist.org/v1/docs/>. The one-request-a-second rate is what the code does. Whether it matches iNaturalist's stated guidance is unconfirmed.
- **Wikimedia Terms of Use and Commons licensing links**, <https://foundation.wikimedia.org/wiki/Terms_of_Use> and <https://commons.wikimedia.org/wiki/Commons:Licensing>. Confirm both pages say what the list says they do.
- **IUCN Red List terms** at <https://www.iucnredlist.org/terms/terms-of-use>. Confirm the page and its attribution statement.
- **ChecklistBank terms.** The link is to the ChecklistBank home page; confirm there is a terms-of-use page to link instead.
