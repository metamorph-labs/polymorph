# PageHeader

The header at the top of every page: a title, an optional description and optional actions. Its
actions slot is where the one-primary-action law shows in the page's structure (the hierarchy
guarantee, `docs/concepts.md`). With `titleEdit`, the reader renames the page's subject in its
title (§A title edited in place). With `backLabel` and `onBack`, it draws the page's way back above
the title (§The way back).

## Anatomy

```
[root <header>]
  [back? — ghost/neutral/sm Button icon="back", named `backLabel`, on a row of its own]
  [text column: [title <h1>] [description?]]
  [actions slot? — Inline, right-aligned]
```

With `titleEdit`, the text column holds a title row in the title's place:

```
  [text column: [title row: [title <h1>] [titleEdit — the app's InlineEdit]] [description?]]
```

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `string` | required | the page's `<h1>`; exactly one per page |
| `backLabel` / `onBack` | `string` / `() => void` | — | given together, they draw the way back above the title (§The way back). Neither: no back control is drawn, because the frame around the page draws one or the page is not reached from another |
| `titleEdit` | `ReactNode` | — | an InlineEdit of the title, drawn beside the `<h1>` (§A title edited in place) |
| `description` | `string` | — | |
| `actions` | `ReactNode` | — | vocabulary controls only |

No size, variant or tone, because the law keeps page headers uniform. Attributes: none beyond the
element structure.

## The way back

A page reached from another page needs one way back to it. The header draws that way back when
the frame around the page does not. With `backLabel` and `onBack` it draws a Button
(`ghost`/`neutral`/`sm`, the `back` icon, named `backLabel`, calling `onBack`) on a row of its own
at the header's start, `--pm-space-2` above the title. It is the header's first element, so it is
the page's first tab stop after the skip target, before the `<h1>`.

- **When the frame draws it.** A page pushed onto a navigation stack whose bar draws the system's
  own Back (a SwiftUI `NavigationStack`, a Compose top app bar with an up arrow) passes neither
  prop. A second back control under the system's would be two ways to the same place.
- **Both or neither.** The Button needs its name and its action, so the header draws it only when
  both are given. One without the other draws nothing.
- **Nothing else moves.** Without the pair the header is drawn as it is without the props: the
  title is its first line, at the page's top padding.
- **One drawing.** Every page archetype that holds a PageHeader takes the pair and hands it to its
  header. DetailPage draws its own header, and draws this same back above its picture and its
  title (`detail-page.md`, The way back). MasterDetailPage's pair is named `pageBackLabel` and
  `onPageBack`, because its `backLabel` and `onBack` are the way back from the detail to the list
  (`master-detail-page.md`, The way back).

The native renderings draw the same Button above the title, `space.2` above it, only when both
are given. A page pushed onto a navigation stack passes neither, because the stack's bar draws
the system's Back and the edge swipe.

## A title edited in place

`titleEdit` takes an InlineEdit that the app writes (`design/components/inline-edit.md`):

- its `value` is `title`, so the field opens with the title's text and the edit control is
  described by it;
- its `size` is `lg`, the control step nearest the title's line, on every page;
- its `label`, its handlers and, for a save that waits for a server, its `editing`, `pending`
  and `error` are the app's, as on any InlineEdit.

PageHeader draws it beside the `<h1>` and hands it `valueHidden`, over the app's own props,
because the `<h1>` draws the title. The InlineEdit then draws its edit control in the reading
state and its field while it is open. It is the one prop the header hands. A prop handed
through a slot is read from its slot by every Svelte member that has a prop of that name, and
only InlineEdit has `valueHidden`, where `value` and `size` are the props of most controls.

**The heading.** The page has one `<h1>`, and its text is `title`, in the reading state and
while the field is open. The edit control, the field and its two buttons are beside the heading
and never inside it, because a control inside an `<h1>` joins the heading's name ("Billing Edit
project name"). While the field is open, the `<h1>` stays in the document with the saved title
and is visually hidden, and the field is drawn in its place. A screen-reader user who lists the
headings while the field is open still finds the page's title under its saved name. The text
being typed is not the title until the app saves it and passes the new `title`.

Everything the reader does with the title is InlineEdit's: the edit control opens the field
with the title selected, Enter and the save control report the new text once, Escape and the
cancel control close it, leaving the field neither saves nor cancels, and focus returns to the
edit control when the field closes. PageHeader adds no handler, so every framework carries the
save in the InlineEdit's own events.

DetailPage takes `titleEdit` for an entity's name, and Dashboard passes it to its PageHeader for
the overview of one thing the reader names. ListPage, FormPage, SettingsPage and
ConversationPage do not take it, because no application renames the title of one: a list's and
a form's title names a collection or a task, a settings page's names a section, and an app that
renames its conversations does it in the list that holds them.

Without `titleEdit` there is no title row: the `<h1>` is the text column's first child and has no
attribute but its class.

The native renderings take `titleEdit` and draw nothing for it (`packages/native/src/undrawn.ts`):
the heading would have to hide while the InlineEdit's field is open, and neither rendering reads
that state from the view the app passes.

