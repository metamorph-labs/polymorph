# @polymorph/samples

Products built from the vocabulary and nothing else, in its React rendering `@polymorph/react-ui`.
The vocabulary is the closed set of components, and each one is a _member_. The app holds Relay,
the demo product; seven sample pages, one invented product for each page archetype but `AppShell`;
and two components from other libraries, each inside the boundary that declares it. The
repository's checks read them: the layout scan (`pnpm layout`), the proof (`pnpm proof`), the
inventory law (`packages/rules/src/inventory.test.ts`) and the emitters' laws over Relay's specs.

Studio, where a designer makes a product's own system and screens, and every member's gallery are
pages of the docs site (`apps/docs`, `pnpm dev`), at `/studio` and `/components`.

## Running it

From the repository root:

```sh
pnpm dev:samples
```

`predev` first runs the registry generator (`packages/registry/bin/registry.js`, which
`pnpm registry` also runs). It regenerates `registry/registry.json` and `src/fonts.gen.ts` (both
gitignored). Vite prints the local URL.

Every page renders under the pairing on `<html>`. Relay's settings screen chooses the system,
palette, mode, density and motion temperament, and the theme runtime keeps them in
`localStorage`, so every page of the app wears the choice.

## Areas

| Route | Area | Code |
| --- | --- | --- |
| `/` | The index | `src/IndexPage.tsx` |
| `/pages/<slug>` | The sample pages | `src/pages/` |
| `/hosted` | Two components from other libraries, inside their declared boundaries | `src/hosted/` |
| `/relay/…` | Relay, the demo product | `src/relay/` |

Routing is in `src/App.tsx`. Every area is a lazy chunk. Relay and the sample pages fill the
window, as a real product does, because `AppShell` is `100vh` and renders its own `<main>`.

## What it reads

- `design/systems/*.json`, `design/palettes/*.json` and `design/defaults.json`: the pairing
  catalogue. `src/themes.ts` finds these files by glob, so a new file needs no code change.
- `design/screens/*.json`: Relay's specs, which `src/relay/specs.test.ts` holds to the screens
  they were written from.

It writes nothing.

## Red rules

The red rules are the ESLint and Stylelint rules that fail `pnpm lint`. Every file here is
application code under them: no stylesheets, no `style` or `className`, no raw interactive
elements. The app has no harness exemption. The four exceptions it declares, two in Relay and the
two hosted components, are the ones `pnpm inventory` prints, and
[docs/rules.md](../../docs/rules.md) lists the rules.

## Tests

The app is a product app (`docs/verification.md`): `src/**/*.test.ts` run in the `logic` Vitest
project, under node, and `src/**/*.test.tsx` in the app's own browser project, `samples`, which
runs the hosted components in Chromium. Run them with `pnpm exec vitest run apps/samples`.
