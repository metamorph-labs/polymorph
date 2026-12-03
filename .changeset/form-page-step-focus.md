---
'@polymorph/engine': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/native': patch
---

`FormPage` now moves focus when the step of a flow changes. The page reads the step from the
`Stepper` among its children, and when that step changes after the page is drawn, the new step's
heading takes focus once the step is drawn: the first heading after the Stepper, usually the
step's Card title, or the page's title when none follows it. Focus was left on the button that
was pressed, so a screen reader heard nothing of the new step and the next Tab left the form.
Focus does not move on the page's first draw, when anything else on the page changes, or when
focus is outside the page, in a dialog for example.

This changes the default. The new optional `stepFocus` prop says where focus goes: `'heading'`,
the default, or `'none'`, which leaves focus where it is, for a product that moves it itself. A
product that already moves focus to the new step's first field passes `stepFocus="none"`. Vue and
Svelte take `stepFocus`, Angular binds `[stepFocus]`, and an element takes `step-focus`. The
engine exports the rule as `followFormSteps`. On iOS and Android `PMFormPageProps` takes
`stepFocus` and draws nothing from it, because the page cannot read into the view of its
children.
