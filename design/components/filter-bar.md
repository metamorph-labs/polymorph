# FilterBar

The filter row of a records screen, as on Relay's list screens. It holds search, filter
controls, a clear control shown only while something is filtered, and the result-count
announcement that ListPage leaves to it.

A search screen on a phone has room for the search field and the first result, and not for a
line per filter. With `fold`, the filters go behind one control and open in the platform's panel
for a small form: the Popover's bottom sheet on a phone, and the panel anchored to the control
where there is room.

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `search` | `ReactNode` | — | a SearchInput `sm` by convention |
| `children` | filter controls | — | Select `sm` with `emptyOption` per control (the neutral choice law) |
| `isFiltered` | `boolean` | required | drives the clear affordance |
| `onClear` | `() => void` | required with `isFiltered` | |
| `resultCount` | `{ shown: number; total?: number }` | — | renders "`{shown} of {total} results`" and announces changes. `total` is optional, because a cursor-paged list holds a window and has no total. Then the text is "`{shown} results`", never an invented total |
| `fold` | `'narrow' \| 'always'` | — | where the filters sit. Omitted: in the row at every width. `'narrow'`: in the row from a `36rem` bar, and behind the fold control below it. `'always'`: behind the fold control at every width. The search field, the clear control and the count stay in the row |
| `messages` | `FilterBarMessages` | English | the bar's strings (the localization seam). Each key is optional, and a key left out keeps its English default |

```ts
interface FilterBarMessages {
  clear?: string // the clear control's label: "Clear filters"
  resultCount?: (count: { shown: number; total?: number }) => string // "4 of 27 results"
  filters?: string // the fold control's label and the panel's name: "Filters"
}
```

The count is a function, because plural rules and word order belong to the app's catalog.

Attributes: root `data-filtered?`, `data-folded?` (while the filters are behind the fold
control).

## Anatomy

```
[root .bar — container, data-filtered?, data-folded?]
  [Inline gap 3 wrap]
    [search? — .search, the field's seat]
    [filters]                       — in the row while not folded; with fold="narrow",
                                      compact fields of one width
    [fold control]                  — while folded: Button outline/neutral/sm icon="filter",
                                      label filters, opens the panel
    [clear]                         — while isFiltered
    [count]                         — while resultCount is given
  [panel]                           — while folded and open: Popover presentation="sheet",
                                      named by filters, the filters in a column
```

## Recipe (exact tokens)

Root: `<Inline gap={3} wrap>` grammar (row-gap = column-gap). Order: search, filters (or the
fold control), clear, count.

