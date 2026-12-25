# @polymorph/spec

## 1.0.31

### Patch Changes

- 31ea7d4: `@polymorph/project` builds the operations for a screen's data as a designer gives it.

  - `addData`, `changeData` and `removeData` add an input or an action to a screen, rename it or
    give it another type wherever the screen reads it, and take out what nothing uses.
    `readDataKind` and `writeDataKind` turn a type into a kind a person picks (words, a number, one
    of a set, a list with fields) and back. `dataUses` says what uses each input.
  - `dataForProp`, `actionsForProp` and `typeForProp` say which data a prop takes where its element
    is, which actions an event can run, and the type new data for a prop is given.
  - `repeatElement`, `repeatFromWords` and `stopRepeating` draw an element for each item of a list,
    and `chooseElement`, `addCase`, `addCaseFrom` and `stopChoosing` draw one for a value of the
    screen's data. `removeDrawn` removes an element drawn either way.
  - A new operation, `element.setChildren`, writes an element's children whole, value forms included.
  - `@polymorph/spec/validate` exports `isTakenWord`, whether a language some screen is emitted in
    has taken a word, so no input is given it as a name.

- c5c5a81: A screen spec may hold what a design project adds, all optional: a lasting `id` on the screen,
  each element and each state (`^[a-z]+_[a-z0-9]{8}$`), the pairing it wears
  (`theme: { system, palette }`), the states it is designed in (`states: [{ id, name, data }]`, and
  an element's `states`, which shows it only in those), a placed block (`{ "$block": "<id>" }`)
  where an element goes and an asset (`{ "$asset": "<id>" }`) where a prop takes text. A spec valid
  before is valid still. The check holds an element's states to the declared states, a state's data
  to the declared data inputs, a block to a place where elements are drawn and an asset to a prop
  that takes text, and refuses one lasting id on two things.

  `lowerScreen(spec, { blocks, assets, state })`, on the new browser-safe `@polymorph/spec/lower`
  subpath, turns such a screen into the plain spec: blocks inlined, assets written as the text
  given, ids dropped, and each element shown by state drawn inside a `$when` on a `screenState`
  input. `lower` returns the same with each drawn element's lasting id and each path's place in the
  spec as written.

  Every emitter lowers first. `emitScreen` and `emitCheckedScreen` take `blocks` and `assets`, the
  emitted file's doc comment names the pairing, and a React, Solid, Vue, Svelte or Angular screen
  with states exports `<Name>States`, each state's data typed by the screen's props. A SwiftUI or
  Compose screen names the pairing and has no states constant.

- dbd6998: The check reads a screen's states' data against the types it fills: each state's value for an
  input against the input's type, and the value each prop is bound to against the prop's type,
  through an `$each`'s items. A `null` where an input or a field that may be left out takes no
  `null` is read as left out, and the emitted `<Name>States` constant leaves it out, so the constant
  satisfies the props it is typed by. Named data types are read from the vocabulary's optional
  `dataTypes`, which `SpecVocabulary` gains; the registry and the run-time vocabulary carry them.

  A structured object (`$object`) written where a prop takes something drawn, such as ChatThread's
  `empty`, is refused with the element to write in its place.

  The root entry's `validateSpec` and `checkSpec` read state data. `validateSpec` from
  `@polymorph/spec/validate` reads it when the caller passes `checkStateData` as the `stateData`
  judge, so a page that checks only what a model writes does not load the type reader.

  `@polymorph/spec/validate` exports the reader the check uses: `readDataType(type, dataTypes)`
  reads a printed type as the JSON values it takes (`DataShape`), `dataMisfit` says where a value
  does not fit one, `absentNulls` leaves out the nulls that stand for a field left out, and
  `admitsNull`, `typeAdmitsNull` and `describeShape` answer the rest.
  - @polymorph/rules@1.0.31
  - @polymorph/registry@1.0.31

## 1.0.30

### Patch Changes

- @polymorph/registry@1.0.30
- @polymorph/rules@1.0.30

## 1.0.29

### Patch Changes

- @polymorph/rules@1.0.29
- @polymorph/registry@1.0.29

## 1.0.28

### Patch Changes

- Updated dependencies [5a5b4cd]
  - @polymorph/rules@1.0.28
  - @polymorph/registry@1.0.28

## 1.0.27

### Patch Changes

- @polymorph/rules@1.0.27
- @polymorph/registry@1.0.27

## 1.0.26

### Patch Changes

- Updated dependencies [bb6dfc9]
- Updated dependencies [9ef4704]
  - @polymorph/rules@1.0.26
  - @polymorph/registry@1.0.26

## 1.0.25

### Patch Changes

- 364e9a2: A screen spec that writes an address whose scheme runs code or shows content the application did
  not write is refused when it is checked: `validate`, `emit` and `render` no longer accept
  `"href": "javascript:…"`, `data:`, `blob:`, `vbscript:` or any other scheme than `http:`,
  `https:`, `mailto:` and `tel:` in a link's target, a picture's or a recording's `src`, a poster or
  an avatar, nor an address that holds a control character. The fault names the prop and the lawful
  forms. Paths and bare names are left to the application, as before; the check of a screen drawn
  at run time (`@polymorph/screen`) keeps its stricter rule.
- 7d48e9f: The spec check, and `checkScreen` and `checkAnswer` with it, refuse two more mistakes. A binding
  whose input has a type the prop does not hold is a fault at the prop: a `number` bound to Text's
  `tone`, data bound to an event, or a callback input bound to a prop that holds data. A Card inside a
  Card, or inside a ListPage's body panel, is a fault at the inner Card, because cards do not nest;
  group inside the Card with a Stack, or give the ListPage `"body": "bare"`. A fault about a name or a
  value now offers the nearest lawful one, found by spelling and by what other systems call it
  (`Modal` → `Dialog`, `padding` → `p`, `red` → `"danger"`, `trash` → `delete`), and a variant ×
  tone fault names the tones each variant takes. An icon role in a structured object is reported at
  its field (`$.root.props.emptyState.icon`), as the run-time check reports an address there.
- 7d48e9f: A spec `validate` accepts is one `emit_screen` writes. `validate` with `spec` and `render_screen`
  now emit the screen for the framework, or for its native platform, and read it with the red rules,
  so a rule that reads the file as a whole, such as one opener on a page, refuses the spec there and
  not only at `emit`. Each report is given at the element of the spec it is about, or at its prop,
  and `emit_screen` returns the same placed `faults` when it refuses. `pnpm emit` prints the spec path
  beside the emitted file's line. `@polymorph/spec` exports the check as `checkSpec`.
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
- Updated dependencies [f902a71]
- Updated dependencies [62186f8]
- Updated dependencies [0b51c63]
- Updated dependencies [3832ed8]
- Updated dependencies [3302ae7]
- Updated dependencies [76d7e00]
- Updated dependencies [0d7f4a2]
- Updated dependencies [ea9e1de]
- Updated dependencies [2e1f556]
- Updated dependencies [4b27431]
- Updated dependencies [7d48e9f]
  - @polymorph/registry@1.0.25
  - @polymorph/rules@1.0.25

## 1.0.24

### Patch Changes

- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
  - @polymorph/registry@1.0.24
  - @polymorph/rules@1.0.24

## 1.0.23

### Patch Changes

- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
  - @polymorph/rules@1.0.23
  - @polymorph/registry@1.0.23

## 1.0.22

### Patch Changes

- 04dd289: A native screen spec takes a Badge with no children (a dot), and an input typed `12 | 24` binds
  TimeInput's `hourCycle`: a union of number literals maps to the member package's enum of those
  raw values, `PMTimeInputHourCycle` on iOS and Android.
- 284437b: The screen spec check refuses an Image with `width` and no `height`, or `height` and no `width`.
  Image reads the two together as the picture's ratio and ignores one alone, so such a screen drew
  the picture at a size its author did not ask for.
- 47cdd77: The screen spec check reads a prop typed by one of the vocabulary's named function types
  (TagInput's `countLabel` and `removedLabel`, Stat's `deltaLabel`, Stepper's and Command's
  `spoken`) as taking an action, as it reads TagInput's `removeLabel`. It used to read them as
  data and refuse the action a spec bound to them.
- Updated dependencies [0166d29]
- Updated dependencies [3d48182]
  - @polymorph/registry@1.0.22
  - @polymorph/rules@1.0.22

## 1.0.21

### Patch Changes

- @polymorph/rules@1.0.21
- @polymorph/registry@1.0.21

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
- 5445807: `pnpm emit:examples --check` holds every example app's emitted screens, found by a convention
  instead of a list: an example under `platforms/<platform>/Examples/`, `platforms/<platform>/examples/`
  or `apps/` keeps its specs in `Screens/` or `screens/`, and each spec's file is the one in the
  example whose emitter header declares its screen. The three demo apps' screens are held with no
  change to them.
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

- Updated dependencies [a9904b4]
- Updated dependencies [a1135e7]
- Updated dependencies [e3b1237]
- Updated dependencies [73c129a]
- Updated dependencies [97dd176]
- Updated dependencies [9fb9eb1]
- Updated dependencies [a050ef7]
  - @polymorph/registry@1.0.20
  - @polymorph/rules@1.0.20

## 1.0.19

### Patch Changes

- Updated dependencies [d67d9c6]
- Updated dependencies [6ed8546]
  - @polymorph/registry@1.0.19
  - @polymorph/rules@1.0.19

## 1.0.18

### Patch Changes

- 2186c5c: `emitCommand` is `pnpm emit` as a function: the arguments, the registry and the tree that holds the
  native member packages in, an exit code out. The checkout's `bin/emit.js` and the published tools'
  emitter both run it, so the two refuse and write alike.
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

- Updated dependencies [2186c5c]
- Updated dependencies [49eed56]
- Updated dependencies [ddbd1d4]
  - @polymorph/registry@1.0.18
  - @polymorph/rules@1.0.18

## 1.0.17

### Patch Changes

- 430b1b0: `isActionType` reads a type written inside many pairs of parentheses in time linear in its length.
  It removed one pair at a time before, so 20,000 nested pairs took seconds. Its answer for every type
  is unchanged: a test holds it to the earlier reading for every type the registry prints and every
  input type in `design/screens/`, and for random text of brackets and arrows.

  `stubFor` in `@polymorph/screen`, which says what a callback answers, now peels each `Promise<…>`
  around a return type once and answers by what is inside: `() => Promise<boolean | null>` answers a
  promise of nothing, where it answered a promise of `false` before. The words a tool prints for such
  a callback input (`render_screen`'s fills) change with it. No member's prop has such a type.

- a749193: **`validateSpec` takes any vocabulary that holds what it reads.** Its first parameter is typed
  `SpecVocabulary`: the members, the exception primitives and the icon roles, with the fields the
  validator reads of each (`SpecMember`, `SpecPrimitive`, `SpecProp`, `SpecPlatformEntry`,
  `SpecFrameworkEntry`). The registry is one. The run-time core's vocabulary table is another, so
  `checkScreen` in `@polymorph/screen` gives a page the registry's faults with no registry in it. A
  caller that passes a `Registry` changes nothing.

  `isActionType`, the rule that reads a type as a callback, is also exported from a new subpath,
  `@polymorph/spec/action-type`, which loads no validator. `@polymorph/spec/validate` still exports
  it.

- Updated dependencies [b33e18c]
- Updated dependencies [a749193]
  - @polymorph/rules@1.0.17
  - @polymorph/registry@1.0.17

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

- Updated dependencies [3ce48d6]
- Updated dependencies [eadf74f]
- Updated dependencies [860e60b]
  - @polymorph/rules@1.0.16
  - @polymorph/registry@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/registry@1.0.15
- @polymorph/rules@1.0.15

## 1.0.14

### Patch Changes

- Updated dependencies [9b60a94]
  - @polymorph/registry@1.0.14
  - @polymorph/rules@1.0.14

## 1.0.13

### Patch Changes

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

- Updated dependencies [d84171d]
- Updated dependencies [73837b5]
- Updated dependencies [56e7665]
- Updated dependencies [2da1598]
- Updated dependencies [56e7665]
  - @polymorph/registry@1.0.13
  - @polymorph/rules@1.0.13

## 1.0.12

### Patch Changes

- Updated dependencies [9f8c97f]
- Updated dependencies [96daa65]
- Updated dependencies [6119b46]
  - @polymorph/rules@1.0.12
  - @polymorph/registry@1.0.12

## 1.0.10

### Patch Changes

- @polymorph/rules@1.0.10
- @polymorph/registry@1.0.10

## 1.0.9

### Patch Changes

- @polymorph/registry@1.0.9
- @polymorph/rules@1.0.9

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
  - @polymorph/registry@1.0.8

## 1.0.4

### Patch Changes

- @polymorph/rules@1.0.3
- @polymorph/registry@1.0.4

## 1.0.3

### Patch Changes

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/rules@1.0.2
  - @polymorph/registry@1.0.3

## 1.0.2

### Patch Changes

- Updated dependencies [192c31c]
  - @polymorph/registry@1.0.2

## 1.0.1

### Patch Changes

- 700e130: Screen specs emit for every web framework, for SwiftUI and for Compose, and their code fields are each held to what they claim to be.

  **Breaking.**

  - An emitted React screen imports its members from `@polymorph/react-ui`, which is the value of `IMPORT_SOURCE`, where it imported `@polymorph/ui`.
  - `validateSpec` rejects four things it used to accept. **A binding that is an expression**: `{ "$": "items.map(…)" }`, `{ "$": "onSave()" }` and `{ "$": "items[0]" }` are faults; a binding is a declared input or a dotted path of names into one (`draft.subject`), and the rule is also a `pattern` in the published JSON Schema. **A `component` with more than two segments**: the name is matched whole. **An input `type` that is not one TypeScript type**: it is parsed by the TypeScript parser and must be a single type made only of type syntax; the browser-safe `@polymorph/spec/validate` subpath takes this check as an optional `judges` argument. **A `types` entry that is not an importable name**, a module key that holds a quote, backslash or space, and a structured object (`$object`) among children. Compute a value in the container and hand it in as an input. Every spec in `design/screens/` is unaffected.

  **Every web framework.** `emitScreen(spec, { framework, registry })` writes a Vue single-file component (`framework: 'vue'`), a Svelte component (`'svelte'`: a node-typed prop is a snippet, a callback a prop), Solid TSX that reads its inputs from `props` (`'solid'`), or an Angular standalone component module (`'angular'`: selector `app-<name>`, an inline template, every input a signal input, a node-typed prop projected through `ngProjectAs="[slot=…]"`). Validation checks every member against that framework's vocabulary first, and `MissingRegistryError` names the framework that needs the registry. `pnpm emit` chooses the framework from the output's extension (`.vue`, `.svelte`, `.ts`) or `--framework`. Exports: `SVELTE_IMPORT_SOURCE`, `SOLID_IMPORT_SOURCE`, `ANGULAR_IMPORT_SOURCE`, `angularScreenSelector`.

  **Native screens.** A spec's `platform` field names where the screen runs. A spec whose `platform` is `ios` or `android` is never emitted as web code: it emits SwiftUI (`.swift`) or Jetpack Compose (`.kt`), held to the native screen contract (`design/native/screen-contract.md`): a model, a record of actions and a stateless view, against the platform's member package. Validation refuses a member absent on the spec's platform, and, for a native spec, everything the screen contract forbids, each at its path.

  **Emission is checked and exact.** `pnpm emit` lints the emitted screen and writes nothing if a red rule refuses it, and a native screen is held to the contract's law. The emitter prints text so it cannot mean something else: `*/` in `purpose`, a `doc` or an exception's `because` does not end its comment; a string with a line break or a character reference is written as an expression; a text child keeps its spacing. A declared exception on the root element, a list of plain values in a prop, and a string containing a line break each emit a file that parses. Exports: `EMITTED_MARKER` (the words an emitted file's header carries), `emitCheckedScreen`, `BINDING_PATH` and the `SpecJudges` type. The package depends on `typescript`.

- Updated dependencies [700e130]
- Updated dependencies [700e130]
  - @polymorph/registry@1.0.1
  - @polymorph/rules@1.0.1

## 1.0.0

The first versioned release. Earlier history is in git.
