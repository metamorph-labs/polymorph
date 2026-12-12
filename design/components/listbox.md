# Listbox

A Listbox is a list of options that stays open on the page, from which a person chooses one or,
with `multiple`, several. Use it where the choices should be read while they are made and a
popup would hide them: the columns to export, a recipient list, a pane of saved views. It is a
form control: it holds a value, posts it under `name` and takes a FormField's label. There is no
substrate: a `<ul role="listbox">` of options and a keyboard model small enough to own, the same
one in every web renderer.

It is not Select, whose list opens from a trigger and hides the options while it is closed; a
Listbox takes the room of all its options, so Select is the choice where room is short. Its
`options` are Select's, groups and disabled options included, so a product moves between the two
without rewriting its data. It is not MultiSelect, which filters a long list by typed text and
shows the choice as chips. It is not CheckboxGroup, whose few options are independent decisions,
each its own tab stop; a Listbox is one tab stop over a list as long as it needs, and scrolls. It
is not List, whose rows are read, followed or picked one at a time and which holds no value: a
List's `onSelect` opens a record, and a Listbox's `onChange` changes an answer. It is not Tree,
which picks one item from a hierarchy.

A Listbox has no filter field, no reordering (that is SortableList) and no drag. Its height is
bounded: eight rows show, and the list scrolls inside its box.

## Anatomy

```
[root — the field's box]
  [list — <ul role="listbox">, labelled]
    [option — <li role="option">]*
      [check — Icon "confirm" while chosen] [text: [label] [description?]]
    [group — <li role="presentation">]*
      [group label]
      [<ul role="group">, named by the group label]
        [option]*
  [empty — the words an empty list says]   (no option)
  [<input type="hidden">]*   (with `name`)
```

## API

```ts
interface ListboxOption {
  value: string          // unique in the list; `onChange` reports it
  label: string
  description?: string   // one supporting line under the label, as in Select
  disabled?: boolean     // takes no key and no press; the keys pass over it
}

interface ListboxOptionGroup {
  label: string          // the heading the group's options are announced under
  options: ListboxOption[]
}

interface ListboxMessages {
  empty?: string         // what an empty list says; default "No options"
}

interface ListboxProps {
  options: (ListboxOption | ListboxOptionGroup)[]  // Select's options: flat, grouped or mixed
  multiple?: boolean                               // several options may be chosen; default false
  value?: string | null | string[]                 // controlled: the chosen value, or with `multiple` the chosen values
  defaultValue?: string | null | string[]          // the choice at first, while the list holds it
  onChange?: (value: string | string[]) => void    // the chosen value, or with `multiple` the values in options order
  size?: 'sm' | 'md' | 'lg'                        // the options' type step, as the fields take it; default 'md'
  invalid?: boolean
  disabled?: boolean
  name?: string                                    // posts each chosen value under this name, as a native select does
  id?: string
  messages?: ListboxMessages                       // the localization seam; an omitted key keeps its English default
}
```

The React member types the value by `multiple`, as Slider types it by `range`: without
`multiple`, `value` and `defaultValue` are `string | null` and `onChange` takes a `string`; with
it, they are `string[]` and `onChange` takes a `string[]`. A handler written for Select's
`onChange` takes a Listbox's.

Attributes: root `data-size`, `data-invalid?`, `data-disabled?`; option `data-selected?`,
`data-disabled?`, and its value in `data-listbox-option`, which the keyboard model reads; the
list, a group and an option's label are named by `data-listbox-part` (`list`, `group`, `label`).
The rest state is an enabled field whose options are neither chosen nor disabled.

**The value.** One option is chosen, or none; with `multiple`, any number. `value` makes the
choice the application's, and a choice is reported through `onChange` and shown once the
application passes it back. Without `value`, the member holds the choice, starting from
`defaultValue`. `null` is nothing chosen, as it is for Select. A list of several choices reports
its values in options order, never in the order they were pressed, as MultiSelect and
CheckboxGroup do, so two people choosing the same set report the same value.

**Choosing.** In a list of one choice, Space, Enter or a press chooses the option, and selection
does not follow focus: the arrows only move, as in Tree, because a pane of saved views that
loaded a view on every arrow press would load each one on the way. A person cannot let go of the
choice, so choosing the chosen option again reports nothing; an application clears it with
`value={null}`. In a list of several choices, Space or a press toggles the option, and the other
options keep their state, as boxes in a CheckboxGroup do.

**Disabled.** A disabled option takes no focus, no key and no press, and the keys pass over it,
as they pass over a disabled item in Tree. A disabled list takes no focus at all and is no tab
stop. Choosing every option leaves a disabled option as it was, chosen or not.

