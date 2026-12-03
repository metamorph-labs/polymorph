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

Members that drew a change with no motion now move as `design/motion/motion.md` binds them, on
every web renderer. Each motion is still instant at the `none` temperament and under reduced
motion, and nothing moves on a member's first draw.

- `SegmentedControl`'s chip slides from the segment it left to the one chosen, at the surface
  duration (the new `segmentedcontrol.chip` binding). `ModeSwitch` and `ArtifactPane`'s switch
  take it with the track. A change during the slide starts from where the chip is on screen.
- `Checkbox`'s check, `RadioGroup`'s dot and `ChoiceCard`'s glyph fade out at the control exit
  duration when the choice is undone. They used to disappear at once while their enter played.
- `Banner`'s close button plays `Alert`'s departure: the words fade, then the row closes.
  `onDismiss` now runs once the row has closed, not on the press, and the Banner draws its
  content in an inner panel, so a test that read the Banner's children directly reads one level
  deeper.
- `ErrorSummary` enters with a short slide and fade, so a summary that appears on a failed submit
  is seen to arrive.
- The toast stack slides into the gap a leaving card leaves. It used to jump: when the top card
  left, the cards below it dropped and slid back up, and when the bottom card left, the cards
  above it jumped down. In the Vue, Svelte, Solid, Angular and element renderers, a toast raised
  after the viewport is drawn now plays its enter, and `FileUpload`'s rows enter and slide into a
  removed row's gap, as React's do.

`@polymorph/engine` exports `slideIndicator(indicator, item)` from its root, which starts an
always-present marker at the item it marked and lets the marker's own CSS transition carry it to
the new one, and `reflowPlace(element)` from `@polymorph/engine/motion`, which the foundations'
reflows read. Neither is for application code.

An overlay plays its enter and exit only when its `open` changes on a mounted member. An
application that keys a `Command` or another overlay on its content mounts it already open and
unmounts it while open, so it never plays either: keep one mounted member and change what it
shows.
