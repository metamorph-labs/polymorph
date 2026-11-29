---
'@polymorph/native': patch
---

Compose: an off `PMSwitch` draws its track's edge in `border.field` at rest and `border.strong`
under a press, as the web's recipe and SwiftUI draw it and as Checkbox and RadioGroup draw their
edges on Android. It drew `border.strong` at rest. Both roles are held at 3:1 on every surface, so
the switch stays visible; the edge at rest is now the same weight as a field's.
