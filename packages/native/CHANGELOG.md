# @polymorph/native

## 1.0.31

### Patch Changes

- 305f2d5: Markdown is parsed in time that grows with the length of the source. Before, one line of about 3 KB
  could hold up `parseMarkdown`, and every `Markdown` that uses it, for several seconds: a heading
  with a long run of spaces, a tilde fence that a backtick ends, or a table's delimiter row with long
  runs of spaces. The Compose parser had the same expressions. Long texts of brackets or emphasis
  that never close are faster too. Reported by F1Security Team HLML (@HLMLSAMDO).

  Nesting has a limit. Quotes and lists, and emphasis and links, nest at most 32 levels, and markers
  past that are text. Before, a few thousand levels made `parseMarkdown` throw. A table ends where the
  empty cells added to its short rows would pass 10,000, and the lines from there are text. Any other
  source gives the same tree as before.

  On iOS, a list inside lists is drawn in time that grows with its depth. Before, each level multiplied
  it, and fourteen levels held the app for seconds. A wide table with short rows no longer draws a
  cell for every column of every row. A table cell that follows an empty one is drawn in its own
  column; before, it moved to the empty one's.
  - @polymorph/registry@1.0.31
  - @polymorph/theme@1.0.31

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
  - @polymorph/registry@1.0.30
  - @polymorph/theme@1.0.30

## 1.0.29

### Patch Changes

- @polymorph/registry@1.0.29
- @polymorph/theme@1.0.29

## 1.0.28

### Patch Changes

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

- Updated dependencies [5a5b4cd]
  - @polymorph/registry@1.0.28
  - @polymorph/theme@1.0.28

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
  - @polymorph/registry@1.0.27
  - @polymorph/theme@1.0.27

## 1.0.26

### Patch Changes

- @polymorph/registry@1.0.26
- @polymorph/theme@1.0.26

## 1.0.25

### Patch Changes

- 2c4d9c4: Android: `PMAudioPlayer` reads `position`, in seconds: a change to a second other than the one the player shows seeks the app's engine there, fraction and all, held within the recording, once the engine has reported the file's length. The move is reported through `onPositionChange` and neither plays nor pauses.
- c058e25: Android: a `PMBoard` card dropped where it does not stay, such as a move a controlled board's application refuses, springs from the finger back to its place. Before, it stayed at the finger for about a second and then jumped.
- 2c4d9c4: Android: `PMGrid` reads `minColumns`, a floor under its column ladder: below `44rem` the Grid draws at least that many columns, never more than `columns`, at every font scale. Without it the Grid draws as before.
- 2c4d9c4: Android: `PMHero` draws `media` under its actions, `space.s7` below them, and, in a Hero that opens at the start and is offered at least `48rem`, beside its text on equal halves. TalkBack reads the picture after the actions. A Hero without `media` draws as before.
- a184591: Android: `PMListItem` draws `leadingActions` and `trailingActions`. A swipe toward the row's end shows a tray of the first three enabled leading actions at its start, and a swipe toward its start the trailing ones at its end, mirrored right to left; a press on a tray's button runs its action and closes the row, and no swipe of any length runs one. A swipe toward an edge with no enabled action is not the row's, so a pager or a row that scrolls sideways still moves under it. A press elsewhere in the List, or a scroll that moves the row, closes it. TalkBack offers every enabled action as one of the row's custom actions. A long press, a secondary click and the keyboard's context menu key open a menu that lists every action, a disabled one disabled, and TalkBack names the long press with `actionsLabel`, "More actions for" the title by default. A row that is only read and has actions takes keyboard focus. A `PMListItem` without actions draws as before. Android draws no `more` control.
- 2c4d9c4: Android: `PMNumberInput` reads `locale`, a BCP 47 tag. The field writes its number with the platform's number format for the tag, as the charts do, and reads typed text with the tag's decimal mark, grouping mark and minus sign, so `de-DE` writes 184000 dollars as "184.000 $" and reads that text back as 184000. Without `locale` the field writes and reads as before.
- 2c4d9c4: Android: `PMPricingTable` marks the plan with `current`: its Badge says `currentLabel`, "Current plan" by default, in the success tone in place of its own badge, and its action is a disabled Button with the same words in the plan's look. The other plans keep their actions.
- 2c4d9c4: Android: `PMSearchInput` reads `autoFocus`: the field takes focus when it is first composed, as `PMInput`'s does.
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

- 3054884: iOS: VoiceOver offers a `PMBoard` card's moves and a `PMSortableList` row's moves in the order their context menus list them: Move up, Move down, then Move to each column in the board's order. UIKit lists a SwiftUI view's accessibility actions last first, so VoiceOver used to offer the last move first.
- ff455ea: iOS: `PMAudioPlayer` reads `position`, a second the app asks the recording to move to, as a transcript's line does. The first value moves the recording once its file is read, and a change moves it again, held between the start and the end; the second the clock already shows is no change. A move never starts or pauses playback, and `onPositionChange` reports where it landed.
- 76a3310: iOS: a `PMBoard` given less height than its columns scrolls up and down inside that box, as a `List` does, so its first column's header stays at the top of the box. Before, the board was drawn over the box's top and bottom edges, and its first header could not be reached. In a page's scroll view the board is still as tall as its columns.
- b290b8a: iOS: a `PMBoard` column no longer keeps its receiving outline after a card from another board is dropped on its cards and refused.
- f57dac2: iOS: `PMGrid` reads `minColumns`, a floor under its column ladder: a phone's Grid draws at least that many columns, and the middle band the larger of half the ceiling and the floor. A floor above `columns` is `columns`. Without it the Grid draws as before.
- 1188be5: iOS: `PMHero` draws `media`, an Image or a VideoPlayer. The picture is under the actions on a phone and in a centred Hero, and beside the text, in equal halves, in a Hero that opens at the start and is offered at least 48rem. VoiceOver reaches it after the actions. A Hero without `media` draws as before.
- 137bbcd: iOS: a `PMImage` with a box (`aspectRatio`, or `width` and `height`) publishes its box as its accessibility frame. A picture that covers its box used to publish the uncut picture's frame, which reached past the box, and past the screen when the box was as wide as the screen, so VoiceOver drew its focus there.
- 845ad1a: iOS: `PMList.Item` draws `leadingActions` and `trailingActions` as the platform's swipe actions. A swipe toward the row's end shows the first three enabled leading actions, and a swipe toward its start the trailing ones; no full swipe runs an action. A long press opens a context menu that lists every action, a disabled one disabled, and VoiceOver offers the swipe actions as the row's actions. A swiped action is filled with `danger.solid` when its tone is `danger`, otherwise with `bg.inverse` in light mode and `neutral.subtle` in dark mode. In the context menu a `danger` action takes the destructive role. The swipe gives it no role, because a destructive role in a swipe takes the row off the screen while the data still holds it. A `PMList` with an action draws its rows in a SwiftUI `List` that does not scroll and takes the room its rows take, so it stays in the screen's own scroll. From iOS 18 each item is drawn once; on iOS 17 each is also laid out, hidden, in the column that gives the `List` its size. A `PMList` without actions draws as before. iOS draws no `more` control and does not read `actionsLabel`.
- 6d06cf0: iOS: `PMNumberInput` reads `locale`, a BCP 47 tag. With it the field writes and reads its number in that locale in place of the environment's, so a figure keeps one form whatever the device is set to. Without it the field follows the environment's locale as before.
- ba4a0c7: iOS: the rows a member draws in a SwiftUI `List` keep their own insets, separators and backgrounds. This covers a `PMList` with actions, a scrolling `PMListbox` and `PMSortableList`, and a scrolling `PMBoard`'s columns. Each row reported its height with a modifier that hid those settings from UIKit's list, which then drew its own insets and separators. The rows were drawn taller than they reported, and the `List`, as tall as the reports, cut off its last rows. A row now reports its height from a clear background, which keeps the settings.
- 1188be5: iOS: `PMPricingTable` reads a plan's `current` and the table's `currentLabel`. The current plan's badge says `currentLabel`, "Current plan" by default, in the success tone in place of its own badge, and its action is a disabled Button with the same words in the plan's own look, whatever `action` holds. `PMStrings.currentPlan` is the default's catalog entry.
- 6d06cf0: iOS: `PMSearchInput` reads `autoFocus`. With it the field takes focus as it appears, as `PMInput`'s does; without it nothing changes.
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
- 0b51c63: SwiftUI's and Compose's Markdown take `images` (`PMMarkdownImages`: `.allowed`, the default,
  `.refused`, or `.hosts([...])`), and a picture it does not draw is its alt text and is never
  requested. Markdown's links and pictures, a cited source's link and a stored document's links
  follow the engine's rule for an address from content on both platforms: Markdown allows `tel:` and
  refuses a bare name and `//host`, a link target that holds a control character is refused, and a
  Citation or SourceList source with a refused address opens nothing. SourceList shows the link's
  own host where a source's `domain` disagrees with it.
- 09fb814: `PMIconView` on iOS and Android mirrors the same roles as the web's Icon in a right-to-left
  layout, by `PMIconRole.mirrors`, which `pnpm native:contracts` generates from
  `design/icons.json`. On iOS every role in the list now mirrors, where before only a symbol the
  system turns by itself did (`arrow.uturn.backward`), so `chevron.left`, `chevron.right`,
  `arrow.left` and `arrow.right` pointed the same way in both directions. The symbol is drawn left
  to right first, so none is turned twice. Tree and Lightbox no longer flip their arrows themselves,
  and JsonTree's closed chevron now points to the end of a right-to-left line. On Android a Material glyph Compose mirrors by itself is turned back where
  its role does not mirror (`comment`, `diff`, `help`, `ledger`, `sort`, `volume`, `muted`), and
  `quote` is now mirrored. `PMIconRole` on Android gains a `mirrors` constructor value.
- Updated dependencies [f902a71]
- Updated dependencies [62186f8]
- Updated dependencies [0b51c63]
- Updated dependencies [a14f47f]
- Updated dependencies [7b2edff]
- Updated dependencies [76d7e00]
- Updated dependencies [2a81c1a]
- Updated dependencies [ea9e1de]
- Updated dependencies [2e1f556]
  - @polymorph/registry@1.0.25
  - @polymorph/theme@1.0.25

## 1.0.24

### Patch Changes

