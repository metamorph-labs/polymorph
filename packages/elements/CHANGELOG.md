# @polymorph/elements

## 1.0.31

### Patch Changes

- Updated dependencies [305f2d5]
  - @polymorph/engine@1.0.31
  - @polymorph/solid@1.0.31
  - @polymorph/recipes@1.0.31

## 1.0.30

### Patch Changes

- 7727e7c: Stepper takes `variant`. `'steps'`, the default, draws the steps as before. `'segments'` draws one
  bar per step in a row, equal widths, filled through the active step, with an errored step's bar in
  the danger tone, and no numbers, labels or connectors. It suits a dialog or a page whose title
  already names the step. A segments Stepper is one progress bar to assistive technology: its value
  runs from 1 to the step count, and its value text is the active step's label and the clause
  `spoken` writes ("Map fields, step 2 of 4, current"). It needs a `label`, which names the bar, and
  it takes no `onStepSelect` and no `orientation`: TypeScript refuses both. A steps Stepper takes
  `label` too, and it names the list.

  Dialog takes `trailing`, one short member at the end of the title's row and before the close
  button: a Badge, or a muted `Text` such as a step counter ("2/3"). The title wraps before the
  trailing member narrows, the row keeps the title's height, and the trailing member is no part of
  the dialog's accessible name. A Dialog without it draws as before.

  On iOS and Android, `PMStepper` draws the segments with the platform's bar, as one progress element
  named by `label`, and `PMDialog` draws `trailing` after the title on its first baseline.
  `PMStepperProps` takes `variant` and `label` last. `PMDialogProps` takes `trailing` before
  `children`, because `children` comes last in every contract so a view builder or a composable
  lambda can trail (`docs/native.md`). A Kotlin call that passes every argument by position must
  name `trailing` or `children`: the argument in `children`'s old place now reaches `trailing`. A
  call that passes `children` as a trailing lambda is unchanged, and so is every Swift call, which
  names its arguments.

- Updated dependencies [624b5f3]
- Updated dependencies [041d318]
- Updated dependencies [7727e7c]
  - @polymorph/recipes@1.0.30
  - @polymorph/engine@1.0.30
  - @polymorph/solid@1.0.30

## 1.0.29

### Patch Changes

- Updated dependencies [3ef6f30]
  - @polymorph/engine@1.0.29
  - @polymorph/solid@1.0.29
  - @polymorph/recipes@1.0.29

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
  - @polymorph/recipes@1.0.28
  - @polymorph/solid@1.0.28

## 1.0.27

### Patch Changes

- b9251ad: A Solid member no longer leaves computations that are never disposed. A prop the caller gives
  as a conditional expression is read through a memo, and a member read it outside any owner:
  in a `watchEffect` run, in an event handler, in a callback after a promise, and when the agent
  bridge read the member's state. Each such read made a memo that stayed subscribed to the
  caller's signals, and a development build warned `computations created outside a createRoot`.
  A `watchEffect` run is now owned by its member, and a prop read outside an owner is read inside
  a root disposed at once.

  React's ContextMenu names its menu by the surface it opened from, in the popper and in the
  sheet, as the other web renderers do. React's Select and MultiSelect name the list in the sheet
  from its first render when a `<label for>` names the field.

  An Angular member that is destroyed emits nothing. Combobox reported its blur in a timer, and
  RichTextInput reported focus leaving after its field was removed, each after Angular had
  destroyed the output (NG0953). `followFieldFocus` reports no leave after it is stopped.

  The elements' render queue leaves out an element that has left the document. WebKit orders such
  an element against the document by an order of its own, so a part could render before the
  member that adopts it and warn that it is outside that member.

  DataTable measures its columns in a frame only while it is in the document, and the range
  calendar's Escape cancels a span only while its grid is in the document, in the Vue, Svelte,
  Solid, Angular and elements renderings.

  BarChart in `mode: "diverging"` warns that its data is all one sign only when the data the
  application gave is, not when a reader hides one side in the legend.

  A states fixture entry may name the development warnings it provokes in `warns`, and
  `@polymorph/conformance/warnings` lets a test expect them: each is kept off the console, and the
  test fails if one does not come.

- Updated dependencies [950fc35]
- Updated dependencies [b9251ad]
- Updated dependencies [a319300]
  - @polymorph/engine@1.0.27
  - @polymorph/recipes@1.0.27
  - @polymorph/solid@1.0.27

