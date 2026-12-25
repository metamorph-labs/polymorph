# @polymorph/registry

## 1.0.31

### Patch Changes

- @polymorph/rules@1.0.31
- @polymorph/theme@1.0.31

## 1.0.30

### Patch Changes

- @polymorph/rules@1.0.30
- @polymorph/theme@1.0.30

## 1.0.29

### Patch Changes

- @polymorph/rules@1.0.29
- @polymorph/theme@1.0.29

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
  - @polymorph/rules@1.0.28
  - @polymorph/theme@1.0.28

## 1.0.27

### Patch Changes

- @polymorph/rules@1.0.27
- @polymorph/theme@1.0.27

## 1.0.26

### Patch Changes

- Updated dependencies [bb6dfc9]
- Updated dependencies [9ef4704]
  - @polymorph/rules@1.0.26
  - @polymorph/theme@1.0.26

## 1.0.25

### Patch Changes

- f902a71: A new member, `Board`, in the controls tier: named columns of cards a person moves within a
  column and between columns, such as the stages of a kanban board or a list and another list.
  A card moves by a drag of its handle, by the keys on its handle (Space or Enter lifts, the
  arrows move it in its column and to the columns beside it, Space or Enter drops, Escape puts it
  back) or by a press on its handle and then on the four Buttons the held card draws. Each way ends
  in one `onChange(value, move)` on the drop, with every column's card ids and the card's column
  and index before and after. A column can be closed to every card, and a card can be fixed.

  A card opens as a List item does: with an `href` its title is a link, and with an `onSelect`
  alone a button, whose target covers the card but its handle and its trailing part. A drag starts
  only on the handle, and a press on the title that moves does not open the card. The board's
  `onNavigate` takes the cards' links, as Breadcrumbs' does. A card's `trailing` part can be an
  `Inline` of a few members, such as its Badges and a Menu of its commands.

  The columns share the board's width equally, each at least 224 pixels wide at the standard
  density, so four fit beside each other in an AppShell at 1280 pixels; below that the board
  scrolls sideways. `orientation="vertical"` stacks the columns, and a board narrower than `36rem`
  stacks them whatever its orientation. An agent reads the columns and their cards, moves a card
  to another card's place or to a column's end, and opens a card.

  It renders in React, Vue, Svelte, Solid, Angular and as `<poly-board>`. Angular's `change`
  output carries the value alone, as every Angular output carries a callback's first argument.

  The engine exports `attachBoard`, `moveBoardCard`, `chooseBoardCard`, `boardPlacement` and
  `BOARD_REST`, with the
  types `BoardStep`, `BoardMove`, `BoardPhase` and `BoardValue`, which each foundation re-exports.
  SortableList's convention now shares its drag measures with Board's, and behaves as before.

  The native contracts declare `PMBoardProps`, in Swift with `PMBoardRendering` and in Kotlin.
  On iOS, `PMBoard` draws each column as a `List` in edit mode, where a card reorders by the
  system's reorder control and moves to another column by the system's drag, and its context menu
  and VoiceOver offer Move up, Move down and Move to each column. The drag needs no type declared in
  the app's `Info.plist`, no other app reads it, and a board takes only its own cards. `messages.moveTo`
  words the move to a named column on both phones; the web draws no such move.

  Compose draws Board on Android, as stacked sections of one list on a phone and as columns side by side from `PMGeometry.expandedWidth` (840dp), with a drag on a card's handle and a menu of moves that a tap on the handle or a long press on the card opens and TalkBack offers as the card's actions.

- 62186f8: The system card gives a short union's values beside its prop (`size=sm|md|lg`, `level=2|3|4`,
  `gap=0–10`), where it gave the prop's name alone, and its opening names
  `polymorph component <Name>` (MCP `get_component`) for the types. It no longer lists each
  member's `agent:` segment: one sentence says the `agent` field of `polymorph component <Name>
--json` holds a member's contract, and the agent-bridge skill lists every member's segment in
  `references/members.md`. The card names no command or file of polymorph's own repository: when no
  member fits, it sends an app to the exception ladder, an issue for a new member and
  `polymorph add` for a copy of a member's source, where it named `pnpm new:member` and
  `CONTRIBUTING.md`. It states the `'use client'` rule as one that binds a member's source and a
  vendored copy. The React card is about 44,600 characters, about 11 thousand tokens, which the
  description of `get_system_card` now says.
- 0b51c63: One rule decides which addresses content may hold, and the engine exports it as
  `contentAddress(raw)`, with `CONTENT_ADDRESS_SCHEMES`. An address is `http`, `https`, `mailto`
  or `tel`, or a path inside the app (`/x`, `./x`, `../x`, `?x`, `#x`), read after the spaces at its
  ends are stripped; anything else is refused. Markdown's links and pictures, a stored document's
  links (`richTextHref`) and a run-time screen's addresses now follow it, so some inputs answer
  differently:

  - Markdown refuses a bare name (`page.html`) and `//host/x`, which a browser reads as another
    host, and now allows `tel:`.
  - A stored document's link that holds a control character anywhere (`java\tscript:`, a newline
    at its end) is refused rather than cleaned.
  - A run-time screen refuses an empty address, a bare name, `//host/x`, `/\host/x` and an address
    that starts with a no-break space. The run-time card and the run-time skill say which paths
    pass.

- 76d7e00: The MCP server costs a client less before its first call and answers in less text. Its
  instructions and tool list are about a third shorter: how each framework reads a prop, and how a
  tool that reads code tells its framework, are said once in the instructions instead of in each
  tool's description. Every answer is JSON with no indentation. The server answers `initialize` and
  `tools/list` without loading the red rules, TypeScript, Prettier, Playwright or a member's source,
  whether it is started read-only or for a project: each tool loads its modules the first time it is
  called, and the registry's install module loads TypeScript on its first parse. Once the package is
  on disk, the server answers `initialize` in about a tenth of a second, where it took about a third
  of a second. `@polymorph/mcp/stdio` and `@polymorph/mcp/oneshot` start the server and the one-shot
  caller without loading the tools. The plugin starts the server from the package's `polymorph-mcp`
  bin (`npx -y --package @metamorph-labs/polymorph@<version> polymorph-mcp --read-only`), which loads
  less than `polymorph mcp`, from the same copy of the package.
