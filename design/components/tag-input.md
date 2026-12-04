# TagInput

A field for entering several free-text values, such as emails to invite or labels to
attach. Choosing from a *closed* list is Combobox's job, or MultiSelect's for several
values; TagInput does not grow options.

It has no substrate: an Input-style container that holds a list of chips and a real
`<input>`.

## Anatomy

```
[container — Input grammar, wraps]
  [chip]* — [label] [remove: Icon "close"]
  [input <input>] — the one focusable text entry
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` / `defaultValue` / `onChange(values)` | `string[]` | — | |
| `placeholder` | `string` | — | shown only while empty (the chips are the value, so a placeholder behind them is clutter) |
| `validate` | `(raw: string) => string \| null` | trim + non-empty | return the normalized tag, or `null` to reject it. A rejection sets `data-invalid` on the container for one control duration, as feedback without a message; persistent errors belong to FormField |
| `allowDuplicates` | `false` | fixed | a duplicate flashes the existing chip (see Motion) instead of being added |
| `max` | `number` | — | at max: the input **stays and becomes read-only**, and the container accepts no more tags *(Unmounting the input at max is rejected: it would remove FormField's `<label for>` target, leaving a visible label pointing at nothing, and with it the description, the required flag and `aria-invalid`. Disabling it is rejected too: a disabled input leaves the tab order and the focusable tree, so the label's target could not be reached, and a keyboard user would reach the chips' remove buttons with nothing before them to say what they belong to. `readOnly` is the HTML state for a field that takes no text: focusable, labelled, announced as read-only. Enter adds nothing and typing does nothing. Backspace still removes the last chip, so a full field can make room without a mouse, and the chips stay removable. The description says `Maximum of {max} added`, or `countLabel`'s sentence, derived from the prop.)* |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | container min-height = control height; chips one size |
| `onBlur` | `(event) => void` | — | container-level: fires when focus leaves the whole field. Chips and input are one control, so moving focus from a chip to the input is not a blur *(for touched validation)* |
| `disabled` / `invalid` | `boolean` | `false` | |
| `name`, `id` | native passthrough | — | serializes as comma-joined hidden input for forms |
| `removeLabel` | `(tag: string) => string` | `` (tag) => `Remove ${tag}` `` | the accessible name of a chip's remove control *(the localization seam)*. A function, because the tag is data and the surrounding sentence comes from the message catalog |
| `countLabel` | `(tags: { count: number; max?: number; atMax: boolean }) => string` | `` ({ count, max, atMax }) => atMax ? `Maximum of ${max} added` : `${count} added` `` | the count sentence in the field's description (FormField integration, below) *(the localization seam)*. A function of the number of tags, `max`, and `atMax`, which the member resolves, because the plural and the order of the words come from the message catalog |
| `removedLabel` | `(tag: string, count: number) => string` | `` (tag, count) => count === 1 ? `${tag} removed, 1 remains` : `${tag} removed, ${count} remain` `` | what a removal announces (A11y, below) *(the localization seam)*. A function of the removed tag and how many tags remain, because the tag is data and the plural and the order of the words come from the message catalog |

Commit keys: Enter and comma; paste splits on commas/newlines and validates each;
Backspace in an empty input removes the last chip; a chip's remove button and its
Backspace/Delete while focused both remove. Escape clears uncommitted text; inside a Dialog
that Escape is the field's and the Dialog stays open, and with no text left Escape closes the
Dialog. A key an input method is handling is the input method's: the Enter that confirms a
Japanese or Chinese candidate, Safari's included, commits no tag, and Backspace in a
composition removes no chip. The arrow toward the line's start (← left to right, → right to
left) at the start of the input moves into the chips, and between chips it moves to the
previous chip and the other arrow to the next; past the last chip, focus returns to the input.

Attributes: container `data-size`, `data-invalid?`, `data-disabled?`,
`data-state="at-max"?`; chips `data-removing?` during exit.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| container | Input's recipe (`input.md`) in every state, plus: `flex-wrap` · row gap `--pm-space-2` · column gap `--pm-space-2` · padding `--pm-space-2` (at `sm`, `--pm-space-1` above and below, because a chip and the default padding are taller than the small field), so a chip stands the same distance from the field's edge and from the next chip, and with no chip the start is Input's inset for the size (`--pm-space-4`, `--pm-space-5`, `--pm-space-6`), so the entry's text starts where Input's does · min-height `--pm-control-height-{size}` · height grows with wrapping (the only Input-style field that grows) · seat `--pm-shadow-control` (`none` disabled), as in Input's seat row |
| chip | height `calc(var(--pm-control-height-sm) - var(--pm-space-3))` · padding-inline `--pm-space-3`, Badge's inset, and none at the end that holds the remove button · gap `--pm-space-1` · radius `--pm-radius-detail`, Badge's corner (conventions §3), so a value reads the same as a chip here and as a Badge in a table, and the chip's corner sits inside the field's · bg `--pm-neutral-subtle` · border `1px solid --pm-border-subtle` · label `text.sm` `--pm-text-primary`, ellipsis past `calc(var(--pm-space-10) * 2)` |
| chip remove | a square at the chip's inner height, flush in the chip's end · radius `--pm-radius-detail` · its hit area reaches `--pm-control-height-sm` past its box, with no effect on layout · Icon `close` `sm` `--pm-text-muted` · hover `--pm-danger-text` · its own focus ring per conventions §4 (a chip is a composite: label + one labelled button) |
| chip focused | border `--pm-border-focus-solid` (keyboard walk: the arrows from the input traverse chips, mirrored right to left) |
| inner input | bare `<input>`: inherits container font (`text.{size map}` per conventions §2) · `--pm-text-primary` · placeholder `--pm-text-muted` · min-width `calc(var(--pm-space-10) / 2)` · flex-grow · below `30rem` it steps up to the text-entry floor's size/line-height (conventions §13's focus-zoom floor, metrics only); chips do not step, because they are not text entry |
| duplicate flash | existing chip border `--pm-accent-bg` for one `--pm-motion-duration-control` (see Motion) |
| at max | input present and read-only: `cursor: default` on the container, because there is nothing to type into, and the field still takes focus when the container passes it on |

