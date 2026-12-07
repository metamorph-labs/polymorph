# EmojiPicker

An EmojiPicker is a grid of emoji in categories, for answering a message or a comment with one.
Choosing an emoji calls `onSelect` with the character. It is a panel, not a field: a caller
places it in a Popover under a Button, and Reactions places it under its own add button. It holds
no value, posts nothing and closes nothing; what a choice does is the caller's.

It is not ColorInput, DatePicker or Select, which are fields that hold a value and open a popup
of their own. A field around the picker is the less common need, and a caller that has it
composes the Popover and keeps the value. It is not Reactions, the row of emoji already chosen
under a message, which opens this picker to add one. It is not Calendar, though it moves the same
way: a calendar's cells are dates in a fixed week, and the picker's are characters in rows of
eight.

There is no substrate. The categories, the grid's rows and the keys come from the engine
(`emojiPickerModel`, `emojiRows`, `roveEmojiGrid`, `roveEmojiTabs`), so every framework's
EmojiPicker offers the same emoji and steps the same way.

**Where the emoji come from.** The engine holds a table of characters by category and no names.
Each emoji's button is named by the character, and a screen reader reads a character by its name
in the reader's own language, so the table needs no translation. Names with keywords for the full
set run to tens of kilobytes per language and would need a translation for every language a
product ships; the table holds 1,368 emoji in 6.4 kB of source text, about 3.5 kB compressed. It
lives in the engine's `conventions/emoji.ts`, split into lists on first use, and the engine
declares no side effects, so a page that never renders a picker leaves the table out of its
bundle.

