# PricingTable

A product's plans side by side on a public page: each plan's name, its price, who it is for,
what it includes and lacks, and the one action that starts it. The plans' prices, feature lists
and actions line up across the plans whatever the length of the copy above them, so a reader
compares the plans by looking across. It has no substrate: it is a list of plans, each drawn on
Card's surface.

PricingTable is not a feature comparison. A matrix of every feature against every plan, with a
row per feature and a column per plan, is a `Table`, whose cells a reader compares across. A
PricingTable is a list of offers, each read down, and a page that needs both draws the Table
under it. It is not a `ChoiceCard` group either: choosing a plan here starts something through
the plan's action, and holds no value a form posts. A plan picker inside a checkout form is a
ChoiceCard group.

A price is a string the product has already formatted, as Stat's value is: the currency, the
period, the tax and the rounding are the product's decisions. A monthly and yearly switch is not
part of the member. The page holds a `SegmentedControl` above the table and passes the plans
for the period it shows, because the plans, their prices and often their features differ by
period, and the page already holds them.

## Anatomy

```
[root — <ul>, named by label]
  [plan <li>]*                      — Card's surface; the featured plan with an accent edge
    [head]
      [name — <h2|h3|h4>]
      [Badge]?                      — "Most popular"
    [description — <p>]?
    [price — <p>]
      [amount]                      — a figure, Stat's value's step
      [period]?
    [features — <ul>]?
      [feature <li>]*
        [check — Icon confirm, decorative | Icon remove, named by excludedLabel]
        [line]
    [action]?                       — a Button, or a Link drawn as a Button with href
```

## API

```ts
interface PricingTableProps {
  plans: PricingPlan[] // in reading order; the featured plan keeps its place. Empty renders nothing
  label: string // names the list: "Plans", not "Pricing table"
  headingLevel?: 2 | 3 | 4 // the plans' names' element; default 2. Every level draws the same
  excludedLabel?: string // what a screen reader hears before a line a plan lacks; default "Not included". The localization seam
  onNavigate?: (href: string) => void // the routing seam (`link.md` §Routing) for every action with an `href`
}

interface PricingPlan {
  id: string // stable and unique in the table, and saying which plan it is: the id an agent chooses a plan by
  name: string // a heading at `headingLevel`
  price: string // already formatted by the product: "$29", "Free", "Custom"
  period?: string // what the price is for, already formatted: "per seat per month, billed yearly"
  description?: string // who the plan is for, in a sentence
  features?: PricingFeature[] // what the plan includes, in reading order, and what it lacks
  action?: PricingAction // the one action that starts the plan
  featured?: boolean // the plan the product recommends, at most one
  badge?: string // a word or two beside the name: "Most popular"
}

interface PricingFeature {
  label: string // one line, in the product's words
  included?: boolean // `false` for a line the plan lacks
}

interface PricingAction {
  label: string // "Start free trial", "Contact sales"
  href?: string // the action opens a page: a Link drawn as a Button
  onSelect?: () => void // the action is a command: a Button. Ignored with `href`
}
```

`label` is required because the list is rarely the only one on a page, and a list named
"Pricing table" says nothing. `headingLevel` is Card's: a table under the page's `<h1>` keeps the
default `2`, and a table under a "Pricing" heading of its own passes `3`.

`featured` marks the plan the product recommends, and `badge` says why in words. A badge may
stand on any plan ("New"); the featured plan's is drawn in the accent, the others' in the
neutral tone. A featured plan should carry one, because the badge is the words a screen reader
hears: the accent edge and the solid action are what a sighted reader sees.

`excludedLabel` is a string with a default, as Stat's `loadingLabel` is, because it is one word
group with no value in it.

A plan's action is optional, because a plan a reader cannot start yet still has a price (a plan
the reader is on, on an account's billing page, has no action). There is no `current` plan, no
disabled action and no loading action in this version: a page that needs them passes a plan
without an action and says so in its description.

