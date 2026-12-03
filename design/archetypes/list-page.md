# ListPage (archetype)

The records screen: header → filters → table → (empty). Slots enforce the hierarchy, so a
ListPage cannot be assembled in the wrong order. Its records are a table in a panel, or, with
`body="bare"`, a collection of cards on the page itself. It owns the `--pm-page-*` pattern-scope
namespace (rule 6, the same containment as `--pm-shell-*`). A list whose selected item is read
beside it is a MasterDetailPage (`master-detail-page.md`), not a ListPage with the detail drawn
under the table.

## Anatomy

```
[root — the page inside AppShell's content region]
  [PageHeader — from props; with `onRefresh`, the Refresh control ends its actions]
  [summary slot? — a Grid of Stats in Cards]
  [filters slot? — an Inline row]
  [body — a panel, or the page itself when `body` is `bare`:
     Table (children)          — when `empty` is false; a Grid of Cards when the body is bare
     EmptyState (from props)   — when `empty` is true
  ]
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` / `description` / `actions` | as PageHeader | `title` required | passed through. ListPage owns the only PageHeader |
| `backLabel` / `onBack` | as PageHeader | — | handed to the PageHeader, which draws the way back above the title when both are given (`page-header.md`, The way back) |
| `onRefresh` | `() => void` | — | loads the page's data again (§Refreshing). With it the page draws its Refresh control; without it, nothing |
| `refreshing` | `boolean` | `false` | a refresh is running: the Refresh control is `loading`, and the page keeps drawing what it holds |
| `refreshLabel` | `string` | `'Refresh'` | the Refresh control's name (the localization seam). Localized apps pass their catalog value |
| `summary` | `ReactNode` | — | the band above the filters (the section cards of a common dashboard composition): the page's headline numbers, shown before any row. A `Grid` of Stats in Cards, by convention |
| `filters` | `ReactNode` | — | sm-size controls by convention (Input `search`, Selects) |
| `empty` | `boolean` | `false` | switches body to the empty state |
| `emptyState` | `EmptyStateProps` | required | the completeness law: the page cannot be built without deciding its empty state |
| `body` | `'panel' \| 'bare'` | `'panel'` | what the body region is. `'panel'` is the panel a table sits in. `'bare'` draws no surface, so the records sit on the page: use it for a collection of Cards, because cards do not nest (`card.md`) and a Card in the panel is a box inside a box. The closed union allows only these two values |
| `children` | Table composition | required | with `body="bare"`, a `Grid` of Cards |

Attributes on root: `data-empty?`, and `data-body="bare"` while the body is bare. The body region
carries `data-list-page-part="body"`, the hook Card's nesting warning (`card.md`) finds the panel
by.

## Pattern tokens (declared on root)

| Token | Value | (std/compact/comfortable) |
| --- | --- | --- |
| `--pm-page-padding-x` | `var(--pm-space-7)` | 32 / 28 / 36 |
| `--pm-page-padding-y` | `var(--pm-space-6)` | 24 / 20 / 28 |
| `--pm-page-max-width` | `calc(var(--pm-space-10) * 13)` | 1248 / 1066 / 1430 |
| `--pm-content-gutter` | `var(--pm-space-6)` | 24 / 20 / 28 |

`--pm-content-gutter` is the vertical rhythm between page regions (header→filters→
table). The other page archetypes re-declare the same namespace with their own values.
The namespace is per pattern instance, which is why containment matters.

### In a narrow region

How a page adapts to a narrow region, using container-first responsiveness
(`docs/layout.md`). This is the canonical statement, and every page archetype refers to it.

| Token | Below a `40rem` region | |
| --- | --- | --- |
| `--pm-page-padding-x` | `var(--pm-space-6)`, and `var(--pm-space-5)` below a `28rem` region | one space step down, and the phone step |
| `--pm-page-padding-y` | `var(--pm-space-5)` | one space step down |
| `--pm-content-gutter` | `var(--pm-space-5)` | one space step down |

**The phone step.** Below a `28rem` region, a phone held upright and the line Grid draws one
column below, the inline padding is `space-5`, so a 375px screen keeps 16px at each side and the
cards on the page start where a phone's own lists do. The block padding and the gutter stay at
the `40rem` step's `space-5`. The page's steps answer the region around the page. The title
and the members on the page answer the page's content box instead, at the members' `30rem` line,
which is under every page's reading measure: the title steps down one type step, `text.2xl` to
`text.xl` (`page-header.md`), and the members step their own large spacing, only where the page
itself is small (`docs/layout.md`, "Narrow spacing").

