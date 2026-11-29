---
"@polymorph/native": patch
---

Compose: `PMSlider` and `PMSegmentedControl` no longer throw when a parent asks for their
intrinsic width. A `FilterBar` that held a `Slider`, and a page header whose actions held a
`SegmentedControl`, crashed the screen on a phone: the Slider's track took the unbounded width it
was offered, and the SegmentedControl's track the unbounded height. Each now takes no more than
it is given a bound for.
