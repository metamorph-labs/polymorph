# Using polymorph from another repository

<!-- Sections of this page, kept by `pnpm docs:index` from its headings.
- One command: A starter app
- Installing: 1. Registry access; 2. Dependencies; 3. Bundler and styles; 4. A theme; 5. Compose; 6. The red rules; 7. A component from another library
- Bringing your own icons: With the Vite plugin; With no Vite plugin; On a page with no build
- The icons a page ships
- Right-to-left
- Routing
- A site a server renders: An Astro site
- A Next.js app
- A Vue app
- A Svelte app
- A Solid app
- An Angular app
- A page with no build: From a CDN; The page; Rendering in the client; Prerendering; Events and listeners; What is set from script only; Forms; Content the page changes; The rules and the tools
- An iOS app
- An Android app
- Dart tokens
- Developing polymorph and a product together
- Vendoring
- Testing your screens: In Vitest's browser mode; Layout faults; Lost focus; Overlays; Toasts between tests; Accessibility; Under jsdom
-->

How an app in another repository uses polymorph, for each web framework and native platform.

| You build | Read | What the app gets |
| --- | --- | --- |
| a React app | [One command](#one-command), then [Installing](#installing) to do it by hand | `@polymorph/react-ui` on `@polymorph/react` |
| a site a server renders: Astro, Next.js, Nuxt, SolidStart, Angular SSR, SvelteKit | [A site a server renders](#a-site-a-server-renders) | the members of the framework the host renders, which render on the server |
| a Next.js app | [A Next.js app](#a-nextjs-app), after [Installing](#installing) | the same React packages, in the App Router |
| a Vue app | [A Vue app](#a-vue-app) | `@polymorph/vue-ui` on `@polymorph/vue` |
| a Svelte app | [A Svelte app](#a-svelte-app) | `@polymorph/svelte-ui` on `@polymorph/svelte` |
| a Solid app | [A Solid app](#a-solid-app) | `@polymorph/solid-ui` on `@polymorph/solid` |
| an Angular app | [An Angular app](#an-angular-app) | `@polymorph/angular-ui` on `@polymorph/angular` |
| a page written in HTML with no build, or HTML another system writes (Rails, Django or Laravel templates, htmx, Turbo) | [A page with no build](#a-page-with-no-build) | the `poly-*` elements of `@polymorph/elements-ui`, as files its static directory serves, and `polymorph prerender` for a page that must read before its script runs |
| a screen a model writes while your product runs | [run-time-screens.md](run-time-screens.md) | `@polymorph/screen`, drawn by `@polymorph/react/screen` in React or by `<poly-screen>` in any web framework and on a page with no build |
| an iOS app | [An iOS app](#an-ios-app) | `PolymorphUI` on `PolymorphTokens`, added by this repository's URL |
| an Android app | [An Android app](#an-android-app) | `dev.polymorph:ui` on `dev.polymorph:tokens`, from `platforms/android` |
| a Flutter or Dart app | [Dart tokens](#dart-tokens) | `polymorph_tokens`, the tokens only |

Every web app with a build also installs `@polymorph/engine` (the theme engine, the runtime, the
Vite plugin) and `@polymorph/rules` (the red rules), and every member renders with the same
recipes. A page with no build installs nothing: it loads the elements from files in its static
directory. The
system card names what each framework and platform renders: `polymorph init` writes it into the
app for its framework, and the MCP tool `get_system_card` takes a `framework` or a `platform`.

A web app uses the vocabulary in one of two ways. Choose by answering one question: **does your
product want to own the component code, or treat it as a read-only foundation?**

| | **Install** — the packages, read-only | **Vendor** — `polymorph add` |
| --- | --- | --- |
| What lands in your repository | dependency entries and an `.npmrc` | member source, styles and states fixtures, hashed in `polymorph.json` |
| Who owns the components | this repository; your product never edits them | you: read them, change them, `polymorph diff` / `update` |
| A change your product needs | a change here, then a release | an edit to your copy |
| The public surface | each package's `exports` map, nothing deeper | the files that were copied |
| Installed as a package | `@polymorph/engine`, the framework's foundation and vocabulary (which brings `@polymorph/recipes`), `@polymorph/rules` | `@polymorph/engine`, the framework's foundation (which the members import) and `@polymorph/rules`. You install the code that makes design decisions and own the code that renders |

Both are supported in every web framework (`polymorph add --framework <name>` vendors that
framework's members). The red rules apply to your application code either way. The sections
from [One command](#one-command) to [The red rules](#6-the-red-rules) set up a React app; each
framework's own section says what differs.

## One command

For a new app that installs the packages, run `polymorph init` from the published tools. It needs
Node 24 and no checkout of this repository:

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --brief "<the product, its colours, fonts and mood>" --name <product>
cd my-app && npm run dev
```

`--brief` gives the app a system and a palette of its own, proposed from the brief by the tool
`theme propose` runs and named by `--name` (the directory's name when it is left out). The
systems and palettes polymorph ships are examples, and every product that wears one looks the
same. `init` prints the words of the brief it could not place; edit the two documents in
`src/theme/` for them, and check them with `polymorph theme validate`. On a terminal with no
`--brief`, `init` asks for the brief. With an empty answer, with no terminal, or with
`--system <name>` and no brief, the app wears a house system and its palette (`plain` and
`neutral` unless `--system` names another), and `init` says how to write the product's own.
`--brief` with `--system` starts the proposal from that system.

The command is always the scoped `@metamorph-labs/polymorph`: the unscoped `polymorph` on npm is
another package. Working in a checkout of this repository, its bin writes the same app. The app's
`.mcp.json` then runs that checkout's MCP server, and the app installs the released packages from
GitHub Packages, with a token, unless `--registry npmjs` names npmjs.com
([tooling.md](tooling.md#init)):

```sh
node ../polymorph/packages/cli/bin/polymorph.js init my-app   # from a checkout
```

`--framework vue`, `svelte`, `solid` or `angular` writes the app in that framework; the default is
`react`. `--platform ios` or `--platform android` writes a native app from the platform's starter
instead ([An iOS app](#an-ios-app), [An Android app](#an-android-app)). The directory must be new
or empty (a lone `.git` is allowed), and outside any checkout of polymorph. For React, `init`
writes:

| File | What it is |
| --- | --- |
| `package.json` | `@polymorph/engine`, `@polymorph/react` and `@polymorph/react-ui` as npm aliases, React and the system's fonts as dependencies; `@polymorph/rules`, Vite, TypeScript, ESLint and Stylelint as dev dependencies, and from the published tools `@metamorph-labs/polymorph` at the release; `dev`, `build`, `lint` and `typecheck` scripts |
| `.npmrc` | only with `--registry github`, the default from a checkout: the two lines from [Registry access](#1-registry-access). It names `NODE_AUTH_TOKEN` and never holds a token |
| `index.html`, `tsconfig.json`, `vite.config.ts`, `src/main.tsx`, `src/vite-env.d.ts` | a Vite React app with the theme plugin, as in [A theme](#4-a-theme) |
| `src/theme/<product>.system.json`, `src/theme/<product>.palette.json` | the product's own system and palette, proposed from `--brief`; without a brief, `src/theme/<system>.json` and `src/theme/<palette>.json`, a house system (`plain` unless `--system` names another) and the palette it declares |
| `polymorph.eslint.mjs`, `polymorph.stylelint.mjs`, `eslint.config.js`, `stylelint.config.js` | the red rules, as in [The red rules](#6-the-red-rules) |
| `.mcp.json` | the MCP server ([tooling.md](tooling.md)), run against the app. From the published tools it is `npx -y @metamorph-labs/polymorph@^<version> mcp`, which runs the copy the app installed and works on any machine. From a checkout it is the checkout's bin by an absolute path that belongs to that machine: change it on each machine, or add `.mcp.json` to `.gitignore` |
| `AGENTS.md`, `CLAUDE.md`, `.claude/skills/`, `.agents/skills/`, `.cursor/mcp.json`, `.codex/config.toml`, `polymorph/system-card.md`, `polymorph/agents.json` | the files a coding agent reads, as `polymorph agents` writes them ([harnesses.md](harnesses.md)): a short block in `AGENTS.md` (the card is the contract, what application code may not contain, the ladder, the commands for the card, `validate` and `render`), the skills, the server for Cursor and Codex as well, the system card, and the record of what was written |
| `src/screens/welcome.json`, `src/screens/Welcome.tsx`, `src/App.tsx` | a first screen as a spec, the TSX emitted from it, and the container that renders it |
| `.gitignore`, `.prettierrc.json` | `node_modules` and `dist` ignored; the formatting every file above is written in |

Then it installs the app with the package manager that ran the command (npm when `npx` ran it;
pnpm, Yarn or Bun when one of them did), or, when none can be told, npm from the published tools
and pnpm from a checkout. pnpm installs with `--ignore-workspace`, so a workspace in a directory
above the app is left alone. From npmjs.com, the published tools' default, the install needs no
configuration and no token. With `--registry github` (a checkout's default) it installs from GitHub
Packages, with `NODE_AUTH_TOKEN` from your environment or, when that is unset, from
`gh auth token`, and says when it used the GitHub CLI's token; a token with only `read:packages`
in `NODE_AUTH_TOKEN` is the recommended way. The token is passed in the environment only. When the
install fails, `init` keeps the app and exits 1: with no token, or a token the registry refuses, it
prints `gh auth refresh -s read:packages` and the install command; when the packages are not
published at the app's ranges, it names them, and from a checkout points at the release steps in
CONTRIBUTING.md.
`--no-install` writes the app and skips the install. `--dry-run` lists the files and writes
nothing.

### A starter app

`--template app` writes a starter in place of the welcome screen, in React, Vue, Svelte, Solid or
Angular. It is the frame most apps begin with, small enough to read before editing it:

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --template app
cd my-app && npx playwright install chromium && npm test
```

| File | What it is |
| --- | --- |
| `src/App.tsx` | an AppShell with two destinations, the rail at frame widths and a bar along the foot on a phone (`compactNavigation="bar"`). The router is given once to `PageTransitions` ([Routing](#routing)), so no link takes `onNavigate` of its own |
| `src/router.ts` | the router: the path, kept current with the History API, and `navigate`. A router library takes its place by handing its navigate function to `PageTransitions` |
| `src/pages/Items.tsx` | a ListPage with four rows in a DataTable, to replace with the app's records |
| `src/pages/Settings.tsx` | a SettingsPage with the ModeSwitch, which keeps the reader's light, dark or system mode |
| `src/App.test.tsx`, `vitest.config.ts` | each page at 375px and at 1280px, measured with `measureLayout` ([Layout faults](#layout-faults)) in Chromium through Vitest's browser mode |

With `--framework vue`, `svelte`, `solid` or `angular` the starter is the same app, with the same
members, words and test, written in the framework's idiom. `PageTransitions` comes from the
framework's foundation (`@polymorph/vue` and so on), which every app installs beside its
vocabulary:

| | Vue | Svelte | Solid | Angular |
| --- | --- | --- | --- | --- |
| Frame | `src/App.vue`, the page drawn with `<component :is>` | `src/App.svelte`, the frame's slots as snippets and the page as a dynamic component | `src/App.tsx`, the destinations in `<For>` and the page in `<Dynamic>` | `src/app.ts`, the destinations in `@for` and the page in `NgComponentOutlet` |
| Router | `src/router.ts`: `usePath()`, a ref kept current while the frame is mounted | `src/router.ts`: `usePath()`, read through `createSubscriber` | `src/router.ts`: `usePath()`, a signal | `src/router.ts`: `AppRouter`, a root service that holds the path in a signal |
| Pages | `src/pages/Items.vue`, `Settings.vue` | `src/pages/Items.svelte`, `Settings.svelte` | `src/pages/Items.tsx`, `Settings.tsx` | `src/pages/items.ts`, `settings.ts` |
| Test | `src/App.test.ts` | `src/App.test.ts` | `src/App.test.tsx` | `src/app.test.ts`, which loads Angular's compiler, because Vitest serves the packages as published, partially compiled |

Every other file is the one the framework's welcome app has. The manifest adds a `test` script
and three dev dependencies for it, `vitest`, `@vitest/browser-playwright` and `playwright`, and
nothing the app runs with. A page with no build has no starter: `--template app` with
`--framework elements` is refused, and names `polymorph init <dir> --framework elements`, which
writes the example page. `init` checks that the framework ships every member the starter uses
before it writes anything. `packages/cli/init.test.ts` writes the React starter, typechecks it,
lints it with the red rules, builds it and runs its test, and `packages/cli/starters.test.ts`
does the same in Vue, Svelte, Solid and Angular, each installed from the packages' builds, so
the starters change with the members they use.

The sections below are the same setup done by hand, for React. Follow them to add polymorph to an
app that already exists. Each framework's own section lists what its `init` writes instead. In an
app that exists, `polymorph agents` writes the agent files `init` writes, for Claude Code, Codex,
Cursor or another harness ([harnesses.md](harnesses.md)), and the plugin in `plugins/polymorph`
gives Claude Code and Codex the skills and the server with no files in the project.

## Installing

### 1. Registry access

The packages are published to npmjs.com, as public packages, and to GitHub Packages, under the
`metamorph-labs` org and the same names on both:

| Package | Published as | Installed as |
| --- | --- | --- |
| `@polymorph/engine` | `@metamorph-labs/polymorph-engine` | `@polymorph/engine`, in every web app |
| `@polymorph/rules` | `@metamorph-labs/polymorph-rules` | `@polymorph/rules`, a dev dependency in every web app |
| `@polymorph/recipes` | `@metamorph-labs/polymorph-recipes` | — a dependency of each vocabulary |
| `@polymorph/react` | `@metamorph-labs/polymorph-react` | `@polymorph/react` |
| `@polymorph/react-ui` | `@metamorph-labs/polymorph-react-ui` | `@polymorph/react-ui` |
| `@polymorph/vue` | `@metamorph-labs/polymorph-vue` | `@polymorph/vue` |
| `@polymorph/vue-ui` | `@metamorph-labs/polymorph-vue-ui` | `@polymorph/vue-ui` |
| `@polymorph/svelte` | `@metamorph-labs/polymorph-svelte` | `@polymorph/svelte` |
| `@polymorph/svelte-ui` | `@metamorph-labs/polymorph-svelte-ui` | `@polymorph/svelte-ui` |
| `@polymorph/solid` | `@metamorph-labs/polymorph-solid` | `@polymorph/solid` |
| `@polymorph/solid-ui` | `@metamorph-labs/polymorph-solid-ui` | `@polymorph/solid-ui` |
| `@polymorph/angular` | `@metamorph-labs/polymorph-angular` | `@polymorph/angular` |
| `@polymorph/angular-ui` | `@metamorph-labs/polymorph-angular-ui` | `@polymorph/angular-ui` |
| `@polymorph/elements` | `@metamorph-labs/polymorph-elements` | `@polymorph/elements`, in an app with a build that uses the elements |
| `@polymorph/elements-ui` | `@metamorph-labs/polymorph-elements-ui` | `@polymorph/elements-ui`, in an app with a build that uses the elements |
| `@polymorph/screen` | `@metamorph-labs/polymorph-screen` | `@polymorph/screen`, in an app that builds a run-time card or checks a model's screen; also a dependency of `@polymorph/react` and `@polymorph/elements-ui` ([run-time-screens.md](run-time-screens.md)) |
| `@polymorph/tools` | `@metamorph-labs/polymorph` | `@metamorph-labs/polymorph`, under its own name and no alias, because no code imports it: the CLI and the MCP server, run with `npx`, and a dev dependency of an app the published tools write ([tooling.md](tooling.md)) |

The names come from `PUBLISHED_NAMES` in `packages/registry/src/install.ts`, which
`pnpm publish:packages` and `polymorph init` both read.

`@polymorph/engine` is what a product installs on any web framework: the theme engine and its
laws, the Vite plugin, the theme runtime, the framework-free conventions and, on a subpath, the
motion engine. It contains no React. `@polymorph/react` is the React foundation: it re-exports the
whole engine and adds the icon gateway, the motion presence components and the hooks members are
written with. `@polymorph/react-ui` is the vocabulary. `@polymorph/rules` is the red rules for
your lint configs. `@polymorph/recipes` is every member's styling as CSS Modules source, with no
framework in it. It arrives as the vocabulary's dependency, whose build already contains the
recipes compiled. Add it to your `package.json` only to import one of its files yourself
([Compose](#5-compose)).

GitHub Packages requires the scope to be the owning org, so the registry names differ. You
install the packages under their `@polymorph/*` names with an npm alias, so every import
stays the same.

From npmjs.com the aliases install with no configuration and no token. A release is uploaded to
npmjs.com before its tag is pushed, and 1.0.16 is the first it holds, so every tagged release from
1.0.16 on is there. To install from GitHub Packages instead, point the scope at it in
your repository's `.npmrc`:

```ini
@metamorph-labs:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

`NODE_AUTH_TOKEN` is a GitHub token with `read:packages`:

- **Locally** — run `gh auth refresh -s read:packages` once, then
  `export NODE_AUTH_TOKEN=$(gh auth token)`.
- **In GitHub Actions** — give the job `permissions: { contents: read, packages: read }` and set
  `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`. The workflow's repository must be allowed to
  read the package: on each package's page, *Package settings → Manage Actions access → Add
  repository*.

### 2. Dependencies

```jsonc
// package.json
"dependencies": {
  "@polymorph/engine":   "npm:@metamorph-labs/polymorph-engine@^<version>",
  "@polymorph/react":    "npm:@metamorph-labs/polymorph-react@^<version>",
  "@polymorph/react-ui": "npm:@metamorph-labs/polymorph-react-ui@^<version>",
  "@fontsource-variable/geist": "^5.3.0",
  "@fontsource-variable/geist-mono": "^5.3.0",
  "react": "^19.0.0",
  "react-dom": "^19.0.0"
},
"devDependencies": {
  "@polymorph/rules":    "npm:@metamorph-labs/polymorph-rules@^<version>"
}
```

The two font packages are the fonts of `plain`, the house system `polymorph init` wears without a
brief. The theme
module [A theme](#4-a-theme) loads imports the font packages of every system it compiles, so an
app that lacks one fails its first build on an import it cannot resolve. Another system names its
own: `polymorph theme validate` lists them, and the registry's `packages` ranges each one.

`<version>` is the release's version. Every package carries it and the release tag is
`v<version>`, so the four lines name one number. `polymorph init` writes it for you from the
checkout it runs in. A caret range
takes every minor and patch release automatically. A major release is a breaking change, and the
package's `CHANGELOG.md` says so (what counts as breaking is in
[`.changeset/README.md`](../.changeset/README.md)). The theme engine's source package
(`@polymorph/theme`) is bundled into `@polymorph/engine` and is never installed: import its
exports from `@polymorph/engine`. Your application imports the engine's subpaths (`/vite`,
`/runtime`) by name, so `@polymorph/engine` is a direct dependency even though
`@polymorph/react` brings it too. `@polymorph/rules` is a dev dependency because only your lint
configs load it. `polymorph init` and `polymorph add` put it in `devDependencies` for the same
reason.

### 3. Bundler and styles

The packages ship compiled JavaScript, one module per component, and each component imports its
own stylesheet. Importing `Button` brings Button's CSS, and members you do not use bring none.
Each member's stylesheet module imports the base layer before its own rules: the reset and the
border-box baseline. `Icon`, in `@polymorph/react`, brings its stylesheet the same way. There is
no stylesheet to import by hand. An entry point only re-exports, so a bundler that follows a name
through `@polymorph/react-ui` to the member's module loads that member and nothing else.

Do not import `@polymorph/recipes/base.css` as well, and do not add `@polymorph/recipes` to your
dependencies for it. The vocabulary's build carries its own compiled copy of the base layer, so a
second import loads the reset twice. The copy in your own `@polymorph/recipes` can also be a
different version from the one the vocabulary was built with.

With Vite, make sure there is only one copy of React (step 4 adds the theme plugin to this
config):

```ts
// vite.config.ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom'] },
})
```

`@polymorph/react/style.css` names Icon's stylesheet. No application needs to import it, because
`Icon` brings it, and an application that does import it loads the file once.

A vendored install ([Vendoring](#vendoring)) compiles the members' recipes with its own bundler,
and a recipe does not import the base layer, so the install imports its own copy,
`<dir>/base.css`. The theme module `polymorph add` generates for an install with a theme imports
`<dir>/base.css`. An app that does not import that module, because its theme comes from the Vite
plugin or from a module of its own, imports `<dir>/base.css` once from its entry.

The base layer and every theme sheet put their rules in the cascade layer `polymorph-base`. A rule
in no layer outweighs every rule in a layer, whatever its specificity and wherever it loads. So
each member's stylesheet outweighs the base layer, and so do your own stylesheets: in an app that
moves to Polymorph one screen at a time, the screens not yet moved keep their own rules for `body`,
headings, paragraphs, lists and `color-scheme`. What those screens leave to the browser's defaults,
the base layer still sets: border-box sizing, no margin on headings, paragraphs and lists, no
margin on `body`, the body's type, colours and font smoothing from the theme, and the selection
colours. Where those screens take their type from `html`, as Tailwind's reset gives it, one rule
of your own keeps it until the last screen moves:
`body { font: inherit; letter-spacing: inherit; }`. A member sets the margins of what it renders,
so your rule for a bare `p` or `h2` does not reach a member's paragraph or title. Your rules for a
bare element's other properties, such as `h1 { font-family }` or `a { color }`, reach a member's
element where its stylesheet does not set that property.

A layer outweighs every layer the page named before it. The page names a layer where a stylesheet
first mentions it, and a theme sheet that loads before your own stylesheets names `polymorph-base`
first. If your stylesheets declare layers of their own, Tailwind's among them, name
`polymorph-base` before them, so the base layer stays under every one whatever loads first:

```css
/* app/globals.css */
@layer polymorph-base;
@import 'tailwindcss';
```

Without that line, a stylesheet of yours that loads first, as a Next.js root layout's
`globals.css` does, names its layers first, and the base layer outweighs them: Tailwind's
`mt-1` on a paragraph loses to the base layer's `margin: 0`. Stylesheets that declare no layer
need nothing.

Tests and server renders need no configuration. Node cannot import a `.css` file, so a built
module imports its stylesheet through the package's `imports` map
(`#stylesheet/controls/button.css`), which resolves by condition. A bundler gets the stylesheet.
Node gets an empty module, and Vitest and a server render hand `node_modules` to Node, so a
Vitest suite or a server render that imports `@polymorph/react-ui` needs no `server.deps.inline`
or `ssr.noExternal` entry. Each module is built once, whichever condition a toolchain resolves an
entry point by. The server and the browser therefore run the same modules and render the same
class names, and the page's stylesheets come from the browser bundle. In Node no member
stylesheet loads at all, so a test that reads computed styles runs in Vitest's browser mode
([Testing your screens](#testing-your-screens)).

Every state of every member renders on a server, with no browser global and no effect:
`packages/react-ui/server-render.test.ts` renders each states fixture from the published build
with `react-dom/server`, in plain Node. A framework that renders React Server Components resolves
the map by its `react-server` condition, which names the stylesheet, so a member that only a
server component imports brings its styles too. Such a framework bundles what it resolves. Plain
Node started with `--conditions react-server` is handed a stylesheet, which it cannot load.
Next.js's App Router is held by `pnpm gate:next` on Turbopack, on webpack and on the development
server ([A Next.js app](#a-nextjs-app)).

### 4. A theme

Members read `--pm-*` tokens, so a pairing must be installed before anything renders
correctly. Provide a system and a palette as JSON: your own, or a copy of one in
[`design/systems/`](../design/systems) and [`design/palettes/`](../design/palettes). Compile
them at build time with the Vite plugin from `@polymorph/engine/vite`. It admits them only if
they pass the same laws as the house pairings:

```ts
// vite.config.ts
import react from '@vitejs/plugin-react'
import { polymorphTheme } from '@polymorph/engine/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    polymorphTheme({
      systems: ['design/system.json'],
      palettes: ['design/palette.json', 'design/night.json'],
    }),
  ],
  resolve: { dedupe: ['react', 'react-dom'] },
})
```

```ts
// src/main.tsx, before React renders: the stylesheet, the fonts, and the stored choice
import 'virtual:polymorph/theme'
```

```ts
// src/vite-env.d.ts, once: types for the virtual module
/// <reference types="@polymorph/engine/vite-env" />
```

What the plugin does:

- **Compiles at build time**, and again in dev whenever a listed system or palette file changes.
  A pairing that fails a law fails the build, with the law's own message.
- **One main stylesheet** holds every system paired with its own default palette.
  `virtual:polymorph/theme` imports it, imports the font packages the pairings name (install
  them; `polymorph theme validate` lists them, and `fonts: false` leaves the imports to you), and
  calls `hydrateTheme`, which applies a stored choice, and with no mode stored the worn system's
  `defaultMode`, which it does not store. In development it also calls `watchFonts`, which warns
  in the console for each font the worn system names that the page has not loaded, such as one
  left out with `fonts: false`; a production build keeps none of it.
- **Every other pairing** compiles to its own small stylesheet, loaded the first time it is
  chosen by `ensurePairing(system, palette)`.
- **`index.html`** gets the default `data-system` and `data-palette` on `<html>` and the
  pre-paint script inlined at the top of `<head>`, built with each listed system's `defaultMode`
  (`prepaintScript`). A first visit therefore renders with the default theme in the system's
  default mode from the first paint (dark for a system whose `defaultMode` is `dark`, the
  device's mode for `system`), and a returning visit renders with its stored choice. A page
  served under a Content Security Policy allows that script by a nonce (Vite's `html.cspNonce`)
  or by its hash (`prepaintHash`), and the build's stylesheets as files
  ([content-security-policy.md](content-security-policy.md)).

| Option | Default | Meaning |
| --- | --- | --- |
| `systems` | required | paths to the system documents, relative to the Vite root |
| `palettes` | required | paths to the palette documents; each system's `defaultPalette` must be among them |
| `defaultSystem` | the first of `systems` | the system used on a first visit, which opens in that system's `defaultMode`. The plugin takes no mode: to open in another, list a system document of your own ([theming.md](theming.md#the-system-document)) |
| `pairings` | `'all'` | which other pairings to compile: every system × palette, or a list of `{ system, palette }` |
| `fonts` | `true` | import each pairing's font packages from the theme module |
| `storage` | none | the name the reader's stored choice is kept under, for two applications served from one origin: `'cairn'` stores `cairn:pm-system` and the other keys under it. A slug of lowercase letters, digits and hyphens ([theming.md](theming.md#switching)) |

Switching changes attributes on `<html>`. `@polymorph/engine/runtime` contains the setters and
none of the theme engine's derivation code (no `zod`, no `culori`). Await `ensurePairing` before
changing either attribute:

```ts
import { setMode, setPalette, setSystem } from '@polymorph/engine/runtime'
import { ensurePairing } from 'virtual:polymorph/theme'

await ensurePairing('pastel', 'orchid') // loads the pairing's sheet unless the main one has it
setSystem('pastel')
setPalette('orchid')
setMode('dark')
```

A page that lets the reader choose the mode uses a `ModeSwitch`, or Menu and command entries that
read `useMode` from the foundation and call `setMode`
([theming.md](theming.md#offering-the-mode)).

`virtual:polymorph/theme` exports three names, typed by `@polymorph/engine/vite-env`:

| Export | What it is |
| --- | --- |
| `catalogue` | `{ systems, palettes, modes }`: each listed system mapped to its default palette, the name of every listed palette, and each listed system mapped to its `defaultMode`. A theme picker reads its choices from it instead of repeating the plugin's lists. The theme module checks a stored choice against it, so a stored name that was renamed or removed falls back to the default, and applies the worn system's mode to a reader who has not chosen one |
| `defaultSystem` | the system a first visit wears: the `defaultSystem` option, or the first of `systems` |
| `ensurePairing(system, palette)` | loads a pairing's stylesheet unless the main one has it, and resolves when it has loaded |

```ts
import { getSystem, setPalette } from '@polymorph/engine/runtime'
import { catalogue, defaultSystem, ensurePairing } from 'virtual:polymorph/theme'

export const paletteChoices = catalogue.palettes

export async function choosePalette(palette: string) {
  await ensurePairing(getSystem() ?? defaultSystem, palette)
  setPalette(palette)
}
```

`ensurePairing` also resolves at once for a pairing the build did not compile. The page then
matches no theme block, and no `--pm-*` token resolves. `catalogue.palettes` names every listed
palette even when `pairings` is a list, so with a list, offer a palette on a system only when the
list names that pairing or the palette is the system's default.

The application ships stylesheets and a few hundred bytes of runtime: no `zod`, no `culori`, no
derivation code. If you do not use Vite, `polymorph add theme:<system>` compiles the same sheets
into your repository at install time and works with any bundler ([Vendoring](#vendoring)).

**Themes known only at run time**, such as one per tenant fetched after load, are admitted in the
browser instead:

```ts
import { admitTheme, installThemeCSS, setPalette, setSystem } from '@polymorph/engine'

const admission = admitTheme({ system, palette }) // two parsed JSON documents
if (!admission.lawful) {
  throw new Error(admission.faults.map((fault) => `${fault.law}: ${fault.message}`).join('\n'))
}
installThemeCSS(admission.css)
setSystem(admission.system.name)
setPalette(admission.palette.name)
// admission.fonts names the @fontsource packages to install and import.
```

That path ships the theme engine to every visitor: `zod`, `culori` and the derivation code, which
`pnpm size` holds to the `runtime-engine` fixture's ceiling of 56 kB of gzipped JavaScript
(`scripts/size/budgets.json`). Use it for themes a build
cannot know, alongside compiled ones if you have both. On this path, inline the pre-paint script
in `<head>` yourself, so the theme and light/dark mode resolve before first paint:
`prepaintScript({ modes, system })` from `@polymorph/engine/runtime`, with each system's
`defaultMode` you know before any script runs, or `PREPAINT_SCRIPT`, which follows the device for
a reader who stored no mode. Pass the same modes to `hydrateTheme` as `installed.modes`. Under a
Content Security Policy, `installThemeCSS` writes a nonce on its `<style>`, the one it is given or
that of `<meta property="csp-nonce">`, and `prepaintScriptHash` gives the inline script's hash
([content-security-policy.md](content-security-policy.md)).
[theming.md](theming.md) explains systems, palettes, modes and the laws.

**Values the theme does not derive.** Every `--pm-*` value comes from the system and palette
documents, and the admission laws check it there. Application CSS does not declare a `--pm-*`
property, select on `data-system`, `data-palette`, `data-mode`, `data-density`, `data-tone`,
`data-motion` or `data-member`, or set the root's font size. Such a rule applies after admission, so
no law checks it. A pinned fill can fail the contrast floor, and a focus style written there is held
to no visibility law. A root font size below 100% takes text entry below 16px, and iOS zooms the
page when a field under 16px takes focus. A decision the derivation does not make belongs in the
documents instead:

- a brand's exact colours are the palette's `pins`: the page and the surfaces, the text, the
  borders, the accent fills and their label, the links and the focus colours, each in light and
  in dark ([theming.md](theming.md#pins));
- a scale step, a focus width, a focus ring moved outside the control, a field's focus kept inside
  its edge, outline and ghost Buttons
  without a hover wash, and one member's exception go in the system's `overrides`
  ([theming.md](theming.md#scale-amendments-overrides));
- the palette a reader who asks for more contrast gets is the palette's `moreContrast`
  ([theming.md](theming.md#more-contrast)).

The base itself is the system's `overrides.type.base`, and the text-entry floor
(`--pm-text-entry-size`) stays at 16px or the base, whichever is larger, so a smaller base never
puts a field under it; only a root font size would. A decision neither document can hold is a gap
to report ([concepts.md](concepts.md#how-the-system-changes)), not a
stylesheet to write.

A brand's own icons are a third document beside the two, which the same plugin compiles
([Bringing your own icons](#bringing-your-own-icons)). Between the three, a product with a brand
that exists already keeps it as it is: no colour and no icon is approximated, and none is written
in application code.

### 5. Compose

```tsx
import { Button, Stack, PageHeader } from '@polymorph/react-ui'
```

| Entry point | What it is |
| --- | --- |
| `@polymorph/react-ui` | the whole vocabulary |
| `@polymorph/recipes/base.css` | the reset and border-box baseline. Each member in `@polymorph/react-ui` imports the vocabulary's own compiled copy, so an app that installs the vocabulary never imports this file ([Bundler and styles](#3-bundler-and-styles)) |
| `@polymorph/recipes/<tier>/<file>.module.css` | one member's recipe as CSS Modules source, for a member you write for another framework. Your bundler compiles it. `@polymorph/react-ui` already contains every recipe, compiled |
| `@polymorph/react-ui/identity` | the subset for sign-in and sign-up surfaces, so an auth bundle carries no charts or tables |
| `@polymorph/react-ui/identity-signup` | the heavier controls a sign-up step loads only when it needs them |
| `@polymorph/react-ui/galleries` | every member's states fixture — for your own gallery or visual tests |
| `@polymorph/react` | the React foundation: everything `@polymorph/engine` exports, plus the icon gateway (`Icon`, `BrandMark`) and the conventions members are written with |
| `@polymorph/react/style.css` | Icon's stylesheet, which `Icon` imports itself. No application needs this entry |
| `@polymorph/engine` | the theme engine (including runtime admission) and runtime, the framework-free conventions, the icon role data and the brand icon set (`defineIcons`, [Bringing your own icons](#bringing-your-own-icons)) — no React |
| `@polymorph/engine/runtime` | the theme runtime alone — `setSystem`, `setPalette`, `setMode`, `hydrateTheme`, `PREPAINT_SCRIPT`, `prepaintScript`, `DATA_ATTRS` and the rest — with none of the theme engine's derivation code (no `zod`, no `culori`) |
| `@polymorph/engine/motion` | the motion engine, with no framework in it — for member internals, not application code ([motion.md](motion.md)) |
| `@polymorph/engine/qr`, `@polymorph/engine/charts`, `@polymorph/engine/markdown` | the helpers one member family draws with, with no framework in them: the QR encoder, the chart engine (the chart grammar, the scales and paths over `d3-scale`, `d3-array` and `d3-shape`, each chart member's model and the frame's state machines), and the Markdown parser. Off the root, so an application that imports the engine for its theme does not load them; every foundation re-exports them |
| `@polymorph/engine/rich-text` | the rich-text document an application stores: `parseRichText`, which reads any JSON as a document and reports what it repaired, `normalizeRichText`, `serializeRichText`, `richTextHref`, which says which link targets a document may hold, and the projections to text (`richTextPlainText`, `richTextExcerpt`, `richTextLength`, `isRichTextEmpty`, `richTextEntities`). No dependency and no DOM, so a server checks and indexes documents with the code the members draw them with; every foundation re-exports it |
| `@polymorph/engine/rich-text-editor` | `createRichTextEditor`, the editor `RichTextInput` mounts, over ProseMirror. The only entry that imports the editing library, so a page that shows documents and edits none does not load it; every foundation re-exports it |
| `@polymorph/engine/syntax` | the syntax highlighter CodeBlock, Diff and Markdown draw code with: `codeLanguage`, which reads a language's name or a fence's info string, `loadCodeLanguage`, which fetches the tokenizer and that language's grammar the first time it is asked for, and `codeTokens`, which cuts code into runs of the kinds the theme colours. The table of languages is all a page loads until a member is given a `language`; every foundation re-exports it |
| `@polymorph/engine/agent` | the agent bridge: `createAgentBridge`, which reports the mounted members' declared states and runs their declared actions for an agent, `agentTools`, the same as three tools for an application's own agent, and `registerWebMCP`, which registers those tools with the browser's WebMCP API where it has one. Off the root, so a page that creates no bridge does not ship it; React also keeps no per-member registry entries until a bridge exists |
| `@polymorph/engine/webmcp` | the bridge's tools registered before the bridge is loaded: `registerWebMCPOnCall(load, options)`, which registers the three tools at once and calls `load` (`() => import('@polymorph/engine/agent')`) on the first call, or `registerWebMCPOnCall({ bridge })`, which runs them on a bridge the page already has and never disposes of it, `applyAgentSetting`, which does what a page's `<html data-agent>` says, and `AGENT_TOOL_DEFINITIONS`, the tools' names, descriptions and input schemas, which an assistant sends its model before the bridge loads. It holds none of the bridge ([agents.md](agents.md#tools-and-webmcp)) |
| `@polymorph/react/motion` | the React presence components and the motion bindings members are written with — for member internals, not application code ([motion.md](motion.md)) |
| `@polymorph/react/screen` | the run-time renderer: `ScreenView`, which draws a screen a model writes, or its answer as text while it streams, with the members you pass (`import * as members from '@polymorph/react-ui'`), and `SelectiveScreenView`, which draws a map `createScreenMembers` makes from `@polymorph/react-ui/screen` and ships those members' metadata only. Off the root, so an application that draws no such screen does not ship it ([run-time-screens.md](run-time-screens.md)) |
| `@polymorph/screen/card`, `@polymorph/screen/check`, `@polymorph/screen/partial` | the run-time card a model's system prompt holds, `checkScreen` for its answer, and `parsePartial` for the answer while it streams, with no framework in them; install `@polymorph/screen` to import them ([run-time-screens.md](run-time-screens.md#reference)) |
| `@polymorph/engine/vite` | `polymorphTheme`, the Vite plugin that compiles themes at build time, and a brand's icon declaration with `icons`, and keeps in a page's glyph table the roles its code names ([The icons a page ships](#the-icons-a-page-ships)) (`vite` is an optional peer, `>=6`) |
| `@polymorph/engine/vite-env` | types only: `virtual:polymorph/theme` (`catalogue`, `defaultSystem`, `ensurePairing`) and `virtual:polymorph/icons`, referenced once from a `.d.ts` |
| `@polymorph/engine/icons` | `compileIcons`, the compiler the Vite plugin and `polymorph icons` run on a brand's icon declaration, for a build of another kind. No DOM, so it runs in Node |
| `@polymorph/engine/testing` | `installTestTheme`, `fixedWidthHost` — a real theme under a component test; `measureLayout` — the layout faults of the page a test rendered ([Testing your screens](#testing-your-screens)); `focusAfter`, `overlayOpenedBy`, `overlayClosedBy` — where focus settles after an action, and an overlay once it has opened or closed; `resetToasts` — takes every toast away between tests; `accessibilityFaults` — axe's faults, with `axe-core` as an optional peer; `resetIcons` — empties the brand icon set a test registered |
| `@polymorph/rules/eslint`, `@polymorph/rules/stylelint` | the red rules, for your lint configs |

A focused entry point exports a **subset of the root's names and nothing else**, so moving an
import between them never changes what a name means. Deep imports
(`@polymorph/react-ui/src/…`) are not part of the public API and cannot be resolved.
`packages/react-ui/consumption.test.ts` checks both guarantees.

A timestamp in your own JSX is a `RelativeTime`, which writes the distance from now, the moment
itself or both (`mode`). Where a member takes text you format, such as Timeline's `time`, write
it with `relativeTimePhrase(value, { mode, format, locale })` from `@polymorph/engine`, which every
foundation re-exports: it returns RelativeTime's words for the same props
([relative-time.md](../design/components/relative-time.md)).

### 6. The red rules

Add the rules to your own lint config so your application code follows the same rules as
this repository's apps:

```js
// eslint.config.js
import polymorph, {
  fixableRawControls,
  parser,
  stageOneRules,
  stageTwoRules,
} from '@polymorph/rules/eslint'

export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { polymorph },
    languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { ...stageOneRules, ...stageTwoRules, ...fixableRawControls },
  },
]
```

The Stylelint rules are in `@polymorph/rules/stylelint`. `applicationRules` is the half for your
own stylesheets: no motion, no `--pm-*` token declared, no selector on the theme's attributes
(`data-system`, `data-palette`, `data-mode`, `data-density`, `data-tone`, `data-motion`) or on
`data-member`, and no font size on the root. A value the theme does not give you belongs in your
system or palette document ([theming.md](theming.md)), not in a stylesheet that overrides it.

```js
// stylelint.config.js
import polymorph, { applicationRules } from '@polymorph/rules/stylelint'

export default {
  plugins: [...polymorph],
  rules: { ...applicationRules },
}
```

`polymorph init` writes this half as `polymorph.stylelint.mjs`, with `no-ghost-tokens` and the list
of tokens your theme emits. [rules.md](rules.md) lists every rule, what it forbids, and the
exception ladder that answers it.

`no-raw-styles` and `no-app-css` in ESLint and `token-values-only` in Stylelint report a raw value
with the token nearest it when the config gives them your theme's values. Each takes a `values`
option, which holds the value each token has in your theme's default mode at the system's own density, in
six families (`color`, `space`, `radius`, `text`, `size`, `duration`), each a map from a `--pm-*`
property to its value. With it, `padding: '12px'` is reported as `--pm-space-4` and `p={4}`, and
`#0089ea` as the colour role nearest it. Without it, the report names the token family (`p={…}`)
instead of the step.

```js
const values = {
  color: { '--pm-accent-bg': '#0089ea' /* , … */ },
  space: { '--pm-space-4': '12px' /* , … */ },
}

// the rules of the ESLint block above
const rules = {
  ...stageOneRules,
  ...stageTwoRules,
  ...fixableRawControls,
  'polymorph/no-raw-styles': ['error', { values }],
  'polymorph/no-app-css': ['error', { values }],
}
```

`token-values-only` takes the same object, as `[true, { values }]`. `polymorph add` and
`polymorph update` write the values into the config fragments they generate
([Vendoring](#vendoring)), read from the first pairing in the theme sheet they compile. An install
with no system has an empty sheet: an app that builds its theme at run time and vendors none, or
one that vendors a palette alone. Its fragments carry the registry's `tokenValues` for `plain`,
the system `polymorph init` defaults to, and their header says so. A report then names the token
nearest the raw value in `plain` with its own palette. That is the right space step for a theme
at standard density. For a colour, a radius, a size or a duration it can be a different token
than your own theme's nearest. `polymorph init` writes the registry's `tokenValues` for the system it
installs, because its theme is compiled by the Vite plugin at build time, after the fragments are
written. In a repository
laid out like this one, `tokenValues(root)` from `@polymorph/rules/stylelint/emitted` builds them
from the first system in `design/systems/` and its default palette, which needs
`@polymorph/engine`.

Three of the rules can fix a violation that has exactly one lawful rewrite: a `className` on a
member, a `lucide-react` glyph the icon map names, and a text-only `<button>`. Run
`eslint --fix` before reading the report. `fixableRawControls` turns on the `<button>` fix. It
tells the rule that members are imported from `@polymorph/react-ui`, which is true of a
repository that installs the packages and not of one that vendors them.
[rules.md](rules.md#what-the-rules-fix) says what each fix rewrites and what it leaves.

To run the rules without a lint config, or before you write one, run `polymorph check` from the
published tools, in your app's root:

```sh
npx -y @metamorph-labs/polymorph@latest check src
```

It reads every `.ts`, `.tsx`, `.vue`, `.svelte`, `.html` and `.css` file below the directory as
application code, through the same `verify` that the MCP server's `validate` calls, and prints each
violation by file and rule with the rungs that answer it. It exits 1 on any violation, and
`--json` prints the report as data. [tooling.md](tooling.md#check) says what it reads.

### 7. A component from another library

The vocabulary draws no map, rich-text editor or data grid. Host one from the library you choose
inside the `ThirdParty` boundary, which names the package and gives a reason:

```tsx
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

import { useThemeValues } from '@polymorph/react'
import { ThirdParty } from '@polymorph/react-ui'

<ThirdParty library="leaflet" reason="Depot map: no member pans and zooms over places.">
  <div ref={host} style={{ height: '320px', background: 'var(--pm-bg-subtle)' }} />
</ThirdParty>
```

The boundary hosts the library because the file imports a binding from it (`L`). A boundary whose
library the file does not import lifts nothing, and lint reports it. The file may then import that
library's stylesheet, and the element inside the boundary takes a `style` written in place, as an
object or as text. Lint reads that `style` for colour, so one whose property names are not written
out (`style={styles}`) is refused there. A library styled by CSS reads the theme as `var(--pm-…)`. One that takes colours and sizes in JavaScript reads them from `useThemeValues()`,
which returns new values when the pairing, the mode or the density changes. Controls and icons
beside the hosted component are still members, and no colour is written.
[rules.md](rules.md#rung-4-another-librarys-component) says what the boundary lifts and keeps.
`collectExceptions` and `hostedLibraries` from `@polymorph/rules/inventory` list the libraries an
app hosts, as `pnpm inventory` does in this repository.

## Bringing your own icons

An app draws every icon by its meaning: `<Icon name="delete" />`, or a member's `icon` prop.
Polymorph's house set draws each meaning with a lucide glyph ([icons.md](../design/icons.md)). A
brand that draws some meanings its own way, or needs meanings the house set does not have,
declares its drawings in an icon declaration beside its theme documents, `design/icons.json`:

```json
{
  "roles": {
    "delete": "icons/trash.svg",
    "search": "icons/search.svg"
  },
  "icons": {
    "damson": "icons/damson.svg"
  }
}
```

- **`roles` redraws house roles.** `<Icon name="delete" />`, and every member that draws `delete`,
  draws the brand's trash can. A role the declaration leaves out keeps the house glyph.
- **`icons` adds the brand's own names,** in lower kebab case: `<Icon name="damson" />`,
  `<Button icon="damson" label="Damson" />`. A house role belongs under `roles`.
- **Each path is an SVG file,** relative to the declaration. A drawing is on the 24 by 24 grid and
  paints only with `currentColor` or `none`, because its colour, stroke width and size are the
  theme's. It draws with `path`, `circle`, `ellipse`, `rect`, `line`, `polyline` and `polygon`, and
  no `transform`, `style`, `class` or script. A shape is painted as its file paints it: filled
  where the file names no `fill`, and stroked only where it gives a `stroke`, so an outline icon
  states `fill="none"` and `stroke="currentColor"` on its root. The compiler drops what an editor adds and the
  gateway already draws (the root's `width`, `fill="none"`, `stroke="currentColor"`, a `<title>`)
  and refuses the rest, and each fault names the file, the reason and the fix
  ([icons.md](../design/icons.md), rule 6). `design/examples/damson/` in this repository is a
  complete declaration.

Every web foundation and the elements look a name up in the brand set first and in the house set
otherwise, so nothing else changes. Register the set before the app renders: React, Vue, Svelte
and Angular read it as they draw, and do not draw again when it arrives later. Solid and the
elements draw again.

### With the Vite plugin

```ts
// vite.config.ts
polymorphTheme({
  systems: ['design/system.json'],
  palettes: ['design/palette.json'],
  icons: 'design/icons.json',
})
```

`virtual:polymorph/theme`, which the app already imports before it renders, imports
`virtual:polymorph/icons` first, and that module registers the drawings. The plugin also writes
`icons.d.ts` beside the declaration, which makes each name under `icons` an `IconRole`, so
`<Icon name="damson" />` type-checks and a misspelt name does not. The app's `tsconfig.json`
reads it only if its `include` holds the declaration's directory (`"include": ["src", "design"]`);
otherwise keep the declaration under `src/`. The plugin writes the file again only when the names
change. A drawing that breaks a rule fails the build, and in dev an edit to the declaration or to
any file it names reloads the page.

### With no Vite plugin

A Next.js or Angular app, or a test, writes the registration as a module with `polymorph icons`:

```sh
npx -y @metamorph-labs/polymorph@latest icons design/icons.json --out src/brand-icons.ts
```

```ts
// src/main.ts, before the app renders or bootstraps
import './brand-icons'
```

The module calls `defineIcons` from `@polymorph/engine` and declares the brand's own names, so
they type-check as with the plugin. Import it by a relative path: a bare specifier whose name
holds `icons` reads as an icon library to `polymorph/no-external-icons`. Write the module again
after the declaration or a drawing changes; without `--out`, `polymorph icons` checks the
declaration and writes nothing. In a Next.js app, import it in the root layout and in a client component the layout renders
(`app/theme.tsx` in [A Next.js app](#a-nextjs-app)). The server loads the server components'
modules and the client components' modules apart, each with its own copy of the engine, and the
browser loads a third. The layout's import registers the set for the server components, and the
client component's import registers it for the client members, on the server and in the
browser. With the layout's import alone, an `Icon` a server component renders draws the brand's
drawing, and every client member, such as a Button, draws the house glyph for a role and nothing
for one of the brand's own names. With the client component's import alone, it is the reverse:
the client members draw the brand's drawings, and a server component's `Icon` does not. Neither
half reports a hydration mismatch, because each member is drawn from the same set on the server
and in the browser. `pnpm gate:next` holds the arrangement with both imports
([verification.md](verification.md)). A test registers drawings with `defineIcons`
and empties the set after each test with `resetIcons` from `@polymorph/engine/testing`.

### On a page with no build

`--out` with a `.js` file writes JavaScript that imports `defineIcons` from the `polymorph.js`
beside it (`--from` names another file, such as `./polymorph-all.js`):

```sh
npx -y @metamorph-labs/polymorph@latest icons design/icons.json --out public/polymorph/brand-icons.js
```

```html
<!-- in place of <script type="module" src="polymorph/polymorph.js"></script> -->
<script type="module" src="polymorph/brand-icons.js"></script>
```

The module imports `polymorph.js`, which defines the elements, and registers the drawings in the
same step, so no element draws before the set is held. A page that keeps its own script tag for
`polymorph.js` and loads the module after it still draws the brand's icons, because an element
draws again when the set arrives; until it arrives, an icon of the brand's own draws nothing, and
the console says its name is not a role.

## The icons a page ships

A foundation holds a drawing for every house icon role, and a member looks a role up by its
name, so a bundler alone cannot tell which drawings a page draws. `polymorphTheme` can, in an
application's build with Vite and the React, Vue, Svelte or Solid packages. It reads each module
that stays in the build for the roles it names as strings (`<Icon name="delete" />`,
`icon: 'search'`, a JSON document of navigation entries), keeps those drawings in the page's
script, and writes the others into a chunk of their own. A page that draws a Button and a Dialog
then ships the few drawings its members name in place of all of them, about 5 kB less after
compression.

The reading errs towards keeping a drawing. A role is named wherever its name is a whole string
in a module of the application or of a member, and wherever a part of it up to a hyphen is
(`` `sort-${order}` `` keeps `sort-asc` and `sort-desc`). Modules of the frameworks' runtimes are
not read.

A role no module names is one that arrives as data while the page runs: a server sends
`"delivery"` and the page draws it. The first such role fetches the chunk, once, and the icon
draws when it arrives, a moment after the rest of the page. A fetch that fails (the device is
offline, or a release replaced the chunk a page left open names) is tried again after two
seconds and after four more, and then no more. The page reports no error, and every role its
code names is in the script and draws. An application whose icons mostly arrive as data keeps
every drawing in the script:

```ts
polymorphTheme({ systems: […], palettes: […], houseIcons: 'all' })
```

A server's build and the dev server always hold every drawing, so a page rendered on a server
has every glyph in its markup, and a hydration keeps it. In React, Vue and Solid, a glyph whose
drawing the browser has yet to fetch leaves the server's drawing in the `<svg>` as it hydrates,
reports no mismatch, and draws its own in its place when the fetch arrives. Where the fetch
fails, the server's drawing stays. A Svelte application mounts its root in place of hydrating
it ([A Svelte app](#a-svelte-app)), so such a glyph draws after its fetch there, as on any page
no server rendered.

A build keeps every drawing where it bundles the custom elements, whose pages name roles in
markup that no module holds, and where it bundles the run-time screen (`@polymorph/screen`,
which `ScreenView` draws with), whose screens name their icons in data a model writes. An
Angular application and a Next.js application are built without the plugin, and ship every
drawing.

A build that writes source maps maps the glyph table's module to no source, since the build
writes it. Every other position in the chunk maps as it did. The roles of every entry and
every chunk of one build are read together, so a build with several pages keeps in the one
table the roles any of them names.

## Right-to-left

A product in a right-to-left language says so once, with `dir="rtl"` on `<html>` (or on
`<body>`). Every member in every web framework follows it, the elements included. A recipe mirrors because it is
written in logical properties. A member also hands its direction to the substrate it is built
on, so the arrow keys, a Slider's track, a submenu's side and a Tabs strip turn with the page. A
member already on the page follows a change to the attribute.

The direction is the one `dir` says on the nearest element around the member, so a section that
says `dir="rtl"` in a left-to-right page turns the members inside it, and a member follows a
change to that attribute too. A direction set only in CSS is not read. A member that draws
everything in a layer over the page (Dialog, Drawer, Command, Lightbox, Tour) follows the
document. Each foundation exports `useDirection`, which returns the direction of the place an
element is in and keeps it current. On iOS and Android the members follow the platform's layout
direction.

## Routing

The vocabulary has no router. Link, `AppShell.NavItem`, Breadcrumbs, SectionNav, `List.Item`,
SiteHeader and SiteFooter draw real `<a href>` elements, so in an app without a router each click
loads a new page. An app with a client-side
router passes the same function as `onNavigate` to each of them. A click that would navigate the
current tab then calls `onNavigate(href)` instead, with the browser's navigation already stopped.
A click with a modifier key or another button, and a click on an `external` Link, stay the
browser's, so a reader can still open a link in a new tab
([link.md](../design/components/link.md#routing)). The root route renders one AppShell, which stays
mounted from page to page, and each route renders a page archetype inside it
([app-shell.md](../design/archetypes/app-shell.md#routing)).

The pagers take addresses too: Pagination's `getPageHref(page)`, and CursorPagination's
`previousHref` and `nextHref`. With them, each control that goes to another page is a real
`<a href>`, so a crawler reaches the list's later pages and a reader can open one in a new tab. A
click that would navigate the current tab calls the pager's own handler (`onPageChange`,
`onPrevious`, `onNext`) instead, with the browser's navigation already stopped, so the app changes
the page as it does without addresses. A click with a modifier key opens the address
([pagination.md](../design/components/pagination.md#behavior)). The plain click is the handler's
whether or not one is given. React requires the handlers. In Vue, Svelte, Solid and Angular, and
on a page written in HTML, a pager with addresses and no handler does nothing on a plain click,
so a page that only links listens and follows the address:
`pager.addEventListener('poly-next', () => location.assign(pager.nextHref))`.

With TanStack Router:

```tsx
import { Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { AppShell } from '@polymorph/react-ui'

/** The app's router, as every member link takes it. */
export function useRoute(): (href: string) => void {
  const navigate = useNavigate()
  return (href) => void navigate({ href })
}

export function Root() {
  const route = useRoute()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const pending = useRouterState({ select: (state) => state.status === 'pending' })

  return (
    <AppShell
      sidebar={
        <AppShell.NavItem
          icon="inbox"
          label="Tickets"
          href="/tickets"
          current={pathname.startsWith('/tickets')}
          onNavigate={route}
        />
      }
      transitionKey={pathname}
      pending={pending}
    >
      <Outlet />
    </AppShell>
  )
}
```

With React Router (`react-router` 7, or `react-router-dom` 6 with a data router):

```tsx
import { Outlet, useLocation, useNavigate, useNavigation } from 'react-router'
import { AppShell } from '@polymorph/react-ui'

export function useRoute(): (href: string) => void {
  const navigate = useNavigate()
  return (href) => void navigate(href)
}

export function Root() {
  const route = useRoute()
  const { pathname } = useLocation()
  const pending = useNavigation().state !== 'idle'

  return (
    <AppShell
      sidebar={
        <AppShell.NavItem
          icon="inbox"
          label="Tickets"
          href="/tickets"
          current={pathname.startsWith('/tickets')}
          onNavigate={route}
        />
      }
      transitionKey={pathname}
      pending={pending}
    >
      <Outlet />
    </AppShell>
  )
}
```

An app can give the router once instead, to `PageTransitions`, which mounts once around the
application: `<PageTransitions onNavigate={route}>`. A member that routes then hands it the clicks
its own `onNavigate` would take, and a member's own `onNavigate` still wins, in every web framework;
the members that read it are in
[page-transitions.md](../design/conventions/page-transitions.md#the-applications-navigation).

A page passes the same function to its own links: `<Link href={ticketHref} onNavigate={route}>`,
and `<Breadcrumbs items={trail} onNavigate={route} />` in the topbar or the page. The links between a
section's sibling pages are one member, which marks the page the reader is on:
`<SectionNav label="Identity sections" items={sections} current={sectionHref} onNavigate={route} />`.
The app passes `current`, because which paths belong to a section is the router's knowledge. In the other web frameworks the prop is that framework's event: `@navigate` in Vue (with
Vue Router's `router.push`), `onNavigate` in Svelte (SvelteKit's `goto`) and in Solid
(`@solidjs/router`'s `useNavigate()`), and `(navigate)` in Angular (`router.navigateByUrl`). The
SwiftUI and Compose members take `onNavigate` too, and call it where they would open the link.

## A site a server renders

A host that renders pages on the server (Astro, Next.js, Nuxt, SolidStart, Angular SSR) uses the
members of the framework it renders, not the elements. Those members render on the server, so the
page's first paint holds them at their final layout, and the browser hydrates them. An element
renders in the browser once `polymorph.js` has loaded, so on such a host the page shows each
element's written content, or nothing, and then moves when the script arrives. The elements are for
a page with no build and for HTML another system writes, and such a page that must read before its
script runs is prerendered ([Prerendering](#prerendering)).

| The host | The package | What the browser shows before script runs |
| --- | --- | --- |
| Next.js | `@polymorph/react-ui` | every member, rendered by the server and hydrated ([A Next.js app](#a-nextjs-app); `pnpm gate:next` builds one) |
| Astro, with `@astrojs/react`, `@astrojs/vue` or `@astrojs/solid-js` | `@polymorph/react-ui`, `@polymorph/vue-ui` or `@polymorph/solid-ui` | every member an `.astro` page renders. One with no `client:*` directive stays the server's HTML and loads no script; an island with `client:load` hydrates (`pnpm gate:astro` builds one with React) |
| Nuxt | `@polymorph/vue-ui` | every member, hydrated by Vue ([A Vue app](#a-vue-app)) |
| SolidStart | `@polymorph/solid-ui` | every member, hydrated by Solid ([A Solid app](#a-solid-app)) |
| Angular SSR | `@polymorph/angular-ui` | every member, hydrated with `provideClientHydration()` ([An Angular app](#an-angular-app)) |
| SvelteKit | `@polymorph/svelte-ui` | nothing on a route that holds members: the Svelte members render on the server but do not hydrate, so such a route sets `export const ssr = false` and mounts in the browser ([A Svelte app](#a-svelte-app)) |
| Rails, Django, Laravel, Express or any server that writes HTML itself, htmx, Turbo | the elements | the content each element's page wrote, as plain HTML; with `polymorph prerender`, each element's rendering |
| A static page with no build | the elements | as above |

A Svelte component on Astro with no directive is server HTML, as Svelte renders on the server
under Vite. An interactive Svelte island cannot hydrate, so it is `client:only="svelte"` and
renders nothing before script; no law builds either case. React, Vue and Solid hold every member's
server markup to its first render in a browser in each package's server-render law.

`polymorph init` reads the directory it writes into and the directories above it. Inside an Astro
project, or a Next.js, Nuxt, SolidStart, Angular SSR or SvelteKit one, it writes the framework the
project has when `--framework` is not given, and refuses `--framework elements` with the package to
use instead; `--force` writes the page with no build all the same, with a warning that points at
`polymorph prerender`.

### An Astro site

`pnpm gate:astro` builds an Astro site with the React integration (`scripts/astro-app/`) from the
published builds and holds what this section says ([verification.md](verification.md#the-astro-gate)).
It differs from a Vite application in three places.

**The theme is compiled at install time**, as for Next.js: `polymorph add theme:plain` writes the
compiled sheet, the base layer, the theme module and the pre-paint script under
`src/polymorph/themes/` ([A Next.js app](#a-nextjs-app)). The layout imports the theme module, which
Astro links in `<head>`, puts the pairing's attributes on `<html>`, and inlines the pre-paint script
first in `<head>`, so a stored mode applies before the first paint:

```astro
---
import '../polymorph/themes'
import { PREPAINT_SCRIPT } from '../polymorph/themes/prepaint'
---

<html lang="en" data-system="plain" data-palette="neutral">
  <head>
    <script is:inline set:html={PREPAINT_SCRIPT} />
    <meta charset="utf-8" />
  </head>
  <body><slot /></body>
</html>
```

A page with no island loads no script, and needs none to be themed. An island that changes the
mode or the pairing calls `installThemes()` from the theme module before it does.

**The server build bundles the `@polymorph` packages.** A member with no client directive is
rendered by the server build alone, and Astro links the stylesheets that build's modules import.
Node resolves a published member by the `node` condition, which imports no stylesheet, so without
this setting such a member renders with no styles:

```js
// astro.config.mjs
const server = {
  resolve: {
    noExternal: [/^@polymorph\//],
    conditions: ['module', 'development|production'],
  },
}

export default defineConfig({
  integrations: [react()],
  vite: { environments: { ssr: server, prerender: server } },
})
```

`prerender` is the environment Astro builds a static page in, and `ssr` the one for a page rendered
on request. `pnpm gate:astro` fails when a class the server's markup names has no rule in the
stylesheets the page links.

**A static member and an island are written the same way.** A component a page renders with no
directive is the server's HTML. One with `client:load` hydrates, and its members keep the boxes
the server drew. The Vue and Solid integrations are not built by any check.

## A Next.js app

The React packages run in Next.js's App Router, built by Turbopack or by webpack.
`pnpm gate:next` builds an App Router application (`scripts/next-app/`) from the published builds
and holds what this section says ([verification.md](verification.md#the-nextjs-gate)). The
application installs the packages in [Dependencies](#2-dependencies) and `next`. It differs from
a Vite application in where the theme is compiled, where it is installed, what a server
component may pass to a member, and one line of config for webpack.

**The theme is compiled at install time.** The engine's Vite plugin does not run in a Next.js
build, so `polymorph add` compiles the pairing into the repository:

```sh
npx -y @metamorph-labs/polymorph@latest add theme:plain
```

It writes the compiled sheet, the base layer, a theme module and the pre-paint script built for
the installed systems (`prepaint.ts`) under `src/polymorph/themes/`,
adds the system's font packages to `package.json`, and writes the lint fragments and links them
into the application's ESLint config ([Vendoring](#vendoring)). A Next.js application has no
`index.html` and no entry module, so the install leaves two steps to the root layout, and says
so:

```tsx
// app/layout.tsx, a server component
import type { ReactNode } from 'react'

import { TooltipProvider } from '@polymorph/react-ui'

import { PREPAINT_SCRIPT } from '../src/polymorph/themes/prepaint'
import { Theme } from './theme'

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-system="plain" data-palette="neutral" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
      </head>
      <body>
        <Theme />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  )
}
```

```tsx
// app/theme.tsx
'use client'

import { useEffect } from 'react'

import { installThemes } from '../src/polymorph/themes'

export function Theme() {
  useEffect(installThemes, [])
  return null
}
```

- `data-system` and `data-palette` name the pairing the install compiled, so the server's markup
  matches a theme block before any script runs.
- The pre-paint script is inline in `<head>`. It applies the reader's stored pairing, mode,
  density and motion before the first paint, and the system's `defaultMode` when no mode is
  stored: dark for a system that opens dark, and the device's setting for `system`. The install
  builds it from the installed systems into `prepaint.ts`, which imports nothing, so the server
  layout can import it. It writes attributes on `<html>` that the server did not render, and
  `suppressHydrationWarning` says so. The attribute covers that one element and nothing below it.
- The theme module is where the stylesheets enter the build: it imports the compiled sheet, the
  base layer and the fonts. A client component imports it, and Next.js links those stylesheets
  from every page under the layout. Do not import them in `app/layout.tsx` instead: a CSS import
  in application code is a `polymorph/no-app-css` report.
- `installThemes()` reads `document` and the stored choices, so it runs in an effect. It replaces
  a stored system or palette the install no longer has, applies the system's `defaultMode` to a
  reader who has not chosen one, and keeps a `system` mode following the device.
- A Tooltip needs a `TooltipProvider` above it, as in any React application. The provider is a
  client member, and a server layout renders it.

Each member in the installed vocabulary imports the vocabulary's copy of the base layer, and the
theme module imports the install's. The two hold the same rules, so the page reads the reset
twice and nothing changes.

**Server components and client components.** A member that holds state or reads the browser
carries `'use client'`, and the others (Stack, Heading, Text, Badge, Sparkline) do not. A server component imports either kind from `@polymorph/react-ui` and renders it, and the
member's stylesheet reaches the page in both cases. What a server component may pass is React's
rule, not polymorph's:

- Text, numbers, plain data and elements pass. An element may be another member: a FormField's
  control, a Dialog's or a Popover's `trigger`, a SettingsRow's `control`. The member reads the
  element it is passed, while the element's own module is still loading too.
- A compound member's parts (`Tabs.Content`, `Table.Row`, `Avatar.Group`, `AppShell.NavItem`) are
  readable in a server component.
- A function does not pass. A member that takes one is rendered from a client component of the
  application: a handler (`onClick`, `onValueChange`, `onNavigate`), a DataTable column's `cell`,
  a Menu item's `onSelect`. So is a member the application controls with its own state.

```tsx
// app/tickets/page.tsx, a server component: it loads the data
import { Tickets } from './tickets'

export default async function Page() {
  return <Tickets rows={await loadTickets()} />
}
```

```tsx
// app/tickets/tickets.tsx: the members that take functions
'use client'

import { Badge, DataTable, ListPage } from '@polymorph/react-ui'
import { useState } from 'react'

const none = { title: 'No tickets', description: 'Nothing is in the queue.' }

export function Tickets({ rows }: { rows: Ticket[] }) {
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set())
  return (
    <ListPage title="Tickets" empty={rows.length === 0} emptyState={none}>
      <DataTable
        label="Tickets"
        data={rows}
        columns={[
          { key: 'subject', header: 'Subject' },
          { key: 'status', header: 'Status', cell: (row) => <Badge>{row.status}</Badge> },
        ]}
        getRowId={(row) => row.id}
        selection={selection}
        onSelectionChange={setSelection}
        emptyState={none}
      />
    </ListPage>
  )
}
```

**webpack needs one line.** Turbopack follows a name through `@polymorph/react-ui`'s entry point
to the member's own module. webpack does that for a Next.js build only when the package is
listed:

```ts
// next.config.ts
import type { NextConfig } from 'next'

const config: NextConfig = {
  experimental: { optimizePackageImports: ['@polymorph/react-ui'] },
}

export default config
```

Without it a webpack build still renders correctly, and every page loads the JavaScript and the
CSS of the whole vocabulary.

**Routing.** `useRouter` from `next/navigation` gives the function the members' `onNavigate`
takes ([Routing](#routing)). It is a function, so the link is in a client component:

```tsx
'use client'

import { Link } from '@polymorph/react-ui'
import { useRouter } from 'next/navigation'

export function TicketLink({ href, subject }: { href: string; subject: string }) {
  const router = useRouter()
  return (
    <Link href={href} onNavigate={(to) => router.push(to)}>
      {subject}
    </Link>
  )
}
```

A Link without `onNavigate` is a plain `<a href>`, which a server component can render, and a
click on it loads a new document. The App Router's own route announcer also says the new page's
title on a page change, besides AppShell's move of focus to the page
([app-shell.md](../design/archetypes/app-shell.md#a11y)).

**The red rules.** `polymorph add` links `polymorph.eslint.mjs` into the flat config the
application has (`eslint.config.mjs` from `create-next-app`, or `eslint.config.js`), and its
application block reads every `.ts` and `.tsx` file, `app/` included. Keep Next.js's output out
of it:

```js
// eslint.config.mjs
import polymorph from './polymorph.eslint.mjs'

const config = [...polymorph, { ignores: ['.next/', 'next-env.d.ts'] }]

export default config
```

## A Vue app

The members the Vue framework map (`design/frameworks/vue.json`) marks native ship for Vue as
`@polymorph/vue-ui`, single-file components generated from the member descriptions in
[shells.md](shells.md) and built on `@polymorph/vue` (the icon gateway, motion and the theme),
with the same engine, recipes and red rules; a member the map marks absent names there what it
lacks. [frameworks.md](frameworks.md) has the React-to-Vue mapping: a prop keeps its name, `onFoo`
is the event `@foo`, a node-typed prop is the slot `#foo`, and `children` is the default slot.

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --framework vue
```

`init --framework vue` writes the app above in Vue: `vue`, `@polymorph/engine`, `@polymorph/vue`
and `@polymorph/vue-ui` as dependencies, `@vitejs/plugin-vue` beside the engine's Vite plugin, a
`vue-tsc` typecheck, an `App.vue` container and the welcome screen emitted as `Welcome.vue`. Its
`package.json` installs `@polymorph/vue` and `@polymorph/vue-ui` as aliases of
`@metamorph-labs/polymorph-vue` and `@metamorph-labs/polymorph-vue-ui`, published beside the React
packages by `pnpm publish:packages`.

By hand, the Vite config adds the Vue plugin before the theme plugin:

```ts
import { polymorphTheme } from '@polymorph/engine/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(),
    polymorphTheme({ systems: ['src/theme/plain.json'], palettes: ['src/theme/neutral.json'] }),
  ],
})
```

and the lint config reads `.vue` files with `vue-eslint-parser`, a dev dependency, so the red rules
govern templates too:

```js
// eslint.config.js
import polymorph, { allRules, parser } from '@polymorph/rules/eslint'
import vueParser from 'vue-eslint-parser'

export default [
  {
    files: ['src/**/*.vue'],
    plugins: { polymorph },
    languageOptions: { parser: vueParser, parserOptions: { parser, extraFileExtensions: ['.vue'] } },
    rules: allRules,
  },
]
```

`fixableRawControls` is left out: its fixes write TSX. The rule that removes a `class` or `style`
from a member works in a template without it. A screen emits as a single-file component with
`pnpm emit <spec.json> <out.vue>` or the MCP tool `emit_screen` with a `.vue` path, and
`polymorph add --framework vue` vendors members as single-file components
([frameworks.md](frameworks.md#vendoring-vue-members-polymorph-add---framework-vue)).

An app that renders on a server (Nuxt, or Vite's server rendering) renders every member there and
hydrates it in the browser with no mismatch; `packages/vue-ui/server-render.test.ts` holds both for
every states fixture entry. The published package has a `node` copy that imports no stylesheet, so
Node loads it. An overlay renders through `<Teleport to="body">`, and a server render returns a
teleport's markup apart from the application's (`teleports.body` on the render's context). Vue
hydrates it from the start of the body, so a server places it there, before the application's
root. Nuxt does. A hand-written server writes it there itself:

```ts
const context: SSRContext = {}
const html = await renderToString(app, context)
const body = `${context.teleports?.body ?? ''}<div id="app">${html}</div>`
```

## A Svelte app

The members `design/frameworks/svelte.json` marks native ship for Svelte 5 as
`@polymorph/svelte-ui`, components generated from the same member descriptions and built on
`@polymorph/svelte`, with the same engine, recipes and red rules. A prop keeps its React name and
type: a callback is the prop `onFoo`, a node-typed prop is the snippet `foo`, and `children` is the
content between a member's tags ([frameworks.md](frameworks.md#from-react-to-svelte)).

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --framework svelte
```

`init --framework svelte` writes the app above in Svelte: `svelte`, `@polymorph/engine`,
`@polymorph/svelte` and `@polymorph/svelte-ui` (aliases of `@metamorph-labs/polymorph-svelte` and
`@metamorph-labs/polymorph-svelte-ui`) as dependencies, `@sveltejs/vite-plugin-svelte` beside the
engine's Vite plugin, a `svelte-check` typecheck, an `App.svelte` container and the welcome screen
emitted as `Welcome.svelte`.

By hand, the Vite config adds `svelte()` before the theme plugin, and the lint config reads
`.svelte` files with `svelte-eslint-parser`, a dev dependency, so the red rules govern the markup
too:

```js
// eslint.config.js
import polymorph, { allRules, parser } from '@polymorph/rules/eslint'
import svelteParser from 'svelte-eslint-parser'

export default [
  {
    files: ['src/**/*.svelte'],
    plugins: { polymorph },
    languageOptions: {
      parser: svelteParser,
      parserOptions: { parser, extraFileExtensions: ['.svelte'] },
    },
    rules: allRules,
  },
]
```

`fixableRawControls` is left out: its fixes write TSX. A screen emits as a Svelte component with
`pnpm emit <spec.json> <out.svelte>` or the MCP tool `emit_screen` with a `.svelte` path, and
`polymorph add --framework svelte` vendors members as Svelte components
([frameworks.md](frameworks.md#vendoring-svelte-and-solid-members)). The Svelte packages publish
their components as source under the `svelte` export condition, so the app's Svelte compiles them.

An app that renders on the server has two limits. A member that reads its slot as it is made mounts
the slot to read it (FormField, ChatThread and Avatar.Group read what it holds; Badge, CodeBlock,
Markdown and StreamingText read its text), and a mount inside a hydration reads the server's markup
as its own. So the app mounts its root in the browser instead of hydrating it. SvelteKit hydrates by
default, so a SvelteKit app sets `export const ssr = false` on the routes that render members, and
such a route sends no member's markup from the server. The limit is not confined to the members
named here, because Badge is inside many others. No law holds a hydration. And
outside Vite, FormField, ChatThread, Badge, CodeBlock, Markdown and StreamingText render on the server as if
their slots were empty, and so do the members built on them; under Vite the server render reads
their slots first ([shells.md](shells.md#the-svelte-renderer)). The server-render law holds each
member's server markup, under Vite, to its first render in a browser.

## A Solid app

The members `design/frameworks/solid.json` marks native ship for Solid as `@polymorph/solid-ui`,
built on `@polymorph/solid`, with the same engine, recipes and red rules. A prop keeps its React
name and type, a node-typed prop takes a `JSX.Element`, and a component reads its props as
`props.foo` without destructuring them ([frameworks.md](frameworks.md#from-react-to-solid)).

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --framework solid
```

`init --framework solid` writes the app above in Solid: `solid-js`, `@polymorph/engine`,
`@polymorph/solid` and `@polymorph/solid-ui` (aliases of `@metamorph-labs/polymorph-solid` and
`@metamorph-labs/polymorph-solid-ui`) as dependencies, `vite-plugin-solid` beside the engine's Vite
plugin, a `tsc` typecheck with Solid's JSX types (`"jsx": "preserve"`,
`"jsxImportSource": "solid-js"`), an `App.tsx` container and the welcome screen emitted as Solid's
`Welcome.tsx`. Both Solid packages publish a `solid` condition (JSX source, which the app's
compiler builds), a compiled DOM form for `browser` and `import`, and a server form for `node`.

By hand, the Vite config adds `solid()` before the theme plugin, and the lint config tells the
rules its TSX is Solid's, so `class` and `classList` read as class props, `onclick` and `on:click`
as handlers, and a raw `<button>` is fixed as `Button` from `@polymorph/solid-ui`:

```js
// eslint.config.js
import polymorph, {
  allRules,
  fixableSolidControls,
  parser,
  solidSettings,
} from '@polymorph/rules/eslint'

export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { polymorph },
    languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    settings: solidSettings,
    rules: { ...allRules, ...fixableSolidControls },
  },
]
```

A file that imports `solid-js` reads as Solid without the settings. A screen emits as Solid TSX
with `pnpm emit <spec.json> <out.tsx> --framework solid` or the MCP tool `emit_screen` with
`framework: "solid"`, and `polymorph add --framework solid` vendors the Solid members
([frameworks.md](frameworks.md#vendoring-svelte-and-solid-members)).

An app that renders on a server (SolidStart, or Vite's server rendering) renders every member
there: `packages/solid-ui/server-render.test.ts` renders every states fixture entry in Node. Its
compiler reads the packages' `solid` condition, the JSX source, and compiles it for the server and,
hydratable, for the browser; the packages' own `browser` and `node` builds are not hydratable. A
browser hydrates every member: the same law hydrates each entry's markup and compares the result
with a mount of the same entry. One limit remains. A plain element, not a member, that a member
creates and does not draw (a child past Avatar.Group's `max`) throws in Solid's development build
([shells.md](shells.md#the-solid-foundation-polymorphsolid)).

## An Angular app

The members `design/frameworks/angular.json` marks native ship for Angular 22 as
`@polymorph/angular-ui`, standalone components generated from the same member descriptions and
built on `@polymorph/angular`, with the same engine, recipes and red rules. A prop is an input of
its React name and type (`label="Save"`, `[gap]="4"`, and a boolean always bound,
`[iconOnly]="true"`). A callback `onFoo` is the output `foo` (`(click)="save()"`). A node-typed
prop is content marked `slot="foo"`, and `children` is the content between a member's tags. A
member is listed in the component's `imports` and written by its selector (`<pm-button>`)
([frameworks.md](frameworks.md#from-react-to-angular)).

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --framework angular
```

`init --framework angular` writes the app above in Angular. Its dependencies are `@angular/core`,
`@angular/common`, `@angular/compiler`, `@angular/platform-browser`, `rxjs`, `tslib`,
`@polymorph/engine`, and `@polymorph/angular` and `@polymorph/angular-ui` (aliases of
`@metamorph-labs/polymorph-angular` and `@metamorph-labs/polymorph-angular-ui`). It adds
`@analogjs/vite-plugin-angular` beside the engine's Vite plugin, compiling ahead of time, and
TypeScript 6.0, which Angular's compiler requires. The typecheck is
`ngc -p tsconfig.json --noEmit` with `strictTemplates`. The app also gets an `app-root` container
in `src/app.ts`, bootstrapped without zone.js, and the welcome screen emitted as the standalone
component `src/screens/welcome.ts`. Both Angular packages publish Angular Package Format flat
modules (`dist/fesm2022`) with partial declarations, which the build links as it links Angular's
own packages.

The vocabulary's base layer is a stylesheet of its own, `@polymorph/angular-ui/base.css`, because
the Angular CLI compiles no stylesheet a module imports. A Vite app imports it from the entry after
the theme module. An Angular CLI app lists it in `angular.json`'s `styles`. For the same reason an
Angular CLI app installs the package and vendors nothing: a vendored member imports its recipe as a
CSS Module, which only the Vite build compiles
([frameworks.md](frameworks.md#vendoring-angular-members)).

By hand, the Vite config adds `angular({ tsconfig: './tsconfig.json', jit: false })` before the
theme plugin. The lint config reads every module as Angular, extracts each component's inline
template with `@angular-eslint/eslint-plugin-template`, and reads templates with
`@angular-eslint/template-parser`. Both are dev dependencies, and with them the red rules govern
the templates too:

```js
// eslint.config.js
import polymorph, { allRules, angularSettings, parser } from '@polymorph/rules/eslint'
import angularTemplate from '@angular-eslint/eslint-plugin-template'
import templateParser from '@angular-eslint/template-parser'

export default [
  {
    files: ['src/**/*.ts'],
    plugins: { polymorph },
    languageOptions: { parser },
    processor: angularTemplate.processors['extract-inline-html'],
    settings: angularSettings,
    rules: allRules,
  },
  {
    files: ['src/**/*.html'],
    plugins: { polymorph },
    languageOptions: { parser: templateParser },
    settings: angularSettings,
    rules: allRules,
  },
]
```

`fixableRawControls` is left out: its fixes write TSX. A screen emits as a standalone component with
`pnpm emit <spec.json> <out.ts>` or the MCP tool `emit_screen` with a `.ts` path. Its inputs are
signal inputs, callbacks included, so a container passes a callback as a function that keeps `this`
(`[onStart]="start"`, with `start` an arrow function). `polymorph add --framework angular` vendors
the Angular members into a Vite app ([frameworks.md](frameworks.md#vendoring-angular-members)).

An app that renders on a server (`@angular/ssr`, or `@angular/platform-server` by hand) renders
every member there and hydrates it in the browser with `provideClientHydration()`, which keeps the
server's elements. `packages/angular-ui/server-render.test.ts` holds both for every states fixture
entry, compiled ahead of time through Vite. No law builds an application with the Angular CLI's
server build.

## A page with no build

The members `design/frameworks/elements.json` marks native ship as custom elements in
`@polymorph/elements-ui`, for a page written in HTML: a static page, a template another system
renders (Rails, Django, Laravel), or a page htmx or Turbo swaps. A host that renders a framework on
the server, Astro among them, uses that framework's members instead
([A site a server renders](#a-site-a-server-renders)). Each element (`<poly-button>`)
renders the generated Solid member into itself, so the elements are a distribution of the Solid
rendering, with the same recipes and the same behaviour, and not a second set of decisions. A prop
is an attribute in kebab case, data a JSON attribute, a node-typed prop a child with `slot="foo"`,
and a callback the event `poly-foo` ([frameworks.md](frameworks.md#from-react-to-elements)). The
elements need Chrome 125, Safari 17.4 or Firefox 126, because each element is marked with a custom
state (`:state()`).

```sh
npx -y @metamorph-labs/polymorph@latest init my-site --framework elements
```

`init --framework elements` copies the files the page loads into `public/polymorph/` (`--dir`
names another static directory), compiles the theme sheet, and writes an example page and
`polymorph.json` ([frameworks.md](frameworks.md#a-page-with-no-build-polymorph-init---framework-elements)).
The files are `dist/cdn/` of the published elements vocabulary,
`@metamorph-labs/polymorph-elements-ui`, which `pnpm build:packages` writes. `init` copies them,
so the page serves them itself, and `polymorph update` copies them again.

A page has no `package.json`, so nothing installs the tools beside it. The MCP server its
`.mcp.json` names downloads them with `npx` the first time a client starts it, which can take
longer than the client waits. Run the tools once before then, and `npx` keeps them:

```sh
npx -y @metamorph-labs/polymorph@^<version> --help
```

### From a CDN

jsDelivr and unpkg serve `dist/cdn/` of each release on npmjs.com, so a page can load the
elements with no download and no `init`:

```html
<html lang="en" data-system="plain" data-palette="neutral">
  <head>
    <script src="https://cdn.jsdelivr.net/npm/@metamorph-labs/polymorph-elements-ui@<version>/dist/cdn/prepaint.js"></script>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@metamorph-labs/polymorph-elements-ui@<version>/dist/cdn/polymorph.css" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@metamorph-labs/polymorph-elements-ui@<version>/dist/cdn/themes/plain.css" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5.3.0/index.css" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5.3.0/index.css" />
    <script type="module" src="https://cdn.jsdelivr.net/npm/@metamorph-labs/polymorph-elements-ui@<version>/dist/cdn/polymorph.js"></script>
  </head>
```

- **Pin the exact version.** `<version>` is one release, such as the one
  `npm view @metamorph-labs/polymorph-elements-ui version` prints. A range (`@1`) or no version
  at all lets the CDN hand the page a new release its author has not tried, and changes the bytes
  an integrity hash was computed from.
- **unpkg serves the same paths** at
  `https://unpkg.com/@metamorph-labs/polymorph-elements-ui@<version>/dist/cdn/`.
- **`themes/<system>.css` is a house system with its default palette,** which
  `<html data-system data-palette>` names. Another pairing, or a theme of the page's own, needs
  the sheet `init` compiles (`theme.css`). The fonts the system names load from jsDelivr too, at
  the versions the registry ranges them.
- **Subresource integrity covers one file.** An `integrity` attribute, with
  `crossorigin="anonymous"`, makes the browser refuse a file whose bytes differ from the hash.
  `polymorph.js` imports each member's chunk by a relative address when the member first renders,
  and an import carries no integrity, so those chunks are held only by the pinned version. A page
  that wants every file checked loads `polymorph-all.js` in its place, which holds every member in
  one file under one hash. A hash is `sha384-` and the output of
  `curl -s <address> | openssl dgst -sha384 -binary | openssl base64 -A`.

### The page

```html
<!doctype html>
<html lang="en" data-system="plain" data-palette="neutral">
  <head>
    <script data-polymorph="prepaint">/* the prepaint script, inline */</script>
    <link rel="stylesheet" href="polymorph/polymorph-base.css" />
    <link rel="stylesheet" href="polymorph/theme.css" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5.3.0/index.css" />
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5.3.0/index.css" />
    <script type="module" src="polymorph/polymorph.js"></script>
  </head>
  <body>
    <poly-stack gap="5" p="6">
      <poly-heading>Orders</poly-heading>
      <poly-button variant="solid" tone="accent" label="New order"></poly-button>
    </poly-stack>
  </body>
</html>
```

- **The stylesheets are linked by the page,** before the elements are defined.
  `polymorph-base.css` holds the base layer and the elements' own rules; `theme.css` holds the
  pairing. A member's recipes are stylesheets beside its chunks. Its definition starts the whole
  ordered set in parallel with the member's code, and the member waits for them before its elements
  render, so a page fetches the recipes of the members it draws and no member paints unstyled. A
  page that links `polymorph.css` in place of `polymorph-base.css` has every
  recipe in one file, and its chunks fetch no stylesheet. A page that loads `polymorph-all.js`, or
  that is served under a policy that refuses a stylesheet a script adds, links `polymorph.css`. A
  chunk fetches no stylesheet the page already links, as a prerendered page links its members'
  ([Prerendering](#prerendering)), and waits for one that has not loaded.
- **The prepaint script runs first in `<head>`,** inline or as `<script src="polymorph/prepaint.js">`,
  so a stored mode, system or palette applies before the first paint. `<html data-system
  data-palette>` names the pairing the page wears. The script is built with each house system's
  `defaultMode`, so a page that wears `terminal` opens dark for a reader who has not chosen a
  mode. `polymorph.js` and `polymorph-all.js` hand the theme runtime the same modes as they run
  (`hydrateMode`), so a `<poly-mode-switch>` shows what the page wears: Dark on a page wearing
  `terminal`, System on a page wearing a system that follows the device, and the reader's choice
  once they have made one. While the preference is System, the page follows the device's mode
  when it changes. A system the house catalogue does not hold follows the device in the script
  and in the switch. Under a Content Security Policy that allows no inline script, the page loads
  `prepaint.js` or lists the inline script's hash
  ([content-security-policy.md](content-security-policy.md#a-page-with-no-build)).
- **`polymorph.js` is a module script.** It defines every `poly-*` tag at once and loads each
  member's definition and implementation the first time one of its elements renders, so a page
  loads the members it uses. Each stage names its static dependencies directly, bounding the
  first-render graph at six request rounds even when a member composes others. `polymorph-all.js`
  loads every member in one file. A module script does not load from a `file://` URL, so the page
  is served.
- **The page's own module script imports from the same file.** Both scripts export `restore`,
  `toast`, `loadAgentBridge`, `loadScreen` and `defineIcons`, and nothing else a page needs:
  `import { restore, toast } from './polymorph/polymorph.js'`. A module script runs after the
  elements' script it follows, so the tags are defined when it runs. `defineIcons` registers a
  brand's own drawings ([Bringing your own icons](#on-a-page-with-no-build)).
- **A screen a model writes is a `<poly-screen>`.** It draws a `polymorph-screen/1` document from
  its `text` (a model's answer while it streams), its `spec` or a `<script type="application/json">`
  child, and dispatches `poly-action` when a member calls one of the document's actions. With `polymorph.js`, the renderer
  is fetched by the first `<poly-screen>` on the page, and a page that writes none fetches none of
  it. `loadScreen()` resolves to `drawScreen`, `checkScreen`, `runtimeCard`, `outputContract` and
  `parsePartial` ([run-time-screens.md](run-time-screens.md#a-page-with-no-build)).
- **An agent reads and operates the page through a bridge the page loads.** `<html
  data-agent="on-call">` registers the bridge's tools with the browser's WebMCP API at load and
  fetches the bridge on the first call; `data-agent="eager"` fetches it at load. Without the
  attribute nothing registers and nothing more is fetched, because exposing a page to an agent is
  the application's decision. A page that asks a person to confirm a destructive action creates
  its bridge itself: `loadAgentBridge()` resolves to the agent bridge, which lists the members the
  elements render and runs their actions, and a page that does not call it does not fetch the
  bridge ([agents.md](agents.md#a-page-with-no-build)).
- **The console reports what an element could not read.** An attribute whose text is not what
  its prop takes (`value="lots"` on a Progress) is reported as a warning that names the element
  and the attribute, and the prop is unset. The members' own warnings are reported the same way.
  The red rules do not read HTML, so these warnings are the check a page written in HTML has, and
  the files report them on every page.
- **The page links the stylesheet of every font its system names.** Nothing else loads them: the
  no-build files hold no fonts, and a page with no build installs no package. A font the page does
  not link draws in a fallback font, and once the page has loaded, `polymorph.js` and
  `polymorph-all.js` warn in the console for each one, naming its Fontsource package and the
  stylesheet's address on jsDelivr. `theme validate` lists the packages a system and palette need,
  and `<package>/index.css` is each one's stylesheet. `plain` names Geist and Geist Mono, which
  the example links.

An app with a build installs `@polymorph/elements` and `@polymorph/elements-ui` under the aliases
in [Registry access](#1-registry-access) and imports the elements:

```js
import '@polymorph/elements-ui/controls/Button' // defines <poly-button>, with what Button composes
import '@polymorph/elements-ui'                 // or every element at once
```

An element's module brings its member's recipe, compiled with the reach-through forms an element
needs, and the base layer, the host rule and the rules for an element that has not rendered,
through `@polymorph/elements`; the app links a theme sheet as a page does. An app that would rather
load each member when it is first used imports the no-build files as modules
(`import '@polymorph/elements-ui/cdn/polymorph.js'`, with `@polymorph/elements-ui/cdn/polymorph.css`
linked), and its bundler keeps their chunks.

### Rendering in the client

An element renders its member in the browser, once its tag is defined and its member's code has
loaded. The page's markup is what the server sends. Until an element renders, the page shows the
content it wrote between the tags as plain HTML, and an element with attributes only
(`<poly-button label="Save">`) shows nothing. A page that must read at its final layout before
then is prerendered ([Prerendering](#prerendering)). `polymorph-base.css`
and `polymorph.css` hold rules for an element that has not rendered, defined or not: the content of a closed overlay stays
hidden, and a table's or a list's parts lay out as the elements they render. Nothing else is
hidden, so the text stays readable if the script fails. An element and the elements inside it wait
for each other's code, so the outer one renders first and holds the inner ones; one slow chunk
holds the elements around it.

A member that holds block content is not written inside a `<p>`: the parser closes the `<p>` at
the first block element and leaves the member empty. A table is written `<poly-table>` with its
part elements (`<poly-table-row>`, `<poly-table-cell>`), never `<table>`, because the parser moves
an unknown element inside `<table>` out of it; tabular data reads better as a `DataTable`'s
`columns` and `rows`.

### Prerendering

`polymorph prerender` writes each element's rendering into the page, so the page reads at its final
layout before `polymorph.js` runs, and each element renders its member in place once it has:

```sh
npx -y @metamorph-labs/polymorph@^<version> prerender public/index.html --write   # or --out dist
```

A server that writes each response calls the same function, from the tools package installed in
the server's project:

```js
import { prerender } from '@metamorph-labs/polymorph/prerender'

const html = await prerender(page, { report: (entry) => log(entry) })
```

It renders each element's Solid member on the server, reading the element's attributes, JSON and
slotted children as the element reads them, with the members inside it rendered in its slots. The
element keeps its attributes and gains `data-poly-prerendered`; its children become the member's
rendering, after a `<!--poly-rendering-->` comment that marks them as one, and the children the
page wrote move into its `data-poly-authored` attribute. An
attribute the member takes off the element (`id`, `title`, an `aria-*` prop) is kept as
`data-poly-held-<name>`. The rest of the page is written back as it was, and prerendering a
prerendered page writes the same page.

In the browser, the page's stylesheets draw a prerendered element as they draw one that has
rendered. When the element renders, its member renders from the children the attribute holds and replaces the
server's rendering in the same task, so no frame paints between the two. The static-page check
measures every member's box and styles before `polymorph.js` runs and after, on each engine, and
finds them the same ([verification.md](verification.md#the-static-page-check)).

- **What is left as written.** A closed overlay (Dialog, Drawer, Popover, HoverCard) at the page's
  top level, a structural part outside its container, and `<poly-screen>`, which draws a document a
  model writes, render as they do on any page. Each is reported with the reason.
- **The stylesheets.** A page that links `polymorph.css` has every recipe, and gets no link. A
  page whose `<head>` links `polymorph-base.css` gets, after that link, a
  `<link rel="stylesheet" data-polymorph="sheet">` for each stylesheet its prerendered members
  need, each member's after those of the members it renders, at an address beside the base link's
  (`polymorph/chunks/Button-<hash>.css`), so the members paint with their recipes before
  `polymorph.js` runs. A second run takes out the links it wrote and writes the ones the page needs
  now. A chunk fetches none of them again. A member the server leaves as written, a closed overlay
  among them, loads its stylesheet with its chunk, as on any page. The links are in the page's HTML,
  so a policy that refuses a stylesheet a script adds does not refuse them.
- **A fragment's stylesheets.** A fragment has no `<head>` and gets no link. Its report holds one
  entry `{ kind: 'sheets', sheets }`, the paths of its members' stylesheets in the directory of the
  no-build files, in the order they apply, which the page that holds the fragment links after
  `polymorph-base.css` (the CLI prints them as a line). `sheets.json` in the same directory names
  each tag's stylesheets, for a server that links them itself.
- **What it reports.** One line for each element left as written, a fault for a tag no element
  defines and for an attribute its prop cannot read, which exit 1 and leave the element as written,
  and a warning for each member's own warning. It warns when the page's `<head>` links neither
  `polymorph-base.css` nor `polymorph.css`, or lacks a theme sheet or a prepaint script that runs
  before the first paint. It inlines no stylesheet.
- **Elements inside another.** An element in another element's slot renders inside it with no tag
  of its own, so the recipes' rules that relate a member to the one inside it apply before the
  script runs. The tag returns when the element around it renders, so a script that looks one up by
  its tag or its `id` runs after that, or listens on the document. An element inside another keeps
  its tag, marked `data-poly-prerendered`, when its own `hidden`, `class`, `style`, `dir` or `lang`
  decides how it draws.
- **Ids.** The ids the members generate (a field's, and the label's `for` that names it) start with
  `poly-` and a hash of what the page wrote, so two different fragments prerendered apart and placed
  in one page do not share an id, and a page prerendered again keeps its ids. A server that places
  the same fragment more than once in a page passes each an `idPrefix` of its own
  (`prerender(fragment, { idPrefix: 'order-7-' })`): a letter, then letters, digits, `-` and `_`.
  Once an element renders, its member's ids are the browser's.
- **What a reader does before the script runs.** When the element renders, its member's rendering
  takes what the reader did to the server's: the text in a text field or a text area, a checkbox
  or a radio checked or cleared, the options chosen in a `<select>`, the element that has the focus,
  and the selection in a text field. Each control is matched by its `name` (a checkbox's or a
  radio's with its `value`) when one control alone in the member's rendering has it, and otherwise
  by its place among the rendering's controls, and only to a control of the same kind. A field takes
  its text through an `input` event, and a `change` event when the reader has left it; a checkbox or
  a radio is clicked; a select takes `input` and `change`. The member reads them as a person's
  input, so it reports the change (`poly-change`), and a value the page set on the element follows
  it. A file chosen in a file input, a hidden input, an IME composition in progress and the scroll
  position are not carried. A Checkbox, a Select or a Switch draws no native control, so a reader
  changes nothing in one before the script runs.
- **What a server cannot know.** A property set from script, a listener added by a script (as
  against `listens`), and what a member measures in the browser (the line under a selected tab, a
  chart's size) apply when the member renders.
- **A snapshot or a morph.** `restore()` puts the server's markup back, so a Turbo or htmx snapshot
  of a prerendered page is the prerendered page. A morph (Turbo's, idiomorph's) that gives an
  element that has rendered the server's rendering again leaves the `<!--poly-rendering-->`
  comment first, and the element renders its member again from `data-poly-authored`, as the morph
  left it. A swap that gives it other children, with no such comment first, is the page's content:
  the member renders from it. A morph that does not leave the comment first is not told apart from
  a change to the member's own nodes; a page whose morphs do that replaces the element whole
  (`hx-swap="outerHTML"`) or keeps it out of the morph (`data-turbo-permanent`).

### Events and listeners

A member's callback is a `poly-*` event on its element: `poly-click`, `poly-change`,
`poly-open-change`. Its `detail` is the callback's first argument. It bubbles, so a listener on the
document hears every element, and htmx's `hx-trigger="poly-change"` and Alpine's `@poly-change`
listen as they listen to any event. A native event keeps its meaning and bubbles as well: `click`
on `<poly-button>` is the native click, and `poly-click` is the member's.

```html
<poly-select name="priority" label="Priority" value="low"
  options='[{"value":"low","label":"Low"},{"value":"high","label":"High"}]'></poly-select>
<script type="module">
  const select = document.querySelector('poly-select')
  select.addEventListener('poly-change', (event) => console.log(event.detail, select.value))
</script>
```

A controlled prop follows the reader. After its change event the element sets its own property to
the new value, so `select.value` reads what the reader chose, unless a listener calls
`event.preventDefault()`, which keeps the value the page set.

Some members ask whether their caller handles an event: a Banner shows its dismiss button only
while `poly-dismiss` is heard, and a Link hands its navigation to the page while `poly-navigate`
is heard and follows its `href` otherwise. An element knows
of a listener added with its own `addEventListener`. A page that listens by delegation, or adds its
listener before the element is defined, names the events in `listens` instead:
`<poly-banner listens="dismiss">`.

A listener can hand the member a promise with `event.waitUntil(promise)`, while the event is
dispatched. The member waits for every promise its listeners handed it, so a ConfirmDialog stays
open and pending while the page saves:

```js
dialog.addEventListener('poly-confirm', (event) => event.waitUntil(save()))
```

### What is set from script only

A value with no text form is a property, set from a script once the element is defined: a render
prop (`table.rowDetail = ({ row }) => node`), a function (`field.validate`, `getRowId`,
`formatValue`, Pagination's `getPageHref`), a ref (`controlRef`), a node inside data, and data whose type holds a function,
such as a messages catalogue with plural functions (Pagination's, DataTable's, a chart's), whose
English defaults apply until a script sets one. A property is the prop's camel-case name
(`iconOnly`, `ariaLabel`), and it never writes its attribute back.

A JSON item that leaves out a callback its type requires is completed by the element: a Menu item
with no `onSelect` dispatches `poly-select` on the Menu when it is chosen, with `detail`
`{ item, index }` (and `value` where the member passes one, a checkbox entry's `checked`), so a
Menu written in HTML works with a listener and no script per item. Where the member's own event
has that name, the item's event takes the prop's name too: List.Item's own `onSelect` is
`poly-select`, so a `<poly-list-item>`'s `trailing-actions` dispatch
`poly-trailing-actions-select`, with the action in `detail.item`.

A node field of an object prop is a child with a dotted slot name: `slot="topbar.leading"` fills
AppShell's `topbar.leading`.

A prop named as a method every element inherits has no property, so the method keeps working on the
element and only its attribute sets the prop: Diff's `before` and `after` are attributes, and
`diff.before(node)` is still `ChildNode.before()`. A prop named as an accessor (`id`, `title`,
`ariaLabel`) keeps its property, which replaces the element's own.

A controlled prop the page never set leaves the member uncontrolled, as an absent prop leaves a
React member, and its property reads the value the member last reported. Once the page sets a
value, by attribute or property, the element follows the reader as above.

### Forms

A member renders its own form controls, which post as a native control posts: a text field is an
`<input>` or `<textarea>` with its `name`, and a Select, a Checkbox or a DatePicker writes a hidden
`<input>`. The elements are in the light DOM, so a `<form>` around them posts them. The elements are
not form-associated (`ElementInternals`), because each member's own input already posts and a
second value would post twice. An overlay's panel renders at the end of `<body>`, so a form that
belongs in a Dialog goes inside the Dialog's content.

A member that holds a value takes a `name`, and posts under it:

| Member | What it posts under its `name` |
| --- | --- |
| A text field, a Select, a Combobox, a DatePicker, a Rating, a SegmentedControl, a single Slider | one value |
| Checkbox, Switch | its `value`, or `on`, while it is checked |
| CheckboxGroup, ToggleGroup, a ChoiceCard that takes several | one input for each chosen value, in the options' order |
| MultiSelect, TagInput | one input, its values joined by commas |
| A range Slider | the low end, then the high end |
| DateRangePicker | the start, then the end, each as `YYYY-MM-DD` |
| SignaturePad | its strokes as JSON text, and an empty string while nothing is drawn |

The three behaviours below hold in every web framework. The form law
(`packages/conformance/src/form.ts`) runs a reset and a disabled fieldset on each member in each
one, the reset once by a pressed button and once by `form.reset()`, and the required case on
each member a FormField tells that it is required. No law reads this table against the members.

**A reset.** `form.reset()`, or a `<button type="reset">`, puts back the value each member was
drawn with: its `value` when the page gave one, else its default, else empty. The member reports
it as one change (`onChange`, or the `change` event of an element), so a page that holds the value
hears the reset and can follow it. A member that already holds its first value reports nothing.
A RadioGroup, a single ChoiceCard and a single Listbox report a chosen value, so one drawn with
nothing chosen goes back to nothing chosen and reports nothing. A reset that a listener cancels
with `preventDefault()` resets no member, with one exception. In React, a Checkbox, a Switch, a
RadioGroup, a SegmentedControl, a single ChoiceCard, a Select, a NumberInput and a Combobox are
reset by the library they are built on (Radix or React Aria), which listens on the form and so
runs before a listener that cancels: those members reset all the same. A FileUpload holds no
value of its own, so a reset leaves the files to the page.

**A disabled fieldset.** A member inside `<fieldset disabled>` is disabled as if it had its own
`disabled`: it looks disabled, takes no focus and no press, tells an agent it is disabled, and
posts nothing. It follows the fieldset when the attribute is set or removed later. A member in the
fieldset's first `<legend>` stays enabled, as a native control there does. The browser disables
native controls by this rule, and the member applies it to its parts that are not native controls.
Outside React, a NumberInput in that legend is the exception: its machine reads the fieldset
without the legend rule, so its field is disabled there.

**Required.** `required` draws the marker and tells assistive technology the field is required
(`aria-required`). It does not stop a native submit: no member writes the native `required`
attribute, so the browser shows no message of its own and `form.checkValidity()` is true. The page
or its server decides what is missing and gives the field its `error`, which draws the message
where the design puts it and names it for a screen reader. A page that wants the browser to stop
the submit checks its fields in a `submit` listener and calls `preventDefault()`.

### Content the page changes

An element observes its own children. A node the page adds before or after the member's rendering
(htmx's `beforeend`) joins the slot its `slot` attribute names. The member reads that slot again,
and each `poly-*` element the slot still holds keeps its rendering: a field among them keeps its
text and its focus, and only the nodes that arrived render. A slot that holds one element is read
as a list of one, so a node added beside it goes after it. A swap that replaces the element's
children (htmx's `innerHTML` on the element) renders the member again from the new ones. An
`outerHTML` swap disconnects the old element, which disposes its member, and connects a new one.
Attributes the server sends again are read again, and a morphing swap keeps the element, because
its host marker is a custom state and not an attribute the swap would remove.

A page snapshot saves the rendered document: Turbo's cache and htmx's history store the page's
`innerHTML`, and an element restored from one would read its member's rendering as its children.
`restore()` puts back the children the page wrote and disposes the member, so a snapshot saves the
page's markup. Each element has the method, and `polymorph.js`, `polymorph-all.js` and
`@polymorph/elements-ui` export `restore(root)` for a whole tree:

```js
import { restore } from './polymorph/polymorph.js'

document.addEventListener('turbo:before-cache', () => restore(document))
document.addEventListener('htmx:beforeHistorySave', () => restore(document))
```

A snapshot saved without it renders each member inside its own rendering when it is written back.

The content of a closed overlay is not in the document, as in React: `getElementById` finds
nothing in a closed Dialog's body.

### The rules and the tools

The red rules do not read HTML, so no rule checks a page: `polymorph check` leaves it unread and
says so. A page writes no `class` or `style` on an element and no raw `<button>` or `<input>`; an
element draws no box, and an inherited property in its `style` reaches the member's content. The
MCP tools take `framework: "elements"`: `get_system_card` returns the elements card, and
`validate` checks a screen spec against the elements vocabulary. No screen is emitted for the
elements ([frameworks.md](frameworks.md#the-tools-in-elements)).

## An iOS app

A new app starts from the iOS starter, which the published tools write with your app's name and
bundle identifier:

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --platform ios --id com.yourcompany.myapp
open my-app/MyApp.xcodeproj
```

`init` writes `platforms/ios/Starter` ([native.md](native.md#a-starter-app-on-ios)): an Xcode
project for the app and its UI test, and a package with the app's code, its unit test and the red
rules' plugin. `--name` names the app (by default the directory's name, as `MyApp`), which names
the project, its targets and scheme, the library (`MyAppKit`) and the types. A name whose Swift
module the iOS or macOS SDK ships is refused, because the two would hide each other (`Home` makes
`HomeKit`). `--id` is the bundle identifier; without it the app has `com.example.<name>`, which no
store accepts. `Package.swift` names Polymorph by this repository's URL, `from:` the release of
the command line that wrote it. The starter is written against the members of the release that
carries it, so an app the tools at version X write builds against X and later releases. From a
checkout between releases, the starter may use what the last release lacks; raise the version in
`Package.swift` to the next release once it is out. [tooling.md](tooling.md#init) lists every
rewrite.

The rest of this section adds Polymorph to an app that exists. The SwiftUI members ship in one
Swift package with two libraries for iOS 17 and macOS 14 or later: `PolymorphTokens`, every house
pairing as a `PMTheme`, and `PolymorphUI`, the members. The package is not on a registry. An app adds it by this repository's URL, and SwiftPM takes the
version from the release tag (`v1.0.18` is version 1.0.18). SwiftPM names a URL dependency after
the repository, so the package is `polymorph`:

```swift
// Package.swift
dependencies: [.package(url: "https://github.com/metamorph-labs/polymorph", from: "1.0.18")],
targets: [
  .target(
    name: "App",
    dependencies: [
      .product(name: "PolymorphTokens", package: "polymorph"),
      .product(name: "PolymorphUI", package: "polymorph"),
    ]
  )
]
```

In Xcode, choose **File › Add Package Dependencies…**, enter the repository's URL and pick a
version rule. SwiftPM clones the whole repository and builds only the two libraries, from the
`Package.swift` at its root. The tags before `v1.0.18` have no `Package.swift` at the root.

An app that already holds a checkout of this repository, or a git submodule of it, can depend on
`platforms/ios` by path instead: `.package(path: "../polymorph/platforms/ios")`, or **Add Local…**
in Xcode. SwiftPM names a path dependency after its directory, so that package is `ios`. Both
offer the same libraries over the same sources.

The app installs one pairing at its root and composes members, which read it from the
environment:

```swift
import PolymorphUI

PMBadge(props: .init(children: status, icon: .time))

// At the app's root:
RootView().pmTheme(.terminal_petrol)
```

A member keeps its web name with a `PM` prefix and takes its spec's props as one generated value
(`PMBadgeProps`). A member the iOS platform map marks absent (Command, HoverCard, Tooltip) has no
rendering; its entry names the substitute, and the system card for `ios` leaves it out. The
defaults a spec names for text (a dialog's "Close") are looked up in the app's own string
catalog, so the app translates them there.

A screen is written as a spec whose `platform` is `ios` and emitted as SwiftUI, at the root of the
app's repository: `npx -y @metamorph-labs/polymorph@latest emit <spec.json> <View>.swift`, or the
MCP tool `emit_screen` with a `.swift` path. A Swift package or an Xcode project with no
`package.json` takes the `.swift` screens and nothing else ([tooling.md](tooling.md#the-project)),
and from a checkout `pnpm emit <spec.json> <View>.swift` writes to any path. The file holds the screen's model, its
actions and a stateless view; the app owns navigation, state and asynchronous work
([native.md](native.md), `design/native/screen-contract.md`). A tenant's theme known only at run
time reaches the device as a token document, which `PMTheme(tokenDocument:)` reads
([native.md](native.md#how-a-tenant-theme-reaches-a-device)).

The red rules for the app's own Swift come with the package: add
`plugins: [.plugin(name: "PolymorphLint", package: "polymorph")]` to the app's target, or the
plugin under the target's **Run Build Tool Plug-ins** in Xcode, and each build reports a colour, a
font, a length, a platform control or a gesture the vocabulary owns at its line
([native.md](native.md#the-red-rules-on-ios-and-android)).
[`platforms/ios/README.md`](../platforms/ios/README.md) has the rest.

## An Android app

A new app starts from the Android starter, which the published tools write with your app's name,
application id and Kotlin package:

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --platform android --id com.yourcompany.myapp
cd my-app && ./gradlew :app:assembleDebug
```

`init` writes `platforms/android/starter` ([native.md](native.md#a-starter-app-on-android)) with the
Gradle wrapper of `platforms/android` beside it. `--name` names the app (by default the directory's
name, as `MyApp`): the Gradle project, the label and the window theme. `--id` is the application
id; without it the app has `com.example.<name>`, which no store accepts. `--package` is the Kotlin
package and namespace, the application id when it is left out. `app/build.gradle.kts` names
Polymorph at the release of the command line that wrote it, and Gradle fetches it from JitPack.
The build needs a JDK 17 or later and an Android SDK, named by `ANDROID_HOME` or by `sdk.dir` in
`local.properties`. As on iOS, the starter is written against the members of the release that
carries it, so an app the tools at version X write builds against X.
[tooling.md](tooling.md#init) lists every rewrite.

The rest of this section adds Polymorph to an app that exists. The Compose members ship in one
Gradle build, `platforms/android`: `:tokens`
(`dev.polymorph.tokens`, plain Kotlin, every house pairing as a `PMTheme`) and `:ui`
(`dev.polymorph.ui`, the members, on Compose Multiplatform with `jvm` and `android` targets).
JitPack builds it from this repository's release tags, as `jitpack.yml` says, so an app depends on
it as on any library, at the tag of the release:

```kotlin
// settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}

// app/build.gradle.kts
dependencies {
    implementation("com.github.metamorph-labs.polymorph:tokens:v<version>")
    implementation("com.github.metamorph-labs.polymorph:ui:v<version>")
}
```

JitPack builds a tag the first time an app asks for it, which takes some minutes, and serves the
same files from then on. Each module carries Gradle module metadata, so an Android app resolves
the Android library and a desktop app the `jvm` one. JitPack builds a tag or a commit that holds
`jitpack.yml`; a commit is named by its short id in place of the tag. An app can also include the
build from a checkout of this repository, or a git submodule of it, pinned to a release tag,
where the modules keep their own coordinates:

```kotlin
// settings.gradle.kts
includeBuild("../polymorph/platforms/android")

// app/build.gradle.kts
dependencies {
    implementation("dev.polymorph:tokens")
    implementation("dev.polymorph:ui")
}
```

Either way the app compiles against API 37. An app that includes the build also gives its Gradle
and Kotlin daemons a 4 GB heap, because the member module compiles in the app's build there. An app
that takes JitPack's build receives the compiled modules and needs no larger heap
([`platforms/android/README.md`](../platforms/android/README.md) says why).

The app provides one pairing at its root and composes members, which read it from the
composition:

```kotlin
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.ProvidePMTheme

ProvidePMTheme(PMThemes.terminal_petrol) {
    PMBadge(children = status, icon = PMIconRole.Time)
}
```

`ProvidePMTheme` also gives Material 3 the pairing, so a Material component the app composes
where no member draws one, such as the navigation bar, wears it too. A member the Android platform map marks absent (the chart members, Command,
HoverCard, Tooltip) has no rendering; its entry names the substitute, and the system card for
`android` leaves it out. A member the map marks native that `packages/native/src/kotlin-pending.ts` lists
has its generated props and no composable, because no Compose rendering draws it. The app provides what belongs to it
through composition locals: its translations of the spec's default strings (`LocalPMStrings`), an
image loader (`LocalPMImageLoader`), a file picker (`LocalPMFilePicker`) and an image encoder
(`LocalPMImageEncoder`, which writes ImageEditor's framed image in its file type).

A screen is written as a spec whose `platform` is `android` and emitted as Compose, at the root of
the app's Gradle build: `npx -y @metamorph-labs/polymorph@latest emit <spec.json> <path>/<Screen>.kt`,
or the MCP tool `emit_screen` with a `.kt` path. A Gradle build with no `package.json` takes the
`.kt` screens and nothing else ([tooling.md](tooling.md#the-project)), and from a checkout
`pnpm emit <spec.json> <Screen>.kt` writes to any path.

The red rules for the app's own Kotlin are a third module, `lint`, at the same tag:
`lintChecks("com.github.metamorph-labs.polymorph:lint:v<version>")` in the app module's
dependencies, or `lintChecks("dev.polymorph:lint")` with the build included. Android Studio shows
each finding in the editor, and `./gradlew lint` fails on one
([native.md](native.md#the-red-rules-on-ios-and-android)).
[`platforms/android/README.md`](../platforms/android/README.md) has the rest, and
[native.md](native.md) has the members and the emitter.

## Dart tokens

Polymorph has no Flutter renderer. `platforms/dart` is the tokens as a Dart package,
`polymorph_tokens`, with no dependencies, for a Flutter app or any Dart program that reads the
same decisions:

```yaml
dependencies:
  polymorph_tokens:
    path: ../polymorph/platforms/dart
```

[`platforms/dart/README.md`](../platforms/dart/README.md) maps each value to Flutter's types and
shows the git dependency form.

## Developing polymorph and a product together

To try an unreleased change in a React product, link the packages in place of the release. Inside this
repository `exports` point at source, so your bundler compiles the checkout directly:

```sh
# all three, so there is one engine
pnpm link ../polymorph/packages/engine ../polymorph/packages/react ../polymorph/packages/react-ui
# back to the release
pnpm unlink @polymorph/engine @polymorph/react @polymorph/react-ui
```

Linking covers these three. A linked `packages/rules` resolves to TypeScript source, and Node,
which loads your `eslint.config.js`, cannot import it. To try an unreleased red rule, install a
packed build instead: in the checkout, `pnpm --filter @polymorph/rules build`, then `pnpm pack` in
`packages/rules` (it applies `publishConfig`, so the package points at `dist/`), then
`pnpm add -D <the .tgz>` in your app. Put the alias back afterwards.

With Vite, also allow the dev server to read the checkout:
`server: { fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../polymorph'] } }`. Do not
commit a link. A product builds against releases.

A linked `@polymorph/react` resolves `react` from this repository's workspace, so TypeScript reads
its React types from this repository's `@types/react` and your code's from your app's copy. A
type from one copy is a different type from the same type in the other. A member compiled in your
app that passes its ref to a foundation hook then fails to typecheck, for example TS2345 on
`useControlRef`'s ref in a vendored `Input.tsx`. Map `react` to your app's copy in the tsconfig
that compiles your source, so a ref or an element type is one type on both sides:

```jsonc
// tsconfig.json (or tsconfig.app.json), in compilerOptions
"paths": {
  "react": ["./node_modules/@types/react"],
  "react/*": ["./node_modules/@types/react/*"]
}
```

A release brings one copy of the types, so the mapping is not needed once the link is removed.

## Vendoring

`polymorph add` copies members into your repository and sets up the rules for them:

```sh
npx -y @metamorph-labs/polymorph@latest add button dialog theme:pastel
```

It writes the members' source under `src/polymorph/` (`--dir` to change), a shared
`base.css`, `polymorph.eslint.mjs` and `polymorph.stylelint.mjs` config fragments to spread into
your own configs (with the token list and the theme's [values](#6-the-red-rules) the rules check
against), and `polymorph.json`, the manifest that records what was installed and the hash of
every file. It adds the packages it needs to your `package.json`: `@polymorph/engine`
(the rules' peer, and the runtime a theme's `index.ts` imports) and whatever the members and the
theme's fonts need as dependencies, `@polymorph/react` as a dependency when it vendors members
(they import it), and `@polymorph/rules` (the config fragments load it) as a dev dependency. A
theme or palette on its own adds the engine and the rules and not `@polymorph/react`. Install them
as above. You do not install `@polymorph/react-ui`, because you own that code.

Each package is written at the range this repository's manifests declare for it. With
`--framework`, the framework's foundation takes the place of `@polymorph/react`, and the foundation
and the packages its members import are written at that framework's own ranges, read from its
foundation and vocabulary manifests (`vendor.frameworks.<framework>.packages` in the registry). A
Solid install writes each Zag machine at the exact version of the Solid foundation's
`@zag-js/core`, because the foundation runs every machine on that core. A Vue, Svelte or Angular
install writes a caret range.

Each member's recipe is copied beside it: `controls/button.module.css` next to
`controls/Button.tsx`. In this repository a member imports its recipe from the recipes package
(`@polymorph/recipes/controls/button.module.css`). The install rewrites that import to the
relative path (`./button.module.css`), so you do not install `@polymorph/recipes` either. The
rewrite is the only change an install makes to a vendored file, and `polymorph diff` compares
your copy with the rewritten file.

| Command | What it does |
| --- | --- |
| `polymorph add <item…>` | vendor members (`button`), ladder primitives (`bespoke`, `density-scope`, `tone-scope`), a theme (`theme:pastel` — a system, its default palette and its fonts) or a palette (`palette:orchid`) |
| `polymorph diff` | what you have changed in your copy, and what has changed here |
| `polymorph update` | re-vendor the files you have not touched and recompile the installed themes; `--force` overwrites ones you have. A vendored member your code imports, which no member the manifest lists brings any more, is kept and added to the manifest's `components`, and a renamed system or palette moves to its new name ([tooling.md](tooling.md)) |
| `polymorph theme validate\|emit\|schema` | admit your own system and palette from the terminal |

A theme install compiles every installed pairing to CSS at install time, so nothing derives a
theme in the browser and any bundler can serve the result. Under `<dir>/themes/`:

| File | What it is |
| --- | --- |
| `systems/<name>.json`, `palettes/<name>.json` | the vendored system and palette documents — yours to edit |
| `theme.css` | every installed system with its own default palette |
| `pairings/<system>--<palette>.css` | each other pairing's sheet, with a small loader module `pairings/<system>--<palette>.ts` beside it |
| `index.ts` | imports the base layer, the fonts and `theme.css`; uses only `@polymorph/engine/runtime`; exports `installThemes()` (the install patches your entry to call it) and `ensurePairing(system, palette)`, which returns a Promise to await before switching to a pairing. Hydration's catalogue carries each system's `defaultMode`. In development `installThemes()` also warns in the console for each font the worn system names that the page has not loaded |
| `prepaint.ts` | exports `PREPAINT_SCRIPT`, the pre-paint script built with each installed system's `defaultMode`, which the install also inlines in `index.html`, and `PREPAINT_HASH`, the hash source a Content Security Policy's `script-src` allows it by ([content-security-policy.md](content-security-policy.md)) |

The sheets are generated. After editing a vendored system or palette, run `polymorph update` to
recompile them from your copies. An edit that breaks a law fails the update with the law's own
message. `polymorph update --force` puts the shipped documents back and compiles the sheets from
them.

An application that installs its themes from a module of its own, instead of calling
`installThemes()`, sets `"appInstallsThemes": true` in `polymorph.json`. `add` and `update` then
leave its entry as it is. Without the field, each install that has a system or palette adds the
import and the call to the entry again.

`update` keeps a vendored file whose bytes differ from what it installed, because that is how it
recognises your edit. A formatter run over the vendored copies therefore makes each file it
reformats read as yours, and `update` stops updating it. Keep your formatter off the vendored
directory, and off the generated lint fragments, which every install rewrites:

```gitignore
# .prettierignore
polymorph.*.js
src/polymorph/**
```

With another `--dir`, ignore that directory instead of `src/polymorph`.

Your vendored copy is yours to edit, but it must stay vendorable: the ESLint fragment lets it
import `@polymorph/react`, `@polymorph/engine` and its own siblings, and nothing else.
[tooling.md](tooling.md) covers the CLI in full.

## Testing your screens

A screen test renders the screen, finds its members by role and accessible name, and acts on them
the way a person does. A test that reads a screen's source text checks neither what renders nor
what a person can do with it, so it passes when the screen is broken.
`@polymorph/engine/testing` gives the test a real theme:

```ts
import { installTestTheme, fixedWidthHost } from '@polymorph/engine/testing'

installTestTheme()               // installs a real pairing (pastel × amethyst, light) on <html>
const host = fixedWidthHost(480) // a host of definite width, so 1fr tracks and 100% resolve
```

A member that lays itself out by its container's width, such as a Grid or an archetype, renders
into the host: `render(ui, { container: fixedWidthHost(480) })`.

### In Vitest's browser mode

Computed styles exist only where the members' stylesheets load, which is a browser. Vitest's
browser mode runs each test file in Chromium through Playwright. Add `vitest`,
`@vitest/browser-playwright` and `@testing-library/react` as dev dependencies, and install
Chromium once with `pnpm exec playwright install chromium`. Vitest reads `vitest.config.ts` in
place of `vite.config.ts`, so the file repeats the React plugin and the single copy of React. It
also needs `polymorphTheme(…)` when a module under test imports `virtual:polymorph/theme`. With
the plugin there, `import 'virtual:polymorph/theme'` in a test installs the app's own default
pairing, in place of `installTestTheme()`:

```ts
// vitest.config.ts
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
})
```

A test of the welcome screen `polymorph init` writes:

```tsx
// src/screens/Welcome.test.tsx
import { installTestTheme } from '@polymorph/engine/testing'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { Welcome } from './Welcome'

beforeAll(() => {
  installTestTheme()
})
afterEach(cleanup)

it('hands Start to its container', async () => {
  const onStart = vi.fn()
  render(<Welcome status="Ready" onStart={onStart} />)

  expect(screen.getByRole('heading', { level: 1, name: 'Welcome' })).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(onStart).toHaveBeenCalledOnce()
})

it('takes the button height from the theme', () => {
  render(<Welcome status="Ready" onStart={() => {}} />)
  const start = getComputedStyle(screen.getByRole('button', { name: 'Start' }))

  expect(start.blockSize).toBe(start.getPropertyValue('--pm-control-height-md').trim())
})
```

Assert a computed style against the token it comes from, not against a pixel value, because a
member's appearance comes from the pairing. The second test holds under any pairing and density.
`afterEach(cleanup)` unmounts each render. Testing Library cleans up by itself only when
`afterEach` is a global, which in Vitest takes `globals: true`.

### Layout faults

`measureLayout` from `@polymorph/engine/testing` measures the page a test rendered into, with the
measure `pnpm layout` runs over the system's own pages ([layout.md](layout.md#how-layout-claims-are-checked)).
It reports a page or region that scrolls sideways, text a box cuts, a figure broken across lines,
a control a box hides, a small control beside another, two members that touch, a button a column
stretches far past its label, a region that draws nothing, and a control whose focus mark cannot be
seen. Each fault names its element and gives the numbers. Text a member
shortens with an ellipsis is listed apart, in `truncated`, because the member does it by design.
The measure needs layout, so it runs in Vitest's browser mode and not under jsdom. A test sets
the window's size with `page.viewport` and renders the screen with the data the product shows,
such as its longest currency and its longest words:

```tsx
// src/screens/Budget.test.tsx
import { installTestTheme, measureLayout } from '@polymorph/engine/testing'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { Budget } from './Budget'
import { longestFigures } from './fixtures'

beforeAll(() => {
  installTestTheme()
})
afterEach(cleanup)

for (const [width, height] of [
  [375, 812],
  [1280, 800],
]) {
  it(`lays out at ${width}px with no fault`, async () => {
    await page.viewport(width, height)
    render(<Budget budget={longestFigures} />)

    const { faults } = await measureLayout({ stat: 'Stat', 'donut-chart': 'DonutChart' })
    expect(faults).toEqual([])
  })
}
```

The argument maps the name a member writes on its root (`data-member`) to the member's name, so
a fault says `dd "¥158,460" in Stat`. Without it, a fault names the member by what its root writes,
`stat`. The measure moves keyboard focus through every control to measure each focus mark, and
puts focus back afterwards, so call it after the actions the test makes and before it reads where
focus is.

### Lost focus

Focus is lost when the element that has it leaves the page and nothing moves into its place: a
dialog that closes after its trigger was removed, a step that replaces the field that had focus,
a row removed by its own button. The browser puts focus on the document's body, and a keyboard
user starts again from the top of the page. `focusAfter` from `@polymorph/engine/testing` runs an
action, waits for focus to settle, and returns the element that has it. It throws when focus is
on the body once the wait is over:

```tsx
import { focusAfter } from '@polymorph/engine/testing'

it('keeps focus in the list when a member is removed', async () => {
  render(<Team members={two} />)

  const focused = await focusAfter(() =>
    userEvent.click(screen.getByRole('button', { name: 'Remove Ana' })),
  )
  expect(focused).toBe(screen.getByRole('list', { name: 'Team' }))
})
```

A member gives focus back a frame or a task after the change that causes it: an overlay once it
has closed, an archetype once the new page is drawn. So `focusAfter` reads focus after two frames,
and while focus is on the body it reads again on each frame for a second (`{ timeout }` changes
it). Each member's role and name, and where its contract says focus goes when it opens and
closes, are on the docs site's Testing page. `polymorph component <Name>` prints the same for one
member under `Find it in a test`, with the query that finds each part, and the MCP tool
`get_component` answers it as `find`.

### Overlays

A Dialog, a Menu, a Select's list or a tooltip opens a frame or a task after the press that asks
for it, plays its entrance, and then takes focus. It closes the same way, and gives focus back
once its exit has played. A test that reads the overlay, or `document.activeElement`, straight
after the press reads a state the overlay is passing through, and passes or fails by timing.
`overlayOpenedBy` runs the action and waits until a dialog, menu, listbox or tooltip that was not
on the page before it is drawn, has ended its entrance and holds focus (or focus stays on the
control that names it, as a combobox keeps it), and returns it. `overlayClosedBy` runs the action
and waits until every overlay that was open has gone and focus is back on an element outside them,
and returns that element. Each throws, with what it found, when the overlay has not settled after
two seconds (`{ timeout }` changes it):

```tsx
import { overlayClosedBy, overlayOpenedBy } from '@polymorph/engine/testing'

it('opens the invite dialog and gives focus back to its trigger', async () => {
  render(<Team members={two} />)
  const invite = screen.getByRole('button', { name: 'Invite' })

  const dialog = await overlayOpenedBy(() => userEvent.click(invite))
  expect(dialog).toHaveAccessibleName('Invite a teammate')

  const focused = await overlayClosedBy(() => userEvent.keyboard('{Escape}'))
  expect(focused).toBe(invite)
})
```

### Toasts between tests

Each framework keeps its toasts in one store for the page, so a toast one test raises is still
there when the next test mounts its viewport. `resetToasts` takes every toast away at once,
whatever framework raised it, without calling any toast's `onDismiss`:

```tsx
import { resetToasts } from '@polymorph/engine/testing'
import { afterEach } from 'vitest'

afterEach(resetToasts)
```

### Accessibility

`accessibilityFaults` runs [axe](https://github.com/dequelabs/axe-core) over the page, or over the
element it is given, and returns one line for each rule the page breaks: the rule, what it asks,
how many elements break it and the first of them. `axe-core` is an optional peer of the engine:
install it beside the tests (`npm install --save-dev axe-core`). The engine imports it only when
the check runs, so a suite that never calls it does not need it.

```tsx
import { accessibilityFaults } from '@polymorph/engine/testing'

it('has no accessibility fault with the invite dialog open', async () => {
  render(<Team members={two} />)
  await overlayOpenedBy(() => userEvent.click(screen.getByRole('button', { name: 'Invite' })))

  expect(await accessibilityFaults()).toEqual([])
})
```

The check leaves out two axe rules, listed in `ACCESSIBILITY_SKIPPED`. `color-contrast` is measured
by the theme laws in every pairing and both modes, and axe reports a disabled member's text, which
WCAG exempts. `aria-hidden-focus` fires whenever a Dialog, Drawer or Sheet is open, because the
page it hides still holds buttons, and axe cannot see the focus trap that keeps them out of reach.
A test of one member rather than a whole page also passes
`{ skip: ['region', 'page-has-heading-one'] }`, the rules that ask what a page has.

### Under jsdom

A suite under jsdom needs no browser: add `jsdom` as a dev dependency and set
`test: { environment: 'jsdom' }` beside the React plugin. Vitest hands `@polymorph/react-ui` to
Node there (and under happy-dom), where a member's stylesheet import resolves to an empty module,
so every member computes as unstyled. The test above runs with two changes: `fireEvent.click` from
`@testing-library/react` in place of `userEvent`, which needs a browser, and no assertion on a
computed style. It still checks the structure, the roles and names, and what each action calls.
