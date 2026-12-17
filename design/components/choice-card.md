# ChoiceCard

ChoiceCard is a choice the reader can weigh before making it: radio or checkbox
semantics on a card with room for a mark, a label and a line of copy that sells the
option. The mark is an icon role, or a provider's brand mark where the option is a
provider. Substrates: `@radix-ui/react-radio-group` (`mode="single"`) and
`@radix-ui/react-checkbox` (`mode="multiple"`).

How it differs from its nearest neighbours:

- **Not Card.** `card.md` says this itself: selection cards are ChoiceCard's, because
  choosing is not navigating. ChoiceCard borrows Card's *geometry* (border, radius,
  padding) and deliberately not its elevation. A choice sits in the page and is not
  raised above it. Its hover is §11's ghost wash, never Card's lift, because elevation
  on hover is the navigation grammar and would suggest a destination.
- **Not RadioGroup / CheckboxGroup.** Same semantics, bigger canvas. When the answers
  need describing (plan tiers, channel options) and the layout is a grid, use this
  member. A plain question with short answers stays a list.
- **Not a button grid.** A ChoiceCard holds state and performs no action.

## Anatomy

```
[root — radiogroup | group; the option grid]
  [option — Card-register surface; the WHOLE area is one <label>]*
    [control — radio | checkbox, visually hidden but real]
    [mark? — an icon role, or a provider's BrandMark; above the label, or at its start]
    [label]
    [description?]
    [confirm glyph — checked only, top-right]
```

`layout` places the mark. `stacked` (the default) draws it above the label, for options
whose description carries the choice. `inline` draws it at the label's inline start,
for options that are a mark and a name (an app, a provider, a payment method), which
stacked would draw twice as tall as they need. The layout is the caller's choice and
never follows from the options: a set of options with no descriptions keeps the
layout it was given.

## API

One component with two prop shapes, discriminated on `mode`: a union, not two members
and not a loose `string | string[]` everywhere. The canvas, recipe and grid are
identical in both modes; only the kind of choosing differs. Disallowed pairings
(`mode: 'single'` returning `string[]`) must not type-check, following Card's
`href`/`label` pairing and Button's disallowed-grid precedent. `mode` is required, not
defaulted, because the call site must state which kind of choice it offers the reader,
and a default would hide that.

