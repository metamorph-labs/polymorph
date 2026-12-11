# @polymorph/tools

## 1.0.24

### Patch Changes

- 843a2c8: A palette can pin a brand's exact colours beyond the accent family. `pins.light` and `pins.dark`
  now also take the page and the surfaces (`bg.app`, `bg.subtle`, `bg.surface`, `bg.raised`,
  `bg.overlay`, `bg.inverse`), the neutral wash (`neutral.subtle`), the text roles (`text.primary`,
  `text.secondary`, `text.muted`, `text.disabled`, `text.inverse`), the link colour (`accent.text`)
  and the neutral borders (`border.subtle`, `border.default`, `border.strong`, `border.field`, each
  opaque or `rgb(r g b / a)`). A pin replaces the derived value exactly, in the stylesheet, the token
  document and the SwiftUI, Compose and Flutter sources. A role left derived follows it: a wash is
  placed past a pinned surface, derived text and edges are kept legible on it, and the link's
  underline is a pinned link colour. The contrast law holds a pin as it holds a derived value, and
  admission refuses a failing pair with its measured value and the pin named.

  `get_theme_axes` lists the roles as `pinRoles`, and the registry carries them. `propose_theme`
  takes `pins`, writes them into the palette as given, and reads the accent hue from the pinned fill
  and the neutral hue and tint from the pinned page; `polymorph theme propose` takes them as
  `--pins <file>`. The system card and the `polymorph-theme` skill say that a brand's existing
  palette is pinned, not approximated. `design/examples/damson/palette.json` is the worked example: a
  cream page and a deep-plum dark mode. The READMEs, the system card, the MCP server's texts, the
  skills, the `AGENTS.md` block and `init`'s output state that a brand's colours are pinned and its
  icons declared, and name the override that draws pill controls
  (`overrides.assign.radius.control`) and the exception that draws pill buttons alone.

- 843a2c8: An app brings its own icons on every web renderer without editing Polymorph. An icon declaration
  (`{ "roles": { "delete": "icons/trash.svg" }, "icons": { "damson": "icons/damson.svg" } }`)
  redraws house roles and adds names of the brand's own. The Vite plugin compiles it with
  `polymorphTheme({ icons: 'design/icons.json' })` and writes `icons.d.ts`, which makes each own name
  an `IconRole`. `polymorph icons <declaration> --out <file>` writes the same registration for an app
  without the plugin, or for a page with no build, whose `polymorph.js` now exports `defineIcons`.
  The compiler refuses a drawing off the 24 grid, painted with a colour, transformed, styled or
  scripted, and names the file and the fix. A shape is painted as its file paints it, by SVG's
  defaults: filled where the file names no `fill`, and stroked only where it gives a `stroke`, so an
  outline icon states `fill="none"` and `stroke="currentColor"`. New: `defineIcons`, `brandIcon`, `subscribeIcons`,
  `BrandIcons`, `IconDrawing`, `HouseIconRole` (`@polymorph/engine`), `resetIcons`
  (`@polymorph/engine/testing`) and `@polymorph/engine/icons`. `polymorph/no-external-icons` names the
  brand icon set as the answer for a meaning with no role, and allows `virtual:polymorph/*`. The
  system card and the theme skill say that a brand's icons are declared. An app that declares nothing
  draws what it drew before.
- 843a2c8: Admission warns about neutrals nobody chose. A palette that leaves `neutralHue` unset draws its
  page, surfaces, borders and text at the accent's hue, so a plum accent gives lilac greys.
  `admitTheme` now returns `warnings`, and gives one that names `neutralHue` and `neutralTint` where
  a reader sees the hue: at a `neutralTint` of 0.005 or more, or under a system that tints its
  surfaces. A warning never refuses a pairing. `polymorph theme validate` prints it, and
  `propose_theme` and `save_theme` return it as `warnings`. Stating `neutralHue`, the accent's own
  hue included, answers it.

  The shipped palettes `amethyst`, `carmine`, `ember`, `orchid`, `petrol` and `umber` now state
  `neutralHue` as their accent hue. Every colour they resolve is unchanged.

## 1.0.23

### Patch Changes

- 4d44413: `validate` and `polymorph validate` return `polymorph/bespoke-motion-tokens` as a warning with the
  motion token it names, and the `polymorph-rules` skill says that a zone's transition reads the
  motion tokens.

## 1.0.22

### Patch Changes

- 539a6e9: The base layer and the theme sheets are in the cascade layer `polymorph-base`, so an app's own
  stylesheets outweigh them.

  `base.css` (every vocabulary's copy, Angular's `@polymorph/angular-ui/base.css`, the copy
  `polymorph add` writes and the no-build `polymorph.css`) and every theme sheet (the Vite plugin's,
  `theme.css` and `pairings/` from `polymorph add`, `polymorph theme emit`, `installThemeCSS` and the
  no-build `themes/*.css`) put their rules in `@layer polymorph-base { … }`. A rule in no layer
  outweighs a rule in a layer, whatever its specificity and wherever it loads. Every member's
  stylesheet is in no layer, so members look as they did.

  - **An app moving to Polymorph one screen at a time** no longer needs a workaround such as
    `html body { … }` or leaving out the base layer: its own rules for `body`, headings, paragraphs,
    lists, `box-sizing`, `::selection` and `color-scheme` win over Polymorph's on the screens not yet
    moved. What those screens leave to the browser's defaults, the base layer still sets.
  - **An app whose stylesheets declare cascade layers**, Tailwind's among them, names
    `polymorph-base` before its own, so the base layer stays under all of them whatever loads first:
    `@layer polymorph-base;` above `@import "tailwindcss";`. Without the line, a layer named before
    Polymorph's sheets load loses to the base layer, as it lost to the unlayered base before.
  - **An app wholly on Polymorph** sees no change unless the page also loads a stylesheet with rules
    for those elements or for `color-scheme`, such as a library's reset or a page's own `<style>` on
    a page with no build. Such a rule used to lose to the base layer or the theme sheet where it
    loaded first or had a lower specificity, and now wins. Remove the rule, or put it in a layer of
    its own named before `polymorph-base`, to keep Polymorph's value.

  A member's title, description, error, hint, list and code block now set their own margin, as
  the base layer set them before, so an app's rule for a bare `p`, `h2`, `ul` or `pre` does not
  reach them. Each theme sheet is 26 bytes larger.

