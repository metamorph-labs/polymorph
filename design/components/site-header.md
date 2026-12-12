# SiteHeader

The bar at the top of every page of a public site: a marketing site, a docs site, a blog, a
pricing page. It holds the brand, which links home, the site's first-level links, and the
actions at its end, such as "Sign in" and "Get started". There is no substrate: a `<header>`
around a `<nav>` of links, with a Drawer for the links on a phone.

It is not AppShell. AppShell is an application's frame: a rail, a content region that is the
frame's scroll container, and one product's pages inside it. A SiteHeader is one bar above a page
the window scrolls, and the page under it is a Hero and sections, a guide or an article. A product
with both has a SiteHeader on its public pages and an AppShell once a person signs in. It is not
PageHeader or Hero either: those open a page with its `<h1>`, and a SiteHeader writes no heading,
so it sits above either and the one-opener rule (`polymorph/one-opener`) does not count it. It is
not Menubar, which holds an application's commands in menus. Every entry here is a page with an
address, and a group of pages is a disclosure, not a menu.

## Anatomy

```
[root <header>, the container its parts query]
  [bar]
    [menu: Button ghost/neutral iconOnly "menu"]?   — below the breakpoint, when there are links
    [brand <a href=home>]
      [mark?, aria-hidden]
      [name]
    [navigation <nav aria-label>]?                   — from the breakpoint up, when there are links
      [list <ul>]
        [item <li>] [link <a>: aria-current="page" on the current one]
        [item <li>] [trigger <button aria-expanded aria-controls>: label, chevron]
                    [panel <ul hidden?>]
                      [<li>] [item <a>: label, description?]
    [actions?]
  [Drawer side=start size=sm, title=name]            — while the menu button has opened it
    [<nav aria-label>]
      [<ul>] [<li>] [<a>]                            — a first-level link
             [<li>] [group label] [<ul aria-labelledby>] [<li>] [<a>]
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `string` | required | the site's name: the brand's words, the name of the brand's link home, and the drawer's title |
| `home` | `string` | `'/'` | the home page's address, which the brand links to. A site served under a path gives that path |
| `mark` | `ReactNode` | — | the site's mark, drawn before the name at the height of a large glyph: an `Image` or the site's own drawing. It is decorative, because the name beside it names the link, so it is hidden from assistive technology |
| `links` | `SiteHeaderLink[]` | required | the site's first-level links, in the order drawn. A link with `items` is a group. Empty draws the brand and the actions, and no menu button |
| `current` | `string` | — | the `id` of the link, or of the item in a group, whose section the reader is in. The app decides it, because which pages belong to a link is the router's knowledge: `Docs` is current on every page of the docs. A group whose item is current is marked as well. Without it, or with an id no link has, nothing is current |
| `actions` | `ReactNode` | — | the controls at the bar's end: a sign-in `Link`, one `Button`, a `ModeSwitch`. They stay in the bar at every width |
| `onNavigate` | `(href: string) => void` | — | the routing seam (`link.md` §Routing) for the brand and every link: a click the browser would follow in this tab goes to `onNavigate(href)` instead of the browser. Without it, the application's navigation given to `PageTransitions` takes the click, and with neither the browser follows the link |
| `sticky` | `boolean` | `false` | keeps the header at the top of the window while the page scrolls under it |
| `messages` | `SiteHeaderMessages` | English | the words the header writes itself (the localization seam), every key or none: the navigation's name ("Primary"), the menu button's ("Open navigation") and the drawer's close button's ("Close navigation"), AppShell's own three words |

```ts
interface SiteHeaderLink {
  id: string // stable: `current` and an agent name the link by it
  label: string
  href?: string // the page's address; a group has none
  items?: SiteHeaderLinkItem[] // given, the link is a group: a disclosure button and a panel of these
}

interface SiteHeaderLinkItem {
  id: string
  label: string
  href: string
  description?: string // a line under the label in the panel, saying what the page holds
}