- ea9e1de: `polymorph prerender <page.html...> [--out <dir> | --write] [--dry-run]` renders each `poly-*`
  element of a page into the page, so it reads at its final layout before `polymorph.js` runs, and
  `prerender(html, options)` from `@metamorph-labs/polymorph/prerender` does the same for a server
  that writes each response; its `idPrefix` option starts the ids of a fragment the server places more
  than once in a page. When the script arrives, each element renders from the children the page wrote
  and replaces the server's markup in the same task, with no layout shift, keeping what a reader
  typed, checked, chose and focused in it; a morph that brings the server's markup again has the
  element render from what the page wrote. A prerendered page prerenders to itself. The verb reports
  each element it leaves as written (a closed overlay at the page's top level, `<poly-screen>`) and
  exits 1 only on a fault: a tag no element defines or an attribute its prop cannot read. `--dry-run`
  reports and writes no page, and a flag the verb does not take, or two pages `--out` would write to
  one file, is refused before anything is written. It warns when `<head>` links no `polymorph.css` or
  no theme sheet, or runs no pre-paint script, and inlines no CSS.
- 2e1f556: Icon mirrors a role that points along the line of reading where the nearest `dir` around it says
  `rtl`: `artifact`, `back`, `forward`, `list-bulleted`, `next`, `open-external`, `previous`,
  `quote`, `redo`, `send`, `signout` and `undo`, the roles `design/icons.json` marks
  `"mirrors": true`. Every other role is drawn as it is. The Icon writes `data-mirrors` on its
  `<svg>` and the icon recipe draws it at `scale: -1 1`, so a brand's drawing of one of these roles
  is mirrored too. A breadcrumb separator, a pagination arrow, a submenu's chevron, a carousel's
  arrows and a Button's `back` icon now point the way the line reads. The engine exports
  `iconMirrors(name)` and `MIRRORED_ICON_ROLES`, the registry publishes `icons.mirrored`, and the
  system card states the rule. Calendar, DateRangePicker, EventCalendar, Lightbox, TransferList,
  Tree and JsonTree no longer mirror their arrows in their own recipes; Tree's and JsonTree's open
  chevron turns on its `<svg>`, so the turn composes with the mirror.
- Updated dependencies [a14f47f]
- Updated dependencies [7b2edff]
- Updated dependencies [3832ed8]
- Updated dependencies [3302ae7]
- Updated dependencies [0d7f4a2]
- Updated dependencies [2a81c1a]
- Updated dependencies [4b27431]
- Updated dependencies [7d48e9f]
  - @polymorph/theme@1.0.25
  - @polymorph/rules@1.0.25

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
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
  - @polymorph/theme@1.0.24
  - @polymorph/rules@1.0.24

## 1.0.23

### Patch Changes

- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
  - @polymorph/rules@1.0.23
  - @polymorph/theme@1.0.23

## 1.0.22

### Patch Changes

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

- Updated dependencies [539a6e9]
- Updated dependencies [3d48182]
  - @polymorph/theme@1.0.22
  - @polymorph/rules@1.0.22

## 1.0.21

### Patch Changes

- @polymorph/rules@1.0.21
- @polymorph/theme@1.0.21

## 1.0.20

### Patch Changes

- a9904b4: SwiftUI: `ProviderButton` takes `provider: .apple`, which AuthenticationServices' own
  `SignInWithAppleButton` draws, because no Polymorph package may contain Apple's mark. The app puts
  `pmAppleSignIn(title:onRequest:onCompletion:)` around the screen to choose Apple's title, fill
  Apple's request and take its answer, and adds the Sign in with Apple capability to its target. No
  other platform takes the value: the platform map's new `adds` and `lacks` say which platform draws
  a value of a prop and why the others do not, and a screen spec, `pnpm emit` and the run-time check
  refuse `provider: "apple"` on the web and on Android with that reason. On the web, Apple's own Sign
  in with Apple JS button goes in a `Bespoke` zone.
- a1135e7: `Citation` takes an optional `onNavigate(href)`, the routing seam Link has, for a source inside the
  application. Given it, the mark opens in this tab, with no `target`, and a click with the primary
  button and no modifier key goes to `onNavigate` with the source's `href` in place of the browser's
  navigation; a click that opens a tab or a window stays the browser's. Without it the mark opens
  its source in a new tab, as before. Vue listens with `@navigate`, Angular binds `(navigate)`, an
  element dispatches `poly-navigate`. On iOS and Android `PMCitationProps` takes `onNavigate`, which
  receives the tap in place of opening the address. A React Citation without `onNavigate` stays a
  server component.
- e3b1237: A ContextMenu's surface lays out as the parent's own child. The member wraps its child in a span
  with no box, and a parent's rules for its children matched the span: in a Grid, a wrapped Card took
  one column of twelve. The child now takes from the span what places and sizes it as an item (its
  grid area, flex sizing, order, alignment and inline size), unless its own recipe sets those. The
  spec says the member draws that span, where it said it draws no wrapper.
- 73c129a: The theme plugin's `defaultSystem` option, `docs/consuming.md`, `docs/theming.md` and the system
  card say where a first visit's mode comes from: the worn system's `defaultMode`. The plugin takes
  no mode of its own. An application that wants a house system to open in another mode lists a
  system document of its own, the house document under its own `name` with that `defaultMode`, and
  names it in `defaultSystem`. Calling `setMode` on a first visit instead stores the mode as the
  reader's choice and runs after the first paint. Nothing about the behaviour changes.
- 97dd176: ImageEditor's spec lists `flip` and `reset` among the keys its `messages` takes, so a host that
  translates the member's words from the spec replaces the flip and reset Buttons' names too.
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

- Updated dependencies [914864d]
- Updated dependencies [3abe699]
- Updated dependencies [9fb9eb1]
- Updated dependencies [a050ef7]
- Updated dependencies [c8ed0d9]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/theme@1.0.20
  - @polymorph/rules@1.0.20

## 1.0.19

### Patch Changes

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

- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
  - @polymorph/theme@1.0.19
  - @polymorph/rules@1.0.19

## 1.0.18

### Patch Changes

- 2186c5c: `PUBLISHED_NAMES` names the tools (`@polymorph/tools`, published as `@metamorph-labs/polymorph`),
  and `TOOLS_PACKAGE` is that workspace name. No app imports the tools, so they are not among the
  packages an install names. `namedFiles(registry)` lists every file of the source tree a registry
  names: the files an install can copy, which the published tools ship.
- 49eed56: A search of several words finds members. `search_components`, `polymorph search` and the
  workbench's Components page read `date picker` or `date-picker` as the name `DatePicker`, then as
  a phrase, then word by word: a member is found when one of the words is in its name or when every
  word is in its name or its purpose, and one that answers some of the words ranks below one that answers all
  of them. Before, a query of several words matched only where a purpose or a
  prop's doc held the phrase exactly, so `date picker` found nothing.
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
- Updated dependencies [41606c8]
- Updated dependencies [ddbd1d4]
  - @polymorph/theme@1.0.18
  - @polymorph/rules@1.0.18

## 1.0.17

### Patch Changes

- a749193: **The registry lists the data types the members' props take, and builds what the run-time core
  reads.** The system card does not change.

  - `registry.json` has `dataTypes`: every named data type a member's props take (an option, a
    column, a stat, a menu entry), its parts' and the exception primitives' included, read through
    the TypeScript checker and sorted by name. Each has its type parameters and its fields, typed as
    a prop's type is printed, or the named types it is a union of. `Registry` gains `dataTypes` as a
    required field, so a `Registry` a test builds by hand needs it.
  - `pnpm registry` also writes `packages/screen/src/vocabulary.gen.ts`, the vocabulary table
    `@polymorph/screen` checks and draws a screen with. It is gitignored, as `registry/` is.
  - `@polymorph/registry/screen-table` (the table's compact form, and its expansion) and
    `@polymorph/registry/runtime-card` (the members section of the run-time card a host puts in a
    model's prompt) are new subpaths. Neither imports the registry's builder or a Node built-in.
  - `controlledProps(props)` in `@polymorph/registry/frameworks` reads a member's controlled props
    (`value` with `onChange`, `open` with `onOpenChange`). The elements' generator and the run-time
    walk read them by this one rule.

- Updated dependencies [b33e18c]
  - @polymorph/rules@1.0.17
  - @polymorph/theme@1.0.17

## 1.0.16

### Patch Changes

- eadf74f: **A screen spec's shape faults say what was written.**

  - A key the format does not have is reported with the fields the object does have:
    `` `optional` is not in the schema — the fields here are `name`, `type` and `doc` ``. The fault
    was `not in the schema`, with the key only in its path.
  - A fault inside a nested value is reported where it is. An element with a misspelt field, or a
    binding with a second key, was reported at the outermost child as `expected a string, got a
object`.
  - A plain object where a value goes is reported once, with the three forms an object may take and
    how a plain one is written (`{ "$object": { … } }`).
  - A prop written as a field of its element, beside `props`, is told that it is a prop of that
    member and that it goes inside `props`.
  - A `types` entry written as a default or a namespace import (`default as React`) is told that a
    type is imported by its own name and written bare in the input's type.
  - The schema's descriptions say that every binding names a declared input, a function a member
    requires included, that `types` has no default or namespace import, and that an element has no
    field for a note.

- 860e60b: **A screen spec may compose every part the system card lists.** The validator knew a member's
  parts only where the registry also lists their props under the member (`Table.Row`,
  `SettingsRow.Group`), so it refused nine parts the card names on every web framework:
  `Dashboard.Panel`, `AppShell.NavItem`, `AppShell.NavGroup`, `AppShell.UserCard`, `Table.Head`,
  `Table.Body`, `Table.Foot`, `Avatar.Group` and `Tour.Target`. `validate`, `emit_screen`,
  `render_screen` and `pnpm emit` now accept each of them, with its props checked against the part.

  - The card and the validator read one list, `shippedParts` in `@polymorph/registry/frameworks`:
    React's parts are its export's, another framework's are the ones its files declare, and a
    native platform's are the ones its contract declares.
  - A part the screen's framework or platform does not carry is a fault that lists the parts the
    member has there. `Table.Head` on `ios` is answered with `Table.Row`, `Table.Header` and
    `Table.Cell`, the parts the Swift contract declares.
  - A name that is a member and a part it does not have is answered with the member's parts in
    place of a guess at another member.
  - A part only another framework's files declare (`Toast.Viewport` in Vue) has no props on record,
    because the registry reads a part's props from the React member. A spec cannot compose it, and
    the fault says so.
  - The Vue, Svelte and Angular emitters read a part's props from the part, so a part's event
    (`onSelect` on `AppShell.NavItem`) is written as an event.

- Updated dependencies [2f0ddd2]
- Updated dependencies [3ce48d6]
  - @polymorph/theme@1.0.16
  - @polymorph/rules@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/rules@1.0.15
- @polymorph/theme@1.0.15

## 1.0.14

### Patch Changes

- 9b60a94: **`ScatterChart` reports nothing where it draws no point.** A row whose x, y or bubble value is
  `null` draws no point for that series. The arrow keys still reach that position, and the live
  region still says it, but Enter, Space and a click there no longer call `onSelect`. Before, they
  called it with `{ index, key, datum }` for a point the plot did not draw. An agent does not list
  such a position among the chart's `items`, and its `choose` refuses one. The engine's
  `scatterChartSelection` returns `null` there, as `heatmapSelection` does at an absent cell.

  **`BarChart` reports nothing at a walked bar that is not drawn.** With the reading walked to one
  series (Up and Down) at a band where that series' value is `null`, Enter, Space or a click called
  `onSelect` for a bar the plot does not draw. `barChartSelection` returns `null` there. A whole-band
  reading reports the band as before.

  **An agent action names the list it chooses among.** The agent fence's grammar has an optional
  clause, `action <name> <id|ids> among <state> …`, which names the `choices` state whose choices
  the argument names. A handle's action may carry it (`{ argument: 'id', among: 'series', run }`),
  and so may a description's `agent` block, which every renderer hands to `agentMember` as written.
  With `among`, the bridge checks the value, and whether a choice is marked destructive, against
  that state's choices only, and refuses an id of another list with `invalid-value`. The snapshot
  lists it beside the argument (`{ name: 'toggle', argument: 'id', among: 'series' }`). Without it
  nothing changes, and no existing fence, handle or description changes meaning.

  - `pnpm registry` fails on `among` on an action that takes no id, on `among` naming a state that
    is not one of the fence's `choices` states, and on an `id` or `ids` action with no `among` in a
    fence that declares more than one `choices` state.
  - The staleness law holds the React member's and the description's `among` to the fence's.
  - The agent conformance law draws an action's probe from the state it chooses among, checks that
    the snapshot lists the same `among`, and checks that an id of another `choices` state is
    refused and changes nothing.

  **An agent hides and shows a chart's series with its legend.** `AreaChart`, `BarChart`,
  `LineChart`, `RadarChart` and `ScatterChart` draw a legend whose keys hide and show a series. An
  agent now reads them as two states and runs one action, in every web framework:

  - `series` lists the legend's keys in the legend's order, each `{ id, label }`: the id is the
    series' `key`, and the label is what its key says. `hidden` lists the ids of the series now
    hidden. A chart with one series draws no legend, so both are empty there.
  - `toggle` takes the id of one of `series` (`among series`) and presses its key with the key's own
    click, as a person does, so the chart refits its domains as it does for a person.
  - `choose` takes the id of one of `items` (`among items`), so a series' id is refused there, and
    a mark's id is refused by `toggle`.
  - Such a chart is listed for an agent while a person has something to operate in it: `onSelect`,
    or a legend. A chart with a legend and no `onSelect` is listed now, with `items` empty and
    `choose` refused, where before it registered nothing. `DonutChart` and `Treemap` draw a legend
    that only labels, so nothing changes for them.

  The engine exports `chartSeries`, `chartHiddenSeries` and `toggleChartSeries`, which read a
  chart's legend keys from its element and press one, for every renderer, and the types
  `ChartSeriesChoice` and `ChartLegendSeries`; each web framework's foundation re-exports them.

  **An agent brushes a range on a `LineChart` or an `AreaChart`.** A chart with `onBrushEnd` on an
  x it brushes (`time` or `linear` for `LineChart`, `time` for `AreaChart`) has a brush, and an agent
  now reads and uses it through the machine a person's keys drive:

  - `range-start` and `range-end` are the range a person sees drawn, in rows, the unit `position`
    uses: the row the range was begun on and the row it ends on, or `null` while there is none.
  - `brush` takes the row the range ends on, presses Shift and the arrow toward it once per row,
    as a person does, and commits with Enter, so `onBrushEnd` receives what a person's committed
    range reports. The range starts where a person's would: at the start of a range a person has
    begun, else at the reading position, which `read` sets, else at an end of the chart.
  - A chart without a brush lists both states as `null`, and `brush` throws, saying why. A number
    that is not a row, and a range of one row, are refused too.
  - A chart with a brush is listed for an agent with no `onSelect` and no legend.

  The engine exports `chartRange` and `brushChartRange`, and the types `ChartRange` and
  `ChartRangeSource`; each web framework's foundation re-exports them. `LineChart` and `AreaChart`
  have a states fixture entry `brushable`.
  - @polymorph/rules@1.0.14
  - @polymorph/theme@1.0.14

## 1.0.13

### Patch Changes

- d84171d: An agent on a running page can read and operate the mounted members through an API, instead of
  clicking or reading screenshots. A member's spec declares what an agent may read and do in an
  `## Agent` section, and nothing else grants access. The bridge is opt-in: a page that does not
  import `@polymorph/engine/agent` does not ship it. `docs/agents.md` describes the bridge for an
  application and the section for a member's author.

  **The bridge.**

  `@polymorph/engine/agent` is a new entry point. `createAgentBridge({ confirm, policy, settleMs })`
  returns a bridge with `snapshot()`, `query({ name, text, member })`, `act(steps)`,
  `subscribe(listener)`, `acting` and `dispose()`.

  - An action the spec does not declare is refused, and the error lists the actions that are
    allowed.
  - A secret value is reported as `{ secret: true }`, and so is any value that holds the text of a
    password field.
  - An action of a destructive instance runs only after `confirm` resolves true. Without a
    `confirm`, it is refused.
  - A policy can hide a member or deny an action. It cannot add either.
  - A member is listed only while its element is in the document, so a closed Dialog, Drawer,
    Popover or ConfirmDialog is not listed, and a step on it answers `unknown-member`. A member in
    content marked `hidden` is not listed either, so a closed panel a renderer keeps in the
    document gives an agent what a removed one does. A step that removes its member's element
    still reports what changed.
  - Each member carries `description`, the text of the elements its control names with
    `aria-describedby`, such as a field's hint and error, when there is any. `query`'s `text`
    matches it. A member that holds a secret, or a password field, gives none.
  - A step that succeeds dispatches `polymorph:agentchange`, bubbling, on the element its member
    names after the step, else on the one it named before if that is still in the document, else
    on the document, with `detail: { id, member, action, changed, source: 'agent' }`, and
    `bridge.acting` is true while its action runs, so a handler can tell an agent's change from a
    person's.
  - `agentTools(bridge)` returns the bridge as three tools, `polymorph_snapshot`,
    `polymorph_query` and `polymorph_act`, for an application's own agent.
    `registerWebMCP(bridge)` registers them with the browser's WebMCP API on
    `document.modelContext` or `navigator.modelContext` and returns the function that unregisters
    them. Where the API is absent it does nothing.

  **Registration.**

  `agentMember(handle)`, `agentFill(element, text)` and `agentPress(element)` are new exports of
  `@polymorph/engine` and of every foundation, with the types `AgentHandle`, `AgentAction`,
  `AgentArgumentType` and `AgentArgumentValues`. A member registers a handle while it is mounted.
  `useAgentMember(handle)` in `@polymorph/react` registers a React member on mount, removes it on
  unmount and calls the latest render's closures; `useAgentMember(handle, { unless })` registers
  nothing while `unless` is true. The engine and every foundation also export
  what several renderers share: `menuChoices`, `chooseMenuEntry`, `menubarChoices` and
  `chooseMenubarEntry`; `railDestinations`, `currentRailDestination` and `goToRailDestination`,
  which read an AppShell's destinations from its navigation in the document and press one, with
  the types `RailClasses` and `RailDestination`; `listItems`, `currentListItem` and
  `chooseListItem`, which read a List's items from its list in the document and press one, with
  the type `ListItemChoice`; `jsonTreeBranches`, `jsonTreeExpanded` and `setJsonTreeBranch`, which
  read a JsonTree's branches from its toggles by their JSON Pointer and press one, with the type
  `JsonTreeBranch`; `chartMarks`, `chartPosition`, `readChartPosition` and `chooseChartMark`,
  which read a window of at most `CHART_MARK_CAP` of a chart's marks through its reading, read and
  move the reading's position, and pick a mark as Enter does, with the types `ChartMarkChoice`,
  `ChartMarkReading` and `ChartMarkSource`; a
  Table's sortable headers and its sort
  (`tableSortColumns`, `tableSort`, `pressTableSort`); the notices of the toast store and an answer to
  one (`toastNotices`, `toastDetails`, `dismissToastNotice`, `actOnToastNotice`); and the readers of
  the text an agent sets on a date or duration field (`agentDate`, `agentDateTime`, `agentTime`,
  `agentMonth`, `agentDateRange`, `agentDuration`).

  A handle may give `withholds`, the element or elements whose registered members are not an
  agent's. The bridge lists, matches and runs none of them, the policy cannot list them, and the
  member is listed in their place. A member that holds a secret withholds its own element.

  A custom element of `@polymorph/elements-ui` renders its Solid member, so the member inside it
  registers too, and a page that builds the elements with a bundler creates a bridge as any
  application does. A page with no build loads the bridge with `loadAgentBridge`, which
  `polymorph.js` and `polymorph-all.js` export: it resolves to `@polymorph/engine/agent`, built with
  the elements so it reads the registry they write to, and `polymorph.js` fetches it as a chunk of
  its own on the first call.

  **Registering before the bridge loads.**

  `@polymorph/engine/webmcp` is a new entry point, an addition that changes no existing one, and
  holds none of the bridge. `registerWebMCPOnCall(load, options)` registers the three tools with the
  browser's WebMCP API at once, and on the first call of any of them calls `load`, a dynamic import
  of `@polymorph/engine/agent`, once, and creates the bridge with `options`. A load that fails
  resolves the call to `{ error: { code: 'failed', message } }`, and the next call loads again.
  `applyAgentSetting(value)` and `AGENT_ATTRIBUTE` (`data-agent`) do what a page's agent setting
  says: nothing without one, `on-call` as `registerWebMCPOnCall`, and `eager`, which loads the
  bridge at once; another value warns, and without a WebMCP API neither registers nor loads
  anything. `agentTools` and the new registration read one list of the tools' names, titles,
  descriptions, schemas and hints.

  One registration of the tools stands on a page at a time. While one does, a second
  `registerWebMCP`, a `registerWebMCPOnCall` or a page's setting registers nothing and warns in the
  console, where before the browser refused the second registration's names without a word.

  A page with no build states `<html data-agent="on-call">` or `data-agent="eager"` and writes no
  script: `polymorph.js` and `polymorph-all.js` read it as they load. `polymorph init --framework
elements` names the setting in the app's `AGENTS.md`, and its example page states none.

  **The members.**

  These members register, in every web vocabulary. Their props, markup and defaults are
  unchanged. The system card lists each one's actions and states.

  - Controls: Button, AvatarButton, ProviderButton, RecordButton, SplitButton, Link, Input,
    Textarea, SearchInput, NumberInput, PhoneInput, PasswordInput, OTPInput, TagInput, InlineEdit,
    ColorInput, Select, Combobox, MultiSelect, TreeSelect, Checkbox, CheckboxGroup, RadioGroup,
    ChoiceCard, SegmentedControl, ModeSwitch, Switch, Slider, Rating, Calendar, DatePicker,
    DateRangePicker, MonthInput, TimeInput, DurationInput, FileUpload and ImageEditor. A Button
    reads `pressed` as `aria-pressed` says it, and as `null` on a Button that is not a toggle, and
    `expanded` as `aria-expanded` says it, and as `null` on a Button that discloses nothing.
  - Overlays: Dialog, ConfirmDialog, Drawer, Popover, Lightbox, Tour, Menu, ContextMenu, Menubar,
    Command, Tabs and Toast. Toast registers on its viewport, which reads the notices on screen
    and dismisses one or runs its action through the toast store.
  - Structure: Accordion, Collapsible, Alert, Banner, Pagination, CursorPagination, Table,
    DataTable, Tree, Stepper, Carousel, FilterBar, SectionNav, TableOfContents, Breadcrumbs, List
    and AudioPlayer. A Table reads its own sortable headers, and its `sort` presses a header's
    control once, so its caller decides the order; the Table a DataTable draws registers nothing. A
    List reads the items that navigate or are picked from its list, with the current one, and its
    `choose` presses an item's link or button, so `onSelect`, `onNavigate` or the browser takes it
    as a person's press; an item that is only read is not a choice.
    A Card with `href` registers its stretched link, which an agent presses as a person clicks
    it, and ErrorSummary lists its errors and follows one to its field with `choose`, reading its
    links with List's `listItems`. A JsonTree reads its open branches and the branches a reader can
    see, each by the JSON Pointer of its value, and its `expand` and `collapse` press a branch's
    toggle.
  - Layout: SplitPane reads its divider's position in percent, as `aria-valuenow` reports it, and
    its `set` moves the divider within the bounds its floors give and commits, as a key press does.
  - Charts: AreaChart, BarChart, DonutChart, FunnelChart, Heatmap, Histogram, LineChart,
    RadarChart, ScatterChart and Treemap, while they have `onSelect`. `items` lists the marks the
    keys reach, labelled with what the live region says there, at most `CHART_MARK_CAP` of them:
    the whole positions around the reading position. `position`, which the figure shows as
    `data-position`, and `count` say where the reading is and how many positions the chart has,
    `read` moves the reading as Left and Right do, and `choose` moves it to a listed mark and
    activates it as Enter does, so `onSelect` receives a person's payload. A chart without
    `onSelect` registers nothing, and Sparkline, which takes none, never does.
  - Conversation: PromptInput, ChatThread, ToolCall, ReasoningDisclosure, AttachmentChip,
    ArtifactPane and ApprovalCard. AppShell registers too: an agent collapses and expands its rail,
    opens and closes its drawer below the breakpoint, reads the application's destinations from
    its navigation, with the current one, and goes to one by pressing its NavItem, so `onNavigate`
    or the browser takes it as a person's press.

  What an agent is not given:

  - A password and a one-time code are secret, and no action writes them. PasswordInput's reveal
    toggle is not an agent's.
  - No action confirms for a person. ConfirmDialog declares `cancel` only and withholds its
    confirm Button, its phrase field and the Dialog it draws. ApprovalCard declares no action and
    withholds its Buttons.
  - A Button with `tone="danger"`, and a `danger`-toned entry of a Menu, ContextMenu, Menubar or
    SplitButton, asks a person to confirm.
  - RecordButton lets an agent stop a recording and never start one. FileUpload lets an agent
    remove or retry a file and never add one. AudioPlayer and ImageEditor are read only.
  - CopyButton, Tooltip, HoverCard and FormField give an agent nothing, and each spec says why.
    Plan and ChatMessage are not registered, so they stay server components.
    Citation and SourceList are not registered either: each of their links opens a new tab,
    which an agent's press cannot open, and their words are on the page.
  - The Popover ColorInput draws for its picker registers nothing, and ColorInput withholds its
    panel, so an agent sees one ColorInput.

  A React member that passed `value` or `defaultValue` straight to its substrate now holds the
  value itself and keeps the substrate controlled, controlled when the prop is given, so an
  agent's action and a person's reach the same handler in both forms: Checkbox, Switch,
  RadioGroup, SegmentedControl, ChoiceCard, Select, Slider, Tabs, ReasoningDisclosure and
  ToolCall. A native `form.reset()` now resets a Checkbox row's state attribute too.

  **The tooling.**

  - `@polymorph/registry`: each member carries an `agent` field, the statements of its spec's
    `agent` fence, or `null` for a member agents cannot see. `@polymorph/registry/agent` exports
    the grammar, in which a `number` state reads `null` while the member holds none, as an `id`
    state does, and an action may say `presses <part>`, the part whose element it presses with the
    element's own click. The coverage law fails on a control or an overlay whose spec has no decided
    `## Agent` section, and the staleness law on a fence the code does not match.
  - `@polymorph/shells`: a description takes an `agent` block (`on` or `element`, `state`,
    `actions`, `secret`, `destructive`, `withholds`), which each renderer writes as a mount effect
    that registers the instance. A compound part may give the block instead, which registers under
    its member's name (Toast's viewport). A member that lends its identity reads the element the member it
    lends to hands back, as `borrowed`; the Solid foundation exports `BORROWED` and
    `BorrowedHolder`, and the Angular foundation `BORROWED`, `BorrowedHolder`, `handBack`,
    `borrowedHolder`, `lenderHolder` and `KEEPS_HOLDER`.
  - `@polymorph/conformance`: the runner executes every statement of an agent fence against every
    renderer, with a bridge installed; `agentConformanceLaw` holds a shell's fences, and
    `conformanceLaw` calls it. `WINDOW_SIZES` lists the fixture entries the runner mounts at a
    window size other than the default, through the harness's new `viewport`, so an action that
    exists only below a breakpoint is checked there.
  - `@polymorph/engine/testing` exports `agentRegistrations()`, every registered member's id, name
    and elements, withheld ones included.
  - `pnpm new:member` writes the `## Agent` section with a placeholder the coverage law refuses.

- 56e7665: The tools know the elements. The registry lists `elements` among the `frameworks`, publishes each
  member's entry in `design/frameworks/elements.json` with a shell that copies nothing, and names in
  `vendor.frameworks.elements.noBuild` the files a page with no build loads and the command that
  builds them. `get_system_card` with `framework: "elements"` returns the elements card, which says
  how a prop reads as an element. A `.html` file is an elements page in a project that uses the
  elements and not Angular, read from `polymorph.json` where there is no `package.json`.

  `polymorph init <dir> --framework elements` writes a page with no build: the files the page loads
  copied into `public/polymorph/` (`--dir` names the static directory), `theme.css` compiled there,
  an example page, the card, the MCP config and `polymorph.json`. A checkout that has not built the
  files is told to run `pnpm build:packages`. `polymorph add <member>` installs nothing in an elements
  install and says why; `add theme:<system>` writes the theme sheet again with the system added, and
  `update` copies the files again where the build changed them and keeps a file you edited.
  `polymorph check` leaves an elements page unread and says so, because the red rules do not read
  HTML. `pnpm emit`, the emitter and the MCP tool `emit_screen` refuse the elements with the reason:
  HTML has no way to bind a screen's callbacks and node renderers. Every read tool takes
  `framework: "elements"`, and the MCP tools that write accept a project with a `polymorph.json` and
  no `package.json`.

- Updated dependencies [73837b5]
- Updated dependencies [56e7665]
- Updated dependencies [2da1598]
  - @polymorph/rules@1.0.13
  - @polymorph/theme@1.0.13

## 1.0.12

### Patch Changes

- Updated dependencies [9f8c97f]
- Updated dependencies [96daa65]
- Updated dependencies [6119b46]
  - @polymorph/rules@1.0.12
  - @polymorph/theme@1.0.12

## 1.0.10

### Patch Changes

- @polymorph/rules@1.0.10
- @polymorph/theme@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/rules@1.0.9
- @polymorph/theme@1.0.9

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
  - @polymorph/rules@1.0.8
  - @polymorph/theme@1.0.8

## 1.0.4

### Patch Changes

- Updated dependencies [22f607b]
  - @polymorph/theme@1.0.1
  - @polymorph/rules@1.0.3

## 1.0.3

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

- 1b900d8: A palette can state its brand's exact accent and focus colours, a system can choose how a focused field and an unfilled Button look, and a palette can name the palette a reader who asks for more contrast gets. Each was a stylesheet an application wrote by hand; each is now a field in the system or palette document, held by the laws that hold a derived value.

  **Pins.** A palette document takes `pins`: exact colours per mode for `accent.bg`, `accent.bgHover`, `accent.bgActive`, `accent.contrast`, `border.focus` and `border.focusSolid`. Each is an opaque `#rrggbb`; `border.focus` may also be `rgb(r g b / a)`. The stylesheet carries a pin as stated, an unpinned `accent.contrast` is chosen against a pinned fill, and the contrast law never moves a pin. Admission refuses a pin that fails its floor, with the measured value and the pin named: a label under Lc 60 on a pinned fill, or a pinned focus colour that does not stand out. Move an application's `--pm-accent-*` and `--pm-border-focus*` declarations into the palette's `pins` and delete them.

  **A focus floor.** `border.focus` (composited) and `border.focusSolid` must now separate from every text-bearing background by ΔL 0.08 (`FOCUS_MIN_DELTA_L`), in every pairing. Every house pairing already does. A guest palette whose derived focus colours fall short is repaired like any other role; a pinned one is refused.

  **Two system choices.** `overrides.focus.field: "border"` draws a focused field's focus inside its edge, at the system's focus width, in `border.focusSolid`, over the field's seat shadow, instead of the ring around it; an invalid field keeps the ring. `overrides.hover.unfilled: "none"` gives `outline` and `ghost` Buttons no wash under the pointer; the press and a toggle's on state keep theirs. Both are emitted as flags (`--pm-focus-field`, `--pm-hover-unfilled`) that `@polymorph/recipes`' focus convention and Button recipe read, so every web framework's members follow them with no member change. Delete application CSS that replaced field focus rings or removed outline and ghost hover backgrounds, and set the choice in the system file. The SwiftUI and Compose members do not read either choice, because no native theme has a field for them.

  **More contrast.** A palette document takes `moreContrast`, the name of another palette. Admitted with it (`admitTheme({ system, palette, moreContrast })`, or by listing both palettes in `polymorphTheme`), the pairing's stylesheet carries the partner's colours under `@media (prefers-contrast: more), (forced-colors: active)`, so the switch follows the reader's setting before first paint with no script. `polymorphTheme` fails the build when a palette names a partner that is not in `palettes`, and `admitTheme` refuses a palette that names a partner it is not given, with a `schema` fault. `polymorph theme validate|emit` reads the partner from a third path or from the file named for it beside the palette; a vendored install installs the partner with the palette, and the registry's palette entry names it; the MCP's `save_theme` reads it from the `palettes` directory it saves into, so save the partner first. An app that emits its own catalogue passes `moreContrastOf(system, palette, palettes)` to `emitThemeCSS`. A second system and a hand-mapped palette for high contrast can be replaced by one partner palette. The partner reaches the web only: the token document a native app reads names no partner, and no SwiftUI or Compose member reads the platform's contrast setting. An iOS app that wants it loads a second token document, admitted with the partner palette, and installs it while `colorSchemeContrast` is `.increased` (`docs/native.md`).

  **The base type size stays 16px.** A system document's `overrides.type.base` is refused with its reason: the 16px base is the text-entry floor that stops iOS zooming the page on focus. A steeper `type.ratio` gives smaller `sm` and `xs` steps.

  **Admission reports a hairline in ΔL.** A failing border, underline or focus pairing now reads `reached ΔL 0.031, floor is 0.04` rather than an Lc measured against a floor of 0.

- 1b900d8: A toast tells its owner when it leaves, its tone sets how long it stays, a success notice leaves on its own, and the registry publishes Toast as each framework ships it.

  **`onDismiss` on a toast.** `toast()` takes `onDismiss`, called once when the toast leaves for a reason other than its owner's: the reader dismissed it, its time ran out, `toast.dismiss` closed it, or newer toasts evicted it. Removing a toast and updating it in place do not call it. Every framework's `toast()` takes it, because every foundation's store is the engine's. A declared Toast in Vue, Svelte, Solid and Angular emits `dismiss` (`@dismiss`, `onDismiss`, `(dismiss)`), and `PMToast` on iOS and Android calls `onDismiss` when its card leaves by its close button, a swipe, the escape gesture or its time.

  **A toast takes its lifetime from its tone.** The store every web framework shares gives a toast whose call sets neither `retained` nor `durationMs` its tone's lifetime. A `danger` or `warning` toast is retained and pinned: it stays until it is dismissed or removed, and newer toasts do not evict it. A `success`, `info` or `neutral` toast leaves after `TOAST_DEFAULT_DURATION_MS` and may be evicted, as every toast did before. So `toast.danger(…)`, `toast.warning(…)` and `toast.promise`'s error face now stay until the reader dismisses them; a call that wants the old five seconds passes `durationMs: TOAST_DEFAULT_DURATION_MS`. A call that sets either option keeps what it sets. `ToastNotice` and a declared `Toast` in Vue, Svelte, Solid and Angular follow the same rule, so a `danger` or `warning` notice stays until it is resolved or dismissed, as every notice did before, and a `success`, `info` or `neutral` notice now leaves on its own. A screen that kept a success notice on screen with a button whose only job was to dismiss it can delete the button. `ToastNotice` also takes `onDismiss`, so a screen can clear the state that renders a notice once the notice has left; unmounting a notice does not call it. A notice that must stay whatever its tone takes `dismissible={false}`. `PMToast` on iOS and Android takes the same lifetime from its tone when its props set neither `retained` nor `durationMs`: a native danger or warning toast now stays until it is dismissed, and one that should leave passes `durationMs: 5000`.

  **A notice with nowhere to show warns in development.** A `ToastNotice` rendered while no `ToastHost` or `Toaster` is mounted logs a warning naming it, because nothing draws its toast. A declared `Toast` in Vue, Svelte, Solid and Angular logs the same warning when no `Toast.Viewport` is in the document once it has mounted. The usual cause is an error boundary whose fallback renders outside the viewport: mount `ToastHost`, or `Toast.Viewport`, outside the boundary.

  **The registry and the system card publish Toast's real API and every compound part.** Each component carries `parts`, every compound part its export carries with the part's props (`AppShell.NavItem`, `AppShell.NavGroup`, `AppShell.UserCard`, `Dashboard.Panel`, `Avatar.Group`, `Table.Head`, `Table.Body` and `Table.Foot` among them, which the card left out), and `exports`, the member's other callable exports (Toast's `toast`, `ToastHost`, `ToastNotice` and `ToastViewportTarget`; Tooltip's `TooltipProvider`; FormField's `ToastFormField`). The React card lists Toast as `toast()` with its options and shorthands beside the components a screen mounts, rather than as a `<Toast>` with props; another framework's card lists the parts its shell ships, `Toast.Viewport` included. Toast's purpose reads "Notifications that report the outcome of an action" in place of "The toast viewport". A card rendered for `ios` or `android` lists a member's props and the parts its native contract carries, and none of React's exports: SwiftUI's and Compose's Toast is a member whose props are the options.

  **The spec-staleness law reads every compound part.** `@polymorph/rules/spec-api` compares each part a member's export carries with its spec, reading the parts with `compoundParts`, the function the registry's `parts` come from, in place of the hand list `COMPOUND_PARTS`, which is removed. A part's props table goes in `## API` under a `Component` column, or under a heading with the part's name (`## AppShell.NavItem`).

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/rules@1.0.2

