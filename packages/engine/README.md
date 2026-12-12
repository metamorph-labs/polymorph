# @metamorph-labs/polymorph-engine

The part of Polymorph every web app installs, whatever its framework: the theme engine, the Vite
plugin that compiles a theme when the app builds, the theme runtime, the motion engine and the
conventions the components share. It holds no framework.

```sh
npm install @polymorph/engine@npm:@metamorph-labs/polymorph-engine
```

Each package is installed under its short `@polymorph/` name with an npm alias, so imports read as
they do in the docs. A theme compiled by the engine's Vite plugin also needs the font packages its
system names, which the install page lists.

```ts
// vite.config.ts
import react from '@vitejs/plugin-react'
import { polymorphTheme } from '@polymorph/engine/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    polymorphTheme({ systems: ['design/system.json'], palettes: ['design/palette.json'] }),
  ],
})
```

```ts
// src/main.tsx, before anything renders
import 'virtual:polymorph/theme'
```

[polymorph.dev](https://polymorph.dev) shows what Polymorph is, and its [install
page](https://polymorph.dev/install) gives the steps for each framework, for a new app or one you
have. [docs/consuming.md](https://github.com/metamorph-labs/polymorph/blob/main/docs/consuming.md)
is the reference for using the packages from another repository.

## What it is

The part of polymorph a consumer **installs**, on any web framework. It holds the theme engine,
the framework-free conventions, the icon roles, the motion engine, the theme runtime and the
build-time theme compiler. Components render the UI, and a consumer either links them or vendors
them as source it owns ([docs/consuming.md](../../docs/consuming.md)). The engine stays a
versioned dependency in both cases and is never edited downstream.

It contains no framework. Each web framework's foundation ([`@polymorph/react`](../react),
`@polymorph/vue`, `@polymorph/svelte`, `@polymorph/solid`, `@polymorph/angular`) re-exports this
package whole and adds the parts that exist only in that framework. The React foundation adds `Icon`,
`BrandMark`, the motion presence components, `useControlRef`, `useDevWarning` and the conventions
typed with React's element types. The ESLint and Stylelint rules are
[`@polymorph/rules`](../rules/README.md).

Framework-free is not DOM-free. The theme runtime, the test helpers and the motion engine's
environment reader and animator touch the document by design. They touch it only when called,
so every entry imports in plain Node.

It contains:

- **A brand as it is.** A palette's `pins` state a brand's exact colour for the page, the
  surfaces, the text, the borders and the accent, in each mode, and the engine derives only what
  the palette leaves unstated ([docs/theming.md](../../docs/theming.md#pins)). The brand's own
  icons are an icon declaration, below.
- **The theme engine.** The root re-exports [`@polymorph/theme`](../theme/README.md) by name:
  the axes and schemas, `resolveTheme`, the emitters (`emitThemeCSS` for the web; `emitSwift`,
  `emitKotlin` and `emitDart` for the SwiftUI, Compose and Dart token packages;
  `emitTokenDocument`, the same decisions as JSON), `admitTheme`, the runtime
  (`installThemeCSS`, `setSystem`, `setPalette`, `setMode`, `hydrateTheme`, `hydrateMode`,
  `PREPAINT_SCRIPT`, `prepaintScript`)
  and the `--pm-*` token contract. See [docs/theming.md](../../docs/theming.md). The theme
  engine's own workings (its tuning constants and intermediate steps) are still exported,
  marked deprecated, because an earlier release exported them; a major release removes them.
- **Build-time theming.** `@polymorph/engine/vite` exports `polymorphTheme`, a Vite plugin that
  runs the theme engine when the application builds, fails the build on a law fault, and
  provides `virtual:polymorph/theme`: the compiled stylesheet, the fonts, hydration, and
  `ensurePairing(system, palette)` for the pairings compiled to their own sheets. It also writes
  the default pairing onto `<html>` and inlines the pre-paint script, built with each system's
  default mode. `@polymorph/engine/runtime`
  is the theme runtime without the theme engine: the setters an application uses to switch
  themes. `@polymorph/engine/vite-env` types the virtual module. An application on this path
  ships no `zod`, no `culori` and no derivation code. The root's `admitTheme` +
  `installThemeCSS` are for themes known only at run time, and ship the theme engine to the
  browser. The `runtime-engine` size fixture holds that cost under 52 kB of gzipped JavaScript
  (`scripts/size/budgets.json`). See [docs/consuming.md](../../docs/consuming.md).
- **Brand icons.** The root holds the brand icon set every foundation's glyph gateway reads
  first: `defineIcons` registers drawings for house roles and names of the brand's own,
  `brandIcon` looks one up, `subscribeIcons` hears of each registration, and augmenting
  `BrandIcons` makes each own name an `IconRole`. `@polymorph/engine/icons` compiles a brand's
  icon declaration (a JSON document naming SVG files) into those drawings, and refuses a drawing
  that breaks `design/icons.md`'s rules. `polymorphTheme`'s `icons` option and `polymorph icons`
  run it. See [docs/consuming.md](../../docs/consuming.md#bringing-your-own-icons).
- **The conventions** every component is written against, in any framework: the attribute
  contract (`dataAttrs`, `dataFlag`, `memberAttr`, `gallerySlug`), the size scale
  (`CONTROL_SIZES`), lawful variant × tone grids (`LawfulVariants`, `lawfulCells`),
  `controlKindOf`, and the helpers every foundation shares: `spacingAttrs` and `LayoutPatch`,
  `fitTextarea`, `revealInline`, the section a TableOfContents marks (`watchSections`,
  `jumpToSection`), `modalFocusTarget`, `avatarTone` and `initialsOf`,
  `paginationWindow`, the tooltip delays, the file gate and size format (`gateFiles`,
  `formatBytes`), RelativeTime's phrase (`relativeTimePhrase`), Diff's rows and collapsed runs
  (`diffLines`, `diffRuns`), PromptInput's trigger token and pick (`promptToken`,
  `promptPick`), Highlight's marked runs (`highlightRuns`), AudioPlayer's clock, spoken length
  and one player at a time (`clockTime`, `spokenDuration`, `pauseOtherPlayers`), Tour's target
  and placement (`tourTarget`, `tourTargetRect`, `revealTourTarget`, `tourPlacement`,
  `tourViewport`), ColorInput's rest value (`COLOR_INPUT_REST`), PhoneInput's calling codes and
  E.164 rules (`splitPhone`, `phoneValue`, `readPhone`, `commitPhone`, `phoneCountryOptions`),
  the segmented
  date and time field's model (`fieldSegments`, `stepSegment`, `typeIntoSegment`,
  `eraseSegment`, `timeDraft`, `timeOfDraft`, and MonthInput's `monthDraft`, `monthFieldValue`,
  `monthOutOfBounds` and `segmentValueText`), DurationInput's arithmetic (`durationKey`,
  `durationSegments`, `durationDraft`, `typeIntoDuration`, `commitDuration`), and the toast
  store each foundation creates
  (`createToastStore`).
- **The helpers one member family needs**, each on its own subpath so an application that
  imports the root for its theme does not load them: the QR encoder (`@polymorph/engine/qr`:
  `qrSymbol`, `qrPath`, `encodeQr`), the chart engine (`@polymorph/engine/charts`: the chart
  grammar's types, the scales over `d3-scale` and `d3-array`, the mark paths over
  `d3-shape`, formatting, the cartesian, grid and polar geometry, the readout's text, each
  chart member's model (`barChartModel`, `barChartReadout`, `barChartSelection`, …),
  Sparkline's drawing, and the state machines of the frame's interaction: `observeBox` and
  `measureBox`, `createReading`, `createBrush`, `createSyncMember`, `readChartCap`), and the
  Markdown parser (`@polymorph/engine/markdown`: `parseMarkdown`, `parseInlines`, `safeHref`,
  `inlineText`), the rich-text document (`@polymorph/engine/rich-text`: `parseRichText`,
  `normalizeRichText`, `serializeRichText`, `richTextHref`, `richTextPlainText`,
  `richTextLength`, `isRichTextEmpty`, `restrictRichText` and the rest, with no dependency, so a
  server reads and checks a document with the code the members use) and the rich-text editor
  (`@polymorph/engine/rich-text-editor`: `createRichTextEditor`, the only entry that imports
  ProseMirror), and the syntax highlighter (`@polymorph/engine/syntax`: `codeLanguage`,
  `loadCodeLanguage`, `codeTokens`, `codeLines`, `CODE_LANGUAGES`), which fetches the tokenizer
  and a language's grammar the first time that language is asked for. Each foundation re-exports them, so a member reaches them where it reaches
  the rest of the engine.
- **The agent registry and the agent bridge.** The root owns the list of mounted members an
  agent may read and operate. React members whose specs have an `## Agent` section register their
  handles only while at least one bridge exists; other renderers register while mounted. Their
  actions write through `agentFill` and `agentPress`, as a person's typing and pressing do. The
  bridge that reads the list is a
  subpath (`@polymorph/engine/agent`: `createAgentBridge`, `agentTools`, `registerWebMCP`), so
  a React page that creates no bridge keeps no per-member registry entries. It reports the states and
  runs the actions each spec's `agent` fence declares, never returns a secret value, and runs a
  destructive action only after a person confirms it. Another subpath registers the bridge's
  tools with WebMCP before the bridge is loaded, or on a bridge the page already has, and
  exports the tools' definitions, and holds none of the bridge (`@polymorph/engine/webmcp`:
  `registerWebMCPOnCall`, `applyAgentSetting`, `AGENT_ATTRIBUTE`, `AGENT_TOOL_DEFINITIONS`).
