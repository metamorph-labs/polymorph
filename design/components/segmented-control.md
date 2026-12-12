# SegmentedControl

A joined row of segments for picking one of a few values, applied immediately. It always
holds a value and is used in toolbars, page headers and filter rows.

Behaviour comes from Radix `@radix-ui/react-radio-group`. It is a separate member rather
than a Radio `segmented` variant because it is a different form factor.

How it differs from its two nearest neighbours:

- **Not Tabs.** Tabs show peer views of one thing, one at a time, and `tabs.md` rejects
  boxed and pill variants as "the same decision re-made with more chrome". A
  SegmentedControl is not a pill tab. It never shows or hides a panel. It *sets a value*,
  such as a period, a scope or a mode. If a choice changes which content region is
  visible, use Tabs.
- **Not RadioGroup.** The semantics are the same (one of a few options, all visible), but
  the use differs. RadioGroup is a form list: a question with its answers, wired through
  FormField, submitted later, and allowed to render with no choice made. SegmentedControl
  is a toolbar control: it acts immediately and is never empty. Radio's limit applies here
  too: more than about 5 options, or long labels, belong in a Select.

## Anatomy

```
[root — the track (Radix radio group): one joined row]
  [chip surface — one, over the checked segment]
  [segment (Radix item)]* — [icon?] [label]
```