- 843a2c8: iOS and Android apps draw their own drawing for an icon role without editing Polymorph: in SwiftUI
  `.pmBrandIcons([...], filled: [...])` at the root, in Compose
  `ProvidePMBrandIcons(mapOf(...), filled = ...)`. Members keep taking `PMIconRole`, and a role the
  set does not name draws its house glyph. Rating draws a brand's star only when the filled drawing
  is given too. A brand's own named icons are web only. Two sets with the same drawings are equal
  (`PMBrandIcons` is `Equatable` in Swift and has value equality in Kotlin), so a root drawn again
  with the same drawings redraws nothing under it.
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
- Updated dependencies [843a2c8]
  - @polymorph/theme@1.0.24
  - @polymorph/registry@1.0.24

## 1.0.23

### Patch Changes

- @polymorph/registry@1.0.23
- @polymorph/theme@1.0.23

## 1.0.22

### Patch Changes

- 7d3a13a: SwiftUI `PMCard` given `href` without `label` stops at a failed `precondition` when it is first
  drawn, as Compose's `PMCard` throws, instead of naming its link by the address, which VoiceOver
  read out and which can carry a token.
- 917d62a: On Compose, `PMImageLoader.decoding` keeps each member's picture in that member's own state, so
  a first screen's pictures are drawn once they decode, and a picture the decode cannot read is
  drawn in Image's failed state instead of loading for ever. A member that asks for that picture
  later asks the decode again.
- 1743faa: Compose members: a List item's long meta moves under its title instead of squeezing it; a chart's table toggle shares the legend's line; a page's gutter and the room under its header take their narrow steps on a phone; DataTable's list form insets its text by `space.4`; ChatThread's empty slot scrolls; and ConversationPage folds its header for the thread in a window of compact height.
- fe16dd3: Compose members: a TagInput or MultiSelect inside a SettingsRow no longer crashes, because a
  field whose chips flow answers an unbounded measure; EmptyState's two actions wrap and centre;
  Table's list form names each value by its column, keeps figures at the line's end and skips an
  empty cell; Stepper's number keeps its size inside its disc at a large font scale; FormField's
  `labelEnd` moves under the label when the two do not fit on one line; Button's and
  ProviderButton's label wraps from a font scale of 1.5, as Material's Button does
  (`PMGeometry.largeFontScale`); a chart's top y label is drawn inside its frame; AppShell's rail
  draws a wide brand whole on a line of its own; DataTable's phone sort bar is one line that
  scrolls sideways; an ErrorSummary link moves focus into the FormField drawn with its `fieldId`.

  **Card with `href` and no `label` now throws `IllegalArgumentException` when it is drawn**, as
  the web's types refuse it. Pass `label`, the link's accessible name, with every `href`.

- 1dd7c9f: On Compose, a horizontal BarChart names every bar whose row has a line for its name: names
  stacked down the side keep no gap between them, as the engine's do. The frame also follows the
  rows, as on the web: the size's height at least, and past it a row per category, with
  `rows` in the member's identity.
- 45bc595: On Compose, MasterDetailPage's detail gives a LogView in it the detail's height on a phone, so the
  log scrolls itself and opens at its newest line. An app no longer needs a box of its own around
  the log.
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

- c15f4df: SegmentedControl's and ModeSwitch's chosen chip is `bg.raised`, which is the surface colour in
  light mode and a step lighter in dark, so the chosen segment stands off its track in dark mode.
  On Compose the segments now lay out as the web's do: offered less width, a segment's side padding
  gives way, a long label's column keeps its width and the short ones share the rest, and where
  the labels still do not fit, the track pans sideways with the chosen segment in view. No label is
  cut, and no segment is narrower than the 48dp touch target.
- ce4368a: More fixes to the SwiftUI members that the native demo apps found. An optional slot of a
  generated view-builder initialiser written `if let x { … }` is absent while `x` is, so a
  MasterDetailPage on a phone draws its list, not a way back over an empty detail. A Stat's spark
  gives way where the value would not fit beside it at `text.lg`, as on the web. EmptyState's two
  actions wrap. A List item's meta goes under its title where the row cannot hold both, and a list
  wider than MasterDetailPage's column no longer pushes the title off the screen. A Toast is drawn
  over a sheet a member presents (Drawer, Dialog, ConfirmDialog, Lightbox). A LogView in
  MasterDetailPage's detail takes the detail's height, so it opens at its newest line and follows.
  A read-only PasswordInput, NumberInput and Input, and NumberInput's field, publish an element the
  height of their box. Inline gives each child its own width while the row holds them all, so a
  Dashboard header in landscape no longer cuts its actions.
- 1487af9: A third round of fixes to the SwiftUI members from the native demo apps. A content-high sheet
  (Tour's step, a sheet Dialog, ConfirmDialog's typed confirmation, a bottom Drawer, and a Menu or
  Popover on a phone) opens at its content's height, up to its cap, instead of at the cap. An Image
  with `width` and `height` keeps that size where nothing offers a width, as a List item's leading
  mark. PricingTable's lines are static text, so Xcode's accessibility audit no longer holds them to
  a control's hit region. On the tab bar's root page, AppShell draws a band of `bg.app` behind the
  status bar, so scrolled content no longer runs under the clock. An ErrorSummary link moves focus
  into the FormField drawn with its `fieldId` wherever the field is drawn, not only in a FormPage.
  FormField's `labelEnd` moves under the label where the label's longest word would not fit beside
  it, and wraps there to the field's width. An Input keeps the height of its line where a stack
  offers it less, so its box holds the text UIKit draws at the largest text sizes. Table's list names each value by its column, keeps figures at their side and gives an empty
  cell no line, and a cell with no content keeps its column in the table and the list.
- ca1f528: A fourth round of fixes to the SwiftUI members from the native demo apps. The generated view
  builder initialisers read an optional `children` as they read every other optional slot: a builder
  that draws nothing (an `if` that is false, or a `ForEach` over no data) hands the member `nil`, so
  `PMChatThread(label:empty:) { ForEach(turns) { … } }` draws its `empty` slot while there are no
  turns. AppShell's dock is a region named as the shell's part, so the shell is the first element it
  exposes at every text size. Markdown says a citation mark as Citation's name, "{index}. {title}",
  and offers each link of a paragraph with a mark as an action. Where the keyboard leaves a
  ConversationPage's thread too little room, the page scrolls its header away and the thread fills
  the room above the composer. A Dashboard's stat cards in one row are one height. DataTable's list
  puts its sort buttons on one line that scrolls sideways. A horizontal BarChart sets its names before
  the plot, and a value axis leaves out labels that would collide, along the bottom and, at large text
  sizes, up the side. A ConfirmDialog asked for while another presentation is closing, as from a
  command of a Menu held by AppShell's topbar, is presented once that presentation has gone.
- 436b7f6: Fixes to the SwiftUI members that the native demo apps found. AppShell's `dock` stays above a
  page pushed over the root. SegmentedControl gives up its padding, then shrinks its words a
  little, before it cuts a label. An icon beside a label, a Checkbox's box and SplitButton's menu
  half grow with Dynamic Type, and SplitButton's seam keeps to the drawn button. At the
  accessibility text sizes a page title, a Stat's label, a Stepper's step names and an Avatar's
  initials stop growing before a word breaks, and a Dashboard's stat row is one column on a phone.
  A linked Card is one element with its content. Return in a Combobox's search, a TagInput or an
  InlineEdit no longer submits the FormPage around it. FormPage's actions row puts its actions
  under the leading action when the two do not fit side by side. A SettingsRow whose control is a
  Text reads its label, then the Text. In a DataTable row whose cells stay apart, the button that
  opens the row is named by the row. The month grid of Calendar, DatePicker and DateRangePicker
  jumps by month and year: its header opens a month wheel and a year wheel, as the system's date
  picker does.
- Updated dependencies [539a6e9]
- Updated dependencies [0166d29]
  - @polymorph/theme@1.0.22
  - @polymorph/registry@1.0.22

## 1.0.21

### Patch Changes

- 997f59f: `Avatar` takes an optional `status`, `online`, `away`, `busy` or `offline`, and draws it as a mark
  on the circle's edge: a disc, a half disc, a disc crossed by a bar or an open ring, so the status
  reads by shape as well as colour. The mark scales with `size` and has a ring in the surface colour,
  so it stays legible on a picture. Its words ("Online", "Away", "Busy", "Offline") come from the
  new `messages` prop and join the avatar's name; beside a visible name they are read aloud instead
  of being hidden with the avatar. An Avatar without `status` renders as before. The SwiftUI and
  Compose members draw the same mark and say the same words.
- f5cd751: Fourteen of the new members render in SwiftUI and Compose: `Toolbar`, `ToggleGroup`, `Listbox`,
  `SortableList`, `VirtualList`, `NotificationCenter`, `EmojiPicker`, `Reactions`, `SignaturePad`,
  `Testimonial`, `EventCalendar`, `FeatureGrid`, `VideoPlayer` and `PricingTable`. Each is the
  platform's own control where the platform has one: SortableList is a `List` with the system
  reorder control on iOS, VirtualList is a lazy list, NotificationCenter opens a sheet on a phone,
  and VideoPlayer is AVKit's player on iOS. On Android VideoPlayer draws the player an app provides
  through `LocalPMVideoEngine`, as AudioPlayer draws the app's audio engine, so the member module
  takes no media dependency. EventCalendar on a phone lists a week's days one under another and
  marks a month's days that hold events. On a tablet its month and week draw each event for reading
  and a day's button opens the day view, where every event takes its press at the hit target's
  size. The emoji table reaches both platforms as a generated file, written from the engine's. `SiteHeader`, `SiteFooter` and `TransferList` have no phone
  rendering, and the platform maps name the member to use in their place.
  - @polymorph/registry@1.0.21
  - @polymorph/theme@1.0.21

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

- 96275c8: The Compose AppShell keeps the app's content clear of the system bars and a display cutout, in an
  app drawn edge to edge (the default from API 35). The topbar's surface reaches under the status bar
  and its slots start below it; the rail keeps clear of the bars at its edges; the content region
  keeps clear of the navigation bar, or, with the bar on a phone, Material's bar does. A page inside
  the frame pads for the on-screen keyboard only: AppShell consumes the insets it padded, and the
  bar's height, so a page's keyboard padding is what the keyboard covers above the frame's foot.

  What changes for an existing app: an app that padded for the system bars around AppShell with
  `windowInsetsPadding` or `statusBarsPadding` keeps one padding, because those consume the insets
  before AppShell reads them; an app that padded with a fixed `padding` now pads twice and drops its
  own.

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

- 4d58028: ProviderButton's spec and the iOS README say that the Sign in with Apple capability is the app's:
  iOS gives an app no public way to read its own entitlements while it runs, so the `apple` button
  is live whenever `pmAppleSignIn` is set, and a press in an app without the capability shows no
  sheet. Nothing in the member changes.