## 1.0.26

### Patch Changes

- 9ef4704: Each package's manifest names its type declarations in a top-level `types` field as well as in
  `exports`, so a registry's page and a tool that reads only that field report the types the package
  ships.
- Updated dependencies [9ef4704]
  - @polymorph/engine@1.0.26
  - @polymorph/solid@1.0.26
  - @polymorph/recipes@1.0.26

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

- a14f47f: A page can run under a strict Content Security Policy, and `docs/content-security-policy.md` says
  what each directive needs. `prepaintScriptHash(options)` returns the `'sha256-…'` source of the
  script `prepaintScript(options)` builds, and `prepaintHash(options, root)` from
  `@polymorph/engine/vite` that of the script the theme plugin inlines, for a host that sends one
  policy for every request. `installThemeCSS` and `appendThemeCSS` take `{ nonce }` and write it on
  the `<style>` they add; with none given, they take the nonce of `<meta property="csp-nonce">`,
  which Vite writes when `html.cspNonce` is set. Nothing changes for a page without a policy.
- 66f18ac: `@polymorph/engine` re-exports the theme engine by name instead of whole, and every name it
  exported before is still exported. The theme engine's own workings, such as `MAX_NUDGE`,
  `SWIFT_GENERATOR`, `generateRamp` and the schemas of a document's parts, are now marked
  `@deprecated`, so an editor strikes them through: they were public only because the whole theme
  package was re-exported, and a later major release removes them. A name the theme engine adds is
  no longer public by accident. Each foundation re-exports the engine whole, so the same names are
  marked there. Code that uses one of the deprecated names keeps working; move to the documented
  functions (`admitTheme`, `resolveTheme`, `emitThemeCSS`, `emitTokenDocument`) where you can.
- 2694e60: `List.Item` takes a row's actions: `leadingActions` and `trailingActions`, each a list of
  `ListItemAction` (`{ id, label, icon?, tone?, disabled?, onSelect }`), and `actionsLabel`, the
  name of the control that lists them (`More actions for <title>` by default). A row with an action
  draws a "More actions" menu in its end box, after `trailing`, that lists every action, leading
  first. On a touch screen a sideways swipe on the row shows the first three enabled actions of the
  edge it uncovers, and a press on one runs it. A full swipe runs nothing. A row without actions
  renders as it did. The engine exports the swipe as `attachSwipeActions`, with `swipeTrayActions`,
  `listActions` and `runListAction`. An agent reads every row's actions in the List's `actions`
  state and runs one with `run`; a `danger` action asks a person first. On a page with no build,
  `<poly-list-item>`'s actions without an `onSelect` dispatch `poly-leading-actions-select` and
  `poly-trailing-actions-select`, because the row's own `onSelect` is `poly-select`. On iOS the
  actions are the platform's swipe actions with a context menu and VoiceOver's actions, and on
  Android a swipe shows them, with a long-press menu and TalkBack's actions; neither runs an action
  on a full swipe.
- 0d7f4a2: Each package's page on npmjs.com now opens with the name it is published under, the
  `npm install` line with the `@polymorph/` alias the docs' imports use, a short example, the
  framework version it needs, and links to https://polymorph.dev and `docs/consuming.md`. What is
  about building and testing the package in the repository follows, under a heading that says so.
  Every package names https://polymorph.dev as its homepage. `@polymorph/react-ui`'s description
  says it ships compiled JavaScript, and `@polymorph/elements-ui`'s README says jsDelivr and unpkg
  serve its no-build files at each release. Nothing in the packages' code changed.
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
- Updated dependencies [bfca0ca]
- Updated dependencies [f902a71]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [c5145ef]
- Updated dependencies [a8950ae]
- Updated dependencies [39ffb81]
- Updated dependencies [66f18ac]
- Updated dependencies [7b2edff]
- Updated dependencies [3832ed8]
- Updated dependencies [82fc85c]
- Updated dependencies [5519ee3]
- Updated dependencies [3302ae7]
- Updated dependencies [77ef67c]
- Updated dependencies [c5145ef]
- Updated dependencies [2694e60]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [0d7f4a2]
- Updated dependencies [ef51ccb]
- Updated dependencies [2a81c1a]
- Updated dependencies [56b2096]
- Updated dependencies [3c83bb4]
- Updated dependencies [2e1f556]
- Updated dependencies [c5145ef]
- Updated dependencies [dcbb3ae]
- Updated dependencies [c5145ef]
- Updated dependencies [4e00601]
  - @polymorph/engine@1.0.25
  - @polymorph/recipes@1.0.25
  - @polymorph/solid@1.0.25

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
  - @polymorph/solid@1.0.24
  - @polymorph/recipes@1.0.24

