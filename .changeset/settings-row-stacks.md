---
"@polymorph/recipes": patch
"@polymorph/native": patch
---

A SettingsRow whose control does not fit beside its label stacks on every platform. On the web the
row already wrapped, but a SegmentedControl (and so a ModeSwitch at `md`) kept its widest label
times its count as its least width and ran past the card at a phone's width. Its track is now
never wider than its container: offered less than its natural width, its padding gives way, and
where its labels still do not fit the track pans sideways with every label whole (SegmentedControl's
note in this release). The SwiftUI and Compose members already shared the width, cutting a label
that does not fit.

SwiftUI and Compose: `PMSettingsRow` moves its control under the label, at the row's start and at
most the row's width, when the room beside the control is less than the text column's basis
(twice `space.9`, the web's). At the largest text size on iOS and at a large font scale on Android
the label no longer wraps a letter to a line, and the control no longer runs past the screen.
