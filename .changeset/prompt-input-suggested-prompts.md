---
'@polymorph/react-ui': patch
'@polymorph/recipes': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`PromptInput` takes `suggestedPrompts`, a list of prompts the reader can start from. They are
drawn as one row of `outline/neutral/sm` Buttons above the composer while its field is empty, a
group named `messages.suggestedPrompts` ("Suggested prompts") at every width, which scrolls
sideways inside itself when it does not fit. A press writes the prompt into the field, as one
`onChange` with the whole prompt, and moves focus there with the caret at the end; it sends
nothing, so the reader edits and sends it as their own words. The row is not offered while the
field holds words, so a press never writes over what the reader typed, and it leaves once a prompt
is in the field. The Buttons are disabled while a reply streams. On iOS and Android it is the same
row, in a horizontal scroll view; on iOS the press also moves VoiceOver to the field. A row of
Buttons in an `Inline` inside a horizontal `ScrollArea` can move to it.
