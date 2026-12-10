---
'@polymorph/engine': patch
'@polymorph/react': patch
'@polymorph/vue': patch
'@polymorph/svelte': patch
'@polymorph/solid': patch
'@polymorph/angular': patch
'@polymorph/elements': patch
---

The `collapse` pattern has a `resize` mode, which moves a wrapper from one natural height to the
next on `surface` × `standard` with no content fade, and the `autoheight.resize` binding uses it.
`CollapseMotion` gains `snapBelowPx`, the change in pixels below which a resize lands at once
(`4` in `resize`, `0` in the other modes). The engine's root exports `followHeight`, AutoHeight's
measuring and animation, which every foundation re-exports.