The table is Unicode's `emoji-test.txt` in its order, which is CLDR's: every fully qualified
emoji of Emoji 13.1 or earlier, the set every system released since 2021 draws in colour. So no
cell is a missing-glyph box in Chromium, Firefox or WebKit on macOS, or on a current Windows,
Android or iOS. It leaves out the skin-tone and hair modifiers and the sequences that carry them,
the man and woman forms of a person emoji (the person's own form stays), and the country and
subdivision flags, which Windows draws as two letters. The Flags group's other flags join the
symbols. A product that wants another set passes its own `categories`.

**Search is left out.** A search field needs a word for each emoji in the person's language,
which the table does not hold. A `keywords` prop a caller fills could add it later without
changing anything here. **Recently used and skin tones are left out**: one needs storage the
product owns, and the other a second table and a choice the picker would have to keep.

## Anatomy

```
[root — role="group", named by label]
  [tabs? — role="tablist", named by messages.categories; only with two or more categories]
    [tab]* — <button role="tab">, named by the category; shows the category's glyph
  [panel — role="tabpanel" named by the shown tab, or a plain box with one category]
    [title — the shown category's name]
    [grid — role="grid", named by the title; scrolls past five and a half rows]
      [row — role="row"]* — eight cells, the last row may be short
        [cell — role="gridcell"]
          [emoji — <button>, named by its character]
```

## API

```ts
interface EmojiCategory {
  id: string // stable: the category's key
  label: string // the category's name, shown over the grid and on its tab
  emojis: readonly string[] // the characters, in the order they are drawn; one listed twice is drawn once
}

interface EmojiPickerMessages {
  categories: string // the row of categories' name; default "Emoji categories"
  smileys: string // "Smileys and emotion"
  people: string // "People and body"
  animals: string // "Animals and nature"
  food: string // "Food and drink"
  travel: string // "Travel and places"
  activities: string // "Activities"
  objects: string // "Objects"
  symbols: string // "Symbols and flags"
}

interface EmojiPickerProps {
  label: string // the picker's name, as a group: "Choose an emoji", "Add reaction"
  onSelect?: (emoji: string) => void // the emoji a press, Enter or Space chose
  categories?: readonly EmojiCategory[] // the emoji offered, in groups; the built-in table when omitted
  messages?: EmojiPickerMessages // the localization seam: every key, or none
}
```

Attributes: the selected tab carries `aria-selected="true"`. Each part carries
`data-emoji-picker-part` (`tabs`, `tab`, `title`, `grid`, `emoji`), the hook the behaviour
contract finds it by. The picker has no other state.

**Categories.** Without `categories` the picker shows the built-in table's eight categories,
named by `messages`. With them it shows the caller's, named by each `label`, and on each tab the
category's first emoji. A category with no emoji is left out. With one category there is no row of
tabs, and the panel shows that category's name over its grid: a product's short list of reactions
is one category. With no category left the picker renders nothing.

**A choice.** A press, Enter or Space on an emoji calls `onSelect` with its character. The picker
keeps the emoji that was chosen as the grid's tab stop, so a second visit starts there. It does
not close anything: the caller's Popover closes in `onSelect` when a choice should close it.

**Width.** The grid is eight cells wide at every width, so the picker is as wide as eight cells
(256px at standard density) and fits a 320px window inside a Popover's padding. Its height is the
row of tabs, the title and five and a half rows: the row cut in half says the grid scrolls.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | column · gap `--pm-space-2` · inline-size `max-content`, never wider than its container |
| tabs | row · padding-block-end `--pm-space-2` · border-block-end `1px solid --pm-border-subtle` |
| tab | `--pm-control-height-sm` square · glyph at `--pm-text-md-size`, line-height 1 · transparent · border `1px solid transparent` · radius `--pm-radius-sm` · cursor pointer |
| tab selected | bg `--pm-selection-bg` · border `--pm-selection-border` |
| tab hover | under `(hover: hover)`: bg `--pm-accent-subtle`; selected `--pm-selection-bg-hover` |
| panel | column · gap `--pm-space-1` |
| title | `text.xs` quartet · `--pm-text-muted` · padding-inline `--pm-space-2` |
| grid | column of rows · max-block-size `--pm-control-height-sm` × 5.5 · overflow-y auto · overscroll contained |
| emoji | `--pm-control-height-sm` square · character at `--pm-text-lg-size`, line-height 1 · transparent · border `1px solid transparent` · radius `--pm-radius-sm` · cursor pointer |
| emoji hover | under `(hover: hover)`: bg `--pm-accent-subtle` (Calendar's day) |
| emoji pressed | bg `--pm-accent-subtle-active` |
| focus | the shared focus ring (conventions §4) inside the edge of the tab or the emoji |

The selected tab differs from the others by an edge they do not have, not by its fill alone. An
emoji is drawn by the system's colour emoji font. No token names an emoji font, and none is
needed: the table writes each emoji whose character defaults to text with its emoji presentation
selector (U+FE0F), and the recipe sets `font-variant-emoji: emoji` where the engine reads it, so a
heart, a copyright sign or a keycap is drawn in colour and not in the body font's outline.

In a right-to-left document the tabs and each row start at the right, because the recipe is
written in logical properties.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| every emoji — the built-in table in eight categories | `label="Choose an emoji"` | `role="group"` |
| a product's short list — one group, no categories | `categories` of one group of eight | — |
| a product's own groups | `categories` of two groups | — |
| messages — the words in German | German `messages` | — |
| empty — no emoji to offer | `categories={[]}` | renders nothing |

The picker in an open Popover is not an entry: the Popover's own entries show its panel, and
Reactions' law opens the picker under its add button. A right-to-left page is not an entry,
because the direction is the document's and no prop sets it. The direction law renders every entry in a right-to-left document, and the picker's law
checks the rows and the arrows there.

`requiredSelectors`: `:hover`, `:focus-visible`, `:active`, `[aria-selected='true']`.

## Motion

Hover and press colours take the state-feedback transition, `--pm-motion-duration-control` ×
`--pm-motion-easing-standard`. A category change swaps the grid at once: the categories are peers
with no order a slide could show. The Popover the picker sits in brings its own motion.

## Icons

None. A tab shows its category's glyph, an emoji, and is named by the category.

## A11y

The root is a `group` named by `label`. The row of categories is a `tablist` named by
`messages.categories`, and each tab is named by its category, with `aria-selected` on the one
shown and `aria-controls` naming the panel. The panel is a `tabpanel` named by its tab. The title
names the grid. Each emoji is a `<button>` inside a `gridcell`, named by its character, which a
screen reader reads by the emoji's name in the reader's language.

There are two tab stops: the shown tab, and one emoji of the grid, the first until one is chosen
or moved to. On a tab, the arrows that point along the row move to the next or previous tab and
show its category, wrapping at the ends, and Home and End move to the first and the last tab, as
in WAI-ARIA's tabs pattern with selection that follows focus. The row of tabs is the way between
categories, one Shift+Tab from the grid.

In the grid, the arrows that point along a row move to the next or previous emoji, on past the end
of a row into the next; they follow the reading direction, so in a right-to-left page the arrow
that points left moves to the next emoji. Up and Down move a row; Down from a cell with no cell
below it moves to the last emoji when there is a row below. Home and End move to the start and the
end of the row, and Control with Home or End to the first and the last emoji, as in WAI-ARIA's grid
pattern. A move stops at either end and does not wrap. Enter and Space press the emoji. Focus
brings an emoji into view inside the grid's scroll.

```contract
role root group
name root from label
role tabs tablist
role tab tab
role grid grid
key ArrowRight moves-focus-next on tab
key ArrowLeft moves-focus-previous on tab
key ArrowRight selects on tab
key Home moves-focus-first on tab
key End moves-focus-last on tab
key ArrowRight moves-focus-next on emoji
key ArrowLeft moves-focus-previous on emoji
key Control+Home moves-focus-first on emoji
key Control+End moves-focus-last on emoji
key Enter activates on emoji
key Space activates on emoji
click activates on emoji
```

## Agent

An agent reads the name of the category shown and chooses an emoji, which calls `onSelect` as a
press on it does. It names the emoji by its character, from any category, without showing that
category first, because the character is the whole choice and the tabs are where a person looks.
`choose` refuses a character the picker does not offer, and the step fails.

```agent
state category text as title text
action choose text calls onSelect
```
