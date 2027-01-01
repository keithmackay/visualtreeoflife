# Tree of Life

An explorable tree of life on the Catalogue of Life taxonomy. Vite + TypeScript + D3, no framework, no server.

Read `docs/ARCHITECTURE.md` before changing anything: it describes the modules, the `App` handle features receive, the DOM the tree draws, and the rules for skins.

- Run: `npm run dev`. Check: `npm run typecheck && npm test && npx vite build`.
- A feature is one file in `src/features/` exporting `install(app)`; it is picked up automatically. Do not edit `src/main.ts` to register features.
- A skin is one file in `src/themes/`. Colours and fonts come only from the design tokens in `src/styles/base.css`.
- Do not change `package.json`, `package-lock.json` or `.github/` unless the task says so.
- Write the test first. Tests sit beside the source (`foo.test.ts`) and never call the live APIs.