- d2992da: The lint fragments `add` and `init` write are `polymorph.eslint.mjs` and
  `polymorph.stylelint.mjs`, and each names its default export. In an app whose `package.json` sets
  no `"type"`, such as a Next.js app, Node no longer prints MODULE_TYPELESS_PACKAGE_JSON on every
  lint, and `eslint-config-next` no longer warns `import/no-anonymous-default-export` on them. An
  app with no ESLint or Stylelint config gets `eslint.config.mjs` and `stylelint.config.mjs`. `add`
  and `update` relink a config that imports `./polymorph.eslint.js` or extends
  `./polymorph.stylelint.js` to the `.mjs` file and delete the `.js` fragment where it is as
  installed; one the app has edited is kept and reported. An app that copied the fragments by hand
  copies the `.mjs` files and changes the two names in its configs.

  The theme skill and `docs/theming.md` say how a vendoring app makes its own theme the only one:
  `update` puts back every shipped system and palette `polymorph.json` lists, so the app deletes
  the shipped names from `systems` and `palettes` there and runs `update`, which deletes their
  documents as installed and compiles the theme without them.

  `polymorph add` links its ESLint rules into a config that exports a variable, the shape
  create-next-app writes (`const eslintConfig = defineConfig([…]); export default eslintConfig`),
  instead of stopping with the lines to paste.

- 0166d29: The system card and the screen skill say two things an app had to find out by hand.

  - A date or time prop takes `CalendarDate`, `CalendarDateTime` or `Time`, and every framework's
    foundation exports all three (`import { CalendarDate } from '@polymorph/react'`, or
    `@polymorph/vue` and so on). An app does not install `@internationalized/date` itself. An app
    that did can import the class from its foundation and remove the package, so only the copy the
    members use is installed. On a page with no build, a date or a time is an ISO 8601 attribute.
  - A member binds no listener or attribute it does not declare. The Vue card now says so for
    listeners as well as `class` and `style`: `@submit` on a `Stack` drawn as a form does nothing,
    and vue-tsc does not report it. Stack takes no submit handler in any framework. A form that is
    not a page is the app's own `<form>` with `noValidate` around the members, whose submit handler
    calls `preventDefault()`; a page's form is `FormPage`'s `onSubmit`. Stack's `as` documentation
    says the same.

- 3d48182: An app can move to polymorph a screen at a time. It lists the moved files in `moved` in its
  `polymorph.json`, as paths or globs from the root; on the packages route the file may hold only
  that list. Then:

  - `polymorph.eslint.js` and `polymorph.stylelint.js` hold only the listed files to the
    application rules, reading the list each time the lint runs. `no-ghost-tokens` still reads every
    stylesheet. Without the list every file is held, as before; an empty list holds none. Fragments
    written before this release hold every file until `add`, `update` or `init` writes them again.
  - `polymorph check` reads only the listed files and notes how many it left out. It also takes
    several paths now, each a directory or a file: `polymorph check src/views/Settings.vue
src/settings`. Its `--json` report adds `moved`, and `dir` joins the paths it was given.
  - `polymorph agents` writes an `AGENTS.md` block that says which files the red rules hold while the
    list exists, and stops saying so once it is removed.
  - `add` and `update` keep the list in `polymorph.json`. A `polymorph.json` that holds only the
    list records no install, so `diff` and `update` say nothing has been installed.
  - The `polymorph-setup` skill has a new reference, `references/moved.md`, with the procedure: the
    list, the old screens left as they are, the base stylesheet beside the old CSS, old element rules
    kept off moved pages, the old shell's padding around a page member, one light and dark choice
    through `setMode` and `watchMode`, and what to remove when the app has wholly moved. The packages
    reference says to install `stylelint` beside `eslint` even in an app that lints only with ESLint,
    because the ESLint fragment loads it.

  `polymorph agents` in an app with no polymorph package yet reads the app's own framework from its
  `package.json` (`vue`, `svelte`, `solid-js`, `@angular/core`, or `react` and `next`) before it
  falls back to React.

  On the vendoring route, a system or palette the app saves under its own name in
  `<dir>/themes/systems/` or `<dir>/themes/palettes/`, with its file named by its document's `name`,
  is compiled by `add` and `update` beside the catalogue's and recorded by name in `polymorph.json`.
  It comes first, so the pre-paint script opens in it and the lint fragments take its values. No
  command writes or removes it, and `update` no longer drops it as a name that stopped shipping. A
  font it names that `package.json` lacks is named in a note.

  On the packages route, `polymorph theme emit <system.json> <palette.json> --lint` writes the
  theme's token values into `polymorph.eslint.js` and `polymorph.stylelint.js`, so after a rebrand a
  report names the token nearest a raw value in the app's own theme.

  `polymorph render --system` and `--palette` take the path of the app's own system or palette
  document as well as a shipped name, and `render_screen` takes the documents themselves (with
  `moreContrast`, the partner an own palette names). A theme with an own half is admitted under the
  theme's laws and drawn in the sheet admission compiles; an unlawful one is not drawn, and the
  answer names the law. A font family no shipped system uses is drawn in its fallback stack, and
  the answer's `notes` say so.

- 04dd289: A native screen spec takes a Badge with no children (a dot), and an input typed `12 | 24` binds
  TimeInput's `hourCycle`: a union of number literals maps to the member package's enum of those
  raw values, `PMTimeInputHourCycle` on iOS and Android.
- 7dcb1e4: `polymorph update` keeps the base stylesheet in an install whose only themes are the project's own.
  Before, an install that dropped the shipped system and palette from `polymorph.json` lost
  `base.css`, and its theme module no longer imported it. The setup and theme skills now name the
  Next.js route under the packages route, read the mode with `useMode` in React, carry an old stored
  choice of mode into `pm-mode`, and give a title weight as a font weight such as 600.
- 284437b: The screen spec check refuses an Image with `width` and no `height`, or `height` and no `width`.
  Image reads the two together as the picture's ratio and ignores one alone, so such a screen drew
  the picture at a size its author did not ask for.
- 47cdd77: The screen spec check reads a prop typed by one of the vocabulary's named function types
  (TagInput's `countLabel` and `removedLabel`, Stat's `deltaLabel`, Stepper's and Command's
  `spoken`) as taking an action, as it reads TagInput's `removeLabel`. It used to read them as
  data and refuse the action a spec bound to them.

## 1.0.21

### Patch Changes

- 3e42c0e: The `AGENTS.md` block that `polymorph init` and `polymorph agents` write names the project's
  typecheck, lint and build as the checks a change passes, for the scripts its `package.json` has,
  and says that only the typecheck catches a prop a member does not take. `validate` and `check`
  run the red rules, which read no types, so an agent that ran only them could finish a screen
  whose member received a prop it does not take.

## 1.0.20

### Patch Changes

- e1cc465: AppShell and Skeleton state their roles and names in their behaviour contracts, so the registry's
  `behaviour`, the system card and the site's testing page list them: AppShell's skip link (a link
  named by its text), its navigation, banner and main landmarks and its polite status region;
  Skeleton hidden when decorative, and a `status` named by `label` when it has one. The conformance
  law runs each statement on every web renderer.
