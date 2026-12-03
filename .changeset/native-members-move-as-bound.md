---
'@polymorph/native': patch
---

SwiftUI members move as `design/motion/motion.md` binds them, with the theme's motion values, and
under Reduce Motion as the binding projects.

- `PMSegmentedControl`'s chip slides from the segment it left to the one chosen, at the surface
  duration with standard easing, as UIKit's own segmented control moves its selection. It used
  to jump. Under Reduce Motion it still jumps.
- `PMBanner`'s dismiss button plays Alert's departure: the Banner fades, then its row closes, and
  then `onDismiss` runs. It used to call `onDismiss` at once.
- `PMErrorSummary` enters as FormField's error row does, a fade with a short slide down, when its
  list goes from empty to drawn. It used to appear at once.

Compose members do the same, with the theme's motion values:

- `PMSegmentedControl`'s chip slides from the segment it left to the one chosen, at the surface
  duration with standard easing. It is drawn once, under the segments; it used to be drawn in
  the chosen segment and jump.
- `PMBanner`'s dismiss button plays Alert's departure, and then `onDismiss` runs. It used to call
  `onDismiss` at once.
- `PMErrorSummary` enters as FormField's error row does, a fade with a short slide down, when its
  list goes from empty to drawn. It used to appear at once.
