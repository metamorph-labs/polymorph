# @polymorph/elements-ui

## 1.0.31

### Patch Changes

- Updated dependencies [c5c5a81]
- Updated dependencies [dbd6998]
  - @polymorph/screen@1.0.31
  - @polymorph/elements@1.0.31
  - @polymorph/solid@1.0.31
  - @polymorph/solid-ui@1.0.31

## 1.0.30

### Patch Changes

- 624b5f3: `CopyButton` takes `showLabel`. With it, the button draws its `label` as words beside the glyph,
  and `copiedLabel` in their place while the confirmation shows. The button keeps one width in both
  states, and its name stays `label`. Use it where copying is what the reader came to do, such as a
  setup prompt or an API key shown once; keep the glyph alone beside the content it copies. Without
  `showLabel` the button is drawn as before.

  `CodeBlock` takes four optional props, and a block without them is drawn as before:

  - `wrap` wraps long lines inside the block, breaking a word longer than the line, instead of
    scrolling sideways. It is for prose, such as a prompt.
  - `maxLines` caps the block at that many lines. Past them the code scrolls down inside the block,
    which is then a named region and a tab stop, as a wide block is.
  - `fill` makes the block as tall as its parent gives it, such as a grid row it shares with a
    taller neighbour, and scrolls the code past that height. Only the height comes from the parent:
    the block is as wide as its code in a parent sized by its content, as a block that does not
    fill is, and as wide as the cell in a Grid. In a parent that sets no height it shows two lines.
    The React types refuse `fill` beside `maxLines`; elsewhere the cap holds when both are given.
  - `title` draws a header above the code, outside its scroll: the title, and, when `copyable`, the
    copy control as a `CopyButton` that shows its words (`copyLabel`, `copiedLabel`). The region is
    named by `label`, else by the title.

  A copyable block with `maxLines` or `fill` draws that header too, with the `CopyButton` alone and
  no title when it is given none, because its vertical scrollbar runs where the corner control would
  sit. A copyable block with neither keeps the corner control.

  A `Bespoke` zone that is a `Grid`'s own child is now the grid's cell: it takes the column every
  child takes and still paints nothing. Before, its children each took one of the Grid's twelve
  tracks. Elsewhere a zone still draws no box. On iOS and Android a zone of several views in a Grid
  is one cell too, its views one under another; on Android they were drawn over one another.

  The SwiftUI and Compose members draw `showLabel`, `wrap`, `maxLines`, `fill` and `title`.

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
  - @polymorph/solid-ui@1.0.30
  - @polymorph/screen@1.0.30
  - @polymorph/elements@1.0.30
  - @polymorph/solid@1.0.30

## 1.0.29

### Patch Changes

- 3ef6f30: The layout measure reports `page-edge`: a member that draws a box, or a line of text, whose left
  or right edge lies against the window, or against the inside of the page's `main` region where that
  region paints, with no inset. AppShell's content region is such a region, so a screen composed
  straight from controls under `contentLayout="full"` is reported against the rail's edge and the
  window's. A bar across the region, an overlay and a region that pans are not reported.
  `render_screen` and `measureLayout` from `@polymorph/engine/testing` return it.

  In development, AppShell warns once when its `full` content region holds such a screen and no page
  archetype, and names `contentLayout="page"` as the fix (`watchContentInset`).

- Updated dependencies [3ef6f30]
  - @polymorph/solid-ui@1.0.29
  - @polymorph/elements@1.0.29
  - @polymorph/solid@1.0.29
  - @polymorph/screen@1.0.29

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

- 11eeb96: On a phone, a Combobox or MultiSelect sheet no longer sits under the keyboard or under its own
  field. The sheet runs from the field's bottom edge to the top of the keyboard, and the field
  scrolls up when the space under it is short. A press on the field opens the whole list without
  the keyboard, and a second press raises the keyboard to type. A row tapped on a touch screen
  leaves focus in the field's input. This also applies to PhoneInput's country.

  A MultiSelect or TagInput chip no longer cuts its label short in Safari on iOS. A Combobox or
  MultiSelect value that is cut short ends in an ellipsis, as Input's does, so PhoneInput's country
  on a phone reads "+91 I…" in place of "+91 In". An Alert's ghost action starts its label in the
  text's column.

  AppShell warns in development when `contentLayout="page"` holds a page archetype (ListPage,
  FormPage and the others), which insets the page twice. The engine exports `holdSheetKeyboard`,
  `followSheetField` and `watchArchetypeInPage`.

- Updated dependencies [5a5b4cd]
- Updated dependencies [11eeb96]
  - @polymorph/screen@1.0.28
  - @polymorph/solid@1.0.28
  - @polymorph/solid-ui@1.0.28
  - @polymorph/elements@1.0.28

## 1.0.27

### Patch Changes

- b65af40: Bound the no-build loader's first-render code and stylesheet discovery to six request rounds.

  What `polymorph.js` imports statically from other packages is one chunk beside it, so a page with no
  build makes fewer requests before it draws anything.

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

- a319300: A run-time screen can load only the members and the generated vocabulary fragments its host admits.
  A React host selects tree-shakeable definitions from `@polymorph/react-ui/screen` with
  `createScreenMembers` and draws them with `SelectiveScreenView`; that selection is the view's
  default allowlist. `ScreenView` is unchanged: it draws any member map against the complete
  vocabulary, and a map from `createScreenMembers` too. `<poly-screen members="…">` loads the same
  selective metadata, and the complete vocabulary with no `members`. Streaming text updates are
  coalesced to one render per animation frame, and the final update still flushes at once. React
  member handles enter the agent registry only while a bridge exists, and name tips share one
  delegated page controller instead of listeners on each control.
- Updated dependencies [b9251ad]
- Updated dependencies [a319300]
  - @polymorph/solid@1.0.27
  - @polymorph/elements@1.0.27
  - @polymorph/solid-ui@1.0.27
  - @polymorph/screen@1.0.27

## 1.0.26

### Patch Changes

- 9ef4704: Each package's manifest names its type declarations in a top-level `types` field as well as in
  `exports`, so a registry's page and a tool that reads only that field report the types the package
  ships.
- Updated dependencies [bb6dfc9]
- Updated dependencies [9ef4704]
  - @polymorph/solid-ui@1.0.26
  - @polymorph/elements@1.0.26
  - @polymorph/screen@1.0.26
  - @polymorph/solid@1.0.26

## 1.0.25

### Patch Changes

- a6bf38a: `AudioPlayer` takes `position`, in seconds, to move the recording from the application: a
  press on a transcript's line or a chapter. A change to a second other than the one the player
  shows moves the recording, as the scrubber does; passing back the second `onPositionChange`
  reported changes nothing. The value is held within the recording, and a move asked for before the
  file's metadata has loaded is made once it has, unless `src` changes first. A move neither
  starts nor pauses playback, and `onPositionChange` reports it. A change while a person drags the
  scrubber moves nothing, and the drag drops a move the file has not yet taken.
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

- 0b51c63: Citation and SourceList pass a source's `href` through `contentAddress`. A source whose address
  content may not hold (`javascript:`, `data:`, `//host`) draws as a source with no address: the
  mark and the title are text, nothing opens, and `onNavigate` is never called. SourceList shows a
  source's `domain` only where it is the link's host or a parent of it, ignoring a leading `www.`;
  where they disagree it shows the link's own host, so a row cannot name one site and open another.
  The engine exports the comparison as `sourceDomain(href, domain)`.
- c5145ef: CopyButton and CodeBlock's copy control no longer throw on a page that has no clipboard. A page
  that is not a secure context, such as an app opened on a phone over plain `http://` on the local
  network, has no `navigator.clipboard`; there, and when the browser refuses or throws on the
  write, the press changes nothing, confirms nothing, leaves no unhandled rejection and writes one
  development warning that names the member and the reason. The Vue, Svelte, Solid, Angular and
  element members threw a `TypeError` there before, and CodeBlock's gave no warning for a refusal.

  The engine exports `copyText(text, member)`, which resolves `true` once the clipboard has the
  text and `false` otherwise, and never rejects.

- a8950ae: `SortableList` and `Board` take Escape during a pointer drag wherever focus is, as in Safari,
  where a mouse press does not focus the handle, and the pointer's next move no longer lifts the
  item again. A row or card held by a press is put back by Escape when focus is on nothing, and
  the list takes Escape before the page's own listeners, so a dialog around it stays open. A
  finger's or a pen's press becomes a drag after eight pixels, not four, so a tap that drifts is
  still a press, and a tap on a Board card's title that drifts still opens it. An agent's move
  while a person holds an item puts that item back and says so. A Board side by side draws a
  dragged card inside its box, which scrolls sideways and so cuts off what passes its edges.
- 7b2edff: The theme's stylesheet writes a fallback face for each web font a pairing names: an `@font-face`
  rule that draws Arial, Times New Roman or Courier New scaled to the web font's mean advance and set
  to its ascent, descent and line gap. Each font stack names it right after its web font, so text
  laid out before the web font arrives keeps its line breaks when it swaps in. A system document's
  font slot takes optional `metrics` (`{ unitsPerEm, ascent, descent, lineGap, xWidthAvg }`, as
  Capsize writes them) for a family the house catalogue does not measure; without them, the slot's
  stack is as it was. The token document and the native sources do not change. A sheet compiled by
  `polymorph add` or `polymorph init` gets the faces from `polymorph update`.
- 82fc85c: `Grid` takes `minColumns`, `1 | 2 | 3 | 4`, a floor under the columns the container chooses: a
  grid of thumbnails stays two or three across on a phone, and its cells grow narrower to fit. It is
  never more than `columns`, and a floor of one, the default, is the ladder alone. A grid with a floor
  keeps every cell in its track, so a last cell alone on its row no longer takes the whole row. The
  grid carries `data-min-columns` when the floor is two or more.
- 5519ee3: `Hero` takes `media`, one governed member, an Image or a VideoPlayer, drawn with the text. In a
  Hero that opens at the start and is at least `48rem` wide, the media sits beside the text on the end
  side, the two on equal halves; in a narrower Hero, and in a centred Hero at every width, it sits
  under the actions. The Hero answers its own width, not the viewport's. A Hero without `media`
  renders as before. The Hero carries `data-media` when it has media.
- c5145ef: Every member that routes its clicks through `onNavigate` (Link, `AppShell.NavItem`, Breadcrumbs,
  SectionNav, a linked Card, Citation and the others) asks one test in every web renderer: a click
  with the primary button and no modifier key, on a link that opens in this tab (no `target`, or
  `_self`), that no other handler has taken. A click on a link with another `target`, such as
  `_blank`, stays the browser's in the Vue, Svelte, Solid, Angular and element members too, as it
  already did in React's. The engine exports the test as `clickNavigatesHere(event)`.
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
- 0b51c63: Markdown takes an optional `images` prop that decides which pictures in the text are drawn:
  `'allowed'` (every picture, the default and the behaviour until now), `'refused'` (none), or a
  list of hosts such as `['images.example.org']`, compared exactly with each `http` or `https`
  picture's host. A picture it does not draw is its alt text and no `img`, so the browser never
  requests it. Every picture it draws carries `referrerpolicy="no-referrer"`. A model's reply is
  shaped by what it read, so text a third party wrote can make it name a picture whose address
  carries what the reader said: a chat product sets `images="refused"` or names its own hosts. The
  engine exports `markdownImageShown(src, images)` and the `MarkdownImages` type.
- 0b51c63: A streaming Markdown reply parses only its open tail. `parseMarkdown(text, { reuse: true })` keeps
  the closed blocks of an earlier parse whose text the new text extends and parses from the last
  block boundary on, and returns the same block objects for the blocks it kept, so a renderer draws
  only the blocks that changed. The result equals a whole parse of the same text. Markdown on every
  web renderer parses this way.
- 62b6fbc: `NumberInput` takes `locale`, a BCP 47 tag (`de-DE`), the same prop the charts and DatePicker
  take. The field writes its number in that locale, its grouping, decimal mark and digits, and reads
  what a person types or pastes the same way, so `de-DE` shows `184.000 $` and reads `1.234,50` as
  1234.5. Without it the field keeps the locale it uses today. On React the stepper Buttons' default
  names follow the locale too; `messages` still overrides them.
- 0d7f4a2: Each package's page on npmjs.com now opens with the name it is published under, the
  `npm install` line with the `@polymorph/` alias the docs' imports use, a short example, the
  framework version it needs, and links to https://polymorph.dev and `docs/consuming.md`. What is
  about building and testing the package in the repository follows, under a heading that says so.
  Every package names https://polymorph.dev as its homepage. `@polymorph/react-ui`'s description
  says it ships compiled JavaScript, and `@polymorph/elements-ui`'s README says jsDelivr and unpkg
  serve its no-build files at each release. Nothing in the packages' code changed.
- ef51ccb: A page ships the icons and the recipes it uses, and nothing an application writes changes.

  - **A build keeps the drawings of the icon roles its code names.** A foundation holds a drawing
    for every house role, about 5 kB of every page that draws one icon. In an application built with
    Vite and the React, Vue, Svelte or Solid packages, `polymorphTheme` now reads each module that
    stays in the build for the roles it names as strings, keeps those drawings in the page's script
    and writes the others into a chunk. A role no module names, one that arrives as data while the
    page runs, fetches that chunk once and draws when it arrives; a fetch that fails is tried twice
    more, further apart, and reports no error. A page rendered on a server holds every glyph in its
    markup, and in React, Vue and Solid a hydration keeps the server's drawing of such a role, with
    no mismatch, until its own arrives. `houseIcons: 'all'` keeps every drawing in the script, for
    an application whose icons mostly arrive as data. A server's build, the dev server, a build
    that bundles the custom elements or the run-time screen, an Angular application and a Next.js
    application hold every drawing, as before. New from `@polymorph/engine`: `iconDrawing`,
    `leftOutIcons`, `iconsLeftOut` and `iconsAwaited`. The Vue and Svelte
    gateways now draw again when a brand set is registered after they drew, as Solid's does.
  - **A page with no build fetches the recipes of the members it draws.** `dist/cdn/` gains
    `polymorph-base.css` (the base layer, the host rule and the rules for an element that has not
    rendered, half a kilobyte) and a stylesheet beside each chunk that holds recipes, which the chunk
    loads and waits for before its elements render. A page that links `polymorph-base.css` in place
    of `polymorph.css` loads about 7 kB of CSS for one Button, theme included, where it loaded 61 kB.
    `polymorph.css` is unchanged apart from one custom property, and a page that links it fetches no
    other stylesheet. `polymorph init --framework elements` writes a page that links
    `polymorph-base.css`. A page that loads `polymorph-all.js`, or whose content policy refuses a
    stylesheet a script adds, links `polymorph.css`.

- 2a81c1a: The pre-paint script applies the device's scheme, and the worn system's default mode, where the
  browser blocks storage. It used to read storage and the device's scheme inside one `try`, so a
  browser that throws on `localStorage` (all cookies blocked, some private modes, a sandboxed
  frame) set no mode, and a reader with a dark device saw a light first paint. Each read of storage
  now has its own `try` and reads as nothing stored. `PREPAINT_SCRIPT`, `prepaintScript` and the
  elements' `prepaint.js` all change. An app that inlines a copy written by `polymorph add` or
  `polymorph init` (`prepaint.ts`, or the script in `index.html`) gets the new one from
  `polymorph update`.
