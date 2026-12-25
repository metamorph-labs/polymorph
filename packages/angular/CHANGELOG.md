# @polymorph/angular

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

## 1.0.26

### Patch Changes

- 9ef4704: Each package's manifest names its type declarations in a top-level `types` field as well as in
  `exports`, so a registry's page and a tool that reads only that field report the types the package
  ships.
- Updated dependencies [9ef4704]
  - @polymorph/engine@1.0.26

## 1.0.25

### Patch Changes

- 8ec7a29: The Angular foundation no longer depends on `@zag-js/dom-query` or `tslib`, and the Angular
  vocabulary no longer depends on `tslib`: neither package's build imports them. An Angular app
  keeps its own `tslib`, which Angular's build needs.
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
- c5145ef: The Svelte and Angular foundations' `normalizeProps` give an SVG attribute a machine names as
  React does its DOM name from one table: `viewBox`, `preserveAspectRatio`, `pathLength` and the
  other names SVG keeps in camelCase stay as they are, and a presentation attribute is hyphenated
  (`strokeWidth` is `stroke-width`). Svelte's lower-cased all but two of them and Angular's kept
  React's spelling of the presentation attributes, so neither drew them. The engine exports the
  table as `SVG_ATTRIBUTES` and the lookup as `svgAttributeName(name)`.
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
- Updated dependencies [4d44413]
- Updated dependencies [d37bbe7]
  - @polymorph/engine@1.0.23

## 1.0.22

### Patch Changes

- Updated dependencies [539a6e9]
- Updated dependencies [c3eeb2b]
- Updated dependencies [803d304]
  - @polymorph/engine@1.0.22

## 1.0.21

### Patch Changes

- 1083124: `VideoPlayer` plays one video with the player's own controls on a bar over the bottom of the
  picture: play and pause, a scrubber that shows what the browser holds, mute and volume, captions
  from WebVTT tracks in the locale's language, and full screen where the page can fill it. The bar
  fades while the video plays and the pointer rests, and stays while the keyboard is in the player.
  Space and K play and pause, the arrows seek and change the volume, and M, C and F mute, show the
  captions and fill the screen. Starting one player pauses any other VideoPlayer or AudioPlayer.

  The engine's video conventions (`videoKey`, `captionTrackIndex`, `followCaptions`,
  `bufferedEnd`, `volumeText`, `canFillScreen`, `fillsScreen`, `toggleFillScreen`) decide these
  once for every renderer. Five icon roles are new in every foundation: `volume`, `muted`,
  `captions`, `fullscreen` and `fullscreen-exit`.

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

- b284182: Each Angular member's `styles` are minified, as an application's Vite build minifies a stylesheet.
  The Angular CLI adds a library component's `styles` to the application's JavaScript as the library
  wrote them, so the recipes' comments and whitespace shipped in every Angular application. The
  rules are the same; a page that draws one Angular Button ships about 9 kB less gzipped JavaScript.
