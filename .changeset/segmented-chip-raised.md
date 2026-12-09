---
'@polymorph/recipes': patch
'@polymorph/native': patch
---

SegmentedControl's and ModeSwitch's chosen chip is `bg.raised`, which is the surface colour in
light mode and a step lighter in dark, so the chosen segment stands off its track in dark mode.
On Compose the segments now lay out as the web's do: offered less width, a segment's side padding
gives way, a long label's column keeps its width and the short ones share the rest, and where
the labels still do not fit, the track pans sideways with the chosen segment in view. No label is
cut, and no segment is narrower than the 48dp touch target.