- 2703777: A prerendered page that links `polymorph-base.css` paints its members styled before
  `polymorph.js` runs. `polymorph prerender` and `prerender()` write, after the base link, a
  `<link rel="stylesheet" data-polymorph="sheet">` for each stylesheet the page's prerendered members
  need, at an address beside the base link's, and a second run replaces them. A page that links
  `polymorph.css` gets none, and the warning is now for a page that links neither. A fragment gets no
  link: its report holds a `sheets` entry naming the stylesheets the page that holds it links. The
  no-build files gain `sheets.json`, each tag's stylesheets in the order they apply, and a chunk no
  longer fetches a stylesheet the page already links.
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
- 8c20f50: `PricingTable` marks the plan the customer is on. A plan with `current: true` shows a
  `Current plan` Badge in place of its `badge`, and its action is a disabled Button with the same
  words, whatever `action` holds, so the plan is never offered for purchase again. The words come
  from the new `currentLabel` prop. A current plan that is also `featured` keeps its edge and draws
  the current-plan Badge in place of the featured one, with no solid primary action. The plan's
  item carries `data-current`. The agent bridge lists the current plan as a disabled choice, reads
  its id as `current`, and refuses `choose` on it.
- 3c83bb4: The arrow keys follow the `dir` around a member in every web framework. In a right-to-left
  SegmentedControl, ModeSwitch, Radio group or ChoiceCard group, ArrowLeft moves to the next option
  and ArrowRight to the previous one (`roveRadio` reads the group's direction). In React, Calendar,
  DateRangePicker's month grid, the date and time segments of DatePicker, DateRangePicker and
  TimeInput, and ColorInput's plane and rails follow the `dir` around them where it differs from
  the direction of their locale, which React Aria went by alone. ColorInput's picker hands React
  Aria the same language in a script read the member's way, so a number in its value text may lose
  its region's grouping there. Safari reads that locale's direction from its language alone, so
  there the picker takes the page's `lang` if it is read the member's way, and otherwise Arabic or
  English, and React Aria's own words in the picker are in that language; the picker's `messages`
  keep a host's words. The conformance law runs every key statement of every contract a
  second time in a document that says `dir="rtl"`, with ArrowLeft and ArrowRight swapped.
- d9d3cae: `SearchInput` takes `autoFocus`, Input's prop with Input's meaning: the field takes focus as it
  mounts, for a surface the person has just opened, such as a search page that stands in for a
  command palette. It is never for a field on a page that has just loaded. Without it nothing
  changes. The element takes it as the `auto-focus` attribute or the `autoFocus` property.
- c5145ef: A field that holds a secret no longer has its value in an attribute of the page's HTML, where
  session-replay tools, error reports and saved copies of the page would keep it. A secret field
  is a password field, or a field whose `autoComplete` names a password, a one-time code or a card
  number (`current-password`, `new-password`, `one-time-code`, `cc-number`, `cc-csc`). OTPInput's
  code and an `Input type="password"` (or with such an `autoComplete`) are written through the
  input's `value` property, drawn, controlled, typed or reset, in every web renderer, as
  PasswordInput's password already was. A form's reset no longer writes a secret field's value as
  its default. Nothing changes in how the fields read, post or reset.

  Two things a consumer may see. A server render draws a secret field empty, and the value appears
  when the page hydrates. Input decides whether its field holds a secret at its first draw, so a
  field that becomes a password field later keeps React's behaviour; PasswordInput's reveal keeps
  its password out of the markup.

  The engine exports the rule as `secretField(type, autocomplete)`, `holdsSecret(element)`,
  `writeSecret(element, text)` and `SECRET_AUTOCOMPLETE`.

- dcbb3ae: An application ships less CSS and less JavaScript, and nothing it writes changes.

  - **Each recipe's rules reach an application once.** A recipe that composes from another (the focus
    convention, the motion conventions, Button's recipe under SplitButton's) was published with the
    other's rules written into its own stylesheet, so an application carried one copy for each member
    it imported: the React, Vue and Solid vocabularies' stylesheets held 990 kB of rules of which
    431 kB were distinct. A recipe's stylesheet now holds its own rules, and its module imports the
    stylesheet of each recipe it composes from before its own. The Svelte vocabulary ships its
    recipes compiled (`dist/recipes/`) and the Solid vocabulary's source form (the `solid` condition)
    names the recipes its browser build compiled, so an application that compiles those members no
    longer compiles their recipes. A member's rules follow the rules it composes from, as before. A
    page that also loaded a later member no longer has that member's copy of a shared rule after an
    earlier member's own rules.
  - **A page that animates ships the motion values without their prose.** `MOTION_VALUES.patterns`
    from `@polymorph/engine/motion` holds the three numbers the engine reads from the patterns
    (`collapse.modes.resize.snapBelowPx`, `swap.distance`, `swap.overlap`) and no longer the text
    that describes each pattern. About 1.3 kB less on every page with an overlay or a presence.
  - **A page with no build fetches the motion engine with the first member that uses it.** The chunk
    every elements page fetches no longer holds it, which is about 5.6 kB less JavaScript for a page
    such as one Button. `useDeparture` is exported from `@polymorph/solid` as before.

- Updated dependencies [a6bf38a]
- Updated dependencies [f902a71]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [c5145ef]
- Updated dependencies [a8950ae]
- Updated dependencies [66f18ac]
- Updated dependencies [82fc85c]
- Updated dependencies [5519ee3]
- Updated dependencies [c5145ef]
- Updated dependencies [2694e60]
- Updated dependencies [0b51c63]
- Updated dependencies [0b51c63]
- Updated dependencies [62b6fbc]
- Updated dependencies [0d7f4a2]
- Updated dependencies [ef51ccb]
- Updated dependencies [ea9e1de]
- Updated dependencies [8c20f50]
- Updated dependencies [3c83bb4]
- Updated dependencies [2e1f556]
- Updated dependencies [d9d3cae]
- Updated dependencies [c5145ef]
- Updated dependencies [dcbb3ae]
- Updated dependencies [7d48e9f]
  - @polymorph/solid-ui@1.0.25
  - @polymorph/solid@1.0.25
  - @polymorph/elements@1.0.25
  - @polymorph/screen@1.0.25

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
  - @polymorph/solid@1.0.24
  - @polymorph/elements@1.0.24
  - @polymorph/solid-ui@1.0.24
  - @polymorph/screen@1.0.24

## 1.0.23

### Patch Changes

- cc20dc6: A new member, `AutoHeight`, in the `layout` tier: a wrapper that eases from its old height to its
  new one when its content changes for a reason the product passes as `when` (an error, a step, a
  load state). The height moves only after an update in which `when` changed, compared with
  `Object.is`; any other change of the content's height lands at once. The content is laid out at
  its final size at once and stays interactive while the height moves, the wrapper clips only while
  it moves, and at rest it is a block box at its content's height that draws nothing. A change under
  4px, the `none` temperament and reduced motion land at once, and a first mount never moves. It is
  opt-in: no other member uses it. SwiftUI and Compose do not render it yet.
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
  - @polymorph/solid@1.0.23
  - @polymorph/elements@1.0.23
  - @polymorph/solid-ui@1.0.23
  - @polymorph/screen@1.0.23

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

- c3eeb2b: Five fixes to how members follow a form reset and a disabled fieldset.

  - **TimeInput (React).** A form's reset puts the first time back while a disabled fieldset holds
    the field. Before, it did nothing there.
  - **Select (React).** A reset is reported once after the viewport crossed the sheet breakpoint.
    Before, it was reported twice, the first time with a value that was not the first one.
  - **TreeSelect.** The popup closes when the member becomes disabled while it is open, by its prop
    or by a disabled fieldset, in Vue, Svelte, Solid, Angular and the elements, as it already did in
    React.
  - **DatePicker, DateRangePicker and TimeInput (React).** A reset empties segments a person half
    filled when the value is already the first one. Before, the half-filled segments stayed.
  - **A password field.** A reset keeps the password a field was drawn with. Before, the browser's
    reset emptied it in Solid, Svelte, Vue and the elements. The password is written back to the
    field's value, never to an attribute.

  React `PasswordInput` no longer puts the password in the input's `value` attribute. It wrote
  `value` and `defaultValue` through React, which mirrors them into the attribute, so the password
  was in the page's markup as it was drawn and as it was typed. The member now writes the field's
  `value` property itself and puts the first password back on a form reset.

  A reset a script starts while a person is typing in a React TimeInput, DatePicker or
  DateRangePicker keeps focus on the segment they were in, where redrawing the segments had moved it
  out of the field.

  A revealed password is no longer written to the field's `value` attribute by a form reset on
  Firefox, in every framework.

- 803d304: A member that holds a value now does what a native control does inside a `<form>`, in every web
  framework and as an element.

  - **A reset.** `form.reset()`, or a pressed reset button, puts back the value the member was
    drawn with and reports it as one change. Before, most members kept the changed value. A reset a
    listener cancels resets nothing, except, in React, the members Radix or React Aria reset.
  - **A disabled fieldset.** A member inside `<fieldset disabled>` is disabled: its look, its tab
    stop, its parts that are not native controls and what it tells an agent. It follows the
    fieldset when the attribute changes, and stays enabled in the fieldset's first `<legend>`.
  - **Required.** `required` leaves a native submit to the page, and a law now holds that: no
    member writes the native `required` attribute.

  `Slider`, `DateRangePicker`, `SegmentedControl`, `ToggleGroup`, `ChoiceCard` and `SignaturePad`
  take a `name` and post their value. A ToggleGroup and a ChoiceCard that takes several post one
  input per chosen value under the name, a range Slider its low end then its high end, and a
  DateRangePicker its start then its end. A SignaturePad posts its strokes as JSON text. The prop reaches the Swift and Kotlin contracts,
  where no rendering draws it. In Kotlin the generated composables take `name` before `messages`
  and `id`, so a call that passes those by position needs their names.

  In React the `Slider` no longer moves focus to its thumb when its form resets.

  `RadioGroup` and a single `ChoiceCard` no longer report `null` or an empty string when a reset
  puts back nothing chosen: their handler takes a chosen value, and they report nothing then. A
  `Select` in React reports `null`, not an empty string, when a reset leaves nothing chosen. The
  generated `NumberInput` no longer writes the native `required` attribute.

  The engine exports `followForm`, `followFieldset` and `inDisabledFieldset`, and `@polymorph/react`
  exports `useFormControl`, `useFormReset` and `useFormResetting`, for a vendored or bespoke control
  that should follow its form the same way. The engine's `followFormReset` now hears the reset as it
  bubbles, in the field's document or shadow root, and does nothing for a cancelled reset.
  `docs/consuming.md` states what each member posts and what a reset and a fieldset do.

- Updated dependencies [539a6e9]
- Updated dependencies [c3eeb2b]
- Updated dependencies [803d304]
- Updated dependencies [47cdd77]
  - @polymorph/solid-ui@1.0.22
  - @polymorph/screen@1.0.22
  - @polymorph/elements@1.0.22
  - @polymorph/solid@1.0.22

## 1.0.21

### Patch Changes

- 2014e64: An `AppShell.NavItem` with no `icon` shows its label's initials in a collapsed rail, by Avatar's
  rule ("Web dashboard" is WD), in the glyph's place and colours. It drew an empty tile before. The
  initials are hidden from assistive technology, because the label already names the row, and the
  open rail does not draw them. The Compose rail draws them too.
- 997f59f: `Avatar` takes an optional `status`, `online`, `away`, `busy` or `offline`, and draws it as a mark
  on the circle's edge: a disc, a half disc, a disc crossed by a bar or an open ring, so the status
  reads by shape as well as colour. The mark scales with `size` and has a ring in the surface colour,
  so it stays legible on a picture. Its words ("Online", "Away", "Busy", "Offline") come from the
  new `messages` prop and join the avatar's name; beside a visible name they are read aloud instead
  of being hidden with the avatar. An Avatar without `status` renders as before. The SwiftUI and
  Compose members draw the same mark and say the same words.
- 45dcd2d: A new member, `EmojiPicker`, in the `controls` tier: a grid of emoji under a row of category
  tabs, which reports the emoji a person presses through `onSelect`. It offers the emoji of
  Unicode's Emoji 13.1 and earlier, in their default form, in eight categories, with no names and no
  search. A product can pass its own short list or groups through `categories`, and its own words
  for the category names through `messages`. The grid is one tab stop, the arrows move in two
  dimensions and follow a right-to-left document, and the tabs move between categories. The table
  is built on first use, so a page that never draws a picker does not carry it.
- 95cfc9a: `EventCalendar` lays events out on the days and hours they fall on, for a team's schedule,
  bookings or shifts. It shows a month grid, a week of hours or one day's hours, with a header that
  moves to the previous or next period, to today and to another view. Pass `events` with a wall-clock
  `start` and `end` each, and `onSelect` or an `href` per event to let people open one. The engine
  exports the layout every renderer draws (`eventCalendarLayout`).
- bb66b73: `FeatureGrid` is new: what a product offers, as a grid of short points under a page's `Hero`.
  Each feature is a heading at the level `headingLevel` gives and a sentence or two, with an
  optional icon above them that a screen reader skips. `columns` is a ceiling of two, three or
  four, as on `Grid`. A feature with `href` makes its title a link, which `onNavigate` routes.
- 0c96ed7: A new member, `Listbox`: a list of options that stays open on the page, from which a person
  chooses one or, with `multiple`, several. It takes Select's `options`, groups and disabled options
  included, holds a value, posts it under `name` and takes a FormField's label. It has one tab stop,
  the arrows, Home, End and typeahead to move, Space to choose, Shift for a run and Control or
  Command with A for every option. Eight rows show, and the list scrolls inside its box.
- 873f8f4: `NotificationCenter` is new: the bell for a product's top bar. Put it in `AppShell`'s `topbar`
  with `label="Notifications"` and the notifications the product keeps as `items` (each with an
  `id`, a `title`, an optional `description`, `time`, avatar or icon and `href`, and `read`). The
  bell names and draws the unread count, or `unreadCount` when the product knows more than it has
  loaded, and announces a rise politely. Its panel lists the notifications, marks each unread one
  in words, and offers "Mark as read" on a row (`onRead`) and "Mark all as read" (`onReadAll`); a
  row opens through its link, `onNavigate` or `onSelect`. `loading`, `hasMore` and `onLoadMore`
  load further windows, and `messages` carries every word it writes. Use `Toast` for the outcome of
  an action that leaves by itself, and this for what stays until it is read.
- bb66b73: `PricingTable` is new: a product's plans side by side, each with its name, an optional badge
  and description, its price as a figure that steps down to fit, the features it includes and
  lacks, and an action that is a `Button` or a `Link` drawn as one. Prices, feature lists and
  actions line up across the plans. The featured plan has an accent edge and a solid action, and
  the plans stack in their order on a narrow page. A lacking feature is read as "Not included",
  which `excludedLabel` replaces.
- 45dcd2d: A new member, `Reactions`, in the `controls` tier: the row of emoji people answered a message or
  a comment with, each with its count, and a button that opens an `EmojiPicker` to add one. Each
  pill is a toggle named by a sentence ("3 people reacted with 👍, including you"), drawn with an
  edge and the accent when the person reacted, and lists who reacted in a tip. A press or a choice
  reports the emoji through `onToggle`, and the app keeps the counts. Without `onToggle` the row is
  shown and takes no press, and `disabled` turns every pill and the add button off.
