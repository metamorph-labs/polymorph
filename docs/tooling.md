# Tooling

<!-- Sections of this page, kept by `pnpm docs:index` from its headings.
- At a glance
- One registry, thin fronts
- The registry and the system card: Generating it; Where its facts come from; What the registry contains; The system card
- The CLI: Running it; `init`; What `add` accepts; What `add` does; `polymorph.json`; `diff`; `update`; `theme validate | emit | schema`; `icons`; `check`; The verbs that ask the MCP tools; Looking up: `card`, `search`, `component`, `axes`, `plan`; Checking: `validate` and `render`; Writing: `fix` and `emit`; Writing: `prerender`; Themes: `theme propose` and `theme link`; Screens: `screen link`; Design projects: `project check` and `project new`; Agents: `mcp` and `agents`
- The MCP server: The tools that read; Code checked against the registry; Seeing a screen: `render_screen`; The tools that write; The live tools: working in Studio; The project; Registering it with a client
- The screen spec: The format: `polymorph-screen/1`; Validation; Emitting TSX; Emitting SwiftUI and Compose; Where screens live; The agent loop
- The samples app: Sample pages; Relay; Hosted components
- The docs site
- Adding members and auditing exceptions
-->

This page covers the tools around the component library: the generated registry and system card,
the CLI that vendors components into another repository, the MCP server that answers agents, the
screen spec format and its emitter, the samples app and the docs site.

A few terms used throughout:

- The **vocabulary** is the closed set of components polymorph ships; a **member** is one
  component in it. Members are grouped into **tiers**: `structure`, `controls`, `overlays`,
  `layout`, `charts`, `ai` (the conversation), `archetypes` (whole-page layouts), plus `Icon`.
- A **system** decides how a product is built (eight design axes, the font slots, defaults). A
  **palette** decides its colours. A **pairing** is one of each, set on `<html>` as `data-system`
  and `data-palette`. [theming.md](theming.md) covers them.
- A **red rule** is a lint rule (ESLint or Stylelint) that fails the gate. A **law** is a test that
  enforces a design claim. The **exception ladder** is the five lawful ways to deviate from the
  vocabulary. [rules.md](rules.md) covers all three.
- A **states fixture** is a member's `*.states.tsx` (`*.states.ts` in Vue and Angular,
  `*.states.svelte` in Svelte): every state it can be in. The completeness law renders it in each
  framework, and the docs site's galleries render React's.

## At a glance