- 534dcbf: `PageTransitions`, the provider an application mounts once, takes the application's router:
  `onNavigate` in React, Svelte and Solid, `@navigate` in Vue, `(navigate)` in Angular. A member that
  routes its clicks and has no `onNavigate` of its own hands a click that would navigate this tab to
  it, in place of the browser; a member's own `onNavigate` still wins, and with neither the browser
  follows the link. In React every member that routes through the shared click handler reads it
  (Link, `AppShell.NavItem`, Card's link, `List.Item`, SectionNav, a Breadcrumbs crumb). In Vue,
  Svelte, Solid, Angular and the elements, `AppShell.NavItem` reads it. The engine exports
  `provideAppNavigation` and `appNavigation`, through which the provider gives it.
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

- 2ecaf72: ConversationPage keeps its thread and composer when the aside arrives, leaves or moves between
  the split and the drawer: a draft the application does not hold, the focus in the composer and
  the thread's scroll position stay. The page's body is always a SplitPane, and a SplitPane whose
  `end` holds nothing (`null`, `undefined` or a boolean in React, an empty `end` slot elsewhere)
  draws its start pane alone, with no separator, filling the split. Its floors are measured again
  when the separator arrives. In the Angular foundation, `watchMeasured` compares a watched list
  value by value, so an effect that watches several values, one of them read from a slot, runs when
  one of them changes and not after every render.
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
- 35c0818: More members move as `design/motion/motion.md` binds them, the same way on every web renderer.
  Each motion is still instant at the `none` temperament and under reduced motion.

  - `Switch`'s thumb springs to its new place on the `switch.thumb` spring. It used to ease on a CSS
    transition, which starts again from rest when a person toggles the switch mid-move; the spring
    carries its speed into the reversal. In a right-to-left page an on Switch holds its thumb at the
    track's left end; it used to sit past the track's right edge.
  - `Tabs`' rule springs to the current tab on the `tabs.indicator` spring in the Vue, Svelte, Solid,
    Angular and element renderers, as React's does. It used to ease on the transition Zag's machine
    writes, which the recipe now turns off.
  - `Checkbox`'s indeterminate dash pops in and fades out as the tick does, and a change between
    tick and dash pops the new glyph in. An indeterminate box that was unchecked used to fade out a
    tick. The glyph is drawn inside a new `span` in the indicator.
  - `Carousel`'s current dot widens and narrows on the state-feedback timing. A composed colour
    transition used to replace the dot's own, so the width changed at once.
  - `AppShell`'s rail folds as `appshell.sidebar` binds it: the rows' words fade out over half the
    column's move, then the column narrows and each glyph and the avatar move with it. Opening,
    the column widens with them and the words fade in over the last half of its move. The words
    used to vanish at once, and the glyphs jumped to the middle of a rail that had not narrowed
    yet. Under reduced motion the words still fade and the column changes width at once; it used
    to animate. A rail drawn folded or open does not move.
  - A toast that slides into a gap starts where it is on screen after the window has been resized
    since the last change. It used to start from where it was drawn before the resize.

  `@polymorph/engine` exports `followPlace(mark, binding)` from its root, which springs an
  always-present mark from where it is on screen to the place its stylesheet or machine gives it.
  It is not for application code.

- 5e97eb7: Members that drew a change with no motion now move as `design/motion/motion.md` binds them, on
  every web renderer. Each motion is still instant at the `none` temperament and under reduced
  motion, and nothing moves on a member's first draw.

  - `SegmentedControl`'s chip slides from the segment it left to the one chosen, at the surface
    duration (the new `segmentedcontrol.chip` binding). `ModeSwitch` and `ArtifactPane`'s switch
    take it with the track. A change during the slide starts from where the chip is on screen.
  - `Checkbox`'s check, `RadioGroup`'s dot and `ChoiceCard`'s glyph fade out at the control exit
    duration when the choice is undone. They used to disappear at once while their enter played.
  - `Banner`'s close button plays `Alert`'s departure: the words fade, then the row closes.
    `onDismiss` now runs once the row has closed, not on the press, and the Banner draws its
    content in an inner panel, so a test that read the Banner's children directly reads one level
    deeper.
  - `ErrorSummary` enters with a short slide and fade, so a summary that appears on a failed submit
    is seen to arrive.
  - The toast stack slides into the gap a leaving card leaves. It used to jump: when the top card
    left, the cards below it dropped and slid back up, and when the bottom card left, the cards
    above it jumped down. In the Vue, Svelte, Solid, Angular and element renderers, a toast raised
    after the viewport is drawn now plays its enter, and `FileUpload`'s rows enter and slide into a
    removed row's gap, as React's do.

  `@polymorph/engine` exports `slideIndicator(indicator, item)` from its root, which starts an
  always-present marker at the item it marked and lets the marker's own CSS transition carry it to
  the new one, and `reflowPlace(element)` from `@polymorph/engine/motion`, which the foundations'
  reflows read. Neither is for application code.

  An overlay plays its enter and exit only when its `open` changes on a mounted member. An
  application that keys a `Command` or another overlay on its content mounts it already open and
  unmounts it while open, so it never plays either: keep one mounted member and change what it
  shows.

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

- d0def88: A toast raised while a Dialog, a Drawer or another modal surface is open is read, reached and
  pressed. The toast viewport is drawn in a layer of its own, which sits at the end of the topmost
  open modal surface (an element marked `aria-modal="true"`, or a native `<dialog>` opened with
  `showModal()`) while one is open, and at the end of the page while none is. The layer is in the
  top layer, so the toasts show above the surface. Before, the surface hid the viewport from assistive
  technology with the page behind it, and its focus trap kept F8 and Tab out of it; in Vue, Svelte,
  Solid, Angular and the elements its live regions were hidden too. The page behind the surface stays
  hidden. Inside a surface, Escape on a toast or one of its own controls dismisses the toast and
  leaves the surface open. The viewport is now drawn after it mounts, so a server renders none. The
  engine exports `openToastLayer` and `toastEscape`, which every viewport uses.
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
- Updated dependencies [9ae43eb]
  - @polymorph/engine@1.0.19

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

- 53294c6: Keyboard and focus fixes for page structure, tooltips, reading direction and the grid, in every
  web framework and in the elements.

  - **Tooltip** stays open while its control holds the focus the keyboard gave it: focus that a key,
    not a press of the pointer, came before. A Tab to a control below the fold scrolls the page, and
    the scroll used to close the tooltip and take its description away. In Vue, Svelte, Solid,
    Angular and the elements the pointer passing over the control and leaving no longer closes it
    then either, as in React. Escape, focus leaving, a press and another tooltip opening still close
    it, and a scroll or the pointer leaving still closes a tooltip on a control the pointer focused,
    a clicked text field included. The engine exports `keyboardHolds`, `trackFocusOrigin`,
    `closeTooltipOnScroll` and `holdTooltipFromPointer` for it.
  - **AppShell's drawer** below the breakpoint: its `menu` button carries `aria-expanded` and
    `aria-controls`, Escape closes the drawer and returns focus to the button, the skip link, the
    banner, the topbar, the content region and the dock are `inert` while it is open, and a window
    that grows past the breakpoint closes it.
  - **AppShell on a page change**: a new `transitionKey` moves focus to the new page's `<h1>`, or
    to `<main>` when it has none. A screen reader reads the heading that takes focus, so a polite
    `role="status"` region after the content region says the page's title only when focus does not
    land on the `<h1>`: when it moves to `<main>`, or stays where it is. Focus stays where it is when
    it is already inside the new page, and when the reader moved it while a `pending` page loaded.
    Nothing happens for the first page, and a `pending` page arrives when it is drawn. The skip link
    moves focus into `<main>`, which takes `tabindex="-1"` only while it holds that focus, so a click
    on the page's empty space still leaves focus on the body. The engine exports `arriveAtPage` and
    `focusFromScript`. A test that expected focus on the drawer's button after a page change now
    finds it on the new page, and one that reads the status region after a page change finds it
    empty when the new page has an `<h1>`. A Next.js App Router app also hears its router's own
    announcement of the new page's title.
  - **Reading direction** is read from the place a member is in: a section that says `dir="rtl"`
    on a left-to-right page turns the members inside it, and a member follows a change to that
    section's `dir`. `readDirection` takes an optional element, `watchDirection` takes a second
    argument to hear `dir` changes on any element, and each foundation's `useDirection` takes the
    member's element (a ref in React, a getter elsewhere). Called with no argument, all three still
    read the document. An element that is a Zag machine's own part is read from its parent, so
    Calendar, whose root is its machine's content part, turns with its section. A member whose
    element is drawn only in some layouts (Menubar's bar, which a phone's width replaces with one
    button) reads its section when the element appears.
  - **DataTable and Table's grid** keep focus when the row that holds it leaves the document: focus
    goes to the same column of the row that takes its place, or of the last row.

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
- f525c25: `RichTextContent` in Vue, Svelte, Solid and Angular, and as `<poly-rich-text-content>`, generated
  from one description and held to the React member's contract.

  - Its `entity` function is each framework's slot that takes an argument: a scoped slot in Vue, a
    snippet in Svelte, a function in Solid, an `ng-template` in Angular and a function property on
    the element. Where it draws nothing for an entity, the member draws the entity's token.
  - `@polymorph/engine/rich-text` exports `richTextDrawing`, which reads a document into the blocks
    and inlines each framework's member draws, with the highlights nested and the positions of
    the plain text. It reads no DOM, so it runs on a server. `@polymorph/engine` exports the
    reading of a selection and of a press or key on a highlight (`mapRichTextSelection`,
    `richTextSelectionBox`, `richTextPressedAnnotation`, `richTextKeyedAnnotation`). The React
    member draws from the same functions, and its markup is unchanged.
  - Each foundation exports `slotDraws`, which says whether a slot that takes an argument draws
    anything for one.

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

- 2138e8f: A Vue application that renders on a server hydrates a declared `Toast` with no mismatch. The
  member draws nothing, and its template was empty, which a server renders as no markup and a browser
  as a comment. It now writes a branch that never renders, which is a comment in both.

  `typeInto` and `pressOnce`, the Angular foundation's helpers for a states fixture, no longer call
  `cancelAnimationFrame` when a server destroys a fixture that asked for no frame. A server has no
  such function, so a server render of a fixture that uses one threw as the server destroyed it, and
  returned no markup.

  Every states fixture entry of the Vue, Solid and Angular vocabularies is now rendered on a server
  and hydrated by a law (`packages/{vue,solid,angular}-ui/server-render.test.ts`). Vue's and
  Angular's members hydrate. Solid's do except the entries the law lists, in members that are
  given a node inside a value or a slot ([docs/consuming.md](../docs/consuming.md#a-solid-app)).

- Updated dependencies [b33e18c]
- Updated dependencies [f525c25]
- Updated dependencies [0619f1f]
- Updated dependencies [5dc8255]
  - @polymorph/engine@1.0.17

## 1.0.16

### Patch Changes

- e774b49: **The Angular members lay out as the other renderers' do.** Every Angular member renders inside a
  host element (`<pm-card>`) that draws no box, and a recipe selector that reads a parent or a
  sibling matched the host instead of the member inside it. A `Grid` drew each cell one column wide
  whatever `columns` said, a `SettingsRow` after the first drew no rule above it, a
  `TableOfContents` column was half its width, and a nested list in `Markdown` lost its spacing.
  The Angular build now compiles each recipe with forms that also match through a host, and each
  host carries `data-pm-host`, the attribute those forms read. A new law holds every Angular member
  to the box it has with the hosts removed. An Angular screen that uses these members changes its
  layout to the one the specs describe.

  The elements' recipes gain one form of the same transform: siblings that one host holds together
  after a child step (`.item > * + *`) now match through it.

- Updated dependencies [2f0ddd2]
  - @polymorph/engine@1.0.16

## 1.0.15

### Patch Changes

- @polymorph/engine@1.0.15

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

- 73837b5: `MasterDetailPage` is a new page archetype: a list of items of one kind beside the detail of the
  selected one, for an inbox, a notifications page, an audit log or a file browser. It takes
  `title`, `description` and `actions` as PageHeader does, the `list` (a List, Table or Tree with its
  FilterBar and pagination, the selected item marked `current`) named by `listLabel`, the selected
  item's `detail`, an `emptyState` for the detail pane while nothing is selected, and `backLabel`
  and `onBack` for the way back on a phone. It fills AppShell's content region, as ConversationPage
  does, and the list and the detail scroll on their own. At or above a 48rem page the two sit side
  by side in a SplitPane; below it the page draws the list, or the detail under the way back, and
  `onBack` is where the application clears its selection. Focus moves only when the element that
  held it is no longer drawn. A page that draws the selected item under a table can move to it.

  The engine and every foundation export `masterDetailFocus`, `masterDetailHolds` and
  `MASTER_DETAIL_PART`, the focus rule every renderer's MasterDetailPage shares. The SwiftUI and
  Compose contracts gain `PMMasterDetailPageProps` and its rendering protocol, and both platforms
  draw the page: two panes from a 48rem page, and below it the list, or the detail under the way
  back. On iOS the way back is the page's own button and no system gesture. The elements vocabulary
  has it as `<poly-master-detail-page>`.

- Updated dependencies [d84171d]
- Updated dependencies [508275a]
- Updated dependencies [73837b5]
- Updated dependencies [709d7b3]
  - @polymorph/engine@1.0.13

## 1.0.12

### Patch Changes

- 6d714a7: `clockTime(seconds, locale?)`, `spokenDuration(seconds, locale?)` and
  `pauseOtherPlayers(audio)` are new exports of the engine, and of every foundation, which
  re-exports the engine.

  `clockTime` writes a length as a media clock: `65` is `1:05`, and from an hour on the hours come
  first, `3725` is `1:02:05`. The digits are the locale's numerals. `spokenDuration` writes the
  same length in the locale's words, from `Intl`'s unit names joined as a list: `65` is
  `1 minute, 5 seconds` in English. Both drop the fraction of a second, and both read a value that
  is not a finite length above zero as zero.

  `pauseOtherPlayers` pauses every other AudioPlayer's recording in the document, in whatever
  framework it is drawn. Media the application plays itself is left alone. AudioPlayer calls it
  when it starts, so one recording plays at a time.

- aec76ec: `DataTable` takes `rowDetail`, which lets a row show more under itself. Passing it adds an
  expansion column after the selection column. Each row gets a disclosure button, and an open
  row draws what `rowDetail` returns for it in a full-width row below. Any number of rows can be
  open. The table holds the open rows itself, starting with the rows `defaultExpanded` names, or
  the app holds them with `expanded`, a set of row ids. `onExpandedChange` is called with the next
  set in both cases.

  `rowDetail` is called with one object, `{ row, close }`. `row` is the caller's own row. `close`
  closes that row's detail and returns focus to the row's disclosure when focus was inside the
  detail, so a detail's Save or Done calls it. In Vue `rowDetail` is a scoped slot
  (`#rowDetail="{ row, close }"`), in Svelte a snippet that takes the object, in Solid a function
  prop, and in Angular an input that takes an `ng-template`
  (`<ng-template #detail let-row="row" let-close="close">`).

  `isRowExpandable` says whether a row has a detail. A row it refuses has an empty cell in the
  expansion column and never draws a detail.

  `getRowName` returns a row's own name, "Invoice 12". `messages` gains an optional
  `detailsLabel`, which names each row's disclosure from it, "Details for Invoice 12", and names
  the expansion column's header. A localized app that passes `rowDetail` passes it as well.
  `getRowLabel` keeps its meaning, the whole name of the row's checkbox, and the disclosure does
  not read it.

  In a narrow container the table pans, and the detail stays as wide as the part of the table
  a reader sees.

  The grid's arrow keys reach a detail. ArrowDown from a cell of an open row moves to the
  row's detail cell, and ArrowDown again to the next row, in the column the reader was in.
  ArrowUp is the reverse. ArrowLeft, ArrowRight, Home and End do nothing in a detail cell. What
  a detail holds stays in the page's tab order, so Tab from the detail cell goes into it. The
  expansion column's header draws nothing and is never the grid's first tab stop. In a table
  without selection the first stop is the first data column's header.

  The detail adds content and hides no column. Choosing which columns to show stays with the
  app, which filters the `columns` it passes.

  A table without `rowDetail` is unchanged.

  The SwiftUI and Compose members draw the detail too, in the list and in the table. Each row's
  disclosure is an icon-only Button after the row's Checkbox, with the platform's expanded or
  collapsed state, named by `detailsLabel` from `getRowName`. An open row's detail is a row of its
  own under it. `expanded`, `defaultExpanded`, `onExpandedChange` and `isRowExpandable` behave as
  on the web. The expansion column has no header on either platform. `close` closes the row. In
  Compose it moves keyboard focus that is inside the detail to the disclosure, and in SwiftUI it
  leaves focus to the system.

  On both platforms `getRowName` also names the row itself, so VoiceOver and TalkBack announce
  "Invoice 12" for a row that opens and the row's Checkbox stays "Select Invoice 12". A table
  without `getRowName` names its rows as before: by `getRowLabel` when the app passes it, else by
  each column's header and value.

  `@polymorph/angular` gains `bindSlot`, which binds a scoped slot's template to the slot's
  props and gives the template each prop as a variable of that name. A generated Angular member
  calls it for a slot outlet that has `props`.

- 51e8566: `diffLines(before, after)` and `diffRuns(rows, context)` are new exports of the engine, and of
  every foundation, which re-exports the engine.

  `diffLines` compares two texts line by line and returns one row for each line:
  `{ kind: 'same' | 'added' | 'removed', text, beforeLine?, afterLine? }`. A missing, `null` or
  empty text has no lines. `\r\n` ends a line as `\n` does, and a final line ending adds no empty
  line. The rows are a longest common subsequence of the lines, so the same texts always give the
  same rows. Within one change, the removed lines come before the added ones. The comparison
  between the lines the two texts start and end with is bounded: past `DIFF_LINES_LIMIT`
  (1,000,000) old lines × new lines, every old line there is removed and every new line added.

  `diffRuns` groups those rows for a reader. It keeps `context` unchanged lines beside each change
  (3 by default) and returns the rest as collapsed runs, each `{ key, collapsed, rows }`. A run
  collapses only when it hides two lines or more. `Infinity` collapses nothing.

  `Diff` draws both. An application that needs the rows for something else, such as a count of
  changed lines, calls them directly. The types are `DiffRow`, `DiffRowKind` and `DiffRun`.

- e708348: `DurationInput` is a new member in every web vocabulary: a field for a length of time, such as
  a session lifetime, a retention period or a timeout. It holds whole seconds and shows them as
  counts of days, hours, minutes or seconds, each a spinbutton with its unit's word beside it,
  so a reader sees "7 days" where a number field labelled "(seconds)" shows 604800.

  `value`, `defaultValue` and `onChange` are whole seconds, and `null` is the empty field.
  `onChange` reports committed values, as NumberInput's does: an arrow key commits at once, and
  typed digits commit when focus leaves the field or on Enter. `min` (0 by default) and `max`
  hold every commit, and the arrows stop at them. `units` chooses the counts, days, hours and
  minutes by default. The largest count shown has no ceiling, so 36 hours is lawful when hours
  are the largest. An arrow carries into the next count: one minute more than 59 minutes is an
  hour. A typed count stays under the next unit: 90 cannot be typed into the minutes while hours
  show. A value the counts cannot write exactly is drawn rounded to the smallest unit and kept
  as it was until the reader changes it. `name` posts whole seconds as a decimal string. The
  unit words, the digits and each count's name come from `Intl` in `locale`, and the one word
  the member writes itself, what an empty count says, is `messages.empty`. The label, the
  description and the error are FormField's.

  It is not TimeInput, which holds a time of day, and it has no presets: a screen that offers a
  few fixed lengths uses `Select` or `RadioGroup`.

  The arithmetic is new in the engine, and so in every foundation, which re-exports it:
  `durationKey` (what a key does in a count), `durationSegments` (the counts a draft draws),
  `durationDraft` (seconds as counts), `typeIntoDuration` and `commitDuration`, with the types
  `DurationUnit`, `DurationDraft`, `DurationFieldOptions`, `DurationSegment`, `DurationKey`,
  `DurationKeyResult` and `DurationMessages`.

  The SwiftUI and Compose renderings are not written yet. `DurationInput` is in both platforms'
  pending lists, and both contracts are generated.

- f69f55e: `followEnd(region, content, report)` and `jumpToEnd(region)` are new exports of the engine, and
  of every foundation, which re-exports the engine. `ChatThread` follows its newest turn with them
  in every web vocabulary, and `LogView` follows its newest line with them.

  `followEnd` keeps a scroll container at its end while the element inside it grows, for as long
  as the reader is at the end: within `FOLLOW_SLACK_PX` (24) of it. A reader who scrolls away is
  left where they scrolled. `report` receives `{ detached, overflowing }` once at the start and
  again each time either changes, and `overflowing` counts both axes. It returns the function that
  stops following. Without a container, without content or without `ResizeObserver` it does
  nothing. `jumpToEnd` moves the container to its end and follows again from that call, which is
  what a "Jump to latest" control does.

  `ChatThread`'s jump control now follows from the press, so a turn that grows in the frame
  before the browser reports the jump's scroll is followed too. A thread that is wider than its
  box is a tab stop, as a taller one already was.

- 766b5fd: `FunnelChart` is a new chart member in every web vocabulary: the count that survives each stage
  of an ordered process, such as a signup, a checkout or a ticket from opened to resolved. It
  takes `label` and `stages`, where a `FunnelStage` is `{ key, label, value }`, and the tier's
  `format`, `size`, `locale`, `tooltip`, `onSelect`, `loading` and `messages`.

  Each stage is one horizontal bar from the inline start, its length its value against the
  largest stage, with its label in a column before it and its value and share of the first stage
  after it. Between two bars it writes the share of the stage above that reached the stage below:
  "62% continued". Stages are drawn as given. A stage larger than the one before it dev-warns and
  is not clamped or reordered. A first stage of zero has no shares, and a stage of zero has no
  step after it. The tooltip, the live region and the table twin (stage, value, share,
  continued) state every number the plot has no room for. It is one series, so it has one colour
  and no legend.

  `funnelChartModel`, `funnelChartReadout` and `funnelChartSelection` are new exports of
  `@polymorph/engine/charts`, and of every foundation, which re-exports it, with the types
  `FunnelStage`, `FunnelChartInput`, `FunnelChartModel`, `FunnelPlot`, `FunnelBar` and
  `FunnelText`.

  `ChartMessages` has four new keys, with English defaults in `DEFAULT_CHART_MESSAGES`:
  `funnelSummary`, `stageColumn`, `continuedColumn` and `continued`. A host that spreads the
  defaults is unaffected. A host that writes its own whole catalog adds the four keys, because the
  catalog takes all keys or none.

  On iOS, `PMChartMessages` takes the same four, and `PMSpecDefault.chartMessages` gives their
  English. `FunnelChart` is native on iOS and its SwiftUI rendering is not written yet: it is in
  the pending list, and its contract is generated. Android marks it absent, with `Table`, as it
  does every chart member.

- 982e684: `Highlight` is a new member: the parts of a text that match a search, marked. It is phrasing
  content, so it sits inside a Text, a table cell or a description's detail and takes the font
  around it. The app passes `text` and either `query`, one term or several, matched as written and
  never as a pattern, with case folded by `locale`, or `ranges`, the `[start, end]` offsets its
  search engine returned, which take the query's place. Marks that overlap or touch are one mark,
  and a range is cut at the text's end. An app that printed its search engine's highlight data as
  JSON, because nothing drew it, passes it here.

  A mark is a `<mark>` in `warning.text` on `warning.subtle`, a pair the contrast law measures in
  every pairing, at the emphasis weight, so it is marked by more than colour. A screen reader reads
  the text once, as it is, and hears no mark.

  `highlightRuns(text, { query, ranges, locale })` is a new export of the engine, and of every
  foundation, which re-exports the engine. It returns the text as runs, `{ text, marked }`, which
  every framework's Highlight draws.

  The SwiftUI and Compose renderings are pending.

- 2ffb66b: `Menubar` is a new member in every web vocabulary: an application's command menus in one row, as
  a desktop application's File, Edit and View. It is for an editor, a canvas or a document tool
  whose commands are too many for one Menu. It is not navigation: a title never links.

  `Menubar` takes `label`, which names the bar, `menus`, each a `MenubarMenu` with a `label`, Menu's
  `entries` and an optional `disabled`, and `defaultOpen`, the title whose menu is open on mount.
  Each menu is Menu's panel with Menu's entries, and each entry reports through its own handler, as
  in Menu. The bar is one tab stop. ArrowRight and ArrowLeft move along the row in the reading
  direction and stop at the ends, Home and End go to the first and the last title, and a letter
  goes to the title that starts with it. ArrowDown, Enter and Space open a menu on its first entry
  and ArrowUp on its last. In an open menu, ArrowRight and ArrowLeft open the neighbour's menu.
  While a menu is open, the title a mouse moves onto opens its own. A long row scrolls inside its
  box. Below `30rem` the bar is one Menu behind one overflow Button named by `label`, each menu a
  group under its title. The member is absent on iOS and Android, where the substitute is Menu.

  The engine exports the model every framework's Menubar runs: `menubarStep`, `menubarStop`,
  `menubarOpens`, `menubarHandOff`, `menubarEntries`, `roveMenubar`, `menubarNeighbour` and
  `menubarEdge`, with their types. Each foundation re-exports them.

  In the Vue, Svelte, Solid and Angular vocabularies, a Menu's, a ContextMenu's and a SplitButton's
  submenu row now takes focus when the keys highlight it, as every other row does, and closing the
  submenu returns focus to its row when focus is still in the submenu, as Radix's submenu does.

- d9713d4: `monthDraft(value)`, `monthFieldValue(draft)`, `monthOutOfBounds(value, { min, max })` and
  `segmentValueText(segment, locale, empty)` are new exports of the engine, and of every
  foundation, which re-exports the engine. The first three read and write a month field's
  `YYYY-MM` text over the segmented field's draft, and compare it with its bounds. The last is what
  a segment says as its value: its text, a month's number and name (`7 – July`), or the caller's
  word for an empty segment.
- 3dc5f0f: `PromptInput` takes `triggers`, in every web vocabulary: characters that open a list of the app's
  suggestions, such as `@` for people and `/` for commands. A composer without `triggers` is
  unchanged.

  ```tsx
  <PromptInput
    label="Message"
    onSubmit={send}
    triggers={[
      {
        char: '@',
        label: 'People',
        options: people,
        onSelect: (person) => mention(person.id),
      },
      { char: '/', label: 'Commands', at: 'start', options: commands },
    ]}
  />
  ```

  A trigger is `{ char, label, options, at?, filter?, loading?, onQueryChange?, onSelect? }`, and
  an option `{ id, label, description?, icon?, insert? }`. The list opens while the caret is in a
  token: the character at the start of the prompt or after whitespace (`at: 'word'`, the default),
  or only as the prompt's first character (`at: 'start'`), followed by the query, which holds no
  whitespace. The member filters the options by the query as Combobox does; `filter: false` shows
  the app's own results, which it loads from `onQueryChange` while `loading` is set.

  The prompt stays plain text. Enter, Tab or a press picks the active option: the typed token is
  replaced by the option's `insert`, or by the character and the label (`@Ada Lovelace`), and a
  space, and the trigger's `onSelect` is called with the option. `insert: ''` removes the token and
  writes nothing, for a command the app runs at once. The composer reports picks only: an app that
  sends mentions checks, when the prompt is sent, which picked options' text is still in it.

  While the list is open, ArrowUp and ArrowDown move the active option. Enter does nothing while the
  trigger is `loading` with no option shown, and sends the prompt when nothing matches, as with the
  list closed. Escape closes the list and keeps the text; inside a Dialog the dialog stays open until
  the next Escape. Focus stays in the field, which carries
  `aria-autocomplete="list"`, `aria-haspopup="listbox"`, and, while the list is open,
  `aria-controls` and `aria-activedescendant`. A polite live region says how many options there
  are. `PromptInputMessages` gains three optional strings: `suggestions(count)`,
  `loadingSuggestions` and `noSuggestions`. The list opens above the composer, or below it when the
  viewport has more room below, at the composer's width at every width. It is drawn in the
  composer's root, so the composer's container must not clip it. The types are `PromptTrigger` and
  `PromptTriggerOption`.

  A composer focused on mount by `autoFocus` now has its caret at the end of its prompt in React,
  as it already had in the other vocabularies.

  `promptToken(text, caret, triggers)` and `promptPick(text, token, caret, insertion)` are new
  exports of the engine, and of every foundation, which re-exports the engine: the token the caret
  is in, and the text and caret a pick leaves. The types are `PromptToken` and
  `PromptTokenTrigger`.

  The SwiftUI and Compose contracts carry `triggers`, `PMPromptTrigger` and
  `PMPromptTriggerOption`, and neither rendering draws a list: an `@` or a `/` stays text in the
  prompt on iOS and Android.

- 9f8c97f: `rating` is a new icon role: one mark of a score. It draws lucide's `star`, and on Apple and
  Android platforms the `star` symbol. It shares the glyph with `favorite`, as `close` and
  `clear` share theirs: marking a thing to keep is not scoring it, and either can change glyph
  without the other. `IconRole` includes it and every foundation's `Icon` draws it. The icon
  rule no longer rewrites an import of the star glyph, because two roles draw it: it reports the
  import and names both. Rating draws it.
- 9f8c97f: `Rating` is a new member in every web vocabulary: a score out of a few marks, five stars by
  default, that a reader sets ("Rate this answer") or reads ("Average rating: 4.3 out of 5").

  Set, it is a radio group with one radio per mark, named for the value it sets ("3 stars").
  `value`, `defaultValue` and `onChange` are a whole number from 1 to `max`, and `null` for no
  rating. A press on the chosen mark clears it, unless the rating is required (`aria-required`,
  which FormField sets). The arrows move and choose, following the document's direction, Home
  and End choose the first and the last mark, and the arrows stop at the ends. `name` posts the
  value. Shown (`readOnly`), it is one image named by a sentence, and it draws any value to one
  decimal place, with the mark the fraction lands in part filled. `max` is 2 to 10, `size` is the
  marks' icon size, and `messages` with `locale` writes the marks' names and the sentence. Filled
  and empty marks differ in shape, a solid star against an outline.

  It is not RadioGroup, whose options are labelled rows, and not Meter, which measures against a
  limit. Thumbs up and down under a reply are two pressed Buttons.

  Its model is new in the engine, and so in every foundation, which re-exports it: `ratingModel`
  (the marks, their fills and names, and the shown sentence), `ratingPress` (the clear rule),
  `ratingStep` and `roveRating` (the keys), `ratingMax` and `RATING_DEFAULT_MAX`, with the types
  `RatingModel`, `RatingMark`, `RatingFill`, `RatingOptions`, `RatingWords` and
  `RatingKeyEvent`.

  The SwiftUI and Compose renderings are not written yet. `Rating` is in both platforms' pending
  lists, and both contracts are generated.

- 96daa65: `record` is a new icon role: start a recording of the reader's voice. It draws lucide's `mic`,
  and on Apple and Android platforms the `mic` symbol. `IconRole` includes it, every foundation's
  `Icon` draws it, and the icon rule's fix names it for an import of the microphone glyph.
  RecordButton draws it at rest.
- 0936316: `TableOfContents` is a new member in every web vocabulary: the list of links to the sections of
  one long page ("On this page"), with the section the reader is in marked. It takes `label` (the
  landmark's name, drawn above the list), `items` (`{ id, label, level? }`, where `id` is the id of
  the section's element in the document and `level: 2` draws a subsection one step in, in a list
  inside its section's item) and `onCurrentChange`, called with the current section's id or
  `null`. Each item is a real `<a href="#id">`; the current one carries `aria-current="location"`
  and the selection treatment SectionNav gives its current item.

  The current section is the last one whose top has reached a line a quarter of the way down the
  page that scrolls around the sections, or the last section when the page is scrolled to its end.
  A click marks its item at once, holds the mark while the browser scrolls to the section, and
  moves focus to the section, which takes `tabindex="-1"` only while it has focus. An item whose
  section is not in the document is drawn and never marked. The member does not scroll and does
  not stay in view on its own: the page's CSS owns `scroll-behavior`, and the app places the list.

  It is not SectionNav, whose items are pages the router marks.

  `watchSections(owner, ids, report)` and `jumpToSection(owner, id, event)` are new exports of the
  engine, and of every foundation, which re-exports the engine, with `SECTION_LINE` (0.25), the
  line's place as a fraction of the page's height. Every framework's TableOfContents follows the
  page with them.

  The SwiftUI and Compose renderings are not written yet. `TableOfContents` is in both platforms'
  pending lists, and both contracts are generated, with the item's shape.

- b88e331: The theme is readable as data. `readThemeValues(element?)` in `@polymorph/engine` returns what
  an element resolves a pairing's tokens to, as the values a JavaScript API takes: a colour role
  as `#rrggbb` (or `rgba()` when translucent) and as channels, a space step, a radius and a control
  height in pixels, a type step, a font slot, a duration in milliseconds, the colour mode the
  element is drawn in and the document's reading direction. A reading is a snapshot: it keeps each
  value, the mode and the direction as it first read them. An element that is not in the document
  reads as the document root.

  `watchTheme(listener)` calls back when the system, palette, mode, density, motion temperament,
  contrast preference or direction changes, when an element enters or leaves an inverse tone, and
  when a pairing's sheet is installed, installed again or removed. A tone or a mode that a member
  writes for its own variant does not call back. `themeVersion()` grows with each call back and
  when `watchTheme` takes its first listener, so a store that keeps a reading knows when to take
  another. `UNTHEMED_VALUES` is the reading a server render gets: every colour the empty string and
  every number 0.

  Each foundation wraps these as `useThemeValues`: a hook in React, a `ShallowRef` in Vue, a
  `current` getter in Svelte, an accessor in Solid and a signal in Angular. It is for another
  library's component that cannot be styled through CSS, such as a map, a canvas grid or a code
  editor, inside a `<ThirdParty>` boundary (`docs/rules.md`). A value is read where the framework
  renders or in an effect. In React, Vue and Solid the render that hydrates a server's markup gets
  the server's empty values, and the component gets the document's once it has hydrated. React's
  hook takes a ref, reads the ref's element after each commit of the component, and renders the
  component again when the element is another one. Svelte's `current` is a new reading each time it
  is read outside an effect. Outside a component, Vue's follows the theme in an effect scope and
  Solid's under a root.

  `@polymorph/engine/runtime` also exports `cssVarName` and `MORE_CONTRAST_QUERY`. Nothing is
  renamed or removed.

- 00bce31: `Tour` is a new member in every web vocabulary: a short walk through the parts of a page, one
  step at a time, that a reader goes through once and can leave at any step. It takes `steps`,
  where a `TourStep` is `{ id, target?, title, body, side? }`. A step names the part it points at
  by the `name` of a `Tour.Target`, which the application puts around that part and which adds no
  box (`display: contents`). A step with no `target`, or whose target is not drawn when it opens,
  is drawn centred.

  The application opens the tour (`open`, `defaultOpen`) and records that it was seen: the member
  stores nothing, and `onEnd(reason)` says why the reader ended it, `finished` from the last
  step's Done or `dismissed` from Escape or the close control. The step is `step`, `defaultStep`
  and `onStepChange`. The words it writes itself are in `messages` (`next`, `previous`, `done`,
  `close`, `position`), with English defaults.

  Each step's panel is a modal dialog, named by the step's title and described by its body and
  its position ("Step 2 of 3"). Focus moves to the panel when each step opens and returns to where
  it was when the tour ends. The rest of the page is hidden from assistive technology and takes no
  presses, and the target is cut out of the scrim. The page keeps its scroll: the target is
  scrolled into view when its step opens, and the panel and the cut-out follow it.

  The engine, and every foundation, which re-exports it, has five new exports for it:
  `tourTarget(name)` finds a step's target, `tourTargetRect(element)` measures the boxes inside
  it, `revealTourTarget(element)` scrolls it into view, `tourViewport()` is the window's size, and
  `tourPlacement(target, box, viewport, side)` places a panel beside a rectangle and inside the
  window. The types are `TourPlacement`, `TourRect`, `TourSide` and `TourSize`, and the attribute
  a target carries is `TOUR_TARGET_ATTRIBUTE`.

- 59658db: `Treemap` is a new chart member in every web vocabulary: parts of a whole as rectangles that
  tile the plot, each with an area proportional to its value, such as storage by kind or tickets
  by team and channel. It takes `label` and `items`, where a `TreemapItem` is
  `{ key, label, value, children? }`, and the tier's `format`, `size`, `locale`, `tooltip`,
  `onSelect`, `loading` and `messages`.

  The layout is squarified, largest first from the inline start, and the same items and size
  always give the same tiles. An item with `children` is a group, drawn as the sum of its
  children; two levels are drawn, and deeper items are summed into the second with a dev
  warning. With groups, each group takes a chart slot and its items its colour, with a legend of
  the groups and a wider gap between them; with one level every tile is one colour. An item with
  no positive value takes no area: the twin lists it and the summary counts it. A tile shows its
  label and value on a plate of the surface colour, and only where both fit; the tooltip, the
  live region and the twin name every item.

  `squarify`, `treemapModel`, `treemapReadout` and `treemapSelection` are new exports of
  `@polymorph/engine/charts`, and of every foundation, which re-exports it, with the types
  `TreemapItem`, `TreemapInput`, `TreemapModel`, `TreemapPlot`, `TreemapTile`, `TreemapPlate`,
  `TreemapLeaf` and `TreemapRect`.

  `ChartMessages` has three new keys, with English defaults in `DEFAULT_CHART_MESSAGES`:
  `treemapSummary`, `groupColumn` and `itemColumn`. A host that spreads the defaults is
  unaffected. A host that writes its own whole catalog adds the three keys.

  On iOS, `PMChartMessages` takes the same three, and `PMSpecDefault.chartMessages` gives their
  English. `Treemap` is adapted on iOS, drawn with SwiftUI shapes because Swift Charts has no mark
  that tiles a box by area; its rendering is not written yet, so it is in the pending list, and
  its contract is generated. Android marks it absent, with `Table`, as it does every chart member.

- 4902f58: The colour mode is readable and followable. `readMode()` in `@polymorph/engine/runtime` (and the
  engine's root) returns `{ preference, mode }`: the preference, `light`, `dark` or `system`, and
  the mode it resolves to. It returns the same object until one of the two changes.
  `watchMode(listener)` calls back after each `setMode`, from any caller, and each time the
  operating system's mode changes while `system` is applied. `SERVER_MODE` is the reading a server
  render gets, `system` and `light`, because a server stores no preference.

  Each foundation wraps these as `useMode`: a hook in React, a `ShallowRef` in Vue, a `current`
  getter in Svelte, an accessor in Solid and a signal in Angular. An application's Menu or command
  palette reads the preference from it to mark the current choice, and sets the mode with
  `setMode`, which every foundation already re-exports. In React, Vue and Solid the render that
  hydrates a server's markup gets `SERVER_MODE`, and the component reads the document once it has
  hydrated.

  `getModePreference()` now returns the preference the last `setMode` applied to the document, and
  the stored one before any call. It used to read storage each time, so it answered `system` where
  storage refuses writes, and another tab's choice where one had stored it, while the document wore
  something else. `teardownTheme()` also forgets the applied preference. Nothing is renamed or
  removed.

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

- cb0d0a3: Members follow a right-to-left document. With `dir="rtl"` on `<html>` or `<body>`, every member built on Radix or Zag now takes that direction: its root says `dir="rtl"`, and the arrow keys, a Slider's track, a submenu's side and a Tabs strip turn with the page. Before, those members wrote `dir="ltr"` on their root and ran left to right inside a right-to-left page. A member already on the page follows a change to the attribute. There is no new prop, and a left-to-right page renders as it did.

  Each foundation exports `useDirection`, which returns the document's direction and keeps it current, and `@polymorph/engine` exports `readDirection` and `watchDirection` beneath it.

  The page-transition indicator's right-to-left rule now reads `dir` instead of `:dir()`, which the published build's minifier had rewritten as a list of languages.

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

- 1b900d8: CursorPagination has a "Load more" form, and RelativeTime writes the moment itself as well as the distance from now.

  **`CursorPagination mode="append"` is "Load more".** It draws one `outline` Button, "Load more", that calls `onNext`; the app adds the window it fetches below the ones on screen. While `pending` the Button is busy and ignores presses. When `hasNext` turns false after a press, the list has run out: the Button leaves and an end line says "No more to load" through a status region, so a screen reader hears it. The form remembers that it asked for a window and does not read `hasPrevious`, so pass your query library's flags as they are. A list with no next window that the reader has not paged renders nothing, as one window does in the default form. `position` is what is on screen in your words ("50 shown"). In a DataTable, set the pager's `pending` while the next rows load, not the table's `loading`, which replaces the rows with skeletons. A hand-built "Load more" can be replaced with `<CursorPagination mode="append" hasPrevious={false} hasNext={hasNextPage} pending={isFetchingNextPage} onNext={fetchNextPage} />`; a list started again under a new query takes a new pager (`key={query}`).

  In React the props are a union on `mode`: the default form still requires `onPrevious`, so every pager written before stays valid, and the append form takes none, because it has no previous direction. In Vue, Svelte, Solid and Angular `onPrevious` is an optional event, and the default form warns in development when `hasPrevious` has no `onPrevious`.

  `CursorPaginationMessages` takes two optional words, `more` and `end`; an app that localizes the pager passes them, and the append form warns in development when `messages` leaves them out. Every web framework's CursorPagination takes `mode`, and so do `PMCursorPagination` on iOS and Android.

  The Svelte foundation's `Held` takes `presses`, and the Angular foundation exports `pressOnce`: a states fixture entry presses a control once it is in the document, as the append form's "the list ran out" entry presses "Load more". An app has no use for either.

  `@polymorph/recipes`' `structure/cursor-pagination.module.css` lays `.pagination` out as a column (`display: inline-flex; flex-direction: column`), so the append form's end line takes a line of its own under the row; the default form's one row looks as it did. It adds `.end`, the end line, in the position's type and colour. A vendored CursorPagination takes both with the recipe.

  **`RelativeTime mode="absolute"` and `mode="both"`.** `absolute` writes the moment with `Intl.DateTimeFormat` in the member's `locale`: the medium date and the short time ("Aug 4, 2026, 2:05 PM"), or with `format="long"` the long date. An instant is written in the time zone of whatever renders the member: the reader's in a browser, the server's under server rendering or in a React server component. An app that renders on a server and must show the reader's zone renders the absolute forms in the browser, from a client component once it has mounted. A calendar date (`2026-08-04`) is the date alone, the same day everywhere. `both` writes the moment and the distance joined by `messages.both`, by default the moment, then the distance in parentheses ("Aug 4, 2026, 2:05 PM (2h ago)"); a localized app passes `messages={{ both: (moment, distance) => … }}` from its catalog, so its locale orders and punctuates the two. The default stays `relative`. Replace a hand-formatted timestamp in JSX with the member, which also writes the moment in `dateTime`.

  **`relativeTimePhrase` takes `mode` and `messages`.** `relativeTimePhrase(value, { locale, numeric, format, mode, messages })` from `@polymorph/engine`, which every foundation re-exports, returns the text RelativeTime renders for those props, or `null` for a value that is not a moment. Use it where a member takes app-formatted text, such as Timeline's `time`, so the words match RelativeTime's ([design/components/relative-time.md](../design/components/relative-time.md)).

  **On iOS and Android**, `PMRelativeTimeProps` gains `messages`, the same `both`. **On Android**, `PMRelativeTimeWords` gains `absolute(moment, long, locale)`, which an app implements to write the moment with the platform's formatter in the reader's zone. Without it the member writes Material 3's medium date and an instant's 24-hour time in UTC, said as UTC, because the member module reaches no time zone. The words are `PMStrings.relativeUtc`, a default only Android's `PMStrings` declares, so iOS's string catalog does not carry it; an app translates it through `LocalPMStrings`.

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/engine@1.0.5

## 1.0.1

### Patch Changes

- 700e130: Two new packages ship the vocabulary for Angular 22: `@polymorph/angular`, the foundation (the engine re-exported, a Zag adapter driven by signals with the `Spread` directive that writes a machine's props onto an element, the member context with its `listen` and `afterRender`, the slot directives, the icon gateway, `Icon`, the presence and control-ref primitives, the toast store and the page-transition convention), and `@polymorph/angular-ui`, the members, published as `@metamorph-labs/polymorph-angular` and `@metamorph-labs/polymorph-angular-ui`. Each member is a standalone component generated from its framework-neutral description: its value props are signal inputs of the React prop's name (`aria-label` included), each `onFoo` prop is the output `foo`, `children` is its default content and each node prop a named slot (`slot="footer"`), each render prop takes an `ng-template`, and it renders the same DOM with the same recipes from `@polymorph/recipes`. A member's host element (`<pm-button>`) draws no box and carries no attribute but its `display: contents` style; a compound part that is a list's item or a table's section, row or cell is that element (`<tr pmTableRow>`). `design/frameworks/angular.json` says which members the Angular vocabulary ships: every member but ImageEditor, whose entry says why.

  Install them under their workspace names as npm aliases, beside `@angular/core@^22` (`docs/consuming.md`). Both ship partially compiled code, one flat module per entry point as the Angular package format does (`dist/fesm2022/`), which the application's Angular CLI, or Analog's Vite plugin, links to the Angular it runs. Each member's recipe is compiled into its component's styles, which Angular adds to the page when the member first renders; the base layer ships as `@polymorph/angular-ui/base.css`, which the application lists among its global styles.

  Every type alias `@polymorph/react-ui` exports (`BadgeTone`, `TooltipSide`, `ControlSize`, `IconRole` and the rest) is exported by the vocabulary's entry under the same name, and the foundation's types with it, so a screen the emitter writes for this framework compiles against the vocabulary alone; the few React types the vocabulary cannot carry are listed with their reasons as `UNEXPORTED_TYPES` in `packages/shells/src/common.ts`.

- Updated dependencies [700e130]
  - @polymorph/engine@1.0.4