- 8c3f8da: A screen emitted for Vue, Svelte, Solid or Angular types an input that is a node (`ReactNode` or
  `ReactElement` from `react` in the spec) with the framework's own node type and imports it from
  there: `VNode` from `vue`, `Snippet` from `svelte`, `JSX.Element` from `solid-js`, and
  `NodeTemplate` from `@polymorph/angular-ui`. Each draws the node where the spec binds it: Vue as
  `<component :is>`, Svelte with `{@render}`, Angular through `NgTemplateOutlet`. These screens
  imported the type from `react`, which those apps do not install, and Vue and Svelte wrote the node
  out as text.

  An Angular screen whose member has a node-typed prop and text between its tags is emitted; the
  emitter threw on it.

  A SwiftUI screen writes a table's body as `PMTableBody`, the view the member package declares. It
  wrote `PMTable.Body`, which does not exist, because SwiftUI's `View` reserves the name `Body`.

- 5445807: `emit` formats a web screen it prints with the Prettier config that applies in the current
  directory, as it formats one it writes with its path's config. A printed screen was formatted with
  Prettier's defaults (double quotes, semicolons), so a project that redirected it formatted it again.
- 0fdef85: A screen spec's slot whose one value is a `$when` is now absent while no answer draws, on every
  emitter. Before, the slot was always passed and drew nothing, so the member ran its "slot given"
  branch: an AuthPage drew an empty description and a back row, a Card an empty media part. TSX
  writes `undefined` where it wrote `null`; Vue writes a `<template v-if>` for each answer; Svelte
  passes a snippet or `undefined`, the snippet declared at the top of the markup or, inside a
  `$each`, in the list's block; SwiftUI writes `test ? AnyView(…) : nil` and Compose
  `if (test) { { … } } else { null }`. Angular already read such a slot as empty. Emit a screen again
  to take the change; a slot whose value is anything else is written as before.
- 19b0014: `polymorph init <dir> --platform ios` and `--platform android` write a native app from the
  platform's starter, so a new app on every platform is one command. The app carries its own name
  (`--name`, by default the directory's name as `MyApp`), its bundle identifier or application id
  (`--id`, by default `com.example.<name>`, a placeholder no store accepts) and, on Android, its
  Kotlin package (`--package`, by default the application id) in place of the starter's, in the
  files and in their paths: the Xcode project, its targets, scheme and products, the library and the
  types on iOS; the Gradle project, label, theme, namespace, `package` lines and source directories
  on Android. Polymorph is named at the release the command line is: by URL, `from:` that release,
  in `Package.swift`, and by its JitPack coordinates in `app/build.gradle.kts`, with the starter's
  `includeBuild` block left out. An Android app also gets the Gradle wrapper. Each name is held to
  what the platform takes, and on iOS a name whose Swift module the Mac's SDKs or Polymorph ship is
  refused (`Home` would make `HomeKit`). `--platform web` is the default and writes what `init`
  wrote before; the web flags are refused with a native platform, and the native ones without it.
  The published tools carry both starters in one bundle, `starters.json`.

  The starters now read the same in the repository and in a written app: each README's last
  section describes the starter in this repository and is left out of an app, the iOS starter's
  `emit.sh` runs the command line at the release `Package.swift` names, as the Android one does, and
  the comments that told a person how to copy and rename the starter by hand say what `init` does.

- 6fa9499: `polymorph init <dir> --template app` writes a starter in place of the welcome screen, for React:
  an AppShell whose two destinations are a rail at frame widths and a bar along a phone's foot, a
  ListPage of four rows and a SettingsPage with the ModeSwitch, the app's own router (the History
  API, a few lines) given once to `PageTransitions`, and a test that measures each page with
  `measureLayout` at 375px and 1280px in Vitest's browser mode. The manifest adds a `test` script
  and `vitest`, `@vitest/browser-playwright` and `playwright` as dev dependencies, and nothing the app
  runs with. `--template` with a `--framework` other than React is refused, and an unknown template
  name is refused with the names there are. Without `--template`, `init` writes what it wrote before.
  The setup skill names the starter, and the screen skill says where a new page goes in one.
- fc2b872: `polymorph init <dir> --template app` writes the starter in Vue, Svelte, Solid and Angular as well
  as React: add `--framework vue`, `svelte`, `solid` or `angular`. Each is the React starter in the
  framework's idiom, with the same members, words and test: an AppShell with a ListPage and a
  SettingsPage, a small router of the app's own given once to the foundation's `PageTransitions`,
  and a layout test that runs `measureLayout` over each page at 375px and 1280px in Chromium
  (`npm test`). The files are `src/App.vue`, `src/App.svelte`, `src/App.tsx` or `src/app.ts`, a
  `src/router.ts`, two pages under `src/pages/`, the test and `vitest.config.ts`; the manifest adds
  the `test` script, `vitest`, `@vitest/browser-playwright` and `playwright`.

  Before, `--template app` with another framework was refused. With `--framework elements` it is
  still refused, with a message that a page with no build has no starter and the command that
  writes the example page. `init` now checks that the framework ships every member the starter
  uses before it writes anything, as it does for the welcome screen.

  The `polymorph-setup` and `polymorph-screen` skills say the starter is written in every framework
  with a build; run `polymorph agents` to take the new texts.

- fba7856: `@polymorph/engine/testing` exports `measureLayout`, the layout measure `pnpm layout` and
  `render_screen` run. A screen test in Vitest's browser mode calls it in the page it rendered
  into, at the window it set with `page.viewport`, and gets the page's layout faults: a page or
  region that scrolls sideways, text a box cuts, a control a box hides, a small control beside
  another, two members that touch, a focus mark that cannot be seen. `docs/consuming.md`, "Layout
  faults", has an example.

  The measure reports a new fault, `broken-figure`: a number, with its sign, currency or unit, laid
  over more than one line. `render_screen` reports it too. A screen that answered with no fault can
  now answer with one where a member breaks a figure too wide for it.

- fb2cea4: `measureLayout` (`@polymorph/engine/testing`, and the measure `render_screen` answers with) waits
  for the page's motion to end before it measures: every running animation that ends, up to three
  seconds. A page that is still fading in as it arrives is measured as it will stay, so its controls'
  focus marks are no longer reported as unseen. A loop, such as a spinner, is not waited for. A test
  that waited for the fade itself before calling the measure can drop that wait.
