---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

On a phone, in a window narrower than `30rem`, AppShell's topbar draws a `Button` or a
`SplitButton` that has an `icon` beside its label as its icon alone, square at its control height,
so the topbar's slots and its `menu` button keep one row. The label stays in the button: it is
still the button's name, for a screen reader and for an agent, and it shows as the button's name
tip on hover and keyboard focus, as an icon-only Button's does. A Button with no `icon` keeps its
label, and above `30rem` nothing changes. No prop is added and an application changes nothing. A
topbar that wants a label kept on a phone passes the Button without an `icon`.

The fold is CSS, so a page rendered on a server draws the icons alone from its first paint. The
topbar sets `--pm-action-label: folded`, and Button's recipe answers with a style query on a
Button that carries the new `data-leading-icon` attribute (on a SplitButton, its primary half).
The engine's `nameTip` takes an optional fourth argument, `folds`: with it the tip opens only while
the control's recipe has folded its label.

The SwiftUI and Compose shells do not fold.
