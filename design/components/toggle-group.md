# ToggleGroup

A row of pressable chips, any number of which may be on at once, applied immediately. It is
for filter chips over a list ("Open", "Mine", "Overdue"), the days a schedule repeats on, and
any short set of independent on or off settings that a person reads and changes at a glance.
The chips wrap onto further lines when the row runs out of room.

It rests on no substrate. Each chip is a native `<button>` with `aria-pressed`, the WAI-ARIA
toggle button, under one named `role="group"`.

How it differs from the three members a reader will confuse it with:

- **Not SegmentedControl.** A SegmentedControl always holds exactly one value, and choosing a
  segment unchooses the others. Here every chip is its own decision: pressing one never changes
  another, and none pressed is a lawful answer ("no filter"). One value that is always held is
  a SegmentedControl.
- **Not CheckboxGroup.** A CheckboxGroup is a form field: a question with its answers, named by
  FormField's label, drawn as boxes beside labels in a column. A ToggleGroup is a toolbar or
  filter-row control. It acts at once, names itself with `label`, and draws each choice as a
  chip whose whole face is the target. Several choices that answer a form's question are a
  CheckboxGroup.
- **Not TagInput.** A TagInput holds values a person types in and removes. A ToggleGroup's
  choices are fixed by the application and only turn on and off; nothing is added or removed.

## Anatomy

```
[root — role="group", named by label; a row of chips that wraps]
  [toggle <button aria-pressed>]* — [glyph?] [label]
```

