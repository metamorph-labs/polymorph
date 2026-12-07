# TransferList

A TransferList is two lists side by side: the options a person has not chosen and the ones they
have, with commands between them that move options from one list to the other. Use it for a
choice among many options that a person builds and reviews in one place: the columns a report
shows, the people a role covers, the regions a rule applies to. It is a form control: it holds
the chosen values, posts them under `name` and takes a FormField's label. There is no substrate:
each list is a Listbox of several choices, and the commands are Buttons.

It is not MultiSelect, which holds a choice in a field and shows the options only while its list
is open, so it suits a choice made in passing where room is short. It is not a Listbox of several
choices, which marks the chosen options in place: here a chosen option leaves one list for the
other, so the chosen set is read as a list of its own. It is not CheckboxGroup, whose few options
are each a tab stop of their own.

A TransferList does not filter its lists, order the chosen list (SortableList orders a list) or
take an option dragged from one list to the other. The chosen list holds its options in options
order.

## Anatomy

```
[root — role="group", labelled]
  [layout]
    [available pane]
      [header: [title] [count]]
      [Listbox, multiple — named by the title and the count]
    [commands]
      [add — Button] [add all — Button] [remove — Button] [remove all — Button]
    [chosen pane]
      [header: [title] [count]]
      [Listbox, multiple — named by the title and the count]
  [status — a polite live region, visually hidden]
  [<input type="hidden">]*   (with `name`)
```

## API

```ts
interface TransferListMessages {
  available?: string                       // the available list's title; default "Available"
  chosen?: string                          // the chosen list's title; default "Chosen"
  add?: string                             // default "Add"
  addAll?: string                          // default "Add all"
  remove?: string                          // default "Remove"
  removeAll?: string                       // default "Remove all"
  availableEmpty?: string                  // what the empty available list says; default "Nothing left to add"
  chosenEmpty?: string                     // what the empty chosen list says; default "Nothing chosen"
  added?: (labels: string[]) => string     // announced after an add; default "{label} added", or "{count} added"
  removed?: (labels: string[]) => string   // announced after a remove; default "{label} removed", or "{count} removed"
}

interface TransferListProps {
  options: (ListboxOption | ListboxOptionGroup)[]  // Listbox's and Select's options: flat, grouped or mixed
  value?: string[]                                 // controlled: the chosen values
  defaultValue?: string[]                          // the chosen values at first, while the member holds them
  onChange?: (values: string[]) => void            // the chosen values in options order, after each move
  name?: string                                    // posts each chosen value under this name
  disabled?: boolean
  invalid?: boolean
  id?: string
  messages?: TransferListMessages                  // the localization seam; an omitted key keeps its English default
}
```

`ListboxOption` and `ListboxOptionGroup` are Listbox's (`listbox.md`).

Attributes: root `data-invalid?`, `data-disabled?`, `data-required?`; the panes, the commands and
each command's seat are named by `data-transfer-list-part` (`available`, `chosen`, `commands`,
`add`, `add-all`, `remove`, `remove-all`). Each list keeps Listbox's attributes. The rest state is
an enabled member whose lists hold no selection.

**The value.** `value` is the chosen values. It makes the choice the application's: a move is
reported through `onChange` and shown once the application passes the value back. Without
`value`, the member holds the choice, starting from `defaultValue`. The value is reported in
options order, never in the order the options were moved, as Listbox and MultiSelect report
theirs.

**Moving.** A person selects options in a list with Listbox's keys and presses, and a command
moves them. Add moves the options selected in the available list, and Add all every option in
it; Remove and Remove all move them back. Enter on an option, or a double press, moves that one
option. Each list holds its options in options order, groups included: a group shows in a list
while it holds an option there, under its heading. Each command is disabled while it has nothing
to move.

**After a move.** The moved options are selected in the list they land in, so Remove undoes an
Add at once, and the rest of the selection in the list they left stays. Focus stays where it was
while that element can hold it: after Enter, in the list the option left, on the option that took
its place, so a person moves options one by one with Enter. A command that has nothing more to
move is disabled, and a list left empty holds no option, so focus then goes to the first moved
option, in the list it moved to. The status region says what moved.

**Disabled.** A disabled option never moves: Add all and Remove all leave it where it is, and
Enter and a double press on it do nothing. A chosen disabled option is a choice the person cannot
undo. A disabled member moves nothing, its commands are disabled and its lists take no focus.

**Form.** With `name`, the member posts each chosen value under the name, in options order, as a
`<select multiple>` does. A disabled member posts nothing.

**Localization.** Every word the member says is in `messages`: the titles, the commands, the
empty lists' words and the announcements. The labels and the group headings are the
application's.

