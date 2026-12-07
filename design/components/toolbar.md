# Toolbar

A labelled row of commands that is one tab stop: the arrow keys move between its commands, and
the commands that do not fit its container move into a "more" Menu at the row's end. It is for
the commands that act on one thing on the screen: the formatting of a document, the selected
rows of a table, the message open in a reader. Each command is a ghost Button, and a command
with an icon draws its icon alone.

How it differs from the members a reader will confuse it with:

- **Not Buttons in an Inline.** A few commands that a page offers once are Buttons in an Inline
  or a PageHeader's actions, each its own tab stop. A Toolbar is for a row of commands a person
  uses again and again on one thing, where a tab stop per command would make the keyboard path
  past them long, and where the row may be wider than its container.
- **Not a FilterBar.** A FilterBar holds the fields that narrow a list, and its clusters wrap
  onto more lines. A Toolbar holds commands, never wraps and puts what does not fit behind one
  control.
- **Not a Menubar.** A Menubar's titles each open a menu of commands, as a desktop
  application's File and Edit do. A Toolbar's commands run when pressed.
- **Not a SegmentedControl.** A SegmentedControl holds one value. A Toolbar's toggles are
  pressed one by one, each its own command.

It rests on no substrate. The keys are the engine's toolbar model
(`packages/engine/src/conventions/toolbar.ts`), which RichTextInput's format bar uses too, and
the measure of the row is the engine's `toolbarFit` (`packages/engine/src/conventions/toolbar-fit.ts`).
Every renderer calls both.

## Anatomy

```
[root — role="toolbar", named by `label`; one row]
  [item — a command's seat: Button variant="ghost"]*
  [separator — a seat holding a vertical Separator]*
  [more — while some items do not fit: Menu behind Button ghost iconOnly icon="overflow"]
    [panel — Menu's panel: the items that do not fit, in order]
```

An item that does not fit stays in the row's document, out of the flow, unseen and inert, so
its width can be measured again when the row widens.

## API

```ts
interface ToolbarCommand {
  kind?: 'item'
  id: string // stable across renders; an agent presses a command by it
  label: string // the words on the Button, or its name and name tip when it shows an icon
  icon?: IconRole // the command draws its icon alone, named by `label`
  pressed?: boolean // makes the command a toggle; the application flips it in onSelect
  tone?: 'neutral' | 'danger' // danger for a command that destroys something
  disabled?: boolean
  onSelect: () => void
}

interface ToolbarSeparator {
  kind: 'separator' // a rule between two groups of commands
}

type ToolbarItem = ToolbarCommand | ToolbarSeparator

interface ToolbarProps {
  label: string // the toolbar's accessible name: "Formatting", not "Toolbar"
  items: ToolbarItem[] // the commands and separators, in reading order
  size?: 'sm' | 'md' // the commands' control height; default 'md'
  overflowLabel?: string // names the control that opens the commands that do not fit; default "More"
}
```

Commands are data, as Menu's entries are, so every renderer and a screen a model writes draw
the same row, and the row can move a command into its menu without asking the application for
it. There is no `lg`: a toolbar sits beside the content it acts on, among `sm` and `md`
controls. There is no item that opens a menu of its own: a group of commands that belong behind
one control is a Menu beside the Toolbar, or a SplitButton. The row is horizontal only.

`overflowLabel` is the only word the Toolbar writes, and it follows Breadcrumbs' `overflowLabel`.

Attributes: root `data-size`; each seat `data-toolbar-part="item|separator|more"`, which the
measure and the conformance law read; a seat whose item does not fit `data-overflowed`. Each
command carries Button's attributes (`data-state="on|off"` and `aria-pressed` for a toggle). The
rest state is a row whose items all fit, with no more control.

## Recipes (exact tokens)

