# Contributing

How changes are made here, and the steps for the most common one: adding a member to the
vocabulary. Setup and commands are in [README.md](README.md). The model is in
[docs/concepts.md](docs/concepts.md).

## Before you start

- **Licence.** Polymorph is MIT-licensed. By opening a pull request you agree that your
  contribution is licensed under the same terms ([LICENSE](LICENSE)). There is no separate CLA.
- **Conduct.** Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).
- **Security issues** are reported privately ([SECURITY.md](SECURITY.md)), never as an issue.
- **Bugs** are issues with a reproduction. **New members, variants, tokens and rules** start as a
  proposal issue. The vocabulary is closed on purpose, and a member is added only when the need
  recurs, so the case for it is made before the code.

## How a change lands

1. **Plans live in GitHub issues.** Proposals, roadmaps and follow-ups are issues, not files in
   the repository. The repository documents only the current state.
2. **Change the decision where it is owned.** A colour is a palette seed, a radius is a system
   axis, a focus ring is a member convention. If you find yourself editing many call sites, the
   change belongs one layer down. [docs/concepts.md](docs/concepts.md#how-the-system-changes)
   describes the change classes.
3. **Write the law first.** Every claim the system makes has a test behind it, written to fail
   before the change that satisfies it. Seeing it fail first shows that the passing result comes
   from your change.
4. **Keep the gates green.** Each platform has a gate. `pnpm gate` is the web gate: typecheck,
   lint, inventory, the suite, coverage, both apps' builds, the docs site written as static pages
   (`pnpm site`), the layout scan of the members' galleries and the sample screens (`pnpm layout`), the packages' builds, the size budgets (`pnpm size`) and the Next.js
   gate (`pnpm gate:next`), which builds a Next.js application from the published React builds.
   `pnpm gate:ios` checks the SwiftUI members and needs Xcode.
   `pnpm gate:android` checks the Compose members and needs a JDK: the wrapper fetches Gradle, and
   the Android library and its audit run only where an Android SDK is installed.
   `pnpm gate:engines` repeats the web gate's browser tests on Firefox and WebKit and needs
   Playwright's builds of both. There is no hosted CI, so run the gate for what your change
   touches before you merge. A change to a member, a recipe or a foundation runs
   `pnpm gate:engines` as well as `pnpm gate`
   ([docs/verification.md](docs/verification.md#the-engines-gate)). A
   size ceiling in `scripts/size/budgets.json` carries headroom and changes only with its reason
   in the file, written by `pnpm size --rebase --reason "<why>"`. `pnpm size --why` shows which package the
   bytes came from
   ([docs/verification.md](docs/verification.md#size-budgets)).
5. **Record public changes.** If you change a package's public surface (its `exports`, a
   member's props, a token name), add a changeset with `pnpm changeset`. Choose major, minor or
   patch as [`.changeset/README.md`](.changeset/README.md) defines them. Prefer additive,
   optional changes, because a breaking change is a major release for every consumer.
6. **Write comments and docs for a reader with no context**: present tense, the reason the
   code is shaped this way, no plan identifiers or history. Link docs by file.

| You want to change… | Where it is owned | Read |
| --- | --- | --- |
| a colour, a font, density, geometry | `design/systems/*.json`, `design/palettes/*.json` | [docs/theming.md](docs/theming.md) |
| how motion feels | `design/motion/motion.json` | [docs/motion.md](docs/motion.md) |
| which glyph an icon role uses | `design/icons.json` | [`design/icons.md`](design/icons.md) |
| a member's look, states or API | its spec in `design/components/`, its recipe in `packages/recipes/src/<tier>/`, its React member in `packages/react-ui/src/<tier>/`, its description in `packages/shells/src/members/`, and its SwiftUI and Compose files | below |
| how a generated framework writes every member | the renderer in `packages/shells/src/{vue,svelte,solid,angular,elements}.ts` or the foundation in `packages/{vue,svelte,solid,angular,elements}` | [docs/shells.md](docs/shells.md) |
| which members a platform or framework renders | `design/platforms/*.json`, `design/frameworks/*.json` | [docs/concepts.md](docs/concepts.md#platforms) |
| what application code may do | `packages/rules` | [docs/rules.md](docs/rules.md) |
| a screen in the demo product | `apps/workbench/src/relay/` (composition only) | [docs/rules.md](docs/rules.md) |

## Adding a member

A member is specified once and rendered everywhere it ships: its spec in `design/`, its React
member and recipe, its description for the generated web frameworks, and its SwiftUI and Compose
renderings or their pending entries. `pnpm new:member` writes a stub of each and every entry the
member needs, and the laws refuse the member until each decision the stubs leave open is made.

### 1. Read the system before adding to it

```sh
pnpm registry      # writes registry/system-card.md — generated, never committed
```

The system card describes the whole system in one file: the rules that will stop you, the token
families, the members that already exist and the props they take, and what each framework and
platform renders. It is built from the tree you are working in, so it is never stale.

Then read **one member end to end**, because the card lists the API but not how a member is
written. `Timeline` is small and representative:

| File | What it is |
| --- | --- |
| `design/components/timeline.md` | the spec: what it is, what it is *not*, exact tokens, states, accessibility |
| `packages/react-ui/src/structure/Timeline.tsx` | the React member |
| `packages/react-ui/src/structure/timeline-parts.tsx` | the parts that need a browser, behind `'use client'`: an interactive event's link or button, and the list that registers with the agent bridge |
| `packages/recipes/src/structure/timeline.module.css` | the recipe, tokens only, imported as `@polymorph/recipes/structure/timeline.module.css` |
| `packages/react-ui/src/structure/timeline.states.tsx` | the states fixture the laws render |
| `packages/react-ui/src/structure/timeline.test.tsx` | the claims that need a real browser |
| `packages/shells/src/members/timeline.ts` | the description `pnpm shells` writes the Vue, Svelte, Solid and Angular members and the element from |
| `platforms/ios/Sources/PolymorphUI/Timeline.swift` | the SwiftUI rendering, with its states fixture |
| `platforms/android/ui/src/main/kotlin/dev/polymorph/ui/Timeline.kt` | the Compose rendering, with its states fixture |
| `design/platforms/*.json`, `design/frameworks/*.json` | its entry on each platform and in each framework |

Check first whether what you want already exists under another name. The vocabulary is closed
to prevent duplicate members, and a member is admitted on recurrence: the same need in more
than one place, on any platform. If what you need is a one-off, the
[exception ladder](docs/rules.md#the-exception-ladder) is the declared way to deviate.

### 2. Generate it

```sh
pnpm new:member Sparkline --tier charts        # structure | controls | overlays | layout | charts | ai | archetypes
pnpm new:member Sparkline --dry-run            # print the files and the wiring edits, write nothing
```

It writes six files: the React member, its recipe, its states fixture, its browser test, its spec
and its description (`packages/shells/src/members/<name>.ts`). It then writes every entry the
member needs elsewhere:

- the hand-written lists of `packages/react-ui/src`: the export pair in `index.ts`, the import
  and array slot in `galleries.ts`, and both arrays in `galleries.test.tsx`;
- an entry in each platform file, `design/platforms/{web,ios,android}.json`;
- an entry in each framework map, `design/frameworks/{vue,svelte,solid,angular,elements}.json`;
- the member in each phone platform's pending list (`packages/native/src/pending.ts` for SwiftUI,
  `kotlin-pending.ts` for Compose), with the count its law pins (`PENDING_COUNT` in
  `packages/native/src/laws.test.ts`, `KOTLIN_PENDING_COUNT` in `kotlin-laws.test.ts`) raised by
  one.

It refuses a name that already exists; `--rewire` on an existing member fills in only the files
and entries it is missing, which is the repair when a law tells you one is gone. It adds no member
to a pending list that already has a rendering or is absent on that platform, and writes no
description for a member every framework map marks absent.
`packages/react-ui/new-member.test.ts` runs it against a copy of those files.

The required-selectors law needs no entry: it finds the member's recipe among
`packages/recipes/src` by the member's route slug. The entries that depend on what the member
turns out to be, the generator prints at the end, each with its file, its line and the law that
fails without it. The list below gives the same entries in the order you meet them.

### 3. Decide

**The generator decides nothing.** Every `DECIDE` marker it leaves is a design decision, and the
laws refuse the member until each is made.

- **The spec.** What the member is and is not, the exact tokens, the states table, the motion,
  the accessibility reading, and whether it needs `'use client'`. The stubs provide the
  structure; making these decisions is the work. Where the member belongs in the gallery's
  reading order is a decision too.
- **A behaviour contract**, for a member with keyboard, focus, dismissal or announcement
  behaviour. End its spec's A11y or Behaviour section with a `contract` fence, one statement per
  line in the grammar [docs/conformance.md](docs/conformance.md) defines, and add locators for its
  parts in `packages/conformance/src/parts.ts`. The conformance law runs every statement against
  the member in every web renderer, in Chromium.
- **An agent section**, for a member an agent on a running page should read or operate (every
  control and overlay, and any other member a person acts on). End its spec with an `## Agent`
  section whose `agent` fence declares the states an agent reads and the actions it may run, in
  the grammar [docs/agents.md](docs/agents.md) defines; register the React member with
  `useAgentMember` and give the description an `agent` block that declares the same names. The
  conformance law runs every statement against the member in every web renderer, with an agent
  bridge installed. A member without the section is not visible to agents. A control or an overlay
  an agent has nothing to read or do with keeps the section, with the reason and no fence; the
  coverage law fails on one with no section.
- **The platform entries.** Every member is native on the web, and the web entry is final. The
  `ios` and `android` entries carry a `reason` that begins with `DECIDE`, and the platform law
  refuses it, so nothing builds until you decide from the spec whether the member renders
  natively, adapted (write how, in `as`: "a list on phones") or not at all (`absent`, with a
  `reason` and a `substitute`: the member to use instead, or `none`). A native member that
  composes one absent on that platform keeps a `reason` saying why native still holds. Keep each
  entry to a sentence or two. The statuses are explained in
  [docs/concepts.md](docs/concepts.md#platforms).
- **The framework entries and the description.** Each framework map's entry carries the same
  placeholder, which the framework law refuses. A member is `native` in a framework exactly when
  it has a description. The description's stub renders what the stub component renders: write
  its template to render the React member's DOM, part for part and class for class, take
  behaviour from a Zag machine where one fits, and give its fixture an entry for every React
  entry, with the same name ([docs/shells.md](docs/shells.md#describing-a-member)). Then, in this
  order, because `pnpm shells` builds the registry and the registry refuses a native member whose
  shell is not generated: set each framework entry to `absent` with a reason; run `pnpm shells`;
  set each entry to `native`, without a reason; run `pnpm registry`. The generated members are
  committed. Once the maps are decided, `pnpm sync` runs these and every other generator in
  order, so a later change to the member needs one command. A member no framework can ship stays `absent` in every map, with a `reason` that
  names what the description language cannot express, and has no description.
- **The native renderings.** A member native or adapted on iOS stays in `pending.ts` until its
  SwiftUI file lands, and on Android in `kotlin-pending.ts` until its Compose file lands. Writing
  a rendering ([docs/native.md](docs/native.md), and "Adding a member" in each native gate's
  section of [docs/verification.md](docs/verification.md#the-ios-gate)) removes the member from
  the list and lowers the pinned count in the same change. So does marking it `absent` on that
  platform. Run `pnpm native:contracts` after deciding the platform entries, so the contracts the
  renderings conform to include the member.

**What trips a new member, in the order you meet it.** Each item names the file to change and the
law that fails without it.

1. **Gallery order.** The generator appends the member last in `galleries.ts` and in both arrays
   of `galleries.test.tsx`. Move it to its place in the reading order in all three, together;
   `packages/react-ui/src/galleries.test.tsx` pins the order.
2. **A behaviour contract's parts.** Each part a `contract` statement names needs a locator in
   `PARTS`, and an `activates` or `nothing` statement that watches a handler needs the handler in
   `HANDLERS` (`packages/conformance/src/parts.ts`); the conformance law
   (`packages/react-ui/src/conformance.test.tsx`) fails without them.
3. **The platform files are edited as text.** `design/platforms/ios.json` and `android.json` mix
   escaped (`\u2019`) and literal characters, so rewriting one through a JSON parser changes
   lines that have nothing to do with the member.
4. **A compound member's parts.** `pnpm shells` stops with "has no props, and the registry lists
   none" for a part the registry has no props for. List the parts SwiftUI and Compose render as
   parts in `FLATTENED_PARTS` (`packages/registry/src/vocabulary.ts`), which also puts them in the
   native contracts, or declare the part's `props` in the description.
5. **A part whose element its parent requires.** A table's rows and cells and a list's items are
   that element in Angular, marked with the part's attribute (`<tr pmTableRow>`), because a custom
   element between a `<table>` and its rows breaks the table. Name such a part in
   `ANGULAR_HOST_PARTS` (`packages/spec/src/emit-angular.ts`), or the screen emitter writes it as
   a custom element; only `packages/spec/src/angular.test.ts` fails, so include `packages/spec`
   in a focused run.
6. **A named object type a prop takes.** It needs an entry in `SHAPES`
   (`packages/native/src/mapping.ts`), or the native contracts write it as an opaque type and the
   opaque count in `packages/native/src/contracts.test.ts` fails.
7. **The native contracts and a running suite.** `packages/theme/src/swift-build.test.ts` runs
   `swift build` over `platforms/ios`, the generated contracts included. Run
   `pnpm native:contracts` during the logic suite and it rewrites sources that build is reading,
   and the test can fail. Regenerate first, then run the suite.
8. **A web prop on a phone.** A contract field a SwiftUI or Compose rendering does not read fails
   the drawn-props law (`packages/native/src/drawn.ts`, run by `laws.test.ts` and
   `kotlin-laws.test.ts`) until the rendering reads it or `packages/native/src/undrawn.ts` says
   why it does not.
9. **`'use client'` and untracked files.** `packages/rules/src/client-directive.test.ts` lists the
   vocabulary with `git ls-files`, so it does not read a file until `git add` has staged it: stage
   the new files before the logic suite. Its hook pattern (`use[A-Z]…(`) also reads comments, so a
   doc comment that writes a hook call marks a module as needing the directive. A member module
   that calls no hook and takes no handler carries no directive; its interactive parts live in
   `<name>-parts.tsx`, which does (Timeline's `timeline-parts.tsx`). A states fixture that passes
   a handler carries the directive too.
10. **Types a member module exports.** Each is exported again from
    `packages/react-ui/src/index.ts`, or `packages/react-ui/consumption.test.ts` fails ("exports
    every type a member module exports"). The generated indexes get it from `pnpm shells`.
11. **Another name to search by.** `design/aliases.json` gives every member at least one other
    name under `members` (`"<another name>": ["<Name>"]`), or
    `packages/registry/src/search.test.ts` fails.
12. **The docs site.** `apps/docs/src/components/blurbs.ts` gives every member a line for the
    site's index, a sentence of 30 to 100 characters (`blurbs.test.ts`), and
    `apps/docs/src/components/groups.ts` places it in one of its tier's groups (`groups.test.ts`).
13. **The composer's palette.** `apps/workbench/src/composer/palette.test.ts` pins how many
    members compose with the mouse (`INSERTABLE`) and how many are code-wired (`CODE_WIRED`), a
    member whose required prop is a payload or a callback. Raise one of the two counts and add the
    member to the comment above them, which says which members are which and why.
14. **The system card.** `packages/registry/src/card.test.ts` holds the card under
    `CARD_CEILING_CHARS` (`packages/registry/src/card-budget.ts`). An ordinary member fits; when
    the card does not, the test's message names what to trade before the ceiling is raised.

### 4. The laws that will judge it

| Law | What it will not let you ship |
| --- | --- |
| completeness + axe (`packages/react-ui/src/laws.test.tsx`) | a states-fixture entry that renders nothing it promised, or has an accessibility violation |
| required selectors (`packages/react-ui/src/selectors.test.ts`) | a state no prop can reach (hover, focus, a substrate's own attribute) that the stylesheet never styles; the fixture lists them in `requiredSelectors` |
| values (`polymorph/token-values-only`, Stylelint) | a colour, length, radius, shadow or duration written as a value instead of a `--pm-*` token |
| token existence (`packages/rules/src/token-references.test.ts`) | a `var()` or `style()` naming a token that does not exist, which makes CSS silently discard the whole declaration |
| spec staleness (`packages/rules/src/spec-api.test.ts`) | a prop the code ships and the spec does not declare, or the reverse |
| `'use client'` (`packages/rules/src/client-directive.test.ts`) | a module that needs the directive and lacks it, or has one it does not need |
| one opener (`polymorph/one-opener`) | a page composing both a `PageHeader` and a `Hero` |
| wiring (`packages/react-ui/src/wiring.test.ts`) | a member missing from a list of `packages/react-ui/src`, named with the list it is missing from |
| platforms (`packages/registry/src/platforms.test.ts`) | a member with no entry in a platform file, an entry that still has the scaffold's `DECIDE` placeholder, an adapted entry that does not say how it renders, an absent one without a reason or with a substitute that does not exist, a native one composing a member absent there without a reason, or an absent member on the web |
| frameworks (`packages/registry/src/frameworks.test.ts`) | a member with no entry in a framework map, a `DECIDE` placeholder, an absent entry without a reason, or a native entry that composes a member absent there |
| behaviour conformance (`packages/react-ui/src/conformance.test.tsx` and each generated vocabulary's `src/conformance.test.ts`) | a statement in the spec's `contract` fence that does not hold for the member in a web renderer, or a ledger entry that no longer diverges or diverges for another reason; an overlay, control or other member that takes keys or focus, dismisses or announces with no contract is caught by `packages/registry/src/registry.test.ts` |
| agent conformance (the same test files, through `agentConformanceLaw`), the agent grammar (`packages/registry/src/agent.test.ts`) and agent staleness (`packages/registry/src/agent-staleness.test.ts`) | an `agent` fence that does not parse or names what the member lacks, a state or action the fence declares that the React member or the description does not register or the reverse, and a statement that does not hold for the member in a web renderer |
| the generated vocabularies (`packages/shells/src/shells.test.ts`, `packages/{vue,svelte,solid,angular,elements}-ui/laws.test.ts` and `src/laws.test.ts`) | a generated member that is not what `pnpm shells` writes, a fixture missing a React entry, props that are not the registry's, a member native in a map without a description or the reverse, an entry that renders nothing it promised or fails axe |
| parity (`packages/elements-ui/src/parity/`) | an element whose document, with each element replaced by its children, is not its Solid member's, or a `[data-member]` box of another size |
| the native laws (`packages/native/src/laws.test.ts`, `kotlin-laws.test.ts`) | a native or adapted member with neither a rendering nor a pending entry, a pending list whose length is not its pinned count, and in a rendering a raw value, a literal string or an import outside containment |
| the native contracts (`packages/native/src/contracts.test.ts`, `kotlin.test.ts`) | contracts that are not what `pnpm native:contracts` writes |

```sh
pnpm sync          # every generator in order: the shells, the registry and the card, the native
                   # contracts, lint tables and tokens, the examples' screens, the spec reference
                   # and the agents' plugin. It ends by listing what is still yours to write
pnpm typecheck && pnpm test && pnpm lint
pnpm gate:engines  # the member's tests again, on Firefox and WebKit
pnpm gate:ios      # when a SwiftUI rendering lands
pnpm gate:android  # when a Compose rendering lands
```

A law that stops you is a decision the system has already made, not an obstacle to work
around. Satisfy it, or declare the exception where the ladder says exceptions go.

### 5. The changeset

A new member is a minor change to each package that ships it: `@polymorph/react-ui`, and each
generated vocabulary whose map marks it native. Add a changeset with `pnpm changeset` that names
those packages and says what the member is for. A native rendering ships with the repository's
release tag, so it needs no changeset ([`.changeset/README.md`](.changeset/README.md)).

### Members an agent submits

A member written by an agent is admitted on the same terms as one written by a person, and only
on recurrence: the need appears in more than one place, and the proposal issue shows where. The
pull request carries at least a spec, a states fixture, an entry in every platform file and a
green gate for what it touches. Everything `pnpm new:member` writes is part of that, so an agent
starts there; the laws then hold its decisions to the same standard as anyone's. A member whose
need does not recur is answered by the exception ladder, not admitted.

### The lists, if you ever wire one by hand

They are hand-written on purpose. Both arrays in `galleries.test.tsx` could be derived from
`galleries.ts` in one line, but they would then assert that a list equals itself. That is true
of every list, including one a bad rebase shortened. As an independent copy, they pin
membership, order and route. The generator writes them, and the wiring law fails when one is
missing an entry. The full reasoning is at the top of `packages/react-ui/src/galleries.test.tsx`.

## Adding a system or palette

Design one in Studio (`pnpm dev:docs`, then `/studio`), whose project keeps each system and
palette as a file in the same format, and copy the two files into `design/systems/` and
`design/palettes/`. Or write the JSON by hand, or have an agent call the MCP tool `save_theme`.
The theme laws check it when the suite runs: schema, coherence, contrast for every lawful
pairing, and the catalogue laws that keep the house systems distinct.
[docs/theming.md](docs/theming.md) explains each.

## Changing a red rule

Rules live in `packages/rules/src/rules/` (ESLint) and `packages/rules/src/stylelint/`
(Stylelint), each with a test next to it. Every rule also needs a row in
`packages/rules/src/ladder.ts` naming the ladder rungs that answer it (none, for a rule about
ownership rather than deviation), and `packages/rules/src/fixtures.test.ts` enforces that every
application rule has one. After changing a rule's implementation,
clear ESLint's cache (`rm -rf node_modules/.cache/eslint`) before trusting `pnpm lint`.

## Releasing

A release ships every package, each the way its kind is shipped:

| Packages | Versioned by | Shipped by |
| --- | --- | --- |
| The published web packages: `@polymorph/engine`, `@polymorph/rules`, `@polymorph/recipes`, `@polymorph/screen`, `@polymorph/project`, and the foundation and vocabulary of each web framework (`@polymorph/react`, `@polymorph/react-ui`, `@polymorph/vue`, `@polymorph/vue-ui`, `@polymorph/svelte`, `@polymorph/svelte-ui`, `@polymorph/solid`, `@polymorph/solid-ui`, `@polymorph/elements`, `@polymorph/elements-ui`, `@polymorph/angular`, `@polymorph/angular-ui`) | changesets: the release's version, in each `package.json` | `pnpm publish:packages`, to GitHub Packages, and with `--to npmjs` to npmjs.com, as `@metamorph-labs/polymorph-<name>` |
| The published tools: `@polymorph/tools`, the CLI and the MCP server with the internal packages they run bundled in | the same | the same, as `@metamorph-labs/polymorph` |
| The internal packages: `@polymorph/theme`, `@polymorph/registry`, `@polymorph/cli`, `@polymorph/mcp`, `@polymorph/spec`, `@polymorph/shells`, `@polymorph/conformance`, `@polymorph/native` | changesets: the same version, with their changelogs | nothing: they run from a checkout |
| The native packages: `platforms/ios`, `platforms/android`, `platforms/dart` | the release's version: `pnpm version-packages` writes it into the Android builds and the Dart package (`pnpm native:version`), and SwiftPM reads it from the tag | the tag: an iOS app adds the repository's URL at it, through the root `Package.swift`; JitPack builds the Android library from it (`jitpack.yml`) when an app first asks, or an Android app pins its checkout or submodule to it; and a Dart app pins its path or git dependency |

A release has one version. Changesets moves every package to it together (`fixed` in
`.changeset/config.json`), and the tag is `v` and that version, so a consumer pins the npm
packages and the native checkout at one number.

Releases are cut from a clean `main`, locally. GitHub Actions is off for this repository, so
nothing uploads on its own: both registries are uploaded to by hand, and pushing a tag uploads
nothing. The order is the guard. The plugin in `plugins/polymorph/`, its two marketplaces and
`packages/tools/server.json` name the release's exact version, and their public copies are the
ones on `main` on GitHub, so `main` and the tag are pushed last, once npmjs.com holds every
package:

```sh
pnpm eval                                 # the owner's step, with ANTHROPIC_API_KEY set or with --runner cli and Claude Code signed in; commit eval/results and eval/README.md
pnpm changeset status --verbose           # the version the release gives every package
pnpm version-packages                     # apply pending changesets: the version and CHANGELOGs, and the version in the native manifests
pnpm agents                               # the plugin and server.json name the new version
git commit -am "Release <version>"        # the version bump is a commit like any other
pnpm gate:affected --engines --native     # a patch: the native and Firefox/WebKit checks its plan owes
pnpm gate:ios && pnpm gate:android && pnpm gate:engines   # a minor or major release: all four full gates
pnpm publish:packages                     # pnpm gate unless a recorded pass covers this commit, then build, pack, rewrite, check, upload to GitHub Packages, tag v<version> here

git worktree add ../polymorph-release v<version>     # a clean worktree at the tag, which is not pushed yet
cd ../polymorph-release && pnpm install
node scripts/publish-packages.mjs --to npmjs --tagged   # the tag's commit to npmjs.com, with the gate's result read from the tag
cd - && pnpm release:push                 # asks npmjs.com for every package at <version>, then pushes main and the tag by name
```

`pnpm publish:packages` ends by printing the steps after it. `pnpm release:push`
(`scripts/release-push.mjs`) reads the version and the registry from `server.json`, checks that
the plugin's two server entries and every published package name the same version, and asks the
registry for each package in `PUBLISHED_NAMES`, the tools included (`npm view <name>@<version>
version`). It pushes `git push origin main v<version>` only when every one is there and the tag is
on `main`. A missing package, or a registry that does not answer, refuses the push and says which
and why. `pnpm release:push --check` asks and pushes nothing. Between the upload and the push the
public plugin still names the previous release, which npmjs.com holds, so no public file names a
version it lacks.

After the push, write the GitHub Release for the tag. A reader of the repository's page counts
releases, and a tag alone is not one:

```sh
gh release create v<version> --verify-tag --title v<version> --notes-file <notes> --latest
```

The notes are the release's entries from the packages' changelogs (`packages/*/CHANGELOG.md`), or
a line that links to them where they are longer than a Release holds.

After the push, in this order, because each names the release and reads it from npmjs.com:

- the site, whose install page names the release, is built with `pnpm site` from the tag and
  deployed on its own ([apps/docs/README.md](apps/docs/README.md) says what a host must serve);
- the owner publishes `server.json` to the MCP Registry with `mcp-publisher publish` from
  `packages/tools`, and the plugin listings follow `main` ([docs/listing.md](docs/listing.md)).

`pnpm agents` writes the plugin and `server.json` again after the version bump, and its freshness
law fails in the gate until it has. That law reads files only: it cannot tell whether npmjs.com
holds the version, because the gate runs before the upload, and the gate makes no network call.
The push step is where that is checked.

Each gate runs before what it covers ships. `pnpm publish:packages` runs `pnpm gate`, the gate for
everything it uploads, first, and stops if it is red, so an upload cannot skip the laws; there is
no hosted CI that checks a change. It does not run the gate a second time when a pass is recorded
on the release commit, or on a commit the release commit differs from only in the release's
version, changelogs and consumed changesets (`scripts/gate-record.mjs`): `pnpm gate` records a
pass when it ends green on a tree with no uncommitted change, and `version-packages` and `agents`
change nothing else. `--gate` runs it regardless. For a patch release, the iOS, Android and
Firefox and WebKit gates run when the change's plan owes them (`pnpm gate:affected --engines
--native`); the native packages ship at the tag, so a plan that owes a native gate runs it before
the publish. For a minor or major release all four full gates run: `pnpm gate:ios`,
`pnpm gate:android`, and `pnpm gate:engines`, which repeats the browser tests on Firefox and
WebKit. On a machine without an iOS
simulator runtime or an Android SDK, each native gate checks what it can and says what it
skipped.

The script then builds each package that has a build (`@polymorph/recipes` ships its source),
packs them, renames them for the registry (each `@polymorph/*` dependency between them, such as
`@polymorph/react` and `@polymorph/recipes` in `react-ui` or `@polymorph/engine` in `react` and
`rules`, becomes an `npm:` alias of its registry name), checks that each manifest names nothing
unpublished and every export target ships, refuses a version that is already published, and
uploads. Before any of that it reads the release's version from the packages. It stops if they
disagree, or if the tag for that version already exists. After the upload it makes the
annotated tag `v<version>`, whose message records the commit the gate passed on. The registry names come from `PUBLISHED_NAMES` in `packages/registry/src/install.ts`,
and the script fails when that table and its own list disagree.
`node scripts/publish-packages.mjs --dry-run` does everything but the upload, the gate included,
and `--out <dir>` keeps the final tarballs. It authenticates with `NODE_AUTH_TOKEN`, or the GitHub
CLI's token, which needs `write:packages` (`gh auth refresh -s write:packages`). A published
version cannot be replaced: a mistake is fixed by the next patch release.

`--to npmjs` publishes the same packages to npmjs.com under the same names, as public packages.
Once the release is tagged, it publishes only from a commit that differs from the tag in the
publish script alone, so both registries hold what the tag holds. It authenticates with
`NPM_TOKEN`, else with the login in your own `~/.npmrc`; a login that has expired needs `npm login`
first. `--tagged` publishes the tag's own commit without running the gate again: it reads the
gate's result from the tag's message and refuses a lightweight tag, a tag that records no gate, or
a checkout that is not the tag's commit. Both read the tag in this clone, so neither needs it on
GitHub. A version that is already on the registry is skipped from the tag, so a run that stopped
part-way is finished by running it again.

`.github/workflows/publish.yml` runs `node scripts/publish-packages.mjs --to npmjs --tagged` on a
GitHub-hosted runner when a tag is pushed. It does not run while GitHub Actions is off, and it is
kept for npmjs.com's trusted publishing, which accepts an upload only from such a runner and needs
no token: npm trades the job's identity token for a short-lived one. Each package names the
workflow as its trusted publisher once, with `node scripts/trust-npmjs.mjs`, run logged in to
npmjs.com as an owner, and a package must exist on npmjs.com before it can. The workflow uploads
only a tag whose commit is already on `main` on GitHub, so turning Actions on would put the push
before the upload, the order `pnpm release:push` exists to prevent. Run by hand from the Actions
tab, the workflow is a dry run of the branch or tag it is given: it builds and packs, and uploads
nothing. It refuses a commit whose publish script has no `--tagged`.