- a9904b4: SwiftUI: `ProviderButton` takes `provider: .apple`, which AuthenticationServices' own
  `SignInWithAppleButton` draws, because no Polymorph package may contain Apple's mark. The app puts
  `pmAppleSignIn(title:onRequest:onCompletion:)` around the screen to choose Apple's title, fill
  Apple's request and take its answer, and adds the Sign in with Apple capability to its target. No
  other platform takes the value: the platform map's new `adds` and `lacks` say which platform draws
  a value of a prop and why the others do not, and a screen spec, `pnpm emit` and the run-time check
  refuse `provider: "apple"` on the web and on Android with that reason. On the web, Apple's own Sign
  in with Apple JS button goes in a `Bespoke` zone.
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

- 4c04950: SwiftUI: `PMAvatar`, and `PMAvatarButton` through it, asks the app's `pmImageLoader` for its
  picture first, as `PMImage` does, so a picture from the app's asset catalog or cache is drawn at
  once. A `src` the loader does not hold is still fetched as a URL. Compose's Avatar already drew
  through `LocalPMImageLoader`.
- 80cecda: An axis along x whose ticks the scale chooses (a time or linear x, a horizontal BarChart's values)
  draws its labels at an even stride, the first and the last kept, where two neighbours would come
  nearer than the label gap, so two dates at a phone's width no longer read as one. Every tick and
  gridline stays. Compose charts leave out the same labels, and so do SwiftUI's time and linear x
  axes.
- ec3370c: SwiftUI and Compose: a `Button` fills the column of a `Stack` whose `align` is `stretch`, the
  default, as it already does on the web, where the Stack's flex column stretches it. A Button in a
  default Stack was as wide as its label on iOS and Android, so the same screen drew a full-width
  button on the web and a narrow one on a phone, and a Button beside a ProviderButton could not
  match its width. In an `Inline`, a Stack with another `align`, or inside another member, a Button
  keeps its label's width, and an icon-only Button stays square. A screen that put Buttons in a
  default Stack on a phone now draws them full width; a Stack with `align="start"` keeps them
  narrow.
- 1263050: A `Button` that draws its own label keeps it as its accessible name inside a `SettingsRow`. The row
  named its control by the row's label, so a "Sign out" Button beside a row that names the person
  was announced as the person's name, and a person who speaks the words they see could not name it
  (WCAG 2.5.3). On the web the ids a caller passes in `aria-labelledby` now describe a labelled
  Button (`aria-describedby`) and still name an icon-only one; on Android the row's label names an
  icon-only Button only. A labelled Button in a SettingsRow is now announced by its own words, with
  the row's label as its description on the web.
- 562b1b2: The Compose Card lays several children one under another, as the web's block flow does and the
  SwiftUI Card does. Before, its body was a `Box`, so two children given to one Card were drawn on
  top of each other. A Card with one child draws as before; a Stack still gives several children a
  gap.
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

- e01eb5e: Carousel's `previousLabel` and `nextLabel` are optional. Without them the travel Buttons are named
  "Previous slide" and "Next slide", the same words on every platform: on iOS and Android they are
  `PMStrings.carouselPrevious` and `carouselNext`, which an app translates as it does every
  default. A Carousel that passes its own names is unchanged.
- be42291: A chart annotation's label is drawn only in clear space, never over a mark. A rule's or a band's
  label takes the first place inside the plot that is clear of the bars, lines, fills, markers and
  points and of every label placed before it: above its rule at the plot's end, below it, then the
  same at the plot's start; on a horizontal BarChart, beside the rule at the plot's top and then at
  its bottom. A point's label takes the first of above the point, below it, and the plot's top over
  it. A label is no longer dropped because another overlaps it; it moves to its next clear place.
  Where a label has no clear place it is not drawn, its rule, band or point still is, and the tooltip
  and the live region read it after the series, as a thinned axis label is read: a line's or a
  band's at every reading (`Target 40`, `Usual 30–35`), a point's at the reading nearest it. A
  LineChart's end labels, dropped where one would cover an annotation's label, are drawn more often,
  because that label now keeps clear of the line. `AnnotationInk` has `unlabelled`, the keys of the
  annotations whose label is not drawn; `AnnotationLabel.anchor` may be `'start'`;
  `annotationLayers` takes what the member draws (`DataInk`) as an optional fifth argument; and the
  BarChart, LineChart, AreaChart and ScatterChart readouts carry the notes. The Compose charts place
  every label the same way and read one with no clear place in the readout and the spoken reading.
  The SwiftUI charts place a line's and a band's label the same way on a vertical value axis and read
  one with no clear place after the series; a horizontal BarChart's rule labels stay at the rule's
  top, ending on it or starting past it, and a point's label stays above its point, where Swift
  Charts places it.
- 7fd622c: Compose: `PMChatThread` draws the app's `empty` state when `children` composes no turn, as when
  it is absent. A thread handed an empty list of turns drew a blank box; the web member already
  counted its turns. SwiftUI still draws `empty` only for a `nil` `children`.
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

- 18b7907: The theme sheet tells the browser each mode's `color-scheme`, so what the browser draws follows
  the mode: a scrollbar, a date field's picker, a text field's autofill and the canvas under the
  page. Before, a page in dark mode had the browser's light scrollbar. An inverse region declares
  the other mode's scheme.

  An empty `MultiSelect` or `TagInput` starts its text at `Input`'s inset, and a `MultiSelect`'s
  chevron sits where `Select`'s and `Combobox`'s do. Before, both were at a chip's distance from the
  edge, so the placeholder and the chevron did not line up with the field beside them. Chips keep
  their place. On iOS and Android the placeholder and the entry start at Input's inset
  too.

- bc1e5f5: Compose: in a collapsed rail, `PMAppShellNavItem` draws its glyph alone, centred at its own size, in
  a fill `space.2` in from the rail's edges, and takes touches over the rail's whole width. Its label
  is its content description, so TalkBack names the item as it does in the open rail, and its `end`
  is read after the name and not drawn, as the web's collapsed item hides its label and `end` from
  sight and keeps them for a screen reader. The collapsed rail keeps `space.2` at its sides, as the
  web's does. Before, the label had no width in a collapsed rail and Android published no name for
  the item, and the glyph was squeezed to a third of its size.

  What changes for an existing app: content the app passes in a collapsed rail's `sidebar` or
  `sidebarFooter` other than NavItems has 40dp of width where it had 24dp.

- e664ef2: Compose: a touch on a chart's plot that the page then scrolls leaves the chart as it was. A chart
  read the position under a finger from the moment it went down, so a person who scrolled a page
  by dragging across a chart left a readout pinned over it. Once a scrolling parent takes the
  touch, the reading returns to what it was before the touch, and lifting the finger selects
  nothing, as a pressed control lets go when the page scrolls under it. A tap, a drag along the
  plot that no parent takes, the long press of a brush and the keys read as before.
- 7c7bd6f: Compose: the chart tier draws on Android. BarChart, LineChart, AreaChart, DonutChart, Sparkline,
  Histogram, ScatterChart, FunnelChart, Heatmap, RadarChart and Treemap were absent from the Android
  platform map, which named a `Table` as their substitute; each is now `native`, drawn with
  Compose's own layout and canvas, and an Android screen spec that names one is no longer a fault.

  The numbers are the web's: the chart engine's arithmetic and the d3 arithmetic under it (scales and
  their ticks, time intervals, stacks, bins, curves, arcs, the squarified tiling) are ported to
  Kotlin once, and held to the engine by vectors the engine writes
  (`node packages/native/bin/chart-vectors.js`). A chart's words go through the platform's own
  number and date formats in the chart's `locale`, and its English through
  `PMSpecDefault.chartMessages`, which a localized app replaces by passing `messages`; an app
  formats a figure beside a chart as the chart does with `PMValueFormat.string(value, locale)`. A
  currency's `currencyDisplay` is honoured, except that `name` writes the ISO code, because the
  class library has no plural currency names. Each chart
  has the web's frame, legend, readout and table twin; its plot is one focus stop whose keys walk
  the reading, a touch reads the position under the finger and a second tap calls `onSelect`, and
  every position is a node TalkBack reaches. LineChart and AreaChart brush with a long press and a
  drag, or Shift and the arrows, and share a reading across `syncId`.

  Nothing changes for an app that does not use a chart. An app that drew a `Table` in a chart's
  place on Android can draw the chart.

- e61b846: Compose: `PMGrid` no longer throws when a cell holds a Carousel, a lazy list or anything else
  built on a `SubcomposeLayout`. A stretched row asked each cell for its intrinsic height, which
  such a cell cannot answer. That cell is now measured at its own height, and the row's other cells
  stretch to the tallest of them, so a Grid of cards that each hold a Carousel draws. Compose's
  `PMDataTable` list form no longer throws when a parent asks for its intrinsic width: each row's
  values are measured with no width to fill.
- 0aff561: Compose: `PMSlider` and `PMSegmentedControl` no longer throw when a parent asks for their
  intrinsic width. A `FilterBar` that held a `Slider`, and a page header whose actions held a
  `SegmentedControl`, crashed the screen on a phone: the Slider's track took the unbounded width it
  was offered, and the SegmentedControl's track the unbounded height. Each now takes no more than
  it is given a bound for.
- 2c70905: OTPInput on Android adds two digits typed before the screen is drawn again to the code. The field
  compared what arrived with the code its last composition drew, so the second digit read as two
  digits at once, which is how a paste arrives, and the two replaced the digits already entered.
  It now compares with the code it last wrote.
- 4996d36: Compose: `PMStat` draws `spark` as a Sparkline at the value row's end, on the value's baseline, as
  SwiftUI does, and names it with `sparkLabel` ("Revenue, recent trend" by default). Stat is native
  on Android. An app that passed `spark` on Android now sees it drawn.
- c3cbf9f: Compose: an off `PMSwitch` draws its track's edge in `border.field` at rest and `border.strong`
  under a press, as the web's recipe and SwiftUI draw it and as Checkbox and RadioGroup draw their
  edges on Android. It drew `border.strong` at rest. Both roles are held at 3:1 on every surface, so
  the switch stays visible; the edge at rest is now the same weight as a field's.
- edd3e89: Compose: `PMPageHeader`, `PMDetailPage`'s header, `PMPhoneInput` and `PMPageRegions` no longer
  throw when a parent offers them no width to fill, as a row that asks for an intrinsic width or a
  horizontal scroll does. Each read the unbounded width as a size: the header and the regions laid
  themselves out at it, and the phone row gave the number a width no constraint can hold. Offered no
  bound, a header is as wide as its text and its actions side by side, the phone row asks for the
  country at its width and the number at its least, and the regions stack at their own widths.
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
- 0a0c094: DataTable and Table on iOS and Android. A cell the app draws itself takes the body cell's type
  step on iOS, as Table's cells do, so a RelativeTime in the list form is the size of the cells
  beside it, not a size larger. On iOS DataTable and on Android DataTable and Table, the list is drawn wherever
  the table's own width is under 600 points (dp), as in a narrow column of a tablet's window, not
  only in a compact window, so a table's columns no longer break every header inside a word in a
  narrow region. A row's name on iOS and Android leaves out a column the app draws, which is read
  as what it draws: a row with a date column drawn as "in 6 days" is no longer announced with the
  date the column sorts by.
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
- ac7db46: FilterBar with `fold`, while wide, lines up its filters' labels: each filter sits at the top of
  its line, where it was centred, so a FormField around a Slider that shows its value, taller by
  that line, no longer puts its label above the others. The SwiftUI and Compose FilterBar now lay
  out a wide bar that folds as the web does: each filter a compact field of one width
  (`space.10 × 2`), or the width it needs when it cannot be that narrow, at the top of its line. On
  Android each filter took the whole line on a tablet before, and the filters stacked.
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

- ffb1d31: A Heatmap names every row whose row is as tall as its label's text at a tight line height. It
  reserved a full line box for each name, so twelve rows in a card's plot drew every other name.
  The Compose and SwiftUI heatmaps name the same rows.
- 287f7de: Two icon roles: `signout`, which ends the person's session (lucide's `log-out`), and `location`, a
  place such as an address or a store (lucide's `map-pin`). On iOS they draw
  `rectangle.portrait.and.arrow.right` and `mappin.and.ellipse`; on Android, `logout` (mirrored in a
  right-to-left layout) and `location_on`. `signin` is not the opposite of `signout`: it is the agent
  runtime's saved sign-in. The site's page for Icon now draws every role with its name.
- 8d7fdfd: Image takes a picture the app holds itself on both platforms. On iOS, `PMImageLoader` in the
  environment (`.environment(\.pmImageLoader, …)`) is asked first for each `src` and returns a SwiftUI
  `Image`; `PMImageLoader.assets(in:)` draws the pictures of an asset catalog by name, which have no
  address for `AsyncImage`. A `src` the loader does not hold is fetched as a URL, as before. On
  Android, `PMImageLoader.decoding { src -> … }` makes a loader from a function that reads and
  decodes a picture, such as a file in the app's `assets`: it decodes off the main thread, once for
  each `src` while the loader lives. `fit` is `contain` by default on every platform, and the spec
  now says so.
- 8d7fdfd: Image takes `onClick`. With it the frame is a `<button type="button">` named by `alt`, with the
  shared focus mark on its edge and at least the hit target's size, and it carries `data-pressable`.
  A Lightbox or a Dialog that takes an Image as its `trigger` hands it the press, as it hands one
  to a Button, so `<Lightbox trigger={<Image … />}>` opens from the picture. A pressable Image with
  an empty `alt` warns in development. The SwiftUI and Compose Image take `onClick` too, and read
  the overlay's opening action as Button does, so an Image is a Lightbox's trigger there as well.
  An Image without `onClick` draws as before.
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

- 3e3cd6b: Compose: an InlineEdit inside a SettingsRow keeps its own names for its edit, save and cancel
  controls ("Edit Name", "Save", "Cancel"). The row's field context named all three by the row's
  label, so TalkBack could not tell save from cancel.
- 5ca5bad: The SwiftUI chart members show the web's numbers and take the web's keys. What changes on iOS:

  - A time axis spans the engine's nice'd domain with its ticks, on the local calendar's days,
    Sundays, months, quarters and years, as d3's time scale places them, so the first and the last
    row may sit in from the plot's ends, as on the web. Its labels, and every row's label in the
    readout, the spoken reading and the twin, take the granularity of the tick step, and a stated
    granularity sets the tick count when the axis sets none. Before, Swift Charts chose the dates and
    the plot ran from the first row to the last.
  - A value axis over values that are all the same widens as the engine's does: both ends by the
    value, or by 1 at zero, so one observation sits in the middle of the plot.
  - Band, edge, column and row labels are thinned by the engine's estimate of their width, at an
    even stride with the first and the last kept; a label at an end of a continuous axis, and a
    band label wider than the room beside its band, starts or ends at the plot's end, and the label
    crowding it gives way; the labels a line's end and an annotation draw are placed above their
    mark, or below it where the plot has no room above, and dropped where they would collide, as on
    the web. An end label is `text.secondary`.
  - A stacked BarChart's segments are parted by the 2-point surface gap, which was not drawn, and
    each stack's top is at its total; a bar's thickness is taken from the plot, not the whole chart.
  - The keys are the web's: Home and End go to the first and the last position; BarChart's first
    Down lands on the first series and its first Up on the last, and the walked series stays as Left
    and Right move; a radar's Left and Right go around its spokes; a heatmap's arrows stop at the
    row's ends; Up and Down move nothing on LineChart, AreaChart, Histogram, DonutChart, FunnelChart
    and Treemap; a key that is not the chart's (Escape with nothing read, Space and Return without
    `onSelect`) is left to the page; keyboard focus leaving the plot clears the reading. VoiceOver's
    swipes walk every position in reading order, so every mark of a heatmap, a scatter and a radar
    is reached.
  - The brush: the first Shift and arrow lands on an end, a range extends from where the reader
    moved, Return commits it once and only across two rows, Space never commits, a committed range
    stays on the plot until Escape or the next range, and a range built on other rows is no range.
    Charts that share a `syncId` move each other's readings, and a chart that appears later starts
    with none.
  - `onSelect` reports nothing where the plot draws nothing: a BarChart series walked to a gap, a
    DonutChart segment whose value is not a number, a ScatterChart mark with no x, y or size. A tap
    on a ScatterChart or a RadarChart reads only a mark within the least hit area.
  - DonutChart's share is written to one decimal place; a Treemap tile takes a plate where the
    engine's fit test finds room; a heatmap's first row for a cell wins and its scale legend shows
    only over measured cells; a flat Histogram sample's bar fills the plot; a stacked bar below zero
    keeps its data end at its value and a zero segment above another draws nothing; one signed
    series takes the polarity colours in a diverging stack too; a bubble below zero takes its signed
    root; the quarter a catalog's `quarter` is handed is a whole number; a timestamp with no offset
    reads as local time.
  - An empty chart says its summary and its sentence to VoiceOver, and a readout with no series to
    show is not drawn. Reduce Motion removes the refetch fade.

  No prop is added or changed.