- **The icon roles.** The house roles, an enum of meanings a brand's icon declaration redraws
  and adds names to (`ICON_ROLES`, `isIconRole`,
  `ICON_ROLE_META`, `ICON_SET`), read from `design/icons.json`, and the brand marks' data
  (`BRAND_MARKS`, `BRAND_DRAWINGS`), which each foundation's `BrandMark` draws. A component
  names a meaning, and an invented icon name is a type error. Which glyph draws each role, and the
  component that draws it, belong to the framework package, so the engine carries no icon set.
- **The motion engine** (`@polymorph/engine/motion`). `resolveBinding` turns a binding from
  `design/motion/motion.json` into keyframes and transitions for the current environment
  (`readMotionEnvironment`), and `animateTo` runs them on the browser's Web Animations API
  (`src/motion/animate.ts`) with no animation library. Springs are sampled into `linear()`
  easings, and each animation starts from the value on screen. The engine is for component
  internals, so it is a subpath rather than a root export. Application code composes components
  and never sees a duration or a spring. Each foundation's `motion` subpath builds its presence
  components on it. React's (`MotionSurface`, `MotionPresence`, `MotionIndicator`) are
  `@polymorph/react/motion`. See
  [docs/motion.md](../../docs/motion.md).
- **Test helpers** (`@polymorph/engine/testing`): `installTestTheme()` installs a real pairing
  so a test can read a computed token; `fixedWidthHost()` gives layout something to divide;
  `measureLayout()` reports the layout faults of the page a test rendered; `focusAfter()` fails
  when an action leaves focus on the document's body; `resetIcons()` empties the brand icon set
  a test registered.