**Narrow.** Below a container width of `36rem` the chosen list moves under the available one, the
commands sit two by two between them, and their arrows turn to point down and up (`docs/layout.md`).

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | an inline-size container, `inline-size: 100%` |
| layout | a grid: two equal columns with the commands between them · gap `--pm-space-4` · the panes stretch, so the lists are the same height |
| pane | a column, gap `--pm-space-2` |
| header | a baseline row, gap `--pm-space-2` · the `text.sm` quartet |
| title | `--pm-text-secondary` · a long title breaks |
| count | `--pm-text-muted` · tabular figures (`--pm-font-numeric`), so the title does not shift as the count changes |
| list | Listbox's recipe, unchanged · at least eight `--pm-control-height-sm` rows, their gaps and Listbox's inset tall, Listbox's most, so a move changes neither list's size |
| commands | a column, gap `--pm-space-2`, centred between the lists · each command as wide as the widest |
| command | Button `outline` `neutral` `sm` with its label: Add with `next` after it, Add all with `forward` after it, Remove with `previous` before it, Remove all with `back` before it |
| right to left | the available list is on the right, and the arrows are mirrored |
| narrow | one column · the commands two by two, centred: Add and Add all over Remove and Remove all · each list at least six rows tall · the arrows turned a quarter, to point down and up |
| status | the shared visually hidden recipe |

**On a phone.** iOS and Android have no TransferList; a phone screen offers the choice with
MultiSelect (`design/platforms/ios.json`, `design/platforms/android.json`).

## States

| Entry | Render | Expect |
| --- | --- | --- |
| nothing chosen | eight columns | Add all enabled, the other commands disabled |
| three chosen | `defaultValue` with three values | the chosen list holds them in options order |
| everything chosen | every value | the available list says it is empty, Add and Add all disabled |
| groups | two groups, a value from each | each list shows a group under its heading while it holds an option of it |
| a disabled option stays chosen | a chosen disabled option | it stays in the chosen list after Remove all |
| own words | `messages` with every title and command | the lists named by the titles given |
| invalid | `invalid` | `data-invalid`, the chosen list `aria-invalid` |
| disabled | `disabled` | `data-disabled`, every command disabled, no tab stop in the lists |
| via FormField | inside a FormField with a description, `required` | named by the field label, described by the description, the chosen list `aria-required` |
| long labels at a narrow width | a long label and an unbroken one in a phone-width box | stacked, wraps, no sideways scroll |

`requiredSelectors`: none. Every state a pointer or focus reaches is drawn by Listbox's and
Button's recipes.

## Motion

None of its own. The lists and the commands keep Listbox's and Button's colour feedback. A moved
option appears in its new list without animation, because Add all moves many options at once.

## Icons

`next`, `forward`, `previous` and `back`, decorative, beside the commands' labels. Each command is
named by its label.

## A11y

The root is `role="group"`, named by FormField's label by association (a `group` control kind,
as CheckboxGroup is) or by `aria-label` or `aria-labelledby`, and described by the field's
description. Each list is a Listbox of several choices, named by its title and its count through
`aria-labelledby`, so a reader hears "Chosen 3" on entering it. An empty list is described by its
words. `invalid` sets `aria-invalid` on the chosen list, and FormField's `required` sets
`aria-required` on it, because the chosen list is the value and ARIA does not allow
`aria-required` on a group; the root mirrors it as `data-required`. The commands are Buttons named
by their labels, and a command with nothing to move is disabled. A move is announced through one
polite status region, rendered empty from the start so the first move is announced.

```contract
role root group
role available listbox
role chosen listbox
attr available aria-multiselectable=true when nothing chosen
attr add data-disabled when nothing chosen
attr remove-all data-disabled when nothing chosen
attr add-all data-disabled when everything chosen
attr chosen aria-invalid=true when invalid
announces live:polite when nothing chosen
```

## Keyboard

Each list is a Listbox of several choices, with Listbox's keys (`listbox.md`): one tab stop, the
arrows, Home, End and typeahead to move, Space to select, Shift for a run, Control or Command with
A for every option. Tab moves from the available list to the commands that are enabled, and on to
the chosen list.

- Enter on an option moves it to the other list. Listbox leaves Enter to the page in a list of
  several choices, and the TransferList takes it. Enter with a modifier is the page's.
- A command moves what it names when it is pressed, with Enter or Space as a Button takes them.

```contract
key Enter activates on option when nothing chosen
click activates on add-all when nothing chosen
click activates on remove-all when three chosen
```

What moves, the order the value is reported in, which commands are disabled, the selection and
focus after a move, the announcement, a double press and a disabled option that never moves are
not in the grammar, and `transferListLaw` (`@polymorph/conformance/transfer-list`) holds them in
every web renderer.

## Agent

An agent reads the chosen values in options order, the options in each list, and whether the
member is disabled or invalid. It adds options by their ids, among the available options, and
removes them by their ids, among the chosen options; each goes through the member's own move,
controlled or not, and `onChange` reports it as a person's move. A disabled option is refused in
either list, as a person cannot move it either, and a disabled member lists no action. Each
option's id is its `value`.

The lists and the commands are the member's own parts: an agent moves options on the
TransferList, and does not list its Listboxes and Buttons as members of their own.

```agent
state value ids
state available choices
state chosen choices
state disabled boolean as root data-disabled
state invalid boolean as root data-invalid
action add ids among available calls onChange when nothing chosen
action remove ids among chosen calls onChange when three chosen
withholds contents
```
