# SiteFooter

The foot of every page of a public site: a marketing site, a docs site, a blog, a pricing page.
It holds the brand with a short line under it, columns of links under their headings, and a
closing row with a line such as the copyright and a few links such as privacy and terms. There is
no substrate: a `<footer>` around a navigation per column.

It is not an application's foot. AppShell has none, because a working screen ends where its
content does and an account's links are in its rail; a phone app's legal and help links are rows
on a settings screen. It is not SectionNav: SectionNav links the sibling pages of one section and
marks the current one, and a footer's columns are the site's map, with no page current. It pairs
with SiteHeader, whose brand it draws the same way, so a site's top and foot name it alike.

## Anatomy

```
[root <footer>, the container its parts query]
  [inner]
    [top]?                                  — when there is a brand or a column
      [brand]?
        [home <a href=home>] [mark?, aria-hidden] [name]
        [tagline <p>]?
      [columns]?
        [column <nav aria-labelledby=title>]*
          [title <h2|h3|h4>]
          [list <ul>] [<li>] [link <a>]
    [bottom]?                               — when there is a note, a legal link or an end
      [note <p>]?
      [legal <ul>]? [<li>] [link <a>]
      [end]?
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `string` | — | the site's name: the brand's words and the name of the brand's link home. Without it the footer draws no brand, as a docs site's footer that holds only its closing row |
| `home` | `string` | `'/'` | the home page's address, which the brand links to |
| `mark` | `ReactNode` | — | the site's mark, drawn before the name as SiteHeader draws it. Decorative, so hidden from assistive technology |
| `tagline` | `string` | — | a short line under the brand that says what the site is. Drawn only with a `name` |
| `columns` | `SiteFooterColumn[]` | `[]` | the columns of links, in the order drawn |
| `note` | `string` | — | the closing row's line: the copyright, the licence |
| `legal` | `SiteFooterLink[]` | `[]` | the closing row's links: privacy, terms, cookies |
| `end` | `ReactNode` | — | one control at the closing row's end: a `ModeSwitch`, a language `Select` |
| `headingLevel` | `2 \| 3 \| 4` | `2` | the columns' headings' element: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`, as Card's `headingLevel`. The level follows the outline, not the look: every level draws the same recipe |
| `onNavigate` | `(href: string) => void` | — | the routing seam (`link.md` §Routing) for the brand and every link: a click the browser would follow in this tab goes to `onNavigate(href)` instead of the browser |

```ts
interface SiteFooterColumn {
  id: string
  title: string // the heading, which also names the column's navigation
  links: SiteFooterLink[]
}

interface SiteFooterLink {
  id: string // stable: an agent names the link by it
  label: string
  href: string
}
```

Attributes: none. The footer has no state of its own, and no link is current.

**What is left out.** A link that opens a new tab: a footer's links to another site open in this
one, as the web's links do, and a reader opens a tab with the browser. Social icons: a provider's
mark is a brand, which the icon set does not hold (`icon.md`), and a column of named links says
the same. A newsletter field: a form is the page's, in a section above the footer. Each is cheap
to add if sites keep asking for it.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `container-type: inline-size` · border-block-start `1px solid --pm-border-subtle` · no fill, so the footer sits on the page's own surface |
| inner | grid · gap `--pm-space-7` · padding `--pm-space-8` `--pm-space-6` `--pm-space-6` · max-inline-size `calc(--pm-space-10 * 16)`, centred, SiteHeader's measure |
| top | grid · gap `--pm-space-7`; from `64rem` with a brand and columns, two columns: the brand at most `calc(--pm-space-10 * 3)`, then the columns |
| brand | grid · gap `--pm-space-3` |
| home, mark, name | SiteHeader's brand, mark and name: inline flex, gap `--pm-space-2`, min-block-size `--pm-control-height-sm`, the shared focus ring · the mark `--pm-space-6` high · the name `text.lg` quartet, one line, ellipsis |
| tagline | `text.sm` quartet · `--pm-text-secondary` · max-inline-size `calc(--pm-space-10 * 3)` |
| columns | grid · gap `--pm-space-6` · one column below `30rem`, two from `30rem`, every column in one row from `48rem` (`grid-auto-flow: column`, equal tracks) |
| column | grid · gap `--pm-space-2` |
| title | the house's section heading, SettingsRow.Group's overline: `text.xs` quartet in the overline case (`--pm-overline-case`) · `--pm-text-secondary` · margin 0 |
| link | inline flex · min-block-size `--pm-control-height-sm`, the touch-target floor, so links in a column are one target apart · `text.sm` quartet · `--pm-text-secondary` · no underline · wraps a long label · the focus mark around it (`focusAround`, conventions §4), because its box is its words |
| link, hover | `--pm-text-primary` · underlined |
| bottom | flex row that wraps · gap `--pm-space-3` `--pm-space-6` · under a top: padding-block-start `--pm-space-5`, border-block-start `1px solid --pm-border-subtle` |
| note | `flex: 1 1 auto` · `text.sm` quartet · `--pm-text-secondary` |
| legal | flex row that wraps · column gap `--pm-space-5` |
| end | at the row's end (`margin-inline-start: auto`) |
| below `30rem` | each region spacing one step smaller: inner and top gap `--pm-space-6`, padding `--pm-space-7` `--pm-space-5` `--pm-space-5`, columns gap `--pm-space-5`, bottom gap `--pm-space-3` `--pm-space-5` |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| default | a mark, a name and a tagline, four columns, a note and two legal links | a `contentinfo` landmark; four navigations named by their headings |
| a control at the end | the default and a ModeSwitch in `end` | the switch at the closing row's end |
| heading level 3 | `headingLevel={3}` | `<h3>` headings, drawn as at level 2 |
| columns only | no `name` | no brand |
| the closing row alone | a note and two legal links | no top, no rule above the row |
| long labels | a long title and long links | they wrap inside their column |
| a tablet's width | the default in a box under `48rem` | the brand above two columns |
| a phone's width | the default and a ModeSwitch in a box under `30rem` | one column; the closing row wrapped |

`requiredSelectors`: `:hover`, `:focus-visible`. Every other state is a prop's.

## Motion

None. Hover uses the shared colour feedback (`stateFeedback`).

## Icons

None of its own. The mark is the application's.

## A11y

The root is a `<footer>`, a `contentinfo` landmark at the foot of the page. Each column is a
`<nav>` named by its heading (`aria-labelledby`), so a screen reader lists the columns by name
among the page's landmarks, and its heading is in the page's outline at `headingLevel`. The
links are real `<a href>`s in lists, so a reader hears how many each holds. The closing row's
links are a list inside the footer and no landmark of their own, because the footer is already
one and they need no name. The brand is a link named by `name`, and the mark beside it is
`aria-hidden`.

```contract
role root contentinfo
role column navigation
key Enter activates on link
```

## Agent

An agent reads the footer's links and follows one as a press on it does: the browser goes to the
page, or `onNavigate` is called with its `href` when the application routes. Each link is a
choice whose id is its `id`, the columns' links and then the closing row's, in the order drawn.
The brand's link home is not a choice, as in SiteHeader. The `end` control is the application's,
and is listed as a member of its own.

```agent
state links choices
action choose id calls onNavigate
```
