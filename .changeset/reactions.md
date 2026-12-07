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

A new member, `Reactions`, in the `controls` tier: the row of emoji people answered a message or
a comment with, each with its count, and a button that opens an `EmojiPicker` to add one. Each
pill is a toggle named by a sentence ("3 people reacted with 👍, including you"), drawn with an
edge and the accent when the person reacted, and lists who reacted in a tip. A press or a choice
reports the emoji through `onToggle`, and the app keeps the counts. Without `onToggle` the row is
shown and takes no press, and `disabled` turns every pill and the add button off.