## Entry points

In this repository the `exports` map points at source. `pnpm build:packages` builds `dist/`
(`vite build`, then declarations via `tsc -p tsconfig.build.json` and
`scripts/emit-types.mjs`), and `publishConfig.exports` maps the same subpaths onto it:

| Import | In-repo (`exports`) | Built (`publishConfig.exports`) |
| --- | --- | --- |
| `@polymorph/engine` | `src/index.ts` | `dist/index.js`, `dist/types/index.d.ts` |
| `@polymorph/engine/motion` | `src/motion/index.ts` | `dist/motion.js` |
| `@polymorph/engine/qr` | `src/qr/index.ts` | `dist/qr.js` |
| `@polymorph/engine/charts` | `src/charts/index.ts` | `dist/charts.js` |
| `@polymorph/engine/markdown` | `src/markdown/index.ts` | `dist/markdown.js` |
| `@polymorph/engine/rich-text` | `src/rich-text/index.ts` | `dist/rich-text.js` |
| `@polymorph/engine/rich-text-editor` | `src/rich-text-editor/index.ts` | `dist/rich-text-editor.js` |
| `@polymorph/engine/agent` | `src/agent/index.ts` | `dist/agent.js` |
| `@polymorph/engine/syntax` | `src/syntax/index.ts` | `dist/syntax.js` |
| `@polymorph/engine/testing` | `src/testing.ts` | `dist/testing.js` |
| `@polymorph/engine/runtime` | `src/runtime.ts` | `dist/runtime.js` |
| `@polymorph/engine/icons` | `src/icon/compile.ts` | `dist/icons.js` |
| `@polymorph/engine/vite` | `src/vite.ts`; Node loads `vite-source.mjs`, which runs the source through jiti, so an app's `vite.config.ts` needs no `--configLoader runner` | `dist/vite.js` |
| `@polymorph/engine/vite-env` | `src/vite-env.d.ts` (types only) | `dist/types/vite-env.d.ts` |

