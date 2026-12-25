# @polymorph/screen

## 1.0.31

### Patch Changes

- c5c5a81: `createScreen` and `checkScreen` draw and check a screen a design project wrote. They take the
  design project's `blocks` and `assets` by id, and `state`, the id of the state to draw, which is
  the first the screen declares when absent; `update` takes all three. A placed block is drawn from
  its tree, an asset as the text given, and what another state shows as nothing in its place, so
  every path outside a placed block is the document's own. The state's data fills each input the
  host's data leaves out. A block or an asset the host does not give is a fault, and a fault inside
  a placed block is at the placement. Each `ScreenNode` carries its element's lasting `id`.
  `checkScreen` checks each state the screen declares, or `state` alone.
- dbd6998: A `null` in the host's data or a state's data, bound to an optional prop or an optional field of a
  structured object whose type takes no `null`, is drawn as no value, so the member draws its
  default rather than reading the null. A `null` the type takes, or one bound to a required prop, is
  handed on as before.

## 1.0.30

### Patch Changes

- 041d318: ChoiceCard takes three optional additions. Existing ChoiceCards draw as before.

  - `layout="inline"` draws an option's icon at the start of its label, centred on the label's
    first line, with the description under the label. The default, `stacked`, keeps the icon above
    the label. The layout never changes on its own: options without a description stay stacked
    until a screen asks for `inline`.
  - `minColumns` (1, 2 or 3) is the fewest columns the cards take however narrow the container,
    as Grid's `minColumns`. It is never more than `columns`: a larger floor is read as `columns`.
  - An option may take `brand` (`google`, `microsoft` or `github`) in place of `icon`. The option
    shows the provider's mark beside its name, in the provider's colours, at the icon's size and
    in either layout, decorative, so the option is still named by its label alone. A disabled
    option's mark is desaturated and faded, as on a disabled ProviderButton. `ChoiceCardOption` is
    now the union `ChoiceCardIconOption | ChoiceCardBrandOption`, both exported, so an option with
    both `icon` and `brand` does not type-check.

  The SwiftUI and Compose ChoiceCards take the same three: `minColumns`, `layout` and an option's
  `brand` (`PMBrandName`), drawn with ProviderButton's marks. A native option given both draws the
  brand.

## 1.0.29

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

## 1.0.27

### Patch Changes

- a319300: A run-time screen can load only the members and the generated vocabulary fragments its host admits.
  A React host selects tree-shakeable definitions from `@polymorph/react-ui/screen` with
  `createScreenMembers` and draws them with `SelectiveScreenView`; that selection is the view's
  default allowlist. `ScreenView` is unchanged: it draws any member map against the complete
  vocabulary, and a map from `createScreenMembers` too. `<poly-screen members="…">` loads the same
  selective metadata, and the complete vocabulary with no `members`. Streaming text updates are
  coalesced to one render per animation frame, and the final update still flushes at once. React
  member handles enter the agent registry only while a bridge exists, and name tips share one
  delegated page controller instead of listeners on each control.

## 1.0.26

### Patch Changes

- 9ef4704: Each package's manifest names its type declarations in a top-level `types` field as well as in
  `exports`, so a registry's page and a tool that reads only that field report the types the package
  ships.

## 1.0.25

### Patch Changes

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

- 0d7f4a2: Each package's page on npmjs.com now opens with the name it is published under, the
  `npm install` line with the `@polymorph/` alias the docs' imports use, a short example, the
  framework version it needs, and links to https://polymorph.dev and `docs/consuming.md`. What is
  about building and testing the package in the repository follows, under a heading that says so.
  Every package names https://polymorph.dev as its homepage. `@polymorph/react-ui`'s description
  says it ships compiled JavaScript, and `@polymorph/elements-ui`'s README says jsDelivr and unpkg
  serve its no-build files at each release. Nothing in the packages' code changed.
- 7d48e9f: The spec check, and `checkScreen` and `checkAnswer` with it, refuse two more mistakes. A binding
  whose input has a type the prop does not hold is a fault at the prop: a `number` bound to Text's
  `tone`, data bound to an event, or a callback input bound to a prop that holds data. A Card inside a
  Card, or inside a ListPage's body panel, is a fault at the inner Card, because cards do not nest;
  group inside the Card with a Stack, or give the ListPage `"body": "bare"`. A fault about a name or a
  value now offers the nearest lawful one, found by spelling and by what other systems call it
  (`Modal` → `Dialog`, `padding` → `p`, `red` → `"danger"`, `trash` → `delete`), and a variant ×
  tone fault names the tones each variant takes. An icon role in a structured object is reported at
  its field (`$.root.props.emptyState.icon`), as the run-time check reports an address there.

