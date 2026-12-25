# @polymorph/recipes

## 1.0.31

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

- 5a5b4cd: A system can separate with a heavy outline and hard shadows, and set its type in a rounded face:

  - `depth: "outlined"` draws every surface and control with a 2px outline, one step stronger in
    colour, and each shadow step as a hard copy of the surface, offset with no blur, in ink. The
    other depths keep their look.
  - The outline's width is a token, `--pm-border-width` (`border.width` in the token document):
    2px under `outlined` and 1px under every other depth. Every member's surface and control outline
    reads it, and a focus mark inside an invalid field's or a selected cell's border moves in by it.
    Dividers between rows and the focus mark keep their widths.
  - `typePersonality: "rounded"` is for a rounded face: titles at 700, display at 800, a looser
    tracking and a heavier icon stroke. Nunito and Baloo 2 are measured, so a system that names
    either gets a fallback face scaled to it.

  `PMTheme` gains `borderWidth` on iOS, Android and Dart. The Swift initializer defaults it to 1,
  and the iOS loader reads a token document written without it as 1; a Kotlin or Dart theme built by
  hand passes it. The SwiftUI and Compose members do not read it yet.

  `polymorph theme propose` (`propose_theme`) defines a product's own system from its brief:

  - It reads colours by name ("teal", "hot pink", "sunny yellow") or as CSS writes them (`#ff69b4`,
    `rgb()`, `hsl()`): the first seeds the accent's hue, the second the gradient's, and one before
    "background" or too pale for a fill seeds the neutrals.
  - It reads a font family the engine measures ("Nunito", "Fraunces headings") or a mood of type
    ("rounded type", "serif headings") into the font slots and the type personality.
  - It reads "sticker", "outlined" and "cartoon" as `depth: outlined`, and "bouncy" as expressive
    motion.
  - `--name` (the tool's `name`), or "for Classmates" in the brief, names the system and the palette
    after the product.
  - Without `--based-on`, it starts from the house system the words move least, and its answer's
    `basedOn.why` says why. It still reports every word it could not place.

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

## 1.0.27

### Patch Changes

- 950fc35: A system file decides six more things, each with the look every system had as its default:

  - `overrides.chip.on: "solid"` fills a ToggleGroup chip that is on, and a person's own reaction in
    Reactions, with the accent, as a solid Button is drawn. The check stays.
  - `overrides.type.labelWeight` (400 to 700) sets how heavy the labels of Buttons, chips, segments,
    tabs and navigation items are.
  - `overrides.type.overline: "none"` draws badges, table headers and group labels without capitals.
  - `overrides.type.titleWeight` and `overrides.type.displayWeight` may be 800 or 900.
  - `overrides.nav.current` fills a navigation's current item with the accent (`solid`) or a grey
    (`neutral`), in AppShell, SectionNav, SiteHeader and TableOfContents.
  - `overrides.shell.rail` draws AppShell's rail on the surface (`surface`) or in the other mode's
    colours (`inverse`): a dark sidebar on a light page.

  The SwiftUI and Compose members read `chip.on`, `labelWeight` and `overline` too: a ToggleGroup
  chip that is on and a person's own reaction are filled with the accent, the same controls' labels
  take the label weight, and overlines follow the case. An iPhone's AppShell bar is the system's tab
  bar and keeps the system's label weight, and a Compose Table's header keeps the case the app
  writes. `PMTheme` gains `labelWeight`, `overlineCase` and `chipOn` on iOS, Android and Dart. The
  Swift initializer gives each a default, and the iOS loader reads a token document written without
  them with the defaults; a Kotlin or Dart theme built by hand passes all three.

  On a phone, a Dialog's and a Drawer's footer actions stack and each fills the width, and a
  full-screen Dialog's footer sits at the bottom of the screen. PhoneInput gives the row's room to
  the number in a narrow container, and its country part keeps its least width. A ChoiceCard's corner
  follows `assign.radius.surface`, as a Card's does.

  The system card, the theme and screen skills and the theme tools name settings an agent looks for
  by its own words: a full-width Button, taller controls, heading and label weights, a bottom tab bar,
  a bottom sheet, card padding and shadows. `theme propose` reads "pill" as pill controls
  (`overrides.assign.radius.control`) and "bold headings" as a heavier `titleWeight`.

## 1.0.26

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

- 39ffb81: AppShell's phone drawer follows the reading direction. In a page read right to left the closed
  drawer lies past the right edge and slides in from there, the side it is pinned to; before, it
  sat one width in from the right edge and slid across the page. A Skeleton's sweep runs from the
  right in a page read right to left. The direction is read from `dir` on an ancestor, as
  Calendar reads it.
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
- 3302ae7: A member's hover style shows only on a device whose pointer hovers. Every `:hover` rule in the
  recipes sits inside `@media (hover: hover)`, in its place, so on a phone or tablet a tapped
  Button, Switch, row or link no longer keeps its hover fill after the finger lifts. A press
  (`:active`) and a pressed state are unchanged and still show on touch. A mouse or trackpad sees
  no difference.

  `@polymorph/rules/stylelint` adds the vocabulary rule `polymorph/guarded-hover`, which reports a
  `:hover` selector outside the guard; its fix moves the rule into the guard where it stands.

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
- 56b2096: A page printed from inside AppShell prints whole. In print the frame and its content region grow
  to the page, and the rail, the topbar, the banner and the dock are left out; before, the print
  held one screenful, because only the content region scrolled. A DetailPage's aside that stays in
  view and an EventCalendar's hours also print whole instead of being cut at their height on
  screen. Backgrounds follow the browser's print setting.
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

## 1.0.24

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

- c15f4df: SegmentedControl's and ModeSwitch's chosen chip is `bg.raised`, which is the surface colour in
  light mode and a step lighter in dark, so the chosen segment stands off its track in dark mode.
  On Compose the segments now lay out as the web's do: offered less width, a segment's side padding
  gives way, a long label's column keeps its width and the short ones share the rest, and where
  the labels still do not fit, the track pans sideways with the chosen segment in view. No label is
  cut, and no segment is narrower than the 48dp touch target.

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

## 1.0.20

### Patch Changes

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

- c533d41: AppShell's navigation modes (on top, collapsed, the drawer and the bar) lay out only the shell's
  own rail. Before, a NavItem or NavGroup in the page under a shell with `navigation="top"` was
  drawn as a row item, and a shell drawn inside another shell's page, such as a preview, took the
  outer shell's mode. Now both keep their own layout.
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

- 14409a2: AppShell's content region wraps with `overflow-wrap: break-word` in place of `anywhere`. A word wider
  than the region still breaks where it would overflow, and a member's text inside the shell keeps its
  minimum width, so a label in a narrow cell (a horizontal Stepper's step, a SegmentedControl's
  segment, a Table's header) breaks between words instead of letter by letter at a phone's width.
- e7279d5: `ApprovalCard` takes `tone="neutral"` for an everyday request, such as sending a message or adding
  an event. The card is drawn on `bg.subtle` inside `border.default` with a `help` glyph, and keeps
  its pending and decided faces and its accent approve Button. On iOS it is `tone: .neutral` and on
  Android `tone = PMApprovalCardTone.Neutral`. The default is still `warning`, so an existing card
  draws as before.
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
- 7cfba95: A horizontal BarChart's height follows its categories. Its frame takes its `size`'s height at
  least, as before, and past it a row per category (`--pm-chart-height-row`: one line of the axis
  label and `space-4`, 30.75px at standard density), so a chart of twelve bars is taller than one of
  three and names every bar instead of every other one. Grouped and stacked bars count their
  categories, not their series. A vertical chart, and a chart with no rows, keeps its size's height.
  The frame carries the count as `data-rows`, and the engine's `barChartModel` gives it as `rows`.
  A layout that set a horizontal chart's `size` to fit its bars now gets at least that height; one
  that relied on a fixed height for many bars gets a taller chart. The SwiftUI and Compose charts are
  unchanged.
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

- 18b7907: The theme sheet tells the browser each mode's `color-scheme`, so what the browser draws follows
  the mode: a scrollbar, a date field's picker, a text field's autofill and the canvas under the
  page. Before, a page in dark mode had the browser's light scrollbar. An inverse region declares
  the other mode's scheme.

  An empty `MultiSelect` or `TagInput` starts its text at `Input`'s inset, and a `MultiSelect`'s
  chevron sits where `Select`'s and `Combobox`'s do. Before, both were at a chip's distance from the
  edge, so the placeholder and the chevron did not line up with the field beside them. Chips keep
  their place. On iOS and Android the placeholder and the entry start at Input's inset
  too.

- e3b1237: A ContextMenu's surface lays out as the parent's own child. The member wraps its child in a span
  with no box, and a parent's rules for its children matched the span: in a Grid, a wrapped Card took
  one column of twelve. The child now takes from the span what places and sizes it as an item (its
  grid area, flex sizing, order, alignment and inline size), unless its own recipe sets those. The
  spec says the member draws that span, where it said it draws no wrapper.
- 2ecaf72: ConversationPage keeps its thread and composer when the aside arrives, leaves or moves between
  the split and the drawer: a draft the application does not hold, the focus in the composer and
  the thread's scroll position stay. The page's body is always a SplitPane, and a SplitPane whose
  `end` holds nothing (`null`, `undefined` or a boolean in React, an empty `end` slot elsewhere)
  draws its start pane alone, with no separator, filling the split. Its floors are measured again
  when the separator arrives. In the Angular foundation, `watchMeasured` compares a watched list
  value by value, so an effect that watches several values, one of them read from a slot, runs when
  one of them changes and not after every render.
- 879360f: Dashboard's stat row is two across below `52rem` on the web, and below `44rem` in SwiftUI and
  Compose, where it followed Grid's rule and fell to one stat per row below `28rem`. Three stats no
  longer fill a phone's first screen before the first panel. A stat's figure steps down to fit its
  half-width card rather than break, so the numbers stay whole. What changes for a consumer: a
  Dashboard on a phone, or in any page narrower than that line, draws its stats two to a row (two
  side by side, three as two and one, four as two and two). The web's line is `52rem`, not the
  body's `44rem`, because four across between the two leaves a card narrower than a label of three
  words and its icon, and the label takes three lines. Nothing else moves, and Grid itself is
  unchanged.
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
- af516c0: DetailPage takes `media`, the entity's picture: an Image, or a Carousel of them, drawn after the
  back control and before the header at the width of the page's content box, at the picture's own
  ratio, with the page's gutter above the header. It carries `data-detail-page-part="media"`. The
  SwiftUI and Compose DetailPage draw it in the same place, in every load state. A page without
  `media` draws as before.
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

- ac7db46: FilterBar with `fold`, while wide, lines up its filters' labels: each filter sits at the top of
  its line, where it was centred, so a FormField around a Slider that shows its value, taller by
  that line, no longer puts its label above the others. The SwiftUI and Compose FilterBar now lay
  out a wide bar that folds as the web does: each filter a compact field of one width
  (`space.10 × 2`), or the width it needs when it cannot be that narrow, at the top of its line. On
  Android each filter took the whole line on a tablet before, and the filters stacked.
- d683eed: A FilterBar with `fold="narrow"` keeps a filter that holds a date field (DatePicker,
  DateRangePicker, TimeInput and the other fields whose segments carry `data-segment`) at its own
  width while the filters are in the row. At the compact width a range of two dates overflowed its
  field and was drawn over the next filter. Every other filter keeps the compact width.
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

- 91e2e44: In a FilterBar with `fold="narrow"`, a filter that is or holds a SegmentedControl or a RadioGroup
  keeps its own width in the row, as a date field does, so its options are no longer cut to a letter
  and an ellipsis at the compact width.
- d6d223e: A `FilterBar`'s `search` starts at the field's own width and takes the room the row has left, up
  to four of `--pm-space-10` (384px at standard density), so a placeholder of three words is read
  whole where the row has room. It grows from the field's own width, so it never sends a filter to
  the next line that fitted beside it before. The result count's auto margin takes what the field
  leaves. The FilterBar now draws the field inside a `<span>` of its own, the `.search` part, in
  every renderer; a FilterBar with no `search` draws no such element. A test that read the search
  field as the row's first child reads one level deeper. Below a `36rem` bar the search takes a line
  of its own, whole, as before.
- 452e529: A Grid that has folded to half its columns gives a last cell that is alone on its row the whole
  row. Three Cards at `columns={3}` draw as two and then one at full width in a container between
  `28rem` and `44rem`; before, the third sat at half width beside nothing. At the full count and in
  one column nothing changes.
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
- 8d7fdfd: An Image with no size given now draws a picture that has no size of its own, such as an SVG with a
  view box and no width or height, as wide as its container at the picture's ratio. Before, the
  frame was the picture's own box, which such a picture does not have, and it was drawn at 0 by 0.
  Lightbox draws its pictures through Image, so such a picture now fills the window as far as its
  ratio allows, where the dialog opened empty before. The frame carries `data-sizeless` while it
  holds one. A picture with a size of its own draws as before.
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

- 3abe699: Spacing between regions is one step of the space scale smaller on a narrow screen, so a phone's
  screen spends less of its width on margins and insets. A padding, gap or margin between regions
  of step 6, 7 or 8 goes one step down; step 5 and under, and steps 9 and 10, stay. Sizes and the
  spacing inside a control do not change.

  The members step in a container narrower than `30rem`, the phone register's line, and answer the
  nearest container around them, never the window. A page archetype is that container, and its
  content box is its reading measure, so the line is under every page's measure at every density
  (the smallest is FormPage's at compact density, 518px): a form on a desktop keeps its wide title
  and Card insets, and a page in a narrow region of a wide monitor steps as a phone does. A member
  with no container around it keeps its wide spacing. A page archetype steps its own padding and
  gutter at `40rem` and `28rem` of the region around it.

  This is a visible change on narrow screens. Nothing changes for a member in a container `30rem`
  or wider, or for a page in a region `40rem` or wider. No prop, export or arrangement changes. The values at standard density, with the surface inset
  every shipped system assigns (`space-6`):

  | Where                                                                                                                             | Wide       | Narrow, before | Narrow, after                      |
  | --------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------- | ---------------------------------- |
  | a page's inline padding (ListPage, FormPage, DetailPage, SettingsPage, Dashboard, SearchPage, MasterDetailPage, ConversationPage) | 32         | 24             | 24 below `40rem`, 16 below `28rem` |
  | a page's block padding                                                                                                            | 24         | 16             | 16                                 |
  | a page's content gutter (the first six; the other two are already 16)                                                             | 24         | 24             | 16                                 |
  | AppShell `contentLayout="page"` padding                                                                                           | 48         | 32             | 32, the inline 16 below `28rem`    |
  | AppShell topbar and dock inline padding, window under `28rem`                                                                     | 24         | 24             | 16                                 |
  | a page's title (PageHeader, DetailPage, AuthPage's card), where the page's content is under `30rem`                               | `text.2xl` | `text.2xl`     | `text.xl`                          |
  | PageHeader's padding under it                                                                                                     | 24         | 24             | 16                                 |
  | Card's inset (`size="md"`), and the rows of SettingsRow.Group, in a container under `30rem`                                       | 24         | 24             | 16                                 |
  | Stack, Inline and Grid `gap`, `p`, `px`, `py` of 6, 7, 8, given or patched                                                        | 24, 32, 48 | 24, 32, 48     | 16, 24, 32                         |
  | a full-screen Dialog's and a Dialog sheet's padding, below `30rem`                                                                | 24         | 24             | 16                                 |
  | the room above a phone Dialog's footer                                                                                            | 24         | 24             | 16                                 |
  | the toast stack's bottom inset, below `30rem`                                                                                     | 24         | 24             | 16                                 |
  | Hero's block padding                                                                                                              | 48 / 32    | 48 / 32        | 32 / 24                            |
  | EmptyState's padding                                                                                                              | 48 / 24    | 48 / 24        | 32 / 16                            |
  | AuthPage's card inset (Card's and its own)                                                                                        | 36         | 36             | 16                                 |
  | AuthPage's column and card gaps                                                                                                   | 24         | 24             | 16                                 |
  | AuthPage `layout="illustrated"` below 680px: gutters, masthead padding, card gap                                                  | 24, 32, 32 | 24, 32, 32     | 16, 16, 24                         |
  | DescriptionList's horizontal column gap; SettingsRow's gap beside the control                                                     | 24         | 24             | 16                                 |
  | ChoiceCard's option, FileUpload's zone and ImageEditor's dropzone padding                                                         | 24         | 24             | 16                                 |
  | ChatThread's gap between turns; vertical Tabs' gap; DataTable's empty padding                                                     | 24         | 24             | 16                                 |

  A Dialog's and a Drawer's body is now a container below `30rem` of window, so on a phone what
  they hold measures the body and takes the narrow steps. On a wider window the panel's width is
  its size, a measure as a page's is, so a Card or a Stack in a desktop Dialog keeps its wide
  steps. The columns of a wide page (DetailPage's
  aside, Dashboard's regions, the panes of MasterDetailPage and SplitPane) are not containers, so
  cards side by side keep one inset.

  The theme emits one new token, `--pm-inset-surface-narrow`: the surface inset one step down when
  the system assigns it step 6, 7 or 8, and the same step otherwise. A system's inset exception on
  the surface class moves it with the class. It is a CSS token; the token document and the native
  token sources do not carry it.

  What to check after upgrading: a screen that relied on a Card's or a Stack's wide spacing on a
  phone now has less of it. Nothing needs to change in application code. A screen that needs the
  wide spacing in one place climbs the exception ladder (`docs/rules.md`) as for any other
  spacing decision.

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

- d8890a6: PhoneInput never cuts the calling code. The country has a floor that shows a code of four
  characters with its plus sign, beside the number's floor of fourteen digits. A row that holds both
  stays one line, the country taking the room first, as before; a narrower row, such as a sign-in
  card on a phone or a card on a 320px page, now wraps: the number goes under the country and each
  is as wide as the row, where before the country shrank until its code was cut ("+4…"). A field
  narrower than the number's floor no longer scrolls sideways. The SwiftUI and Compose PhoneInput
  lay out the same row, with both floors growing with Dynamic Type and the font scale.
- 0449025: `PhoneInput`'s number keeps room for fourteen digits, the longest national number E.164 allows,
  on every platform. On a phone the country took more than half the row and the number held about
  ten digits. The number's floor is now nine text-entry ems (nine of the field's type size on iOS
  and Android) and its padding, and the country gives up the row's shortfall first, so on a phone it
  shows its calling code and the start of its name. Wider rows are unchanged.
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
- c87f593: RadarChart draws its axis names inside its own box. The outer radius is now the largest that
  leaves each name room past its spoke on both axes, where it was half the plot's shorter side, so
  the top name no longer draws over whatever sits above a chart that is not in a padded panel. The
  polygon is smaller by the room its names take: by a line and the 8px offset in a plot whose
  height binds. The plot's svg no longer lets its overflow show. The SwiftUI and Compose
  RadarCharts take the same radius from the same estimates.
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

- 7d142f9: A SettingsRow whose control does not fit beside its label stacks on every platform. On the web the
  row already wrapped, but a SegmentedControl (and so a ModeSwitch at `md`) kept its widest label
  times its count as its least width and ran past the card at a phone's width. Its track is now
  never wider than its container: offered less than its natural width, its padding gives way, and
  where its labels still do not fit the track pans sideways with every label whole (SegmentedControl's
  note in this release). The SwiftUI and Compose members already shared the width, cutting a label
  that does not fit.

  SwiftUI and Compose: `PMSettingsRow` moves its control under the label, at the row's start and at
  most the row's width, when the room beside the control is less than the text column's basis
  (twice `space.9`, the web's). At the largest text size on iOS and at a large font scale on Android
  the label no longer wraps a letter to a line, and the control no longer runs past the screen.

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

- 48acb60: SplitPane's `end` is optional. A split with no `end` draws its start pane alone, as one whose
  `end` holds nothing does, and a renderer whose slots cannot hold nothing (Svelte's snippets,
  Solid's children) leaves it out. A stacked split with no end gives its one pane the whole box,
  with no room kept for a seam. SwiftUI and Compose draw the start pane alone, with no divider and
  no dots, when `end` is `nil` or `null`.

  In SwiftUI, `end` now comes after `label` in the arguments of `PMSplitPane` and
  `PMSplitPaneProps`, because the generated initialisers take the required arguments first: a call
  that wrote `end` before `label` writes it after.

- cf20468: A Stat's spark gives way to its value in a narrow card. Where the value does not fit beside the
  spark even at its smallest step, `text.lg`, the spark is not drawn and the value is fitted to the
  whole row, where it was scaled down beside the spark until it could not be read (a four-stat
  Dashboard at 375 pixels drew its values at about 2 pixels). The spark's wrapper carries
  `data-yielded` while it gives way, and it comes back when the card widens. The row keeps its
  height, so a row of stats keeps one height. The SwiftUI and Compose Stats are unchanged.
- aaaee98: `Stepper`'s labels no longer break letter by letter inside `AppShell`. The shell's content region
  breaks a word anywhere, and every member in it inherited that, so a horizontal Stepper's steps
  shrank to one letter of their labels on a phone. A step's copy now breaks a word only where it
  would run out of the step, so the row wraps steps onto the next line as its spec says. On iOS a
  phone-width row insets each label by half the step gap, so two labels never meet.
- 4d1b622: A Switch that is off draws its thumb in `--pm-text-muted`, where it was the surface colour with a
  hairline. The thumb's position is the state's first signal, and on a dark card the old thumb, its
  border and the track's border each measured under 1.6:1 against the card (plain with neutral),
  so an off Switch read as a row with no control. `--pm-text-muted` measures at least 3.1:1 against the
  track and 3.4:1 against every surface in every shipped pairing and mode, over WCAG 1.4.11's 3:1
  for the part that shows a component's state. The same on iOS and Android. The on thumb and the disabled thumb are
  unchanged.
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

- ba75907: A Table is never narrower than its columns' own widths, at every width. Before, above a `36rem`
  container the browser's table layout shrank the columns that can wrap until the table fit: an id
  such as `WEB-165` broke inside itself, a column of text ran one word a line beside badge columns
  at their full width, and the table often scrolled sideways all the same. Now a column of short
  values keeps its values on one line, a column of long text wraps at a body cell's measure (three
  of `--pm-space-10`, down from five), and when the columns do not fit at that, the table pans in
  its wrapper as it already did in a narrow container. A string longer than the measure, such as an
  address or a hash, still breaks inside its column, so the page never scrolls sideways. A table
  whose columns fit looks as before. DataTable draws its table with this recipe, so it changes the
  same way.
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

## 1.0.19

### Patch Changes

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

## 1.0.18

### Patch Changes

- b40ece2: Collapsible, Accordion, SplitPane and MasterDetailPage give a field or a Button at the edge of a
  region that clips its whole seat shadow, and room for a control's focus mark drawn a
  `--pm-space-1` gap outside it. Each region is larger than its content by `--pm-space-2` where the
  member owns the space past it, and negative margins take that back, so nothing moves.

  - Collapsible's region and Accordion's panel: at both sides. The block axis is unchanged, so the
    height Radix measures and the open and close animations run to are the same. A control at the
    top of an Accordion panel or the bottom of a Collapsible region still has its seat cut there.
  - SplitPane: at the seam, inside the divider's column. The outer sides are the edges of the
    region the split fills and get no room, because a pane drawn past them would make that region
    scroll.
  - MasterDetailPage: every side of the list pane and the detail with one pane, and in the split
    the list pane's side at the seam and the detail's start side, inside its gutter.

- b40ece2: A field at the edge of a Dialog's or a Drawer's body draws its whole seat shadow, so its rounded
  corners stay round. The body scrolls, and a scroll container cuts what it holds at its padding
  edge on both axes, so the body cut the seat at its sides, top and bottom, and the cut shadow
  squared off the field's corners. Dialog's body is now larger than its content by `--pm-space-2`
  on every side, inside the panel's padding, and its margins take that back, in the card, the
  full-screen form and the bottom sheet. Drawer's body already had room at its sides, and takes
  the same room at its top and, when a footer follows, at its end. Nothing in the body moves, and
  the gaps the specs give are unchanged. ConfirmDialog renders Dialog and takes the same room.
- b40ece2: **The focus ring is a solid 2px line placed by the part's shape.** Every focusable part draws
  its focus ring as an outline 2px wide, or 3px in a `stark` system, in the solid focus colour
  (`--pm-border-focus-solid`), with no glow under it. The outline still survives forced colours.
  The focus convention places it in one of three ways:

  - **Inside the edge**, for a part with padding around its content: fields, unfilled Buttons,
    rows, cards. The line covers the border and the pixels inside it, and nothing is drawn outside
    the control, so a scroll area, a pane or a table's wrapper no longer cuts it. An invalid field
    and a selected or range-endpoint cell draw it inside their state border, so the border stays
    visible.
  - **Inside a fill, with a gap**, for a part with a solid fill: a `solid` Button (and every member
    that composes Button), Calendar's selected day, DateRangePicker's endpoints, and the current
    item of SectionNav, TableOfContents and AppShell's navigation. The line is the part's label
    colour, one width in from the edge, so the fill shows on both sides of it.
  - **Around, with a gap**, for a part that cannot hold the line: a control too small for it
    (Checkbox, Radio, Switch, Slider's thumb, ColorInput's thumbs, Carousel's dots) and a part
    whose box is its text (Link, Tabs' trigger, the Accordion, Collapsible and ReasoningDisclosure
    triggers, Stepper's step, Table's sort button, the chart legend's key, JsonTree's toggle, a
    Breadcrumbs crumb, an ErrorSummary link and a SourceList title). The line lies `--pm-space-1`
    outside the part in the focus colour, in every state, so it touches no letter and leaves a
    control's border uncovered.

  The convention exports two classes (`focusRing`, `focusAround`) and two
  hooks a filled part sets on its focused state (`--pm-focus-mark`, `--pm-focus-inset`). A vendored
  recipe composes the class for its part's shape. A bordered part takes the focus colour on its
  border only where a system moves the ring outside.

  A system that wants the ring outside every control sets `overrides.focus.offset` to 0 or more in
  its system file (`{ "overrides": { "focus": { "offset": 2 } } }`): rings then sit that far
  outside the edge in the focus colour, filled parts included, and `overrides.focus.field: "border"`
  keeps fields' rings inside their edge. Application CSS that drew its own focus outline with
  `--pm-border-focus` and `--pm-glow-focus` draws the old ring: write
  `outline: var(--pm-focus-width) solid var(--pm-border-focus-solid)` and
  `outline-offset: var(--pm-focus-offset)` instead, or compose one of the convention's classes.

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

- b40ece2: Input's and NumberInput's value ends in an ellipsis when the field is too narrow to show it and
  is not focused. The value was already the part that gives way in a narrow field, while the
  leading icon, the affixes and the clear button keep their width and the field keeps its padding;
  it was cut at the edge of the space left to it with no mark. While the field is focused the
  browser scrolls the value to the caret, as before. SearchInput and PasswordInput render Input and
  take the same rule.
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

- 41606c8: **A system file chooses which side of its column a numeric column's figures sit on.**
  `overrides.numeric.align` takes `end`, the default, or `start`:

  ```json
  { "overrides": { "numeric": { "align": "start" } } }
  ```

  It applies to every `numeric` header, body cell and total in Table, and to DataTable's `numeric`
  columns, in every web framework and the elements, and in the SwiftUI and Compose Table and
  DataTable. A Markdown table's column whose delimiter ends in `:` is drawn as a `numeric` column,
  so it follows the choice too. Tabular figures stay in both. A system that does not set it renders
  as before.

  A new token carries it in every pairing: `--pm-numeric-align` (`end` or `start`), which
  `table.module.css` sets as a numeric cell's `text-align`, and `numeric.align` in the token
  document's `invariant` section (`NUMERIC_ALIGNS`, `NumericAlign`). The recipe reads the token,
  so a stylesheet emitted by an older engine draws numeric cells at the start: install the engine
  and the recipes at the same version, as every release asks. On native platforms SwiftUI reads
  `theme.numeric.align` (`PMNumericAlign`, `.end` or `.start`; `PMNumeric`'s initialiser defaults it
  to `.end`), and the Kotlin and Dart token packages add `numericAlign` (`"end"` or `"start"`) to
  `PMTheme`, beside `numeric`.

- b40ece2: Toast's viewport draws each card's whole shadow. The viewport scrolls, and a scroll container cuts
  what it holds at its padding edge, so it cut the shadows at the cards' sides and below the last
  card, and the cut shadows read as a grey rectangle behind the stack: in the gaps between the cards
  and behind their rounded corners. The viewport now reaches the window's end and bottom edges with
  the cards' `--pm-space-6` inset as its padding there, and has `--pm-space-9` of padding on its
  start side and top. The cards stay where they were, at the same width. The viewport takes no
  pointer events and an open card does, so the padding and the gaps between the cards pass a click
  to the page under them; the gaps took it before. F8 still focuses the viewport, and the browser's
  own focus ring is drawn around the viewport's larger box.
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

- 1f81f23: AppShell's content region is positioned, so it is the containing block of what it scrolls. Text a
  member hides from the eye, such as a Table's hidden caption, is positioned absolutely, and in a
  browser where a size container is no longer a containing block it was laid out against the
  document: a long page then made the document itself scroll, under the frame.
- 62e1f8b: CodeBlock's copy control paints the block's surface from the button to the block's corner. A long
  line that reaches the corner before it is scrolled is cut off at the control's edge, where it
  showed through the copy glyph. The block reserves `--pm-space-2` more at its inline end for the
  gap beside the button, and states its line height, `--pm-text-sm-line-height`, where it inherited
  one. The copyable block's wrapper is a one-cell grid, so a
  row that stretches the wrapper stretches the block with it, as it stretches a block with no
  control.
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
- 5dc8255: Rich text. Two members and a document format, described in `docs/rich-text.md`.

  - `@polymorph/engine/rich-text` is the document: plain JSON with the format
    `polymorph-rich-text/1`, a reader that accepts any value and never throws, a normal form, plain
    text, a length in code points, the entities a document names, and annotations. It has no
    dependency and no DOM, so a server reads and checks a document with the code the members use.
  - `RichTextInput` (`controls`) is the field: a toolbar or a bar at the selection, keys, links,
    lists, quotes and code blocks, entities a person inserts by a trigger such as `@` from options
    the application supplies, a soft character limit, and slots for the application's controls and
    footer. It uploads, fetches and stores nothing.
  - `RichTextContent` (`structure`) draws a document read-only through the vocabulary's members. It
    writes no HTML from the document.
  - An `annotation` mark anchors something the application keeps about a stretch of text, such as a
    comment thread. Both members draw the highlight and report a press on it, and both offer the
    application's controls at the selected text.
  - `@polymorph/engine/rich-text-editor` is the editor `RichTextInput` is built on. The engine now
    depends on ProseMirror's packages, which only that entry imports: a page with no field loads
    none of it.

  Markdown's link check removes control characters before it trims, so a target that hid
  `javascript:` behind a leading control character and a space is no longer followed.

## 1.0.16

## 1.0.15

## 1.0.14

## 1.0.13

### Patch Changes

- 508275a: No chart draws an x-axis label past its own box. A label is centred on its tick, and the labels
  on a tick at either end of the plot were drawn half outside the chart: the last value label of a
  horizontal or diverging `BarChart`, the last x label of `LineChart`, `AreaChart`, `ScatterChart`
  and `Histogram`, and in a right-to-left document the first. A band label wider than the room
  beside its band did the same on `BarChart` and `Heatmap`. Such a label is now anchored at its end
  of the plot: its start sits on a tick at the plot's start and its end on a tick at the plot's
  end. Ticks, gridlines and marks do not move. The label beside an anchored one gives way when the
  two would come nearer than the gap that keeps two labels from reading as one. On an axis that
  drops whole labels to keep them apart (a band axis, `Histogram`'s edges) its tick is dropped with
  it. On a value or a time axis the tick and its gridline stay, and the tick draws no label.

  The engine's `AxisTick` has an optional `align` (`'start' | 'end'`), which the chart frame of
  every web framework renders as `data-align` on the tick, and the chart axis recipe anchors the
  label from it.

  Band labels thinned to fit no longer put the last label one band after the label before it, where
  the two touched or overlapped. The last label takes the place of the one before it instead.

- 5334be0: `DetailPage` takes `stickyAside`, which keeps the aside in view while the main column scrolls. A
  TableOfContents beside a long page goes in the aside with it. From a `44rem` page, where the aside
  is beside the main column, it stays the page's top inset below the top of the box that scrolls,
  is never taller than that box, and scrolls inside itself when it is longer. Below `44rem` the
  aside is under the main column and scrolls with the page, as before. A DetailPage without the prop
  is unchanged.

  AppShell's content region declares `container-type: size` in place of `inline-size`, so a page
  reads its visible height as `100cqb`. Its height comes from the frame's grid, so nothing it draws
  moves.
  SwiftUI and Compose take `stickyAside` and draw nothing for it: their aside scrolls with the page.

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

- 4dc0747: Dialog, ConfirmDialog, Drawer and Command stay inside a window shorter than their content.

  - Below `30rem` a Dialog with a long body is the window's height, and its body scrolls. Before,
    the full-screen panel grew with its body, ran past the bottom of the window and hid its
    footer. Command's phone form had the same fault with a long list, and now scrolls its list.
  - A Dialog or a Drawer whose title, description and footer alone are taller than the panel, as
    with a long description or large text in a short window, now scrolls the panel, so the footer
    stays in reach. The body still scrolls first, and nothing changes for a panel whose fixed
    parts fit.

- a4dc653: `PageHeader`, `DetailPage` and `Dashboard` take `titleEdit`, an `InlineEdit` the app writes, so a
  reader renames the page's subject in its title instead of in a Dialog. The page draws it beside
  the `<h1>` and hands it `valueHidden`. The app gives it the page's `title` as its `value`,
  `size="lg"`, its `label` and handlers and, for a save that waits for a server, `editing`,
  `pending` and `error`:

  ```tsx
  <DetailPage
    title={application.name}
    titleEdit={
      <InlineEdit
        label="Application name"
        value={application.name}
        size="lg"
        editing={renaming}
        onEditingChange={setRenaming}
        pending={saving}
        error={renameError}
        onCommit={rename}
      />
    }
    …
  />
  ```

  The page keeps one `<h1>` named by the saved title: beside the edit control while reading, and
  visually hidden while the field is open in its place. The header keeps its height and the actions
  their place when the field opens. A Vue, Svelte, Solid or Angular page takes the InlineEdit in its
  `titleEdit` slot. `InlineEdit` takes `valueHidden`: another element draws the value, and the value
  element stays hidden so it still describes the edit control. SwiftUI and Compose take `titleEdit`
  and draw nothing for it, because InlineEdit has no SwiftUI or Compose rendering. A page without
  `titleEdit` and an InlineEdit without `valueHidden` are unchanged.

- bcbaa92: Progress's ring draws its groove in `border.default` instead of `bg.subtle`, on the web, in
  SwiftUI and in Compose. The contrast law holds `border.default` at least a hairline's lightness
  from every surface in every pairing, so the groove shows where the whole is on a page, a card or
  an overlay in both modes. In a dark mode the old groove was within ΔL 0.03 of the page and all
  but disappeared. The bar's track is unchanged: a 4px band as wide as its container still shows
  on `bg.subtle`, as Meter's track and Slider's rail do. No prop changes.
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

- ac64e4c: A horizontal `Stepper` in a container narrower than its steps wraps: the steps that do not fit
  move to the next line, in order, and a label of several words takes a second line inside its
  step first. Before, a step shrank under its own label and the label was drawn over the step
  after it, which a phone-width page showed with as few as three steps. A row whose steps fit is
  drawn as it was.

## 1.0.12

### Patch Changes

- 358158d: `AppShell` takes `navigation`, `'rail'` by default or `'top'`. With `'top'` the frame draws the
  navigation it already has, `sidebar` with its NavItems and NavGroups, as a row along its top at
  frame widths: the brand, then the items, and the topbar continues the row with its `leading` and
  `trailing` slots on the same surface. The content region takes the whole width. Below the drawer
  breakpoint the row is the same drawer the rail becomes. The root carries `data-navigation="top"`.

  The same parts go in `sidebar` in either layout. Put them in `sidebar` directly: the shell lays
  out its own parts in the row, and a Stack around them keeps its column. A NavGroup's items join
  the row, its overline is removed, and a rule divides it from the group before it. It keeps
  `role="group"` and its name. A row wider than the frame wraps onto a further line, so every
  destination stays on screen.

  A row has no rail to narrow, so `collapsed` is not drawn there: there is no collapse toggle, no
  `data-collapsed` and no tooltip. The value is kept for a return to the rail. `sidebarFooter`
  follows the last item in the row and is the drawer's foot. An account belongs in
  `topbar.trailing`, as a Menu behind an AvatarButton.

  There is still one navigation landmark, the same `<nav>` named by `messages.primaryNavigation`,
  before the topbar in the document. SwiftUI and Compose take the prop and draw their own frame
  whatever it says. A frame without `navigation` is unchanged.

- 69c3d82: `AudioPlayer` is a new member in every web vocabulary: it plays one recording, such as a voice
  message in a conversation or a recorded call in a ticket. It takes `src`, the recording's URL,
  and `label`, which names the player as a group ("Voice message from Ada"). It is a play Button,
  a Slider that moves through the recording, and the elapsed and total time, over a native
  `<audio>` element without `controls`. It replaces `<audio controls>`, which the browser draws
  and no theme reaches.

  `duration` is the length in seconds, shown before the file gives its own. A file's finite length
  replaces it, and a file that gives none, as a recording `MediaRecorder` wrote, keeps it.
  `locale` writes the clock's numerals and the spoken lengths through `Intl`. `messages` holds the
  five strings the player says (`play`, `pause`, `scrubber`, `position`, `failed`), with English
  defaults. `onPlay` reports that the recording started, and `onEnded` that it played to its end.

  The Button's name says what a press does: "Play", then "Pause". The scrubber's spoken value is
  the elapsed and total length in words, "5 seconds of 18 seconds", and it moves in whole seconds.
  The time is hidden from assistive technology and is not a live region. When one player starts,
  every other AudioPlayer on the page pauses. A file that cannot be loaded replaces the scrubber
  with the words `messages.failed`, and a press on the Button asks for the file again. An empty
  `src` is that state from the first render.

  It has no volume, playback speed, download, waveform or transcript.

  The SwiftUI and Compose renderings are not written yet. `AudioPlayer` is in both platforms'
  pending lists, and both contracts are generated, with `AudioPlayerMessages` given its shape.

- bda0b87: `Banner` is a new member in every web vocabulary: the notice that belongs to the application
  frame and stays until its cause ends, such as an outage, a trial that is running out, a member of
  staff acting inside a customer's account, or a page showing a stale snapshot. It is not Alert,
  which is a callout inside one page's content, and it is not Toast, which reports an event and
  leaves.

  `Banner` takes `tone` (`neutral`, `info`, `warning` or `danger`; `neutral` is the default and
  states a fact about the session), the message as its children, `action` (one small Button or one
  Link, the way out of the condition), and `onDismiss` with `dismissLabel` for a reminder the
  reader may hide. Only `danger` has `role="alert"`. The other tones have `role="status"`, because a
  warning Banner is on screen for days and should not interrupt on every load. On a narrow frame
  the action moves under the message, and the tone icon and the dismiss button stay beside its
  first line.

  `AppShell` takes a new optional `banner` slot for it. The banner has a row of its own across the
  whole frame, above the rail and the topbar, so the rail and the content region shorten by its
  height and nothing scrolls under it. An AppShell without a banner is unchanged.

  The SwiftUI and Compose renderings of `Banner` are not written yet. `Banner` is in both
  platforms' pending lists, and both contracts are generated. The SwiftUI and Compose `AppShell`
  draw the `banner` slot: the view the app passes is a row of its own across the frame, above the
  navigation and the content, inside the top safe area. Until `Banner` has a native rendering, a
  native app composes its notice from the members that have one.

- 28aeda0: `BarChart` takes `lines`: series drawn as lines over the bars, on the bars' value axis and in
  their unit, such as a moving average of the bars' own measure that the app computes. Each line
  is LineChart's 2px stroke through the categories' centres, with a ringed point at every value,
  drawn over the bars and the annotation ink. A `null` breaks the line.

  The lines take the slots after the bars' and count toward the eight. They join the legend with a
  line key, the tooltip, the live region, the Up/Down walk after the bar series, `onSelect`, the
  table twin and the summary, all in the chart's `y.format`. `mode` stacks the bars only, and a
  line reads against the stack's total. A horizontal chart draws no lines and warns.

  A chart has one value axis. A second measure in another unit, such as a rate beside counts, is a
  second chart over the same rows (`docs/charts.md`). A constant target is still `baseline`.

  A chart without `lines` draws exactly what it drew before. The engine exports `barLinePoints`,
  the line's points over the band axis, and the `BarLine` and `BarLinePoint` types. The SwiftUI
  `PMBarChart` draws the lines with Swift Charts. Android has no chart rendering, as before.

- 9153bdd: `Code` breaks a string with no break in it. A URI or a key set in a `Code` chip used to widen
  the column that held it, and on a phone the page. The chip now wraps where it would overflow. A
  chip that fits is unchanged.
- 96a3846: `CommentThread` is a new member in every web vocabulary: the comments people leave on a record,
  such as a ticket, an artifact or a document, with their replies. `CommentThread` takes `label`,
  the list's name, and `messages`, the words it writes itself (`edited`, `replies`).
  `CommentThread.Comment` takes `author`, `avatar` (an Avatar), `time` (a RelativeTime or the
  app's text), `edited`, `meta` (Badges such as "Internal note" or "Resolved"), `actions` (the
  app's Buttons or a Menu) and `replies` (more comments). Its children are the body: Text,
  Markdown or the app's own nodes with mentions, and a row of AttachmentChips.

  The thread is an `<ol>` named by its label, and each comment is a list item holding an
  `<article>` named by its author and its time. A comment's replies are a second list inside its
  item, drawn indented under it. A comment nested deeper is drawn at the second level, so a long
  exchange never narrows the column, and its markup still nests. Nothing in the thread is a live
  region: a comment that arrives is the app's to announce. The composer is the app's: a Textarea
  with a Button, or a PromptInput, after the thread.

  It replaces comments built from Text, Badge and Buttons in a Stack, a Card or a DataTable row. It
  is not ChatThread, which is a conversation with a model that scrolls inside itself and follows
  the newest turn.

  The SwiftUI and Compose renderings are not written yet. `CommentThread` is in both platforms'
  pending lists, and both contracts are generated.

- b209e98: `Countdown` is a new member in every web vocabulary: the time left until a moment, ticking each
  second, for a code that expires, a session that ends, or a retry or a resend that unlocks. It
  writes `4:59`, then `1:02:05` from an hour, in tabular figures and the locale's numerals, until
  `0:00`, and calls `onEnd` once when the moment is reached, or once after mount when the moment
  has already passed. It is not RelativeTime, which writes a moment as words and never refreshes.

  `Countdown` takes `until` (an ISO-8601 instant, not a number of seconds), `label` (what it counts
  to, the timer's accessible name), `onEnd`, `announce`, `locale` and `messages`. The timer is
  `role="timer"` and says the time in words, so a screen reader does not hear every second. With
  `announce`, a polite line says the time left at one minute and at ten seconds. The member holds
  no button: the control that waits for the end is the application's, enabled from `onEnd`.

  Every Countdown on a page shares one clock with one timer, which wakes on the second of each
  countdown's time left, waits only for an end while the document is hidden, and reads the time
  again when the document is shown. The engine exports what the members use: `countdownMoment`,
  `countdownLeft`, `countdownClock`, `countdownSpoken` and `followCountdown`.

  The SwiftUI and Compose renderings of `Countdown` are not written yet. `Countdown` is in both
  platforms' pending lists, and both contracts are generated.

- e584e0a: `CursorPagination` takes `disabled`, the app's hold on the pager while it does something else to
  the list, such as a bulk action or a save. Every control is disabled and none shows busy, the
  root carries `data-disabled`, and the pager is still drawn, so the page does not move when the
  hold ends. It is not `pending`, which says the pager's own request is in flight: with both set,
  the pressed direction stays busy and keeps its focus. The append form's "Load more" is held the
  same way. The SwiftUI and Compose members take the prop too.

  A hold keeps the reader's place. A browser takes focus from a button as it is disabled: the page
  has it, and no control does. So when a hold disables the button that has focus, the pager moves
  focus to its root, the `<nav>`. The root carries `tabindex="-1"`, which makes it no tab stop, and
  draws the shared focus ring. The next Tab goes on to what follows the pager. A hold that begins
  while focus is elsewhere moves nothing. A direction that is busy is not disabled, so it keeps focus
  until its window arrives.

  When the hold ends and focus is still on the root, focus returns to the control it was taken
  from: previous, next, or the append form's action. A control that is still disabled, or is no
  longer drawn, takes no focus, and focus stays on the root. If the reader moved focus during the
  hold, nothing moves.

  A pager without `disabled` is unchanged, but for the `tabindex="-1"` on its root.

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

- a35c79a: `Diff` is a new member in every web vocabulary: a changed value or text, shown as old and new.
  It takes `before` and `after`, both strings. A side that is missing, `null` or empty did not
  exist, so only an `after` is an addition and only a `before` is a removal. Equal sides are no
  change.

  `display="inline"`, the default, is a short value inside a sentence, an Alert or a table cell.
  The old value is a `<del>`, struck through, and the new one an `<ins>`, with an arrow between
  them. A value that is only new has a `+` before it. Visually hidden words say the change, so it reads "from Draft to Active", "added Ada
  Okonkwo" or "removed Ada Okonkwo". It takes the font, size and colour of the text around it and
  wraps as that text does.

  `display="lines"` compares two texts line by line, in a region that `label` names. Each row has
  a marker (`+`, `−` or none), hidden words and the line in the mono face. Long lines wrap. Runs of
  unchanged lines away from a change collapse to one row, a Button that says how many lines it
  holds and shows them when pressed. `context` is the number of unchanged lines kept beside each
  change (3 by default; `Infinity` keeps every line). A list of ids is compared with one id on
  each line.

  `messages` holds the hidden words and the collapsed row's text, with English defaults.

  It replaces `old → new` written into a string, where a screen reader reads an arrow and colour is
  the only mark. It is not CodeBlock or JsonTree, which each show one value. It has no side-by-side
  form, no highlighting inside a line, no syntax colours and no editing.

  The SwiftUI and Compose renderings are not written yet. `Diff` is in both platforms' pending
  lists, and both contracts are generated.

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

- 54a113e: `InlineEdit` is a new member in every web vocabulary: a short value, such as a project's,
  team's or device's name, shown as text with an edit control beside it, which becomes a field
  where it stands. It takes `value`, the saved value, `label`, which names the field and the edit
  control ("Edit Project name"), and `onCommit`, called with the field's text as it was typed when
  the reader saves a changed value.

  The edit control opens the field with all of its text selected and focus in it. Enter and the
  save control save, Escape and the cancel control cancel, and either way focus returns to the
  edit control. An unchanged text reports nothing. Leaving the field neither saves nor cancels.
  `required` refuses a blank text, `maxLength` limits it, `placeholder` stands in for an empty
  value, and `size` sets the control height and the text step of both forms, which keep the same
  height.

  An uncontrolled field closes as soon as it saves. An app whose save waits for a server holds
  the field with `editing` and `onEditingChange` (and `defaultEditing` for an uncontrolled first
  state), sets `pending` while the save is in flight, which makes the field read-only and the save
  control busy, and closes the field when the save succeeds. When the save fails, the app passes
  `error`, which is drawn under the field as FormField draws an error, tied to the field and
  announced, and focus moves to the field. The three strings the member says for itself are in
  `messages` (`edit`, `save`, `cancel`), with English defaults.

  It is not a form, a rich text editor or a table's edit mode: a change that needs a second field
  or a confirmation stays in a Dialog.

  The SwiftUI and Compose renderings are not written yet. `InlineEdit` is in both platforms'
  pending lists, and both contracts are generated.

- 6ffbb00: Layout faults the `render_screen` measure found in the vocabulary's own members are fixed. Each is a recipe change, so every web renderer draws it.

  - `SettingsRow` wraps in a narrow group. A control too wide to sit beside the text (an `Input`, a `NumberInput` with a suffix, a row of buttons) moves under it and is at most the row's width. Before, the control kept its width, the label was drawn one letter to a line and the page panned sideways at phone width. A `Switch` or a `Checkbox` stays beside its label. Rows in a wide group are unchanged.
  - `DetailPage`'s header wraps on a narrow page. Actions that leave the title less than three `--pm-space-10` of width move under the title and its meta row, and a row of actions wider than the page wraps among itself. Before, the actions kept their width and the `h1` was squeezed to a few characters and drawn over them at phone width. A header with room is unchanged.
  - `Tooltip`'s bubble is at most as wide as the room beside its trigger. A bubble opened to the left or right of a trigger with too little room on both sides now narrows and wraps its text. Before, it crossed the window's edge. A bubble with room keeps its width, up to three `--pm-space-10`.
  - `SplitPane`'s states fixture draws the stacked entry in a box with a height, which the recipe's new `harness` class gives it. The member is unchanged. A stacked split divides the height its container gives it, and its spec now says that a container with no height leaves each pane its share of the taller pane's content.
  - `Carousel`'s dots sit one `--pm-hit-target` apart, centre to centre. Before, they were closer than their hit areas are wide, each area lay over the next dot, and a press on any dot but the last moved to the slide after it. The rail is wider for it: 24px a dot, where it was 8px. A rail longer than its line wraps, and the current dot widens about its own centre.
  - `Breadcrumbs` keeps its one line inside its container. A row wider than the container narrows its crumbs to an ellipsis, the crumbs between the first and the current page before those two. Before, the row kept its width and the page panned sideways: four short crumbs are wider than a phone, and collapsing counts crumbs, not width. A row with room is unchanged.

- c68a872: `Lightbox` is a new member in every web vocabulary: a picture opened large over the page, fitted
  inside the window with nothing cropped, with previous and next when there are several.

  It takes `images`, each a `src` and an `alt`, and `label`, the dialog's accessible name. It opens
  from a `trigger`, as Dialog does, or from `open` and `defaultOpen`. `index`, `defaultIndex` and
  `onIndexChange` hold the picture shown. `messages` holds the close, previous and next names and
  the position line ("2 of 5"), with English defaults.

  It is Dialog's machinery with a panel of its own: Dialog's scrim, focus trap, focus return,
  Escape, scroll lock and presence motion. The panel fills the window and draws no card, so a tall
  or wide picture is drawn whole, where a picture inside a Dialog is held to the card's width and
  scrolls in its body. Each picture is an Image, with Image's loading and failed states. The
  controls sit on backings, so they keep their contrast over any picture.

  ArrowLeft and ArrowRight move one picture, by the page's direction. Previous and next are
  disabled at the ends, and focus moves to the other one when the one that has it is disabled.
  The position line is a polite status. A press beside the picture closes the lightbox. There is
  no zoom, no swipe and no caption: the reader zooms with the browser, and a picture's words are
  its `alt`.

  The SwiftUI and Compose renderings are not written yet. `Lightbox` is in both platforms' pending
  lists, and both contracts are generated.

- 7e3d878: `List` is a new member in every web vocabulary: a column of items of one kind, such as
  notifications, search results or the records beside a detail pane. `List` takes `label`, the
  list's name. `List.Item` takes `title`, `description`, `meta` (a short trailing fact the app has
  formatted), `leading` (an Avatar, an Icon or an Image) and `trailing` (a Badge, a Button, a Menu
  or a Switch).

  An item is read, or it navigates, or it is picked. With `href` the title is a real `<a href>`
  and `onNavigate` is the routing seam Link takes. With `onSelect` and no `href` the title is a
  `<button>`. In both, the title's target covers the row, so an item is one tab stop with one name,
  and a trailing control stays reachable above it. A trailing mark that is not a control, such
  as a Badge, leaves its press to the row. A trailing box that holds a control takes every press
  inside it, so a press on a Button that is loading or disabled never follows the row. `current` marks the item whose page or detail is open,
  with `aria-current` and the selected surface, on which its text keeps its colours. It has no effect on an item that is only read,
  which has no link or button to carry `aria-current`.

  It replaces rows built from a `Stack`, an `Inline` and `Text`, where the fields were often joined
  into one string. It is not Table: a table compares the same fields down its columns, and a List
  is the form those rows take where there is no width for columns. A grouped list is several Lists,
  each under its own `Heading`.

  The SwiftUI and Compose renderings are not written yet. `List` is in both platforms' pending
  lists, and both contracts are generated.

- b097e69: `LogView` is a new member in every web vocabulary: lines of output that arrive over time, such
  as a build's output, an agent's console or an audit stream, with the view held at the newest
  line while the reader is there. It takes `label`, the log's name, and `lines`, oldest first,
  where a `LogLine` is `{ id, text, level?, time?, source? }`. `level` is `'info'`, `'warning'` or
  `'error'`. `time` is text the application has formatted, as Timeline's is. `source` names what
  wrote the line, such as a service or a build step.

  It follows as ChatThread does, by the engine's `followEnd`: while the reader is at the end, a new
  line keeps the end in view, and when they scroll up it stays where they put it and shows a
  "Jump to latest" control. `streaming` draws a caret after the last line and sets `aria-busy`.
  `wrap` is on by default, so a long line wraps; `wrap={false}` keeps each line on one row and
  scrolls the log sideways. The words it says for itself are in `messages` (`jumpToLatest`,
  `info`, `warning`, `error`), with English defaults.

  A level is drawn as an icon in a marker cell and read as a hidden word, so colour is never the
  only mark. The log is a `log` region that announces nothing on its own (`aria-live="off"`),
  because a fast stream would flood a screen reader: the application announces what a stream
  came to. It is a tab stop while it overflows, and it fills the box its container gives it.

  The application owns the window: it passes the lines it wants shown and trims the old ones.
  LogView draws every line it is passed, up to 5,000 without a visible stall. It does not
  virtualise, parse ANSI colour codes, search or filter.

  It replaces output pasted into a `CodeBlock`, which does not follow and marks no line, and log
  lines drawn by hand. The SwiftUI and Compose renderings are not written yet. `LogView` is in
  both platforms' pending lists, and both contracts are generated.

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

- 1dad4be: `Meter` is a new member in every web vocabulary: a measured value in a known range, such as
  storage used of a quota, money spent of a budget or seats taken of a plan. It has
  `role="meter"`, named by `label`, with `min` (0) and `max` (100).

  `warning` and `danger` are thresholds in the range's units. From each one up, the fill takes
  that band's colour, so a screen passes the rule as numbers and does not compare at each site:
  `<Progress tone={ratio > 0.85 ? 'danger' : 'accent'} />` becomes
  `<Meter value={used} max={limit} danger={limit * 0.85} />`. A value outside the range is drawn
  at the end it passed, and keeps the band of the value it was given.

  `valueText` is the value in the application's words ("42 GB of 50 GB"). It is shown under the
  bar and is the meter's `aria-valuetext`. In a band, a `warning` or `error` glyph sits before
  it, named by `messages` ("High", "Critical" in English), so the band is never colour alone.

  The bar is Progress's. Use Progress for a task moving towards done, and Meter for a value that
  can go down as well as up. Meter draws no ring, and there is no gauge: no consumer draws one
  yet.

  The SwiftUI and Compose renderings are not written yet. `Meter` is in both platforms' pending
  lists, and both contracts are generated.

- 846f5bf: `MonthInput` is a new member in every web vocabulary: a month and a year with no day, such as a
  card's expiry or a billing month, entered in two segments with no popup. It is DatePicker's
  segmented entry with the month and the year segments only, in the locale's order (`7/2026` in
  `en-US`, `2026/7` in `ja-JP`).

  Its value is a `YYYY-MM` string, the form `<input type="month">` reports, with a four-digit
  year. `onChange` reports it once both segments are filled, on each digit that changes it after
  that, and `null` once a filled segment is erased. `min` and `max` are `YYYY-MM` too: a month
  outside them marks the field invalid and stays in it. `name` submits the `YYYY-MM` text. It
  takes `locale`, `size`, `disabled`, `readOnly`, `invalid` and `id` as TimeInput does, and
  `messages` holds the one word it says that `Intl` cannot, what an empty segment says (`Empty`).
  A filled month says its number and its name as its value (`7 – July`).

  It replaces two number Inputs for a month and a year, which have two names, no order and no wrap
  at the twelfth month. It is not DatePicker at another granularity: DatePicker's value is a day.
  It has no month grid, no year-only form and no range.

  The SwiftUI and Compose renderings are not written yet. `MonthInput` is in both platforms'
  pending lists, and both contracts are generated.

- 617eb16: `Pagination` takes `disabled`, the app's hold on the pager while it does something else to the
  list, such as a bulk action or a save. It is `CursorPagination`'s `disabled`, so a `DataTable`
  held during that work holds whichever pager its `pagination` slot has. Every control is disabled,
  the current page too, the root carries `data-disabled`, and no page is asked for. The current
  page keeps `aria-current`, and the pager is still drawn, so the page does not move when the hold
  ends. The SwiftUI and Compose members take the prop too.

  A hold keeps the reader's place. A browser takes focus from a button as it is disabled: the page
  has it, and no control does. So when a hold disables the button that has focus, the pager moves
  focus to its root, the `<nav>`. The root carries `tabindex="-1"`, which makes it no tab stop, and
  draws the shared focus ring. The next Tab goes on to what follows the pager. A hold that begins
  while focus is elsewhere moves nothing.

  When the hold ends and focus is still on the root, focus returns to the control it was taken
  from: previous, next, or the page of that number. So when an app holds the pager while each
  page loads, a keyboard reader does not have to move back to the button after every page. A
  control that is no longer drawn, or is still disabled, takes no focus, and focus stays on the
  root. If the reader moved focus during the hold, nothing moves.

  In Vue, Svelte, Solid and Angular a page's button is the same element when it becomes the
  current page, as it is in React. A page the reader presses keeps focus there. Before, those four
  drew the current page as a new button, and the pressed one, which had focus, left the document.

  A pager without `disabled` is otherwise unchanged, but for the `tabindex="-1"` on its root.

- b9e5208: `PhoneInput` is a new member in every web vocabulary: a phone number, entered as a country and
  a national number and reported as one E.164 string (`+442079460958`). It takes `value`,
  `defaultValue` and `onChange`, `defaultCountry` (ISO 3166-1 alpha-2), `countries` to restrict
  and order the list, `locale` for the country names, and Input's `size`, `disabled`,
  `readOnly`, `invalid`, `name` and `id`. FormField names, describes and marks it, as it does
  TimeInput. The words it writes itself are in `messages` (`country`, `showCountries`,
  `countriesShown`, `noCountry`), with English defaults.

  `onChange` reports commits, never drafts, as NumberInput does: the reader leaving the number or
  pressing Enter in it, choosing a country, or pasting a number written with its calling code. It
  reports the empty string while the national number has no digits. The national field keeps
  digits within the E.164 limit of fifteen, and one leading trunk zero is dropped in a region
  that dials one, so "020 7946 0958" in the United Kingdom is `+442079460958`. A pasted
  `+44 20 7946 0958` sets the country and the number. A calling code that several regions share
  keeps the field's country when it has the code, else takes the first of `countries` with it,
  else the code's main region. `name` serializes the E.164 value, and the number carries
  `autocomplete="tel-national"`.

  The country is a Combobox of every region's calling code and name, in `locale`, from
  `Intl.DisplayNames`; no flag is drawn. PhoneInput checks the form of a number only: whether it
  exists, and its length in its country, are the application's to check.

  `@polymorph/engine` exports the model every framework's PhoneInput calls: `phoneCallingCode`,
  `phoneCountries`, `phoneCountryOptions`, `phoneDefaultCountry`, `phoneDraft`, `phoneNational`,
  `phoneValue`, `splitPhone`, `readPhone`, `commitPhone`, `isPhoneValue` and
  `PHONE_MAX_DIGITS`. An application can call `splitPhone` and `phoneValue` to read and build an
  E.164 string the way the member does.

  The SwiftUI and Compose renderings are not written yet. `PhoneInput` is in both platforms'
  pending lists, and both contracts are generated.

- ee6e63c: `Plan` is a new member in every web vocabulary: the steps of one agent run, each with its
  status, read at a glance while the run goes on. It takes `label`, the list's name, and `steps`,
  where a `PlanStep` is `{ id, title, description?, status }` and the status is `pending`,
  `running`, `done`, `error` or `skipped`. The app passes the whole list again on every change.

  Each step draws a glyph for its status, ToolCall's glyph where the two share a status, beside
  its title and an optional description. A pending or skipped step is drawn in quieter text
  roles. A long title wraps, and the list never widens its container. An empty list renders
  nothing.

  The status is never the glyph alone. Each step reads as its title and its status words, which
  come from `messages.status` with English defaults. The first running step is the current step
  (`aria-current="step"`) and every running step is `aria-busy`. One polite status line names
  the step at the front of the run: the first running step, else the first failed one, else the
  last one done or skipped. It changes once for each step the run reaches, and a description the
  app updates while a step runs is not announced.

  It is not Stepper, which is the reader's own flow, not Timeline, whose events are over, and
  not ToolCall, which is one invocation. It has no nested steps, nothing to press and nothing to
  open.

  The SwiftUI and Compose renderings are not written yet. `Plan` is in both platforms' pending
  lists, and both contracts are generated.

- cb335db: `Progress` takes `shape="ring"`, which draws the same value as a ring at Spinner's sizes
  (`size`: `sm`, `md` or `lg`, the icon box). It is for the place a Spinner sits, such as a file
  row, a chip or a line of text, once the task knows how far it has got. The ring is named and
  valued as the bar is, renders no text, starts at the top and fills clockwise in either reading
  direction. Its arc is the solid accent, or the danger solid. A ring with no value is a Spinner,
  so `value` stays required.

  A Progress that passes no `shape` renders as before, with one change: in a right-to-left
  document the bar now fills from the right, as SwiftUI's and Compose's already did.

  The ring is drawn in SwiftUI and Compose too.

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

- 2f47e9e: `RecordButton` is a new member in every web vocabulary: a Button preset that starts and stops a
  recording the application makes, such as voice input in `PromptInput`'s `trailing` slot. It
  takes `label`, the Button's name while not recording ("Record a voice message"), and
  `stopLabel`, its name while recording ("Stop recording").

  The application owns the microphone. It calls `getUserMedia` and `MediaRecorder` itself and
  passes `recording`, `elapsed` (the seconds recorded) and `level` (the input level from 0 to 1).
  A press calls `onStart` while not recording and `onStop` while recording, and changes nothing
  until the application passes `recording`. `locale` writes the time's numerals, `disabled` and
  `size` (`sm` or `md`) are Button's.

  At rest it is a ghost Button with the new `record` glyph, a microphone. While recording it is an
  outline Button with the `stop` glyph, and before it a meter: a red dot with a halo sized by the
  level, and the time as m:ss. The Button's name changes with the state and it carries no
  `aria-pressed`. The time is text a reader can reach and is not a live region. Under reduced
  motion the halo does not grow, and the level is its opacity.

  The SwiftUI and Compose renderings are not written yet. `RecordButton` is in both platforms'
  pending lists, and both contracts are generated.

- f0d907c: `SectionNav` is a new member in every web vocabulary: the row of links between the sibling pages
  of one section, with the page the reader is on marked. It takes `label` (the landmark's name),
  `items` (`{ label, href }`), `current` (the `href` of the current item) and `onNavigate`, the
  routing seam Link and Breadcrumbs take. Each item is a real `<a href>`; the current one carries
  `aria-current="page"` and the selection treatment the AppShell rail gives its current item. The
  row wraps on a narrow screen.

  `current` is compared with each `href` as the page it names: a trailing slash, a query and a
  hash on either side do not stop the match, and neither does an origin on `current`, so a router's
  location or `location.href` can be passed as it is. An item written with an origin matches only a
  `current` with the same one. An item whose `href` is exactly `current` comes first, and at most
  one item is current.

  It replaces a `<nav>` of `Link`s in an `Inline`, where each app drew the current item its own
  way and most left out `aria-current`. It is not Tabs: a tab shows a panel of the same page and
  has no address.

  The SwiftUI and Compose renderings are not written yet. `SectionNav` is in both platforms'
  pending lists, and both contracts are generated.

- 3b0b47f: A selected table row can be read in a system with no hue. `plain`, and any system on the
  `neutral` or `zinc` palette, draws `selection.bg` as its ink, the colour of primary text. Table
  filled a selected row with it and left the cells their own colours, so the row's text, its links
  and the box of its checkbox could not be seen. DataTable's bulk bar had the same fill under its
  buttons.

  The selection family has two more roles, `selection.surface` and `selection.surfaceHover`
  (`--pm-selection-surface`, `--pm-selection-surface-hover`). They are the fill of a selected part
  that holds content of its own, and the contrast law holds `text.primary`, `text.secondary`,
  `text.muted` and `accent.text` on them, as on a background. With a hue they are the colours
  `selection.bg` and `selection.bgHover` already have, so nothing drawn changes. With none they are
  a neutral wash past the deepest background of the mode, two steps in light and one in dark, the
  same at rest and under the pointer. A law holds the wash a lightness step (ΔL ≥ 0.025) from every
  background, so a selected row can be told from a hovered one. The wash goes no deeper than the
  temperament's text can be read on, which leaves a `soft` and `tinted` system (`flint`,
  `glassmorphic`) one step from its hover fill on the `neutral` and `zinc` palettes in light mode.
  `selection.bg` stays the fill of a part that holds one label in `selection.text`: a
  calendar day, a nav item, a command.

  - Table's selected row, DataTable's bulk bar, List's current item and a chart's brushed range
    fill with the selected surface. The bulk bar's count takes `accent.text`. The SwiftUI and
    Compose Table, DataTable and LineChart do the same, and their cells no longer switch to
    `selection.text`.
  - Selected text (`::selection`) takes `selection.text` on `selection.bg`. Before, it kept its own
    colour, which is the fill's colour in a system with no hue. In a system with a hue, selected
    text is now drawn in the selection's text colour.
  - Because the new fills bear text, the engine moves `text.secondary` where it would fall under
    its floor on them. On the `neutral` and `zinc` palettes in light mode it is darker by two or
    three hundredths of lightness in `flint`, `glassmorphic`, `harbor`, `journal`, `pastel`, `pop`,
    `press` and `terminal`. In `journal` it is darker by one hundredth on every other palette in
    light mode. In dark mode `text.secondary` and `text.muted` are lighter by one or two hundredths
    on `neutral` and `zinc` in `flint`, `glassmorphic` and `journal`. `plain`, `desktop`, `dew` and
    `pebble` keep every text colour on every palette.
  - A native theme written by `pnpm emit:native` or `polymorph emit` has two more colours. Emit it
    again with this release: `PMColors` takes `selectionSurface` and `selectionSurfaceHover` on
    SwiftUI, Compose and Dart.

  A recipe that fills with `--pm-selection-bg` must set `--pm-selection-text` in the same rule. A
  law reads every recipe for it.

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

- f870095: `Text` takes `lines`, the most lines a paragraph draws: `1` for a name, an address or an id in a
  row, or more for a description. The last line ends with an ellipsis, and a word longer than the
  line breaks, so a long id is cut at the last line and never widens what holds it. Only the drawing
  is cut: a screen reader, a search in the page and a copy get the whole text. The spec's rule is
  that a Text with `lines` holds text whose whole a sighted reader can reach another way, such as the
  page the row opens; the member opens no tooltip. An app that wrote ellipsis CSS, or cut a string
  with `slice(0, n) + '…'`, passes `lines` instead. SwiftUI draws it as the text's line limit;
  Compose's Text cannot set a limit on the text an app passes, so an app there sets `maxLines` on
  its own `Text`.

  A Text without `lines` is unchanged.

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

- 303bb18: A toast follows the finger that drags it. Before, a dragged card stayed where it was until it was
  let go: the recipe moved it with `translate`, and the card is a motion surface, on which the
  engine animates `translate` for the enter and leaves its last value inline, where it outranks the
  recipe's rule. The recipe now marks the dragged card's offset important. A card let go past the
  threshold fades from where the finger left it, and one let go short of it returns to rest. This
  applies to every web renderer.
- fc7f5cd: A running `ToolCall`'s `loading` glyph turns on the spin loop. The fade that every status
  glyph plays when it appears was declared on the same element and replaced the loop, so the
  glyph faded in once and stood still. The fade now applies to every status but `running`.
- b2a20ff: Tooltip's bubble sits `--pm-space-2` from its trigger in every web renderer, as its spec says.
  In React it touched the trigger: the recipe set the offset as `translate`, which the motion
  engine writes inline on the bubble. In Vue, Svelte, Solid and Angular the gap was the
  positioner's default of eight pixels at every density. The recipe now sets the offset as a
  margin on the bubble's edge that faces the trigger, inside the box the positioner places, and
  the generated members pass the positioner a gutter of zero.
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

- fadf225: `TreeSelect` is a new member in every web vocabulary: a field that picks one node of a hierarchy,
  such as the unit a unit moves under, the folder a file goes into or the category an item belongs
  to. It is Select's trigger with the Tree member in its popup. It replaces a flat Select whose
  option labels carry each node's depth or path.

  It takes Tree's data unchanged: `items`, `expanded`, `defaultExpanded`, `onExpandedChange`,
  `loading`, `hasMore` and `onLoadMore`, and a required `label` that names the tree in the popup, as
  Tree's does. The value is one node's id: `value`, `defaultValue` and `onChange(id | null)`.
  `emptyOption` draws a first top-level item, such as "Top level", that reports `null`, as Select's
  empty choice does. `valueLabel` is what the trigger shows while the chosen node's level is not
  loaded. `placeholder`, `size`, `invalid`, `disabled`, `name`, `id`, `defaultOpen`, `presentation`
  and the ARIA props are Select's, and `messages` is Tree's.

  Opening the popup opens the branches above the chosen node and puts focus on it. Enter, Space or
  a press on a node's row chooses it, closes the popup and returns focus to the trigger. ArrowRight
  and the chevron open a branch without choosing it. Below `30rem` the popup is the shared bottom
  sheet. It has no search: an application with a searchable flat list uses Combobox.

  The SwiftUI and Compose renderings are not written yet. `TreeSelect` is in both platforms'
  pending lists, and both contracts are generated.

- 40e1bf4: `Tree` is a new member in every web vocabulary: a hierarchy of items of one kind, such as
  organization units, folders or categories, which a reader opens level by level and picks one
  item from. It takes `label`, the tree's name, and `items`, where a `TreeItem` is
  `{ id, label, description?, children?, hasChildren?, loading?, hasMore?, disabled? }`.

  The open branches are `expanded`, `defaultExpanded` and `onExpandedChange`, with DataTable's
  types: the tree holds the set unless `expanded` is passed. The selection is `value`,
  `defaultValue` and `onChange`, and `value={null}` selects nothing. A press on a chevron opens
  or closes a branch and selects nothing. A press on the rest of a row selects it and opens
  nothing. Selection does not follow focus.

  The application loads a level. A branch with `hasChildren` and no `children` opens onto
  nothing: `onExpandedChange` reports it, and the application sets `loading` on the item and
  then passes its `children`. `hasMore` on an item, or on the tree for the top level, draws a
  last row that asks for more, and `onLoadMore` is called with the branch's id, or with `null`
  for the top level. `loading` on the tree says the top level is loading. The two strings the
  tree says for itself are in `messages` (`loading`, `loadMore`), with English defaults.

  It is `role="tree"` with one tab stop. ArrowDown and ArrowUp move through the rows that are
  drawn, ArrowRight opens a branch and then moves into it, ArrowLeft closes one or moves to the
  branch above, Home and End go to the first and last row, and Enter and Space select. ArrowLeft
  and ArrowRight swap where the page reads right to left. A disabled item takes no focus and no
  press, and a disabled branch is drawn closed. When a level arrives, focus stays where it was.
  When the reader asked for more of a level, focus moves to the first new row.

  It replaces a hierarchy drawn one level at a time from Buttons, with a control to go back,
  which had no tree roles and no arrow keys. It is not JsonTree, which shows one JSON value and
  selects nothing. It has no multiple selection, no drag and drop, no rename in place, no
  actions on a row and no type-ahead, and it draws every row it is given.

  The SwiftUI and Compose renderings are not written yet. `Tree` is in both platforms' pending
  lists, and both contracts are generated.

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

- d9059ea: `Badge` takes `count`, `max` and `dot`. `count` draws a number in the text's place, as `99+` past
  `max` (99 by default), and draws nothing at zero. `dot` draws a round mark with no text, for
  "something is new", and keeps `children` as the words a screen reader hears; a dot with no
  `children` is hidden from assistive technology. `children` is now optional, because a count has no
  text of its own.

  `Button` takes `count: { value, label }`, for the unread items behind a bell. Above zero, a count
  Badge sits on the corner of an icon-only button, or after the label of any other, and `count.label`
  is the button's accessible name, in the app's words ("Notifications, 3 unread"). At zero neither
  shows. An app that capped a Badge at "99+" by hand beside an icon-only Button, and repeated the
  count in the button's `label`, passes `count` instead. The SwiftUI and Compose members draw both.

  A Badge or a Button without the new props is unchanged.

## 1.0.10

### Patch Changes

- cb0d0a3: Members follow a right-to-left document. With `dir="rtl"` on `<html>` or `<body>`, every member built on Radix or Zag now takes that direction: its root says `dir="rtl"`, and the arrow keys, a Slider's track, a submenu's side and a Tabs strip turn with the page. Before, those members wrote `dir="ltr"` on their root and ran left to right inside a right-to-left page. A member already on the page follows a change to the attribute. There is no new prop, and a left-to-right page renders as it did.

  Each foundation exports `useDirection`, which returns the document's direction and keeps it current, and `@polymorph/engine` exports `readDirection` and `watchDirection` beneath it.

  The page-transition indicator's right-to-left rule now reads `dir` instead of `:dir()`, which the published build's minifier had rewritten as a list of languages.

## 1.0.9

## 1.0.8

### Patch Changes

- 2bccb19: `AvatarButton` is a new member: a Button preset whose face is an Avatar. Use it wherever a
  person's or a workspace's mark is pressed to do something, most often as the `trigger` of an
  account `Menu` or `Popover`. It takes Avatar's `name` and `src`, a required `label` that names
  the action ("Account menu", not the person's name), and Button's `size`, `disabled`, `loading`,
  `pressed`, `current` and `onClick`. It keeps Button's ghost/neutral states, focus ring and
  minimum target, with a round box around the face, and an overlay's `aria-haspopup` and
  `aria-expanded` land on it as they do on a Button.

  It replaces the workaround of stacking an invisible `Button` over an `Avatar` inside a `Bespoke`
  zone. Replace that zone with `<AvatarButton name={…} src={…} label="Account menu" />` and delete
  the zone's declared exception. `Button` still takes no children, and `Avatar` is still not
  interactive.

  It ships in every renderer: the React, Vue, Svelte, Solid and Angular vocabularies from this
  release of each package and of `@polymorph/recipes`, and SwiftUI (`PMAvatarButton`) and Compose
  (`PMAvatarButton`) at this release's tag.

- 2bccb19: `Image` is a new member: a read-only picture, such as a photograph, a brand mark, artwork or a
  preview of a file. It replaces a bare `<img>` in application code, and the application CSS that
  sized it.

  ```tsx
  <Image src={logo} alt="Relay" width={90} height={32} loading="eager" />
  <Image src={artwork} alt="" crossOrigin="anonymous" referrerPolicy="no-referrer" />
  <Image src={preview} alt={description} width={widthPx} height={heightPx} />
  ```

  - `alt` is required. A non-empty `alt` names the picture, and an empty one declares it decorative
    and hides it from assistive technology.
  - `width` and `height` are the picture's size in pixels, as numbers. They hold its box before it
    loads, and the picture is never wider than its container, so `max-width: 100%` and
    `height: auto` go. `aspectRatio` holds a frame of a ratio instead, for a source whose size is
    unknown, and `fit` (`contain`, the default, or `cover`) says how the picture sits in a frame of
    another ratio. No prop takes a CSS length.
  - While the picture loads, the box shows the placeholder Skeleton draws. When it cannot load, the
    box shows a fallback of the member's own in place of the browser's broken-image glyph, and a
    meaningful picture keeps its `alt` as the fallback's name.
  - `loading` is `lazy` by default; pass `eager` for a picture in the first view. `crossOrigin` and
    `referrerPolicy` reach the element unchanged.

  It is not `Avatar`, which is a round identity mark with initials, not `ImageEditor`, which crops,
  and not `Icon`, which draws an icon role. It has no caption, zoom or gallery.

  In a module that imports the member, `Image` is the member, and the DOM's constructor of the same
  name is `window.Image`.

  Every web framework's vocabulary ships it, drawn by the new recipe
  `@polymorph/recipes/structure/image.module.css`. The SwiftUI member (`PMImage`) loads through
  `AsyncImage`, and the Compose member through the app's `LocalPMImageLoader`, as Avatar does; both
  ship at the release tag. On both, `loading`, `crossOrigin` and `referrerPolicy` are not honoured,
  and the placeholder is still. On Android a URL that fails stays in the loading state, because a
  Compose painter reports no failure.

- 820c836: Every package now carries the release's version, and the release tag is `v` and that version.
  Until this release each package kept its own number, so one release installed the engine at one
  version, the foundations at another and the tag named a third. From this release on, pin every
  `@polymorph/*` package you install at the same version, and check the native packages out at the
  tag of that version.

  This package's version jumps to the release's number. The jump carries no change of its own: the
  versions it skips were never published.

- 7c0e29b: Keep the start-edge rule of vertical Tabs scoped to the trigger list instead of stretching it to match taller panel content.
- 0038e59: The React `Tabs` now draws the active indicator under its tab, on the strip's baseline rule, as the spec says and as the Vue, Svelte, Solid and Angular members do. It drew it along the top edge of the tab. The fix is in the recipe, so a vendored `Tabs` takes it with `polymorph update`. The Tabs overflow law now checks the indicator's edge in every web renderer.
- e1c80b3: A horizontal `Tabs` list wider than its container now scrolls inside it instead of running past it. There is no new prop, and a list that fits looks as it did.

  - An edge with more tabs beyond it fades out, and an edge with nothing beyond it does not. A browser without scroll-driven animations shows a thin scrollbar instead.
  - The current tab is scrolled inside the list when the list is laid out, when its box changes size and when the value changes. Only the list scrolls, never the page. The move for a new value is smooth unless the motion temperament is `none` or the reader asked for reduced motion.
  - A tab that takes keyboard focus is scrolled into view, clear of the fade, and its focus ring is not clipped.
  - The indicator stays under its tab while the list is scrolled. In React it now also follows a `value` the caller changes without a press.

  Remove any workaround that sets `overflow` on the tablist, such as a `Bespoke` zone around the member. The baseline rule is now drawn by the root, not by the list's border, so a stylesheet that restyled that border no longer reaches it.

  `@polymorph/engine` exports `revealInline`, which every framework's `Tabs` calls, and each foundation re-exports it. A vendored `Tabs` gets the scrolling, the fade and the focus room from the recipe alone, and the scroll to the current tab after `polymorph update`.

## 1.0.3

### Patch Changes

- 22f607b: The base type size is a system decision. `overrides.type.base` sets the md step, the paragraph
  size, between 12 and 20px on the half-pixel grid; `overrides.type.sm` and `overrides.type.xs`
  set the two working steps under it (controls, table cells, menus and labels read `sm`; captions
  and badges read `xs`), so a product whose sizes are 12, 13 and 13 says so in three numbers. The
  steps above the base still derive from `type.ratio`, and the merged ladder stays in order with
  `xs` never under 10px.

  A base under 16px is lawful because the focus-zoom floor is now a token of its own. iOS Safari
  zooms the viewport when a focused field's font-size is under 16px, so below `30rem` every
  text-entry recipe (Input, Textarea, TagInput, Combobox, MultiSelect, NumberInput, OTPInput,
  Command and PromptInput) reads `--pm-text-entry-size` and `--pm-text-entry-line-height` instead
  of a type step. The engine derives the size as the md step or 16px, whichever is larger. No
  application needs a viewport `maximum-scale` or a CSS `zoom` to keep a small field from
  zooming. The recipes read the new tokens, so this release of `@polymorph/recipes` needs this release of the engine or later; a vendored member's recipe picks them up through `polymorph update`.

## 1.0.2

### Patch Changes

- 1b900d8: Alert takes a second action, Card takes a title, and ConfirmDialog takes a typed confirmation. Every new prop is optional, so existing screens render as before.

  **Alert's `secondaryAction`** is a second `ghost` `sm` Button after `action`, for a review the reader answers in place: `action={<Button variant="soft" tone="accent" size="sm" label="Apply" />}` with `secondaryAction={<Button variant="ghost" tone="neutral" size="sm" label="Discard" />}`. The two sit in one row that wraps, and Tab reaches both before the dismiss button. Replace a hand-built "apply or discard" block beside an Alert with the two props. Two actions are the most an Alert takes; content that needs more is a Card.

  **Card's `title` and `headingLevel`** draw the card's heading before its content, in the section-heading recipe Dashboard.Panel uses, as an `<h2>` by default or an `<h3>` or `<h4>`. A titled Card with `as="section"` or `as="article"` is named by its title. Replace a `Dashboard.Panel` used outside a Dashboard with `<Card title="…">`, and remove any heading you put inside the card to name it.

  **ConfirmDialog's `confirmWith`** is the phrase a person types before the confirm enables, such as the name of the project being deleted. The dialog draws the field with its label (`confirmWithLabel`, default `Type {phrase} to confirm`) and its error (`confirmWithError`, default `The text does not match`). It compares the text with the spaces around it removed and letter case ignored, starts focus in the field, and empties the field each time it opens. Localized apps pass both strings. Replace a typed-phrase confirmation built inline with `confirmWith`. ConfirmDialog still has no body slot: content beyond the phrase belongs in a Dialog.

  **`@polymorph/recipes`**: Alert's `action` class is a wrapping row with a gap, which holds one action or two, and Card's recipe has a `title` class. `Dashboard.Panel` draws its title as Card's `title`, so `archetypes/dashboard.module.css` no longer has a `panelTitle` class; a vendored Dashboard takes the new `Dashboard.tsx` with the recipe.

  **In Vue, Svelte, Solid and Angular**, `secondaryAction` takes content as `action` does, and the other props are the same props.

  **On iOS and Android**, `PMAlertProps.secondaryAction`, `PMCardProps.title` and `headingLevel` (`PMCardHeadingLevel`), and `PMConfirmDialogProps.confirmWith`, `confirmWithLabel` and `confirmWithError` are new, with their defaults in `PMStrings` (`confirmWithLabel(phrase:)` and `confirmWithError`). On iOS a ConfirmDialog with `confirmWith` is a content-high sheet that holds the field, because the confirmation action sheet holds none. On iOS a text field inside a FormField keeps focus when its error appears or goes while the person types.

- 1b900d8: CursorPagination has a "Load more" form, and RelativeTime writes the moment itself as well as the distance from now.

  **`CursorPagination mode="append"` is "Load more".** It draws one `outline` Button, "Load more", that calls `onNext`; the app adds the window it fetches below the ones on screen. While `pending` the Button is busy and ignores presses. When `hasNext` turns false after a press, the list has run out: the Button leaves and an end line says "No more to load" through a status region, so a screen reader hears it. The form remembers that it asked for a window and does not read `hasPrevious`, so pass your query library's flags as they are. A list with no next window that the reader has not paged renders nothing, as one window does in the default form. `position` is what is on screen in your words ("50 shown"). In a DataTable, set the pager's `pending` while the next rows load, not the table's `loading`, which replaces the rows with skeletons. A hand-built "Load more" can be replaced with `<CursorPagination mode="append" hasPrevious={false} hasNext={hasNextPage} pending={isFetchingNextPage} onNext={fetchNextPage} />`; a list started again under a new query takes a new pager (`key={query}`).

  In React the props are a union on `mode`: the default form still requires `onPrevious`, so every pager written before stays valid, and the append form takes none, because it has no previous direction. In Vue, Svelte, Solid and Angular `onPrevious` is an optional event, and the default form warns in development when `hasPrevious` has no `onPrevious`.

  `CursorPaginationMessages` takes two optional words, `more` and `end`; an app that localizes the pager passes them, and the append form warns in development when `messages` leaves them out. Every web framework's CursorPagination takes `mode`, and so do `PMCursorPagination` on iOS and Android.

  The Svelte foundation's `Held` takes `presses`, and the Angular foundation exports `pressOnce`: a states fixture entry presses a control once it is in the document, as the append form's "the list ran out" entry presses "Load more". An app has no use for either.

  `@polymorph/recipes`' `structure/cursor-pagination.module.css` lays `.pagination` out as a column (`display: inline-flex; flex-direction: column`), so the append form's end line takes a line of its own under the row; the default form's one row looks as it did. It adds `.end`, the end line, in the position's type and colour. A vendored CursorPagination takes both with the recipe.

  **`RelativeTime mode="absolute"` and `mode="both"`.** `absolute` writes the moment with `Intl.DateTimeFormat` in the member's `locale`: the medium date and the short time ("Aug 4, 2026, 2:05 PM"), or with `format="long"` the long date. An instant is written in the time zone of whatever renders the member: the reader's in a browser, the server's under server rendering or in a React server component. An app that renders on a server and must show the reader's zone renders the absolute forms in the browser, from a client component once it has mounted. A calendar date (`2026-08-04`) is the date alone, the same day everywhere. `both` writes the moment and the distance joined by `messages.both`, by default the moment, then the distance in parentheses ("Aug 4, 2026, 2:05 PM (2h ago)"); a localized app passes `messages={{ both: (moment, distance) => … }}` from its catalog, so its locale orders and punctuates the two. The default stays `relative`. Replace a hand-formatted timestamp in JSX with the member, which also writes the moment in `dateTime`.

  **`relativeTimePhrase` takes `mode` and `messages`.** `relativeTimePhrase(value, { locale, numeric, format, mode, messages })` from `@polymorph/engine`, which every foundation re-exports, returns the text RelativeTime renders for those props, or `null` for a value that is not a moment. Use it where a member takes app-formatted text, such as Timeline's `time`, so the words match RelativeTime's ([design/components/relative-time.md](../design/components/relative-time.md)).

  **On iOS and Android**, `PMRelativeTimeProps` gains `messages`, the same `both`. **On Android**, `PMRelativeTimeWords` gains `absolute(moment, long, locale)`, which an app implements to write the moment with the platform's formatter in the reader's zone. Without it the member writes Material 3's medium date and an instant's 24-hour time in UTC, said as UTC, because the member module reaches no time zone. The words are `PMStrings.relativeUtc`, a default only Android's `PMStrings` declares, so iOS's string catalog does not carry it; an app translates it through `LocalPMStrings`.

- 1b900d8: A palette can state its brand's exact accent and focus colours, a system can choose how a focused field and an unfilled Button look, and a palette can name the palette a reader who asks for more contrast gets. Each was a stylesheet an application wrote by hand; each is now a field in the system or palette document, held by the laws that hold a derived value.

  **Pins.** A palette document takes `pins`: exact colours per mode for `accent.bg`, `accent.bgHover`, `accent.bgActive`, `accent.contrast`, `border.focus` and `border.focusSolid`. Each is an opaque `#rrggbb`; `border.focus` may also be `rgb(r g b / a)`. The stylesheet carries a pin as stated, an unpinned `accent.contrast` is chosen against a pinned fill, and the contrast law never moves a pin. Admission refuses a pin that fails its floor, with the measured value and the pin named: a label under Lc 60 on a pinned fill, or a pinned focus colour that does not stand out. Move an application's `--pm-accent-*` and `--pm-border-focus*` declarations into the palette's `pins` and delete them.

  **A focus floor.** `border.focus` (composited) and `border.focusSolid` must now separate from every text-bearing background by ΔL 0.08 (`FOCUS_MIN_DELTA_L`), in every pairing. Every house pairing already does. A guest palette whose derived focus colours fall short is repaired like any other role; a pinned one is refused.

  **Two system choices.** `overrides.focus.field: "border"` draws a focused field's focus inside its edge, at the system's focus width, in `border.focusSolid`, over the field's seat shadow, instead of the ring around it; an invalid field keeps the ring. `overrides.hover.unfilled: "none"` gives `outline` and `ghost` Buttons no wash under the pointer; the press and a toggle's on state keep theirs. Both are emitted as flags (`--pm-focus-field`, `--pm-hover-unfilled`) that `@polymorph/recipes`' focus convention and Button recipe read, so every web framework's members follow them with no member change. Delete application CSS that replaced field focus rings or removed outline and ghost hover backgrounds, and set the choice in the system file. The SwiftUI and Compose members do not read either choice, because no native theme has a field for them.

  **More contrast.** A palette document takes `moreContrast`, the name of another palette. Admitted with it (`admitTheme({ system, palette, moreContrast })`, or by listing both palettes in `polymorphTheme`), the pairing's stylesheet carries the partner's colours under `@media (prefers-contrast: more), (forced-colors: active)`, so the switch follows the reader's setting before first paint with no script. `polymorphTheme` fails the build when a palette names a partner that is not in `palettes`, and `admitTheme` refuses a palette that names a partner it is not given, with a `schema` fault. `polymorph theme validate|emit` reads the partner from a third path or from the file named for it beside the palette; a vendored install installs the partner with the palette, and the registry's palette entry names it; the MCP's `save_theme` reads it from the `palettes` directory it saves into, so save the partner first. An app that emits its own catalogue passes `moreContrastOf(system, palette, palettes)` to `emitThemeCSS`. A second system and a hand-mapped palette for high contrast can be replaced by one partner palette. The partner reaches the web only: the token document a native app reads names no partner, and no SwiftUI or Compose member reads the platform's contrast setting. An iOS app that wants it loads a second token document, admitted with the partner palette, and installs it while `colorSchemeContrast` is `.increased` (`docs/native.md`).

  **The base type size stays 16px.** A system document's `overrides.type.base` is refused with its reason: the 16px base is the text-entry floor that stops iOS zooming the page on focus. A steeper `type.ratio` gives smaller `sm` and `xs` steps.

  **Admission reports a hairline in ΔL.** A failing border, underline or focus pairing now reads `reached ΔL 0.031, floor is 0.04` rather than an Lc measured against a floor of 0.

## 1.0.1

### Patch Changes

- 700e130: A new package, `@polymorph/recipes`, published as `@metamorph-labs/polymorph-recipes`, holds every member's recipe (its token-only `*.module.css`) and the base layer, with no framework code. Every web framework's members import the same files. It exports `./base.css` and `./<tier>/<file>.module.css` (`@polymorph/recipes/controls/button.module.css`) as source, with no build: the bundler that imports a recipe compiles it. Each vocabulary depends on it, so an app installs it only to import a recipe itself. `@polymorph/react-ui`'s changeset says what moved.