It is published as `@metamorph-labs/polymorph-engine` and installed as `@polymorph/engine`
([docs/consuming.md](../../docs/consuming.md)). No module imports a stylesheet, so every entry
stays importable by plain Node. The theme engine and the Vite plugin run in scripts and build
configs.

The build bundles `@polymorph/theme` and the `design/*.json` data the engine reads, with the
theme's type declarations under `dist/types/_internal/theme/`. It keeps every other dependency
external, and preserves modules so each keeps its own `'use client'` directive. The Vite and
motion entries are subpaths rather than root exports. A runtime bundler should never follow the
build plugin, and application code should never see the motion engine. `runtime` is its own
subpath so an application can import the theme setters without the root, which also exports the
theme engine.

## Dependencies and peers

| Peer | Range | Needed for |
| --- | --- | --- |
| `vite` | `>=6` (optional) | `@polymorph/engine/vite` |

Dependencies: the workspace's `@polymorph/theme` (bundled into `dist/`), plus `culori`
and `zod`, `@internationalized/date` (calendar dates for RelativeTime and the charts' date
axes), and `d3-scale`, `d3-array` and `d3-shape` (the chart engine's scales and paths,
imported only under `src/charts/`, its containment boundary). There is no
framework and no animation library. The motion engine uses the browser's.

## Working in this repository

What follows is for work in the [polymorph repository](https://github.com/metamorph-labs/polymorph):
how the package is built and checked there. Its paths are the repository's, and the published
package holds only the build.

### Tests

```sh
pnpm exec vitest run packages/engine/src                # chromium via Playwright
pnpm exec vitest run packages/engine/packaging.test.ts  # node: runs the real build
```

The browser tests under `src/` cover the motion engine, the conventions, the date segments, the
toast store, the QR encoder, the chart models, paths and interaction machines, and the Markdown
parser. `packaging.test.ts`
builds `dist/` and checks that every published export resolves, the built entries import in
node, `'use client'` directives survive, no stylesheet, framework or undeclared package is in
the build, and the declarations typecheck as a strict consumer reads them. It holds
`packages/engine/.dist-lock` while it runs, because `packages/cli/scratch.test.ts` and
`packages/cli/init.test.ts` install an app from the same tree.