The step is one step down the scale, not a new number. The scale is the vocabulary at
every width, and a second set of fixed values would make responsive spacing impossible to
adjust in one place. `40rem` is a rem literal with a comment in the stylesheet, because a
breakpoint is geometry, not theme (`docs/layout.md`). The narrow value is re-declared on
the page's **own root**, in the page's own sheet, so red rule 6 holds at every width and a
change still has one place to go.

**The page is a container in two directions.** Outward it is the subject of a *query*,
answered by the region that holds the page: AppShell's content area, which declares
`container-type: inline-size` for this. A container query is answered by the nearest
*ancestor* container, and no element can read its own width. Inward, the page root
declares `container-type: inline-size` itself, so it is the container everything on the
page measures against. Its **content box** is exactly the room those regions have, because
the inset is subtracted before the query is answered. That is the width a filter row, a
stat grid or a table actually gets. A Table on a padded page is not as wide as the window,
and a layout that assumes it is will be wrong by exactly the padding.

As a result, a page in a **narrow region on a wide monitor** steps down exactly as a page
on a phone does. Members adapt to their container, not the window (`docs/layout.md`).

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| root | max-width `--pm-page-max-width` · margin-inline `auto` · padding `--pm-page-padding-y` `--pm-page-padding-x` · column · row-gap `--pm-content-gutter` · `container-type: inline-size` *(see "In a narrow region")* |
| summary row | rendered bare, with no wrapper of its own, because the page's `row-gap` already sets the rhythm, and a slot that added its own would be deciding the page's spacing from inside. `Grid columns={4} gap={6}` by convention, which follows Grid's ceiling ladder (4 → `ceil(4/2)`=2 → 1) against the page's own content box |
| filters row | `<Inline gap={3} wrap>` · controls `sm` by convention. It already wraps, so a narrow region needs nothing more |
| body | the body region is a panel in **Card's surface recipe exactly** (`--pm-bg-surface` · `1px solid --pm-border-subtle` · `--pm-radius-lg` · `var(--pm-shadow-raised), var(--pm-shadow-inset-top)` *(follows the top light of the `surface` row in `card.md`'s recipe; "exactly" is the requirement)* · `overflow: clip`). A bare table with no panel is rejected: Dashboard panels its tables, so the two archetypes would disagree, and a bare table looks unfinished under every system. The theme decides what a panel looks like: elevated seats it, flat rules it. The empty state renders inside the same panel (a table filtered to nothing is still the table's region, empty) |
| empty body | `<EmptyState …emptyState />` centred in the table's place; a DataTable in the body takes `emptyState={null}`, because the page says it once |
| bare body (`data-body="bare"`) | no background, border, radius, shadow or clip, and no padding: the region is the page's content box, so a `Grid` of Cards starts and ends on the edges the header and the filters do, and a Card's own shadow and focus line are not cut. The body swap still shares one cell. The empty state is bare too, centred in the cards' place |

**Why a bare body.** A collection of records drawn as cards (a gallery of trips, a board of
projects) is still the records screen: header, filters, records, empty state. The panel is the
table's surface, and a Card is a surface of the same value, so a Card in the panel is a box
inside a box, which `card.md` rules out. `body="bare"` takes the panel away instead of asking
the author for another archetype. SearchPage's results are bare for the same reason
(`search-page.md`), and it needs a query. A table stays in the panel: the rejection of a bare
table above stands, and `bare` is for records that bring their own surface.

**The empty state of a bare body is bare.** The panel around an empty table is the table's
region, still there with nothing in it. A bare body has no region surface for the empty state
to stand in. A panel drawn only while the page is empty would put a box where the cards never
had one, and the body swap would fade a surface in and out with the records. SearchPage draws
its EmptyState on the page for the same reason.

**Why `summary` is a slot and not the top of `children`.** There are two reasons, and the
first is a law. The body region is a panel in Card's own surface recipe, and cards do not
nest (`card.md`), so four stat cards inside it would be boxes inside a box. Second, the
band must outlive the body swap, because a filter that matches nothing does not change how
many records exist. In `children`, the page's own numbers would disappear exactly when a
reader is asking why the list is empty.

**Hierarchy laws.** One `<h1>` (PageHeader's). One solid Button per page (in `actions`).
Filters use `sm` controls and never contain a solid Button. The empty state's action is
`soft`, because the page's primary stays the primary even when the list is empty.
Dangerous bulk actions belong to DataTable's bulk bar, under its own restrictions
(`data-table.md`: `soft/danger`, routed through ConfirmDialog).

## Refreshing

A page whose body is data the application fetches can load it again while the reader looks at
it. This is the canonical statement, and every page archetype that takes `onRefresh` refers to
it: ListPage, DetailPage, Dashboard, SearchPage and MasterDetailPage. FormPage, SettingsPage,
AuthPage and ConversationPage do not take it (each spec says why).

- **What the page draws on the web.** With `onRefresh`, a Refresh control at the end of the
  header's actions, after the application's own: an icon-only `ghost`/`neutral` Button with the
  `refresh` icon, named `refreshLabel`, calling `onRefresh`. A region of a browser page has no
  pull gesture of its own, and the browser's pull at the top of the document reloads the whole
  document, which the page leaves alone. The page places the control, so no application writes
  it into `actions`. It is never solid: the page's one solid Button stays the application's.
- **While `refreshing`.** The control is `loading`: busy, its spinner in place of the icon and
  its press detached, so a second press sends no second request. The page keeps drawing what it
  holds, its records, its empty state, its panels, because a refresh is not the first load: the
  application keeps passing what it has until the new data arrives, and the reader keeps reading
  it. Skeletons are for a page that has nothing to show yet.
- **On iOS** the page's scroll view takes the platform's pull to refresh. The system's spinner
  shows at its top from the pull until `refreshing` is false again, and VoiceOver refreshes by
  its own gesture. `refreshLabel` is not drawn there.
- **On Android** the page's scroll container takes Material 3's pull to refresh, its indicator
  shown while `refreshing`. Material's pull publishes no accessibility action, so TalkBack reaches
  the refresh without the gesture through an action named `refreshLabel` on the page's title, the
  heading TalkBack reads first. The scroll container takes no TalkBack focus of its own, and
  TalkBack offers the actions of the element it has focused.
- **With the load status** (`design/native/screen-contract.md`). `refreshing` never replaces the
  body: the body is what `loadStatus` draws. While `loadStatus` is `loading` the page offers no
  refresh and shows no indicator, whatever `refreshing` says, because its Skeletons already say
  that it is loading. From `failed` and `empty` a pull loads again, as from `ready`.
- **Without `onRefresh`** nothing is drawn on any platform, no gesture is taken, and nothing
  moves.

The page announces nothing of its own. The control's busy state is the Button's, and the data
that arrives is read where it changes.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| full | header + filters + 5-row table | — |
| no filters | omit slot | gutter collapses correctly |
| with a summary | `summary` = a 4-up stat Grid | band sits between header and filters, and **outlives the body swap** |
| empty | `empty` + emptyState | `data-empty`, EmptyState rendered, table absent |
| filtered-dry | `empty` + search-flavored emptyState | secondary "Clear filters" present |
| dense data | `<DensityScope value="compact">` around body (a contextual density scope) | rung-2 exception renders |
| a collection of cards | `body="bare"` + a 3-up Grid of linked Cards | `data-body="bare"`, no surface around the cards |
| a collection of cards, empty | `body="bare"` + `empty` | `data-body="bare"`, `data-empty`, the EmptyState on the page |
| a way back and a refresh | `backLabel` + `onBack` + `onRefresh` + actions + table | the back above the `<h1>`; the Refresh control last in the actions |
| refreshing | `onRefresh` + `refreshing` + table | the table stays; the Refresh control busy |

`requiredSelectors`: `[data-empty]`, `[data-body='bare']`.

## Motion

Body swap (table ⇄ empty): `fade` at `--pm-motion-duration-surface`. No layout animation,
because the heights differ. At `none`: instant.

## Icons

None of its own (slotted content brings theirs).

## A11y

The page is a plain region inside `<main>` (AppShell owns the landmark). Filter controls
associate labels via FormField or `aria-label` (search inputs). The empty ⇄ table swap moves
no focus, because the user's context is the page, not the body. The way back is PageHeader's,
before the `<h1>`; the Refresh control is a real Button named `refreshLabel`, busy while
`refreshing`.

```contract
role back button when a way back and a refresh
name back from backLabel when a way back and a refresh
click activates on back when a way back and a refresh
role refresh button when a way back and a refresh
name refresh from refreshLabel when a way back and a refresh
click activates on refresh when a way back and a refresh
key Enter activates on refresh when a way back and a refresh
attr refresh aria-busy="true" when refreshing
```