**Empty.** A list with no option says `messages.empty` where its options would be. The list
itself is then the tab stop, described by those words, so a reader who tabs to it hears that it
is empty.

**Form.** With `name`, a list of one choice posts its value, or the empty string while nothing is
chosen, as Select does. A list of several posts each chosen value under the name, as a native
`<select multiple>` does. A disabled list posts nothing.

**Localization.** The list says one thing of its own, `messages.empty`. The labels, the
descriptions and the group headings are the application's.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | Input's box: bg `--pm-bg-surface` · border `1px solid --pm-border-field` · radius `--pm-radius-control` · seat `--pm-shadow-seat` · the `text.sm` quartet · `--pm-text-primary` · a one-cell grid, so the empty words sit where the options would |
| root, hover | border `--pm-border-strong` |
| root, invalid | border `--pm-danger-border` |
| root, disabled | bg `--pm-bg-subtle` · border `--pm-border-subtle` · text `--pm-text-disabled` · no seat |
| list | a column, gap `--pm-space-1` · padding `--pm-inset-list` · min block-size one `--pm-control-height-sm` row and the inset · max block-size eight such rows, the seven gaps between them and the inset, then it scrolls inside the box (`overflow-y: auto`, `overscroll-behavior: contain`) |
| option | Select's item: row, gap `--pm-space-2` · min block-size `--pm-control-height-sm` (`--pm-control-height-md` at `lg`) · padding-inline `--pm-space-3` · radius `--pm-radius-sm` · `cursor: pointer` |
| check | a column `--pm-icon-size-sm` wide on every option, so labels do not move as the choice changes · Icon `confirm` `sm` in `--pm-accent-text` while chosen |
| text | the free width · padding-block `--pm-space-1` · a long word breaks, so a label never widens the list |
| description | the `text.xs` quartet · `--pm-text-secondary` |
| group label | Menu's label entry, as Select's groups use it: the `text.xs` quartet in the overline case (`--pm-overline-case`) · `--pm-text-muted` · padding `--pm-space-2` `--pm-space-3` |
| empty | `--pm-text-muted`, centred · padding `--pm-inset-list` `--pm-space-3` |
| option, hover | bg `--pm-bg-subtle` |
| option, chosen | bg `--pm-selection-surface`, and the check: the choice is never colour alone · with hover, `--pm-selection-surface-hover` · the text keeps its colours, because the contrast law holds every text role on the selected surface. Selection takes precedence over hover (`README.md`, Selection treatment) |
| option, pressed | bg `--pm-selection-surface-hover` |
| option, disabled | text, description and check `--pm-text-disabled` · `cursor: not-allowed` · no hover fill |
| focus | the shared mark's tokens on the focused option, drawn inside its edge (`outline-offset: calc(var(--pm-focus-width) * -1)`), as Tree draws it on a row, because options sit close together and a mark outside would touch the next one · an empty list's mark is on the box, at `--pm-focus-offset` |
| sizes | `sm` sets the `text.xs` quartet, `lg` the `text.md` quartet, as Select's items follow its trigger |

**On a phone.** iOS and Android draw the list as the platform's own list of choices, and the
recipe does not apply there.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| one choice — nothing chosen | four saved views | first option the tab stop |
| one choice — an option chosen | `defaultValue` | the option `aria-selected="true"`, with the check |
| several choices — nothing chosen | `multiple`, six columns | the list `aria-multiselectable="true"` |
| several choices — three chosen | `multiple` + three values | three checks |
| groups | two groups with headings | each group named by its heading |
| descriptions and a disabled option | two-line options, one disabled | the disabled option `aria-disabled`, no tab stop |
| a long list — the chosen option in view | twenty options, the eighteenth chosen | the list scrolled to the chosen option |
| empty | no option, `messages.empty` | the list is the tab stop, described by the words |
| small / large | `size` | `data-size` |
| invalid | `invalid` | `data-invalid`, the list `aria-invalid` |
| disabled | `disabled` | `data-disabled`, no tab stop |
| via FormField | inside a FormField with a description, `required` | named by the field label, described by the description, `aria-required` |
| long labels at a narrow width | a long label and an unbroken one | wraps, no sideways scroll |

`requiredSelectors`: `:hover`, `:focus-visible`, `:active`.

## Motion

An option's fill and the box's border change on the shared colour feedback (`stateFeedback`), at
`--pm-motion-duration-control`. The check appears without animation, because a choice made with
Shift or Control and A changes many options at once. Nothing else moves; at `none` the colour
changes are instant, because the tokens resolve to zero.

## Icons

`confirm`, decorative, on a chosen option. `aria-selected` says what the check shows.