- ceb850a: SwiftUI: `PMCalendarDate`, `PMDateRange` and `PMTime` convert to and from Foundation's `Date` in
  a calendar's time zone, as the web's `@internationalized/date` values do:
  `PMCalendarDate(date, calendar:)` and `date(in:)`, `PMDateRange(start:end:calendar:)`, and
  `PMTime(date, calendar:)` and `date(on:calendar:)`. An app no longer writes its own bridge to give
  a DatePicker, a DateRangePicker or a TimeInput its value.
- 757b56d: `platforms/ios/Starter` is the smallest iOS app built from the SwiftUI members, to copy and
  rename: AppShell with two destinations on the system's tab bar, a list whose rows push a page of
  their own, a settings page that changes the pairing and the mode, one page emitted from a screen
  spec, a unit test and a UI test. Its code is a package with the `PolymorphLint` plugin applied, and
  its app and UI test are an Xcode project; Polymorph is named in one line of its `Package.swift`.
  Launch arguments open a screen under a pairing (`-screen`, `-pairing`) and hold every page in one
  load state (`-state`). `pnpm gate:ios` builds it and runs both tests.
- 8d7fdfd: On iOS, Lightbox's controls and pictures sit inside the safe area, `space.4` from its edges, as
  the web's panel pads each safe-area inset. Before, the close Button was drawn under the status bar
  and the position on the home indicator, because the scrim, which reaches the screen's edges, made
  the panel grow past the safe area with it. The scrim still covers the whole screen.
- 1647dae: A LineChart drops its end labels where one would be drawn over a baseline's or an annotation's
  label, which stays: a last value just above its target no longer prints over the target's name.
  The end labels are one reading that the legend and the tooltip also carry, so the whole set drops,
  as it does when two end labels would collide. The SwiftUI and Compose LineCharts do the same.
- 88cfb4b: ListPage takes `body`, `'panel'` or `'bare'`. `'panel'` is the default and draws what the page drew
  before. `'bare'` draws no surface, border, shadow, radius or clip around the body, so a `Grid` of
  Cards sits on the page, flush with the page's content box. Cards do not nest, and the body panel is
  Card's surface, so a collection of cards belongs in a bare body. The empty state of a bare body is
  drawn on the page too. The root carries `data-body="bare"` while the body is bare, and the body
  region carries `data-list-page-part="body"`. The SwiftUI and Compose ListPage take the same prop
  (`PMListPageBody`) and draw every load state of a bare body on the page.

  The React Card warns in development when it mounts inside another Card, or inside a ListPage's
  panelled body, and names the way out: a Stack inside a Card, `body="bare"` on the ListPage.

- b326fb4: MasterDetailPage takes SplitPane's `defaultRatio` and `onCommit`, both optional and under
  SplitPane's names: the list's share of the split when it is drawn (default `0.32`, as before), and
  the share where a person lets go of the separator or a key moves it. A product stores that share
  and passes it back as `defaultRatio` to keep the split across a reload. Vue reports it as
  `@commit`, Angular as `(commit)` and an element as `poly-commit`; Svelte, Solid, SwiftUI and
  Compose take `onCommit`.
- 473ebc0: ModeSwitch takes `order`: the three modes in the order its segments are drawn, each once, such as
  `['system', 'light', 'dark']`. It reorders and never removes a mode, because a ModeSwitch without
  System is a light and dark toggle, and one without a pinned mode offers no choice. An order that
  leaves a mode out or names one twice draws the default order, with a development warning.
  Without `order` the segments are Light, Dark and System, as before. The arrow keys and an agent's
  list of choices follow the order drawn.

  Compose: `PMModeSwitch` takes `order: List<PMModePreference>?`. iOS has no ModeSwitch.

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

