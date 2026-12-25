# @polymorph/rules

## 1.0.31

### Patch Changes

- Updated dependencies [305f2d5]
  - @polymorph/engine@1.0.31

## 1.0.30

### Patch Changes

- @polymorph/engine@1.0.30

## 1.0.29

### Patch Changes

- Updated dependencies [3ef6f30]
  - @polymorph/engine@1.0.29

## 1.0.28

### Patch Changes

- 5a5b4cd: A product's own system and palette come first, before the first screen:

  - `polymorph init <dir> --brief "<words>"` writes a system and a palette of the product's own,
    proposed from the brief, to `src/theme/<name>.system.json` and `.palette.json`, names them in
    `vite.config.ts`, and adds the font packages the system names to the app's dependencies.
    `--name` names the pair, after the app's directory when it is left out; `--system` names the
    house system the proposal starts from.
    On a terminal, `init` with neither `--brief` nor `--system` asks for the brief, and an empty
    answer keeps the house system. Without a terminal it wears `plain` as before and prints how to
    write the product's own pair. A page with no build (`--framework elements`) takes no `--brief`.
  - The skills, the `AGENTS.md` block `polymorph agents` writes, the MCP server's instructions and
    the system card's opening make the brand step the first one: write the system and palette from
    the brief with `theme propose "<brief>" --name <product> --save` (`propose_theme`), because a
    house pairing makes every product look the same.

  In development, the theme runtime warns once in the console for each font family the system a
  page wears names and the page has not loaded, with the package to install and, for a page with no
  build, the stylesheet to link. The Vite plugin's theme module, the module `polymorph emit` vendors
  and the no-build files run it (`watchFonts`, `checkFonts` in `@polymorph/engine/runtime`); a
  production build leaves it out.

  The packages describe Polymorph as a UI library, and carry the `ui-library` keyword.

- Updated dependencies [5a5b4cd]
- Updated dependencies [5a5b4cd]
- Updated dependencies [11eeb96]
  - @polymorph/engine@1.0.28

## 1.0.27

### Patch Changes

- Updated dependencies [950fc35]
- Updated dependencies [b9251ad]
- Updated dependencies [a319300]
  - @polymorph/engine@1.0.27

## 1.0.26

### Patch Changes

- bb6dfc9: Each package's README says that the rules keep code to the decisions the product's theme holds, and
  names the declared way to make a one-off: the exception ladder, from a variant to a `<Bespoke>` zone.
- 9ef4704: Each package's manifest names its type declarations in a top-level `types` field as well as in
  `exports`, so a registry's page and a tool that reads only that field report the types the package
  ships.
- Updated dependencies [9ef4704]
  - @polymorph/engine@1.0.26

## 1.0.25

### Patch Changes

