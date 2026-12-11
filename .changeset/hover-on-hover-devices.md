---
'@polymorph/recipes': patch
'@polymorph/rules': patch
---

A member's hover style shows only on a device whose pointer hovers. Every `:hover` rule in the
recipes sits inside `@media (hover: hover)`, in its place, so on a phone or tablet a tapped
Button, Switch, row or link no longer keeps its hover fill after the finger lifts. A press
(`:active`) and a pressed state are unchanged and still show on touch. A mouse or trackpad sees
no difference.

`@polymorph/rules/stylelint` adds two vocabulary rules: `polymorph/guarded-hover` reports a
`:hover` selector outside the guard, and its fix moves the rule into the guard where it stands;
`polymorph/forced-colors-states` reports a state drawn only in colour, background or shadow with
no answer for forced colours. `polymorph/token-values-only` now reports a system colour
(`Highlight`, `CanvasText`) outside `@media (forced-colors: active)` and accepts it inside. A
vendored recipe that wrote a system colour elsewhere is reported.
