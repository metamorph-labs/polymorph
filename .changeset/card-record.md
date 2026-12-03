---
'@polymorph/react-ui': minor
'@polymorph/vue-ui': minor
'@polymorph/svelte-ui': minor
'@polymorph/solid-ui': minor
'@polymorph/angular-ui': minor
'@polymorph/elements-ui': minor
'@polymorph/recipes': minor
'@polymorph/native': minor
---

Card has a record form. A card that stands for one thing (a project, a person, an album) takes
List.Item's parts: `description` (one line under the title), `leading` (a mark before it: an
Avatar or an Icon) and `trailing` (a Badge at the end of the title's row, or a control in a card
with no link). A card with any of them, or with `href`, is a record: its title is drawn as a name
(Heading's `md` step, the primary colour, the case it was written in) and the parts sit in one
header row before the children, which wrap and never widen the card. A card with a title alone
is a section and keeps its overline. A control in `trailing` of a linked card is under the link
and gives the development warning a control in the children gives. The parts carry
`data-card-part="header"`, `"leading"`, `"description"` and `"trailing"`.

Card takes `size`, `'sm'` or `'md'` (the default). `sm` has the pane inset and one step less room
under the title, for a card that is one of many. A padding patch still decides on a small card,
and on its body under a media part. Every card carries `data-size`.

A title or a header row with nothing under it has no room under it, so the card's inset is the
same on every side. A Card publishes its inset as `--pm-surface-bleed`, and a Table or a List
that is its child reaches its edges.

The SwiftUI and Compose Card take the same props and draw the record's header row, the name and
the small inset.
