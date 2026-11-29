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

`PromptInput` takes `suggestedPrompts`, a list of prompts the reader sends with one press. They
are drawn as one row of `outline/neutral/sm` Buttons above the composer, a group named
`messages.suggestedPrompts` ("Suggested prompts") at every width, which scrolls sideways inside
itself when it does not fit. A press calls `onSubmit` with the prompt and keeps the field's text;
the Buttons are disabled while a reply streams. On iOS and Android it is the same row, in a
horizontal scroll view. A row of Buttons in an `Inline` inside a horizontal `ScrollArea` can move
to it.