- c1c0b14: `SignaturePad` is a new control: a field a person signs with a finger, a pen or a mouse. Its
  value is the strokes, in units of the pad's height, so a signature stores as JSON and draws at
  any width. Each stroke's width follows the pen's pressure or the speed of the line, and a tap
  leaves a dot. Undo and Clear are Buttons. `signaturePng` and `signatureSvg` export the strokes
  in black on a transparent ground. A canvas cannot be signed by keyboard, so a product that needs
  another way offers a typed name as its own field.
- f1dc0c2: SiteFooter is new: the foot of a public site's pages, with the brand and a short line, columns of
  links and a closing row. Each column is a navigation landmark named by its heading, at the level
  `headingLevel` sets. The closing row holds a note, the `legal` links and a control at its `end`.
  The columns share one row on a wide footer, two on a tablet's width and one on a phone's, and
  `onNavigate` routes the brand and every link.
- f1dc0c2: SiteHeader is new: the bar at the top of a public site's pages, with the brand linking home, the
  site's first-level links and the actions at its end. A link with `items` is a disclosure button
  that shows a panel of links under it, and Escape, a press outside or focus leaving the group
  closes it. Below a `48rem` header the links move behind one menu button, which opens them in a
  Drawer from the start edge; a container query makes the switch, so the first paint is right.
  `current` names the page by its id, `sticky` holds the bar at the top of the window, `onNavigate`
  routes the brand and every link, and `messages` replaces the words the header writes itself.
- 5979afe: `SortableList` is a list a person puts in order, such as the columns of a table, priorities or a
  playlist. Each row has a handle. A row moves by a drag of the handle with a mouse, a finger or a
  pen, by the keys on the handle (Space or Enter lifts, the arrow keys move, Space or Enter drops,
  Escape puts back), or by a press on the handle and then on the Move up and Move down Buttons the
  held row draws. All three call `onChange` once with the new order of ids. The order is
  controlled by `value` or held by the list. A row with `disabled` does not move, and `disabled` on
  the list stops every row. Every move is announced, in words `messages` replaces. An agent reads
  the order and moves a row with `move`. The engine exports the moves as `attachSortable`,
  `moveSortableRow` and `sortableOrder`, which every framework's SortableList uses.
- bb66b73: `Testimonial` is new: one customer's words, drawn as a quotation with the person's name and
  role under it. A picture is an `Avatar` beside the name, a rating is `Rating`'s shown form
  above the quote, and `href` makes the name a link to where they said it. `ratingLabel` writes
  the rating's spoken sentence in the page's language.
- 997f59f: `ToggleGroup` is a new member: a row of chips any number of which may be on at once, applied
  immediately, for filter chips over a list ("Open", "Mine", "Overdue") or the days a schedule
  repeats on. Give it `options`, a `label` that names the group, and `value` and `onChange` (a list
  of the values that are on, in options order). A chip that is on shows a check as well as the
  accent colour, and the chips wrap at a phone's width. Use SegmentedControl when exactly one value
  is always held, and CheckboxGroup when the choices answer a form's question.
- f32f180: A new member, `Toolbar`: a labelled row of commands that is one tab stop. Use it where a screen
  puts a row of Buttons above the thing they act on, such as a document's formatting, a table's
  selected rows or an open message. Pass `label` and `items`, each a command with an `id`, a
  `label`, an optional `icon` (the command then draws its icon alone), `pressed` for a toggle,
  `tone="danger"`, `disabled` and `onSelect`, or `{ kind: 'separator' }` between groups. The arrow
  keys, Home and End move between the commands in the reading direction, and the commands that do
  not fit the container move into a "More" Menu at the row's end, named by `overflowLabel`. The
  engine exports the measure every renderer uses, `toolbarFit` and `watchToolbarFit`.
- 0c96ed7: A new member, `TransferList`: two lists side by side, the options not chosen and the chosen ones,
  with Add, Add all, Remove and Remove all between them. Each list is a Listbox of several choices,
  Enter or a double press moves one option, a move is announced, and the value is reported in
  options order. Below a container width of `36rem` the lists stack. It does not filter, reorder
  or take a dragged option.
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

- d0eeeba: A new member, `VirtualList`, draws a long list of rows, such as an inbox of ten thousand messages,
  and keeps in the page only the rows in view and a few on each side. Rows may differ in height: each
  is measured when it is drawn, and the rows in view do not move while rows above them are measured.
  It asks for more rows with `onLoadMore` when its last row is drawn, shows placeholder rows while
  they load, and shows its `emptyState` when there are none. Each row says its place in the whole
  list, a focused row stays in the page while it scrolls out of view, and an agent reads rows that
  are not drawn and chooses one. The engine exports the window it uses, `virtualWindow`, so every
  framework's member draws the same rows.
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
  - @polymorph/solid-ui@1.0.21
  - @polymorph/solid@1.0.21
  - @polymorph/elements@1.0.21
  - @polymorph/screen@1.0.21

## 1.0.20

### Patch Changes

- e1759e0: Link, Card's link, `List.Item`, SectionNav and Breadcrumbs route a click through the application's
  navigation given to `PageTransitions` in Vue, Svelte, Solid and Angular, and in the elements, which
  draw the Solid members, as they do in React and as `AppShell.NavItem` already did: a member with no `navigate` of its own hands a click
  that would navigate this tab to the application's router instead of the browser. A member's own
  `navigate` still wins, and with neither the browser follows the link. In every renderer, React
  included, a crumb chosen from Breadcrumbs' overflow does the same, where it opened the address
  before.
- 534dcbf: `PageTransitions`, the provider an application mounts once, takes the application's router:
  `onNavigate` in React, Svelte and Solid, `@navigate` in Vue, `(navigate)` in Angular. A member that
  routes its clicks and has no `onNavigate` of its own hands a click that would navigate this tab to
  it, in place of the browser; a member's own `onNavigate` still wins, and with neither the browser
  follows the link. In React every member that routes through the shared click handler reads it
  (Link, `AppShell.NavItem`, Card's link, `List.Item`, SectionNav, a Breadcrumbs crumb). In Vue,
  Svelte, Solid, Angular and the elements, `AppShell.NavItem` reads it. The engine exports
  `provideAppNavigation` and `appNavigation`, through which the provider gives it.
- 2b3d4f4: AppShell takes `compactNavigation`, `'drawer'` or `'bar'`. `'drawer'` is the default and draws what
  a phone drew before. `'bar'` draws the NavItems the app already passes in `sidebar` as a bar along
  the frame's foot below the drawer breakpoint, in place of the drawer: each item its glyph over its
  label, the current one in the selection treatment, its `end` at the glyph's top end. The bar holds
  one to five NavItems and no `sidebarFooter`; a rail with more, or with a foot, stays the drawer on a
  phone, so no destination and no account control is lost. At frame widths nothing changes. The
  root carries `data-bar` while the phone's navigation is the bar. A frame that wants the bar and
  has an account in a UserCard foot moves the account to `topbar.trailing`.

  On iOS the bar is the system's tab bar (a `TabView` with one tab per NavItem, each tab keeping its
  own navigation stack), and on Android Material's `NavigationBar` inside the pairing's Material
  bridge. Both platforms now have `AppShell.NavItem` (`PMAppShell.NavItem` in SwiftUI,
  `PMAppShellNavItem` in Compose), the rail's row, which is how the bar reads the destinations:
  `sidebar` takes NavItems on every platform. A rail of other views keeps working and stays the
  drawer.

  The engine exports `railFitsBar` and `APP_SHELL_BAR_MOST`, the count every renderer uses.

- 9f2e0e8: AppShell no longer draws a topbar that holds nothing. The page draws its title, and the topbar
  holds the app's `leading` and `trailing` slots and the drawer's `menu` button. A frame given no
  `topbar` slot now draws no band across its top at frame widths with the rail, and on a phone with
  the bar: the content region starts at the frame's top. With `navigation="top"` the topbar is drawn
  as before, because it continues the navigation's row, and on a phone with the drawer it is drawn
  for its `menu` button.

  What changes for an existing app: a frame that passes no `topbar` at all loses the empty 56px band
  at desktop widths, so its pages start 56px higher. A frame that wants the band back passes what
  belongs in it (a search field, Breadcrumbs, the account). The topbar's grid row is now `auto` and
  the topbar carries the `--pm-shell-topbar-height` minimum itself, so a drawn topbar is the same
  height as before.

  On iOS the navigation bar of the tab bar's root page is hidden when the topbar holds no slot, and
  on Android the topbar is not drawn when it holds no slot and has no menu button.

- d6d223e: `AppShell.NavGroup`'s label carries a NavItem's 1px border, drawn in no colour, so its words
  start where a row's glyph and text do: 21px from the rail's edge at standard density, where they
  started at 20px.

  On a phone, in a window narrower than `30rem`, a `Breadcrumbs` trail in AppShell's topbar draws
  the current page alone, so the topbar keeps one row. Before, the trail took the topbar's first row
  and the actions a second. The topbar sets `--pm-trail: folded` and Breadcrumbs' recipe answers it;
  a trail anywhere else draws every crumb. The leading slot gives up its room before the bar wraps,
  down to the menu button and one shortened crumb, and it clips along the line, so words that still
  do not fit end at the slot and are not drawn over the actions. The page under the bar draws its
  own title and its way back. No prop is added. The SwiftUI and Compose shells are unchanged.

