# The Astro fixture

An Astro site with the React integration that `pnpm gate:astro` (`scripts/gate-astro.mjs`) builds
from the published builds of the engine, the rules, the React foundation and the React vocabulary.
It is not a workspace package and it is never installed in place: the gate copies it to
`dist/app`, installs the theme with `polymorph add theme:plain`, installs Astro, its React
integration and the theme's font packages from the npm registry with `npm ci --ignore-scripts`
from the lockfile in `npm/`, assembles the rest of `node_modules` from the packages' `dist`
directories and this repository's React, and builds and serves it there. [docs/verification.md](../../docs/verification.md) says what the gate checks.

| File | What it is for |
| --- | --- |
| `astro.config.mjs` | The React integration, and the server build bundling the `@polymorph` packages, so a member only the server renders brings its stylesheet. |
| `src/layouts/Layout.astro` | The document: the pairing's attributes on `<html>`, the pre-paint script first in `<head>`, and the theme module imported. |
| `src/components/Landing.tsx` | Members the page renders with no client directive: a Hero with its actions, a Card, and an Accordion with `keepMounted`. They are the server's HTML and load no script. |
| `src/components/Counter.tsx` | The island the page renders with `client:load`: a Button that counts, which must hydrate the server's HTML without moving. |
| `src/pages/index.astro` | The page, which holds both. |
| `npm/package.json`, `npm/package-lock.json` | What the site installs from the npm registry, at the versions `package.json` pins, and every version they resolve to. When a pin changes, run `npm install --package-lock-only --ignore-scripts` in `npm/`. |
