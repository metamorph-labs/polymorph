---
'@polymorph/native': patch
---

`PMIconView` on iOS and Android mirrors the same roles as the web's Icon in a right-to-left
layout, by `PMIconRole.mirrors`, which `pnpm native:contracts` generates from
`design/icons.json`. On iOS every role in the list now mirrors, where before only a symbol the
system turns by itself did (`arrow.uturn.backward`), so `chevron.left`, `chevron.right`,
`arrow.left` and `arrow.right` pointed the same way in both directions. The symbol is drawn left
to right first, so none is turned twice. Tree and Lightbox no longer flip their arrows themselves,
and JsonTree's closed chevron now points to the end of a right-to-left line. On Android a Material glyph Compose mirrors by itself is turned back where
its role does not mirror (`comment`, `diff`, `help`, `ledger`, `sort`, `volume`, `muted`), and
`quote` is now mirrored. `PMIconRole` on Android gains a `mirrors` constructor value.