## Recipe (exact tokens)

| Part | Tokens |
| --- | --- |
| root | row · `justify: between` · `align: start` · column-gap `--pm-space-5` · padding-bottom `--pm-space-6`, `--pm-space-5` in a container narrower than `30rem` · **no border** (the page body's own structure separates it, and a rule here would double up with Table headers) |
| back | Button ghost/neutral/sm · a row of its own (`flex-basis: 100%`) · `--pm-space-2` above the title (its margin-block-end is `--pm-space-2` less the root's row gap) *(tighter than the row gap, because the way back belongs to the title under it)* |
| title | `text.2xl` quartet (gets the title weight through derivation: the personality's, or the system file's `overrides.type.titleWeight`) · `--pm-text-primary` · `text.xl` quartet in a container narrower than `30rem` *(one type step down, so a phone's title is not a third of its first screen; the page the header sits on answers the query, and the line is under every page's reading measure, so a narrow page on a desktop, a form, keeps the wide title, `docs/layout.md`, "Narrow spacing")* |
| text column | `flex: 1 1 auto` · min-width `0` *(as wide as its title on one line at least, and it takes the room the actions leave)* · with a description, min-width `min(100%, calc(var(--pm-space-10) * 2.5))` *(a column a sentence can be read in, so on a narrow page a wide action goes under the text and does not leave the description three words to a line; one icon button still fits beside it on a phone)* |
| description | `text.md` · `--pm-text-secondary` · top gap `--pm-space-2` · width `0` · min-width `min(100%, calc(var(--pm-space-10) * 6))` · max-width `calc(var(--pm-space-10) * 6)` (576, which keeps the line length ≤ ~75ch) *(it adds nothing to the width the text column asks for: it fills the column and wraps there, so the header's row is sized by the title and the actions alone, and the actions keep their place beside a long description. A least width is used because a width would let the description set how wide the text asks to be)* |
| actions | `<Inline gap={3}>` · beside the title while the header holds the title on one line beside them; under it, on a row of their own, where it does not (root wraps, row-gap `--pm-space-4`) |
| title row | flex row · `align-items: flex-start` · gap `--pm-space-2` · `position: relative` |
| title, in the title row | padding-block half of `max(--pm-control-height-lg, the title's line)` less the title's line, so its first line is centred on the edit control |
| titleEdit | grid · `align-items: center` · min-block-size `max(--pm-control-height-lg, the title's line)`, so the InlineEdit fills its width |
| title row, while the field is open | a grid of one column, `minmax(0, 1fr)`: the `<h1>` and titleEdit share its one cell, so the field opens in the title's own cell |
| title, while the field is open | in the cell, clipped to nothing (conventions' `visuallyHidden` clip, `clip-path: inset(50%)`, block-size 1px, in the flow): it stays in the accessibility tree · padding-inline-end `calc(--pm-control-height-lg + --pm-space-2)`, so it keeps the width it asked for with the edit control beside it |
| titleEdit, while the field is open | in the same cell · width `0` · min-width `100%`: it asks for no width of its own and fills the cell *(the text column asks for the same width open and closed, so the actions do not move when the field opens)* |

**The two forms keep the header's height.** The reading row is one title line or one `lg`
control height, whichever is taller, and so is the open row, at any size the InlineEdit has. So a title that fits one line does
not move the description, the actions or the page below it when the field opens or closes. A
failed save's error is drawn under the field, as InlineEdit draws it, and adds its line to the
header while it shows.

The field draws at `lg`'s step, `text.md`, because Input has no step above `lg`. A field at the
title's `text.2xl` would be an Input size of its own.

**Hierarchy law (enforced by review, structural where possible):** at most one
`solid` Button inside `actions`; secondary actions are `outline`/`ghost`. Destructive
page-level actions do not go here. They belong behind the overflow or on the entity's own
surface, so dangerous actions stay separate.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| title only | — | `<h1>` present |
| with description | — | — |
| with actions | primary + ghost | — |
| full | all props | — |
| long title + actions | overflow behaviour | a title that does not fit on one line beside the actions takes the whole line, and the actions go under it |
| a title edited in place | `titleEdit` · description · actions | the edit control beside the `<h1>`, outside it |
| renaming | `titleEdit` with `defaultEditing` · description · actions | the field in the title's place, the `<h1>` visually hidden |
| with a way back | `backLabel` · `onBack` · description · actions | the back Button above the `<h1>`, before it in the document |

`requiredSelectors`: —.

## Motion / Icons

None / `back` on the way back (buttons inside bring their own). InlineEdit's field replaces the
title in one frame.

## A11y

Title renders the page `<h1>` (archetypes rely on it, because AppShell contains no h1).
`<header>` landmark scoped to `<main>`. With `titleEdit`, the `<h1>`'s name is the title in both
forms, and the edit control and the field are outside it (§A title edited in place). The way back,
when drawn, is a real Button before the `<h1>` in the document, named `backLabel`.

```contract
role back button when with a way back
name back from backLabel when with a way back
click activates on back when with a way back
key Enter activates on back when with a way back
```
