---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `List` row too narrow for its text beside its meta and its trailing part sends those two to a
line of their own at the row's end, and the text takes the whole first line beside its leading
part. Before, the meta and the trailing part kept their place and left the text a word a line, and
a long word broke inside itself. The text column asks for a measure of two of `--pm-space-10`,
never more than three fifths of the row; a row with room for it draws as before. A `List.Item` now
draws its meta and its trailing part inside one `<span>`, the `end` part, in every renderer, so
the two wrap together; an item with neither draws no such element.

A `List.Item`'s `description` is two lines at most and ends in an ellipsis. Before, it wrapped
to any number of lines. The whole text stays in the document, so it is still the item's
description to assistive technology.

Inside a `Card`, a List that is the card's child reaches the card's edges: its rules and its
hover and current fills cross the whole card, and a row's sides take the card's inset, so a row's
text starts where the card's title does. A padding patch on the Card, a padded layout, an
`Inline` or a `Grid` between them keeps the List inside its own box. The SwiftUI and Compose rows
draw the whole description and do not wrap their meta.