```ts
type ChoiceCardProps = {
  options: ChoiceCardOption[]
  label: string // the group's accessible name
  columns?: 1 | 2 | 3 // default 1 — a ceiling, not a promise (grid.md's law)
  minColumns?: 1 | 2 | 3 // default 1 — the floor (grid.md, "The floor")
  layout?: 'stacked' | 'inline' // default 'stacked'
  disabled?: boolean
} & (
  | { mode: 'single'; value?: string; defaultValue?: string; onChange?: (value: string) => void }
  | {
      mode: 'multiple'
      value?: string[]
      defaultValue?: string[]
      onChange?: (values: string[]) => void
    }
)

// An option has an icon role or a provider's brand, never both.
type ChoiceCardOption = ChoiceCardIconOption | ChoiceCardBrandOption

interface ChoiceCardIconOption {
  value: string
  label: string
  description?: string
  icon?: IconRole
  disabled?: boolean
  brand?: never
}

interface ChoiceCardBrandOption {
  value: string
  label: string
  description?: string
  icon?: never
  disabled?: boolean
  brand: BrandName // BrandMark's closed set: 'google' | 'microsoft' | 'github'
}
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `mode` | `'single' \| 'multiple'` | required | the discriminant: radio substrate vs checkbox substrate |
| `options` | `ChoiceCardOption[]` | required | items render from data (Radio's rule); `description` is the two-line register that Combobox defines. An option's mark is `icon`, an icon role, or `brand`, a provider's mark from `BrandMark`'s set (`icon.md`, "Brand marks"), never both: the type refuses an option with both |
| `value` / `defaultValue` / `onChange` | `string` shapes at `'single'`, `string[]` at `'multiple'` | — | single mirrors RadioGroup: it may render with nothing chosen, and cannot be cleared once chosen. Multiple mirrors CheckboxGroup: `[]` is an answer, and `onChange` reports checked values in **options order** |
| `columns` | `1 \| 2 \| 3` | `1` | the card grid, container-first. The count is a ceiling that the container resolves on Grid's own ladder (N ≥ `44rem`, `ceil(N/2)` in the middle band, 1 below; `grid.md`) |
| `minColumns` | `1 \| 2 \| 3` | `1` | the floor: the fewest columns drawn however narrow the container, Grid's `minColumns` exactly (`grid.md`, "The floor"). A floor above `columns` is `columns`, as Grid resolves it. `1` is the ladder alone |
| `layout` | `'stacked' \| 'inline'` | `'stacked'` | where an option's mark sits: above the label, or at its inline start (Anatomy) |
| `label` | `string` | required | the group's accessible name (`aria-label` on the root) |
| `disabled` | `boolean` | `false` | group-level; per-option `disabled` in `options` |
| `invalid` | `boolean` | `false` | the choice is wrong or missing; set by FormField from its `error`. Every card not chosen takes the danger border |
| `id` | native passthrough | — | on the group. FormField sets it, so an ErrorSummary link reaches the field and puts focus on its first card |
| `name` | `string` | — | posts the choice under this name: the chosen value at `'single'`, or an empty string while nothing is chosen; each chosen value, in options order, at `'multiple'` |

**In a FormField.** ChoiceCard is a group, as RadioGroup is: FormField names it by association
(`aria-labelledby` on the root naming the field's label, over `label`), describes it, marks it
required and invalid, and puts its `id` on the root. A choice the form refuses is its field's
error, and ErrorSummary's link to it puts focus on the group's first card (`error-summary.md`).

**The form.** With `name`, hidden inputs post the choice, and a disabled ChoiceCard posts
nothing. A form's reset puts back the choice the cards were drawn with, and a disabled
`<fieldset>` around the group disables it.

Attributes: root `data-disabled?`, `data-invalid?`, `data-columns`, `data-min-columns?` *(Grid's
published mechanism, exposed by composing Grid's ladder and floor instead of restating them; the
floor in use, written only when it is two or more)*, `data-layout`; options
`data-state="checked|unchecked"`, `data-disabled?`.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| option grid | gap `--pm-space-4` · columns per the API's ceiling and floor, on Grid's responsive rule and floor |
| option card | bg `--pm-bg-surface` · border `1px solid --pm-border-subtle` · radius `--pm-radius-surface`, Card's surface class, so a system's `assign.radius.surface` reaches it as it reaches a Card (`--pm-radius-lg` by default) · padding `--pm-space-6`, `--pm-space-5` in a container narrower than `30rem` (`docs/layout.md`, "Narrow spacing") (Card's surface geometry; no shadow, see "Not Card") · `cursor: pointer` |
| icon | `--pm-icon-size-md` · `--pm-text-secondary` · top, gap `--pm-space-3` to label · decorative |
| brand mark | `BrandMark` at the icon's seat and size (`md`), in the provider's own colours; GitHub's one-colour mark takes `--pm-text-primary`, the label's colour, as it takes the label's in a ProviderButton · decorative |
| inline layout | the option is two columns: the mark's, as wide as the mark, and the copy's. The mark is one label line tall (`--pm-text-sm-size` × `--pm-text-sm-line-height`), so it is centred on the label's first line however far the label wraps, with `--pm-space-3` to the label at its inline end and none below. The description sits under the label, aligned with the label's text and not under the mark. An option with no mark draws its copy at the padding |
| label | `text.sm` quartet · `--pm-text-primary` |
| description | `text.xs` quartet · `--pm-text-muted` · top gap `2px` (the two-line item register from `combobox.md`, as CheckboxGroup uses it) |
| hover (unchecked) | bg `--pm-bg-subtle`, §11's ghost wash, and nothing else: border and elevation do not change |
| **checked** | conventions §11's selection treatment for this anatomy: the accent wash on the surface, the border *colour* changed to the accent at the same `1px` (the colour changes, the width never does), and the `confirm` glyph in `--pm-accent-text` at the top right (`--pm-icon-size-md`, inset `--pm-space-4` from the top and right edges). Label, description and icon colours do not change, because §11's channels are the whole change |
| checked hover | nothing changes (§11) |
| glyph lane | the copy column reserves `padding-inline-end: calc(var(--pm-icon-size-md) + var(--pm-space-2))` in **both** states. The glyph appears in space that was always reserved, so nothing shifts and no first line runs under it |
| disabled option | text and icon `--pm-text-disabled` · bg `--pm-bg-subtle` · border `--pm-border-subtle` (§5's collapse) · `cursor: not-allowed` · no hover |
| checked + disabled | the collapse above, with the glyph kept in `--pm-text-disabled`, so the state stays legible while the emphasis drops |
| disabled brand mark | ProviderButton's disabled mark: `filter: grayscale(1)` · `opacity: 0.5`. A mark has its own fills, so it is desaturated as a whole and never repainted in a theme colour; GitHub's one-colour mark takes `--pm-text-disabled` first |
| invalid | every card that is not checked takes border `--pm-danger-border` at the same `1px`, as an invalid field's frame does; a checked card keeps its accent border, which shows the choice |
| focus | the shared focus ring (conventions §4) drawn **on the card** via `:has(:focus-visible)`. The hidden control takes focus, but the card is what the eye tracks (this mirrors `card.md`'s interactive contract) |

**Selection is never colour alone: the glyph carries it.** A monochrome reader, or any
reader on a palette where the wash is close to the paper, sees the check where a tint
may disappear. The wash and border agree with the glyph and do not replace it.

The control element is visually hidden but **real**: a true form control that the card
wraps as its `<label>`, never a painted `div` with `aria-checked` set by hand. State,
keyboard and serialisation stay with the substrate.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| single 3-up | plan tiers Starter "For side projects and solo queues" · Team "Shared inboxes for up to 20 agents" · Scale "SSO, audit log, unlimited agents", `columns={3}`, `defaultValue="team"` | root radiogroup semantics, one `data-state="checked"`, glyph on it |
| multiple 2 selected | notification channels, `defaultValue={['email', 'inapp']}` | two `data-state="checked"` |
| descriptions + icons | Email `inbox` "Every public reply, in your inbox" · In-app `notification` "Badges in the sidebar as it happens" · Chat `comment` "Mirror threads to your chat tool" · Webhook `link` "POST every event to your endpoint" | icon top, two-line copy |
| disabled option | Webhook disabled ("available on Scale") | `data-disabled` on the card |
| disabled | `disabled`, single | `data-disabled` on the root and every card |
| invalid | `invalid`, nothing chosen | root `aria-invalid="true"`, `data-invalid`, every card in the danger border |
| 2-column | `columns={2}` | the ceiling, container-resolved |
| a floor of two | plan tiers, `columns={3} minColumns={2}` | `data-min-columns="2"`; two across however narrow the container |
| inline | notification channels, `layout="inline"` | `data-layout="inline"`; the icon beside the label, the description under the label |
| brand marks, inline | Google · Microsoft · GitHub (disabled) by `brand`, `layout="inline"`, `columns={3}` | each mark in its provider's colours beside its name; the disabled one desaturated |
| brand marks, stacked | Google and Microsoft by `brand`, with descriptions, `columns={2}` | each mark above its name |

`requiredSelectors`: `:hover`, `:has(:focus-visible)`, `[data-state="checked"]`,
`[data-disabled]`, `[data-invalid]`.

## Motion

The glyph enters with `spring-pop` and exits with `fade` at `controlExit`. This is
Checkbox's own indicator binding, unchanged, because this is the same control on a
larger canvas, not a new temperament. Wash and border colours use §7's shared
state-feedback list. At `none`: the glyph appears and the colours snap.

## Icons

`confirm` is the selection channel, in `--pm-accent-text` (decorative to assistive
tech, because the control carries the state). Per-option `icon`, at the mark's seat,
decorative. Relay uses `inbox` for email, `notification` for in-app, `comment` for chat
and `link` for webhooks. Per-option `brand` draws `BrandMark` (`icon.md`, "Brand
marks") at the same seat, decorative, because the label names the provider: an option
that *is* a provider shows its mark beside its name. The set of brands is BrandMark's
and grows only there.

## A11y

`mode="single"` is a radiogroup named by `label`: one tab stop, and arrows move focus
*and* selection (Radix's roving focus), and Space selects the focused card. `mode="multiple"`
is `role="group"` over real checkboxes: **Tab reaches every card, and arrows do nothing.**
This is CheckboxGroup's rule, unchanged: moving through independent decisions with a key that
also acts makes readers check things they never chose (WAI-APG's own split). Each card is a real
`<label>` for its hidden but real control, so the whole surface toggles. A
`description` gets an id wired to its own control's `aria-describedby`, so per-option
help is announced with its option and never merged. Wash, border and glyph are visual
channels only. State is `aria-checked`, and the group name comes from `label`, not
from reading the card aloud as one string. An icon and a brand mark are `aria-hidden`:
the option's name is its label alone, so a brand option reads "Google", never "Google,
Google". `layout` and `minColumns` change where things are drawn and nothing that is
announced.

```contract
role root radiogroup when single 3-up
name root from label when single 3-up
key ArrowRight moves-focus-next on card when single 3-up
key Space selects on card when single 3-up
role root group when multiple, 2 selected
key Tab moves-focus-next on card when multiple, 2 selected
key ArrowDown nothing on card when multiple, 2 selected
attr root aria-invalid=true when invalid
attr root data-min-columns=2 when a floor of two
attr root data-layout=inline when inline
attr mark aria-hidden=true when brand marks — a provider
```

## Agent

An agent reads the chosen values, the options, the mode and whether the group is disabled, and
chooses. The value is a list of ids in both modes, so one fence serves both: in `single` it holds
at most one id, and in `multiple` the checked ones in options order. An option's id is its
`value`. In `single`, `choose` takes exactly one id, because a single choice cannot be cleared,
and `onChange` reports it as a person's press does. In `multiple`, `choose` sets the whole
selection of the enabled options, as CheckboxGroup's does, and a disabled option keeps what it
holds, because a person cannot change it either. In both modes the choice goes through the
member's own value, whether or not the caller controls it. A disabled option is refused, and a
disabled group lists no action.

```agent
state value ids
state options choices
state mode text
state disabled boolean as root data-disabled
action choose ids sets value calls onChange when disabled option
```