## 1.0.2

### Patch Changes

- 192c31c: `polymorph update` keeps what the application imports, follows a renamed system, and respects an application that installs its own themes.

  **A vendored member the application imports stays.** A member that came along with another one, and that the members in `polymorph.json` no longer bring, was deleted by `update` even when the application imported it by path. `update` now reads the application's source outside the vendored directory. A member whose source it imports, by a relative path or by an alias that names the vendored directory, is added to the manifest's `components` with a note, so it stays and keeps being updated. Any other vendored file the application imports, and each vendored file a kept one imports, is kept and reported, under `--force` too, until the import is removed.

  **A renamed system moves to its new name.** The registry publishes `theme.renamed`, which maps each system and palette the catalogue shipped under another name to the name it has now: `shadcn` is `plain`, `fluent` is `flint`, `ios` is `pebble` and `macos` is `desktop`. `update` moves an install recorded under an old name to the new one: the manifest names it, its document is written, and the old document is deleted where it is as installed and kept where you edited it. The note names the system your code should use now. `polymorph add theme:shadcn` suggests `theme:plain`.

  **`"appInstallsThemes": true` in `polymorph.json`** tells `add` and `update` that the application installs its themes from a module of its own. They then leave the entry as it is, where each of them used to add the `installThemes()` import and call back.

  **The lint fragments name a token without a vendored system.** An install whose theme sheet holds no pairing, because the application builds its theme at run time or vendors a palette alone, wrote `VALUES = {}`, and a report named only the token family. Its fragments now carry the registry's token values for `plain`, the system `polymorph init` defaults to, and their header says whose values they are.