Kept out, with the alternative: a feature comparison matrix (a `Table`); a monthly and yearly
switch (a `SegmentedControl` above the table, as above); a struck-through old price and a
discount (the product writes both into `price` and `period`, or into `badge`); a plan's icon or
picture (a plan is named by words).

Attributes: the root carries `data-columns`, the number of plans up to four. The featured plan
carries `data-featured`, and a line a plan lacks `data-excluded`. A plan, and a line it
includes, carry none at rest.

## The columns

Plans stand side by side where each has `15rem`: two plans from a container of `30rem`, three
from `45rem`, four from `60rem`. Below its line a table of three plans is one column, and not two
and one, because a plan alone on a row has no neighbour to line up with. Four plans are two by
two from `30rem`. A fifth plan starts a second row of four. In one column the plans are in the
order given, the featured one included: the table never moves the featured plan first, because
the order a reader sees and the order a screen reader reads must be one order.

The list is drawn on twelve tracks and each plan spans `12 / N`, Grid's mechanism, so the list is
the container its plans measure and no wrapper is needed. The thresholds are rem literals, as
every container threshold is: a breakpoint is geometry, not theme.

## The rows

Each plan is a subgrid of five rows of the list: the head, the description, the price, the
features and the action. Plans side by side share the rows, so their prices start on one line
when their descriptions differ in length, and their actions on one line when their feature lists
do. Each part is placed in its own row, so a part a plan lacks leaves its row empty in that plan
and the parts under it stay in their rows.

The spacing between the parts is the parts' own, and the list has no row gap. A subgrid takes
its parent's gap between its own rows too, and a row that no plan fills would keep half of it.
So a part no plan has leaves a row of no height, and the room between two rows of plans is the
margin above each plan after the first row, which each band of the columns sets for its count.

Subgrid is drawn by every engine the gates run (Chromium, Firefox and WebKit).

## The price

