# AppShell (archetype)

`transitionKey` and `pending` opt the main content region into the shared page
fade and foreground navigation ribbon. They do not key or replace the page's
children, and shell navigation stays visible during arrivals. See
[page transitions](../conventions/page-transitions.md) for the application provider.

The application frame: topbar, collapsible sidebar, content region. It owns the
`--pm-shell-*` pattern-scope namespace. Those tokens exist exactly when an AppShell
is mounted, are declared on its root, and may be referenced only by files listed in
`packages/rules/scoped-token-owners.json` (red rule 6).

## Anatomy

```
[root — grid: banner? / sidebar | (topbar / content)]
  [skip link → #content]
  [banner? — a row across the frame]
  [sidebar <nav>]
    [head row: brand slot? + collapse toggle]
    [nav slot — AppShell.NavItem list] [footer slot?]
  [handle? — role="separator" on the sidebar's end edge, with resizable]
  [topbar <header>?]
    [leading slot (breadcrumbs/search…)] [trailing slot (actions, user…)]
  [content <main id="content">]
    — hosts pages (ListPage etc.)
  [dock? — floating layer over the content cell, pinned to its foot]
```

With `navigation="top"` the parts and their document order are the same. At frame widths the
sidebar `<nav>` is laid at the start of the top row instead of down the frame's start, and the
topbar continues the row (§Navigation on top). With `compactNavigation="bar"` they are the same
too: below the drawer breakpoint the `<nav>` is a row of its own at the frame's foot, under the
content region, in place of the drawer (§The bar on a phone).

`ToastHost` wraps the shell, and the shell does not hold the toast viewport. The viewport sits
outside `<main>`, because the content region plays the page transitions, and outside any error
boundary, so a boundary's fallback can still raise a notice (`toast.md`). In Vue, Svelte, Solid
and Angular, `Toast.Viewport` takes `ToastHost`'s place, mounted once beside the shell.

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `sidebar` | `ReactNode` | required | nav content (vocabulary) |
| `navigation` | `'rail' \| 'top'` | `'rail'` | where `sidebar` is drawn at frame widths: down the frame's start, or along its top row before the topbar's slots (§Navigation on top). Below the drawer breakpoint both are the same drawer |
| `compactNavigation` | `'drawer' \| 'bar'` | `'drawer'` | what the navigation is below the drawer breakpoint: the drawer the topbar's `menu` button opens, or a bar of the NavItems along the frame's foot (§The bar on a phone). The bar is drawn only when the rail is one to five NavItems and has no `sidebarFooter`; any other rail is the drawer. At frame widths it changes nothing |
| `brand` | `ReactNode` | — | sidebar head slot |
| `sidebarFooter` | `ReactNode` | — | |
| `topbar` | `{ leading?: ReactNode; trailing?: ReactNode }` | — | |
| `banner` | `ReactNode` | — | one `Banner` (`banner.md`): the notice that holds on every page until its cause ends. It takes a row across the whole frame, above the rail and the topbar, and the frame under it shortens by its height |
| `dock` | `ReactNode` | — | a floating layer over the content region's foot, for an always-present control that *is* the product (a prompt, a player, a selection bar). A page with a dock leaves room at its foot. |
| `collapsed` / `defaultCollapsed` / `onCollapsedChange` | `boolean` | `false` | controlled or not |
| `resizable` | `boolean` | `false` | draws a handle on the rail's end edge at frame widths: a drag sets the rail's width, within the rail's bounds, the arrow keys step it, and a press or Enter folds the rail and opens it again through `collapsed` (§The rail's handle). The width lasts for the shell's life. With the navigation on top, in the drawer and in the bar no handle is drawn |
| `children` | page content | required | |
| `contentLayout` | `'full' \| 'page'` | `'full'` | `'full'` gives the content region to a page archetype, which brings its own measure and insets. `'page'` is for a screen composed directly from controls with no archetype around it. The shell wraps `children` in a bounded, centred reading surface: max-inline-size `calc(var(--pm-space-10) * 16)`, padding `--pm-space-8`, stepping to `--pm-space-6` below a `40rem` region and its inline padding to `--pm-space-5` below a `28rem` region, as a page archetype's does |
| `transitionKey` / `pending` | `string` / `boolean` | — / `false` | the page-transition opt-in described at the top of this spec. The key identifies the displayed page and restarts the arrival fade without keying or remounting `children`. `pending` reports foreground loading to the shared ribbon |
| `messages` | `{ primaryNavigation: string; expandSidebar: string; collapseSidebar: string; closeNavigation: string; openNavigation: string; skipToContent?: string; resizeSidebar?: string }` | English | the names of the landmark and the navigation controls, desktop and mobile, the skip link's text *(the localization seam: the skip link is the first thing a keyboard user meets on every page, so a host must be able to translate it)* and the name of a resizable rail's handle. The five navigation names go together. `skipToContent` and `resizeSidebar` are optional only so an existing host keeps compiling. A localized host passes all seven |

Attributes on root: `data-collapsed?`, `data-navigation="top"?`, `data-bar?` (the bar is the
phone's navigation: `compactNavigation="bar"` and a rail that fits it), `data-resizing?` (while a
drag or a key held on the rail's handle changes the rail's width). On the handle:
`data-state="dragging"` while a drag moves it. The vocabulary sets it from the pointer interaction
it owns, as SplitPane does. At rest the attribute is absent.

Localized hosts supply `messages` with `primaryNavigation`, `expandSidebar`, `collapseSidebar`,
`closeNavigation` and `openNavigation`. These labels cover the desktop and mobile navigation
controls. If omitted, the component's English defaults apply: "Primary", "Expand sidebar",
"Collapse sidebar", "Close navigation", "Open navigation", "Skip to content" and "Resize
sidebar".

## Routing

The shell is the frame around the app's router, not a page. The app mounts it once, at its root
route, and the router renders the current route's page as the shell's `children`. A page is a
page archetype (ListPage, DetailPage, FormPage, SettingsPage, Dashboard) with nothing between the
shell and it, because the archetype owns the page's heading, measure and load states. A route
composed directly from controls sets `contentLayout` to `'page'` while it shows. The shell stays
mounted while the route changes, so the rail keeps its collapse and its scroll.

In development the shell warns once when either choice is missed. Under `'page'` a page archetype
is inset twice. Under `'full'` with no page archetype, a member that draws a box, or a line of
text, lies against the content region's left or right edge with no inset; a bar across the region,
an overlay and a region that pans are passed over. The layout measure reports the same screen as
`page-edge` (`docs/verification.md`).

- `transitionKey` is the route's location (its pathname), so each arrival replays the page fade.
- `pending` is the router's own pending state, so a route that loads data shows the ribbon.
- Each NavItem has an `href` and `onNavigate`, and a Breadcrumbs in the topbar takes the same
  `onNavigate` (`link.md` §Routing): a click routes, and a click with a modifier key opens a tab.
  An app that gives its router once to `PageTransitions` (`onNavigate` there,
  `design/conventions/page-transitions.md`) writes only the `href`, and a NavItem's own
  `onNavigate` still wins.
