---
'@polymorph/recipes': patch
'@polymorph/rules': patch
---

A member's hover style shows only on a device whose pointer hovers. Every `:hover` rule in the
recipes sits inside `@media (hover: hover)`, in its place, so on a phone or tablet a tapped
Button, Switch, row or link no longer keeps its hover fill after the finger lifts. A press
(`:active`) and a pressed state are unchanged and still show on touch. A mouse or trackpad sees
no difference.

`@polymorph/rules/stylelint` adds the vocabulary rule `polymorph/guarded-hover`, which reports a
`:hover` selector outside the guard; its fix moves the rule into the guard where it stands.
