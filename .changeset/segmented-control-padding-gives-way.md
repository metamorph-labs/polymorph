---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `SegmentedControl` offered less than its natural width now draws its segments' side padding
smaller before it cuts a label. The padding gives way equally on both sides, down to
`--pm-space-3`, and only a label that does not fit at that padding ends in an ellipsis, with
`--pm-space-3` on each side and its icon at full size. Six short labels such as aspect ratios now
fit whole in a phone's settings row, and a `ModeSwitch` in a `SettingsRow` on a phone draws
"System" whole. A control whose segments fit at the designed padding draws exactly as before. The
control takes no new prop. The SwiftUI and Compose members are unchanged: they cut a label at the
designed padding.
