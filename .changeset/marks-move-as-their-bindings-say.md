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

More members move as `design/motion/motion.md` binds them, the same way on every web renderer.
Each motion is still instant at the `none` temperament and under reduced motion.

- `Switch`'s thumb springs to its new place on the `switch.thumb` spring. It used to ease on a CSS
  transition, which starts again from rest when a person toggles the switch mid-move; the spring
  carries its speed into the reversal.

`@polymorph/engine` exports `followPlace(mark, binding)` from its root, which springs an
always-present mark from where it is on screen to the place its stylesheet or machine gives it.
It is not for application code.
