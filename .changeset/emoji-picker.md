---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
---

A new member, `EmojiPicker`, in the `controls` tier: a grid of emoji under a row of category
tabs, which reports the emoji a person presses through `onSelect`. It offers the emoji of
Unicode's Emoji 13.1 and earlier, in their default form, in eight categories, with no names and no
search. A product can pass its own short list or groups through `categories`, and its own words
for the category names through `messages`. The grid is one tab stop, the arrows move in two
dimensions and follow a right-to-left document, and the tabs move between categories. The table
is built on first use, so a page that never draws a picker does not carry it.