- e009073: A `submit` Button in an AuthPage's card fills the card's width on iOS and Android, as the web's
  archetype stretches it. Before, the SwiftUI and Compose AuthPage drew it at its label's width
  unless the app put it in a Stack.

  What changes for an existing app: a `submit` Button placed directly in a native AuthPage is as
  wide as the card. A Button of another type keeps its width.

- ae23780: SwiftUI: a `Button`'s and a `ProviderButton`'s label wraps at the accessibility text sizes, as the
  system's buttons do, and the control grows to hold it. It was held to one line and cut with an
  ellipsis, so at the largest sizes a label lost most of its words. Below those sizes it keeps to
  one line, as on the web.
- b33b7b5: SwiftUI and Compose: every pressable runs the pending commit of the field being edited before its
  own action, as `Button` does: `Link`'s button form, `SplitButton`'s two halves, `CopyButton`,
  `AvatarButton` and a `Menu` item. `DurationInput` on Android and `ColorInput` on iOS and Android
  hold their typed text as a pending commit, so a press commits typed counts and a typed hex before
  the press's own action, where the press ran with the value from before the typing.
- 3a93b17: SwiftUI members move as `design/motion/motion.md` binds them, with the theme's motion values, and
  under Reduce Motion as the binding projects.

  - `PMSegmentedControl`'s chip slides from the segment it left to the one chosen, at the surface
    duration with standard easing, as UIKit's own segmented control moves its selection. It used
    to jump. Under Reduce Motion it still jumps.
  - `PMBanner`'s dismiss button plays Alert's departure: the Banner fades, then its row closes, and
    then `onDismiss` runs. It used to call `onDismiss` at once.
  - `PMErrorSummary` enters as FormField's error row does, a fade with a short slide down, when its
    list goes from empty to drawn. It used to appear at once.

  Compose members do the same, with the theme's motion values:

  - `PMSegmentedControl`'s chip slides from the segment it left to the one chosen, at the surface
    duration with standard easing. It is drawn once, under the segments; it used to be drawn in
    the chosen segment and jump.
  - `PMBanner`'s dismiss button plays Alert's departure, and then `onDismiss` runs. It used to call
    `onDismiss` at once.
  - `PMErrorSummary` enters as FormField's error row does, a fade with a short slide down, when its
    list goes from empty to drawn. It used to appear at once.

- 706cea9: SwiftUI and Compose: `PhoneInput` takes a number written with its calling code that arrives whole
  wherever it lands in the field: a paste of `+44 7700 900123` into a field that held digits sets
  the country and replaces them, as on the web, where it ran the digits together. Compose:
  `NumberInput` reads a pasted or typed figure in either way of writing it. The last `.` or `,` is
  the decimal point when the text has both, a lone `,` is one unless exactly three digits follow it,
  and a separator written twice groups, so `1.234,50` reads as 1234.5 and `1,5` as 1.5, where they
  read as 1.2345 and 15.
- 545a7a3: SwiftUI and Compose: a press of a `Button` or a `ProviderButton` commits the field being edited
  before the press's own action runs. `PhoneInput` and `NumberInput` report a typed value when it
  commits, and they committed only when their field lost focus. A tap on iOS or Android moves no
  focus, and the phone pad and the number pads on iOS have no Return key, so a form's submit read
  the value from before the typing: "Send code" with a whole number on the screen sent nothing. The
  field now commits first, and its `onChange` runs in the same call as the press, before `onClick`,
  the overlay a trigger opens and the form a `submit` button submits. An app that ended editing
  itself before reading the fields can drop that code.

  On Android the keyboard's action key in `PhoneInput`'s number commits the number before it
  submits the form the field is in. On iOS `NumberInput` keeps its draft as text and reads it with
  the format's parse strategy when it commits, so it commits on a press as `PhoneInput` does.

- 724ec2c: The red rules for SwiftUI and Compose application code. They refuse what the web's red rules
  refuse, under the same names: a colour, a font or a length written out (`Color.red`,
  `.font(.title)`, `.padding(12)`, `Color(0xFF…)`, `FontWeight.Bold`, `16.dp`), a style put on a
  member, a platform control, overlay or gesture where a member exists (`Button`, `.onTapGesture`,
  Material's `Button`, `Modifier.clickable`), an SF Symbol or a Compose icon named outside
  `PMIcon`, an animation or a motion library, a chart library, two openers on one page, and a
  trailing icon that does not point onward. A value read from the theme is lawful, the tab bar and
  the navigation stack stay the app's, and a `PMBespoke` zone lifts the rules for what it holds.
  Nothing turns a rule off but a zone, and the inventory lists every zone, scope and patch.

  Nothing changes for an app that does not turn them on. On iOS, add the build tool plugin to the
  app's target (`plugins: [.plugin(name: "PolymorphLint", package: "polymorph")]`, or Run Build
  Tool Plug-ins in Xcode), and run `swift package polymorph-lint --inventory` for the exceptions.
  On Android, add `lintChecks("com.github.metamorph-labs.polymorph:lint:v<version>")` to the app's
  module. `docs/native.md` has the steps and `docs/rules.md` the rules.

- 47355aa: SwiftUI and Compose: `Dashboard.Panel` and Table's `Head`, `Body` and `Foot` are public parts with
  contracts, so a native screen can name them. `PMDashboard.Panel(props: PMDashboardPanelProps(…))`
  and `PMDashboardPanel(title:) { … }` draw a titled region as a Card, as on the web;
  `PMTable.Head`, `PMTableBody` and `PMTable.Foot` in SwiftUI (`Body` is the name SwiftUI's `View`
  reserves), and `PMTableHead`, `PMTableBody` and `PMTableFoot` in Compose, hold their rows and draw
  them as they are. Nothing an app already writes changes.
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
- 5bc38bb: OTPInput on iOS no longer shows its name between its first cells. The text field under the cells
  was given no prompt, so SwiftUI drew the field's name as its placeholder, and the name showed in
  the gaps between the cells while the code was empty. The field keeps the name as its accessible
  name.