- a050ef7: `polymorph/no-raw-styles` answers two cases with the route that applies to them.

  - A length in a media or container query (`matchMedia('(width < 30rem)')`, an `@media` key) is a
    breakpoint, not a space step. Its report says members follow the width themselves, names
    `docs/layout.md`, and offers the layout members that adapt to their container, where it used to
    offer `gap={…}` and `p={…}`.
  - A `className`, `class` or `style` on a member says which rung answers it. One that sets a space
    or a radius step names the member's `patch` (`p-0` on a `Card` is
    `<Card patch={{ p: 0 }}>`, rung 3). Otherwise the report names the `patch` on a member that
    takes one, the member's own `variant` and `tone` on one that does not (rung 1), and a
    `<Bespoke>` zone for any other look (rung 4).

  The rule reports the same code as before, and only the messages change. A test that matches the
  old text of either message needs the new text.

- c8ed0d9: Selected rows, days, commands and navigation items are one step deeper in every light theme that
  has a hue. `selection.bg`, `selection.surface` and their hover steps are now the accent wash
  placed past `bg.subtle` as well as past the surfaces. A navigation rail is `bg.subtle`, and in
  light mode its current item had the rail's own lightness, so an accent with little chroma marked
  nothing: in pebble/umber the selected fill moves from `#f8f4f0` to `#f0eae3`.

  Dark themes do not change, and a system with no hue still selects with its ink. The wash law
  holds `selection.bg` and `selection.bgHover` at least ΔL 0.025 past `bg.subtle`. Text on a
  selected fill keeps its colour and still clears the contrast floors. The Swift, Kotlin and Dart
  token sources carry the new values.

  A guest pairing that pins a colour drawn on a selected fill is judged against the deeper fill and
  may need its pin moved.

- e0882ca: The agent skills name the forms a screen now has: a `ListPage` with `body="bare"` for a collection
  of cards, a card's and a detail page's `media`, the router given once to `PageTransitions`, AppShell's
  `compactNavigation="bar"` on a phone, and `measureLayout` and `focusAfter` from
  `@polymorph/engine/testing` for a screen's tests. The SwiftUI reference names `PMTableBody`, the
  Foundation date bridges of `PMCalendarDate` and the image loader Image and Avatar read. The native
  skill's example of a part a phone does not carry is AppShell's `NavGroup` and `UserCard`: Table's
  `Head`, `Body` and `Foot` are carried now, and `pnpm agents` refused to write the skills while the
  text said they were not.
- c07397d: A screen spec draws a list and a case from its inputs, and a native screen takes a view the app
  passes.

  - `{ "$each": "replies", "as": "reply", "key": "id", "element": { … } }` draws the element once
    for each item of a list input, in order; bindings inside it read the item (`reply.body`). Every
    web emitter writes its framework's loop (`map` with a key, `<For>`, `v-for`, `{#each}`,
    `@for`), SwiftUI a `ForEach`, and Compose `forEach` with `key`.
  - `{ "$when": "status", "cases": { "open": …, "solved": … } }` draws the case its value names: a
    boolean's `"true"` and `"false"`, or the literals of an input typed as a union of string
    literals. There is no operator: the store decides, the spec says what each answer draws.
  - `{ "$": "onOpen", "with": ["reply.id"] }` calls an action with the item of an enclosing
    `$each`, then with as many of the event's arguments as the action takes.
  - The check refuses each form where nothing is drawn, a list that is no list, a case the type
    never takes, an item read outside its list, and a main Button an `$each` repeats in one
    section. A binding with an index is refused with the route: `$each`, or an input of its own.
  - On iOS and Android an input typed `ReactNode` (from `react`) is a view the app passes: a
    parameter of the view after the model and the actions (`let composer: PMContent`), drawn where
    the spec binds it. Before, it passed the check and the emitter refused it.
  - The native type table maps `Readonly<T>`, `Record<string, V>` and a union of text and numbers
    the member package names (`string | number` is `PMChartValue`), so a chart's rows are an input
    on iOS (`[[String: PMChartValue?]]`).
  - A screen drawn at run time draws neither form: `checkScreen` and the walk report each as a
    fault and draw nothing in its place.

  Nothing an existing spec emits changes.

- 3b0ec5a: Every refusal of a screen spec says what to write instead.

  - The native emitter's refusals name the lawful form: an input bound to a prop of another type is
    told the prop's type and which vocabulary types to import for it (`ChoiceValue` from
    `@polymorph/react-ui`), a value no case holds lists the cases, an object lists its fields, and a
    variant and tone that name no one cell list the cells.
  - `ariaLabel` on a member is told that a spec names the prop as the web does, `aria-label`, which
    Swift and Kotlin write as `ariaLabel`.
  - A binding to an input the screen does not declare says to declare it; an exception at the wrong
    rung names the rung; an exception on a member that takes none says to remove it.
  - `docs/screen-spec.md` is the format's reference, written by `pnpm spec:reference` from the
    schema, the native type table and the check's own words, and held fresh by a law.

- c17f7ee: The component specs the tools hand an agent say what the members do: Input's and OTPInput's rest
  edge is `--pm-border-field`, the edge the contrast law holds at 3:1; Rating's two colours are held
  to WCAG's 4.5:1 as well as APCA; Button names the layout measure where it now lives
  (`measureLayout`, `@polymorph/engine/testing`).
