# Dashboard (archetype)

The overview screen: a stat row and two weighted content regions. It is deliberately not a
widget canvas. Regions are named and fixed. A product that needs free-form layout needs a
canvas builder (a non-goal; see `docs/concepts.md`), not an archetype.

## Anatomy & API

```
[root — inside AppShell content]
  [PageHeader — with `onRefresh`, the Refresh control ends its actions]
  [stats region — Grid of Stat-in-Cards]
  [body grid: [primary region (2fr)] [secondary region (1fr)]]
```

| Prop | Type | Notes |
| --- | --- | --- |
| `title` / `description` / `actions` | as PageHeader | the actions law applies (at most one solid, and usually none, because dashboards are for observing) |
| `titleEdit` | `ReactNode` | PageHeader's: an InlineEdit of the title, for an overview of one thing the reader names, such as an environment. Passed to the PageHeader only when given |
| `backLabel` / `onBack` | as PageHeader | handed to the PageHeader, which draws the way back above the title when both are given (`page-header.md`, The way back): an overview reached from another page, such as one project's |
| `onRefresh` | `() => void` | loads the page's numbers and panels again (`list-page.md`, Refreshing). With it the page draws its Refresh control |
| `refreshing` | `boolean` | default `false`. A refresh is running: the Refresh control is `loading`, and the page keeps drawing what it holds |
| `refreshLabel` | `string` | default `'Refresh'`. The Refresh control's name (the localization seam) |
| `stats` | `StatProps[]` (2–4) | each rendered in a Card. More than 4 is a table in tile form. A stat whose number has not arrived takes Stat's `loading` (`stat.md`), so the row keeps its cards, their labels and their height while the numbers load |
| `primary` | `ReactNode` required | the main Cards/Table column |
| `secondary` | `ReactNode` | the narrow column; omit ⇒ primary spans full |

| Component | Prop | Type | Notes |
| --- | --- | --- | --- |
| `Dashboard.Panel` | `title` | `string` | the region's name, drawn as an `h2` with the section-heading recipe (§Recipe); omit ⇒ no heading |
| | `children` | `ReactNode` required | the region's content: a Table, a list, a chart |

## Pattern tokens (declared on root)

| Token | Value | (std/compact/comfortable) |
| --- | --- | --- |
| `--pm-page-padding-x` | `var(--pm-space-7)` | 32 / 28 / 36 |
| `--pm-page-padding-y` | `var(--pm-space-6)` | 24 / 20 / 28 |
| `--pm-page-max-width` | `calc(var(--pm-space-10) * 13)` | 1248 / 1066 / 1430 (ListPage's width, so the two overview archetypes match) |
| `--pm-content-gutter` | `var(--pm-space-6)` | between all regions and within both grids |

Container-first responsiveness (`docs/layout.md`): the root declares
`container-type: inline-size` and steps `--pm-page-padding-x` / `-y` and `--pm-content-gutter`
one space token down below a `40rem` region, and `--pm-page-padding-x` to `var(--pm-space-5)`
below a `28rem` region. The rule and its reasoning are stated once in `list-page.md` §In a
narrow region. Both grids on the page then measure the page's content box, which is exactly
the width they occupy, because the inset is subtracted before the query is answered.

## Recipe

| Part | Tokens |
| --- | --- |
| stats region | `repeat(N, minmax(0, 1fr))` for `N = stats.length` from `52rem`, gap `--pm-content-gutter`; each Stat inside a Card (Card's padding; Stat's internal gaps). This is archetype-internal CSS rather than the `Grid` primitive, on purpose: this row's gutter is the page's own token, and `Grid`'s `gap` takes a space step, so using `Grid` would replace the page's adjustable rhythm with a fixed number |
| stats region, narrow page | **two across below `52rem`**, whatever the count: 2→2, 3→2 (two and one), 4→2 *(Grid's rule would fall to one column below `28rem`, and three stats would fill a phone's first screen before the first panel. A stat is a label and a figure, and a figure steps down to fit its card rather than break (`design/components/README.md` §14), so a half-width card on a phone draws its number whole; a phone's half-width card is about as wide as a card in a row of four just above `44rem`. The row turns at `52rem`, not at the body's `44rem`: four across between the two, a card is narrower than a label of three words and its icon, and the label takes three lines. The page answers the query, and its content box is exactly this row's width)* · SwiftUI and Compose draw the row as Grid's rule with a floor of two, so their row turns at `44rem`; Compose draws one stat to a row where a half-width card is narrower than a stat's longest word, its label's or its description's, at the reader's font scale, so no word breaks inside itself; at the accessibility text sizes SwiftUI's floor is one, because a label does not step down and half a phone is narrower than one of its words |
| body grid | `2fr 1fr` columns (archetype-internal CSS, because the Grid primitive's no-spans law sends weighted layouts here, as `grid.md` states) · gap `--pm-content-gutter` · `minmax(0, …)` on both tracks so tables scroll inside their panels |
| body grid, narrow page | single column below a `44rem` page *(two columns follow Grid's rule for N=2, weighted or not. A 2fr/1fr split on a phone is a narrow column beside a narrower one, and the secondary region turns into a margin. Stacked, it stays present and second)* |

**Dashboard.Panel**: the archetype's own part, so naming a region is anatomy rather
than an ad hoc composition:

```
[Dashboard.Panel { title?: string, children }]
```

Recipe: Card verbatim, with `title` as Card's `title`: an overline heading using **the**
section-heading recipe (SettingsRow.Group's: `text.xs` quartet in the overline case ·
`--pm-text-secondary`) with margin-bottom `--pm-space-4`, rendered as `h2`. A Panel is a
region of the page, not a record, so it takes none of Card's record parts (`leading`,
`description`, `trailing`, `card.md` §The record) and its title stays the overline. A Panel
holding a Table keeps Card padding and lets the table run edge-to-edge of the content
box (`table.md`'s bare-table rule applies inside the padding, not against it).

## States

Entries: 3 stats + primary table Panel + secondary Panels; 4 stats; no secondary;
Panel without title; a title edited in place (`titleEdit`); the numbers loading (each stat's
`loading`, and the chart's in its Panel); a way back and a refresh (`backLabel`, `onBack`,
`onRefresh`); refreshing (`refreshing`: the stats and the panels stay, the control busy).
`requiredSelectors`: —.

The native renderings take `titleEdit` and draw nothing for it (`packages/native/src/undrawn.ts`),
for PageHeader's reason (`page-header.md`).

## Motion — composed only. Icons — composed only. A11y — Panels' titles are `h2`s;
the stat row comes before the panels in DOM order, matching the visual scan.

Each Stat whose `loading` is set is busy, as `stat.md` states, so a page loading its numbers
says so in every card.

The way back is PageHeader's, before the `<h1>`. The Refresh control is a real Button named
`refreshLabel`, busy while `refreshing`.

```contract
announces busy when the numbers loading
role back button when a way back and a refresh
name back from backLabel when a way back and a refresh
click activates on back when a way back and a refresh
role refresh button when a way back and a refresh
name refresh from refreshLabel when a way back and a refresh
click activates on refresh when a way back and a refresh
attr refresh aria-busy="true" when refreshing
```
