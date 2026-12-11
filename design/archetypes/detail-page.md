# DetailPage (archetype)

One entity in full: a ticket, a customer, a deployment, a product, a listing. A back control
when the frame around the page draws none, the entity's picture when it has one, identity header,
optional tabbed sections, and a main column with an aside. A detail read beside the list it was
picked from is a MasterDetailPage's (`master-detail-page.md`), not a DetailPage.

## Anatomy & API

```
[root — inside AppShell content]
  [back? — PageHeader's way back: ghost/neutral/sm Button icon="back", with `backLabel` and `onBack`]
  [media? — the entity's picture: an Image, or a Carousel of them]
  [header row: [title + meta] ......... [actions, then the Refresh control with `onRefresh`]]
    title: the <h1>, or with `titleEdit` a title row: [<h1>] [the app's InlineEdit]
    meta: Inline gap 3 of Badges / Avatar+name / text.sm secondary items
  [tabs? — Tabs spanning full width]
  [body — grid: main | aside?]
```

| Prop | Type | Notes |
| --- | --- | --- |
| `backLabel` / `onBack` | `string` / `() => void` | given together, they render the back Button, PageHeader's way back (§The way back). Neither: no back control is drawn, because the frame around the page already draws one |
| `title` | `string` required | the entity's name, rendered as `<h1>` |
| `media` | `ReactNode` | the entity's picture, above the header at the width of the page's content box: an Image, or a Carousel of Images (§The page's picture) |
| `titleEdit` | `ReactNode` | an InlineEdit of the entity's name, drawn beside the `<h1>`, so the reader renames the entity in its title (§The name edited in place) |
| `meta` | `ReactNode` | the identity row: Badges, Avatar, timestamps |
| `actions` | `ReactNode` | PageHeader's law: at most one solid. Entity deletion goes behind Menu `overflow` + ConfirmDialog |
| `tabs` / `children` | Tabs props / content | tabbed or plain body |
| `aside` | `ReactNode` | Stat/meta Cards column |
| `stickyAside` | `boolean` | default `false`. With an `aside`, keeps it in view while the main column scrolls (§The aside that stays in view). A TableOfContents for a long main column goes in an aside with it |
| `onRefresh` | `() => void` | loads the entity again (`list-page.md`, Refreshing). With it the page draws its Refresh control at the end of the header row's actions |
| `refreshing` | `boolean` | default `false`. A refresh is running: the Refresh control is `loading`, and the page keeps drawing what it holds |
| `refreshLabel` | `string` | default `'Refresh'`. The Refresh control's name (the localization seam) |

## Pattern tokens (declared on root)

| Token | Value | (std/compact/comfortable) |
| --- | --- | --- |
| `--pm-page-padding-x` | `var(--pm-space-7)` | 32 / 28 / 36 |
| `--pm-page-padding-y` | `var(--pm-space-6)` | 24 / 20 / 28 |
| `--pm-page-max-width` | `calc(var(--pm-space-10) * 11)` | 1056 / 902 / 1210 |
| `--pm-content-gutter` | `var(--pm-space-6)` | vertical rhythm between regions |
| `--pm-page-aside-width` | `calc(var(--pm-space-10) * 3)` | 288 / 246 / 330. This archetype's own token, because the aside's width is its one structural decision |

## Recipe

| Part | Tokens |
| --- | --- |
| back | PageHeader's back Button (`page-header.md`, The way back), `--pm-space-2` above what follows it: the picture, or the header |
| media | the content box's width · no padding, border, radius or fill of its own · the page's gutter below it, to the header |
| title | `text.2xl` quartet · `--pm-text-primary`; meta row below at gap `--pm-space-2`, items `text.sm` `--pm-text-secondary` |
| meta row | width `0` · min-width `100%` *(it adds nothing to the width the identity column asks for: it fills the column and wraps there, so the header's row is sized by the title and the actions alone)* |
| header row | title and meta at the start, actions at the end, column-gap `--pm-space-6`. The row wraps: the identity column is `flex: 1 1 auto`, as wide as its title on one line at least, and it takes the room the actions leave, as PageHeader's text column does. A title that fits beside the actions stays on one line; one that does not takes the whole line, and the actions go under it, at the start of their own line, row-gap `--pm-space-4`. With a meta row the identity column's min-width is `min(100%, calc(var(--pm-space-10) * 2.5))`, so on a narrow page a wide action goes under it. The actions are at most the page's width and wrap among themselves *(the actions never shrink, so on a phone-width page a row that kept them beside the title would leave the title less width than one of its words. A basis narrower than the title would wrap a title of three words beside its actions on a page with room for it on one line)* |
| body grid | `minmax(0, 1fr) var(--pm-page-aside-width)` · column-gap `--pm-content-gutter`; no aside ⇒ single column |
| body grid, narrow page | single column below a `44rem` page, row-gap `--pm-content-gutter` *(two columns follow Grid's rule for N=2: `ceil(2/2)` is 1. This is the one archetype where not adapting breaks the layout rather than just crowding it. The aside's width is fixed by a token, so on a narrow page it would take almost the whole row and squeeze the main column, the page's actual subject, to a sliver. The aside moves under what it supports, with the same content in the same order. Adaptation changes the composition, never the content (`docs/layout.md`))* *(the row-gap matters: with `column-gap` alone, once the two tracks become two rows there is nothing between them. Main and aside sit 0px apart, and the supporting column looks like a continuation of the article above it. The stacked gutter is the page's own, because every other region here is already separated by it)* |
| aside | Stack gap `--pm-space-4` of Cards (Stat, meta lists) |
| aside, in view (`stickyAside`, two columns) | `position: sticky` · inset-block-start `--pm-page-padding-y` · `align-self: start` · max-block-size `calc(100cqb - var(--pm-page-padding-y) * 2)` · `overflow-y: auto` *(§The aside that stays in view)* · in print: not sticky, as long as its content, so nothing in it is cut |
| title row, title, titleEdit (`titleEdit`) | PageHeader's rows for them, verbatim (`page-header.md` §Recipe): while the field is open the `<h1>` and the field share the title row's one cell, the `<h1>` keeps the width it asked for and the field fills the cell, so the identity column asks for the same width open and closed and the actions keep their place |

Container-first responsiveness (`docs/layout.md`): the root declares
`container-type: inline-size` and steps `--pm-page-padding-x` / `-y` and
`--pm-content-gutter` one space token down below a `40rem` region, and
`--pm-page-padding-x` to `var(--pm-space-5)` below a `28rem` region. The rule and its
reasoning are stated once in `list-page.md` §In a narrow region. Where the page's content is
narrower than `30rem` the header's title steps down one type step, `text.2xl` to `text.xl`, as
PageHeader's does, and the gap between the identity and the actions is one space step smaller.

## The way back

A detail page is always reached from somewhere, and the reader needs one way back to it. The page
draws that way back when its frame does not. The way back is PageHeader's (`page-header.md`, The
way back): the same Button, under the same rule, drawn by the same part. DetailPage draws its own
header, so it draws that part itself, first, before the picture and the title. With `backLabel`
and `onBack` it draws the back Button; with neither, it draws no back control.

- **When the frame draws it.** A page pushed onto a navigation stack whose bar draws the system's
  own Back (a SwiftUI `NavigationStack`, a Compose top app bar with an up arrow) passes neither
  prop. A second back control under the system's would be two ways to the same place.
- **Nothing else moves.** Without the back Button the picture, or the header when there is no
  picture, is the page's first line, at the page's top padding. The back control is never drawn
  over the picture, because a control laid on a photograph has no surface of its own to read
  against.
- **Both or neither.** The Button needs its name and its action, so the page draws it only when
  both are given. One without the other draws nothing.

## The page's picture

A page for one thing opens with its picture when it has one: a product's photographs, a listing's,
an article's lead picture, a person's cover. `media` is drawn after the back control and before
the header, so the reader sees the picture and then its name.

- **Its width** is the page's content box, inside the page's padding, at every width, so its
  edges line up with the header's and the body's.
- **Its height** is the picture's. The page sets no ratio and caps no height: an Image's
  `aspectRatio`, or the ratio of a Carousel's slides, holds the box before the picture loads, and
  `fit` says whether it is shown whole or cropped to fill. A picture for a page that is also read
  on a wide screen is given a wide ratio, 16:9 or wider, which keeps the header in the first view
  there; a square picture is as tall as the content box is wide.
- **On a phone**, below the page's `40rem` step, the content box is the window less the narrow
  padding, and the picture keeps its ratio, so it is the most of the first screen a wide ratio
  gives.
- **Around it.** The back control, when the page draws one, sits `--pm-space-2` above it, as it
  sits above the header without one, and the page's gutter separates it from the header. The tabs and the body follow
  the header as they do without it. The slot draws no border, radius or fill of its own: Image and
  Carousel draw their own, and a picture that needs a surface sits in a Card.
- **The back control stays first.** When the page draws it, it is the first stop after the skip
  target, before the picture's controls, as the page's way back belongs to the page's top.

The native renderings draw the same order inside the page's column: the back Button when it is
given, the picture, the header. The picture is drawn in every load state, as the header is, because the app
passes it once it has the picture, and Image draws its own loading and failed states.

## The aside that stays in view

DetailPage owns the page's two columns, so it owns the choice that keeps one of them in view.
With `stickyAside`, the aside stays in view while the main column scrolls past it. A long main
column, such as a runbook or a record with many sections, keeps its TableOfContents or its key
facts beside the part being read. Without the prop the aside scrolls with the page, and every
page that does not pass it is unchanged.

- **Where it stops.** The aside stops `--pm-page-padding-y` below the top of the box that
  scrolls, the inset the page keeps above its own first line. Nothing sticky is above it there.
  In an AppShell the content region is the box that scrolls, and the topbar and the banner are
  rows of the frame above that region, not layers over it. When the document scrolls, nothing
  of the vocabulary is drawn over the page's top.
- **It is never taller than the visible box.** Its block size is at most the visible box less
  the inset above and below it. `100cqb` is that box's height: AppShell's content region is a
  size container for that reason, and with no size container above the page `cqb` is the
  window's small viewport height. An aside longer than that scrolls inside itself. A sticky box
  taller than the visible box shows only its top while the page scrolls, and its end only when
  the end of the main column pushes it up, so the links at the end of a long TableOfContents
  would be out of reach for most of the page. Scrolling inside itself keeps every part of it
  reachable at every scroll position. Its controls are reached by Tab, which scrolls each into
  view.
- **Nothing changes at the stacked width.** Below a `44rem` page the aside is under the main
  column (§Recipe), and there it has nothing to stay beside. The prop changes nothing there:
  the aside scrolls with the page at its full height.
- Without an `aside` the prop does nothing. The body carries `data-sticky-aside` while there is
  an aside and the prop holds, and the recipe keys on it. The aside's children keep their own
  height (`flex-shrink: 0`), so a child that scrolls on its own, such as a CodeBlock, is not
  squeezed to fit and the aside scrolls instead.

The native renderings take the prop and draw nothing for it (`packages/native/src/undrawn.ts`).
Each draws the aside beside the main column inside the page's one scroll view, where SwiftUI
pins only a lazy stack's section header and Compose only a lazy list's sticky header.
They take `titleEdit` and draw nothing for it either, for PageHeader's reason (`page-header.md`).

## The name edited in place

An entity's name is the page's title, and the reader renames it there with `titleEdit`: an
InlineEdit the app writes with `title` as its `value`, `size="lg"`, its `label` and handlers,
and for a save that waits for a server its `editing`, `pending` and `error`. DetailPage draws it
as PageHeader draws one and hands it `valueHidden` (`page-header.md` §A title edited in place).
The page keeps one `<h1>` whose text is the saved title: beside the edit control in the reading
state, and visually hidden while the field is open in its place. The meta row stays under the
title row in both forms.

A rename that needs a second field or an explanation of what it changes stays a Dialog behind
an action.

## States

Entries: full (back+meta+actions+tabs+aside), no tabs, no aside, minimal
(back+title+children), a picture above the title (`media`, an Image at 16:9, with meta and an
aside), no way back (the frame draws it: the picture first, then the title and a body), an
aside that stays in view (`stickyAside`, a TableOfContents and a Card beside a runbook whose
sections are Headings with ids), a name edited in place (`titleEdit` with meta and actions), a
refresh (`onRefresh` with actions: the Refresh control after them), refreshing (`refreshing`: the
body and the aside stay, the control busy). `requiredSelectors`: —.

## Motion — Tabs' own; nothing archetype-level. Icons — `back`, plus composed.
A11y — back, when drawn, is a real button before the `<h1>` in DOM (first tab stop after
the skip target), and before the picture's controls; tabs own the section outline below the h1.
Where the picture is drawn is held by `detailPageMediaLaw`
(`packages/conformance/src/detail-page-media.ts`), which every web shell's DetailPage test calls
with its adapter. The Refresh control is a real Button named `refreshLabel`, busy while
`refreshing` (`list-page.md`, Refreshing).

```contract
role back button when everything
name back from backLabel when everything
click activates on back when everything
role refresh button when a refresh
name refresh from refreshLabel when a refresh
click activates on refresh when a refresh
attr refresh aria-busy="true" when refreshing
```