## 1.0.24

## 1.0.23

## 1.0.22

### Patch Changes

- 47cdd77: The screen spec check reads a prop typed by one of the vocabulary's named function types
  (TagInput's `countLabel` and `removedLabel`, Stat's `deltaLabel`, Stepper's and Command's
  `spoken`) as taking an action, as it reads TagInput's `removeLabel`. It used to read them as
  data and refuse the action a spec bound to them.

## 1.0.21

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

## 1.0.19

### Patch Changes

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

## 1.0.17

### Patch Changes

- 14d4d55: The run-time card (`runtimeCard`) says two things a measured run showed a model needs. A member
  that takes the four ARIA props lists them as `aria-*`, and the card says each is written under its
  own name and that no member has a prop named `aria`: a model that read `aria` in a member's line
  wrote a prop of that name, holding an object. The output contract says a control's name is used
  once in a screen, because two forms on one screen each named a field `email` and `values` holds
  one value for a name.
- 628200f: `@polymorph/screen` is a new package: what a host needs to draw a screen a model writes, at run
  time, with no build. The screen is a `polymorph-screen/1` document, the format `pnpm emit` reads.
  The package has no framework, no DOM and no dependencies:

  - `VOCABULARY` (`@polymorph/screen/vocabulary`): the members, their props, parts and lawful cells,
    generated from the release's registry.
  - `checkScreen(document, { framework, members })` (`@polymorph/screen/check`): the spec
    validator's faults, in a page or in Node, with no registry, and the faults the walk adds for
    the document: a member the host does not allow, an address that is not relative or `http:`,
    `https:`, `mailto:` or `tel:` (as text, or a flat list of text), a control's name two controls
    share or every object has, an input type or a key over its length limit, a callback input bound where no
    callback receives it, an element in a structured object's field that takes no node, and a
    document nested too deep to read. `ThirdParty` is allowed only where the host names it in
    `members`.
  - `parsePartial(text)` (`@polymorph/screen/partial`): the document a model's streamed answer holds
    so far, prose and a fenced `json` block included.
  - `createScreen(options)` (`@polymorph/screen/walk`): what a renderer draws from a document, the
    host's data and the vocabulary, with actions, controls that follow the reader, named values and
    faults. A callback input is handed by the prop or field it is bound to: where that prop's type
    returns nothing, it is an action the host is told of (`{ name, args, values, changed }`); where
    it returns a value, nothing is passed if it may be left out and a stub answers by that type if it
    is required, and the host is never told; anywhere else, the binding is a fault and nothing is
    passed. An element whose required data prop was never written, or was refused, is not drawn,
    with a fault that names the prop; a slot whose element is a fault leaves its page drawn, while a member that reads one element it
    requires (a FormField's child, a SettingsRow's `control`) is not drawn without it. A
    function in the host's data is never handed to a member as itself. `values` holds what each named control holds, on screen or not, its default or its empty value included, and `changed` names the ones the person chose. An element in a structured
    object is drawn only where the field's data type takes a node, and none at any depth below a
    field that takes data only. Each node's `key` holds a named
    control's name, so a renderer draws a renamed control afresh.
  - A document nests at most `MAX_DEPTH` (128) objects and lists, a declared input type is at most
    `MAX_TYPE_LENGTH` (500) characters, a key a document writes is at most `MAX_KEY_LENGTH` (100)
    characters, and a value reduced to JSON holds at most `MAX_JSON_VALUES` (100,000) values.
    `hostile.test.ts` feeds the core documents and host data written to break it (deep nesting, long
    strings, thousands of children, an unclosed fence, cyclic and shared data, input types and keys
    over their limits): none makes it throw, and for each kind it times, the larger of two sizes
    costs less than twenty times the smaller (eight times the size, for most kinds).
  - `runtimeCard({ framework, members })` (`@polymorph/screen/card`): the text a host puts in the
    model's system prompt: the members it allows, each with its props' types, the data types those
    props take with their fields, and the output contract.

- e7f8f9c: The run-time core holds a pager's `previousHref` and `nextHref` and an image's `srcSet` to the
  rule for an address, as it holds `href`, `src` and `avatar`. Each address in a `srcSet` is checked.
  `addressListFault` is exported beside `addressFault`.