## 1.0.23

### Patch Changes

- cc20dc6: The `collapse` pattern has a `resize` mode, which moves a wrapper from one natural height to the
  next on `surface` × `standard` with no content fade, and the `autoheight.resize` binding uses it.
  `CollapseMotion` gains `snapBelowPx`, the change in pixels below which a resize lands at once
  (`4` in `resize`, `0` in the other modes). The engine's root exports `followHeight`, AutoHeight's
  measuring and animation, which every foundation re-exports.
- d37bbe7: A new motion pattern, `swap`, for content that changes in place in a control-sized slot. The old
  content leaves as a copy, `aria-hidden` and inert, fading out over the control exit duration as it
  rises by the `sm` distance, while the new content rises into the same slot over the control
  duration, starting halfway through. A glyph's slot is one grid cell, so it keeps the wider of the
  two while both show and takes the new width at once. A Button's label takes the new width from the
  first frame, with the old label drawn over it. No width is animated. Reduced motion keeps
  the fade without the rise, and the `none` temperament shows the change at once.

  - `swapContent(slot, value, ...cue)` in `@polymorph/engine` (and every foundation's root) runs it
    from the motion tokens, with no motion data, so a member that calls it does not bundle the motion
    engine. `resolveBinding` resolves the three new `swap` bindings as `SwapMotion`, a seventh
    shape, exported with the other motion types.
  - `button.label`: a Button's label swaps when it changes in the same update as `loading` (Save,
    Saving, Saved). Any other change of the label shows at once. The label is now a slot holding
    its text, and the leading glyph is a slot too; both look the same at rest.
  - `codeblock.glyph`: CodeBlock's copy control swaps its glyph between `copy` and `confirm`, both
    ways.
  - `toolcall.status`: ToolCall's status glyph swaps when the status changes, the old glyph leaving
    in its own colour. A status glyph drawn with the call no longer fades in.
  - The motion convention gains a `swap` class, the slot's one grid cell. The recipes lose the
    `code-block-swap` and `pm-tool-call-status` keyframes.

  The native members are unchanged.

- Updated dependencies [cc20dc6]
- Updated dependencies [cc20dc6]
- Updated dependencies [4d44413]
- Updated dependencies [d37bbe7]
  - @polymorph/engine@1.0.23
  - @polymorph/solid@1.0.23
  - @polymorph/recipes@1.0.23

## 1.0.22

### Patch Changes

- Updated dependencies [539a6e9]
- Updated dependencies [c3eeb2b]
- Updated dependencies [803d304]
- Updated dependencies [c15f4df]
  - @polymorph/recipes@1.0.22
  - @polymorph/engine@1.0.22
  - @polymorph/solid@1.0.22

## 1.0.21

### Patch Changes

- Updated dependencies [2014e64]
- Updated dependencies [997f59f]
- Updated dependencies [45dcd2d]
- Updated dependencies [95cfc9a]
- Updated dependencies [bb66b73]
- Updated dependencies [0c96ed7]
- Updated dependencies [873f8f4]
- Updated dependencies [bb66b73]
- Updated dependencies [45dcd2d]
- Updated dependencies [c1c0b14]
- Updated dependencies [f1dc0c2]
- Updated dependencies [f1dc0c2]
- Updated dependencies [5979afe]
- Updated dependencies [bb66b73]
- Updated dependencies [997f59f]
- Updated dependencies [f32f180]
- Updated dependencies [0c96ed7]
- Updated dependencies [1083124]
- Updated dependencies [d0eeeba]
  - @polymorph/recipes@1.0.21
  - @polymorph/engine@1.0.21
  - @polymorph/solid@1.0.21

## 1.0.20

### Patch Changes