The glyph is the `confirm` check while the chip is on, else the option's `icon`, else absent.
The check takes the icon's place, as a platform's own filter chip does, so the chip says "on"
by its shape and not only by its colour.

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `options` | `{ value: string; label: string; icon?: IconRole; disabled?: boolean }[]` | required | items render from data, because free-form children invite ad hoc layout (Radio's law). SegmentedControl's option shape. A label is a word or two: a chip never wraps its own text |
| `value` / `defaultValue` / `onChange(values)` | `string[]` | `[]` | the values that are on. `onChange` reports them in **options order**, not press order, as CheckboxGroup does, so the answer is stable and comparable. `[]` is an answer, not an error |
| `label` | `string` | required | the group's accessible name (`aria-label` on the root), required because outside a form there is no FormField to name it: "Filter tickets", "Repeat on" |
| `size` | `'sm' \| 'md'` | `'md'` | control heights per conventions §2, SegmentedControl's two. No `lg`: the chips sit in toolbars and filter rows beside `sm`/`md` controls |
| `disabled` | `boolean` | `false` | group-level; per-option `disabled` in `options` |
| `name` | `string` | — | posts each value that is on under this name, in options order, as a CheckboxGroup does; none on posts nothing |

**The form.** The chips act immediately. With `name`, hidden inputs also post the values that
are on, so a form that holds the group sends them with the rest; a disabled group posts nothing.
A form's reset puts back the values the group was drawn with, and a disabled `<fieldset>` around
it disables it.

No `variant`: there is one look, chips that wrap. A joined row of toggles reads
as SegmentedControl's track and would say "one of these" to the eye while meaning "any of
these". No count on an option: a count beside a filter is information about the list, which the
list's FilterBar already reports.

Attributes: root `data-size`, `data-disabled?`; each toggle `data-state="on|off"`,
`data-disabled?`, beside the native `aria-pressed` and `disabled`.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| root | `display: flex` · `flex-wrap: wrap` · gap `--pm-space-3` in both directions (Inline's `gap={3}`, FilterBar's row) · at most its container's width, and at least nothing: in a flex or grid parent it may be narrower than its longest label, so its chips wrap and that label ends, rather than the row running past a phone's edge |
| toggle | height `--pm-control-height-sm\|md` (§2) · radius `--pm-radius-control` (control class, §3) · border `1px solid --pm-border-field` · bg transparent · text `--pm-text-primary` · `text.xs\|sm` quartet per §2, at the label weight `--pm-text-label-weight` (§6) on and off alike · `cursor: pointer` · at most the root's width · composes the focus ring (inside the edge), state feedback and press feedback |
| toggle padding | §2's padding-x on both sides, plus half the glyph lane (the size's icon plus its gap, §2) on each side while the chip draws no glyph. A chip with a glyph draws the glyph in that lane, so a chip is the same width on and off and the row never reflows when a chip is pressed |
| glyph | §2's icon size and icon–label gap · `currentColor`, decorative |
| label | one line · ends in an ellipsis where the chip is narrower than its label (a chip at most the row's width, at 320px) |
| toggle hover (off) | bg `--pm-bg-subtle` · border `--pm-border-strong` (§11's ghost wash, Button outline's hover) |
| **toggle on** | §11's selection treatment: bg `--pm-accent-subtle` · border `--pm-accent-bg` at the same `1px` · the `confirm` glyph in `--pm-accent-text`. The label keeps `--pm-text-primary` |
| toggle on, solid | under a system that sets `overrides.chip.on: solid` (the flag `--pm-chip-on`): bg `--pm-accent-bg` · border `--pm-accent-bg` · the label and the `confirm` glyph in `--pm-accent-contrast`, as Button's solid accent is drawn. The glyph stays |
| toggle on hover | nothing changes (§11: the chip is already chosen) |
| toggle disabled | text `--pm-text-disabled` · border `--pm-border-subtle` · bg transparent · no hover, no press · `cursor: not-allowed` |
| on + disabled | bg `--pm-bg-subtle` · border `--pm-border-subtle` · the glyph kept, in `--pm-text-disabled`, so the state stays legible while the emphasis drops (ChoiceCard's rule) |
| focus | the shared ring on the focused toggle (§4, inside the edge) |

**Pressed is never colour alone: the check carries it.** A monochrome reader, or one on a
palette where the accent wash is near the paper, sees the check where a tint may vanish. The
wash and the border agree with the check and do not replace it.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| none pressed — no filter is an answer | Open / Mine / Overdue, label "Filter tickets", no value props | root `role="group"`, `data-size="md"`; every toggle `aria-pressed="false"` |
| two pressed | `defaultValue={['open', 'overdue']}` | two toggles `data-state="on"`, each with the check |
| with icons — the check takes the icon’s place | Email / Comments / Push (`mail`, `comment`, `notification`), Comments on | icons leading; the pressed chip's check in the icon's place |
| days of the week — the chips wrap | Mon to Sun, weekdays on, label "Repeat on" | seven chips that wrap at 320px |
| a long label ends in an ellipsis | one option whose label is longer than the row | the chip is the row's width and its label ends in an ellipsis |
| one option disabled | Overdue disabled | that toggle `data-disabled`, `disabled` |
| disabled | `disabled`, Open on | `data-disabled` on the root and every toggle |
| sm | `size="sm"` | `data-size="sm"` |
| controlled | `value` + `onChange` | the pressed chips follow the prop |

`requiredSelectors`: `:hover`, `:focus-visible`, `:active`, `[data-state="on"]`,
`[data-disabled]`. Hover, focus and press are pseudo-classes; the on and disabled toggles carry
their attributes on children of the root, which the fixture's `expect` does not see.

## Motion

Nothing travels. The wash, the border and the text colour change on §7's state-feedback list,
and the toggle takes §7's press feedback. The check fades in over `duration-control` each time it
is drawn (the convention's one-shot `fadeIn`), and goes at once when the chip turns off. Under
reduced motion and at `none` the check appears and the colours snap.

## Icons

`confirm`, the on state's glyph, decorative: `aria-pressed` carries the state. Per-option
`icon`, leading and decorative, replaced by `confirm` while the chip is on.

## A11y

The root is `role="group"` named by `label`. Each chip is a native `<button type="button">`
whose accessible name is its label, with `aria-pressed` saying whether it is on. **Tab reaches
every chip, and the arrow keys do nothing.** This is CheckboxGroup's rule: each chip is an
independent decision, and a group of independent decisions is a set of tab stops, not one
composite that the arrows walk (WAI-APG gives the toggle button no composite of its own).
SegmentedControl's one tab stop belongs to a value that is always held. Space and Enter press
the focused chip, as on any button. A disabled chip is no tab stop (§5). The glyph is
decorative. The value applies at once; nothing waits for a submit.

```contract
role root group
name root from label
key Tab moves-focus-next on toggle when none pressed
key ArrowRight nothing on toggle when none pressed
key Space selects on toggle when none pressed
key Enter selects on toggle when none pressed
attr toggle aria-pressed=false when none pressed
attr toggle aria-pressed=true when two pressed
```

## Agent

An agent reads which options are on, the options, and whether the group is disabled, and
chooses which options are on. An option's id is its `value`. `choose` sets the whole set of
enabled options that are on, and `onChange` reports it in options order, as it reports a
person's press, whether or not the caller controls the value. An empty list turns every enabled
option off, which is an answer here. A disabled option keeps what it holds, on or off, because a
person cannot change it either, and a choice that names one is refused. A disabled group lists
no action.

```agent
state value ids
state options choices
state disabled boolean as root data-disabled
action choose ids sets value calls onChange when one option disabled
```