- 0f14224: AppShell takes `resizable`, default `false`. With it, the rail's end edge carries a handle at
  frame widths with the rail layout. A drag on the handle sets the rail's width between
  `--pm-shell-sidebar-width-min` (seven eighths of the rail's width) and
  `--pm-shell-sidebar-width-max` (twice the rail's width, at most half the window), and a press folds
  the rail or opens it through the same state as the collapse button, so a controlled shell hears
  `onCollapsedChange`. The handle is a focusable separator named by `messages.resizeSidebar`
  (default "Resize sidebar") with the rail's width as its value: the arrows step it by two
  hundredths of the frame, PageUp and PageDown by a tenth, Home and End go to the least and the most
  width, and Enter folds or opens the rail. The width lasts as long as the shell is mounted, and the
  shell takes no width prop and reports none. A shell without `resizable` is unchanged, and no
  handle is drawn below the drawer breakpoint or with `navigation="top"`.

  The engine exports `beginRailDrag`, `endRailDrag`, `markRailHandle`, `railDragWidth`,
  `railPress`, `railSpan` and `railWidthForKey`. On iOS and Android `resizable` is a field of the
  contract the SwiftUI and Compose shells do not draw: the platform's own sidebar keeps its width.

- f06b6ec: AppShell starts a new page at its top: a new `transitionKey` scrolls the content region, the
  frame's scroll container, back to the top, which a router's own scroll restoration cannot reach.
  The first page keeps the scroll the browser gave it. An app that scrolled `main` to the top itself
  on each page change can drop it.

  A window that narrows past the drawer breakpoint now draws the rail closed at once, as the drawer it
  has become, instead of showing it over the page while it slides away.

- 3fb034f: On a phone, in a window narrower than `30rem`, AppShell's topbar draws a `Button` or a
  `SplitButton` that has an `icon` beside its label as its icon alone, square at its control height,
  so the topbar's slots and its `menu` button keep one row. The label stays in the button: it is
  still the button's name, for a screen reader and for an agent, and it shows as the button's name
  tip on hover and keyboard focus, as an icon-only Button's does. A Button with no `icon` keeps its
  label, and above `30rem` nothing changes. No prop is added and an application changes nothing. A
  topbar that wants a label kept on a phone passes the Button without an `icon`.

  The fold is CSS, so a page rendered on a server draws the icons alone from its first paint. The
  topbar sets `--pm-action-label: folded`, and Button's recipe answers with a style query on a
  Button that carries the new `data-leading-icon` attribute (on a SplitButton, its primary half).
  The engine's `nameTip` takes an optional fourth argument, `folds`: with it the tip opens only while
  the control's recipe has folded its label.

  The SwiftUI and Compose shells do not fold.

- e7279d5: `ApprovalCard` takes `tone="neutral"` for an everyday request, such as sending a message or adding
  an event. The card is drawn on `bg.subtle` inside `border.default` with a `help` glyph, and keeps
  its pending and decided faces and its accent approve Button. On iOS it is `tone: .neutral` and on
  Android `tone = PMApprovalCardTone.Neutral`. The default is still `warning`, so an existing card
  draws as before.
- 702b0c3: `AudioPlayer` takes an optional `onPositionChange(seconds)`, called with the position its clock
  shows, in whole seconds, each time that changes: once a second as the recording plays, each second
  the scrubber passes as a person moves it, and the length at the end. It is not called for the
  position the player is first drawn at, and a pause does not call it. It adds no timer: it follows
  the clock the player already draws. Vue emits `positionChange`, Svelte and Solid take
  `onPositionChange`, Angular binds `(positionChange)`, and an element dispatches
  `poly-position-change` with the seconds as its `detail`. On iOS and Android `PMAudioPlayerProps`
  takes `onPositionChange` and the SwiftUI and Compose players call it the same way.
- 10ea498: `AuthPage` takes an optional `onSubmit`. With it the card's fields and actions are a real form, so
  Enter in a field submits the step, and a submit while a field is invalid focuses that field
  instead, as `FormPage`'s does. On iOS and Android a `submit` Button in the card submits it, and on
  Android so does the keyboard's action key.

  A new `transitionKey` now moves focus to the new step's title once it is drawn, unless the step
  put focus in one of its fields, as `AppShell` arrives at a new page. Focus was left on the
  document when the control that was pressed left with the old step.

  `backAction` sits on its own line above the title on every platform, as `DetailPage` draws its
  back. Beside the title, a labelled back control squeezed the title into a narrow column. A page
  with a back action is one line taller.

- d6d223e: A small `Avatar`'s initials are drawn at 0.44 of its diameter, 10.6px in the 24px circle, where
  they were `text.xs` (12.5px) and two capitals reached the circle's edge. The family, weight and
  tracking stay `text.xs`'s. The `md` and `lg` sizes are unchanged.

  In an `Avatar.Group`, each mark overlaps the one before it by an eighth of its diameter, where it
  was a quarter: 3px, 4px and 6px at `sm`, `md` and `lg`, where they were 6px, 8px and 12px. With
  the 2px ring, a quarter reached into the second initial of the mark it covered. A group is wider
  by the difference for each mark after the first.

- d6d223e: A `Banner`'s `action` box is one small control tall (`--pm-control-height-sm`, 32px at standard
  density) and sets the message's text step, `text.sm`. A `Link` action, which takes the step it
  stands in, was drawn in the page's body text beside the smaller message and sat above the centre line the
  icon and the dismiss button share; it is now in the message's step on that line. A Button action
  is unchanged, because it sets its own height and text.
- 25390f0: A horizontal stacked or diverging BarChart takes each segment's 2px surface gap at its baseline
  end, as a vertical one does. Before, the gap was taken at the data end, so the first two segments
  of a stack touched and the outermost ended 2px short of the stack's total.
- 7cfba95: A horizontal BarChart's height follows its categories. Its frame takes its `size`'s height at
  least, as before, and past it a row per category (`--pm-chart-height-row`: one line of the axis
  label and `space-4`, 30.75px at standard density), so a chart of twelve bars is taller than one of
  three and names every bar instead of every other one. Grouped and stacked bars count their
  categories, not their series. A vertical chart, and a chart with no rows, keeps its size's height.
  The frame carries the count as `data-rows`, and the engine's `barChartModel` gives it as `rows`.
  A layout that set a horizontal chart's `size` to fit its bars now gets at least that height; one
  that relied on a fixed height for many bars gets a taller chart. The SwiftUI and Compose charts are
  unchanged.
- 1263050: A `Button` that draws its own label keeps it as its accessible name inside a `SettingsRow`. The row
  named its control by the row's label, so a "Sign out" Button beside a row that names the person
  was announced as the person's name, and a person who speaks the words they see could not name it
  (WCAG 2.5.3). On the web the ids a caller passes in `aria-labelledby` now describe a labelled
  Button (`aria-describedby`) and still name an icon-only one; on Android the row's label names an
  icon-only Button only. A labelled Button in a SettingsRow is now announced by its own words, with
  the row's label as its description on the web.
- c2603f7: Card takes `media`: a picture at the top of the card, edge to edge and clipped to the card's
  corners, such as an Image or a Carousel of Images. The title and the children keep the card's
  padding under it, and a padding patch pads them and leaves the media edge to edge. In a linked
  card, a media part that holds controls (a Carousel's Buttons, its dots and its swipe) keeps them
  operable: the stretched link covers the body, and a press on the media that lands on none of its
  controls opens the card, with its modifier keys. A media part with no control, such as one
  Image, stays under the link. The card carries `data-media`; the parts carry
  `data-card-part="media"` and `data-card-part="body"`. The SwiftUI and Compose Card take the same
  prop (`media`), and a tap on the picture opens the card.

  The linked card's focus mark now follows its link alone (`:has(.cover:focus-visible)`), so a
  control in the media draws its own mark and the card none. A linked card without media holds no
  control, so nothing changes for one. Cards without `media` draw as before.

- 3bd5e6f: Card has a record form. A card that stands for one thing (a project, a person, an album) takes
  List.Item's parts: `description` (one line under the title), `leading` (a mark before it: an
  Avatar or an Icon) and `trailing` (a Badge at the end of the title's row, or a control in a card
  with no link). A card with any of them, or with `href`, is a record: its title is drawn as a name
  (Heading's `md` step, the primary colour, the case it was written in) and the parts sit in one
  header row before the children, which wrap and never widen the card. A card with a title alone
  is a section and keeps its overline. A control in `trailing` of a linked card is under the link
  and gives the development warning a control in the children gives. The parts carry
  `data-card-part="header"`, `"leading"`, `"description"` and `"trailing"`.

  Card takes `size`, `'sm'` or `'md'` (the default). `sm` has the pane inset and one step less room
  under the title, for a card that is one of many. A padding patch still decides on a small card,
  and on its body under a media part. Every card carries `data-size`.

  A title or a header row with nothing under it has no room under it, so the card's inset is the
  same on every side. A Card publishes its inset as `--pm-surface-bleed`, and a Table or a List
  that is its child reaches its edges.

  The SwiftUI and Compose Card take the same props and draw the record's header row, the name and
  the small inset.

- 846a863: Card gives React's development warnings in every renderer: a linked card whose cover covers a
  control, which cannot then be reached, and a Card inside another Card or inside a ListPage's
  panelled body, as cards do not nest. A production build says nothing.
- e01eb5e: Carousel's `previousLabel` and `nextLabel` are optional. Without them the travel Buttons are named
  "Previous slide" and "Next slide", the same words on every platform: on iOS and Android they are
  `PMStrings.carouselPrevious` and `carouselNext`, which an app translates as it does every
  default. A Carousel that passes its own names is unchanged.
- 7fd622c: `ChatThread`'s "Jump to latest" control stands on an opaque backing (`bg.overlay` at the control
  radius with the transient shadow), as Lightbox's controls do. The outline Button had no fill, so
  the turn under it showed through its label.
- d6d223e: `TagInput`'s and `MultiSelect`'s chips take Badge's shape, so a value reads the same as a chip in a
  field and as a Badge in a table, and the chip's corner sits inside the field's. At standard density:

  |                                                    | Before                                              | After                                                                                   |
  | -------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------- |
  | a chip's corner, and its remove button's           | a pill (`--pm-radius-pill`)                         | Badge's, `--pm-radius-detail` (4px in the reference system)                             |
  | a chip's height                                    | 28px (`--pm-control-height-sm` less `--pm-space-2`) | 24px (less `--pm-space-3`)                                                              |
  | a chip's label inset                               | 4px (`--pm-space-2`)                                | 8px (`--pm-space-3`), Badge's                                                           |
  | the remove button                                  | inside the chip's inset                             | in the chip's end, square at the chip's inner height (22px); its hit area is still 32px |
  | the room between chips, and between lines of chips | 2px (`--pm-space-1`)                                | 4px (`--pm-space-2`)                                                                    |
  | the field's block padding                          | 2px                                                 | 4px (`--pm-space-2`), the same as its inline padding; 2px at `sm`                       |

  A chip stands the field's padding from the field's edge on every side, and the same distance from
  the next chip. The SwiftUI and Compose chips take `radius.detail` in place of the pill and keep
  their own measure.

- 65d8aa1: `ChoiceCard` takes `invalid` and `id`, and a `FormField` governs it as it governs `RadioGroup`:
  the field's label names the group, its error describes it and marks it invalid, and its `id` is on
  the group, so an `ErrorSummary` link to a choice the form refused puts focus on the first card.
  An invalid group draws every card that is not chosen in the danger border, on every platform.
- 580430e: `CitationSource.href` is optional. A source with no address, such as a file the reader uploaded,
  draws its Citation mark as text with no link and no preview, and its SourceList title as text with
  no glyph. A source with an `href` draws as before.
- a1135e7: `Citation` takes an optional `onNavigate(href)`, the routing seam Link has, for a source inside the
  application. Given it, the mark opens in this tab, with no `target`, and a click with the primary
  button and no modifier key goes to `onNavigate` with the source's `href` in place of the browser's
  navigation; a click that opens a tab or a window stays the browser's. Without it the mark opens
  its source in a new tab, as before. Vue listens with `@navigate`, Angular binds `(navigate)`, an
  element dispatches `poly-navigate`. On iOS and Android `PMCitationProps` takes `onNavigate`, which
  receives the tap in place of opening the address. A React Citation without `onNavigate` stays a
  server component.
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

- b6c2202: Command reports its query. `onQueryChange` (Vue's `@query-change`, Angular's `(queryChange)`,
  the element's `poly-query-change`) is called with the field's text as the palette opens, where it
  is empty, and on every change after. With `filter={false}`, an application
  filters `items` by it, so a palette whose commands the application finds itself now works.
- e8999aa: `ConfirmDialog`'s `description` is optional on every platform. A confirm whose consequence is
  plain from its question ("Sign out?") draws its title alone above the footer; on iOS the
  system's confirmation has no message, and on Android the sheet has no body text. A call that
  passes a description draws as before. The spec now writes down where focus starts: on cancel at
  `danger`, on confirm at `accent`, in the phrase field with `confirmWith`, however the dialog
  opens. It also records that on iOS the system may draw no cancel words: on an iPad and on iOS 26
  the confirmation is a popover that a tap outside cancels.
- f7ca65f: Below its breakpoint, a ConversationPage whose aside arrives after the page is drawn opens the
  aside's drawer, which takes focus by Drawer's policy and gives it back to the composer when it
  closes. An aside the page is drawn with stays behind its toggle, as before. SwiftUI and Compose
  open their drawer the same way.
- 2ecaf72: ConversationPage keeps its thread and composer when the aside arrives, leaves or moves between
  the split and the drawer: a draft the application does not hold, the focus in the composer and
  the thread's scroll position stay. The page's body is always a SplitPane, and a SplitPane whose
  `end` holds nothing (`null`, `undefined` or a boolean in React, an empty `end` slot elsewhere)
  draws its start pane alone, with no separator, filling the split. Its floors are measured again
  when the separator arrives. In the Angular foundation, `watchMeasured` compares a watched list
  value by value, so an effect that watches several values, one of them read from a slot, runs when
  one of them changes and not after every render.
- a9c0f4b: ConversationPage takes SplitPane's `defaultRatio` and `onCommit`, both optional and under
  SplitPane's names, as MasterDetailPage does: the thread's share of the split when the page is
  drawn (default `0.58`, as before), and the share where a person lets go of the separator or a key
  moves it. A product stores that share and passes it back as `defaultRatio` to keep the split
  across a reload. Vue reports it as `@commit`, Angular as `(commit)` and an element as
  `poly-commit`; Svelte, Solid, SwiftUI and Compose take `onCommit`.
- b5ef618: Countdown takes `largestUnit`, `'hour'` (the default) or `'day'`. With `'day'`, a time of a day or
  more is written with the days in front of the clock, as the locale abbreviates a number of days
  (`5d 01:02:05`), and said with them ("5 days, 1 hour, 2 minutes, 5 seconds"). It is
  `largestUnit: .day` in SwiftUI and `largestUnit = PMCountdownLargestUnit.Day` in Compose. Nothing
  changes for a Countdown that does not pass it: the hours still count past a day (`121:02:05`).

  The spec and `until`'s doc comment on every platform now list the forms `until` is read in. A
  time followed by a zone's name in brackets, which `ZonedDateTime.toString()` writes, names no
  moment and draws nothing; pass `toInstant().toString()`.

- 879360f: Dashboard's stat row is two across below `52rem` on the web, and below `44rem` in SwiftUI and
  Compose, where it followed Grid's rule and fell to one stat per row below `28rem`. Three stats no
  longer fill a phone's first screen before the first panel. A stat's figure steps down to fit its
  half-width card rather than break, so the numbers stay whole. What changes for a consumer: a
  Dashboard on a phone, or in any page narrower than that line, draws its stats two to a row (two
  side by side, three as two and one, four as two and two). The web's line is `52rem`, not the
  body's `44rem`, because four across between the two leaves a card narrower than a label of three
  words and its icon, and the label takes three lines. Nothing else moves, and Grid itself is
  unchanged.
- 765dd0e: A `DataTable` column's `cell` receives the row's index in `data` as a second argument,
  `cell(row, index)`, from `0`, for a cell that numbers its rows. A cell that takes the row alone
  works as before. In Svelte the snippet takes it as its second parameter
  (`{#snippet cell(row, index)}`); in Angular the template reads it from its `args`
  (`<ng-template #cell let-row let-args="args">`, `args[1]`). The SwiftUI and Compose tables pass
  the row only.
- 0a98e87: `DataTable`'s `emptyState` takes `null` where the page around the table owns the empty case, as
  a ListPage or a SearchPage does with its own EmptyState. With no rows the table then keeps its
  header over no rows and its name, and its root takes no `data-empty`. The prop stays required,
  so every table still says what it shows with no rows; a table with an `emptyState` draws as
  before. On iOS and Android the contract's `emptyState` is optional in type and keeps its place
  in the initialiser, so a call that passes one compiles as before, and the SwiftUI and Compose
  tables draw the header over no rows for `nil`.
- aa78213: `DataTable` fits the width it is given. A column may say `width: 'fill'`: it takes the room the
  other columns leave and wraps its text there. The new `overflow` prop says what the table does in
  a container narrower than its columns: `'fit'`, the default, lets the fill columns give their room
  up first, down to a floor of two of `--pm-space-10`, before the table pans; `'scroll'` keeps every
  column at its own width and pans. Every other column keeps its own width, so a short value is
  never broken to make room. A table written without `width` draws as before.

  Each data header and cell now holds its content in one `<span>` box, which carries the column's
  `data-width`; the root carries `data-overflow`. The types `DataTableColumnWidth` and
  `DataTableOverflow` are exported. On iOS and Android the column's `width` and the table's
  `overflow` are fields of the contract that the SwiftUI and Compose tables do not draw.

- 019a84e: A `DataTable` column may take a `hideOrder`. In a `fit` table that does not fit once its fill
  columns are at their floor, such columns leave one at a time, the lowest order first, and of two
  with the same order the one further along the row first; they come back in the reverse order once
  the table's own region has room for them. The sorted column never leaves; the first column leaves
  like any other when it has a `hideOrder`, so a table whose first column is an id or a date keeps the
  column that names its rows. A table that still does not fit pans. A column that has left is not
  drawn, header and cells together, and its data is drawn nowhere else. In `scroll` no column leaves.
  A table whose columns carry no `hideOrder` draws as before.

  The agent bridge reads the columns that have left as `hidden`, by key. The engine exports
  `fitTableColumns`, which every renderer's DataTable measures with. On iOS and Android `hideOrder` is
  a field of the contract that the SwiftUI and Compose tables do not draw.

- d6d223e: A `DataTable`'s pager and bulk bar stand the pane inset, 16px at standard density, in from the edge
  of the panel or page the table sits on, as the table's first and last cells do. The pager takes it
  on its sides and below it, where its words ended at a panel's edge and a rounded corner cut them;
  the 12px above it is unchanged. The bulk bar takes it above it and on its sides, where it had none;
  the 8px under it is unchanged. Inside a `Card` they take nothing more, because the card's own inset
  is already round them. The SwiftUI and Compose tables are unchanged.
- a13c382: `DataTable` columns can be resized. Passing `columnWidths`, even as an empty record, gives each
  column but a `fill` one a separator at its header's end, which a reader drags or moves with
  SplitPane's keys: the arrows by two hundredths of the region, PageUp and PageDown by a tenth, Home
  and End to the least and the most width. The table stores nothing: it calls
  `onColumnWidthsChange` with the widths, in pixels by column key, when the reader lets go and after
  each key step, and draws them once the application passes them back. Every column keeps at least
  one of `--pm-space-10`, or its own width when that is less. Below a phone width there are no
  separators and the columns take their own widths. `messages.resizeLabel` names a separator from
  its column's header; the default is "Resize {header}".

  The grid gives a header's separator the tab stop after the header's and leaves its keys to it.
  `Table.Header` takes `end`, drawn in the cell after the content and the sort control, where
  DataTable draws the separator. The engine exports `beginColumnDrag`, `columnDragWidth`,
  `columnSpan`, `columnWidthForKey`, `endColumnDrag` and `markColumnSeparators`. On iOS and Android
  `columnWidths`, `onColumnWidthsChange` and `resizeLabel` are fields of the contract the SwiftUI
  and Compose tables do not draw.

- d7cc4f5: A `DataTable` column may state its width: `width: 'sm'`, `'md'` or `'lg'` makes its content one,
  two or three of `--pm-space-10` wide in `fit` and in `scroll`. Its text wraps at that width,
  content that cannot wrap widens the column, and the column takes spare room only after the
  others. `DataTableColumnWidth` is now `'fill' | 'sm' | 'md' | 'lg'`; a table that states no width
  draws as before. The SwiftUI and Compose tables do not draw the new values.
- f7a3af2: A press on a `DatePicker`'s or a `DateRangePicker`'s field opens its calendar, on every web
  renderer. It used to focus a segment and open nothing, so only the calendar button opened it.

  - A mouse press, a touch tap or a pen press opens it, on a segment or between or around the
    segments. Focus stays in the field: in the pressed segment, or, for a press between or around
    the segments, in a segment (the last one before the press, else the field's last, and back to
    the first empty one). The calendar takes no focus on this path, so the person can type the date
    at once, and the calendar marks the date they type, or press a day.
  - Focus alone opens nothing: Tab, a script's `focus()`, or focus returned to the field. A
    disabled field opens nothing. The clear button and the calendar button keep what they do.
  - While the calendar is open, a press on the field leaves it open. Escape closes it and leaves
    focus in the field. A press on a day commits it, closes the calendar and moves focus to the
    calendar button, as before. Focus or a press outside the field and the calendar closes it.
  - The calendar button, Enter, Space and Alt+ArrowDown still move focus to the calendar's day.
    Alt+ArrowDown in a segment while the calendar is open moves focus there too.
  - Below `30rem`, where the calendar is a sheet, a press on the field opens the sheet with focus
    on the calendar's day, as the calendar button does.

  No prop is new and none changed.

- af516c0: DetailPage takes `media`, the entity's picture: an Image, or a Carousel of them, drawn after the
  back control and before the header at the width of the page's content box, at the picture's own
  ratio, with the page's gutter above the header. It carries `data-detail-page-part="media"`. The
  SwiftUI and Compose DetailPage draw it in the same place, in every load state. A page without
  `media` draws as before.
- 6f9b351: DetailPage's `backLabel` and `onBack` are optional. Given together, they draw the back Button
  first, as before. With neither, the page draws no back control and the picture, or the header,
  is its first line: a DetailPage pushed onto a SwiftUI `NavigationStack`, whose bar already draws
  Back, passes neither and shows one way back instead of two. One without the other draws nothing.
  A page that passes both draws as before.

  On iOS the generated `PMDetailPageProps` and `PMDetailPage` initialisers now take `title` before
  `backLabel` and `onBack`, because required arguments come first: a call that passes `backLabel`
  and `onBack` before `title` moves them after it. On Android the named arguments are unchanged.

- 7ce1d32: `EmptyState` takes `headingLevel` (2, 3 or 4, default 2), as Card does: the title's element and
  the level a screen reader announces, never its look. An empty state inside a section titled at
  level 2 takes 3. On iOS it is the heading level VoiceOver reads; Android's headings have no level,
  so it is recorded in the member's identifier. An EmptyState without it draws as before.
- 278e190: `ErrorSummary` moves focus into a field whose id is on a group, in every web renderer. A
  `DateRangePicker` inside a `FormField` puts the field's id on the group around its segments, and a
  group takes no focus, so the summary's link scrolled to the field and left focus on the link. The
  link now focuses the field's first control.
- 2a5139a: A figure never breaks inside itself. A Stat's value, and the value in a DonutChart's centre, is
  one line in every renderer: when it is wider than its box at its size, it is drawn a step of the
  type scale smaller (Stat: `text.3xl`, `2xl`, `xl`, `lg`; DonutChart's centre: `text.2xl`, `xl`,
  `lg`), and when even the last step is too wide, at that step scaled down to the box. Before, a
  Stat in a narrow card inside AppShell broke "JP¥158,460" into "JP¥158,46" and "0", and SwiftUI
  and Compose wrapped a long value onto a second line.

  What changes for a consumer: a value that fits draws as before. A value that did not fit is now
  smaller and on one line, and the stat keeps the height of one whose value fits. A delta's value
  no longer wraps. DonutChart's centre is now text laid out over the ring, in the square inscribed
  in its hole, with the label under the value, where the label could be drawn over a tall value
  before. The engine's `DonutCenterDrawing` gains `width`, that square's side; `labelY` is kept and
  no member reads it. No prop is added.

- 7d23b7b: A FileUpload item takes an optional `retryable` (default `true`). A failed row whose `retryable`
  is `false`, a failure sending again cannot mend such as a file over the size limit, draws no retry
  Button even when the field has `onRetry`, and an agent's retry of it is refused. SwiftUI and
  Compose take it on `PMFileUploadItem`.
- b2ffd88: FilterBar can fold its filters behind one control: one optional prop, `fold`. `fold="narrow"`
  keeps the filters in the row from a `36rem` bar, as compact fields of one width, and below it
  puts them behind an outline "Filters" Button that opens them in Popover's sheet presentation (a
  bottom sheet on a phone, a panel anchored to the Button where there is room). `fold="always"`
  folds them at every width. The search field, the clear control and the result count stay in the
  row, so the clear control still says that something is filtered. The bar measures its own width,
  so a bar in a narrow pane folds whatever the window. Without `fold` the bar is unchanged.

  The filters in the panel unmount when it closes, so each holds its value in the application
  (`value` with `onChange`), as a records screen's filters already do.

  `messages` takes its keys one at a time: each key is optional, and a key left out keeps its
  English default. It gains `filters`, the fold control's label ("Filters"). Code that passes every
  key is unchanged.

  SwiftUI: `PMFilterBarProps` takes `fold: PMFilterBarFold?`, and every field of
  `PMFilterBarMessages` is optional. Compose: `PMFilterBar` takes `fold`, and every field of
  `PMFilterBarMessages` is optional with a `null` default. Both platforms open the filters in
  `PMPopover` with `presentation = .sheet`: a sheet on a phone, anchored on a tablet. A Kotlin call
  to `PMFilterBar` that passes its arguments by position needs names, because `fold` comes first.

- d6d223e: A `FilterBar`'s `search` starts at the field's own width and takes the room the row has left, up
  to four of `--pm-space-10` (384px at standard density), so a placeholder of three words is read
  whole where the row has room. It grows from the field's own width, so it never sends a filter to
  the next line that fitted beside it before. The result count's auto margin takes what the field
  leaves. The FilterBar now draws the field inside a `<span>` of its own, the `.search` part, in
  every renderer; a FilterBar with no `search` draws no such element. A test that read the search
  field as the row's first child reads one level deeper. Below a `36rem` bar the search takes a line
  of its own, whole, as before.
- 689b15a: `FormField` gives its label an id for every kind of control and names a field control with it
  through `aria-labelledby`, unless the control is named already. A `NumberInput` in a `FormField`
  no longer logs React Aria's missing-label warning, and its steppers are named with the field's
  label ("Increase Seats").
- 24095ae: `FormPage` moves focus to the first invalid field after a submit its handler refused by marking
  fields invalid, once the page is drawn with the errors. On the web a handler that moved focus
  itself, to an ErrorSummary, a dialog or the next page, keeps it. SwiftUI and Compose do the same
  after every submit that leaves a field invalid: keyboard focus for a field that takes text and
  VoiceOver's for any other on iOS, focus into the field's control on Android.
- b2a0e3c: `FormPage` now moves focus when the step of a flow changes. The page reads the step from the
  `Stepper` among its children, and when that step changes after the page is drawn, the new step's
  heading takes focus once the step is drawn: the first heading after the Stepper, usually the
  step's Card title, or the page's title when none follows it. Focus was left on the button that
  was pressed, so a screen reader heard nothing of the new step and the next Tab left the form.
  Focus does not move on the page's first draw, when anything else on the page changes, or when
  focus is outside the page, in a dialog for example.

  This changes the default. The new optional `stepFocus` prop says where focus goes: `'heading'`,
  the default, or `'none'`, which leaves focus where it is, for a product that moves it itself. A
  product that already moves focus to the new step's first field passes `stepFocus="none"`. Vue and
  Svelte take `stepFocus`, Angular binds `[stepFocus]`, and an element takes `step-focus`. The
  engine exports the rule as `followFormSteps`. On iOS and Android `PMFormPageProps` takes
  `stepFocus` and draws nothing from it, because the page cannot read into the view of its
  children.

- d6d223e: `Heading` takes `size`, `'xl'`, `'lg'` or `'md'`, the step it is drawn at where that is not its
  level's: `xl` is level 2's (`text.xl`), `lg` level 3's (`text.lg`) and `md` level 4's (`text.md`
  at `text.xl`'s weight). The level still decides the element, `<h2>` to `<h4>`, and the page's
  outline; the size decides only the drawn step. A section's heading in a narrow column or on a
  card is a level 2 drawn at `md`, so an application no longer picks a lower level for its look and
  breaks the outline. Without `size` a heading draws as before. A Heading given `size` carries
  `data-size` beside its `data-level`.

  SwiftUI's `PMHeadingProps` and Compose's take `size` after `id`, and draw the step of the level it
  names. `@polymorph/react-ui` exports the `HeadingSize` type, and the `CardSize` type for Card's
  `size`.

- 8d7fdfd: Image takes `onClick`. With it the frame is a `<button type="button">` named by `alt`, with the
  shared focus mark on its edge and at least the hit target's size, and it carries `data-pressable`.
  A Lightbox or a Dialog that takes an Image as its `trigger` hands it the press, as it hands one
  to a Button, so `<Lightbox trigger={<Image … />}>` opens from the picture. A pressable Image with
  an empty `alt` warns in development. The SwiftUI and Compose Image take `onClick` too, and read
  the overlay's opening action as Button does, so an Image is a Lightbox's trigger there as well.
  An Image without `onClick` draws as before.
- 0728e84: An Image with no size given keeps drawing a picture that has no size of its own (an SVG with a
  view box only) at its container's width when the picture is heard to load a second time. A
  picture the page already holds is settled when the Image mounts and then loaded as well, and the
  second check measured the picture at the width the first had given it and took the fill away, so
  a Lightbox opened on a picture shown in the page drew nothing. A picture with a size of its own
  draws as before.
- 8d7fdfd: An Image with no size given now draws a picture that has no size of its own, such as an SVG with a
  view box and no width or height, as wide as its container at the picture's ratio. Before, the
  frame was the picture's own box, which such a picture does not have, and it was drawn at 0 by 0.
  Lightbox draws its pictures through Image, so such a picture now fills the window as far as its
  ratio allows, where the dialog opened empty before. The frame carries `data-sizeless` while it
  holds one. A picture with a size of its own draws as before.
- 283a8d3: A press on a Combobox's or a MultiSelect's field opens its list, as a press on its chevron does,
  and PhoneInput's country list opens the same way. Before, a click on the field only focused it,
  and only the chevron or a key opened the list. The press may land on the text, on a chip's words
  or on the space beside them; focus stays in the text, so the reader can type at once, and the
  typing filters the list. Combobox shows every option after the press, as after the chevron, until
  the reader types. A full MultiSelect, whose text is read-only, opens too. A press on an open field
  leaves it open, and the clear button, a chip's remove button and the chevron keep their own
  presses. Keyboard focus alone still opens nothing, so tabbing through a form, or focus put back on
  the field by a closing overlay, leaves the list closed; a disabled field opens nothing. No prop
  changes. In a window narrow enough for the sheet, a tap on the field opens the sheet, with focus
  left in the text as the chevron leaves it.
- 88cfb4b: ListPage takes `body`, `'panel'` or `'bare'`. `'panel'` is the default and draws what the page drew
  before. `'bare'` draws no surface, border, shadow, radius or clip around the body, so a `Grid` of
  Cards sits on the page, flush with the page's content box. Cards do not nest, and the body panel is
  Card's surface, so a collection of cards belongs in a bare body. The empty state of a bare body is
  drawn on the page too. The root carries `data-body="bare"` while the body is bare, and the body
  region carries `data-list-page-part="body"`. The SwiftUI and Compose ListPage take the same prop
  (`PMListPageBody`) and draw every load state of a bare body on the page.

  The React Card warns in development when it mounts inside another Card, or inside a ListPage's
  panelled body, and names the way out: a Stack inside a Card, `body="bare"` on the ListPage.

- d6d223e: A `List` row too narrow for its text beside its meta and its trailing part sends those two to a
  line of their own at the row's end, and the text takes the whole first line beside its leading
  part. Before, the meta and the trailing part kept their place and left the text a word a line, and
  a long word broke inside itself. The text column asks for a measure of two of `--pm-space-10`,
  never more than three fifths of the row; a row with room for it draws as before. A `List.Item` now
  draws its meta and its trailing part inside one `<span>`, the `end` part, in every renderer, so
  the two wrap together; an item with neither draws no such element.

  A `List.Item`'s `description` is two lines at most and ends in an ellipsis. Before, it wrapped
  to any number of lines. The whole text stays in the document, so it is still the item's
  description to assistive technology.

  Inside a `Card`, a List that is the card's child reaches the card's edges: its rules and its
  hover and current fills cross the whole card, and a row's sides take the card's inset, so a row's
  text starts where the card's title does. A padding patch on the Card, a padded layout, an
  `Inline` or a `Grid` between them keeps the List inside its own box. The SwiftUI and Compose rows
  draw the whole description and do not wrap their meta.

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

- b326fb4: MasterDetailPage takes SplitPane's `defaultRatio` and `onCommit`, both optional and under
  SplitPane's names: the list's share of the split when it is drawn (default `0.32`, as before), and
  the share where a person lets go of the separator or a key moves it. A product stores that share
  and passes it back as `defaultRatio` to keep the split across a reload. Vue reports it as
  `@commit`, Angular as `(commit)` and an element as `poly-commit`; Svelte, Solid, SwiftUI and
  Compose take `onCommit`.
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

- 473ebc0: ModeSwitch takes `order`: the three modes in the order its segments are drawn, each once, such as
  `['system', 'light', 'dark']`. It reorders and never removes a mode, because a ModeSwitch without
  System is a light and dark toggle, and one without a pinned mode offers no choice. An order that
  leaves a mode out or names one twice draws the default order, with a development warning.
  Without `order` the segments are Light, Dark and System, as before. The arrow keys and an agent's
  list of choices follow the order drawn.

  Compose: `PMModeSwitch` takes `order: List<PMModePreference>?`. iOS has no ModeSwitch.

- d5b648e: NumberInput's `format` takes `currencyDisplay`, as a chart's `ValueFormat` does: `symbol` (the
  default, the locale's symbol, "CA$" in American English), `narrowSymbol` ("$"), `code` ("CAD") or
  `name` ("Canadian dollars"), so a field writes money the way a chart beside it does. Each reads
  back what it writes. A currency field also reads a figure written with any of its currency's marks
  in its locale: "CAD 1,234.50" pasted into a field that writes "CA$1,234.50" commits 1234.5, where
  the web refused it before. SwiftUI's `PMNumberFormat` and Compose's take `currencyDisplay` too;
  Android writes the ISO code for `name`, as its charts do, because the platform's class library has
  no plural currency names. The engine exports `withoutOtherCurrency`, the rule every web renderer
  reads with. What changes for an existing consumer: on React a paste that replaces the whole field
  is read by the field's locale as typed text is, so "1.234,50" pasted into an American field is
  refused instead of read as 1.2345.
- a3450fc: `NumberInput` commits typed or pasted text only when it reads as one whole figure in the field's
  locale, on every web renderer. A figure written another locale's way restores the committed number
  and reports nothing, where it was read as another number: in American English `1.234,50` reported
  1.2345. The Vue, Svelte, Solid, Angular and elements members read the browser's language after
  mount, as React Aria does, and read and write the field in that locale when the field has no
  `format`, where they read `1,234.50` as 1 and wrote 1234.5 without its grouping. The engine
  exports the reading, `readsAsFigure(text, locale, format?)`.
- e188eef: `OTPInput` takes a code that arrives whole, however it arrives, on every platform. A paste
  already filled the cells from the first. Text the browser inserts in one step (a drop, the code a
  keyboard's suggestion or autofill writes) was cut by the input's `maxlength` before its digits
  were read, so `Code: 123-456` became nothing and a code inserted into cells that held digits lost
  its end. The input has no `maxlength` now, every write is cut at `length`, and more than one digit
  arriving at once replaces the code. On iOS a pasted or offered code was appended to the digits
  the field held (`42` and `123456` became `421234`), and a new code pasted over a full one was
  ignored; it now replaces them. On iOS and Android `onComplete` fires once, when the code becomes
  full, as on the web: a full code replaced by another is not completed again.
- d6d223e: `PageHeader`'s text and `DetailPage`'s identity are as wide as their title on one line at
  least, and take the room the actions leave. A description, or DetailPage's `meta` row, adds
  nothing to that width: it fills the column and wraps there. So:

  - The actions keep their place beside a long description, where the description pushed them
    under the title.
  - A title that fits beside the actions stays on one line. One that does not takes the whole line,
    and the actions go under it. Before, DetailPage's identity grew from a basis of three of
    `--pm-space-10`, so a title of three words wrapped beside its actions on a page with room for it
    on one line, and a long title wrapped beside them.
  - With a description, or a `meta` row, the text column is at least two and a half of
    `--pm-space-10` wide (240px at standard density), or the whole row where that is narrower, so on
    a phone a wide action goes under the text and does not leave the description three words to a
    line. One icon button still fits beside it.

  With `titleEdit`, the field opens in the title's own cell: the `<h1>`, clipped to nothing for
  the eye and still read by a screen reader, keeps the width it asked for beside the edit control,
  and the field fills that width. The header asks for the same width with the field open or closed,
  so the actions do not move when the field opens. No prop changes. The SwiftUI and Compose headers
  are unchanged.

- 8cd1852: ListPage, DetailPage, Dashboard, SearchPage and MasterDetailPage take `onRefresh`, `refreshing`
  (default `false`) and `refreshLabel` (default `'Refresh'`, the localization seam). Without
  `onRefresh` nothing changes.

  - On the web the page draws a Refresh control at the end of its header's actions, after the
    application's own: an icon-only, ghost, neutral Button with the `refresh` icon, named
    `refreshLabel`. While `refreshing` it is `loading` (busy, its press detached), and the page keeps
    drawing what it holds. There is no pull gesture on the web. An app that drew its own Refresh
    Button in `actions` can pass `onRefresh` and `refreshing` instead.
  - On iOS the page's scroll view takes SwiftUI's pull to refresh. A pull calls `onRefresh`, and the
    system's spinner shows until `refreshing` is false again; a refresh that ends at once, without
    `refreshing`, ends the pull. The page's own scroll views inside it do not take the pull. An app
    removes its own `.refreshable` and passes the two props.
  - On Android the page's scroll container takes Material 3's pull to refresh, its indicator shown
    while `refreshing`, and TalkBack is offered the refresh as an action named `refreshLabel` on the
    page's title (Android's `PMStrings` gains `refresh`, "Refresh"). An app removes its own
    `PullToRefreshBox` and passes the props.
  - On both platforms `refreshing` never replaces the body, which `loadStatus` draws, and a page
    whose `loadStatus` is `loading` offers no refresh. MasterDetailPage takes the pull on both panes.
    The page's identifier carries `refresh=ready`, or `refresh=running`, while it offers one.

- 8cd1852: PageHeader takes `backLabel` and `onBack`. Given together, they draw the page's way back on a row
  of its own above the title: a ghost, neutral, small Button with the `back` icon, named
  `backLabel`, `--pm-space-2` above the title and before the `<h1>` in the document, where
  DetailPage draws its own. With neither, or one of them, nothing is drawn and the header is drawn
  as before.

  ListPage, Dashboard, FormPage, SettingsPage, SearchPage and ConversationPage take the same two
  optional props and hand them to their PageHeader. MasterDetailPage takes them as `pageBackLabel`
  and `onPageBack`, because its `backLabel` and `onBack` are the way from the detail to the list; in
  its one-pane arrangement with the detail alone, both ways back are drawn. DetailPage's way back,
  and MasterDetailPage's way to the list, are drawn by the same part as PageHeader's, so all of them
  draw alike; neither changes what it draws. The DetailPage back's box carries
  `data-detail-page-part="back"`, and PageHeader's `data-page-header-part="back"`.

  The SwiftUI and Compose renderings take the same props and draw the same Button above the title.
  A page pushed onto a navigation stack whose bar draws the system's Back passes neither. An app
  that put a "Back" Button in a Dashboard's or a MasterDetailPage's `actions` can move it to these
  props.

- a5790f7: Pasting into a segmented field fills it. Text of more than one character that arrives in a
  segment of `DatePicker`, `DateRangePicker`, `TimeInput`, `MonthInput` or `DurationInput` as one
  insertion (a paste, a drop, dictated words, a keyboard's suggestion) is read whole and spread
  over the segments from the focused one, on every web renderer. It used to go into the focused
  segment alone: the React date fields showed every digit in that one segment and kept no date, and
  the other fields took the first segment's digits or nothing.

  - A date in the locale's own order fills the field with or without separators (`10/12/2026`,
    `10122026`), and an ISO date fills it by name in any locale (`2026-12-10`, and
    `2026-12-10T09:30` where the field shows a time).
  - A date written with its month's name in the field's locale fills the month by name, and the
    day and the year by their widths, whatever order the text has them in: `10 Dec 2026`,
    `Dec 10, 2026` and `December 10, 2026` in `en-US` and `en-GB`, `10. Dezember 2026` in `de-DE`.
    A weekday's name before the date is skipped (`Thu, 10 Dec 2026`), and `MonthInput` takes
    `Dec 2026`.
  - Text that holds a word the field does not know writes nothing, so digits beside it are never
    read as another date. The words known are the locale's month, weekday and day period names,
    the words its own formats write between a date's parts, and ISO 8601's `T` and `Z`; in
    `DurationInput`, its unit names.
  - `DateRangePicker` reads on from its start into its end, so one paste of two dates fills the
    range (`10/12/2026 – 14/12/2026`, `2026-12-10/2026-12-14`, `Dec 10, 2026 – Dec 14, 2026`).
  - `TimeInput` takes AM or PM from the text, and reads an hour past twelve on a 24-hour clock in a
    12-hour field. `MonthInput` takes `12/2026` and `2026-12`. `DurationInput` takes `1 12 30`,
    `2h 30m` and ISO 8601's `PT90M`.
  - A value a segment cannot hold ends the reading there, a read-only or disabled field takes
    nothing, and no segment shows the raw text. A date the text completes is reported through
    `onChange` once.

  Nothing changes for typed keys, and no prop is new. `@polymorph/engine` exports the readers a
  vendored or hand-written field uses: `insertedText`, `isSegmentText`, `readSegmentText`,
  `typeTextIntoSegments` and `typeTextIntoDuration`. Each foundation re-exports them.

- 9894719: A FormField's label targets a PhoneInput's number with `for`, so a press on the label puts focus
  in the number. PhoneInput declares itself a `field` control to FormField (`controlKind`), as Input
  does; the label still names the group and the number, and the description and error still reach
  the group and both controls. Before, the label named the group by association alone and a press
  on it did nothing.
- d0c1320: `PromptInput` takes `suggestedPrompts`, a list of prompts the reader can start from. They are
  drawn as one row of `outline/neutral/sm` Buttons above the composer while its field is empty, a
  group named `messages.suggestedPrompts` ("Suggested prompts") at every width, which scrolls
  sideways inside itself when it does not fit. A press writes the prompt into the field, as one
  `onChange` with the whole prompt, and moves focus there with the caret at the end; it sends
  nothing, so the reader edits and sends it as their own words. The row is not offered while the
  field holds words, so a press never writes over what the reader typed, and it leaves once a prompt
  is in the field. The Buttons are disabled while a reply streams. On iOS and Android it is the same
  row, in a horizontal scroll view; on iOS the press also moves VoiceOver to the field. A row of
  Buttons in an `Inline` inside a horizontal `ScrollArea` can move to it.
- 09e2b59: A Dialog's, a Drawer's or a Popover sheet's body that scrolls is a tab stop while it overflows,
  a `group` named by the title (by `label` for the Popover), and draws the focus mark inside its
  edge. A reader who cannot point now reaches and scrolls a long body that holds no control, which
  axe reported as `scrollable-region-focusable`. A body that fits is unchanged.
- 3d97085: A `SearchInput` with a `shortcut` is as wide focused as at rest. While the field has focus the
  shortcut hint is hidden and keeps its room in the field, where it used to leave the layout: in a
  `FilterBar`, the field went from 194.6px to 173px on focus and every filter after it moved 21.6px.
  The hint is still removed while the field holds a value, so the clear button takes its place, and
  while it is disabled. `data-shortcut` is still present only while the hint shows.
- 3caa094: SearchPage takes `stickySearch`. With it, the search landmark, the field with its filters, stays
  at the top of the box that scrolls while the results scroll under it, on the page's background,
  and a result that takes focus is scrolled into view below it. The root carries
  `data-sticky-search` and the measured `--pm-page-search-block`. Without the prop the page is
  unchanged. The SwiftUI and Compose SearchPage take the prop and draw nothing for it: the field
  scrolls with the page there.
- 4db4e84: A `SegmentedControl` offered less than its natural width no longer cuts a label. First its
  segments' side padding gives way, equally on both sides, down to `--pm-space-3`. Then a column is
  never narrower than its own label at that padding, so where equal shares would cut a long label,
  its column keeps that width and the short labels share what is left. Where the labels do not fit
  the track even then, the track pans sideways inside the width it is offered: every label stays
  whole with `--pm-space-3` on each side and its icon at full size, no scroll bar is drawn, the arrow
  keys bring the focused segment into view, and a touch or a trackpad pans. No label ends in an
  ellipsis. Six short labels such as aspect ratios fit whole in a phone's settings row, and a
  `ModeSwitch` in a `SettingsRow` on a phone draws "System" whole. A control whose segments fit at
  the designed padding draws exactly as before, its segments equal.

  A segment's corner is the track's, `--pm-radius-control`, so the focus mark on a segment follows
  the track's corner, and the chip's corner is the track's less the chip's 2px inset, so the two
  corners share a centre. Both were `--pm-radius-sm`: in the reference system the segment's corner
  moves from 4px to 8px and the chip's from 4px to 6px, and a system with a larger control radius no
  longer draws a square chip in a round track.

  The control takes no new prop. The SwiftUI and Compose members are unchanged: they share the width
  equally and cut a label at the designed padding.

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

- 7aaba19: A `ProviderButton`, a `SplitButton`, a `CopyButton` and an `AvatarButton` in a `SettingsRow` are
  described by the row's label and description. Each takes `aria-labelledby` and `aria-describedby`
  (`ProviderButton` already took the second), and both describe it: the member keeps its required
  `label` as its accessible name, which a ProviderButton and a SplitButton's primary half draw and a
  CopyButton and an AvatarButton show in their name tip. A SplitButton's chevron keeps `menuLabel`.
  Before, the row's ids did not reach these members on the web, so nothing tied the row's words to
  the control. On iOS the row was one element named by its own label, which hid the words a
  ProviderButton or a SplitButton draws and left a SplitButton's chevron with nothing VoiceOver could
  press. The row is now named by the member's `label`, with the row's label first in the hint, and a
  SplitButton stays two controls: its primary half takes the row's label and description as its
  hint, and its chevron is an element of its own. On Android the row's label, which the row hid from
  TalkBack, is read as a node of its own.
- b7d34af: Every control in a `SettingsRow` that draws its own words keeps them as its accessible name, and
  the row's label describes it, as a labelled Button already did (WCAG 2.5.3). A Checkbox or a Switch
  that draws its own `label` was named by the row's label on every platform but Android; it now
  keeps its label, and the ids a caller passes in `aria-labelledby` describe it. `Link` takes
  `aria-labelledby` and `aria-describedby`, both of which describe it, because a link always shows its
  words: a Link in a row was named by its words but the row's label and description did not reach it.
  On iOS a Link, and a Checkbox or Switch with its own label, is the row's name with the row's label
  first in the hint. On Android a Button, a Link, or a Checkbox or Switch with its own label keeps its
  words, and the row's label, which the row hid from TalkBack, is now read as a node of its own.
  `PMFieldControl` on Android has `ownName`. A control that draws no words of its own (an icon-only
  Button, a Switch or a Checkbox without a label, a Select) is named by the row's label as before.
- d6d223e: The rows of a `Menu`, `ContextMenu`, `SplitButton`, `Select`, `Combobox` and `MultiSelect` drawn
  as a bottom sheet, in a window narrower than `30rem`, are pressed with a thumb, so they are taller
  and stand further in. At standard density:

  |                                                                            | Before                          | After                                                                                                                          |
  | -------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
  | a row's height (a Select's, Combobox's or MultiSelect's: its least height) | 32px (`--pm-control-height-sm`) | 40px (`--pm-control-height-lg`)                                                                                                |
  | a row's side padding                                                       | 8px (`--pm-space-3`)            | 12px (`--pm-space-4`), so with the list's 4px a row's words start 16px from the sheet's edge, where a phone page's words start |
  | a group label's padding, Menu's, ContextMenu's, SplitButton's and Select's | 4px 8px                         | 8px 12px 4px                                                                                                                   |
  | the list's top padding, Menu's, ContextMenu's, SplitButton's and Select's  | 4px                             | 8px (`--pm-space-3`), so the first row clears the sheet's rounded corners                                                      |

  A Menu's, ContextMenu's or SplitButton's row keeps its height in a list longer than the sheet's
  cap, and the list scrolls. Before, the rows of a long list shrank to their line of text, 21px,
  before anything scrolled. The popover above `30rem`, and `presentation="popover"`, draw as before.
  TreeSelect's and the date pickers' sheets are unchanged, and so are the SwiftUI and Compose
  members.

- 58936b0: Skeleton takes the shape of what it stands for. A `rect` takes `aspectRatio` in place of `size`:
  width over height, the ratio Image takes, so a picture's placeholder is the picture's box and
  nothing moves when the picture arrives. It is as wide as `width` gives (the full width by
  default) and carries `data-ratio`. `width` also takes a share of the width that holds the
  skeleton: `'quarter'`, `'third'`, `'half'`, `'twoThirds'` or `'threeQuarters'`, so a paragraph's
  placeholder can end on a shorter line. The SwiftUI and Compose Skeleton take the same values
  (`PMSkeletonWidth.twoThirds`, `aspectRatio`). Existing calls draw as before.
- eb439e6: `Slider`'s track asks for `--pm-space-10` × 2, so a `FormField` holding a Slider in a row that sizes
  its items to their content, such as a wrapping filter row, is that wide instead of its label's
  width (33px in an 800px row). In a narrower box the slider still shrinks to the box. SwiftUI's
  Slider takes the same width as its ideal, and Compose's as its least width when a parent measures
  its intrinsic width. The states fixtures gain an entry with the Slider in a `FormField`.
- d6d223e: A `SplitButton` draws as one control on every page. Its halves' inner corners and the border on
  their seam are now set under the group, so they win over Button's rules wherever a copy of
  Button's recipe loads. Every recipe that composes Button carries one, and on a page that loaded
  `Link`, `Pagination` or `CursorPagination` after `SplitButton`, both halves had four round
  corners and a border on the seam, so the control read as two buttons.

  In `solid` `accent`, the chevron half no longer draws the theme's gradient. It fills with the
  colour the gradient ends on, `--pm-accent-gradient-to`, so the fill does not start again at the
  seam. In a theme with no gradient that colour is the accent fill, and nothing changes. The
  SwiftUI and Compose members are unchanged.

- cf20468: A Stat's spark gives way to its value in a narrow card. Where the value does not fit beside the
  spark even at its smallest step, `text.lg`, the spark is not drawn and the value is fitted to the
  whole row, where it was scaled down beside the spark until it could not be read (a four-stat
  Dashboard at 375 pixels drew its values at about 2 pixels). The spark's wrapper carries
  `data-yielded` while it gives way, and it comes back when the card widens. The row keeps its
  height, so a row of stats keeps one height. The SwiftUI and Compose Stats are unchanged.
- d6d223e: A `Table`'s first and last cells in each row stand the pane inset in from the table's edges, and a
  body row of text is as tall as a List's row. `DataTable` draws its table with this recipe, so it
  changes the same way. At standard density:

  |                                                           | Before                                                            | After                                                                       |
  | --------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------- |
  | first and last cells' outer side, header, body and foot   | 12px                                                              | 16px (`--pm-inset-pane`), or the card's inset inside a Card                 |
  | a body cell's block size                                  | its content and 8px of padding above and below, 37px for one line | at least 40px (`--pm-control-height-lg`)                                    |
  | a body cell's block padding                               | 8px                                                               | 3.5px: what a small control leaves of the 40px row, less the row's 1px rule |
  | a row that holds a small Button, Checkbox or Menu trigger | 49px                                                              | 40px, as tall as a row of text                                              |
  | a foot cell's block padding                               | 8px, as a header cell's                                           | 3.5px, and at least 40px tall, as a body cell                               |

  Inside a `Card`, a Table that is the card's child reaches the card's edges: its rules cross the
  whole card, and its first and last cells take the card's inset, so the first column's text starts
  where the card's title does. A Card publishes its inset as `--pm-surface-bleed`; a padding patch on
  the Card, a padded layout, an `Inline` or a `Grid` between them sets it to nothing. A Table or a
  List inside a cell stays inside the cell. The columns between the first and the last keep 12px.
  The SwiftUI and Compose tables are unchanged.

- 851879a: A press on a control in a clickable `Table.Row`, and so in a `DataTable` row with `onRowClick`, is
  the control's alone: a link, a button, a switch, a field, a `label`, an element with a widget role
  or any other focusable element no longer opens the row as well. A press that reaches the row from
  a portal, such as a menu opened from a cell, does not open it either. A press on a cell or on a
  cell's text opens the row as before. The engine exports `rowOwnsPress`, which every renderer's row
  reads.
- 9a69415: A Tabs value may be any text. A value with a space made a tab's id and its `aria-controls` hold
  the space, so the tab named its panel by two ids, neither of them the panel's. Each id now holds
  the value written as an id part, and `value`, `defaultValue` and `onChange` still give and
  receive the application's own value.
- da3ba20: A Timeline event can open its detail or be picked, as a List item can. Each `TimelineEvent` takes
  three optional fields with List.Item's meaning: `href` makes the title a link, `onSelect` makes it a
  button (or runs beside the link's click), and `current` marks the event whose detail is open, with
  `aria-current` (`page` on a link, `true` on a button) and `data-current`. The link's or the
  button's target covers the event's row, so each event is one tab stop named by its title, and the
  row carries `data-interactive`. The Timeline takes `onNavigate`, the routing seam for every event
  with an `href`; without it the application's navigation given to `PageTransitions` routes the
  click, in React and in Vue, Svelte, Solid, Angular and the elements alike, and with neither the
  browser follows the link.

  A Timeline with an interactive event draws every event on the same box: `--pm-space-2` inside on
  every side, `--pm-space-1` between events, the rule carried through to every mark. An interactive
  event washes in `--pm-bg-subtle` under the pointer or a press, the current one is filled with the
  selected surface, and the focus mark is drawn on the event's edge. A Timeline whose events take
  none of the new fields is drawn, announced and server-rendered exactly as before: no control, no
  tab stop, no client component in React, and no entry for an agent.

  An agent on the page reads the events a person can open or pick, and the current one, and chooses
  one, as it picks a List's item (`state items`, `state current`, `action choose`). The engine's
  `listItems`, `currentListItem` and `chooseListItem` read an `<ol>` as they read a `<ul>`.

  The SwiftUI and Compose Timelines take the same fields (`PMTimelineEvent.href`, `onSelect`,
  `current`, `PMTimelineProps.onNavigate`): an event is a `Link` or a Button on iOS and one clickable
  node on Android, selected while current, at least the hit target tall.

- 56a5dce: A toast whose action updates it in place keeps the update. An "Undo" that answered under the
  toast's own id (`toast({ id, title: 'Undone' })`) had its answer dismissed with the toast, because
  the action's press dismisses the toast by id after it runs. The press now leaves a toast the
  action updated. A toast whose action does not update it is dismissed as before, and `onClick`
  still runs before `onDismiss`.

  A file list in FileUpload starts at the dropzone's edge. The list kept the browser's own inset,
  so each row stood 40px in from the zone.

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
- f8c3b64: `ToolCall` and `Plan` take a `stopped` status, so a reply the reader stopped leaves no call or
  step running. A stopped call or step draws the muted `stop` glyph, is not busy and says "Stopped";
  a Plan's status line names a stopped step as it names a failed one. When a run is stopped, set
  its running calls and steps to `stopped` and the steps that never started to `skipped`.
  `messages.status.stopped` is optional, so a catalog written before it still type-checks and says
  the English word for it. On iOS and Android the status enums gain `.stopped` / `Stopped`; a Swift
  `switch` over `PMToolCallStatus` or `PMPlanStatus` needs the new case.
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

- Updated dependencies [e1759e0]
- Updated dependencies [534dcbf]
- Updated dependencies [2b3d4f4]
- Updated dependencies [9f2e0e8]
- Updated dependencies [d6d223e]
- Updated dependencies [0f14224]
- Updated dependencies [f06b6ec]
- Updated dependencies [3fb034f]
- Updated dependencies [a9904b4]
- Updated dependencies [e7279d5]
- Updated dependencies [702b0c3]
- Updated dependencies [10ea498]
- Updated dependencies [d6d223e]
- Updated dependencies [d6d223e]
- Updated dependencies [25390f0]
- Updated dependencies [7cfba95]
- Updated dependencies [1263050]
- Updated dependencies [c2603f7]
- Updated dependencies [3bd5e6f]
- Updated dependencies [846a863]
- Updated dependencies [e01eb5e]
- Updated dependencies [7fd622c]
- Updated dependencies [d6d223e]
- Updated dependencies [65d8aa1]
- Updated dependencies [580430e]
- Updated dependencies [a1135e7]
- Updated dependencies [914864d]
- Updated dependencies [b6c2202]
- Updated dependencies [e8999aa]
- Updated dependencies [f7ca65f]
- Updated dependencies [2ecaf72]
- Updated dependencies [a9c0f4b]
- Updated dependencies [b5ef618]
- Updated dependencies [879360f]
- Updated dependencies [765dd0e]
- Updated dependencies [0a98e87]
- Updated dependencies [aa78213]
- Updated dependencies [019a84e]
- Updated dependencies [d6d223e]
- Updated dependencies [a13c382]
- Updated dependencies [d7cc4f5]
- Updated dependencies [f7a3af2]
- Updated dependencies [af516c0]
- Updated dependencies [6f9b351]
- Updated dependencies [7ce1d32]
- Updated dependencies [278e190]
- Updated dependencies [2a5139a]
- Updated dependencies [7d23b7b]
- Updated dependencies [b2ffd88]
- Updated dependencies [d6d223e]
- Updated dependencies [689b15a]
- Updated dependencies [24095ae]
- Updated dependencies [b2a0e3c]
- Updated dependencies [d6d223e]
- Updated dependencies [d6d223e]
- Updated dependencies [287f7de]
- Updated dependencies [41ba7b5]
- Updated dependencies [8d7fdfd]
- Updated dependencies [0728e84]
- Updated dependencies [8d7fdfd]
- Updated dependencies [283a8d3]
- Updated dependencies [88cfb4b]
- Updated dependencies [d6d223e]
- Updated dependencies [35c0818]
- Updated dependencies [b326fb4]
- Updated dependencies [5e97eb7]
- Updated dependencies [31e6f21]
- Updated dependencies [473ebc0]
- Updated dependencies [d5b648e]
- Updated dependencies [a3450fc]
- Updated dependencies [e188eef]
- Updated dependencies [d6d223e]
- Updated dependencies [8cd1852]
- Updated dependencies [8cd1852]
- Updated dependencies [a5790f7]
- Updated dependencies [9894719]
- Updated dependencies [d0c1320]
- Updated dependencies [09e2b59]
- Updated dependencies [3d97085]
- Updated dependencies [3caa094]
- Updated dependencies [4db4e84]
- Updated dependencies [7aaba19]
- Updated dependencies [b7d34af]
- Updated dependencies [d6d223e]
- Updated dependencies [58936b0]
- Updated dependencies [eb439e6]
- Updated dependencies [c07397d]
- Updated dependencies [d6d223e]
- Updated dependencies [48acb60]
- Updated dependencies [cf20468]
- Updated dependencies [d6d223e]
- Updated dependencies [2aa2edc]
- Updated dependencies [851879a]
- Updated dependencies [9a69415]
- Updated dependencies [da3ba20]
- Updated dependencies [56a5dce]
- Updated dependencies [d0def88]
- Updated dependencies [f8c3b64]
  - @polymorph/solid-ui@1.0.20
  - @polymorph/solid@1.0.20
  - @polymorph/screen@1.0.20
  - @polymorph/elements@1.0.20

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

- db9e6f1: Four default sentences now say the singular for one, on every web renderer and in the SwiftUI
  and Compose strings: `Combobox`'s and `MultiSelect`'s count says "1 option" where it said
  "1 options", `PhoneInput`'s says "1 country" where it said "1 countries", `PromptInput`'s
  suggestion count says "1 suggestion" where it said "1 suggestions", and `TagInput`'s removal says
  "{tag} removed, 1 remains" where it said "1 remain". A test that reads these sentences for one
  item expects the new words. An app that passes `messages.options`, `messages.countriesShown`,
  `messages.suggestions` or `removedLabel` hears its own words, as before. On Android, an app's
  `PMStrings` that replaces `comboboxMessages`, `multiSelectOptions`, `phoneInputCountriesShown`,
  `promptInputMessages` or `tagInputRemoved` is still called for every count, one included; on iOS
  each entry keeps its key in the app's string catalog, where a translation can vary by plural.

  In Vue, Svelte, Solid, Angular and the elements, two things a screen-reader user heard in English
  are gone. `NumberInput`'s field no longer carries the role description "numberfield", so it is
  heard as a text field. On Apple platforms `Combobox` and `MultiSelect` still speak the highlighted
  option as the arrows move it, by its label alone: their machine no longer says ", selected" in
  English after a chosen option, so VoiceOver no longer says which highlighted option is chosen,
  which the option carries as `aria-selected`. React keeps React Aria's role description and its
  combobox's sentence, in the page's locale; React's `MultiSelect` makes no such announcement.

  `NumberInput` and `ColorInput` take `messages`, on every web renderer and in the SwiftUI and
  Compose contracts, so a localized app names what their machines named in fixed English in the
  generated members. `NumberInput`'s `messages.increment` and `messages.decrement` name the
  steppers; left out, they are "increment value" and "decrease value" in the generated members, as
  before, and React Aria's "Increase" and "Decrease" on React. The SwiftUI and Compose steppers take
  them too, over the string catalogue's "Increase" and "Decrease". `ColorInput`'s `messages` names
  and values the picker's plane (`plane`, `planeValue`) and rails (`hue`, `alpha`, `railValue`);
  left out, the generated members say what they said before ("saturation and brightness",
  "hue 120"), and React keeps React Aria's words. The native colour pickers do not draw them.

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

- 27d84a9: A disabled member holds no tab stop. A disabled FileUpload disables each row's retry and remove
  Button with the field, where they still took Tab and a press. A link in a disabled RichTextInput's
  text is out of the tab order, where the browser made it a stop that did nothing. The rule is
  stated in `design/components/README.md` (Disabled): a disabled control is never a tab stop, no
  member has a mode that keeps one focusable, and the reason is written beside the control. A law
  holds it over every state of every member in every web framework.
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

- 6c186da: Three accessible names and one sentence change in Vue, Svelte, Solid, Angular and the elements,
  where each was English whatever the page's language. `Command` names its list by its `label`
  ("Command palette" unless you pass one), where it said "Suggestions". `PhoneInput` names its list
  of countries by `messages.country` ("Country calling code" unless you pass one), where it said
  "Suggestions". `ColorInput`'s colour plane no longer carries the role description "2d slider", so
  it is heard as a slider, with both channels in its value text. A localized app that already passes
  `label` and `messages.country` needs nothing more; React keeps React Aria's words for all three,
  which React Aria says in the page's locale. On every web renderer, React included, `Command`'s
  default count says "1 command" for one result, where it said "1 commands"; `spoken` still replaces
  it.

  `Combobox`'s `messages` takes `list`, the open list's accessible name, on every web renderer. Left
  out, the name is "Suggestions", as before, followed by the field's label where `aria-labelledby`
  names the field; on React the default stays React Aria's word in the page's locale, followed by
  the chevron's name where no reference names the field, as before. The SwiftUI
  and Compose contracts carry the field, and their lists, which have no name of their own, do not
  draw it. `Combobox`'s purpose on the cards is "Filtered single choice".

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

- 57dc0a9: **On a page with no build, `<poly-mode-switch>` shows the mode the page wears.** On a first
  visit to a page wearing `terminal`, which opens dark, it shows Dark where it showed System. On a
  page wearing a system that follows the device it shows System, and after a reader's choice it
  shows that choice, as before. A page whose preference is System now follows the device's mode
  when it changes, where it kept the mode it loaded with until the next load. A page needs no
  change: `polymorph update` copies the new `polymorph.js` and `polymorph-all.js`.

  - `hydrateMode(modes)` in `@polymorph/engine/runtime` is the mode step of `hydrateTheme` alone.
    It takes each system's `defaultMode`, applies the stored choice or else the worn system's
    default, which it does not store, and follows the device while the preference is `system`. It
    reads no stored system or palette and judges none stale. `hydrateTheme` is unchanged.
  - `polymorph.js` and `polymorph-all.js` call it as they run, with the house systems' default
    modes, the map `prepaint.js` carries. A system the house catalogue does not hold follows the
    device on such a page, in the pre-paint script and in the switch.
  - A page that loads `polymorph.js` now fetches the theme runtime's mode code at load, about 1 kB
    gzipped, which only a page with a `<poly-mode-switch>` fetched before.

- a272971: `DateRangePicker`'s calendar in Vue, Svelte, Solid, Angular and `<poly-date-range-picker>` says the
  month on screen once. Its title, and the calendar's name built from it, read "November 2026 -
  November 2026" on screen and to a screen reader; they now read "November 2026", in the field's
  locale, as the React member's do. Nothing to change in an app.
- 00d02ab: `Select`'s open list has the field's own name on every web framework and as `<poly-select>`. The
  list had no accessible name: React's anchored list is Radix's, which names it from nothing, and the
  generated list referred to a label element that no member draws, so even an `aria-label` on the
  Select did not reach it. Only React's sheet, below `30rem`, took `aria-label` or
  `aria-labelledby`, and nothing under a `<label for>` or inside a `FormField`. The list now takes
  the field's `aria-labelledby`, else its `aria-label`, else the labels that name the trigger, which
  it refers to by id, in the anchored panel and in the sheet. A label with no id is given one the
  first time the list opens, and FormField's required mark is left out of the name, as it is left out
  of the trigger's. Nothing to change in an app.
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

- 9ae43eb: A toast raised under the id of a toast that is still leaving is drawn as a card of its own. The
  two records shared one list key, so Svelte did not draw the new toast, Vue and Angular kept the
  leaving card on the page, and React and Solid drew the new toast in the leaving card. Each record
  of the toast store now has a `key`, which every viewport keys its cards by: the id, or the id
  with its raise while a leaving card holds the id. An application that draws the store's records
  itself keys them by `key`.
- Updated dependencies [92cccc2]
- Updated dependencies [db9e6f1]
- Updated dependencies [d017458]
- Updated dependencies [27d84a9]
- Updated dependencies [d67d9c6]
- Updated dependencies [6c186da]
- Updated dependencies [a61a8a5]
- Updated dependencies [a272971]
- Updated dependencies [00d02ab]
- Updated dependencies [3ce4bef]
- Updated dependencies [c808441]
- Updated dependencies [862fd43]
- Updated dependencies [9ae43eb]
  - @polymorph/solid-ui@1.0.19
  - @polymorph/screen@1.0.19
  - @polymorph/solid@1.0.19
  - @polymorph/elements@1.0.19

## 1.0.18

### Patch Changes

- 773a671: **The no-build stylesheet writes each repeated rule once.** `polymorph.css` held one copy of the
  focus and motion conventions for every recipe that composes them. It now keeps the last copy of
  each repeated rule, which is the one that decided the cascade, so no element's style changes and
  the file is about 30% smaller before compression.
- de4a5d4: **FormPage takes a leading action.** `leadingAction` is one optional action drawn at the start of
  the actions row, apart from `actions`, which stay at its end: the destructive tertiary action
  FormPage's spec places leftmost, such as "Delete…". The row wraps as it did, and the actions stay
  at the end of whichever line they land on, in either direction. Without it, FormPage renders as
  before. A Vue, Svelte, Solid or Angular page passes it as the `leadingAction` slot, and an element
  as a child with `slot="leadingAction"`. The SwiftUI and Compose FormPage take it too
  (`PMFormPageProps.leadingAction`), at the start of the row they already draw. `danger-last` reads
  the slot as a group of its own, so a danger Button there comes before the actions lawfully.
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

- 4571e3b: Keyboard and focus fixes for overlays and for members that leave the page.

  - **Toast.** In React the viewport no longer uses `@radix-ui/react-toast`: it draws the same
    region, list, cards and live regions as every other framework, so `@polymorph/react-ui`
    drops that dependency. What a reader notices:
    - Tab moves through the toasts in document order, oldest first, as in every other
      framework. Radix moved newest first.
    - A toast with an `action` whose call sets neither `durationMs` nor `retained` stays until it
      is dismissed, whatever its tone, so a reader has the time to reach the action. Set
      `durationMs` to keep a timer. The SwiftUI and Compose Toast follow the same rule.
    - When a toast that holds focus leaves, by any route (its close control, its action,
      Escape, `toast.dismiss`, its owner removing it, or a newer toast evicting it), focus moves
      to the next toast, else the previous one, else back to the element focus came from as it
      entered the notifications (F8 or Tab), else to the list.
    - Escape reaches a toast only while focus is in it, so a toast raised while a Dialog is open
      no longer takes Escape from the dialog. An Escape that closed a Select, Menu or Tooltip in
      a toast's content, or that an input method was handling, leaves the toast open.
    - The live regions say a toast when it is raised, and again when an update in place changes
      its words, and say nothing when one leaves. Only a danger toast interrupts a screen reader
      (the assertive region); a warning toast now waits its turn in the polite region, as the
      SwiftUI and Compose Toast and Banner already did. They read the content's text and the action's
      label too, and two toasts with the same words in a row are each said.
    - The timers wait while the window is in the background (its page is hidden, or another
      window or application has focus), as well as while the reader is on the notifications.
      Focus in a frame on the page does not hold them. When the hold ends, a toast resumes with
      the time that was left in every framework, as React's did; Vue, Svelte, Solid, Angular and
      the elements started a whole new window.
    - A toast raised again under the id of one whose card is still playing its exit stays: the
      card takes out its own record only (`removeToast(id, raised)`).
  - **Focus return when the trigger is gone.** Dialog, ConfirmDialog, Drawer, Lightbox, Command
    and Tour return focus to the focusable element nearest where their trigger was when the
    trigger has left the page while they were open (a confirm that deletes its row), instead of
    dropping it to the body. The rule is the engine's `focusReturnTarget`.
  - **Alert, Banner and ArtifactPane.** When one of them leaves the page while it holds focus,
    after its own close control for one, focus moves to the focusable element nearest where it
    was (`focusAfterRemoval`), also when the framework removes it only after a leave animation
    (Vue's `Transition`, Angular's animations).
  - **The phone-width sheet inside a Dialog (React).** Select, Menu and the other members that
    draw the bottom sheet below `30rem` keep focus in the sheet when they open inside a Dialog
    or a Drawer, and Escape and a press on the sheet's scrim close the sheet and leave the Dialog
    open. An Escape that closes a Tooltip or a Menu inside the sheet leaves the sheet open. While
    a sheet that holds focus is open, the rest of the page is hidden from assistive software.
    `@polymorph/react-ui` adds `@radix-ui/react-focus-scope` and
    `@radix-ui/react-dismissable-layer` as dependencies; both already came with
    `@radix-ui/react-dialog`.
  - **Solid's `watchEffect`.** It reads the watched value as the member is set up, as Vue's
    `watch` does, so a change made between setup and the mount runs the effect again after the
    mount, once Solid has drawn it. With it, the Solid and elements Toast viewport says a toast
    raised in the same render as the viewport.
  - The engine exports `focusPlace`, `nearestFocusable`, `focusReturnTarget`, `returnFocusTo`,
    `focusAfterRemoval`, `focusAfterToast`, `followToastFocus`, `holdToastTimers`,
    `toastClock`, `toastTimeLeft`, `announceToasts` and `TOAST_QUIET`, and a toast record carries `raised`, which a toast raised
    again under the same id renews.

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

- Updated dependencies [de4a5d4]
- Updated dependencies [ee95409]
- Updated dependencies [4571e3b]
- Updated dependencies [53294c6]
- Updated dependencies [203668b]
- Updated dependencies [ddbd1d4]
  - @polymorph/solid-ui@1.0.18
  - @polymorph/solid@1.0.18
  - @polymorph/elements@1.0.18
  - @polymorph/screen@1.0.18

## 1.0.17

### Patch Changes

- 740bebf: Accordion and Collapsible take `keepMounted`, an optional prop with the name Tabs uses. In React a
  closed region's content then stays in the document, `hidden`, so a page's server markup carries it
  and state inside the region survives a close: an FAQ's answers are in the HTML a crawler reads
  without running a script. The region is hidden once its close animation ends. Without the prop
  React leaves closed content out, as before. The Vue, Svelte, Solid, Angular and elements members
  already keep a closed region's content in the document, `hidden`, so they accept the prop and it
  changes nothing there. The SwiftUI and Compose contracts gain the field, and neither rendering
  draws it: SwiftUI lays a closed region's content out at no height in every case, and Compose
  leaves it out.
- 2f0905d: The elements draw a screen a model writes, a `polymorph-screen/1` document, at run time with no
  build. `@polymorph/elements-ui` now depends on `@polymorph/screen`, the run-time core every renderer
  shares. Nothing changes for a page that draws no screen.

  - `<poly-screen>` draws its `spec` property, its `text` property (a model's answer so far) or the
    JSON in its `<script type="application/json">` child, with `data`, `streaming`, `members` and
    `faults` (`hidden` or `inline`). It dispatches `poly-action` (`{ name, args, values, changed }`,
    `changed` naming the controls the person changed; a listener hands the member a promise with
    `event.waitUntil`) and `poly-fault` (`{ path, message, component }`), and has `values`,
    `changed` and `check()`. It draws no box of its own. `streaming` is the page's to set, for `text` as for `spec`:
    set it while the answer arrives and clear it when the answer ends, so a truncated answer reports
    what it lacks. A `members` value that cannot be read (an attribute that is not JSON or names, a
    property that is not a list) allows no member and is a `poly-fault` at the path `members`. A
    document nested too deep to read draws nothing and is a `poly-fault`; setting `text` never throws.
    A swap of the element's children (a new script, a morph that keeps the script, `replaceChildren`)
    draws the document the children hold.
  - `@polymorph/elements-ui/screen`, for an app with a bundler, defines `<poly-screen>` and every
    element, each loading its member's code when it first renders, and exports `drawScreen`,
    `parsePartial`, `checkScreen`, `runtimeCard` and `outputContract`, bound to the members the
    elements draw.
  - `polymorph.js` and `polymorph-all.js` define `<poly-screen>` and export `loadScreen()`, which
    resolves to the same functions. `polymorph.js` holds only the element: the renderer and the
    vocabulary table are a chunk the first `<poly-screen>` fetches, the validator a chunk its
    `check()` fetches, and the card a chunk `loadScreen()` fetches with them. `polymorph init
--framework elements` and `polymorph update` copy the new chunks with the others.

- e761a13: Image takes two optional props that steer the browser's fetch, for a public page whose first
  picture decides how fast it loads:

  ```tsx
  <Image
    src="/harbour-800.jpg"
    srcSet="/harbour-400.jpg 400w, /harbour-800.jpg 800w, /harbour-1600.jpg 1600w"
    alt="A harbour at dusk"
    width={800}
    height={500}
    loading="eager"
    fetchPriority="high"
  />
  ```

  - `srcSet` is the element's `srcset`, passed unchanged. The browser requests the file that suits
    the screen, so a phone does not download a desktop's file. `src` stays required.
  - The element's `sizes` is not a prop, because the red rules refuse a length in application
    code. The member writes it for a set that gives widths, from the frame's box: `width` pixels
    and never more than the viewport's width for a frame with `width` and `height`, wider by the
    crop for a picture that covers a frame of a narrower ratio, and the element's own laid-out
    width first (`auto`) for a lazy picture drawn as wide as its frame. A set that gives widths
    needs a box, from `width` and `height` or from `aspectRatio`: without one the set is ignored,
    with a development warning, because it would stretch the frame to its container.
  - `fetchPriority` is the element's `fetchpriority`: `high` for the one picture that is the largest
    content of the first view, with `loading="eager"`.
  - A change of `srcSet` is a new request, as a change of `src` is: the frame returns to loading,
    and a failure is forgotten.

  An element takes them as `src-set` and `fetch-priority`. Without the props the markup is what it
  was. On iOS and Android neither is honoured: the view requests the `src`.

- 529dfa9: Pagination takes `getPageHref(page)`, and CursorPagination takes `previousHref` and `nextHref`.
  Both are optional. With them, each control that goes to another page is a real `<a href>` with the
  look of the Button it replaces, so a crawler reaches a public list's later pages and a reader can
  open one in a new tab. In the append form, `nextHref` is the "Load more" action's address. A click
  that would navigate the current tab calls the existing handler (`onPageChange`, `onPrevious`,
  `onNext`) with the browser's navigation stopped, so the app changes the page as it does today; a
  click with a modifier key opens the address. The current page, a control with nowhere to go, a
  held pager and a window in flight stay Buttons. A link follows from Enter and not from Space, as
  a link does. Without the props, the markup is unchanged. On a page written in HTML,
  `previous-href` and `next-href` are attributes, and `getPageHref` is a property set from script.
  The pagers' recipes gain the link's classes, which compose Button's.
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

- Updated dependencies [740bebf]
- Updated dependencies [a0081dc]
- Updated dependencies [e761a13]
- Updated dependencies [529dfa9]
- Updated dependencies [b33e18c]
- Updated dependencies [f525c25]
- Updated dependencies [0619f1f]
- Updated dependencies [14d4d55]
- Updated dependencies [628200f]
- Updated dependencies [e7f8f9c]
- Updated dependencies [f673c3c]
  - @polymorph/solid-ui@1.0.17
  - @polymorph/elements@1.0.17
  - @polymorph/solid@1.0.17
  - @polymorph/screen@1.0.17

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
  - @polymorph/elements@1.0.16
  - @polymorph/solid@1.0.16
  - @polymorph/solid-ui@1.0.16

## 1.0.15

### Patch Changes

- 57db696: **An `Alert` with nothing to say draws nothing.** An Alert given no title and no content drew an
  empty tinted panel with its tone's glyph. It now renders nothing: no root, no panel and no glyph,
  in every web framework, as an element, in SwiftUI and in Compose. A screen can therefore draw an
  Alert always and bind its `title` to a message that is empty while there is none, as an
  `ErrorSummary` with no errors already renders nothing.

  - A title counts when it is not absent and not empty. An empty title with content draws the
    content alone, where before it drew an empty title line above it.
  - Content counts in React when `children` is a value React draws: not `undefined`, `null`, a
    boolean or `''`. In Vue, Svelte, Solid, Angular and the elements it counts when the default
    slot has content. In SwiftUI and Compose it counts when `children` is not `nil` or `null`.
  - `action`, `secondaryAction` and `onDismiss` are not content: an Alert with only those renders
    nothing too.
  - `children` is optional: `AlertProps.children` in every web framework, and `PMAlertProps.children`
    in the Swift and Kotlin contracts, which now default to `nil` and `null`. A title with no
    content draws the title alone, with no gap under it.
  - An Alert that draws nothing is not listed for an agent. Once its title or content arrives it is
    drawn with its role on its root from that first render, so it is announced as an Alert mounted
    in response to an event is, and it is listed.

  An Alert with content, and a title that is absent or not empty, draws as before.

- Updated dependencies [57db696]
  - @polymorph/solid-ui@1.0.15
  - @polymorph/elements@1.0.15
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
  - @polymorph/solid@1.0.14
  - @polymorph/elements@1.0.14
  - @polymorph/solid-ui@1.0.14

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
- Updated dependencies [5334be0]
- Updated dependencies [56e7665]
- Updated dependencies [189ef43]
- Updated dependencies [73837b5]
- Updated dependencies [a4dc653]
- Updated dependencies [2da1598]
- Updated dependencies [56e7665]
- Updated dependencies [cbfeef1]
  - @polymorph/solid@1.0.13
  - @polymorph/solid-ui@1.0.13
  - @polymorph/elements@1.0.13