- 3832ed8: Every state a member draws reads in a contrast theme (forced colours). A highlighted option, a
  selected item, a checked box, a switch that is on, a pressed toggle, the chosen segment, the
  active tab, a progress or meter fill and a slider's range are drawn with the system's
  `Highlight` colours, and the current page, today and a table's selected row are framed in
  `Highlight`. Before, the browser drew each of them like the part at rest. Lines and dots drawn
  as a background (SplitPane's seam, DataTable's and AppShell's resize handles, Timeline's marks,
  EventCalendar's present time, the streaming caret) are drawn too. A focused resize handle or
  divider, and the focused segment of a date or time field, show their focus. A chart's legend
  swatch and tooltip key keep their series colour, as the chart's marks do.

  The convention is `conventions/forced.module.css`. `@polymorph/rules/stylelint` adds the
  vocabulary rule `polymorph/forced-colors-states`, which reports a state rule that changes only
  colour, background or shadow and has no forced-colours answer. `polymorph/token-values-only` now
  reports a system colour (`Highlight`, `CanvasText`) outside `@media (forced-colors: active)` and
  accepts it inside, so a vendored recipe that wrote a system colour elsewhere is reported.

- 3302ae7: A member's hover style shows only on a device whose pointer hovers. Every `:hover` rule in the
  recipes sits inside `@media (hover: hover)`, in its place, so on a phone or tablet a tapped
  Button, Switch, row or link no longer keeps its hover fill after the finger lifts. A press
  (`:active`) and a pressed state are unchanged and still show on touch. A mouse or trackpad sees
  no difference.

  `@polymorph/rules/stylelint` adds the vocabulary rule `polymorph/guarded-hover`, which reports a
  `:hover` selector outside the guard; its fix moves the rule into the guard where it stands.

- 0d7f4a2: Each package's page on npmjs.com now opens with the name it is published under, the
  `npm install` line with the `@polymorph/` alias the docs' imports use, a short example, the
  framework version it needs, and links to https://polymorph.dev and `docs/consuming.md`. What is
  about building and testing the package in the repository follows, under a heading that says so.
  Every package names https://polymorph.dev as its homepage. `@polymorph/react-ui`'s description
  says it ships compiled JavaScript, and `@polymorph/elements-ui`'s README says jsDelivr and unpkg
  serve its no-build files at each release. Nothing in the packages' code changed.
- 4b27431: Every answer a red rule gives names a member, a prop and a value the vocabulary has, on the
  lowest rung that solves the need, and a law holds each one to the registry in every framework's
  spelling. Several reports answer differently:

  - A class or a style on `Stack`, `Inline` or `Grid` is answered with the member's own props at
    rung 1 (`<Stack p={5} align="center">`), not with its `patch` at rung 3. `Card` keeps its
    `patch` for its inset and radius.
  - A class or a style on another member names the props that set its look
    (`<Text size="…" tone="…" lines={…}>`, `<Heading level={…} size="…">`), or says that its own
    props do, where it used to name `variant` and `tone` on members that take neither.
  - `text-align` has no member prop: `<Stack align="center">` moves the block, and aligned lines go
    in a zone. A margin is the parent's gap, an `auto` margin the parent's `align="center"`, and a
    margin of 0 can go. A grid track is `Grid`'s `columns` where the tracks are equal and a zone
    where they are not; an offset is a zone; `line-height` and `letter-spacing` are the type step's.
  - A cut line is `<Text lines={…}>`, a scroll `<ScrollArea label="…">`, `flex: 1`
    `<Inline justify="between">`, a sticky box the member that stays in view, a readable width a
    page archetype or `<AppShell contentLayout="page">`, and a font weight `<strong>` inside `Text`.
    Each used to go to a zone or to a type size.
  - `align-items: baseline` is `<Inline align="baseline">`, and a grid's `align-items` is `Grid`'s
    `align`.
  - A length in a media or container query also names `<FilterBar fold="narrow">`.
  - In an Angular template a table part is written on its element, `<tr pmTableRow
[interactive]="true">`, and the `<option>` and `<textarea>` answers are in template syntax in
    Vue and Angular. Angular's `Textarea` `(change)` carries the value alone.
  - A `--pm-space-*` declared in application CSS is answered with one layout's own props (rung 1)
    before a density scope, and a control height with a control's `size`.

  The rules skill says the same for a margin and a card's inset.

- 7d48e9f: `validate`, `fix` and `fix_file` check code against the registry beside the red rules. A member the
  vocabulary does not have, a prop a member does not take, a literal value its type does not hold, a
  variant × tone cell the grid lacks and a required prop left out come back as violations of
  `registry/member`, `registry/prop`, `registry/value` and `registry/required`, each with its law,
  its rungs and the nearest lawful answer in the message and in `alternatives`
  (`` `Stack` has no prop `padding` — did you mean `p`? ``). They make `ok` false, and `fix` leaves
  them for the author. React and Solid TSX, Vue and Svelte components and Angular templates are read.
  A component the application owns or imports from another library, a spread, `aria-*`, `data-*`,
  `patch`, a computed value and an icon name a brand's declaration could add are left alone.
  `@polymorph/spec` exports the check as `checkCode`, and `@polymorph/rules/verify` exports
  `readElements`, which reads the members a file writes in any of those frameworks.
- Updated dependencies [bfca0ca]
- Updated dependencies [f902a71]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [c5145ef]
- Updated dependencies [a8950ae]
- Updated dependencies [66f18ac]
- Updated dependencies [7b2edff]
- Updated dependencies [77ef67c]
- Updated dependencies [c5145ef]
- Updated dependencies [2694e60]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [0d7f4a2]
- Updated dependencies [ef51ccb]
- Updated dependencies [2a81c1a]
- Updated dependencies [3c83bb4]
- Updated dependencies [2e1f556]
- Updated dependencies [c5145ef]
- Updated dependencies [dcbb3ae]
- Updated dependencies [c5145ef]
- Updated dependencies [4e00601]
  - @polymorph/engine@1.0.25

## 1.0.24

### Patch Changes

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
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [947fdf5]
  - @polymorph/engine@1.0.24

## 1.0.23

### Patch Changes

- cc20dc6: `polymorph/no-external-motion` reads an animated height as a height change, and its rung-1 answer
  names `AutoHeight` beside `Collapsible` and `Accordion`.
- 4d44413: Adds `polymorph/bespoke-motion-tokens`, in `stageTwoRules` and so in `allRules`, as a warning. Inside a
  `<Bespoke>` zone, and inside a `<ThirdParty>` boundary that hosts its library, a duration in
  `transition`, `transition-duration`, `animation` or `animation-duration` is a
  `var(--pm-motion-duration-*)`, and an easing in `transition`, `transition-timing-function`,
  `animation` or `animation-timing-function` is a `var(--pm-motion-easing-*)`. A literal one is
  reported with the token to read: the duration class nearest by value, or the easing's role
  (`enter`, `exit` or `standard`). The rule reads `style` in TSX, Vue templates, Svelte markup, Solid
  and Angular templates. It has no fix and no rung, and a warning does not fail a lint run, so an app
  that upgrades keeps building. A zone that animates with literal values sees the reports.
- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
- Updated dependencies [d37bbe7]
  - @polymorph/engine@1.0.23

## 1.0.22

### Patch Changes

- 3d48182: `@polymorph/rules/moved` reads the moved list of an app that moves to polymorph a screen at a
  time: `moved` in the `polymorph.json` at the project's root, the moved files as paths or globs
  from the root. `movedFiles(dir)` returns the list, or `null` when there is none; `movedGlobs(dir)`
  the globs that match the moved files; and `notMoved(dir)` the `ignores` that keep an ESLint block
  to them, empty when there is no list. The lint fragments the tools write import it, so a fragment
  written by this release needs `@polymorph/rules` at this release or later.
- Updated dependencies [539a6e9]
- Updated dependencies [c3eeb2b]
- Updated dependencies [803d304]
  - @polymorph/engine@1.0.22

## 1.0.21

### Patch Changes

- Updated dependencies [45dcd2d]
- Updated dependencies [95cfc9a]
- Updated dependencies [45dcd2d]
- Updated dependencies [c1c0b14]
- Updated dependencies [5979afe]
- Updated dependencies [f32f180]
- Updated dependencies [1083124]
- Updated dependencies [d0eeeba]
  - @polymorph/engine@1.0.21

## 1.0.20

### Patch Changes

- 9fb9eb1: The SwiftUI and Compose members take their props in a meaningful order. This changes the native
  API: every Swift call that passes more than one prop to a member writes its labels in the new
  order, and the compiler names each argument that must move ("argument 'gap' must precede
  argument 'children'").

  **Props in the spec's order.** A generated initialiser, constructor or composable takes a
  member's props in the contract order: a page archetype's `loadStatus` and `onRetry`, then the
  props the web's type requires, then the optional ones, each in the order the member's spec names
  them, and `children` last. It was the props' names in alphabetical order.

  ```swift
  // Before
  PMButton(props: .init(label: "Save", onClick: save, size: .sm, appearance: .outlineNeutral))
  PMStack(props: .init(children: AnyView(rows), gap: .s4))
  // After
  PMButton(props: .init(label: "Save", appearance: .outlineNeutral, size: .sm, onClick: save))
  PMStack(props: .init(gap: .s4, children: AnyView(rows)))
  ```

  Kotlin calls name their arguments and need no change; a call that passed props by position binds
  them in the new order. The registry publishes each member's `specOrder`, the props its spec names
  in the order it names them, and `@polymorph/rules/spec-api` exports `specPropOrder`, which reads
  it from a spec's text.

  **A controlled value is the app's own state.** No native type has two levels of optionality any
  more, and no value is wrapped: Swift's `T??` and Kotlin's `PMSome` are gone. A member whose
  `value` may be empty (Select, Combobox, Tree, TreeSelect, Calendar, DatePicker, DateRangePicker,
  TimeInput, MonthInput, NumberInput, DurationInput, Rating) has two initialisers, or two
  composables: without `value` the member holds its own from `defaultValue`, and with `value: T?`
  the app holds it and `nil` or `null` is no value. `defaultValue`, and Diff's `before` and `after`,
  are one optional `T?`. Slider, Accordion and ChoiceCard take their value as their mode's own type,
  and the call no longer writes the mode: `range`, `type` and `mode` are set by the initialiser
  the value's type picks.

  ```swift
  // Before
  PMSelect(props: .init(onChange: { store.currency = $0 }, options: currencies, value: .some(store.currency)))
  PMSlider(props: .init(onChange: { if case .single(let v) = $0 { store.price = v } }, value: .single(store.price)))
  PMChoiceCard(props: .init(label: "Add-ons", mode: .multiple, options: addOns, value: .multiple(store.addOns)))
  // After
  PMSelect(props: .init(options: currencies, value: store.currency, onChange: { store.currency = $0 }))
  PMSlider(props: .init(value: store.price, onChange: { store.price = $0 }))
  PMChoiceCard(props: .init(options: addOns, label: "Add-ons", value: store.addOns))
  ```

  ```kotlin
  // Before
  PMSelect(options = currencies, value = PMSome(state.currency), onChange = { store.setCurrency(it) })
  PMSlider(value = PMSliderValue.Single(state.price), onChange = { (it as? PMSliderValue.Single)?.let { v -> store.setPrice(v.value) } })
  // After
  PMSelect(options = currencies, value = state.currency, onChange = { store.setCurrency(it) })
  PMSlider(value = state.price, onChange = { store.setPrice(it) })
  ```

  A ChoiceCard in `multiple` mode, or an Accordion of `type` `multiple`, that starts with nothing
  chosen passes `defaultValue: []`; a range Slider passes its pair as `value` or `defaultValue`. A
  member's own rendering reads a held value with `props.value.or(own)` (`PMHeld`). A screen spec
  that typed an input `ChoiceValue` types it `string` or `string[]`, as its mode takes.

  **SwiftUI reads like SwiftUI.** Every member and part with a view has initialisers generated from
  its contract (`Generated/Members.swift`) that take its props as arguments: words first and
  unlabelled, each content slot a view builder, and `children` the trailing one. Text, Alert,
  Banner and Collapsible also take their words as a string. The `props:` initialiser stays, and the
  screen emitter writes it. In Compose, a member's words now lead its composable, and the same
  members have a composable that takes their words as `text`. This is additive in use, though the
  Compose parameter order changes with the rest.

  ```swift
  // Before
  PMStack(props: .init(children: AnyView(Group {
    PMHeading(props: .init(children: "Inbox", level: .level2))
    PMText(props: .init(children: AnyView(Text(verbatim: summary)), tone: .secondary))
  }), gap: .s4))
  // After
  PMStack(gap: .s4) {
    PMHeading("Inbox", level: .level2)
    PMText(summary, tone: .secondary)
  }
  ```

  ```kotlin
  // Before
  PMText(tone = PMTextTone.Secondary) { Text(summary) }
  // After
  PMText(summary, tone = PMTextTone.Secondary)
  ```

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

- Updated dependencies [534dcbf]
- Updated dependencies [2b3d4f4]
- Updated dependencies [0f14224]
- Updated dependencies [3fb034f]
- Updated dependencies [80cecda]
- Updated dependencies [25390f0]
- Updated dependencies [d6d223e]
- Updated dependencies [7cfba95]
- Updated dependencies [be42291]
- Updated dependencies [d8fbdb5]
- Updated dependencies [2a63c41]
- Updated dependencies [914864d]
- Updated dependencies [18b7907]
- Updated dependencies [b5ef618]
- Updated dependencies [019a84e]
- Updated dependencies [a13c382]
- Updated dependencies [2a5139a]
- Updated dependencies [73c129a]
- Updated dependencies [accb494]
- Updated dependencies [b2a0e3c]
- Updated dependencies [ffb1d31]
- Updated dependencies [287f7de]
- Updated dependencies [41ba7b5]
- Updated dependencies [1647dae]
- Updated dependencies [35c0818]
- Updated dependencies [c98d15e]
- Updated dependencies [fba7856]
- Updated dependencies [fb2cea4]
- Updated dependencies [5e97eb7]
- Updated dependencies [31e6f21]
- Updated dependencies [22f3c91]
- Updated dependencies [3abe699]
- Updated dependencies [d5b648e]
- Updated dependencies [a3450fc]
- Updated dependencies [a5790f7]
- Updated dependencies [c87f593]
- Updated dependencies [414f1f0]
- Updated dependencies [c8ed0d9]
- Updated dependencies [851879a]
- Updated dependencies [ba05429]
- Updated dependencies [6203ad6]
- Updated dependencies [da3ba20]
- Updated dependencies [56a5dce]
- Updated dependencies [2f4b2bb]
- Updated dependencies [eeedc3d]
- Updated dependencies [d0def88]
- Updated dependencies [c339eed]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/engine@1.0.20

## 1.0.19

### Patch Changes

- Updated dependencies [27d84a9]
- Updated dependencies [de9bd89]
- Updated dependencies [2ddbed9]
- Updated dependencies [dc9a804]
- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
- Updated dependencies [a61a8a5]
- Updated dependencies [57dc0a9]
- Updated dependencies [9ae43eb]
  - @polymorph/engine@1.0.19

## 1.0.18

### Patch Changes

- ddbd1d4: **Three usage rules for Button, and a destructive Button never takes focus first.**

  - `@polymorph/rules` gains three red rules, in `stageTwoRules` and so in `allRules`, which
    `polymorph add` applies. An app that upgrades may see new reports from them:
    - `polymorph/one-main-button`: a second main Button (`solid`/`accent`, the defaults) in one
      Dialog, Drawer, Popover, Card or `Dashboard.Panel`.
    - `polymorph/danger-last`: within one group of Buttons placed together, a danger Button
      before another Button.
    - `polymorph/trailing-icon`: a `trailingIcon` that is not a direction or a disclosure. The fix
      moves the role to `icon` when the Button has none.

    The groups report them as warnings, so a build that passed still passes. Spread the new
    `usageRulesAsErrors` after the groups to make them errors. The rules read TSX, Vue, Svelte,
    Solid and Angular. `@polymorph/rules/usage` holds what they count.

  - A warning stays a warning past ESLint. `verify`'s `Diagnostic` gains an optional `severity`
    (`error` or `warning`), which `verify` always writes from the linter's result, with
    `isWarning`, `errorsOf` and `warningsOf` beside it. `polymorph check` marks a warning, counts it
    apart and exits 1 on errors only. The MCP server's `validate`, `fix` and `fix_file` return
    warnings in `warnings`, apart from `violations`, and `ok` reads the violations alone.
    `emitCheckedScreen` returns `warnings` beside `violations`, and `emit_screen`, `pnpm emit` and
    the screen scripts write a screen whose code has only warnings. Every existing rule is an
    error, so nothing else changes.
  - `danger-last` reads the Buttons one element holds side by side, up to a `Separator`, as one
    group. A destructive action in a group of its own, apart from the group that holds the main
    Button, may come first.
  - `design/icons.json` marks the roles a trailing icon may take `trailing`: `collapse`, `down`,
    `expand`, `forward`, `next` and `open-external`. The registry publishes it as `icons.trailing`.
  - The validation of a screen spec (`@polymorph/spec/validate`, and `checkScreen` in
    `@polymorph/screen`) reports the same three as faults.
  - `@polymorph/engine`: `modalFocusTarget` never puts focus on a destructive Button when a
    Dialog or a Drawer opens, in any framework. A footer whose rightmost action is destructive
    starts on its leftmost safe action. A footer whose every action is destructive starts in the
    body, else on close. A Dialog with a `tone="danger"` primary used to start on it.
  - `@polymorph/recipes`: a disabled control fades its glyph with its label where it did not:
    Accordion's chevron at rest, a checked and disabled entry's check in Menu, ContextMenu,
    Menubar, SplitButton, Select, Combobox and MultiSelect, a disabled submenu row's chevron, and
    the text of ImageEditor's and FileUpload's drop zones. A danger row's icon in Menu,
    ContextMenu, Menubar and SplitButton takes the row's danger colour, as its spec says.

- Updated dependencies [b40ece2]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [ee95409]
- Updated dependencies [4571e3b]
- Updated dependencies [53294c6]
- Updated dependencies [203668b]
- Updated dependencies [41606c8]
- Updated dependencies [ddbd1d4]
  - @polymorph/engine@1.0.18

## 1.0.17

### Patch Changes

- b33e18c: Each package's registry listing has `keywords`, which it had none of, and a description that
  names the Polymorph design system. A vocabulary's description says it holds the system's
  components for its framework. A search of the registry for a design system or for components in
  a framework matches the packages by those words. No file a consumer imports changes.
- Updated dependencies [b33e18c]
- Updated dependencies [f525c25]
- Updated dependencies [0619f1f]
- Updated dependencies [5dc8255]
  - @polymorph/engine@1.0.17

## 1.0.16

### Patch Changes

- 3ce48d6: **The rules' engine peer no longer reports as unmet in pnpm.** `@polymorph/rules` published its
  optional peer as `"@polymorph/engine": "npm:@metamorph-labs/polymorph-engine@^<version>"`. pnpm
  compares a peer's range as written with the version installed under that name, so `pnpm install`
  warned of an unmet peer and `pnpm peers check` listed it, whatever version of the engine was
  installed. The peer is now published as `"@polymorph/engine": "^<version>"`, which the engine
  installed under its `@polymorph/engine` alias satisfies. Dependencies keep the alias form, which
  tells the package manager where to install them from. Nothing changes in a consumer's manifest.
- Updated dependencies [2f0ddd2]
  - @polymorph/engine@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/engine@1.0.15

## 1.0.14

### Patch Changes

- Updated dependencies [9b60a94]
  - @polymorph/engine@1.0.14

## 1.0.13

### Patch Changes

- 73837b5: `polymorph/one-opener` knows `MasterDetailPage` as a page archetype that renders the page's
  PageHeader, so a page that composes a MasterDetailPage beside its own PageHeader or Hero is
  reported, as one beside a ListPage is.
- 56e7665: `verify` and `fix` from `@polymorph/rules/verify` take `framework: 'elements'`. The red rules do
  not read an HTML page, so a `.html` file in elements is a fatal result that says so, where it was
  read as an Angular template before; a `.html` file without `framework`, or with `'angular'`, is
  read as it was. A script beside an elements page is read as any TypeScript is, and a rewritten
  `<button>` imports nothing, because an element is not imported by name.
- 2da1598: `SearchPage` is a new page archetype in every web vocabulary: the page whose subject is a query,
  with the field, the filters under it, and what the query found. It takes `title`,
  `description` and `actions` as PageHeader does, the `search` slot for the field, `searchLabel`
  to name its search landmark, `filters`, `empty` with the required `emptyState`, `pending`, and
  the results as `children`. A page that searches as the reader types passes no `onSubmit`. A page
  that submits passes `onSubmit`, and the landmark is then a real form: Enter in the field calls
  it once and the browser does not navigate.

  The results flow down the page with no panel, one group under each Heading. While `pending` the
  results region is `aria-busy` and keeps the last results; while `empty` it holds the EmptyState
  drawn from `emptyState`. The swap moves no focus and plays no motion. The page's measure is nine
  of `--pm-space-10`, between FormPage's and ListPage's.

  `one-opener` knows SearchPage, so a module that renders one and also composes a PageHeader and a
  Hero is told to keep the archetype's title.

  The elements vocabulary has it as `<poly-search-page>`.

  On iOS and Android `SearchPage` is native, drawn in SwiftUI and Compose: the header, the field
  with its filters under it, and the results, with `loadStatus` and `onRetry` as every native page
  takes them.

- Updated dependencies [d84171d]
- Updated dependencies [508275a]
- Updated dependencies [73837b5]
- Updated dependencies [709d7b3]
  - @polymorph/engine@1.0.13

## 1.0.12

### Patch Changes

- 9f8c97f: `rating` is a new icon role: one mark of a score. It draws lucide's `star`, and on Apple and
  Android platforms the `star` symbol. It shares the glyph with `favorite`, as `close` and
  `clear` share theirs: marking a thing to keep is not scoring it, and either can change glyph
  without the other. `IconRole` includes it and every foundation's `Icon` draws it. The icon
  rule no longer rewrites an import of the star glyph, because two roles draw it: it reports the
  import and names both. Rating draws it.
- 96daa65: `record` is a new icon role: start a recording of the reader's voice. It draws lucide's `mic`,
  and on Apple and Android platforms the `mic` symbol. `IconRole` includes it, every foundation's
  `Icon` draws it, and the icon rule's fix names it for an import of the microphone glyph.
  RecordButton draws it at rest.
- 6119b46: Another library's component has a declared boundary. `ThirdParty` is a rung-4 primitive beside
  `Bespoke`, in every web vocabulary (`<pm-third-party>` in an Angular template): it wraps a map, a
  rich-text editor, a data grid or any component the vocabulary does not draw, and takes the
  package's name as `library` and a `reason`. It draws nothing.

  The red rules read it. A boundary hosts its library only in a file that imports a binding from the
  package it names: a default, a name or a namespace, from that specifier or a path inside it, an
  `import()` of one, or `import L = require('…')`. A side-effect import, a type import and a
  stylesheet import bring no binding. `no-raw-styles` reports a boundary that hosts nothing, on its
  own tag: one with no `library` written out, one whose `library` is not spelled as a package, one
  whose `library` is a polymorph package or a framework's own runtime (`react`, `vue`, `svelte`,
  `solid-js`, `@angular/core` and the other packages each framework ships as its runtime), and one
  whose package the file imports no binding from.

  Inside a boundary that hosts, a plain element and the library's own component take `style` and a
  class, and a raw length is allowed. The file may import that library's stylesheet, which
  `no-app-css` banned with no rung to answer it. It may import a package `no-external-dataviz` or
  `no-external-motion` bans when `library` is that package's name as the rule lists it. Another
  package of the same npm scope is not lifted. Everything else stays red: a raw control, an inline
  `<svg>`, and a class or a `style` on a member or on a part of one (`<Table.Row>`). A colour stays
  red in every syntax. In a `style` the boundary lifts, a property that takes a colour takes a
  custom property read (`var(--pm-…)`), a keyword that names no colour, or a value computed where
  it is written, and a named colour or `color-mix()` is reported. The `style` is read through a
  cast, a conditional, a spread of an object, Vue's array of styles and CSS text with values
  computed inside it, and one whose property names are not written out (`style={styles}`) is
  reported, because its colours cannot be read. A disable comment inside the boundary is still
  undeclared.

  `pnpm inventory` lists each boundary at rung 4 with its library, and `hostedLibraries` in
  `@polymorph/rules/inventory` returns the libraries an application hosts. `Exception` gains an
  optional `library`. A boundary that writes no `library` out is listed with no rung, with the kind
  `NAMELESS_BOUNDARY` exports, and `pnpm inventory` exits 1 on it. In a Vue template the inventory
  reads a tag by the name Vue resolves it to, as lint does, so `<third-party>`, `<bespoke>` and
  `<density-scope>` are listed and a disable inside a `<bespoke>` zone is accounted for.

  Reports change in these cases. A stylesheet imported from a package names the boundary that hosts
  it where the file imports a binding from that package, and says why no boundary lifts it where
  the file does not. A chart library no chart member replaces names the boundary. A file that hosts
  a library is told to read a colour from `useThemeValues()`. No lawful code becomes a violation,
  and nothing is renamed or removed.

- Updated dependencies [6d714a7]
- Updated dependencies [28aeda0]
- Updated dependencies [f918ed3]
- Updated dependencies [b209e98]
- Updated dependencies [51e8566]
- Updated dependencies [e708348]
- Updated dependencies [f69f55e]
- Updated dependencies [766b5fd]
- Updated dependencies [982e684]
- Updated dependencies [2ffb66b]
- Updated dependencies [d9713d4]
- Updated dependencies [49ab024]
- Updated dependencies [b9e5208]
- Updated dependencies [3dc5f0f]
- Updated dependencies [9f8c97f]
- Updated dependencies [9f8c97f]
- Updated dependencies [96daa65]
- Updated dependencies [3b0b47f]
- Updated dependencies [0936316]
- Updated dependencies [b88e331]
- Updated dependencies [00bce31]
- Updated dependencies [59658db]
- Updated dependencies [4902f58]
  - @polymorph/engine@1.0.12

## 1.0.10

### Patch Changes

- Updated dependencies [7019d6f]
- Updated dependencies [cb0d0a3]
  - @polymorph/engine@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/engine@1.0.9

## 1.0.8

### Patch Changes

- 820c836: Every package now carries the release's version, and the release tag is `v` and that version.
  Until this release each package kept its own number, so one release installed the engine at one
  version, the foundations at another and the tag named a third. From this release on, pin every
  `@polymorph/*` package you install at the same version, and check the native packages out at the
  tag of that version.

  This package's version jumps to the release's number. The jump carries no change of its own: the
  versions it skips were never published.

- Updated dependencies [820c836]
- Updated dependencies [e1c80b3]
  - @polymorph/engine@1.0.8

## 1.0.3

### Patch Changes

- Updated dependencies [22f607b]
  - @polymorph/engine@1.0.6

## 1.0.2

### Patch Changes

- 1b900d8: Application CSS can no longer re-make the theme's decisions, and `polymorph check` runs the red rules with no lint config.

  **Breaking: four Stylelint rules for application CSS.** A stylesheet that passed before can fail here. `token-values-only` does not read custom properties, and the vocabulary's selector rules do not run on application CSS, so an application stylesheet could override the theme without one raw value the rules saw. These rules close that:

  - `polymorph/no-token-declarations`: a `--pm-*` custom property declared in application CSS. Reading a token stays lawful. Set a colour in your palette and every other value in your system ([docs/theming.md](../docs/theming.md)); a local need is a member's `tone` or `variant`, `<DensityScope>` or `<ToneScope>`, or a `patch`.
  - `polymorph/no-app-theme-selectors`: a selector on `data-system`, `data-palette`, `data-mode`, `data-density`, `data-tone` or `data-motion`. Every token already follows the pairing, the mode and the density; a value one theme needs goes in that theme's document.
  - `polymorph/no-app-member-selectors`: a selector on `data-member`, which restyles a member from outside. Use the member's props, a per-member exception in the system file (`overrides.exceptions`), or ask for a variant.
  - `polymorph/no-root-font-size`: a `font-size`, or a `font` shorthand with a size, on `:root` or `html`, which rescales every rem token and the 16px text-entry floor. Type size is the system's; a denser screen takes `<DensityScope value="compact">`.

  Each report names the theme document that owns the decision and the rung of the exception ladder that answers a local need. `@polymorph/rules/stylelint` exports them, with `no-motion-outside-vocabulary`, as `applicationRules`, to spread into the rules for your own stylesheets. **To upgrade**, run `polymorph update` (or `polymorph add`) so `polymorph.stylelint.js` applies them to your stylesheets and lifts them for the vendored directory, where the compiled theme declares every token under pairing selectors. A hand-written config adds `...applicationRules` to its application block. `@polymorph/rules/verify` applies them to application CSS, so the MCP server's `validate` reports them too, and it now holds a vocabulary stylesheet to `no-member-selectors` as this repository's Stylelint config does.

  **`polymorph check [dir]`** runs `verify` over every `.ts`, `.tsx`, `.vue`, `.svelte`, `.html` and `.css` file below a directory as application code, with no ESLint or Stylelint config, and prints each violation by file and rule with the rungs that answer it. It leaves out dot-directories, `node_modules`, `dist`, `build`, `coverage`, `out` and the vendored directory `polymorph.json` records, and reads a `.html` file only in a project that uses the Angular vocabulary. Each file's framework is inferred as the MCP server's `fix_file` infers it, and `--framework` sets it for every file. `--json` prints the report as data. It exits 1 on any violation. Run it from your app's root: `node ../polymorph/packages/cli/bin/polymorph.js check src`.

  The registry's law catalogue lists the four rules with their rungs, so the system card and `validate` name them.

- 1b900d8: A toast tells its owner when it leaves, its tone sets how long it stays, a success notice leaves on its own, and the registry publishes Toast as each framework ships it.

  **`onDismiss` on a toast.** `toast()` takes `onDismiss`, called once when the toast leaves for a reason other than its owner's: the reader dismissed it, its time ran out, `toast.dismiss` closed it, or newer toasts evicted it. Removing a toast and updating it in place do not call it. Every framework's `toast()` takes it, because every foundation's store is the engine's. A declared Toast in Vue, Svelte, Solid and Angular emits `dismiss` (`@dismiss`, `onDismiss`, `(dismiss)`), and `PMToast` on iOS and Android calls `onDismiss` when its card leaves by its close button, a swipe, the escape gesture or its time.

  **A toast takes its lifetime from its tone.** The store every web framework shares gives a toast whose call sets neither `retained` nor `durationMs` its tone's lifetime. A `danger` or `warning` toast is retained and pinned: it stays until it is dismissed or removed, and newer toasts do not evict it. A `success`, `info` or `neutral` toast leaves after `TOAST_DEFAULT_DURATION_MS` and may be evicted, as every toast did before. So `toast.danger(…)`, `toast.warning(…)` and `toast.promise`'s error face now stay until the reader dismisses them; a call that wants the old five seconds passes `durationMs: TOAST_DEFAULT_DURATION_MS`. A call that sets either option keeps what it sets. `ToastNotice` and a declared `Toast` in Vue, Svelte, Solid and Angular follow the same rule, so a `danger` or `warning` notice stays until it is resolved or dismissed, as every notice did before, and a `success`, `info` or `neutral` notice now leaves on its own. A screen that kept a success notice on screen with a button whose only job was to dismiss it can delete the button. `ToastNotice` also takes `onDismiss`, so a screen can clear the state that renders a notice once the notice has left; unmounting a notice does not call it. A notice that must stay whatever its tone takes `dismissible={false}`. `PMToast` on iOS and Android takes the same lifetime from its tone when its props set neither `retained` nor `durationMs`: a native danger or warning toast now stays until it is dismissed, and one that should leave passes `durationMs: 5000`.

  **A notice with nowhere to show warns in development.** A `ToastNotice` rendered while no `ToastHost` or `Toaster` is mounted logs a warning naming it, because nothing draws its toast. A declared `Toast` in Vue, Svelte, Solid and Angular logs the same warning when no `Toast.Viewport` is in the document once it has mounted. The usual cause is an error boundary whose fallback renders outside the viewport: mount `ToastHost`, or `Toast.Viewport`, outside the boundary.

  **The registry and the system card publish Toast's real API and every compound part.** Each component carries `parts`, every compound part its export carries with the part's props (`AppShell.NavItem`, `AppShell.NavGroup`, `AppShell.UserCard`, `Dashboard.Panel`, `Avatar.Group`, `Table.Head`, `Table.Body` and `Table.Foot` among them, which the card left out), and `exports`, the member's other callable exports (Toast's `toast`, `ToastHost`, `ToastNotice` and `ToastViewportTarget`; Tooltip's `TooltipProvider`; FormField's `ToastFormField`). The React card lists Toast as `toast()` with its options and shorthands beside the components a screen mounts, rather than as a `<Toast>` with props; another framework's card lists the parts its shell ships, `Toast.Viewport` included. Toast's purpose reads "Notifications that report the outcome of an action" in place of "The toast viewport". A card rendered for `ios` or `android` lists a member's props and the parts its native contract carries, and none of React's exports: SwiftUI's and Compose's Toast is a member whose props are the options.

  **The spec-staleness law reads every compound part.** `@polymorph/rules/spec-api` compares each part a member's export carries with its spec, reading the parts with `compoundParts`, the function the registry's `parts` come from, in place of the hand list `COMPOUND_PARTS`, which is removed. A part's props table goes in `## API` under a `Component` column, or under a heading with the part's name (`## AppShell.NavItem`).

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/engine@1.0.5

