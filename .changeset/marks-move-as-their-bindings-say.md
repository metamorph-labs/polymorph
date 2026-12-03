---
'@polymorph/engine': patch
'@polymorph/recipes': patch
'@polymorph/react': patch
'@polymorph/react-ui': patch
'@polymorph/vue': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid': patch
'@polymorph/solid-ui': patch
'@polymorph/angular': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

More members move as `design/motion/motion.md` binds them, the same way on every web renderer.
Each motion is still instant at the `none` temperament and under reduced motion.

- `Switch`'s thumb springs to its new place on the `switch.thumb` spring. It used to ease on a CSS
  transition, which starts again from rest when a person toggles the switch mid-move; the spring
  carries its speed into the reversal. In a right-to-left page an on Switch holds its thumb at the
  track's left end; it used to sit past the track's right edge.
- `Tabs`' rule springs to the current tab on the `tabs.indicator` spring in the Vue, Svelte, Solid,
  Angular and element renderers, as React's does. It used to ease on the transition Zag's machine
  writes, which the recipe now turns off.
- `Checkbox`'s indeterminate dash pops in and fades out as the tick does, and a change between
  tick and dash pops the new glyph in. An indeterminate box that was unchecked used to fade out a
  tick. The glyph is drawn inside a new `span` in the indicator.
- `Carousel`'s current dot widens and narrows on the state-feedback timing. A composed colour
  transition used to replace the dot's own, so the width changed at once.
- `AppShell`'s rail folds as `appshell.sidebar` binds it: the rows' words fade out over half the
  column's move, then the column narrows and each glyph and the avatar move with it. Opening,
  the column widens with them and the words fade in over the last half of its move. The words
  used to vanish at once, and the glyphs jumped to the middle of a rail that had not narrowed
  yet. Under reduced motion the words still fade and the column changes width at once; it used
  to animate. A rail drawn folded or open does not move.
- A toast that slides into a gap starts where it is on screen after the window has been resized
  since the last change. It used to start from where it was drawn before the resize.

`@polymorph/engine` exports `followPlace(mark, binding)` from its root, which springs an
always-present mark from where it is on screen to the place its stylesheet or machine gives it.
It is not for application code.