**On iOS and Android** the chip has the web's corner, `radius.detail`, and its own measure: the
small control height less `--pm-space-2` tall and `--pm-space-2` across, with the remove glyph
inside that inset, because the remove button's touch area is the platform's hit target around the
glyph and not a square in the chip's end.

**On Android**: a touch area is the 48dp hit target, and Android publishes it less what a
later neighbour covers. A chip's remove button is smaller than that, so the chip reserves the
room its touch area reaches past the chip's end, and the next chip starts beyond it: chips stand
8dp apart at the standard density, not `--pm-space-1`. Once the chips wrap, each line is at
least 48dp tall, so the touch areas on neighbouring lines do not overlap. A disabled field's
chips have no remove button, reserve nothing, and stand `--pm-space-1` apart.

## FormField integration

Like Input: FormField's label targets the inner input, `aria-describedby` and
`aria-invalid` are wired through, and `invalid` comes from context as for Input. The chip
count is part of the field's accessible description: "{n} added", and "Maximum of {max}
added" once the limit is reached. `countLabel` replaces the whole sentence in both cases, given
the count, `max` and whether the field holds it, so a host in another language says them in its
own words and order. Both use one element, because it is the same message.
A description id that appeared only at max would change the association while a screen
reader is in the field. The inner input is therefore always rendered and always
focusable (see `max`). `name` serializes into a hidden input that also carries the
component's `disabled`, because a disabled field posts nothing.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| empty | placeholder | — |
| with chips | 3 values | chips present |
| wrapped | 8 long values | container grew |
| at max | `max={3}` + 3 values | `data-state="at-max"`, input read-only and still focusable |
| sizes | sm / lg | `data-size` |
| invalid | `invalid` | `data-invalid` |
| disabled | `disabled` + values | `data-disabled`; removes hidden |

`requiredSelectors`: `:focus-visible`, `[data-invalid]`, `[data-disabled]`,
`[data-state="at-max"]`, `[data-removing]`.

## Motion

`taginput.chip` bindings: enter = `scale-fade`, `control` class, because a chip is a
control-sized arrival. Pop's expressive scale depth makes it a pop, and terminal's subtle
setting makes it a blink. Exit = `fade` at `control-exit` with `data-removing` set, then
the row **reflows on the layout spring**, the same way the toast stack closes its gaps.
Duplicate flash: the border colour changes and returns, once, over
`--pm-motion-duration-control` × `--pm-motion-easing-standard`. At `none` / reduced
motion: instant add and remove, and no flash transition. The border change still shows
for one static frame, so it is visible without motion (`design/motion/motion.md` §10:
every `data-state` is styled at its resting value).

## Icons

`close` (chip remove, labelled "Remove {tag}").

## A11y

The container is not a button; clicking it focuses the inner input. Chips are a simple
list without `role="listbox"` (`<ul>` with labelled remove buttons). The WAI grid-chip
pattern is heavier than remove-only chips need; it is for chips that can be edited.
The count is read as part of the field's description ("{n} added"), in the host's words from
`countLabel`. Removals announce through `aria-live="polite"` ("{tag} removed, {n} remain", and "{tag}
removed, 1 remains" when one tag is left), in the host's words from `removedLabel`. The
consuming app explains the comma/Enter commit in the field description; there is no
hard-coded copy here.

```contract
role field textbox
key Enter commits on field when empty
announces live:polite when with chips
```

## Agent

An agent reads the tags and whether the field is disabled or invalid, adds a tag and clears them
all. The value is the list of tags in their order, each a string, and a tag is its own id,
because the field holds no tag twice. `add` commits one tag as Enter does: `validate` normalizes it, and `onChange` reports the new
list whether or not the caller controls it. It refuses what a person's Enter does not add, and
the step fails: a tag `validate` rejects, a tag the field already holds, a field at `max`, and
text with a comma or a line break, which a person's typing would split into two tags. `clear`
removes every tag, as removing each chip does, and calls `onChange` once with the empty list.
The text typed but not committed is not the value, so an agent does not read it. A disabled
field lists no action.

```agent
state value ids
state disabled boolean as root data-disabled
state invalid boolean as field aria-invalid
action add text calls onChange
action clear sets value calls onChange
```