| Command | What it does | Code |
| --- | --- | --- |
| `pnpm registry` | Builds `registry/registry.json`, its JSON Schema and the system card | `packages/registry/bin/registry.js` |
| `pnpm polymorph <command>` | The CLI: `init`, `add`, `diff`, `update`, `theme`, `check`, and a verb for each MCP tool (`card`, `search`, `component`, `axes`, `plan`, `validate`, `fix`, `emit`, `render`, `theme propose`, `theme link`, `screen link`, `project check`, `project new`) and `mcp`, the server | `packages/cli` |
| `pnpm mcp` | The MCP server, over stdio | `packages/mcp` |
| `npx -y @metamorph-labs/polymorph@<range> <command>` | The CLI and the MCP server (`mcp`) from the published package, in any repository, with no checkout | `packages/tools` |
| `pnpm emit <spec.json> [out.tsx \| out.vue \| out.svelte \| out.ts \| out.swift \| out.kt]` | Validates a screen spec and emits TSX (Solid's with `--framework solid`), a Vue or Svelte single-file component, an Angular standalone component, SwiftUI for a spec for `ios`, or Jetpack Compose for a spec for `android` | `packages/spec` |
| `pnpm agents` | Writes the plugin for coding agents (`plugins/polymorph/`), its marketplaces and `packages/tools/server.json`; `--check` compares, `--icons` draws the icons | `scripts/agents.mjs` |
| `pnpm emit:theme <system> <palette> [out.css]` | Emits one pairing's stylesheet, for inspection | `scripts/emit-theme.mjs` |
| `pnpm dev`, `pnpm dev:docs` | The docs site, with Studio at `/studio` and every member's gallery | `apps/docs` |
| `pnpm dev:samples` | The samples app: Relay, the sample pages and the hosted components | `apps/samples` |
| `pnpm site` | Builds the docs site and writes every page as static HTML, for a static host | `scripts/site.mjs` |
| `pnpm new:member <Name>` | Scaffolds a new member and wires it in | `packages/react-ui/bin/new-member.mjs` |
| `pnpm inventory` | Lists every declared exception; fails on an undeclared one | `packages/rules/bin/inventory.js` |

## One registry, thin fronts

The **registry** is the one machine-readable description of the system: every member, its props,
its files, the theme catalogue, the red rules and the exception ladder. It is generated from
source, so it cannot disagree with the code.

The tools on this page get the vocabulary from the registry and nowhere else. The CLI, the MCP
server, the spec validator, the docs site and Studio only reformat what the registry says. None of them derives a fact about a member itself, because that
would create a second source of truth. `thin-front.test.ts` in `packages/cli/src/` and
`packages/mcp/src/` enforces this: neither package may read `design/`, open the vocabulary's
source, or load the TypeScript compiler.

## The registry and the system card

### Generating it

```sh
pnpm registry
```

`packages/registry/bin/registry.js` builds the registry from the working tree and validates it
against its own schema. If the document fails the schema, the script exits non-zero and writes
nothing. Otherwise it writes:

| File | Contents |
| --- | --- |
| `registry/registry.json` | The catalogue, schema id `polymorph-registry/1` |
| `registry/registry.schema.json` | The JSON Schema (draft 2020-12) of that document |
| `registry/system-card.md` | The system card — the vocabulary compressed for an agent's context window |
| `apps/docs/src/fonts.gen.ts`, `apps/samples/src/fonts.gen.ts` | Each app's font-loader map, derived from the systems' font slots |
| `packages/screen/src/vocabulary.gen.ts` | The run-time core's vocabulary table: what the spec validator and the run-time card read of the registry, in a compact form ([run-time-screens.md](run-time-screens.md)) |

All of it is **generated and gitignored**. Nothing in `registry/` is committed, so there is no
copy in git that can go out of date and no freshness test is needed. The vocabulary table ships
inside `@polymorph/screen`'s build, so `packages/screen/src/parity.test.ts` holds the file on disk
to what the registry builds from the tree, and fails before a stale table is published. It is all
regenerated:

- by the root `prepare` script, on every `pnpm install`;
- by each app's `predev` and `prebuild` hooks, so `pnpm dev`, `pnpm dev:docs` and `pnpm build`
  always see the current tree;
- by hand, with `pnpm registry`, after you change a member, a system, a palette or a rule.

The build is deterministic: no timestamps, no absolute paths, every list in source order or
sorted. `packages/registry/src/registry.test.ts` builds it twice and compares the bytes.

A build takes seconds, so everything that needs the registry in this checkout (this command, the
tests, the bins, `pnpm shells`, the layout scan, the native contracts and the tools' build) calls
`loadRegistry` (`packages/registry/src/cache.ts`), which keeps the last build in
`node_modules/.cache/polymorph-registry/`. Beside the registry it records every file the build read,
every path it probed, every directory it listed and where each path below `node_modules`
resolves, and it is keyed by the build's own code (the modules it imports and every source file
of their packages), the lockfile and the Node version. A load checks all of that and builds again
on any difference. One process builds while the others wait on a lock, so two apps' `prebuild`
hooks or the test workers build once. `registry.test.ts` holds the cached registry to its two
builds, byte for byte. Deleting the directory costs one build. This command writes a file only
when its text changed, through a file renamed into place.

If a system names a font package an app has not installed, the font-loader step fails and prints
the `pnpm add <package> --filter <app>` command that fixes it.

### Where its facts come from

| Registry field | Read from |
| --- | --- |
| `components` | The member list in `packages/react-ui/src/galleries.ts`; props and lawful cells from the exported TypeScript types; states from each states fixture; file and package closures from the import graph; `tokens` and `dataAttributes` from each stylesheet; `purpose` from the doc comment; `spec` and `anatomy` from `design/components/*.md` and `design/archetypes/*.md` |
| `platforms`, and each member's `platforms` | `design/platforms/*.json`, checked by the platform law before anything is built |
| `frameworks`, and each member's `frameworks` | `design/frameworks/*.json`, checked before anything is built; a native member's `shell` from that framework's tree (`packages/<framework>-ui/src/`) |
| `packages` | The `dependencies` of `packages/react-ui`, `packages/react` and `apps/docs`; a `workspace:` range becomes a caret on the package's own version |
| `vendor.frameworks.<framework>.packages` | The `dependencies` of that framework's foundation and vocabulary only (`packages/<framework>`, `packages/<framework>-ui`), read the same way |
| `theme` | `design/systems/*.json` and `design/palettes/*.json`, resolved through `@polymorph/theme` |
| `exceptions.ladder` | The numbered rungs in [rules.md](rules.md) |
| `exceptions.primitives` | `Bespoke`, `DensityScope`, `ToneScope`: the components that implement the ladder |
| `laws` | The rule sets in `@polymorph/rules`, each with the ladder rungs that answer it |
| `icons` | `design/icons.json` — role names (meanings), never glyphs |
| `version` | `@polymorph/react`'s version |

### What the registry contains

The full shape is `packages/registry/src/schema.ts`, published as `registry.schema.json`. In
outline:

- **`platforms`** — the platforms the vocabulary is mapped to: `web`, `ios`, `android`.
- **`frameworks`** — the web frameworks the vocabulary ships in: `react`, `vue`, `svelte`,
  `solid`, `angular`, `elements` ([frameworks.md](frameworks.md)).
- **`components`** — one entry per member: `name`, `tier`, `origin` (`installed` ships in
  `@polymorph/react`, `vendored` is copied into a consumer's repository), `platforms` (the
  member's entry on each platform: `status` is `native`, `adapted` with `as`, or `absent` with
  `reason` and `substitute`; see [concepts.md](concepts.md#platforms)), `frameworks` (whether each
  web framework's vocabulary ships it: `native`, or `absent` with `reason`; React is always
  native, and a member native in any other has a `shell` there, what an install of it copies,
  which for an element is nothing), `purpose`, `spec`, `anatomy`, `files` (source, stylesheet, states fixture), `props`
  (name, printed type, optional, doc), `parts` (every compound part its export carries, such as
  `Table.Row`, with the part's props), `exports` (its other callable exports, declared in the files
  named for it: Toast's `toast`, `ToastHost`, `ToastNotice` and `ToastViewportTarget`), `grid` (the
  lawful variant × tone cells, when the member has one), `states`, `requiredSelectors`, `tokens` (every `--pm-*` property its own stylesheet reads),
  `dataAttributes`, `behaviour` (the statements of its spec's `contract` fence, which the
  conformance law runs; [conformance.md](conformance.md)), `agent` (the statements of its spec's
  `agent` fence: the states an agent on a running page reads, the actions it may run and which
  need a person, or `null` for a member agents cannot see; [agents.md](agents.md)), and
  `dependencies` (other members, external packages, and every file that must be installed with
  it).
- **`dataTypes`** — every named data type the members' props take (an option, a column, a stat, a
  menu entry), their parts' and the exception primitives' included, read through the TypeScript
  checker and sorted by name: its type parameters, its fields typed as a prop's type is printed,
  or the named types it is a union of. A reader with no compiler, such as a model writing a
  run-time screen, writes one from its fields.
- **`vendor`** — the source root install paths are rebased from, the package members import their
  recipes from and its source tree (`recipes`), the support file every install needs
  (`css-modules.d.ts`), the base layer (`@polymorph/recipes/base.css`), and for each framework but
  React (`frameworks.vue`, `frameworks.svelte`, `frameworks.solid`, `frameworks.angular`) the same
  root and support file and `packages`: the range an install in that framework writes its
  foundation, its vocabulary and each package its members import at. Those ranges are read from
  the framework's foundation and vocabulary manifests only, because the frameworks can range one
  package differently. The Solid foundation pins `@zag-js/core` exactly, so a Solid install pins
  every Zag machine to that version, and the other frameworks take a caret range.
- **`packages`** — the version range of every other installable package, the one it was built
  against: the installed packages, what React's vendored members and the ladder's primitives
  import, and the systems' webfonts, read from the React manifests and the docs site's. Two
  manifests that declare one package at different ranges stop the build.
- **`icons`** — icon sizes, the closed set of icon roles, and `trailing`: the roles a Button's
  trailing icon may take.
- **`theme`** — the axes and their values, colour roles, token scales, standard-density
  magnitudes, every `--pm-*` custom property a theme emits, the systems, the palettes, and the
  pre-paint script. Each system carries `tokenValues`, what its colour, space, radius, type-size,
  size and duration tokens are worth with its default palette, as its sheet declares them before
  any scope attribute applies: the `values` the red rules name the nearest token with, which
  `init` writes into the lint fragments. `renamed` maps each system and palette the catalogue
  shipped under another name to the name it has now (`shadcn` is `plain`), read from `RENAMED` in
  `packages/registry/src/theme.ts`, so `update` moves an install recorded under the old name.
- **`exceptions`** — the ladder's rungs and the primitives that implement them, with their props,
  platform entries and file closures.
- **`laws`** — every red rule: whether it governs application code or the vocabulary, whether it
  runs under ESLint or Stylelint, a one-line summary, and the ladder rungs to climb.

The package also exports, as subpaths: `@polymorph/registry/search` (the ranking both the MCP
server and the docs site's components page search with, browser-safe), `@polymorph/registry/shape`
(the small schema language the registry and the spec format are written in; it validates
documents and prints JSON Schema), `@polymorph/registry/platforms` (the platform names, the
platform file's shape and its law, browser-safe), `@polymorph/registry/frameworks` (the framework
names, the framework file's shape and its law, and `vueBinding`, the React-to-Vue reading of a
prop, which the Vue, Svelte and Angular screen emitters and the shell generator read;
browser-safe), `@polymorph/registry/behaviour` (the grammar of a spec's `contract` fence,
browser-safe), `@polymorph/registry/agent` (the grammar of a spec's `agent` fence and the faults
`pnpm registry` reports, browser-safe), `@polymorph/registry/exceptions` (the check that a system's per-member
exception names a member that actually reads that token), `@polymorph/registry/screen-table` (the
compact vocabulary table `pnpm registry` writes for the run-time core, and its expansion,
browser-safe), `@polymorph/registry/runtime-members` (which members and addresses a screen drawn at
run time may use: the framework's default members, the members a host that refuses addresses
cannot draw, the address keys and schemes, browser-safe), and `@polymorph/registry/runtime-card`
(the run-time card, composed from that table: its opening, its members section and its output
contract, browser-safe). `@polymorph/screen` inlines the last three in its build, and the MCP tool
`get_system_card` composes the run-time card from the registry with the last two
([run-time-screens.md](run-time-screens.md)).

### The system card

`registry/system-card.md` describes the whole vocabulary in a form that fits an agent's context
window. The registry is the full catalogue. The card is a summary, and its omissions are
deliberate: it gives prop names and a short union's values without their types, has no file path
and no command of this repository, and states the conventions every member shares once.
`polymorph component <Name>` prints the types, and the card's opening says so.

Its sections:

- **The rules that will stop you** — every red rule, one line each, and the component contract
  in the card's framework (in React no `className`, `style` or `css` props and the client
  directive rule; in Vue, Svelte, Solid, Angular and elements no `class` or `style` on a member;
  state surfaces as `data-*` attributes in each).
- **When the vocabulary has no word for it** — the exception ladder.
- **The vocabulary** — every member by tier: its purpose, its props (`*` marks required, and `=`
  gives a short union's values, `size=sm|md|lg`) and its lawful variant × tone cells. On a web
  card one sentence says where an agent on a running page reads a member's contract: the `agent`
  field of `polymorph component <Name> --json` ([agents.md](agents.md)).
- **Platforms** — one line per platform: how many members are native, adapted and absent there,
  each absent member with its substitute, and each value of a prop only that platform draws.
- **Icon roles** — the closed set of meanings.
- **Theme** — the axes, every system with its axis values and default palette, every palette.
- **Token families** — colour roles, scales (with the space ladder's pixel values), control
  heights, and the literals component CSS may still write.

`renderSystemCard(registry, { platform })` renders the card for one platform (the default is
`web`): the vocabulary section leaves out the members absent there, and each adapted member says
how it renders. `registry/system-card.md` is the web card for React. `{ framework: 'vue' }`
renders it for a Vue app: the paragraph on what a consumer installs names the Vue packages and how
a prop reads in Vue, the component contract is written in Vue's terms, the line on looking a
member up names `--framework vue`, and the members with no Vue shell are left out. `{ framework: 'svelte' }`,
`{ framework: 'solid' }` and `{ framework: 'angular' }` do the same for Svelte, Solid and Angular,
and `{ framework: 'elements' }` for a page: it names the files `polymorph init` copies and the
elements' reading of a prop (a kebab attribute, a JSON attribute, `slot="…"`, a `poly-` event, a
property set from script), and says that the red rules do not read HTML.
The paragraph replaces text rather than adding it, so such a card is never longer than the React
one ([frameworks.md](frameworks.md)).

`packages/registry/src/card.test.ts` keeps the card under a character ceiling (reported in tokens
at four characters per token), for every platform, and above a floor. The ceiling stops the card
from outgrowing a context window unnoticed, and the floor stops a section from being dropped
unnoticed. The ceiling is stated once, in `packages/registry/src/card-budget.ts`, and the tools
that serve the card read it from there. It has headroom, about two thousand characters above the
measured card, so two branches that each add a member do not both edit the number. Raise it by a
whole step, in a change of its own, when the card comes within five hundred characters of it.

**How an agent uses it.** Read the card before building a screen or adding a member:

1. Make sure it is current by running `pnpm registry` or any `pnpm install`. The docs site
   serves the same card at `/system-card.md`, with `/llms.txt` (the contract in one page) and
   `/llms-full.txt` (the card followed by the rules) for an agent that only has a URL.
2. Read `registry/system-card.md` (or call the MCP tool `get_system_card`, with `platform` when
   the screen is for iOS or Android, and `framework` when the app is in Vue, Svelte, Solid or
   Angular, or is a page that uses the elements). Compose only from the members, props, cells and icon roles it lists.
3. For a prop's exact type, a member's files or its dependency closure, look it up in
   `registry/registry.json` or call `get_component`.
4. When nothing on the card fits, climb the exception ladder. Do not invent a component or write
   a style.
5. Check the result: the MCP tool `validate` for code or a screen spec, `pnpm emit` for a spec,
   and the repository's own lint run. `eslint --fix`, or the MCP tools `fix` and `fix_file`,
   rewrite the violations that have exactly one lawful answer. The violations that remain need a
   decision.

A test checks that the card supports this use. `packages/spec/agent-loop.test.ts` checks that a
screen written from the card alone names only members and icon roles the card mentions (see
[The agent loop](#the-agent-loop)).

## The CLI

`packages/cli` — bin `polymorph`; in this repository, `pnpm polymorph`. Published with the MCP
server as `@metamorph-labs/polymorph` (`packages/tools`).

The CLI creates a new app that installs the packages (`init`), and copies chosen members (and
themes) from this repository into another one, setting up the red rules there too (`add`). It
also runs the red rules over another repository's directory with no lint config (`check`).
Components are copied as source that the consumer owns and may edit. The rules that govern how
application code uses them are installed with them. Vendoring is one of two ways to consume
polymorph. The other is installing the packages, which `init` sets up.
[consuming.md](consuming.md) compares them.

Every tool of the [MCP server](#the-mcp-server) is also a verb: `card`, `search`, `component`,
`axes` and `plan` look things up, `validate` and `render` check code and screens, `fix` and `emit`
write, `theme propose` proposes a theme and saves it, `theme link` makes a link that opens a theme
in Studio and `screen link` one that opens a screen, and `project check` and `project new` check and start a design project's folder. Each verb is the MCP tool of the same
job and returns the same answer, so a harness with a shell and no MCP client, or a skill that runs
a command, can do all an agent with the server can. `mcp` starts the server itself.
[The verbs that ask the MCP tools](#the-verbs-that-ask-the-mcp-tools) covers them.

The CLI writes apps and vendors members for the web frameworks (`--framework`, below). The SwiftUI
and Compose renderers are not npm packages. An iOS app adds the Swift package by this
repository's URL, an Android app depends on the Compose build JitPack builds from a release tag
or includes it from a checkout, and [native.md](native.md) describes them. `init --platform ios`
and `--platform android` write a native app from the platform's starter, which names the release
that way (below).

### Running it

The CLI has two roots. It reads the vocabulary from a source tree, and it installs into the
**current directory**.

- **From the published package**, in any repository, with no checkout of this one:

  ```sh
  npx -y @metamorph-labs/polymorph@latest add button dialog theme:pastel
  ```

  `@metamorph-labs/polymorph` (`packages/tools`) carries the CLI, the MCP server, the registry of
  its release and every file that registry names, and that is its source tree. A command or a
  document that runs it names the scoped package, never a bare `npx polymorph`: the unscoped
  `polymorph` on npm is another package.

- **From a checkout, into another repository** — run the bin from that repository's root,
  pointing at a checkout of this one:

  ```sh
  node ../polymorph/packages/cli/bin/polymorph.js add button dialog theme:pastel   # from a checkout
  ```

- **In this repository** — `pnpm polymorph <command>` runs from this repository's root. `add`
  and `update` refuse to write into a checkout of polymorph (this one, or another clone or
  worktree, recognised by the base layer at the path the registry copies it from) or into a
  directory inside one, as `init` and the MCP tool `install` do. Use it here for `help`, the
  verbs that look up and check (`card`, `search`, `component`, `axes`, `plan`, `validate`,
  `render`), `add --dry-run` and `theme`.

```text
Start
  polymorph init <dir>                Write a new app: packages, theme, rules, agent tools and a first screen.
  polymorph project new <folder>      Write an empty design project into a folder: one system and its palette, no screens.

Look up
  polymorph card                      Print the system card: every member, the tokens, the red rules and the ladder.
  polymorph search [query]            Find members by name, purpose, prop or variant; with no query, list them all.
  polymorph component <name...>       Print a member, or several: its props, its lawful cells, its states and what it depends on.
  polymorph axes                      Print the theme axes, the systems and palettes, the colour roles and the scales.
  polymorph plan <item...>            Print what `add` would copy and install, and write nothing.

Check
  polymorph validate <file...|->      Check code against the red rules, or a screen spec against the vocabulary.
  polymorph check [path...]           Run the red rules over directories and files, with no lint config.
  polymorph render [spec.json]        Draw a screen spec, or a page the dev server serves, in a browser, and report its layout faults beside the pictures.
  polymorph project check <folder>    Check a design project’s folder as Studio reads it, and print each fault with its file and JSON path.
  polymorph diff                      List what you have changed in an install, and what has changed upstream.

Write
  polymorph add <item...>             Vendor members and themes, and extend the lint configs with the red rules.
  polymorph update                    Vendor again the files you have not edited, and keep the ones you have.
  polymorph prerender <page.html...>  Render a page’s poly-* elements into it, so it reads before polymorph.js runs.
  polymorph fix <file|->              Rewrite what has exactly one lawful rewrite in a file, and report the rest.
  polymorph emit <spec.json> <out>    Compile a screen spec to a file in the project, checked against the red rules.

Themes
  polymorph theme propose "<intent>"  Turn plain words into a checked system and palette, and save them with `--save`.
  polymorph theme link [<system>] [<palette>]
  polymorph screen link <spec.json>   Print a link that opens one screen, with its blocks, in Studio, in the system and palette it is drawn in.
  polymorph theme validate <system.json> <palette.json> [partner.json]
  polymorph theme emit <system.json> <palette.json> [partner.json]
  polymorph theme schema <system|palette>
  polymorph theme hue <colour>        Print a colour’s OKLCH lightness, chroma and hue, and the accentHue it gives a palette.
  polymorph icons <declaration.json>  Check a brand’s icon declaration, and write the module that registers it with `--out`.

Agents
  polymorph mcp                       Start the MCP server over stdio, for an agent’s client.
  polymorph agents                    Write the files a coding agent reads: AGENTS.md, the skills, the MCP entries, the card.
```

This is the list `polymorph help` prints, from the verb list `@polymorph/cli` exports (`VERBS`,
`packages/cli/src/verbs.ts`): each verb's name, group, summary, usage, flags and the MCP tools of
the same job. `polymorph <verb> --help` prints one verb's usage and flags.

| Flag | Applies to | Effect |
| --- | --- | --- |
| `--dir <path>` | `add`, `plan` | Where vendored source lands. Default `src/polymorph`. Must stay inside the repository. |
| `--dir <path>` | `theme propose --save` | The directory holding `systems/` and `palettes/`. Default `design`. |
| `--name <name>` | `theme propose` | The product's name, which names the proposed system and palette. Without it they are named after the house system they start from. |
| `--out <path>` | `theme emit`, `theme schema` | Write to a file instead of stdout |
| `--out <path>` | `icons` | Write the module that registers the brand's drawings, for an app the Vite plugin does not build ([consuming.md](consuming.md#bringing-your-own-icons)) |
| `--format <ts\|js>` | `icons` | `ts`: the module and the types that make each of the brand's own names an `IconRole`. `js`: the module alone, for a page with no build. Default from the extension of `--out`: `.js` and `.mjs` are `js` |
| `--from <module>` | `icons` | Where the module imports `defineIcons` from. Default `@polymorph/engine` for `ts`, `./polymorph.js` for `js` |
| `--lint` | `theme emit` | Write the pairing's token values into `polymorph.eslint.mjs` and `polymorph.stylelint.mjs` at the project's root, where a report reads the nearest token from |
| `--out <dir>` | `render` | Where the pictures are written. Default `<spec>.render/` beside the spec, or `polymorph-render/<host>-<port>-<path>/` for `--url` |
| `--brief "<words>"` | `init` | The product in plain words, its colours, fonts and mood. The app wears a system and a palette of its own, proposed from it by `propose_theme`, in place of a house pairing. On a terminal, `init` asks for it when neither `--brief` nor `--system` is given |
| `--name <name>` | `init` | With `--brief`, the product's name, which names its system and palette in kebab case. Default the directory's name |
| `--system <name>` | `init` | The house system the app wears when it has no brief, or the one a brief's proposal starts from. Default `plain`; an unknown name lists the catalogue |
| `--registry <name>` | `init` | Where the app installs the packages from: `npmjs` (no `.npmrc`, no token) or `github` (GitHub Packages, with a token). Default `npmjs` from the published package and `github` from a checkout |
| `--platform <name>` | `init` | `web` (default), `ios` or `android`: a native app written from the platform's starter, which names Polymorph at the CLI's release and installs nothing ([`init`](#init)) |
| `--name <name>`, `--id <id>`, `--package <name>` | `init --platform ios\|android` | The app's name (default the directory's name as `MyApp`), its bundle identifier or application id (default `com.example.<name>`), and on Android its Kotlin package (default the application id) |
| `--url <address>` | `render` | A page the project's dev server serves, drawn in place of a spec, light and dark. Only an address on this machine |
| `--any-host` | `render` | Lets `--url` name a host other than this machine |
| `--system <name\|file>` | `render` | The system the screen is drawn in: a shipped one by name, or the path of the app's own system document. Default the pairing the project's Vite config or `polymorph.json` names |
| `--palette <name\|file>`, `--mode <mode>` | `render` | A shipped palette or the path of the app's own, and `light` or `dark`. Default the system's own; for `--url`, both modes |
| `--data <file>`, `--empty <file>` | `render` | A JSON file of input values: the populated screen, and a second drawing laid over it |
| `--viewports <list>` | `render` | `phone`, `desktop` or `phone,desktop`. Default both |
| `--framework <name>` | `init`, `add`, `check` | `react` (default), `vue`, `svelte`, `solid` or `angular`: an app in that framework, or that vocabulary's components ([frameworks.md](frameworks.md)). Once an install has a manifest, `add` plans in the framework it records and refuses a different one. `check` reads every file in it instead of inferring each file's |
| `--framework <name>` | `card`, `search`, `plan`, `validate`, `fix`, `emit` | The tool's `framework` argument |
| `--framework <name>` | `component` | The tool's `framework`: the member as that framework reads it. Default the project's, or `react` |
| `--full` | `component` | The registry's whole entry, every framework and the repository's paths |
| `--platform <name>` | `card`, `search` | `web` (default), `ios` or `android` |
| `--runtime` | `card` | The run-time card a product puts in its model's system prompt, in place of the system card, with its length in characters on stderr. `--framework` is `react` (default) or `elements` |
| `--members <list>`, `--addresses <policy>` | `card --runtime` | The members the product allows, comma-separated, and `allowed` (default) or `refused`: the tool's `members` and `addresses` |
| `--tier`, `--origin`, `--limit` | `search` | The tool's filters |
| `--source` | `component` | Adds the member's source, stylesheet and states fixture |
| `--properties`, `--values` | `axes` | Add every `--pm-*` property, and each system's token values |
| `--filename <name>` | `validate -`, `fix -` | The name the text read from stdin is checked as |
| `--surface <name>` | `validate`, `fix` | `application` (default) or `vocabulary` |
| `--based-on <system>/<palette>` | `theme propose` | Where the proposal starts; either half may be left out |
| `--pins <file>` | `theme propose` | A JSON file of a brand's exact colours per mode, as a palette's `pins`; the palette carries them as given |
| `--save`, `--overwrite` | `theme propose` | Save the proposal; replace files already saved under its names |
| `--previous <folder>` | `project check` | The folder of the version before, from which a screen or block that lost its ids takes them back |
| `--system <name>`, `--name <name>` | `project new` | The system the project starts with, one the folder's `systems/` holds or a house one (default `plain`), and the project's name (default the directory's) |
| `--project <path>`, `--read-only` | `mcp` | As for `polymorph-mcp`: the project the write tools write into, or none |
| `--harness <list>` | `agents` | `claude`, `codex`, `cursor`, `generic` or `all`, comma-separated, added to the harnesses written before; with none and none written before, `claude,codex,cursor` |
| `--remove <list>` | `agents` | Harnesses to stop writing for: the files only they read are removed where nobody edited them |
| `--framework <name>` | `agents` | The framework the agent texts and the card are for; omitted, the one written before, else the project's |
| `--json` | `check`, `theme hue` and every verb that asks a tool | Print the report, the reading, or the tool's answer, as JSON |
| `--no-install` | `init` | Write the app and do not install it |
| `--force` | `add`, `update`, `agents` | Overwrite files you have edited; for `agents`, also files a newer release wrote |
| `--dry-run` | `add`, `init`, `agents` | Print the plan and write nothing |
| `--dry-run` | `fix` | Print the fixed code and write nothing |

### `init`

```sh
npx -y @metamorph-labs/polymorph@latest init my-app --brief "<words>" [--name <product>] [--template app] [--no-install]
npx -y @metamorph-labs/polymorph@latest init my-app [--system pastel] [--template app] [--no-install]
npx -y @metamorph-labs/polymorph@latest init my-app --platform ios [--name MyApp] [--id com.example.myapp]
node ../polymorph/packages/cli/bin/polymorph.js init my-app   # from a checkout
```

`init` writes a new Vite React app that installs `@polymorph/engine`, `@polymorph/react` and
`@polymorph/react-ui` as npm aliases of their published names and `@polymorph/rules` as a dev
dependency, at the registry's ranges. The directory must be new or empty (a lone `.git` is
allowed) and outside any checkout of polymorph. In order, it writes `package.json`, an `.npmrc`
that names `NODE_AUTH_TOKEN` and holds no token when the app installs from GitHub Packages, the
Vite app with the theme plugin, the system
and palette JSON under `src/theme/` (the product's own, proposed from `--brief`, or a house
pairing copied from the files the registry names), the two lint
fragments and the configs that spread them, the agent files `polymorph agents` writes (an
`AGENTS.md` block and a `CLAUDE.md` that includes it, the skills, the MCP entries with an
`.mcp.json` that runs this checkout's MCP server against the app, and the system card under
`polymorph/`), and a first screen: `src/screens/welcome.json`, the `Welcome.tsx` the screen
emitter writes from it, and the `App.tsx` container that renders it. The emitter runs as a
separate process in the new app, so the spec is validated against the registry and the output is
formatted with the app's Prettier settings. [consuming.md](consuming.md#one-command) lists each
file.

With `--brief`, `init` asks the MCP server's `propose_theme` for a system and a palette from the
brief, starting from `--system` when it names one, and names both documents after `--name` or the
directory, in kebab case. It writes them as `src/theme/<name>.system.json` and
`src/theme/<name>.palette.json`, installs the fonts the system names (a family no house system
names at its latest release), and prints the words of the brief the proposal could not place. A
proposal the theme laws refuse is reported with each fault, and nothing is written. A house
pairing is an example, and every product that wears one looks the same, so `init` without a brief
asks for one on a terminal, and otherwise prints the `theme propose` command that writes the
product's own. A page with no build (`--framework elements`) wears a house system, because its
theme sheet is compiled from the catalogue, so it takes no `--brief`.

The ESLint fragment is not the one `add` writes. It spreads `fixableRawControls` after the rules,
because the app imports every member from `@polymorph/react-ui`, so `eslint --fix` rewrites a
text-only `<button>` as `Button` and imports it from there. It has no block for a vendored tree,
because the app has none.

`init` writes the agent files `polymorph agents` writes for its default harnesses (Claude Code,
Codex and Cursor), with the record of their hashes, so a later `agents` treats them as its own.
What they say depends on where `init` runs from (the CLI's `origin`):

- **From the published package**, `.mcp.json` runs the server with
  `npx -y @metamorph-labs/polymorph@^<version> mcp --project .`, which names no path and works on
  any machine, and `package.json` lists `@metamorph-labs/polymorph` as a dev dependency at a caret
  range on the release, so `npx` runs the installed copy. The skills and `AGENTS.md` name the CLI
  the same way, and `AGENTS.md` says what a client on native Windows changes.
- **From a checkout**, `.mcp.json` names the MCP server by its absolute path in the checkout that
  ran `init`, because the server runs from that checkout, and the skills and `AGENTS.md` name the
  checkout's CLI bin the same way. The path is machine-specific: `AGENTS.md` says to run `agents`
  again on another machine, or a team adds the files to `.gitignore`. The app does not list the
  published package.

The rest of the app is the same from either: `packages/tools/packaging.test.ts` writes one with
each and compares every other file.

Last, it installs the app with the package manager that ran the command, read from the user agent
a package manager sets for what it runs (`npm_config_user_agent`): npm, pnpm, Yarn or Bun. When
none can be told, it is npm from the published package and pnpm from a checkout, which is a pnpm
workspace. pnpm runs `pnpm install --ignore-workspace`: without the flag, a `pnpm-workspace.yaml`
in a directory above the app makes pnpm install that workspace instead.

`--registry` says where the packages come from. From npmjs.com (`npmjs`, the published package's
default) the install needs no `.npmrc` and no token. From GitHub Packages (`github`, a checkout's
default, because a release reaches it first) the token is `NODE_AUTH_TOKEN` from the environment,
or `gh auth token` when that is unset, and it is passed in the package manager's environment only.
When `init` uses the GitHub CLI's token, it prints one line saying so, and that a token with only
`read:packages` in `NODE_AUTH_TOKEN` is the recommended way. The package manager's output is
captured, printed with the token masked, and read to tell the failures apart. In each case below
`init` keeps the app it wrote and exits 1:

- **No token, or a token the registry refuses** (401 or 403), from GitHub Packages. It prints
  `gh auth refresh -s read:packages` and the install command.
- **No release at the app's ranges** (a 404, or no matching version, for a package in the
  published scope). From a checkout the ranges are the checkout's own versions, so a checkout
  ahead of the last release asks for versions that are not published: `init` names the packages
  with their ranges, says that, and points at the release steps in CONTRIBUTING.md. From the
  published package on npmjs.com it says that a release reaches npmjs.com after GitHub Packages,
  and that `--registry github` installs from there.
- **The package manager is not on the `PATH`.** It says so and prints the install command to run
  once it is installed.
- **Anything else.** The package manager's output is above, and `init` prints the install command
  to retry.

`packages/cli/init.test.ts` runs the checkout's bin with `--no-install`, installs the four packages
from their builds, and checks that the app typechecks, builds and lints clean, and that
`eslint --fix` rewrites a raw `<button>` as `Button` imported from `@polymorph/react-ui`.
`packages/tools/packaging.test.ts` runs the published package's bin where no checkout is.
`packages/cli/src/vue.test.ts`, `frameworks.test.ts` (Svelte and Solid) and `angular.test.ts` plan
the app in each other framework and check that its container and welcome screen compile and lint
clean under its ESLint fragment.

`--template app` writes a starter in place of the welcome screen (`packages/cli/src/init-template.ts`):
an AppShell frame with a ListPage and a SettingsPage, the app's own router given once to
`PageTransitions`, and a layout test that runs `measureLayout` over each page at two widths in
Vitest's browser mode. It adds Vitest, its Playwright provider and Playwright as dev dependencies,
at the ranges `init.test.ts` holds to the root `package.json`, and a `test` script.
[consuming.md](consuming.md#a-starter-app) lists the files. With `--framework vue`, `svelte`,
`solid` or `angular` it writes the same app in that framework (`init-template-vue.ts`,
`init-template-svelte.ts`, `init-template-solid.ts`, `init-template-angular.ts`): the records,
the runner's config and the layout test's cases are written once in `init-template.ts`, and
`TEMPLATE_MEMBERS` lists the members every one uses, which `init` checks the framework ships
before it writes anything. With `--framework elements` it is refused, because a page with no
build has no starter. `packages/cli/init.test.ts` writes the React starter beside the welcome app
and holds it the same way, and also runs its test. `packages/cli/starters.test.ts` writes it
in Vue, Svelte, Solid and Angular, installs each from the packages' builds, and runs its
typecheck, the red rules, `vite build` and its layout test in Chromium. `src/init.test.ts` holds
the files to the React starter's members and words, and `src/vue.test.ts`,
`src/frameworks.test.ts` and `src/angular.test.ts` compile them and lint them under the app's
fragment.

`planInit` (the files, as data), `writeInit` and `installApp` are exported separately, so another
front can create the same app from a registry and a source tree.

`--framework vue` writes the same app in Vue: `@polymorph/vue` and `@polymorph/vue-ui` in place of
the React packages, `@vitejs/plugin-vue` and a `vue-tsc` typecheck, the ESLint fragment that parses
`.vue` files, a welcome screen that writes its title and status line as `Heading` and `Text` where
the React app has `PageHeader`, emitted as `Welcome.vue`, and an `App.vue` container. `init` checks
that every member the welcome screen names is native in the app's framework before it writes
anything, and stops with each absent member's reason.
[frameworks.md](frameworks.md#a-vue-app-polymorph-init---framework-vue) lists the files.

`--framework svelte` and `--framework solid` write the same app in Svelte 5 and in Solid
(`packages/cli/src/init-svelte.ts` and `init-solid.ts`, in the shape `init-app.ts` declares): each
framework's foundation and vocabulary, its Vite plugin (`@sveltejs/vite-plugin-svelte`,
`vite-plugin-solid`), its typecheck (`svelte-check`, `tsc` with Solid's JSX types), its ESLint
fragment, the same welcome spec emitted as `Welcome.svelte` or Solid's `Welcome.tsx`, and an
`App.svelte` or `App.tsx` container.
[frameworks.md](frameworks.md#svelte-and-solid-apps-polymorph-init---framework-sveltesolid) lists
the files.

`--framework angular` writes the same app in Angular 22 (`packages/cli/src/init-angular.ts`):
Angular and the Angular foundation and vocabulary, Analog's Vite plugin
(`@analogjs/vite-plugin-angular`, compiling ahead of time), TypeScript 6.0, which Angular's
compiler requires, an `ngc` typecheck with `strictTemplates`, and an ESLint fragment that extracts
each component's inline template and reads it with Angular's template parser. The entry imports the
theme and the vocabulary's base stylesheet and bootstraps the container without zone.js. The same
welcome spec is emitted as the standalone component `src/screens/welcome.ts`, and `src/app.ts` is
the container. [frameworks.md](frameworks.md#an-angular-app-polymorph-init---framework-angular)
lists the files.

`--framework elements` writes a page with no build (`packages/cli/src/elements.ts`). It copies the
files a page loads the elements from (`polymorph.js`, its chunks and their stylesheets, `polymorph-all.js`,
`polymorph-base.css`, `polymorph.css`, `prepaint.js`, `themes/`) from the directory the registry names
(`vendor.frameworks.elements.noBuild`) into the app's static directory (`public/polymorph/`, or
`--dir`), compiles `theme.css` there from the system's and its palette's documents, and writes an
example page (`public/index.html`), the agent files `polymorph agents` writes (with the elements
card), and a `polymorph.json` that records every copy with its hash. It writes no `package.json` and installs
nothing. The files are a build output, so a checkout that has not run `pnpm build:packages` is
refused with that command, before anything is written. The published package ships them, so
`init` copies them from there.
[frameworks.md](frameworks.md#a-page-with-no-build-polymorph-init---framework-elements) lists the
files.

`init` reads the directory it writes into, and each directory above it up to the repository's
root, for a host that renders pages on the server (`packages/cli/src/server-host.ts`): `astro`,
`next`, `nuxt`, `@solidjs/start`, `@angular/ssr` or `@sveltejs/kit` in a `package.json`, or an
`astro.config.*`, `next.config.*` or `nuxt.config.*` file. Inside such a project, with no
`--framework`, it writes the framework the host renders (on Astro, the first of the React, Vue,
Solid, Angular and Svelte integrations the project has) and prints a `host` row that says so.
`--framework elements` there is refused with the package the host's members come from, because the
elements render only in the browser; `--force` writes the page all the same, with a warning that
names `polymorph prerender`. A plain page is written as before, and its last lines name
`polymorph prerender` for a page that must read before its script runs.

`--platform ios` and `--platform android` write a native app from the platform's starter
(`packages/cli/src/init-native.ts`): every file of `platforms/ios/Starter` or
`platforms/android/starter` that the starter's `.gitignore` keeps, with a fixed list of rewrites
and nothing else. `--platform web` is the default, the app above. The rewrites are:

| Rewrite | iOS | Android |
| --- | --- | --- |
| The app's name (`--name`; the directory's name as `MyApp` without it) in place of `Starter` | the project, its targets, scheme and products, the library (`<Name>Kit`), the types and the files and directories named after them | the Gradle project, the label and the window theme |
| The identifier (`--id`; `com.example.<name>`, a placeholder no store takes, without it) in place of `dev.polymorph.starter` | the bundle identifier, in the project and the launch command in the README | the application id, and the activity a launch names |
| The Kotlin package (`--package`; the application id without it) in place of `dev.polymorph.starter` | | the `package` lines, the namespace, the source directories and the screen `emit.sh` writes |
| Polymorph at the release this command line is, the registry's version | `Package.swift` names it by URL, `from:` the release, in place of the path to this repository | `val polymorph` in `app/build.gradle.kts` names the release, and the `includeBuild` block of `settings.gradle.kts` is left out, so Gradle takes the release from JitPack |
| The README's last section, on the starter in this repository | left out | left out |

An Android app also carries the Gradle wrapper of `platforms/android` (`gradlew`, `gradlew.bat`,
`gradle/wrapper/`), and `gradlew` and each `emit.sh` keep their executable bit. Each name is held
to what the platform takes: an app's name is a capital letter, then letters and digits; a bundle
identifier is reverse-DNS with letters, digits and hyphens; an application id and a Kotlin package
are two parts or more, each a letter, then letters, digits and underscores, and a package takes no
word Java or Kotlin reserves and no part of `java`, `kotlin`, `android`, `androidx` or
`dev.polymorph`. On iOS the name is also the app target's Swift module, and with `Kit` after it the
library's, so a name that makes a module the Mac's iOS or macOS SDK ships, or one of Polymorph's,
is refused (`Home` would make `HomeKit`, and one would hide the other). Each rewrite says how
often the starter holds what it changes, and a starter that holds it otherwise is refused before
anything is written. The native app installs nothing and writes no agent files; the framework,
brief, template, system, registry and static-directory flags are refused with
`--platform ios|android`, and `--id` and `--package` without it.

The release named is the CLI's own, so a starter and the members it is written against always
come from the same release: the published tools at version X write the starter of X and name X.
From a checkout between releases, the starter is the checkout's and the release named is the last
one, which may lack what the starter uses; `init` says so. In a checkout, the starter is read from
its directory. The published tools carry no `platforms/`: their build writes both starters into
one bundle, `starters.json`, with each file's bytes and whether it is executable, because npm
leaves every `.gitignore` out of a package. `packages/cli/src/init-native.test.ts` maps each written app back onto its starter
and requires the starter again, file for file, and no name of the starter's in what was written;
`packages/tools/packaging.test.ts` holds the bundle to the tree;
`packages/cli/starter-ios.test.ts` builds the renamed package with `swift build` (where
`PM_SWIFT_BUILD=1` asks for it, as `pnpm gate:ios` does) and reads the renamed project with
`xcodebuild -list`, and `packages/cli/starter-android.test.ts` compiles the
renamed app and its tests with its own wrapper, each against this checkout and where the toolchain
is installed.

### What `add` accepts

| Item | Example | What lands |
| --- | --- | --- |
| A member | `button`, `date-picker`, `DatePicker` | Its source, stylesheet and states fixture, plus every file they import (other members, convention stylesheets) |
| A ladder primitive | `bespoke`, `third-party`, `density-scope`, `tone-scope` | The rung-4 Bespoke zone, the rung-4 boundary around another library's component, or a rung-2 scope, as source. In React, `DensityScope` and `ToneScope` share a file, so either brings both. |
| `theme:<system>` | `theme:pastel` | The system's JSON, the palette it declares as its default, and the webfont packages it needs |
| `palette:<name>` | `palette:orchid` | One palette's JSON, which any installed system can use |

Names are matched ignoring case and punctuation, so `date-picker`, `DatePicker` and `datepicker` are
the same request. A wrong name fails with a suggestion: `polymorph add pastel` suggests
`theme:pastel`. `Icon` ships inside `@polymorph/react`, so `polymorph add icon` installs nothing and
says to import it. In an elements install a member installs nothing and says why, because the page
loads every element, and a theme or a palette is compiled into the install's theme sheet.

### What `add` does

Run `pnpm polymorph add button theme:pastel --dry-run` here to see a plan. The steps are:

1. **Plan.** Each item is expanded through the registry's file closure and deduplicated. Paths are
   rebased from `packages/react-ui/src/` to `<dir>/` with the tree below preserved, and a member's
   recipe from `packages/recipes/src/` lands beside it, so every relative import inside the copied
   files resolves as written. The one rewrite is a member's recipe import:
   `@polymorph/recipes/controls/button.module.css` becomes `./button.module.css`, so a vendoring
   consumer installs no `@polymorph/recipes`. Members pulled in by the closure are reported as
   `came along`. Theme data goes to `<dir>/themes/systems/<name>.json` and
   `<dir>/themes/palettes/<name>.json`. Package version ranges come from the registry.
2. **Record.** `polymorph.json` is written *first*, listing every path about to be written and
   the hash of its contents. An install that fails halfway can then be re-run safely.
3. **Copy.** The planned files, `<dir>/css-modules.d.ts` (so `import styles from
   './x.module.css'` typechecks) and the base layer at `<dir>/base.css` (the reset and
   border-box baseline).
4. **Generate.**
   - `polymorph.eslint.mjs` — every red rule for application code. The vendored directory is
     exempt from them except `vendorable-imports`, which refuses a vendored member's import of a
     path outside the vendored directory, of a package's `src/`, or of a package a consumer does
     not install (`@polymorph/theme`, `@polymorph/react-ui`, the dev-time tools).
   - `polymorph.stylelint.mjs` — the motion rule for application CSS, token-only values for
     vendored CSS, and the ghost-token check against the list of every `--pm-*` property the
     installed themes emit.
   - Both fragments carry `VALUES`, the token values the rules name the nearest token with, read
     from the first pairing in the compiled `theme.css`. An install with no system, whose sheet is
     empty (an app that builds its theme at run time, or one that installs a palette alone), gets
     the registry's `tokenValues` for `plain`, the system `init` defaults to, and the fragment's
     header says so.
   - The compiled theme, when a theme is installed. The installer admits every installed
     system × palette through the theme engine and writes CSS: `<dir>/themes/theme.css` holds
     each system with its own default palette, and every other pairing gets
     `<dir>/themes/pairings/<system>--<palette>.css` plus a small loader module
     `<dir>/themes/pairings/<system>--<palette>.ts` that imports it. It compiles the JSON the
     application will have: the upstream copy, or yours if you have edited it. A pairing that
     fails a law stops the install with the law's own message.
   - `<dir>/themes/index.ts`, beside them — imports the base layer, the fonts and `theme.css`, uses
     only `@polymorph/engine/runtime`, and exports `installThemes()` (call once before the app
     mounts), `ensurePairing(system, palette)` (returns a Promise; await it before switching to a
     pairing that is not a system's default) and `DEFAULT_SYSTEM`. Nothing in it derives a theme, so
     the application ships no engine, and any bundler can serve it.
5. **Patch the consumer's own files**, changing as little as possible:
   - `package.json` — adds missing dependencies: `@polymorph/rules` to `devDependencies`, the
     rest to `dependencies`. A name already in either map counts as present. A range already
     there is left alone and the disagreement is reported.
   - `eslint.config.mjs` and `stylelint.config.mjs` — the generated configs are spliced in, or the
     files are created as `.mjs`, which Node reads as modules without a `"type"` in
     `package.json`. The ESLint config is the flat config the application has, by ESLint's
     own order: `eslint.config.js`, `.mjs`, `.ts` or `.mts`; the Stylelint config is
     `stylelint.config.js` or `.mjs`. A config that imports the `.js` fragment an earlier release
     wrote is moved to the `.mjs` one. A config the CLI cannot edit safely
     fails with the lines to paste. A config counts as linked when it names the generated file
     as a module, not when a comment mentions it.
   - `index.html` (theme installs) — the pre-paint script, first in `<head>`, so the first frame
     is already in the right theme.
   - The app entry (`src/main.tsx`, `src/main.ts`, `src/index.tsx` or `src/index.ts`) — imports
     and calls `installThemes()`, unless the manifest sets `appInstallsThemes`.
6. **Record again**, with what actually happened.

`--framework vue` vendors the Vue vocabulary's single-file components instead: each member's
shell as the registry publishes it (its component, its compound parts, its states fixture, the
members they import and the shared recipes), read from the Vue tree. `Icon` ships in
`@polymorph/vue` and is not vendored. A member the framework map marks absent is refused with its
reason. `polymorph.json` records the framework, and a later `add` plans in it. `--framework svelte`,
`--framework solid` and `--framework angular` vendor the Svelte, Solid and Angular members the same
way, from their trees. Such an install writes the foundation and the packages its members import
at the framework's own ranges (`vendor.frameworks.<framework>.packages`), and the engine, the
rules and the fonts at the ranges in `packages`. A Vue, Svelte or Angular install adds the parser
its ESLint config reads components with (`vue-eslint-parser`, `svelte-eslint-parser`, or the two
`@angular-eslint` packages).
[frameworks.md](frameworks.md#vendoring-vue-members-polymorph-add---framework-vue) has the
details. `--framework elements` vendors nothing: `add <member>` writes nothing and says that the
page loads every element, and `add theme:<system>` writes the theme sheet again with the system
added ([frameworks.md](frameworks.md#add-update-and-diff-in-an-elements-install)).

Afterwards, install the new dependencies: `add` ends by naming the packages it added to
`package.json` and the install command of the package manager the project's lockfile names. A file
you had already edited is kept and reported as
`kept yours` unless you pass `--force`. The same applies to a file that was already at an install
path and that the manifest has no record of, such as your own `Button.tsx` under a `--dir` you
already use, unless it already matches what would be written. Running `add` again is additive and
does not duplicate any patch. The vendored system and palette JSON are yours to edit. Run
`polymorph update` after an edit to recompile the sheets from your copies. It does so when
nothing has changed upstream too.

### `polymorph.json`

The manifest lives at the consumer's root and is meant to be committed.

| Field | Meaning |
| --- | --- |
| `version` | The registry version (`@polymorph/react`'s) the install was resolved against |
| `dir` | Where vendored source lives; in an elements install, where the copied files and the theme sheet live |
| `components` | Members asked for by name; everything else came along |
| `systems`, `palettes` | The installed halves of the theme |
| `files` | Every installed path → `{ hash, source }`: the SHA-256 of the bytes written, and the repo-relative file it came from (`null` for a generated file) |
| `framework` | `vue`, `svelte`, `solid` or `angular` when the vendored members are that framework's components, so `diff` and `update` plan the same files; `elements` when the install is a page's; absent for React |
| `appInstallsThemes` | `true` when the application installs its themes from a module of its own instead of calling the generated `installThemes()`, so `add` and `update` leave its entry as it is. Set by hand; absent means `false`, and each install that has a system or palette adds the import and the call to the entry again |

The hash distinguishes your edit from an upstream change. If the file on disk differs from the
recorded hash, you edited it. If the recorded hash differs from the current upstream file,
polymorph changed it. A manifest whose `dir` or any file path resolves outside the repository is
rejected entirely.

### `diff`

Compares the installed version with the available one, then lists every vendored file that has
changed on either side:

| Label | Meaning |
| --- | --- |
| `yours` | You edited it; upstream has not changed |
| `ours` | Upstream changed it; you have not |
| `both` | Changed on both sides — `update` leaves it alone |
| `gone` | Recorded in the manifest, missing from disk |
| `dropped` | Upstream does not ship it |

Unchanged and generated files are not listed. Differences are reported, never treated as
failures: `diff` exits 0 whatever it finds. It needs a `polymorph.json` to compare against.

### `update`

Re-plans the install from the manifest's requested items (members, `theme:<system>`,
`palette:<name>`), so a member that has gained a file picks it up. Then:

- files changed only upstream, or missing, are rewritten;
- files you edited (`yours`, `both`) are kept and listed, unless `--force`;
- files upstream does not ship are deleted if they are byte-for-byte as installed, and kept and
  reported if you edited them;
- a member that came along with another one and is no longer brought by the members the manifest
  lists, while the application imports its source, is added to `components` with a note, so it
  stays and keeps being updated. Any other vendored file the application imports, and each
  vendored file a kept one imports, is kept and reported, under `--force` too, until the import
  is removed. The application's source is every JavaScript, TypeScript, `.vue` and `.svelte` file
  outside the vendored directory, dot-directories, `node_modules`, `dist`, `build`, `coverage` and
  `out`. An import is a relative path, or an alias that names the vendored directory's last
  segment (`@/polymorph/exceptions/Bespoke`);
- a system or palette the registry records as renamed (`theme.renamed`) moves to its current
  name: the manifest names the new one, its files are written, and the old ones are pruned as
  above. The note says which name your code should use now;
- any other item upstream does not ship is dropped with a note, naming its likely replacement
  where there is one;
- generated files are rewritten, and the installed themes are recompiled from the JSON the
  application has after the update, which is your edited copy where you have one;
- a system or palette you wrote under a name of your own, saved in the install's
  `themes/systems/` or `themes/palettes/` with its file named by its `name`, is compiled with
  the rest and recorded in the manifest's `systems` or `palettes` with no hash. It comes first,
  so the pre-paint script opens in your own system and the lint fragments' values are its. No
  command writes or removes it. A font it names that `package.json` does not list is named in a
  note, for you to install. `add` compiles it the same way.

In an elements install, `update` copies again each file the build changed and you did not, writes
the theme sheet again, and removes a copied file the build no longer writes where it is as
installed. A file you edited is kept and named, and `--force` takes ours.

### `theme validate | emit | schema`

These take a system and a palette that **you** wrote, as paths to two JSON files, rather than
ones from this repository's catalogue. They run the same admission check as `admitTheme` in
`@polymorph/theme` (`packages/theme/src/admit.ts`).

```sh
polymorph theme validate my-system.json my-palette.json   # the laws, as a report; exit 1 if unlawful
polymorph theme emit my-system.json my-palette.json --out theme.css
polymorph theme emit src/theme/my-system.json src/theme/my-palette.json --lint
polymorph theme schema system --out system.schema.json    # or: palette
```

A palette that names a `moreContrast` partner is admitted with it: a third path
(`polymorph theme validate my-system.json my-palette.json my-palette-strong.json`), or else the
file named for the partner beside the palette. Without either, admission refuses the palette, and
the report says where the partner is looked for.

- `validate` reports every fault in the laws' own messages, the font packages to install, a note
  when a name collides with a shipped system or palette, and the catalogue-only laws that do
  not apply to a guest theme.
- `emit` prints the emitted stylesheet. It is for handoff and inspection, not for installing. A
  product keeps the two JSON documents and compiles them in its build (`@polymorph/engine/vite`) or
  its install (`add`, then `update` after an edit), so the sheet is re-derived when a decision
  changes. A banner in the file marks it as a handoff. With `--lint` it writes the pairing's token
  values into the lint fragments at the project's root instead of printing the sheet: an app whose
  build compiles its theme has no sheet on disk for `add` or `update` to read them from, so this
  is how its reports keep naming the token nearest a raw value in its own theme.
- `schema` prints the JSON Schema for a system or a palette document, for an editor.

`theme hue <colour>` reads one colour, written as a palette writes one (`#rrggbb`, or
`rgb(r g b / a)`), into OKLCH with the engine's own reading (`oklchOf` in `@polymorph/theme`), and
prints its lightness, chroma and hue and the `accentHue` a palette takes from it, in whole degrees:

```sh
polymorph theme hue "#1F4FD8"   # #1F4FD8 is oklch(0.491 0.216 264.5) … "accentHue": 265
polymorph theme hue "#1F4FD8" --json
```

`--json` prints `{ color, l, c, h, accentHue }`. A grey (equal channels) has no chroma, and OKLCH
gives it no hue, so `h` and `accentHue` are `null` and the reading says that a palette whose
`chromaBudget` is `none` draws its accent from the greys. Text that is not such a colour exits 1
and names the forms. Like `validate`, `emit` and `schema`, it computes an answer and asks no MCP
tool, so no tool does its job.

[theming.md](theming.md) covers bringing your own theme in full.

### `icons`

`icons <declaration.json>` reads a brand's icon declaration: a JSON document whose `roles` name an
SVG file for each house role the brand draws its own way, and whose `icons` name one for each icon
of the brand's own. It compiles each drawing with the compiler the Vite plugin runs
(`@polymorph/engine/icons`), so a declaration that builds is one this verb accepts.

```sh
polymorph icons design/icons.json                                  # the report; exit 1 on a fault
polymorph icons design/icons.json --out src/brand-icons.ts          # for an app with no Vite plugin
polymorph icons design/icons.json --out public/polymorph/brand-icons.js   # for a page with no build
```

A fault names the file, what breaks `design/icons.md`'s rules in it, and the fix. Without `--out`
the verb writes nothing. With it, it writes the module that registers the drawings as it loads.
The TypeScript module also augments `BrandIcons`, so each of the brand's own names is an
`IconRole`. The JavaScript module imports `defineIcons` from the `polymorph.js` beside it (`--from`
names another). Like `theme`, it asks no MCP tool. [consuming.md](consuming.md#bringing-your-own-icons)
covers bringing your own icons in full.

### `check`

Runs the red rules over directories and files of another repository, with no ESLint or
Stylelint config there. Run it from that repository's root; with no path it reads the root, and it
takes several paths, each a directory or a file.

```sh
npx -y @metamorph-labs/polymorph@latest check src           # exit 1 on any violation
npx -y @metamorph-labs/polymorph@latest check src --json    # the report as data
npx -y @metamorph-labs/polymorph@latest check src/views/Settings.vue src/settings
```

It reads each `.ts`, `.tsx`, `.vue`, `.svelte`, `.html` and `.css` file it is named, and every one
below each directory it is named, as application code, through `verify` from `@polymorph/rules/verify`, the function the MCP server's
`validate` calls, so it reports what the rules report in an installed config. It writes nothing.

- **What it leaves out.** Dot-directories, `node_modules`, `dist`, `build`, `coverage` and `out`,
  as `update` does, and the vendored directory `polymorph.json` records, which the generated lint
  fragments hold to the vocabulary's own rules. A `.html` file is read as an Angular template, so
  it is read only in a project that uses the Angular vocabulary or with `--framework angular`;
  the report counts the ones it left. In a project that uses the elements a `.html` file is a
  page, which the red rules do not read, and the report counts those too.
- **An app that moves a screen at a time.** Where `polymorph.json` has a `moved` list, the files
  that have moved, as paths or globs from the root, `check` reads only the files in it, as the
  lint fragments hold only those, and a note counts the ones it left. A file named on the command
  line is held to the list too. An empty list holds no file. The setup skill's partly-moved
  reference has the procedure.
- **Which framework a file is in** is read as the MCP server reads it for `fix_file`: a `.vue` or
  `.svelte` file by its extension, a `.html` file as an elements page where the project uses the
  elements and not Angular and as an Angular template otherwise, a `.ts` module as an Angular
  component where its package uses the Angular vocabulary, and TSX as Solid where its package uses
  the Solid vocabulary and not the React one. A package uses a vocabulary when its nearest
  `package.json` depends on it or `polymorph.json` records that framework, so a page with no
  `package.json` is answered by its manifest. `--framework` sets it for every file.
- **What it prints.** Each file with a violation or a warning, then each rule it breaks with the
  rungs of the exception ladder that answer that rule (from the registry's law catalogue), then
  each report at its line and column. A rule the groups report as a warning (the usage rules,
  [rules.md](rules.md#the-usage-rules)) is marked `(warning)`. A file that does not parse is
  listed as not read. The last line counts the violations, then the warnings. When no file was
  read, the last line says so and does not say there are no violations: a directory of Swift or
  Kotlin holds nothing the red rules read.
- **`--json`** prints `{ ok, dir, moved, checked, files, notes }`: `dir` is the paths named,
  joined by a space, and `moved` the moved list, or `null` where there is none. Each file has its `path`, the
  `framework` it was read in, `fatal`, `violations` and `warnings`; each is a `verify` diagnostic
  (`rule`, `message`, `line`, `column`, `fix`, `alternatives`, `severity`) with the rule's
  `rungs`.
- **Exit code.** 1 on any violation or unread file, and on a usage error (a directory outside the
  repository or missing, an unknown framework, an unreadable `polymorph.json` or moved list); 0
  otherwise. A
  warning does not change it, as it does not change ESLint's.

### The verbs that ask the MCP tools

`card`, `search`, `component`, `axes`, `plan`, `validate`, `fix`, `emit`, `render`,
`theme propose`, `theme link`, `screen link`, `project check` and `project new` each call an
[MCP tool](#the-mcp-server) and
print its answer. A verb is the tool
of the same job and gives the same answer: the CLI turns the flags into the tool's arguments, and
the tool decides everything. Both read the vocabulary from the checkout that holds the bin, or
from the published package, and write into the directory the command runs in, which is the
tools' project.

| Verb | Tool |
| --- | --- |
| `card` | `get_system_card` |
| `search` | `search_components` |
| `component` | `get_component` |
| `axes` | `get_theme_axes` |
| `plan` | `get_install_plan` |
| `validate` | `validate` |
| `render` | `render_screen` |
| `fix` | `fix_file`; with `--dry-run` or `-`, `fix` |
| `emit` | `emit_screen` |
| `theme propose` | `propose_theme`; with `--save`, then `save_theme` |
| `theme link` | `open_in_studio` |
| `screen link` | `open_in_studio`, with `screen` |
| `project check` | `check_project` |
| `project new` | `new_project` |
| `add` | the CLI's own installer, which the tool `install` also runs |

A law holds the verb list to the server's table of tools
(`packages/mcp/src/verbs.test.ts`): every tool the server registers is some verb's job, and every
tool a verb names is one the server registers.

- **`--json`** prints exactly the tool's JSON answer and nothing else on stdout. The answer of
  `card` is Markdown, so its JSON is a string, and `card --runtime` still prints its length on
  stderr. A refusal prints `{ "error": "<the tool's
  message>" }`. `validate` given several files prints an array of answers, one for each file in
  the order named, and `theme propose --save` prints `{ "propose_theme": …, "save_theme": … }`.
- **Without `--json`** a verb prints a plain reading: the card as Markdown, a member as Markdown
  with its props, the theme axes as Markdown, a plan as `add --dry-run` prints it, each violation
  as one line (below), and each drawing with the path of its picture.
- **Exit codes.** 0 when the answer is clean; 1 when it reports violations, faults or a refusal,
  or the tool refused its arguments (an unknown framework); 2 when the command line cannot be read:
  a flag the verb does not take, a missing argument, a file that does not exist, a `--data` or
  `--empty` file that does not parse, or a `.json` file given to `validate` that is some other
  document than a screen spec (one with neither a `spec` field nor a `root`). A verb refuses a flag it does not declare rather than ignore it.
- **In this repository** a verb that writes is refused where its tool is refused: `add` refuses a
  checkout, as `install` does, and `emit`, `fix` and `theme propose --save` write here, as
  `emit_screen`, `fix_file` and `save_theme` do ([the project](#the-project)).

The CLI cannot load the tools itself, because `@polymorph/mcp` depends on it. Its entry point
supplies them: `cli.tools` is a function that calls one tool by name in the same process
(`toolCaller` from `@polymorph/mcp`), and `cli.serve` starts the server (`serveStdio`). The bin
loads each the first time a verb calls it, so `add` and `diff` never load the linters the tools
carry. The published package's bin (`packages/tools`) supplies the same two functions over the
registry and the files it ships, so every verb runs there with no checkout.

### Looking up: `card`, `search`, `component`, `axes`, `plan`

```sh
polymorph card --framework vue              # the system card for a Vue app
polymorph card --runtime --members Stack,Card,Text > card.md   # a run-time card; its length on stderr
polymorph search date picker --limit 5      # the query is every word after the verb
polymorph component Button                  # a wrong name gets suggestions, and exits 1
polymorph component Button Dialog --framework vue   # two members as a Vue app reads them
polymorph axes --properties                 # the axes, systems, palettes, roles and scales
polymorph plan button theme:pastel          # what `add` would copy; writes nothing
```

`plan` prints what `add --dry-run` prints for the same items, from the tool `get_install_plan`.

`component` prints, under `## Types`, the fields of each data type the member's props name and of
the types those name: a prop typed `PromptTrigger[]` is written from the fields of `PromptTrigger`.
The tool's answer holds them as `types`. Several members are printed one after another, and their
types once, after them. `search` says when nothing matched, and lists the nearest names under it.

### Checking: `validate` and `render`

`validate <file...>` reads each file and sends its text with its path in the project, so the
rules read it where it is. A `.json` file is a screen spec, sent as `spec` and checked against the
vocabulary. `-` reads stdin, named by `--filename`. A directory is `check`'s job, and `validate`
says so. Each violation is one line, and under it the lawful answer:

```text
src/App.tsx:4:7  polymorph/no-raw-interactive  Unexpected <button>. Use `<Button label="Save" />` (rung 1): …
    fix    one lawful rewrite, which `polymorph fix` applies
    use    <Button label> (rung 1)
    climb  rung 1 variant selection · rung 4 bespoke zone
screens/inbox.json  $.root  no component called `Modal` — did you mean `Dialog`, `Drawer`, `Popover`?
1 violation, 1 fault.
```

`fix` is the rule's own rewrite, shown in full when it fits on a line; `use` lists the members,
props and tokens the message names, with their rungs; `climb` lists every rung that answers the
rule.

`render <spec.json>` draws the spec in a browser, as `render_screen` does, and
writes one PNG for each drawing into `--out <dir>`, by default a directory beside the spec named
for it (`screens/inbox.json` → `screens/inbox.render/`). Each picture is
`<state>-<viewport>.png`: `sampled-phone.png`, `populated-desktop.png`, `empty-phone.png`. The
pictures are written with `--json` too, so a reader of the JSON answer finds each view's picture
by its `state` and `viewport`. The red rules, `check` and Prettier read no PNG, and this
repository's `.gitignore` leaves out `*.render/`. The reading lists the pairing, how each input was
filled, and each view with its picture's path and its faults under it. `--data` and `--empty` take
a JSON file each. `--system` and `--palette` take a shipped name, or a path ending in `.json` to
the app's own document; a palette's `moreContrast` partner is read from the file named for it
beside the palette. Without `--system`, the spec is drawn in the project's own pairing, as
`render_screen` reads it ([Seeing a screen](#seeing-a-screen-render_screen)). It exits 1 when a
view has a fault or a failed element, and when the spec is not lawful.

`render --url <address>` draws a page written in code, as the project's dev server serves it:

```sh
npm run dev                                       # in another terminal
polymorph render --url http://localhost:5173/settings
```

The pictures go to `polymorph-render/localhost-5173-settings/`, as `light-phone.png`,
`light-desktop.png`, `dark-phone.png` and `dark-desktop.png`; `--mode` draws one mode. Only an
address on this machine is drawn: `localhost`, `127.0.0.1`, `[::1]` or a name under
`.localhost`. `--any-host` lets another host through, for a person who asks for it; the MCP tool
has no such argument. It exits 1 when a view has a fault, when the page threw, and when the
server answered with an error.

### Writing: `fix` and `emit`

```sh
polymorph fix src/App.tsx                   # rewrites the file, as `fix_file` does
polymorph fix src/App.tsx --dry-run         # prints the fixed code; writes nothing
polymorph fix - --filename src/App.tsx < App.tsx > Fixed.tsx
polymorph emit screens/inbox.json src/screens/Inbox.tsx
polymorph emit screens/inbox.json Sources/App/InboxView.swift   # in a Swift package or an Xcode project
```

`fix <file>` is `fix_file`: the file is fixed where it stands, and the reading names how many
reports each rule's fixes answered and the violations left. `--dry-run`, and `-` for stdin, is
`fix`: stdout is the fixed code, ending in a newline, and nothing else, so it can be redirected
into a file, and what the fix did and what it left go to stderr. `emit <spec.json> <out>` is `emit_screen`: `<out>` is a
path in the project, and the file written is the emitter's, byte for byte. A spec for `ios` or
`android` takes no `--framework`, and a native repository is a project for its platform's screens
([the project](#the-project)).

### Writing: `prerender`

```sh
npx -y @metamorph-labs/polymorph@latest prerender public/index.html            # the page on stdout, the report on stderr
npx -y @metamorph-labs/polymorph@latest prerender public/*.html --write        # each page over itself
npx -y @metamorph-labs/polymorph@latest prerender pages/*.html --out dist      # each page at its path below dist/
npx -y @metamorph-labs/polymorph@latest prerender pages/*.html --dry-run       # the report alone, no page written
```

`prerender` writes into a page with no build the rendering of each `poly-*` element it holds, so
the page reads at its final layout before `polymorph.js` runs, and each element renders its member
in place once the script arrives ([consuming.md](consuming.md#prerendering)). The renderer is the
elements' prerenderer, a server build of the Solid members and the elements' definitions that
`pnpm --filter @polymorph/elements-ui build` writes to `dist/prerender/prerender.js`; the registry
names the path (`vendor.frameworks.elements.noBuild.prerender`), the CLI loads it from the checkout
or from the published tools, which ship it, and a checkout that has not built it is told the
command. The published tools export the same function as `prerender(html, { report, idPrefix })`
from `@metamorph-labs/polymorph/prerender`, for a server that writes each response.

It prints one line for each element it leaves as written and each warning, then a count for the
page. `--dry-run` prints the same report and writes no page. With `--out`, a page outside the
directory it runs in is written by its file name alone, and two pages written to one file, or a
page written over another page of the run, are refused before anything is written. It exits 1 when
a page writes a tag no element defines or an attribute its prop cannot read, and still writes the
page, with those elements as written; 2 for a command line it cannot read, a flag the verb does not
take, pages that collide, or a page that is not there. `packages/cli/src/prerender.test.ts` holds the verb,
`packages/elements-ui/prerender.test.ts` what the prerenderer writes, and the static-page check
what a browser does with it ([verification.md](verification.md#the-static-page-check)).

### Themes: `theme propose` and `theme link`

```sh
polymorph theme propose "calmer, more editorial, warmer paper"
polymorph theme propose "geometry=crisp denser" --based-on plain
polymorph theme propose calm --based-on journal/umber --save --dir design
polymorph theme propose calm --based-on journal --pins brand-pins.json --save --dir design
```

The intent is every word after `propose`. A word in the table moves its axis one step along the
order `axes` prints, or sets one value, and `<axis>=<value>` sets an axis to a value `axes` lists,
read from the registry; words apply in the order written, so the later of two that name one axis
wins. The reading lists what each word moved and the verdict. Under "not in the table" it lists
the words the table does not have. Under "not read" it lists, each with why, the words of degree
(slightly, somewhat, bit, little, very, much, less), which no move expresses, and each
`<axis>=<value>` whose axis or value the catalogue does not have, with the values it has. `--save`
then calls `save_theme` with the two documents,
into `--dir` (default `design`), and `--overwrite` replaces files already saved under the names.
It exits 1 when the proposal is not lawful or the save wrote nothing.

```sh
polymorph theme link journal
polymorph theme link design/systems/harbour.json design/palettes/harbour.json
polymorph theme propose calm --name Harbour --json > proposal.json
polymorph theme link --proposal proposal.json
```

`theme link` calls `open_in_studio` and prints a link that opens the theme in
[Studio](studio-internals.md#opening-a-link), for a designer to see on every member and change. It takes a
system and a palette, each a shipped one by name or the path of a JSON document, and the system's
default palette when the palette is left out. `--proposal` takes what `theme propose --json`
printed in their place. It exits 1 when the tool refuses the theme: an unlawful pair, or one too
large for a link.

### Screens: `screen link`

```sh
polymorph screen link design/screens/checkout.json
polymorph screen link screens/inbox.json --system journal --blocks screens/inbox-blocks.json
polymorph screen link screens/inbox.json --proposal proposal.json
```

`screen link` calls `open_in_studio` with `screen` and prints a link that opens one screen in
[Studio](studio-internals.md#opening-a-link), with the blocks it places and the system and palette it is
drawn in. The system and palette are those `--system` and `--palette` name, as `render` takes them, or
those of a proposal `--proposal` names.
Without either, a screen of a design project wears the pairing it wears there, and any other
screen the project's own, as `render` finds it. A screen of a design project brings its own
blocks. Another spec that places blocks names them with `--blocks`, a JSON file that holds them as
a list. The tool reads the screen back as Studio reads it before it answers. It exits 1 when the
tool refuses: a screen Studio would refuse, a screen that names an image or an icon (a link
carries no files), an unlawful pair, or a link over 32 KB.

### Design projects: `project check` and `project new`

```sh
polymorph project new design --system plain
polymorph project check design
polymorph project check design --previous ../design-before
```

A design project is the folder of JSON files Studio keeps a project in (`packages/project`,
[studio-internals.md](studio-internals.md#how-a-project-is-stored)): `project.json`, `systems/`, `palettes/`, `screens/`, `blocks/`,
`assets/`, `canvas.json` and `comments.json`. An agent edits it as it edits code, and checks it
after each edit. `project check <folder>` calls `check_project` and prints each fault as
`<file> <JSON path>: <sentence>`, or `<file>: <sentence>` for a whole file, then a warning for each
comment thread whose element is gone, the files whose parts have no id, the notes and what the
project holds. It exits 1 on a fault, and a warning does not change that. A folder that is not
there, or a missing folder name, exits 2. `--previous` names the folder of the version before, a
copy or a checkout of an earlier commit: a screen or block whose ids were lost takes them back
from there. `project new <folder>` calls `new_project` and lists the files it wrote and the ones
the folder held that it kept.

`polymorph project` with no verb lists the two and exits 2.

### Agents: `mcp` and `agents`

`polymorph agents [--harness <list>] [--remove <list>] [--framework <name>] [--native] [--no-claude-skills] [--force] [--dry-run]`
writes the files a
coding agent reads into the project it runs in: a marked block in `AGENTS.md`, a `CLAUDE.md` that
includes it, the skills in `.claude/skills/` and `.agents/skills/`, each written once for the
harnesses that read it, the native skill only in a project with an iOS or Android app or with
`--native`, the MCP server's entry for
Claude Code (`.mcp.json`), Cursor (`.cursor/mcp.json`) and Codex (`.codex/config.toml`), and the
system card. `planAgents` (`packages/cli/src/agents.ts`) returns them as data, from the registry and
the verb list, and `init` writes the same plan into a new app. `polymorph/agents.json` records the
hash of each part written, so a rerun brings an unedited part up to date, keeps an edited one and
names it, and removes one a release no longer writes; `--remove` stops writing for a harness,
`--no-claude-skills` stops writing `.claude/skills/` for a project whose people have the Claude Code
plugin and records that, `--force` overwrites, and `--dry-run` reports and writes nothing. It refuses to write an older
release's files over a newer one's. Like `add`, it refuses a checkout of polymorph and writes nothing outside the
project. [harnesses.md](harnesses.md) lists every file, who reads it, and how a rerun treats it.

`polymorph mcp [--project <path>] [--read-only]` starts the MCP server over stdio, with the flags
`polymorph-mcp` takes, read by the same parser (`serverFlags`), and through the same function
(`serveStdio`), so the two are one server.
`--project` is resolved against the directory the command runs in. From then on stdout is the
protocol: a refusal goes to stderr, and the command exits when the client closes stdin and every
request has its answer.

## The MCP server

`packages/mcp` — bin `polymorph-mcp`; in this repository, `pnpm mcp`. Published with the CLI as
`@metamorph-labs/polymorph` (`packages/tools`), whose `polymorph mcp` and `polymorph-mcp` start the
same server with the same flags.

A [Model Context Protocol](https://modelcontextprotocol.io) server that exposes the system to an
agent as tools. It runs over **stdio only**: no auth, nothing to host. Only the live tools open a
port, on the loopback address, for Studio's window ([The live tools](#the-live-tools-working-in-studio)). From a checkout it
builds the registry at startup from the checkout that contains it. The published package reads the
registry of its release, which it ships.

A client reads the instructions and the whole tool list before its first call, in every session.
The instructions say once how each framework reads a prop and how a tool that reads code tells its
framework, and no description repeats it; `packages/mcp/src/server.test.ts` holds the two to a
ceiling in characters. The server answers `initialize` and `tools/list` without loading the red
rules, TypeScript, Prettier or a member's source: each tool loads its modules the first time it is
called (`packages/mcp/src/thin-front.test.ts` reads the imports, and
`packages/tools/packaging.test.ts` the modules the installed bin loads). `polymorph-mcp` starts
sooner than `polymorph mcp`, which loads the CLI first, so the plugin starts the bin. Every answer
is JSON with no indentation.

Some tools read and some write, and each declares which in its annotations. A client shows these
annotations to the person deciding whether to approve a call.

### The tools that read

Marked `readOnlyHint`. None writes a file.

| Tool | What it answers |
| --- | --- |
| `search_components` | Finds members by name, by another name the alias table `design/aliases.json` gives them (what other systems call a member: `modal`, `wizard`, `sidebar`, `profile picture`), by purpose, prop, tier or variant, ranked: a name, then another name, then a word at the start of a word in the purpose, then a word inside one. An empty query lists the catalogue. A query of several words is read as a name with its words joined (`date picker` is `DatePicker`), as another name (`key value`), and word by word, and the best reading ranks it. Word by word, a member is found when one of the words is its name or another name, or when every word is in its names or its purpose, and one that answers some of the words ranks below one that answers all of them. Filters: `tier`, `origin`, `platform` (leaves out the members absent there; default `web`), `framework` (leaves out the members with no shell in that framework; default `react`), `limit`. Each hit says what it matched on (`name`, `` alias `wizard` ``, `purpose`, …). A query that matches nothing is answered with up to three members whose names are nearest it, each with `matched` `nearest name`, by the near answer the spec check's faults give (`nearest` in `@polymorph/spec`). |
| `get_component` | One member as one framework reads it: props with printed types, the fields of each data type a prop names (`types`), lawful variant × tone cells, states, `data-*` attributes, the framework's entry in `frameworks` and its `dependencies` (members and packages). `framework` names the framework; omitted, it is the one the project's install manifest records or whose vocabulary its `package.json` depends on, and React's in a server with no project. The repository's paths (`files`, `spec`, each framework's sources and file closure), the tokens and selectors the member's recipe reads and its spec's prop order are left out, because a project has none of them; `full: true` answers with the registry's whole entry instead. `names` reads several members in one answer, `{ components, types }`, each data type once, with any name that is no member in `unknown`. `source: true` adds the member's own files in that framework: the member, its recipe and its states fixture. A wrong name gets suggestions (`Modal` → `Dialog`). |
| `get_install_plan` | What `polymorph add <items>` would copy: the file closure, packages and ranges, fonts. Takes the same items as `add`, and an optional `dir` and `framework` (`vue`, `svelte`, `solid` or `angular` plans that vocabulary's components, and `elements` plans no member and one theme sheet; omitted, the project manifest's framework, and a different one is refused). Writes nothing. |
| `get_system_card` | The system card. The tool the server's instructions say to call first. `platform` (default `web`) renders it for one platform: absent members left out, adapted ones with how they render. `framework` (`vue`, `svelte`, `solid`, `angular` or `elements`) renders it for an app in that framework. `runtime: true` gives the run-time card instead, the text `runtimeCard` from `@polymorph/screen/card` returns, for `framework` `react` or `elements`, the `members` a product allows and its `addresses` (`allowed` or `refused`); `packages/mcp/src/verbs.test.ts` holds the two equal. |
| `get_theme_axes` | The axes and their values, the systems and palettes, the colour roles, the roles a palette may pin to an exact colour (`pinRoles`) and the scales. `customProperties: true` adds every `--pm-*` property; `tokenValues: true` adds each system's token values. |
| `validate` | Submit `code` (TSX or CSS) and get the red-rule violations the repository's own lint run reports, with the same rules and the same lines, each with the ladder rungs that answer it, and the code's faults against the registry ([below](#code-checked-against-the-registry)). Code is parsed, never executed. Or submit `spec` (a screen spec, as the document itself or as its JSON text) and get it checked against the registry, then emitted for the framework and read by the red rules, so a spec it accepts is one `emit_screen` writes. Optional `filename` (where the code would live; `.css` routes to Stylelint, `.vue` to the Vue parser, `.svelte` to the Svelte parser, `.html` to Angular's template parser), `surface` (`application`, the default, or `vocabulary`) and `framework` (each checks a spec against that framework's vocabulary; `vue` lints unnamed markup with no block as a component's template, at the lines it was given, and code that opens with `<template>` or `<script>` is a single-file component either way; `svelte` lints unnamed code that opens with markup as a component; `solid` lints TSX as Solid's; `angular` lints unnamed TypeScript as a component module, its inline template included, and unnamed markup as a component's template; `elements` answers unnamed markup, and any `.html` file, with a `fatal` that says the red rules do not read HTML pages; otherwise TypeScript or CSS is linted as itself). Without `framework`, the project decides as it does for `fix`: TSX and a web spec are Solid's in a project whose package depends on `@polymorph/solid-ui` and not `@polymorph/react-ui`, and React's otherwise, so the two tools read one fragment alike and `emit_screen` writes a spec this accepts. |
| `fix` | Submit `code` (TSX, a Vue or Svelte component, an Angular module or template, or CSS, with the same optional `filename`, `surface` and `framework` as `validate`, read the same way) and get it back with every violation that has exactly one lawful rewrite already rewritten. A fault against the registry is a choice between near answers, so it is reported and never rewritten. Without `framework`, TSX is Solid's in a project whose package depends on `@polymorph/solid-ui` and not `@polymorph/react-ui`, and React's otherwise. These are the rules' own fixes, the ones `eslint --fix` applies ([rules.md](rules.md#what-the-rules-fix) lists them). Whether the `<button>` fix applies is decided by the project rather than by a lint config (below). The answer contains the fixed `code`, `changed`, `fixed` (rule → how many of its reports the fixes resolved) and the remaining `violations`, which need a decision, each with its ladder rungs. A stylesheet comes back unchanged, because no CSS rule has a fix. Writes nothing. |
| `propose_theme` | Turns an `intent` in plain words ("calmer, more editorial, warmer paper") into a complete candidate system and palette, resolved through the real engine, with a verdict (`lawful`, `faults`), its `warnings` (what a field left unset does, such as greys that take the accent's hue), a `rationale` per recognised word, the words that moved nothing in `unmapped`, and `words`: every piece of the intent in the order written, with its place and what the proposal made of it (`read`, `unread`, `unknown`, `ignored`, or `name` for the product's name). A word of the form `<axis>=<value>` sets an axis to one of the values `get_theme_axes` lists. A word of degree (slightly, very, less), which no move expresses, and an `<axis>=<value>` the catalogue does not have are in `unmapped` too, each with why in `unread`. Optional `basedOn: { system, palette }`. Optional `pins: { light, dark }` is a brand's exact colours per role ([theming.md](theming.md#pins)): the palette carries them as given, and the accent hue and the neutral hue and tint are read from the pinned fill and page. The recognised words are listed in the tool's description. The proposer is `proposeTheme` in `@polymorph/project/propose` (`packages/project/src/propose.ts`), which takes the house systems and palettes as an argument and runs in a page as on a server. |
| `render_screen` | Draws a screen `spec` in a real browser under a `system` (and optional `palette` and `mode`; omitted, the project's pairing), or a page the project's dev server serves at `url`, light and dark, at a phone and a desktop width, and returns the layout faults measured in the page as data, followed by one PNG for each view. `data` and `empty` fill the spec's inputs. Needs Playwright's Chromium. Writes nothing. [Seeing a screen](#seeing-a-screen-render_screen) covers it. |
| `open_in_studio` | A link that opens a system and a palette in [Studio](studio-internals.md#opening-a-link): `https://polymorph.dev/studio#open=v1.theme.<payload>`. Takes `proposal`, an answer of `propose_theme`, or `system` and `palette`, each a shipped one by name or a document; an omitted palette is the system's default. The theme engine admits the pair first, and the project core's `encodeLink` writes it, so Studio reads back the same two documents. The answer is `url`, the two names, `size` and `limit` (the payload's characters and the most it may have, `LINK_LIMIT`), `notes` and `next`. A palette's `moreContrast` is left out, with a note, because Studio opens a linked palette without its partner. The theme is in the link's fragment, which a browser never sends to the site. An unlawful pair, a name the catalogue lacks and a payload over the limit are refused. The address is the published packages' `homepage` with `/studio` (`STUDIO_URL` in `packages/mcp/src/studio-link.ts`). With `screen`, a screen spec as an object or its JSON text, or the path of its file, the link opens that screen, `v1.screen.<payload>`, with the blocks it places and the pair it is drawn in, and the answer adds `screen` and `blocks`, the screen's name and how many blocks it brings. A file in a design project's `screens/` brings the blocks it places and, when no pair is named, the pairing it wears there; another spec names its blocks in `blocks` and wears the pair named or the project's own, as `render_screen` finds it. The tool reads the screen back as Studio reads it first, and refuses one Studio would refuse and one that names an image or an icon, since a link carries no files. Writes nothing. |
| `check_project` | Takes `path`, a design project's folder (relative to the project, or absolute; a server with no project takes only an absolute one), and an optional `previous`, the folder of the version before. Reads the files the project's layout names (`isProjectPath` in `@polymorph/project`) and no other, follows no link, and checks them with the project core's `fromFiles`, as Studio reads a folder. The answer is `ok`, `holds` (how many screens, blocks, systems, palettes, assets, frames and comment threads), each fault with its `file` (as the folder holds it), its JSON `path` and the element's `id` when the file holds one, `warnings` (a comment thread whose element is gone), `ids` (for each file, how many parts have no id and take a new one, how many keep the one they had in `previous`, and the paths of the new parts of a file that holds ids) and `notes` (an older format, a screen in a file its name does not give, a screen `project.json` does not list). Writes nothing. |

`validate`, `fix` and `fix_file` return a rule the groups report as a warning (the usage rules,
[rules.md](rules.md#the-usage-rules)) in `warnings`, apart from `violations`, and `ok` reads the
violations alone, so a source with only warnings is lawful. `emit_screen` writes a screen whose
emitted code has only warnings and returns them in `warnings`. Each diagnostic carries its
`severity`, `error` or `warning`, as ESLint's result gives it.

Each violation `validate` and `fix` return carries its answer as data, beside the `message`, the
`law` and the `climb` (the ladder rungs that answer the rule, each `{ rung, name }`). The answer's
`ladder` describes each rung its reports name once, `{ rung, name, summary, declaredAs }`, in the
ladder's order, so twenty reports that name rung 4 carry its description once. A reader that reads
only `climb[].rung` and `climb[].name`, as the CLI's reading does, reads the answer as it read one
that repeated the description in each report. `fix` is the rule's own rewrite
when the violation has exactly one: `{ range, text }`, the edit `eslint --fix` makes, as a range
of the submitted code and the text that replaces it. It is `null` when the answer is a decision.
`alternatives` lists the lawful answers the message names, in its order, each as
`{ member?, prop?, token?, rung }`. `<Inline gap={4}>` in a message is
`{ member: 'Inline', prop: 'gap', rung: 1 }`, and `--pm-space-4` is
`{ token: '--pm-space-4', rung: 1 }`. `rung` is `null` for the vocabulary's own rules, which no
rung answers. The alternatives are read from the message itself
(`packages/rules/src/rules/alternatives.ts`), so the two never disagree. `@polymorph/mcp` exports
the types as `Violation`, `DiagnosticFix` and `Alternative`.

### Code checked against the registry

The red rules ask whether code makes a design decision. They pass `<Modal>`, `<Stack padding={4}>`
and `<Badge tone="red">`, which a compiler refuses. So `validate`, `fix` and `fix_file` also read
each member a file writes and check it as a spec's element is checked (`checkCode`,
`packages/spec/src/code.ts`). Each fault is a violation of one of four rules, with its `law` and
`climb` as a red rule's has:

| Rule | Reports |
| --- | --- |
| `registry/member` | a member the vocabulary does not have, or a part its member does not have |
| `registry/prop` | a prop the member does not declare |
| `registry/value` | a literal value the prop's type does not hold, a variant × tone cell the grid lacks, two props the member does not read together, and an icon name that is not a role |
| `registry/required` | a required prop left out, and content on a member that takes none |

The message names the nearest lawful answer (`` `Stack` has no prop `padding` — did you mean `p`? ``),
and `alternatives` holds it as data. The answer is found by spelling, by edit distance, and by
the alias table `design/aliases.json`, which holds what other systems call a member, a prop, a
value or an icon (`Modal` → `Dialog`, `padding` → `p`, `trash` → `delete`). A spec's fault
names the same answer.

The frameworks read are React and Solid TSX, a Vue single-file component's template, a Svelte
component's markup and an Angular component's template, where a member is found by its selector
(`pm-button`). An elements page is HTML, which nothing here reads. In a template a node is a slot
and an event a listener, so only a required prop that holds data is held there.

What is left alone, because the check cannot know it is wrong:

- a component the file declares, or imports from anywhere but a vocabulary or foundation package,
  a vendored member's own file (`./structure/Badge`) or the module the project imports its
  members from;
- a name a package exports that is not a member (`Toaster`, `PageTransitions`, `BrandMark`), and a
  selector no member has;
- `key`, `ref`, `aria-*`, `data-*`, `patch` and the style props, which the red rules answer;
- a value computed when the page runs, and the required props of an element that spreads props;
- an icon name in lower kebab case that is not a role, which a brand's icon declaration may add.

`packages/spec/code-sweep.test.ts` holds every app, gate fixture, starter and code block in the
docs, the specs and the skills to no fault.

### Seeing a screen: `render_screen`

`validate` says whether a spec is lawful. A lawful spec can still be a bad screen: a row of
actions wider than a phone, a title squeezed under its neighbours, a table drawn with nothing in
it. Those show only when the screen is drawn. `render_screen` draws it and returns what a reader
would see and what a reader would miss.

It takes:

| Argument | Meaning |
| --- | --- |
| `spec` | A web screen spec, as an object or as JSON text, as `validate` takes it. It is checked the same way first, and an unlawful spec is answered with its faults (`specFaults`) and not drawn. A spec for `ios` or `android` is refused, because a browser does not draw its members. |
| `url` | In place of `spec`: a page the project's own server serves, such as `http://localhost:5173/settings` ([A page written in code](#a-page-written-in-code)). |
| `system` | A shipped system by name, or a system document of the project's own, its JSON as an object. Omitted, the pairing the project names: the first system and its palette in the Vite config's `polymorphTheme({ systems, palettes })`, read from the documents it names, or else the first shipped system and palette `polymorph.json` records. `notes` says which file it was. A server with no project, or a project that names none, asks for it. |
| `palette`, `mode` | A shipped palette by name or a palette document of the project's own, and `light` or `dark`. Omitted, they are the palette and the mode the system declares; an omitted palette must then be a shipped one. With `url`, `mode` draws that mode alone, and omitted, both. |
| `moreContrast` | The palette document an own palette's `moreContrast` names, when it names one. |
| `data` | The populated screen: a JSON value for each input, by input name. |
| `empty` | The empty screen: values laid over `data` for a second drawing, such as `{"tickets": []}`. |
| `viewports` | `phone`, `desktop` or both. Omitted, both. |

The answer is a JSON text followed by the pictures, as MCP image content. The JSON holds the
`pairing` that was drawn and one entry in `states` for each drawing. A state lists how every input
was filled (`inputs`) and one view for each width. A view has the `window` (375 by 812 for
`phone`, 1440 by 900 for `desktop`, the sizes `pnpm proof` shoots at), the `pageHeight`, the
number of its `image`, its `faults`, the text a member shortened with an ellipsis (`truncated`)
and the elements that threw while they rendered (`failed`). `ok` is true when no view has a fault
or a failed element. A picture is of the whole page from its top, up to three windows of height,
and `imageHeight` says how much of the page it shows. The phone is drawn at two device pixels a
point, so its text can be read.

A system or palette of the project's own is admitted under the theme's laws, as
`polymorph theme validate` admits it, and the page wears the sheet admission compiles; a theme the
laws refuse is not drawn, and `fatal` names the law. The page carries the font families the
shipped systems use. A family of an own system that is not among them is drawn in its fallback
stack, and `notes` says so, because text in another face has other widths.

**The faults** are measured in the page (`packages/engine/src/testing/measure.ts`), over the whole
document and not only the part in the picture. Each names its element as an author would
(`Button "Create key"`, `span "Seats" in SettingsRow`) and gives the numbers.

| Fault | What was measured |
| --- | --- |
| `sideways-scroll` | The page scrolls sideways, or a layout region pans because its content is too wide for it. A region built to pan is not reported: a table that marks itself overflowing, a tab list, a named or focusable scroll region. |
| `clipped-text` | Text its own box cuts with no ellipsis, or text drawn outside a box too narrow for it. |
| `broken-figure` | A figure laid over more than one line: digits and the marks a number is written with, with a sign, currency or unit before or after them, broken where a member lets a word break anywhere. A letter between two digits makes a code, which is not measured. |
| `small-target` | A control whose hit area is under 24px, with another control inside the 24px circle centred on it. This is WCAG 2.2's target size, with its spacing exception ([layout.md](layout.md) has the floor). The hit area is asked of the page point by point, so a checkbox's label row and a text field's frame count. |
| `cut-off` | Text or a control hidden by a box that clips it, or lying past an edge of the page, where nothing scrolls to it. |
| `no-gap` | A member that touches another member with nothing between them, in a box that lays its children out in flow (a field directly above a table in a Card), or whose border lies against the inside of a box's border with no inset. A member that paints nothing (a Table, an Image's frame), a member's own parts, members in a flex or grid container, and a bar that runs edge to edge are not reported. |
| `page-edge` | A member that draws a box, or a line of text, whose left or right edge lies against the window or the inside of the page's `main` region with no inset, where that region paints a fill or a border (AppShell's content region, beside the rail). Text is measured by its own words. A bar that runs edge to edge, anything positioned (an overlay's panel, a drawer, a toast) and anything in a region built to pan are not reported. A screen composed from controls takes AppShell's `contentLayout="page"`; a page archetype insets itself. |
| `stretched-control` | A button, or a link drawn as one, wider than 40rem and three times or more as wide as its label: a column stretches it. A control in a column no wider than 40rem, a phone form or a dialog's footer on a phone, fills it as before, and a control a member draws as its own part is not measured. |
| `blank-region` | A picture that did not load, a frame whose page has loaded and draws nothing, or a member, or an element named as a picture, at least 48px each way that draws no text, picture, control or painted box: the page around it shows through. A frame not yet given its page, and a member that holds a live region (an empty ChatThread), are not measured. |
| `unseen-focus` | A control that, with keyboard focus, draws no mark, draws only an outline under 2px, or draws an outline under 3:1 against what it is drawn on or cut by a box that cannot scroll to it (WCAG 2.4.13 and 1.4.11). A mark on the box around the control, such as a field's frame, counts. The page gives each control focus as the keyboard does, after the picture is taken. |

#### A page written in code

With `url`, the tool draws a page the project's own server serves, in place of a spec, so a
screen written in code is seen and measured as a spec is. The page is drawn in its own theme and
with its own data, so `system`, `palette`, `data` and `empty` are refused beside it. It is drawn
in both windows, and in a `light` and a `dark` state unless `mode` names one: each state is a
window whose preferred colour scheme is that mode, and where `<html>` carries polymorph's
`data-mode`, the attribute is set to it as the theme runtime sets it. A page with no `data-mode`
is drawn as it answers the colour scheme, and `notes` says so.

The page settles before it is drawn, in four waits: its `load` event (up to 30 seconds), the
network falling quiet, with no request in flight for half a second (up to 10 seconds, after which
it is drawn as it stands and `notes` says so), its fonts, and two frames. The mode is set after
that, and two more frames are given. The picture is taken with animations stopped, and the
measure then waits for any motion still running before it reads the page. A dev server's socket
for hot reload is not a request, so it does not hold the page.

The measure is added to the page as a script (`measure.js`, built beside the screen page from
the same `measure.ts`), with the page's Content Security Policy set aside for it. A fault names a
member by the slug it writes on its root (`data-member`), as the registry names it. The answer
gives the address drawn as `url`, and lists the page's own errors, and an error status from its
server, under `errors`.

Only an address on this machine is drawn: `localhost`, `127.0.0.1`, `[::1]` or a name under
`.localhost`. Another host is refused before a browser starts, because a page on another host is
not the project's to measure, and the tool has no argument that allows one. The window is held to
this machine too: its navigations are fetched without following a redirect, and a redirect or a
script that sends the window to another host is stopped before the request is made, and the
answer says where it was sent. What the page loads into itself, a font or a frame from another
host, is loaded as the page asks. The command line
does, for the person who types it: `polymorph render --url <address> --any-host`. Where nothing
answers at the address, the answer says to start the dev server.

Three decisions shape the tool.

**Where the page is built and served.** The drawing is done by the docs site, not by the server:
`apps/docs/screen.html` is a third document of that app, with no route and no chrome, and
`src/screen/main.tsx` draws the spec with the run-time renderer `@polymorph/react/screen` and the
real vocabulary ([run-time-screens.md](run-time-screens.md)). The site's crawlers are told not to
index it. The server passes the page the spec, the
pairing, the data and its registry's member names, by which a layout fault names a member. What
the spec's names mean is the run-time core's vocabulary table, which `pnpm registry` writes from
the same registry, so the page loads no registry of its own. The server runs over stdio from a checkout and its
dependency list is pinned, so it has no bundler and may print nothing on stdout. Its entry point
names a program the docs site owns, `apps/docs/screen.build.mjs`. The first call to the tool runs
that program as a child process. It builds the screen page in memory with the site's own Vite
configuration, in a mode that leaves out the files only the site serves, and sends the files back
over the process channel. The files stay in the
server's memory for its lifetime, as the registry does, so a change to the vocabulary shows after
the server restarts. The browser is given the files by request interception under an address
nothing listens on. No port is opened and no file is written. Every other request the page makes
is refused and listed in the answer as `blocked`. The published package ships the page built
(`dist/screen/`, written by the same builder when the package is built), and its server reads those
files and starts no build.

**The browser is optional.** Playwright is an optional dependency of `@polymorph/mcp` and of the
published package, loaded when the tool is called and by no other tool. An install does not
download a browser. Where Playwright or its Chromium is missing, the tool answers with a tool error
that says which and gives the command, and every other tool works as before. The entry point names
the command (`browserSetup`): a checkout's is

```sh
pnpm exec playwright install chromium
```

and the published package's is `npx -y playwright@<version> install chromium`, with the version of
the Playwright it loads, because each version downloads its own Chromium.

**What fills the inputs.** A spec binds its content to inputs and holds no data, so a picture
needs some. The caller decides which pictures it gets:

- With `data`, the screen is drawn populated. An input `data` leaves out is sampled.
- With `empty` as well, a second drawing lays `empty` over `data`. `empty` alone draws only that.
- With neither, there is one drawing, in which every input is sampled from its declared type by
  the run-time core's rule (`sampleOf` in `@polymorph/screen`): a string is its own name in
  brackets, a number is 0, a boolean is false, a list is empty, a type that admits `null` is
  `null`, and any other type is absent. No data is invented, so the sampled screen shows where
  the data goes.

A callback is never a function the caller passes, because JSON holds no function. The run-time
core decides by the prop or field the callback is bound to
([run-time-screens.md](run-time-screens.md#callback-inputs)). Where that prop's function returns
a value and the prop may be left out, nothing is passed and the member answers by default.
Elsewhere a stub answers by its return type: nothing for `void`, `false`, `0`, an empty list,
and for `string` a key for its first argument (its `id`, the value itself, or a serial for each
object), which is what a `getRowId` is asked for. A callback bound where no callback receives it
is a fault, and the picture draws its fault in place. A key in `data` or `empty` that names no declared input, or names a
callback, refuses the call, so a mistyped name cannot leave a sampled screen that its caller
believes is populated. A cell renderer is code and cannot be passed, so a column given as data
shows each row's value as text.

The picture is drawn with the React members. Every web framework's members import the same
recipes, so the layout measured is the layout of each. Only shipped systems and palettes can be
named. Motion is set to `none` for the drawing, so a picture is of the settled screen.

### The tools that write

Each one writes what a read tool returned into the project (below) and nowhere else. An agent can
already edit files. It should call one of these instead, because what gets written is the system's
own output: the emitter's bytes, the installer's plan, the documents the engine admitted. An
agent's own copy of that output could drift from the vocabulary.

| Tool | What it writes |
| --- | --- |
| `emit_screen` | Takes `spec` (a screen spec, as an object or as JSON text, as `validate` takes it) and `path` (relative to the project). The framework is the `framework` argument or, without one, the path's extension: a `.tsx` file emits for Solid with `framework: "solid"` or in a package that depends on `@polymorph/solid-ui` and not `@polymorph/react-ui`, as `validate` checks a spec, and for React otherwise, a `.vue` or `.svelte` file for Vue or Svelte, and a `.ts` module an Angular standalone component. A spec whose platform is `ios` emits a `.swift` file and one for `android` a `.kt` file, and `framework` is refused for either; a Swift package, an Xcode project or a Gradle build with no `package.json` takes only its own platform's screens ([the project](#the-project)). Checks the spec exactly as `validate` does, a native spec against its platform's member package too; an unlawful spec writes nothing and returns its faults. A lawful one is compiled by the emitter (below), checked against the red rules (a native file against the native screen contract's law), and written, formatted with the Prettier config that applies to `path` (a native file as the emitter lays it out). The answer names the component (for SwiftUI the view, for Compose the composable), the `language` (`tsx`, `vue`, `svelte`, `angular`, `swift` or `kotlin`) and whether the file was `written`, `replaced` or `unchanged`, and adds a note when the package the file was written to does not depend on the framework's vocabulary (`@polymorph/react-ui`, `@polymorph/solid-ui`, …), which the file imports from. `framework: "elements"`, or a `.html` path in a project that uses the elements, is refused with the reason, because HTML has no way to bind a screen's callbacks and node renderers. |
| `install` | `polymorph add <items>`, applied. It takes the same `items`, `dir` and `framework` as `get_install_plan` and does what that plan describes: it vendors the file closure, records it in the manifest, adds the packages to `package.json`, extends the lint configs, and for a theme adds the pre-paint script to `index.html` and one import to the app entry. The answer lists what was `written`, what `cameAlong`, the files it `kept` because they were the project's own, and the project files it `extended`. It does not run a package manager. In an elements install it vendors no member and says why, and writes a theme into the install's theme sheet. |
| `save_theme` | Takes `system` and `palette` (the two documents `propose_theme` returns, as returned or edited since), an optional `dir` (default `design`) and `overwrite`. Admits the pair through the theme engine again. An unlawful pair writes nothing and returns the laws' messages. A lawful one is written as `<dir>/systems/<name>.json` and `<dir>/palettes/<name>.json`. The answer lists the font packages to install, each warning, the catalogue laws that did not run, and what to add to the build. |
| `new_project` | Takes `path` (a folder of the project), an optional `system` (default `plain`) and an optional `name` (default the project directory's). Writes an empty design project there: `project.json` with the system and its default palette as the main pairing, the two documents, an empty asset list, canvas and comment list, and no screens. The system and palette are the folder's own when `systems/` or `palettes/` holds them, as `save_theme` writes them into `design/`, and the house ones otherwise. A file the folder holds is kept as it is. The folder as it would be is checked as `check_project` checks it first, and a fault writes nothing and comes back in `faults`. A folder that holds a `project.json` is refused. It writes into a git repository as well as a project the other write tools take. |
| `fix_file` | Takes `path` (a TypeScript or JavaScript source file, a `.vue` or `.svelte` component, an Angular `.html` template, or a `.css` file, in the project), an optional `surface` and an optional `framework`. Without `framework`, the file and its package decide: a `.ts` module in a package that depends on `@polymorph/angular-ui`, or in a project whose manifest records Angular, is an Angular component, its inline template read; TSX is Solid's in a package that uses `@polymorph/solid-ui` and not `@polymorph/react-ui`. Applies `fix` to the file where it stands and writes it back when a fix changed it, so the code never passes through the conversation. The answer is `changed`, `fixed` and the remaining `violations`, without the code. A file that does not parse is left untouched. A stylesheet is also left untouched and only reported. |

What the write tools do not do:

- **Write anything unlawful.** Each one checks first, with the same check its read-only
  counterpart uses, and a refusal writes nothing. `emit_screen` also runs the red rules over the
  emitted code before writing it, as `pnpm emit` does. A lawful spec can still contain a value the
  rules read as a design value, so the output is checked too.
- **Replace someone's work without saying so.** `install` has no `--force`. A file it did not
  write, or wrote and the project has edited since, is kept and named in the answer. `emit_screen`
  replaces a file only when that file is itself an emitted screen, and refuses any other existing
  file. Regenerating an emitted screen after its spec changes is the normal workflow. It overwrites
  hand edits to the emitted file, which is why state and handlers belong in the container.
  `save_theme` reports a file already saved under the same name instead of replacing it, unless
  the call passes `overwrite: true`.
- **Delete a file**, or write outside the project. A path is resolved before it is written, so a
  link inside the project that points out of it is refused too. The project is a directory with a
  `package.json`, or with a `polymorph.json`, which marks a page with no build, or a native
  project, which takes only its platform's screens ([the project](#the-project)).
- **Change more than was asked.** `fix_file` is the only tool that edits a file someone else
  wrote. It changes only what a rule's fix changes. It does not reformat, and it changes nothing a
  rule did not report.
- **Import a member from a package the project does not have.** One fix imports a member: a
  `<button>` rewritten as `Button`. That fix has to name a module, the framework's vocabulary
  (`@polymorph/react-ui`, or `@polymorph/solid-ui` for Solid TSX); an element is not imported by
  name, so in elements the `<button>` is reported and never rewritten. `fix_file` checks the package
  the file is in and rewrites only when that package depends on it. Otherwise the `<button>` is
  reported and left as it is, with a note when it would otherwise have been rewritten. `fix`
  receives a fragment rather than a file, so it assumes the vocabulary, as the spec emitter does.
  The exception is a project known to vendor: its root has an install manifest and no dependency
  on the package. Neither tool reads the project's ESLint config. This is the one place the tools
  can differ from the project's own `eslint --fix`, which rewrites a `<button>` only where the
  config spreads `fixableRawControls` (or `fixableSolidControls`).

One write can stop halfway. The installer copies and records the vendored source before it edits
the project's lint config. If it cannot edit the config, a retry can then complete the install.
`install` returns an error that says the source is on disk, gives the lines to add, and says to
call it again.

`install` and `new_project` are annotated as additive writes. `emit_screen`, `save_theme` and
`fix_file` are annotated as writes that can replace a file (`destructiveHint`).

### The live tools: working in Studio

A designer who has a project open in [Studio](studio-internals.md#connecting-an-agent) can let their agent
work in it while they watch. Studio is the only writer. The agent reads the project and the
designer's selection, and sends operations, which Studio checks and applies as it applies the
designer's own edits.

| Tool | What it does |
| --- | --- |
| `connect_studio` | Starts the bridge, a server on `127.0.0.1` at a port the system picks, and answers a code: the port and an eight-character secret, `52814-K7QM-3XRP`, with the time it expires and what to tell the designer, who types it into Studio's Connect an agent. Asked again while the code waits, it answers the same code, and once Studio is connected it says so. `agent` is the name Studio shows beside the agent's steps. `end: true` ends the connection. |
| `get_studio_selection` | What Studio shows: the project's name and revision, whether the tab writes it, the area, the screen on show and its file, its state, each selected element by id with its member and props, and the frames, groups, notes and arrows selected on the canvas. `changed` names `project` and `selection` when each changed since the agent last read it. `wait: true` answers at the designer's next change of what is selected or on show, within 50 seconds. |
| `get_studio_project` | The project's files as the folder holds them (`toFiles` in `@polymorph/project`), each JSON file parsed, the assets listed and not read, and the `revision` they are at. `paths` reads only those files. |
| `apply_in_studio` | Sends `operations`, at most 200, with a `label` of at most 80 characters. Studio applies them through the dispatch a designer's edit takes, so the project core's checker reads them, and they become one step of the history labelled `<agent>: <label>`, which undo takes back. The answer is the step's id and the revision after it, or every fault and no change. |

The connection is made as follows:

- The bridge listens on `127.0.0.1` only. It answers a request only when its `Host` header is its
  own address and its `Origin` header, when one is sent, is its own origin. It sends no CORS
  header and reads only a body sent as `application/json`, so a page on another site can neither
  read its answers nor send it a request a browser would let through.
- It serves one page: the window Studio opens, under a content security policy that runs only the
  page's own inline script. The window takes a message only from the window that opened it, and
  only from Studio's origins (`STUDIO_ORIGINS` in `@polymorph/project`: the site, and the docs
  app's development and preview addresses), and announces itself only to them, with the version of
  the connection it speaks (`LIVE_PROTOCOL`). Studio refuses a window that speaks another.
- Studio sends the secret only to the bridge's origin and takes messages only from the window it
  opened. The bridge compares the secret with its own in constant time. It counts a wrong code,
  and a code sent for an origin the list does not name, and five spend the code. A code lasts ten
  minutes and works once. The bridge then gives the window a token of 32 random bytes, which
  every later request carries.
- Studio opens the window only from the designer's press of Connect, with the code they typed, so
  nothing applies without a connection the designer made.
- The connection ends when the designer closes the window or disconnects in Studio, when Studio's
  page goes away, when the agent ends it, and when the server stops. The project leaves the
  designer's computer only as the agent reads it.

A page on the public site cannot reach a server on the designer's computer in every browser:
WebKit refuses it, and Chromium asks the person first. A window whose page that computer serves
can, and it talks to Studio with `postMessage`. So the window relays, and holds nothing but its
token.

The live tools are a table of their own (`LIVE_TOOLS`). A server over stdio registers them with a
project or without, `--read-only` included, because they write no file. No CLI verb does their
job: a verb runs once, and a connection lasts. `packages/mcp/src/bridge.test.ts` holds the bridge
and each of its refusals, `packages/mcp/src/live.test.ts` the tools, and
`apps/docs/src/studio/live/LiveConnection.test.tsx` the whole connection, with the bridge's page in
a real window, on Chromium, Firefox and WebKit.

### The project

The server has two roots, like the CLI. It reads the vocabulary from the checkout that holds the
bin, or from the published package. It writes into the **project**: the directory the server was started in, or the path given as
`--project <path>`. An agent working in a repository starts its stdio servers there.

- A project is a directory with a `package.json`, or with a `polymorph.json`, which marks a page
  with no build. Every write tool writes there.
- A directory with neither is a native project when it holds what a native platform's tools write
  at a repository's root: a `Package.swift`, or a `.xcodeproj` or `.xcworkspace` bundle, for iOS;
  `settings.gradle`, `settings.gradle.kts`, `build.gradle` or `build.gradle.kts` for Android.
  `emit_screen` writes the screens of its platform there, a `.swift` file into an iOS project and
  a `.kt` file into an Android one, and refuses a web screen, the other platform's screen, and
  every other write, each with a sentence that says why. A web tool reads the framework and the
  dependencies from a `package.json`, which a native project does not have.
- Only the directory itself is read, not its parents or its children. A write tool refuses any
  other directory, so a client that starts its servers somewhere else gets a refusal that says to
  pass `--project`.
- `install` refuses when the project is a checkout of polymorph (this one, or another clone or
  worktree) or a directory inside one, because it would vendor the vocabulary into its own source.
  `emit_screen` and `save_theme` work there. A screen is written into an app, and a theme saved to
  `design/` joins the catalogue. Run `pnpm registry` afterwards.
- `--read-only` starts the server with no project. It registers the read tools and the live
  tools, and no write tool.
- Flags are parsed strictly. An unknown flag stops the server with a usage line, so a mistyped
  `--read-only` cannot start a server that writes.

The tools are plain functions in `packages/mcp/src/tools.ts`, `propose.ts`, `render.ts`,
`design-project.ts` and `write.ts`.
`packages/mcp/src/server.ts` holds one table of them (`TOOLS`), each with its name, argument schema
and annotations, and only binds it to the protocol. `toolCaller` (`oneshot.ts`) calls the same
table by name outside the protocol, checking the arguments with each tool's schema as the SDK
does, which is what the CLI's verbs run on. `packages/mcp/transcript.test.ts`
spawns the real server over stdio, as a client would, calls every tool with a scratch directory as
the project, and checks that `validate` returns exactly what ESLint reports for the same input.

### Registering it with a client

The server is a command that speaks MCP on stdin and stdout, so register it the way your client
registers a stdio server. `polymorph init` writes it into a new app's `.mcp.json`. Many clients
read an `mcpServers` object in this shape, which runs the published package and names no path:

```json
{
  "mcpServers": {
    "polymorph": {
      "command": "npx",
      "args": ["-y", "@metamorph-labs/polymorph@^<version>", "mcp"]
    }
  }
}
```

From a checkout, run the checkout's bin instead:

```json
{
  "mcpServers": {
    "polymorph": {
      "command": "node",
      "args": ["/absolute/path/to/polymorph/packages/mcp/bin/polymorph-mcp.js"]
    }
  }
}
```

Add `"--project", "/absolute/path/to/your/repository"` to `args` for a client that does not start
the server in your repository, or `"--read-only"` for a server that only reads. Every entry point
reads the flags with one parser (`serverFlags`, `packages/cli/src/server-flags.ts`) and starts the
server with one function (`serveStdio`).

Run it by hand with `pnpm mcp`, or `pnpm polymorph mcp`, which starts the same server. Diagnostics
go to stderr. Stdout carries only protocol messages.

## The screen spec

`packages/spec` — a screen described as a JSON document instead of written as code, validated
against the registry, and emitted for any web framework (React or Solid TSX, a Vue or Svelte
single-file component, an Angular standalone component), or as SwiftUI or Jetpack Compose for a
screen whose platform is `ios` or `android`.

A spec expresses **composition, prop values, bindings and declared exceptions**. It has no field
for a style and no expression language. A prop is a name and a value, and the name is checked
against that member's props in the registry. `className` therefore fails for the same reason a
typo does: no member has it. Behaviour comes in only through declared inputs.

This section covers the authoring path: a spec checked and emitted as a source file, which a
developer commits and builds. The same document can also be drawn at run time, as a model writes
it inside a running product, with no build: [run-time-screens.md](run-time-screens.md).

### The format: `polymorph-screen/1`

The schema is `packages/spec/src/schema.ts`. [screen-spec.md](screen-spec.md) is its reference,
written from the format: every field, every input type with what it becomes in Swift and Kotlin,
and every refusal in the check's own words.

```json
{
  "spec": "polymorph-screen/1",
  "name": "KeysView",
  "purpose": "The API keys an integration uses, with a way to make another.",
  "inputs": [
    { "name": "count", "type": "string", "doc": "How many keys exist, already formatted." },
    { "name": "onCreate", "type": "() => void" }
  ],
  "root": {
    "component": "Stack",
    "props": { "gap": 5 },
    "children": [
      { "component": "Heading", "children": ["API keys"] },
      { "component": "Text", "props": { "tone": "secondary" }, "children": [{ "$": "count" }] },
      {
        "component": "Button",
        "props": { "variant": "solid", "tone": "accent", "label": "Create key", "onClick": { "$": "onCreate" } }
      }
    ]
  }
}
```

| Field | Meaning |
| --- | --- |
| `spec` | Always `polymorph-screen/1` |
| `name` | PascalCase — the component the emitter writes. For a native screen, the name without a trailing `View` or `Screen` names the model, the actions and the view (`InboxView` gives `InboxModel`, `InboxActions` and `InboxView` or `InboxScreen`) |
| `purpose` | One sentence; becomes the emitted file's doc comment |
| `platform` | Optional. `web`, `ios` or `android`; `web` when absent. A member absent on that platform is a fault that names its substitute. A screen for `ios` or `android` is also held to the native screen contract and emits SwiftUI or Jetpack Compose (below) |
| `types` | Optional. Module → type names the inputs mention, emitted as `import type` lines in TSX. A native screen maps them by the contract's type table instead: a vocabulary type is the member package's `PM` type, and a relative module's type is the app's own. There is no default or namespace import: a type is imported by its own name and an input writes it bare (`ReactNode`, not `React.ReactNode`) |
| `inputs` | What the screen is handed: `{ name, type, doc? }`. `type` is one TypeScript type, written verbatim into the props interface. Every binding in `root` names one of these, a function a member requires included |
| `root` | An element |

The fields may come in any order. The schema lists `root` last: a tree written last is closed by
closing every bracket, and one written before `inputs` has to be closed exactly in the middle of
the document. An element has no field for a note. A remark for a reader goes in `purpose` or in
an input's `doc`.

An **element** is `{ component, props?, children?, exception? }`. `component` is a member or a
compound part (`SettingsRow.Group`, `Dashboard.Panel`): any part the system card lists for the
member in the screen's framework or on its platform. A part the member does not carry there is a
fault that lists the parts it does. The registry reads a part's props from the React member, so a
part only another framework's files declare (`Toast.Viewport` in Vue) has none on record: a spec
cannot compose it, and the fault says so. A **value** (a prop value or a child) is a
string, number, boolean, `null`, an element, a list, a binding `{ "$": "inputName" }` or a
structured object `{ "$object": { … } }`.

A **binding** is a declared input, or a dotted path of names into one (`draft.subject`). It is
never an expression: no call, index, operator or element. Anything a screen needs computed, such
as `items.length > 0` or a filtered list, is computed by the container that renders it and passed
in as a separate input.

Two values draw from an input, and neither computes:

```json
{ "$each": "replies", "as": "reply", "key": "id", "element": { "component": "Card", … } }
{ "$when": "status", "cases": { "open": { … }, "solved": { … } } }
```

- **`$each`** draws `element` once for each item of a list, in the list's order. `$each` names the
  list as a binding names a value: an input whose type is a list (`Reply[]`), or a path into an
  input or an enclosing item (`ticket.replies`). `as` names the item, which bindings inside
  `element` read (`reply.body`); it may not be an input's name, an enclosing item's, or a word a
  target language has taken. `key` is the path into the item that tells it from the others, so a
  list that changes keeps each item's state; left out, the item is its own key, as text or a
  number is. An empty list draws nothing.
- **`$when`** draws the case its value names. The value is a `boolean`, whose cases are `"true"`
  and `"false"`, or an input whose type is a union of string literals, whose cases are its
  literals. A path into an input or an item decides only by a boolean, because the check cannot
  read the type of a field. A value no case names draws nothing.
- Both stand only where elements are drawn: among children, or in a prop whose type takes a node.
  A prop's value that depends on the state (a tone) is computed by the container and bound as an
  input.
- **An action called with an item** is a binding with `with`: `"onClick": { "$": "onOpen",
  "with": ["ticket.id"] }` calls `onOpen(ticket.id)`. `with` names the items of enclosing
  `$each`es, or paths into them, and stands only on an action bound to an event. The action is
  called with them first, then with as many of the event's own arguments as its type takes after
  them, so `(ticket: Ticket, value: string) => void` on an Input's `onChange` is
  `(value) => onRename(ticket, value)`.

A value that is sometimes absent is still usually a prop bound to an input that is empty while
there is nothing to show, on a member that draws nothing when it is given nothing. An `Alert` with
no title and no content renders nothing, and so does an `ErrorSummary` with an empty `errors`.
Such content is not an element the container builds and hands in as an input, because the
screen's document would then hold no member in that place for the validator to check.

A screen drawn at run time draws neither form: its model writes the screen for the data it was
told of, and writes it again when the data changes
([run-time-screens.md](run-time-screens.md#what-a-document-cannot-do)).

An **exception** declares a ladder rung on the node that takes it, with a reason:

```json
{
  "component": "DensityScope",
  "props": { "value": "compact" },
  "exception": { "rung": 2, "because": "A queue is scanned rather than read, so more rows per screen is worth more here." },
  "children": []
}
```

A screen may declare rungs 2 (a contextual scope), 3 (an instance patch) and 4 (a Bespoke zone).
See [rules.md](rules.md).

### Validation

`validateSpec(registry, document)` (`packages/spec/src/validate.ts`) runs three passes and returns
`{ ok, faults }`. Each fault is a `{ path, message }`, with a path such as `$.root.children[1]`.
Its first parameter is typed by what it reads, `SpecVocabulary`: the members, the exception
primitives and the icon roles. The registry is one, and the run-time core's vocabulary table is
another, so `checkScreen` (`@polymorph/screen/check`) gives a page the registry's faults with no
registry in it ([run-time-screens.md](run-time-screens.md#checking-an-answer-and-asking-again)).
`validateSpec(registry, document, { framework })` with `vue`, `svelte`, `solid` or `angular` also refuses a
member that framework's vocabulary does not ship, with the framework map's reason
([frameworks.md](frameworks.md)):

1. **Shape** — is it a screen spec at all.
2. **Meaning** — does every component exist, and render on the screen's `platform` (an absent
   one is reported once, at the member rather than at each of its parts, with the entry's
   substitute and reason; an adapted one is lawful); does every prop exist on it, with a value of
   the right kind (a value only another platform draws, such as ProviderButton's `apple` off iOS,
   is refused with the map's reason and what to use instead); are required props present; is the variant × tone cell lawful; is every icon role
   in the closed set; is every binding a path of names whose head is a declared input; is every
   exception at the rung its component actually is, with a reason; and does no node declare an
   exception it does not take.
3. **Usage** — the three usage rules the red rules hold code to ([rules.md](rules.md#the-usage-rules)),
   from the same definitions (`@polymorph/rules/usage`): one main Button in a dialog or a
   section, a danger Button last among the Buttons of one list, and a `trailingIcon` from the
   roles the registry lists in `icons.trailing`. A value bound to an input is not read. A screen drawn
   at run time gets the same faults, because `checkScreen` runs this validator.

The emitter prints four fields as code. Each is checked to be exactly what it claims to be,
because anything more would put unchecked text where code goes:

| Field | Held to | By |
| --- | --- | --- |
| `component` | a member's name, or `Member.Part` — the whole name, never a prefix of it | the registry |
| a binding's `$` | a path of names; also a `pattern` in the published JSON Schema | the schema |
| the names and module keys in `types` | identifiers that are not reserved words; a specifier with no quote, backslash or space | the validator |
| an input's `type` | one TypeScript type: it parses, it is a single statement, and every node in it is type syntax — no default value, computed key or accessor body | the TypeScript parser |

The last check needs a compiler, so it runs only where one is available. `validateSpec` from the
package's root entry, which `pnpm emit` and the MCP server call, passes each input's type to the
TypeScript parser (`packages/spec/src/input-type.ts`). The `@polymorph/spec/validate` subpath is
the part the browser runs. It checks everything else and skips types. That is enough for Studio,
which checks a project's screens through the project core (`@polymorph/project`), and for
`checkScreen`, which is built on it. `@polymorph/spec/action-type` holds `isActionType`, the rule that reads an input's
type as a callback, for code that needs the rule and no validator, such as the run-time walk.

A structured object (`$object`) is data for a prop. Among children, or in a list in a prop that
holds an element, it is a fault, because those positions are rendered.

Two faults read what an element is drawn in. A binding's input must have a type the prop holds:
a `number` bound to Text's `tone`, data bound to an event, or an action bound to data is a
fault at the prop. A Card inside a Card, or in a ListPage's body panel, is a fault at the inner
Card, because cards do not nest (`design/components/card.md`); a ListPage with `"body": "bare"`
draws no panel.

Wrong names come back with suggestions: `Modal` → `Dialog`, `api-key` → `key`, `padding` → `p`,
`trash` → `delete`. They are found as code's are ([Code checked against the
registry](#code-checked-against-the-registry)).

`checkSpec(registry, document, options)` runs `validateSpec`, then emits the screen for the
framework, or for its native platform with the member package, and reads the emitted file with
the red rules. Each report is placed at the element of the spec it is about, or at its prop
when it falls in an attribute. A rule that reads the file as a whole, such as one opener on a
page, has no field of the format to check, so `validateSpec` alone can accept a spec `emit`
refuses; `checkSpec` cannot. `packages/spec/src/check-spec.test.ts` holds the law for every
spec the repository keeps, on every target. The MCP tools `validate` with `spec` and
`render_screen` run `checkSpec`, the MCP tool `emit_screen` returns the same placed faults when
it refuses, and `pnpm emit` prints each report with its spec path. The browser runs
`validateSpec` through the `@polymorph/spec/validate` subpath, which Studio uses.

### Emitting TSX

```sh
pnpm emit design/screens/inbox.json                 # TSX to stdout
pnpm emit design/screens/inbox.json src/Inbox.tsx   # or to a file
```

`packages/spec/bin/emit.js` (bin `polymorph-emit`) validates first and writes nothing if the spec
is unlawful, printing every fault with its path. A lawful spec becomes a **presentational
component**: it takes the declared inputs as props and renders the tree. It holds no state and
computes nothing. A hand-written container renders it and supplies data and handlers. The output
is formatted with Prettier, using the Prettier config that applies to the output path, or, when
the screen is printed, to a file of the screen's name in the current directory. So what is
printed is what would be written there, and an emitted file needs no formatting after it. Paths
are resolved from the current directory, which under `pnpm emit` is the repository root.

The emitted code is then checked against the red rules, or a native screen against the native
screen contract's law (below). A file that breaks one is not written or
printed (`emitCheckedScreen`, `packages/spec/src/lawful.ts`). The format has no field for a style
or a raw control, and validation leaves no other field to write one in. A lawful spec can still
hold a value that *is* a design value, such as a label whose text is `#7c3aed`, and this check
catches it. The command exits non-zero and lists the violations. A warning (a usage rule) is
printed and does not stop the write. It checks the red rules only, not anything else in a
repository's lint config.

Text is emitted so that the file says exactly what the spec says:

- **Prose** (`purpose`, an input's `doc`, an exception's `because`) goes into comments and cannot
  close the comment it is in.
- **A string** is written as an attribute or a text child where that means the same thing, and as
  an expression (`label={'Fish &amp; chips'}`) where it would not. That is the case for a line
  break, a character reference, and, for a text child, any whitespace other than single spaces
  between words, or another string directly before it. JSX joins two lines of text into one text
  with a space between them, which is not what two separate strings mean.
- **A list in a prop** is a fragment when it holds an element (`actions={<>…</>}`), its items
  written as children, and an array when it does not (`value={['a', 'b']}`).
- **An exception's comment** is `{/* … */}` among an element's children and a plain comment at
  the root of the screen or in a prop, where braces would mean something else.

An agent emits through the MCP tool `emit_screen`. It uses the same validation and the same
emitter, and writes the file into the server's project.

The same spec emits a Vue single-file component with `{ framework: 'vue', registry }`, an output
path ending in `.vue`, or `--framework vue`: `defineProps` for the inputs, `@foo` for an event,
named slots for node-typed props. [frameworks.md](frameworks.md#emitting-a-screen-for-vue) has the
details and an example. `{ framework: 'svelte', registry }` (or a `.svelte` output) emits a Svelte 5
component, with snippets for node-typed props, and `{ framework: 'solid' }` (or `--framework
solid`, to a `.tsx` output) emits Solid TSX that reads its inputs from `props`
([frameworks.md](frameworks.md#emitting-a-screen-for-svelte-or-solid)). `{ framework: 'angular',
registry }` (or a `.ts` output) emits one standalone component: every input a signal input,
callbacks included, an output's handler calling the callback (`(click)="onSave()()"`), node-typed
props projected through `ngProjectAs="[slot=…]"`, and the template inline
([frameworks.md](frameworks.md#emitting-a-screen-for-angular)).

### Emitting SwiftUI and Compose

```sh
pnpm emit platforms/ios/Examples/Relay/Screens/inbox.json App/InboxView.swift       # SwiftUI
pnpm emit platforms/android/examples/relay/Screens/inbox.json app/src/main/kotlin/dev/acme/InboxScreen.kt
```

A spec whose `platform` is `ios` emits one Swift file (`packages/spec/src/emit-swift.ts`):
`<Screen>Model`, `<Screen>Actions`, a stateless `<Screen>View` and `<Screen>Actions.inert`. An
input whose type is `ReactNode`, as a web screen takes a node, is a view the app passes: a
parameter of the view after the model and the actions, drawn where the spec binds it. A spec
whose `platform` is `android` emits one Kotlin file (`packages/spec/src/emit-kotlin.ts`): `data
class <Screen>Model`, `interface <Screen>Actions`, `@Composable fun <Screen>Screen` and `object
<Screen>Inert`, in the package the output's directory names under its source root. Both are named
as `design/native/screen-contract.md` names them, and share the type table, the walk over the
tree and the faults (`packages/spec/src/emit-native.ts`). The platform is a field of the spec, so
it decides the language: a `.swift` or `.kt` output for any other spec, another output for a
native spec, and a web `--framework` with one are refused. Each member's props and their types
are read from the generated contract of this checkout's member package, with the members it
draws, which `emitScreen` and `validateSpec` take as `native` (`readNativePackage(root,
platform)`).

Validation also holds the spec to the contract's faults: a type its table does not map, an input
named `loadStatus`, a root that is not a page archetype, a member the package does not draw,
an event bound to data or data to an action, and the others
[native.md](native.md#emitting-a-screen-to-swiftui) lists, each at its path. The emitter refuses
what the contract has no place for, a prop it cannot express or a binding of another type
among them, and writes nothing. The emitted file is checked against the contract's law instead of
the red rules: it holds no state, no asynchronous call, no navigation and no theme. It is laid
out by the emitter, not by Prettier.

`pnpm emit:examples` (`scripts/emit-examples.mjs`) rewrites the emitted screens of every example
app, and `pnpm emit:examples --check`, a step of `pnpm gate:ios` and `pnpm gate:android`, reports
one that differs from what the emitter writes. The examples and their files are found by a
convention, with no list to keep:

- An example is a directory `platforms/<platform>/Examples/<name>/`,
  `platforms/<platform>/examples/<name>/`, a platform's starter app (`platforms/<platform>/starter/`
  or `Starter/`) or `apps/<name>/` that keeps its specs in a `Screens/` or `screens/` directory of
  its own.
- A spec's emitted file is the one file in the example that carries the emitter's marker and
  declares the spec's screen: `struct <Stem>Model` in Swift, `data class <Stem>Model(` in Kotlin,
  `interface <Name>Props` on the web. Its extension and imports say which web framework it is
  written in. So a screen emitted once with `pnpm emit <spec> <file>` is held from then on,
  wherever the app keeps it.
- A spec with no emitted file in its example is kept to read, and the check lists it without
  holding it.

### Where screens live

`design/screens/` holds the web screen specs. `inbox.json`, `new-ticket.json` and `settings.json`
describe Relay's screens (`apps/samples/src/relay/`), and `ticket.json` Relay's ticket, its
replies drawn with `$each` and its status with `$when`. `packages/spec/roundtrip.test.ts` reads
every `.json` file at the top of the
directory: each must validate, emit, and typecheck against the real `@polymorph/react-ui`, and
Relay's must match the screens they describe. The native examples' specs are in
`platforms/ios/Examples/Relay/Screens/` and `platforms/android/examples/relay/Screens/` (above).

### The agent loop

The format is designed for this loop. An agent given only the system card and a brief writes a
spec. The system reports exactly what is wrong. The agent corrects the spec until it is lawful.
`design/screens/agent-loop/` is a recorded run of that loop:

- `brief.md` — a screen brief (an API-keys page) that names no component;
- `attempt-1.json` — a first attempt with the mistakes agents commonly make: a `className`, a
  variant × tone cell that does not exist, an invented icon role, a binding to an undeclared
  input, a missing required prop, and a component from another UI library;
- `attempt-2.json` — the corrected, lawful spec.

`packages/spec/agent-loop.test.ts` checks that every mistake in the first attempt comes back as a
fault at its path, that the second attempt validates, uses only members and icon roles the
system card names, answers the brief, and emits TSX that passes every red rule and typechecks.
Run `pnpm emit design/screens/agent-loop/attempt-1.json` to see the faults.

A lawful spec is the end of that loop and the start of a second one. The MCP tool `render_screen`
([above](#seeing-a-screen-render_screen)) draws the spec at a phone and a desktop width, and the
agent corrects what the picture and the measured faults show.

## The samples app

`apps/samples` — `pnpm dev:samples`. Products built from the vocabulary and nothing else, under
any pairing. Studio, where a designer makes a product's system and screens, and every member's
gallery are pages of the docs site ([below](#the-docs-site)).

Relay's settings screen selects the system, palette, mode, density and motion temperament,
persisted in `localStorage`. Every page of the app renders under that selection, so switching
the system and then visiting each page shows the effect of one decision everywhere.

| Route | Area | Code |
| --- | --- | --- |
| `/` | The index | `apps/samples/src/IndexPage.tsx` |
| `/pages/<slug>` | Sample pages | `apps/samples/src/pages/` |
| `/hosted` | Two components from other libraries | `apps/samples/src/hosted/` |
| `/relay/…` | Relay, the demo product | `apps/samples/src/relay/` |

Every file in the app is application code and follows every red rule: no stylesheets, no `style`
or `className`, vocabulary only. The app has no harness. Its four declared exceptions are the
ones `pnpm inventory` reports ([rules.md](rules.md)).

The layout scan (`pnpm layout`) measures Relay and the sample pages in the built app, and the
proof (`pnpm proof`) draws them under each pairing ([verification.md](verification.md)).

### Sample pages

The index lists vocabulary-only sample pages, each an invented product built on one page
archetype: `analytics` (Dashboard), `crm` (ListPage), `project` (DetailPage), `onboarding`
(FormPage), `billing` (SettingsPage), `signin` (AuthPage) and `assistant` (ConversationPage). Each
page at `/pages/<slug>` fills the window, as a real product would.

### Relay

Relay (`/relay`) is the demo product: a support inbox with a ticket list, ticket detail, a
new-ticket form and settings, built entirely from the vocabulary with no CSS and no `className`.
It has exactly two declared exceptions, which `pnpm inventory` reports: a rung-2 `DensityScope`
in the inbox and a rung-4 `Bespoke` zone for an illustration. Its settings screen holds the
app's theme switchers.

### Hosted components

`/hosted` shows a Leaflet map and a Tiptap editor, each inside a `<ThirdParty>` boundary that
names its library and the reason no member does the job ([rules.md](rules.md)). The map takes the
theme as data and the editor takes it through CSS, and `hosted.test.tsx` shows both following the
pairing.

## The docs site

`apps/docs` — `pnpm dev:docs`. The website. It documents the system live, under any pairing a
visitor chooses from its top bar, and it publishes every file in `docs/` as a guide.

| Route | Page |
| --- | --- |
| `/` | The landing page: a sample screen under any pairing, and one spec emitted for each web framework |
| `/install` | Getting started: the CLI, each framework and platform, vendoring, bringing your own system, the MCP server |
| `/guides`, `/guides/<slug>` | The files in `docs/`, grouped, each with its table of contents |
| `/components`, `/components/<slug>` | Every member, with its states fixture rendered live |
| `/studio` | Studio, the design tool, in beta: a product's own system and its screens ([studio.md](studio.md)) |
| `/systems` | Every house system: its axes, fonts, default palette, and a live specimen |
| `/tokens` | Colour roles and scales, painted with the live pairing's own properties |
| `/motion` | Every motion pattern, re-triggerable, at each temperament ([motion.md](motion.md)) |
| `/principles` | The exception ladder and the red rules, from the registry |

Its content comes from `registry/registry.json` (regenerated by its `predev`/`prebuild`) and from
`docs/`, so its facts always match the source tree. The entries of a fixture that reaches
outside the page, with a modal overlay, an open panel or a fixed-position element, render inside
iframes (`apps/docs/frame.html`, `src/frame.tsx`, `src/FixtureFrame.tsx`), so they cannot make
the rest of the page inert or cover it.

`pnpm site` builds the app and writes every page as static HTML into `apps/docs/dist`, with a
`404.html`, a sharing picture and `robots.txt`. It opens each page in Chromium and fails on a page
that logs an error or links to an address of the site that has no page, and on two pages with one
title. `VITE_SITE_URL` names the site's public address, which the canonical links, the pages'
structured data and `sitemap.xml` need. The build also writes the files an agent reads:
`llms.txt`, the system card, and each guide as markdown at `/guides/<slug>.md`.
The step builds every demo application too, into `dist/demos/<app>/`, and the landing page shows
the chosen one running in a frame (`--no-demos` leaves them out).
[apps/docs/README.md](../apps/docs/README.md) describes the step and what a host must serve.

A member's whole gallery, every entry of its states fixture in order, is drawn by the specimen
document on its own at `/frame.html?component=<member>`. The layout scan (`pnpm layout`) and
`pnpm proof` open the galleries there.

## Adding members and auditing exceptions

- `pnpm new:member <Name> [--tier <tier>]` scaffolds a member's files and adds it to every list
  that must include it. [../CONTRIBUTING.md](../CONTRIBUTING.md) describes the full process.
- `pnpm inventory` prints every declared exception in application code, writes `exceptions.json`,
  and exits non-zero on an undeclared one. [rules.md](rules.md) explains the ladder it counts.
