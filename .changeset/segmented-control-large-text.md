---
"@polymorph/native": patch
---

SegmentedControl, and ModeSwitch, which draws it, at large text sizes. Compose: the track is the
size's control height at least and grows with its labels, as Material's segmented buttons grow,
so a label at a large font scale is no longer cut through. SwiftUI: the segments' text grows with
Dynamic Type up to the largest size that is not an accessibility size and keeps that size above
it, with the Large Content Viewer for a segment's whole label, as UIKit's segmented control does,
and each segment's icon grows with its text. `PMIconView` takes `scalesWithText`, false by
default, for an icon that sits beside a label.
