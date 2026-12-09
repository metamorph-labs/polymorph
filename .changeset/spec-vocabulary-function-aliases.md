---
'@polymorph/spec': patch
'@polymorph/screen': patch
'@polymorph/tools': patch
---

The screen spec check reads a prop typed by one of the vocabulary's named function types
(TagInput's `countLabel` and `removedLabel`, Stat's `deltaLabel`, Stepper's and Command's
`spoken`) as taking an action, as it reads TagInput's `removeLabel`. It used to read them as
data and refuse the action a spec bound to them.