## A11y

The list is `role="listbox"`, named by FormField's label by association (the list is a `group`
control kind, as CheckboxGroup is, because a `<label for>` names only a labelable element), or by
`aria-label` or `aria-labelledby`. A list of several choices carries `aria-multiselectable`. Each
option is `role="option"`, named by its label through `aria-labelledby` and described by its
description through `aria-describedby`, so the reader hears the label first and finds the option
by it. Each carries `aria-selected`. A disabled option carries `aria-disabled`. A group is a
`role="group"` named by its heading, so a screen reader names the group's options by it; the
heading's wrapper is presentational, as React Aria draws a section.

`invalid` sets `aria-invalid` on the list, `disabled` sets `aria-disabled`, and FormField's
`required` sets `aria-required`, which a listbox takes. An empty list is described by its words.

```contract
role list listbox
role option option
attr list aria-multiselectable=true when several choices — nothing chosen
attr selected aria-selected=true when one choice — an option chosen
attr list aria-invalid=true when invalid
attr list aria-disabled=true when disabled
attr list tabindex=0 when empty
```

## Keyboard

The listbox pattern of the ARIA Authoring Practices. The model is
`packages/react-ui/src/controls/listbox-keyboard.ts`, and the description the other web
renderers are generated from holds the same one. The pattern lets a listbox move DOM focus or
point at an option with `aria-activedescendant`; this one moves focus, with one `tabindex="0"`
moved over the options, as Tree does, because no machine the generated renderers use draws an
open listbox and every renderer then holds the same model.

- The list is one tab stop. Until focus has been in it, the stop is the first chosen option, or
  the first option when none is chosen. After that it is the option focus was last on. The stop
  is set on the document and never rendered, so a held arrow key renders no option again.
- ArrowDown and ArrowUp move to the next and the previous option, across groups, and stop at the
  last and the first. Home and End move to the first and the last. Focus moves without choosing.
- A printable letter moves to the next option whose label begins with the letters typed; a
  pause of half a second starts the letters again, and one letter typed again steps through the
  options that begin with it.
- In a list of one choice, Space and Enter choose the option.
- In a list of several choices, Space toggles the option. Shift with an arrow, Home or End moves
  and chooses the run from the anchor, the option last toggled, to where focus lands. Shift with
  Space, and Shift with a press, choose the run from the anchor to the option. Control or Command
  with A chooses every enabled option, or none once every one is chosen. Enter is left to the
  page around the list: TransferList moves an option with it.
- The list takes its keys even where they do nothing, so a held ArrowDown on the last option
  does not scroll the page. A key with Alt, and any other key with Control or Meta, is left to
  the browser and the application.
- The keys and the first render keep the focused, or the chosen, option in view by scrolling the
  list alone, never the page. The first option of a group brings its heading into view with it.

When the focused option leaves the document, as when an application takes it out of `options`,
focus stays in the list, on the option that now has its place, or the last option.

```contract
attr option tabindex=0 when one choice — nothing chosen
key ArrowDown moves-focus-next on option when one choice — nothing chosen
key ArrowUp moves-focus-previous on option when one choice — nothing chosen
key Home moves-focus-first on option when one choice — nothing chosen
key End moves-focus-last on option when one choice — nothing chosen
key Space selects on option when one choice — nothing chosen
key Enter selects on option when one choice — nothing chosen
key Space selects on option when several choices — nothing chosen
key Shift+ArrowDown selects on option when several choices — nothing chosen
key Enter nothing on option when several choices — nothing chosen
click activates on option when one choice — nothing chosen
```

Typeahead, a run chosen with Shift, Control and A, the order a choice is reported in, the scroll
position and focus when an option leaves are not in the grammar, and `listboxLaw`
(`@polymorph/conformance/listbox`) holds them in every web renderer.

## Agent

An agent reads the chosen values in options order (one at most in a list of one choice), the
options, whether the list takes several choices, and whether it is disabled or invalid. It
chooses an option by its id, which a list of one choice reports through `onChange` as a person's
choice, and a list of several adds to its choice; choosing a chosen option changes nothing. In a
list of several choices it toggles an option by its id, as Space does; a list of one choice
refuses a toggle, because a person cannot let go of its choice. Both go through the member's own
value, controlled or not. A disabled option is refused, an id that names no option is refused,
and a disabled list lists no action. Each option's id is its `value`.

```agent
state value ids
state options choices
state multiple boolean as list aria-multiselectable
state disabled boolean as root data-disabled
state invalid boolean as root data-invalid
action choose id calls onChange when descriptions and a disabled option
action toggle id calls onChange when several choices — nothing chosen
```
