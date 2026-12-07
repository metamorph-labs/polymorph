# FeatureGrid

A grid of short points that says what a product offers, under a public page's `Hero`: each
point an icon, a title and a sentence or two, and a title that opens a page about the point
when it has one. It has no substrate: it is a list drawn on Grid's twelve tracks.

FeatureGrid is not a `Grid` of `Card`s. A Card is a surface: a record a person opens or a panel
they work in. A feature is text on the page with no surface of its own, and a grid of Cards
holding an icon, a heading and a paragraph is the composition this member replaces, with its
type steps and its spacing decided once. It is not a `List` either. A List is rows a person scans
and picks from; a feature grid is read once, across, and its points are not choices. A
comparison of what each plan includes is a `PricingTable`, or a `Table` for a full matrix.

The docs site's home page draws its "Also in the box" tiles as a Grid of small Cards, each an
Icon and a Link with the sentence in a Tooltip. A FeatureGrid draws the same points with the
sentence on the page, where a reader on a phone, who has no hover, can read it.

## Anatomy

```
[root — <ul>]
  [feature <li>]*
    [mark — Icon on the accent's subtle tile]?   (aria-hidden)
    [copy]
      [title — <h2|h3|h4>, holding a link with href]
      [description — <p>]
```

## API

```ts
interface FeatureGridProps {
  features: FeatureGridItem[] // in reading order; empty renders nothing
  columns?: 2 | 3 | 4 // the most features across; default 3. The container decides how many fit (The columns, below)
  headingLevel?: 2 | 3 | 4 // the titles' element; default 2. Every level draws the same
  onNavigate?: (href: string) => void // the routing seam (`link.md` §Routing) for every feature with an `href`
}

interface FeatureGridItem {
  id: string // stable and unique in the grid: the key, and the id an agent chooses a linked feature by
  title: string // the point, in a few words: a heading, and the link's name with `href`
  description: string // a sentence or two that explains the title
  icon?: IconRole // drawn above the title, decorative; absent draws no mark
  href?: string // a page about the feature: the title becomes a link to it
}
```

`columns` is Grid's: the most features drawn across, and not a promise (The columns). It is a
prop because a grid of short points and a grid of long ones want different counts, and only the
page knows which it has. `headingLevel` is Card's: a grid under the page's `<h1>` keeps the
default `2`, and a grid under a section heading of its own passes `3`. The level follows the
outline and never changes the look. `onNavigate` is on the grid and not on each feature, because
the features are data and one grid has one router, as on Timeline.

There is no `label`. A feature grid sits under a section heading the page draws, and its items
are headings, so a reader of a screen reader moves through it by its headings. A `size`, an
`align` and a surface are left out: a grid of features centred, larger or on cards is a
composition the page makes around this member or a different member, not a prop each instance
decides.

Attributes: the root carries `data-columns`, the value of `columns`. The rest state of a feature
carries none.

## The columns

The ladder is Grid's (`grid.md`, "Responsive law"), measured on the list's own width: `columns`
across in a container of `44rem` or more, half of them, rounded up, from `28rem`, and one below
`28rem`, as on a phone. A feature alone on the last row keeps its track, where Grid stretches a
lone card across the row: a feature is text, and a line of it across the whole list reads as a
different kind of item.

The list is drawn on twelve tracks and each feature spans `12 / N`, Grid's mechanism, so the
list is the container its features measure and no wrapper is needed.

## The rows

Each feature is a subgrid of two rows of the list: the mark, then the title over its
description. The titles of one row start on one line when one feature has no mark, because the
mark's row is shared. A description follows its own title, so a short title is not set apart
from its words by a long title beside it.

