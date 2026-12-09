---
'@polymorph/spec': patch
'@polymorph/tools': patch
---

A native screen spec takes a Badge with no children (a dot), and an input typed `12 | 24` binds
TimeInput's `hourCycle`: a union of number literals maps to the member package's enum of those
raw values, `PMTimeInputHourCycle` on iOS and Android.
