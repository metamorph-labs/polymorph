---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

Every control in a `SettingsRow` that draws its own words keeps them as its accessible name, and
the row's label describes it, as a labelled Button already did (WCAG 2.5.3). A Checkbox or a Switch
that draws its own `label` was named by the row's label on every platform but Android; it now
keeps its label, and the ids a caller passes in `aria-labelledby` describe it. `Link` takes
`aria-labelledby` and `aria-describedby`, both of which describe it, because a link always shows its
words: a Link in a row was named by its words but the row's label and description did not reach it.
On iOS a Link, and a Checkbox or Switch with its own label, is the row's name with the row's label
first in the hint. On Android a Button, a Link, or a Checkbox or Switch with its own label keeps its
words, and the row's label, which the row hid from TalkBack, is now read as a node of its own.
`PMFieldControl` on Android has `ownName`. A control that draws no words of its own (an icon-only
Button, a Switch or a Checkbox without a label, a Select) is named by the row's label as before.