The spacing between the parts is the parts' own, and the list has no row gap. A subgrid takes
its parent's gap between its own rows too, and a row that no feature fills would keep half of
it. So the room under a mark is the mark's margin, and the room between two rows of features is
the margin above each feature after the first row, which each band of the ladder sets for its
count. A grid with no marks has no mark row, and a grid of one row has no room above it.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `container-type: inline-size` · twelve `minmax(0, 1fr)` tracks · column gap `--pm-space-6` · no row gap · no list markers, no margin or padding · in a container narrower than `30rem` (`docs/layout.md`, "Narrow spacing") the column gap is `--pm-space-5` and the room between rows `--pm-space-6` |
| feature | a subgrid of two rows · one `minmax(0, 1fr)` column, so a part never widens the feature · the room between rows of features: margin-block-start `--pm-space-7` on each feature after the first row |
| mark | `--pm-space-8` square · radius `--pm-radius-md` · bg `--pm-accent-subtle` · glyph `--pm-accent-text`, Icon `lg` · margin-block-end `--pm-space-4` · start-aligned |
| copy | column · gap `--pm-space-2` |
| title | `text.lg` quartet (Heading's `lg` step) at every level · `--pm-text-primary` · margin 0 · a long word breaks |
| title, linked | the link draws Link's `standalone` treatment at the title's step: `--pm-accent-text`, no underline at rest, a `2px` underline in `--pm-accent-text` at `2px` offset on hover · radius `--pm-radius-sm` · the focus mark around the text with a gap (`focusAround`), as Link's |
| description | `text.md` quartet · `--pm-text-secondary` · margin 0 · a long word breaks |

Right to left, the tracks, the marks and the text run from the right: every rule is a logical
property or a grid placement.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| three across — six features with marks | six features, each with an icon | `data-columns="3"` |
| two across | four features, `columns={2}` | `data-columns="2"` |
| four across | six features, `columns={4}` | `data-columns="4"` |
| no marks — no row is drawn for them | six features, no icon | the titles at the feature's top |
| features that link — a read one between them | three features, the first and the last with `href` | two links, each inside its heading |
| long copy and a missing mark | a long title and description, an unbroken word, a feature with no icon | everything wraps inside its track; the titles start on one line |
| titles at level 3 | three features, `headingLevel={3}` | `<h3>`s |
| empty — the page leaves the section out | `features={[]}` | renders nothing |

`requiredSelectors`: `:hover`, `:focus-visible` *(a linked title's hover and focus, which no prop
reaches)*.

There is no loading, disabled, selected or invalid state: a feature grid is content the page
already has. An empty grid renders nothing, because a section with no points is the page's to
leave out.

## Motion

None. A feature grid is read, and a linked title's underline changes at once, as Link's does.

## Icons

Any `IconRole`, always decorative: the mark is `aria-hidden`, and the title says what the point
is. A glyph read out would add a word that says nothing.

## A11y

A `<ul>` with `role="list"`, because WebKit drops the role of a list drawn without markers, and
one `<li>` per feature. Each title is a real heading at `headingLevel`, so the features are in
the page's outline and a reader moves through them by heading. The reading order is the drawing
order: the title, then the description. The mark is hidden from the accessibility tree and
holds nothing a reader would miss.

A linked feature's title holds a real `<a href>`, named by the title, inside the heading: one tab
stop per linked feature, in reading order. The link is in Link's colour and underlines on hover,
so it is not marked by colour alone. A feature without `href` holds no control and is not
focusable.

```contract
role root list
role title heading
role link link when features that link
name link from children when features that link
key Enter activates on link when features that link
```

## Agent

An agent reads the features a person can open and opens one, as it picks a Timeline's event.
Each feature with `href` is a choice whose id is the feature's `id` and whose label is its
title. A feature without `href` is not a choice: a person cannot press it, and its words are the
page's text, which an agent reads there. A grid with no link is not listed, because a person
operates nothing in it: its element is the list only while a feature has `href`.

`choose` presses the feature's link with its own click, so `onNavigate`, the application's
navigation or the browser takes it as a person's press; a link the browser follows leaves the
page the agent acts on. The `href` is not read, for Link's reason: an address can carry a signed
token, and the title says where the link goes.

```agent
state items choices when features that link
action choose id presses link when features that link
```