- 914864d: CodeBlock takes an optional `language` (`'ts'`, `'python'`, a fence's info string) and draws the
  code's comments, keywords, strings, numbers, function names and punctuation in the theme's code
  colours. Diff's `lines` form takes the same `language`, ToolCall takes `inputLanguage` for a
  string input, and Markdown and RichTextContent pass a fenced block's language on. A CodeBlock
  with no `language`, or with one the system does not highlight, draws exactly as before.

  The code colours are roles every pairing already has: a comment in `text.muted`, a keyword in
  `danger.text`, a string in `success.text`, a number in `warning.text`, a function's name in
  `info.text` and punctuation in `text.secondary` (`CODE_COLORS` and `CODE_TOKEN_KINDS` in the
  theme). The contrast law holds each on the code surface, so a pairing emits no new custom
  property.

  `@polymorph/engine/syntax` is the highlighter, and each foundation re-exports it:
  `codeLanguage`, `loadCodeLanguage`, `codeTokens`, `codeLines` and `CODE_LANGUAGES`. The
  tokenizer and each language's grammar are fetched the first time that language is asked for, so
  a page that never sets `language` loads neither. The first render is plain, on the server and in
  the browser, and the colours arrive when the grammar does. `useCodeTokens` in `@polymorph/react`
  is the hook the React members read the runs with.

  On iOS and Android, `language` and `inputLanguage` are in the contracts and draw nothing: the
  native members draw code in one colour.

  In Vue, a CodeBlock's code no longer starts with the template's indentation.

- d6d223e: An `Icon` is `flex: none`, so in a flex row it keeps its token size. Beside text that wraps, an
  icon could shrink to a few pixels and no longer read as the same mark as the rows around it.
- 287f7de: Two icon roles: `signout`, which ends the person's session (lucide's `log-out`), and `location`, a
  place such as an address or a store (lucide's `map-pin`). On iOS they draw
  `rectangle.portrait.and.arrow.right` and `mappin.and.ellipse`; on Android, `logout` (mirrored in a
  right-to-left layout) and `location_on`. `signin` is not the opposite of `signout`: it is the agent
  runtime's saved sign-in. The site's page for Icon now draws every role with its name.
- 41ba7b5: An Icon whose name is not an icon role draws an empty glyph instead of throwing, so one unknown
  name no longer takes the page around it down. Such a name is still a type error; it reaches an
  Icon only around the types, through a cast, data or an element's attribute. A development build
  warns once for each such name (`polymorph: Icon: "chart" is not an icon role…`). The engine
  exports `sayUnknownGlyph`, which each foundation's glyph gateway calls with its own glyph table and
  development warning, so a page that draws an icon does not ship the icon role data, and
  `sayUnknownIconRole`, which says the same of a name the role data lacks.
- 31e6f21: Where focus starts and returns in a modal surface (Dialog, ConfirmDialog, Drawer, Command,
  Lightbox, Tour):

  - Focus starts on the body's first tab stop, and a control with a negative `tabindex` is not one.
    A body that starts with a tab strip whose first tab is not the selected one, or a toolbar whose
    stop is not its first button, opens on the stop, where it opened on the first button.
  - A Dialog whose field takes focus as it mounts (`autoFocus`) returns focus to the control that
    opened it. In React, Solid and the elements it returned focus to the page's body. Drawer, and
    React's Command and Lightbox, read where focus returns in the same way.
  - A dialog opened from a command in a Menu, as a ConfirmDialog guarding a destructive command,
    returns focus to the Menu's trigger, and not to the control nearest where the command was.
    The engine's new `openedFrom` gives that control for the element that had focus.

- Updated dependencies [534dcbf]
- Updated dependencies [2b3d4f4]
- Updated dependencies [9f2e0e8]
- Updated dependencies [c533d41]
- Updated dependencies [d6d223e]
- Updated dependencies [0f14224]
- Updated dependencies [3fb034f]
- Updated dependencies [14409a2]
- Updated dependencies [e7279d5]
- Updated dependencies [10ea498]
- Updated dependencies [d6d223e]
- Updated dependencies [80cecda]
- Updated dependencies [d6d223e]
- Updated dependencies [25390f0]
- Updated dependencies [d6d223e]
- Updated dependencies [7cfba95]
- Updated dependencies [c2603f7]
- Updated dependencies [3bd5e6f]
- Updated dependencies [be42291]
- Updated dependencies [d8fbdb5]
- Updated dependencies [2a63c41]
- Updated dependencies [7fd622c]
- Updated dependencies [d6d223e]
- Updated dependencies [65d8aa1]
- Updated dependencies [580430e]
- Updated dependencies [914864d]
- Updated dependencies [18b7907]
- Updated dependencies [e3b1237]
- Updated dependencies [2ecaf72]
- Updated dependencies [b5ef618]
- Updated dependencies [879360f]
- Updated dependencies [aa78213]
- Updated dependencies [019a84e]
- Updated dependencies [d6d223e]
- Updated dependencies [a13c382]
- Updated dependencies [d7cc4f5]
- Updated dependencies [af516c0]
- Updated dependencies [2a5139a]
- Updated dependencies [ac7db46]
- Updated dependencies [d683eed]
- Updated dependencies [b2ffd88]
- Updated dependencies [91e2e44]
- Updated dependencies [d6d223e]
- Updated dependencies [73c129a]
- Updated dependencies [accb494]
- Updated dependencies [b2a0e3c]
- Updated dependencies [452e529]
- Updated dependencies [d6d223e]
- Updated dependencies [ffb1d31]
- Updated dependencies [d6d223e]
- Updated dependencies [287f7de]
- Updated dependencies [41ba7b5]
- Updated dependencies [8d7fdfd]
- Updated dependencies [8d7fdfd]
- Updated dependencies [1647dae]
- Updated dependencies [88cfb4b]
- Updated dependencies [d6d223e]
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
- Updated dependencies [d6d223e]
- Updated dependencies [8cd1852]
- Updated dependencies [a5790f7]
- Updated dependencies [d8890a6]
- Updated dependencies [0449025]
- Updated dependencies [d0c1320]
- Updated dependencies [c87f593]
- Updated dependencies [414f1f0]
- Updated dependencies [09e2b59]
- Updated dependencies [3d97085]
- Updated dependencies [3caa094]
- Updated dependencies [4db4e84]
- Updated dependencies [c8ed0d9]
- Updated dependencies [7d142f9]
- Updated dependencies [d6d223e]
- Updated dependencies [58936b0]
- Updated dependencies [eb439e6]
- Updated dependencies [d6d223e]
- Updated dependencies [48acb60]
- Updated dependencies [cf20468]
- Updated dependencies [aaaee98]
- Updated dependencies [4d1b622]
- Updated dependencies [d6d223e]
- Updated dependencies [ba75907]
- Updated dependencies [851879a]
- Updated dependencies [ba05429]
- Updated dependencies [6203ad6]
- Updated dependencies [da3ba20]
- Updated dependencies [56a5dce]
- Updated dependencies [2f4b2bb]
- Updated dependencies [eeedc3d]
- Updated dependencies [d0def88]
- Updated dependencies [f8c3b64]
- Updated dependencies [c339eed]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/engine@1.0.20
  - @polymorph/solid@1.0.20
  - @polymorph/recipes@1.0.20

## 1.0.19

### Patch Changes

- a61a8a5: `MultiSelect`'s open list has the field's own name on every web framework and as
  `<poly-multi-select>`. Inside a `FormField`, and under any `<label for>` that names the field, the
  list had no accessible name, because it took its name only from the `aria-label` or
  `aria-labelledby` the host passed. It now takes the field's `aria-labelledby`, else its
  `aria-label`, else the labels that name the field, which it refers to by id. A label with no id is
  given one the first time the list opens, and FormField's required mark is left out of the name, as it is
  left out of the field's. A host that passes both `aria-label` and `aria-labelledby` now hears the
  React list named by `aria-labelledby` alone, as the field is named and as the generated members
  already named it. Nothing to change in an app.

  `@polymorph/engine` exports `fieldLabelIds`, the ids of the labels that name a field, which every
  framework's member calls; each foundation re-exports it.

- Updated dependencies [27d84a9]
- Updated dependencies [de9bd89]
- Updated dependencies [2ddbed9]
- Updated dependencies [dc9a804]
- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
- Updated dependencies [a61a8a5]
- Updated dependencies [57dc0a9]
- Updated dependencies [c808441]
- Updated dependencies [9ae43eb]
  - @polymorph/engine@1.0.19
  - @polymorph/recipes@1.0.19
  - @polymorph/solid@1.0.19

## 1.0.18

### Patch Changes

- ee95409: **Every icon-only Button shows its label on hover and keyboard focus.** A Button with `iconOnly`
  shows its `label` in a bubble that looks like a Tooltip's: after the Tooltip's delay when the mouse
  rests on it, and at once when the reader moves focus to it with Tab or an arrow key. Touch, pen and
  focus a script gives after Enter or a press do not open it, so a Dialog that focuses its icon-only
  close button shows no tip there. It is a name tip, not a Tooltip: the bubble is hidden from
  assistive technology, adds no `aria-describedby`, and the button's name is unchanged. It is drawn
  in the top layer, so it shows over a Dialog, Drawer, Popover or Menu, takes no pointer events, and
  adds nothing inside or around the button. Escape closes the tip and nothing else, so a Dialog
  around the button stays open until the next Escape.

  SplitButton's chevron, CopyButton, AvatarButton and Pagination's arrows drawn as links show their
  names the same way. CopyButton shows none while its confirmation shows.

  A Button already inside a `<Tooltip>` is unchanged: it shows the Tooltip and no tip. A Tooltip
  around an icon-only Button that repeats only its label can be removed.

  The engine exports `nameTip(control, label, className)`, and each foundation re-exports it, for
  the members that call it. Button's recipe adds the `tip` class, which composes the Tooltip's
  `bubble`, and the Tooltip's trigger anchor carries `data-tooltip-part="trigger"`.

- 203668b: Text fields leave the keys an input method is handling to it. In TagInput, MultiSelect,
  InlineEdit, PromptInput, PhoneInput and ColorInput, the Enter that confirms a Japanese or Chinese
  candidate, including the one Safari sends after the composition has ended, no longer commits,
  toggles, saves or sends half-typed text. An Escape that abandons a composition no longer clears
  TagInput's or MultiSelect's text, cancels InlineEdit, or clears the query of the Vue, Svelte,
  Solid, Angular and elements Command. Inside a Dialog, that Escape still closes the Dialog, as it
  did before: the dialog's layer does not ask whether a composition is in progress. The engine
  exports the check as `composingKey`.

  Escape that clears TagInput's uncommitted text, clears a closed MultiSelect's text or cancels an
  open InlineEdit no longer closes a Dialog around the field as well; the next Escape closes it.
  The engine exports the hold as `holdFieldEscape`.

  TagInput's and MultiSelect's arrow keys between the field and the chips follow the writing
  direction: in a right-to-left page → moves back into the chips and ← forward to the field. The
  engine exports the key as `lineStartKey`.

  FileUpload and PromptInput move focus once the app has removed a file or an attachment whose
  remove control was pressed: to the next item's remove control, else the previous one's, else the
  dropzone or the field. Focus no longer falls to the page. The engine exports the rule as
  `focusAfterListRemoval`.

  In RichTextInput, Shift+Tab on an item of a top-level list moves focus out of the field and no
  longer turns the item into a paragraph, and after an Escape with nothing to close, the next Tab or
  Shift+Tab moves focus out from any list item without changing the text.

- Updated dependencies [b40ece2]
- Updated dependencies [b40ece2]
- Updated dependencies [b40ece2]
- Updated dependencies [b40ece2]
- Updated dependencies [de4a5d4]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [ee95409]
- Updated dependencies [b40ece2]
- Updated dependencies [4571e3b]
- Updated dependencies [53294c6]
- Updated dependencies [203668b]
- Updated dependencies [41606c8]
- Updated dependencies [b40ece2]
- Updated dependencies [ddbd1d4]
  - @polymorph/recipes@1.0.18
  - @polymorph/engine@1.0.18
  - @polymorph/solid@1.0.18

## 1.0.17

### Patch Changes

- a0081dc: A change to what an element's slot holds no longer renders the elements already in it again.
  Before, adding a node to a rendered element (a page's `append`, an htmx `beforeend` swap) disposed
  every `poly-*` element in the element's slots and rendered each again, so a field among them lost
  its text and its focus. Now the member reads the slot again and each element still in it keeps its
  rendering: only the nodes that arrived render, and only the ones that left are disposed.
  `PolyElement.observe` reports exactly those. An element that leaves a slot is disposed at once
  after a change the element makes itself (`removeChild`, `fillSlot`, a swap of its children), and a
  microtask later when its member stops reading the slot by itself (an overlay that closes).

  A slot that holds one element is now read by the member as a list of one, so a node added beside
  it goes after it, where Solid before took the element out of the document and put it back. A slot
  that holds one text is still read as the string. No member reads a slot's shape, so nothing it
  draws changes.

  `fillSlot(element, slot, nodes)` is new: it sets the nodes one slot holds, in order (`''` for the
  children, `'footer'`, `'empty-state.action'`), before the member renders or while it renders, on
  any element, a table's or a list's part included, in place of what the page wrote in that slot.
  `restore` puts back only what the page wrote.

  A member that throws no longer stops the elements around it. Before, an error a member threw as
  it rendered left the element's rendering and stopped the render queue, so the elements after it
  did not render. Now:

  - A member that throws as it first renders renders nothing, and the members around it render.
  - A member that throws as it updates (an effect that runs again when a prop changes) keeps what it
    had rendered, and the effect that threw stops updating.
  - Either way the element dispatches `poly-error` (`ERROR_EVENT`, which does not bubble) with the
    error as `detail`. Unless a listener cancels it, the error is reported as an uncaught error is,
    with `reportError`: `window`'s `error` event, which error monitors read, and the console.
  - An error a member's event handler throws (a click it handles) is unchanged: Solid calls the
    handler outside the member's rendering, so it is the browser's uncaught error, with no
    `poly-error`.

  A `poly-*` event now carries `args`, every argument the member called its callback with, beside
  `detail`, its first. A listener can tell a callback called with `null` (a Select cleared) from one
  called with nothing: `detail` is `null` for both, and `args` is `[null]` or `[]`.

- b33e18c: Each package's registry listing has `keywords`, which it had none of, and a description that
  names the Polymorph design system. A vocabulary's description says it holds the system's
  components for its framework. A search of the registry for a design system or for components in
  a framework matches the packages by those words. No file a consumer imports changes.
- 0619f1f: `RichTextInput` in Vue, Svelte, Solid and Angular, and as `<poly-rich-text-input>`, generated from
  one description and held to the React member's contract.

  - Its `toolbar`, `selectionActions` and `footer` functions are each framework's slot that takes
    an argument: a scoped slot in Vue, a snippet in Svelte, a function in Solid, an `ng-template` in
    Angular and a function property on the element. The argument is the field's handle.
  - An Angular output and an element's event carry one value, so `submit` there carries the
    document and not the handle; the slots receive the handle.
  - `@polymorph/engine` exports the keyboard of a toolbar with one tab stop (`toolbarKeydown`,
    `syncToolbarStop` and the functions beside them) and the places of a bar at the selected text
    and of a list at a token (`placeSelectionBar`, `followSelectionBar`, `placeTokenList`), which
    every framework's member calls. The React member calls the same functions.
  - `@polymorph/engine` also exports what makes a field of several parts behave as one control:
    `followFieldFocus` (focus entering and leaving the field as a whole), `followFormReset` and
    `focusOnLabelPress`.
  - A states fixture entry can select words once they are drawn: the Svelte foundation's `Held`
    takes `selects`, and the Angular foundation exports `selectOnce`.

- Updated dependencies [1f81f23]
- Updated dependencies [62e1f8b]
- Updated dependencies [529dfa9]
- Updated dependencies [b33e18c]
- Updated dependencies [f525c25]
- Updated dependencies [0619f1f]
- Updated dependencies [5dc8255]
- Updated dependencies [f673c3c]
  - @polymorph/recipes@1.0.17
  - @polymorph/engine@1.0.17
  - @polymorph/solid@1.0.17

## 1.0.16

### Patch Changes

- Updated dependencies [2f0ddd2]
  - @polymorph/engine@1.0.16
  - @polymorph/solid@1.0.16
  - @polymorph/recipes@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/engine@1.0.15
- @polymorph/recipes@1.0.15
- @polymorph/solid@1.0.15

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

- Updated dependencies [9b60a94]
  - @polymorph/engine@1.0.14
  - @polymorph/solid@1.0.14
  - @polymorph/recipes@1.0.14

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

- 56e7665: `@polymorph/elements` and `@polymorph/elements-ui` are new packages: the vocabulary as custom
  elements, for a page written in HTML with no build, a server-rendered template, or a page htmx or
  Turbo swaps. Each member is an element, `poly-` and its kebab name (`<poly-button>`,
  `<poly-tabs-content>`), that renders the generated Solid member into itself in the light DOM. The
  elements are a distribution of the Solid rendering, with its recipes and its behaviour, and add no
  decision of their own. They are published as `@metamorph-labs/polymorph-elements` and
  `@metamorph-labs/polymorph-elements-ui`, and `design/frameworks/elements.json` says which members
  they ship.

  A prop is an attribute in kebab case and a property in camel case: a boolean is present or
  `"false"`, data is a JSON attribute, a date or a time is ISO 8601 text, and a function, a render
  prop or a ref is a property set from script. A node prop is a child with `slot="name"`, and
  `<template slot="name">` gives text or several nodes. A child added to the element after it
  renders joins its slot, and `element.removeChild(child)` takes one out of its slot, wherever the
  member drew it; replacing every child renders the member again. A callback is the event `poly-<name>`
  (`poly-change`, `poly-open-change`), whose `detail` is its first argument; it bubbles, and a
  listener can hand the member a promise with `event.waitUntil`. A controlled prop follows the
  reader: after its change event the element sets its own property, unless a listener calls
  `preventDefault()`. A member that asks whether its event is heard learns it from a listener added
  to its element, or from `listens="name"`.

  An element draws no box: while it renders its member it carries the custom state `poly-host`, and
  `:state(poly-host)` is `display: contents`. A table's section, row and cell and a list's item are replaced in the
  document by the element they render. The elements need Chrome 125, Safari 17.4 or Firefox 126.
  Rendering is client-only, and the elements are not form-associated: each member's own input posts.
  `restore()` puts back the markup a page wrote before a page snapshot (`turbo:before-cache`,
  `htmx:beforeHistorySave`).

  A page with no build links `polymorph.css` and a theme sheet, runs `prepaint.js` first in
  `<head>`, and loads `polymorph.js` as a module script: it defines every tag at once and loads each
  member's code, a chunk of its own, the first time one of its elements renders, so a page with one
  Button loads Button and what it composes. `polymorph-all.js` loads every element in one file. Both
  export `restore`, `toast` and `loadAgentBridge` for the page's own module script, and read
  `<html data-agent>` as they load: without it nothing more is fetched; `on-call` registers the agent
  bridge's tools with the browser's WebMCP API and fetches the bridge on the first call, and
  `eager` fetches it at load (`docs/agents.md`). `polymorph.css` holds the base
  layer, every recipe with the forms that reach through an element, Icon's stylesheet, the host rule,
  and rules for an element that has not rendered: a closed overlay's content stays hidden, and a
  table's and a list's parts lay out as the elements they render. The files are in
  `@polymorph/elements-ui/dist/cdn/`, with a theme sheet per house pairing (`themes/<system>.css`).
  No public URL serves them, so `polymorph init --framework elements` copies them into the app's
  static directory with a theme sheet and an example page (`docs/consuming.md`). The files report an
  attribute an element cannot read, and each member's own warnings, in the console on every page,
  because nothing lints a page written in HTML.

  An app with a build imports one element's module (`@polymorph/elements-ui/controls/Button`) or
  every element (`@polymorph/elements-ui`). Each element's module brings its Solid member compiled
  with its recipe, and the base layer, Icon's stylesheet and the host rules through
  `@polymorph/elements`; Solid, Zag and the Solid foundation are dependencies, one copy each.

  A prop named as a method every element inherits has no property, so the method keeps working on
  the element, and its attribute sets it: Diff's `before` and `after` are attributes, and
  `diff.before(node)` is `ChildNode.before()`. A controlled prop the page never set leaves the member
  uncontrolled. `defineLazy` defines a tag before its member's code is loaded, and
  `@polymorph/elements/loader` holds what a page that defines every tag at once loads first.
  `@polymorph/elements/temporal` holds the codecs that read a date or a time, which the module of
  each member with one gives `define`, so the date library loads only with such a member. On a page
  that loads a member's code when one of its elements first renders, the property of a date or a
  time set before that code has loaded reads `undefined` until it has.

- Updated dependencies [d84171d]
- Updated dependencies [508275a]
- Updated dependencies [5334be0]
- Updated dependencies [73837b5]
- Updated dependencies [4dc0747]
- Updated dependencies [a4dc653]
- Updated dependencies [bcbaa92]
- Updated dependencies [2da1598]
- Updated dependencies [56e7665]
- Updated dependencies [ac64e4c]
- Updated dependencies [709d7b3]
  - @polymorph/engine@1.0.13
  - @polymorph/solid@1.0.13
  - @polymorph/recipes@1.0.13