## 1.0.1

### Patch Changes

- 700e130: The red rules are published on their own, as `@polymorph/rules` (`@metamorph-labs/polymorph-rules`). They used to ship inside `@polymorph/core`.

  **To upgrade**, install `@polymorph/rules` as a dev dependency and change two imports: `@polymorph/core/eslint` is `@polymorph/rules/eslint`, and `@polymorph/core/stylelint` is `@polymorph/rules/stylelint`. The package has `@polymorph/engine`, `eslint` and `stylelint` as optional peer dependencies; only `@polymorph/rules/stylelint/emitted` and `@polymorph/rules/verify` import the engine. The rules keep their names and options. Where a rule's default names a package, it names the new one: `no-raw-styles` and `fixableRawControls` look for members imported from `@polymorph/react-ui`, and `vendorable-imports` reports a vendored file that imports `@polymorph/rules`, `@polymorph/react-ui`, `@polymorph/spec`, `@polymorph/cli` or `@polymorph/mcp`, and names `@polymorph/react` as the import to use.

  **Every report carries its answer**: the rule's own fix when there is exactly one rewrite, or the lawful alternatives for what you wrote, named as the member, prop and token to use. Each message is under 200 characters.

  - `no-raw-styles` names the nearest colour role by value for a raw colour, and the nearest space step with the layout prop that carries it for a raw length. A `style` object is read into the primitive that replaces it (`display: flex; gap: 12px` is `<Inline gap={4}>`). A styled `<span>` is inline content of the enclosing `Text`, or a `Badge` when its classes say so, and a class on `<html>` or `<body>` is the theme's to set.
  - **Breaking: `no-raw-styles` reports a `className` on a plain element**, such as `<div className="flex gap-2">`, with what its classes read as. Code that passed before can fail here: compose the member the report names, or move the styling into a `<Bespoke>` zone, where a class on a plain element is allowed.
  - `no-raw-interactive` names the member for each `<input>` by its `type`, `Select` or `Combobox` for a `<select>`, and `Link` or a ghost `Button` for a handler on a plain element. `month` and `week` have no member, so they are sent to a zone.
  - `no-external-icons` names the role nearest by name for a glyph the map does not draw (Font Awesome's `fa` prefix included). `no-external-motion` and `no-external-dataviz` name the member that already does what the library call does. `no-app-css` says what the imported stylesheet's rules become. `one-opener` names the opener to keep. `token-values-only` names the nearest token by value, and `no-motion-outside-vocabulary` names the member whose state a `[data-member]` selector animates.
  - The nearest token comes from a `values` option on `no-raw-styles`, `no-app-css` and `token-values-only`. `polymorph add` and `polymorph init` write the values into the lint fragments they generate, so an installed config needs nothing more; without them the reports name the token family instead of the step. `tokenValues(root)` in `@polymorph/rules/stylelint/emitted` reads a repository laid out like this one.
  - `@polymorph/rules/verify` diagnostics carry `fix` (the rule's edit, or `null`) and `alternatives` (`{ member?, prop?, token?, rung }`), and `RULE_CLIMB` gives each application rule the rungs that answer it.

  **Fixes.** The violations with exactly one lawful rewrite are fixed by `eslint --fix` and by an editor that fixes on save, and a fix carries everything on an element across or does not run:

  - `no-raw-styles` removes a `className`, `style` or `css` from a vocabulary component, where it was already doing nothing.
  - `no-external-icons` rewrites an import from `lucide-react` to the gateway where the icon map names the role a glyph draws: `<Trash2 />` becomes `<Icon name="delete" />`.
  - `no-raw-interactive` rewrites a `<button>` whose whole content is its text as `Button`, an `<input type="checkbox">` with its label as `Checkbox`, and a `<textarea>` as `Textarea`. These are off until you switch them on: spread the `fixableRawControls` export after the rule groups in a config whose application code imports members from `@polymorph/react-ui`.

  `@polymorph/rules/eslint` exports `fixableRawControls`; `@polymorph/rules/verify` exports `fix`, `fixCode` and `fixCss`.

  **Every web framework.** The rules read Vue single-file components, Svelte components, Solid TSX and Angular templates as they read React's TSX, and write each answer in that framework's syntax (`<Inline :gap="4">`, `<pm-inline [gap]="4">`).

  - **Vue**, under `vue-eslint-parser` (an optional peer, `^10.4.1`): `<script setup>` is linted as TSX, and the template by the rules that read JSX. A tag resolves as Vue's compiler resolves it.
  - **Svelte**, under `svelte-eslint-parser` (an optional peer, `>=1`): scripts and markup, with `class:` and `style:` directives, `onclick` and `on:click`, and `transition:`, `in:`, `out:` and `animate:` directives, each naming the member that already does the work.
  - **Solid**: a TSX file is Solid when the config sets `solidSettings` or when it imports `solid-js`, `@polymorph/solid` or `@polymorph/solid-ui`. `class`, `classList`, a lowercase handler and a listener directive read as Solid's only there, so a React file fails nothing it passed before. `fixableSolidControls` switches on the `<button>` and checkbox fixes, importing from `@polymorph/solid-ui`, and an import from `lucide-solid` is rewritten to `<Icon>` from `@polymorph/solid`.
  - **Angular**, under `@angular-eslint/template-parser` and `@angular-eslint/eslint-plugin-template` (optional peers, `>=22`): a component's inline or external template, by the members' `pm-` selectors, with `<pm-bespoke>` lifting the rules inside it. A static `class` or `style` on a member is removed by the fix; anything else is reported. `angularSettings` marks a config's modules as Angular.
  - The import bans name each framework's icon, motion and chart libraries (`lucide-vue-next`, `lucide-svelte`, `lucide-solid`, `lucide-angular`, `motion-v`, `svelte/transition`, `solid-motionone`, `@angular/animations`, `vue-chartjs`, `layerchart`, `ng2-charts` and the others the rules' docs list). A file that imports none of them reads as it did.
  - In any TSX file a `style` string is read declaration by declaration, and reported once with what it reads as.

  `@polymorph/rules` exports `VUE_VOCABULARY_MODULE`, `SVELTE_VOCABULARY_MODULE`, `SOLID_VOCABULARY_MODULE` and `ANGULAR_VOCABULARY_MODULE`; `@polymorph/rules/eslint` exports `solidSettings`, `fixableSolidControls` and `angularSettings`; and `@polymorph/rules/verify` reads `.vue`, `.svelte` and `.html` files and takes `framework: 'solid'` or `'angular'`, loading each parser only when it reads that framework. The inventory reads Vue, Svelte and Angular markup for the ladder's primitives and for a disable, and its default files include `apps/**/*.html`.

- Updated dependencies [700e130]
  - @polymorph/engine@1.0.4

## 1.0.0

The first versioned release. Earlier history is in git.
