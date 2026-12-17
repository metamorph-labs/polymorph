---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
'@polymorph/elements': patch
'@polymorph/native': patch
---

Stepper takes `variant`. `'steps'`, the default, draws the steps as before. `'segments'` draws one
bar per step in a row, equal widths, filled through the active step, with an errored step's bar in
the danger tone, and no numbers, labels or connectors. It suits a dialog or a page whose title
already names the step. A segments Stepper is one progress bar to assistive technology: its value
runs from 1 to the step count, and its value text is the active step's label and the clause
`spoken` writes ("Map fields, step 2 of 4, current"). It needs a `label`, which names the bar, and
it takes no `onStepSelect` and no `orientation`: TypeScript refuses both. A steps Stepper takes
`label` too, and it names the list.

Dialog takes `trailing`, one short member at the end of the title's row and before the close
button: a Badge, or a muted `Text` such as a step counter ("2/3"). The title wraps before the
trailing member narrows, the row keeps the title's height, and the trailing member is no part of
the dialog's accessible name. A Dialog without it draws as before.

On iOS and Android, `PMStepper` draws the segments with the platform's bar, as one progress element
named by `label`, and `PMDialog` draws `trailing` after the title on its first baseline.
`PMStepperProps` takes `variant` and `label` last. `PMDialogProps` takes `trailing` before
`children`, because `children` comes last in every contract so a view builder or a composable
lambda can trail (`docs/native.md`). A Kotlin call that passes every argument by position must
name `trailing` or `children`: the argument in `children`'s old place now reaches `trailing`. A
call that passes `children` as a trailing lambda is unchanged, and so is every Swift call, which
names its arguments.
