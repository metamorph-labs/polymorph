# Layout, responsiveness and performance

This page covers how polymorph's components lay themselves out and adapt to the space they
are given: the layout primitives, the container-first approach to responsiveness, what changes on a
phone (sheets, safe areas, the focus-zoom floor, touch targets), the stacking order, and
the performance budgets that are enforced.

Terms: the *vocabulary* is the closed set of components every renderer ships, and a
*member* is one of them. A *red rule* is a lint rule that fails `pnpm lint`; a *law* is a test
that enforces a design claim. See [concepts.md](concepts.md) for the full glossary.

This page describes the web renderers (React, Vue, Svelte, Solid and Angular). Their layout is
in the shared recipes (`packages/recipes/src/<tier>/`), which every web framework's members
import, so the breakpoints, sheets and stacking order below hold in all five. The SwiftUI and
Compose members use their platform's own layout and presentation, which each platform map
records per member (`design/platforms/ios.json`, `design/platforms/android.json`): for example,
`Dialog` is a modal sheet on iPhone and a full-screen dialog on Android phones.
[native.md](native.md) covers those renderers.

## Why adaptation is the vocabulary's job

Applications built on polymorph do not write CSS. The red rules forbid raw styles and
values in app code ([rules.md](rules.md)), so an app cannot add a breakpoint to make a
screen work on a phone. Every member has to adapt itself, and none of them takes a
breakpoint prop. Layout across many instances is decided once, in the member or archetype
that owns it, rather than at each call site.

## Layout primitives

The members of the `layout` tier arrange space without drawing anything: no background, border
or radius. Surfaces are `Card`'s job.

| Member | Use | Key props | Spec |
| --- | --- | --- | --- |
| `Stack` | vertical rhythm | `gap`, `p`/`px`/`py`, `align`, `justify`, `as` (`div`, `section`, `ul`, `ol`, `form`) | [stack.md](../design/components/stack.md) |
| `Inline` | rows of controls, meta lines, tag lists | the same spacing props, `align` (default `center`, plus `baseline`), `justify`, `wrap`, `as` (`div`, `section`, `ul`, `ol`, `nav`) | [inline.md](../design/components/inline.md) |
| `Grid` | equal-track grids: card fields, stat rows, form pairs | `columns` (`1 \| 2 \| 3 \| 4 \| 6 \| 12`, default `2`), the spacing props, `align`, `as` (`div`, `section`, `ul`) | [grid.md](../design/components/grid.md) |
| `SplitPane` | two permanent panes on one axis with a draggable, keyboard-steppable divider | `start`, `end`, `label`, `orientation`, `ratio`/`defaultRatio`/`onRatioChange`, `onCommit`, `startMin`/`endMin` | [split-pane.md](../design/components/split-pane.md) |

- **Spacing uses the space scale and nothing else.** `gap`, `p`, `px` and `py` take a space
  step `0`–`10`; `gap={5}` resolves to `var(--pm-space-5)` and `gap="17px"` is a type
  error. The values resolve through `data-gap` / `data-p` / … attributes in
  [`layout.module.css`](../packages/recipes/src/layout/layout.module.css), so every token
  reference sits where the Stylelint token rule can read it. `px`/`py` override `p` per
  axis. `p={0}` is an explicit reset, which differs from omitting `p`.
- **`patch`** re-assigns a spacing prop to another space step on one instance. This is an
  *instance patch*, one rung of the exception ladder ([rules.md](rules.md)).
- **Grid has equal tracks and no spans.** Weighted layouts (a `2fr 1fr` body) belong to
  the archetype that needs them, which is why `Dashboard` writes its own.
- **SplitPane's unit is a ratio** (0–1), because a proportion works at any container size.
  Pixel floors (`startMin`, `endMin`) are enforced by both CSS `minmax()` and the keyboard
  clamp. Arrow keys step 2%, Page keys 10%. There is no collapse. A pane that the reader can
  hide should be a `Drawer`.

Page-scale layout belongs to the page *archetypes*: `AppShell`, `ListPage`, `FormPage`,
`DetailPage`, `SettingsPage`, `Dashboard`, `AuthPage`, `MasterDetailPage`, `SearchPage`,
`ConversationPage` (specs in [`design/archetypes/`](../design/archetypes/)). They own the
pattern-scoped `--pm-shell-*` and `--pm-page-*` tokens (page padding, maximum width, the
`--pm-content-gutter` between regions). Only the files listed in
[`packages/rules/scoped-token-owners.json`](../packages/rules/scoped-token-owners.json) may
declare or read them. Inside `AppShell`, the content region is the only scroll container:
the frame stays fixed and the page scrolls. The topbar and the banner are rows of the frame
above that region, not layers over it, so nothing covers the top of the page, and a section a
fragment link jumps to needs no `scroll-margin`. `ConversationPage` and `MasterDetailPage`
fill the region instead of flowing down it, and their panes scroll on their own: the thread, and
the list and the detail.