A price is a figure (`design/components/README.md` §14), drawn as Stat's value: one line that
never breaks inside itself, at `text.3xl` with tabular figures. Where a plan is too narrow for
it, the price steps down Stat's ladder, `text.3xl`, `text.2xl`, `text.xl`, `text.lg`, and below
the last step it is scaled to the plan's width. Each plan's price is fitted on its own. The
period is words, and wraps on its own line under the price.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `container-type: inline-size` · twelve `minmax(0, 1fr)` tracks · column gap `--pm-space-5` · no row gap · no list markers, no margin or padding |
| plan | Card's surface: bg `--pm-bg-surface` · border `1px solid --pm-border-subtle` · radius `--pm-radius-surface` · shadow `var(--pm-shadow-resting), var(--pm-shadow-inset-top)` · padding `--pm-inset-surface`, and `--pm-inset-surface-narrow` in a container narrower than `30rem` · a subgrid of five rows with one `minmax(0, 1fr)` column · the room between rows of plans: margin-block-start `--pm-space-5` on each plan after the first row |
| plan, featured | border `--pm-accent-bg` · a `1px` inset ring of `--pm-accent-bg` inside it, before the surface's shadows, so the edge is two hairlines and the box is the other plans' to the pixel |
| head | a row that wraps · centred · `space-between` · gap `--pm-space-2` `--pm-space-3` |
| name | `text.lg` quartet (Heading's `lg` step) at every level · `--pm-text-primary` · margin 0 · a long word breaks |
| badge | `Badge`: `solid` `accent` on the featured plan, `soft` `neutral` on any other |
| description | `text.sm` quartet · `--pm-text-secondary` · padding-block-start `--pm-space-2` |
| price | column · gap `--pm-space-1` · padding-block-start `--pm-space-5` |
| amount | `text.3xl` quartet, its line box `text.3xl`'s at every step · `--pm-text-primary` · `font-variant-numeric: var(--pm-font-numeric)` · `white-space: nowrap` · `min-inline-size: 0` · stepped: `data-fit="2xl"`, `"xl"`, `"lg"`, that step's size and tracking |
| period | `text.sm` quartet · `--pm-text-secondary` |
| features | column · gap `--pm-space-3` · padding-block-start `--pm-space-5` · no markers |
| feature | row · gap `--pm-space-2` · `text.sm` quartet · `--pm-text-primary` · the words wrap beside the mark |
| check | Icon `sm` in a box one `text.sm` line tall, so the glyph sits on the first line · `--pm-accent-text` |
| feature, excluded | words and glyph `--pm-text-muted` · no strike-through, because a struck line is harder to read and the glyph already says it |
| action | a grid cell, so the Button or the Link fills the plan's width · padding-block-start `--pm-space-6` · `size="lg"` · featured: `solid` `accent`; any other: `outline` `neutral` |

Right to left, the plans, the heads and the feature lines run from the right: every rule is a
logical property or a grid placement.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| three plans — the middle one featured | three plans with descriptions, periods but one, features with a lacking line, Button actions; the middle one `featured` with a badge | `aria-label="Plans"`, `data-columns="3"` |
| actions that open pages | the same plans, each action with `href` | Links drawn as Buttons |
| two plans | the first two | `data-columns="2"` |
| four plans | four plans | `data-columns="4"` |
| optional parts left out — no badge, description, period, features or action | a plan with a name and a price only, and one with a period, features and an action | no element for a missing part; the rows still line up |
| long copy | a long name and badge, a long unbroken price, a long period, long lines and an unbroken word | everything inside its plan; the price on one line |
| names at level 3 | `headingLevel={3}` | `<h3>`s |
| empty — the page leaves the section out | `plans={[]}` | renders nothing |

`requiredSelectors`: none. The featured plan and a lacking line are attributes a prop sets, and
the action's hover, focus and pressed states are Button's and Link's own.

There is no loading, disabled, selected or invalid state in this version (API). An empty table
renders nothing, because a pricing section with no plans is the page's to leave out.

## Motion

None of its own. The action moves as Button does.

## Icons

`confirm` before a line a plan includes, decorative: a line in a plan's list is included unless
it says otherwise, so the glyph adds no word. `remove` before a line it lacks, named by
`excludedLabel`, so a screen reader hears "Not included" before the line and the mark is not the
only signal.

## A11y

A `<ul>` named by `label`, with `role="list"`, because WebKit drops the role of a list drawn
without markers, and one `<li>` per plan in the order given. Each plan's name is a real heading
at `headingLevel`, so a reader moves from plan to plan by heading. The reading order is the
drawing order: the name, the badge, the description, the price and its period, the lines, then
the action. The price and the period are two blocks, so a screen reader reads them as two
phrases and not one run-together word.

The featured plan is marked by more than colour: an edge of two hairlines where the others have
one, a solid action where the others' are outlined, and its badge, which a screen reader reads
after the name. A lacking line is read with `excludedLabel` before it.

The action is a real Button, or a real Link with `href`, named by its label. Its label often
repeats from plan to plan ("Start a trial"), and the plan's heading before it says which plan it
starts.

```contract
role root list
name root from label
role name heading
```

## Agent

An agent reads the plans it can start and the one the product recommends, and starts one, as a
person presses its action. Each plan with an action is a choice whose id is the plan's `id` and
whose label is its action's words, the name a person reads on the control `choose` presses.
Those words often repeat from plan to plan ("Start a trial"), so a choice is told apart by its
id, and a product gives its plans ids that say which plan each is (`team`, not a payment
provider's price id). `featured` is the id of the featured plan, or `null` when none is. A plan without an
action is not a choice: a person cannot start it, and its words are the page's text, which an
agent reads there, as it reads every price and line.

`choose` presses the plan's Button or Link with its own click, so `onSelect`, `onNavigate`, the
application's navigation or the browser takes it as a person's press; a link the browser follows
leaves the page the agent acts on. The Buttons and Links are the table's own parts, so the table
withholds them and is listed in their place: an agent sees one table of plans, by their ids,
where a list of Buttons each named "Start a trial" would not say which plan each starts. A table with no action
is not listed: its element is the list only while a plan has an action.

```agent
state plans choices
state featured id
action choose id presses action
withholds contents
```