- `current` marks the item whose route is showing. The shell does not read the location, because
  which routes an item covers is the app's routing decision.
- A new `transitionKey` closes the small-viewport drawer. The drawer is the rail, and the reader
  has chosen a page from it. On iOS and Android the drawer closes the same way.
- A new `transitionKey` starts the new page at its top. The content region is the frame's scroll
  container, so a router's scroll restoration, which scrolls the window, does not reach it, and
  without this a page would open part-way down, where the last one was left. The first page keeps
  the scroll the browser gave it.
- A new `transitionKey` moves focus to the new page and says its title, as §A11y describes. The browser does
  neither when the app's router changes the page, so focus would stay on the link the reader
  followed, or fall to the document when that link leaves it. The first page is not an arrival,
  because the browser loaded it, and a page that is `pending` arrives when it is drawn.

An app whose rail routes through `onSelect` with no `href` keeps working, but its rows cannot be
opened in a new tab. A route renders a page archetype either way.

## The title and the frame's bars

The page draws its title, and the frame's bars never do. Every page archetype opens with its own
heading, which a new page's arrival focuses (§A11y), so a title in the topbar would say it twice.
The topbar holds the app's `leading` and `trailing` slots and the drawer's `menu` button: a search
field, the way up from a page under another (Breadcrumbs), the account, the product's actions.

A topbar that holds nothing is not drawn, so no empty band runs across the frame. That is the
topbar of a frame given no `topbar` slot, at frame widths with the rail and on a phone with the
bar: the content region starts at the frame's top. With the navigation on top the topbar is drawn
whatever it holds, because it continues the navigation's row, and on a phone with the drawer it
holds the `menu` button. A slot is filled when it holds an element.

On a phone the topbar's actions draw their icons alone. In a window narrower than `30rem`, the
phone register's line, a Button or a SplitButton in either slot that draws an icon beside its label
draws the icon alone, square at its control height, so the slots and the `menu` button keep one
row. The label stays in the button as its name and shows as its name tip on hover and keyboard
focus (`button.md`, Folded labels). A Button with no icon keeps its label, because its words are
all it draws. The topbar sets `--pm-action-label: folded` and Button's recipe answers it, so the
first render from a server already draws the icons alone. An overlay opened from the topbar is
drawn outside it, so its Buttons keep their labels. The SwiftUI and Compose shells do not fold.

At the same line the leading slot gives up its room before the bar takes a second row. The topbar
sets `--pm-trail: folded`, and a Breadcrumbs in the slot draws the current page alone
(`breadcrumbs.md`). The slot asks for `--pm-space-9`, the menu button and one shortened crumb,
shrinks to that, and clips along the line, so words that still do not fit end at the slot and are
not drawn over the actions. What the slot holds beside the menu button narrows to the room the
button leaves: a field's value gives way (`input.md`) and a trail's crumbs narrow, so the slot does
not cut a field. The menu button and the trailing slot keep their widths. A bar whose actions leave
less than the leading slot asks for wraps.

iOS and Android follow the same rule. On iOS the shell's navigation bar holds the topbar's slots,
inline and untitled, and the navigation bar of the tab bar's root page is hidden when it holds
nothing. Without it, the band behind the status bar is the shell's `bg.app`, as a large-title
page's bar is clear at rest and covers what scrolls under it, so the page's content scrolls under
the band and not under the clock. A page pushed onto the shell's stack is under the system's
navigation bar, which draws Back and no title (`docs/native.md`). On Android the topbar is not drawn when it holds nothing, at
a tablet's width and on a phone with the bar.

```tsx
// The root route: the frame, mounted once (TanStack Router).
function Root() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const pending = useRouterState({ select: (state) => state.status === 'pending' })
  const navigate = useNavigate()
  const route = (href: string) => void navigate({ href })

  return (
    <AppShell
      sidebar={
        <AppShell.NavGroup label="Support">
          <AppShell.NavItem
            icon="inbox"
            label="Tickets"
            href="/tickets"
            current={pathname.startsWith('/tickets')}
            onNavigate={route}
          />
          <AppShell.NavItem
            icon="settings"
            label="Settings"
            href="/settings"
            current={pathname === '/settings'}
            onNavigate={route}
          />
        </AppShell.NavGroup>
      }
      transitionKey={pathname}
      pending={pending}
    >
      <Outlet />
    </AppShell>
  )
}

// A route: one page archetype, which owns the heading, the measure and the load states.
function Tickets() {
  const tickets = ticketsRoute.useLoaderData()
  return (
    <ListPage
      title="Tickets"
      empty={tickets.length === 0}
      emptyState={{ title: 'No tickets yet', description: 'New tickets arrive here.' }}
    >
      <TicketTable tickets={tickets} />
    </ListPage>
  )
}
```