- fd0f0b6: Every dark theme looks different: its washes are now lighter than the surfaces they sit on. A
  wash is the tinted fill of a soft badge, an avatar's initials, an alert, a banner, a soft button,
  a selected row and a selected list item (`accent.subtle`, `{tone}.subtle`, their hover and
  pressed steps, and `selection.bg` and `selection.surface` with their hover steps). In dark mode
  they were drawn at the ladder's steps 3 to 5, so the resting wash had the lightness of a card and
  was darker than a raised surface or a popover: a soft badge or an avatar on a card looked like a
  hole in it.

  A wash's lightness is now derived from the surfaces it is drawn on (`bg.app`, `bg.surface`,
  `bg.raised` and `bg.overlay`). In dark mode the resting wash is 0.03 lighter in OKLCH than the
  lightest of them, and the hover and pressed steps are 0.015 and 0.03 lighter again. In light mode
  the wash is the same distance darker than the deepest of them. Its hue and chroma are the ramp's
  at that lightness. A law holds every pairing to it: each wash stands at least 0.025 past each of
  those surfaces, darker in light mode and lighter in dark.

  |                                                                                                      | Before                                                | After                                                                                                  |
  | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
  | Dark washes, rest / hover / pressed                                                                  | L 0.205 / 0.245 / 0.285                               | L 0.315 / 0.33 / 0.345 in a quiet system, 0.36 / 0.375 / 0.39 in a stark one (harbor, press, terminal) |
  | Light washes in a tinted or stark system (flint, glassmorphic, pastel, pop, harbor, press, terminal) | L 0.97 / 0.955 / 0.94                                 | one ladder step deeper, so they stand clear of the tinted page                                         |
  | Light washes in any other system                                                                     | unchanged                                             | unchanged                                                                                              |
  | `border.field` in dark mode                                                                          | white at 42%                                          | white at 43.5%, so a field still clears 3:1 on the lighter pressed wash                                |
  | `border.focusSolid` in dark mode with petrol or verdigris                                            | the palette's step that cleared 3:1 on the old washes | a lighter step, the first that clears 3:1 on the new ones                                              |

  Text on a wash keeps its colour and still clears the contrast floors.

  **A new colour role, `neutral.subtle` (`--pm-neutral-subtle`), is the neutral wash**, derived by
  the same rule and held by the same law. The members that draw a neutral mark on a surface read it
  instead of `bg.subtle`: a neutral soft `Badge`, an `Avatar` with no tone and an avatar group's
  surplus chip, `Kbd`, inline `Code` (and inline code in `Markdown` and `RichTextContent`), the chips
  of `TagInput` and `MultiSelect`, `EmptyState`'s icon well and a neutral icon mark in `Timeline`, on
  the web, in SwiftUI and in Compose. In light mode `neutral.subtle` is `bg.subtle`'s colour in every
  pairing, so these members look the same. In dark mode they stand lighter than the card under them.
  `bg.subtle` itself does not move: it stays the rail, the wells, a track and the hover fill of a row
  or a ghost button. `PMColors` has a `neutralSubtle` field in Swift, Kotlin and Dart: code that
  builds a `PMColors` by hand passes it. `PMTheme(tokenDocument:)` reads a document from a server
  that has not upgraded, which has no `neutral.subtle`, with its `bg.subtle` as the neutral wash.

  **A guest pairing derived from the engine moves with it** when it upgrades, with no change to its
  file. **A palette that pins `border.focusSolid` may now be refused** by admission (`admitTheme`,
  the Vite plugin, `polymorph theme validate`): a mid-grey ring that cleared 3:1 on the old dark
  washes can miss it on the lighter ones. The report names the wash and the ratio. Pin a lighter
  ring for dark mode and a deeper one for light, or remove the pin.

  The native token sources (Swift, Kotlin, Dart) carry the new values. An app takes the release and
  regenerates nothing.