interface SiteHeaderMessages {
  primaryNavigation: string
  openNavigation: string
  closeNavigation: string
}
```

Attributes: the root carries `data-sticky` with `sticky`. The current link and the current item
carry `aria-current="page"`, and a group whose item is current carries `aria-current="true"` on its
button. An open group's button carries `aria-expanded="true"`, and its panel loses `hidden`. The
rest state carries none of them.

**Why `current` is an id.** SectionNav takes the current page's `href`, because its items are the
sibling pages of one section and the current one is the page itself. A site's first-level link
stands for a whole section, so the app, which knows the section a page is in, names the link. An
id also reaches an item inside a group, which has no place in the bar of its own.

**One level of groups.** An item has no `items`. A group's panel is a list of pages, as a
disclosure navigation's is. A site whose second level needs a third is drawing a sitemap, which
is a page of its own (`SiteFooter`'s columns, or a docs site's guide list), not a header.

## Groups

A link with `items` is a group: a button that shows and hides a panel of links after it, as the
WAI-ARIA disclosure navigation pattern describes. It is not a Menu or a Popover. A Menu holds
commands, its items are `menuitem`s a reader moves through with the arrows, and a destination in
it cannot be opened in a new tab (`menu.md`). A Popover moves focus into its panel. Here focus
stays on the button, the panel follows it in the document, and Tab goes from the button into the
panel's links and on to the next link of the bar.

- **One open at a time.** Opening a group closes the one that was open.
- **What closes it.** A second press on its button, Escape, a press anywhere outside the group,
  focus moving to an element outside the group, and a press on one of its links. Escape closes it
  wherever focus is, unless a layer above it took the key first, because a press with a mouse does
  not focus a button in every browser. Escape from a link in the panel puts focus back on the
  button, so it does not stay on a link that is no longer drawn.
- **The panel's links are in the document while it is closed**, `hidden`, so a server's markup
  carries every page of the site and a search engine reads them.
- **No arrow keys.** The pattern makes them optional. The bar is a row of links and buttons that
  Tab moves through, as SectionNav's row is.

## The menu on a phone

Below a `48rem` header the links leave the bar. A menu button at the bar's start opens them in a
Drawer from the start edge, as AppShell's navigation on top becomes a drawer from its topbar's
`menu` button. A reader meets one phone navigation in a product's app and on its site.

- **The switch is the stylesheet's.** The root is a container, and a container query hides the
  navigation and draws the menu button below `48rem` of the header's own width. A server's first
  paint is the right one, and no script measures the bar. A header in a narrow column takes the
  menu as a narrow window does.
- **A row that does not fit wraps.** From `48rem` up the links wrap onto a further line of the
  bar when they are wider than it, as AppShell's row does, so every link stays on screen and
  nothing scrolls sideways. A site with more first-level links than a bar holds has too many.
- **The drawer.** Drawer `side="start"` `size="sm"`, titled by `name`, its close button named by
  `messages.closeNavigation`. Its body is a navigation named `messages.primaryNavigation`: every
  first-level link, and each group's items under the group's name in the house's section heading,
  all shown, with nothing behind a second press, as AppShell's drawer shows its groups. An item's
  `description` is not drawn there: the drawer is a list of places. Following a link closes it.
  A header that grows past the breakpoint while the drawer is open closes it, because the bar
  there draws the links and has no menu button.
- **The actions stay in the bar.** Below `30rem`, the phone register's line, a Button with an
  icon draws its icon alone, as AppShell's top bar folds it (`button.md`, Folded labels), and a
  brand with a mark draws the mark alone, its name still the link's name. A brand without a mark
  keeps its name, which ends in an ellipsis before it pushes the actions out.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `container-type: inline-size` · bg `--pm-bg-surface` · border-block-end `1px solid --pm-border-subtle` |
| root, sticky | `position: sticky` · inset-block-start 0 · `z-index --pm-z-shell` |
| bar | flex row, centred · gap `--pm-space-4` · min-block-size `calc(--pm-space-7 + --pm-space-6)`, AppShell's top bar's height · padding `--pm-space-2` `--pm-space-6` · max-inline-size `calc(--pm-space-10 * 16)`, centred, the measure AppShell's reading surface stops at |
| brand | inline flex · gap `--pm-space-2` · min-block-size `--pm-control-height-sm` · padding-inline `--pm-space-2`, given back by a negative start margin · `--pm-text-primary` · no underline · radius `--pm-radius-md` · the shared focus ring (conventions §4) |
| mark | block-size `--pm-space-6` · an `img` or `svg` in it fits that height and keeps its proportions |
| name | `text.lg` quartet, which draws in the heading family · one line, ellipsis |
| navigation | `flex: 1 1 auto` · min-inline-size 0 |
| list | flex row that wraps · gap `--pm-space-1` |
| link, trigger | block-size `--pm-control-height-md` · padding-inline `--pm-space-3` · gap `--pm-space-1` · `text.sm` quartet · `--pm-text-secondary` · no underline · radius `--pm-radius-md` · the shared focus ring · AppShell's NavItem along the top |
| link, trigger, hover | `--pm-text-primary` on `--pm-bg-subtle`, because the bar is on `bg.surface`; not on a current one · under `--pm-nav-current: neutral`, `--pm-text-primary` with no fill, because in light mode the neutral wash is the colour of `bg.subtle` |
| trigger, open | the hover's colours while its panel shows · its chevron turned over |
| link, trigger, current | `--pm-selection-text` on `--pm-selection-bg`, the selection treatment the AppShell rail and SectionNav give their current item · focused, the ring lies inside the fill with a gap, in the current item's text colour (§4, inside a fill) |
| link, trigger, current, `solid` | the system's `nav.current: solid` (the flag `--pm-nav-current`): `--pm-accent-contrast` on `--pm-accent-bg`, as a solid Button |
| link, trigger, current, `neutral` | the system's `nav.current: neutral`: `--pm-text-primary` on `--pm-neutral-subtle`, the neutral wash, which stands past the bar's surface |
| chevron | `expand` `sm` · `--pm-text-muted`, `currentcolor` on a current trigger · turns over on `--pm-motion-duration-control` × `--pm-motion-easing-standard` |
| panel | Menu's panel: bg `--pm-bg-overlay` · border `1px solid --pm-border-subtle` · radius `--pm-radius-lg` · shadow `--pm-shadow-overlay` · padding `--pm-space-2` · gap `--pm-space-1` · `--pm-space-1` under its item, hung from the item's start edge; the last group of a row hangs from its end edge · as wide as its links, from `calc(--pm-space-10 * 2)` to `calc(--pm-space-10 * 4)`, and never wider than the header less its padding · `z-index --pm-z-overlay` |
| item | grid of the label over the description · gap `--pm-space-1` · min-block-size `--pm-control-height-sm` · padding `--pm-space-2` `--pm-space-3` · label `text.sm` `--pm-text-primary` · description `text.xs` `--pm-text-secondary` · radius `--pm-radius-md` · hover `--pm-bg-subtle`; under `nav.current: neutral`, no fill and the label underlined, because its label is already primary text · current: `--pm-selection-text` on `--pm-selection-bg`, the description too; under `nav.current: solid`, `--pm-accent-contrast` on `--pm-accent-bg`, the description too; under `neutral`, `--pm-text-primary` on `--pm-neutral-subtle`, which stands past the panel's overlay, and the description keeps `--pm-text-secondary` |
| actions | flex row · gap `--pm-space-3` · at the bar's end (`margin-inline-start: auto`) · their own widths |
| menu | not drawn from `48rem` · Button `ghost/neutral` `md` `iconOnly` `icon="menu"` |
| drawer link | the bar's link at the drawer's width · the list pulled out by `--pm-space-3`, so the words line up with the drawer's title |
| group label | `text.xs` quartet in the overline case (`--pm-overline-case`) · `--pm-text-secondary` · padding `--pm-space-4` `--pm-space-3` `--pm-space-1`, none above the first: the house's section heading, as AppShell's group label |
| below `48rem` | the navigation not drawn · the menu button drawn first in the bar |
| below `30rem` | the bar's gap `--pm-space-2`, its inline padding `--pm-space-5` · the actions set `--pm-action-label: folded` · a brand with a mark draws the name visually hidden |

The header reads no `--pm-shell-*` token: those are AppShell's and exist only inside it. It
writes the top bar's height and the reading surface's measure as the same arithmetic.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default | a mark, four links with one group, `current` a link, two actions | the current link `aria-current="page"`; the group's button `aria-expanded="false"`, its panel `hidden` |
| a group open | the default, with the group's button pressed | `aria-expanded="true"`; the panel under the button |
| a page in a group is current | `current` an item of the group | the item `aria-current="page"`; the group's button `aria-current="true"` and filled |
| no current page | no `current` | no `aria-current` |
| many links | ten links | the row wraps onto a further line where the bar runs out of room |
| no links | `links` empty, a mark and the actions | no navigation and no menu button |
| the name alone | `links` empty, no mark, no actions | the brand alone |
| sticky | `sticky` | `data-sticky` |
| a phone's width | the default in a box narrower than `30rem` | the menu button and the mark alone; the actions at their own widths |
| a phone's width, no mark | a long name and no mark, in the same box | the name ends in an ellipsis; the actions keep their place |
| the drawer open | the phone's box, `current` an item of the group, with the menu button pressed | the Drawer from the start edge, the group's items under its name |

`requiredSelectors`: `:hover`, `:focus-visible`, `[aria-expanded="true"]` (an open group is a
reader's press, which the open entry makes), `[aria-current]`.

## Motion

A group's panel fades in on `--pm-motion-duration-control` × `--pm-motion-easing-enter`, the
one-shot fade (`conventions/motion.module.css`), and goes at once when it closes, as a disclosure's
region does when nothing has to wait for it. The chevron turns over on `--pm-motion-duration-control`
× `--pm-motion-easing-standard`. Hover and press use the shared feedback (`stateFeedback`,
`pressable`). The current mark does not slide between links, because they are pages. The drawer
moves as Drawer does. Reduced motion: the panel appears at once and the chevron turns at once.
At `none`: nothing moves.

## Icons

`menu` on the menu button, named by `messages.openNavigation`. `expand` on a group's button,
as on Select's and SplitButton's buttons that open a list, decorative, because `aria-expanded`
says whether the panel is open. The drawer's `close` is
Drawer's.

## A11y

The root is a `<header>`, a `banner` landmark at the top of the page. The links are a `<nav>`
named by `messages.primaryNavigation`, around a `<ul>`, so a screen reader announces the
landmark and the number of links. Each page is a real `<a href>`. The current link carries
`aria-current="page"`, and is marked by a filled shape as well as a colour, under every
`nav.current` value: it is the only filled link, and forced colours frame it. A group's button
carries `aria-expanded` and `aria-controls` naming its panel, and `aria-current="true"` when its
item is current, so a reader on the button hears which section the page is in. The brand is a
link named by `name`, and the mark beside it is `aria-hidden`.

Below the breakpoint the bar's navigation is not drawn, and the drawer's navigation, named the
same, is the page's while it is open. The menu button carries `aria-expanded`. The Drawer is
modal: focus moves into it, Tab stays in it, Escape and the scrim close it, and focus goes back to
the menu button (`drawer.md`).

```contract
role root banner
role navigation navigation
role trigger button
attr trigger aria-expanded=false when default
attr link aria-current=page when default
attr trigger aria-current=true when a page in a group
key Enter opens on trigger
key Space opens on trigger
key Escape closes on trigger
key Escape closes on item
key Enter activates on link
dismiss both
focus on-close trigger
```

## Agent

An agent reads the site's pages and the current one, and follows a page as a press on its link
does: the browser goes to the page, or `onNavigate` is called with its `href` when the application
routes. Each page is a choice whose id is its link's or its item's `id`, the first-level links and
every group's items in the order the bar draws them, so a page inside a group is followed with no
panel opened first. `current` is the id of the current page, or `null` when no page is current.
The brand's link home is not a choice: it repeats a page the links hold or the page a reader
reaches by the site's address.

An agent reads the groups and which one is open, and opens one, as a press on its button does, so
the panel shows for the person at the page. It does not close one: a group closes as it does for a
person, when the agent follows a page or opens another group, or when the person presses elsewhere.
Below the breakpoint the groups' buttons are not drawn and the drawer shows every group open, so
`open` refuses there. The menu button is the header's own part and is withheld: an agent follows a
page without the drawer.

```agent
state current id
state links choices
state groups choices
state open id
action choose id among links calls onNavigate
action open id among groups presses trigger
withholds contents
```
