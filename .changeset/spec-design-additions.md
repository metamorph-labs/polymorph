---
'@polymorph/spec': patch
---

A screen spec may hold what a design project adds, all optional: a lasting `id` on the screen,
each element and each state (`^[a-z]+_[a-z0-9]{8}$`), the pairing it wears
(`theme: { system, palette }`), the states it is designed in (`states: [{ id, name, data }]`, and
an element's `states`, which shows it only in those), a placed block (`{ "$block": "<id>" }`)
where an element goes and an asset (`{ "$asset": "<id>" }`) where a prop takes text. A spec valid
before is valid still. The check holds an element's states to the declared states, a state's data
to the declared data inputs, a block to a place where elements are drawn and an asset to a prop
that takes text, and refuses one lasting id on two things.

`lowerScreen(spec, { blocks, assets, state })`, on the new browser-safe `@polymorph/spec/lower`
subpath, turns such a screen into the plain spec: blocks inlined, assets written as the text
given, ids dropped, and each element shown by state drawn inside a `$when` on a `screenState`
input. `lower` returns the same with each drawn element's lasting id and each path's place in the
spec as written.

Every emitter lowers first. `emitScreen` and `emitCheckedScreen` take `blocks` and `assets`, the
emitted file's doc comment names the pairing, and a React, Solid, Vue, Svelte or Angular screen
with states exports `<Name>States`, each state's data typed by the screen's props. A SwiftUI or
Compose screen names the pairing and has no states constant.
