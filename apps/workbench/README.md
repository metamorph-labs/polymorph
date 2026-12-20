# @polymorph/workbench

The development app, a React app. It composes screens and shows the vocabulary across whole
products under any pairing, in its React rendering `@polymorph/react-ui`. The vocabulary is the
closed set of components, and each one is a _member_. A pairing is a system plus a palette. The
app also hosts Relay, the demo product.

Studio, where a designer makes a product's own system, and every member's gallery are pages of
the docs site (`apps/docs`, `pnpm dev:docs`), at `/studio` and `/components`.

## Running it

From the repository root:

```sh
pnpm dev          # this app
pnpm dev:docs     # the docs site, apps/docs, if you want both
```

`predev` first runs the registry generator (`packages/registry/bin/registry.js`, which
`pnpm registry` also runs). It regenerates `registry/registry.json` and `src/fonts.gen.ts` (both
gitignored). Vite prints the local URL.

A toolbar at the top of every page selects the system, palette, mode, density and motion
temperament, and persists them in `localStorage`. Every page renders under that selection.

## Areas

| Route | Area | Code |
| --- | --- | --- |
| `/` | Overview | `src/harness/HomePage.tsx` |
| `/composer` | Screen composer | `src/composer/` |
| `/pages`, `/pages/<slug>` | Sample products, one for each page archetype except `AppShell` | `src/harness/PagesIndex.tsx`, `src/pages/` |
| `/moodboard` | The current system at a glance | `src/harness/MoodboardPage.tsx` |
| `/tokens` | Everything the engine derives | `src/harness/TokensPage.tsx` |
| `/hosted` | Two components from other libraries, inside their declared boundaries | `src/hosted/` |
| `/relay/…` | Relay, the demo product | `src/relay/` |

Routing is in `src/App.tsx`. Every area is a lazy chunk. Relay and the sample pages replace the
workbench chrome and fill the window, as a real product would.

The composer draws a spec as a product draws a screen a model writes, with
`@polymorph/react/screen` and the run-time core `@polymorph/screen`; `src/composer/draw.tsx` holds
the options it draws with. The screen page the MCP tool `render_screen` draws in is the docs site's
(`apps/docs/screen.html`), and it draws with a copy of those options.

## What it reads and writes

It reads, from the repository:

- `design/systems/*.json`, `design/palettes/*.json` and `design/defaults.json`: the pairing
  catalogue. `src/themes.ts` finds these files by glob, so a new file needs no code change.
- `design/systems/*.md`: each system's direction paragraph, which the mood board quotes.
- `design/screens/*.json`: the screen specs the composer opens.
- `registry/registry.json`: the generated registry, used by the composer's palette and its
  inspector.
- `packages/screen/src/vocabulary.gen.ts`: the run-time core's vocabulary table, which
  `pnpm registry` writes beside the registry. The composer draws with it.

It writes through one dev-server endpoint, registered in `vite.config.ts`: `POST /__composer/save`
(`src/composer/save-endpoint.ts`), which writes `design/screens/<name>.json`. It exists only under
`vite dev` (`apply: 'serve'` plus `configureServer`), accepts same-origin requests only,
validates before writing, and asks before overwriting an existing file. The app writes nothing
else. It runs no git commands and no build.

## Red rules and the harness exemption

The red rules are the ESLint and Stylelint rules that fail `pnpm lint`. They treat this app as
application code: no stylesheets, no `style` or `className`, no raw interactive elements. They
apply to the composer, sample pages and Relay. `src/harness/` is the only declared
exemption (the `HARNESS` glob in the root `eslint.config.ts`). Harness chrome such as the toolbar
and the token swatches may use CSS, but it still reads only `--pm-*` tokens.
[src/harness/README.md](src/harness/README.md) explains why, and
[docs/rules.md](../../docs/rules.md) lists the rules.

## Tests

`src/**/*.test.{ts,tsx}` run in the `logic` Vitest project, under node. Files that need a DOM
request jsdom in their docblock. Run them with `pnpm exec vitest run apps/workbench`.

The full reference for the workbench and the rest of the tooling is
[docs/tooling.md](../../docs/tooling.md).