With room, segments divide the track equally (`grid-auto-columns: minmax(min-content, 1fr)`;
the widest label sets the segment width). It is one control with N positions, not N separate
buttons side by side.
The chip is one element in the track, placed in the checked segment's column, so it can
travel between segments (Motion).

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `options` | `{ value: string; label: string; icon?: IconRole; disabled?: boolean }[]` | required | items render from data, because free-form children invite ad hoc layout (Radio's law) |
| `value` / `defaultValue` / `onChange(value)` | `string` | first option | always holds a value: uncontrolled with no `defaultValue` selects the first option, as Tabs does. The empty pre-choice state belongs to RadioGroup |
| `size` | `'sm' \| 'md'` | `'md'` | control heights per conventions §2. No `lg`: the control sits inline in toolbars, page headers and filter rows beside `sm`/`md` controls. A form-scale single choice is a RadioGroup in a FormField, not this at 44px |
| `label` | `string` | required | the group's accessible name (`aria-label` on the root), required because outside a form there is no FormField to name it |
| `disabled` | `boolean` | `false` | group-level; per-option `disabled` in `options` |
| `name` | `string` | — | posts the chosen option's `value` under this name, as a native radio group does |

**The form.** The control acts immediately. With `name`, a hidden input also posts the value it
holds, so a form that holds the control sends its setting with the rest; a disabled control
posts nothing. A form's reset puts back the value the control was drawn with, and a disabled
`<fieldset>` around it disables it. A question a form asks, with one answer, is still a
RadioGroup in a FormField.

Attributes: root `data-size`, `data-disabled?`; segments
`data-state="checked|unchecked"`, `data-disabled?`. Horizontal only. A vertical stack of
options is a RadioGroup.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| track | height `--pm-control-height-sm\|md` (§2) · bg `--pm-bg-subtle` · radius `--pm-radius-md` (control class, §3) · columns `minmax(min-content, 1fr)` · at most its container's width: offered less than its natural width, each segment's side padding gives way first, and a column is never narrower than its label at the least padding, so short labels give room to a long one and no label is cut · where the labels do not fit at the least padding, `overflow-x: auto` with no scroll bar drawn: the track pans sideways, every label whole *(the track's least width is otherwise its widest label times the count, and it runs past a phone's settings row)* |
| segment | full-height cell, transparent · `text.xs\|sm` quartet per §2, at the label weight `--pm-text-label-weight` (§6), checked or not · color `--pm-text-secondary` · padding-x per §2, which gives way down to `--pm-space-3`, and the label is never cut (below) · icon per §2's size and gap columns, decorative, never smaller · `cursor: pointer` |
| segment hover (unchecked) | color `--pm-text-primary` (as Tabs' trigger hover). §11's ghost wash would be invisible on the track's `--pm-bg-subtle`, and §11 only requires that hover never preview the selected treatment |
| **segment checked** | chip surface bg `--pm-bg-raised` · shadow `--pm-shadow-control` · text `--pm-text-primary` · the chip is inset `calc(var(--pm-space-2) / 2)` (2, the same as Switch's thumb inset) on every side · chip radius the track's radius less that inset, so the chip's corner and the track's share a centre at every control radius |
| segment checked hover | nothing changes (§11: the segment is already selected) |
| segment disabled | text `--pm-text-disabled` · no hover · `cursor: not-allowed` |
| checked + disabled | chip keeps `--pm-bg-raised` so the position stays legible (as Switch does when disabled and on), shadow `none`, text `--pm-text-disabled` |
| focus | the shared focus ring on the focused **segment** (§4) |

**The selected segment uses no accent by default, because of §11.** The selection
recipe's second channel is structural. This anatomy has no room for a `confirm` glyph
beside a short label, so the structural channel is the raised chip: the raised colour
plus the `--pm-shadow-control` seat on a subtle track, as on iOS. `--pm-bg-raised` is the
surface colour in light mode and a step lighter in dark, where elevation is lightness and a
shadow on a dark track does not show. The chip marks the
selection on its own. Hover changes only the text colour, so it cannot be mistaken for
selection, and the accent wash and border pair is not needed. Under `depth: flat` the seat
resolves to `none`, and the chip is a one-step surface lift plus the text step. Every flat
control makes the same trade with its shadows, and the chip's position still marks the
segment.

**Padding gives way before a label is cut.** A segment narrower than its label and §2's
padding on both sides draws its side padding smaller, equal on both sides, so the label stays
whole: six ratios ("1:1" to "21:9") in 319 pixels keep every label whole, where §2's padding
cuts the longer ones. The padding never goes below `--pm-space-3`, which keeps the text clear
of the segment's edge and of the chip's edge, inset half `--pm-space-2` inside it. A column is
never narrower than its label at that padding, so where equal shares would cut a long label, the
long label's column keeps that least width and the short labels share what is left. Where the
labels do not fit the track even at the least padding, the track pans sideways: every label
stays whole with `--pm-space-3` on each side and its icon at full size, the arrow keys bring the
focused segment into view, and a touch or a trackpad pans. No label ends in an ellipsis, because
CSS cannot both share the room by each label's least width and fall back to cutting a label. A
control whose segments fit at §2's padding draws exactly as it would with that padding alone.
The recipe holds the rest of §2's padding as a column on each side of the segment's content,
`minmax(0, rest)`: it counts whole in the control's natural width and gives way to nothing
before a label loses room. Compose lays its columns out the same way and pans its track
where the labels do not fit, and keeps every column at least the platform's hit target wide.
SwiftUI shares the width equally: its padding gives way down to `--pm-space-3`, then a label's
type shrinks by up to one step (`text.sm` to `text.xs`), as UIKit's segmented control shrinks its
titles, and only then is a label cut. Its track does not pan.

**Hit target:** the inset is visual only. The chip is drawn *over* the segment's cell, not
carved out of it by track padding, so each segment's hit area is the full track height and
§2's minimum holds at every density.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| three options | Open / Pending / Closed (Relay's queue scope), no value props | first segment `data-state="checked"`; never empty |
| with icons | Light / Dark / System (`mode-light`/`mode-dark`/`mode-system`), `defaultValue="dark"` | icons leading, second checked |
| disabled option | Closed disabled | `data-disabled` on the segment |
| disabled | `disabled` | `data-disabled` on the root and every segment |
| sm | `size="sm"` | `data-size="sm"` |
| controlled | `value` + `onChange` | value follows the prop |

`requiredSelectors`: `:hover`, `:focus-visible`, `[data-state="checked"]`,
`[data-disabled]`.

## Motion

The chip **slides** from the segment it left to the one chosen (`segmentedcontrol.chip`, a
`surface`-class transition of its `translate` and `scale` with `standard` easing). It eases
and never springs, because a value change is not playful (`progress.md`), and it is the
surface class Tabs' indicator takes. The chip is in its place on the first paint, so nothing
moves when the control is drawn. A change during the slide starts from where the chip is on
screen. Under reduced motion and at `none` the chip jumps. The segment text's colour, for
hover and for a change of the checked segment, transitions on §7's shared state-feedback
list.

## Icons

Per-option `icon`, leading, decorative, §2's sizes and gaps. Relay uses
`mode-light`/`mode-dark`/`mode-system` for its appearance picker.

## A11y

Radix radiogroup semantics: root `role="radiogroup"` named by `label`, and one tab stop.
Arrow keys move focus *and* selection (roving focus). This is acceptable here because the
control always holds a value and a change of it is cheap: it applies at once and the chip's
slide never holds the next key. The label
text is each segment's accessible name. The chip and icon are decorative, and
`aria-checked` carries the state. The value applies immediately, as with Switch; nothing
waits for a submit.

```contract
role root radiogroup
name root from label
key ArrowRight moves-focus-next on segment
key ArrowLeft moves-focus-previous on segment
key ArrowRight selects on segment
```

## Agent

An agent reads the chosen value, the options and whether the control is disabled, and chooses an
option by its id. An option's id is its `value`. The control always holds a value, so the value
is never `null` and no action clears it. A choice goes through the member's own value, so
`onChange` reports it as it reports a person's, whether or not the caller controls the value,
and it applies at once. A disabled option is refused, and a disabled control lists no action.

```agent
state value id
state options choices
state disabled boolean as root data-disabled
action choose id sets value calls onChange when disabled option
```
