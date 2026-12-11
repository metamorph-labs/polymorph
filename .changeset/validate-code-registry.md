---
'@polymorph/spec': patch
'@polymorph/rules': patch
'@polymorph/mcp': patch
'@polymorph/cli': patch
'@polymorph/tools': patch
---

`validate`, `fix` and `fix_file` check code against the registry beside the red rules. A member the
vocabulary does not have, a prop a member does not take, a literal value its type does not hold, a
variant × tone cell the grid lacks and a required prop left out come back as violations of
`registry/member`, `registry/prop`, `registry/value` and `registry/required`, each with its law,
its rungs and the nearest lawful answer in the message and in `alternatives`
(`` `Stack` has no prop `padding` — did you mean `p`? ``). They make `ok` false, and `fix` leaves
them for the author. React and Solid TSX, Vue and Svelte components and Angular templates are read.
A component the application owns or imports from another library, a spread, `aria-*`, `data-*`,
`patch`, a computed value and an icon name a brand's declaration could add are left alone.
`@polymorph/spec` exports the check as `checkCode`, and `@polymorph/rules/verify` exports
`readElements`, which reads the members a file writes in any of those frameworks.