- e188eef: `OTPInput` takes a code that arrives whole, however it arrives, on every platform. A paste
  already filled the cells from the first. Text the browser inserts in one step (a drop, the code a
  keyboard's suggestion or autofill writes) was cut by the input's `maxlength` before its digits
  were read, so `Code: 123-456` became nothing and a code inserted into cells that held digits lost
  its end. The input has no `maxlength` now, every write is cut at `length`, and more than one digit
  arriving at once replaces the code. On iOS a pasted or offered code was appended to the digits
  the field held (`42` and `123456` became `421234`), and a new code pasted over a full one was
  ignored; it now replaces them. On iOS and Android `onComplete` fires once, when the code becomes
  full, as on the web: a full code replaced by another is not completed again.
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
- cc7574e: `.pmTheme(theme)` in SwiftUI also sets the tint to the pairing's `accent.text`, so the system's own
  controls take the pairing's colour: a tab bar's selected item, a navigation bar's Back and buttons,
  a confirmation dialog's actions. An app that set `.tint` itself for this can drop it; an app that
  sets another tint inside keeps it, because the nearer tint wins. The mode stays the app's to pass
  (`theme.preferredColorScheme`, or the reader's choice).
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
- 414f1f0: A RadarChart's table twin heads its column of axis names "Axis", where the heading was empty and a
  screen reader had no name for the column (axe's `empty-table-header`). The words are the chart
  catalog's new `axisColumn` key: a host that spreads `DEFAULT_CHART_MESSAGES` is unaffected, and a
  host that writes its whole `ChartMessages` adds the key, because the catalog takes all keys or
  none. A Heatmap with no `y.label` heads its twin's first column with the y field's name (`weekDay`
  reads "Week day"), as a series chart heads its x column. The SwiftUI and Compose RadarCharts and
  Heatmaps do the same, and `PMChartMessages` takes `axisColumn`.
- cd81fd3: RelativeTime's `value` says, on every platform, how a timestamp and a date count: a timestamp
  counts the time from now and rounds to the nearest unit ("in 5 days" for five days and four hours),
  and a date alone counts calendar days in the reader's time zone ("in 6 days" for the date six days
  away). An app that says how many days until a day passes the date. The web, SwiftUI and Compose
  members are held to one table of values and phrases. Nothing changes in what they draw.
- 3caa094: The SwiftUI and Compose SearchPage draw Skeleton rows in the results region while `loadStatus` is
  `loading` and the page has no `children` to keep, as on a first search, as every other archetype
  draws while it loads. Before, the region drew nothing. A page loading over the last results keeps
  them, as before, which is the web's `pending`.
- a7cece5: SearchPage's `stickySearch` keeps the search block in view on iOS, as on the web: the field and
  its filters are the pinned section header of a lazy stack, which stays at the top of the page's
  scroll view while the results scroll under it, over the page's background. At rest the page is
  drawn as before. Compose still draws nothing for the prop.
- 3caa094: SearchPage takes `stickySearch`. With it, the search landmark, the field with its filters, stays
  at the top of the box that scrolls while the results scroll under it, on the page's background,
  and a result that takes focus is scrolled into view below it. The root carries
  `data-sticky-search` and the measured `--pm-page-search-block`. Without the prop the page is
  unchanged. The SwiftUI and Compose SearchPage take the prop and draw nothing for it: the field
  scrolls with the page there.
- 4f50fc5: SegmentedControl, and ModeSwitch, which draws it, at large text sizes. Compose: the track is the
  size's control height at least and grows with its labels, as Material's segmented buttons grow,
  so a label at a large font scale is no longer cut through. SwiftUI: the segments' text grows with
  Dynamic Type up to the largest size that is not an accessibility size and keeps that size above
  it, with the Large Content Viewer for a segment's whole label, as UIKit's segmented control does,
  and each segment's icon grows with its text. `PMIconView` takes `scalesWithText`, false by
  default, for an icon that sits beside a label.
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
- 49caa6f: SwiftUI: a labelled `Button` in a `SettingsRow` keeps its own words as its accessible name, with
  the row's label and description as its hint, where the row combined them into one element named
  by the row's label. A `Select` in a row is one element named by the row, as before.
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
- 580430e: SwiftUI: `PMSourceList` draws a source's open-external glyph after the title's last word, so it
  wraps with that word. It sat beside a title that took two lines.
- 48acb60: SplitPane's `end` is optional. A split with no `end` draws its start pane alone, as one whose
  `end` holds nothing does, and a renderer whose slots cannot hold nothing (Svelte's snippets,
  Solid's children) leaves it out. A stacked split with no end gives its one pane the whole box,
  with no room kept for a seam. SwiftUI and Compose draw the start pane alone, with no divider and
  no dots, when `end` is `nil` or `null`.

  In SwiftUI, `end` now comes after `label` in the arguments of `PMSplitPane` and
  `PMSplitPaneProps`, because the generated initialisers take the required arguments first: a call
  that wrote `end` before `label` writes it after.

- aaaee98: `Stepper`'s labels no longer break letter by letter inside `AppShell`. The shell's content region
  breaks a word anywhere, and every member in it inherited that, so a horizontal Stepper's steps
  shrank to one letter of their labels on a phone. A step's copy now breaks a word only where it
  would run out of the step, so the row wraps steps onto the next line as its spec says. On iOS a
  phone-width row insets each label by half the step gap, so two labels never meet.
- 43d8d29: SwiftUI: a member's content written as a trailing view builder is its content. `PMCard { … }` drew
  it edge to edge as the card's `media`, and `PMDetailPage(…) { … }` beside the page as its `aside`,
  because each member also had an initialiser without content whose view builders Swift handed the
  trailing closure to. A member with a slot besides `children` (Alert, ArtifactPane, AuthPage, Card,
  ChatThread, DetailPage, Dialog, Drawer, FilterBar, SearchPage) no longer has that initialiser; one
  with no content passes an empty builder (`PMDialog(title: …, trigger: { … }) { EmptyView() }`) or
  uses `init(props:)`.
- 4d1b622: A Switch that is off draws its thumb in `--pm-text-muted`, where it was the surface colour with a
  hairline. The thumb's position is the state's first signal, and on a dark card the old thumb, its
  border and the track's border each measured under 1.6:1 against the card (plain with neutral),
  so an off Switch read as a row with no control. `--pm-text-muted` measures at least 3.1:1 against the
  track and 3.4:1 against every surface in every shipped pairing and mode, over WCAG 1.4.11's 3:1
  for the part that shows a component's state. The same on iOS and Android. The on thumb and the disabled thumb are
  unchanged.
- 2aa2edc: Table's documentation says which name is which: `caption` is the table's accessible name, and
  `label` names the scroll region, which exists only while the columns overflow. On iOS and
  Android `label` names the table when it has no `caption`, as before.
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

- f8c3b64: `ToolCall` and `Plan` take a `stopped` status, so a reply the reader stopped leaves no call or
  step running. A stopped call or step draws the muted `stop` glyph, is not busy and says "Stopped";
  a Plan's status line names a stopped step as it names a failed one. When a run is stopped, set
  its running calls and steps to `stopped` and the steps that never started to `skipped`.
  `messages.status.stopped` is optional, so a catalog written before it still type-checks and says
  the English word for it. On iOS and Android the status enums gain `.stopped` / `Stopped`; a Swift
  `switch` over `PMToolCallStatus` or `PMPlanStatus` needs the new case.
- f2adc0d: SwiftUI: `PMTreemap`'s plot is one accessibility element, as every other chart's is. VoiceOver
  reads the chart's label, then the tile at the reading position (its group, its label, its value
  and its share) or the summary with nothing read. Its swipe up and down walk the tiles in reading
  order, and with `onSelect` its double tap selects the tile read. A tile is no longer an element of
  its own, because a small item's tile is smaller than a hit target and its area is its value. A tap
  still reads a tile, and a tap on the tile read still calls `onSelect`.
- c339eed: A chart's `ValueFormat` takes `currencyDisplay`, `Intl`'s own option: `symbol` (the default, the
  locale's symbol, "JP¥" in English), `narrowSymbol` ("¥"), `code` or `name`. SwiftUI's
  `PMValueFormat` takes it too, and SwiftUI's charts now round a half away from zero, as `Intl` does
  on the web, where Foundation's default rounded a half to even: £208.50 is £209 on both. An iOS app
  formats a figure as its charts do with `PMValueFormat.string(_:locale:)`. What changes for an
  existing consumer: an iOS chart value that ends in exactly a half of its last digit rounds up,
  as on the web. NumberInput's `format` does not take `currencyDisplay`.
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

- Updated dependencies [a9904b4]
- Updated dependencies [a1135e7]
- Updated dependencies [914864d]
- Updated dependencies [e3b1237]
- Updated dependencies [73c129a]
- Updated dependencies [97dd176]
- Updated dependencies [3abe699]
- Updated dependencies [9fb9eb1]
- Updated dependencies [c8ed0d9]
- Updated dependencies [fd0f0b6]
- Updated dependencies [d784a78]
  - @polymorph/registry@1.0.20
  - @polymorph/theme@1.0.20

## 1.0.19

### Patch Changes

- 2361d2d: The Android library can be added as a dependency. JitPack builds `platforms/android` from a
  release tag of this repository (`jitpack.yml`) and serves `com.github.metamorph-labs.polymorph:tokens`
  and `com.github.metamorph-labs.polymorph:ui` at that tag, with Gradle module metadata, so an
  Android app resolves the Android library and a desktop app the `jvm` one. An app adds
  `maven("https://jitpack.io")` to its repositories. Including the build from a checkout still works,
  with the modules' own `dev.polymorph` coordinates. The 1.0.18 tag predates `jitpack.yml`, so the
  first tag JitPack builds is the next release's; until then a commit on `main` that holds it can be
  named by its short id. `pnpm gate:android` builds the modules as JitPack does
  (`scripts/android-publish.mjs`).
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

- dc9a804: A Select returns to nothing chosen when its application sets `value` to `null`, with or without
  `emptyOption`. Without it, the trigger shows the placeholder, in the anchored list and in the
  phone's sheet, and the hidden field submits the empty string. A React Select given `null` without
  `emptyOption` drew a blank trigger and warned in development; `null` is now how a form clears a
  choice, as when it resets after a save. Hold an unchosen Select's value as `string | null`, not
  `undefined`: a Select given `undefined` holds the choice itself, and the React member keeps showing
  its last pick, so it now warns in development when `value` goes from a value to `undefined`.

  `y.label` on BarChart, LineChart, AreaChart and ScatterChart names the measure the values are in,
  and a ScatterChart's `x.label` names its other measure. The chart says each once, in its summary
  sentence ("Weekday load showing Opened and Resolved, 3 points. Values: Tickets handled."), where
  nothing read `y.label` before. A host catalog's `summary` receives them as the optional facts
  `measure` and `xMeasure`; a catalog that does not read them keeps its own sentence. The SwiftUI
  charts say the measure in their summary too, and name it as the value axis of their audio graph.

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

- 9c632d1: On iOS, each of `DateRangePicker`'s two dates is named by the field's label and then its half's
  word, `messages.start` or `messages.end`, as the web names each half. VoiceOver reads "Stay, Start
  date" and "Stay, End date" where it read "Stay" for both. Left out, the words are the string
  catalogue's `PMStrings.dateRangePickerStart` and `PMStrings.dateRangePickerEnd`, "Start date" and
  "End date", which an app translates in its own string catalog. An app that already passes
  `messages` with `start` and `end` needs nothing more. On Android the range field is one button
  whose value is both dates, so it names neither half.

  On Android, `MultiSelect`'s open list says how many options it shows through its polite live
  region, as the web's list does: `messages.options` when the app passes it, otherwise
  `PMStrings.multiSelectOptions` ("{count} options", "1 option" for one), which an app translates
  through `LocalPMStrings`. While the list loads, and while nothing matches, it says what it said
  before.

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

- Updated dependencies [d67d9c6]
- Updated dependencies [9a7d54b]
- Updated dependencies [6ed8546]
  - @polymorph/registry@1.0.19
  - @polymorph/theme@1.0.19

## 1.0.18

### Patch Changes

- b40ece2: **The SwiftUI and Compose focus ring follows the web's placements.** `pmFocusRing` draws the ring
  in `border.focusSolid`, which now meets 3:1 on every background and wash, at the new
  `focus.offset`, minus the width, so it covers the part's border instead of surrounding it. An
  invalid field and OTPInput's caret cell on a wrong code draw it inside the danger border. Compose
  also places it by the part's shape, as the web does: inside a solid fill with a gap, in the
  fill's label colour (the solid Button, a selected day, the current SectionNav and
  TableOfContents item); and around a part that cannot hold the line, `spacing.s1` out in the
  focus colour: a control too small for it (Checkbox, Radio, Switch, Slider's thumb, Carousel's
  dots) and a part whose box is its text (a link, a tab, a disclosure's trigger, a step, a sort
  header). A system whose
  `overrides.focus.offset` is 0 or more draws every ring outside, in the focus colour. Compose's
  date field takes `border.focusSolid` on its focused border.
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

- 1308b1b: An iOS app can add the Swift package by the repository's URL, at a release tag, instead of
  through a checkout or a git submodule:
  `.package(url: "https://github.com/metamorph-labs/polymorph", from: "1.0.18")`, with the products
  `PolymorphTokens` and `PolymorphUI` from the package `polymorph`. A dependency by path on
  `platforms/ios` still works and offers the same libraries.

  The Android builds (`dev.polymorph:tokens`, `dev.polymorph:ui`) and the Dart package
  (`polymorph_tokens`) now declare the release's version instead of `1.0.0`.

- Updated dependencies [b40ece2]
- Updated dependencies [786c025]
- Updated dependencies [5b73195]
- Updated dependencies [41606c8]
- Updated dependencies [2186c5c]
- Updated dependencies [49eed56]
- Updated dependencies [ddbd1d4]
  - @polymorph/theme@1.0.18
  - @polymorph/registry@1.0.18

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

- 529dfa9: The SwiftUI and Compose contracts of Pagination and CursorPagination carry the web's new optional
  addresses, `getPageHref`, `previousHref` and `nextHref`, each defaulting to `nil` or `null`, so a
  screen that builds the props as before still compiles. No native rendering draws them: a native
  pager's controls are the platform's buttons, and each calls its handler.
- Updated dependencies [a749193]
  - @polymorph/registry@1.0.17
  - @polymorph/theme@1.0.17

## 1.0.16

### Patch Changes

- e2a6f57: **AppShell's menu button on iOS takes a touch anywhere on its platter.** On a compact width class
  the SwiftUI AppShell drew the button that opens the rail as a view of its own in the navigation
  bar. The bar hosts such a view 36 points high, and a touch on the bar's 44-point platter above or
  below it reached nothing. The button is now the bar's own: its label is a title and the `menu`
  icon, so the bar draws the icon at its own size, names the button "Open navigation" and takes a
  touch over the whole platter, as it does for a bar button in any SwiftUI app. On iOS 26 the
  platter is 44 points wide, where it was 56. Nothing changes in an app's code.
- 2c97c3b: **On iOS, the box that takes a text field's tap is at least 44 points on each axis.** Three
  SwiftUI members drew a text field in a box shorter than the hit target, and now lay the box out at
  the hit target:

  - OTPInput's cells sit centred in a box 44 points tall, 4 points taller than the large control
    height the cells keep. Its hidden field keeps the default text size, so at an accessibility text
    size it no longer reaches past the cells and takes the taps of what lies above and below them.
  - PromptInput's field is at least 44 points tall, its first line at the top, as on Android. An
    empty composer is taller than one line and its padding, and a field of two lines or more keeps
    its height.
  - A Textarea of one row is 44 points tall. A Textarea of two rows or more keeps its height.

  Every text-entry member takes the tap in its box through one foundation modifier, which publishes
  the box for the simulator audit, so the audit holds a text field to the box a person taps rather
  than to the editable line UIKit publishes. Nothing changes in an app's code.

- Updated dependencies [2f0ddd2]
- Updated dependencies [eadf74f]
- Updated dependencies [860e60b]
  - @polymorph/theme@1.0.16
  - @polymorph/registry@1.0.16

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
  - @polymorph/registry@1.0.15
  - @polymorph/theme@1.0.15

## 1.0.14

### Patch Changes

- Updated dependencies [9b60a94]
  - @polymorph/registry@1.0.14
  - @polymorph/theme@1.0.14

## 1.0.13

### Patch Changes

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

- 30617d7: Every member a phone platform map marks native or adapted is now drawn there, so both pending
  lists (`packages/native/src/pending.ts`, `kotlin-pending.ts`) are empty. New in SwiftUI and in
  Compose: `Banner`, `List`, `SectionNav`, `Tree`, `TreeSelect`, `Highlight`, `Diff`, `LogView`,
  `MonthInput`, `DurationInput`, `PhoneInput`, `Meter`, `Rating`, `Countdown`, `InlineEdit`, `Plan`,
  `TableOfContents`, `CommentThread`, `Tour`, `Lightbox`, `AudioPlayer`, `RecordButton`,
  `SearchPage` and `MasterDetailPage`. New in SwiftUI only: `FunnelChart` and `Treemap`. New in
  Compose only: `ImageEditor` and `ModeSwitch`. Each member's spec says where its native rendering
  differs from the web's.

  What an app provides on Android, as it provides the image loader:

  - `LocalPMAudioEngine` is the player `AudioPlayer` plays through. Without one the player draws its
    failed state.
  - `LocalPMImageEncoder` encodes what `ImageEditor` saves. Without one, Save hands nothing over.
  - `LocalPMDurationWords` are the unit words `DurationInput` and `AudioPlayer` write a length with.
    Without them the words are the English defaults `duration-input.md` names.

  `Tour` is adapted on both platforms: each step is a sheet that points at no part of the screen,
  because a native view carries no target's name. `Lightbox` swipes between its pictures and zooms
  with a pinch, as each platform's viewer does. `MasterDetailPage` on iOS returns to its list through
  the page's own back button. A `List` row's press covers its trailing mark, as each platform's rows
  do.

  The Compose module declares `org.jetbrains.compose.ui:ui-backhandler`, which `MasterDetailPage`
  reads the system Back through. The rating role's Android glyph in `design/icons.json` is
  `star_border`, and `PMIconView` draws a role's filled glyph when a member asks for it.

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

- Updated dependencies [d84171d]
- Updated dependencies [56e7665]
  - @polymorph/registry@1.0.13
  - @polymorph/theme@1.0.13

## 1.0.12

### Patch Changes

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
  - @polymorph/registry@1.0.12
  - @polymorph/theme@1.0.12

## 1.0.10

### Patch Changes

- @polymorph/registry@1.0.10
- @polymorph/theme@1.0.10

## 1.0.9

### Patch Changes

- 8a68a0d: **On iOS**, a horizontal `PMTabs` row wider than the width it is given now scrolls sideways inside the strip instead of running past it. The scroll view brings the active tab into view when the strip appears and when the value changes, at once the first time and over the surface duration after that, unless the motion temperament is `none` or Reduce Motion is on. The baseline rule still spans the container and the indicator moves with its tab. A row that fits draws no scroll view, and a vertical strip is unchanged. There is no new prop.
  - @polymorph/registry@1.0.9
  - @polymorph/theme@1.0.9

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

- Updated dependencies [820c836]
  - @polymorph/theme@1.0.8
  - @polymorph/registry@1.0.8

## 1.0.4

### Patch Changes

- Updated dependencies [22f607b]
  - @polymorph/theme@1.0.1
  - @polymorph/registry@1.0.4

## 1.0.3

### Patch Changes

- 1b900d8: Alert takes a second action, Card takes a title, and ConfirmDialog takes a typed confirmation. Every new prop is optional, so existing screens render as before.

  **Alert's `secondaryAction`** is a second `ghost` `sm` Button after `action`, for a review the reader answers in place: `action={<Button variant="soft" tone="accent" size="sm" label="Apply" />}` with `secondaryAction={<Button variant="ghost" tone="neutral" size="sm" label="Discard" />}`. The two sit in one row that wraps, and Tab reaches both before the dismiss button. Replace a hand-built "apply or discard" block beside an Alert with the two props. Two actions are the most an Alert takes; content that needs more is a Card.

  **Card's `title` and `headingLevel`** draw the card's heading before its content, in the section-heading recipe Dashboard.Panel uses, as an `<h2>` by default or an `<h3>` or `<h4>`. A titled Card with `as="section"` or `as="article"` is named by its title. Replace a `Dashboard.Panel` used outside a Dashboard with `<Card title="…">`, and remove any heading you put inside the card to name it.

  **ConfirmDialog's `confirmWith`** is the phrase a person types before the confirm enables, such as the name of the project being deleted. The dialog draws the field with its label (`confirmWithLabel`, default `Type {phrase} to confirm`) and its error (`confirmWithError`, default `The text does not match`). It compares the text with the spaces around it removed and letter case ignored, starts focus in the field, and empties the field each time it opens. Localized apps pass both strings. Replace a typed-phrase confirmation built inline with `confirmWith`. ConfirmDialog still has no body slot: content beyond the phrase belongs in a Dialog.

  **`@polymorph/recipes`**: Alert's `action` class is a wrapping row with a gap, which holds one action or two, and Card's recipe has a `title` class. `Dashboard.Panel` draws its title as Card's `title`, so `archetypes/dashboard.module.css` no longer has a `panelTitle` class; a vendored Dashboard takes the new `Dashboard.tsx` with the recipe.

  **In Vue, Svelte, Solid and Angular**, `secondaryAction` takes content as `action` does, and the other props are the same props.

  **On iOS and Android**, `PMAlertProps.secondaryAction`, `PMCardProps.title` and `headingLevel` (`PMCardHeadingLevel`), and `PMConfirmDialogProps.confirmWith`, `confirmWithLabel` and `confirmWithError` are new, with their defaults in `PMStrings` (`confirmWithLabel(phrase:)` and `confirmWithError`). On iOS a ConfirmDialog with `confirmWith` is a content-high sheet that holds the field, because the confirmation action sheet holds none. On iOS a text field inside a FormField keeps focus when its error appears or goes while the person types.

- 1b900d8: Input takes `exact`, for text that must be typed letter for letter, and ConfirmDialog's phrase field sets it.

  **`exact` on Input** means the text is typed exactly: nothing corrects it, capitalises it or checks its spelling. The inner `<input>` takes `autocorrect="off"`, `autocapitalize="off"` and `spellcheck="false"`, so a phone browser's keyboard leaves a phrase such as `acme-billing` as the person types it. Set it on a field whose text must match what the person meant to type, such as a slug or a name they repeat back; a field without it behaves as before. Vue, Svelte, Solid and Angular take the same prop.

  **ConfirmDialog's typed confirmation** sets `exact` on its phrase field in every web framework. A phone browser no longer corrects the phrase while the person types it, which left the confirm disabled with "The text does not match" under a phrase they typed correctly.

  **On iOS and Android**, `PMInputProps` gains `exact`. A SwiftUI Input with it is neither capitalised nor corrected, and a Compose Input asks the keyboard for no correction, as each platform already treats an email or URL field. ConfirmDialog's phrase field sets it.

- 1b900d8: CursorPagination has a "Load more" form, and RelativeTime writes the moment itself as well as the distance from now.

  **`CursorPagination mode="append"` is "Load more".** It draws one `outline` Button, "Load more", that calls `onNext`; the app adds the window it fetches below the ones on screen. While `pending` the Button is busy and ignores presses. When `hasNext` turns false after a press, the list has run out: the Button leaves and an end line says "No more to load" through a status region, so a screen reader hears it. The form remembers that it asked for a window and does not read `hasPrevious`, so pass your query library's flags as they are. A list with no next window that the reader has not paged renders nothing, as one window does in the default form. `position` is what is on screen in your words ("50 shown"). In a DataTable, set the pager's `pending` while the next rows load, not the table's `loading`, which replaces the rows with skeletons. A hand-built "Load more" can be replaced with `<CursorPagination mode="append" hasPrevious={false} hasNext={hasNextPage} pending={isFetchingNextPage} onNext={fetchNextPage} />`; a list started again under a new query takes a new pager (`key={query}`).

  In React the props are a union on `mode`: the default form still requires `onPrevious`, so every pager written before stays valid, and the append form takes none, because it has no previous direction. In Vue, Svelte, Solid and Angular `onPrevious` is an optional event, and the default form warns in development when `hasPrevious` has no `onPrevious`.

  `CursorPaginationMessages` takes two optional words, `more` and `end`; an app that localizes the pager passes them, and the append form warns in development when `messages` leaves them out. Every web framework's CursorPagination takes `mode`, and so do `PMCursorPagination` on iOS and Android.

  The Svelte foundation's `Held` takes `presses`, and the Angular foundation exports `pressOnce`: a states fixture entry presses a control once it is in the document, as the append form's "the list ran out" entry presses "Load more". An app has no use for either.

  `@polymorph/recipes`' `structure/cursor-pagination.module.css` lays `.pagination` out as a column (`display: inline-flex; flex-direction: column`), so the append form's end line takes a line of its own under the row; the default form's one row looks as it did. It adds `.end`, the end line, in the position's type and colour. A vendored CursorPagination takes both with the recipe.

  **`RelativeTime mode="absolute"` and `mode="both"`.** `absolute` writes the moment with `Intl.DateTimeFormat` in the member's `locale`: the medium date and the short time ("Aug 4, 2026, 2:05 PM"), or with `format="long"` the long date. An instant is written in the time zone of whatever renders the member: the reader's in a browser, the server's under server rendering or in a React server component. An app that renders on a server and must show the reader's zone renders the absolute forms in the browser, from a client component once it has mounted. A calendar date (`2026-08-04`) is the date alone, the same day everywhere. `both` writes the moment and the distance joined by `messages.both`, by default the moment, then the distance in parentheses ("Aug 4, 2026, 2:05 PM (2h ago)"); a localized app passes `messages={{ both: (moment, distance) => … }}` from its catalog, so its locale orders and punctuates the two. The default stays `relative`. Replace a hand-formatted timestamp in JSX with the member, which also writes the moment in `dateTime`.

  **`relativeTimePhrase` takes `mode` and `messages`.** `relativeTimePhrase(value, { locale, numeric, format, mode, messages })` from `@polymorph/engine`, which every foundation re-exports, returns the text RelativeTime renders for those props, or `null` for a value that is not a moment. Use it where a member takes app-formatted text, such as Timeline's `time`, so the words match RelativeTime's ([design/components/relative-time.md](../design/components/relative-time.md)).

  **On iOS and Android**, `PMRelativeTimeProps` gains `messages`, the same `both`. **On Android**, `PMRelativeTimeWords` gains `absolute(moment, long, locale)`, which an app implements to write the moment with the platform's formatter in the reader's zone. Without it the member writes Material 3's medium date and an instant's 24-hour time in UTC, said as UTC, because the member module reaches no time zone. The words are `PMStrings.relativeUtc`, a default only Android's `PMStrings` declares, so iOS's string catalog does not carry it; an app translates it through `LocalPMStrings`.

- 1b900d8: Link, `AppShell.NavItem`, Breadcrumbs and a linked Card take an optional `onNavigate(href)`, the seam for an app's own router (`design/components/link.md` §Routing).

  **To route without reloading the page**, pass your router's navigate function as `onNavigate` to every Link, NavItem, Breadcrumbs and Card with an `href`. A click that would navigate the current tab calls `onNavigate(href)` with the `href` you wrote. The member has already stopped the browser's navigation, so the handler only routes: `(href) => void navigate({ href })` with TanStack Router, `(href) => void navigate(href)` with React Router. A click with Meta, Control, Shift or Alt held, a click with another button, and a click on an `external` Link stay the browser's, so a reader can still open a link in a new tab. Breadcrumbs also routes a crumb chosen from its overflow menu, and a Card routes the click on its stretched link. Without `onNavigate`, every link behaves as before. `docs/consuming.md` has the TanStack Router and React Router forms, and `design/archetypes/app-shell.md` has the root route that renders AppShell once, with a page archetype for each route.

  **Link is now a client module.** Link and the routing helper it shares with NavItem, Breadcrumbs and Card are marked `'use client'`, because the seam is a click handler. Under React Server Components, a server component that renders a Link ships Link's code to the browser, where it shipped none before.

  **NavItem's `onSelect` is unchanged.** It still fires on every click of a row, including a click that opens a new tab. An app that routes through `onSelect` on rows with an `href` moves that call to `onNavigate`, which leaves those clicks to the browser.

  **AppShell closes its small-viewport drawer when `transitionKey` changes**, as the iOS and Android shells already do. Under a client-side router the shell stays mounted, so the drawer stayed open over the page the reader had chosen from it.

  **In Vue, Svelte, Solid and Angular** the prop is the framework's event, each with the `href`: `@navigate` in Vue, `onNavigate` in Svelte and Solid, and `(navigate)` in Angular.

  **On iOS and Android**, `PMLinkProps` and `PMBreadcrumbsProps` gain `onNavigate`. When it is set, a press on a Link that is not `external`, or on a crumb with an `href`, calls it in place of the environment's `openURL` or `LocalUriHandler`. `PMCardProps` gains `onNavigate` too, and a press on a linked native Card calls it in the same place.

- 1b900d8: A toast tells its owner when it leaves, its tone sets how long it stays, a success notice leaves on its own, and the registry publishes Toast as each framework ships it.

  **`onDismiss` on a toast.** `toast()` takes `onDismiss`, called once when the toast leaves for a reason other than its owner's: the reader dismissed it, its time ran out, `toast.dismiss` closed it, or newer toasts evicted it. Removing a toast and updating it in place do not call it. Every framework's `toast()` takes it, because every foundation's store is the engine's. A declared Toast in Vue, Svelte, Solid and Angular emits `dismiss` (`@dismiss`, `onDismiss`, `(dismiss)`), and `PMToast` on iOS and Android calls `onDismiss` when its card leaves by its close button, a swipe, the escape gesture or its time.

  **A toast takes its lifetime from its tone.** The store every web framework shares gives a toast whose call sets neither `retained` nor `durationMs` its tone's lifetime. A `danger` or `warning` toast is retained and pinned: it stays until it is dismissed or removed, and newer toasts do not evict it. A `success`, `info` or `neutral` toast leaves after `TOAST_DEFAULT_DURATION_MS` and may be evicted, as every toast did before. So `toast.danger(…)`, `toast.warning(…)` and `toast.promise`'s error face now stay until the reader dismisses them; a call that wants the old five seconds passes `durationMs: TOAST_DEFAULT_DURATION_MS`. A call that sets either option keeps what it sets. `ToastNotice` and a declared `Toast` in Vue, Svelte, Solid and Angular follow the same rule, so a `danger` or `warning` notice stays until it is resolved or dismissed, as every notice did before, and a `success`, `info` or `neutral` notice now leaves on its own. A screen that kept a success notice on screen with a button whose only job was to dismiss it can delete the button. `ToastNotice` also takes `onDismiss`, so a screen can clear the state that renders a notice once the notice has left; unmounting a notice does not call it. A notice that must stay whatever its tone takes `dismissible={false}`. `PMToast` on iOS and Android takes the same lifetime from its tone when its props set neither `retained` nor `durationMs`: a native danger or warning toast now stays until it is dismissed, and one that should leave passes `durationMs: 5000`.

  **A notice with nowhere to show warns in development.** A `ToastNotice` rendered while no `ToastHost` or `Toaster` is mounted logs a warning naming it, because nothing draws its toast. A declared `Toast` in Vue, Svelte, Solid and Angular logs the same warning when no `Toast.Viewport` is in the document once it has mounted. The usual cause is an error boundary whose fallback renders outside the viewport: mount `ToastHost`, or `Toast.Viewport`, outside the boundary.

  **The registry and the system card publish Toast's real API and every compound part.** Each component carries `parts`, every compound part its export carries with the part's props (`AppShell.NavItem`, `AppShell.NavGroup`, `AppShell.UserCard`, `Dashboard.Panel`, `Avatar.Group`, `Table.Head`, `Table.Body` and `Table.Foot` among them, which the card left out), and `exports`, the member's other callable exports (Toast's `toast`, `ToastHost`, `ToastNotice` and `ToastViewportTarget`; Tooltip's `TooltipProvider`; FormField's `ToastFormField`). The React card lists Toast as `toast()` with its options and shorthands beside the components a screen mounts, rather than as a `<Toast>` with props; another framework's card lists the parts its shell ships, `Toast.Viewport` included. Toast's purpose reads "Notifications that report the outcome of an action" in place of "The toast viewport". A card rendered for `ios` or `android` lists a member's props and the parts its native contract carries, and none of React's exports: SwiftUI's and Compose's Toast is a member whose props are the options.

  **The spec-staleness law reads every compound part.** `@polymorph/rules/spec-api` compares each part a member's export carries with its spec, reading the parts with `compoundParts`, the function the registry's `parts` come from, in place of the hand list `COMPOUND_PARTS`, which is removed. A part's props table goes in `## API` under a `Component` column, or under a heading with the part's name (`## AppShell.NavItem`).

- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
- Updated dependencies [1b900d8]
  - @polymorph/registry@1.0.3

## 1.0.2

### Patch Changes

- c331723: Markdown's citation marks and AttachmentChip's remove control keep their 48dp touch areas on Android without changing what they draw.

  **A citation mark at a line's edge keeps its touch area.** A run of Markdown that holds Citation marks keeps room after the end of its lines, and a mark that begins a line (the run's first, or one after a hard break) stands that room in from the line's start. The window's edge and the table cell beside a mark no longer cut its touch area. The room is about 14dp under the default pairing, so a paragraph with marks wraps that much sooner, and a line that begins with a mark starts that far in. Two marks on neighbouring lines less than 48dp apart along the line still share part of their touch areas, because a line is shorter than the touch target (`design/components/markdown.md`).

  **A removable AttachmentChip is drawn at the recipe's height.** Its remove control reserved its 48dp touch area inside the chip's surface, which made the surface 52dp tall at the standard density. The control now keeps its drawn size, so the surface is the small control height and `space.1` above and below it, with or without the control. The control's touch area reaches past the surface into the room the chip keeps around it, so in PromptInput removable chips stand 8dp apart at the standard density (`design/components/attachment-chip.md`).