| Part | Tokens |
| --- | --- |
| search | a `.search` part around the field: grid · `flex: 1 1 auto` · min-width `0` · max-width `calc(var(--pm-space-10) * 4)` · not drawn without `search` *(the field starts at its own width and takes the room the row has left, up to four of `--pm-space-10`, so its placeholder is read whole where there is room. It grows from the field's own width, so it never sends a control to the next line that fitted beside it at that width. The count's margin takes what the seat leaves)* |
| clear | Button `ghost/neutral/sm icon="clear" label="Clear filters"`, rendered only while `isFiltered` |
| count | `text.sm` · `--pm-text-muted` · margin-left auto (right-aligned on the row) |
| root | `container-type: inline-size` · `inline-size: 100%` *(container-first responsiveness: the 100% is required, because a size container's width does not come from its contents)* |
| clusters, narrow container | `flex: 1 0 100%` below a `36rem` **container**, so every cluster takes its own line *(a search field, a filter and a count side by side in a 340px row are too narrow to use; stacked, each is usable)* · the search field's seat takes the whole line too: its max-width holds only in a row it shares, and on a line of its own it would end short of the filters under it |
| clusters, narrow container, folded | the search takes its own line; the fold control, the clear control and the count share the next line, the count at its end *(three short clusters fit a phone's line, and the first result stays on the first screen)* |
| a filter in the row, `fold="narrow"` | `flex: 0 1 calc(var(--pm-space-10) * 2)`, `min-inline-size: calc(var(--pm-space-9) * 2)`: compact fields of one width that share the row, each shrinking to the floor before it wraps *(a Slider fills what it is given and would take the whole line, and a FormField around one would take its label's width)* · `align-self: flex-start`, so the labels of FormFields of different heights share a line *(centred, a Slider's field, taller by its value's line, puts its label above the others)*. A filter that holds a date field (its segments carry `data-segment`) keeps its own width, because the segments do not shrink and a range of two dates is wider than the compact width. So does a filter that is or holds a SegmentedControl or a RadioGroup (`role="radiogroup"`), because its options share the width they are given and four segments at the compact width end in an ellipsis after a letter each. Without `fold` each filter keeps its own width |
| fold control | Button `outline/neutral/sm icon="filter" label={messages.filters}`, expanded while the panel is open. While something is filtered the clear control beside it says so |
| panel | Popover `presentation="sheet" label={messages.filters}`: anchored under the fold control from a `30rem` window, a modal bottom sheet below it |
| panel body | a column · gap `--pm-space-4` · `inline-size: calc(var(--pm-space-10) * 3)`, the sheet's width below `30rem` · each filter at the column's full width |

All controls `sm` (conventions: filters never compete with the page's primary).

**This is the vocabulary's filter row.** Container-first responsiveness (`docs/layout.md`) says
a row of controls wraps, and this is the row of fields the rule refers to. A row of commands
that keeps one line is a `Toolbar` (`toolbar.md`), which moves what does not fit into a Menu.
An `Inline` with `wrap` uses one gap for both axes. Below the `36rem` container threshold, wrapping no
longer helps and each cluster takes its own line. `36rem` is a rem literal with a comment,
because a breakpoint is geometry, not theme. PageHeader's title/actions row and ListPage's
filter row already wrap and need nothing extra. The narrow rule is written `.bar > * > *` and
reaches through the bar's own `Inline`. A component may depend on its own anatomy, and
`Inline`'s props are deliberately closed, so the rule cannot be passed as a prop.

## States

Entries: unfiltered (no clear), filtered (clear shown), with count, wrapping (narrow
container), folded while filtered, folded with nothing filtered. `requiredSelectors`:
`[data-filtered]`, `[data-folded]`.

## Behaviour

**Folding.** With `fold="narrow"` the bar measures its own width, on mount and on every resize,
because it must know where to render the filters, which a container query cannot tell it. A
filter is rendered once: in the row, or in the panel. The panel's open state belongs to the
folded arrangement, so a bar that widens past the threshold closes it, and narrowing again does
not show it open when nobody pressed anything. A server renders the row, and the bar folds
before the first paint in a browser.

**The filters are the application's.** A filter in the panel unmounts when the panel closes, so
each filter holds its value in the application (`value` with `onChange`), as every filter of a
records screen does. A filter's change applies at once, as in the row: the panel has no Apply
button, and the results under it change as they would with the filters in view.

**What stays in the row.** The search field stays in view, because it is the screen's first
control. The clear control and the count stay beside the fold control, so a person sees that
something is filtered, sees the result of a change, and clears without opening the panel.

## Motion

The clear button appears and disappears with `fade` (`control`). Count text updates are not
animated, because numbers change instantly and only surfaces animate.

## Icons — `clear`, `filter` (the fold control) (plus composed controls' own). A11y — the count is wrapped in an
`aria-live="polite"` region announcing "`{shown} of {total} results`" after filter
changes settle. ListPage announces nothing itself, so a screen using FilterBar inside ListPage
gets the announcement without extra work. Controls carry their own labels (`aria-label` on
filter selects that have no visible label, per Relay's pattern). The fold control is named by
`messages.filters` and reports the panel open (`aria-expanded`), and the panel is a dialog named
by `messages.filters`: Popover's semantics, focus and dismissal, unchanged.

## Agent

An agent reads whether anything is filtered and the result count the bar shows (empty when the
application gives none), and clears the filters, which calls `onClear` as the clear Button
does. The filters belong to the application, so they clear when it passes the cleared state
back. While nothing is filtered there is no clear Button, so a clear fails. The clear Button is
the bar's own part, so it is withheld and the bar's `clear` stands in its place. The search
field and the filter controls are the application's own members: they stay an agent's, listed
within the FilterBar, and an agent fills and chooses in them. The FilterBar has no name of its
own: an agent finds it by the members within it.

An agent reads whether the filters are folded. While they are, the fold control is a Button
listed within the bar, and an agent presses it to open the panel, as a person does. The open
panel is a Popover listed within nothing of the bar's, because it is drawn outside the row, and
the filters are listed within it.

```agent
state filtered boolean as root data-filtered
state folded boolean as root data-folded
state result-count text
action clear calls onClear when filtered
withholds contents when filtered
```