A column that stays in view while the page scrolls belongs to the archetype that owns the
page's columns. `DetailPage` takes `stickyAside`: from a `44rem` page, where the aside is beside
the main column, the aside stays `--pm-page-padding-y` below the top of the box that scrolls, is
never taller than that box, and scrolls inside itself when it is longer. A TableOfContents
beside a long page goes there. The box's height is `100cqb`: the content region is a size
container for that reason, and when the document scrolls `cqb` is the small viewport height.
Below `44rem` the aside is under the main column and scrolls with the page.

## Container-first responsiveness

Four rules govern how members adapt.

1. **Members adapt to their container, never to the viewport.** A `Grid` inside a drawer
   and a `Grid` on a page have different widths at the same moment, and only each
   container knows its own width. An adaptive member declares `container-type: inline-size` on the
   box it measures and branches with `@container (width < …)`.
2. **Frames and overlays query the viewport.** `AppShell` and `AuthPage` (which
   renders outside the shell) are the page frame, so their container *is* the window.
   Portalled overlays are positioned `fixed` with no box between them and the window, so
   they may also query the viewport. The only other `@media (width …)` rules in the vocabulary
   are the focus-zoom floor on text fields, because the browser's zoom is keyed to the
   window ([below](#the-focus-zoom-floor)).
3. **Breakpoints are geometry, not theme.** Thresholds are `rem` literals with a comment,
   never tokens. A breakpoint that scaled with density would change the layout for a
   reader who only changed control density.
4. **Adaptation degrades composition, never content.** It can reduce columns, wrap rows
   or let a table scroll sideways, but it never hides data the author has not let go. A
   `DataTable` column leaves for want of room only when its author gave it a `hideOrder`;
   every other column, and every column of a `Table`, stays, and the table scrolls.

Two facts about container queries affect the code:

- **A container query is answered by the nearest *ancestor* container**, so no element
  can respond to its own width. `Grid` therefore always lays out twelve tracks, and its
  *children* change their span. A page archetype declares itself a container so that the
  page's contents measure its content box (padding already subtracted). The page's own
  padding responds to the region around it.
- **Containment removes intrinsic width.** An inline-size container no longer sizes from its
  contents, so containers set `inline-size: 100%` (a `Grid` in a flex row would otherwise
  collapse to zero), and shrinkable boxes set `min-inline-size: 0`.

No lint rule checks rules 1–3. Review enforces them. Their outcome (nothing scrolls
sideways, nothing is clipped) is checked by browser tests and the phone proof lane
([below](#how-layout-claims-are-checked)).

### Where each member adapts

| Line | Kind | Member | What changes below the line |
| --- | --- | --- | --- |
| `60rem` / `45rem` / `30rem` | container | `PricingTable` | the plans' shared rows stay lined up at every width; four plans are four across at ≥ 60rem and two by two from 30 to 60rem, three plans are three across at ≥ 45rem, two plans are side by side at ≥ 30rem, and below a plan's line the plans stack one under another in their order; below 30rem a plan's padding is the surface inset's narrow companion |
| `52rem` | container | `Dashboard` stat row | N columns at ≥ 52rem and two below it, because a stat's figure steps down to fit a half-width card, and four across below `52rem` leaves a card narrower than a label of three words and its icon; written in the archetype because the row's gap is the page-scoped `--pm-content-gutter` |
| `48rem` | viewport | `AppShell` | the rail leaves the grid and becomes an off-canvas drawer (hidden from tab order when closed); the topbar gains a menu button; the collapsed rail only exists at or above the line; with `navigation="top"` the row of destinations along the top becomes the same drawer; with `compactNavigation="bar"` and a rail of one to five NavItems and no foot, the rail is instead a bar of the destinations along the frame's foot, padded for the bottom safe area |
| `48rem` | container (measured) | `ConversationPage` | the aside leaves the split and opens in a `Drawer` from a header control |
| `48rem` | container (measured) | `MasterDetailPage` | the split becomes one pane: the list, or the selected item's detail under a way back |
| `48rem` | container | `SiteHeader` | the row of links leaves the bar for a menu button at its start, which opens them in a `Drawer` from the start edge, each group's links under its name |
| `48rem` / `30rem` | container | `SiteFooter` | the columns of links share one row at ≥ 48rem, two columns from 30 to 48rem, one below 30rem; the brand stands beside the columns only at ≥ 64rem |
| `44rem` / `28rem` | container | `Grid` | `columns` is a ceiling: N columns at ≥ 44rem, ⌈N/2⌉ from 28 to 44rem, 1 below 28rem |
| `44rem` / `28rem` | container | `FeatureGrid` | `columns` is a ceiling, as on `Grid`: N across at ≥ 44rem, ⌈N/2⌉ from 28 to 44rem, 1 below 28rem; a lone last feature keeps its column's width |
| `44rem` | container | `Dashboard` body, `DetailPage` body | two columns stack; the secondary region or aside moves under the main one, and a `DetailPage` aside with `stickyAside` stops staying in view |
| `40rem` | container | `AppShell` page layout, `ListPage`, `FormPage`, `DetailPage`, `SettingsPage`, `Dashboard`, `MasterDetailPage`, `SearchPage`, `ConversationPage` | page padding steps down one space step on each axis, and the content gutter with it |
| `36rem` | container | `FilterBar`, `DataTable` bulk bar | control clusters stop sharing a line and each take a full row |
| `36rem` | container (measured) | `FilterBar` with `fold="narrow"` | the filters leave the row for a panel opened from one control that carries the count of filters in use; above the line they share the row as compact fields of one width |
| `36rem` | container | `TransferList` | the chosen list moves under the available one, the commands sit two by two between them, and their arrows point down and up |
| `36rem` | container | `Board` | the columns stack, each as wide as the board, and the held card's Buttons that move it to the column before and after point up and down |
| `30rem` | container | `Board` (`vertical`) | a card's meta, its trailing part and the held card's Buttons stand beside its text where they fit, as in a SortableList row; below the line, and in every column of a side-by-side board, a card's trailing part and the held card's Buttons take a line of their own under the text |
| text column basis | container | `SettingsRow` | a control that leaves the label less than twice `--pm-space-9` moves under the label, at the start of its own line |
| `30rem` | container | `PageHeader`, `DetailPage`, `AuthPage` (`layout="card"`) | the page's title steps down one type step, `text.2xl` to `text.xl` |
| `30rem` | container | `SiteHeader` | a `Button` with an icon among the actions draws the icon alone, and a brand with a mark draws the mark alone; each name stays its control's name |
| `30rem` | container | every member with region spacing | a gap, padding or margin between regions of step 6, 7 or 8 is one step smaller ([Narrow spacing](#narrow-spacing)) |
| `30rem` | viewport | overlays | dialogs go full screen, list-shaped overlays become bottom sheets, the toast viewport goes full width ([The phone register](#the-phone-register)); a full-screen dialog and a dialog's sheet take the surface inset's narrow companion, and the toast stack's bottom inset is `space-5` |
| `30rem` | viewport | text-entry fields | font size steps up to the text-entry floor, the md step or 16px ([The focus-zoom floor](#the-focus-zoom-floor)) |
| `30rem` | viewport | `AppShell` topbar | a `Button` or a `SplitButton` with an icon beside its label draws the icon alone, square; the label stays its name and shows as its name tip ([The topbar's actions](#the-topbars-actions)) |
| `28rem` | container | `AppShell` page layout and the page archetypes | the page's inline padding is `space-5` |
| `28rem` | viewport | `AppShell` topbar and dock | the inline padding is `space-5`, the page's own at that width |
| `26rem` | container | `Hero` | the title steps from `display-lg` to `display-md` |
| `980px` / `680px` | viewport | `AuthPage` (`layout="illustrated"`) | the illustration column narrows; below 680px the decorative, `aria-hidden` illustration is dropped and the form takes the full width |

`AuthPage`'s illustrated-layout steps are the only thresholds written in `px` rather than
`rem`.

`SettingsRow`'s line is not a breakpoint. The row wraps when the control's own width leaves the
text column less than its basis, so a wide control and a narrow one stack at different widths.

`Table` has no line either. It is never narrower than its columns' own widths, a column of long
text asking for no more than a body cell's measure (three of `--pm-space-10`), and its wrapper
pans (`data-overflowing`) when the columns do not fit, at any width. A word, an id or a figure
never breaks inside itself, and a column of text wraps at the measure, not a word a line
(`design/components/table.md`).

`DataTable` has no line either. A column that `fill`s takes the room its other columns leave,
and with `overflow` at `fit`, the default, gives it up before the table pans, down to a floor
of two of `--pm-space-10`; every other column keeps its own width. A column that states `sm`,
`md` or `lg` keeps a width the system names, one, two or three of `--pm-space-10`. A column with a
`hideOrder` then leaves, the lowest first, measured in the table's own region, and comes back
when the region has room for it. At `scroll` every column keeps its own width and the table
pans, as Table does (`design/components/data-table.md`).

`Toolbar` has no line either. Its row never wraps: it measures its commands in its own box, the
commands that do not fit move into a Menu at the row's end, and each comes back when the box has
room for it (`design/components/toolbar.md`).

Charts adapt by measurement rather than by breakpoint: the chart frame measures its plot
width with `ResizeObserver`, lays marks out in real pixels, and thins band labels to fit
([charts.md](charts.md#the-frame)). `Inline` wraps when asked (`wrap`). `SplitPane` keeps
its ratio and pixel floors at every width.

### Narrow spacing

In a container narrower than `30rem` the spacing between regions is one step of the space scale
smaller. A phone's width is small, and a page margin, a card's inset and the gaps between
sections at their wide steps spend a fifth of it before the content starts. The narrow value is
a step of the same scale, not a second set of numbers, so a system that changes the scale
changes both.

- **Region spacing** is a padding, a gap or a margin between regions: a page's padding and
  gutter, a surface's or a pane's inset, the gap between sections, and the large gaps and
  paddings of `Stack`, `Inline` and `Grid`. A size (a control's height, an avatar's diameter, a
  dot) and the spacing inside a control are not region spacing, and they keep their step.
- **Steps 6, 7 and 8 go one step down.** Step 5 and under are already a narrow column's room,
  and steps 9 and 10 are sizes and measures more often than spacing, so they stay. `Stack`,
  `Inline` and `Grid` step the `gap`, `p`, `px` or `py` the author gave, and a `patch` on them,
  because a patch reads the same table.
- **The surface inset has a narrow companion,** `--pm-inset-surface-narrow`, which the theme
  derives one step down from the system's surface inset when that is step 6, 7 or 8, and equal
  to it otherwise. A recipe cannot name the step below a token the system assigns, so the theme
  emits it. `Card` and a phone-width `Dialog` read it. A system's inset exception for a member
  moves the companion with it ([theming.md](theming.md)). The pane and list insets have no
  companion, because no shipped system assigns them a step above 5.
- **The container answers, never the member.** A member's narrow rule is answered by the
  nearest container around it, so a `Card` on a page measures the page's content box, and a
  `Card` with no container around it keeps its wide inset whatever the window. The page
  archetypes, `Grid`, the content region of `AppShell`, `Hero` and `Table` are containers.
- **A reading measure never steps what it holds.** A page archetype's content box is its
  measure, its maximum width less its padding, so on a desktop a narrow page is as narrow as its
  measure. The smallest is `FormPage`'s at compact density, 518px (608px at standard density);
  `SettingsPage`'s is 600px at compact density. The members' line, `30rem` (480px), is under
  every page's measure at every density, so a page's title, its Cards and its Stacks take their
  narrow steps only where the region around the page is small. This is the line the phone
  register uses. A law computes each archetype's measure from its stylesheet and the systems'
  space scales at every density, and fails when one is `30rem` or less.
- **A dialog's or a drawer's body is a container only below `30rem` of window,** where the panel
  is the phone's width, because a portalled panel has no page around it. On a wider window the
  panel's width is its size, a measure as a page's is, so the body is no container and what it
  holds keeps its wide steps.
- **The columns of a wide page are not containers.** `DetailPage`'s main column and aside,
  `Dashboard`'s regions, the panes of `MasterDetailPage` and `SplitPane` keep the page's answer.
  Cards side by side then keep one inset, so their titles start on one line, and a column's own
  width is still its parent's to decide. A `Grid` in a narrow column is a container, so the cards
  in it step when the column is narrower than `30rem`.
- **Pages step at their own lines.** A page archetype queries the region around it, not its own
  measure, so its own steps answer the frame. Under `40rem` a page's inline padding goes one step
  down, its block padding one step down and its gutter one step down. Under `28rem`, a phone held
  upright and the line `Grid` draws one column below, the inline padding is `space-5`, so a 375px
  screen keeps 16px at each side and the cards start where a phone's own lists do. Each archetype
  states its two steps on its own root in its own stylesheet, because the `--pm-page-*` scope
  belongs to the archetype and their wide values differ.
- **A page's title steps down one type step** where the page's content is narrower than `30rem`,
  `text.2xl` to `text.xl`, with its family, weight, line height and tracking, because tracking
  belongs to its step. `PageHeader`, `DetailPage` and `AuthPage`'s card layout do this; `Hero`
  keeps its own `26rem` display step.
- **Overlays use the phone register's `30rem` viewport line**, as for their shape: a full-screen
  dialog and a dialog's sheet take the narrow surface inset, and the toast stack's bottom inset
  is `space-5`. Anchored overlays (a popover, a hover card, a tour step) are as wide as their
  content and use the pane inset, so they do not step.

The law in [`packages/rules/src/narrow-spacing.test.ts`](../packages/rules/src/narrow-spacing.test.ts)
reads every recipe. A spacing declaration that reads step 6, 7 or 8, or the surface inset, needs
a rule for the same selector and property inside a `@container (width < 30rem)` block, a
narrowing `@media` block, or, on a page archetype's own root, its `40rem` or `28rem` block, or an
entry in the law's list of declarations that stay, with its reason: a control's own size, a
close button's room, a value derived from a size, a fixture. The same file holds the measures
above `30rem`.

### An application does not follow the width

No foundation exports a width class, and the red rules refuse a media query in application code
(`polymorph/no-raw-styles` reads its length as a raw value). The phone register's hook
(`usePhoneViewport` in React, `useMediaQuery('phone')` in the other foundations) is the members'
own and is not exported either. Three reasons:

- **A breakpoint is a layout decision.** A screen that branches on the width decides, at one call
  site, an arrangement every screen with the same content would decide again, and two screens
  then disagree about what a phone is.
- **The window is the wrong measure.** A member in a drawer, a split pane or a dashboard panel is
  narrow on a wide window. A member measures its container (rule 1 above); a width class from
  the window would give it the window's answer.
- **The member that adapts is tested.** Each line in the table above is held by browser tests and
  the layout measure at two widths. A branch in application code is held by nothing.

So an application chooses the member, or the member's prop, that adapts:

| The screen needs | Lawful form |
| --- | --- |
| filters behind one control on a phone, in a row when wide | `FilterBar` with `fold="narrow"` |
| a grid with fewer columns when narrow | `Grid` `columns` (a ceiling) |
| a list beside its detail, one pane when narrow | `MasterDetailPage` |
| a side region beside the main one, under it when narrow | `DetailPage` `aside`, `Dashboard`'s regions, `ConversationPage` `aside` |
| a label beside its control, the control under it when they do not fit | `SettingsRow` |
| a menu or a picker as a bottom sheet on a phone | the overlay's own `presentation` (default `'auto'`) |
| a form-like popover as a bottom sheet on a phone | `Popover` with `presentation="sheet"` |
| a row of controls that wraps | `Inline` with `wrap` |
| filter chips that wrap onto more lines when narrow | `ToggleGroup` |
| a row of commands on one line, the rest behind one control | `Toolbar` |

When no member adapts the way the screen needs, the gap is the vocabulary's: a member gains the
arrangement, or a new prop chooses it, and the screen uses that. A screen that needs a different
arrangement once takes a `<Bespoke>` zone from the exception ladder ([rules.md](rules.md)), which
the inventory lists.

## The phone register

Everything in this section uses one threshold, **`30rem`** (480px at the default root
size), measured against the viewport. In CSS it is `@media (width < 30rem)`. In React it is
`usePhoneViewport()` in [`packages/react-ui/src/overlays/sheet.tsx`](../packages/react-ui/src/overlays/sheet.tsx),
a `matchMedia` subscription that reports `false` on the server and during hydration so the
first render matches the server's. In Vue, Svelte, Solid and Angular it is `MEDIA_QUERIES.phone`,
read through `useMediaQuery('phone')`, in each foundation's `src/conventions/media.ts`
(`media.svelte.ts` in Svelte), and it reports `false` where there is no window. Every member uses
this one threshold, because a second one would let two members disagree about what a phone is.

### Sheets

At phone width, an anchored popper ends up under the user's thumb, and the on-screen
keyboard halves the space it can use. List-shaped overlays therefore become **bottom
sheets**: full-width panels attached to the bottom edge, dismissed by tapping the scrim
behind them. Each overlay family has a closed `presentation` prop:

| Members | Below 30rem by default | `presentation` |
| --- | --- | --- |
| `Menu`, `ContextMenu`, `SplitButton` | bottom sheet | `'auto' \| 'popover'` — `'popover'` keeps the popper at every width |
| `Select`, `Combobox`, `MultiSelect`, `DatePicker`, `DateRangePicker` | bottom sheet | `'auto' \| 'popover'` |
| `Dialog`, `ConfirmDialog` | full screen | `'auto' \| 'sheet'` — `'sheet'` keeps the card above 30rem and becomes a bottom sheet below it, for short confirm-or-pick dialogs |
| `Popover` | stays anchored | `'auto' \| 'sheet'` — `'sheet'` becomes a **modal** bottom sheet (`role="dialog"`) below 30rem |
| `Command` | full screen | none — a palette has no compact phone form |
| `Tooltip`, `HoverCard` | unchanged | none — hover surfaces never sheet; HoverCard content is never the only path to anything |
| `Toast` (via `ToastHost`) | full-width stack above the home indicator | none — a toast is not a sheet |

There is no "always a sheet" value for list-shaped overlays, because a bottom sheet has no
benefit on a wide screen used with a pointer.

**The sheet anatomy** is shared, specified once in
[`design/components/README.md`](../design/components/README.md) ("The sheet
presentation") and implemented in
[`sheet.module.css`](../packages/recipes/src/overlays/sheet.module.css):

- The panel carries **`data-presentation="sheet"`** exactly while it is drawn as a sheet.
  CSS selects on it and tests assert it.
- Scrim `--pm-bg-scrim`; panel `--pm-bg-overlay`, full width, top border only, top corners
  `--pm-radius-surface`, as tall as its content up to two thirds of the small viewport.
- Motion is the `sheet` pattern: it rises from the bottom edge. With reduced motion it
  appears in place.
- **No drag-to-dismiss, and so no grabber handle.** A handle that cannot be dragged would
  mislead the reader. A sheet closes by its scrim, Escape, its own close controls, and
  (for menus) by selecting an item.
- **Semantics are the same in the sheet form.** A menu in a sheet is still `role="menu"`
  with roving focus, typeahead and Escape. Submenus flatten into a label followed by their
  items. In React, where a Radix primitive ties its semantics to its popper (dropdown menu,
  select), the sheet form implements them with react-aria instead. In the other web frameworks
  the member's Zag machine is the same at every width, so only the drawing changes
  ([shells.md](shells.md#the-sheet-presentation)).
- **Two focus lanes.** Every sheet locks page scroll while open. Dialog-lane sheets (the
  dialogs, menus, `Select`, the date pickers, `Popover`) trap focus. Combobox-lane sheets
  (`Combobox`, `MultiSelect`) never take focus. DOM focus stays in the field's input, the
  list follows `aria-activedescendant`, and the scrim only dismisses. While its own sheet
  is open, such a field (`data-sheeting`) is raised above the scrim so that tapping it
  still moves the caret.

This anatomy comes from `Drawer` (`side="start" | "end" | "bottom"`). Its bottom side is a
sheet with `size` caps of 50, 66 and 80% of the small viewport.

### Small-viewport units and safe areas

- **`dvh` with a `vh` fallback.** On phones `100vh` includes the browser chrome that
  collapses on scroll, so a `100vh` surface hides its bottom edge behind the address bar.
  Surfaces that size to the viewport (`AppShell`, `AuthPage`, `Dialog`, `Drawer`, the
  sheet, `Command`) write the `vh` value, then the `dvh` override inside an
  `@supports (height: 1dvh)` block. The override is in a separate block rather than a
  second declaration in the same rule, because a minifier that deduplicates properties
  would delete the fallback. (The toast viewport's
  height cap is the exception: it is written in `dvh` alone.)
- **Safe-area insets are additive.** Surfaces fixed to a screen edge add
  `env(safe-area-inset-*, 0px)` to their own edge padding: the full-screen `Dialog`,
  every sheet's list or body, the bottom `Drawer`, the toast viewport, `Command`, AppShell's bar
  on a phone. The inset is
  zero where there is no notch. The browser only reports non-zero insets when the host
  page's viewport meta tag includes `viewport-fit=cover`.

### The focus-zoom floor

iOS zooms the page when a focused text field's font size is under 16px. The default control
text (`--pm-text-sm-size`) is 14px, and a system may set its steps lower still. So below 30rem,
real `<input>` and `<textarea>` elements step their font size up to `--pm-text-entry-size`,
which the engine derives as the md step or 16px, whichever is larger, and their line height
to `--pm-text-entry-line-height`. Only these metrics change. The members that do this are
`Input` (and so `SearchInput`, `PasswordInput` and `ColorInput`'s hex field, which render it),
`Textarea`, `TagInput`, `Combobox`, `MultiSelect`, `NumberInput`, `OTPInput`, `Command` and
`PromptInput`. Elements that are not text entry (buttons, painted cells, spinbutton date
segments) do not trigger the zoom and do not step up.

The zoom is never prevented with `maximum-scale` or `user-scalable=no` in the viewport meta
tag, because that also disables the reader's own zoom, which harms accessibility.

### The topbar's actions

A phone's topbar has room for the `menu` button and a few square controls, and not for their
labels as well. So below 30rem AppShell's topbar folds its actions' labels: a `Button` or a
`SplitButton`'s primary half in either slot that draws an icon beside its label draws the icon
alone, square at its control height, with the hit area an icon-only Button has. The label stays in
the button, hidden from the eye, so the button's name and the name an agent reads do not change,
and it shows as the button's name tip on hover and keyboard focus. A Button with no icon keeps its
label. No member takes a prop for this. A `NotificationCenter` in the topbar is an icon-only Button
with its count at every width, and its panel narrows to the window below 384px.

The topbar decides when, because a frame may read the window, and the Button decides how. The
topbar sets `--pm-action-label: folded` inside `@media (width < 30rem)`; Button's recipe answers
with `@container style(--pm-action-label: folded)` on a Button marked `data-leading-icon`, and sets
the property again on the Button so its own parts follow the Button and not the region. Being CSS,
the fold is right on the server's first render, with no hydration step and no frame drawn with the
labels first. An overlay opened from the topbar is portalled outside it and keeps its labels.
`appShellFoldLaw` ([`packages/conformance/src/app-shell-fold.ts`](../packages/conformance/src/app-shell-fold.ts))
holds it in every web renderer: at 375px the folded actions are square and keep their names, the
row is one row and the tip shows; at 1280px every label shows and no tip does.

### Touch targets

Every interactive element's hit area is at least `--pm-control-height-sm` in both
dimensions ([`design/components/README.md`](../design/components/README.md), "Size
system"), and `--pm-control-height-sm` is at least 24px at every density, which meets
WCAG 2.2 target size (2.5.8). Two laws enforce it: `packages/theme/src/derive.test.ts` checks every
density, and the system schema rejects a system whose overrides would break the floor
(`packages/theme/src/systems.test.ts`). Chart marks have 24px hit areas
(`HIT_TARGET_MIN`) and the `SplitPane` divider's hit area is `--pm-control-height-sm`
wide. Targets are not enlarged for coarse pointers, because the floor already holds at
every density. The SwiftUI and Compose members extend each hit area to their platform's
floor (44pt on iOS, 48dp on Android) and keep the density's control height. The
platform-floors law in [`packages/theme/src/laws.test.ts`](../packages/theme/src/laws.test.ts)
holds every pairing's token document to those floors.

### Stacking order

Four emitted tokens set the stacking order:

| Token | Value | Plane |
| --- | --- | --- |
| `--pm-z-raise` | 1 | a lift inside a member (the skip link, the shell's dock) |
| `--pm-z-shell` | 2 | shell chrome, including the drawer-mode rail |
| `--pm-z-overlay` | 100 | every portalled overlay: dialogs, sheets, menus, popovers |
| `--pm-z-toast` | 200 | announcements, above everything |

In vocabulary CSS, `z-index` may only take one of these four: the Stylelint token-values
rule rejects a raw number and any other `--pm-*` token. This is what places a sheet's
scrim above a drawer-mode rail.

### Not part of the phone register

These are not supported: viewport-keyed (fluid) typography, because the type scale belongs
to the theme, not the window; hiding table columns by priority; enlarging targets for
coarse pointers; drag-to-dismiss sheets; and disabling user zoom.

## How layout claims are checked

| Claim | Where |
| --- | --- |
| Grid's column ceiling responds to its container, not the window | [`packages/react-ui/src/layout/layout.test.tsx`](../packages/react-ui/src/layout/layout.test.tsx) |
| Region spacing of step 6 to 8 has a narrow form or a stated reason to stay, and every page's reading measure is wider than the members' `30rem` line | [`packages/rules/src/narrow-spacing.test.ts`](../packages/rules/src/narrow-spacing.test.ts); the steps themselves in `layout.test.tsx`, `structure.test.tsx` (`Card`, `PageHeader`), `dialog.test.tsx` (a Card in a desktop dialog and on a phone) and `archetypes.test.tsx` (the page's padding, gutter and title, and a `FormPage` on a desktop at standard and compact density) |
| Shell, auth page and wide tables fit a 320px viewport without sideways scroll | [`packages/react-ui/src/archetypes/responsive.test.tsx`](../packages/react-ui/src/archetypes/responsive.test.tsx) |
| Sheet anatomy, semantics, `dvh` cap and safe-area padding | [`packages/react-ui/src/overlays/sheet.test.tsx`](../packages/react-ui/src/overlays/sheet.test.tsx) and each overlay's own test; `src/overlays/sheet.test.*` in `packages/vue-ui`, `packages/svelte-ui` and `packages/solid-ui` |
| Touch-target floor at every density | `packages/theme/src/derive.test.ts`, `packages/theme/src/systems.test.ts` |
| AppShell's topbar folds its labelled actions to their icons below 30rem and keeps one row | `appShellFoldLaw` ([`packages/conformance/src/app-shell-fold.ts`](../packages/conformance/src/app-shell-fold.ts)), called by each web renderer's AppShell test |
| Every state of every member, and the sample pages, at 375px and at 1440px: no sideways scroll, no cut text or control, no figure broken across lines, no crowded small target | `pnpm layout` ([`scripts/layout.mjs`](../scripts/layout.mjs)), in `pnpm gate` ([verification.md](verification.md#the-layout-scan)) |
| An application's own screens, at the widths its tests set | `measureLayout` from `@polymorph/engine/testing`, in the application's screen tests ([consuming.md](consuming.md#layout-faults)) |
| The whole product at phone size | the phone lane of `pnpm proof` |

**The layout measure** is one function, `measureLayout`
([`packages/engine/src/testing/measure.ts`](../packages/engine/src/testing/measure.ts)). It runs in
the page it measures and imports nothing. `pnpm layout` loads it into each page it scans in the
built apps, `render_screen` calls it in the page it draws a spec in, and an application's screen
test imports it from `@polymorph/engine/testing` and calls it in the page the test renders into. A
member that fits its gallery can still fail inside a product: a figure in the product's longest
currency, a label in its language, a member in a column narrower than any fixture's. The
application's test is where that is measured. [verification.md](verification.md#the-layout-scan)
lists the faults.

A figure never breaks across lines, because a number read across a line break reads as two
numbers. The measure reports one that does as `broken-figure`: digits and the marks a number is
written with, with a sign, a currency or a unit before or after them, whose characters lie on more
than one line. A member that lets a word break anywhere so that it never overflows breaks a figure
too wide for it, so the fault is fixed in the member that holds the figure.

**The phone lane** of `pnpm proof` ([`proof/run.mjs`](../proof/run.mjs), `PHONE_SCENES`)
renders scenes at 375×812 and saves them as `proof/shots/phone-*.png`. The scenes are
the galleries, drawn by the docs site's specimen document, of a control, the table members, `Hero`,
`FormPage`, `ListPage`, `Dashboard`, `AuthPage`, `ConversationPage` and `MasterDetailPage`, and
screens of *Relay* (the demo product in the
samples app): two plain screens plus an open dialog, menu sheet, select sheet, date-picker
sheet and toast. Relay covers the behaviour
that depends on the shell. A page's padding step responds to `AppShell`'s content region,
and the drawer topbar belongs to the shell. A bare gallery has neither. Overlays are
captured over a real screen because a gallery renders every open fixture at once. For every
scene the lane checks three things and fails the run if any is false: the document does
not scroll sideways; no visible element crosses either edge of the window; and no scroll
region scrolls sideways unless it is a `Table` marked `data-overflowing`. `pnpm proof` is
run by hand, not by `pnpm gate`. See [verification.md](verification.md). A new member that
adapts should be added to the lane in the same change.

## Performance budgets

### Enforced

| Budget | Limit | Enforced by |
| --- | --- | --- |
| Emitted theme CSS per pairing in the eager set (each system with its own default palette) | ≤ 28,000 bytes, uncompressed | [`packages/theme/src/laws.test.ts`](../packages/theme/src/laws.test.ts), "the emitted stylesheet stays within its size budget" |
| What a consumer ships: fixture apps built against the published packages, the theme compiled at build time | absolute and framework-relative gzipped JavaScript and CSS ceilings, plus a request-count ceiling, per fixture in [`scripts/size/budgets.json`](../scripts/size/budgets.json) | `pnpm size` ([`scripts/size.mjs`](../scripts/size.mjs)), in `pnpm gate` ([verification.md](verification.md#size-budgets)) |
| The pre-paint script that sets the theme before first paint (inline, blocks parsing) | ≤ 500 characters | [`packages/theme/src/runtime.test.ts`](../packages/theme/src/runtime.test.ts) |
| `'use client'` exactly where a module needs the browser — and nowhere else | both directions | [`packages/rules/src/client-directive.test.ts`](../packages/rules/src/client-directive.test.ts) |
| Chart scale physics stays inside the chart engine | import boundary | `polymorph/no-external-dataviz` ([charts.md](charts.md#why-charts-are-part-of-the-vocabulary)) |
| The system card — the summary of the system that agents load as context | a character ceiling with headroom, stated once in [`packages/registry/src/card-budget.ts`](../packages/registry/src/card-budget.ts) | [`packages/registry/src/card.test.ts`](../packages/registry/src/card.test.ts) ([tooling.md](tooling.md)) |

Reasons:

- **The theme sheet is measured uncompressed**, because that is what the browser parses
  and what a consumer downloads. Gzip would make the repetitive blocks look cheaper than
  they are. The ceiling exists so that each new theme capability has to justify its bytes.
  The eager set is the main stylesheet an application's build compiles, and the one the
  samples app and the docs site install before React renders. Any other pairing is its own sheet,
  loaded or emitted when it is selected ([theming.md](theming.md)).
- **The size budgets measure the published builds** the way a consumer's Vite bundles them,
  so they catch what a source-level law cannot: a dependency that stops tree-shaking, or
  the engine ending up in a production bundle. Framework fixtures report both the total and
  the cost above that framework's smallest native-control floor; request counts catch a split
  that preserves bytes but adds round trips. Each byte ceiling is a little above what it ships.
  Raising one requires its reason in the same commit. `pnpm size --why` attributes the bytes to
  packages.
- **The client-directive law checks both directions.** A missing `'use client'` breaks a
  React Server Components consumer's build. An unnecessary one pulls a module and everything
  it imports into the client bundle. `Icon` and `Sparkline` stay server components because
  of it. The law reads code with its comments removed, and it does not treat an object key
  named `document` or `window` as the global.
- **Dependencies are scoped per member.** The registry records which packages each member
  imports, so a consumer that vendors a member installs the packages its files import and no
  others. The d3 packages are the chart engine's, in `@polymorph/engine/charts`: every consumer
  installs them with the engine, and a bundle carries them only when it imports a chart (see
  [consuming.md](consuming.md)).

### Measured, not enforced

The cost of each borrowed substrate of the React vocabulary and the chart engine (Radix,
react-aria, d3 and the rest) on its own is recorded in
[`design/components/README-substrates.md`](../design/components/README-substrates.md). Each
figure is a single esbuild-and-gzip measurement. No test re-measures them. `pnpm size` bounds
what the fixture apps ship in total, not each substrate's share.

`pnpm performance` is the separate, on-demand browser measurement. It reports cold and warm paint
and settled time, update work and heap for a 250-row `DataTable` and a 10,000-item `VirtualList`,
plus a `VirtualList` scroll. These numbers vary with the host, so they are recorded under
`.local/performance/` and are not part of `pnpm gate`. Real-user monitoring belongs to the
consuming product, which owns the network, data, routes and devices its users actually meet.

On the web the chart tier is drawn as SVG and sized for dashboard scale, on the order of a
thousand points per series. `ScatterChart`'s nearest-point lookup is a linear scan for that
reason. For larger data, the app should aggregate in its data logic. A different renderer is
not the answer. This is a stated design target, not a tested limit.

### The development loop

The repository's own commands are tuned for repeat runs. The details are in
[verification.md](verification.md).

- `pnpm typecheck` ([`scripts/typecheck.mjs`](../scripts/typecheck.mjs)) runs every
  project's `tsc --noEmit` concurrently, each with an incremental build-info cache under
  `node_modules/.cache/tsbuildinfo/`, beside `vue-tsc` for the Vue packages, `svelte-check`
  for the Svelte packages and `ngc` for the Angular packages.
- `pnpm lint` ([`scripts/lint.mjs`](../scripts/lint.mjs)) runs ESLint, Stylelint and
  Prettier concurrently. ESLint and Prettier use their caches under `node_modules/.cache/`.
  ESLint's cache directory is named for a hash of the rules' sources, the design files they
  read and the configuration, so an edit to a rule starts a cache of its own
  ([verification.md](verification.md)).
- `pnpm test` caps Vitest at half the machine's cores (`maxWorkers: '50%'` in
  [`vitest.config.ts`](../vitest.config.ts)), because more workers than that make the suite
  slower, not faster.
  The pure-logic project shares module state between files (`isolate: false`). The
  browser projects keep full isolation so pointer state cannot leak between test files.
- A fresh checkout has none of these caches, so its first run is a full one.
