---
'@polymorph/spec': patch
'@polymorph/tools': patch
---

A screen spec's slot whose one value is a `$when` is now absent while no answer draws, on every
emitter. Before, the slot was always passed and drew nothing, so the member ran its "slot given"
branch: an AuthPage drew an empty description and a back row, a Card an empty media part. TSX
writes `undefined` where it wrote `null`; Vue writes a `<template v-if>` for each answer; Svelte
passes a snippet or `undefined`, the snippet declared at the top of the markup or, inside a
`$each`, in the list's block; SwiftUI writes `test ? AnyView(…) : nil` and Compose
`if (test) { { … } } else { null }`. Angular already read such a slot as empty. Emit a screen again
to take the change; a slot whose value is anything else is written as before.