| Part | Tokens |
| --- | --- |
| root | flex row that wraps · gap `--pm-space-1` · items centred · `min-inline-size: 0` · `max-inline-size: 100%` · `block-size` `--pm-control-height-sm\|md` by `data-size` · `overflow: clip` *(one line shows: a command that would wrap is on a line the row cuts, before the first measure on a page a server wrote and after it. The row wraps so that its least width is its widest command, and a grid track or a box sized by its content is never widened by the whole row. The block size keeps the row's height whatever leaves it)* |
| item | a seat, `flex: none` · Button `variant="ghost"`, `tone` the command's (`neutral` by default), `size` the Toolbar's · `iconOnly` when the command has an icon |
| separator | a seat, `flex: none` · block size `--pm-icon-size-md` (`--pm-icon-size-sm` at `sm`) · padding-inline `--pm-space-2`, more room than the gap inside a group · a vertical Separator in it (`--pm-border-subtle`, 1px) |
| more | a seat, `flex: none` · Button `ghost/neutral` `iconOnly icon="overflow"` at the Toolbar's size, named by `overflowLabel` · Menu `align="end"` |
| item or separator, overflowed | `position: absolute` at the row's start · `inline-size: max-content` · `visibility: hidden` · no pointer events |

Hover, pressed, the toggle's on state, disabled and focus are Button's: the ghost wash, the
ghost toggle's on cell, `--pm-text-disabled`, and the focus ring inside the Button's own edge,
which `overflow: clip` never cuts. A danger command is Button's ghost danger cell.

## Width

**The row never wraps and never widens its container.** The member draws every item, measures
the row and its items (`toolbarFit`), and draws the more control after the last item that fits
when not all of them do. The more control is an icon-only Button, square at the control height,
so the measure knows its width before it is drawn. The cut never leaves a separator at the end
of the row. The menu lists the items past the cut, in order, without a separator first: a
command as a Menu entry with its icon and tone, a toggle as a checkbox entry checked while it is
pressed, a separator as Menu's separator.

**When it is measured.** The first measure runs after the row is drawn and before the browser
paints it, so a person never sees the row with items it cannot hold, and nothing below the row
moves when an item leaves it: the row's block size is the control height in every case. The
measure counts exact lengths and never rounds in the row's favour, because the row wraps a
command over by any amount onto the line it cuts. The row
and each item are watched with a `ResizeObserver`: a narrower window, a font that loads or a
label that changes measures again, and the change is drawn before the next paint. New items are
measured as they are drawn. A page a server wrote shows every item until the member runs, with
the ones past the end cut by the row's edge.

**A phone.** The rule is the same at every width: at 320 pixels a row of icon-only commands
keeps the ones that fit, and the more control opens Menu's sheet below `30rem`.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| commands — words and icons, a separator between two groups | Reply and Assign as words, a separator, Archive, Pin and Delete (`tone="danger"`) as icons | `role="toolbar"`, `data-size="md"`; Reply holds the tab stop; no more control |
| toggles — pressed and not pressed | Bold pressed, Italic, Strikethrough, a separator, three list and quote toggles, a separator, Link and Comment | Bold `aria-pressed="true"`, the others `false` |
| a disabled command — passed over by the keys | Undo disabled, Redo, a separator, Bold and Italic | Undo is a disabled Button; Redo holds the tab stop |
| sm | the toggles at `size="sm"` | `data-size="sm"` |
| overflowing — the commands that do not fit are in the more menu | the toggles in a box narrower than them | the seats past the cut carry `data-overflowed`; the more control ends the row |

The right-to-left row is what every entry becomes in a right-to-left document. No prop reaches
it, so it is not an entry of its own: the member's test renders it.

`requiredSelectors`: `[data-overflowed]`, which the measure sets and no prop reaches. Hover,
focus and pressed are Button's and its recipe styles them.

## Motion

Nothing of the Toolbar's own moves. An item that leaves the row for the menu, or comes back,
does so at once, because a row whose commands slid as a window was resized would be motion
nobody asked for. The commands' state feedback is Button's, and the menu's motion is Menu's.

## Icons

Each command's `icon`, drawn alone and decorative: the Button is named by `label`, and shows it
as its name tip on hover and on keyboard focus. The more control shows `overflow`, the action
group's glyph for commands behind a control, as Breadcrumbs' and Menubar's do.

## A11y

The root is `role="toolbar"`, named by `label`, horizontal, as the role's default orientation
says. Each command is a `button`, named by its words or by `label`; a toggle carries
`aria-pressed`. The separators are decorative: the groups are drawn, and a screen reader reads
the commands in order. An item that does not fit is inert and hidden from the tree, so nothing
reads it twice; its command is in the menu, where a command is a `menuitem` and a toggle a
`menuitemcheckbox` with `aria-checked`. The more control is Menu's trigger, with
`aria-haspopup="menu"` and `aria-expanded`.

The keys are the toolbar pattern of the ARIA Authoring Practices, as the engine's toolbar model
runs them for RichTextInput's format bar:

- The row is one tab stop. Tab reaches it on the command it was left from, the first enabled
  one before that, and the next Tab leaves the row.
- ArrowRight and ArrowLeft move to the next and the previous enabled control, the more control
  among them, wrapping at the ends. In a right-to-left document the row starts at the right, so
  ArrowLeft moves to the next control. Home and End move to the first and the last.
- A disabled command is passed over by every key and is never the tab stop, as every member of
  the system treats a disabled control. A command disabled while it has focus hands focus to the
  next enabled control.
- A command that leaves the row while it holds the tab stop hands the stop to the next control
  in the row, the more control when it is the last.
- Enter and Space press the focused command, as a Button. ArrowDown, Enter and Space on the more
  control open its menu, as Menu's trigger does, and Escape in the menu closes it and returns
  focus to the more control.
- Escape on a command is not the Toolbar's: it reaches the Dialog or the page around it.

```contract
role root toolbar
name root from label
attr command tabindex=0 when commands
key ArrowRight moves-focus-next on command when commands
key ArrowLeft moves-focus-previous on command when commands
key Home moves-focus-first on command when commands
key End moves-focus-last on command when commands
key ArrowRight moves-focus-next on command when a disabled command
attr trigger aria-haspopup=menu when overflowing
key Enter opens on trigger when overflowing
focus on-open panel when overflowing
focus on-close trigger when overflowing
```

## Agent

An agent reads the commands, those in the more menu among them, and which toggles are pressed,
and presses a command by its `id`. A press runs the command's own `onSelect`, as a person's
press of its Button or choice of its menu entry runs it, whether the command is in the row or in
the menu, and the menu stays as it was. A disabled command is refused. A `danger`-toned command
is marked destructive, so pressing it waits for a person to confirm. The Buttons and the Menu
are the row's own parts, so the Toolbar withholds them and an agent sees one member where a
person sees one row.

```agent
state commands choices
state pressed ids
action press id calls onSelect
destructive option when tone=danger
withholds contents
```