- d784a78: Text and tonal colours have moved. The contrast law now holds every pairing to WCAG 2.x AA as
  well as APCA, with no role allowed to fall between them, so the colours the platforms' own audits
  measure (axe, Apple's accessibility audit, Android's Accessibility Test Framework) pass them.

  - **Every text role clears 4.5:1** on every surface it is drawn on, in both modes, at both stops
    of a gradient and on a glass pane: primary, secondary and muted text (placeholders are muted
    text), links, each tone's text on its wash and on the page, and the label on every solid fill.
    `text.disabled` stays exempt, as WCAG exempts inactive components.
  - **A control's edge clears 3:1** where it is the only thing that shows the control:
    `border.field` (a field, a checkbox, a radio, a switch's track), `border.strong` (the same edge
    under the pointer, a slider's thumb) and each tone's border (an invalid field's edge).

  What moved most. Light mode moved most, because there WCAG's floor is the higher of the two.
  Dark-mode text already cleared 4.5:1 and keeps its steps; in dark mode the shared fills, the
  edges and the focus ring move.

  | Role                                                                        | Before                                                                       | After                                                                                                                                                       |
  | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | solid fills (`accent.bg`, `{tone}.solid`) and their hover and pressed steps | L 0.62 / 0.588 / 0.556; a white label at 3.4:1 and up                        | L 0.55 / 0.51 / 0.47; a white label at 4.5:1 and up on every hue. The fills are the same in dark mode, so dark-mode buttons and solid badges are darker too |
  | `text.secondary`                                                            | L 0.556; 3.8 to 4.7:1 on `bg.subtle`                                         | L 0.47; 5.9 to 6.3:1                                                                                                                                        |
  | `text.muted`                                                                | L 0.588 (0.62 in a soft system); 3.2 to 3.8:1 on `bg.subtle`                 | L 0.51; 5.0 to 5.3:1                                                                                                                                        |
  | `accent.text`, `{tone}.text`, `selection.text`                              | L 0.556; from 3.9:1 on the pressed wash                                      | L 0.47; from 5.6:1                                                                                                                                          |
  | `border.field`                                                              | 1.0 to 1.3:1 on `bg.subtle` in light, 1.3 to 2.0:1 in dark                   | the neutral ladder's step 9 in light (about 4.9:1 on white), white at 42% in dark (4.1:1)                                                                   |
  | `border.strong`                                                             | a hairline step, 1.2 to 2.0:1                                                | step 11 in light, the dark ladder's step 9 in dark                                                                                                          |
  | `{tone}.border`                                                             | a pale hairline step at the tone's hue, 1.2 to 2.9:1                         | step 9 of the tone's ramp, 4.8:1 and up                                                                                                                     |
  | `border.focusSolid`                                                         | one colour in both modes in most hued systems; mid-grey in an achromatic one | the solid in light mode and a lighter step in dark mode in every hued system; the ink fill (near-black, near-white) in an achromatic one                    |

  A soft contrast temperament no longer draws lighter secondary and muted text: no lighter step
  clears 4.5:1, so every temperament shares the text steps and a soft system stays soft in its
  hairlines and surfaces. Amber and yellow fills read as ochre at the new lightness.

  The law states the new floors (`TEXT_MIN_RATIO`, `NON_TEXT_MIN_RATIO`, `BOUNDARY_ROLES`) and holds
  three more groups of pairings members draw: each tone's text on every surface, body copy and links
  on each tone's wash, and the control edges above. A report names the floor a pairing missed:
  `accent.contrast on accent.bg reached 3.44:1, floor is 4.5:1.`

  **A guest pairing derived from the engine moves with it**: a palette in another repository gets
  the new colours when it upgrades, with no change to its file. **A palette that pins a colour is
  held to the new floors too.** A pinned `accent.bg` whose label cleared Lc 60 and not 4.5:1 is now
  refused by admission (`admitTheme`, the Vite plugin, `polymorph theme validate`): darken the pinned
  fill until white reaches 4.5:1 on it, and pin its hover and pressed steps darker still.

  The native token sources (Swift, Kotlin, Dart) carry the new values. An app takes the release and
  regenerates nothing.

## 1.0.19

### Patch Changes

- f51f471: The skills that `polymorph agents` writes, and that the plugin carries, cover more of the system.
  Three skills are new: `polymorph-runtime-screen` (a screen a model writes while the product runs),
  `polymorph-agent-bridge` (an agent on the page that reads and operates the members) and
  `polymorph-native` (a SwiftUI or Compose screen). `polymorph-screen` gains references for a screen
  written in code and its container, a conversation with a model, charts and formatted text.
  `polymorph-setup` holds the packages route step by step, and `polymorph-theme` covers the theme
  documents, pins, a partner palette and `theme emit`. The block in `AGENTS.md` lists each skill with
  the job it is for. Run `polymorph agents` again to take the new files.

  `polymorph component <Name>` prints, under `## Types`, the fields of each data type the member's
  props name, and the tool `get_component` answers them as `types`: a prop typed `PromptTrigger[]`
  can be written from that one reading. `polymorph check` over a directory with no file the red
  rules read ends by saying that no file was read. It used to end "No violations.".

  `polymorph update` compiles the theme sheets again when a vendored system or palette was edited,
  as the generated theme module says it does. It used to answer "nothing to update" while no file
  had changed upstream. `polymorph update --force` compiles the sheets from the shipped documents it
  puts back. It used to leave the sheet compiled from the edited copy.

- 92cccc2: The date and time fields and `ArtifactPane` take the words they said to a screen reader in English
  whatever the page's language. Each is optional; left out, every member says what it said before.

  - `DatePicker`'s and `DateRangePicker`'s `messages` take `empty`, what an unfilled segment says as
    its value, and `DateRangePicker`'s also take `start` and `end`, the names of its two halves.
    `TimeInput` takes `messages` (`TimeInputMessages`, exported, `{ empty }`), as `MonthInput` does.
    On React the defaults stay React Aria's words ("Empty", "Start Date", "End Date"), which React
    Aria says in the page's locale; in Vue, Svelte, Solid, Angular and the elements they are
    "Empty", "Start date" and "End date". A host that already passes `messages` to the pickers needs
    nothing more for the words it passes; add `empty`, `start` and `end` to its catalogue to say
    those in its language too.
  - `ArtifactPane` takes `streamingLabel`, what its spinner says while the artifact is being
    written, "{title}: still being written" by default, on every web renderer and on SwiftUI and
    Compose, which say the string catalogue's sentence when it is left out, as before.

  The SwiftUI and Compose contracts carry the new `messages` fields and `TimeInput`'s `messages`.
  The native date and time fields say no value while empty, so they do not draw `empty`, and the
  SwiftUI range field names each of its two dates with `start` or `end`. `ArtifactPane`'s purpose
  on the cards is "A side pane for one artifact a turn produced", and `DateRangePicker`'s "A date
  range _field_: two segmented dates and a calendar popup".

- d017458: `Command` takes `spoken`, the words its status region says while the commands load and once some
  are shown, as a function of `{ loading, count }` (its type is exported as `CommandSpoken`). Every
  web framework and `<poly-command>` said "Loading commands…" and "4 commands" in English whatever
  the page's language. Pass `spoken` to say both in the app's words and number grammar; left out,
  the words are the same as before, and with nothing shown the region still says `emptyMessage`.
  `<poly-command>` takes it as a property. Command has no SwiftUI or Compose rendering, so nothing
  changes there.

  `CodeBlock` takes `copiedLabel`, what a screen reader hears after a copy, as `CopyButton` does.
  Every web framework and `<poly-code-block>` said "Copied" in English. Left out, it is "Copied" as
  before. The SwiftUI and Compose CodeBlocks take it too, and announce the string catalogue's
  "Copied" when it is left out, as before. In Kotlin, `PMCodeBlock` and `PMCodeBlockProps` take
  `copiedLabel` second, after `children`, so a call that passed `copyable`, `copyLabel` or `label`
  by position names them.

  The screen skill's reference names `spoken` and `copiedLabel` among the words a member takes; run
  `polymorph agents` again to take it.

- de9bd89: **A system's `defaultMode` now decides the mode of a reader who has not chosen one.** A guest
  system whose document says `"defaultMode": "light"` or `"dark"` opens a first visit in that mode,
  where it followed the device before. To keep following the device, write
  `"defaultMode": "system"` in the system document. A reader's own choice (`setMode`, a
  `ModeSwitch`) is stored and wins, as before.

  - Every house system that said `light` now says `system`, so it follows the device on a first
    visit, as it did. `terminal` says `dark`, and a first visit to a page wearing it opens dark.
  - `hydrateTheme(fallbackSystem, installed)` applies the worn system's default when no mode is
    stored, and no longer stores a mode on the first hydration. `InstalledCatalogue` takes an
    optional `modes`, each system's `defaultMode`; without it every system follows the device. A
    reader for whom an earlier release stored `system` on the first hydration keeps following the
    device. `setSystem` moves an unchosen mode to the new system's default. `getModePreference`,
    `readMode`, `useMode` and `ModeSwitch` show the default as the current preference.
  - `prepaintScript({ modes, system })` in `@polymorph/engine/runtime` builds the pre-paint script
    for a page that knows its systems' default modes, so a system that opens dark does not paint
    light first. `PREPAINT_SCRIPT` stays the script that follows the device. The Vite plugin
    (`@polymorph/engine/vite`) inlines the built script, and `virtual:polymorph/theme`'s `catalogue`
    carries `modes`.
  - `polymorph add theme:<system>` and `polymorph update` build the script from the installed
    systems' documents, patch it into `index.html`, and write it as `themes/prepaint.ts`, which a
    Next.js root layout imports in place of `PREPAINT_SCRIPT`. The theme module's catalogue carries
    `modes`. Run `polymorph update` to take both.
  - `prepaint.js` for a page with no build, and the page `polymorph init --framework elements`
    writes, carry the house systems' default modes.
  - On iOS and Android, `theme.preferredColorScheme` and `theme.preferredDark` read the same field,
    so they are `nil` and null for every house pairing but `terminal_petrol`. An app that passes the
    preferred mode for one of them follows the device where it was held light.

- 2ddbed9: A page names a member for its agent policy with a key that stays the same in every language and
  on every mount. The page writes `data-agent-key` on an element around the member, or on a
  `poly-*` element itself, and the policy reads `keys`: the key of that element and of each element
  around it, the nearest first. `policy.hide`, `policy.deny`, `confirm`'s request and the change
  event's detail carry `keys`; no snapshot, query, step result or tool output does. No member takes
  a new prop, so every renderer reads keys alike. `AGENT_KEY_ATTRIBUTE` from
  `@polymorph/engine/agent` names the attribute.

  `registerWebMCPOnCall({ bridge })` runs the WebMCP tools on a bridge the page already has, such as
  its assistant's, or on the one a function returns when the first tool call arrives, so the page
  can load that bridge on its first use. Unregistering removes the tools and leaves that bridge as it
  is. `registerWebMCPOnCall(load, options)` creates and disposes of its own bridge as before.

  `@polymorph/engine/webmcp` exports `AGENT_TOOL_DEFINITIONS`, the three tools' names, titles,
  descriptions, input schemas and hints, so a page's assistant can send its model the tools before
  it loads the bridge.

  The `polymorph-agent-bridge` skill uses all three: a policy that names a member by its key, one
  bridge shared by the assistant and WebMCP with no stand-in module, and the definitions sent before
  the bridge loads.

- d67d9c6: Four additions to run-time screens, a screen a model writes and a host draws while it runs.

  - **`checkAnswer(text, options)`** (`@polymorph/screen/check`, and bound to the elements in
    `@polymorph/elements-ui/screen` and `loadScreen()`) checks a model's whole answer as text. An
    answer that ended before its document did, most often at the model's output limit, is a fault
    at `$` whose words ask for the whole document again. Calling `parsePartial` and then
    `checkScreen` passed such an answer when what had arrived was lawful as far as it went, so a
    host that checked that way should call `checkAnswer` once the answer has ended. `checkScreen`
    is unchanged for a host that holds a parsed document. `<poly-screen>`'s `check()` gives
    `checkAnswer`'s faults for its `text` once `streaming` is off.
  - **`parsePartial` returns the model's prose**: `prose`, the text outside the block that holds the
    document, found by the same reading, and `fence`, `open` or `closed`. A host that copied a
    helper to take the prose can use the field. A last line that begins with code (`` `name` is … ``)
    no longer holds back a document written with no fence.
  - **`addresses: 'refused'`** refuses every address and keeps the members that do without one. The
    card (`runtimeCard`), the checks (`checkScreen`, `checkAnswer`) and the walk (`createScreen`)
    take it as an option, `ScreenView` as its `addresses` prop and `<poly-screen>` as its
    `addresses` attribute or property. The card lists no prop that takes an address, the check
    reports each one a document writes or binds, and the renderers pass none. A member that cannot
    be drawn without an address (`Link`, `Image`, `AudioPlayer`, `Lightbox`, `SectionNav`,
    `Citation`, `SourceList`) and `Markdown`, which draws the links its text writes, are left out.
    The default, `allowed`, is unchanged.
  - **`polymorph card --runtime`** prints the run-time card for `--framework` (`react` or
    `elements`), `--members` and `--addresses`, the text `runtimeCard` returns, and its length in
    characters on stderr. The MCP tool `get_system_card` gives it with `runtime: true`.

- 9a7d54b: `polymorph emit` and the MCP tool `emit_screen` write a native screen into a native repository. A
  directory with no `package.json` or `polymorph.json` that holds a `Package.swift`, a `.xcodeproj`
  or `.xcworkspace` bundle, or `settings.gradle(.kts)` or `build.gradle(.kts)` is a project for that
  platform's screens: an iOS project takes a `.swift` emit and an Android project a `.kt` one. A web
  screen, the other platform's screen, an install, a theme and a fix are refused there, each with a
  sentence that says where it belongs. Such a repository used to refuse every write, so a native app
  could emit its screens only from a checkout with `pnpm emit`. The `polymorph-native` skill now
  gives the emit command first, and keeps writing a view by hand for what a spec cannot say.

  `polymorph theme propose` and `propose_theme` read `<axis>=<value>`, such as `geometry=crisp`, and
  set the axis to that value, from the axes and values `polymorph axes` lists. It combines with
  ordinary words, and the later of two that name one axis wins. An axis or a value the catalogue
  does not have moves nothing and is reported with the lawful ones. A word of degree (slightly,
  somewhat, bit, little, very, much, less) is reported as not read instead of being skipped without
  a trace: "slightly rounded" still sets the roundest geometry, and the answer now says that
  "slightly" moved nothing. The answer gains `unread`, each word in `unmapped` that the table read
  and could not apply with why; `unmapped` now holds those words too.

  `polymorph theme hue <colour>` prints a colour written as a palette writes one (`#rrggbb`, or
  `rgb(r g b / a)`) in OKLCH, and the `accentHue` a palette takes from it in whole degrees; `--json`
  prints `{ color, l, c, h, accentHue }`. A grey has no hue, and the answer says so. The engine
  exports the reading it uses, `oklchOf`, from `@polymorph/engine` and `@polymorph/theme`.

- 6ed8546: `FONT_ROLES` lists a fourth role, `heading`, and `FontRole` includes it. Code that reads a slot
  for every role, such as `FONT_ROLES.map((role) => system.fonts[role].family)`, no longer
  type-checks, because `fonts.heading` is optional: read the slot with `fontSlot(fonts, role)`,
  which gives the body slot for a heading the system leaves out. A `Record<FontRole, …>` of your
  own needs a `heading` entry.

  A system file may state `fonts.heading`, which takes what the other slots take
  (`{ family, fallback?, style? }`). It is the face of the heading steps, `text.lg` to `text.3xl`:
  every Heading level, the page, dialog and drawer titles, EmptyState's title and Stat's value.
  `HEADING_TEXT_STEPS` lists those steps. `text.xs` to `text.md` stay in the body slot and the
  display steps in the display slot. A system without it draws its headings in the body slot, so
  every system file written before resolves to the same type, and no house system states one.
  `fonts.heading` with an unknown field is refused, and so is a slot the schema does not name.

  - The stylesheet declares `--pm-font-heading` in every pairing, written as
    `var(--pm-font-body)` when the heading stack is the body stack, and the four heading steps'
    `--pm-text-<step>-family` reference it. Each pairing's sheet grows by about 50 bytes, the
    no-build theme sheets of the elements included.
  - Heading's level 4, ArtifactPane's title and RichTextInput's level 3 heading draw at `text.md`
    in `text.xl`'s weight and now also its family, so every heading level is in one face. Hero's
    lede and Avatar's `lg` initials are at `text.lg` and are not headings: they take `text.md`'s
    family, the body slot. In a system without a heading slot nothing is drawn differently.
  - `typePersonality` gives a heading slot that names no `fallback` the class it gives body and
    display: serif under `editorial`, sans under the others.
  - A heading weight (`overrides.type.titleWeight`) is drawn in the heading family, so
    `pnpm registry` checks it against that family once a system states one.
  - `admitTheme` lists the heading role with the family that draws it, the body family when the
    system has no heading slot, and `polymorph theme validate` prints it. The registry's system
    entries do the same, and `propose_theme` carries a heading face of its own into its proposal.
  - The token document has `fonts.heading`, the body slot's values in a system that states none,
    and the heading steps' `family` names `font.heading`. On iOS `PMFonts.heading` is new, and
    `PMFonts(body:display:mono:)` without it takes the body slot. `PMTheme(tokenDocument:)` reads a
    document written before this release, which has no `fonts.heading`, with the body slot as its
    heading slot. In Kotlin `PMFonts.heading` defaults to `body`, and a step's `slot` is
    `"heading"` for the heading steps. In Dart `PMFonts` takes a required `heading`, so a Dart
    program that builds its own `PMFonts` passes one.
  - A native app that bundles font files bundles `theme.fonts.heading.family` too when it differs
    from the body family. The SwiftUI and Compose Heading at level 4, ArtifactPane's title, Hero's
    lede and Avatar's `lg` initials follow the web.

- 3ce4bef: `Stat` takes `deltaLabel`, the sentence a screen reader hears for its delta, as a function of the
  delta's `value`, its `direction` and its resolved `positive` (its type is exported as
  `StatDeltaLabel`). Every web framework and `<poly-stat>`
  said "up 12% — positive" in English whatever the page's language. Pass `deltaLabel` to say it in
  the app's words and word order; left out, the sentence is the same as before. A
  Dashboard's `stats` entries pass it through in every framework, and `<poly-stat>` takes it as a
  property. The SwiftUI and Compose Stats take it too, as a closure of `PMStatDeltaFacts`, and say
  the string catalogue's sentence when it is left out, as before. Stat's states fixture gains the
  spark entries its spec lists (a spark trending down beside a down-positive delta, a spark with the
  trend chip, a spark alone), and its native fixtures gain the up-negative delta. The screen skill's
  reference names `deltaLabel` among the words a member takes; run `polymorph agents` again to take
  it.
