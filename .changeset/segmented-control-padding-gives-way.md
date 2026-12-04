---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `SegmentedControl` offered less than its natural width no longer cuts a label. First its
segments' side padding gives way, equally on both sides, down to `--pm-space-3`. Then a column is
never narrower than its own label at that padding, so where equal shares would cut a long label,
its column keeps that width and the short labels share what is left. Where the labels do not fit
the track even then, the track pans sideways inside the width it is offered: every label stays
whole with `--pm-space-3` on each side and its icon at full size, no scroll bar is drawn, the arrow
keys bring the focused segment into view, and a touch or a trackpad pans. No label ends in an
ellipsis. Six short labels such as aspect ratios fit whole in a phone's settings row, and a
`ModeSwitch` in a `SettingsRow` on a phone draws "System" whole. A control whose segments fit at
the designed padding draws exactly as before, its segments equal.

A segment's corner is the track's, `--pm-radius-control`, so the focus mark on a segment follows
the track's corner, and the chip's corner is the track's less the chip's 2px inset, so the two
corners share a centre. Both were `--pm-radius-sm`: in the reference system the segment's corner
moves from 4px to 8px and the chip's from 4px to 6px, and a system with a larger control radius no
longer draws a square chip in a round track.

The control takes no new prop. The SwiftUI and Compose members are unchanged: they share the width
equally and cut a label at the designed padding.
