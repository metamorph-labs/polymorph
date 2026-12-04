---
'@polymorph/recipes': patch
'@polymorph/react-ui': patch
'@polymorph/vue-ui': patch
'@polymorph/svelte-ui': patch
'@polymorph/solid-ui': patch
'@polymorph/angular-ui': patch
'@polymorph/elements-ui': patch
---

A `FilterBar`'s `search` starts at the field's own width and takes the room the row has left, up
to four of `--pm-space-10` (384px at standard density), so a placeholder of three words is read
whole where the row has room. It grows from the field's own width, so it never sends a filter to
the next line that fitted beside it before. The result count's auto margin takes what the field
leaves. The FilterBar now draws the field inside a `<span>` of its own, the `.search` part, in
every renderer; a FilterBar with no `search` draws no such element. A test that read the search
field as the row's first child reads one level deeper. Below a `36rem` bar the search takes a line
of its own, whole, as before.