- c808441: `Stat` takes `loading`, for a number that has not arrived. The label row stays as it is, and the
  value and each part the stat is passed that states the number (the trend chip, the spark, the
  delta or the description, the footer) draw a Skeleton of that part's size, so the card keeps its
  height when the number arrives. `value` stays required: pass `''` on the first load, or the last
  value on a reload, and it is not drawn. Pass the parts the loaded card will have, so their
  placeholders hold its height; a part that is not passed draws nothing. While loading, the stat's
  root carries `aria-busy="true"` and `data-loading`, the value's Skeleton is named by the new
  `loadingLabel` ("Loading" by default), and no value, delta, sentiment, chip label or sparkline
  name is drawn or read. `<poly-stat>` takes the `loading` and `loading-label` attributes, a
  Dashboard's `stats` entries pass both through in every framework, and the SwiftUI and Compose
  Stats draw the same state from `loading` and `loadingLabel`. The screen skill's reference says
  what a dashboard passes while its numbers load; run `polymorph agents` again to take it.
- 862fd43: `TagInput` takes `countLabel`, the count sentence in the field's description, as a
  `TagInputCountLabel`: a function of the number of tags (`count`), `max`, and `atMax`, which the
  member resolves. Every web framework and `<poly-tag-input>` said "2 added" and "Maximum of 3
  added" in English whatever the page's language. Pass `countLabel` to say the count in the app's
  words, plural and word order; left out, the sentence is the same as before. `<poly-tag-input>`
  takes it as a property. The SwiftUI and Compose TagInputs take it too, as a closure of
  `PMTagInputCountFacts`, and say the string catalogue's sentence when it is left out, as before.

  `TagInput` also takes `removedLabel`, a `TagInputRemovedLabel`: `(tag, count) => string`, the
  sentence its live region announces when a tag is removed, given the tag and how many tags remain.
  It said "billing removed, 2 remain" in English on every web framework. Left out, the sentence is
  the same as before. `<poly-tag-input>` takes it as a property, and the SwiftUI and Compose
  TagInputs take it as a closure and announce the string catalogue's sentence when it is left out.

  TagInput's purpose on the cards is now "Free-text tags". The screen skill's reference names
  `countLabel` among the words a member takes; run `polymorph agents` again to take it.