## 1.0.1

### Patch Changes

- 700e130: The registry describes every framework and platform the vocabulary renders in, and names the split packages.

  **Breaking.** A component's `origin` is `installed` or `vendored`: `installed` replaces `core` in `registry.json` and in its JSON Schema. Replace `'core'` with `'installed'` wherever you read or filter on `origin`. `version` is read from `@polymorph/react`, the package every vendored React member imports, and the package ranges name `@polymorph/engine`, `@polymorph/react`, `@polymorph/react-ui` and `@polymorph/rules` where they named `@polymorph/core`, `@polymorph/ui` and `@polymorph/lint`.

  **Platforms.** Every member and ladder primitive has a `platforms` entry for `web`, `ios` and `android`, read from `design/platforms/*.json`: `native`, `adapted` (with `as`, how it renders) or `absent` (with a `reason` and a `substitute`). The build refuses a map that fails the platform law. `renderSystemCard(registry, { platform })` renders the vocabulary as it exists on one platform: absent members left out, adapted ones saying how they render.

  **Frameworks.** `frameworks` is `react`, `vue`, `svelte`, `solid` and `angular`, and every member and primitive has a `frameworks` entry for each, read from `design/frameworks/*.json` (React has no file: every member is native there). A member native in a generated framework publishes `frameworks.<name>.shell`, what an install of it copies there, `vendor.frameworks` names each framework's tree, and `vendor.frameworks.<framework>.packages` ranges that framework's foundation, its vocabulary and the packages its members import, read from that framework's own manifests. `packages` ranges React's packages, the engine, the rules and the fonts. `renderSystemCard(registry, { framework })` writes the card for that framework: its install paragraph, how a prop reads there, and only the members it ships. Exports: `FRAMEWORKS`, `MAPPED_FRAMEWORKS`, `FRAMEWORK_NAMES`, `FRAMEWORK_EXTENSIONS`, `FRAMEWORK_VOCABULARY`, `FRAMEWORK_FOUNDATION` and `frameworkOfPath`, and `@polymorph/registry/frameworks` for a browser.

  **More.** Each member carries its parsed behaviour contract (`behaviour`), and `@polymorph/registry/behaviour` exports the grammar. `vendor.recipes` says where an install copies a member's recipe. The system card has a section on frameworks and platforms: which web frameworks render the vocabulary, which native toolkits, and how an agent picks one. The registry exports `PUBLISHED_NAMES` and `PUBLISHED_REGISTRY`, the registry names `scripts/publish-packages.mjs` and `polymorph init` both read.

- Updated dependencies [700e130]
  - @polymorph/rules@1.0.1

## 1.0.0

The first versioned release. Earlier history is in git.
