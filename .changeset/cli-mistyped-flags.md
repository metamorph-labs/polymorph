---
'@polymorph/cli': patch
'@polymorph/tools': patch
---

Every verb reads its flags from the list its `--help` prints. A flag the verb does not take is
refused by name, with the nearest one it does (`polymorph init: it takes no flag "--frameowrk" —
did you mean \`--framework\`?`) and the usage, and exits 2; before, `init`, `add`, `update`,
`agents`, `check`, `theme` and `icons` read it as an argument. `--flag=value` is read as
`--flag value` by every verb, and `--` ends the flags.