## 1.0.18

### Patch Changes

- 5a4e457: **`polymorph agents` writes the files a coding agent reads in a project, and `init` writes the
  same ones.** A marked block in `AGENTS.md` (created when absent, and the rest of an existing file
  kept), a `CLAUDE.md` that includes it, the polymorph skills in the Agent Skills format
  (`polymorph-screen`, `polymorph-rules`, `polymorph-setup`, `polymorph-theme`) in
  `.claude/skills/` and `.agents/skills/`, the MCP server's entry for Claude Code (`.mcp.json`,
  merged with the servers already there), Cursor (`.cursor/mcp.json`) and Codex
  (`.codex/config.toml`, which Codex reads in a trusted project; the output prints the
  `codex mcp add` command for every other project), and the system card. `--harness` takes
  `claude`, `codex`, `cursor`, `generic` or `all`; with none it writes for the three most projects use,
  or the ones it wrote before.

  `polymorph/agents.json` records what it wrote. Run it again after an upgrade: a file nobody edited
  is brought up to the new release, an edited one is kept and named, `--force` replaces it, and
  `--dry-run` writes nothing. `--remove <harness>` stops writing for a harness and removes the files
  only it reads. A file with CRLF line endings compares as the text it holds, and an older release
  refuses to write over files a newer one wrote. The texts say the project's lint runs the red
  rules only when its ESLint config loads them, and give `check src` either way. Every command the texts name is the tools' own, at the release that
  wrote them: `npx -y @metamorph-labs/polymorph@^<version> <verb>` from the published tools, the
  checkout's bin from a checkout.

  An app `init` writes now holds the skills, the Cursor and Codex entries and the record too, and
  its `AGENTS.md` is the short block, which names the app's own package manager's lint command. An
  app written by an earlier `init` keeps its `AGENTS.md` text above the new block; its card and
  `.mcp.json` were not written by `agents`, so `polymorph agents --force` once replaces them.

  For a caller of the functions: `InitPrograms` takes an optional `polymorph`, the CLI as the
  texts name it, and `planInit` an optional `manager`. `FrameworkApp` no longer has `agents`.

- 2186c5c: **The CLI and the MCP server as one package, with no checkout: `@metamorph-labs/polymorph`.** It
  carries both, the registry of its release and every file an install copies, so
  `npx -y @metamorph-labs/polymorph@<range> <verb>` runs `init`, `add`, `diff`, `update`, `theme`
  and `check` in any repository, and `polymorph mcp` (or the `polymorph-mcp` bin) starts the MCP
  server there. `render_screen` draws in the page the package ships and builds nothing. Playwright is
  an optional dependency, and the tool names the command that downloads its browser when it is
  missing. Run it by this scoped name: the unscoped `polymorph` on npm is another package.
