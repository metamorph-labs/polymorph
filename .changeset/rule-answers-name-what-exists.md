---
'@polymorph/rules': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

Every answer a red rule gives names a member, a prop and a value the vocabulary has, on the
lowest rung that solves the need, and a law holds each one to the registry in every framework's
spelling. Several reports answer differently:

- A class or a style on `Stack`, `Inline` or `Grid` is answered with the member's own props at
  rung 1 (`<Stack p={5} align="center">`), not with its `patch` at rung 3. `Card` keeps its
  `patch` for its inset and radius.
- A class or a style on another member names the props that set its look
  (`<Text size="…" tone="…" lines={…}>`, `<Heading level={…} size="…">`), or says that its own
  props do, where it used to name `variant` and `tone` on members that take neither.
- `text-align` has no member prop: `<Stack align="center">` moves the block, and aligned lines go
  in a zone. A margin is the parent's gap, an `auto` margin the parent's `align="center"`, and a
  margin of 0 can go. A grid track is `Grid`'s `columns` where the tracks are equal and a zone
  where they are not; an offset is a zone; `line-height` and `letter-spacing` are the type step's.
- A cut line is `<Text lines={…}>`, a scroll `<ScrollArea label="…">`, `flex: 1`
  `<Inline justify="between">`, a sticky box the member that stays in view, a readable width a
  page archetype or `<AppShell contentLayout="page">`, and a font weight `<strong>` inside `Text`.
  Each used to go to a zone or to a type size.
- `align-items: baseline` is `<Inline align="baseline">`, and a grid's `align-items` is `Grid`'s
  `align`.
- A length in a media or container query also names `<FilterBar fold="narrow">`.
- In an Angular template a table part is written on its element, `<tr pmTableRow
  [interactive]="true">`, and the `<option>` and `<textarea>` answers are in template syntax in
  Vue and Angular. Angular's `Textarea` `(change)` carries the value alone.
- A `--pm-space-*` declared in application CSS is answered with one layout's own props (rung 1)
  before a density scope, and a control height with a control's `size`.

The rules skill says the same for a margin and a card's inset.