- Updated dependencies [192c31c]
  - @polymorph/registry@1.0.2

## 1.0.1

### Patch Changes

- 700e130: The vocabulary renders natively on iOS and Android, from packages in `platforms/` that ship with the repository's release tag rather than to a registry (`.changeset/README.md`).

  - `platforms/ios`, one Swift package for iOS 17 and macOS 14: `PolymorphTokens`, every house pairing as a `PMTheme` (with `PMTheme(tokenDocument:)` for a tenant's theme that a server admits at run time), and `PolymorphUI`, the SwiftUI members. Every member the iOS platform map marks native or adapted has a rendering; Command, HoverCard and Tooltip are absent, each with its substitute.
  - `platforms/android`, one Gradle build: `:tokens` (`dev.polymorph.tokens`, plain Kotlin) and `:ui` (`dev.polymorph.ui`, the Compose members on Compose Multiplatform). The chart members, Command, HoverCard and Tooltip are absent on Android, each with its substitute, and ImageEditor has no Compose rendering. An app that includes the build compiles against API 37 and gives its own Gradle and Kotlin daemons a 4 GB heap (`platforms/android/README.md`).
  - `platforms/dart`: `polymorph_tokens`, the pairings as Dart values, with no Flutter dependency.

  A member keeps its web name with a `PM` prefix and takes its spec's props as one generated value. A screen spec whose `platform` is `ios` or `android` emits as SwiftUI or Compose (`pnpm emit`, the MCP tool `emit_screen`). An app depends on the packages through a checkout or a git submodule of this repository, pinned to the release tag (`docs/consuming.md`).

- Updated dependencies [700e130]
  - @polymorph/registry@1.0.1
