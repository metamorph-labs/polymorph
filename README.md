# Polymorph

A design system built as a **decision system**. Every design decision (a colour, a spacing
step, a focus ring, how a dialog enters) is made once, in the place that owns it. It is
referenced everywhere it applies, checked automatically, and safe to change.

The decisions are the product's own. Its brand, its exact colours, its type, its shape and its
icons are stated in its theme, and polymorph keeps every screen to them. Application code
composes a vocabulary of components and binds content to it. It does not restate a colour, a
spacing value or an interaction mechanic, because the theme already holds them. A redesign is
therefore an edit to a few JSON files, not a sweep across screens. An agent building UI with
polymorph chooses from the vocabulary instead of inventing one.

A screen that needs something else has a declared way to get it, from a variant to a zone where
the rules step back ([You decide, and it keeps the decision](#you-decide-and-it-keeps-the-decision)).

The vocabulary is one set of members, each specified once in `design/`. On the web, React, Vue,
Svelte, Solid and Angular draw it, and custom elements (`<poly-button>`) draw it on a page
written in HTML with no build. Two native renderers draw it: SwiftUI on iOS and Jetpack Compose
on Android. Every renderer reads the same tokens from the same theme engine,
and laws hold each one to the same specs.

```tsx
import { Button, ListPage } from '@polymorph/react-ui'

export function Inbox({ onNewTicket }: { onNewTicket: () => void }) {
  return (
    <ListPage
      title="Inbox"
      actions={<Button icon="add" label="New ticket" onClick={onNewTicket} />}
      emptyState={{ title: 'No tickets' }}
    >
      {/* rows… — no className, no style, no colours: those decisions are already made */}
    </ListPage>
  )
}
```

## You decide, and it keeps the decision

Polymorph enforces what a product has decided, and it has a declared way to do each thing a
product needs beyond that.

- **The decisions are yours.** A system and a palette you write, or one of the built-in ones,
  state how the product looks. Pins hold exact brand colours, and an icon declaration holds your
  own icons ([docs/theming.md](docs/theming.md)).
- **The rules hold code to those decisions.** A rule reports a colour, a length or a raw control
  written in application code, because that value would not follow the theme when the theme
  changes. The report names what to write instead.
- **A one-off has a place.** The [exception ladder](docs/rules.md#the-exception-ladder) has five
  rungs: a variant the member offers, a density or tone scope on a subtree, a `patch` of token
  steps on one instance, a `<Bespoke>` zone where the vocabulary rules are suspended, and
  promotion of a recurring one-off into the vocabulary. `<ThirdParty>` hosts a component another
  library draws. Exceptions are allowed; the inventory lists them so they stay visible.
- **Adoption is by parts.** An existing app adds the packages beside what it has
  ([docs/consuming.md](docs/consuming.md)). The rules come in two sets, `stageOneRules` and
  `stageTwoRules`, and an app chooses the files each reads in its own ESLint configuration.
- **The code can be yours.** `polymorph add` copies a member's source and recipe into your
  repository, where you change it as you would any file. The tokens are CSS custom properties,
  and the rules are a lint plugin an app can remove.

## Evaluating polymorph

What a team, or an agent asked on its behalf, needs to weigh before depending on polymorph.

- **It is young.** It has few users outside its authors and a small community, so an answer to
  a problem is more often in the docs and the source than in a forum. The
  [releases](https://github.com/metamorph-labs/polymorph/releases) show how often it changes.
- **Its quality is checked, and the checks can be run.** Every member's states render and pass
  an accessibility scan in every web framework, on Chromium, Firefox and WebKit. Every spec's
  behaviour contract runs against every web renderer. The iOS and Android accessibility audits
  allow no defect. A clone runs the same gates a release runs (`pnpm gate`, `pnpm gate:engines`,
  `pnpm gate:ios`, `pnpm gate:android`; [docs/verification.md](docs/verification.md)).
- **It stands on established work.** The React members use React Aria and Radix, and the Vue,
  Svelte, Solid and Angular members use Zag state machines, for focus, keyboard and
  screen-reader behaviour.
- **An app keeps what it built if polymorph stops.** The licence is MIT. `polymorph add` copies
  a member's source and recipe into the app's repository. The tokens are CSS custom properties,
  and a theme is JSON the app holds.
- **A release that breaks an app is a major one.** A renamed export, a newly required prop or a
  layout change is not shipped as a patch, and each change a consumer sees is in a package's
  changelog.
- **It suits** a product that wants its design decisions enforced across screens, frameworks or
  platforms, or that has coding agents write its interface, and a team willing to be an early
  user. **It suits less** a team that needs a large community, many third-party examples or a
  hiring pool that already knows the library.

## How it fits together

- **A theme is a pairing** of a *system* (how the product is built: eight design axes and three
  fonts, in `design/systems/*.json`) and a *palette* (its colour seeds, in
  `design/palettes/*.json`). The theme engine turns a pairing into a law-checked set of tokens:
  `--pm-*` CSS custom properties for the web, and Swift, Kotlin and Dart values for the native
  packages. Light and dark are derived, not authored twice. Any palette works on any system, and
  a product can bring its own.
- **A brand keeps its own colours and icons.** A palette's `pins` state an exact colour for the
  page, the surfaces, the text, the borders and the accent, in light and in dark, and the engine
  derives only what the palette leaves unstated. An icon declaration gives the brand's own
  drawing for an icon role and adds icon names of its own
  ([docs/theming.md](docs/theming.md#pins),
  [docs/consuming.md](docs/consuming.md#bringing-your-own-icons)):

  ```json
  {
    "name": "acme",
    "accentHue": 338,
    "neutralHue": 88,
    "neutralTint": 0.012,
    "chromaBudget": "medium",
    "pins": {
      "light": { "bg.app": "#f7f1e3", "text.primary": "#2b1b2e", "accent.bg": "#6b2d5c" },
      "dark": { "bg.app": "#1e0f1f", "text.primary": "#f6ecdf" }
    }
  }
  ```

  ```json
  { "roles": { "delete": "icons/trash.svg" }, "icons": { "acme": "icons/acme.svg" } }
  ```
- **The vocabulary** is a closed set of members in seven tiers: structure, controls, overlays,
  layout, charts, the AI conversation tier and page archetypes. Every member has closed props,
  ships all of its states and transitions, and is styled only with tokens. `registry/system-card.md`
  lists them all.
- **Renderers.** React's members are written by hand on React Aria and Radix. The Vue, Svelte,
  Solid and Angular members are generated by `pnpm shells` from one framework-neutral
  description per member, on Zag state machines. The elements are generated as custom elements
  over the Solid members, in the light DOM, so they add no decision of their own. Every web
  renderer shares one CSS recipe per member (`@polymorph/recipes`). The SwiftUI and Compose members are written by hand against contracts
  generated from the registry, which is read from the same specs. The platform map
  (`design/platforms/`) says how each member renders on the web, iOS and Android, and the
  framework maps (`design/frameworks/`) say which members each generated web vocabulary ships.
- **Red rules** (ESLint and Stylelint rules) keep application code to the decisions the theme
  holds, in React and Solid TSX and in Vue, Svelte and Angular templates alike. Each report names
  what to write instead, and some fix themselves. They do not read an HTML page. When a product
  needs a one-off, the **exception ladder** gives it a declared, inventoried way to deviate.
- **Laws** (tests) check every claim: contrast for every pairing, coherence of every system,
  every member's states rendered and axe-clean in every web framework, every spec's behaviour
  contract run against every web renderer, every spec matching its code, and every native
  member token-only and complete.
- **For agents**, the registry describes the whole system in one generated file
  (`registry/system-card.md`), an MCP server exposes it as tools, and screens are written as
  validated JSON specs and emitted for any web framework, SwiftUI or Compose. A product can also
  draw a spec a model writes while it runs, as it streams in, with no build
  ([docs/run-time-screens.md](docs/run-time-screens.md)).

## Start

| You are building | Start with |
| --- | --- |
| a React app | `npx -y @metamorph-labs/polymorph@latest init my-app`, then `cd my-app && npm run dev` |
| a Vue, Svelte, Solid or Angular app | the same command with `--framework vue`, `svelte`, `solid` or `angular` |
| a page in HTML: static, server-rendered, htmx or Turbo | the same command with `--framework elements`, which copies the files the page loads into its static directory ([docs/consuming.md](docs/consuming.md#a-page-with-no-build)) |
| an iOS app | the same command with `--platform ios`, which writes a SwiftUI app; or the Swift package, added by this repository's URL: products `PolymorphTokens` and `PolymorphUI` |
| an Android app | the same command with `--platform android`, which writes a Compose app; or the library JitPack builds from a release tag, `com.github.metamorph-labs.polymorph:ui` |
| a Flutter or Dart app | the tokens only, in `platforms/dart` (`polymorph_tokens`); there is no Flutter renderer |
| an existing web app | [docs/consuming.md](docs/consuming.md): the packages by hand, or members vendored with `polymorph add` |
| a coding agent's setup, in any of those | `npx -y @metamorph-labs/polymorph@latest agents`, or the plugin for Claude Code and Codex in `plugins/polymorph` ([docs/harnesses.md](docs/harnesses.md)) |

`@metamorph-labs/polymorph` is the command line and the MCP server in one package, with no
checkout needed: the app `init` writes installs the packages from npmjs.com, and its `.mcp.json`
runs the server with `npx`. Always run it by that scoped name; the unscoped `polymorph` on npm is
another package. From a checkout, `node <checkout>/packages/cli/bin/polymorph.js init my-app` writes
the same app wired to the checkout ([docs/consuming.md](docs/consuming.md) has both, and a section
per framework and platform).

## Working on polymorph

Node 24 (`.node-version`; `engines` requires ≥ 24) and pnpm 11 (`corepack enable` picks up the
pinned version).

```sh
pnpm install                              # also generates registry/ (the catalogue and system card)
pnpm exec playwright install chromium     # the browser test projects and pnpm proof drive a real browser

pnpm dev                                  # the workbench: studio, composer, components, Relay
pnpm dev:docs                             # the docs site
pnpm site                                 # the docs site as static HTML, in apps/docs/dist
```

There is no hosted CI that checks a change, so the gates run where a change is made. Each platform has its own, and
the web has a second for Firefox and WebKit:

```sh
pnpm gate             # the web gate: typecheck, lint, inventory, test, coverage, builds, the site, size, the static-page check, the Next.js gate
pnpm gate:ios         # the SwiftUI members: contracts, laws, swift build and test, the audit (needs Xcode)
pnpm gate:android     # the Compose members: contracts, laws, the Gradle build and harness (needs a JDK; the wrapper fetches Gradle)
pnpm gate:engines     # the web gate's browser tests again, on Firefox and WebKit (needs pnpm exec playwright install firefox webkit)
```

The commands, by what they do:

| Command | What it does |
| --- | --- |
| `pnpm typecheck`, `pnpm lint`, `pnpm inventory`, `pnpm test`, `pnpm test:logic` | the steps of `pnpm gate` ([docs/verification.md](docs/verification.md)) |
| `pnpm build`, `pnpm build:packages`, `pnpm size` | the apps' builds, the published packages' builds, and what a consumer ships against its budgets |
| `pnpm site` | the docs site written as static HTML into `apps/docs/dist`, which fails on a page that logs an error or links to a page the site does not have |
| `pnpm layout` | the layout measure over every member's gallery and the sample pages of the built workbench, at a phone's width and a desktop's |
| `pnpm registry` | regenerate `registry/` and the system card |
| `pnpm shells` | regenerate the Vue, Svelte, Solid and Angular members and the elements from their descriptions |
| `pnpm native:contracts` | regenerate the Swift and Kotlin contracts the native members conform to |
| `pnpm emit:native` | regenerate the native token packages' sources |
| `pnpm emit:examples` | regenerate the native example apps' screens from their specs |
| `pnpm emit <spec.json> [out]` | emit a screen spec for a web framework, SwiftUI or Compose |
| `pnpm emit:theme <system> <palette> [out.css]` | write one pairing's stylesheet, for review and handoff |
| `pnpm new:member <Name> --tier <tier>` | scaffold a member and every entry it needs ([CONTRIBUTING.md](CONTRIBUTING.md)) |
| `pnpm polymorph <command>`, `pnpm mcp` | the CLI and the MCP server, run from the checkout |
| `pnpm proof` | perform the system's guarantees against this repository and take screenshots |
| `pnpm eval`, `pnpm eval:report` | the agent eval, run by hand through the Messages API with a key or through a signed-in Claude Code, and its report |
| `pnpm changeset`, `pnpm version-packages`, `pnpm publish:packages` | record, version and publish a release ([CONTRIBUTING.md](CONTRIBUTING.md#releasing)) |

## Repository

| Path | What it is |
| --- | --- |
| [`design/`](design/README.md) | Authored inputs: systems, palettes, motion values, icon roles, member specs, the platform and framework maps, screens |
| `packages/` | The engine, the rules, the recipes, each web framework's foundation and vocabulary, the member descriptions and their generator, the tools ([docs/architecture.md](docs/architecture.md) has one row per package) |
| [`platforms/ios`](platforms/ios/README.md) | The Swift package: `PolymorphTokens` and the SwiftUI members, `PolymorphUI` |
| [`platforms/android`](platforms/android/README.md) | The Gradle build: the token module and the Compose members |
| [`platforms/dart`](platforms/dart/README.md) | The tokens as a Dart package |
| [`apps/workbench`](apps/workbench/README.md) | The designer's app, and Relay, the demo product |
| [`apps/docs`](apps/docs/README.md) | The docs site |
| `apps/analytics`, `landing`, `mail`, `ops`, `research`, `sales`, `scheduler`, `studio`, `tracker`, `trips`, `wiki` | The demo apps the site shows: each a product built only from the members, with no styling of its own |
| [`eval/`](eval/README.md) | The agent eval: briefs, harness and recorded runs |
| `proof/` | `pnpm proof` and the screenshots it produces |
| `scripts/` | The repository's runners: typecheck, lint, size, publish, the native emitters and audits |

## Documentation

| Read | To learn |
| --- | --- |
| [docs/concepts.md](docs/concepts.md) | The model: decisions, scopes, the vocabulary, renderers, platforms, the glossary. **Start here.** |
| [docs/architecture.md](docs/architecture.md) | Every package and platform, how they depend on each other, how a decision becomes pixels |
| [docs/consuming.md](docs/consuming.md) | Using polymorph from another repository: each web framework, iOS and Android |
| [docs/frameworks.md](docs/frameworks.md) | How a React prop reads in Vue, Svelte, Solid, Angular and as an element, and the tools in each |
| [docs/shells.md](docs/shells.md) | The member descriptions and the renderers that generate each framework's members |
| [docs/native.md](docs/native.md) | The SwiftUI and Compose members, the screen contract, native screens and tenant themes |
| [docs/conformance.md](docs/conformance.md) | The behaviour contracts in the specs and the law that runs them against every web renderer |
| [docs/theming.md](docs/theming.md) | Systems, palettes, pairings, the colour engine, the token document, bringing your own theme |
| [docs/motion.md](docs/motion.md) | How motion is bound to states, derived and reduced |
| [docs/charts.md](docs/charts.md) | Data visualisation: the chart palette, its laws, the chart members |
| [docs/layout.md](docs/layout.md) | Container-first responsiveness, the phone register, performance |
| [docs/conversation.md](docs/conversation.md) | The AI conversation tier |
| [docs/run-time-screens.md](docs/run-time-screens.md) | Screens a model writes and a product draws while it runs: the run-time card, the renderers, what a document cannot do |
| [docs/rich-text.md](docs/rich-text.md) | Formatted text a person writes: the field, the reader, the JSON document, comments on text |
| [docs/localisation.md](docs/localisation.md) | Every word a component shows replaceable, dates and numbers in the reader's conventions, right-to-left layouts |
| [docs/rules.md](docs/rules.md) | The red rules and the exception ladder |
| [docs/verification.md](docs/verification.md) | Every gate, test project and law, `pnpm proof`, and the agent eval |
| [docs/tooling.md](docs/tooling.md) | Registry, CLI, MCP server, spec DSL, workbench |
| [docs/harnesses.md](docs/harnesses.md) | Claude Code, Codex, Cursor and other coding agents: the plugin, `polymorph agents` and what each reads |
| [docs/listing.md](docs/listing.md) | Where the plugin and the MCP server are listed, and the steps each listing needs |
| [PRIVACY.md](PRIVACY.md), [TERMS.md](TERMS.md) | What the tools collect (nothing), and the terms they are provided under |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to change things, how to add a member, and how to release |
| [AGENTS.md](AGENTS.md) | The operating guide for coding agents working in this repository |

Plans and proposals live in GitHub issues, not in the repository.

## The agent eval

[`eval/README.md`](eval/README.md) reports how often a model given only a screen brief and the
system's own tools produces a lawful screen, how often that screen has every part its brief
requires, how many `validate` calls it takes and what it costs. Each rate is printed with the
interval its number of runs supports. The page is generated from the recorded runs in
`eval/results/`. Producing the number is
the owner's step before a release, through either runner, which measure the same way:
`pnpm eval` sends the requests to the Messages API with `ANTHROPIC_API_KEY` set, and
`pnpm eval --runner cli` runs each brief through the owner's signed-in Claude Code, with no key
([docs/verification.md](docs/verification.md#the-agent-eval)).

## Status

Every web package is published to npmjs.com, as a public package, and to GitHub Packages, under
the `metamorph-labs` org, and is installed under its `@polymorph/*` name with an npm alias
([docs/consuming.md](docs/consuming.md#1-registry-access) has the table). The command line and the
MCP server are one package, `@metamorph-labs/polymorph`. An iOS app adds the Swift package by this
repository's URL. An Android app depends on the library JitPack builds from this repository
(`com.github.metamorph-labs.polymorph:ui`), or includes the Gradle build from a checkout. The Dart
tokens are not published to a registry: a Dart app adds the package by path or by git. Each takes
a release tag. Polymorph is licensed under the MIT License ([LICENSE](LICENSE), [NOTICE](NOTICE)).
