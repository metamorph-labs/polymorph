# Reactions

Reactions is the row of emoji under a message or a comment: one pill per emoji with how many
people reacted with it, pressed where the person reading has, and a button at the end that opens
an EmojiPicker to add one. A press on a pill toggles the person's reaction, and a choice in the
picker adds one; both report the emoji through `onToggle`, and the app keeps the counts.

It is not a row of Buttons with `pressed`, or a ToggleGroup. A pill's count is everyone's, which
the app keeps, and its name is a sentence that says the count and whether the person reacted ("3
people reacted with 👍, including you"), not "👍 3". Thumbs up and down under an assistant's reply
are two Buttons with `pressed`, because only the reader's opinion is counted there. It is not
Badge, which takes no press, and it is not Rating, which is one score out of several marks. It is
not EmojiPicker, the grid it opens.

There is no substrate. The pills are the member's own buttons, the add button is a Button, and the
picker is an EmojiPicker in a Popover. The sentences, the pills drawn and what a choice reports
come from the engine (`reactionPills`, `reactionAdds`), so every framework's Reactions names and
adds the same way.

## Anatomy

```
[root — role="group", named by label]
  [pill]* — <button aria-pressed>, or <span role="img"> when the row takes no press
    [emoji]
    [count]
  [trigger?] — Button ghost neutral sm iconOnly `add`, named by messages.add; only with onToggle
[panel] — Popover named by messages.add, opened by the trigger
  [EmojiPicker named by messages.add]
```

A pill with names is wrapped in a Tooltip that shows who reacted.

## API

```ts
interface Reaction {
  emoji: string // the character; a row draws one pill per emoji, the first it is given
  count: number // how many reacted with it; a reaction whose count is not above zero is not drawn
  reacted?: boolean // the person reading the row reacted with it: its pill is pressed
  names?: readonly string[] // who reacted, for the pill's tip; the app writes "You" for the person
}

interface ReactionsMessages extends EmojiPickerMessages {
  reaction: (emoji: string, count: number, reacted: boolean) => string // a pill's name; default "3 people reacted with 👍, including you"
  names: (names: readonly string[], count: number) => string // a pill's tip; default "Ana, Ben, and 3 others"
  add: string // the add button's name and the picker's; default "Add reaction"
}

interface ReactionsProps {
  label: string // the row's name, as a group: "Reactions"
  reactions: readonly Reaction[] // in the order they are drawn
  onToggle?: (emoji: string) => void // the emoji a pill's press or a choice in the picker toggles; without it the row is shown and takes no press
  disabled?: boolean // every pill and the add button are disabled, as while the message is being sent
  messages?: ReactionsMessages // the localization seam, with the picker's words: every key, or none
}
```

Attributes: root `data-disabled?`. A pill carries `data-reacted` when the person reacted, and a
pill that takes a press `aria-pressed`. Each pill carries `data-reactions-part="pill"`, the hook
the behaviour contract finds it by.

**A press.** A press on a pill calls `onToggle` with its emoji. The app adds the person's reaction
or takes it away, and passes the new counts back; the row draws what it is given and holds no
count of its own, so a press the app ignores changes nothing on screen.

**A choice.** The trigger opens the picker in a Popover named by `messages.add`. A choice closes
the Popover and returns focus to the trigger. It calls `onToggle` with the emoji unless the person
already reacted with it, so a choice in the picker adds a reaction and never takes one away. The
picker offers the built-in table.

**Shown or pressed.** With `onToggle` each pill is a toggle button and the row ends with the
trigger. Without it the row is shown and takes no press: each pill is an image named by its
sentence, as a shown Rating is, and there is no trigger. A row with no reaction to draw renders
the trigger alone, and renders nothing when it takes no press.

**Names.** A pill's name is `messages.reaction(emoji, count, reacted)`, one sentence a screen
reader reads with the pressed state. When a reaction has `names`, a pill that takes a press shows
`messages.names(names, count)` in a Tooltip on hover and focus, which describes the pill. A shown
pill and a disabled one take no focus, so they show no tip. The counts are drawn as the app gives
them, uncapped. The default name says "You reacted with 👍" when the person reading is the only one, and
"1 person reacted with 👍" for one other person.

**Wrapping.** The row wraps at its container's width, the trigger after the last pill. A count
that changes keeps its pill's width until it gains a digit, because the figures are tabular.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | wrapping row · gap `--pm-space-2` · items centred |
| pill | inline row · gap `--pm-space-2` · block-size `--pm-control-height-sm` (the `sm` Button's) · padding-inline `--pm-space-3` · `text.sm` quartet · `--pm-text-secondary` · bg `--pm-bg-subtle` · border `1px solid transparent` · radius `--pm-radius-pill` · no wrap |
| emoji | `--pm-text-md-size`, line-height 1 · `font-variant-emoji: emoji` |
| count | `font-variant-numeric: var(--pm-font-numeric)` |
| reacted | text `--pm-accent-text` · bg `--pm-accent-subtle` · border `--pm-accent-bg` |
| reacted, solid | under a system that sets `overrides.chip.on: solid` (the flag `--pm-chip-on`), ToggleGroup's solid chip: text `--pm-accent-contrast` · bg `--pm-accent-bg` · border `--pm-accent-bg` · a `1px` inset line of `--pm-accent-contrast` inside the border (`box-shadow: inset 0 0 0 1px`), the edge the other pills do not have · hover bg `--pm-accent-bg-hover` · pressed bg `--pm-accent-bg-active`. A disabled reacted pill keeps the wash of the row above |
| hover | under `(hover: hover)`, on a pill that takes a press: border `--pm-border-strong`; reacted: bg `--pm-accent-subtle-hover` |
| pressed (pointer down) | bg `--pm-accent-subtle-active` |
| disabled | text `--pm-text-disabled` · emoji desaturated and at half opacity, as a disabled Button's count · cursor not-allowed · a reacted pill keeps its edge |
| focus | the shared focus ring (conventions §4), inside the pill's edge |
| trigger | Button `variant="ghost" tone="neutral" size="sm" iconOnly icon="add"`, verbatim |
| panel | Popover's, verbatim, holding the EmojiPicker |

The person's own reaction differs from the others by an edge they do not have, as well as by its
wash and its figures, so the pressed state is not carried by colour alone. Under the solid choice
the accent border is the colour of the fill and no longer shows as an edge, so the edge is the
contrast-coloured line inside it, and the fill and the figures reinforce it. Emoji render in colour
for the reason EmojiPicker gives (`emoji-picker.md`): the characters carry their emoji
presentation selector, and the recipe asks for the emoji form.

In a right-to-left document the row starts at the right, because the recipe is written in
logical properties.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| a message's reactions — the first the reader's own | three reactions, `onToggle` | `role="group"` |
| who reacted — names in a tip | two reactions with `names` | — |
| many — the row wraps | ten reactions, counts of one to four digits | — |
| none yet — the add button alone | `reactions={[]}`, `onToggle` | — |
| read-only — shown, with no way to react | three reactions, no `onToggle` | — |
| disabled | `disabled` | `data-disabled` |
| under a comment | the row in a CommentThread.Comment's body | — |
| messages — the words in German | German `messages` | — |
| nothing to show — read-only and empty | `reactions={[]}`, no `onToggle` | renders nothing |

The open picker is not an entry, because no prop opens it; the Reactions law opens it and chooses
in it. A right-to-left page is not an entry either; the direction law renders every entry in a
right-to-left document.

`requiredSelectors`: `:hover`, `:focus-visible`, `:active`, `:disabled`, `[data-reacted]`.

## Motion

Hover, press and the change to and from reacted take the state-feedback transition,
`--pm-motion-duration-control` × `--pm-motion-easing-standard`. A pill that joins or leaves the
row appears and goes at once, because the app replaces the list. The Popover and the Tooltip bring
their own motion.

## Icons

`add` on the trigger, named by `messages.add`. The pills draw no icon: the emoji is the content.

## A11y

The root is a `group` named by `label`. Each pill that takes a press is a `<button>` with
`aria-pressed`, named by its sentence. Each pill is a tab stop of its own, where a toolbar's
buttons share one, because the row is short and sits in a thread's reading order between one
message and the next. Enter and Space press it. A
shown pill is an image named by its sentence, whose children are presentational. The trigger is a
Button with `aria-haspopup="dialog"` and `aria-expanded`; it opens the Popover, which takes focus,
and Escape or a press outside closes it and returns focus to the trigger. The picker inside keeps
its own keys (`emoji-picker.md`).

```contract
role root group
name root from label
role pill button when a message's reactions
attr pill aria-pressed="true" when a message's reactions
key Enter activates on pill when a message's reactions
key Space activates on pill when a message's reactions
click activates on pill when a message's reactions
role pill img when read-only
attr root data-disabled when disabled
key Enter opens when a message's reactions
focus on-open panel when a message's reactions
dismiss both when a message's reactions
focus on-close trigger when a message's reactions
```

## Agent

An agent reads the reactions, each with its emoji, its count and whether the person reacted, and
whether the row is disabled, and it toggles a reaction. `toggle` names an emoji by its character:
one the row shows is toggled as a press on its pill toggles it, and any other emoji the picker
offers is added, as a choice in the picker adds it. Both call `onToggle`, and the app passes the
new counts back. A row that takes no press refuses `toggle`, and so does a character the picker
does not offer; each refusal fails the step. A disabled row lists no action. The trigger, the
Popover and the EmojiPicker are the row's own parts, so the row withholds them and stands in their
place.

```agent
state reactions list
state disabled boolean as root data-disabled
action toggle text calls onToggle
withholds contents when a message's reactions
```