[consuming.md](../../docs/consuming.md#routing) has the same shell with React Router.

## Navigation on top

`navigation="top"` draws the navigation the shell already has, `sidebar` with its NavItems and
NavGroups, as a row along the frame's top instead of a rail down its start. It is for a product
with a few first-level destinations that wants the content region to have the whole width.
There is no second way to describe the links: the same parts go in `sidebar` in either layout,
and a frame that does not pass `navigation` is unchanged.

- **The row.** At frame widths the sidebar `<nav>` is the start of the top row: the brand, then
  the items. The topbar fills the rest of the row with its `leading` and `trailing` slots, on
  the same surface and over the same lower edge, so the two read as one bar. The nav's column is
  as wide as its items need, and the topbar keeps at least the width of its own content. A row
  wider than the frame wraps its items onto a further line, as SectionNav does, so every
  destination stays on screen and the frame never scrolls sideways.
- **Below the drawer breakpoint** the row is the same drawer the rail becomes, opened from the
  topbar's `menu` button, with the brand in its head and the items down it. A phone has no room
  for a row of destinations beside the brand and the topbar's slots, and a row that scrolled
  sideways would hide destinations at its end, as Tabs' strip does. The drawer shows them all,
  with the group labels, and is the frame's phone presentation on every platform.
- **Groups** are flattened. A NavGroup's items join the row, its overline is removed as in the
  collapsed rail, and a rule (`border.subtle`, as Separator's vertical one) is drawn before each
  group that does not start the row. The group keeps `role="group"` and its `aria-label`. A group is not a
  Menu behind its label: `menu.md` holds a Menu to commands, and a destination in a Menu cannot
  be opened in a new tab or reached without a second press.
- **Items** are NavItems as in the rail, as wide as their glyph, label and count. Hover steps to
  `bg.subtle`, because the bar is on `bg.surface`, which is the rail's hover fill. The current
  item keeps the rail's treatment; under `nav.current: neutral` its fill is the neutral wash, the
  neutral fill one step from a surface. Content in `sidebar` that is not a shell part keeps its
  own layout: a Stack of NavItems stays a column, so the items go into `sidebar` directly.
- **`collapsed`**, `defaultCollapsed` and `onCollapsedChange` narrow a rail, and a row has no
  rail to narrow. The collapse toggle is not drawn, `data-collapsed` is not set and no item shows
  a tooltip. The value is kept, so a frame that returns to the rail draws the collapse it holds.
- **`sidebarFooter`** stays the nav's last part. In the row it follows the last item, and in the
  drawer it is the foot. UserCard is the rail's foot and has no place in a row, so a frame with
  the navigation on top puts the account in `topbar.trailing`, as a Menu behind an AvatarButton.
- **Landmarks and keyboard.** There is one navigation landmark, the same `<nav>` named
  `messages.primaryNavigation`, before the topbar in the document as in the rail layout. Tab
  reaches the items, the footer and then the topbar's slots, which is the order the row is drawn
  in. Each item is a tab stop, with no roving tabindex, as in the rail.
- **iOS and Android** draw their own frame whatever `navigation` says: the stack with its drawer
  (or the bar, §The bar on a phone) on a phone, and the split view or the rail beside the content
  on a tablet. Neither draws a row of destinations along the top of a wide window: Material has
  no such row, and iPadOS's tab bar at the top is a `TabView`'s, which would replace the split
  view an iPad's frame is. `packages/native/src/undrawn.ts` declares the field.

## The bar on a phone

`compactNavigation="bar"` draws the navigation the shell already has, the NavItems in `sidebar`,
as a bar along the frame's foot below the drawer breakpoint, in place of the drawer. It is for a
product with a few first-level destinations, which a phone reader expects at the bottom of the
screen. There is no second way to declare the destinations: the same NavItems, directly in
`sidebar` or in NavGroups, are the rail at frame widths and the bar on a phone. A frame that does
not pass `compactNavigation` is unchanged.

- **Which rails become a bar.** The bar holds one to five NavItems. Five is the most a phone's
  width gives cells wide enough for their labels, and it is the most Apple's tab bar and
  Material's navigation bar hold. A rail with more, or with a `sidebarFooter`, is the drawer on a
  phone whatever `compactNavigation` says, so a phone never loses a destination or the account. A
  frame with eight or twelve destinations keeps its drawer: eight cells on a 375px window are
  47px each, and a "More" cell would put the rest behind a second press and give "where am I" two
  answers, which is why a destination is never in a Menu (§Navigation on top).
- **What the bar leaves out.** `brand` is the rail's head, and a bar has no head, so a phone with
  a bar does not draw it; a phone with the drawer draws it only inside the open drawer. A
  `sidebarFooter` has no place in a bar, which is why a rail with one stays a drawer. A frame
  that wants the bar puts the account in `topbar.trailing` (a Menu behind an AvatarButton), as a
  frame with the navigation on top does, or makes it a destination. `collapsed` narrows a rail,
  and a bar has none: the toggle is not drawn and the value is kept.
- **The bar.** A row of its own at the frame's foot, under the content region, on the topbar's
  surface with the topbar's border along its top edge. Each item is an equal cell: its glyph over
  its label in `text.xs`, on one line, ending in an ellipsis when it does not fit. The current
  item keeps the rail's treatment, with the neutral wash under `nav.current: neutral`, as along
  the top. An inverse rail draws the bar in the inverse tone too. An item's `end` (a count or a
  dot) sits at its glyph's top end, and is read with the item's label. The items go into
  `sidebar` directly or in NavGroups, as with the navigation on top: a NavGroup's items join the
  bar, its overline is removed, and the group keeps `role="group"` and its name. A Stack around
  the items keeps its column.
- **The topbar** keeps its slots and loses its `menu` button, because there is no drawer.
- **What sits above the bar.** The bar is a row of the frame, not a layer over the page, so the
  content region ends where the bar starts: a page's last line, ConversationPage's composer and
  the `dock` sit above it. On iOS and Android a Toast the app places over the shell's content sits
  above the bar. On the web the toast viewport is outside the frame (§Anatomy), at the window's
  foot, and covers the bar until the toast leaves.
- **The on-screen keyboard** covers the bar, as it covers a phone's own bars. The bar does not
  rise with it, and a page pads for the keyboard only.
- **The home indicator.** The bar adds the bottom safe-area inset to its own padding, as every
  surface fixed to a screen edge does (`docs/layout.md`).
- **Wide windows.** The bar is a phone's form. From the drawer breakpoint up the frame draws the
  rail, or the row with `navigation="top"`, exactly as without `compactNavigation`. A window that
  crosses the breakpoint changes form, and the current item stays current in both.
- **Landmarks and keyboard.** The bar is the same `<nav>`, named `messages.primaryNavigation`, in
  the same place in the document, before the topbar and the content region. Each item is a link,
  or a button with no `href`, and a tab stop, with `aria-current="page"` on the current one. It is
  not a tab list: each item navigates, and a tab list switches panels in place (`tabs.md`).
- **iOS** draws the bar as the system's tab bar: a `TabView` with one tab per NavItem, its glyph
  and label, the current one selected, in the pairing's tint (`docs/native.md`). The shell's
  content is in the current tab's navigation stack, and each tab keeps its own stack when the
  reader moves between them. A NavItem's `end` is not drawn there, because the system's badge
  takes a number or a word and `end` is a view. A regular width class draws the split view.
- **Android** draws it as Material's navigation bar inside the pairing's Material bridge: each
  NavItem a `NavigationBarItem`, its `end` the item's badge, Material's indicator in
  `selection.bg` behind the current glyph. From a 48rem window the rail is drawn.

## The rail's handle

`resizable` draws a handle on the rail's end edge, so a reader sets how wide the rail is: wider
for long names, narrower for more of the page. It is the collapse toggle's companion, not a second
collapse: a press on it folds the rail as the toggle does. A frame that does not pass `resizable`
is unchanged.

- **Where it is drawn.** At frame widths with the rail layout. With the navigation on top there is
  no rail, and below the drawer breakpoint the rail is the drawer or the bar, which keep the rail's
  own width, so no handle is drawn there.
- **A drag** sets the rail's width, and the edge follows the pointer from where it went down. The
  width stays between `--pm-shell-sidebar-width-min` and `--pm-shell-sidebar-width-max` (Pattern
  tokens): seven eighths of the rail's width, where a row's label still shows a word beside its
  glyph and count, and twice it, at most half the window, so the page keeps the larger share. A
  window that narrows draws the rail at the most it allows, and the width comes back when the
  window widens. The column does not ease while it is dragged (Motion).
- **A press** that the pointer does not move past a few pixels (the slop in the engine's
  `rail-resize.ts`) folds the rail, and on a folded rail opens it, as the collapse toggle does: it
  sets `collapsed`, so a controlled shell hears `onCollapsedChange` and stays where its caller
  holds it. A drag toward the end of a folded rail opens it at the width the pointer gives, at
  least the least; a drag toward its start does nothing.
- **Keys.** The handle is a tab stop after the rail and its foot. SplitPane's keys move it: the
  arrow toward the rail's end widens it and the other narrows it, by 2 of 100 of the frame's width,
  PageUp and PageDown by a tenth, and Home and End go to the least and the most. The arrows follow
  the writing direction. Enter folds and opens the rail, as a press does; it is the WAI
  window-splitter's collapse key, which SplitPane does not wire because its panes cannot be
  hidden. On a folded rail the keys that narrow do nothing, and a key that widens opens it.
- **The width lasts for the shell's life.** The shell holds it while it stays mounted under the
  app's router, through folding and opening, and a new mount starts at the rail's own width. No
  prop sets the width and no callback reports it: a width in pixels passed from application code
  is a length in app code, which the red rules refuse, and nothing the shell draws needs one.
- **iOS and Android** keep the platform's own sidebar, which a reader does not drag: iPadOS's
  split view draws its sidebar column at the shell's rail width, and Android's rail keeps it, as a
  Material navigation rail or drawer keeps a fixed width. Each still folds through `collapsed`.
  `packages/native/src/undrawn.ts` declares the field.

## Pattern tokens (declared on root — the shell's own decision surface)

| Token | Value | (std/compact/comfortable) |
| --- | --- | --- |
| `--pm-shell-topbar-height` | `calc(var(--pm-space-7) + var(--pm-space-6))` | 56 / 48 / 64 |
| `--pm-shell-sidebar-width` | `calc(var(--pm-space-10) * 2 + var(--pm-space-7))` | 224 / 192 / 256 |
| `--pm-shell-sidebar-width-collapsed` | `calc(var(--pm-space-7) + var(--pm-space-5))` | 48 / 42 / 54 |
| `--pm-shell-sidebar-width-min` | `calc(var(--pm-shell-sidebar-width) * 7 / 8)` | 196 / 168 / 224 |
| `--pm-shell-sidebar-width-max` | `min(calc(var(--pm-shell-sidebar-width) * 2), 50vw)` | 448 / 384 / 512, at most half the window |

The last two bound a resizable rail (§The rail's handle). The width the reader gives it is data,
not a decision: the member writes it on the root as `--pm-app-shell-rail`, in pixels, which the
stylesheet declares as the rail's own width until the member writes one, as SplitPane writes its
ratio. The rail is drawn at that width within the two bounds.

The tokens are density-scoped by construction (they are space arithmetic), so a compact
theme gets a tighter frame with no extra declarations. Consumers (this file's CSS and
ListPage's sticky offsets) reference the tokens, never the arithmetic. Changing the topbar
height is a one-line edit to the shell's stylesheet (`pnpm proof` makes exactly that change;
see `docs/verification.md`).

Four more shell tokens are **emitted by the theme**, not declared here:
`--pm-shell-topbar-bg`, `--pm-shell-rail-bg`, `--pm-shell-topbar-border`,
`--pm-shell-rail-border`. Region surfaces are theme data. The derivation puts the topbar on
`bg.surface` and the rail on `bg.subtle`, and gives a flat theme `border.default` edges
where a shadowed theme keeps `border.subtle`. The shell consumes them and never re-derives
them.

What the rail is drawn on is the system's choice, `overrides.shell.rail`, which the theme writes
as the flag `--pm-shell-rail`. `subtle` is the default. `surface` points `--pm-shell-rail-bg` at
`bg.surface`, and a row's hover steps to `bg.subtle`. `inverse` draws the rail in the inverse
tone: the theme declares the other mode's colour roles on the rail's own element
(`[data-member="app-shell"] > nav`), as `[data-tone="inverse"]` does on a region, with
`color-scheme` and the shell's references declared again there, so the rail's fill, text, icons,
washes, borders, focus ring and current item all take the other mode's values. No renderer's
markup changes for it. The row along the top (`navigation="top"`), and its drawer below the
breakpoint, keep the page's tone, because the row continues the topbar. The rail's handle and the
tooltips of a collapsed rail are outside the rail and keep the page's tone too. The topbar has no
such choice.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| root | grid: `var(--pm-shell-sidebar-width) 1fr` (collapsed: `-collapsed` width) · the topbar's row is `auto`, so a topbar that is not drawn takes no height · height `100dvh` *(not `100vh`: on phones `100vh` includes the collapsed browser chrome, which puts the shell's bottom edge behind the URL bar; see `docs/layout.md`. It uses the fallback pattern: a `100vh` base, with the `100dvh` override inside an `@supports (height: 1dvh)` gate, so engines without `dvh` still get a full-height shell. Two same-property lines side by side would be collapsed by a deduplicating minifier)* · bg `var(--pm-texture-page) var(--pm-bg-app)` *(the substrate carries the theme's texture, `none` where ornament says so)* |
| sidebar | bg `--pm-shell-rail-bg` · text `--pm-text-primary` · border at the inline end `1px solid --pm-shell-rail-border` · padding `--pm-space-4` · row gap `--pm-space-2` *(region surfaces from the shell tokens above; the text colour is the rail's own, so text a slot writes with no colour follows an inverse rail)* |
| sidebar, drawer | below `48rem` with the drawer: fixed over the frame at the inline start, full height, `--pm-shell-sidebar-width` wide · `z-index --pm-z-shell` · shadow `--pm-shadow-transient` · closed: hidden, and moved its own width past the inline start, past the left edge in a page read left to right and past the right edge in one read right to left, so it slides in from the side it is pinned to · open: in place |
| rail head | min-height `--pm-shell-topbar-height` · align center · gap `--pm-space-2` · holds the brand slot (`flex: 1`) and the collapse toggle · **collapsed:** stacks to a column · **on Android**, a brand wider than the room beside the toggle takes a line of its own and the toggle sits at the end of the line under it, so the brand is drawn whole where Compose would cut it |
| brand row | inside the head · `flex: 1` · align center · padding-x `--pm-space-3` · **collapsed:** centred, no inset |
| topbar | min-height `--pm-shell-topbar-height` · not drawn when it holds nothing, at frame widths with the rail and on a phone with the bar (§The title and the frame's bars) · bg `--pm-shell-topbar-bg` · border-bottom `1px solid --pm-shell-topbar-border` · shadow `--pm-shadow-raised` · padding-x `--pm-space-6`, `--pm-space-5` in a window narrower than `28rem`, the page's own inline padding there, so the menu button and the page's title start on one line (shell scope — never `--pm-page-*`, which belongs to page archetypes) · slots split `justify: between` · `--pm-action-label: folded` in a window narrower than `30rem`, so a labelled action with an icon draws its icon alone, and `--pm-trail: folded` at the same line, so a trail in the leading slot draws the current page alone; there the leading slot is `flex: 1 1 var(--pm-space-9)`, one line, clipped along it, what it holds beside the menu button has `min-inline-size: 0`, and the trailing slot does not shrink (§The title and the frame's bars) |
| content | `<main>` · `overflow-wrap: break-word`, so a word wider than the region breaks where it would overflow, and no member's text minimum shrinks to one letter as `anywhere` would make it · `tabindex="-1"` only while it holds the focus the skip link or a page change moves into it, so a click on the page's empty space leaves focus on the document, and no ring when it has that focus (a ring around the whole region adds no information; the page's heading, focused the same way, has none either) · bg `var(--pm-texture-page) var(--pm-bg-app)` · scroll container (`overflow-y: auto`); default attachment keeps the texture still while the page scrolls · `position: relative` *(the region is the containing block of what it scrolls, so an absolutely positioned box in a long page, such as text a member hides from the eye, scrolls with the region and never makes the document scroll under the frame)* · `container-type: size` *(container-first responsiveness, `docs/layout.md`: this is the region the page archetypes measure. It has to be an ancestor of the page, because the nearest ancestor container answers a container query, and a page cannot query its own width. The shell knows how much room is left after the rail. Below the drawer breakpoint, with the rail gone, that is the whole window. See `list-page.md` §In a narrow region. It contains both axes, so a page reads the region's visible height as `100cqb`: DetailPage's aside that stays in view is never taller than it (`detail-page.md`). The region's height is its grid row's, never its content's, so containing its block size changes nothing it draws)* |
| collapse toggle | Button `ghost/neutral/sm iconOnly` `icon="previous"`/`"next"` (by state) `label="Collapse sidebar"/"Expand sidebar"` — **the rail head, beside the brand** *(the foot is where the account lives, and a control that resizes the rail belongs beside the mark it resizes. It renders with or without a brand, because the rail can always be narrowed, so the control is anatomy, not content. Below the drawer breakpoint it is `display: none`, because a rail shown as a sheet has nothing to collapse.)* |
| banner | a grid row of its own (`auto`) above the rail and the topbar, spanning both columns. It is in the grid and not over it, so the rail and the content region keep the whole of what is left and nothing scrolls under it. Without a banner the row has no height. The small-viewport drawer opens over it, as it does over the topbar. In SwiftUI and Compose the row is the frame's first, above the platform's navigation and inside the top safe area |
| dock | shares the content cell (`grid-area: content`) · `align-self: end` · centred · padding `0 --pm-space-6 --pm-space-5`, the inline padding `--pm-space-5` in a window narrower than `28rem` · `z-index --pm-z-raise` · `pointer-events: none`, children `auto` *(It shares the cell instead of taking its own row, so the page keeps its height, the layer floats over it, and a collapsing rail re-centres it automatically. It is not a child of `<main>`, because an absolutely positioned child of a scroll container scrolls with it, and a dock must not scroll away.)* |
| announcer | a `role="status"` region after the content region, visually hidden (`conventions/a11y.module.css`), empty until the first page change |
| skip link | visually hidden until `:focus-visible`; then a `--pm-bg-surface` chip, `text.sm` `--pm-accent-text`, inset `--pm-space-3`, ring per conventions §4 |
| root, resizable | from `48rem`, with a handle: the rail's column is `clamp(--pm-shell-sidebar-width-min, --pm-app-shell-rail, --pm-shell-sidebar-width-max)` · folded, the collapsed width, as without the handle · `data-resizing`: no transition on the column or the rail's padding, and no text selection |
| handle | `resizable`, from `48rem` with the rail layout: in the sidebar's grid area at its end, `--pm-space-2` thick, reaching `--pm-space-1` past the edge, so it straddles it · `z-index --pm-z-raise`, above the content region · cursor `col-resize` · `touch-action: none` · not drawn below `48rem` |
| handle line | a 1px pseudo over the rail's end border, full length, transparent at rest, so the border is the line · colour transitions `--pm-motion-duration-control` × `--pm-motion-easing-standard` |
| handle hover | line `--pm-border-strong` |
| handle dragging / focus | line `--pm-accent-bg`, widened to 2px to show the handle is active, as SplitPane's divider |
| handle hit area | a pseudo `--pm-control-height-sm` wide, from `--pm-space-1` inside the rail into the content region's padding, full length *(SplitPane's 24px floor; it starts short of a folded rail's glyphs, so it takes none of their presses)* |
| handle focus | the shared focus ring (conventions §4), on the handle |
| bounds probes | two boxes, `position: absolute`, `visibility: hidden`, as wide as `--pm-shell-sidebar-width-min` and `-max`: the engine draws each in the frame for as long as it takes to read its width, because a script names no shell token |
| root, print | `@media print`: the frame is a block as tall as what it holds, and the content region grows to the page, keeping its inline containment and dropping its block containment, so nothing is cut at the height of the screen · the rail, the topbar, the banner, the dock, the rail's handle and the drawer's scrim are not drawn, because they are the app's controls around the page and a printed page is its content · backgrounds are left to the browser's print setting |
| root, navigation on top | from `48rem`: rows `banner` / `sidebar topbar` / `content content`, columns `auto minmax(min-content, 1fr)` |
| root, bar | below `48rem` with `data-bar`: rows `banner` / `topbar` / `content` / `sidebar`, one column |
| sidebar, bar | below `48rem` with `data-bar`: in the grid, not fixed, and visible · a row · padding `--pm-space-1` `--pm-space-2`, with `env(safe-area-inset-bottom, 0px)` added below · bg `--pm-shell-topbar-bg` · border-top `1px solid --pm-shell-topbar-border` · no end border · the head and the foot are not drawn · the nav slot is a row of equal cells, not a scroll container · a NavGroup draws no box of its own and its label is not drawn |
| nav item, bar | an equal cell (`flex: 1 1 0`) · a grid of the glyph's row over the label's, centred · row gap `--pm-space-1` · padding `--pm-space-1` · min-height `--pm-control-height-lg` · label `text.xs` at the label weight, one line, ellipsis · `end` in the glyph's row, at its top, `--pm-space-7` past the cell's centre |
| sidebar, navigation on top | from `48rem`: a row, centred · padding `--pm-space-2` block, `--pm-space-4` at the start, none at the end · bg `--pm-shell-topbar-bg` · border-bottom `1px solid --pm-shell-topbar-border` · shadow `--pm-shadow-resting` · no end border · `overflow: visible`, so the last item's focus ring is not cut where a system draws the ring outside the edge · the head drops its min-height and the collapse toggle, and takes no room without a brand · the nav slot wraps, and is not a scroll container |

## AppShell.NavItem

Nav items are not ghost Buttons. Button centres its content and takes no alignment prop
**by design** (see `components/button.md`), so a stretched Button cannot be a nav row: the
glyph would shift with the label's length. Under the promotion rule (escape-hatch pressure
on a recurring need ⇒ canonize), the shell owns its item, as ListPage owns its slots.

```
[NavItem root <button> | <a href>]  [icon?]  [label]  [end slot?]
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `icon` | `IconRole` | — | strongly conventional, because a glyph is what a collapsed rail shows; a row without one shows its label's initials there |
| `label` | `string` | required | the accessible name in every mode |
| `current` | `boolean` | `false` | exactly one current item per rail |
| `href` | `string` | — | the root swap (`link.md`): with an `href` the row *is* an `<a>`, so middle-click, copy-link and the browser's status bar work. A rail of buttons cannot be opened in a new tab |
| `onNavigate` | `(href: string) => void` | — | the routing seam (`link.md` §Routing), on a row with an `href`: a click the browser would follow in this tab goes to `onNavigate(href)` instead of the browser, and a click that opens a tab or a window stays the browser's. An app with its own router gives every row an `href` and this |
| `onSelect` | `() => void` | — | a callback for a rail of buttons, which routes in JavaScript with no `href`. It also fires on every click of a row with an `href`, a click that opens a new tab included, so a router uses `onNavigate` there |
| `end` | `ReactNode` | — | Badge by convention: a count (`count`) or a dot (`dot`, with its words), read with the row's label |

Attributes: `data-current?`. Root is a real `<button>`, or an `<a>` when `href` is given.

**Recipe**: start-aligned by construction (`justify-content: flex-start`), full rail
width, height `--pm-control-height-md`, padding-x `--pm-space-3`, gap `--pm-space-3`,
radius `--pm-radius-md`, label `text.sm` at the label weight `--pm-text-label-weight`
(conventions §6; current or not), truncating with an ellipsis, icon `md`:

| State | Tokens |
| --- | --- |
| rest | bg transparent · label `--pm-text-secondary` · icon `--pm-text-muted` |
| hover | bg `--pm-bg-surface` · label `--pm-text-primary` · icon `--pm-text-secondary` *(not `bg.subtle`: the rail itself sits on it, so hover steps up to the surface level in both modes)* · on a rail on the surface (`--pm-shell-rail: surface`), bg `--pm-bg-subtle`, as along the top · under `--pm-nav-current: neutral`, no fill, the label and icon colours alone |
| active | hover colours + press-feedback |
| current | bg `--pm-selection-bg` · label + icon `--pm-selection-text` · `aria-current="page"`; hover on current changes nothing (selection outranks hover, as in Table) *(the current item is a selection, not a stuck hover)* |
| current, `solid` | the system's `nav.current: solid` (the flag `--pm-nav-current`): bg `--pm-accent-bg` · label + icon `--pm-accent-contrast`, as a solid Button |
| current, `neutral` | the system's `nav.current: neutral`: label + icon `--pm-text-primary` · bg `--pm-bg-raised` on the rail's `bg.subtle` (SegmentedControl's checked segment on its track), `--pm-neutral-subtle` on a surface: a rail on the surface, the bar on a phone and the row along the top *(in light mode the only neutral fill one step from the rail or a surface is the hover's, so hover takes no fill under this value)* |
| focus | ring per conventions §4; on the current item the ring lies inside the fill with a gap, in the current label's colour (§4, inside a fill) |

Under every `nav.current` value the current item is the only filled row and `aria-current`
names it, so current is not said by colour alone; forced colours frame it in `Highlight`.

Colour transitions `--pm-motion-duration-control` × `--pm-motion-easing-standard`. No
per-item entrance motion, because rails do not animate their nav.

**Collapsed** (keyed off the shell's `[data-collapsed]`, no NavItem API): the icon centres
in the rail, the label and `end` become visually hidden (not unmounted, so the accessible
name persists), and the hit target stays full-width. A collapsed item shows its label in a
Tooltip to the right. Screen readers already have the accessible name. The tooltip gives
sighted pointer users the word the glyph lacks. It appears only while collapsed, because a
tooltip that repeats a visible label is the standard tooltip misuse. A row with no `icon`
shows its label's initials in the glyph's place, by Avatar's rule (`initialsOf`: "Web
dashboard" is WD), in the glyph's colours, so it is not an empty tile. They are hidden from
assistive technology, because the label names the row, and the open rail does not draw them.

### AppShell.NavGroup

A rail serving several page archetypes outgrows a flat list, so the group label is shell
anatomy, using the shared section-heading recipe (SettingsRow.Group's overline). Common
sidebar designs agree: a rail is grouped sections, not a flat list.

```
[NavGroup { label: string, children: NavItem[] }]
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `string` | required | the section's name: the overline, and the group's `aria-label` |
| `children` | `ReactNode` | required | NavItems |

*(The prop is `label`, not `title`, because NavItem calls the row's text `label`, and a
group in the same rail using another word would give one component family two words for
one thing.)*

| Part | Tokens |
| --- | --- |
| group | column · gap `--pm-space-2` |
| label | `text.xs` quartet in the overline case (`--pm-overline-case`) · `--pm-text-muted` · padding `--pm-space-4` `--pm-space-3` `--pm-space-1` (the top value is the space between groups. It sits on the label rather than the group so a group with no drawn heading does not reserve it. The first group's top value collapses) · border-inline 1px transparent (a NavItem's border, drawn in no colour, so the label's words start where a row's glyph and text do) |
| children | NavItems, unchanged |

The reference draws its group labels in sentence case. The house draws every section
heading one way, SettingsRow.Group's overline, which Dashboard.Panel also uses. A rail
whose headings differ from the settings screen's would look like a second design system in
the same product. The divergence from the reference is deliberate.

Collapsed: the label is hidden entirely, not visually hidden. A rail of glyphs needs no
invisible headings between them, and a clipped one would announce a section boundary the
eye cannot see. The group keeps `role="group"` + `aria-label={label}` so the structure
remains for assistive tech. It is named rather than headed, because a rail is not a
document outline, and an `<h2>` per section would put five headings above the page's one.
Fixture entries: one grouped rail expanded, the same rail collapsed. `requiredSelectors`
gains nothing (the label has no interactive states).

**Collapsible groups are out of scope** on purpose. The rail already collapses as a whole,
and two independent collapse mechanisms would give "where am I" two answers.

### AppShell.UserCard

Who the user is signed in as, at the bottom of the rail: a mark, two lines and an
affordance, matching the foot of the reference sidebar block.

```
[UserCard root]  [Avatar md]  [name / detail]  [end slot?]
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `string` | required | the first line. Avatar's initials and identity colour derive from it |
| `detail` | `string` | — required | the second line: an email, a role, or the workspace they are signed in to |
| `src` | `string` | — | falls back to initials, then to a glyph (Avatar's own fallback order) |
| `end` | `ReactNode` | — | the affordance at the row's end. A Menu by convention |

**Why canonized rather than composed.** Avatar + two lines + an affordance *can* be
written from existing members, but not well, for three reasons that are geometry rather
than taste:

- **The second line has no suitable style.** `Text`'s tone floor is `secondary` by design
  and its steps stop at `sm`, so a composed name and detail get the same size and nearly
  the same colour. That reads as two names, not a name and an address.
- **Nothing truncates.** In a 224px rail, minus a mark, a gap and the affordance, an email
  has about 120px. The rail's `overflow: hidden` then clips it mid-glyph, which is not an
  ellipsis.
- **It cannot handle the collapse.** Rail content the shell did not compose is clipped, so
  the application has to stop rendering a composed card at 48px. `WhatsNew` has to do
  this. A member does not.

The first two reasons are why it is not a composition. The third is why it belongs to the
shell in particular. It is `AppShell.UserCard` rather than vocabulary for NavItem's reason:
it has no meaning outside the rail, and inside it reads the shell's `[data-collapsed]`.

**It is not interactive.** The reference makes the whole row a dropdown trigger. Here the
affordance is a slot, so the shell stays out of menu logic and the row's text stays
selectable. There are no rest/hover/press cells, and `requiredSelectors` gains nothing.

| Part | Tokens |
| --- | --- |
| root | flex row · gap `--pm-space-3` · align center · padding `--pm-space-2` `--pm-space-3` · radius `--pm-radius-md` · `min-inline-size: 0` (keeps the same left edge as every NavItem above it) |
| avatar | `Avatar` `md` (= `--pm-space-7`, 32) · unlabelled, because the name is beside it in every mode (clipped when narrow but still in the accessibility tree), so a label would repeat the name |
| name | `text.sm` quartet · `--pm-text-primary` · ellipsis, no wrap |
| detail | `text.xs` quartet · `--pm-text-muted` · ellipsis, no wrap (a step down in size *and* tone together, which a composition cannot reach) |
| end | inline-flex · `flex: none` |

Collapsed (no API, keyed off the shell): the row centres on its mark, the two lines are
**clipped** (the name remains for screen readers), and `end` is `display: none`. It is
removed rather than clipped, because a menu trigger one pixel wide is a tab stop whose
focus ring is off-screen. This is the drawer's `visibility: hidden` reasoning, applied one
level down.

Collapsed state: brand and footer rows stay. Slot content other than shell parts must be
composed to handle collapse. The demo product shows this: `WhatsNew` renders nothing at
48px, while the UserCard beside it needs no special handling. The brand is slot content
too. A wordmark is wider than the collapsed rail and the rail cuts it at both ends, so the
application passes a mark while the rail is collapsed, as the demo product and the
collapsed fixture entries do.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default | all slots stubbed | landmarks present |
| collapsed | `defaultCollapsed` | `data-collapsed`, grid uses collapsed width |
| resizable | `resizable`, the grouped rail with `UserCard` at its foot | a handle on the rail's end edge, a separator with the rail's width as its value; a drag widens the rail, a press folds it |
| no topbar slots | omit `topbar` | at frame widths the topbar is not drawn and the content starts at the frame's top; below the breakpoint it holds the `menu` button |
| minimal | sidebar + children only | — |
| with a banner | a warning `Banner` in `banner` | the banner spans the frame; the rail starts under it |
| counts in the topbar | two icon-only Buttons with capped counts side by side in `topbar.trailing` | each count reaches past its button's end edge, over the slot's gap and into the bar's padding (`button.md`) |
| actions in the topbar | an icon-only search, a Button with no icon, a Button and a SplitButton with icons, in `topbar.trailing` | below `30rem` the two with icons draw them alone, square, and keep their names; the Button with no icon keeps its label; one row. Above it every label shows |
| navigation on top | `navigation="top"`, three NavItems in `sidebar`, search and an action in `topbar` | `data-navigation="top"`; the items lead the topbar's row |
| navigation on top, grouped | `navigation="top"`, two NavGroups, the account Menu in `topbar.trailing` | the groups' items in one row with a rule before the second; the overlines gone, the names kept |
| drawer closed | the rail, at a window below the drawer breakpoint | the rail off screen; the topbar's `menu` button |
| drawer open | the grouped rail, `UserCard` and an info `Banner`, at a window below the breakpoint, with the `menu` button pressed | `data-drawer`; the rail over the banner, the topbar and the page |
| bar on a phone | `compactNavigation="bar"`, three NavItems in `sidebar` (one with a count), an action in `topbar` | `data-bar`; below the breakpoint the items in a row at the frame's foot, no `menu` button; above it the rail |
| bar on a phone, grouped | `compactNavigation="bar"`, two NavGroups of two and three items | `data-bar`; the five items in one row, the overlines gone, the names kept |
| bar on a phone, too many for it | `compactNavigation="bar"`, six NavItems in `sidebar` | no `data-bar` once the rail is counted: the drawer, because six do not fit |
| nav item rest | `<AppShell.NavItem icon="inbox" label="Inbox" />` | start-aligned |
| nav item current | `current` | `data-current`, `aria-current="page"` |
| nav item with end | `end={<Badge>3</Badge>}` | badge at row end |
| nav item collapsed | inside `defaultCollapsed` shell | label visually hidden, name intact |
| grouped rail | `NavGroup`s in `sidebar`, `UserCard` in `sidebarFooter` | labelled sections; the user at the foot |
| grouped rail collapsed | same, `defaultCollapsed` | group labels gone, user's lines clipped, account menu out of the tab order |
| nav group | `<AppShell.NavGroup label="Platform">` | `role="group"`, named; overline label |
| user card | name + detail + `end` | mark, two lines, affordance |
| user card, long | a name and an address that overrun the rail | both truncate with an ellipsis |

`requiredSelectors`: `[data-collapsed]`, `[data-current]`, `[data-navigation="top"]`,
`[data-bar]`, `[data-resizing]`, `[data-state="dragging"]` (the handle), `:hover`,
`:focus-visible` (skip link, toggle, nav items, handle).

The handle's value and bounds (`aria-valuenow`, `-min`, `-max`, in pixels, measured from the rail
as drawn) are written once the rail is drawn, and a drag or a key changes them. The fixture harness
cannot check them, so the contract and the resizing law (`@polymorph/conformance/app-shell-resize`)
do.

## Motion

Sidebar collapse: `collapse` pattern on inline-size (width), `--pm-motion-duration-surface`
× `--pm-motion-easing-standard`, with content reflowing alongside (grid transition). This is
the only animated structural change in the shell.

- Folding, the rows' labels, ends and the user card's text fade out over half the column's
  duration while each row keeps its open layout, so text is never squeezed. The column waits
  for them, then narrows, and each glyph and the avatar move to their folded places with it.
- Opening, the column widens at once, with each glyph and the avatar moving to their open
  places. The words fade in over the last half of its move, when it has most of its width.
- A rail drawn folded or open does not move on its first draw.
- Reduced motion: the words still fade, and the column, the glyphs and the avatar jump to their
  places when they would have started to move.
- At `none`: instant snap.
- The brand and the rail's head row change at once: a folded head stacks its mark above the
  fold button.
- A resizable rail's width does not ease while a drag or a held key changes it (`data-resizing`):
  the edge follows the pointer, and a transitioned column would lag behind it, as SplitPane's
  divider would. A press or Enter on the handle folds and opens the rail with the motion above,
  because the drag or the key has ended by the time the fold is drawn. The handle's line changes
  colour through `stateFeedback`'s timing, and nothing else of it moves.

## Icons

`previous`/`next` (toggle), `menu` (the small-viewport drawer: below a `48rem`
viewport the rail leaves the grid and becomes a drawer over the content, and the topbar
gains a `menu` button to open it; a new `transitionKey` closes it, §Routing).

## A11y

Landmarks: `<nav aria-label="Primary">`, `<header>`, `<main id="content">`. Skip link
first in DOM, a link named by its text (`messages.skipToContent`). The skip link moves focus into `<main>` and not only the scroll position: the
region takes `tabindex="-1"` for the move and gives it back when focus leaves it
(`focusFromScript` in the engine), so it is never a tab stop, and a click on the page's empty space
leaves focus on the document, where a page's own keys expect it. Collapse toggle is a real button with a state-dependent label. NavItem
carries `aria-current="page"` when current, and its visually-hidden label keeps the
accessible name in collapsed mode (the collapsed tooltip is for sighted pointer users,
not a second name).

**The drawer.** Below the breakpoint the topbar's `menu` button carries `aria-expanded`, and
`aria-controls` names the rail. Opening the drawer moves focus into the rail. While it is open,
the rail and the scrim are the only parts a reader reaches: the skip link, the banner, the topbar,
the content region and the dock are `inert`, so neither Tab nor a screen reader goes behind the
drawer. Escape closes it, unless a layer opened from the rail (a menu, a dialog) takes the key
first. Closing it returns focus to the `menu` button when focus was in the rail or nowhere. A window
that grows past the breakpoint closes the drawer, because the frame drawn there has no drawer and
an inert page would be unreachable. A window that narrows past it draws the rail closed, with no
slide, because the rail beside the page was not a drawer and nothing closes; the `menu` button is drawn exactly where the drawer exists, so
its box says which side of the breakpoint the window is on. There is no scroll lock: the content
region is the frame's only scroll container, and the scrim covers it.

**A new page.** A new `transitionKey` (§Routing) moves focus to the new page's `<h1>`, or to
`<main>` when the page has none. A screen reader reads the heading that takes focus. When focus
does not land on a heading, the polite `role="status"` region says the page's title instead: the
heading's text, or the document's title when there is no heading. Saying the title as well as
focusing the heading would read it twice. Focus stays where it is when it is already inside the
new page, because the page put it there or the reader's control is still on the page. It also
stays where the reader moved it while a `pending` page loaded: focus moves only when it is still
where it was when the page changed, or has fallen to the document. The heading and the region
take `tabindex="-1"` for the move and give it back when focus leaves them. The arrival waits a
frame, so the page is drawn and a drawer that closed for it has made the page reachable. The
first page is not an arrival, and a page counts as arrived only once its arrival has run, so a
page that starts loading in the frame after it changed still arrives when it is drawn
(`arriveAtPage` in the engine).

**The rail's handle.** The WAI window-splitter pattern, as SplitPane's divider: a focusable
`role="separator"` named by `messages.resizeSidebar`, `aria-orientation="vertical"`, and
`aria-controls` naming the rail. Its value is the rail's width in pixels, as drawn, and its bounds
are the least and the most an open rail is drawn at, measured from the recipe's tokens and kept
current as the rail and the window change size (`markRailHandle` in the engine). A folded rail's
value is its folded width, which is also its least. The arrow toward the rail's end raises the
value and the other lowers it, Home and End go to the bounds, and the arrows across the edge do
nothing (§The rail's handle). Enter folds and opens the rail, as a press does, and the collapse
toggle keeps its name and state. The handle comes after the rail in the document, so Tab reaches
it after the rail's foot and before the topbar.

```contract
role skip link
name skip from children
role sidebar navigation
role topbar banner
role content main
announces live:polite when default
role handle separator when resizable
attr handle tabindex=0 when resizable
attr handle aria-valuenow when resizable
attr handle aria-valuemin when resizable
attr handle aria-valuemax when resizable
attr handle aria-controls when resizable
attr handle aria-orientation=vertical when resizable
key ArrowRight increments on handle when resizable
key ArrowLeft decrements on handle when resizable
key ArrowUp nothing on handle when resizable
key Home decrements on handle when resizable
key End increments on handle when resizable
key Enter activates on handle when resizable
click activates on handle when resizable
```

## Agent

An agent reads whether the rail is collapsed and whether the navigation drawer is open below the
drawer breakpoint, and collapses and expands the rail. Both go through the shell's own collapse,
so `onCollapsedChange` reports an agent's change as it reports a person's, whether or not the
caller controls it. The rail has no width to change below the breakpoint, where it is a drawer,
or with the navigation on top, where there is no rail, so both actions refuse there, as the
collapse control is not drawn. The navigation's name (`messages.primaryNavigation`) names the
member.

Below the breakpoint an agent opens and closes the drawer. Each sets the drawer as a press on the
topbar's `menu` button does, so focus moves into the rail when it opens and back to the button
when it closes. Above the breakpoint, and below it where the phone draws the bar, there is no
drawer and the button is not drawn, so both actions refuse there.

An agent reads the application's destinations and goes to one. The application composes the
NavItems as children, so the shell holds no list of them: it reads them from its navigation in
the document, in document order, the foot's included. Each is a choice whose id is its `href`, or
its label when it has none, and whose label is its label. Two items that would share an id each
take their group's label and ` / ` before it (`Workspace / Settings`), and an id still shared
takes ` (2)` after it. An item the document marks disabled, a disabled control or one with
`aria-disabled="true"`, is a disabled choice. `current` is the id of the item marked
`aria-current`, or `null` when none is. `go` presses the item with its own click, so `onNavigate`
routes it, or the browser follows the link and the page the agent acts on is left, as for a
person's press. It refuses a disabled item.

The navigation is one element in the rail, along the top and in the drawer, so the destinations
read the same in all three. While the drawer is closed its items stay in the document, out of
sight, so an agent reads the same destinations and `go` presses an item without opening the
drawer. The page the item routes to brings a new `transitionKey`, which keeps the drawer closed.

An agent does not read or set a resizable rail's width. The width is the reader's, set with the
handle for the shell's life, and `collapse` and `expand` fold and open the rail at the width the
reader gave it, as a press on the handle does. The handle is no member, so the bridge lists
nothing for it.

The shell withholds its two controls, the collapse toggle and the drawer's button, so an agent
sees the shell where a person sees its frame. The members in the rail are listed whether the
drawer is open or not. Everything the slots hold (the rail's content, the topbar's slots, the
banner, the dock and the page) is the app's, and its members stay an agent's.

```agent
state collapsed boolean as root data-collapsed
state open boolean as root data-drawer
state destinations choices
state current id
action collapse sets collapsed calls onCollapsedChange
action expand sets collapsed calls onCollapsedChange
action open sets open when drawer closed
action close sets open when drawer open
action go id presses item
withholds contents
```
