---
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/recipes': patch
'@polymorph/native': patch
---

`AuthPage` takes an optional `onSubmit`. With it the card's fields and actions are a real form, so
Enter in a field submits the step, and a submit while a field is invalid focuses that field
instead, as `FormPage`'s does. On iOS and Android a `submit` Button in the card submits it, and on
Android so does the keyboard's action key.

A new `transitionKey` now moves focus to the new step's title once it is drawn, unless the step
put focus in one of its fields, as `AppShell` arrives at a new page. Focus was left on the
document when the control that was pressed left with the old step.

`backAction` sits on its own line above the title on every platform, as `DetailPage` draws its
back. Beside the title, a labelled back control squeezed the title into a narrow column. A page
with a back action is one line taller.
